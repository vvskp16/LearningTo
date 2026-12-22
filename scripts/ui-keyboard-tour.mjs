// Walk each route with the keyboard alone and record what a keyboard user meets, for the visual reviewer.
// Usage: node scripts/ui-keyboard-tour.mjs <routes> [--seed=growing] [--widths=390,1440] [--tabs=25] [--base=http://localhost:3100]
// For every route and width it presses Tab up to --tabs times and writes .ui-shots/tour/<route>@<seed>-<width>.md:
// the focus order (role and accessible name), stops with no visible focus indicator, stops outside the viewport
// after scrolling, and a screenshot at the first focus stop and at the primary action (the first button or link
// styled as the page's one primary action). CI's screens job runs it on UI pull requests; see
// .claude/agents/visual-reviewer.md#getting-a-real-browser.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const { chromium } = createRequire(`${root}apps/web/`)("@playwright/test");
const args = process.argv.slice(2);
const opt = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=") ?? fallback;
const routes = args.filter((a) => !a.startsWith("--"));
const base = opt("base", "http://localhost:3100");
const seed = opt("seed", "");
const widths = opt("widths", "390,1440").split(",").map(Number);
const tabs = Number(opt("tabs", "25"));
const out = resolve(root, ".ui-shots/tour");
if (!routes.length) throw new Error("Usage: node scripts/ui-keyboard-tour.mjs <routes> [--seed=growing]");

let learnerId = null;
if (seed) {
  learnerId = JSON.parse(readFileSync(resolve(root, ".ui-shots/learners.json"), "utf8"))[seed];
  if (!learnerId) throw new Error(`No seeded learner called "${seed}".`);
}
const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath });
const slug = (route) => (route.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home") + (seed ? `@${seed}` : "");

/** Runs in the page: what has focus now, how it is named, and whether a focus indicator shows. */
function describeFocus() {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const drawn = (node) => {
    const s = getComputedStyle(node);
    return (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== "none";
  };
  // A field inside a box that rings itself with :focus-within (the Learn composer) shows its ring on the box.
  const ringed = el.parentElement?.closest(":focus-within");
  const ring = drawn(el) || Boolean(ringed && ringed.matches("form, label, [role='group'], [role='search']") && drawn(ringed));
  const byId = (el.getAttribute("aria-labelledby") || "").split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
  const label = el.labels?.[0]?.textContent ?? "";
  const name = (el.getAttribute("aria-label") || byId.trim() || label || el.textContent || el.getAttribute("placeholder") || el.getAttribute("title") || "")
    .trim().replace(/\s+/g, " ").slice(0, 60);
  const role = el.getAttribute("role") || el.tagName.toLowerCase();
  const box = el.getBoundingClientRect();
  const inView = box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth;
  const primary = /\bbtn-primary\b|bg-action/.test(el.className?.toString?.() ?? "");
  return { role, name, ring, inView, primary };
}

let problems = 0;
for (const route of routes) {
  for (const width of widths) {
    const context = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 } });
    if (learnerId) await context.addInitScript((id) => localStorage.setItem("learningto.learner", id), learnerId);
    const page = await context.newPage();
    await page.goto(base + route, { waitUntil: "networkidle" });
    await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(500);
    const name = `${slug(route)}-${width}`;
    const lines = [`# Keyboard tour: ${route} at ${width}px${seed ? `, ${seed} learner` : ""}`, "", "| Tab | Role | Name | Focus ring | In view | Primary |", "| --- | --- | --- | --- | --- | --- |"];
    const seen = new Set();
    let primaryAt = null;
    for (let i = 1; i <= tabs; i++) {
      await page.keyboard.press("Tab");
      await page.waitForTimeout(60);
      const f = await page.evaluate(describeFocus);
      if (!f) continue;
      const key = `${f.role}|${f.name}`;
      if (seen.has(key) && i > 3) break; // wrapped round
      seen.add(key);
      if (!f.ring || !f.inView) problems += 1;
      if (f.primary && primaryAt === null) {
        primaryAt = i;
        await page.screenshot({ path: join(out, `${name}-primary.png`) });
      }
      if (i === 1) await page.screenshot({ path: join(out, `${name}-first.png`) });
      lines.push(`| ${i} | ${f.role} | ${f.name.replace(/\|/g, "/")} | ${f.ring ? "yes" : "**no**"} | ${f.inView ? "yes" : "**no**"} | ${f.primary ? "yes" : ""} |`);
    }
    lines.push("", primaryAt ? `Primary action reached on Tab ${primaryAt}.` : `Primary action not reached in ${tabs} Tabs.`);
    writeFileSync(join(out, `${name}.md`), lines.join("\n") + "\n");
    console.log(`tour: ${join(out, `${name}.md`)}`);
    await context.close();
  }
}
await browser.close();
if (problems) {
  console.error(`${problems} focus stop(s) with no visible ring or outside the view; see the tour files.`);
  process.exitCode = 1;
}
