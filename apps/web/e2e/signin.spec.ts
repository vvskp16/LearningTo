import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// Bringing learners back (docs/design/design-system.md, founder's decision 2026-12-23; .reviews/bring-back/acceptance.json).
// Sign-in runs against the browser test server's stand-in for Supabase Auth and Google (tests/workbench_server.py).

const API = "http://127.0.0.1:3301/api";
const STUB = "http://127.0.0.1:3302";

async function solve(request: APIRequestContext, learner: string, concept: string) {
  const item = await (await request.post(`${API}/learners/${learner}/practice`, { data: { concept_id: concept } })).json();
  const { choice_id } = await (await request.get(`http://127.0.0.1:3301/test/answer/${item.id}`)).json();
  expect((await request.post(`${API}/learners/${learner}/items/${item.id}/answer`, { data: { choice_id } })).ok()).toBe(true);
}

async function guest(page: Page): Promise<string> {
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("learningto.learner"))).not.toBeNull();
  return (await page.evaluate(() => localStorage.getItem("learningto.learner")))!;
}

/** A sitting ended (Stop in Learn): only then does Home offer to save (review F1). */
const endSitting = (page: Page) => page.evaluate(() => localStorage.setItem("learningto.sat", "1"));

const offer = (page: Page) => page.getByRole("region", { name: "Save your garden" });
const account = (page: Page) => page.locator(".app-side-link").filter({ hasText: /Kept in this browser|Kept here · Sign in|Saved to your account/ }).first();

async function openAccount(page: Page) {
  if (!(await account(page).isVisible())) await page.getByRole("button", { name: "Open the menu" }).click();
  await account(page).click();
}

test("a first visit asks for nothing, and the browser is never asked about notifications", async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { asked: number }).asked = 0;
    const N = window.Notification;
    if (N) N.requestPermission = async () => { (window as unknown as { asked: number }).asked++; return "default"; };
  });
  await guest(page);
  await expect(offer(page)).toHaveCount(0);
  await page.goto("/learn");
  await expect(offer(page)).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { asked: number }).asked)).toBe(0);
});

test("LearningTo can be added to an iPhone Home Screen, which reminders there need", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
  const manifest = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifest.display).toBe("standalone");
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).ok()).toBe(true);
  // Next.js may stream its metadata into the page a second time after the first paint, so count distinct icons,
  // not link tags: there must be exactly one Home Screen icon, and it must load.
  await expect(page.locator('link[rel="apple-touch-icon"]').first()).toBeAttached();
  const hrefs = await page.locator('link[rel="apple-touch-icon"]').evaluateAll((links) => [...new Set(links.map((l) => l.getAttribute("href")))]);
  expect(hrefs).toHaveLength(1);
  expect((await page.request.get(hrefs[0]!)).ok()).toBe(true);
});

test("after the first sitting the offer shows once on Home, and Not now is remembered", async ({ page }) => {
  const learner = await guest(page);
  await solve(page.request, learner, "add-two-digit-numbers");
  await page.goto("/");
  await expect(offer(page)).toHaveCount(0); // mid-sitting: not yet (review F1)
  await endSitting(page);
  await page.goto("/");
  await expect(offer(page)).toBeVisible();
  await expect(offer(page).getByRole("button", { name: "Continue with Google" })).toBeVisible();
  // A reload in the same visit keeps it until answered (review N5); at most 40 words (review F12).
  await page.reload();
  await expect(offer(page)).toBeVisible();
  expect((await offer(page).innerText()).split(/\s+/).filter(Boolean).length).toBeLessThanOrEqual(40);
  await offer(page).getByRole("button", { name: "Not now" }).dblclick();
  await expect(offer(page)).toHaveCount(0);
  await page.reload();
  await expect(offer(page)).toHaveCount(0);
  await page.goto("/learn");
  await page.goBack();
  await expect(offer(page)).toHaveCount(0);
  // Still reachable quietly from the account entry.
  await openAccount(page);
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
});

