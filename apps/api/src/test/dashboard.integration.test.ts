import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import {
  createTestApp,
  extractCookie,
  injectJson,
  mergeCookies,
  registerAndLogin,
  resetTestDb,
} from "./helpers";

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

type AuthCtx = Awaited<ReturnType<typeof registerAndLogin>>;

async function get(path: string, ctx: AuthCtx) {
  return injectJson(app, { method: "GET", url: path, cookieHeader: ctx.cookieHeader });
}

async function mutate(method: "POST" | "PATCH" | "DELETE", path: string, ctx: AuthCtx, payload?: unknown) {
  return injectJson(app, {
    method,
    url: path,
    ...(payload !== undefined ? { payload } : {}),
    csrf: ctx.csrf,
    cookieHeader: ctx.cookieHeader,
  });
}

async function data<T = unknown>(response: Awaited<ReturnType<typeof get>>): Promise<T> {
  expect(response.statusCode).toBe(200);
  return (response.json() as { data: T }).data;
}

function isoDaysAgo(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

describe("authentication integration details", () => {
  it("enforces password rules and returns structured validation errors", async () => {
    const csrfRes = await app.inject({ method: "GET", url: "/api/v1/auth/csrf" });
    const csrfCookie = extractCookie(csrfRes.headers["set-cookie"], "lm_csrf") ?? "";
    const csrf = csrfCookie.split("=")[1] ?? "";

    const weak = await injectJson(app, {
      method: "POST",
      url: "/api/v1/auth/register",
      payload: { email: "weak@example.com", password: "short" },
      csrf,
      cookieHeader: csrfCookie,
    });
    expect(weak.statusCode).toBe(400);
    const weakBody = weak.json() as { error: { code: string; fields?: Record<string, string[]> } };
    expect(weakBody.error.code).toBe("VALIDATION_ERROR");
    expect(weakBody.error.fields?.password).toBeDefined();

    const registered = await registerAndLogin(app, "valid@example.com");
    expect(registered.registerResponse.statusCode).toBe(201);

    const wrongPassword = await injectJson(app, {
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: "valid@example.com", password: "WrongPass123!" },
      csrf,
      cookieHeader: csrfCookie,
    });
    expect(wrongPassword.statusCode).toBe(401);
    expect((wrongPassword.json() as { error: { code: string } }).error.code).toBe("INVALID_CREDENTIALS");

    const missingUser = await injectJson(app, {
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: "nobody@example.com", password: "Password123!" },
      csrf,
      cookieHeader: csrfCookie,
    });
    expect(missingUser.statusCode).toBe(401);
    expect((missingUser.json() as { error: { code: string } }).error.code).toBe("INVALID_CREDENTIALS");
  });

  it("persists a session across app instances and invalidates it after logout", async () => {
    const ctx = await registerAndLogin(app, "persist@example.com");
    expect(ctx.registerResponse.statusCode).toBe(201);

    const secondApp = await createTestApp();
    try {
      const session = await injectJson(secondApp, {
        method: "GET",
        url: "/api/v1/auth/session",
        cookieHeader: ctx.cookieHeader,
      });
      expect(session.statusCode).toBe(200);
      expect((session.json() as { data: { user: { email: string } } }).data.user.email).toBe("persist@example.com");
    } finally {
      await secondApp.close();
    }

    const logout = await mutate("POST", "/api/v1/auth/logout", ctx);
    expect(logout.statusCode).toBe(204);

    const sessionCookie = extractCookie(logout.headers["set-cookie"], "lm_session");
    expect(sessionCookie).toBeDefined();
    const afterLogoutCookie = mergeCookies(
      extractCookie(ctx.cookieHeader.match(/(?:^|;\s*)lm_csrf=[^;]*/)?.[0], "lm_csrf"),
      sessionCookie,
    );
    const afterLogout = await injectJson(app, {
      method: "GET",
      url: "/api/v1/auth/session",
      cookieHeader: afterLogoutCookie,
    });
    expect((afterLogout.json() as { data: { user: unknown } }).data.user).toBeNull();

    const protectedRoute = await get("/api/v1/wealth/accounts", { ...ctx, cookieHeader: afterLogoutCookie });
    expect(protectedRoute.statusCode).toBe(401);
    expect((protectedRoute.json() as { error: { code: string } }).error.code).toBe("UNAUTHORIZED");
  });

  it("rejects CSRF token mismatch and malformed JSON without exposing internals", async () => {
    const ctx = await registerAndLogin(app, "errors@example.com");

    const badCsrf = await injectJson(app, {
      method: "POST",
      url: "/api/v1/wealth/accounts",
      payload: { name: "Account", type: "cash", currency: "USD", balance: 1 },
      csrf: "not-the-cookie-token",
      cookieHeader: ctx.cookieHeader,
    });
    expect(badCsrf.statusCode).toBe(403);
    expect((badCsrf.json() as { error: { code: string } }).error.code).toBe("CSRF_INVALID");

    const malformed = await app.inject({
      method: "POST",
      url: "/api/v1/wealth/accounts",
      headers: {
        "content-type": "application/json",
        "x-csrf-token": ctx.csrf,
        cookie: ctx.cookieHeader,
      },
      payload: "{not valid json",
    });
    expect([400, 415]).toContain(malformed.statusCode);
    const body = malformed.json() as { error: { code: string; message: string } };
    expect(body.error.code).toBeDefined();
    expect(body.error.message).not.toMatch(/stack|prisma|at\s+\/Users/i);
  });
});

