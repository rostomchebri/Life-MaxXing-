import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance, LightMyRequestResponse } from "fastify";
import {
  createTestApp,
  extractCookie,
  getCsrf,
  injectJson,
  loginUser,
  registerAndLogin,
  registerUser,
  resetTestDb,
  verifyEmail,
} from "./helpers";
import {
  disableTestEmailConfiguration,
  emailsTo,
  failTestEmail,
  latestEmailTo,
  latestVerificationCode,
} from "./mailbox";

let app: FastifyInstance;

beforeAll(async () => {
  app = await createTestApp();
});

beforeEach(async () => {
  await resetTestDb();
});

afterAll(async () => {
  await app.close();
  const { prisma } = await import("../lib/prisma");
  await prisma.$disconnect();
});

function dataOf<T>(response: LightMyRequestResponse): T {
  return (response.json() as { data: T }).data;
}

async function prismaClient() {
  return (await import("../lib/prisma")).prisma;
}

async function expireCooldown(email: string) {
  const prisma = await prismaClient();
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  await prisma.emailVerification.update({
    where: { userId: user.id },
    data: { lastSentAt: new Date(Date.now() - 2 * 60 * 1000) },
  });
}

describe("registration", () => {
  it("creates an unverified account, stores only a hash, sends one email, and creates no session", async () => {
    const email = "reg-success@example.com";
    const { registerResponse } = await registerUser(app, email, "Password123!", "Ada");

    expect(registerResponse.statusCode).toBe(201);
    expect(extractCookie(registerResponse.headers["set-cookie"], "lm_session")).toBeFalsy();

    const body = registerResponse.json() as {
      data: { user: Record<string, unknown>; verificationRequired: boolean };
    };
    expect(body.data.verificationRequired).toBe(true);
    expect(body.data.user).toMatchObject({ email, name: "Ada" });
    expect(body.data.user).not.toHaveProperty("passwordHash");
    expect(JSON.stringify(body)).not.toContain("Password123!");

    const prisma = await prismaClient();
    const user = await prisma.user.findUniqueOrThrow({
      where: { email },
      include: { emailVerification: true },
    });
    expect(user.emailVerifiedAt).toBeNull();
    expect(user.emailVerification).toBeTruthy();
    expect(user.emailVerification?.codeHash).toMatch(/^[a-f0-9]{64}$/);

    const deliveredCode = latestVerificationCode(email);
    expect(user.emailVerification?.codeHash).not.toBe(deliveredCode);

    const messages = emailsTo(email);
    expect(messages).toHaveLength(1);
    expect(messages[0]?.subject).toBe("Verify your Life Maxxing email");
    expect(messages[0]?.text).toContain(deliveredCode);

    expect(await prisma.session.count({ where: { user: { email } } })).toBe(0);
  });

  it("rejects invalid emails and weak passwords without creating an account", async () => {
    const badEmail = await registerUser(app, "not-an-email@");
    expect(badEmail.registerResponse.statusCode).toBe(400);
    expect(badEmail.registerResponse.json()).toMatchObject({
      error: { code: "VALIDATION_ERROR" },
    });

    const weak = await registerUser(app, "weak@example.com", "short");
    expect(weak.registerResponse.statusCode).toBe(400);

    const prisma = await prismaClient();
    expect(await prisma.user.count()).toBe(0);
  });

  it("rejects duplicate registration, including for an existing unverified account", async () => {
    const email = "duplicate@example.com";
    const first = await registerUser(app, email);
    expect(first.registerResponse.statusCode).toBe(201);

    const second = await registerUser(app, email);
    expect(second.registerResponse.statusCode).toBe(409);
    expect(second.registerResponse.json()).toMatchObject({
      error: { code: "EMAIL_ALREADY_IN_USE" },
    });

    const prisma = await prismaClient();
    expect(await prisma.user.count({ where: { email } })).toBe(1);
    expect(await prisma.emailVerification.count({ where: { user: { email } } })).toBe(1);
  });

  it("rolls back when the database transaction fails", async () => {
    const prisma = await prismaClient();
    const spy = vi
      .spyOn(prisma, "$transaction")
      .mockRejectedValueOnce(new Error("simulated database outage"));

    try {
      const result = await registerUser(app, "db-failure@example.com");
      expect(result.registerResponse.statusCode).toBe(500);
      expect(result.registerResponse.json()).toMatchObject({
        error: { code: "INTERNAL_ERROR" },
      });
    } finally {
      spy.mockRestore();
    }

    expect(await prisma.user.count({ where: { email: "db-failure@example.com" } })).toBe(0);
  });

  it("rolls back the account when Resend delivery fails", async () => {
    failTestEmail();
    const email = "email-failure@example.com";
    const result = await registerUser(app, email);

    expect(result.registerResponse.statusCode).toBe(503);
    expect(result.registerResponse.json()).toMatchObject({
      error: { code: "EMAIL_DELIVERY_FAILED" },
    });

    const prisma = await prismaClient();
    expect(await prisma.user.count({ where: { email } })).toBe(0);
    expect(await prisma.emailVerification.count({ where: { user: { email } } })).toBe(0);
  });

  it("refuses registration when Resend is not configured", async () => {
    disableTestEmailConfiguration();
    const email = "not-configured@example.com";
    const result = await registerUser(app, email);

    expect(result.registerResponse.statusCode).toBe(503);
    expect(result.registerResponse.json()).toMatchObject({
      error: { code: "EMAIL_NOT_CONFIGURED" },
    });

    const prisma = await prismaClient();
    expect(await prisma.user.count({ where: { email } })).toBe(0);
    expect(emailsTo(email)).toHaveLength(0);
  });
});

