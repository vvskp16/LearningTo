import { describe, expect, it } from "vitest";
import type { ApiConcept } from "@/lib/api/types";
import { DEMO_CATALOG } from "@/lib/tree/fixtures";
import { arcs, blockFeedback, blockOf, blocks, compare, gauge, kit, rows, showGuidance, type MapLink } from "./model";

const music = DEMO_CATALOG[0];
const EDGES: MapLink[] = [
  { from: "lines-spaces", to: "treble-notes" },
  { from: "lines-spaces", to: "bass-notes" },
  { from: "lines-spaces", to: "note-values" },
  { from: "treble-notes", to: "ledger-lines" },
  { from: "bass-notes", to: "ledger-lines" },
  { from: "treble-notes", to: "accidentals" },
  { from: "treble-notes", to: "intervals" },
  { from: "note-values", to: "rests" },
  { from: "note-values", to: "dotted-notes" },
  { from: "accidentals", to: "key-signatures" },
  { from: "rests", to: "time-signatures" },
  { from: "dotted-notes", to: "time-signatures" },
  { from: "dotted-notes", to: "ties" },
];
const plot = {
  skill: { id: music.id, title: music.title, summary: "" },
  areas: music.areas,
  concepts: music.outline.map((c) => ({ id: c.id, title: c.title })) as ApiConcept[],
};
const list = blocks(plot);
const where = blockOf(list);

const concept = (id: string, checks: number | null) =>
  ({ id, memory: checks === null ? null : { checks } }) as unknown as ApiConcept;

describe("the skill's map", () => {
  it("has the skill's areas as 3 to 5 top blocks", () => {
    expect(list.map((b) => b.title)).toEqual(["The staff", "Sharps and keys", "Rhythm"]);
    expect(list.length).toBeGreaterThanOrEqual(3);
    expect(list.length).toBeLessThanOrEqual(5);
  });

  it("keeps links between closed blocks visible and hides only links inside a closed block", () => {
    const shown = rows(list, new Set());
    expect(shown.map((r) => r.id)).toEqual(["staff", "pitch", "rhythm"]);
    const drawn = arcs(shown, EDGES, where);
    // staff -> pitch (accidentals, intervals) and staff -> rhythm (note-values); nothing else crosses.
    expect(drawn.map((a) => [shown[a.from].id, shown[a.to].id, a.links.length])).toEqual([
      ["staff", "rhythm", 1],
      ["staff", "pitch", 2],
    ]);
    expect(drawn.every((a) => a.cross)).toBe(true);
  });

  it("opens a block to its concepts and moves its links onto them", () => {
    const shown = rows(list, new Set(["staff"]));
    expect(shown.filter((r) => r.kind === "concept")).toHaveLength(4);
    const drawn = arcs(shown, EDGES, where);
    const names = drawn.map((a) => `${shown[a.from].id}>${shown[a.to].id}`);
    expect(names).toContain("lines-spaces>treble-notes");
    expect(names).toContain("treble-notes>pitch");
    expect(names).toContain("lines-spaces>rhythm");
    // Every cross-block link is still drawn somewhere.
    const crossing = EDGES.filter((l) => where.get(l.from) !== where.get(l.to)).length;
    expect(drawn.filter((a) => a.cross).reduce((n, a) => n + a.links.length, 0)).toBe(crossing);
  });
});

describe("comparing maps", () => {
  it("sorts the learner's links into matched, wrong and missing", () => {
    const mine = [{ from: "lines-spaces", to: "treble-notes" }, { from: "ledger-lines", to: "treble-notes" }];
    const { matched, wrong, missing } = compare(EDGES, mine);
    expect(matched).toEqual([mine[0]]);
    expect(wrong).toEqual([mine[1]]);
    expect(missing).toHaveLength(EDGES.length - 1);
  });

  it("gives feedback for one block's links only", () => {
    const staff = list[0].concepts;
    const fb = blockFeedback(EDGES, [{ from: "lines-spaces", to: "treble-notes" }, { from: "rests", to: "ties" }], staff);
    expect(fb.matched).toHaveLength(1);
    expect(fb.wrong).toHaveLength(0); // ties is not in this block
    expect(fb.missing.map((l) => l.to).sort()).toEqual(["bass-notes", "ledger-lines", "ledger-lines"]);
  });

  it("builds a block from its own parts plus the parts linked into it", () => {
    expect(kit(list, EDGES, "rhythm")).toEqual({
      inside: ["note-values", "rests", "dotted-notes", "time-signatures", "ties"],
      outside: ["lines-spaces"],
    });
    expect(kit(list, EDGES, "staff").outside).toEqual([]);
  });
});

describe("the gauge", () => {
  it("counts started concepts and held checks, never a percentage", () => {
    const g = gauge([concept("a", null), concept("b", 0), concept("c", 2)]);
    expect(g).toEqual({ total: 3, started: 2, held: 1 });
  });

  it("fades its guidance once a few parts are grown or linked", () => {
    expect(showGuidance([concept("a", 0)], [])).toBe(true);
    expect(showGuidance([concept("a", 0), concept("b", 0), concept("c", 0)], [])).toBe(false);
    expect(showGuidance([], EDGES.slice(0, 3))).toBe(false);
  });
});
