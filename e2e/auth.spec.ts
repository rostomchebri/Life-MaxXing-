import { test, expect } from "@playwright/test";
import { logout, register, uniqueEmail } from "./helpers";

test("authentication flow: register, verify, validate, sign out, sign in", async ({ page }) => {
  const email = uniqueEmail("e2e-auth");
  await register(page, email);
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await logout(page);

  // Client-side validation is rendered inline (forms use noValidate so the
  // shared Zod schema, not the browser, produces the message).
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.locator("#login-password-error")).toContainText(/at least 8 characters/i);

  // Invalid credentials are surfaced as an accessible inline alert.
  await page.getByLabel("Password").fill("WrongPassword123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toContainText(/couldn't sign you in/i);
  await expect(page).toHaveURL(/\/login/);

  await page.getByLabel("Password").fill("Password123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("registration shows a clear duplicate-email error and stays on the form", async ({ page }) => {
  const email = uniqueEmail("e2e-duplicate");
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
