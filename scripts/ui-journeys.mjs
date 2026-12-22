// The journeys scripts/ui-break.mjs records, done the way people actually do them: twice, back and forth,
// double-clicked, reloaded, left and come Back to. Add a journey when a screen gains something a learner can press,
// toggle or revisit, and when the escape log (docs/quality/escapes.md) records a problem a journey would have shown.
// A step's `same: true` means the conversation must read the same after it; `adds: n` caps the lines it may add.

/** Adjacent lines of the conversation that say the same thing, as "line N repeats line N-1: text". */
export function repeatedLines(lines) {
  const found = [];
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i] && lines[i] === lines[i - 1]) found.push(`line ${i + 1} repeats line ${i}: "${lines[i].slice(0, 80)}"`);
  }
  return found;
}

async function startLearning({ page, base }) {
  await page.goto(`${base}/learn`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${base}/learn`);
  await page.getByRole("button", { name: /^Mental addition/ }).click();
  await page.locator("#coach-now h2").first().waitFor();
}

/** Choose a help level, on the panel beside the conversation or, on a phone, through the Change button. */
async function setHelp({ page }, level) {
  const group = page.getByRole("group", { name: "Help with each problem" });
  if (!(await group.first().isVisible())) await page.getByRole("button", { name: "Change" }).click();
  await group.first().getByRole("button", { name: level }).click();
  await page.waitForLoadState("networkidle");
}

async function answer({ page }, right, { double = false } = {}) {
  const figure = page.locator("#coach-now").getByText(/^\d+ \+ \d+$/);
  const sum = String((await figure.first().innerText()).split(" + ").map(Number).reduce((a, b) => a + b, 0));
  for (const label of await page.locator("#coach-now fieldset label:has(input:enabled)").all()) {
    if (((await label.locator("span").first().innerText()) === sum) === right) {
      await label.click();
      const check = page.getByRole("button", { name: "Check answer" });
      return double ? check.dblclick() : check.click();
    }
  }
  throw new Error(`No ${right ? "right" : "wrong"} choice left`);
}

const toggles = (levels) =>
  levels.map((level) => ({ name: `Help: ${level}`, adds: 2, run: (ctx) => setHelp(ctx, level) }));

export const JOURNEYS = [
  {
    id: "learn-help",
    title: "Learn: change help back and forth",
    why: "The founder found help notices piling up when he switched help back and forth (escape E-1).",
    steps: [
      { name: "Start mental addition", run: startLearning },
      { name: "Answer right", run: (ctx) => answer(ctx, true) },
      ...toggles(["Show me one first", "Start me off", "Show me one first", "Start me off", "On my own"]),
      { name: "Next one", run: ({ page }) => page.getByRole("button", { name: "Next one" }).click() },
      ...toggles(["Start me off", "On my own", "Start me off", "Show me one first", "On my own", "Show me one first"]),
      { name: "Reload", same: true, run: ({ page }) => page.reload() },
      {
        name: "Leave for the garden, then Back",
        same: true,
        run: async ({ page, base }) => {
          await page.goto(`${base}/garden`);
          await page.goBack();
          await page.getByRole("log", { name: "Conversation" }).waitFor();
        },
      },
    ],
  },
  {
    id: "learn-double",
    title: "Learn: double-clicks and hints in a hurry",
    why: "People double-click and press again while the answer is on its way.",
    steps: [
      { name: "Start mental addition", run: startLearning },
      { name: "Wrong answer, Check double-clicked", adds: 1, run: (ctx) => answer(ctx, false, { double: true }) },
      { name: "Hint, pressed twice fast", adds: 2, run: ({ page }) => page.getByRole("button", { name: /^(Give me a hint|Walk me through it)$/ }).first().dblclick() },
      // A solved problem adds its result card and one coach line; a second submit would add more.
      { name: "Right answer, Check double-clicked", adds: 2, run: (ctx) => answer(ctx, true, { double: true }) },
      { name: "Next one, double-clicked", adds: 2, run: ({ page }) => page.getByRole("button", { name: "Next one" }).dblclick() },
      { name: "Reload", same: true, run: ({ page }) => page.reload() },
    ],
  },
  {
    id: "pages",
    title: "Moving between pages, Back and Forward",
    why: "Every page change should show a transition and land where the learner left off (escape E-2).",
    steps: [
      { name: "Home", run: ({ page, base }) => page.goto(`${base}/`) },
      { name: "Learn", run: ({ page, base }) => page.goto(`${base}/learn`) },
      { name: "Garden", run: ({ page, base }) => page.goto(`${base}/garden`) },
      { name: "Back", run: ({ page }) => page.goBack() },
      { name: "Back", run: ({ page }) => page.goBack() },
      { name: "Forward", run: ({ page }) => page.goForward() },
      { name: "Reload", same: true, run: ({ page }) => page.reload() },
    ],
  },
];
