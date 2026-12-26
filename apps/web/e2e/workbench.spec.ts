import { expect, test, type Page } from "@playwright/test";

// These tests check the garden home for someone who has already opened a page in this visit. A first visit with no
// garden goes to the start question instead (components/home/FirstVisit.tsx); e2e/ux-budget.spec.ts covers that.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("learningto.entered", "1"));
});


const addition = "add-two-digit-numbers";
const figure = /^\d+ \+ \d+$/;
const workbenchUrl = /\/api\/learners\/[a-f\d]+\/workbench\/commands$/;

async function answerFor(page: Page) {
  const expression = await page.getByText(figure).innerText();
  return { expression, answer: String(expression.split(" + ").map(Number).reduce((sum, value) => sum + value, 0)) };
}

async function advanceDay(page: Page, days: number) {
  const learner = await page.evaluate(() => localStorage.getItem("learningto.learner"));
  expect(learner).toBeTruthy();
  const response = await page.request.post(`/api/learners/${learner}/clock`, { data: { days } });
  expect(response.ok()).toBe(true);
  return learner;
}

test("model-ranked practice, keyboard choice, help, an unseen check, and saved progress", async ({ page, request }, info) => {
  const exceptions: string[] = [];
  const agentRequests: string[] = [];
  page.on("pageerror", (error) => exceptions.push(error.message));
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.endsWith("/workbench")) agentRequests.push(request.method());
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Your garden" })).toBeVisible();
  // Find the skill from the skill tree's search, then plant it from its branch.
  await page.keyboard.press("/");
  await page.keyboard.type("mental add");
  await expect(page.getByRole("option", { selected: true })).toContainText("Mental addition");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Mental addition" })).toBeFocused();
  await expect(page).toHaveURL(/\?at=s-mental-addition$/);
  await page.getByRole("region", { name: "Mental addition", exact: true }).getByRole("button", { name: "Plant Mental addition" }).click();
  // Planting lands on the skill to start with, ready to try.
  await expect(page.getByRole("heading", { name: "Two-digit addition", exact: true })).toBeVisible();
  const initialResponse = page.waitForResponse(workbenchUrl);
  // The garden's link leads to the conversation (learn.spec.ts); the plain practice page serves the same problems.
  await expect(page.getByRole("region", { name: "Two-digit addition", exact: true }).getByRole("link", { name: "Start practice" }))
    .toHaveAttribute("href", `/learn?concept=${addition}`);
  await page.goto(`/practice/${addition}`);
  await expect(page.getByRole("heading", { name: "What is the sum?" })).toBeVisible();
  const initial = await initialResponse;
  expect(initial.headers()["content-type"]).toContain("application/json");
  expect(initial.request().postDataJSON()).toEqual({ operation: "practice", conceptId: addition });
  expect(initial.request().headers()["idempotency-key"]).toBeTruthy();
  const first = await answerFor(page);
  const selections = await (await request.get("http://127.0.0.1:3302/selections")).json();
  expect(selections.at(-1).text).toBe(first.expression);

  const radios = page.getByRole("radio");
  const names = await page.locator("fieldset label > span:nth-child(3)").allTextContents();
  expect(names).toHaveLength(4);
  const wrongIndex = names.findIndex((name) => name !== first.answer);
  const correctIndex = names.indexOf(first.answer);
  expect(correctIndex).toBeGreaterThanOrEqual(0);
  const submit = page.getByRole("button", { name: "Check answer" });
  await expect(submit).toBeDisabled();
  await radios.nth(wrongIndex).focus();
  await page.keyboard.press("Space");
  await expect(radios.nth(wrongIndex)).toBeChecked();
  const attempted = page.waitForRequest(workbenchUrl);
  await submit.click();
  expect((await attempted).postDataJSON()).toMatchObject({
    operation: "action", version: "1.0", action: { name: "submit-answer", sourceComponentId: "choices" },
  });
  const feedback = page.getByRole("status").filter({ hasText: "Not yet." });
  await expect(feedback).toBeFocused();
  await expect(radios.nth(wrongIndex)).toBeDisabled();
  await page.getByText(first.answer, { exact: true }).click();
  const helped = page.waitForRequest(workbenchUrl);
  await page.getByRole("button", { name: "Show the key idea" }).click();
  expect((await helped).postDataJSON().action).toMatchObject({ name: "open-help", context: { opened: 0 } });
  await expect(page.getByRole("heading", { name: "Split tens and ones" })).toBeFocused();
  await expect(radios.nth(correctIndex)).toBeChecked();
  const helpBox = await page.getByRole("region", { name: "Help", exact: true }).boundingBox();
  const plantBox = await page.getByRole("region", { name: "Two-digit addition plant" }).boundingBox();
  expect(plantBox!.y - (helpBox!.y + helpBox!.height)).toBeGreaterThanOrEqual(16);
  await page.screenshot({ path: info.outputPath("practice-desktop.png"), animations: "disabled" });

  await submit.click();
  await expect(page.getByRole("status").filter({ hasText: "Solved with help" })).toBeFocused();
  await page.getByRole("button", { name: "Try a similar one" }).click();
  await expect(page.getByText(figure)).not.toHaveText(first.expression);
  const sibling = await answerFor(page);
  await page.getByText(sibling.answer, { exact: true }).click();
  await submit.click();
  await expect(page.getByText("Solved on your own")).toBeVisible();
  const learner = await page.evaluate(() => localStorage.getItem("learningto.learner"));
  expect((await page.request.post(`/api/learners/${learner}/clock`, { data: { days: 7 } })).ok()).toBe(true);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Your garden", exact: true }).click();
  await expect(page.getByText("Demo clock")).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("link", { name: /Start \d+ checks?/ }).click();
  const check = await answerFor(page);
  expect([first.expression, sibling.expression]).not.toContain(check.expression);
  await expect(page.getByRole("heading", { name: "Help", exact: true })).toHaveCount(0);
  await page.getByText(check.answer, { exact: true }).click();
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByRole("status").filter({ hasText: "It held." })).toBeFocused();
  await expect(page.getByRole("radio").first()).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: info.outputPath("check-mobile.png"), fullPage: true, animations: "disabled" });
  const plot = await (await page.request.get(`/api/learners/${learner}/skills/mental-addition`)).json();
  expect(plot.concepts[0].memory.checks).toBe(1);
  await page.getByRole("link", { name: "Back to your garden" }).click();
  await expect(page).toHaveURL("/");
  // Home is the garden map with today's task beside it; stage rules themselves are unit-tested in lifecycle.test.ts.
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1, name: "Your garden" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: /Up next|You’re caught up|ready/ })).toBeVisible();
  expect(exceptions).toEqual([]);
  expect(agentRequests).toEqual([]);
});

