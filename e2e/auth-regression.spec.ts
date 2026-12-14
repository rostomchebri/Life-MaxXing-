import { test, expect, type BrowserContext } from "@playwright/test";
import { login, logout, register, uniqueEmail } from "./helpers";
import { waitForVerificationCode } from "./mailbox";

// This spec runs against a dedicated test DB via the environment under audit.
// The web app is expected to be configured with VITE_API_URL pointing at an
// API instance whose DATABASE_URL is a dedicated test database.
const API = process.env.AUDIT_API_URL ?? "http://localhost:3002";

type Cookie = { name: string; value: string };

async function csrfHeader(context: BrowserContext): Promise<string> {
  const cookies = (await context.cookies(API)) as Cookie[];
  const token = cookies.find((c) => c.name === "lm_csrf")?.value;
  if (!token) throw new Error("lm_csrf cookie was not set by the API");
  return token;
}

async function apiRegister(context: BrowserContext, email: string, password = "Password123!") {
  await context.request.get(`${API}/api/v1/auth/csrf`);
  const token = await csrfHeader(context);
  return context.request.post(`${API}/api/v1/auth/register`, {
    data: { email, password },
    headers: { "x-csrf-token": token },
  });
}

/** Registration no longer authenticates, so API-only journeys must verify too. */
async function apiVerifyAndLogin(
  context: BrowserContext,
  email: string,
  password = "Password123!",
) {
  const code = await waitForVerificationCode(email);

  const verify = await context.request.post(`${API}/api/v1/auth/verify-email`, {
    data: { email, code },
    headers: { "x-csrf-token": await csrfHeader(context) },
  });
  expect(verify.status(), await verify.text()).toBe(200);

  const loginResponse = await context.request.post(`${API}/api/v1/auth/login`, {
    data: { email, password },
    headers: { "x-csrf-token": await csrfHeader(context) },
  });
  expect(loginResponse.status(), await loginResponse.text()).toBe(200);
}

// ---------------------------------------------------------------------------
// Journeys 1-4: register -> logout -> login -> refresh keeps the session.
// ---------------------------------------------------------------------------
test("J1-J4: register, logout, login, and refresh preserve the session", async ({ page }) => {
  const email = uniqueEmail("audit-lifecycle");

  // 1. Register a brand new account through the real UI.
  await register(page, email);

  // 2. Log out.
  await logout(page);
  let session = await page.request.get(`${API}/api/v1/auth/session`);
  expect((await session.json()).data.user).toBeNull();

  // 3. Log back in with the newly created account.
  await login(page, email);
  await expect(page.locator("main").getByRole("heading", { name: "Dashboard" })).toBeVisible();
  session = await page.request.get(`${API}/api/v1/auth/session`);
  expect((await session.json()).data.user.email).toBe(email);

  // 4. Refresh the browser: session must survive a full page load.
  await page.reload({ waitUntil: "networkidle" });
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("main").getByRole("heading", { name: "Dashboard" })).toBeVisible();
  session = await page.request.get(`${API}/api/v1/auth/session`);
  expect((await session.json()).data.user.email).toBe(email);
});

// ---------------------------------------------------------------------------
// Journeys 5-6: protected pages redirect unauthenticated users, and login
// returns them to the page they originally requested.
// ---------------------------------------------------------------------------
test("J5-J6: unauthenticated protected pages redirect to login and return after sign-in", async ({ page }) => {
  const email = uniqueEmail("audit-guard");
  await register(page, email);
  await logout(page);

  for (const path of ["/wealth", "/fitness", "/habits", "/goals", "/travel"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  }

  // Jump straight to a protected page while unauthenticated, then sign in.
  await page.goto("/wealth");
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("Password123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/wealth/);
});

// ---------------------------------------------------------------------------
// Journey 7: logout invalidates the session on the server, not just in UI.
// ---------------------------------------------------------------------------
test("J7: logout invalidates the session server-side", async ({ page, request }) => {
  const email = uniqueEmail("audit-logout");
  await register(page, email);

  const sessionCookie = (await page.context().cookies(API)).find((c) => c.name === "lm_session");
  expect(sessionCookie).toBeTruthy();

  const before = await request.get(`${API}/api/v1/auth/session`, {
    headers: { cookie: `lm_session=${sessionCookie!.value}` },
  });
  expect((await before.json()).data.user.email).toBe(email);

  await logout(page);

  // Reuse the captured token directly - it must no longer authenticate.
  const after = await request.get(`${API}/api/v1/auth/session`, {
    headers: { cookie: `lm_session=${sessionCookie!.value}` },
  });
  expect((await after.json()).data.user).toBeNull();

  // The app also refuses to show protected content with the stale token.
  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);
});

// ---------------------------------------------------------------------------
// Journey 8: invalid credentials.
// ---------------------------------------------------------------------------
test("J8: invalid credentials are rejected with a clear error", async ({ page }) => {
  const email = uniqueEmail("audit-invalid");
  await register(page, email);
  await logout(page);

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("DefinitelyWrong123!");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("alert")).toContainText(/couldn't sign you in/i);
});

// ---------------------------------------------------------------------------
// Journey 9: duplicate registration.
// ---------------------------------------------------------------------------
test("J9: duplicate registration is rejected with a clear, field-level error", async ({ page }) => {
  const email = uniqueEmail("audit-duplicate");
  await register(page, email);
  await logout(page);

  await page.goto("/register");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("Password123!");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/register/);
  await expect(page.getByRole("alert")).toContainText(/already registered/i);
  await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
});

