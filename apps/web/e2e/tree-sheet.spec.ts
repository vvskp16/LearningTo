import { expect, test, type Page } from "@playwright/test";

// These tests check the garden home for someone who has already opened a page in this visit. A first visit with no
// garden goes to the start question instead (components/home/FirstVisit.tsx); e2e/ux-budget.spec.ts covers that.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("learningto.entered", "1"));
});


// On a phone the skill tree shows a concept's details as a bottom sheet. It is a modal dialog:
// it takes focus, keeps Tab inside, hides the page behind it, and hands focus back when it closes.
// Each test starts a fresh learner, so nothing is planted and home opens in List view.

async function openList(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Your garden" })).toBeVisible();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "List", pressed: true })).toBeVisible();
}

/** Moves down a level with the keyboard and checks focus lands on that level's heading. */
async function enter(page: Page, row: RegExp, heading: string) {
  await page.getByRole("button", { name: row }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 2, name: heading, exact: true })).toBeFocused();
}

const insideDialog = (page: Page) =>
  page.evaluate(() => !!document.activeElement?.closest('[role="dialog"][aria-modal="true"]'));

/** Names of focusable controls outside the dialog that are not inside an inert subtree (expected: none). */
const outsideNotInert = (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, [tabindex]"))
      .filter((el) => !el.closest('[role="dialog"]') && !el.closest("[inert]") && el.getClientRects().length > 0)
      .map((el) => el.getAttribute("aria-label") || el.textContent?.trim() || el.tagName),
  );

test("the phone sheet is a modal dialog that keeps focus and returns it to its row", async ({ page }) => {
  await openList(page);
  await enter(page, /^Math/, "Math");
  await enter(page, /^Mental addition/, "Mental addition");

  // The row in the list that opened the sheet. "Recently opened" also lists the concept once it is opened.
  const row = page.locator(".tree-list").getByRole("button", { name: /^Two-digit addition/ });
  await row.focus();
  await page.keyboard.press("Enter");

  const sheet = page.getByRole("dialog", { name: "Two-digit addition" });
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveAttribute("aria-modal", "true");
  await expect(sheet.getByRole("heading", { name: "Two-digit addition" })).toBeFocused();

  // The page behind is inert, and Tab wraps around the sheet's controls in both directions.
  expect(await outsideNotInert(page)).toEqual([]);
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    expect(await insideDialog(page)).toBe(true);
  }
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Shift+Tab");
    expect(await insideDialog(page)).toBe(true);
  }

  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(row).toBeFocused();
  await expect(page.locator("[inert]")).toHaveCount(0);

  // The close button returns focus the same way.
  await page.keyboard.press("Enter");
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "Close details" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(row).toBeFocused();
});

test("planting from the phone sheet is announced and keeps focus in the sheet", async ({ page }) => {
  await openList(page);
  await enter(page, /^Math/, "Math");
  await enter(page, /^Mental addition/, "Mental addition");
  // The row in the list that opened the sheet. "Recently opened" also lists the concept once it is opened.
  const row = page.locator(".tree-list").getByRole("button", { name: /^Two-digit addition/ });
  await row.focus();
  await page.keyboard.press("Enter");

  const sheet = page.getByRole("dialog", { name: "Two-digit addition" });
  await sheet.getByRole("button", { name: /^Plant Mental addition/ }).focus();
  await page.keyboard.press("Enter");

  await expect(page.getByRole("status").filter({ hasText: "Planted Mental addition: 1 concept is now a seed." })).toBeAttached();
  await expect(sheet.getByRole("heading", { name: "Two-digit addition" })).toBeFocused();
  await expect(sheet.getByRole("link", { name: "Start practice" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(row).toBeFocused();
});