test("sheet music uses the same catalog controls across every notation concept", async ({ page }, info) => {
  const workbench: string[] = [];
  page.on("request", (request) => {
    if (workbenchUrl.test(new URL(request.url()).pathname)) workbench.push(request.method());
  });
  await page.goto("/practice/treble-notes");
  // Opening a practice link plants nothing: the learner chooses to plant the skill first.
  const plantFirst = page.getByRole("button", { name: "Plant Read sheet music and start" });
  await expect(plantFirst).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Treble clef notes" })).toBeVisible();
  const before = await page.evaluate(() => localStorage.getItem("learningto.learner"));
  const untouched = await (await page.request.get(`/api/learners/${before}/garden`)).json();
  expect(untouched.beds).toEqual([]);
  expect(workbench).toEqual([]);
  await plantFirst.click();
  const notation = page.getByRole("img", { name: "Music notation for this problem" });
  await expect(notation).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(4);
  await page.getByRole("button", { name: "Show the key idea" }).click();
  await expect(page.getByRole("button", { name: "Walk me through it" })).toBeVisible();
  await page.screenshot({ path: info.outputPath("staff-desktop.png"), animations: "disabled" });

  const learner = await page.evaluate(() => localStorage.getItem("learningto.learner"));
  const plot = await (await page.request.get(`/api/learners/${learner}/skills/read-sheet-music`)).json();
  expect(plot.concepts).toHaveLength(12);
  for (const { id } of plot.concepts as { id: string }[]) {
    if (id === "treble-notes") continue;
    await page.goto(`/practice/${id}`);
    await expect(page.getByRole("radio")).toHaveCount(4);
    // Key signatures also asks the reverse question ("C major" -> which signature?), drawn as text.
    const reverseKey = id === "key-signatures"
      && await page.getByRole("heading", { level: 1, name: "Which key signature does this major key have?" }).isVisible();
    if (!reverseKey) await expect(notation).toBeVisible();
  }
});

