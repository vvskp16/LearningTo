import { describe, expect, it } from "vitest";
import { gardenPlantArt, gardenPlantHeight, growthOf, sizeOf } from "./gardenArt";
import type { StageIndex } from "@/lib/planet/model";

describe("garden plants on the islands", () => {
  it("maps planet stages onto the garden's growth stages", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((s) => growthOf(s as StageIndex))).toEqual([0, 0, 1, 2, 3, 4, 5, 6]);
  });

  it("grows from a small plant into a larger tree", () => {
    const h = [1, 3, 4, 5, 6, 7].map((s) => gardenPlantHeight({ stage: s as StageIndex, id: "x" }));
    for (let i = 1; i < h.length; i++) expect(h[i]).toBeGreaterThan(h[i - 1]);
    expect(h[h.length - 1]).toBeGreaterThan(h[2] * 1.8);
    expect(sizeOf(6)).toBeGreaterThan(sizeOf(2));
  });

  it("draws flowers on a blossom and red fruit on a ripe tree, larger than on the garden page", () => {
    const bloom = gardenPlantArt({ stage: 5, wilted: false, id: "x" });
    const ripe = gardenPlantArt({ stage: 7, wilted: false, id: "x" });
    expect(bloom).toMatch(/scale\(1\.7\)/);
    expect(ripe).toMatch(/scale\(1\.75\)/);
    expect(gardenPlantArt({ stage: 2, wilted: false, id: "x" })).not.toMatch(/scale\(1\.75\)/);
  });

  it("grows only apples: green while they set, red once the tree is ripe", () => {
    const green = gardenPlantArt({ stage: 6, wilted: false, id: "x" });
    const ripe = gardenPlantArt({ stage: 7, wilted: false, id: "x" });
    expect(ripe).toContain('fill="#d0302b"');
    expect(green).not.toContain('fill="#d0302b"');
  });

  it("shows an unplanted skill as an empty raked plot, with nothing growing in it", () => {
    const plot = gardenPlantArt({ stage: 0, wilted: false, id: "x" });
    expect(plot).toBe(gardenPlantArt({ stage: 0, wilted: false, id: "y" }));
    expect(plot).not.toBe(gardenPlantArt({ stage: 1, wilted: false, id: "x" }));
    expect(gardenPlantHeight({ stage: 0 })).toBeLessThan(gardenPlantHeight({ stage: 1 }));
  });

  it("is the same drawing for the same concept every time", () => {
    expect(gardenPlantArt({ stage: 6, wilted: true, id: "a" })).toBe(gardenPlantArt({ stage: 6, wilted: true, id: "a" }));
  });
});
