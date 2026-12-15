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