test("signing in keeps everything, and the old garden link stops working", async ({ page, browser }) => {
  await page.request.get(`${STUB}/test/next-user?id=keeps-everything`);
  const learner = await guest(page);
  for (const c of ["lines-spaces", "treble-notes"]) await solve(page.request, learner, c);
  await endSitting(page);
  await page.goto("/");
  await offer(page).getByRole("button", { name: "Continue with Google" }).click();
  await expect(page.getByRole("heading", { name: "Your garden is saved" })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  const saved = await page.evaluate(() => localStorage.getItem("learningto.learner"));
  expect(saved).not.toBe(learner);
  const garden = await (await page.request.get(`${API}/learners/${saved}/garden`)).json();
  const tried = garden.beds.flatMap((b: { concepts: { memory: unknown }[] }) => b.concepts).filter((c: { memory: unknown }) => c.memory);
  expect(tried).toHaveLength(2);
  await expect(page.getByRole("heading", { name: "Keep this garden" })).toHaveCount(0);
  await expect(account(page)).toContainText("keeps-everything@example.com");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Your garden is saved" })).toHaveCount(0); // said once

  const other = await browser.newPage();
  await other.goto(`/?garden=${learner}`);
  await expect(other.getByText(/That garden isn.t here any more/)).toBeVisible();
  await other.close();
});

test("a second device opens the same garden with its own guest work merged in", async ({ page, browser }) => {
  await page.request.get(`${STUB}/test/next-user?id=two-devices`);
  const laptop = await guest(page);
  await solve(page.request, laptop, "lines-spaces");
  await endSitting(page);
  await page.goto("/");
  await offer(page).getByRole("button", { name: "Continue with Google" }).click();
  await expect(page.getByRole("heading", { name: "Your garden is saved" })).toBeVisible();
  const saved = await page.evaluate(() => localStorage.getItem("learningto.learner"));

  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const phoneGuest = await guest(phone);
  await solve(phone.request, phoneGuest, "add-two-digit-numbers");
  await solve(phone.request, phoneGuest, "lines-spaces");
  await endSitting(phone);
  await phone.goto("/");
  await offer(phone).getByRole("button", { name: "Continue with Google" }).click();
  await expect(phone.getByText("What you did on this device was added to it.")).toBeVisible();
  expect(await phone.evaluate(() => localStorage.getItem("learningto.learner"))).toBe(saved);
  const garden = await (await phone.request.get(`${API}/learners/${saved}/garden`)).json();
  expect(garden.beds.map((b: { skill: { id: string } }) => b.skill.id).sort()).toEqual(["mental-addition", "read-sheet-music"]);
  await phone.close();
});

test("signing out returns this device to a fresh guest and keeps the account's garden", async ({ page }) => {
  await page.request.get(`${STUB}/test/next-user?id=signs-out`);
  const learner = await guest(page);
  await solve(page.request, learner, "add-two-digit-numbers");
  await endSitting(page);
  await page.goto("/");
  await offer(page).getByRole("button", { name: "Continue with Google" }).click();
  await expect(page.getByRole("heading", { name: "Your garden is saved" })).toBeVisible();
  const saved = await page.evaluate(() => localStorage.getItem("learningto.learner"));
  await openAccount(page);
  await expect(page.getByText("signs-out@example.com", { exact: false }).first()).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("learningto.learner"))).not.toBe(saved);
  // Review N12: the fresh guest starts as on a first visit, so no offer comes mid-sitting.
  expect(await page.evaluate(() => [localStorage.getItem("learningto.sat"), sessionStorage.getItem("learningto.offer-open"), sessionStorage.getItem("learningto.saved")])).toEqual([null, null, null]);
  await expect(page.getByText("signs-out@example.com")).toHaveCount(0);
  expect((await page.request.get(`${API}/learners/${saved}/garden`)).ok()).toBe(true);
  await page.goBack();
  await expect(page.getByText("signs-out@example.com")).toHaveCount(0);
});

