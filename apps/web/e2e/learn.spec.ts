import { expect, test, type Page } from "@playwright/test";

const commandUrl = /\/api\/learners\/[a-f\d]+\/coach\/commands$/;
const live = (page: Page) => page.locator("#coach-now");
const thread = (page: Page) => page.getByRole("log", { name: "Conversation" });

/** The live addition problem's answer, worked out from its figure. */
async function answer(page: Page) {
  const figure = await live(page).getByText(/^\d+ \+ \d+$/).innerText();
  return String(figure.split(" + ").map(Number).reduce((a, b) => a + b, 0));
}

async function pick(page: Page, wanted: (label: string, right: string) => boolean) {
  const right = await answer(page);
  const labels = live(page).locator("fieldset label:has(input:enabled)");
  for (const label of await labels.all()) {
    if (wanted(await label.locator("span").first().innerText(), right)) {
      await label.click();
      await page.getByRole("button", { name: "Check answer" }).click();
      return;
    }
  }
  throw new Error("No such choice");
}

async function start(page: Page) {
  await page.goto("/learn");
  await page.getByRole("button", { name: /^Mental addition/ }).click();
  await expect(live(page).getByRole("heading", { level: 2 })).toBeVisible();
}

async function advanceDays(page: Page, days: number) {
  const learner = await page.evaluate(() => localStorage.getItem("learningto.learner"));
  expect((await page.request.post(`/api/learners/${learner}/clock`, { data: { days } })).ok()).toBe(true);
}

