import { appendFileSync, mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/**
 * The UX budget (founder, 2026-12-22: "clean but not best UX with spaces, text, no of buttons or clicks"). Every main
 * moment of learning is measured, not judged by eye, against the targets in .reviews/ux-pass/plan.json and the
 * acceptance scenarios A1 to A8 in .reviews/ux-pass/acceptance.json, at a phone (390 x 844) and a laptop
 * (1440 x 813). Each test prints its measurements, so a run shows the numbers as well as pass or fail.
 *
 *   primary  green buttons in view (lib/ui.ts btn.primary): exactly one, or none while nothing can be done yet
 *   actions  other buttons and links in view in the page, not counting the answer choices, the input, its Send and
 *            the help menu inside the input: at most 2 beside an open problem, at most 3 after an answer
 *   words    words the coach added since the learner's last press, not counting folded text: at most 40
 *   long     coach paragraphs over 2 sentences: none
 */

const SIZES = [
  { name: "phone", width: 390, height: 844 },
  { name: "laptop", width: 1440, height: 813 },
] as const;

type Measure = {
  primary: number;
  actions: string[];
  words: number;
  long: string[];
  checkInView: boolean | null;
  choicesInView: boolean | null;
  inputInView: boolean | null;
  frameTop: number;
  helpPanel: boolean;
  band: number | null;
};

/** Measured in the page, after motion has settled. */
async function measure(page: Page): Promise<Measure> {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(450);
  return page.evaluate(() => {
    const main = document.querySelector("#content") ?? document.body;
    const vh = window.innerHeight;
    const dockTop = document.querySelector(".coach-dock")?.getBoundingClientRect().top ?? vh;
    const shown = (el: Element) => {
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && style.visibility !== "hidden" && r.bottom > 0 && r.top < vh;
    };
    const whole = (el: Element | null, above = vh) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= above + 0.5;
    };
    const controls = Array.from(main.querySelectorAll<HTMLElement>("button, a[href]")).filter(
      (el) => shown(el) && !(el as HTMLButtonElement).disabled && !el.closest("fieldset, .coach-say, summary"),
    );
    const isPrimary = (el: Element) => el.className.includes("bg-action") || el.className.includes("tree-act-primary");
    const newTurns = Array.from(document.querySelectorAll<HTMLElement>("[data-new]")).filter(
      (el) => !el.closest("#coach-now") && !el.closest("details:not([open])"),
    );
    // The reply to a wrong answer sits inside the live problem; it counts as coach words too (review F6).
    const feedback = document.querySelector<HTMLElement>("#coach-now #coach-feedback");
    const said = [...newTurns.map((el) => el.innerText), feedback?.innerText ?? ""].join(" ");
    const long = newTurns
      .flatMap((el) => Array.from(el.querySelectorAll<HTMLElement>("p, li")))
      .map((p) => p.innerText.trim())
      .filter((t) => t.split(/(?<=[.!?])\s+/).filter(Boolean).length > 2);
    const frame = window.innerWidth >= 1024 ? document.querySelector("#app-side") : document.querySelector(".app-bar");
    const live = document.querySelector("#coach-now");
    const fieldset = live?.querySelector("fieldset") ?? null;
    const check = live?.querySelector('button[type="submit"]') ?? null;
    return {
      primary: controls.filter(isPrimary).length,
      actions: controls.filter((el) => !isPrimary(el)).map((el) => (el.textContent ?? "").replace(/\s+/g, " ").trim()),
      words: said.split(/\s+/).filter((w) => /\w/.test(w)).length,
      long,
      checkInView: check ? whole(check, dockTop) : null,
      choicesInView: fieldset ? whole(fieldset, dockTop) : null,
      inputInView: whole(document.querySelector(".coach-say")),
      frameTop: Math.round(frame?.getBoundingClientRect().top ?? 0) + 0, // + 0 turns -0 into 0
      // Empty space between the newest thing in the conversation and the input (acceptance: at most 64 px).
      band: (() => {
        const talk = document.querySelector(".coach-talk");
        if (!talk || !document.querySelector(".coach-dock")) return null;
        const items = [...Array.from(talk.querySelectorAll<HTMLElement>('[id^="turn-"]')), ...Array.from(talk.querySelectorAll<HTMLElement>("#coach-now > *"))]
          .filter((el) => !el.closest(".coach-side") && el.getBoundingClientRect().height > 0);
        const bottom = Math.max(...items.map((el) => el.getBoundingClientRect().bottom));
        return Number.isFinite(bottom) ? Math.round(dockTop - bottom) : null;
      })(),
      helpPanel: Array.from(document.querySelectorAll('[role="group"]')).some(
        (g) => g.getAttribute("aria-labelledby") && /Help with each problem/.test(g.textContent ?? "") && shown(g) && !g.closest(".coach-help-menu"),
      ),
    };
  });
}