describe("dashboard metrics against database data", () => {
  it("derives wealth summary from the latest snapshot and current-month transactions", async () => {
    const ctx = await registerAndLogin(app, "metrics-wealth@example.com");

    expect((await mutate("POST", "/api/v1/wealth/snapshots", ctx, { date: isoDaysAgo(40), amount: 1000, currency: "USD" })).statusCode).toBe(201);
    expect((await mutate("POST", "/api/v1/wealth/snapshots", ctx, { date: isoDaysAgo(5), amount: 1250.75, currency: "EUR" })).statusCode).toBe(201);
    // Use "now" for the current-month rows: `isoDaysAgo(1|2)` crosses into
    // the previous month on the 1st/2nd, which made this assertion date-flaky.
    expect((await mutate("POST", "/api/v1/wealth/transactions", ctx, { date: isoDaysAgo(0), amount: 500, type: "income", currency: "USD" })).statusCode).toBe(201);
    expect((await mutate("POST", "/api/v1/wealth/transactions", ctx, { date: isoDaysAgo(0), amount: 125.25, type: "expense", currency: "USD" })).statusCode).toBe(201);
    expect((await mutate("POST", "/api/v1/wealth/transactions", ctx, { date: isoDaysAgo(60), amount: 900, type: "income", currency: "USD" })).statusCode).toBe(201);

    const summary = await data<{
      netWorth: number;
      currency: string;
      income: number;
      expenses: number;
      netWorthDate: string;
    }>(await get("/api/v1/wealth/summary", ctx));
    expect(summary.netWorth).toBeCloseTo(1250.75);
    expect(summary.currency).toBe("EUR");
    expect(summary.income).toBeCloseTo(500);
    expect(summary.expenses).toBeCloseTo(125.25);
    expect(Math.abs(new Date(summary.netWorthDate).getTime() - new Date(isoDaysAgo(5)).getTime())).toBeLessThan(1000);

    const snapshots = await data(await get("/api/v1/wealth/snapshots", ctx));
    expect(snapshots).toHaveLength(2);
  });

  it("derives fitness summary from real workouts and body metrics", async () => {
    const ctx = await registerAndLogin(app, "metrics-fitness@example.com");

    expect((await mutate("POST", "/api/v1/fitness/workouts", ctx, { date: isoDaysAgo(3), name: "Push" })).statusCode).toBe(201);
    expect((await mutate("POST", "/api/v1/fitness/workouts", ctx, { date: isoDaysAgo(1), name: "Pull" })).statusCode).toBe(201);
    expect((await mutate("POST", "/api/v1/fitness/body-metrics", ctx, { date: isoDaysAgo(2), type: "weight", value: 80.5, unit: "kg" })).statusCode).toBe(201);
    expect((await mutate("POST", "/api/v1/fitness/body-metrics", ctx, { date: isoDaysAgo(1), type: "body_fat", value: 18, unit: "%" })).statusCode).toBe(201);

    const summary = await data(await get("/api/v1/fitness/summary", ctx));
    expect(summary).toEqual({ workouts: 2, metrics: 2, prs: 0 });

    const workouts = await data(await get("/api/v1/fitness/workouts", ctx));
    expect(workouts).toHaveLength(2);
    const metrics = await data(await get("/api/v1/fitness/body-metrics", ctx));
    expect(metrics).toHaveLength(2);
  });

  it("derives travel summary with unique countries and user isolation", async () => {
    const a = await registerAndLogin(app, "metrics-travel-a@example.com");
    const b = await registerAndLogin(app, "metrics-travel-b@example.com");

    const trip = await mutate("POST", "/api/v1/travel/trips", a, { name: "Japan", startDate: isoDaysAgo(20) });
    expect(trip.statusCode).toBe(201);
    const tripId = (trip.json() as { data: { id: string } }).data.id;
    expect((await mutate("POST", "/api/v1/travel/countries", a, { country: "Japan", tripId })).statusCode).toBe(201);
    expect((await mutate("POST", "/api/v1/travel/countries", a, { country: "japan " })).statusCode).toBe(201);
    expect((await mutate("POST", "/api/v1/travel/countries", a, { country: "Korea" })).statusCode).toBe(201);
    expect((await mutate("POST", "/api/v1/travel/planned", a, { destination: "Italy" })).statusCode).toBe(201);

    expect(await data(await get("/api/v1/travel/summary", a))).toEqual({ countries: 2, trips: 1, planned: 1 });
    expect(await data(await get("/api/v1/travel/summary", b))).toEqual({ countries: 0, trips: 0, planned: 0 });

    const foreignTripLink = await mutate("POST", "/api/v1/travel/countries", b, { country: "France", tripId });
    expect(foreignTripLink.statusCode).toBe(404);
  });

  it("derives habit summary from active habits and today's completed logs", async () => {
    const ctx = await registerAndLogin(app, "metrics-habits@example.com");

    const active = await mutate("POST", "/api/v1/habits/", ctx, { name: "Read", active: true });
    expect(active.statusCode).toBe(201);
    const activeId = (active.json() as { data: { id: string } }).data.id;
    const inactive = await mutate("POST", "/api/v1/habits/", ctx, { name: "Old habit", active: false });
    expect(inactive.statusCode).toBe(201);

    const today = new Date().toISOString();
    expect((await mutate("POST", "/api/v1/habits/logs", ctx, { habitId: activeId, date: today, completed: true })).statusCode).toBe(201);
    // Upsert on the same habit/day must update, not duplicate.
    expect((await mutate("POST", "/api/v1/habits/logs", ctx, { habitId: activeId, date: today, completed: false })).statusCode).toBe(201);
    expect((await mutate("POST", "/api/v1/habits/logs", ctx, { habitId: activeId, date: today, completed: true })).statusCode).toBe(201);

    const summary = await data<{ active: number; completedToday: number; streak: number }>(
      await get("/api/v1/habits/summary", ctx),
    );
    expect(summary.active).toBe(1);
    expect(summary.completedToday).toBe(1);
    expect(summary.streak).toBeGreaterThanOrEqual(1);

    const logs = await data(await get("/api/v1/habits/logs", ctx));
    expect(logs).toHaveLength(1);
  });

  it("derives goal summary from active goals and milestone completion", async () => {
    const ctx = await registerAndLogin(app, "metrics-goals@example.com");

    const goal = await mutate("POST", "/api/v1/goals/", ctx, { title: "Save", status: "active", linkedModule: "WEALTH" });
    expect(goal.statusCode).toBe(201);
    const goalId = (goal.json() as { data: { id: string } }).data.id;
    const milestone1 = await mutate("POST", "/api/v1/goals/milestones", ctx, { goalId, title: "First", completed: false });
    expect(milestone1.statusCode).toBe(201);
    const milestone2 = await mutate("POST", "/api/v1/goals/milestones", ctx, { goalId, title: "Second", completed: false });
    expect(milestone2.statusCode).toBe(201);
    const milestone1Id = (milestone1.json() as { data: { id: string } }).data.id;

    expect((await mutate("PATCH", `/api/v1/goals/milestones/${milestone1Id}`, ctx, { completed: true })).statusCode).toBe(200);

    expect(await data(await get("/api/v1/goals/summary", ctx))).toEqual({ active: 1, completedMilestones: 1, totalMilestones: 2 });
  });

  it("counts fitness personal records from weighted sets with user and unit isolation", async () => {
    const ctx = await registerAndLogin(app, "metrics-prs@example.com");
    const other = await registerAndLogin(app, "metrics-prs-other@example.com");

    async function createExercise(owner: AuthCtx, name: string) {
      const response = await mutate("POST", "/api/v1/fitness/exercises", owner, { name });
      expect(response.statusCode).toBe(201);
      return (response.json() as { data: { id: string } }).data.id;
    }
    async function createWorkout(owner: AuthCtx, date: string) {
      const response = await mutate("POST", "/api/v1/fitness/workouts", owner, { date });
      expect(response.statusCode).toBe(201);
      return (response.json() as { data: { id: string } }).data.id;
    }
    async function addSet(
      owner: AuthCtx,
      workoutId: string,
      exerciseId: string,
      payload: { reps?: number; weight?: number; unit?: string },
    ) {
      const response = await mutate("POST", "/api/v1/fitness/sets", owner, { workoutId, exerciseId, ...payload });
      expect(response.statusCode).toBe(201);
    }

    const bench = await createExercise(ctx, "Bench Press");
    const squat = await createExercise(ctx, "Squat");
    const workout1 = await createWorkout(ctx, isoDaysAgo(10));
    const workout2 = await createWorkout(ctx, isoDaysAgo(5));

    // Baseline records and a repeated/equal weight that must not count again.
    await addSet(ctx, workout1, bench, { weight: 100, unit: "kg", reps: 5 });
    await addSet(ctx, workout1, bench, { weight: 100, unit: "kg", reps: 5 });
    await addSet(ctx, workout1, bench, { unit: "kg", reps: 10 }); // no weight: ignored
    await addSet(ctx, workout1, squat, { weight: 50, unit: "kg", reps: 8 });

    // A lower weight is ignored, a strict improvement counts, and a different
    // unit is tracked as a separate record.
    await addSet(ctx, workout2, bench, { weight: 90, unit: "kg", reps: 5 });
    await addSet(ctx, workout2, bench, { weight: 110, unit: "KG", reps: 3 });
    await addSet(ctx, workout2, bench, { weight: 110, unit: "lb", reps: 8 });
    await addSet(ctx, workout2, squat, { weight: 50, unit: "kg", reps: 8 });

    // Another user's heavier set must never affect this user's PR count.
    const otherExercise = await createExercise(other, "Bench Press");
    const otherWorkout = await createWorkout(other, isoDaysAgo(20));
    await addSet(other, otherWorkout, otherExercise, { weight: 500, unit: "kg", reps: 1 });

    const summary = await data<{ workouts: number; metrics: number; prs: number }>(
      await get("/api/v1/fitness/summary", ctx),
    );
    expect(summary).toEqual({ workouts: 2, metrics: 0, prs: 4 });

    const noData = await registerAndLogin(app, "metrics-prs-empty@example.com");
    expect(await data(await get("/api/v1/fitness/summary", noData))).toEqual({ workouts: 0, metrics: 0, prs: 0 });
  });
});