describe("email verification", () => {
  it("verifies the correct code atomically, invalidates it, and allows login", async () => {
    const email = "verify-correct@example.com";
    const registered = await registerUser(app, email);
    const code = latestVerificationCode(email);

    const verify = await verifyEmail(app, email, code, registered.csrf, registered.csrfCookieHeader);
    expect(verify.statusCode).toBe(200);
    expect(dataOf<{ verified: boolean; alreadyVerified: boolean }>(verify)).toEqual({
      verified: true,
      alreadyVerified: false,
    });

    const prisma = await prismaClient();
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(user.emailVerifiedAt).toBeInstanceOf(Date);
    expect(await prisma.emailVerification.count({ where: { userId: user.id } })).toBe(0);
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(0);

    const login = await loginUser(app, email);
    expect(login.loginResponse.statusCode).toBe(200);
    expect(extractCookie(login.loginResponse.headers["set-cookie"], "lm_session")).toBeTruthy();
  });

  it("rejects an incorrect code, counts attempts, and locks the code after the limit", async () => {
    const email = "verify-wrong@example.com";
    const registered = await registerUser(app, email);

    for (let attempt = 1; attempt <= 5; attempt++) {
      const response = await verifyEmail(
        app,
        email,
        "000000",
        registered.csrf,
        registered.csrfCookieHeader,
      );
      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({
        error: { code: "INVALID_VERIFICATION_CODE" },
      });
    }

    const sixth = await verifyEmail(app, email, "000000", registered.csrf, registered.csrfCookieHeader);
    expect(sixth.statusCode).toBe(429);
    expect(sixth.json()).toMatchObject({
      error: { code: "TOO_MANY_VERIFICATION_ATTEMPTS" },
    });

    const correct = await verifyEmail(
      app,
      email,
      latestVerificationCode(email),
      registered.csrf,
      registered.csrfCookieHeader,
    );
    expect(correct.statusCode).toBe(429);

    const prisma = await prismaClient();
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(user.emailVerifiedAt).toBeNull();
    expect((await prisma.emailVerification.findUniqueOrThrow({ where: { userId: user.id } })).attempts).toBe(5);
  });

  it("rejects expired codes and removes the expired record", async () => {
    const email = "verify-expired@example.com";
    const registered = await registerUser(app, email);
    const code = latestVerificationCode(email);

    const prisma = await prismaClient();
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    await prisma.emailVerification.update({
      where: { userId: user.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const response = await verifyEmail(
      app,
      email,
      code,
      registered.csrf,
      registered.csrfCookieHeader,
    );
    expect(response.statusCode).toBe(410);
    expect(response.json()).toMatchObject({
      error: { code: "VERIFICATION_CODE_EXPIRED" },
    });
    expect(await prisma.emailVerification.count({ where: { userId: user.id } })).toBe(0);
    expect((await prisma.user.findUniqueOrThrow({ where: { email } })).emailVerifiedAt).toBeNull();
  });

  it("invalidates the previous code when a new one is issued and enforces the resend cooldown", async () => {
    const email = "verify-resend@example.com";
    const registered = await registerUser(app, email);
    const firstCode = latestVerificationCode(email);

    const immediate = await injectJson(app, {
      method: "POST",
      url: "/api/v1/auth/resend-verification",
      payload: { email },
      csrf: registered.csrf,
      cookieHeader: registered.csrfCookieHeader,
    });
    expect(immediate.statusCode).toBe(202);
    expect(emailsTo(email)).toHaveLength(1);

    await expireCooldown(email);
    const resent = await injectJson(app, {
      method: "POST",
      url: "/api/v1/auth/resend-verification",
      payload: { email },
      csrf: registered.csrf,
      cookieHeader: registered.csrfCookieHeader,
    });
    expect(resent.statusCode).toBe(202);
    expect(dataOf<{ accepted: boolean }>(resent)).toEqual({ accepted: true });
    expect(emailsTo(email)).toHaveLength(2);

    const secondCode = latestVerificationCode(email);
    expect(secondCode).not.toBe(firstCode);

    const oldCode = await verifyEmail(
      app,
      email,
      firstCode,
      registered.csrf,
      registered.csrfCookieHeader,
    );
    expect(oldCode.statusCode).toBe(400);

    const newCode = await verifyEmail(
      app,
      email,
      secondCode,
      registered.csrf,
      registered.csrfCookieHeader,
    );
    expect(newCode.statusCode).toBe(200);
  });

  it("handles an already-verified account and prevents code reuse", async () => {
    const email = "verify-twice@example.com";
    const registered = await registerUser(app, email);
    const code = latestVerificationCode(email);

    const first = await verifyEmail(app, email, code, registered.csrf, registered.csrfCookieHeader);
    expect(first.statusCode).toBe(200);

    const second = await verifyEmail(app, email, code, registered.csrf, registered.csrfCookieHeader);
    expect(second.statusCode).toBe(200);
    expect(dataOf<{ alreadyVerified: boolean }>(second)).toEqual({
      verified: true,
      alreadyVerified: true,
    });
  });

  it("is safe when the same correct code is submitted concurrently", async () => {
    const email = "verify-concurrent@example.com";
    const registered = await registerUser(app, email);
    const code = latestVerificationCode(email);

    const [a, b] = await Promise.all([
      verifyEmail(app, email, code, registered.csrf, registered.csrfCookieHeader),
      verifyEmail(app, email, code, registered.csrf, registered.csrfCookieHeader),
    ]);
    expect([a.statusCode, b.statusCode]).toEqual([200, 200]);

    const results = [a, b].map(
      (response) => dataOf<{ alreadyVerified: boolean }>(response).alreadyVerified,
    );
    expect(results.filter(Boolean)).toHaveLength(1);

    const prisma = await prismaClient();
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(user.emailVerifiedAt).toBeInstanceOf(Date);
    expect(await prisma.emailVerification.count({ where: { userId: user.id } })).toBe(0);
  });
});

describe("resend verification", () => {
  it("never reveals whether an address has an account", async () => {
    const csrf = await getCsrf(app);
    const unknown = await injectJson(app, {
      method: "POST",
      url: "/api/v1/auth/resend-verification",
      payload: { email: "nobody@example.com" },
      csrf: csrf.csrf,
      cookieHeader: csrf.cookieHeader,
    });
    expect(unknown.statusCode).toBe(202);
    expect(dataOf<{ accepted: boolean }>(unknown)).toEqual({ accepted: true });

    const email = "verified-domain@example.com";
    const registered = await registerAndLogin(app, email);
    const before = emailsTo(email).length;
    const verified = await injectJson(app, {
      method: "POST",
      url: "/api/v1/auth/resend-verification",
      payload: { email },
      csrf: registered.csrf,
      cookieHeader: registered.csrfCookieHeader,
    });
    expect(verified.statusCode).toBe(202);
    // A verified account receives no new verification email.
    expect(emailsTo(email)).toHaveLength(before);
  });

  it("keeps the response generic when Resend fails during a resend", async () => {
    const email = "resend-failure@example.com";
    const registered = await registerUser(app, email);
    await expireCooldown(email);
    failTestEmail();

    const response = await injectJson(app, {
      method: "POST",
      url: "/api/v1/auth/resend-verification",
      payload: { email },
      csrf: registered.csrf,
      cookieHeader: registered.csrfCookieHeader,
    });
    expect(response.statusCode).toBe(202);
    expect(dataOf<{ accepted: boolean }>(response)).toEqual({ accepted: true });

    const prisma = await prismaClient();
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(await prisma.emailVerification.count({ where: { userId: user.id } })).toBe(0);
  });

  it("keeps the response generic when Resend is not configured", async () => {
    const email = "resend-unconfigured@example.com";
    const registered = await registerUser(app, email);
    await expireCooldown(email);
    disableTestEmailConfiguration();

    const response = await injectJson(app, {
      method: "POST",
      url: "/api/v1/auth/resend-verification",
      payload: { email },
      csrf: registered.csrf,
      cookieHeader: registered.csrfCookieHeader,
    });
    expect(response.statusCode).toBe(202);
    expect(latestEmailTo(email)).toBeUndefined();
  });
});

describe("login and session security", () => {
  it("blocks login for an unverified account and creates no session", async () => {
    const email = "unverified-login@example.com";
    await registerUser(app, email);
    const login = await loginUser(app, email);

    expect(login.loginResponse.statusCode).toBe(403);
    expect(login.loginResponse.json()).toMatchObject({
      error: { code: "EMAIL_NOT_VERIFIED" },
    });
    expect(extractCookie(login.loginResponse.headers["set-cookie"], "lm_session")).toBeFalsy();

    const prisma = await prismaClient();
    expect(await prisma.session.count({ where: { user: { email } } })).toBe(0);
  });

  it("rejects incorrect passwords and never returns password material", async () => {
    const email = "wrong-password@example.com";
    await registerAndLogin(app, email);
    const bad = await loginUser(app, email, "WrongPassword123!");
    expect(bad.loginResponse.statusCode).toBe(401);
    expect(JSON.stringify(bad.loginResponse.json())).not.toContain("passwordHash");

    const good = await loginUser(app, email);
    expect(good.loginResponse.statusCode).toBe(200);
    const body = JSON.stringify(good.loginResponse.json());
    expect(body).not.toContain("passwordHash");
    expect(body).not.toContain("Password123!");
  });

  it("persists a session across requests and clears it on logout", async () => {
    const email = "session-persist@example.com";
    const auth = await registerAndLogin(app, email);

    const before = await injectJson(app, {
      method: "GET",
      url: "/api/v1/auth/session",
      cookieHeader: auth.cookieHeader,
    });
    expect(before.statusCode).toBe(200);
    expect(dataOf<{ user: { email: string } | null }>(before).user?.email).toBe(email);

    const logout = await injectJson(app, {
      method: "POST",
      url: "/api/v1/auth/logout",
      csrf: auth.csrf,
      cookieHeader: auth.cookieHeader,
    });
    expect(logout.statusCode).toBe(204);

    const after = await injectJson(app, {
      method: "GET",
      url: "/api/v1/auth/session",
      cookieHeader: auth.cookieHeader,
    });
    expect(dataOf<{ user: unknown }>(after).user).toBeNull();
  });

  it("rejects sessions belonging to unverified accounts", async () => {
    const email = "legacy-unverified-session@example.com";
    const registered = await registerUser(app, email);
    expect(registered.registerResponse.statusCode).toBe(201);

    const prisma = await prismaClient();
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    const token = "legacy-session-token";
    const { createHash } = await import("node:crypto");
    await prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: createHash("sha256").update(token).digest("hex"),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    const csrf = await getCsrf(app);
    const session = await injectJson(app, {
      method: "GET",
      url: "/api/v1/auth/session",
      cookieHeader: `lm_session=${token}; ${csrf.cookieHeader}`,
    });
    expect(session.statusCode).toBe(200);
    expect(dataOf<{ user: unknown }>(session).user).toBeNull();
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(0);
  });

  it("protects private routes from unauthenticated and cross-user access", async () => {
    const anonymous = await app.inject({ method: "GET", url: "/api/v1/wealth/accounts" });
    expect(anonymous.statusCode).toBe(401);

    const a = await registerAndLogin(app, "isolation-a@example.com");
    const b = await registerAndLogin(app, "isolation-b@example.com");
    const created = await injectJson(app, {
      method: "POST",
      url: "/api/v1/wealth/accounts",
      payload: { name: "Private", type: "cash", currency: "USD", balance: 10 },
      csrf: a.csrf,
      cookieHeader: a.cookieHeader,
    });
    expect(created.statusCode).toBe(201);

    const bList = await injectJson(app, {
      method: "GET",
      url: "/api/v1/wealth/accounts",
      cookieHeader: b.cookieHeader,
    });
    expect(dataOf<Array<{ name: string }>>(bList)).toHaveLength(0);
  });
});