const NOTICE = /^(The next one |No help from here)/;

/**
 * Print one line per step into the CI log, with the width, and keep the same rows in test-results/ux-measure.jsonl,
 * so a before and after can be read without rerunning anything (U1).
 */
async function record(page: Page, step: string) {
  const m = await measure(page);
  const width = page.viewportSize()?.width ?? 0;
  test.info().annotations.push({ type: "measure", description: `${width} ${step}: ${JSON.stringify(m)}` });
  console.log(`[ux-budget] ${width}px | ${test.info().title} | ${step} | ${JSON.stringify(m)}`);
  mkdirSync("test-results", { recursive: true });
  appendFileSync("test-results/ux-measure.jsonl", `${JSON.stringify({ width, test: test.info().title, step, ...m })}\n`);
  return m;
}

/** Coach sentences in the conversation and its help cards (beside it on laptops), to find any said twice (N2). */
async function sentences(page: Page) {
  const lines = await page.locator('main [id^="turn-"] p.leading-relaxed, main section[aria-label="Help"] li, main section[aria-label="Worked example"] li')
    .locator("visible=true").allInnerTexts().catch(() => []);
  return lines.flatMap((l) => l.split(/(?<=[.!?])\s+/)).map((x) => x.trim()).filter((x) => x.split(/\s+/).length > 2);
}

/** The page stays where it was: the sidebar (laptop) or phone bar doesn't move and the input is in view. */
function steady(m: Measure, before: Measure) {
  expect(m.frameTop, "the sidebar or phone bar moved").toBe(before.frameTop);
  expect(m.frameTop, "an empty band above the page").toBe(0);
  expect(m.inputInView, "the input is out of view").toBe(true);
}

const live = (page: Page) => page.locator("#coach-now");
const hint = (page: Page) => page.getByRole("button", { name: /^(Give me a hint|Walk me through it|Show me the answer)$/ });

async function sum(page: Page) {
  const figure = await live(page).getByText(/^\d+ \+ \d+$/).innerText();
  return String(figure.split(" + ").map(Number).reduce((a, b) => a + b, 0));
}

async function pick(page: Page, right: boolean) {
  const answer = await sum(page);
  for (const label of await live(page).locator("fieldset label:has(input:enabled)").all()) {
    if (((await label.locator("span").first().innerText()) === answer) === right) {
      await label.click();
      return;
    }
  }
  throw new Error("No such choice");
}

/** A learner part way in: one Mental addition problem solved, the next one open. */
async function growing(page: Page) {
  await page.goto("/learn");
  await page.getByRole("button", { name: /^Mental addition/ }).click();
  await expect(live(page).getByRole("heading", { level: 2 })).toBeVisible();
  await pick(page, true);
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByRole("button", { name: "Next one" })).toBeVisible();
  await page.getByRole("button", { name: "Next one" }).click();
  await expect(live(page).getByRole("heading", { level: 2 })).toBeVisible();
}

