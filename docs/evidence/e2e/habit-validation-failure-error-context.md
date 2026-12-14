# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: habits.spec.ts >> habits: create, check in, validate, edit, and delete a habit
- Location: e2e/habits.spec.ts:4:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('dialog').getByText('Name is required.')
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByRole('dialog').getByText('Name is required.') with timeout 10000ms
  - waiting for getByRole('dialog').getByText('Name is required.')

```

```yaml
- complementary:
  - paragraph: The Modern Estate
  - paragraph: Life MaxXing
  - paragraph: e2e-habits+1794937854196-c6b08139259dc8@example.com
  - navigation:
    - link "Dashboard":
      - /url: /
    - link "Wealth":
      - /url: /wealth
    - link "Fitness":
      - /url: /fitness
    - link "Travel":
      - /url: /travel
    - link "Habits":
      - /url: /habits
    - link "Goals":
      - /url: /goals
  - button "Logout"
- main:
  - paragraph: Habits
  - heading "Routines & consistency" [level=1]
  - paragraph: Daily check-ins, streaks, and weekly consistency.
  - paragraph: Active habits
  - paragraph: "1"
  - paragraph: Tracked
  - paragraph: Completed today
  - paragraph: "1"
  - paragraph: Check-ins
  - paragraph: Streak
  - paragraph: "1"
  - paragraph: Days (approx)
  - heading "Today" [level=2]
  - text: 1/1
  - progressbar
  - textbox "Habit name"
  - textbox "Description (optional)"
  - button "Add habit"
  - paragraph: E2E Habit
  - paragraph: e2e description
  - button "Done"
  - button "Edit"
  - button "Delete"
  - heading "Recent activity" [level=2]
  - paragraph: Wed
  - paragraph: "0"
  - paragraph: Thu
  - paragraph: "0"
  - paragraph: Fri
  - paragraph: "0"
  - paragraph: Sat
  - paragraph: "0"
  - paragraph: Sun
  - paragraph: "0"
  - paragraph: Mon
  - paragraph: "0"
  - paragraph: Tue
  - paragraph: "1"
  - paragraph: Weekly view shows completed check-ins per day (from recent logs).
```

# Test source

```ts
  1  | import { test, expect } from "@playwright/test";
  2  | import { expectEmptyState, expectToast, register, rowForText, uniqueEmail } from "./helpers";
  3  | 
  4  | test("habits: create, check in, validate, edit, and delete a habit", async ({ page }) => {
  5  |   await register(page, uniqueEmail("e2e-habits"));
  6  |   await page.getByRole("link", { name: "Habits" }).click();
  7  |   await expect(page.locator("main").getByRole("heading", { name: "Routines & consistency" })).toBeVisible();
  8  |   await expectEmptyState(page, "No habits yet. Create a routine to start tracking consistency.");
  9  | 
  10 |   await page.getByPlaceholder("Habit name").fill("E2E Habit");
  11 |   await page.getByPlaceholder("Description (optional)").fill("e2e description");
  12 |   await page.getByRole("button", { name: "Add habit" }).click();
  13 |   await expectToast(page, "Habit added");
  14 |   await expect(page.locator("main").getByText("E2E Habit", { exact: true })).toBeVisible();
  15 | 
  16 |   const row = rowForText(page, "E2E Habit");
  17 |   await row.getByRole("button", { name: "Check in" }).click();
  18 |   await expectToast(page, "Checked in");
  19 |   await expect(rowForText(page, "E2E Habit").getByRole("button", { name: "Done" })).toBeVisible();
  20 | 
  21 |   await rowForText(page, "E2E Habit").getByRole("button", { name: "Edit" }).click();
  22 |   const dialog = page.getByRole("dialog");
  23 |   await expect(dialog.getByRole("heading", { name: "Edit habit" })).toBeVisible();
  24 |   await dialog.getByPlaceholder("Name", { exact: true }).fill("");
  25 |   await dialog.getByRole("button", { name: "Save changes" }).click();
> 26 |   await expect(dialog.getByText("Name is required.")).toBeVisible();
     |                                                       ^ Error: expect(locator).toBeVisible() failed
  27 |   await dialog.getByPlaceholder("Name", { exact: true }).fill("E2E Habit Updated");
  28 |   await dialog.getByRole("button", { name: "Save changes" }).click();
  29 |   await expectToast(page, "Habit updated");
  30 |   await expect(page.locator("main").getByText("E2E Habit Updated", { exact: true })).toBeVisible();
  31 | 
  32 |   await rowForText(page, "E2E Habit Updated").getByRole("button", { name: "Delete" }).click();
  33 |   await expectToast(page, "Habit deleted");
  34 |   await expect(page.locator("main").getByText("E2E Habit Updated", { exact: true })).toHaveCount(0);
  35 | });
  36 | 
```