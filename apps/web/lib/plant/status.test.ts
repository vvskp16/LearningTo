import { describe, expect, it } from "vitest";
import type { ApiConcept } from "@/lib/api/types";
import { HEALTH_BANDS, type PlantState } from "./lifecycle";
import { healthPhrase, plantStatus, recallPhrase, statusPhrase } from "./status";

const concept = (over: Partial<ApiConcept> = {}): ApiConcept => ({
  id: "c",
  title: "C",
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
  ...over,
});
const memory = { stability_days: 3, difficulty: 5, first_solved_at: "", last_review_at: "", last_recall_at: "", due_at: "", checks: 0, lapses: 0 };
const state = (
  stage: PlantState["stage"],
  stageIndex: number,
  health: PlantState["health"],
  recall: number | null,
  checksPassed = stageIndex >= 4 ? 1 : 0,
): PlantState => ({
  stage,
  stageIndex,
  health,
  vitality: 1,
  recall,
  stabilityDays: 3,
  checksPassed,
  dueAt: null,
  lastRecallAt: null,
});

describe("plant status phrases", () => {
  it("say stage in the tree key's words and health in words, never a percentage", () => {
    expect(statusPhrase(concept({ memory }), state("blossom", 4, "withering", 0.5))).toBe("Recalled, faded a lot, roots hold");
    expect(statusPhrase(concept({ memory }), state("green-fruit", 5, "lush", 0.95))).toBe("Held a week, holding well");
    expect(statusPhrase(concept(), state("seed", 0, "lush", null))).toBe("Planted, not tried yet");
    expect(statusPhrase(concept({ suggested: true }), state("seed", 0, "lush", null))).toBe("Planted, suggested next");
    expect(statusPhrase(concept({ attempts: [{ at: "", kind: "practice", outcome: "not-yet" }] }), state("sprout", 1, "lush", null))).toBe(
      "Tried, not solved yet",
    );
    for (const h of HEALTH_BANDS) expect(healthPhrase(h)).not.toMatch(/\d|%/);
    expect(healthPhrase("dormant")).toBe("Dormant, roots alive");
  });

  it("never claim recall from practice alone: health waits for a check that held", () => {
    expect(statusPhrase(concept({ memory }), state("sapling", 3, "lush", 1))).toBe("Solved alone, no check held yet");
    expect(statusPhrase(concept({ memory }), state("seedling", 2, "wilting", 0.7))).toBe("Solved with help, no check held yet");
    expect(plantStatus(concept({ memory }), state("sapling", 3, "lush", 1))).toEqual({ text: "No check held yet", tone: "quiet" });
    expect(recallPhrase(state("sapling", 3, "lush", 1))).toBe("No check held yet");
    expect(recallPhrase(state("blossom", 4, "thirsty", 0.85))).toBe("Starting to fade");
  });

  it("give the skill bed's tiles the same health words", () => {
    expect(plantStatus(concept({ memory }), state("blossom", 4, "lush", 0.93)).text).toBe("Holding well");
    expect(plantStatus(concept({ memory, due: true }), state("sapling", 3, "thirsty", 0.85)).text).toBe("Check ready");
  });
});
