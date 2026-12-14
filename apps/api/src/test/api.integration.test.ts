import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance, LightMyRequestResponse } from "fastify";
import {
  createTestApp,
  extractCookie,
  injectJson,
  mergeCookies,
  registerAndLogin,
  resetTestDb,
} from "./helpers";
import { latestVerificationCode } from "./mailbox";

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

type IdRecord = { id: string };

async function getCsrf() {
  const res = await app.inject({ method: "GET", url: "/api/v1/auth/csrf" });
  const csrfCookie = extractCookie(res.headers["set-cookie"], "lm_csrf");
  return { csrf: csrfCookie?.split("=")[1] ?? "", cookieHeader: csrfCookie ?? "" };
}

function dataOf<T>(response: LightMyRequestResponse): T {
  return (response.json() as { data: T }).data;
}

function idOf(response: LightMyRequestResponse): string {
  return dataOf<IdRecord>(response).id;
}

describe("auth", () => {
  it("registers, returns session, logs out, and logs in", async () => {
    const email = "user1@example.com";
    const { csrf, cookieHeader, registerResponse } = await registerAndLogin(app, email);
    expect(registerResponse.statusCode).toBe(201);
    expect(dataOf<{ user: { email: string } }>(registerResponse).user.email).toBe(email);

    const session = await injectJson(app, { method: "GET", url: "/api/v1/auth/session", cookieHeader });
    expect(session.statusCode).toBe(200);
    expect(dataOf<{ user: { email: string } }>(session).user.email).toBe(email);

    const logout = await injectJson(app, { method: "POST", url: "/api/v1/auth/logout", csrf, cookieHeader });
    expect(logout.statusCode).toBe(204);

    const { csrf: csrf2, cookieHeader: csrfCookie } = await getCsrf();
    const login = await injectJson(app, {
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email, password: "Password123!" },
      csrf: csrf2,
      cookieHeader: csrfCookie,
    });
    expect(login.statusCode).toBe(200);
    const sessionCookie = extractCookie(login.headers["set-cookie"], "lm_session");
    const cookieHeader2 = mergeCookies(csrfCookie, sessionCookie);
    const session2 = await injectJson(app, { method: "GET", url: "/api/v1/auth/session", cookieHeader: cookieHeader2 });
    expect(dataOf<{ user: { email: string } }>(session2).user.email).toBe(email);
  });

  it("rejects invalid credentials, duplicate registration, and invalid payloads", async () => {
    const email = "dup@example.com";
    await registerAndLogin(app, email);
    const csrf = await getCsrf();
    const dup = await injectJson(app, { method: "POST", url: "/api/v1/auth/register", payload: { email, password: "Password123!" }, csrf: csrf.csrf, cookieHeader: csrf.cookieHeader });
    expect(dup.statusCode).toBe(409);
    const badLogin = await injectJson(app, { method: "POST", url: "/api/v1/auth/login", payload: { email, password: "wrongpass123" }, csrf: csrf.csrf, cookieHeader: csrf.cookieHeader });
    expect(badLogin.statusCode).toBe(401);
    const badPayload = await injectJson(app, { method: "POST", url: "/api/v1/auth/register", payload: { email: "not-an-email", password: "short" }, csrf: csrf.csrf, cookieHeader: csrf.cookieHeader });
    expect(badPayload.statusCode).toBe(400);
  });

  it("handles concurrent registration of the same email without a 500", async () => {
    const { csrf, cookieHeader } = await getCsrf();
    const email = "concurrent-register@example.com";
    const payload = { email, password: "Password123!", name: "Concurrent" };

    // Fire both requests at once so they both pass the pre-check before either
    // commits. The unique constraint is the final arbiter and must map to 409.
    const [a, b] = await Promise.all([
      injectJson(app, { method: "POST", url: "/api/v1/auth/register", payload, csrf, cookieHeader }),
      injectJson(app, { method: "POST", url: "/api/v1/auth/register", payload, csrf, cookieHeader }),
    ]);

    const statuses = [a.statusCode, b.statusCode].sort();
    expect(statuses).toEqual([201, 409]);
    for (const res of [a, b]) {
      if (res.statusCode === 409) {
        expect(res.json()).toMatchObject({ error: { code: "EMAIL_ALREADY_IN_USE" } });
      } else {
        // Registration must not authenticate before verification.
        expect(extractCookie(res.headers["set-cookie"], "lm_session")).toBeFalsy();
      }
    }

    const { prisma } = await import("../lib/prisma");
    expect(await prisma.user.count({ where: { email } })).toBe(1);
    expect(await prisma.emailVerification.count({ where: { user: { email } } })).toBe(1);
    expect(await prisma.session.count({ where: { user: { email } } })).toBe(0);

    const code = latestVerificationCode(email);
    const verify = await injectJson(app, {
      method: "POST",
      url: "/api/v1/auth/verify-email",
      payload: { email, code },
      csrf,
      cookieHeader,
    });
    expect(verify.statusCode).toBe(200);

    const login = await injectJson(app, {
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email, password: "Password123!" },
      csrf,
      cookieHeader,
    });
    expect(login.statusCode).toBe(200);
    expect(extractCookie(login.headers["set-cookie"], "lm_session")).toBeTruthy();
  });

  it("scopes registration rate limiting per email instead of per IP", async () => {
    const { csrf, cookieHeader } = await getCsrf();
    // Exhaust the bucket for one email on this IP.
    for (let i = 0; i < 21; i++) {
      await injectJson(app, {
        method: "POST",
        url: "/api/v1/auth/register",
        payload: { email: "rate-limited@example.com", password: "Password123!" },
        csrf,
        cookieHeader,
      });
    }
    const limited = await injectJson(app, {
      method: "POST",
      url: "/api/v1/auth/register",
      payload: { email: "rate-limited@example.com", password: "Password123!" },
      csrf,
      cookieHeader,
    });
    expect(limited.statusCode).toBe(429);

    // A different email from the same IP must still be able to register.
    const other = await injectJson(app, {
      method: "POST",
      url: "/api/v1/auth/register",
      payload: { email: "unaffected@example.com", password: "Password123!" },
      csrf,
      cookieHeader,
    });
    expect(other.statusCode).toBe(201);
  });

  it("requires authentication and CSRF for protected mutations", async () => {
    const unauth = await app.inject({ method: "GET", url: "/api/v1/wealth/accounts" });
    expect(unauth.statusCode).toBe(401);
    const a = await registerAndLogin(app, "csrf@example.com");
    const noCsrf = await injectJson(app, { method: "POST", url: "/api/v1/wealth/accounts", payload: { name: "X", type: "cash", currency: "USD", balance: 1 }, cookieHeader: a.cookieHeader });
    expect(noCsrf.statusCode).toBe(403);
  });
});

