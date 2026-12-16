/** Turn an API concept into a plant, using the scheduler's memory. */
import { derivePlant, type Attempt, type PlantState } from "@/lib/plant/lifecycle";
import type { ApiConcept } from "./types";

/** A concept's attempts as the lifecycle reads them. */
export function attemptsOf(concept: ApiConcept): Attempt[] {
  return concept.attempts.map((a) => ({
    at: Date.parse(a.at),
    kind: a.kind,
    outcome: a.outcome,
    gapDays: a.gap_days,
    fresh: a.fresh,
  }));
}

export function plantFor(concept: ApiConcept, now: number, targetRecall = 0.9): PlantState {
  const m = concept.memory;
  return derivePlant(
    {
      plantedAt: Date.parse(concept.planted_at),
      attempts: attemptsOf(concept),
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

const TIME = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" });
const WEEKDAY = new Intl.DateTimeFormat("en", { weekday: "long" });

function dayStart(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * When a check falls due, in calendar days on the learner's own clock:
 * "now", "today at 9:14 PM", "tomorrow", "on Thursday", "in 2 weeks".
 * Checks fall due at the start of a day; a time is named only when one doesn't.
 */
export function whenDue(target: number, now: number): string {
  if (target <= now) return "now";
  const days = Math.round((dayStart(target) - dayStart(now)) / 86_400_000);
  const at = target === dayStart(target) ? "" : ` from ${TIME.format(target)}`;
  if (days === 0) return `today${at}`;
  if (days === 1) return `tomorrow${at}`;
  if (days < 7) return `on ${WEEKDAY.format(target)}${at}`;
  return relativeDay(target, now);
}
