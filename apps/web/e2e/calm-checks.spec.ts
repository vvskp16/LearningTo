import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// Calm check list (docs/design/design-system.md, "Calm check list", 2026-12-23; .reviews/calm-checks/acceptance.json):
// at most three checks are offered, the rest are counted, a skill left behind shows once as an away row, and a
// whole skill can be paused for a week or a month, removed after a warning, and brought back.

const API = "http://127.0.0.1:3301/api";
const MUSIC = ["lines-spaces", "treble-notes", "bass-notes", "ledger-lines", "note-values"];

async function solve(request: APIRequestContext, learner: string, concept: string) {
  const item = await (await request.post(`${API}/learners/${learner}/practice`, { data: { concept_id: concept } })).json();
  const { choice_id } = await (await request.get(`http://127.0.0.1:3301/test/answer/${item.id}`)).json();
  const r = await request.post(`${API}/learners/${learner}/items/${item.id}/answer`, { data: { choice_id } });
  expect(r.ok()).toBe(true);
}

async function advance(request: APIRequestContext, learner: string, days: number) {
  expect((await request.post(`${API}/learners/${learner}/clock`, { data: { days } })).ok()).toBe(true);
}

/** The day-30 learner: Mental addition tried once and left, Read sheet music in use with five checks ready. */
async function day30(page: Page): Promise<string> {
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("learningto.learner"))).not.toBeNull();
  const learner = (await page.evaluate(() => localStorage.getItem("learningto.learner")))!;
  await solve(page.request, learner, "add-two-digit-numbers");
  await advance(page.request, learner, 20);
  for (const c of MUSIC) await solve(page.request, learner, c);
  await advance(page.request, learner, 5);
  await page.goto("/");
  return learner;
}

const today = (page: Page) => page.getByRole("region", { name: /checks? (ready|left in this run)/ });
const away = (page: Page) => page.getByRole("group", { name: "Mental addition" });

test("the day-30 learner sees at most three checks, a count of the rest and one away row", async ({ page }) => {
  await day30(page);
  const card = today(page);
  await expect(card.getByRole("link", { name: "Start 3 checks" })).toBeVisible();
  await expect(card.getByRole("link", { name: /^Recall / })).toHaveCount(4); // 3 checks and the away row
  await expect(card.getByText("2 more can wait.")).toBeVisible();
  await expect(away(page).getByText(/^Away 2\d days · 1 check ready$/)).toBeVisible();
  // The away row's Recall is quiet: "Start 3 checks" keeps the page's one primary button.
  await expect(away(page).getByRole("link", { name: /^Recall/ })).not.toHaveClass(/bg-action/);
  // Reload and Back change nothing.
  await page.reload();
  await expect(card.getByText("2 more can wait.")).toBeVisible();
  await expect(away(page)).toHaveCount(1);
  await page.goto("/skills/read-sheet-music");
  await page.goBack();
  await expect(away(page)).toHaveCount(1);
  await expect(card.getByRole("link", { name: /^Recall / })).toHaveCount(4);
});

test("an away skill can be paused for a month, undone, and paused again without piling up", async ({ page }) => {
  await day30(page);
  const row = away(page);
  await row.getByRole("button", { name: "Pause Mental addition" }).click();
  // The length replaces Pause in place, with the first choice focused; Cancel puts Pause back.
  await expect(row.getByRole("button", { name: /pause Mental addition for a week/ })).toBeFocused();
  await row.getByRole("button", { name: /^Cancel/ }).click();
  await expect(row.getByRole("button", { name: "Pause Mental addition" })).toBeFocused();
  await row.getByRole("button", { name: "Pause Mental addition" }).click();
  await row.getByRole("button", { name: /pause Mental addition for a month/ }).dblclick();
  const said = page.getByRole("status").filter({ hasText: "Mental addition is paused until" });
  await expect(said).toHaveCount(1);
  await expect(away(page)).toHaveCount(0);
  await said.getByRole("button", { name: "Undo" }).click();
  await expect(away(page)).toHaveCount(1);
  await expect(page.getByRole("status").filter({ hasText: "paused until" })).toHaveCount(0);
  for (let i = 0; i < 2; i++) {
    await away(page).getByRole("button", { name: "Pause Mental addition" }).click();
    await away(page).getByRole("button", { name: /for a week/ }).click();
    await expect(away(page)).toHaveCount(0);
    await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
    await expect(away(page)).toHaveCount(1);
  }
  await page.reload();
  await expect(away(page)).toHaveCount(1);
});

