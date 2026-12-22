import { expect, test } from "@playwright/test";

// The app shell (docs/design/design-system.md, "App shell" and "Motion", 2026-12-22): a sidebar on every page,
// a drawer on phones, pages that fade in rather than cut, and nothing doubled however often it is opened.

test("the sidebar is on every page, marks where you are, and folds to a rail that stays folded", async ({ page }) => {
  await page.goto("/garden");
  const side = page.getByRole("complementary", { name: "LearningTo" });
  const nav = side.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "How skills grow" })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "Learn" }).click();
  await expect(page).toHaveURL(/\/learn$/);
  await expect(nav.getByRole("link", { name: "Learn" })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "How skills grow" })).not.toHaveAttribute("aria-current", "page");

  const fold = side.getByRole("button", { name: "Fold the sidebar" });
  for (let i = 0; i < 3; i++) {
    await fold.click();
    await side.getByRole("button", { name: "Open the sidebar" }).click();
  }
  await fold.click();
  await expect(side.getByText("Recent")).toBeHidden();
  await expect.poll(async () => (await side.boundingBox())!.width).toBeLessThan(80);
  await page.reload();
  await expect(side.getByRole("button", { name: "Open the sidebar" })).toBeVisible();
  await side.getByRole("button", { name: "Open the sidebar" }).click();
  await expect(side.getByText("Recent")).toBeVisible();
});

test("the concepts you worked on show under Recent and open where you left them", async ({ page }) => {
  await page.goto("/learn");
  await page.getByRole("button", { name: /^Mental addition/ }).click();
  await expect(page.locator("#coach-now").getByRole("heading", { level: 2 })).toBeVisible();
  const figure = await page.locator("#coach-now").getByText(/^\d+ \+ \d+$/).innerText();
  await page.getByRole("textbox").fill(String(figure.split(" + ").map(Number).reduce((a, b) => a + b, 0)));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("log", { name: "Conversation" }).getByText(/^Solved/)).toBeVisible();
  await page.goto("/garden");
  const recent = page.getByRole("region", { name: "Recent" });
  await expect(recent.getByRole("link", { name: /Two-digit addition/ })).toHaveAttribute("href", "/learn?concept=add-two-digit-numbers");
  await expect(recent.getByRole("link")).toHaveCount(1);
});

test("on a phone the menu opens the sidebar over the page, and closes the same way every time", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Open the menu" });
  const side = page.getByRole("complementary", { name: "LearningTo" });
  await expect(side).toBeHidden();
  for (let i = 0; i < 3; i++) {
    await menu.click();
    await expect(side).toBeVisible();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(side).toBeHidden();
    await expect(menu).toBeFocused();
  }
  await menu.click();
  await side.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "How skills grow" }).click();
  await expect(page).toHaveURL(/\/garden$/);
  await expect(side).toBeHidden();
  await expect(page.getByRole("heading", { level: 1, name: "How skills grow" })).toHaveCount(1);
});

test("pages fade in when you move between them, and arrive at once under reduced motion", async ({ page }) => {
  await page.goto("/garden");
  const enter = () => page.locator(".page-enter").first().evaluate((el) => getComputedStyle(el).animationName);
  expect(await enter()).toBe("page-enter");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  expect(await enter()).toBe("none");
});
