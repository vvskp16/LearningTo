#!/usr/bin/env node
// Screenshot and check app screens so UI work is judged from what renders, not from the code.
//
//   node scripts/ui-shot.mjs [routes...] [options]
//
// Routes are paths on --base, or full http(s)/file URLs (for mockups in design/samples).
// Options:
//   --base=http://localhost:3100   app origin (scripts/review-stack.sh serves seeded data there)
//   --seed=new|growing|lapsed      open the app as a seeded learner (ids from .ui-shots/learners.json)
//   --widths=390,1280              viewport widths; presets: phone=390 tablet=768 desktop=1280 wide=1440, all
//   --dpr=1                        device pixel ratio; use 2 for screenshots people will look at closely
//   --mode=both                    view (first screen only), full (whole page) or both
//   --states                       also capture the interaction states scripts/ui-states.mjs defines
//   --mutating                     with --states, include states that record answers for the seeded learner
//   --label=current                subfolder of --out, e.g. before / after for scripts/ui-compare.mjs
//   --out=.ui-shots                output folder (gitignored)
//   --no-checks                    screenshots only
//
// Writes PNGs plus report.md and report.json. The checks are mechanical: page errors, failed requests,
// stuck loading, sideways overflow, unnamed controls, keyboard focus, small text, low contrast and small
// targets. Passing them says nothing about whether the design is good; a person or the visual-reviewer
// agent still has to look at the screenshots.
// Use localhost, not 127.0.0.1: next dev blocks dev assets for other origins, so pages never hydrate.
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { STATES } from "./ui-states.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(root, "apps/web/package.json"));
const { chromium } = require("@playwright/test");

const args = process.argv.slice(2);
const opt = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=") ?? fallback;
const flag = (name) => args.includes(`--${name}`);
const routes = args.filter((a) => !a.startsWith("--"));
const base = opt("base", "http://localhost:3100");
const label = opt("label", "current");
const out = resolve(root, opt("out", ".ui-shots"), label);
const PRESETS = { phone: 390, tablet: 768, desktop: 1280, wide: 1440 };
const widthArg = opt("widths", "390,1280");
const widths = (widthArg === "all" ? "360,390,768,1024,1280,1440" : widthArg)
  .split(",")
  .map((w) => PRESETS[w] ?? Number(w));
const dpr = Number(opt("dpr", "1"));
const mode = opt("mode", "both");
const seed = opt("seed", "");
const checks = !flag("no-checks");
const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);

let learnerId = null;
if (seed) {
  const idsFile = resolve(root, ".ui-shots/learners.json");
  if (!existsSync(idsFile)) throw new Error(`--seed needs ${idsFile}; start scripts/review-stack.sh first.`);
  learnerId = JSON.parse(readFileSync(idsFile, "utf8"))[seed];
  if (!learnerId) throw new Error(`No seeded learner called "${seed}" in ${idsFile}.`);
}

// Development overlays are not part of the design: hide them from every screenshot.
const HIDE_OVERLAYS = `nextjs-portal, [data-nextjs-toast], [data-next-badge-root], #__next-build-watcher { display: none !important; }`;

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath });
const report = [];

