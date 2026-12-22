#!/usr/bin/env node
// Record the main journeys the way people break them, as video and a Playwright trace, for the breaker reviewer.
//
//   node scripts/ui-break.mjs [journeys...] [--base=http://localhost:3100] [--widths=390,1440] [--out=.ui-shots/break]
//
// Each journey starts a fresh learner and repeats, toggles, double-clicks, reloads and goes Back and Forward
// (scripts/ui-journeys.mjs). After every step it checks what any learner would notice: a line said twice in a row,
// help notices piling up, a page change with no transition, a page error, a failed request, a page that changed on reload. Writes <journey>-<width>.webm, a trace zip and
// report.md with the time of each step in the video, so a reviewer can pull the frames around a step:
//   ffmpeg -ss <seconds> -i <journey>-<width>.webm -frames:v 6 -vf fps=10 step-%02d.png
// Problems are reported in report.md and the exit code, so CI can show them without the screens job failing.
// The sequence tests in apps/web/e2e/sequences.spec.ts enforce the same rules on random sequences.
import { createRequire } from "node:module";
import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { JOURNEYS, repeatedLines, stackedNotices } from "./ui-journeys.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(root, "apps/web/package.json"));
const { chromium } = require("@playwright/test");

const args = process.argv.slice(2);
const opt = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=") ?? fallback;
const base = opt("base", "http://localhost:3100");
const out = resolve(root, opt("out", ".ui-shots/break"));
const widths = opt("widths", "390,1440").split(",").map(Number);
const wanted = args.filter((a) => !a.startsWith("--"));
const journeys = wanted.length ? JOURNEYS.filter((j) => wanted.includes(j.id)) : JOURNEYS;
if (!journeys.length) throw new Error(`No journey called ${wanted.join(", ")}. Known: ${JOURNEYS.map((j) => j.id).join(", ")}`);
const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);

async function conversation(page) {
  const log = page.getByRole("log", { name: "Conversation" });
  if (!(await log.count())) return [];
  return log.locator(":scope > div").evaluateAll((nodes) => nodes.map((n) => (n.textContent ?? "").replace(/\s+/g, " ").trim()));
}

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath, args: ["--disable-webgl"] });
const report = ["# Break run", "", `Base ${base}. Each journey starts a fresh learner. Times are seconds into the video.`, ""];
let problems = 0;

for (const journey of journeys) {
  for (const width of widths) {
    const name = `${journey.id}-${width}`;
    const context = await browser.newContext({
      viewport: { width, height: width < 600 ? 844 : 900 },
      reducedMotion: "no-preference", // transitions must show in the video
      recordVideo: { dir: join(out, "raw"), size: { width: Math.min(width, 1280), height: width < 600 ? 844 : 800 } },
    });
    await context.tracing.start({ screenshots: true, snapshots: true });
    // Count transitions of the page itself (an animation on main, #content or their direct child, or a view
    // transition), so a page change with no transition can be told apart. Plants swaying inside the page don't count.
    await context.addInitScript(() => {
      window.__motion = 0;
      const page = (el) => el instanceof Element && (el.matches("main, #content") || Boolean(el.parentElement?.matches("main, #content")));
      addEventListener("animationstart", (e) => page(e.target) && (window.__motion += 1), true);
      const start = document.startViewTransition?.bind(document);
      if (start) document.startViewTransition = (...a) => ((window.__motion += 1), start(...a));
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(`page error: ${e.message}`));
    page.on("response", (r) => r.status() >= 500 && errors.push(`HTTP ${r.status()} ${r.url().replace(base, "")}`));
    const started = Date.now();
    const rows = [];
    const ctx = { page, base, conversation: () => conversation(page) };
    for (const step of journey.steps) {
      const at = ((Date.now() - started) / 1000).toFixed(1);
      const found = [];
      try {
        const before = await conversation(page);
        if (step.moves) await page.evaluate(() => (window.__motion = 0)).catch(() => {});
        await step.run(ctx);
        await page.waitForLoadState("networkidle").catch(() => {});
        await page.waitForTimeout(400); // let motion finish so the video shows the end state
        const after = await conversation(page);
        found.push(...repeatedLines(after), ...stackedNotices(after));
        if (step.moves && !(await page.evaluate(() => window.__motion ?? 0).catch(() => 0))) {
          found.push("the page changed with no transition (no animation or view transition started)");
        }
        if (step.same && JSON.stringify(after) !== JSON.stringify(before)) found.push("the conversation changed, and this step should leave it as it was");
        if (step.adds !== undefined && after.length - before.length > step.adds) {
          found.push(`added ${after.length - before.length} lines; at most ${step.adds} expected`);
        }
      } catch (error) {
        found.push(`step failed: ${String(error.message).split("\n")[0]}`);
      }
      found.push(...errors.splice(0));
      problems += found.length;
      rows.push(`| ${at} | ${step.name} | ${found.length ? found.join("<br>") : "ok"} |`);
    }
    await context.tracing.stop({ path: join(out, `${name}-trace.zip`) });
    const video = page.video();
    await context.close();
    if (video) renameSync(await video.path(), join(out, `${name}.webm`));
    report.push(`## ${journey.title} at ${width}px`, "", journey.why, "", `Video \`${name}.webm\`, trace \`${name}-trace.zip\` (npx playwright show-trace).`, "");
    report.push("| Time | Step | Found |", "| --- | --- | --- |", ...rows, "");
  }
}
await browser.close();
report.splice(3, 0, problems ? `**${problems} problem(s) found.**` : "**Nothing found.** Watch the videos anyway: a script only checks what it was told to.", "");
writeFileSync(join(out, "report.md"), report.join("\n"));
console.log(`${problems ? `${problems} problem(s)` : "No problems"}; report in ${join(out, "report.md")}`);
if (problems) process.exitCode = 1;
