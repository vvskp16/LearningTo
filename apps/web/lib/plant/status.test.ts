import { describe, expect, it } from "vitest";
import type { ApiConcept } from "@/lib/api/types";
import { HEALTH_BANDS, type PlantState } from "./lifecycle";
import { healthPhrase, plantStatus, statusPhrase } from "./status";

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
const state = (stage: PlantState["stage"], stageIndex: number, health: PlantState["health"], recall: number | null): PlantState => ({
  stage,
  stageIndex,
  health,
  vitality: 1,
  recall,
  stabilityDays: 3,
  checksPassed: 0,
  dueAt: null,
  lastRecallAt: null,
});

describe("plant status phrases", () => {
  it("say stage and health in words, never a percentage", () => {
    expect(statusPhrase(concept({ memory }), state("sapling", 3, "withering", 0.5))).toBe("Sapling, faded a lot, roots hold");
    expect(statusPhrase(concept(), state("seed", 0, "lush", null))).toBe("Seed, not tried yet");
    expect(statusPhrase(concept({ attempts: [{ at: "", kind: "practice", outcome: "not-yet" }] }), state("sprout", 1, "lush", null))).toBe(
      "Sprout, not solved yet",
    );
    for (const h of HEALTH_BANDS) expect(healthPhrase(h)).not.toMatch(/\d|%/);
    expect(healthPhrase("dormant")).toBe("Dormant, roots alive");
  });

  it("give the skill bed's tiles the same health words", () => {
    expect(plantStatus(concept({ memory }), state("sapling", 3, "lush", 0.93)).text).toBe("Recall strong");
    expect(plantStatus(concept({ memory, due: true }), state("sapling", 3, "thirsty", 0.85)).text).toBe("Check ready");
  });
});
