// The journeys scripts/ui-break.mjs records, done the way people actually do them: twice, back and forth,
// double-clicked, reloaded, left and come Back to. Add a journey when a screen gains something a learner can press,
// toggle or revisit, and when the escape log (docs/quality/escapes.md) records a problem a journey would have shown.
// A step's `same: true` means the conversation must read the same after it; `adds: n` caps the lines it may add;
// `moves: true` means it changes page, and a transition must run (an animation or a view transition starts).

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

/** Choose a help level from the menu inside the input (UX pass 2026-12-22). */
async function setHelp({ page }, level) {
  const group = page.getByRole("group", { name: "Help with each problem" });
  if (!(await group.first().isVisible())) await page.getByRole("button", { name: /^Help with each problem/ }).click();
  await group.first().getByRole("button", { name: level }).click();
  await page.waitForLoadState("networkidle");
}

/** Click a link in the page's navigation, as a learner does, so client-side transitions run. */
async function follow({ page }, name) {
  const menu = page.getByRole("button", { name: "Open the menu" });
  const drawer = await menu.isVisible().catch(() => false);
  if (drawer) await menu.click();
  // With the drawer open the page behind is inert, so the link must come from the drawer. Names match exactly, so
  // "Learn" is not "LearningTo".
  const scope = drawer ? page.getByRole("dialog") : page;
  await scope.getByRole("link", { name, exact: typeof name === "string" }).locator("visible=true").first().click();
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

/** The coach's fixed lines for talk it did not take in: small talk should never get one (founder's report). */
export const FIXED =
  /I didn't follow that|I don't have an answer to that in this lesson|I may not have an answer to exactly that|I can't do that here/;

/** Type to the coach and wait for its answer; fail if what it added is a fixed line. */
async function say({ page }, text) {
  const input = page.locator("#coach-say");
  await input.fill(text);
  await Promise.all([page.waitForResponse((r) => r.url().endsWith("/coach/commands")), input.press("Enter")]);
  await page.waitForLoadState("networkidle");
  // The coach's reply is the last line of the conversation, whatever folded away above it (review N1).
  const lines = (await page.getByRole("log", { name: "Conversation" }).innerText()).split("\n").filter((l) => l.trim());
  const reply = lines.at(-1) ?? "";
  if (FIXED.test(reply)) throw new Error(`"${text}" got a fixed line: ${reply}`);
}

/** Next steps sit on one row of chips (founder's report, 2026-12-23: tall cards that wrapped). */
async function oneRow({ page }) {
  const tops = await page.locator(".coach-chip").evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
  if (new Set(tops).size > 1) throw new Error(`chips on ${new Set(tops).size} rows`);
}

/**
 * Help notices standing together at the end of the conversation: "The next one…", "From the next one…", "No help
 * from here…", "The worked example is above…". A help change replaces its own notice, so more than one in a row
 * means they are piling up (escape E-1: the old coach added a different notice per click, so no two were equal).
 */
export const NOTICE = /^(The next one |No help from here)/;
export function stackedNotices(lines) {
  let run = 0;
  for (let i = lines.length - 1; i >= 0 && NOTICE.test(lines[i]); i -= 1) run += 1;
  return run > 1 ? [`${run} help notices stand together at the end; a help change should replace its own`] : [];
}

// With no problem open, a help change says one thing. With one open, it may also show the example or key idea.
const toggles = (levels, { open }) =>
  levels.map((level) => ({ name: `Help: ${level}`, adds: open ? 2 : 1, run: (ctx) => setHelp(ctx, level) }));

/** A learner with one concept solved five days ago, so a check is ready on Home (the test server skips the days). */
async function checkReady(ctx) {
  await startLearning(ctx);
  await answer(ctx, true);
  const { page, base } = ctx;
  const learner = await page.evaluate(() => localStorage.getItem("learningto.learner"));
  await page.request.post(`${base}/api/learners/${learner}/clock`, { data: { days: 5 } });
  await page.addInitScript(() => sessionStorage.setItem("learningto.entered", "1"));
  await page.goto(`${base}/`);
  await page.getByRole("link", { name: /^Start \d checks?$/ }).waitFor();
}

/** Pause, choosing how long (design-system "Calm check list"): the length replaces Pause in place. */
async function pauseFor({ page }, name, length) {
  await page.getByRole("button", { name, exact: true }).first().click();
  await page.getByRole("button", { name: new RegExp(`for a ${length}$`) }).first().click();
  await page.waitForLoadState("networkidle");
}

/** A garden link asks before it opens; say yes, as the learner being followed would. */
async function openGardenLink(page, base, id) {
  page.once("dialog", (dialog) => void dialog.accept());
  await page.goto(`${base}/?garden=${id}`);
}

/** The day-30 learner from the review server (tests/review_server.py): three checks offered, two waiting, one away. */
async function day30({ page, base }) {
  const api = process.env.REVIEW_API_ORIGIN ?? "http://127.0.0.1:3311";
  const { id } = await (await page.request.post(`${api}/test/seed/day30`)).json();
  await page.addInitScript(() => sessionStorage.setItem("learningto.entered", "1"));
  await openGardenLink(page, base, id);
  await page.getByRole("link", { name: "Start 3 checks" }).waitFor();
}

/** Answer whatever check is open with its first choice: a run's length, not the answer, is under test. */
/** A seeded learner from the review server, opened on Home. */
async function seeded({ page, base }, name) {
  const api = process.env.REVIEW_API_ORIGIN ?? "http://127.0.0.1:3311";
  const { id } = await (await page.request.post(`${api}/test/seed/${name}`)).json();
  await page.addInitScript(() => sessionStorage.setItem("learningto.entered", "1"));
  await openGardenLink(page, base, id);
  await page.waitForLoadState("networkidle");
}

/**
 * The coach's opening as a new sitting sees it: the test server's clock moves on seven hours (a sitting ends after six,
 * services/coach.py SITTING_GAP), then Learn opens afresh rather than reopening the earlier conversation (N15).
 */
async function newSitting({ page, base }) {
  const learner = await page.evaluate(() => localStorage.getItem("learningto.learner"));
  await page.request.post(`${base}/api/learners/${learner}/clock`, { data: { days: 0.3 } });
  await page.goto(`${base}/learn`);
  await page.waitForLoadState("networkidle");
}

/** Home's per-concept rows ("Or choose for each one:"). */
const conceptRows = (page) => page.getByText("Or choose for each one:").locator("..");

async function answerCheck({ page }) {
  await page.locator("fieldset label:has(input:enabled)").first().click();
  await page.getByRole("button", { name: "Submit" }).click(); // a check's one answer
  await page.waitForLoadState("networkidle");
}

/** Answer a check the coach is asking in the conversation (any choice; the journey looks at the flow, not the score). */
async function coachCheck({ page }) {
  await page.locator("#coach-now fieldset label:has(input:enabled)").first().click();
  await page.getByRole("button", { name: /^(Submit|Check answer)$/ }).first().click();
  await page.waitForLoadState("networkidle");
}

async function undo({ page }) {
  await page.getByRole("status").getByRole("button", { name: "Undo" }).first().click();
  await page.waitForLoadState("networkidle");
}

/** A guest ending a first sitting with Stop in Learn, where the save offer then shows (sign-in, 2026-12-23). */
async function readyToSave(ctx) {
  await startLearning(ctx);
  await answer(ctx, true);
  const { page } = ctx;
  // A new test account each run, so every width records a first save, not a merge.
  const auth = (process.env.REVIEW_API_ORIGIN ?? "http://127.0.0.1:3311").replace(/:(\d+)$/, (_, p) => `:${Number(p) + 1}`);
  await page.request.get(`${auth}/test/next-user?id=journey-${Date.now()}`);
  await page.getByRole("button", { name: "Stop here" }).first().click();
  await page.getByRole("region", { name: "Save your garden" }).locator("visible=true").first().waitFor();
}

/** The account entry at the foot of the menu, opened (the drawer first on a phone). */
async function openAccount({ page }) {
  const entry = page.locator(".app-side-link").filter({ hasText: /Kept in this browser|Kept here · Sign in|Saved to your account/ }).first();
  if (!(await entry.isVisible())) await page.getByRole("button", { name: "Open the menu" }).click();
  await entry.click();
}

export const JOURNEYS = [
  {
    id: "learn-help",
    title: "Learn: change help back and forth",
    why: "The founder found help notices piling up when he switched help back and forth (escape E-1).",
    steps: [
      { name: "Start mental addition", run: startLearning },
      { name: "Answer right", run: (ctx) => answer(ctx, true) },
      ...toggles(["Show me one first", "Start me off", "Show me one first", "Start me off", "On my own"], { open: false }),
      { name: "Next one", run: ({ page }) => page.getByRole("button", { name: "Next one" }).click() },
      ...toggles(["Start me off", "On my own", "Start me off", "Show me one first", "On my own", "Show me one first"], { open: true }),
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
    id: "calm-checks",
    title: "Home and skill page: pause a check or a whole skill, undo, again",
    why: "Pause now asks how long, and a whole skill can be paused or removed (calm check list, 2026-12-23); a status line must replace itself, never pile up.",
    steps: [
      { name: "A check is ready on Home", run: checkReady },
      { name: "Pause the check for a month", run: (ctx) => pauseFor(ctx, "Pause Two-digit addition", "month") },
      { name: "Undo", run: undo },
      { name: "Pause the check for a week", run: (ctx) => pauseFor(ctx, "Pause Two-digit addition", "week") },
      { name: "Undo again", run: undo },
      { name: "Reload", same: true, run: ({ page }) => page.reload() },
      { name: "Open the skill page", moves: true, run: ({ page, base }) => page.goto(`${base}/skills/mental-addition`) },
      { name: "Pause the skill for a month", run: (ctx) => pauseFor(ctx, "Pause skill Mental addition", "month") },
      { name: "Undo", run: undo },
      { name: "Remove the skill: warning, Keep it", run: async ({ page }) => {
        await page.getByRole("button", { name: "Remove skill Mental addition from recall" }).click();
        await page.getByRole("button", { name: "Keep it" }).click();
      } },
      { name: "Back to Home", moves: true, run: ({ page }) => page.goBack() },
    ],
  },
  {
    id: "calm-day30",
    title: "Day 30: three checks offered, a run of three, the away row, a skill paused from its page",
    why: "Review F1-F7 of the calm check list (2026-12-23): a run must end at three, Recall then Back must change nothing, and a skill pause must be said once.",
    steps: [
      { name: "Home on day 30: 3 offered, 2 can wait, 1 away", run: day30 },
      { name: "Recall on the away row", moves: true, run: async ({ page }) => {
        await page.getByRole("group", { name: "Mental addition" }).getByRole("link", { name: /^Recall/ }).click();
        await page.getByText("Check 1 of 1").waitFor();
      } },
      { name: "Back to Home, unchanged", moves: true, run: ({ page }) => page.goBack() },
      { name: "Start 3 checks", moves: true, run: async ({ page }) => {
        await page.getByRole("link", { name: "Start 3 checks" }).click();
        await page.getByText("Check 1 of 3").waitFor();
      } },
      { name: "Answer check 1", run: answerCheck },
      { name: "Next check", run: ({ page }) => page.getByRole("button", { name: "Next check · 2 left" }).first().click() },
      { name: "Answer check 2", run: answerCheck },
      { name: "Next check", run: ({ page }) => page.getByRole("button", { name: "Next check · 1 left" }).first().click() },
      { name: "Answer check 3: the run ends", run: answerCheck },
      { name: "Reload", same: true, run: ({ page }) => page.reload() },
      { name: "Read sheet music's page", moves: true, run: ({ page, base }) => page.goto(`${base}/skills/read-sheet-music`) },
      { name: "Pause the skill for a month: said once", run: (ctx) => pauseFor(ctx, "Pause skill Read sheet music", "month") },
      { name: "Undo", run: undo },
      { name: "Back to Home", moves: true, run: ({ page }) => page.goBack() },
    ],
  },
  {
    id: "sign-in",
    title: "End a sitting, save the garden with Google, see it said once on Home, sign out",
    why: "Sign-in and reminders (founder's decision 2026-12-23): the offer shows once after the first sitting, saving is said once, and signing out leaves a fresh guest.",
    steps: [
      { name: "Stop here in Learn: the save offer", run: readyToSave },
      { name: "Continue with Google", moves: true, run: async ({ page }) => {
        await page.getByRole("region", { name: "Save your garden" }).locator("visible=true").first()
          .getByRole("button", { name: "Continue with Google" }).click();
        await page.getByRole("heading", { name: "Your garden is saved" }).waitFor();
      } },
      { name: "Reload: said once", same: true, run: ({ page }) => page.reload() },
      { name: "Open the account", run: openAccount },
      { name: "Sign out", moves: true, run: async ({ page }) => {
        await page.getByRole("button", { name: "Sign out" }).click();
        await page.waitForLoadState("networkidle");
      } },
      { name: "Back", moves: true, run: ({ page }) => page.goBack() },
    ],
  },
  {
    id: "calm-away",
    title: "Day 30: pause and remove from the away row, bring it back, recall it, the coach's opening run",
    why: "Calm check list scenarios A3-A8 (2026-12-23): the breaker could not judge the coach, remove and bring-back paths without a recording.",
    steps: [
      { name: "Home on day 30", run: day30 },
      { name: "Pause on the away row: a week or a month", run: ({ page }) =>
        page.getByRole("button", { name: "Pause Mental addition", exact: true }).first().click() },
      { name: "A month: said once", run: async ({ page }) => {
        await page.getByRole("button", { name: /for a month$/ }).first().click();
        await page.waitForLoadState("networkidle");
      } },
      { name: "Undo: the away row returns", run: undo },
      { name: "Remove on the away row: the early-drop warning", run: ({ page }) =>
        page.getByRole("button", { name: "Remove Mental addition from recall", exact: true }).first().click() },
      { name: "Keep it", run: ({ page }) => page.getByRole("button", { name: "Keep it" }).first().click() },
      { name: "Remove again", run: ({ page }) =>
        page.getByRole("button", { name: "Remove Mental addition from recall", exact: true }).first().click() },
      { name: "Remove anyway", run: async ({ page }) => {
        await page.getByRole("button", { name: "Remove anyway" }).first().click();
        await page.waitForLoadState("networkidle");
      } },
      { name: "Reload: still removed, said once", same: true, run: ({ page }) => page.reload() },
      { name: "Mental addition's page: out of recall", moves: true, run: ({ page, base }) => page.goto(`${base}/skills/mental-addition`) },
      { name: "Bring it back", run: async ({ page }) => {
        await page.getByRole("button", { name: /^Bring it back/ }).first().click();
        await page.waitForLoadState("networkidle");
      } },
      { name: "Home: the away row is back", moves: true, run: async ({ page, base }) => {
        await page.goto(`${base}/`);
        await page.getByRole("link", { name: "Start 3 checks" }).waitFor();
      } },
      { name: "Recall twice on the away row: one check", moves: true, run: async ({ page }) => {
        await page.getByRole("group", { name: "Mental addition" }).getByRole("link", { name: /^Recall/ }).dblclick();
        await page.getByText("Check 1 of 1").waitFor();
      } },
      { name: "Answer it", run: answerCheck },
      { name: "Home: Mental addition no longer away", moves: true, run: async ({ page, base }) => {
        await page.goto(`${base}/`);
        await page.waitForLoadState("networkidle");
      } },
      { name: "Learn: the coach's opening", moves: true, run: async ({ page, base }) => {
        await page.goto(`${base}/learn`);
        await page.getByRole("button", { name: /^Start (\d+ checks|the check)$/ }).first().waitFor();
      } },
      { name: "Start the checks in the conversation", run: async ({ page }) => {
        await page.getByRole("button", { name: /^Start (\d+ checks|the check)$/ }).first().click();
        await page.locator("#coach-now fieldset").first().waitFor();
      } },
      { name: "Answer one", run: coachCheck },
      { name: "Reload mid-run", same: true, run: ({ page }) => page.reload() },
      { name: "Home, Start pressed twice", moves: true, run: async ({ page, base }) => {
        await page.goto(`${base}/`);
        await page.getByRole("link", { name: /^(Start \d+ checks?|Continue checks)/ }).first().dblclick();
        await page.getByText(/Check 1 of \d/).waitFor();
      } },
      { name: "Answer the first", run: answerCheck },
      { name: "Leave for Home: Continue, 2 left", moves: true, run: async ({ page, base }) => {
        await page.goto(`${base}/`);
        await page.getByRole("link", { name: /^Continue checks/ }).first().waitFor();
      } },
      { name: "Continue: check 2 of 3", moves: true, run: async ({ page }) => {
        await page.getByRole("link", { name: /^Continue checks/ }).first().click();
        await page.getByText(/Check 2 of \d/).waitFor();
      } },
      { name: "Back mid-run", moves: true, run: ({ page }) => page.goBack() },
      { name: "Forward: the same run", moves: true, run: ({ page }) => page.goForward() },
    ],
  },
  {
    id: "calm-more",
    title: "Day 30: the coach's run to its end, one concept paused, a skill paused for a week, Remove then Undo, a well-held skill removed",
    why: "Calm check list scenarios A3-A7 (2026-12-23): the paths the breaker had no recording for.",
    steps: [
      { name: "Home on day 30", run: day30 },
      { name: "Learn: the coach's opening", moves: true, run: async ({ page, base }) => {
        await page.goto(`${base}/learn`);
        await page.getByRole("button", { name: /^Start (\d+ checks|the check)$/ }).first().waitFor();
      } },
      { name: "Start the checks", run: async ({ page }) => {
        await page.getByRole("button", { name: /^Start (\d+ checks|the check)$/ }).first().click();
        await page.locator("#coach-now fieldset").first().waitFor();
      } },
      { name: "Check 1", run: coachCheck },
      { name: "Next check", run: ({ page }) => page.getByRole("button", { name: /^Next check/ }).first().click() },
      { name: "Check 2", run: coachCheck },
      { name: "Next check", run: ({ page }) => page.getByRole("button", { name: /^Next check/ }).first().click() },
      { name: "Check 3: the run ends", run: coachCheck },
      { name: "Home after the coach's run", moves: true, run: async ({ page, base }) => {
        await page.goto(`${base}/`);
        await page.waitForLoadState("networkidle");
      } },
      { name: "Pause one concept: a week or a month", run: async (ctx) => {
        const pause = conceptRows(ctx.page).getByRole("button", { name: /^Pause / }).first();
        ctx.pausedConcept = ((await pause.getAttribute("aria-label")) ?? (await pause.innerText())).replace(/^Pause\s+/, "").trim();
        await pause.click();
      } },
      { name: "A month: said once", run: async ({ page }) => {
        await page.getByRole("button", { name: /for a month$/ }).first().click();
        await page.waitForLoadState("networkidle");
      } },
      { name: "Undo", run: undo },
      { name: "Pause it for a week", run: async ({ page }) => {
        await conceptRows(page).getByRole("button", { name: /^Pause / }).first().click();
        await page.getByRole("button", { name: /for a week$/ }).first().click();
        await page.waitForLoadState("networkidle");
      } },
      { name: "Reload: the same pause", same: true, run: ({ page }) => page.reload() },
      { name: "Read sheet music's page: the paused concept", moves: true, run: async ({ page, base }) => {
        await page.goto(`${base}/skills/read-sheet-music`);
        await page.waitForLoadState("networkidle");
      } },
      { name: "The paused concept: paused until, Bring it back", run: async ({ page, pausedConcept }) => {
        if (pausedConcept) await page.getByRole("button", { name: new RegExp(`^${pausedConcept}`) }).first().click();
        await page.getByText(/^Recall paused until/).first().waitFor();
      } },
      { name: "Pause the whole skill for a week", run: (ctx) => pauseFor(ctx, "Pause skill Read sheet music", "week") },
      { name: "Home: the skill rests, nothing of it in next checks", moves: true, run: async ({ page, base }) => {
        await page.goto(`${base}/`);
        await page.waitForLoadState("networkidle");
      } },
      { name: "Learn: the coach's opening with the skill paused", moves: true, run: newSitting },
      { name: "The skill page: Bring it back", moves: true, run: async ({ page, base }) => {
        await page.goto(`${base}/skills/read-sheet-music`);
        await page.getByRole("button", { name: /^Bring it back/ }).first().click();
        await page.waitForLoadState("networkidle");
      } },
      { name: "Home: its checks are back", moves: true, run: async ({ page, base }) => {
        await page.goto(`${base}/`);
        await page.waitForLoadState("networkidle");
      } },
      { name: "Keyboard: Remove, focus moves to the warning", run: async ({ page }) => {
        await page.getByRole("button", { name: "Remove Mental addition from recall", exact: true }).first().focus();
        await page.keyboard.press("Enter");
        await page.getByRole("button", { name: "Keep it" }).first().waitFor();
        await page.waitForTimeout(600);
      } },
      { name: "Keyboard: Tab to Keep it, Enter, focus back on Remove", run: async ({ page }) => {
        await page.keyboard.press("Tab");
        await page.waitForTimeout(400);
        await page.keyboard.press("Enter");
        await page.waitForTimeout(600);
      } },
      { name: "Remove Mental addition, anyway", run: async ({ page }) => {
        await page.getByRole("button", { name: "Remove Mental addition from recall", exact: true }).first().click();
        await page.getByRole("button", { name: "Remove anyway" }).first().click();
        await page.waitForLoadState("networkidle");
      } },
      { name: "Undo after remove", run: undo },
      { name: "Remove it again, anyway", run: async ({ page }) => {
        await page.getByRole("button", { name: "Remove Mental addition from recall", exact: true }).first().click();
        await page.getByRole("button", { name: "Remove anyway" }).first().click();
        await page.waitForLoadState("networkidle");
      } },
      { name: "Learn: the coach's opening with Mental addition removed", moves: true, run: newSitting },
      { name: "A learner whose skill has held: Home", moves: true, run: (ctx) => seeded(ctx, "held") },
      { name: "Their skill page", moves: true, run: async ({ page, base }) => {
        await page.goto(`${base}/skills/read-sheet-music`);
        await page.waitForLoadState("networkidle");
      } },
      { name: "Remove skill: no warning", run: async ({ page }) => {
        await page.getByRole("button", { name: "Remove skill Read sheet music from recall", exact: true }).first().click();
        await page.waitForLoadState("networkidle");
      } },
    ],
  },
  {
    id: "learn-chat",
    title: "Learn: small talk, asking to go elsewhere, and staying",
    why: "The founder found \"hi\" and \"which model are you\" got fixed lines, and next steps wrapped into tall cards (2026-12-23).",
    steps: [
      { name: "Start mental addition", run: startLearning },
      { name: "Say hi", adds: 2, run: (ctx) => say(ctx, "hi") },
      { name: "Ask which model it is", adds: 2, run: (ctx) => say(ctx, "which model are you") },
      { name: "Ask for a new skill", adds: 2, run: async (ctx) => { await say(ctx, "lets try new skill"); await oneRow(ctx); } },
      { name: "Say no thanks", adds: 2, run: (ctx) => say(ctx, "no thanks") },
      { name: "Answer right", run: (ctx) => answer(ctx, true) },
      { name: "Say thanks", adds: 2, run: (ctx) => say(ctx, "thanks") },
      { name: "Reload", same: true, run: ({ page }) => page.reload() },
    ],
  },
  {
    id: "pages",
    title: "Moving between pages, Back and Forward",
    why: "Every page change should show a transition and land where the learner left off (escape E-2).",
    steps: [
      // A visitor who has already been in (a brand-new one is sent to Learn on their first visit to "/").
      { name: "Home", run: async ({ page, base }) => {
        await page.addInitScript(() => sessionStorage.setItem("learningto.entered", "1"));
        await page.goto(`${base}/`);
      } },
      { name: "Learn, from the menu", moves: true, run: (ctx) => follow(ctx, "Learn") },
      { name: "Garden, from the menu", moves: true, run: (ctx) => follow(ctx, /Your garden|How skills grow/) },
      { name: "Back", moves: true, run: ({ page }) => page.goBack() },
      { name: "Back", moves: true, run: ({ page }) => page.goBack() },
      { name: "Forward", moves: true, run: ({ page }) => page.goForward() },
      { name: "Reload", same: true, run: ({ page }) => page.reload() },
    ],
  },
];
