/**
 * How a concept's plant is described to the learner, in one voice everywhere:
 * Today, the check and practice plant card, the skill tree and the skill bed.
 * Percentages stay in the gauges and on "How plants grow", where the learner
 * opens details; these phrases never carry them.
 */
import type { ApiConcept } from "@/lib/api/types";
import { STAGE_LABEL, type HealthBand, type PlantState } from "@/lib/plant/lifecycle";

/** Health in plain words. Fading is said gently, and dormant always names the roots. */
export const HEALTH_WORDS: Record<HealthBand, string> = {
  lush: "recall strong",
  thirsty: "starting to fade",
  wilting: "faded for a while",
  withering: "faded a lot, roots hold",
  dormant: "dormant, roots alive",
};

/** Health on its own, as a sentence start: "Faded a lot, roots hold". */
export function healthPhrase(health: HealthBand): string {
  const w = HEALTH_WORDS[health];
  return w.charAt(0).toUpperCase() + w.slice(1);
}

/** Stage and health together: "Sapling, recall strong", "Seed, not tried yet", "Sprout, not solved yet". */
export function statusPhrase(concept: ApiConcept, state: PlantState): string {
  const stage = STAGE_LABEL[state.stage];
  if (concept.memory) return `${stage}, ${HEALTH_WORDS[state.health]}`;
  if (state.stageIndex === 0) return concept.suggested ? "Seed, suggested next" : "Seed, not tried yet";
  if (state.stageIndex === 1) return `${stage}, not solved yet`;
  return `${stage}, no check yet`;
}

export type StatusTone = "due" | "start" | "quiet" | "plain";

/** One short status for a concept's tile in the skill bed. */
export function plantStatus(c: ApiConcept, s: PlantState): { text: string; tone: StatusTone } {
  if (c.due) return { text: "Check ready", tone: "due" };
  if (!c.memory) {
    if (c.attempts.length) return { text: "Not solved yet", tone: "quiet" };
    if (!c.ready) return { text: "See prerequisites", tone: "quiet" };
    return c.suggested ? { text: "Start here", tone: "start" } : { text: "Not tried yet", tone: "quiet" };
  }
  return { text: healthPhrase(s.health), tone: "plain" };
}

/** Text classes for each tone. A check due is shown in the help colour, never saffron or red. */
export const STATUS_CLASS: Record<StatusTone, string> = {
  due: "bg-help-bg text-help font-medium",
  start: "text-grow font-medium",
  quiet: "text-ink-3",
  plain: "text-ink-2",
};
