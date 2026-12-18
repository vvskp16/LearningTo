#!/usr/bin/env node
// Check a screen against its target design image and fail when it is not close enough.
//
//   node scripts/ui-target-check.mjs [names...] [options]
//
// Targets live in design/reference/targets.json (image, route, seeded learner, size, minimum score).
// With no names, every target is checked. For each one this captures the route at the target's exact
// size, scores the match (scripts/lib/target-similarity.mjs, 0-100) and writes a side-by-side with a
// 50% overlay, so a person can see where the two differ.
// Options:
//   --base=http://localhost:3100   app origin (start scripts/review-stack.sh first)
//   --shot=path.png                score this screenshot instead of capturing one (one target only)
//   --min=80                       override the target's minimum score
//   --out=.ui-shots/target         output folder (gitignored)
//
// Exit code 1 when any target scores below its minimum. The score measures layout and colour, not
// quality or honesty: a screen can pass here and still fail review, but it cannot pass review below here.
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { targetSimilarity } from "./lib/target-similarity.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(root, "apps/web/package.json"));
const { chromium } = require("@playwright/test");

const args = process.argv.slice(2);
const opt = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=") ?? fallback;
const names = args.filter((a) => !a.startsWith("--"));
const base = opt("base", "http://localhost:3100");
const out = resolve(root, opt("out", ".ui-shots/target"));
const shotArg = opt("shot", "");
const minArg = opt("min", "");
const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);

const manifest = JSON.parse(readFileSync(resolve(root, "design/reference/targets.json"), "utf8"));
const targets = names.length ? manifest.targets.filter((t) => names.includes(t.name)) : manifest.targets;
if (!targets.length && !names.length) {
  console.log("No targets in design/reference/targets.json: nothing to score.");
  process.exit(0);
}
if (!targets.length) throw new Error(`No target called ${names.join(", ")} in design/reference/targets.json.`);
if (shotArg && targets.length > 1) throw new Error("--shot scores one screenshot: name one target.");

const learners = existsSync(resolve(root, ".ui-shots/learners.json"))
  ? JSON.parse(readFileSync(resolve(root, ".ui-shots/learners.json"), "utf8"))
  : {};
const HIDE_OVERLAYS = `nextjs-portal, [data-nextjs-toast], [data-next-badge-root], #__next-build-watcher { display: none !important; }`;

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath });
const lines = ["# Target check", ""];
let failed = 0;

const mime = (p) => (p.endsWith(".webp") ? "image/webp" : p.endsWith(".jpg") || p.endsWith(".jpeg") ? "image/jpeg" : "image/png");
const dataUri = (p) => `data:${mime(p)};base64,${readFileSync(p).toString("base64")}`;

for (const t of targets) {
  const imagePath = resolve(root, t.image);
  if (!existsSync(imagePath)) throw new Error(`Target image missing: ${t.image}. Add it before building to it.`);
  const min = Number(minArg || t.min);

  let shotPath = shotArg ? resolve(shotArg) : join(out, `${t.name}-shot.png`);
  if (!shotArg) {
    const id = t.seed ? learners[t.seed] : null;
    if (t.seed && !id) throw new Error(`No seeded learner "${t.seed}" in .ui-shots/learners.json; start scripts/review-stack.sh first.`);
    const context = await browser.newContext({ viewport: { width: t.width, height: t.height }, deviceScaleFactor: 1 });
    if (id) await context.addInitScript((v) => localStorage.setItem("learningto.learner", v), id);
    const page = await context.newPage();
    await page.goto(base + t.route, { waitUntil: "networkidle" });
    await page.addStyleTag({ content: HIDE_OVERLAYS });
    await page
      .waitForFunction(() => !document.querySelector('[role="status"] .animate-pulse, [aria-busy="true"]'), null, { timeout: 15000 })
      .catch(() => {});
    await page.waitForTimeout(600);
    await page.screenshot({ path: shotPath, animations: "disabled", caret: "hide" });
    await context.close();
  }

  // Decode both images in the browser, score in Node, then draw target | build | overlay.
  const page = await browser.newPage({ viewport: { width: 1800, height: 700 } });
  await page.setContent(`<!doctype html><body style="margin:0;font:14px system-ui;background:#fff;color:#111">
    <div id="row" style="display:flex;gap:12px;padding:12px;align-items:flex-start"></div></body>`);
  const pixels = await page.evaluate(
    async ({ a, b }) => {
      const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
      const read = (img) => {
        const c = document.createElement("canvas");
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const x = c.getContext("2d");
        x.drawImage(img, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height);
        let s = "";
        const bytes = d.data;
        for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        return { width: c.width, height: c.height, b64: btoa(s) };
      };
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      return [read(ia), read(ib)];
    },
    { a: dataUri(imagePath), b: dataUri(shotPath) },
  );
  const [ta, tb] = pixels.map((p) => ({ width: p.width, height: p.height, data: Buffer.from(p.b64, "base64") }));
  const r = targetSimilarity(ta, tb);
  const pass = r.score >= min;
  if (!pass) failed++;

  await page.evaluate(
    async ({ a, b, title }) => {
      const panel = (caption, node) => {
        const f = document.createElement("figure");
        f.style.margin = "0";
        const cap = document.createElement("figcaption");
        cap.style.cssText = "font-weight:600;margin-bottom:6px";
        cap.textContent = caption;
        node.style.width = "560px";
        node.style.border = "1px solid #ccc";
        node.style.display = "block";
        f.append(cap, node);
        document.getElementById("row").append(f);
      };
      const img = (src) => { const i = new Image(); i.src = src; return i; };
      const ia = img(a);
      const ib = img(b);
      await Promise.all([ia.decode(), ib.decode()]);
      const c = document.createElement("canvas");
      c.width = ia.naturalWidth;
      c.height = ia.naturalHeight;
      const x = c.getContext("2d");
      x.drawImage(ia, 0, 0);
      x.globalAlpha = 0.5;
      x.drawImage(ib, 0, 0, c.width, (ib.naturalHeight * c.width) / ib.naturalWidth);
      panel("Target", ia);
      panel("Build", ib);
      panel(title, c);
    },
    { a: dataUri(imagePath), b: dataUri(shotPath), title: `Overlay 50%: score ${r.score} (min ${min})` },
  );
  const sideBySide = join(out, `${t.name}-vs-target.png`);
  await page.locator("#row").screenshot({ path: sideBySide });
  await page.close();

  const parts = `layout ${(100 * r.layout).toFixed(0)}, palette ${(100 * r.palette).toFixed(0)}, colour placement ${(100 * r.placement).toFixed(0)}`;
  lines.push(
    `## ${t.name}: ${pass ? "PASS" : "FAIL"} ${r.score} (min ${min})`,
    "",
    `- Route ${t.route}${t.seed ? ` as "${t.seed}"` : ""} at ${t.width}x${t.height}`,
    `- Parts: ${parts}`,
    `- Side by side: ${sideBySide}`,
    `- Spec: ${t.spec ?? "none"}`,
    "",
  );
  console.log(`${t.name}: ${pass ? "PASS" : "FAIL"} ${r.score} (min ${min}; ${parts}) → ${sideBySide}`);
}

await browser.close();
writeFileSync(join(out, "target.md"), lines.join("\n"));
if (failed) {
  console.error(`${failed} target(s) below the minimum. Do not report the screen as matching the design.`);
  process.exit(1);
}
