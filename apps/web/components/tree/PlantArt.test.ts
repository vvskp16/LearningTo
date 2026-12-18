import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GROWTH_STAGES } from "@/lib/plant/lifecycle";
import { PlantArt } from "./PlantArt";
import { StageIcon } from "./StageGlyph";

const html = (props: Parameters<typeof PlantArt>[0]) => renderToStaticMarkup(createElement(PlantArt, props));

describe("PlantArt", () => {
  it("draws a distinct art for every stage and for not planted", () => {
    const kinds = [null, ...GROWTH_STAGES].map((stage) => /data-plant-art="([^"]+)"/.exec(html({ stage }))?.[1]);
    expect(kinds).toEqual(["none", ...GROWTH_STAGES]);
    expect(new Set(kinds).size).toBe(GROWTH_STAGES.length + 1);
  });

  it("uses the faded flower for a faded blossom and keeps other silhouettes", () => {
    expect(html({ stage: "blossom", faded: true })).toContain('data-plant-art="blossom-faded"');
    expect(html({ stage: "sapling", faded: true })).toContain('data-plant-art="sapling"');
  });

  it("gives every instance its own gradient ids", () => {
    const page = renderToStaticMarkup(
      createElement("div", null, createElement(PlantArt, { stage: "sapling" }), createElement(PlantArt, { stage: "sapling" })),
    );
    const ids = [...page.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    for (const [, ref] of page.matchAll(/url\(#([^)]+)\)/g)) expect(ids).toContain(ref);
  });

  it("names the art only when asked, and fades needs-first with no badge or lock", () => {
    expect(html({ stage: "seed" })).toContain('aria-hidden="true"');
    expect(html({ stage: "seed", named: true })).toContain('role="img"');
    expect(html({ stage: "seed", title: "Seed" })).toContain('aria-label="Seed"');
    const first = html({ stage: "seedling", needsFirst: true });
    expect(first).toContain("grayscale");
    expect(first).not.toContain("M50 57H63");
  });

  it("StageIcon maps a wilting health band to faded art", () => {
    const out = renderToStaticMarkup(createElement(StageIcon, { stage: "blossom", health: "wilting" }));
    expect(out).toContain('data-plant-art="blossom-faded"');
  });
});
