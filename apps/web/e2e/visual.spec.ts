import { expect, test } from "@playwright/test";

// Approved visual baselines for screens whose look should only change on purpose.
// A failure here means the screen looks different: if the change was intended and approved,
// refresh the baselines with `npm run test:visual:update` and commit the new PNGs with the change.
// Screens being redesigned are left out until their new design is approved (docs/design/design-system.md).
// Baselines are rendered by this Linux container's Chromium; another OS will render fonts differently.

const screens = [
  { name: "garden", path: "/garden", heading: "A concept grows only from what you remember" },
  // A fresh learner has nothing planted, so the empty check page says so.
  { name: "check-empty", path: "/check", heading: "You haven't planted a skill yet" },
  // Home is Today. Each test starts a fresh learner, so it shows the new learner's first session.
  { name: "today", path: "/", heading: "Start a skill you can keep" },
  { name: "tree", path: "/tree", heading: "Your skill tree" },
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
