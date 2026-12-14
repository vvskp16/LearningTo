#!/usr/bin/env node
// Put before and after screenshots side by side, with a third panel marking changed pixels.
//
//   node scripts/ui-compare.mjs [--before=.ui-shots/before] [--after=.ui-shots/after] [--out=.ui-shots/compare]
//
// Pairs files with the same name in both folders (as written by ui-shot.mjs --label=before / --label=after)
// and writes one comparison PNG per pair, plus the share of pixels that changed. Uses the Playwright
// Chromium that ui-shot.mjs uses; nothing else to install. A pixel count shows where things moved,
// not whether the change is better: read the images.
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(root, "apps/web/package.json"));
const { chromium } = require("@playwright/test");
const opt = (name, fallback) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=") ?? fallback;
const before = resolve(root, opt("before", ".ui-shots/before"));
const after = resolve(root, opt("after", ".ui-shots/after"));
const out = resolve(root, opt("out", ".ui-shots/compare"));
const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);

const pairs = readdirSync(after).filter((f) => f.endsWith(".png") && existsSync(join(before, f)));
if (!pairs.length) throw new Error(`No PNG names appear in both ${before} and ${after}.`);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const lines = ["# Before and after", ""];

for (const file of pairs) {
  const uri = (dir) => `data:image/png;base64,${readFileSync(join(dir, file)).toString("base64")}`;
  await page.setContent(`<!doctype html><body style="margin:0;font:14px system-ui;background:#fff;color:#111">
    <div id="row" style="display:flex;gap:16px;padding:16px;align-items:flex-start"></div></body>`);
  const changed = await page.evaluate(
    async ({ a, b }) => {
      const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      const w = Math.max(ia.width, ib.width);
      const h = Math.max(ia.height, ib.height);
      const draw = (img) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0); return x.getImageData(0, 0, w, h); };
      const da = draw(ia), db = draw(ib);
      const diff = new ImageData(w, h);
      let n = 0;
      for (let i = 0; i < da.data.length; i += 4) {
        const d = Math.abs(da.data[i] - db.data[i]) + Math.abs(da.data[i + 1] - db.data[i + 1]) + Math.abs(da.data[i + 2] - db.data[i + 2]);
        const g = (db.data[i] + db.data[i + 1] + db.data[i + 2]) / 3;
        if (d > 30) { n++; diff.data.set([230, 40, 60, 255], i); } else diff.data.set([g, g, g, 70], i);
      }
      const panel = (title, node) => { const f = document.createElement("figure"); f.style.margin = "0"; const cap = document.createElement("figcaption"); cap.style.cssText = "font-weight:600;margin-bottom:6px"; cap.textContent = title; f.append(cap); node.style.width = "480px"; node.style.border = "1px solid #ccc"; f.append(node); document.getElementById("row").append(f); };
      const ca = document.createElement("img"); ca.src = a;
      const cb = document.createElement("img"); cb.src = b;
      const cd = document.createElement("canvas"); cd.width = w; cd.height = h; cd.getContext("2d").putImageData(diff, 0, 0);
      panel("Before", ca); panel("After", cb); panel(`Changed pixels: ${((100 * n) / (w * h)).toFixed(1)}%`, cd);
      await new Promise((r) => setTimeout(r, 50));
      return (100 * n) / (w * h);
    },
    { a: uri(before), b: uri(after) },
  );
  const target = join(out, file);
  await page.locator("#row").screenshot({ path: target });
  lines.push(`- ${file}: ${changed.toFixed(1)}% of pixels changed → ${target}`);
  console.log(`${file}: ${changed.toFixed(1)}% changed`);
}
await browser.close();
writeFileSync(join(out, "compare.md"), lines.join("\n"));
