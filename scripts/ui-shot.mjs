#!/usr/bin/env node
// Screenshot app routes at phone and desktop widths so UI changes can be seen, not guessed.
// Usage: node scripts/ui-shot.mjs [routes...] [--base=http://localhost:3000] [--out=.ui-shots]
// Use localhost, not 127.0.0.1: next dev blocks dev assets for other origins, so pages never hydrate.
// Also reports page errors, failed requests and sideways overflow for each shot.
import { createRequire } from "node:module";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(root, "apps/web/package.json"));
const { chromium } = require("@playwright/test");

const args = process.argv.slice(2);
const opt = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=") ?? fallback;
const routes = args.filter((a) => !a.startsWith("--"));
const base = opt("base", "http://localhost:3000");
const out = resolve(root, opt("out", ".ui-shots"));
const widths = opt("widths", "390,1280").split(",").map(Number);
const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath });
let problems = 0;
for (const route of routes.length ? routes : ["/"]) {
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: width < 600 ? 844 : 900 } });
    const issues = [];
    page.on("pageerror", (e) => issues.push(`page error: ${e.message}`));
    page.on("requestfailed", (r) => issues.push(`request failed: ${r.url()}`));
    await page.goto(base + route, { waitUntil: "networkidle" });
    // Wait out loading spinners (role=status with the animated dot) before shooting.
    await page.waitForFunction(() => !document.querySelector('[role="status"] .animate-pulse, [aria-busy="true"]'), null, { timeout: 15000 }).catch(() => issues.push("still loading after 15s"));
    await page.waitForTimeout(400);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 0) issues.push(`page scrolls sideways by ${overflow}px`);
    const name = `${route.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home"}-${width}.png`;
    await page.screenshot({ path: join(out, name), fullPage: true });
    console.log(`${join(out, name)}${issues.length ? "\n  " + issues.join("\n  ") : "  ok"}`);
    problems += issues.length;
    await page.close();
  }
}
await browser.close();
process.exitCode = problems ? 1 : 0;
