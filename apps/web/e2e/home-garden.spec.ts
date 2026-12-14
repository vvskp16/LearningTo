import { chromium, expect, test } from "@playwright/test";

test("the homepage tree remains browsable with WebGL disabled", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const tree = page.getByRole("region", { name: "Your skill tree" });
  await expect(tree.locator('[data-renderer="2d"]')).toBeVisible();
  const music = tree.getByRole("button", { name: /Music.*12 concepts/ });
  await music.focus();
  await page.keyboard.press("Enter");
  await expect(tree.getByRole("heading", { name: "Music", exact: true })).toBeFocused();
  await tree.getByRole("button", { name: /^Read sheet music/ }).click();
  await tree.getByRole("button", { name: /^The staff/ }).click();
  await tree.getByRole("button", { name: /^Treble clef notes/ }).click();
  await expect(tree.getByRole("heading", { name: "Treble clef notes" })).toBeFocused();
  await expect(tree.getByRole("link", { name: "Open concept" })).toHaveAttribute("href", "/tree?at=k-treble-notes");
});

test("the 3D garden rotates and keeps an authoring palette on reload", async ({ baseURL }) => {
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({ baseURL, viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/?tree-style=1");
    const tree = page.getByRole("region", { name: "Your skill tree" });
    const canvas = tree.locator('[data-renderer="3d"] canvas');
    await expect(canvas).toBeVisible();
    const before = await canvas.screenshot();
    await tree.getByRole("button", { name: "Rotate tree right" }).click();
    await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
    await tree.getByRole("button", { name: /^Math.*1 concept/ }).click();
    await expect(tree.getByRole("heading", { name: "Math", exact: true })).toBeFocused();
    await tree.getByText("Tree appearance preview", { exact: true }).click();
    const leaf = tree.getByRole("group", { name: "leaf", exact: true });
    await leaf.getByLabel("Color").fill("#68bb92");
    await leaf.getByLabel("Scale").fill("1.25");
    await tree.getByRole("button", { name: "Apply appearance" }).click();
    await page.reload();
    await expect(canvas).toBeVisible();
    await tree.getByText("Tree appearance preview", { exact: true }).click();
    await expect(leaf.getByLabel("Color")).toHaveValue("#68bb92");
    await expect(leaf.getByLabel("Scale")).toHaveValue("1.25");
    expect(errors).toEqual([]);
  } finally {
    await browser.close();
  }
});
