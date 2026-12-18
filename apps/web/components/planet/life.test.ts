import { describe, expect, it } from "vitest";
import type { PlanetPlant } from "@/lib/planet/model";
import { GUST_EVERY, SHIVER_FOR, hasNews, newsSince, pencilCopy, readSeen, shiver, snapshot, windLean } from "./life";

const plant = (id: string, stage: number, due = false): PlanetPlant =>
  ({ id, title: id, stage, wilted: false, due, kind: "grow", line: "" }) as PlanetPlant;

describe("wind", () => {
  it("stays gentle, and a gust leans plants further than the breeze alone", () => {
    let calm = 0;
    let most = 0;
    for (let t = 0; t < GUST_EVERY * 3; t += 0.05) {
      const a = Math.abs(windLean(t, 0));
      most = Math.max(most, a);
      const f = t / GUST_EVERY - Math.floor(t / GUST_EVERY);
      if (f > 0.3) calm = Math.max(calm, a);
    }
    expect(most).toBeLessThan(6);
    expect(calm).toBeLessThan(1.5);
    expect(most).toBeGreaterThan(calm + 1.5);
  });

  it("reaches the east side of an island after the west side", () => {
    const peak = (x: number) => {
      let best = 0;
      let at = 0;
      for (let t = 0; t < GUST_EVERY; t += 0.01) {
        const p = t / GUST_EVERY - x * 0.12;
        const f = p - Math.floor(p);
        const g = f < 0.25 ? Math.sin((f / 0.25) * Math.PI) ** 2 : 0;
        if (g > best) [best, at] = [g, t];
      }
      return at;
    };
    expect(peak(1)).toBeGreaterThan(peak(-1));
  });
});

describe("shiver", () => {
  it("shakes only for a moment after the pointer arrives", () => {
    expect(shiver(-0.1)).toBe(0);
    expect(shiver(SHIVER_FOR + 0.01)).toBe(0);
    expect(Math.abs(shiver(0.04))).toBeGreaterThan(1);
  });
});

describe("pencil copy", () => {
  it("gives every shape a unit path length so its stroke can be drawn in", () => {
    const out = pencilCopy('<g><path d="M0,0L1,1"/><circle r="2"/><ellipse rx="1" ry="1"/></g>');
    expect(out.match(/pathLength="1"/g)).toHaveLength(3);
    expect(out).toContain("<g>");
  });
});

describe("news since the last visit", () => {
  it("has no news on a first visit", () => {
    expect(hasNews(newsSince(null, [plant("a", 3)]))).toBe(false);
  });

  it("finds plants that grew, ripened or newly want water, and nothing else", () => {
    const seen = snapshot([plant("a", 2), plant("b", 6), plant("c", 4, true), plant("d", 4)], 1);
    const n = newsSince(seen, [plant("a", 3), plant("b", 7), plant("c", 4, true), plant("d", 4, true), plant("e", 1)]);
    expect(n.grew).toEqual(["a", "e"]);
    expect(n.ripened).toEqual(["b"]);
    expect(n.water).toEqual(["d"]);
  });

  it("survives a saved value that is not a snapshot", () => {
    expect(readSeen("not json")).toBeNull();
    expect(readSeen('{"x":1}')).toBeNull();
    expect(readSeen(JSON.stringify(snapshot([plant("a", 1)], 5)))?.plants.a).toEqual([1, 0]);
  });
});
