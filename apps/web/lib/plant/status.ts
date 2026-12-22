/**
 * How a concept's plant is described to the learner, in one voice everywhere:
 * Today, the check and practice plant card, the skill tree and the skill bed.
 * Percentages stay in the gauges and on "How skills grow", where the learner
 * opens details; these phrases never carry them.
 */
import type { ApiConcept } from "@/lib/api/types";
import { HEALTH_WORDS, recallChecked, type HealthBand, type PlantState } from "@/lib/plant/lifecycle";
import { NO_CHECK_HELD, stageWord } from "@/lib/plant/stage-words";

/** Health in plain words; defined beside the lifecycle so plant labels share it. */
export { HEALTH_WORDS };

/** Health on its own, as a sentence start: "Faded a lot, roots hold". */
export function healthPhrase(health: HealthBand): string {
  return sentence(HEALTH_WORDS[health]);
}

/** Health as the learner may read it: the health words once a check has held, "No check held yet" before. */
export function recallPhrase(state: PlantState): string {
  return recallChecked(state) ? healthPhrase(state.health) : sentence(NO_CHECK_HELD);
}

const sentence = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

/**
 * Stage and health together, in the tree key's words: "Recalled, holding well", "Planted, not tried yet",
 * "Tried, not solved yet" (missed attempts only, so not yet solved). Health is only claimed once a check has held; before that it is "no check held yet".
 */
export function statusPhrase(concept: ApiConcept, state: PlantState): string {
  const stage = stageWord(state.stage);
  if (state.stageIndex === 0) return `${stage}, ${concept.suggested ? "suggested next" : "not tried yet"}`;
  if (!concept.memory && state.stageIndex === 1) return "Tried, not solved yet";
  if (!concept.memory || !recallChecked(state)) return `${stage}, ${NO_CHECK_HELD}`;
  return `${stage}, ${HEALTH_WORDS[state.health]}`;
}

export type StatusTone = "due" | "start" | "quiet" | "plain";

/** One short status for a concept's tile in the skill bed; empty when the picture already says it. */
export function plantStatus(c: ApiConcept, s: PlantState): { text: string; tone: StatusTone } {
  if (c.removed) return { text: "Out of recall", tone: "quiet" };
  if (c.paused_until) return { text: "Recall paused", tone: "quiet" };
  if (c.due) return { text: "Check ready", tone: "due" };
  if (!c.memory) {
    if (c.attempts.length) return { text: "Not solved yet", tone: "quiet" };
    // The grey plant and the "Builds on" line below already say it waits, so no words are added.
    if (!c.ready) return { text: "", tone: "quiet" };
    return c.suggested ? { text: "Start here", tone: "start" } : { text: "Not tried yet", tone: "quiet" };
  }
  if (!recallChecked(s)) return { text: sentence(NO_CHECK_HELD), tone: "quiet" };
  return { text: healthPhrase(s.health), tone: "plain" };
}

/** Text classes for each tone. A check due is shown in the help colour, never saffron or red. */
export const STATUS_CLASS: Record<StatusTone, string> = {
  due: "bg-help-bg text-help font-medium",
  start: "text-grow font-medium",
  quiet: "text-ink-3",
  plain: "text-ink-2",
};
