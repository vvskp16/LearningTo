import { expect, test, type Page } from "@playwright/test";

// Recall nudges (docs/design/design-system.md, "Agreed product decisions (2026-12-22)"): a concept ready for
// recall offers Recall, Pause and Remove, names the last slip, and warns before removing one held at most once.

const live = (page: Page) => page.locator("#coach-now");

async function answer(page: Page) {
  const figure = await live(page).getByText(/^\d+ \+ \d+$/).innerText();
  return String(figure.split(" + ").map(Number).reduce((a, b) => a + b, 0));
}

async function pick(page: Page, wanted: (label: string, right: string) => boolean) {
  const right = await answer(page);
  for (const label of await live(page).locator("fieldset label:has(input:enabled)").all()) {
    if (wanted(await label.locator("span").first().innerText(), right)) {
      await label.click();
      await page.getByRole("button", { name: "Check answer" }).click();
      return;
    }
  }
  throw new Error("No such choice");
}

test("a concept ready for recall can be paused, brought back and removed after a warning", async ({ page }) => {
  await page.goto("/learn");
  await page.getByRole("button", { name: /^Mental addition/ }).click();
  await expect(live(page).getByRole("heading", { level: 2 })).toBeVisible();
  const right = await answer(page);
  await pick(page, (label, sum) => label !== sum);
  await expect(live(page).getByText("Not yet.")).toBeVisible();
  await page.getByRole("textbox").fill(right);
  await page.keyboard.press("Enter");
  await expect(page.getByText("Solved on a later try")).toBeVisible();
  const learner = await page.evaluate(() => localStorage.getItem("learningto.learner"));
  expect((await page.request.post(`/api/learners/${learner}/clock`, { data: { days: 14 } })).ok()).toBe(true);

  await page.goto("/");
  const nudge = page.getByRole("group", { name: "Two-digit addition" });
  await expect(nudge.getByText(/^Last time you /)).toBeVisible();
  await expect(nudge.getByRole("link", { name: "Recall Two-digit addition" })).toHaveAttribute("href", /\/check\?concept=/);
  await nudge.getByRole("button", { name: "Pause Two-digit addition" }).click();
  await nudge.getByRole("button", { name: /pause Two-digit addition for a week/ }).click();
  const said = page.getByRole("status").filter({ hasText: "is paused until" });
  await expect(said).toBeVisible();
  await expect(nudge).toHaveCount(0);
  // Paused means not due: Next checks dates it from the end of the pause, never "Later today".
  await expect(page.getByRole("region", { name: "Next checks" }).getByText("Later today")).toHaveCount(0);
  await said.getByRole("button", { name: "Undo" }).click();
  await expect(nudge).toBeVisible();
  await nudge.getByRole("button", { name: "Pause Two-digit addition" }).click();
  await nudge.getByRole("button", { name: /pause Two-digit addition for a week/ }).click();
  await expect(nudge).toHaveCount(0);

  await page.goto("/skills/mental-addition");
  await expect(page.getByText(/^Recall paused until/)).toBeVisible();
  await page.getByRole("button", { name: "Bring it back" }).click();
  const detail = page.getByRole("group", { name: "Two-digit addition" });
  await detail.getByRole("button", { name: /^Remove/ }).click();
  await expect(detail.getByText(/remember it less well later/)).toBeFocused();
  await detail.getByRole("button", { name: "Keep it" }).click();
  await expect(detail.getByRole("button", { name: /^Remove/ })).toBeFocused();
  await detail.getByRole("button", { name: /^Remove/ }).click();
  await detail.getByRole("button", { name: "Remove anyway" }).click();
  await expect(page.getByText(/^Out of recall: no checks will ask about this/)).toBeVisible();
});
