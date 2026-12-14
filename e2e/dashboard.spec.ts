import { test, expect, type Route } from "@playwright/test";
import { expectToast, register, uniqueEmail } from "./helpers";

test("dashboard: shows loading state and live metrics after module activity", async ({ page }) => {
  await register(page, uniqueEmail("e2e-dash"));
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Net worth over time")).toBeVisible();
  await expect(page.getByText("Today's habits")).toBeVisible();

  // Delay only the real summary responses so the loading skeletons are observable.
  const delaySummary: RouteHandler = async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.continue();
  };
  await page.route("**/api/v1/*/summary", delaySummary);
  await page.goto("/dashboard");
  await expect(page.locator(".animate-pulse").first()).toBeVisible();
  await page.unroute("**/api/v1/*/summary", delaySummary);

  await expect(page.getByRole("link", { name: /Open Wealth/i })).toBeVisible({ timeout: 10000 });

  await page.getByRole("button", { name: "Wealth" }).click();
  await page.getByPlaceholder("Amount").first().fill("1000");
  await page.getByRole("button", { name: "Add snapshot" }).click();
  await expectToast(page, "Snapshot added");
  await page.getByRole("button", { name: "Dashboard" }).click();
  await expect(page.getByRole("link", { name: /Open Wealth/i }).locator("..")).toContainText("$1,000");

  await page.getByRole("button", { name: "Goals" }).click();
  await page.getByPlaceholder("Goal title").fill("Dashboard Goal");
  await page.getByRole("button", { name: "Add goal" }).click();
  await expectToast(page, "Goal added");
  await page.getByPlaceholder("New milestone").fill("Dashboard Milestone");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expectToast(page, "Milestone added");
  await page.getByRole("button", { name: "Dashboard" }).click();
  await expect(page.getByRole("link", { name: /Open Goals/i })).toContainText("0/1");

  await page.getByRole("button", { name: "Goals" }).click();
  await page.getByRole("button", { name: "Dashboard Milestone" }).click();
  await expectToast(page, "Milestone completed");
  await page.getByRole("button", { name: "Dashboard" }).click();
  await expect(page.getByRole("link", { name: /Open Goals/i })).toContainText("1/1");

  await page.getByRole("button", { name: "Habits" }).click();
  await page.getByPlaceholder("Habit name").fill("Dashboard Habit");
  await page.getByRole("button", { name: "Add habit" }).click();
  await expectToast(page, "Habit added");
  await page.getByRole("button", { name: "Check in" }).click();
  await expectToast(page, "Checked in");
  await page.getByRole("button", { name: "Dashboard" }).click();
  await expect(page.getByRole("link", { name: /Open Habits/i })).toContainText("1/1");
});

type RouteHandler = (route: Route) => Promise<void>;