test("automatic and manual retries replay a skipped check and record one lapse", async ({ page }) => {
  await page.goto(`/practice/${addition}`);
  await page.getByRole("button", { name: "Plant Mental addition and start" }).click();
  const first = await answerFor(page);
  await page.getByText(first.answer, { exact: true }).click();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByText("Solved on your own")).toBeVisible();
  const learner = await advanceDay(page, 10);
  await page.goto("/check");
  const skip = page.getByRole("button", { name: "I don't know yet" });
  await expect(skip).toBeVisible();

  const keys: string[] = [];
  await page.route(workbenchUrl, async (route) => {
    keys.push(route.request().headers()["idempotency-key"]);
    if (keys.length > 2) return route.continue();
    if (keys.length === 2) return route.fulfill({ status: 503 });
    expect((await route.fetch()).ok()).toBe(true);
    await route.abort("connectionreset");
  });
  await skip.click();
  await expect(page.getByRole("alert").filter({ hasText: "A connection problem interrupted the exercise" })).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Not yet. Everything you earned is kept.")).toBeVisible();
  expect(keys).toHaveLength(3);
  expect(keys[0]).toBeTruthy();
  expect(new Set(keys).size).toBe(1);
  const plot = await (await page.request.get(`/api/learners/${learner}/skills/mental-addition`)).json();
  expect(plot.concepts[0].memory.lapses).toBe(1);
  expect(plot.concepts[0].attempts.filter((attempt: { kind: string }) => attempt.kind === "check")).toHaveLength(1);
});

test("invalid catalog components show a recoverable error", async ({ page }) => {
  await page.route(workbenchUrl, async (route) => {
    const upstream = await route.fetch();
    const body = (await upstream.text()).replace('"component":"TextFigure"', '"component":"UnknownWidget"');
    await route.fulfill({ response: upstream, body });
  }, { times: 1 });
  await page.goto(`/practice/${addition}`);
  await page.getByRole("button", { name: "Plant Mental addition and start" }).click();
  await expect(page.getByText("This exercise couldn't be displayed. Try loading another one.")).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText(figure)).toBeVisible();
});

