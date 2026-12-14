import { describe, expect, it } from "vitest";
import { buildTree, countLine, countParts, countsUnder, isWithin, pathTo, ROOT_ID, searchTree } from "./catalog";
import { DEMO_CATALOG } from "./fixtures";

const tree = buildTree(DEMO_CATALOG);
const titles = (ids: string[]) => ids.map((id) => tree.nodes.get(id)!.title);

describe("buildTree", () => {
  it("maps domains to areas, skills to subareas, named parts to topics and concepts to leaves", () => {
    expect(titles(tree.nodes.get(ROOT_ID)!.childIds)).toEqual(["Music", "Math"]);
    expect(titles(tree.nodes.get("a-music")!.childIds)).toEqual(["Read sheet music"]);
    expect(titles(tree.nodes.get("s-read-sheet-music")!.childIds)).toEqual(["The staff", "Sharps and keys", "Rhythm"]);
    expect(titles(tree.nodes.get("t-read-sheet-music.staff")!.childIds)).toEqual([
      "Lines and spaces",
      "Treble clef notes",
      "Bass clef notes",
      "Ledger lines",
    ]);
  });

  it("hangs skills straight from a subarea that has no named topics", () => {
    expect(tree.nodes.get("s-mental-addition")!.childIds).toEqual(["k-add-two-digit-numbers"]);
    expect(tree.byConcept.get("add-two-digit-numbers")).toBe("k-add-two-digit-numbers");
  });

  it("places each of the 13 concepts exactly once", () => {
    const leaves = [...tree.nodes.values()].filter((n) => n.kind === "skill");
    expect(leaves).toHaveLength(13);
    expect(tree.nodes.get(ROOT_ID)!.leaves).toBe(13);
  });
});

describe("counts", () => {
  it("counts groups by type and distinct skills underneath", () => {
    expect(countsUnder(tree, ROOT_ID)).toEqual({ areas: 2, subareas: 2, topics: 3, skills: 13 });
    expect(countParts(tree, "a-music")).toEqual(["1 skill", "3 topics", "12 concepts"]);
    expect(countLine(tree, "s-read-sheet-music")).toBe("3 topics · 12 concepts");
    expect(countLine(tree, "a-math")).toBe("1 skill · 1 concept");
    expect(countLine(tree, "t-read-sheet-music.rhythm")).toBe("5 concepts");
  });
});

describe("paths", () => {
  it("runs from the root to the node", () => {
    expect(pathTo(tree, "k-treble-notes").map((n) => n.title)).toEqual([
      "All skills",
      "Music",
      "Read sheet music",
      "The staff",
      "Treble clef notes",
    ]);
    expect(isWithin(tree, "k-treble-notes", "a-music")).toBe(true);
    expect(isWithin(tree, "k-treble-notes", "a-math")).toBe(false);
  });
});

describe("searchTree", () => {
  it("finds skills and topics by any word, with the path that says where they are", () => {
    const hits = searchTree(tree, "clef");
    expect(hits.map((h) => h.node.title)).toEqual(["Treble clef notes", "Bass clef notes"]);
    expect(hits[0].path).toBe("Music › Read sheet music › The staff");
    expect(hits[0].node.kind).toBe("skill");
  });

  it("ranks an exact title above a prefix, and a prefix above a word inside", () => {
    const hits = searchTree(tree, "rhythm");
    expect(hits[0].node.title).toBe("Rhythm");
    expect(hits[0].node.kind).toBe("topic");
    expect(searchTree(tree, "note")[0].node.title).toBe("Note values");
  });

  it("matches groups across all four levels and ignores case and punctuation", () => {
    expect(searchTree(tree, "MUSIC")[0].node.id).toBe("a-music");
    expect(searchTree(tree, "two digit")[0].node.id).toBe("k-add-two-digit-numbers");
    expect(searchTree(tree, "sharps flats")[0].node.id).toBe("k-accidentals");
  });

  it("returns nothing for an empty or unmatched query", () => {
    expect(searchTree(tree, "   ")).toEqual([]);
    expect(searchTree(tree, "xylophone")).toEqual([]);
  });
});
