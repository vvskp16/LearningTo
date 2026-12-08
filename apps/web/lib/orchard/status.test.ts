import { describe, expect, it } from "vitest";
import type { ApiConcept } from "@/lib/api/types";
import { derivePlant } from "@/lib/plant/lifecycle";
import { plantStatus } from "./status";

const concept = (id: string, extra: Partial<ApiConcept> = {}): ApiConcept => ({
  id,
  title: id === "a" ? "Lines and spaces" : "Treble clef notes",
  summary: "",
  prerequisites: [],
  col: 0,
  row: 0,
  planted_at: "2026-12-01T00:00:00Z",
  attempts: [],
  memory: null,
  recall: null,
  can_check: false,
  due: false,
  ready: true,
  suggested: false,
  ...extra,
});
const seed = derivePlant({ plantedAt: 0, attempts: [] }, 0);

describe("plantStatus", () => {
  it("names what a concept builds on instead of sounding locked", () => {
    const a = concept("a");
    const b = concept("b", { prerequisites: ["a"], ready: false });
    expect(plantStatus(b, seed, new Map([["a", a], ["b", b]])).text).toBe("Builds on Lines and spaces");
    expect(plantStatus(b, seed).text).toBe("Builds on earlier ones");
  });
  it("keeps start and due first", () => {
    expect(plantStatus(concept("a", { suggested: true }), seed).text).toBe("Start here");
    expect(plantStatus(concept("a", { due: true }), seed).tone).toBe("due");
  });
});
