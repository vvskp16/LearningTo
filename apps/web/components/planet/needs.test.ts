import { describe, expect, it } from "vitest";
import { needOf } from "./PlanetScene";
import type { PlanetPlant } from "@/lib/planet/model";

const plant = (over: Partial<PlanetPlant>): PlanetPlant =>
  ({ id: "k-x", title: "X", stage: 3, wilted: false, due: false, kind: "concept", line: "", ...over }) as PlanetPlant;

describe("what a plant asks for", () => {
  it("asks to be planted when the skill has not been started", () => {
    expect(needOf(plant({ stage: 0 }))).toBe("plant");
  });
  it("asks for water when a check is due or it has wilted, even when ripe", () => {
    expect(needOf(plant({ due: true }))).toBe("water");
    expect(needOf(plant({ wilted: true, stage: 7 }))).toBe("water");
  });
  it("asks to grow while it is still growing, and for nothing once ripe", () => {
    expect(needOf(plant({ stage: 4 }))).toBe("grow");
    expect(needOf(plant({ stage: 7 }))).toBeNull();
  });
});
