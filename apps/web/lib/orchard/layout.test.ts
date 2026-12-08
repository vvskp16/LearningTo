import { describe, expect, it } from "vitest";
import type { ApiArea, ApiConcept } from "@/lib/api/types";
import { areaColumns, CELL_H, CELL_W, columnCount, layoutEstate, type Rect } from "./layout";

// The pilot skill's shape: [id, col, row, prerequisites].
const SHEET: [string, number, number, string[]][] = [
  ["lines-spaces", 0, 2, []],
  ["treble-notes", 1, 0, ["lines-spaces"]],
  ["bass-notes", 1, 1, ["lines-spaces"]],
  ["note-values", 1, 3, ["lines-spaces"]],
  ["ledger-lines", 2, 1, ["treble-notes", "bass-notes"]],
  ["accidentals", 2, 2, ["treble-notes"]],
  ["intervals", 2, 0, ["treble-notes"]],
  ["rests", 2, 3, ["note-values"]],
  ["dotted-notes", 2, 4, ["note-values"]],
  ["key-signatures", 3, 2, ["accidentals"]],
  ["time-signatures", 3, 3, ["rests", "dotted-notes"]],
  ["ties", 3, 4, ["dotted-notes"]],
];
const concepts = SHEET.map(([id, col, row, prerequisites]) => ({ id, title: id, col, row, prerequisites }) as unknown as ApiConcept);
const edges = SHEET.flatMap(([id, , , pre]) => pre.map((from) => ({ from, to: id })));
const areas: ApiArea[] = [
  { id: "staff", title: "The staff", summary: "", concepts: ["lines-spaces", "treble-notes", "bass-notes", "ledger-lines"] },
  { id: "pitch", title: "Sharps and keys", summary: "", concepts: ["accidentals", "intervals", "key-signatures"] },
  { id: "rhythm", title: "Rhythm", summary: "", concepts: ["note-values", "rests", "dotted-notes", "time-signatures", "ties"] },
];

const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("layoutEstate", () => {
  const estate = layoutEstate(areas, concepts, edges);

  it("places every concept exactly once, inside its own area", () => {
    const placed = estate.areas.flatMap((a) => a.plants.map((p) => p.conceptId));
    expect(placed.sort()).toEqual(concepts.map((c) => c.id).sort());
    for (const a of estate.areas) {
      for (const p of a.plants) {
        expect(p.x).toBeGreaterThanOrEqual(a.x);
        expect(p.x + CELL_W).toBeLessThanOrEqual(a.x + a.w + 1);
        expect(p.y + CELL_H).toBeLessThanOrEqual(a.y + a.h + 10);
      }
    }
  });

  it("never overlaps areas or plants", () => {
    const rects = estate.areas;
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) expect(overlaps(rects[i], rects[j])).toBe(false);
    const cells = estate.areas.flatMap((a) => a.plants.map((p) => ({ x: p.x, y: p.y, w: CELL_W - 10, h: CELL_H - 10 })));
    for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) expect(overlaps(cells[i], cells[j])).toBe(false);
  });

  it("puts the area that needs nothing first, and stays roughly square", () => {
    expect(estate.areas[0].id).toBe("staff");
    expect(estate.areas[0].x).toBeLessThan(Math.min(...estate.areas.slice(1).map((a) => a.x)));
    const aspect = estate.width / estate.height;
    expect(aspect).toBeGreaterThan(0.7);
    expect(aspect).toBeLessThan(1.6);
  });

  it("draws one path for each pair of areas a prerequisite crosses", () => {
    expect(estate.paths.map((p) => `${p.from}>${p.to}`).sort()).toEqual(["staff>pitch", "staff>rhythm"]);
  });

  it("is deterministic", () => {
    expect(layoutEstate(areas, concepts, edges)).toEqual(estate);
  });

  it("keeps blocks square-ish and columns few", () => {
    expect([1, 2, 3, 4, 5, 9].map(areaColumns)).toEqual([1, 2, 2, 2, 3, 3]);
    expect([1, 2, 3, 4, 5, 8].map(columnCount)).toEqual([1, 2, 2, 2, 3, 3]);
  });
});