for (const size of SIZES) {
  test.describe(`${size.name} ${size.width}x${size.height}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test("A1 first visit: one start, three clicks to a checked answer, little to read", async ({ page }) => {
      await page.goto("/");
      await expect(page).toHaveURL(/\/learn$/);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("What would you like to be able to do?");
      const first = await record(page, "first screen");
      expect(first.primary).toBe(1);
      const words = await page.locator("#content").evaluate((el) => (el as HTMLElement).innerText.split(/\s+/).filter((w) => /\w/.test(w)).length);
      expect(words, "words on the first screen").toBeLessThanOrEqual(40);

      // Click 1 opens a problem, with nothing to press in between.
      await page.getByRole("button", { name: /^Mental addition/ }).click();
      await expect(live(page).getByRole("heading", { level: 2 })).toBeVisible();
      const problem = await record(page, "first problem");
      expect(problem.primary, "nothing to check until a choice is picked").toBe(0);
      expect(problem.actions.length).toBeLessThanOrEqual(2);
      expect(problem.words, "coach words with the first problem (T3, review F1)").toBeLessThanOrEqual(40);
      expect(problem.checkInView).toBe(true);
      expect(problem.band ?? 0, "empty band above the input").toBeLessThanOrEqual(64);
      // Clicks 2 and 3: pick, Check.
      await pick(page, true);
      expect((await record(page, "picked")).primary).toBe(1);
      await page.getByRole("button", { name: "Check answer" }).click();
      await expect(page.getByText("Solved on your own")).toBeVisible();
      const labels = await page.locator("#content button:visible").allInnerTexts();
      expect(new Set(labels).size, "two buttons with the same label").toBe(labels.length);
      if (size.width >= 1024) {
        await expect(page.locator("#app-side").getByRole("link", { name: /Two-digit addition/ })).toBeVisible();
      }
      // Back stays in LearningTo: the garden, with the new skill and one way on (A1 back stress, review F4).
      await page.goBack();
      await expect(page).toHaveURL(/\/$/);
      const home = await record(page, "back to the garden");
      // One way on, or none when the only concept is done for today ("You're caught up").
      expect(home.primary, "one way on from the garden").toBeLessThanOrEqual(1);
      await expect(page.getByRole("heading", { level: 2, name: /^(Up next|You.re caught up|\d+ checks? (is |are )?ready)/ })).toBeVisible();
      await page.goForward();
      await expect(page).toHaveURL(/\/learn$/);
      await expect(page.getByText("Solved on your own")).toHaveCount(1);
    });

    test("A2 a new problem: choices, Check and the input in view; two actions beside it; no help panel", async ({ page }) => {
      await growing(page);
      const m = await record(page, "problem open");
      expect(m.choicesInView).toBe(true);
      expect(m.checkInView).toBe(true);
      expect(m.inputInView).toBe(true);
      expect(m.actions.length, m.actions.join(", ")).toBeLessThanOrEqual(2);
      expect(m.helpPanel).toBe(false);
      expect(m.words).toBeLessThanOrEqual(40);
      expect(m.long).toEqual([]);
      expect(m.band ?? 0, "empty band above the input").toBeLessThanOrEqual(64);
      await pick(page, true);
      expect((await record(page, "picked")).primary).toBe(1);
    });

    test("A3 one Hint button that escalates, never pushing Check out of view", async ({ page }) => {
      await growing(page);
      let before = await record(page, "before hint");
      for (const press of [1, 2, 3]) {
        if (!(await hint(page).count())) break;
        await hint(page).first().click();
        const m = await record(page, `hint ${press}`);
        expect(m.words, `words after hint ${press}`).toBeLessThanOrEqual(40);
        expect(m.long).toEqual([]);
        expect(m.actions.length, m.actions.join(", ")).toBeLessThanOrEqual(2);
        expect(m.checkInView, `Check in view after hint ${press}`).toBe(true);
        steady(m, before);
        before = m;
      }
    });

    test("A4 help level is one menu in the input; back and forth leaves one short line", async ({ page }) => {
      await growing(page);
      const before = await record(page, "before");
      const menu = page.getByRole("button", { name: /^Help with each problem/ });
      // The founder's kind of sequence, every level and back again (escape E-1, review F2).
      for (const level of ["Start me off", "On my own", "Start me off", "Show me one first", "On my own", "Show me one first", "Start me off"]) {
        await menu.click();
        await page.getByRole("group", { name: "Help with each problem" }).getByRole("button", { name: level }).click();
        await page.waitForLoadState("networkidle");
      }
      const m = await record(page, "after five changes");
      expect(m.helpPanel).toBe(false);
      const notices = await page.getByRole("log", { name: "Conversation" }).getByText(NOTICE).allInnerTexts();
      expect(notices.length).toBeLessThanOrEqual(1);
      for (const n of notices) expect(n.split(/\s+/).length).toBeLessThanOrEqual(12);
      const said = await sentences(page);
      expect(said.filter((x, i) => said.indexOf(x) !== i), "a sentence said twice").toEqual([]);
      await expect(page.getByRole("region", { name: "Worked example" })).toHaveCount(1);
      await page.reload();
      await expect(live(page).getByRole("heading", { level: 2 })).toBeVisible();
      await expect(page.getByRole("log", { name: "Conversation" }).getByText(NOTICE)).toHaveCount(notices.length);
      expect(m.checkInView).toBe(true);
      steady(m, before);
    });

    test("A5 a right answer: a short reply, one Next, and the next problem in view", async ({ page }) => {
      await growing(page);
      await pick(page, true);
      const before = await record(page, "picked");
      await page.getByRole("button", { name: "Check answer" }).click();
      // After two alone in a row the coach suggests a break: "One more of these" takes Next one's place.
      const next = page.getByRole("button", { name: /^(Next one|One more of these)$/ });
      await expect(next).toBeVisible();
      const m = await record(page, "after Check");
      expect(m.primary).toBe(1);
      expect(m.actions.length, m.actions.join(", ")).toBeLessThanOrEqual(2);
      expect(m.words).toBeLessThanOrEqual(40);
      expect(m.long).toEqual([]);
      await expect(page.getByText(/^Next check opens/).locator("visible=true")).toHaveCount(0);
      steady(m, before);
      await next.click();
      await expect(live(page).getByRole("heading", { level: 2 })).toBeVisible();
      const after = await record(page, "after Next one");
      steady(after, m);
      expect(after.choicesInView).toBe(true);
      expect(after.checkInView).toBe(true);
    });

    test("A6 a wrong answer: a short reply, the problem kept, the page steady", async ({ page }) => {
      await growing(page);
      await pick(page, false);
      const before = await record(page, "picked");
      await page.getByRole("button", { name: "Check answer" }).click();
      await expect(live(page).getByText("Not yet.")).toBeVisible();
      const m = await record(page, "after Check");
      expect(m.words).toBeLessThanOrEqual(40);
      expect(m.long).toEqual([]);
      expect(m.actions.length, m.actions.join(", ")).toBeLessThanOrEqual(3);
      expect(m.primary).toBeLessThanOrEqual(1);
      expect(m.choicesInView).toBe(true);
      expect(m.checkInView, "Check stays in view to try again").toBe(true);
      expect(m.band ?? 0, "empty band above the input").toBeLessThanOrEqual(64);
      steady(m, before);
    });

    test("A7 a missed check: under 40 words, no repeated lines, three actions at most", async ({ page }) => {
      await growing(page);
      await pick(page, true);
      await page.getByRole("button", { name: "Check answer" }).click();
      const learner = await page.evaluate(() => localStorage.getItem("learningto.learner"));
      expect((await page.request.post(`/api/learners/${learner}/clock`, { data: { days: 30 } })).ok()).toBe(true);
      await page.goto("/learn");
      await page.getByRole("button", { name: /^Start the check/ }).click();
      await pick(page, false);
      await page.getByRole("button", { name: "Submit" }).click();
      await expect(page.getByText(/^The answer was/)).toBeVisible();
      const m = await record(page, "after the missed check");
      expect(m.words).toBeLessThanOrEqual(40);
      expect(m.long).toEqual([]);
      expect(m.actions.length, m.actions.join(", ")).toBeLessThanOrEqual(2);
      expect(m.primary).toBe(1);
      expect(m.helpPanel).toBe(false);
      expect(m.inputInView).toBe(true);
      await expect(page.getByRole("log", { name: "Conversation" }).getByText(/^The next one /)).toHaveCount(0);
    });

    test("A8 Recent fills as soon as a concept opens, and opens it where it was left", async ({ page }) => {
      await page.goto("/learn");
      await page.getByRole("button", { name: /^Mental addition/ }).click();
      await expect(live(page).getByRole("heading", { level: 2 })).toBeVisible();
      // On a phone the sidebar is the drawer behind the menu button (review F5: this ran at 1440 only).
      const menu = page.getByRole("button", { name: "Open the menu" });
      const phone = size.width < 1024;
      const side = phone ? page.getByRole("dialog", { name: "LearningTo" }) : page.locator("#app-side");
      if (phone) await menu.click();
      const recent = side.getByRole("region", { name: "Recent" });
      await expect(recent.getByRole("link", { name: /Two-digit addition/ })).toBeVisible();
      if (phone) await page.keyboard.press("Escape");
      const before = await record(page, "problem open");
      if (phone) await menu.click();
      await side.getByRole("link", { name: "Your garden" }).click();
      await expect(page).toHaveURL(/\/$/);
      if (phone) await menu.click();
      await recent.getByRole("link", { name: /Two-digit addition/ }).click();
      await expect(live(page).getByRole("heading", { level: 2 })).toBeVisible();
      const m = await record(page, "back from Recent");
      steady(m, before);
      if (!phone) await expect(recent.getByRole("link", { name: /Two-digit addition/ })).toHaveCount(1);
    });

    test("slow network: a second press is ignored, and help shows it is saving (stress sets, review F5)", async ({ page }) => {
      await growing(page);
      // Every answer, hint and help change now takes 1.5 s, as on a slow phone connection.
      await page.route("**/api/**", async (route) => {
        if (route.request().method() === "POST") await new Promise((done) => setTimeout(done, 1500));
        await route.continue();
      });
      // Help for the open problem shows in the conversation on phones and beside it on laptops, so count both.
      const helpShown = page.locator("main").getByRole("region", { name: "Help" });
      const helps = await helpShown.count();
      await hint(page).first().dblclick();
      await expect(helpShown).toHaveCount(helps + 1);
      await page.waitForLoadState("networkidle");
      await expect(helpShown).toHaveCount(helps + 1);

      const menu = page.getByRole("button", { name: /^Help with each problem/ });
      await menu.click();
      // Change to a level other than the current one, so a request goes out.
      const other = /No help/.test((await menu.getAttribute("aria-label")) ?? (await menu.innerText())) ? /Start me off/ : /On my own/;
      await page.getByRole("group", { name: "Help with each problem" }).getByRole("button", { name: other }).click();
      await expect(menu).toHaveAttribute("aria-busy", "true");
      await expect(menu).not.toHaveAttribute("aria-busy", "true", { timeout: 10_000 });

      // Count the answers sent, not lines on screen (earlier turns fold away as the conversation grows).
      const answers: string[] = [];
      page.on("request", (request) => {
        if (request.method() === "POST" && /coach\/commands$/.test(request.url()) && /"operation":"action"/.test(request.postData() ?? "")) answers.push(request.url());
      });
      await pick(page, true);
      await page.getByRole("button", { name: "Check answer" }).dblclick();
      await expect(page.getByRole("button", { name: /^(Next one|One more of these)$/ })).toBeVisible({ timeout: 10_000 });
      await page.waitForLoadState("networkidle");
      expect(answers, "a second press sent a second answer").toHaveLength(1);
      const m = await record(page, "after a slow double Check");
      expect(m.primary).toBe(1);
      steady(m, m);
    });
  });
}
