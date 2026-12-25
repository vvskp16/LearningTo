import { describe, expect, it } from "vitest";
import type { ApiConcept } from "@/lib/api/types";
import { DEMO_CATALOG } from "@/lib/tree/fixtures";
import { bedLinks, bedRows, blockFeedback, blockOf, gutterVine, blocks, compare, drawnLinks, gauge, kit, showGuidance, vine, type MapLink } from "./model";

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

  it("keeps links between closed beds visible and hides only links inside a closed bed", () => {
    const drawn = drawnLinks(EDGES, where, new Set());
    // staff -> pitch (accidentals, intervals) and staff -> rhythm (note-values); nothing else crosses.
    expect(drawn.map((l) => `${l.from}>${l.to}`).sort()).toEqual([
      "lines-spaces>note-values",
      "treble-notes>accidentals",
      "treble-notes>intervals",
    ]);
  });

  it("opens a bed's own links and keeps every link between beds", () => {
    const drawn = drawnLinks(EDGES, where, new Set(["staff"]));
    const names = drawn.map((l) => `${l.from}>${l.to}`);
    expect(names).toContain("lines-spaces>treble-notes");
    expect(names).toContain("bass-notes>ledger-lines");
    expect(names).not.toContain("note-values>rests");
    const crossing = EDGES.filter((l) => where.get(l.from) !== where.get(l.to)).length;
    expect(drawn.filter((l) => where.get(l.from) !== where.get(l.to))).toHaveLength(crossing);
  });

  it("arches a vine over plants side by side and runs base to top between rows", () => {
    const a = { x: 0, y: 100, w: 40, h: 40 };
    expect(vine(a, { x: 100, y: 100, w: 40, h: 40 })).toMatch(/^M20,102 C.* 120,102$/);
    // Two halves, so a leaf sits on the joint; same ends as before.
    expect(vine(a, { x: 100, y: 300, w: 40, h: 40 })).toBe("M20,140 C20,180 45,200 70,220 C95,240 120,260 120,300");
    expect(vine({ x: 100, y: 300, w: 40, h: 40 }, a)).toMatch(/^M120,300 C.* 20,140$/);
    expect(vine(a, { x: 100, y: 300, w: 40, h: 40 }, { from: -6, to: 6 })).toMatch(/^M14,140 C.* 126,300$/);
  });

  it("goes round a plant that the vine would run through, by the row gaps and the margin (review R1)", () => {
    const top = { x: 0, y: 0, w: 70, h: 70 };
    const middle = { x: 0, y: 100, w: 70, h: 70 };
    const bottom = { x: 0, y: 200, w: 70, h: 70 };
    const d = vine(top, bottom, {}, [middle], 120);
    const pts = [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    expect(pts.some(([x]) => x === 120)).toBe(true);
    // Every corner of the route stays out of the middle plant's box.
    expect(pts.every(([x, y]) => !(x > 2 && x < 68 && y > 102 && y < 168))).toBe(true);
    // With nothing in the way it stays a soft S.
    expect(vine(top, bottom, {}, [], 120)).not.toContain("L");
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
    const rhythm = kit(list, EDGES, "rhythm");
    expect(rhythm.inside).toEqual(["note-values", "rests", "dotted-notes", "time-signatures", "ties"]);
    // The real part from another bed, and as many that don't link in, so being offered gives nothing away (R6).
    expect(rhythm.outside).toContain("lines-spaces");
    expect(rhythm.outside).toHaveLength(2);
    expect(kit(list, EDGES, "staff").outside).toHaveLength(1);
    expect(EDGES.some((e) => e.to.startsWith("treble") && kit(list, EDGES, "staff").outside.includes(e.from))).toBe(false);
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

describe("bed rows and vines between beds (review R1)", () => {
  it("puts each plant a row below what it builds on, so vines inside a bed only run down", () => {
    const links = [
      { from: "a", to: "b" },
      { from: "a", to: "c" },
      { from: "b", to: "d" },
      { from: "c", to: "d" },
      { from: "x", to: "a" },
    ];
    expect(bedRows(["a", "b", "c", "d"], links)).toEqual([["a"], ["b", "c"], ["d"]]);
    expect(bedRows(["a", "b"], [])).toEqual([["a", "b"]]);
  });

  it("survives a loop in a learner's links", () => {
    expect(bedRows(["a", "b"], [{ from: "a", to: "b" }, { from: "b", to: "a" }]).flat().sort()).toEqual(["a", "b"]);
  });

  it("groups links between beds by bed pair", () => {
    const where = new Map([["a", "one"], ["b", "one"], ["c", "two"], ["d", "two"]]);
    const pairs = bedLinks([{ from: "a", to: "c" }, { from: "b", to: "d" }, { from: "a", to: "b" }], where);
    expect(pairs).toEqual([{ from: "one", to: "two", links: [{ from: "a", to: "c" }, { from: "b", to: "d" }] }]);
  });

  it("draws a vine between beds left of both beds", () => {
    const d = gutterVine({ x: 30, y: 0, w: 300, h: 80 }, { x: 30, y: 200, w: 300, h: 80 }, 1);
    const xs = [...d.matchAll(/[ML ]?(-?[\d.]+),(-?[\d.]+)/g)].map((m) => Number(m[1]));
    expect(Math.max(...xs)).toBeLessThanOrEqual(30);
  });
});
