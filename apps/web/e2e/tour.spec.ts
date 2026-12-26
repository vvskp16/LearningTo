import { expect, test, type Page } from "@playwright/test";

const note = (page: Page) => page.getByText("New here? Take a quick tour").locator("visible=true");
const writes = (page: Page) => {
  const seen: string[] = [];
  page.on("request", (r) => r.url().includes("/api/") && r.method() !== "GET" && seen.push(`${r.method()} ${r.url()}`));
  return seen;
};

for (const [name, size] of [["phone", { width: 390, height: 844 }], ["small phone", { width: 320, height: 568 }], ["laptop", { width: 1280, height: 800 }], ["rail", { width: 1100, height: 800 }]] as const) {
  test(`${name}: a new visitor sees one note, closes it, and it stays closed`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/learn");
    await expect(note(page)).toHaveCount(1);
    // The whole note is on screen even once Learn has settled, and it covers neither the input nor a skill.
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
    await expect(note(page)).toBeInViewport({ ratio: 1 });
    const bottom = await note(page).evaluate((el) => el.closest(".tour-hint")!.getBoundingClientRect().bottom);
    const input = (await page.getByRole("textbox", { name: "Write to the coach" }).boundingBox())!;
    if (size.width < 1024 && input.y + input.height > 0) expect(input.y >= bottom || input.y + input.height <= bottom - 60).toBe(true);
    await page.getByRole("button", { name: "Close the tour note" }).locator("visible=true").dblclick();
    await expect(note(page)).toHaveCount(0);
    await page.reload();
    await page.waitForLoadState("networkidle");
    await expect(note(page)).toHaveCount(0);
  });
}

test("the tour takes three presses, survives double-clicks, and writes nothing", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const sent = writes(page);
  await page.goto("/how");
  const line = page.locator("main h2");
  await page.getByRole("button", { name: "13" }).click();
  await expect(page.getByText("Not quite. Try another.")).toBeVisible();
  await page.getByRole("button", { name: "15" }).press("Enter");
  await expect(line).toBeFocused();
  await expect(line).toHaveText(/^Planted\. It comes back for a check in \d+ days\.$/);
  await page.getByRole("button", { name: "Skip a week" }).dblclick();
  await expect(line).toHaveText("It's wilting, so we ask again. One check revives it.");
  await page.getByRole("button", { name: "14" }).dblclick();
  await expect(line).toHaveText(/the next check can wait \d+ days\.$/);
  await page.getByRole("button", { name: "See it again" }).click();
  await expect(line).toHaveText("We bring each skill back before you forget it. Solve one to plant it.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  // The tour itself made no garden and changed nothing.
  expect(sent).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem("learningto.learner"))).toBeNull();
  await page.getByRole("link", { name: "Start learning" }).click();
  await expect(page).toHaveURL(/\/learn$/);
  await expect(note(page)).toHaveCount(0);
});

test("the note opens the tour once, and one Back leaves it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/learn");
  await note(page).dblclick();
  await expect(page).toHaveURL(/\/how$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/learn$/);
  await expect(note(page)).toHaveCount(0);
});

test("picking a skill takes the note away, so it never sits beside a problem", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/learn");
  await expect(note(page)).toHaveCount(1);
  await page.getByRole("button", { name: /^Mental addition/ }).click();
  await page.locator("#coach-now h2").first().waitFor();
  await expect(note(page)).toHaveCount(0);
});

test("a learner with work is not prompted", async ({ page }) => {
  await page.goto("/learn");
  await page.getByRole("button", { name: /^Mental addition/ }).click();
  await page.locator("#coach-now h2").first().waitFor();
  const learner = await page.evaluate(() => localStorage.getItem("learningto.learner"));
  const api = "http://127.0.0.1:3301/api";
  const item = await (await page.request.post(`${api}/learners/${learner}/practice`, { data: { concept_id: "lines-spaces" } })).json();
  const { choice_id } = await (await page.request.get(`http://127.0.0.1:3301/test/answer/${item.id}`)).json();
  expect((await page.request.post(`${api}/learners/${learner}/items/${item.id}/answer`, { data: { choice_id } })).ok()).toBe(true);
  await page.evaluate(() => localStorage.removeItem("learningto.tour-seen"));
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(note(page)).toHaveCount(0);
});

test("on the folded rail the note stays clear of the headline and the input", async ({ page }) => {
  for (const [width, height] of [[1024, 600], [1100, 760]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/learn");
    await expect(note(page)).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Write to the coach" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
    const box = (await page.locator(".tour-hint").locator("visible=true").boundingBox())!;
    for (const other of [page.getByRole("heading", { level: 1 }), page.getByRole("textbox", { name: "Write to the coach" })]) {
      const o = (await other.boundingBox())!;
      expect(box.x + box.width <= o.x || box.y + box.height <= o.y || o.y + o.height <= box.y, `${width}x${height}`).toBe(true);
    }
  }
});
