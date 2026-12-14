import type { FastifyBaseLogger, FastifyInstance } from "fastify";
import { Prisma } from "@prisma/client";
import {
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  verifyEmailSchema,
} from "@life-maxxing/shared";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/errors.js";
import { getEmailConfigurationStatus, isEmailConfigured } from "../../lib/email.js";
import { sendWelcomeEmail } from "./welcome-email.js";
import { sendVerificationEmail } from "./verification-email.js";
import {
  generateVerificationCode,
  hashVerificationCode,
  VERIFICATION_MAX_ATTEMPTS,
  VERIFICATION_RESEND_COOLDOWN_MS,
  VERIFICATION_TTL_MS,
  verificationCodeMatches,
} from "./verification.js";
import {
  clearSessionCookie,
  createSessionToken,
  getSessionExpiry,
  getSessionUser,
  hashPassword,
  hashSessionToken,
  setSessionCookie,
  verifyPassword,
} from "../../lib/auth.js";

type Bucket = { count: number; resetAt: number };
const authBuckets = new Map<string, Bucket>();
const REGISTER_LIMIT = 20;
const LOGIN_LIMIT = 20;
const VERIFY_LIMIT = 10;
const RESEND_IP_LIMIT = 30;
const RESEND_EMAIL_LIMIT = 5;
const AUTH_WINDOW_MS = 10 * 60 * 1000;
const RESEND_WINDOW_MS = 15 * 60 * 1000;

function enforceRateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();

  // Drop expired buckets so the map cannot grow without bound and a caller
  // never inherits the counter from a previous window.
  for (const [bucketKey, bucket] of authBuckets) {
    if (bucket.resetAt <= now) authBuckets.delete(bucketKey);
  }

  const bucket = authBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    authBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    throw new AppError(
      429,
      "RATE_LIMITED",
      `Too many attempts. Please try again in ${retryAfter} seconds.`,
    );
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Log provider/DB failures without serialising message bodies or secrets. */
function logSafeError(
  log: FastifyBaseLogger,
  message: string,
  context: Record<string, unknown>,
  error: unknown,
) {
  const detail =
    error instanceof Error
      ? { errorName: error.name, errorMessage: error.message }
      : { errorName: "UnknownError" };
  log.error({ ...context, ...detail }, message);
}

function emailVerificationExpiry(now = Date.now()): Date {
  return new Date(now + VERIFICATION_TTL_MS);
}

