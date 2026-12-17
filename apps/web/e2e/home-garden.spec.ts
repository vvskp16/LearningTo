import { chromium, expect, test } from "@playwright/test";

// Today's hero tree is drawn on a 2D canvas, with its branches and concept markers as real buttons above it.
// The lower "Your skill tree" card (components/tree/HomeGarden.tsx) is a WebGL scene with a 2D fallback.

test("the homepage tree remains browsable with WebGL disabled", async ({ baseURL }) => {
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    args: ["--disable-webgl", "--disable-3d-apis", "--disable-gpu"],
  });
  try {
    const page = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/");
    // WebGL really is unavailable here, and the tree still draws.
    expect(await page.evaluate(() => {
      const probe = document.createElement("canvas");
      return !!(probe.getContext("webgl2") || probe.getContext("webgl"));
    })).toBe(false);
    const home = page.locator(".th-home");
    await expect(home.locator("canvas.branch-art")).toBeVisible();

    // Keyboard: a branch is chosen with Enter and the info card names it.
    const branch = home.getByRole("button", { name: /The staff/ });
    await branch.focus();
    await page.keyboard.press("Enter");
    await expect(branch).toHaveAttribute("aria-pressed", "true");
    await expect(home.locator(".branch-scene")).not.toHaveClass(/turning/);
    await expect(home.getByRole("heading", { level: 2, name: "The staff", exact: true })).toBeVisible();

    // Then a concept marker, which names its stage and opens a real concept.
    const marker = home.getByRole("button", { name: /^Treble clef notes, / });
    await marker.focus();
    await page.keyboard.press("Enter");
    await expect(marker).toHaveAttribute("aria-pressed", "true");
    await expect(home.getByRole("heading", { level: 2, name: "Treble clef notes", exact: true })).toBeVisible();
    await expect(home.getByRole("link", { name: "View concept" })).toHaveAttribute("href", "/tree?at=k-treble-notes");
    expect(errors).toEqual([]);
  } finally {
    await browser.close();
  }
});

test("the tree rotates and keeps its Customize settings on reload", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  const home = page.locator(".th-home");
  const canvas = home.locator("canvas.branch-art");
  await expect(canvas).toBeVisible();
  const lit = home.locator(".branch-name.lit");
  const first = await lit.innerText();
  const yaw = await canvas.getAttribute("data-yaw");
  await home.getByRole("button", { name: "Rotate to the next branch" }).click();
  await expect.poll(() => canvas.getAttribute("data-yaw")).not.toBe(yaw);
  await expect.poll(() => lit.innerText()).not.toBe(first);

  // Choosing a branch names it in the info card.
  const music = home.getByRole("button", { name: /Sharps and keys/ });
  await music.click();
  await expect(music).toHaveAttribute("aria-pressed", "true");
  await expect(home.getByRole("heading", { level: 2, name: "Sharps and keys", exact: true })).toBeVisible();

  // Customize: branch colour and thickness, and leaf size, survive a reload.
  const open = home.getByRole("button", { name: "Customize", exact: true });
  await open.click();
  const panel = page.getByRole("dialog", { name: "Tree appearance" });
  await panel.getByLabel("Color").fill("#68bb92");
  await panel.getByLabel("Thickness").fill("1.25");
  await panel.getByLabel("Tree part").selectOption("leaf");
  await panel.getByLabel("Size").fill("1.25");
  await expect(panel.getByLabel("Color")).toHaveCount(0);
  await page.reload();
  await expect(canvas).toBeVisible();
  await open.click();
  await expect(panel.getByLabel("Color")).toHaveValue("#68bb92");
  await expect(panel.getByLabel("Thickness")).toHaveValue("1.25");
  await panel.getByLabel("Tree part").selectOption("leaf");
  await expect(panel.getByLabel("Size")).toHaveValue("1.25");
  expect(errors).toEqual([]);
});
