import { test, expect } from "@playwright/test";
import { expectEmptyState, expectToast, register, rowForText, uniqueEmail } from "./helpers";

test("travel: create, validate, edit, and delete trips, visits, and plans", async ({ page }) => {
  await register(page, uniqueEmail("e2e-travel"));
  await page.getByRole("button", { name: "Travel" }).click();
  await expect(page.locator("main").getByRole("heading", { name: "Countries & trips" })).toBeVisible();
  await expectEmptyState(page, "No trips yet. Add a trip to build your timeline.");
  await expectEmptyState(page, "No country visits logged yet.");
  await expectEmptyState(page, "No planned trips yet. Add destinations to your wishlist.");

  await page.getByPlaceholder("Trip name", { exact: true }).fill("E2E Trip");
  await page.getByRole("button", { name: "Add trip" }).click();
  await expectToast(page, "Trip added");
  await rowForText(page, "E2E Trip").getByRole("button", { name: "Edit" }).click();
  const tripDialog = page.getByRole("dialog");
  await expect(tripDialog.getByRole("heading", { name: "Edit trip" })).toBeVisible();
  await expect(tripDialog.getByPlaceholder("Trip name", { exact: true })).toHaveValue("E2E Trip");
  await tripDialog.getByPlaceholder("Trip name", { exact: true }).fill("");
  await tripDialog.getByRole("button", { name: "Save changes" }).click();
  await expect(tripDialog.getByText("Trip name is required.")).toBeVisible();
  await tripDialog.getByPlaceholder("Trip name", { exact: true }).fill("E2E Trip Updated");
  await tripDialog.getByRole("button", { name: "Save changes" }).click();
  await expectToast(page, "Trip updated");
  await expect(page.locator("main").getByText("E2E Trip Updated", { exact: true })).toBeVisible();
  await rowForText(page, "E2E Trip Updated").getByRole("button", { name: "Delete" }).click();
  await expectToast(page, "Trip deleted");
  await expect(page.locator("main").getByText("E2E Trip Updated", { exact: true })).toHaveCount(0);

  await page.getByPlaceholder("Country", { exact: true }).fill("Japan");
  await page.getByPlaceholder("City (optional)").fill("Kyoto");
  await page.getByRole("button", { name: "Add visit" }).click();
  await expectToast(page, "Country visit added");
  await expect(page.locator("main").getByText("Japan · Kyoto", { exact: true })).toBeVisible();
  await rowForText(page, "Japan · Kyoto").getByRole("button", { name: "Delete" }).click();
  await expectToast(page, "Visit deleted");

  await page.getByPlaceholder("Destination", { exact: true }).fill("E2E planned destination");
  await page.getByRole("button", { name: "Add planned trip" }).click();
  await expectToast(page, "Planned trip added");
  await rowForText(page, "E2E planned destination").getByRole("button", { name: "Edit" }).click();
  const planDialog = page.getByRole("dialog");
  await expect(planDialog.getByRole("heading", { name: "Edit planned trip" })).toBeVisible();
  await expect(planDialog.getByPlaceholder("Destination", { exact: true })).toHaveValue("E2E planned destination");
  await planDialog.getByPlaceholder("Destination", { exact: true }).fill("");
  await planDialog.getByRole("button", { name: "Save changes" }).click();
  await expect(planDialog.getByText("Destination is required.")).toBeVisible();
  await planDialog.getByPlaceholder("Destination", { exact: true }).fill("E2E planned destination updated");
  await planDialog.getByRole("button", { name: "Save changes" }).click();
  await expectToast(page, "Planned trip updated");
  await expect(page.locator("main").getByText("E2E planned destination updated", { exact: true })).toBeVisible();
  await rowForText(page, "E2E planned destination updated").getByRole("button", { name: "Delete" }).click();
  await expectToast(page, "Planned trip deleted");
});