test("a cancelled sign-in goes back to the offer, with one plain line, and changes nothing", async ({ page }) => {
  // Review F14: it used to leave the learner on the callback page, with the offer gone.
  const learner = await guest(page);
  await solve(page.request, learner, "add-two-digit-numbers");
  await endSitting(page);
  await page.goto("/");
  await expect(offer(page)).toBeVisible();
  // As Google sends a learner back who pressed Cancel there.
  await page.evaluate(() => sessionStorage.setItem("learningto.pkce", JSON.stringify({ verifier: "v", from: "/" })));
  await page.goto("/auth/callback?error=access_denied");
  await expect(page).toHaveURL(/\/$/);
  await expect(offer(page)).toBeVisible();
  // One plain line under the page top, not an alarm (Next.js has its own route alert) and not inside the offer.
  await expect(page.getByRole("status").filter({ hasText: "Sign-in was cancelled. Your garden is just as it was." })).toHaveCount(1);
  await expect(offer(page).getByRole("alert")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("learningto.learner"))).toBe(learner);
});

test("on a phone, Sign in is two taps away and the sign-in comes back to the page it started on", async ({ page }) => {
  // Acceptance B1 (at most two taps at 390, the entry says Sign in) and B3 ("where they were"); review F18, N6.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.request.get(`${STUB}/test/next-user?id=from-a-skill`);
  const learner = await guest(page);
  await solve(page.request, learner, "add-two-digit-numbers");
  await page.goto("/skills/mental-addition");
  await page.getByRole("button", { name: "Open the menu" }).click();
  const entry = page.locator(".app-side-link").filter({ hasText: "Sign in" });
  await expect(entry).toBeVisible();
  await entry.click();
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page).toHaveURL(/\/skills\/mental-addition$/);
  await expect(page.getByRole("heading", { name: "Your garden is saved" })).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Your garden is saved" })).toHaveCount(0);
});

test("signing in from the offer in Learn comes back to Learn with the saved card in view", async ({ page }) => {
  // Review N18: Learn opens at its foot, so the saved card belongs where the offer stood, not above the page.
  await page.request.get(`${STUB}/test/next-user?id=from-learn`);
  await guest(page);
  await page.goto("/learn");
  await page.getByRole("button", { name: /^Mental addition/ }).click();
  await page.locator("#coach-now h2").first().waitFor();
  // Answer it right; the coach then offers Stop here.
  const figure = await page.locator("#coach-now").getByText(/^\d+ \+ \d+$/).first().innerText();
  const sum = String(figure.split(" + ").map(Number).reduce((a, b) => a + b, 0));
  for (const label of await page.locator("#coach-now fieldset label:has(input:enabled)").all()) {
    if ((await label.locator("span").first().innerText()) === sum) {
      await label.click();
      break;
    }
  }
  await page.getByRole("button", { name: "Check answer" }).click();
  await page.getByRole("button", { name: "Stop here" }).first().click();
  await offer(page).locator("visible=true").first().getByRole("button", { name: "Continue with Google" }).click();
  await expect(page).toHaveURL(/\/learn$/);
  const saved = page.getByRole("heading", { name: "Your garden is saved" });
  await expect(saved).toHaveCount(1);
  await page.waitForTimeout(800); // let Learn's opening scroll finish
  await expect(saved).toBeInViewport();
});

test("a sign-in stopped from Learn comes back to Learn with its line in view", async ({ page }) => {
  // Review N14: Learn opens at the foot of the conversation, which used to scroll the line out of view.
  const learner = await guest(page);
  await solve(page.request, learner, "add-two-digit-numbers");
  await page.goto("/learn");
  await page.evaluate(() => sessionStorage.setItem("learningto.pkce", JSON.stringify({ verifier: "v", from: "/learn" })));
  await page.goto("/auth/callback?error=access_denied");
  await expect(page).toHaveURL(/\/learn$/);
  const line = page.getByRole("status").filter({ hasText: "Sign-in was cancelled." });
  await expect(line).toHaveCount(1);
  await page.waitForTimeout(800); // let Learn's opening scroll finish
  await expect(line).toBeInViewport();
});