test("a whole skill is paused or removed from its page, with a warning, and brought back", async ({ page }) => {
  await day30(page);
  await page.goto("/skills/read-sheet-music");
  await page.getByRole("button", { name: "Remove skill Read sheet music from recall" }).click();
  await expect(page.getByText(/remember it less well later/)).toBeFocused();
  await page.getByRole("button", { name: "Keep it" }).click();
  await expect(page.getByRole("button", { name: "Remove skill Read sheet music from recall" })).toBeFocused();
  await page.getByRole("button", { name: "Remove skill Read sheet music from recall" }).click();
  await page.getByRole("button", { name: "Remove anyway" }).click();
  // Said once, with Undo (review F2); after a reload the page says it with Bring it back instead.
  await expect(page.getByText(/out of recall/)).toHaveCount(1);
  await expect(page.getByRole("status").filter({ hasText: "Read sheet music is out of recall" })).toBeVisible();
  await page.reload();
  await expect(page.getByText(/out of recall/)).toHaveCount(1);
  await expect(page.getByText(/^This skill is out of recall/)).toBeVisible();
  await expect(page.getByRole("link", { name: /^Start \d checks?$/ })).toHaveCount(0);
  await expect(page.getByText(/\d of 12 concepts growing/)).toBeVisible(); // progress kept

  // Home: none of its checks is offered while it is out.
  await page.goto("/");
  await expect(page.getByRole("link", { name: /^Start \d checks?$/ })).toHaveCount(0);
  await page.goBack();
  await page.reload();
  await page.getByRole("button", { name: "Bring it back Read sheet music" }).click();
  await expect(page.getByText(/^Read sheet music is back in recall/)).toBeVisible();

  await page.getByRole("button", { name: "Pause skill Read sheet music" }).click();
  await page.getByRole("button", { name: /pause Read sheet music for a week/ }).click();
  await expect(page.getByText(/paused until/)).toHaveCount(1);
  await expect(page.getByRole("status").filter({ hasText: "Read sheet music is paused until" })).toBeVisible();
  await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: "Pause skill Read sheet music" })).toBeVisible();
  await page.goto("/");
  await expect(today(page).getByRole("link", { name: "Start 3 checks" })).toBeVisible();
});

test("a single concept can be paused for a month", async ({ page }) => {
  await day30(page);
  const card = today(page);
  const first = card.getByRole("group").filter({ has: page.getByRole("link", { name: /^Recall / }) }).first();
  const name = (await first.getByRole("heading").innerText()).trim();
  await first.getByRole("button", { name: `Pause ${name}` }).click();
  await first.getByRole("button", { name: new RegExp(`pause ${name} for a month`) }).click();
  const said = page.getByRole("status").filter({ hasText: `${name} is paused until` });
  await expect(said).toBeVisible();
  // Another check moves up into the three; the count of the rest drops by one.
  await expect(card.getByText("1 more can wait.")).toBeVisible();
  await page.reload();
  await expect(card.getByText("1 more can wait.")).toBeVisible();
});

test("leaving a run after one check and starting again offers the 2 left, not a fresh 3", async ({ page }) => {
  // Acceptance A2, toggle-back (follow-up review N5).
  await day30(page);
  await today(page).getByRole("link", { name: "Start 3 checks" }).click();
  await expect(page.getByText("Check 1 of 3")).toBeVisible();
  await page.locator("fieldset label:has(input:enabled)").first().click();
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByText(/^(It held|Not yet)/).first()).toBeVisible();
  await page.goto("/");
  await expect(today(page).getByText("2 checks left in this run")).toBeVisible();
  await today(page).getByRole("link", { name: "Continue checks · 2 left" }).click();
  await expect(page.getByText("Check 2 of 3")).toBeVisible();
});

test("Start 3 checks asks three and ends, however many more are ready", async ({ page }) => {
  // Review F1: the run used to refill itself from the capped list after every answer.
  await day30(page);
  await today(page).getByRole("link", { name: "Start 3 checks" }).click();
  for (let n = 1; n <= 3; n++) {
    await expect(page.getByText(`Check ${n} of 3`)).toBeVisible();
    if (n === 2) {
      // A reload mid-run keeps the run and its count (follow-up review N1).
      await page.reload();
      await expect(page.getByText("Check 2 of 3")).toBeVisible();
    }
    await page.locator("fieldset label:has(input:enabled)").first().click();
    await page.getByRole("button", { name: "Submit" }).click(); // a check's one answer
    if (n < 3) {
      const next = page.getByRole("button", { name: `Next check · ${3 - n} left` }).first();
      await expect(next).toBeVisible();
      await next.click();
    }
  }
  // Wait for the third answer's result (right or wrong) before reloading, so the reload comes after the run ended.
  await expect(page.getByText(/^(It held|Not yet)/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /^Next check/ })).toHaveCount(0);
  // A reload after the end keeps it finished, never a new run from the checks that can wait.
  await page.reload();
  await expect(page.getByRole("heading", { name: "That's the run done" })).toBeVisible();
  await expect(page.getByText("2 more can wait.")).toBeVisible();
  await expect(page.getByText(/^Check \d of/)).toHaveCount(0);
  await page.goto("/");
  await expect(today(page).getByRole("link", { name: /^Start 2 checks$/ })).toBeVisible();
});

test("Recall on the away row, then Back, leaves Home as it was", async ({ page }) => {
  // Review F4: opening a check is not using the skill; only an answer is.
  await day30(page);
  await away(page).getByRole("link", { name: /^Recall/ }).click();
  await expect(page.getByText("Check 1 of 1")).toBeVisible();
  await page.goBack();
  await expect(away(page)).toHaveCount(1);
  await expect(today(page).getByText("2 more can wait.")).toBeVisible();
  // A single Recall is not Home's run, so Home still offers its own three (follow-up review N7).
  await expect(today(page).getByRole("link", { name: "Start 3 checks" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Continue checks/ })).toHaveCount(0);
});

test("a skill page starts at most three checks, all from that skill", async ({ page }) => {
  // Review F5: the skill page's button used to start Home's run, from any skill, uncapped.
  await day30(page);
  await page.goto("/skills/mental-addition");
  await page.getByRole("link", { name: "Start 1 check" }).click();
  await expect(page.getByText("Check 1 of 1")).toBeVisible();
  await expect(page.getByText("Two-digit addition").first()).toBeVisible(); // Mental addition's check, not a note
  await page.goto("/skills/read-sheet-music");
  await expect(page.getByRole("link", { name: "Start 3 checks" })).toBeVisible();
});
