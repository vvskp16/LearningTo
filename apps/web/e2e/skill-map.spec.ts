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

  await section.getByRole("group", { name: "Build your links for a bed" }).getByRole("button", { name: "The staff" }).click();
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


/** Names and plants that a drawn vine passes through, in either map. */
async function crossings(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
      const found: string[] = [];
      for (const fig of document.querySelectorAll("figure")) {
        const words = [...fig.querySelectorAll<HTMLElement>("[data-bed] > button span.block, [data-plant] > span:not(.sr-only)")].map((el) => ({
          name: el.textContent || "a plant",
          r: el.getBoundingClientRect(),
        }));
        const vines = fig.querySelector("div > svg.pointer-events-none");
        for (const path of vines?.querySelectorAll<SVGPathElement>(":scope > path") ?? []) {
          const m = path.getScreenCTM();
          if (!m) continue;
          const len = path.getTotalLength();
          for (let s = 0.08; s <= 0.92; s += 0.02) {
            const p = path.getPointAtLength(len * s).matrixTransform(m);
            const hit = words.find(({ r }) => p.x > r.left + 1 && p.x < r.right - 1 && p.y > r.top + 1 && p.y < r.bottom - 1);
            if (hit) {
              found.push(hit.name);
              break;
            }
          }
        }
      }
      return found;
  });
}

// Review R1, R4, R5 (2026-12-24): no vine runs through a name or a plant, keyboard focus follows the builder,
// and links toggled but not checked survive closing the builder.
for (const width of [390, 1440]) {
  test(`at ${width}px no vine crosses a word or a plant, with every bed open`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/skills/read-sheet-music");
    const section = page.getByRole("region", { name: "Your progress" });
    await section.getByRole("button", { name: "Compare maps" }).click();
    const skillMap = section.getByRole("figure", { name: "The skill’s map" });
    for (const bed of ["The staff", "Sharps and keys", "Rhythm"]) await skillMap.getByRole("button", { name: new RegExp(`^${bed}`) }).click();
    await page.waitForTimeout(300);
    const hits = await crossings(page);
    expect(hits, `vines through: ${hits.join(", ")}`).toEqual([]);
  });
}

test("the builder takes keyboard focus, gives it back, and keeps links not checked yet", async ({ page }) => {
  await page.goto("/skills/read-sheet-music");
  const section = page.getByRole("region", { name: "Your progress" });
  await section.getByRole("button", { name: "Compare maps" }).click();
  const picker = section.getByRole("group", { name: "Build your links for a bed" });
  await picker.getByRole("button", { name: "The staff" }).click();
  await expect(section.getByRole("heading", { name: "Build your links: The staff" })).toBeFocused();
  const chip = section.getByRole("group", { name: "Treble clef notes builds on" }).getByRole("button", { name: /Lines and spaces/ });
  await chip.click();
  await section.getByRole("button", { name: "Close the builder" }).click();
  await expect(picker.getByRole("button", { name: "The staff" })).toBeFocused();
  await picker.getByRole("button", { name: "The staff" }).click();
  await expect(section.getByRole("group", { name: "Treble clef notes builds on" }).getByRole("button", { name: /Lines and spaces/ })).toHaveAttribute("aria-pressed", "true");
});

test("a learner's wrong links in Rhythm go round the plants between, not through them (review R1)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/skills/read-sheet-music");
  const section = page.getByRole("region", { name: "Your progress" });
  await section.getByRole("button", { name: "Compare maps" }).click();
  await section.getByRole("group", { name: "Build your links for a bed" }).getByRole("button", { name: "Rhythm" }).click();
  for (const [concept, on] of [["Ties", "Note values"], ["Time signatures", "Note values"], ["Note values", "Ties"]]) {
    await section.getByRole("group", { name: `${concept} builds on` }).getByRole("button", { name: on, exact: true }).click();
  }
  await section.getByRole("button", { name: "Check my links" }).click();
  await expect(section.getByRole("status")).toContainText("not in the skill’s map");
  await section.getByRole("button", { name: "Close the builder" }).click();
  await section.getByRole("figure", { name: "Your map" }).getByRole("button", { name: /^Rhythm/ }).click();
  await page.waitForTimeout(300);
  const hits = await crossings(page);
  expect(hits, `vines through: ${hits.join(", ")}`).toEqual([]);
  // No two vines lie on top of each other for more than a short stretch (review n7).
  const shared = await page.evaluate(() => {
    const fig = [...document.querySelectorAll("figure")].find((f) => f.textContent?.startsWith("Your map"))!;
    const paths = [...fig.querySelectorAll<SVGPathElement>("div > svg.pointer-events-none > path")];
    const pts = paths.map((p) => {
      const len = p.getTotalLength();
      return Array.from({ length: Math.ceil(len / 2) }, (_, i) => p.getPointAtLength(i * 2));
    });
    let worst = 0;
    for (let a = 0; a < pts.length; a++)
      for (let b = a + 1; b < pts.length; b++) {
        const near = pts[a].filter((p) => pts[b].some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 2)).length * 2;
        worst = Math.max(worst, near);
      }
    return worst;
  });
  expect(shared, `two vines share ${shared}px`).toBeLessThanOrEqual(24);
  // Picking a plant says a wrong link as the learner's, with its direction.
  await section.getByRole("figure", { name: "Your map" }).getByRole("button", { name: /^Ties/ }).click();
  await expect(section.getByText(/You said Ties builds on Note values/)).toBeVisible();
});
