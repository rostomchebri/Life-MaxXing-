import { test, expect } from "@playwright/test";
import { expectEmptyState, expectToast, register, rowForText, uniqueEmail } from "./helpers";

test("fitness: create, validate, edit, and delete workout records", async ({ page }) => {
  await register(page, uniqueEmail("e2e-fitness"));
  await page.getByRole("button", { name: "Fitness" }).click();
  await expect(page.locator("main").getByRole("heading", { name: "Training & body metrics" })).toBeVisible();
  await expectEmptyState(page, "No exercises yet. Add exercises to log sets.");
  await expectEmptyState(page, "No workouts yet. Create a workout, then add sets.");

  await page.getByPlaceholder("Exercise name").fill("E2E Exercise");
  await page.getByRole("button", { name: "Add exercise" }).click();
  await expectToast(page, "Exercise added");
  await rowForText(page, "E2E Exercise").getByRole("button", { name: "Edit" }).click();
  const exerciseDialog = page.getByRole("dialog");
  await expect(exerciseDialog.getByRole("heading", { name: "Edit exercise" })).toBeVisible();
  await expect(exerciseDialog.getByPlaceholder("Name", { exact: true })).toHaveValue("E2E Exercise");
  await exerciseDialog.getByPlaceholder("Name", { exact: true }).fill("");
  await exerciseDialog.getByRole("button", { name: "Save changes" }).click();
  await expect(exerciseDialog.getByText("Exercise name is required.")).toBeVisible();
  await exerciseDialog.getByPlaceholder("Name", { exact: true }).fill("E2E Exercise Updated");
  await exerciseDialog.getByRole("button", { name: "Save changes" }).click();
  await expectToast(page, "Exercise updated");
  await expect(page.locator("main").getByText("E2E Exercise Updated", { exact: true }).first()).toBeVisible();

  await page.getByPlaceholder("Workout name (optional)").fill("E2E Workout");
  await page.getByRole("button", { name: "Create workout" }).click();
  await expectToast(page, "Workout created");
  await rowForText(page, "E2E Workout").getByRole("button", { name: "Edit" }).click();
  const workoutDialog = page.getByRole("dialog");
  await expect(workoutDialog.getByRole("heading", { name: "Edit workout" })).toBeVisible();
  await expect(workoutDialog.getByPlaceholder("Name (optional)")).toHaveValue("E2E Workout");
  await workoutDialog.locator('input[type="date"]').fill("");
  await workoutDialog.getByRole("button", { name: "Save changes" }).click();
  await expect(workoutDialog.getByText("Workout date is required.")).toBeVisible();
  await workoutDialog.locator('input[type="date"]').fill(new Date().toISOString().slice(0, 10));
  await workoutDialog.getByPlaceholder("Name (optional)").fill("E2E Workout Updated");
  await workoutDialog.getByRole("button", { name: "Save changes" }).click();
  await expectToast(page, "Workout updated");
  await expect(page.locator("main").getByText("E2E Workout Updated", { exact: true }).first()).toBeVisible();

  const workoutSelect = page.locator("main select").first();
  const workoutValue = await workoutSelect
    .locator("option", { hasText: "E2E Workout Updated" })
    .getAttribute("value");
  expect(workoutValue).toBeTruthy();
  await workoutSelect.selectOption(workoutValue!);

  const exerciseSelect = page.locator("main select").nth(1);
  const exerciseValue = await exerciseSelect
    .locator("option", { hasText: "E2E Exercise Updated" })
    .getAttribute("value");
  expect(exerciseValue).toBeTruthy();
  await exerciseSelect.selectOption(exerciseValue!);

  await page.getByPlaceholder("Reps").fill("12");
  await page.getByPlaceholder("Weight", { exact: true }).fill("50");
  await page.getByRole("button", { name: "Add set" }).click();
  await expectToast(page, "Set added");
  await expect(page.locator("main").getByText(/E2E Exercise Updated: 12 reps/)).toBeVisible();

  await rowForText(page, "E2E Workout Updated").getByRole("button", { name: "Delete" }).click();
  await expectToast(page, "Workout deleted");
  await expect(page.locator("main").getByText("E2E Workout Updated", { exact: true })).toHaveCount(0);
});