test("the skill tree browses, searches, remembers the route and recovers from a stale link", async ({ page }) => {
  const exceptions: string[] = [];
  page.on("pageerror", (error) => exceptions.push(error.message));
  await page.goto("/");
  // The planet is a picture; the List view is the same tree as rows, which is what keyboard and screen readers browse.
  await page.getByRole("button", { name: "List" }).click();
  const list = page.locator(".tree-list");
  await list.getByRole("button", { name: /^Music/ }).click();
  await list.getByRole("button", { name: /^Read sheet music/ }).click();
  await list.getByRole("button", { name: /^The staff/ }).click();
  await expect(list.getByRole("button", { name: /^Treble clef notes/ })).toBeVisible();
  const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
  await expect(crumbs).toContainText("All skills›Music›Read sheet music›The staff");

  await list.getByRole("button", { name: /^Ledger lines/ }).click();
  await expect(page.getByRole("heading", { name: "Ledger lines", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Plant Read sheet music" }).first()).toBeVisible();

  // Back restores the previous selection, and the breadcrumb goes back up.
  await page.goBack();
  await expect(page).toHaveURL(/\?at=t-read-sheet-music\.staff$/);
  await expect(page.getByRole("heading", { name: "The staff", level: 2 }).first()).toBeVisible();
  await crumbs.getByRole("button", { name: "Music", exact: true }).click();
  await expect(page.getByRole("button", { name: /Read sheet music.*3 topics · 12 concepts/ }).first()).toBeVisible();

  // No matches keeps the query and offers a way out.
  await page.getByRole("combobox").fill("xylophone");
  await expect(page.getByText("No matches for “xylophone”.")).toBeVisible();
  await page.getByRole("button", { name: "Browse all skills" }).click();
  // In List view the list is what the learner is working in, so focus lands on its root heading.
  await expect(page.getByRole("heading", { level: 2, name: "All skills", exact: true })).toBeFocused();
  await expect(page.getByRole("button", { name: /^Math.*concepts?/ }).first()).toBeVisible();

  // A stale link still lands on the map, showing every skill.
  await page.goto("/?at=k-no-such-skill");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("That part of the tree isn’t available any more. Showing all skills.")).toBeVisible();
  expect(exceptions).toEqual([]);
});

test("on a phone, List view can plant the skill on screen and nothing is due says when checks open", async ({ page }) => {
  const exceptions: string[] = [];
  page.on("pageerror", (error) => exceptions.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?at=s-mental-addition");
  await expect(page.getByRole("button", { name: "List" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("region", { name: "Skill browser" }).getByRole("button", { name: "Plant Mental addition" }).click();
  await expect(page.getByRole("heading", { name: "Two-digit addition", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.goto("/check");
  await expect(page.getByRole("heading", { name: "Nothing to check yet" })).toBeVisible();
  await expect(page.getByText("Solve a concept once. Its first check opens no sooner than a day after you last practise it.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Practise Two-digit addition" })).toBeVisible();
  expect(exceptions).toEqual([]);
});

test("a learner with nothing planted is sent to choose a skill, and no check is requested", async ({ page }) => {
  const workbench: string[] = [];
  page.on("request", (request) => {
    if (workbenchUrl.test(new URL(request.url()).pathname)) workbench.push(request.method());
  });
  await page.goto("/check");
  await expect(page.getByRole("heading", { level: 1, name: "You haven't planted a skill yet" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Choose a skill" })).toHaveAttribute("href", "/#first-h");
  expect(workbench).toEqual([]);
});

test("the retired orchard and tree links land on home, and the nav offers only home", async ({ page }) => {
  await page.goto("/orchard");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1, name: "Your garden" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Your garden" })).toHaveAttribute("href", "/");
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Skill tree" })).toHaveCount(0);
  await page.goto("/tree?at=s-mental-addition");
  await expect(page).toHaveURL(/\/\?at=s-mental-addition$/);
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Orchard" })).toHaveCount(0);
});

test("a new learner chooses their first skill beside the map, and today's task takes its place", async ({ page }) => {
  const exceptions: string[] = [];
  page.on("pageerror", (error) => exceptions.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Your garden" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Your first session" })).toBeVisible();
  await page.getByRole("list", { name: "Skills you can plant" }).getByRole("button", { name: "Plant Mental addition" }).click();
  // Planting replaces the first session with today's task, which names the concept to start with.
  await expect(page.getByRole("heading", { level: 2, name: "Up next: Two-digit addition" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your first session" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Start practice/ }).first()).toHaveAttribute("href", "/learn?concept=add-two-digit-numbers");
  expect(exceptions).toEqual([]);
});