// ---------------------------------------------------------------------------
// Journey 10: CSRF protection on state-changing API requests.
// ---------------------------------------------------------------------------
test("J10: state-changing requests require a valid CSRF token", async ({ page, context }) => {
  await page.goto("/register");

  const email = uniqueEmail("audit-csrf");
  const noToken = await context.request.post(`${API}/api/v1/auth/register`, {
    data: { email, password: "Password123!" },
  });
  expect(noToken.status()).toBe(403);
  expect((await noToken.json()).error.code).toBe("CSRF_INVALID");

  const badToken = await context.request.post(`${API}/api/v1/auth/register`, {
    data: { email, password: "Password123!" },
    headers: { "x-csrf-token": "not-the-real-token" },
  });
  expect(badToken.status()).toBe(403);

  // A matching cookie/header pair succeeds, then verification establishes a
  // session for the authenticated mutation checks below.
  const good = await apiRegister(context, email);
  expect(good.status()).toBe(201);
  await apiVerifyAndLogin(context, email);

  // Authenticated mutations are protected too.
  const noTokenMutation = await context.request.post(`${API}/api/v1/wealth/accounts`, {
    data: { name: "X", type: "cash", currency: "USD", balance: 1 },
  });
  expect(noTokenMutation.status()).toBe(403);
  expect((await noTokenMutation.json()).error.code).toBe("CSRF_INVALID");

  const goodMutation = await context.request.post(`${API}/api/v1/wealth/accounts`, {
    data: { name: "X", type: "cash", currency: "USD", balance: 1 },
    headers: { "x-csrf-token": await csrfHeader(context) },
  });
  expect(goodMutation.status()).toBe(201);
});

// ---------------------------------------------------------------------------
// Journey 11: users cannot read or modify another user's data.
// ---------------------------------------------------------------------------
test("J11: users cannot access another user's data", async ({ browser }) => {
  const contextA = await browser.newContext();
  const contextB = await browser.newContext();

  const emailA = uniqueEmail("audit-user-a");
  const emailB = uniqueEmail("audit-user-b");
  expect((await apiRegister(contextA, emailA)).status()).toBe(201);
  expect((await apiRegister(contextB, emailB)).status()).toBe(201);
  await apiVerifyAndLogin(contextA, emailA);
  await apiVerifyAndLogin(contextB, emailB);

  const tokenA = await csrfHeader(contextA);
  const created = await contextA.request.post(`${API}/api/v1/wealth/accounts`, {
    data: { name: "Private account", type: "cash", currency: "USD", balance: 500 },
    headers: { "x-csrf-token": tokenA },
  });
  expect(created.status()).toBe(201);
  const accountId = (await created.json()).data.id as string;

  const tokenB = await csrfHeader(contextB);
  const listB = await contextB.request.get(`${API}/api/v1/wealth/accounts`);
  expect(listB.status()).toBe(200);
  expect((await listB.json()).data.some((a: { id: string }) => a.id === accountId)).toBe(false);

  for (const method of ["patch", "delete"] as const) {
    const attempt = await contextB.request[method](`${API}/api/v1/wealth/accounts/${accountId}`, {
      ...(method === "patch" ? { data: { name: "Hacked" } } : {}),
      headers: { "x-csrf-token": tokenB },
    });
    expect([403, 404]).toContain(attempt.status());
  }

  await contextA.close();
  await contextB.close();
});
