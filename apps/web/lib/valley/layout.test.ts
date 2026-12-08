import { describe, expect, it } from "vitest";
import type { ApiArea, ApiConcept } from "@/lib/api/types";
import type { PlantState } from "@/lib/plant/lifecycle";
import { BAND, blockLook, fieldClosed, fieldToWorld, forestMask, inField, layoutValley, nearRoad } from "./layout";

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
const areas: ApiArea[] = [
  { id: "staff", title: "The staff", summary: "", concepts: ["lines-spaces", "treble-notes", "bass-notes", "ledger-lines"] },
  { id: "pitch", title: "Sharps and keys", summary: "", concepts: ["accidentals", "intervals", "key-signatures"] },
  { id: "rhythm", title: "Rhythm", summary: "", concepts: ["note-values", "rests", "dotted-notes", "time-signatures", "ties"] },
];

describe("layoutValley", () => {
  const v = layoutValley(areas, concepts);

  it("gives every concept one block in its own area's field", () => {
    expect(Object.keys(v.blocks).sort()).toEqual(concepts.map((c) => c.id).sort());
    for (const a of areas) for (const id of a.concepts) expect(v.blocks[id].fieldId).toBe(a.id);
  });

  it("puts the earliest area by the barn and later ones up the hill", () => {
    expect(v.fields.map((f) => f.id)).toEqual(["staff", "rhythm", "pitch"]);
    const [first, ...rest] = v.fields;
    for (const f of rest) expect(f.cz).toBeLessThan(first.cz);
  });

  it("orders blocks from the road back, by learning order", () => {
    const staff = v.fields[0];
    expect(staff.conceptIds[0]).toBe("lines-spaces");
    expect(staff.d).toBeCloseTo(staff.conceptIds.length * BAND);
    const vcs = staff.conceptIds.map((id) => v.blocks[id].vc);
    expect([...vcs].sort((a, b) => b - a)).toEqual(vcs);
  });

  it("keeps fields apart and gives each upper field its own road", () => {
    for (const f of v.fields)
      for (const g of v.fields) {
        if (f === g) continue;
        expect(inField(g.cx, g.cz, f, 4)).toBe(false);
      }
    for (const f of v.fields.slice(1)) {
      const road = v.roads.find((r) => r.to === f.id);
      expect(road).toBeDefined();
      const [gx, gz] = fieldToWorld(f, 0, f.d / 2 + 3);
      const end = road!.samp[road!.samp.length - 1];
      expect(Math.hypot(end[0] - gx, end[1] - gz)).toBeLessThan(0.01);
    }
  });

  it("keeps the woods off the farmland", () => {
    for (const f of v.fields) expect(forestMask(f.cx, f.cz)).toBeLessThan(0.05);
    expect(nearRoad(v, 0, 43, 3)).toBe(true);
  });

  it("still places every area when a skill has more areas than planned slots", () => {
    const many: ApiArea[] = concepts.map((c) => ({ id: c.id, title: c.id, summary: "", concepts: [c.id] }));
    const big = layoutValley(many, concepts);
    expect(big.fields).toHaveLength(concepts.length);
  });
});

describe("blockLook", () => {
  const state = (stageIndex: number, health: PlantState["health"]) => ({ stageIndex, health }) as PlantState;
  const concept = (over: Partial<ApiConcept>) => ({ memory: null, attempts: [], ready: false, due: false, suggested: false, ...over }) as ApiConcept;

  it("leaves a block as meadow until it can start, then tills it", () => {
    expect(blockLook(concept({}), state(0, "lush")).ground).toBe("meadow");
    expect(blockLook(concept({ ready: true, suggested: true }), state(0, "lush"))).toMatchObject({ ground: "tilled", stage: 0, start: true });
  });

  it("grows rows once tried, and yellows them as recall fades", () => {
    const tried = concept({ attempts: [{ at: "", kind: "practice", outcome: "not-yet" }] });
    expect(blockLook(tried, state(1, "lush"))).toMatchObject({ ground: "rows", stage: 1, health: 0 });
    const grown = concept({ memory: {} as ApiConcept["memory"], due: true });
    expect(blockLook(grown, state(5, "wilting"))).toMatchObject({ ground: "rows", stage: 5, health: 2, due: true });
  });

  it("calls a field closed only while nothing in it can start", () => {
    expect(fieldClosed([concept({}), concept({})])).toBe(true);
    expect(fieldClosed([concept({}), concept({ ready: true })])).toBe(false);
  });
});
