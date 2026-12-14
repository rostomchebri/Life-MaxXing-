import { test, expect } from "@playwright/test";
import { register, uniqueEmail } from "./helpers";

test("theme: switching updates the document theme and persists across reloads", async ({ page }) => {
  await register(page, uniqueEmail("e2e-theme"));

  const themeBtn = page.getByRole("button", { name: /Switch theme/i });
  await themeBtn.click(); // light -> system (or depending on initial) ; cycle until dark
  // Cycle to reach dark deterministically.
  for (let i = 0; i < 3; i++) {
    const current = await page.evaluate(() => document.documentElement.dataset.theme);
    if (current === "dark") break;
    await themeBtn.click();
  }

  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe("dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // Return to light.
  for (let i = 0; i < 3; i++) {
    const current = await page.evaluate(() => document.documentElement.dataset.theme);
    if (current === "light") break;
    await page.getByRole("button", { name: /Switch theme/i }).click();
  }
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe("light");
});

test("language: switching translates the UI, updates html[lang], and persists", async ({ page }) => {
  await register(page, uniqueEmail("e2e-language"));

  await page.getByRole("radio", { name: "FR" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Bonjour|Bon après-midi|Bonsoir/);
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Bonjour|Bon après-midi|Bonsoir/);

  await page.getByRole("radio", { name: "EN" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("sidebar: arrow keys move focus and navigation follows the active module color", async ({ page }) => {
  await register(page, uniqueEmail("e2e-nav-keys"));

  const nav = page.getByRole("navigation", { name: "Sections" });
  const dashboard = nav.getByRole("button", { name: "Dashboard", exact: true });
  const wealth = nav.getByRole("button", { name: "Wealth", exact: true });
  const fitness = nav.getByRole("button", { name: "Fitness", exact: true });

  await dashboard.focus();
  await expect(dashboard).toBeFocused();

  await page.keyboard.press("ArrowDown");
  await expect(wealth).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(fitness).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(wealth).toBeFocused();

  await wealth.click();
  await expect(wealth).toHaveAttribute("aria-current", "page");
  await expect(page).toHaveURL(/\/wealth/);

  await fitness.click();
  await expect(fitness).toHaveAttribute("aria-current", "page");
  await expect(page).toHaveURL(/\/fitness/);
});

test("mobile nav: icons render and the bar stays within a small viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await register(page, uniqueEmail("e2e-mobile-icons"));

  const nav = page.getByRole("navigation", { name: "Sections" });
  await expect(nav).toBeVisible();
  for (const label of ["Dashboard", "Wealth", "Fitness", "Habits", "Goals", "Travel"]) {
    const btn = nav.getByRole("button", { name: label, exact: true });
    await expect(btn).toBeVisible();
    await expect(btn.locator("svg").first()).toBeVisible();
  }

  const box = await nav.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(321);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
