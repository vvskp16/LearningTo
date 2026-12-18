import { describe, expect, it } from "vitest";
import { buildTree, ROOT_ID } from "@/lib/tree/catalog";
import { DEMO_CATALOG } from "@/lib/tree/fixtures";
import type { LeafStatus } from "@/lib/tree/leaf";
import { dot3, inCoast, islandRadius, makeIsland, plantSpots } from "./geometry";
import { buildPlanet, exampleGarden, islandNodes, kindOf, viewFor } from "./model";

const tree = buildTree(DEMO_CATALOG);
const leaf = (stage: LeafStatus["stage"], health: LeafStatus["health"] = "lush", due = false): LeafStatus => ({
  stage,
  health,
  label: stage ? `${stage} label` : "Not planted",
  earned: "",
  due,
  checkLine: null,
  state: null,
});

describe("islands", () => {
  it("makes one island for each group that holds concepts, in catalog order", () => {
    expect(islandNodes(tree).map((n) => n.id)).toEqual([
      "t-read-sheet-music.staff",
      "t-read-sheet-music.pitch",
      "t-read-sheet-music.rhythm",
      "s-mental-addition",
    ]);
  });

  it("turns a learner's stages into plants and island progress", () => {
    const leaves = new Map<string, LeafStatus>([
      ["lines-spaces", leaf("ripe-fruit")],
      ["treble-notes", leaf("blossom", "wilting", true)],
    ]);
    const planet = buildPlanet(tree, leaves, new Map([["bass-notes", "Needs Treble clef notes first"]]));
    const staff = planet.byId.get("t-read-sheet-music.staff")!;
    expect(staff.plants.map((p) => [p.stage, p.kind, p.wilted])).toEqual([
      [7, "ripe", false],
      [5, "wilt", true],
      [0, "none", false],
      [0, "none", false],
    ]);
    expect(staff.plants[2].line).toBe("Needs Treble clef notes first");
    expect(staff.progress).toBeCloseTo(12 / 28);
    expect(staff.due).toBe(1);
    expect(staff.skillTitle).toBe("Read sheet music");
    expect(planet.byId.get("s-mental-addition")!.skillTitle).toBe("");
    expect(planet.islandOf.get("k-treble-notes")).toBe("t-read-sheet-music.staff");
  });

  it("maps a selection to what the planet shows", () => {
    const planet = buildPlanet(tree, new Map(), new Map());
    expect(viewFor(tree, planet, ROOT_ID)).toEqual({ mode: "overview", islands: [] });
    expect(viewFor(tree, planet, "a-music")).toEqual({
      mode: "overview",
      islands: ["t-read-sheet-music.staff", "t-read-sheet-music.pitch", "t-read-sheet-music.rhythm"],
    });
    expect(viewFor(tree, planet, "t-read-sheet-music.rhythm")).toEqual({ mode: "island", island: "t-read-sheet-music.rhythm", plant: null });
    expect(viewFor(tree, planet, "k-ties")).toEqual({ mode: "island", island: "t-read-sheet-music.rhythm", plant: "k-ties" });
    expect(viewFor(tree, planet, "s-mental-addition")).toEqual({ mode: "island", island: "s-mental-addition", plant: null });
  });

  it("names each kind of plant", () => {
    expect([0, 1, 3, 5, 6, 7].map((s) => kindOf(s as 0, false))).toEqual(["none", "seed", "grow", "bloom", "green", "ripe"]);
    expect(kindOf(6, true)).toBe("wilt");
  });
});

describe("example garden", () => {
  it("shows a learner with nothing planted every stage, while keeping progress and checks real", () => {
    const empty = buildPlanet(tree, new Map(), new Map());
    const ex = exampleGarden(empty);
    expect(ex.example).toBe(true);
    const stages = new Set(ex.islands.flatMap((i) => i.plants.map((p) => p.stage)));
    expect(stages.has(0)).toBe(false);
    expect(stages.has(1)).toBe(true);
    expect(stages.has(7)).toBe(true);
    for (const i of ex.islands) {
      expect(i.progress).toBe(0);
      expect(i.due).toBe(0);
      expect(i.plants.every((p) => p.example && !p.due && !p.wilted)).toBe(true);
      expect(ex.byId.get(i.id)).toBe(i);
    }
    // Neighbouring islands do not start at the same stage.
    expect(ex.islands[0].plants[0].stage).not.toBe(ex.islands[1].plants[0].stage);
  });

  it("ends with the first real seed", () => {
    const one = buildPlanet(tree, new Map([["lines-spaces", leaf("seed")]]), new Map());
    const ex = exampleGarden(one);
    expect(ex).toBe(one);
    expect(ex.example).toBeUndefined();
  });
});

describe("geometry", () => {
  it("gives the same island for the same id every time", () => {
    const a = makeIsland("t-x", 2, 12, 5);
    const b = makeIsland("t-x", 2, 12, 5);
    expect(Array.from(a.U)).toEqual(Array.from(b.U));
    expect(a.trees).toEqual(b.trees);
  });

  it("keeps islands apart on a planet of twelve, and on one of forty", () => {
    for (const n of [12, 40]) {
      const isl = Array.from({ length: n }, (_, i) => makeIsland(`i${i}`, i, n, 5));
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          const gap = Math.acos(Math.min(1, dot3(isl[i].c, isl[j].c)));
          expect(gap).toBeGreaterThan(isl[i].rx + isl[j].rx * 0.6);
        }
    }
  });

  it("puts every plant on its island and keeps rocks and grass off the plants", () => {
    for (const k of [1, 3, 6, 12]) {
      const I = makeIsland(`k${k}`, 0, 8, k);
      expect(I.spots).toHaveLength(k);
      for (const [u, v] of I.spots) expect(inCoast(I, u, v, 0.9)).toBe(true);
      for (const d of I.deco) for (const [u, v] of I.spots) expect(Math.abs(u - d.u) >= 0.3 * I.rx || Math.abs(v - d.v) >= 0.46 * I.ry).toBe(true);
    }
  });

  it("shrinks islands as the planet holds more of them", () => {
    expect(islandRadius(5, 40)).toBeLessThan(islandRadius(5, 12));
    expect(plantSpots(9, 1, 1).map((p) => p[1])).toEqual([-0.38, 0.04, 0.42, -0.38, 0.04, 0.42, -0.38, 0.04, 0.42]);
  });
});
