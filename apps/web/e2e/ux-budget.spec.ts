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
    const said = newTurns.map((el) => el.innerText).join(" ");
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
      helpPanel: Array.from(document.querySelectorAll('[role="group"]')).some(
        (g) => g.getAttribute("aria-labelledby") && /Help with each problem/.test(g.textContent ?? "") && shown(g) && !g.closest(".coach-help-menu"),
      ),
    };
  });
}

async function record(page: Page, step: string) {
  const m = await measure(page);
  test.info().annotations.push({ type: "measure", description: `${step}: ${JSON.stringify(m)}` });
  console.log(`[ux-budget] ${test.info().title} | ${step} | ${JSON.stringify(m)}`);
  return m;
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
      for (const level of ["Start me off", "On my own", "Start me off", "On my own", "Start me off"]) {
        await menu.click();
        await page.getByRole("group", { name: "Help with each problem" }).getByRole("button", { name: level }).click();
        await page.waitForLoadState("networkidle");
      }
      const m = await record(page, "after five changes");
      expect(m.helpPanel).toBe(false);
      const notices = await page.getByRole("log", { name: "Conversation" }).getByText(/^(The next one |From the next one|No help from here|The worked example is above)/).allInnerTexts();
      expect(notices.length).toBeLessThanOrEqual(1);
      for (const n of notices) expect(n.split(/\s+/).length).toBeLessThanOrEqual(12);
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
      test.skip(size.width < 1024, "the sidebar is a drawer on phones; the laptop run checks the list");
      await page.goto("/learn");
      await page.getByRole("button", { name: /^Mental addition/ }).click();
      await expect(live(page).getByRole("heading", { level: 2 })).toBeVisible();
      const recent = page.locator("#app-side").getByRole("region", { name: "Recent" });
      await expect(recent.getByRole("link", { name: /Two-digit addition/ })).toBeVisible();
      const before = await record(page, "problem open");
      await page.locator("#app-side").getByRole("link", { name: "Your garden" }).click();
      await expect(page).toHaveURL(/\/$/);
      await recent.getByRole("link", { name: /Two-digit addition/ }).click();
      await expect(live(page).getByRole("heading", { level: 2 })).toBeVisible();
      const m = await record(page, "back from Recent");
      steady(m, before);
    });
  });
}
