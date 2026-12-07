/** Turn an API concept into a plant, using the scheduler's memory. */
import { derivePlant, type PlantState } from "@/lib/plant/lifecycle";
import type { ApiConcept } from "./types";

export function plantFor(concept: ApiConcept, now: number, targetRecall = 0.9): PlantState {
  const m = concept.memory;
  return derivePlant(
    {
      plantedAt: Date.parse(concept.planted_at),
      attempts: concept.attempts.map((a) => ({ at: Date.parse(a.at), kind: a.kind, outcome: a.outcome })),
    },
    now,
    {
      targetRecall,
      memory: m
        ? {
            stabilityDays: m.stability_days,
            lastRecallAt: Date.parse(m.last_recall_at),
            dueAt: Date.parse(m.due_at),
          }
        : null,
    },
  );
}

const RTF = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** "today", "in 3 days", "2 weeks ago" relative to the learner's clock. */
export function relativeDay(target: number, now: number): string {
  const days = (target - now) / 86_400_000;
  const abs = Math.abs(days);
  if (abs < 1) return days < 0 ? "today" : "within a day";
  if (abs < 14) return RTF.format(Math.round(days), "day");
  if (abs < 60) return RTF.format(Math.round(days / 7), "week");
  return RTF.format(Math.round(days / 30), "month");
}