export async function authRoutes(app: FastifyInstance) {
  app.get("/csrf", async (request) => {
    return { data: { csrfToken: request.cookies.lm_csrf ?? null } };
  });

  app.post("/register", async (request, reply) => {
    const input = registerSchema.parse(request.body);
    const email = normalizeEmail(input.email);
    enforceRateLimit(
      `register:${request.ip}:${email}`,
      REGISTER_LIMIT,
      AUTH_WINDOW_MS,
    );

    // Never create an account that the user cannot verify. Failing before the
    // insert keeps the database consistent when email is not configured.
    if (!isEmailConfigured()) {
      request.log.warn(
        { emailDomain: email.split("@")[1] ?? "unknown" },
        "Registration blocked because transactional email is not configured",
      );
      throw new AppError(
        503,
        "EMAIL_NOT_CONFIGURED",
        "Email delivery is not configured. An administrator must set RESEND_API_KEY before registration can be used.",
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw new AppError(
        409,
        "EMAIL_ALREADY_IN_USE",
        "An account with this email already exists",
      );
    }

    const passwordHash = await hashPassword(input.password);
    const code = generateVerificationCode();
    const expiresAt = emailVerificationExpiry();

    let user: { id: string; email: string; name: string | null };
    try {
      user = await prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            email,
            name: input.name ?? null,
            passwordHash,
          },
          select: { id: true, email: true, name: true },
        });
        await tx.emailVerification.create({
          data: {
            userId: created.id,
            codeHash: hashVerificationCode(created.id, code),
            expiresAt,
            lastSentAt: new Date(),
          },
        });
        return created;
      });
    } catch (error) {
      // Two concurrent requests can both pass the pre-check. The unique
      // constraint is the final arbiter; map it to the same clear 409.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new AppError(
          409,
          "EMAIL_ALREADY_IN_USE",
          "An account with this email already exists",
        );
      }
      throw error;
    }

    try {
      await sendVerificationEmail({
        email: user.email,
        name: user.name,
        code,
        expiresAt,
      });
    } catch (error) {
      // Roll the account back so the client can retry registration with the
      // same address. There is no partially usable "unverified but no code"
      // account left behind.
      logSafeError(request.log, "Failed to send verification email", { userId: user.id }, error);
      await prisma.user
        .deleteMany({ where: { id: user.id, emailVerifiedAt: null } })
        .catch((deleteError: unknown) => {
          logSafeError(
            request.log,
            "Failed to roll back unverified account after email failure",
            { userId: user.id },
            deleteError,
          );
        });
      throw new AppError(
        503,
        "EMAIL_DELIVERY_FAILED",
        "We could not send the verification email. Please try again in a moment.",
      );
    }

    // No session is created here: unverified users must not be authenticated.
    return reply.status(201).send({
      data: { user, verificationRequired: true },
    });
  });

  app.post("/login", async (request, reply) => {
    const input = loginSchema.parse(request.body);
    const email = normalizeEmail(input.email);
    enforceRateLimit(`login:${request.ip}:${email}`, LOGIN_LIMIT, AUTH_WINDOW_MS);

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }

    const ok = await verifyPassword(user.passwordHash, input.password);
    if (!ok) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }

    if (!user.emailVerifiedAt) {
      throw new AppError(
        403,
        "EMAIL_NOT_VERIFIED",
        "Verify your email before signing in. You can request a new verification code.",
      );
    }

    const token = createSessionToken();
    const expiresAt = getSessionExpiry();
    await prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: hashSessionToken(token),
        expiresAt,
      },
    });
    setSessionCookie(reply, token, expiresAt);

    return reply.send({
      data: { user: { id: user.id, email: user.email, name: user.name } },
    });
  });

  app.post("/verify-email", async (request, reply) => {
    const input = verifyEmailSchema.parse(request.body);
    const email = normalizeEmail(input.email);
    enforceRateLimit(`verify:${request.ip}:${email}`, VERIFY_LIMIT, AUTH_WINDOW_MS);

    const user = await prisma.user.findUnique({
      where: { email },
      include: { emailVerification: true },
    });

    // Generic response for unknown addresses so verification cannot be used to
    // discover which emails have accounts.
    if (!user) {
      throw new AppError(
        400,
        "INVALID_VERIFICATION_CODE",
        "That code is incorrect or has expired. Request a new code and try again.",
      );
    }

    if (user.emailVerifiedAt) {
      return reply.send({ data: { verified: true, alreadyVerified: true } });
    }

    const record = user.emailVerification;
    if (!record) {
      throw new AppError(
        400,
        "INVALID_VERIFICATION_CODE",
        "That code is incorrect or has expired. Request a new code and try again.",
      );
    }

    const now = new Date();
    if (record.expiresAt.getTime() <= now.getTime()) {
      // Only delete the record this request observed; a concurrent resend may
      // already have replaced it with a fresh code.
      await prisma.emailVerification.deleteMany({
        where: { userId: user.id, expiresAt: { lte: now } },
      });
      throw new AppError(
        410,
        "VERIFICATION_CODE_EXPIRED",
        "That code has expired. Request a new code and try again.",
      );
    }

    if (record.attempts >= VERIFICATION_MAX_ATTEMPTS) {
      throw new AppError(
        429,
        "TOO_MANY_VERIFICATION_ATTEMPTS",
        "Too many incorrect attempts. Request a new code and try again.",
      );
    }

    const candidateHash = hashVerificationCode(user.id, input.code);
    if (!verificationCodeMatches(record.codeHash, candidateHash)) {
      const updated = await prisma.emailVerification.updateMany({
        where: {
          userId: user.id,
          codeHash: record.codeHash,
          expiresAt: record.expiresAt,
          attempts: { lt: VERIFICATION_MAX_ATTEMPTS },
        },
        data: { attempts: { increment: 1 } },
      });
      if (updated.count === 0) {
        throw new AppError(
          429,
          "TOO_MANY_VERIFICATION_ATTEMPTS",
          "Too many incorrect attempts. Request a new code and try again.",
        );
      }
      throw new AppError(
        400,
        "INVALID_VERIFICATION_CODE",
        "That code is incorrect. Check the email and try again.",
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const verified = await tx.user.updateMany({
        where: { id: user.id, emailVerifiedAt: null },
        data: { emailVerifiedAt: now },
      });
      if (verified.count === 0) {
        // Another concurrent request verified first. Treat it as success.
        return { alreadyVerified: true };
      }
      await tx.emailVerification.deleteMany({ where: { userId: user.id } });
      // Defensive: an unverified account must never have had a session, but
      // remove any stale one so the next login starts clean.
      await tx.session.deleteMany({ where: { userId: user.id } });
      return { alreadyVerified: false };
    });

    if (!result.alreadyVerified) {
      // Welcome email is best-effort and must not affect verification success.
      if (isEmailConfigured()) {
        void sendWelcomeEmail({ email: user.email, name: user.name }).catch((error: unknown) => {
          logSafeError(request.log, "Failed to send welcome email", { userId: user.id }, error);
        });
      }
    }

    return reply.send({ data: { verified: true, alreadyVerified: result.alreadyVerified } });
  });

  app.post("/resend-verification", async (request, reply) => {
    const input = resendVerificationSchema.parse(request.body);
    const email = normalizeEmail(input.email);
    const now = Date.now();

    // IP-level limit is safe to enforce: it does not say whether the address
    // exists. The per-address cooldown below is intentionally silent.
    enforceRateLimit(`resend:${request.ip}`, RESEND_IP_LIMIT, RESEND_WINDOW_MS);
    enforceRateLimit(
      `resend-email:${request.ip}:${email}`,
      RESEND_EMAIL_LIMIT,
      RESEND_WINDOW_MS,
    );

    const generic = { data: { accepted: true } };
    const user = await prisma.user.findUnique({
      where: { email },
      include: { emailVerification: true },
    });

    // Unknown or already-verified addresses get the same response. This is
    // deliberate anti-enumeration behaviour.
    if (!user || user.emailVerifiedAt) {
      return reply.status(202).send(generic);
    }

    if (
      user.emailVerification &&
      now - user.emailVerification.lastSentAt.getTime() < VERIFICATION_RESEND_COOLDOWN_MS
    ) {
      return reply.status(202).send(generic);
    }

    if (!isEmailConfigured()) {
      const emailStatus = getEmailConfigurationStatus();
      request.log.error(
        { userId: user.id, reason: emailStatus.reason ?? "unknown" },
        "Cannot resend verification email because transactional email is not configured",
      );
      return reply.status(202).send(generic);
    }

    const code = generateVerificationCode();
    const expiresAt = emailVerificationExpiry(now);
    const codeHash = hashVerificationCode(user.id, code);
    const sentAt = new Date(now);

    // Replace any previous code atomically. The old code stops working the
    // moment the new row is written.
    await prisma.emailVerification.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        codeHash,
        expiresAt,
        attempts: 0,
        lastSentAt: sentAt,
      },
      update: {
        codeHash,
        expiresAt,
        attempts: 0,
        lastSentAt: sentAt,
      },
    });

    try {
      await sendVerificationEmail({
        email: user.email,
        name: user.name,
        code,
        expiresAt,
      });
    } catch (error) {
      logSafeError(request.log, "Failed to resend verification email", { userId: user.id }, error);
      // Remove the undeliverable code so a later request can generate a fresh
      // one immediately, and so no unusable code lingers in the database.
      await prisma.emailVerification
        .deleteMany({ where: { userId: user.id, codeHash } })
        .catch((deleteError: unknown) => {
          logSafeError(
            request.log,
            "Failed to clear undelivered verification code",
            { userId: user.id },
            deleteError,
          );
        });
      // The response remains generic to avoid account enumeration. It does not
      // claim the email was delivered.
      return reply.status(202).send(generic);
    }

    return reply.status(202).send(generic);
  });

  app.get("/session", async (request, reply) => {
    const user = await getSessionUser(request);
    return reply.send({ data: { user } });
  });

  app.post("/logout", async (request, reply) => {
    const token = request.cookies.lm_session;
    if (token) {
      await prisma.session
        .delete({ where: { tokenHash: hashSessionToken(token) } })
        .catch(() => undefined);
    }
    clearSessionCookie(reply);
    return reply.status(204).send();
  });
}
