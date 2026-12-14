/** One short status for a concept's plant, shared by the orchard and the bed. */
import type { ApiConcept } from "@/lib/api/types";
import { HEALTH_LABEL, type PlantState } from "@/lib/plant/lifecycle";
import { pct } from "@/lib/ui";

export type StatusTone = "due" | "start" | "quiet" | "plain";

export function plantStatus(c: ApiConcept, s: PlantState): { text: string; tone: StatusTone } {
  if (c.due) return { text: "Check due", tone: "due" };
  if (!c.memory) {
    if (c.attempts.length) return { text: "Sprout", tone: "quiet" };
    if (!c.ready) return { text: "See prerequisites", tone: "quiet" };
    return c.suggested ? { text: "Start here", tone: "start" } : { text: "Ready", tone: "quiet" };
  }
  return { text: `${HEALTH_LABEL[s.health]} · ${pct(s.recall)}`, tone: "plain" };
}

/** Text classes for each tone. A check due is shown in the help colour, never saffron or red. */
export const STATUS_CLASS: Record<StatusTone, string> = {
  due: "bg-help-bg text-help font-medium",
  start: "text-grow font-medium",
  quiet: "text-ink-3",
  plain: "text-ink-2",
};
