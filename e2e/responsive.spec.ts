import { test, expect } from "@playwright/test";
import { register, uniqueEmail } from "./helpers";

test("responsive layout: mobile navigation and no horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await register(page, uniqueEmail("e2e-responsive"));
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Sections" });
  for (const label of ["Dashboard", "Wealth", "Fitness", "Habits", "Goals", "Travel"]) {
    await expect(nav.getByRole("button", { name: label, exact: true })).toBeVisible();
  }

  await nav.getByRole("button", { name: "Wealth", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Net worth & cashflow" })).toBeVisible();

  const horizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(horizontalOverflow).toBeLessThanOrEqual(1);

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.getByRole("button", { name: "Dashboard", exact: true })).toBeVisible();
});
