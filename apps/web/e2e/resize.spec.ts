import { expect, test, type Page } from "@playwright/test";
import { ROUTES } from "./routes";

// "Fit any window" (docs/design/design-system.md). layout.spec.ts loads each page fresh at a few widths; a learner
// drags, splits and rotates a window that is already open. These tests resize one open page through odd widths and
// short heights, which fixed viewports never visit.
const SIZES = [
  [1920, 1000], [1440, 900], [1366, 600], [1280, 720], [1100, 700], [1024, 640], [1023, 700], [900, 600],
  [768, 900], [700, 500], [640, 800], [500, 700], [390, 740], [320, 568], [844, 390], [1440, 900],
] as const;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("learningto.entered", "1"));
});

async function resize(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  // Two frames for layout, and a moment for the observers that follow a media query.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 100)))));
}

for (const { path } of ROUTES.filter((r) => !r.redirects)) {
  test(`${path} fits every window size without a reload`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    for (const [width, height] of SIZES) {
      await resize(page, width, height);
      const problems = await page.evaluate(() => {
        const bad: string[] = [];
        const root = document.documentElement;
        if (root.scrollWidth > root.clientWidth) bad.push(`sideways scroll ${root.scrollWidth - root.clientWidth}px`);
        // The map is one picture: all of it must fit the window's height (a floor of 20rem keeps islands tappable).
        const map = document.querySelector(".tree-map");
        if (map) {
          const h = map.getBoundingClientRect().height;
          if (h > Math.max(320, window.innerHeight) + 1) bad.push(`map ${Math.round(h)}px in a ${window.innerHeight}px window`);
        }
        // Somewhere to type is never squeezed to a few letters.
        for (const input of document.querySelectorAll<HTMLInputElement>('input[type="text"], input[type="search"]')) {
          const w = input.getBoundingClientRect().width;
          if (w > 0 && w < 160) bad.push(`input ${input.id || input.placeholder} is ${Math.round(w)}px wide`);
        }
        return bad;
      });
      expect(problems, `${width}x${height}`).toEqual([]);
    }
  });
}

// A learner on an open problem who makes the window smaller keeps the answer button above the input.
test("an open problem stays above the input when the window shrinks", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/learn");
  await page.locator(".coach-starts > button").first().click();
  const answer = page.locator('.coach-live button[type="submit"]');
  await expect(answer).toBeVisible();
  await page.waitForTimeout(800);
  for (const [width, height] of [[1366, 650], [1024, 700], [800, 700], [1440, 900]] as const) {
    await resize(page, width, height);
    await expect
      .poll(() => page.evaluate(() => {
        const button = document.querySelector('.coach-live button[type="submit"]')!.getBoundingClientRect();
        const dock = document.querySelector(".coach-dock")!.getBoundingClientRect();
        return Math.round(button.bottom - dock.top);
      }), { message: `${width}x${height}: answer button under the input` })
      .toBeLessThanOrEqual(0);
  }
});

// The help menu opens from the input; on a narrow phone it must stay inside the window.
test("the help menu fits a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/learn");
  await page.locator(".coach-help-toggle, .coach-starts > button").first().waitFor();
  if (await page.locator(".coach-starts > button").count()) await page.locator(".coach-starts > button").first().click();
  await page.locator(".coach-help-toggle").click();
  const box = (await page.locator(".coach-help-menu").boundingBox())!;
  const width = await page.evaluate(() => document.documentElement.clientWidth);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width);
});
