import { expect, test } from "@playwright/test";

test("focusing a moving branch keeps it selected and opens a real concept", async ({ page }) => {
  await page.goto("/");
  // The hero: today's mission beside the 3D tree.
  const home = page.locator(".th-home");
  await home.getByRole("button", { name: /Sharps and keys/ }).click();
  await expect(home.locator(".branch-scene")).not.toHaveClass(/turning/);
  const music = home.getByRole("button", { name: /The staff/ });
  await music.hover();
  await expect(music).toHaveAttribute("aria-pressed", "true");
  // Wait for the replacement label to reach the pointer and outlast the hover delay.
  await page.waitForTimeout(1100);
  await expect(music).toHaveAttribute("aria-pressed", "true");
  await home.getByRole("button", { name: /Treble clef notes/ }).click();
  await expect(home.getByRole("link", { name: /View concept/ })).toHaveAttribute("href", "/tree?at=k-treble-notes");
  await page.setViewportSize({ width: 390, height: 844 });
  await home.getByLabel("Explore concepts").selectOption({ label: "Bass clef notes" });
  await expect(home.getByRole("link", { name: /View concept/ })).toHaveAttribute("href", "/tree?at=k-bass-notes");
});

test("a full drag turn goes through the back of the canopy and keeps the released orientation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const canvas = page.locator("canvas.branch-art");
  await expect(canvas).toHaveAttribute("data-yaw", "0");
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width * 0.18,
    y = box.y + box.height * 0.13;
  const yaw = async () => Number(await canvas.getAttribute("data-yaw"));
  for (let i = 1; i <= 2; i++) {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + box.width / 2, y, { steps: 10 });
    await page.mouse.up();
    await expect.poll(yaw).toBeCloseTo(Math.PI * i, 1);
    await expect(page.locator(".branch-name.lit")).toContainText(i === 1 ? "Rhythm" : "The staff");
  }
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - box.width / 8, y, { steps: 6 });
  await page.mouse.up();
  await expect.poll(yaw).toBeCloseTo(1.75 * Math.PI, 1);
  await expect(page.locator(".branch-scene")).toHaveClass(/off-axis/);
});

test("each botanical part can be styled, persisted and reset", async ({ page }) => {
  await page.goto("/");
  const open = page.getByRole("button", { name: "Customize", exact: true });
  await expect(page.locator('[data-stage="unplanted"]')).toHaveCount(13);
  await open.click();
  const panel = page.getByRole("dialog", { name: "Tree appearance" });
  const part = panel.locator("select");
  const snapshot = () => page.locator("canvas.branch-art").evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  const original = await snapshot();
  for (const key of ["branch", "leaf", "fruit", "flower"]) {
    await part.selectOption(key);
    const before = await snapshot();
    await panel.getByRole("slider").first().press("End");
    await expect(panel.getByRole("slider")).toHaveCount(key === "branch" ? 2 : 1);
    await expect.poll(async () => (await snapshot()) !== before).toBe(key === "branch");
  }
  await page.reload();
  await open.click();
  await part.selectOption("fruit");
  await expect(panel.getByRole("slider").first()).toHaveValue("1.6");
  await panel.getByText("Reset all styles").click();
  await expect.poll(async () => (await snapshot()) === original).toBe(true);
});

test("phone taps select the exact concept in front even when far branches overlap", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".growth-tip")).toHaveCount(13);
  const seen = new Set<string>();
  for (const branch of await page.locator(".branch-name").all()) {
    await branch.click();
    await expect(branch).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".branch-scene")).not.toHaveClass(/turning/);
    // Markers are buttons now; the ones on the branch in front are those tagged with its index.
    const front = await branch.getAttribute("data-branch");
    const markers = await page.locator(`.growth-tip[data-branch="${front}"]`).all();
    expect(markers.length).toBeGreaterThan(0);
    for (const node of markers) {
      const id = (await node.getAttribute("data-concept-id"))!;
      await node.click({ timeout: 2500 });
      await expect(page.locator(".branch-info select")).toHaveValue(id);
      await expect(page.locator(".branch-info a")).toHaveAttribute("href", "/tree?at=k-" + id);
      seen.add(id);
    }
  }
  expect(seen.size).toBe(13);
});
