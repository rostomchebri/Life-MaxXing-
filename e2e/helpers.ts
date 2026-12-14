import { expect, type Locator, type Page } from "@playwright/test";
import { waitForVerificationCode } from "./mailbox";

export async function registerUnverified(
  page: Page,
  email: string,
  password = "Password123!",
) {
  await page.goto("/register");
  await expect(page.getByRole("heading", { name: "Create account" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/verify-email/);
  await expect(page.getByRole("heading", { name: "Verify your email" })).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue(email);
}

/** Read the code from the mock Resend mailbox and submit it through the UI. */
export async function verifyEmailInUi(page: Page, email: string) {
  const code = await waitForVerificationCode(email);
  await page.getByLabel("Verification code").fill(code);
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(page).toHaveURL(/\/login/);
}

/** Register, verify via the mock mailbox, then sign in. */
export async function register(page: Page, email: string, password = "Password123!") {
  await registerUnverified(page, email, password);
  await verifyEmailInUi(page, email);
  await login(page, email, password);
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

export async function login(page: Page, email: string, password = "Password123!") {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expectToast(page, "Signed in");
}

export async function logout(page: Page) {
  await page.getByRole("button", { name: "Logout" }).first().click();
  await expect(page).toHaveURL(/\/login/);
}

export function uniqueEmail(prefix: string) {
  return `${prefix}+${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`;
}

export async function expectToast(page: Page, title: string) {
  await expect(page.getByRole("status").filter({ hasText: title })).toBeVisible();
}

export function expectEmptyState(page: Page, text: string) {
  return expect(page.locator("main").getByText(text)).toBeVisible();
}

export function rowForText(page: Page, text: string): Locator {
  return page
    .locator("main")
    .getByText(text, { exact: true })
    .first()
    .locator("xpath=ancestor::div[.//button[normalize-space()='Edit' or normalize-space()='Delete']][1]");
}

export async function expectStatValue(page: Page, label: string, value: string) {
  const labelElement = page.locator("main").getByText(label, { exact: true }).first();
  await expect(labelElement.locator("..")).toContainText(value);
}
