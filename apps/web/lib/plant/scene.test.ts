import { describe, expect, it } from "vitest";
import { plantScene, type PlantScene } from "./scene";

const steps = Array.from({ length: 601 }, (_, i) => i / 100);
const template = (d: string) => d.replace(/-?\d*\.?\d+(?:e[-+]?\d+)?/g, "#");
const partsOf = (s: PlantScene) => [
  ...s.limbs.map((p) => ["limb:" + p.id, p.d] as const),
  ...s.leaves.flatMap((p) => [["leaf:" + p.id, p.d] as const, ["lit:" + p.id, p.lit] as const]),
  ...s.blooms.map((p) => ["bloom:" + p.id, p.petals] as const),
  ...s.fruits.map((p) => ["fruit:" + p.id, p.body] as const),
];

describe("plantScene", () => {
  it("is deterministic for the same input", () => {
    expect(plantScene({ growth: 3.37, health: 1, variant: 12 })).toEqual(plantScene({ growth: 3.37, health: 1, variant: 12 }));
  });

  it("keeps one path shape per part for its whole life, so growth can be tweened", () => {
    for (const variant of [1, 7, 42]) {
      const seen = new Map<string, string>();
      for (const g of steps) {
        for (const [id, d] of partsOf(plantScene({ growth: g, health: 0, variant }))) {
          const t = template(d);
          expect(seen.get(id) ?? t, `${id} at ${g}`).toBe(t);
          seen.set(id, t);
        }
      }
    }
  });

  it("keeps the named stages quiet: nothing falling or half-open on a stage", () => {
    for (let stage = 0; stage <= 6; stage++) {
      const s = plantScene({ growth: stage, health: 0, variant: 3 });
      for (const l of s.leaves) {
        expect(l.op, `leaf ${l.id} at stage ${stage}`).toBe(1);
        expect(l.parent, `leaf ${l.id} at stage ${stage}`).not.toBeNull();
      }
      for (const b of s.blooms) expect([0, 1], `bloom ${b.id} at stage ${stage}`).toContain(b.petalOp);
    }
  });

  it("grows taller without ever shrinking", () => {
    let last = 0;
    for (const g of steps) {
      const { height } = plantScene({ growth: g, health: 0 });
      expect(height).toBeGreaterThanOrEqual(last);
      last = height;
    }
  });

  it("matches what each stage promises", () => {
    const at = (growth: number) => plantScene({ growth, health: 0, variant: 5 });
    expect(at(0).limbs).toHaveLength(0);
    expect(at(0).ground.seedOp).toBe(1);
    expect(at(1).leaves.length).toBeGreaterThan(0);
    expect(at(3).limbs.length).toBeGreaterThan(1);
    expect(at(4).blooms.some((b) => b.petalOp === 1)).toBe(true);
    expect(at(5).fruits.length).toBeGreaterThan(0);
    expect(at(6).fruits.every((f) => parseInt(f.fill.slice(1, 3), 16) > 180)).toBe(true);
  });

  it("thins leaves as health falls and leaves only winter buds when dormant", () => {
    const leaves = [0, 1, 2, 3, 4].map((health) => plantScene({ growth: 5, health }).leaves.length);
    expect(leaves[1]).toBe(leaves[0]);
    expect(leaves[2]).toBeLessThan(leaves[1]);
    expect(leaves[3]).toBeLessThan(leaves[2]);
    const dormant = plantScene({ growth: 5, health: 4 });
    expect(dormant.leaves).toHaveLength(0);
    expect(dormant.fruits).toHaveLength(0);
    expect(dormant.buds.length).toBeGreaterThan(0);
  });

  it("uses each look's own colours", () => {
    const day = plantScene({ growth: 4, health: 0, look: "journal" });
    const night = plantScene({ growth: 4, health: 0, look: "glasshouse" });
    expect(day.night).toBe(false);
    expect(night.night).toBe(true);
    expect(night.c.soil).not.toBe(day.c.soil);
    expect(night.c.glowOp).toBeGreaterThan(0);
    expect(day.c.glowOp).toBe(0);
  });
});