test("deleting with a different Google account says so on the page and deletes nothing", async ({ page }) => {
  // Review N10: the note from a stopped sign-in used to show only inside the save offer, so this came back silent.
  await page.request.get(`${STUB}/test/next-user?id=keeps-garden`);
  const learner = await guest(page);
  await solve(page.request, learner, "add-two-digit-numbers");
  await endSitting(page);
  await page.goto("/");
  await offer(page).getByRole("button", { name: "Continue with Google" }).click();
  await expect(page.getByRole("heading", { name: "Your garden is saved" })).toBeVisible();
  const saved = await page.evaluate(() => localStorage.getItem("learningto.learner"));
  await page.request.get(`${STUB}/test/next-user?id=someone-else`);
  await openAccount(page);
  await page.getByRole("button", { name: "Delete my account and garden" }).click();
  await page.getByRole("button", { name: "Delete everything" }).click();
  await expect(page.getByRole("status").filter({ hasText: "different Google account" })).toHaveCount(1);
  await expect(page.getByRole("status").filter({ hasText: "Nothing was deleted" })).toHaveCount(1);
  expect((await page.request.get(`${API}/learners/${saved}/garden`)).ok()).toBe(true);
  await page.getByRole("button", { name: "OK" }).click();
  await expect(page.getByText("different Google account")).toHaveCount(0);
});

test("deleting the account asks once, Keep it changes nothing, and Delete leaves a fresh guest", async ({ page }) => {
  await page.request.get(`${STUB}/test/next-user?id=deletes-it`);
  const learner = await guest(page);
  await solve(page.request, learner, "add-two-digit-numbers");
  await endSitting(page);
  await page.goto("/");
  await offer(page).getByRole("button", { name: "Continue with Google" }).click();
  await expect(page.getByRole("heading", { name: "Your garden is saved" })).toBeVisible();
  const saved = await page.evaluate(() => localStorage.getItem("learningto.learner"));
  await openAccount(page);
  await page.getByRole("button", { name: "Delete my account and garden" }).click();
  await page.getByRole("button", { name: "Keep it" }).click();
  expect((await page.request.get(`${API}/learners/${saved}/garden`)).ok()).toBe(true);
  await page.getByRole("button", { name: "Delete my account and garden" }).click();
  await expect(page.getByText(/sign in with Google once more/)).toBeVisible(); // a fresh sign-in confirms it
  await page.getByRole("button", { name: "Delete everything" }).dblclick();
  await expect(page.getByText("Your account and garden are deleted.", { exact: false })).toBeVisible();
  // Deleting reloads Home, so read storage only once the new page answers.
  const stored = () => page.evaluate(() => localStorage.getItem("learningto.learner")).catch(() => saved);
  await expect.poll(stored).not.toBe(saved);
  expect((await page.request.get(`${API}/learners/${saved}/garden`)).status()).toBe(404);
});

test("a garden link asks before it replaces the garden here, and a no keeps it", async ({ page, browser }) => {
  const mine = await guest(page);
  const other = await browser.newPage();
  const theirs = await guest(other);
  await other.close();

  const asked: string[] = [];
  page.once("dialog", (d) => { asked.push(d.message()); void d.dismiss(); });
  await page.goto(`/?garden=${theirs}`);
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toContain("can see what you do in it");
  await expect(page).toHaveURL(/\/$/);
  expect(await page.evaluate(() => localStorage.getItem("learningto.learner"))).toBe(mine);
  // A reload asks nothing: the link has left the address bar.
  await page.reload();
  expect(await page.evaluate(() => localStorage.getItem("learningto.learner"))).toBe(mine);
  expect(asked).toHaveLength(1);

  page.once("dialog", (d) => void d.accept());
  await page.goto(`/?garden=${theirs}`);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("learningto.learner"))).toBe(theirs);
});

test("a browser that opened a garden by link can't save it to its own account", async ({ page, browser }) => {
  await page.request.get(`${STUB}/test/next-user?id=borrower`);
  const owner = await browser.newPage();
  const theirs = await guest(owner);
  await solve(owner.request, theirs, "lines-spaces");

  page.once("dialog", (d) => void d.accept());
  await page.goto(`/?garden=${theirs}`);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("learningto.learner"))).toBe(theirs);
  await endSitting(page);
  await page.goto("/");
  await offer(page).getByRole("button", { name: "Continue with Google" }).click();
  await expect(page.getByText("Sign in from the browser where you started it.")).toHaveCount(1);
  expect(await page.evaluate(() => localStorage.getItem("learningto.learner"))).toBe(theirs);
  expect((await owner.request.get(`${API}/learners/${theirs}/garden`)).ok()).toBe(true);
  await owner.close();
});
