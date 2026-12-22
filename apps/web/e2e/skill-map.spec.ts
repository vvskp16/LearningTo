import { expect, test } from "@playwright/test";

// The skill page's map (docs/design/design-system.md, "Agreed product decisions (2026-12-22)"): a gauge by
// default, two maps on a tap that open blocks to concepts, and guided building checked against the skill's map.

test("the map opens from the gauge, layers open on click, and built links are checked", async ({ page }) => {
  await page.goto("/skills/read-sheet-music");
  const section = page.getByRole("region", { name: "Your progress" });
  await expect(section.getByText("Nothing started yet. Each segment below is one concept.")).toBeVisible();
  await expect(section.getByRole("figure")).toHaveCount(0);

  await section.getByRole("button", { name: "Compare maps" }).click();
  const skillMap = section.getByRole("figure", { name: "The skill’s map" });
  const mine = section.getByRole("figure", { name: "Your map" });
  await expect(skillMap.getByRole("button", { expanded: false })).toHaveCount(3);
  await skillMap.getByRole("button", { name: /^The staff/ }).click();
  await expect(skillMap.getByText("Treble clef notes", { exact: true })).toBeVisible();
  await expect(mine.getByRole("button", { name: /^The staff/ })).toHaveAttribute("aria-expanded", "true");

  await section.getByRole("group", { name: "Build your links for a block" }).getByRole("button", { name: "The staff" }).click();
  const builder = section.getByRole("region", { name: "Build your links: The staff" });
  // The answers are hidden while building: the skill's map and the page's "Builds on" lines.
  await expect(skillMap).toHaveCount(0);
  await expect(page.getByText("Builds on Lines and spaces")).toHaveCount(0);
  await builder.getByRole("group", { name: "Treble clef notes builds on" }).getByRole("button", { name: /Lines and spaces/ }).click();
  await builder.getByRole("button", { name: "Check my links" }).click();
  await expect(builder.getByRole("status")).toHaveText(/^1 link matches, 0 not in the skill’s map, 3 missing\./);
  await builder.getByRole("button", { name: "Close the builder" }).click();
  await expect(skillMap).toBeVisible();
  // A tap on a concept says its links in words under the map.
  await mine.getByRole("button", { name: /^Treble clef notes/ }).click();
  await expect(mine.getByText(/^Treble clef notes builds on Lines and spaces\./)).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Compare maps" }).click();
  await expect(page.getByRole("figure", { name: "Your map" }).getByText("Treble clef notes builds on Lines and spaces")).toBeAttached();
});
