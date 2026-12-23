// Follow-up probe (5b90126), F7 and M1: chip order on Treble clef notes (shaky prerequisite offered unasked) and
// after "lets try new skill". Usage: PLAYWRIGHT_CHROMIUM_EXECUTABLE=/tmp/chromium node probe_order.mjs BASE OUTDIR
import { createRequire } from "node:module";
const require = createRequire("/home/claude/learningto/apps/web/package.json");
const { chromium } = require("@playwright/test");
const [base, out] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ["--disable-webgl"] });
const res = {};
async function row(page) {
  return page.evaluate(() => {
    const r = document.querySelector(".coach-chips").getBoundingClientRect();
    return {
      groups: [...document.querySelectorAll(".coach-chips [role=group]")].map((g) => ({ label: g.getAttribute("aria-label"), hairline: g.classList.contains("coach-chip-after") })),
      chips: [...document.querySelectorAll(".coach-chips .coach-chip")].map((c) => { const b = c.getBoundingClientRect(); return { name: c.textContent, inRow: b.left >= r.left - 1 && b.right <= r.right + 1 }; }),
    };
  });
}
for (const width of [390, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: width < 600 ? 844 : 900 } });
  await page.goto(`${base}/learn`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${base}/learn`);
  await page.getByRole("button", { name: /^Read sheet music/ }).click();
  await page.locator("#coach-now h2").first().waitFor();
  const learner = await page.evaluate(() => localStorage.getItem("learningto.learner"));
  const r = await page.request.post(`${base}/api/learners/${learner}/coach/commands`, { data: { operation: "move", move: "go", conceptId: "treble-notes" }, headers: { "Idempotency-Key": `k${Date.now()}${width}` } });
  await page.reload(); await page.locator("#coach-now h2").first().waitFor(); await page.waitForLoadState("networkidle");
  const prereq = { status: r.status(), heading: await page.locator("h1").first().innerText(), ...(await row(page)) };
  await page.screenshot({ path: `${out}/prereq-${width}.png` });
  const input = page.locator("#coach-say");
  await input.fill("lets try new skill");
  await Promise.all([page.waitForResponse((x) => x.url().endsWith("/coach/commands")), input.press("Enter")]);
  await page.waitForLoadState("networkidle");
  const asked = await row(page);
  await page.screenshot({ path: `${out}/newskill-${width}.png` });
  res[width] = { prereq, askedNewSkill: asked };
  await page.close();
}
console.log(JSON.stringify(res, null, 1));
await browser.close();