const urlFor = (route) => (/^(https?|file):/.test(route) ? route : base + route);
const slug = (route) =>
  (route.replace(/^(https?|file):\/\/[^/]*/, "").replace(/\.html$/, "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home") +
  (seed ? `@${seed}` : "");

async function open(route, width) {
  const context = await browser.newContext({
    viewport: { width, height: width < 600 ? 844 : width < 1100 ? 1024 : 900 },
    deviceScaleFactor: dpr,
    // Fixed clock-independent rendering: no caret blink, no pending CSS transitions in shots.
    reducedMotion: "no-preference",
  });
  if (learnerId) await context.addInitScript((id) => localStorage.setItem("learningto.learner", id), learnerId);
  const page = await context.newPage();
  const issues = [];
  page.on("pageerror", (e) => issues.push(`page error: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && issues.push(`console error: ${m.text().slice(0, 160)}`));
  page.on("response", (r) => r.status() >= 400 && issues.push(`HTTP ${r.status()} ${r.request().method()} ${r.url().replace(base, "")}`));
  page.on("requestfailed", (r) => !r.url().includes("_next/webpack-hmr") && issues.push(`request failed: ${r.url()}`));
  await page.goto(urlFor(route), { waitUntil: "networkidle" });
  await page.addStyleTag({ content: HIDE_OVERLAYS });
  await page
    .waitForFunction(() => !document.querySelector('[role="status"] .animate-pulse, [aria-busy="true"]'), null, { timeout: 15000 })
    .catch(() => issues.push("still loading after 15s"));
  await page.waitForTimeout(400);
  return { context, page, issues };
}

async function shoot(page, name) {
  const files = [];
  if (mode !== "full") {
    await page.screenshot({ path: join(out, `${name}-view.png`), animations: "disabled", caret: "hide" });
    files.push(`${name}-view.png`);
  }
  if (mode !== "view") {
    await page.screenshot({ path: join(out, `${name}-full.png`), fullPage: true, animations: "disabled", caret: "hide" });
    files.push(`${name}-full.png`);
  }
  return files;
}

// Run one interaction step: { role, name } or { text } or { css } locates; do = click|hover|focus|fill|press.
async function step(page, s) {
  if (s.press && !s.role && !s.text && !s.css) {
    for (let i = 0; i < (s.times ?? 1); i++) await page.keyboard.press(s.press);
  } else {
    const loc = (s.role ? page.getByRole(s.role, { name: s.name }) : s.text ? page.getByText(s.text) : page.locator(s.css)).first();
    if (s.do === "hover") await loc.hover();
    else if (s.do === "focus") await loc.focus();
    else if (s.do === "fill") await loc.fill(s.value ?? "");
    else if (s.do === "press") await loc.press(s.key);
    else await loc.click();
  }
  await page.waitForTimeout(s.wait ?? 350);
}

// Mechanical checks that a script can decide. Thresholds follow WCAG 2.2 AA and docs/design/design-system.md.
async function audit(page) {
  return page.evaluate(() => {
    const visible = (e) => {
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && !e.closest("[aria-hidden=true]");
    };
    const parse = (c) => (c.match(/[\d.]+/g) || []).map(Number);
    const lum = ([r, g, b]) =>
      [r, g, b].map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
    const bgOf = (el) => {
      for (let e = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.backgroundImage !== "none") return null; // gradient or image: contrast can't be read here
        const c = parse(cs.backgroundColor);
        if (c.length && (c.length < 4 || c[3] > 0.9)) return c;
      }
      return [255, 255, 255];
    };
    const text = (e) => (e.innerText || e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40);
    const res = { smallText: [], lowContrast: [], unnamed: [], smallTargets: [], headings: [], imagesNoAlt: 0, overflowing: [] };

    for (const e of document.querySelectorAll("body *")) {
      if (!visible(e) || e.closest("svg")) continue;
      const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!own) continue;
      const cs = getComputedStyle(e);
      const size = parseFloat(cs.fontSize);
      if (size < 13) res.smallText.push(`${size}px "${text(e)}"`);
      const bg = bgOf(e);
      const fg = parse(cs.color);
      if (bg && fg.length) {
        const a = fg[3] ?? 1;
        const mixed = fg.slice(0, 3).map((v, i) => v * a + bg[i] * (1 - a));
        const [l1, l2] = [lum(mixed), lum(bg)];
        const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        const large = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700);
        if (ratio < (large ? 3 : 4.5)) res.lowContrast.push(`${ratio.toFixed(2)}:1 "${text(e)}"`);
      }
    }

    const interactive = document.querySelectorAll(
      'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], [role=tab], [role=checkbox], [role=radio], [role=switch], [role=option], [role=menuitem], [tabindex]:not([tabindex="-1"])',
    );
    for (const e of interactive) {
      if (!visible(e)) continue;
      const labelled = e.getAttribute("aria-labelledby")?.split(/\s+/).map((id) => document.getElementById(id)?.textContent).join(" ");
      const forLabel = e.id ? document.querySelector(`label[for="${CSS.escape(e.id)}"]`)?.textContent : "";
      const name = (e.getAttribute("aria-label") || labelled || forLabel || e.closest("label")?.textContent || text(e) || e.getAttribute("title") || e.getAttribute("placeholder") || e.querySelector("img[alt]")?.alt || "").trim();
      const tag = `${e.tagName.toLowerCase()}${e.getAttribute("role") ? `[role=${e.getAttribute("role")}]` : ""}`;
      if (!name) res.unnamed.push(`${tag} ${e.outerHTML.slice(0, 80)}`);
      const r = e.getBoundingClientRect();
      const inline = e.tagName === "A" && getComputedStyle(e).display === "inline";
      if (!inline && (r.width < 24 || r.height < 24) && r.width > 2) res.smallTargets.push(`${Math.round(r.width)}x${Math.round(r.height)} ${tag} "${name.slice(0, 30)}"`);
    }

    let last = 0;
    for (const h of document.querySelectorAll("h1,h2,h3,h4,h5,h6")) {
      if (!visible(h)) continue;
      const level = Number(h.tagName[1]);
      res.headings.push(`${"  ".repeat(level - 1)}h${level} ${text(h)}${last && level > last + 1 ? "  <- skips a level" : ""}`);
      last = level;
    }
    res.imagesNoAlt = [...document.querySelectorAll("img:not([alt])")].filter(visible).length;
    const vw = document.documentElement.clientWidth;
    for (const e of document.querySelectorAll("body *")) {
      const r = e.getBoundingClientRect();
      if (visible(e) && r.right > vw + 1 && !e.closest("[data-scroll-x], .overflow-x-auto, .overflow-auto")) res.overflowing.push(`${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]} right=${Math.round(r.right)}`);
    }
    res.overflowing = res.overflowing.slice(0, 5);
    res.sideways = document.documentElement.scrollWidth - vw;
    return res;
  });
}

// Tab through the page: record the order and whether each stop shows a visible focus indicator.
async function keyboardWalk(page, stops = 30) {
  const seen = [];
  const noRing = [];
  await page.locator("body").click({ position: { x: 1, y: 1 } }).catch(() => {});
  for (let i = 0; i < stops; i++) {
    await page.keyboard.press("Tab");
    const s = await page.evaluate(() => {
      const e = document.activeElement;
      if (!e || e === document.body) return null;
      const drawn = (el) => {
        const cs = getComputedStyle(el);
        return (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== "none";
      };
      // A field inside a box that rings itself with :focus-within (the Learn composer) shows its ring on the box.
      const box = e.parentElement?.closest(":focus-within");
      const ring = drawn(e) || (box && box !== document.body && box.contains(e) && box.matches("form, label, [role='group'], [role='search']") && drawn(box));
      const name = (e.getAttribute("aria-label") || e.innerText || e.getAttribute("placeholder") || e.tagName).trim().replace(/\s+/g, " ").slice(0, 30);
      return { name: `${e.tagName.toLowerCase()} "${name}"`, ring };
    });
    if (!s) break;
    if (seen.length && seen[0] === s.name && i > 2) break; // wrapped around
    seen.push(s.name);
    if (!s.ring) noRing.push(s.name);
  }
  return { order: seen, noRing };
}

const md = [`# UI review shots: ${label}`, "", `Base ${base}${seed ? `, learner "${seed}"` : ""}, widths ${widths.join(", ")}, dpr ${dpr}.`, ""];
let failures = 0;
for (const route of routes.length ? routes : ["/"]) {
  for (const width of widths) {
    const name = `${slug(route)}-${width}`;
    const { context, page, issues } = await open(route, width);
    const files = await shoot(page, name);
    const entry = { route, width, files, issues: [...issues] };
    if (checks) {
      entry.audit = await audit(page);
      entry.aria = await page.locator("body").ariaSnapshot().catch(() => "");
      if (entry.audit.sideways > 0) entry.issues.push(`page scrolls sideways by ${entry.audit.sideways}px`);
      if (entry.audit.unnamed.length) entry.issues.push(`${entry.audit.unnamed.length} control(s) without an accessible name`);
      entry.keyboard = await keyboardWalk(page);
      if (entry.keyboard.noRing.length) entry.issues.push(`${entry.keyboard.noRing.length} focus stop(s) without a visible focus indicator`);
      writeFileSync(join(out, `${name}.aria.yml`), entry.aria);
    }
    // A state can name the seeds it applies to: a new learner's /practice and /check show no problem to act on.
    const states = flag("states")
      ? (STATES[route.replace(/\?.*$/, "")] ?? []).filter((s) => (!s.mutates || flag("mutating")) && (!s.seeds || s.seeds.includes(seed)) && (!s.minWidth || width >= s.minWidth) && (!s.maxWidth || width <= s.maxWidth))
      : [];
    for (const state of states) {
      const fresh = await open(route, width);
      try {
        for (const s of state.steps) await step(fresh.page, s);
        entry.files.push(...(await shoot(fresh.page, `${name}~${state.name}`)));
      } catch (e) {
        entry.issues.push(`state "${state.name}" failed: ${e.message.split("\n")[0]}`);
      }
      entry.issues.push(...fresh.issues.filter((i) => !i.startsWith("still loading")));
      await fresh.context.close();
    }
    failures += entry.issues.length;
    report.push(entry);
    await context.close();

    const a = entry.audit;
    md.push(`## ${route} @ ${width}px`, "", ...entry.files.map((f) => `- ${join(out, f)}`), "");
    md.push(entry.issues.length ? `**Failures:** ${entry.issues.join("; ")}` : "**Failures:** none", "");
    if (a) {
      md.push(
        `- Text under 13px: ${a.smallText.length}${a.smallText.length ? ` (${a.smallText.slice(0, 4).join(", ")})` : ""}`,
        `- Contrast below AA: ${a.lowContrast.length}${a.lowContrast.length ? ` (${a.lowContrast.slice(0, 4).join(", ")})` : ""}`,
        `- Targets under 24px: ${a.smallTargets.length}${a.smallTargets.length ? ` (${a.smallTargets.slice(0, 4).join(", ")})` : ""}`,
        `- Images without alt: ${a.imagesNoAlt}`,
        `- Headings:\n\n\`\`\`\n${a.headings.join("\n") || "(none)"}\n\`\`\``,
        `- Tab order (${entry.keyboard.order.length} stops): ${entry.keyboard.order.slice(0, 12).join(" → ")}${entry.keyboard.order.length > 12 ? " …" : ""}`,
        `- Accessibility tree: ${join(out, `${name}.aria.yml`)}`,
        "",
      );
    }
    console.log(`${name}: ${entry.files.length} shot(s), ${entry.issues.length ? entry.issues.join("; ") : "ok"}`);
  }
}
await browser.close();
// One report per seed, so runs with different learners in the same label do not overwrite each other.
const reportName = `report${seed ? `@${seed}` : ""}`;
writeFileSync(join(out, `${reportName}.json`), JSON.stringify(report, null, 2));
writeFileSync(join(out, `${reportName}.md`), md.join("\n"));
console.log(`report: ${join(out, `${reportName}.md`)}`);
process.exitCode = failures ? 1 : 0;
