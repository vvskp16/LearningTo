/** What a leaf shows: its existing growth stage, or that it has not started. */
import { plantFor, whenDue } from "@/lib/api/plant";
import type { ApiConcept } from "@/lib/api/types";
import type { GrowthStage, HealthBand, PlantState } from "@/lib/plant/lifecycle";
import { NOT_PLANTED, STAGE_EARNED_BY, stageWord } from "@/lib/plant/stage-words";
import { statusPhrase } from "@/lib/plant/status";

export interface LeafStatus {
  /** Null until the learner plants the skill this leaf belongs to. */
  stage: GrowthStage | null;
  health: HealthBand | null;
  /** Short text beside the leaf's name, in the words Today uses: "Recalled, holding well", "Solved alone, check ready", "Not planted". */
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
      label: NOT_PLANTED,
      earned: "Plant its skill to start growing it.",
      due: false,
      checkLine: null,
      state: null,
    };
  }
  const state = plantFor(concept, now, target);
  const stage = stageWord(state.stage);
  const m = concept.memory;
  const health = m ? state.health : null;
  return {
    stage: state.stage,
    health,
    label: concept.due ? `${stage}, check ready` : statusPhrase(concept, state),
    earned: STAGE_EARNED_BY[state.stage],
    due: concept.due,
    checkLine: !m
      ? null
      : concept.due
        ? "Recall check ready now"
        : `Next check ${whenDue(Date.parse(m.due_at), now)}`,
    state,
  };
}