describe("wealth", () => {
  it("supports CRUD, validation, persistence, and user isolation", async () => {
    const a = await registerAndLogin(app, "wa@example.com");
    const b = await registerAndLogin(app, "wb@example.com");

    const bad = await injectJson(app, { method: "POST", url: "/api/v1/wealth/accounts", payload: { name: "", type: "cash", currency: "USD", balance: "x" }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(bad.statusCode).toBe(400);

    const create = await injectJson(app, { method: "POST", url: "/api/v1/wealth/accounts", payload: { name: "A Checking", type: "checking", currency: "usd", balance: 100 }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(create.statusCode).toBe(201);
    const accountId = idOf(create);
    expect(dataOf<{ currency: string }>(create).currency).toBe("USD");

    const snap = await injectJson(app, { method: "POST", url: "/api/v1/wealth/snapshots", payload: { date: "2026-01-01", amount: 1000, currency: "USD" }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(snap.statusCode).toBe(201);
    const snapId = idOf(snap);

    const tx = await injectJson(app, { method: "POST", url: "/api/v1/wealth/transactions", payload: { date: "2026-01-02", amount: 25.5, currency: "USD", type: "expense", category: "Food", description: "Lunch", accountId }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(tx.statusCode).toBe(201);
    const txId = idOf(tx);

    const holding = await injectJson(app, { method: "POST", url: "/api/v1/wealth/holdings", payload: { symbol: "aapl", name: "Apple", quantity: 2, costBasis: 100, currency: "USD", accountId }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(holding.statusCode).toBe(201);
    const holdingId = idOf(holding);
    expect(dataOf<{ symbol: string }>(holding).symbol).toBe("AAPL");

    const listA = await injectJson(app, { method: "GET", url: "/api/v1/wealth/accounts", cookieHeader: a.cookieHeader });
    expect(listA.statusCode).toBe(200);
    expect(dataOf<IdRecord[]>(listA).some((x) => x.id === accountId)).toBe(true);

    const listB = await injectJson(app, { method: "GET", url: "/api/v1/wealth/accounts", cookieHeader: b.cookieHeader });
    expect(dataOf<IdRecord[]>(listB).find((x) => x.id === accountId)).toBeUndefined();
    const patchAsB = await injectJson(app, { method: "PATCH", url: `/api/v1/wealth/accounts/${accountId}`, payload: { name: "Hacked" }, csrf: b.csrf, cookieHeader: b.cookieHeader });
    expect([403, 404]).toContain(patchAsB.statusCode);
    const delTxAsB = await injectJson(app, { method: "DELETE", url: `/api/v1/wealth/transactions/${txId}`, csrf: b.csrf, cookieHeader: b.cookieHeader });
    expect([403, 404]).toContain(delTxAsB.statusCode);

    const patchAsA = await injectJson(app, { method: "PATCH", url: `/api/v1/wealth/accounts/${accountId}`, payload: { name: "Updated" }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(patchAsA.statusCode).toBe(200);
    expect(dataOf<{ name: string }>(patchAsA).name).toBe("Updated");
    const updSnap = await injectJson(app, { method: "PATCH", url: `/api/v1/wealth/snapshots/${snapId}`, payload: { amount: 1200 }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(updSnap.statusCode).toBe(200);
    const updTx = await injectJson(app, { method: "PATCH", url: `/api/v1/wealth/transactions/${txId}`, payload: { amount: 30 }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(updTx.statusCode).toBe(200);
    const updHolding = await injectJson(app, { method: "PATCH", url: `/api/v1/wealth/holdings/${holdingId}`, payload: { quantity: 3 }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(updHolding.statusCode).toBe(200);

    const missing = await injectJson(app, { method: "PATCH", url: `/api/v1/wealth/accounts/does-not-exist`, payload: { name: "Nope" }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(missing.statusCode).toBe(404);

    expect((await injectJson(app, { method: "DELETE", url: `/api/v1/wealth/holdings/${holdingId}`, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(204);
    expect((await injectJson(app, { method: "DELETE", url: `/api/v1/wealth/transactions/${txId}`, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(204);
    expect((await injectJson(app, { method: "DELETE", url: `/api/v1/wealth/snapshots/${snapId}`, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(204);
    expect((await injectJson(app, { method: "DELETE", url: `/api/v1/wealth/accounts/${accountId}`, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(204);
  });
});

describe("fitness", () => {
  it("supports CRUD, validation, and isolation for exercises/workouts/sets/metrics", async () => {
    const a = await registerAndLogin(app, "fa@example.com");
    const b = await registerAndLogin(app, "fb@example.com");

    const badEx = await injectJson(app, { method: "POST", url: "/api/v1/fitness/exercises", payload: { name: "" }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(badEx.statusCode).toBe(400);

    const ex = await injectJson(app, { method: "POST", url: "/api/v1/fitness/exercises", payload: { name: "Bench", category: "Chest" }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(ex.statusCode).toBe(201);
    const exId = idOf(ex);
    const w = await injectJson(app, { method: "POST", url: "/api/v1/fitness/workouts", payload: { date: "2026-01-03", name: "Push" }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(w.statusCode).toBe(201);
    const wId = idOf(w);
    const set = await injectJson(app, { method: "POST", url: "/api/v1/fitness/sets", payload: { workoutId: wId, exerciseId: exId, reps: 8, weight: 60, unit: "kg" }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(set.statusCode).toBe(201);
    const setId = idOf(set);
    const m = await injectJson(app, { method: "POST", url: "/api/v1/fitness/body-metrics", payload: { date: "2026-01-03", type: "weight", value: 80, unit: "kg" }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(m.statusCode).toBe(201);
    const mId = idOf(m);

    const exercisesB = await injectJson(app, { method: "GET", url: "/api/v1/fitness/exercises", cookieHeader: b.cookieHeader });
    expect(dataOf<IdRecord[]>(exercisesB).find((x) => x.id === exId)).toBeUndefined();
    expect([403, 404]).toContain((await injectJson(app, { method: "PATCH", url: `/api/v1/fitness/exercises/${exId}`, payload: { name: "Hack" }, csrf: b.csrf, cookieHeader: b.cookieHeader })).statusCode);
    expect([403, 404]).toContain((await injectJson(app, { method: "DELETE", url: `/api/v1/fitness/workouts/${wId}`, csrf: b.csrf, cookieHeader: b.cookieHeader })).statusCode);

    expect((await injectJson(app, { method: "PATCH", url: `/api/v1/fitness/exercises/${exId}`, payload: { category: "Press" }, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(200);
    expect((await injectJson(app, { method: "PATCH", url: `/api/v1/fitness/workouts/${wId}`, payload: { name: "Push Day" }, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(200);
    expect((await injectJson(app, { method: "PATCH", url: `/api/v1/fitness/body-metrics/${mId}`, payload: { value: 81 }, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(200);

    expect((await injectJson(app, { method: "PATCH", url: `/api/v1/fitness/exercises/missing`, payload: { name: "X" }, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(404);

    expect((await injectJson(app, { method: "DELETE", url: `/api/v1/fitness/sets/${setId}`, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(204);
    expect((await injectJson(app, { method: "DELETE", url: `/api/v1/fitness/body-metrics/${mId}`, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(204);
    expect((await injectJson(app, { method: "DELETE", url: `/api/v1/fitness/workouts/${wId}`, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(204);
    expect((await injectJson(app, { method: "DELETE", url: `/api/v1/fitness/exercises/${exId}`, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(204);
  });
});

describe("habits", () => {
  it("supports CRUD/logging, validation, and isolation", async () => {
    const a = await registerAndLogin(app, "ha@example.com");
    const b = await registerAndLogin(app, "hb@example.com");
    expect((await injectJson(app, { method: "POST", url: "/api/v1/habits/", payload: { name: "" }, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(400);

    const h = await injectJson(app, { method: "POST", url: "/api/v1/habits/", payload: { name: "Read", description: "Daily", active: true }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(h.statusCode).toBe(201);
    const hId = idOf(h);

    const log = await injectJson(app, { method: "POST", url: "/api/v1/habits/logs", payload: { habitId: hId, date: "2026-01-04", completed: true }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(log.statusCode).toBe(201);
    const logId = idOf(log);

    const habitsB = await injectJson(app, { method: "GET", url: "/api/v1/habits/", cookieHeader: b.cookieHeader });
    expect(dataOf<IdRecord[]>(habitsB).find((x) => x.id === hId)).toBeUndefined();
    expect([403, 404]).toContain((await injectJson(app, { method: "PATCH", url: `/api/v1/habits/${hId}`, payload: { name: "Hack" }, csrf: b.csrf, cookieHeader: b.cookieHeader })).statusCode);
    expect([403, 404]).toContain((await injectJson(app, { method: "DELETE", url: `/api/v1/habits/logs/${logId}`, csrf: b.csrf, cookieHeader: b.cookieHeader })).statusCode);

    expect((await injectJson(app, { method: "PATCH", url: `/api/v1/habits/${hId}`, payload: { name: "Read books", active: true }, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(200);
    expect((await injectJson(app, { method: "PATCH", url: `/api/v1/habits/${hId}`, payload: {}, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(400);
    expect((await injectJson(app, { method: "PATCH", url: `/api/v1/habits/missing`, payload: { name: "X" }, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(404);

    expect((await injectJson(app, { method: "DELETE", url: `/api/v1/habits/logs/${logId}`, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(204);
    expect((await injectJson(app, { method: "DELETE", url: `/api/v1/habits/${hId}`, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(204);
  });
});

describe("goals", () => {
  it("supports CRUD, milestones, validation, and isolation", async () => {
    const a = await registerAndLogin(app, "ga@example.com");
    const b = await registerAndLogin(app, "gb@example.com");
    expect((await injectJson(app, { method: "POST", url: "/api/v1/goals/", payload: { title: "" }, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(400);

    const g = await injectJson(app, { method: "POST", url: "/api/v1/goals/", payload: { title: "Save", description: "Emergency fund", status: "active", targetDate: "2026-12-31" }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(g.statusCode).toBe(201);
    const gId = idOf(g);
    const ms = await injectJson(app, { method: "POST", url: "/api/v1/goals/milestones", payload: { goalId: gId, title: "1k", dueDate: "2026-06-01" }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(ms.statusCode).toBe(201);
    const msId = idOf(ms);

    const goalsB = await injectJson(app, { method: "GET", url: "/api/v1/goals/", cookieHeader: b.cookieHeader });
    expect(dataOf<IdRecord[]>(goalsB).find((x) => x.id === gId)).toBeUndefined();
    expect([403, 404]).toContain((await injectJson(app, { method: "PATCH", url: `/api/v1/goals/${gId}`, payload: { title: "Hack" }, csrf: b.csrf, cookieHeader: b.cookieHeader })).statusCode);
    expect([403, 404]).toContain((await injectJson(app, { method: "PATCH", url: `/api/v1/goals/milestones/${msId}`, payload: { completed: true }, csrf: b.csrf, cookieHeader: b.cookieHeader })).statusCode);

    expect((await injectJson(app, { method: "PATCH", url: `/api/v1/goals/${gId}`, payload: { status: "paused", description: null }, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(200);
    expect((await injectJson(app, { method: "PATCH", url: `/api/v1/goals/milestones/${msId}`, payload: { completed: true }, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(200);
    expect((await injectJson(app, { method: "PATCH", url: `/api/v1/goals/milestones/missing`, payload: { completed: true }, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(404);

    expect((await injectJson(app, { method: "DELETE", url: `/api/v1/goals/milestones/${msId}`, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(204);
    expect((await injectJson(app, { method: "DELETE", url: `/api/v1/goals/${gId}`, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(204);
  });
});

describe("travel", () => {
  it("supports CRUD for trips/planned, country visits, validation, and isolation", async () => {
    const a = await registerAndLogin(app, "ta@example.com");
    const b = await registerAndLogin(app, "tb@example.com");
    expect((await injectJson(app, { method: "POST", url: "/api/v1/travel/trips", payload: { name: "" }, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(400);

    const trip = await injectJson(app, { method: "POST", url: "/api/v1/travel/trips", payload: { name: "Japan", startDate: "2026-04-01", endDate: "2026-04-10", notes: "Spring" }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(trip.statusCode).toBe(201);
    const tripId = idOf(trip);
    const planned = await injectJson(app, { method: "POST", url: "/api/v1/travel/planned", payload: { destination: "Italy", startDate: "2026-09-01" }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(planned.statusCode).toBe(201);
    const plannedId = idOf(planned);
    const visit = await injectJson(app, { method: "POST", url: "/api/v1/travel/countries", payload: { country: "Japan", tripId }, csrf: a.csrf, cookieHeader: a.cookieHeader });
    expect(visit.statusCode).toBe(201);
    const visitId = idOf(visit);

    const tripsB = await injectJson(app, { method: "GET", url: "/api/v1/travel/trips", cookieHeader: b.cookieHeader });
    expect(dataOf<IdRecord[]>(tripsB).find((x) => x.id === tripId)).toBeUndefined();
    expect([403, 404]).toContain((await injectJson(app, { method: "PATCH", url: `/api/v1/travel/trips/${tripId}`, payload: { name: "Hack" }, csrf: b.csrf, cookieHeader: b.cookieHeader })).statusCode);
    expect([403, 404]).toContain((await injectJson(app, { method: "DELETE", url: `/api/v1/travel/countries/${visitId}`, csrf: b.csrf, cookieHeader: b.cookieHeader })).statusCode);

    expect((await injectJson(app, { method: "PATCH", url: `/api/v1/travel/trips/${tripId}`, payload: { name: "Japan 2026", notes: null }, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(200);
    expect((await injectJson(app, { method: "PATCH", url: `/api/v1/travel/planned/${plannedId}`, payload: { destination: "Italy & France" }, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(200);
    expect((await injectJson(app, { method: "PATCH", url: `/api/v1/travel/trips/missing`, payload: { name: "X" }, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(404);

    expect((await injectJson(app, { method: "DELETE", url: `/api/v1/travel/countries/${visitId}`, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(204);
    expect((await injectJson(app, { method: "DELETE", url: `/api/v1/travel/planned/${plannedId}`, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(204);
    expect((await injectJson(app, { method: "DELETE", url: `/api/v1/travel/trips/${tripId}`, csrf: a.csrf, cookieHeader: a.cookieHeader })).statusCode).toBe(204);
  });
});
