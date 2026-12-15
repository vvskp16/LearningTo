import { expect, test } from "@playwright/test";

test("focusing a moving branch keeps it selected and opens a real concept", async ({ page }) => {
  await page.goto("/");
  const home = page.getByRole("region", { name: "Interactive skill tree" });
  const music = home.getByRole("button", { name: /Rhythm & Music/ });
  await music.hover();
  await expect(music).toHaveAttribute("aria-pressed", "true");
  // Wait for the replacement label to reach the pointer and outlast the hover delay.
  await page.waitForTimeout(1100);
  await expect(music).toHaveAttribute("aria-pressed", "true");
  await home.getByRole("button", { name: "Treble clef notes" }).click();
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
    await expect(page.locator(".branch-name.lit")).toContainText(i === 1 ? "Rhythm & Music" : "C++");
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
  await open.click();
  const panel = page.getByRole("dialog", { name: "Tree appearance" });
  const part = panel.locator("select");
  const snapshot = () => page.locator("canvas.branch-art").evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  const original = await snapshot();
  for (const key of ["branch", "leaf", "fruit", "flower"]) {
    await part.selectOption(key);
    const before = await snapshot();
    await panel.getByRole("slider").first().press("End");
    await expect.poll(async () => (await snapshot()) !== before).toBe(true);
  }
  await page.reload();
  await open.click();
  await part.selectOption("fruit");
  await expect(panel.getByRole("slider").first()).toHaveValue("1.6");
  await panel.getByText("Reset all styles").click();
  await expect.poll(async () => (await snapshot()) === original).toBe(true);
});
