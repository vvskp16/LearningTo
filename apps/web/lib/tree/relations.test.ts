import { describe, expect, it } from "vitest";
import type { ApiConcept } from "@/lib/api/types";
import type { LeafStatus } from "./leaf";
import { conceptRelations, needsFirstLine, nextStep, softNeedsLine } from "./relations";

const c = (id: string, prerequisites: string[], extra: Partial<ApiConcept> = {}): ApiConcept =>
  ({ id, title: id.toUpperCase(), summary: "", prerequisites, col: 0, row: 0, planted_at: "", attempts: [], memory: null, recall: null, can_check: false, due: false, ready: true, suggested: false, ...extra });
const progress = new Map([c("a", []), c("b", ["a"]), c("d", ["a", "b"])].map((x) => [x.id, x]));
const leaf = (o: Partial<LeafStatus>): LeafStatus => ({ stage: null, health: null, label: "", earned: "", due: false, checkLine: null, state: null, ...o });

describe("conceptRelations", () => {
  it("lists prerequisites, the unpractised ones, and what the concept opens", () => {
    const r = conceptRelations("b", progress, (id) => id === "a");
    expect(r.needsFirst.map((x) => x.id)).toEqual(["a"]);
    expect(r.unpractised).toEqual([]);
    expect(r.opensNext.map((x) => x.id)).toEqual(["d"]);
    expect(conceptRelations("d", progress, () => false).unpractised.map((x) => x.id)).toEqual(["a", "b"]);
  });
  it("leaves unpractised empty when every prerequisite is practised, so the card says nothing is left", () => {
    const r = conceptRelations("d", progress, () => true);
    expect(r.needsFirst).toHaveLength(2);
    expect(r.unpractised).toEqual([]);
  });
  it("is empty for an unplanted concept", () => {
    expect(conceptRelations("zz", progress, () => false)).toEqual({ needsFirst: [], unpractised: [], opensNext: [] });
  });
});

describe("needs-first wording", () => {
  it("names one, two or more, and nothing when satisfied", () => {
    expect(needsFirstLine([])).toBeNull();
    expect(needsFirstLine([{ title: "A" }])).toBe("Needs A first");
    expect(needsFirstLine([{ title: "A" }, { title: "B" }])).toBe("Needs A and B first");
    expect(needsFirstLine([{ title: "A" }, { title: "B" }, { title: "C" }])).toBe("Needs A, B and 1 more first");
  });
  it("only hints on concepts that are not practised yet", () => {
    expect(softNeedsLine(leaf({ stage: "seed" }), [{ title: "A" }])).toBe("Needs A first");
    expect(softNeedsLine(leaf({ stage: "sapling" }), [{ title: "A" }])).toBeNull();
  });
});

describe("nextStep", () => {
  it("follows the stage", () => {
    expect(nextStep(leaf({}), undefined, "Skill")).toBe("Plant Skill to add this concept as a seed.");
    expect(nextStep(leaf({ stage: "seed" }), c("a", []), "S")).toMatch(/^To reach Sprout/);
    expect(nextStep(leaf({ stage: "blossom", checkLine: "Next check Thursday" }), c("a", []), "S")).toBe("Next check Thursday");
    expect(nextStep(leaf({ stage: "blossom", due: true }), c("a", [], { due: true }), "S")).toMatch(/on your own/);
  });
});
