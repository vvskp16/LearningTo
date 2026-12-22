import { expect, test, type Page } from "@playwright/test";
import * as fc from "fast-check";

/**
 * Random sequences on /learn (docs/architecture/testing.md#sequence-tests). Each run starts a fresh learner, opens
 * a sitting and then does what people actually do, in a random order: change help back and forth, ask for hints,
 * answer right and wrong, move on, leave and come Back, reload, double-click. After every step the conversation
 * must hold these rules. fast-check shrinks a failure to the shortest sequence that breaks one, and prints a seed:
 * rerun it with FC_SEED=<seed> FC_PATH=<path>. The founder's own sequence also runs on its own, every time.
 *
 * 1. No two lines in a row say the same thing.
 * 2. Since the learner last acted on a problem, at most one help notice stands ("The next one…", "From the next
 *    one…", "No help from here…", "The worked example is above…"): a setting change replaces its own line.
 * 3. A setting change adds at most one line of words, beside the example or hint it asked for.
 * 4. A reload, or leaving and coming Back, shows the same conversation.
 * 5. The page throws no error.
 */

const live = (page: Page) => page.locator("#coach-now");
const thread = (page: Page) => page.getByRole("log", { name: "Conversation" });
const LEVELS = ["Show me one first", "Start me off", "On my own"] as const;
const NOTICE = /^(The next one |From the next one|No help from here|The worked example is above)/;

type Model = { errors: string[] };
type Real = { page: Page };

async function lines(page: Page) {
  return thread(page).locator(":scope > div").evaluateAll((nodes) =>
    nodes.map((node) => ({
      text: (node.textContent ?? "").replace(/\s+/g, " ").trim(),
      help: !!node.querySelector('section[aria-label="Worked example"], section[aria-label="Help"]'),
    })),
  );
}

/** Wait until the coach has answered: no request in flight and no "Reading that…" line. */
async function settle(page: Page) {
  await expect(thread(page).getByText("Reading that…")).toHaveCount(0);
  await page.waitForLoadState("networkidle");
}

async function holdsTheRules(page: Page, model: Model, before: number | null = null) {
  await settle(page);
  const now = await lines(page);
  for (let i = 1; i < now.length; i += 1) {
    expect(now[i].text, `line ${i} repeats line ${i - 1}`).not.toBe(now[i - 1].text);
  }
  // Notices since the last line that came from a problem, a check or the learner.
  let standing = 0;
  for (let i = now.length - 1; i >= 0 && NOTICE.test(now[i].text); i -= 1) standing += 1;
  expect(standing, "help notices stacked since the learner last acted").toBeLessThanOrEqual(1);
  if (before !== null) {
    const words = now.slice(before).filter((line) => !line.help).length;
    expect(words, "a setting change added more than one line of words").toBeLessThanOrEqual(1);
  }
  expect(model.errors, "page errors").toEqual([]);
}

class SetHelp implements fc.AsyncCommand<Model, Real> {
  constructor(readonly level: (typeof LEVELS)[number]) {}
  check = () => true;
  async run(model: Model, { page }: Real) {
    const setting = page.getByRole("group", { name: "Help with each problem" });
    const button = setting.getByRole("button", { name: this.level });
    // Checks are unaided, so the setting is not shown during one: nothing to press.
    if (!(await button.isVisible())) return holdsTheRules(page, model);
    const before = (await lines(page)).length;
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await holdsTheRules(page, model, before);
  }
  toString = () => `SetHelp(${this.level})`;
}

class AskHint implements fc.AsyncCommand<Model, Real> {
  check = () => true;
  async run(model: Model, { page }: Real) {
    const hint = page.getByRole("button", { name: /^(Give me a hint|Walk me through it|Show me the answer)$/ });
    if (await hint.count()) await hint.first().click();
    await holdsTheRules(page, model);
  }
  toString = () => "AskHint";
}

