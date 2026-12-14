import { test, expect } from "@playwright/test";
import { clearVerificationCooldown, expireVerificationCode } from "./db";
import { expectToast, registerUnverified, uniqueEmail, verifyEmailInUi } from "./helpers";
import { countEmailsTo, waitForVerificationCode } from "./mailbox";

const API = process.env.E2E_API_URL ?? process.env.AUDIT_API_URL ?? "http://localhost:3000";

async function sessionUser(page: import("@playwright/test").Page) {
  const response = await page.request.get(`${API}/api/v1/auth/session`);
  expect(response.status()).toBe(200);
  return (await response.json()).data.user as { email: string } | null;
}

test("registration creates no session and login is blocked until the email is verified", async ({
  page,
}) => {
  const email = uniqueEmail("e2e-unverified");
  await registerUnverified(page, email);

  expect(await sessionUser(page)).toBeNull();

  // A correct password still cannot sign in an unverified account.
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("Password123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("status")).toContainText(/verify your email/i);
  expect(await sessionUser(page)).toBeNull();

  // The login notice links to the verification page.
  await page.getByRole("link", { name: "Enter verification code" }).click();
  await expect(page).toHaveURL(/\/verify-email/);
  await verifyEmailInUi(page, email);

  // Verification alone must not authenticate the browser.
  expect(await sessionUser(page)).toBeNull();

  await page.getByLabel("Password").fill("Password123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("main").getByRole("heading", { name: "Dashboard" })).toBeVisible();
  expect((await sessionUser(page))?.email).toBe(email);
});

test("an incorrect code is rejected and the correct code still verifies", async ({ page }) => {
  const email = uniqueEmail("e2e-wrong-code");
  await registerUnverified(page, email);

  const realCode = await waitForVerificationCode(email);
  const wrongCode = realCode === "000000" ? "111111" : "000000";

  await page.getByLabel("Verification code").fill(wrongCode);
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(page).toHaveURL(/\/verify-email/);
  await expect(page.locator("#verify-code-error")).toContainText(/incorrect/i);

  await page.getByLabel("Verification code").fill(realCode);
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(page).toHaveURL(/\/login/);
});

test("an expired code is rejected with a request-a-new-code message", async ({ page }) => {
  const email = uniqueEmail("e2e-expired-code");
  await registerUnverified(page, email);

  await expireVerificationCode(email);
  const code = await waitForVerificationCode(email);
  await page.getByLabel("Verification code").fill(code);
  await page.getByRole("button", { name: "Verify email" }).click();

  await expect(page).toHaveURL(/\/verify-email/);
  await expect(page.locator("#verify-code-error")).toContainText(/expired/i);
});

test("resend delivers a new code once the server cooldown has passed", async ({ page }) => {
  const email = uniqueEmail("e2e-resend");
  await registerUnverified(page, email);
  expect(await countEmailsTo(email)).toBe(1);

  await clearVerificationCooldown(email);
  await page.getByRole("button", { name: "Resend verification code" }).click();
  await expectToast(page, "Verification email requested");
  await expect.poll(() => countEmailsTo(email)).toBe(2);

  // The newest code is the one that verifies the account.
  const code = await waitForVerificationCode(email);
  await page.getByLabel("Verification code").fill(code);
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(page).toHaveURL(/\/login/);
});
