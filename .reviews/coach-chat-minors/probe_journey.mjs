// Follow-up probe (5b90126): does say()'s "added = innerText.slice(before)" still see the new coach line when the
// earlier talk folds under "Show earlier" in the same step? Usage:
// PLAYWRIGHT_CHROMIUM_EXECUTABLE=/tmp/chromium node .reviews/coach-chat-minors/probe_slice.mjs http://127.0.0.1:3300 390
import { createRequire } from "node:module";
const require = createRequire("/home/claude/learningto/apps/web/package.json");
const { chromium } = require("@playwright/test");
const FIXED = /I didn't follow that|I don't have an answer to that in this lesson|I can't do that here/;
const [base, width = "390"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
const page = await browser.newPage({ viewport: { width: Number(width), height: 844 } });
await page.goto(`${base}/learn`);
await page.evaluate(() => localStorage.clear());
await page.goto(`${base}/learn`);
await page.getByRole("button", { name: /^Mental addition/ }).click();
await page.locator("#coach-now h2").first().waitFor();
const log = page.getByRole("log", { name: "Conversation" });
async function say(text) {
  const before = (await log.innerText()).length;
  const folds = await page.locator("details.coach-earlier").count();
  const input = page.locator("#coach-say");
  await input.fill(text);
  await Promise.all([page.waitForResponse((r) => r.url().endsWith("/coach/commands")), input.press("Enter")]);
  await page.waitForLoadState("networkidle");
  const all = await log.innerText();
  const added = all.slice(before);
  const lines = all.trim().split("\n").filter(Boolean);
  console.log(JSON.stringify({ text, before, after: all.length, foldsBefore: folds, foldsAfter: await page.locator("details.coach-earlier").count(),
    guardSees: added.trim().slice(-120), guardFails: FIXED.test(added), fixedLineOnScreenAtEnd: FIXED.test(lines.slice(-3).join(" ")), lastLines: lines.slice(-2) }));
}
async function answerRight() {
  const figure = page.locator("#coach-now").getByText(/^\d+ \+ \d+$/);
  const sum = String((await figure.first().innerText()).split(" + ").map(Number).reduce((a, b) => a + b, 0));
  for (const label of await page.locator("#coach-now fieldset label:has(input:enabled)").all()) {
    if ((await label.locator("span").first().innerText()) === sum) { await label.click(); break; }
  }
  await page.getByRole("button", { name: "Check answer" }).click();
  await page.waitForLoadState("networkidle");
}
await say("hi"); await say("which model are you"); await say("lets try new skill"); await say("no thanks");
await answerRight();
for (const btn of ["Next one"]) {
  const b = page.getByRole("button", { name: btn });
  if (await b.count()) { await b.first().click(); await page.waitForLoadState("networkidle"); console.log(JSON.stringify({ clicked: btn })); }
}
await say("thanks");


await browser.close();
