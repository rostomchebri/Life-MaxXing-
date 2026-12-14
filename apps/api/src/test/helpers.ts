import type { FastifyInstance, InjectOptions } from "fastify";
import { applyTestEnv } from "./env";
import { enableTestEmail, latestVerificationCode } from "./mailbox";

export async function createTestApp(): Promise<FastifyInstance> {
  applyTestEnv();
  const { buildApp } = await import("../build-app");
  return buildApp();
}

export function isTestDatabaseUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const localHost = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    return localHost && /test/i.test(url.pathname);
  } catch {
    return false;
  }
}

export async function resetTestDb() {
  applyTestEnv();
  // Fresh in-memory Resend transport for every test. No real email is sent.
  enableTestEmail();
  const { prisma } = await import("../lib/prisma");
  const dbUrl = process.env.DATABASE_URL ?? "";
  if (!isTestDatabaseUrl(dbUrl)) {
    throw new Error("Refusing to reset a database that is not explicitly marked as a test database");
  }
  await prisma.habitLog.deleteMany();
  await prisma.milestone.deleteMany();
  await prisma.workoutSet.deleteMany();
  await prisma.countryVisit.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.holding.deleteMany();
  await prisma.netWorthSnapshot.deleteMany();
  await prisma.account.deleteMany();
  await prisma.bodyMetric.deleteMany();
  await prisma.workout.deleteMany();
  await prisma.exercise.deleteMany();
  await prisma.trip.deleteMany();
  await prisma.plannedTrip.deleteMany();
  await prisma.habit.deleteMany();
  await prisma.goal.deleteMany();
  await prisma.emailVerification.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();
}

export function extractCookie(setCookie: string | string[] | undefined, name: string): string | undefined {
  const arr = !setCookie ? [] : Array.isArray(setCookie) ? setCookie : [setCookie];
  for (const c of arr) {
    if (c.startsWith(`${name}=`)) return c.split(";")[0];
  }
  return undefined;
}

export function mergeCookies(...cookies: Array<string | undefined>) {
  return cookies.filter(Boolean).join("; ");
}

type JsonInjectOptions = Omit<InjectOptions, "payload" | "headers" | "cookies"> & {
  payload?: unknown;
  headers?: Record<string, string>;
  csrf?: string;
  cookieHeader?: string;
};

export async function injectJson(app: FastifyInstance, opts: JsonInjectOptions) {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.payload !== undefined && !headers["content-type"]) headers["content-type"] = "application/json";
  if (opts.csrf) headers["x-csrf-token"] = opts.csrf;
  if (opts.cookieHeader) headers.cookie = opts.cookieHeader;
  const rest = { ...opts };
  delete rest.payload;
  delete rest.headers;
  delete rest.csrf;
  delete rest.cookieHeader;
  return app.inject({
    ...rest,
    headers,
    ...(opts.payload !== undefined ? { payload: JSON.stringify(opts.payload) } : {}),
  } as InjectOptions);
}

export async function getCsrf(app: FastifyInstance) {
  const csrfRes = await app.inject({ method: "GET", url: "/api/v1/auth/csrf" });
  const csrfCookie = extractCookie(csrfRes.headers["set-cookie"], "lm_csrf");
  return { csrf: csrfCookie?.split("=")[1] ?? "", cookieHeader: csrfCookie ?? "" };
}

export async function registerUser(
  app: FastifyInstance,
  email: string,
  password = "Password123!",
  name = "Test",
) {
  const { csrf, cookieHeader } = await getCsrf(app);
  const registerResponse = await injectJson(app, {
    method: "POST",
    url: "/api/v1/auth/register",
    payload: { email, password, name },
    csrf,
    cookieHeader,
  });
  return { csrf, csrfCookieHeader: cookieHeader, registerResponse };
}

export async function verifyEmail(
  app: FastifyInstance,
  email: string,
  code: string,
  csrf: string,
  cookieHeader: string,
) {
  return injectJson(app, {
    method: "POST",
    url: "/api/v1/auth/verify-email",
    payload: { email, code },
    csrf,
    cookieHeader,
  });
}

export async function loginUser(
  app: FastifyInstance,
  email: string,
  password = "Password123!",
) {
  const { csrf, cookieHeader } = await getCsrf(app);
  const loginResponse = await injectJson(app, {
    method: "POST",
    url: "/api/v1/auth/login",
    payload: { email, password },
    csrf,
    cookieHeader,
  });
  return { csrf, csrfCookieHeader: cookieHeader, loginResponse };
}

/**
 * Register, read the code from the captured (never delivered) email, verify,
 * then sign in. Returns an authenticated cookie header for protected routes.
 */
export async function registerAndLogin(app: FastifyInstance, email: string, password = "Password123!") {
  const registered = await registerUser(app, email, password);
  if (registered.registerResponse.statusCode !== 201) {
    return {
      ...registered,
      cookieHeader: registered.csrfCookieHeader,
      verifyResponse: undefined,
      loginResponse: undefined,
      code: undefined,
    };
  }

  const code = latestVerificationCode(email);
  const verifyResponse = await verifyEmail(
    app,
    email,
    code,
    registered.csrf,
    registered.csrfCookieHeader,
  );
  const login = await loginUser(app, email, password);
  const sessionCookie = extractCookie(login.loginResponse.headers["set-cookie"], "lm_session");
  const cookieHeader = mergeCookies(registered.csrfCookieHeader, sessionCookie);

  return {
    csrf: registered.csrf,
    csrfCookieHeader: registered.csrfCookieHeader,
    cookieHeader,
    registerResponse: registered.registerResponse,
    verifyResponse,
    loginResponse: login.loginResponse,
    code,
  };
}
