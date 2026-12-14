import { describe, expect, it } from "vitest";
import { buildTree, ROOT_ID } from "./catalog";
import { DEMO_CATALOG } from "./fixtures";
import { fitCamera, focusBox, foliageScale, layoutTree, separate, shrinkToward, toScreen } from "./geometry";

const tree = buildTree(DEMO_CATALOG);
const geo = layoutTree(tree);

describe("layoutTree", () => {
  it("places every node, with leaves above the trunk and the crown above the ground", () => {
    expect(geo.nodes.size).toBe(tree.nodes.size);
    for (const n of geo.nodes.values()) expect(n.y).toBeLessThan(0);
    const root = geo.nodes.get(ROOT_ID)!;
    for (const n of geo.nodes.values()) if (n.kind === "skill") expect(n.y).toBeLessThan(root.y);
  });

  it("grows the same tree from the same catalog", () => {
    expect(layoutTree(buildTree(DEMO_CATALOG)).branches).toEqual(geo.branches);
  });

  it("orders areas left to right as in the catalog and makes bigger branches thicker", () => {
    const music = geo.nodes.get("a-music")!;
    const math = geo.nodes.get("a-math")!;
    expect(music.x).toBeLessThan(math.x);
    expect(music.width).toBeGreaterThan(math.width);
  });

  it("draws one branch per non-root node and a crown of foliage", () => {
    expect(geo.branches).toHaveLength(tree.nodes.size - 1);
    expect(geo.clumps.length).toBeGreaterThan(20);
    expect(geo.roots.length).toBeGreaterThan(0);
  });
});

describe("camera", () => {
  it("frames a topic with its leaves and keeps its parent in view", () => {
    const box = focusBox(tree, geo, "t-read-sheet-music.staff");
    for (const id of ["t-read-sheet-music.staff", "k-treble-notes", "k-ledger-lines", "s-read-sheet-music"]) {
      const p = geo.nodes.get(id)!;
      expect(p.x).toBeGreaterThanOrEqual(box.x0);
      expect(p.x).toBeLessThanOrEqual(box.x1);
    }
    expect(focusBox(tree, geo, "k-treble-notes")).toEqual(box);
  });

  it("fits a box into the view and maps its centre to the middle of the screen", () => {
    const cam = fitCamera(geo.bounds, 800, 500);
    const centre = toScreen(cam, 800, 500, { x: (geo.bounds.x0 + geo.bounds.x1) / 2, y: (geo.bounds.y0 + geo.bounds.y1) / 2 });
    expect(centre).toEqual({ x: 400, y: 250 });
    const corner = toScreen(cam, 800, 500, { x: geo.bounds.x0, y: geo.bounds.y0 });
    expect(corner.x).toBeGreaterThanOrEqual(0);
    expect(corner.y).toBeGreaterThanOrEqual(0);
  });
});

describe("separate", () => {
  it("moves overlapping signs apart and keeps them in view", () => {
    const out = separate(
      [
        { id: "a", x: 100, y: 100, w: 120, h: 40 },
        { id: "b", x: 110, y: 105, w: 120, h: 40 },
        { id: "c", x: 790, y: 5, w: 120, h: 40 },
      ],
      800,
      500,
    );
    const [a, b, c] = out;
    expect(Math.abs(a.y - b.y) >= 40 || Math.abs(a.x - b.x) >= 120).toBe(true);
    expect(c.x + c.w / 2).toBeLessThanOrEqual(800);
    expect(c.y - c.h / 2).toBeGreaterThanOrEqual(0);
  });
});

describe("foliage when zoomed", () => {
  it("keeps foliage true at the whole-tree view and shrinks it, within limits, closer in", () => {
    expect(foliageScale(0.5, 0.5)).toBe(1);
    expect(foliageScale(0.3, 0.5)).toBe(1);
    expect(foliageScale(1, 0.5)).toBeCloseTo(Math.pow(0.5, 0.7));
    expect(foliageScale(50, 0.5)).toBe(0.3);
    expect(foliageScale(0, 0.5)).toBe(1);
  });

  it("pulls highlights and leaf marks toward the clump they sit on", () => {
    expect(shrinkToward({ x: 10, y: 20 }, { x: 0, y: 0 }, 0.5)).toEqual({ x: 5, y: 10 });
    expect(shrinkToward({ x: 10, y: 20 }, undefined, 0.5)).toEqual({ x: 10, y: 20 });
    for (const s of geo.speckles) expect(s.anchor).toBeDefined();
  });

  it("gives a one-concept area a smaller crown than a twelve-concept one", () => {
    const own = (id: string) => geo.clumps.filter((c) => c.owner === id && c.layer === "back").reduce((m, c) => Math.max(m, c.r), 0);
    expect(own("a-math")).toBeLessThan(own("a-music"));
  });
});
