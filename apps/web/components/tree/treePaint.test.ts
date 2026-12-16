import { describe, expect, it } from "vitest";
import { buildTree } from "@/lib/tree/catalog";
import { DEMO_CATALOG } from "@/lib/tree/fixtures";
import { layoutTree } from "@/lib/tree/geometry";
import { chainPath, paintTree } from "./treePaint";

const tree = buildTree(DEMO_CATALOG);
const geo = layoutTree(tree);

describe("paintTree", () => {
  it("paints one bough per non-root node and always the same leaves", () => {
    const a = paintTree(tree, geo);
    expect(a.boughs).toHaveLength(tree.nodes.size - 1);
    expect(paintTree(tree, geo).leaves).toEqual(a.leaves);
  });

  it("keeps leaves sparse: a few per bough, not a canopy", () => {
    const p = paintTree(tree, geo);
    expect(p.leaves.length).toBeGreaterThan(40);
    expect(p.leaves.length / tree.nodes.size).toBeLessThan(14);
  });

  it("lights a path from the trunk to a concept, and none for the root", () => {
    expect(chainPath(tree, geo, tree.rootId)).toBeNull();
    const d = chainPath(tree, geo, "k-treble-notes")!;
    expect(d.startsWith("M 0 8")).toBe(true);
    expect(d.match(/Q/g)!.length).toBe(5);
  });
});
