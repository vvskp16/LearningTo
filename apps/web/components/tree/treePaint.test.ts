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

  it("grows a full canopy without becoming heavy: several leaves per bough, a bounded total", () => {
    const p = paintTree(tree, geo);
    // Sparser than the first dense canopy, on purpose: the target leaves dark ground around every name.
    expect(p.leaves.length / tree.nodes.size).toBeGreaterThan(5);
    expect(p.leaves.length / tree.nodes.size).toBeLessThan(40);
    // Some leaves cross in front of the wood, most stay behind it.
    const front = p.leaves.filter((l) => l.front).length;
    expect(front).toBeGreaterThan(0);
    expect(front).toBeLessThan(p.leaves.length / 2);
  });

  it("lights a path from the trunk to a concept, and none for the root", () => {
    expect(chainPath(tree, geo, tree.rootId)).toBeNull();
    const d = chainPath(tree, geo, "k-treble-notes")!;
    expect(d.startsWith("M 0 8")).toBe(true);
    expect(d.match(/Q/g)!.length).toBe(5);
  });
});
