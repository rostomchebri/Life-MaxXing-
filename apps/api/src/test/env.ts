export const testEnv = {
  DATABASE_URL:
    process.env.TEST_DATABASE_URL ??
    process.env.DATABASE_URL ??
    "postgresql://postgres:postgres@localhost:5433/life_maxxing_test?schema=public",
  SESSION_SECRET: process.env.SESSION_SECRET ?? "test-session-secret-change-me-123456",
  WEB_ORIGIN: process.env.WEB_ORIGIN ?? "http://localhost:5173",
  PORT: Number(process.env.PORT ?? 3001),
  NODE_ENV: "test" as const,
};

export function applyTestEnv() {
  process.env.DATABASE_URL = testEnv.DATABASE_URL;
  process.env.SESSION_SECRET = testEnv.SESSION_SECRET;
  process.env.WEB_ORIGIN = testEnv.WEB_ORIGIN;
  process.env.PORT = String(testEnv.PORT);
  process.env.NODE_ENV = "test";
}
