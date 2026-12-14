import { test, expect } from "@playwright/test";
import { expectEmptyState, expectToast, register, rowForText, uniqueEmail } from "./helpers";

test("wealth: create, validate, edit, and delete an account", async ({ page }) => {
  await register(page, uniqueEmail("e2e-wealth"));
  await page.getByRole("button", { name: "Wealth" }).click();
  await expect(page.locator("main").getByRole("heading", { name: "Net worth & cashflow" })).toBeVisible();
  await expectEmptyState(page, "No accounts yet. Add one to track balances and allocation.");

  await page.getByPlaceholder("Name", { exact: true }).fill("E2E Checking");
  await page.getByPlaceholder("Balance").fill("500");
  await page.getByRole("button", { name: "Add account" }).click();
  await expectToast(page, "Account added");
  await expect(page.locator("main").getByText("E2E Checking", { exact: true }).first()).toBeVisible();

  const row = rowForText(page, "E2E Checking");
  await row.getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Edit account" })).toBeVisible();
  await expect(dialog.getByPlaceholder("Name", { exact: true })).toHaveValue("E2E Checking");

  await dialog.getByPlaceholder("Name", { exact: true }).fill("");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog.getByText("Account name is required.")).toBeVisible();

  await dialog.getByPlaceholder("Name", { exact: true }).fill("E2E Checking Updated");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expectToast(page, "Account updated");
  await expect(page.locator("main").getByText("E2E Checking Updated", { exact: true }).first()).toBeVisible();

  await rowForText(page, "E2E Checking Updated").getByRole("button", { name: "Delete" }).click();
  await expectToast(page, "Account deleted");
  await expect(page.locator("main").getByText("E2E Checking Updated", { exact: true })).toHaveCount(0);
});
