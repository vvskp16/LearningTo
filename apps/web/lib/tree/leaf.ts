/** What a leaf shows: its existing growth stage, or that it has not started. */
import { plantFor, whenDue } from "@/lib/api/plant";
import type { ApiConcept } from "@/lib/api/types";
import { HEALTH_LABEL, STAGE_EARNED_BY, STAGE_LABEL, type GrowthStage, type HealthBand, type PlantState } from "@/lib/plant/lifecycle";
import { pct } from "@/lib/ui";

export interface LeafStatus {
  /** Null until the learner plants the skill this leaf belongs to. */
  stage: GrowthStage | null;
  health: HealthBand | null;
  /** Short text beside the leaf's name: "Blossom", "Seed · check due", "Not started". */
  label: string;
  /** What earned the stage, or how to begin. */
  earned: string;
  due: boolean;
  /** "Recall check ready now", "Next check on Thursday", or null before a first solve. */
  checkLine: string | null;
  state: PlantState | null;
}

export function leafStatus(concept: ApiConcept | undefined, now: number, target: number): LeafStatus {
  if (!concept) {
    return {
      stage: null,
      health: null,
      label: "Not started",
      earned: "Plant this skill to start growing it.",
      due: false,
      checkLine: null,
      state: null,
    };
  }
  const state = plantFor(concept, now, target);
  const stage = STAGE_LABEL[state.stage];
  const m = concept.memory;
  const health = m ? state.health : null;
  const faded = health && health !== "lush" ? ` · ${HEALTH_LABEL[health].toLowerCase()}` : "";
  return {
    stage: state.stage,
    health,
    label: concept.due ? `${stage} · check due` : `${stage}${faded}`,
    earned: STAGE_EARNED_BY[state.stage],
    due: concept.due,
    checkLine: !m
      ? null
      : concept.due
        ? `Recall check ready now · recall about ${pct(state.recall)}`
        : `Next check ${whenDue(Date.parse(m.due_at), now)}`,
    state,
  };
}
