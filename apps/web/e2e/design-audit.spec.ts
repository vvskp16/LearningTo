import { expect, test } from "@playwright/test";
import { ROUTES } from "./routes";

// The design audit: rules that hold on every page, at every width, checked in a real browser.
// Pages come from app/** /page.tsx (e2e/routes.ts), so a new page is audited without being listed anywhere.
// These are general rules, not checks for one bug; docs/design/design-system.md ("Checks") explains each one.
//  1. the page loads without a script error,
//  2. one h1, and headings never skip a level,
//  3. no page scrolls sideways,
//  4. text meets WCAG AA contrast against what is behind it (4.5:1, or 3:1 for large text),
//  5. no two pieces of text overlap,
//  6. every control has a name, and every image has alt text,
//  7. every control is at least 24 x 24px (WCAG 2.2 target size), unless it is a link inside a sentence,
//  8. text uses the app's two families; mono only for keys and code,
//  9. every disabled button looks the same,
// 10. buttons side by side in one row are the same height.

const widths = [390, 768, 1440];

interface Finding {
  rule: string;
  where: string;
  detail: string;
}

/** Runs in the page: every rule above that can be measured from the DOM. */
function audit(): Finding[] {
  const out: Finding[] = [];
  const say = (rule: string, el: Element, detail: string) => {
    const text = (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
    const id = el.id ? `#${el.id}` : "";
    const cls = typeof el.className === "string" && el.className ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
    out.push({ rule, where: `${el.tagName.toLowerCase()}${id}${cls} "${text}"`, detail });
  };

  const visible = (el: Element): boolean => {
    if (el.closest('[aria-hidden="true"], [hidden], [inert]')) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    for (let e: Element | null = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.display === "none" || s.visibility === "hidden" || parseFloat(s.opacity) < 0.05) return false;
      if (s.clip === "rect(0px, 0px, 0px, 0px)" || s.clipPath === "inset(50%)") return false;
    }
    return true;
  };
  const opacity = (el: Element) => {
    let o = 1;
    for (let e: Element | null = el; e; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity);
    return o;
  };

  // ---- 2. headings
  const h1s = [...document.querySelectorAll("h1")].filter(visible);
  if (h1s.length !== 1) out.push({ rule: "one h1", where: location.pathname, detail: `${h1s.length} visible h1 elements` });
  let last = 0;
  for (const h of [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].filter(visible)) {
    const level = Number(h.tagName[1]);
    if (last && level > last + 1) say("heading levels", h, `h${level} follows h${last}`);
    last = level;
  }

  // ---- 3. sideways scroll
  const extra = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  if (extra > 1) out.push({ rule: "no sideways scroll", where: location.pathname, detail: `${extra}px wider than the window` });

  // Text: every visible element with its own text.
  const texts = [...document.body.querySelectorAll("*")].filter(
    (el) =>
      !el.closest("svg, canvas, script, style, noscript") &&
      [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim()) &&
      visible(el),
  );

  // ---- 4. contrast
  const parse = (c: string): [number, number, number, number] | null => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return [p[0], p[1], p[2], p[3] ?? 1];
  };
  const lum = ([r, g, b]: number[]) => {
    const f = (v: number) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  /** The solid colour behind an element, or null where an image or gradient is behind it (not measurable here). */
  const behind = (el: Element): number[] | null => {
    const layers: number[][] = [];
    for (let e: Element | null = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.backgroundImage !== "none" && !s.backgroundImage.startsWith("radial-gradient")) return null;
      const c = parse(s.backgroundColor);
      if (c && c[3] > 0) {
        layers.push(c);
        if (c[3] >= 1) break;
      }
    }
    let base = [255, 255, 255];
    for (const [r, g, b, a] of layers.reverse()) base = [r * a + base[0] * (1 - a), g * a + base[1] * (1 - a), b * a + base[2] * (1 - a)];
    return base;
  };
  for (const el of texts) {
    if (el.closest("button:disabled, [aria-disabled='true'], input:disabled, select:disabled, textarea:disabled")) continue;
    const s = getComputedStyle(el);
    const fg = parse(s.color);
    const bg = behind(el);
    if (!fg || !bg) continue;
    const a = fg[3] * opacity(el);
    const ink = [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a)];
    const [hi, lo] = [lum(ink), lum(bg)].sort((x, y) => y - x);
    const ratio = (hi + 0.05) / (lo + 0.05);
    const size = parseFloat(s.fontSize);
    const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
    const need = large ? 3 : 4.5;
    if (ratio < need - 0.05) say("contrast", el, `${ratio.toFixed(2)}:1, needs ${need}:1`);
  }

  // ---- 5. overlapping text
  const boxes = texts.map((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return { el, rects: [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1) };
  });
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const hit = a.rects.some((r) =>
        b.rects.some((q) => Math.min(r.right, q.right) - Math.max(r.left, q.left) > 3 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 3),
      );
      if (hit) say("overlapping text", a.el, `overlaps ${b.el.tagName.toLowerCase()} "${(b.el.textContent ?? "").trim().slice(0, 30)}"`);
    }
  }

  // ---- 6 and 7. controls
  const controls = [...document.querySelectorAll("a[href], button, input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=link]")].filter(visible);
  for (const el of controls) {
    const label = el.getAttribute("aria-label") ?? "";
    const labelledBy = (el.getAttribute("aria-labelledby") ?? "").split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join("");
    const imgAlt = [...el.querySelectorAll("img[alt]")].map((i) => i.getAttribute("alt")).join("");
    const forLabel = el.id ? document.querySelector(`label[for="${el.id}"]`)?.textContent ?? "" : "";
    const wrapped = el.closest("label")?.textContent ?? "";
    const name = (label + labelledBy + imgAlt + forLabel + wrapped + (el.getAttribute("title") ?? "") + (el.textContent ?? "") + ((el as HTMLInputElement).placeholder ?? "")).trim();
    if (!name) say("control name", el, "has no accessible name");

    const r = el.getBoundingClientRect();
    const inSentence =
      el.tagName === "A" && el.parentElement && [...el.parentElement.childNodes].some((n) => n !== el && n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim());
    if (!inSentence && (r.width < 23.5 || r.height < 23.5)) say("target size", el, `${Math.round(r.width)} x ${Math.round(r.height)}px`);
  }
  for (const img of [...document.querySelectorAll("img")].filter(visible)) if (!img.hasAttribute("alt")) say("image alt", img, "has no alt attribute");

  // ---- 8. font families
  for (const el of texts) {
    const family = getComputedStyle(el).fontFamily.toLowerCase();
    const first = family.split(",")[0];
    const mono = /mono/.test(first);
    if (mono && !el.closest("kbd, code, pre, samp, input, textarea")) say("mono for keys and code", el, first);
    if (!mono && !/fraunces|plex/.test(first)) say("font family", el, first);
  }

  // ---- 9. one disabled look
  const disabled = [...document.querySelectorAll("button:disabled, button[aria-disabled='true']")].filter(visible);
  const looks = new Map<string, Element>();
  for (const b of disabled) {
    const s = getComputedStyle(b);
    if (s.backgroundColor === "rgba(0, 0, 0, 0)" && s.borderTopWidth === "0px") continue; // a text-only button
    looks.set(`${s.backgroundColor} ${s.color} ${s.borderTopColor} ${opacity(b).toFixed(2)}`, b);
  }
  if (looks.size > 1) for (const [look, b] of looks) say("one disabled look", b, look);

  // ---- 10. buttons in one row share a height
  const rows = new Map<Element, Element[]>();
  for (const b of [...document.querySelectorAll("button, a[class*='rounded-md']")].filter(visible)) {
    const p = b.parentElement;
    if (!p || !/flex/.test(getComputedStyle(p).display)) continue;
    rows.set(p, [...(rows.get(p) ?? []), b]);
  }
  for (const [, group] of rows) {
    const byLine = new Map<number, Element[]>();
    for (const b of group) {
      const top = Math.round(b.getBoundingClientRect().top / 8);
      byLine.set(top, [...(byLine.get(top) ?? []), b]);
    }
    for (const [, line] of byLine) {
      const hs = line.map((b) => Math.round(b.getBoundingClientRect().height));
      if (line.length > 1 && Math.max(...hs) - Math.min(...hs) > 2) say("buttons in a row", line[0], `heights ${hs.join(", ")}px`);
    }
  }

  return out;
}

test("every page with a [param] has a sample value", () => {
  for (const r of ROUTES) expect(r.missing, `${r.pattern}: add a value to SAMPLES in e2e/routes.ts`).toEqual([]);
});

for (const route of ROUTES) {
  for (const width of widths) {
    test(`${route.pattern} at ${width}px passes the design audit`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
      await page.goto(route.path);
      await expect(page.locator("h1").first()).toBeVisible();
      await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
      await page.evaluate(() => document.fonts.ready);
      // Measure the settled page: wait for entrance animations (fades, slides) to end, so a card caught
      // half-faded-in is not read as low contrast. Endless ones (sway, spin) are left running.
      await page.evaluate(() =>
        Promise.race([
          Promise.all(
            document.getAnimations()
              .filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime ?? Infinity))
              .map((a) => a.finished.catch(() => undefined)),
          ),
          new Promise((done) => setTimeout(done, 5000)),
        ]),
      );
      await page.waitForTimeout(200);

      expect(errors, "1. script errors").toEqual([]);
      const findings = await page.evaluate(audit);
      expect(findings.map((f) => `${f.rule}: ${f.where} ${f.detail}`), `design audit of ${page.url()} at ${width}px`).toEqual([]);
    });
  }
}
