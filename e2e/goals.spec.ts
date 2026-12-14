import { test, expect } from "@playwright/test";
import { expectEmptyState, expectToast, register, rowForText, uniqueEmail } from "./helpers";

test("goals: create, validate, edit, and delete a goal with a milestone", async ({ page }) => {
  await register(page, uniqueEmail("e2e-goals"));
  await page.getByRole("button", { name: "Goals" }).click();
  await expect(page.locator("main").getByRole("heading", { name: "Objectives & milestones" })).toBeVisible();
  await expectEmptyState(page, "No goals yet. Create a goal to start tracking milestones and progress.");

  await page.getByPlaceholder("Goal title").fill("E2E Goal");
  await page.getByRole("button", { name: "Add goal" }).click();
  await expectToast(page, "Goal added");
  await expect(page.locator("main").getByRole("heading", { name: "E2E Goal" })).toBeVisible();

  await page.getByPlaceholder("New milestone").fill("E2E Milestone");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expectToast(page, "Milestone added");
  await expect(page.locator("main").getByText("E2E Milestone", { exact: true })).toBeVisible();

  await rowForText(page, "E2E Goal").getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Edit goal" })).toBeVisible();
  await expect(dialog.getByPlaceholder("Title", { exact: true })).toHaveValue("E2E Goal");
  await dialog.getByPlaceholder("Title", { exact: true }).fill("");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog.getByText("Title is required.")).toBeVisible();
  await dialog.getByPlaceholder("Title", { exact: true }).fill("E2E Goal Updated");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expectToast(page, "Goal updated");
  await expect(page.locator("main").getByRole("heading", { name: "E2E Goal Updated" })).toBeVisible();

  await rowForText(page, "E2E Goal Updated").getByRole("button", { name: "Delete" }).click();
  await expectToast(page, "Goal deleted");
  await expect(page.locator("main").getByRole("heading", { name: "E2E Goal Updated" })).toHaveCount(0);
});
