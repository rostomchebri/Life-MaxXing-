import { test, expect } from "@playwright/test";
import { expectEmptyState, expectToast, register, rowForText, uniqueEmail } from "./helpers";

test("habits: create, check in, validate, edit, and delete a habit", async ({ page }) => {
  await register(page, uniqueEmail("e2e-habits"));
  await page.getByRole("button", { name: "Habits" }).click();
  await expect(page.locator("main").getByRole("heading", { name: "Routines & consistency" })).toBeVisible();
  await expectEmptyState(page, "No habits yet. Create a routine to start tracking consistency.");

  await page.getByPlaceholder("Habit name").fill("E2E Habit");
  await page.getByPlaceholder("Description (optional)").fill("e2e description");
  await page.getByRole("button", { name: "Add habit" }).click();
  await expectToast(page, "Habit added");
  await expect(page.locator("main").getByText("E2E Habit", { exact: true })).toBeVisible();

  const row = rowForText(page, "E2E Habit");
  await row.getByRole("button", { name: "Check in" }).click();
  await expectToast(page, "Checked in");
  await expect(rowForText(page, "E2E Habit").getByRole("button", { name: "Done" })).toBeVisible();

  await rowForText(page, "E2E Habit").getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Edit habit" })).toBeVisible();
  await expect(dialog.getByPlaceholder("Name", { exact: true })).toHaveValue("E2E Habit");
  await dialog.getByPlaceholder("Name", { exact: true }).fill("");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog.getByText("Name is required.")).toBeVisible();
  await dialog.getByPlaceholder("Name", { exact: true }).fill("E2E Habit Updated");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expectToast(page, "Habit updated");
  await expect(page.locator("main").getByText("E2E Habit Updated", { exact: true })).toBeVisible();

  await rowForText(page, "E2E Habit Updated").getByRole("button", { name: "Delete" }).click();
  await expectToast(page, "Habit deleted");
  await expect(page.locator("main").getByText("E2E Habit Updated", { exact: true })).toHaveCount(0);
});
