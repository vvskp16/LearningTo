import { describe, expect, it } from "vitest";
import type { ApiConcept, ApiGarden } from "@/lib/api/types";
import { conceptLinks, linkNames } from "./concept-links";

const c = (id: string, prerequisites: string[], memory: ApiConcept["memory"] = null) =>
  ({ id, title: id.toUpperCase(), prerequisites, memory }) as ApiConcept;
const garden = {
  beds: [{ concepts: [c("a", []), c("b", ["a"], {} as ApiConcept["memory"]), c("d", ["a", "b"])] }],
} as unknown as ApiGarden;

describe("conceptLinks", () => {
  it("reads what a concept needs first and what it opens next", () => {
    expect(conceptLinks(garden, "d").needsFirst.map((l) => [l.id, l.practised])).toEqual([["a", false], ["b", true]]);
    expect(conceptLinks(garden, "a").opensNext.map((l) => l.id)).toEqual(["b", "d"]);
    expect(conceptLinks(garden, "d").opensNext).toEqual([]);
  });
  it("knows nothing about a concept outside the planted beds", () => {
    expect(conceptLinks(garden, "zzz")).toEqual({ known: false, needsFirst: [], opensNext: [] });
  });
  it("lists names plainly", () => {
    expect(linkNames(conceptLinks(garden, "d").needsFirst)).toBe("A and B");
  });
});