test("a new learner is shown one, solves one alone, and help steps back", async ({ page }) => {
  const exceptions: string[] = [];
  page.on("pageerror", (error) => exceptions.push(error.message));
  await start(page);
  await expect(page.getByRole("heading", { level: 1, name: "Two-digit addition" })).toBeVisible();
  await expect(thread(page).getByRole("region", { name: "Worked example" })).toBeVisible();
  const setting = page.getByRole("group", { name: "Help with each problem" });
  await expect(setting.getByRole("button", { name: "Show me one first" })).toHaveAttribute("aria-pressed", "true");

  await pick(page, (label, right) => label === right);
  await expect(thread(page).getByText("Solved on your own")).toBeVisible();
  await expect(setting.getByRole("button", { name: "On my own" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Next one" }).click();
  await expect(live(page).getByRole("heading", { level: 2 })).toBeFocused();

  // The learner's own choice applies at once, and a reload resumes the same conversation.
  await setting.getByRole("button", { name: "Start me off" }).click();
  await expect(setting.getByRole("button", { name: "Start me off" })).toHaveAttribute("aria-pressed", "true");
  await expect(thread(page).getByRole("region", { name: "Help" })).toHaveCount(1);
  const figure = await live(page).getByText(/^\d+ \+ \d+$/).innerText();
  await page.reload();
  await expect(live(page).getByText(figure)).toBeVisible();
  await expect(thread(page).getByText("Solved on your own")).toBeVisible();
  expect(exceptions).toEqual([]);
});

test("a goal in plain words starts the skill, and a question never costs the open problem", async ({ page }) => {
  await page.goto("/learn");
  await page.getByRole("textbox").fill("I'd like to read sheet music. Get me going.");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Lines and spaces" })).toBeVisible();
  const problem = await live(page).getByRole("heading", { level: 2 }).innerText();
  await page.getByRole("textbox").fill("where do I start counting?");
  await page.keyboard.press("Enter");
  await expect(thread(page).getByText("where do I start counting?")).toBeVisible();
  await expect(page.getByText("Reading that…")).toHaveCount(0);
  await expect(live(page).getByRole("heading", { level: 2 })).toHaveText(problem);
});

test("changing help back and forth leaves one line for the latest choice (founder's report, 2026-12-22)", async ({ page }) => {
  await start(page);
  await pick(page, (label, right) => label === right);
  await expect(thread(page).getByText("Solved on your own")).toBeVisible();
  const setting = page.getByRole("group", { name: "Help with each problem" });
  for (const name of ["Show me one first", "Start me off", "Show me one first", "Start me off", "On my own"]) {
    await setting.getByRole("button", { name }).click();
    await expect(setting.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
  }
  await expect(thread(page).getByText(/^The next one /)).toHaveCount(1);
  await expect(thread(page).getByText("The next one comes with no help. You can still ask for it.")).toBeVisible();

  // On an open problem too: one notice, and choosing "Show me one first" again adds no second example.
  await page.getByRole("button", { name: "Next one" }).click();
  await expect(live(page).getByRole("heading", { level: 2 })).toBeVisible();
  const examples = await thread(page).getByRole("region", { name: "Worked example" }).count();
  for (const name of ["Start me off", "On my own", "Start me off", "On my own", "Show me one first", "On my own", "Show me one first"]) {
    await setting.getByRole("button", { name }).click();
    await expect(setting.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
  }
  await expect(thread(page).getByRole("region", { name: "Worked example" })).toHaveCount(examples + 1);
  await expect(thread(page).getByText(/^(From the next one|No help from here|The worked example is above)/)).toHaveCount(1);
  // A reload shows the same conversation, with nothing added.
  const lines = await thread(page).locator(":scope > div").count();
  await page.reload();
  await expect(thread(page).locator(":scope > div")).toHaveCount(lines);
});

test("on a phone, picking an answer brings its button into view, and help can be changed by the input", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await start(page);
  await live(page).locator("fieldset label").first().click();
  await expect.poll(async () => {
    const button = (await page.getByRole("button", { name: "Check answer" }).boundingBox())!;
    const dock = (await page.locator(".coach-dock").boundingBox())!;
    return button.y + button.height <= dock.y;
  }).toBe(true);
  const figure = await live(page).getByText(/^\d+ \+ \d+$/).innerText();
  await page.getByRole("button", { name: /Change/ }).click();
  await page.getByRole("button", { name: "On my own" }).click();
  await expect(thread(page).getByText(/^From the next one, no help/)).toBeVisible();
  await expect(live(page).getByText(figure)).toBeVisible();
});

test("a wrong pick keeps the problem in place, and a typed answer is graded", async ({ page }) => {
  await start(page);
  const right = await answer(page);
  await pick(page, (label, sum) => label !== sum);
  await expect(live(page).getByText("Not yet.")).toBeVisible();
  await expect(live(page).locator("input:disabled")).toHaveCount(1);
  await page.getByRole("textbox").fill(right);
  await page.keyboard.press("Enter");
  await expect(thread(page).getByText("Solved on a later try")).toBeVisible();
  await expect(page.getByRole("textbox")).toBeFocused();
});

test("a question is answered above the problem, and AI wording says so", async ({ page }) => {
  await start(page);
  await page.getByRole("textbox").fill("how does this bridge ten?");
  await page.keyboard.press("Enter");
  await expect(thread(page).getByText("Tens and ones are counted apart, then put together.")).toBeVisible();
  await expect(thread(page).getByText(/^Worded by AI/)).toBeVisible();
  await expect(live(page).getByRole("heading", { level: 2 })).toBeVisible();
});

test("a check folds the conversation away, allows no help, and comes back as one line", async ({ page }) => {
  await start(page);
  await pick(page, (label, right) => label === right);
  await expect(thread(page).getByText("Solved on your own")).toBeVisible();
  await advanceDays(page, 14);
  await page.goto("/learn");
  await page.getByRole("button", { name: /^Start the check/ }).click();
  await expect(page.getByText(/no help/i).first()).toBeVisible();
  await expect(thread(page)).toHaveCount(0);
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /hint/i })).toHaveCount(0);

  await page.getByRole("button", { name: "Not now, go back" }).click();
  await expect(thread(page)).toBeVisible();
  await page.getByRole("button", { name: "Go back to the check" }).click();
  const right = await answer(page);
  await live(page).locator("fieldset label").filter({ hasText: new RegExp(`${right}$`) }).click();
  await page.getByRole("button", { name: "Submit" }).click();
  // The new result is on screen and focused, not the start of the unfolded conversation.
  await expect(thread(page).getByText(/^Recalled after/)).toBeInViewport();
  await expect(page.locator(":focus")).toContainText("Recalled after");
});

test("a dropped connection keeps the words, shows the way back and never sends twice", async ({ page }) => {
  await start(page);
  await page.route(commandUrl, (route) => route.abort());
  await page.getByRole("textbox").fill("give me a hint");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "connection dropped" })).toBeInViewport();
  await expect(page.getByRole("textbox")).toHaveValue("give me a hint");
  await page.unroute(commandUrl);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(thread(page).getByText("give me a hint")).toHaveCount(1);
  await expect(page.getByRole("textbox")).toHaveValue("");
});

test("a server without the chat says so and points to the garden", async ({ page }) => {
  await page.route(commandUrl, (route) => route.fulfill({ status: 404, json: { detail: "Not Found" } }));
  await page.goto("/learn");
  const notice = page.getByRole("alert").filter({ hasText: "isn't switched on here yet" });
  await expect(notice.getByRole("button")).toHaveCount(0);
  await notice.getByRole("link", { name: "Your garden" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/learn?concept=treble-notes");
  await page.getByRole("link", { name: "Practise without the chat" }).click();
  await expect(page).toHaveURL(/\/practice\/treble-notes$/);
  await page.getByRole("button", { name: "Plant Read sheet music and start" }).click();
  await expect(page.getByRole("button", { name: "Check answer" })).toBeVisible();
});

for (const size of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
  test(`the problem, its choices and its button fit above the input at ${size.width}px`, async ({ page }) => {
    await page.setViewportSize(size);
    await start(page);
    await page.getByRole("button", { name: "Skip this one" }).click();
    await page.reload();
    await expect(page.getByRole("button", { name: "Check answer" })).toBeVisible();
    // Measure where things settle, after the page and the problem have finished arriving.
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity));
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const card = (await page.locator(".coach-live").boundingBox())!;
    const dock = (await page.locator(".coach-dock").boundingBox())!;
    expect(card.y).toBeGreaterThanOrEqual(0);
    expect(card.y + card.height).toBeLessThanOrEqual(dock.y + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}
