import { expect, test, type Page } from "@playwright/test";
import { ROUTES } from "./routes";

// These tests check the garden home for someone who has already opened a page in this visit. A first visit with no
// garden goes to the start question instead (components/home/FirstVisit.tsx); e2e/ux-budget.spec.ts covers that.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("learningto.entered", "1"));
});


// The layout standard (docs/design/design-system.md, "Layout standard"), measured in a real browser.
// lib/layout.test.ts checks the same rules on the source; this checks what a person actually sees:
//  - below 1024px the phone bar and the page share one left and right edge; from 1024px the sidebar stays beside
//    the page and never covers it, and the page is centred in the space left,
//  - no page scrolls sideways,
//  - every card keeps its content at least 16px from its edge,
//  - no text is cut off by its own box.

// Every page in app/ (e2e/routes.ts), with the title to wait for where it is fixed.
const HEADINGS: Record<string, string> = {
  "/": "Your garden",
  "/garden": "How skills grow",
  "/skills/[skillId]": "Read sheet music",
};
const pages = ROUTES.filter((r) => !r.redirects).map((r) => ({ path: r.path, heading: HEADINGS[r.pattern] ?? null }));
const widths = [390, 768, 1024, 1440, 1920];

async function edges(page: Page) {
  return page.evaluate(() => {
    const box = (el: Element | null) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return { left: r.left + parseFloat(s.paddingLeft), right: r.right - parseFloat(s.paddingRight) };
    };
    const side = document.querySelector("#app-side")!.getBoundingClientRect();
    const column = document.querySelector("#content")!.getBoundingClientRect();
    return {
      header: box(document.querySelector("header.app-bar .page")),
      main: box(document.querySelector("main.page")),
      mainBox: document.querySelector("main.page")!.getBoundingClientRect().toJSON() as DOMRect,
      side: side.toJSON() as DOMRect,
      column: column.toJSON() as DOMRect,
    };
  });
}

for (const { path, heading } of pages) {
  for (const width of widths) {
    test(`${path} at ${width}px follows the layout standard`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
      await page.goto(path);
      if (heading) await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
      await page.waitForTimeout(300);

      const { header, main, mainBox, side, column } = await edges(page);
      expect(main, "main uses .page").not.toBeNull();
      if (width < 1024) {
        // One container: the phone bar's content and the page's content start and end at the same x.
        expect(header, "phone bar uses .page").not.toBeNull();
        expect(Math.abs(header!.left - main!.left), "left edges").toBeLessThanOrEqual(1);
        expect(Math.abs(header!.right - main!.right), "right edges").toBeLessThanOrEqual(1);
      } else {
        // The sidebar (a rail of icons below 1280px) stays beside the page, never over it, and the page is
        // centred in the space left.
        expect(side.width, "sidebar shown").toBeGreaterThan(width < 1280 ? 40 : 200);
        expect(mainBox.left, "page clear of the sidebar").toBeGreaterThanOrEqual(side.right - 0.5);
        expect(Math.abs(mainBox.left - column.left - (column.right - mainBox.right)), "page centred").toBeLessThanOrEqual(1);
      }

      // Nothing scrolls sideways.
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, "sideways scroll").toBeLessThanOrEqual(0);

      // Every visible card holds its content at least 16px in from its edges.
      const tight = await page.evaluate(() => {
        const bad: string[] = [];
        for (const card of document.querySelectorAll<HTMLElement>(".card")) {
          const c = card.getBoundingClientRect();
          if (c.width === 0 || c.height === 0) continue;
          for (const child of card.querySelectorAll<HTMLElement>("h1, h2, h3, p, a, button, input, label")) {
            const r = child.getBoundingClientRect();
            if (r.width === 0 || r.height === 0 || getComputedStyle(child).position === "absolute") continue;
            // Inside a row that scrolls sideways, only the part on screen counts: the scroller itself sits inside
            // the padding, and items past its edge are hidden until scrolled to.
            let left = r.left;
            let right = r.right;
            for (let el = child.parentElement; el && el !== card; el = el.parentElement) {
              if (getComputedStyle(el).overflowX === "visible") continue;
              const b = el.getBoundingClientRect();
              left = Math.max(left, b.left);
              right = Math.min(right, b.right);
            }
            if (right - left < 1) continue;
            if (left - c.left < 15.5 || c.right - right < 15.5)
              bad.push(`${card.className.split(" ").slice(0, 2).join(".")} > ${child.tagName.toLowerCase()} "${(child.textContent ?? "").trim().slice(0, 30)}"`);
          }
        }
        return [...new Set(bad)];
      });
      expect(tight, "content too close to a card's edge").toEqual([]);

      // No heading, label or button text is cut off by its own box.
      const clipped = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("h1, h2, h3, button, a, label")]
          .filter((el) => {
            const s = getComputedStyle(el);
            // Text hidden on purpose for screen readers (sr-only: a 1px box) is not cut off.
            const hidden = el.offsetWidth <= 1 || el.offsetHeight <= 1 || s.clip.startsWith("rect");
            return !hidden && el.offsetWidth > 0 && s.overflow === "hidden" && s.textOverflow !== "ellipsis" && el.scrollWidth > el.clientWidth + 1;
          })
          .map((el) => (el.textContent ?? "").trim().slice(0, 30)),
      );
      expect(clipped, "clipped text").toEqual([]);
    });
  }
}

// The shell must not move between pages: a short page (no scrollbar) and a long one draw the mark at the same x.
for (const width of [1440, 390]) {
  test(`the mark sits at the same place on every page at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const xs: Record<string, number> = {};
    const mark = width < 1024 ? "header.app-bar .page a[href='/']" : "#app-side a[href='/']";
    for (const { path } of pages) {
      await page.goto(path);
      await page.waitForTimeout(300);
      xs[path] = await page.evaluate((sel) => document.querySelector(sel)!.getBoundingClientRect().left, mark);
    }
    const values = Object.values(xs);
    expect(Math.max(...values) - Math.min(...values), JSON.stringify(xs)).toBeLessThanOrEqual(0.5);
  });
}

// Page titles share one style, whichever page you open first.
test("every page title has the same type", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const sizes: Record<string, string> = {};
  for (const { path, heading } of pages) {
    if (!heading) continue;
    await page.goto(path);
    const h1 = page.getByRole("heading", { level: 1, name: heading });
    await expect(h1).toBeVisible();
    sizes[path] = await h1.evaluate((el) => { const s = getComputedStyle(el); return `${s.fontFamily.split(",")[0]} ${s.fontSize} ${s.fontWeight}`; });
  }
  expect(new Set(Object.values(sizes)).size, JSON.stringify(sizes)).toBe(1);
});