class Answer implements fc.AsyncCommand<Model, Real> {
  constructor(readonly right: boolean, readonly twice: boolean) {}
  check = () => true;
  async run(model: Model, { page }: Real) {
    const figure = live(page).getByText(/^\d+ \+ \d+$/);
    if (await figure.count()) {
      const sum = String((await figure.first().innerText()).split(" + ").map(Number).reduce((a, b) => a + b, 0));
      for (const label of await live(page).locator("fieldset label:has(input:enabled)").all()) {
        const text = await label.locator("span").first().innerText();
        if ((text === sum) === this.right) {
          await label.click();
          const check = page.getByRole("button", { name: "Check answer" });
          if (this.twice) await check.dblclick();
          else await check.click();
          break;
        }
      }
    }
    await holdsTheRules(page, model);
  }
  toString = () => `Answer(${this.right ? "right" : "wrong"}${this.twice ? ", double-click" : ""})`;
}

class NextOne implements fc.AsyncCommand<Model, Real> {
  check = () => true;
  async run(model: Model, { page }: Real) {
    const next = page.getByRole("button", { name: "Next one" });
    if (await next.count()) await next.first().click();
    await holdsTheRules(page, model);
  }
  toString = () => "NextOne";
}

class Reload implements fc.AsyncCommand<Model, Real> {
  constructor(readonly how: "reload" | "back") {}
  check = () => true;
  async run(model: Model, { page }: Real) {
    await settle(page);
    const before = await lines(page);
    if (this.how === "reload") await page.reload();
    else {
      await page.goto("/garden");
      await page.goBack();
    }
    await expect(thread(page)).toBeVisible();
    await expect.poll(async () => (await lines(page)).map((l) => l.text)).toEqual(before.map((l) => l.text));
    await holdsTheRules(page, model);
  }
  toString = () => (this.how === "reload" ? "Reload" : "LeaveAndComeBack");
}

const setHelp = fc.constantFrom(...LEVELS).map((level) => new SetHelp(level));
// Help changes are listed twice so they come up about twice as often: they are where the founder found E-1.
const commands = [
  setHelp,
  setHelp,
  fc.constant(new AskHint()),
  fc.tuple(fc.boolean(), fc.boolean()).map(([right, twice]) => new Answer(right, twice)),
  fc.constant(new NextOne()),
  fc.constantFrom("reload" as const, "back" as const).map((how) => new Reload(how)),
];

async function freshSitting(page: Page) {
  await page.goto("/learn");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/learn");
  await page.getByRole("button", { name: /^Mental addition/ }).click();
  await expect(live(page).getByRole("heading", { level: 2 })).toBeVisible();
}

test("the founder's sequence: solve one, then change help back and forth, then reload (escape E-1)", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await freshSitting(page);
  const steps = [
    new Answer(true, false),
    ...(["Show me one first", "Start me off", "Show me one first", "Start me off", "On my own"] as const).map((l) => new SetHelp(l)),
    new NextOne(),
    ...(["Start me off", "On my own", "Show me one first", "On my own"] as const).map((l) => new SetHelp(l)),
    new Reload("reload"),
    new Reload("back"),
  ];
  for (const step of steps) await step.run({ errors }, { page });
});

// Found by the random run on 2026-12-22 (seed 703990092): after wrong answers and a hint, leaving for the garden
// and coming Back showed a hint line the page had not shown before. Replayed here as it was found.
test("found by the sequence test: wrong answers, a hint, then leaving and coming Back show the same conversation", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await freshSitting(page);
  const steps = [
    new SetHelp("On my own"), new Reload("back"), new Answer(false, true), new AskHint(), new NextOne(),
    new Answer(false, true), new Answer(false, false), new Reload("back"),
  ];
  for (const step of steps) await step.run({ errors }, { page });
});

test("random sequences on /learn never repeat a line, stack notices or change on reload", async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // CI runs a fixed seed so a red run is the code's fault, not the draw's; set FC_SEED to explore other orders.
  const seed = Number(process.env.FC_SEED ?? 20261222);
  await fc.assert(
    fc.asyncProperty(fc.commands(commands, { maxCommands: 20 }), async (cmds) => {
      errors.length = 0;
      await freshSitting(page);
      await fc.asyncModelRun(() => ({ model: { errors }, real: { page } }), cmds);
    }),
    { numRuns: Number(process.env.FC_RUNS ?? 6), seed, path: process.env.FC_PATH, endOnFailure: true },
  );
});
