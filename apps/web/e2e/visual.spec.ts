import { expect, test } from "@playwright/test";

// Approved visual baselines for screens whose look should only change on purpose.
// A failure here means the screen looks different: if the change was intended and approved,
// refresh the baselines with `npm run test:visual:update` and commit the new PNGs with the change.
// Screens being redesigned are left out until their new design is approved (docs/design/design-system.md).
// Baselines are rendered by this Linux container's Chromium; another OS will render fonts differently.

const screens: { name: string; path: string; heading: string }[] = [
  // No approved baselines since the island planet and Daybreak look replaced the old screens on 2026-12-18.
  // Add a screen back once the founder approves its look (docs/design/design-system.md, Approved references).
  // Example: { name: "check-empty", path: "/check", heading: "You haven't planted a skill yet" },
];
const widths = [390, 1280];

for (const { name, path, heading } of screens) {
  for (const width of widths) {
    test(`${name} at ${width}px matches its approved baseline`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
      await expect(page).toHaveScreenshot(`${name}-${width}.png`, { fullPage: true, maxDiffPixelRatio: 0.002 });
    });
  }
}
