/**
 * The evidence log for one concept: every check the learner took, in plain words.
 *
 * It reads the same rules as the plant (`lifecycle.ts`): which checks count toward a stage,
 * and which pass first earned Recalled, Held a week or Held a month. Nothing here decides
 * anything new; it only explains the record the plant already shows.
 */
import { whenDue } from "@/lib/api/plant";
import type { ApiMemory } from "@/lib/api/types";
import {
  MIN_CHECK_GAP_DAYS,
  gapDaysFor,
  qualifyingPasses,
  stageFromPasses,
  type Attempt,
  type CheckStage,
} from "./lifecycle";
import { DAY_MS } from "./recall";
import { stageName } from "./stage-words";

/** The shared stage words ("Blossom — recalled") for the stages only checks can earn. */
export const CHECK_STAGE_WORD: Record<CheckStage, string> = {
  blossom: stageName("blossom"),
  "green-fruit": stageName("green-fruit"),
  "ripe-fruit": stageName("ripe-fruit"),
};

export const SEEN_BEFORE = "Seen before — doesn't count";
export const TOO_SOON = "Too soon to count";

export interface CheckRow {
  /** Epoch ms. */
  at: number;
  /** True when the check was answered correctly on the learner's own. */
  held: boolean;
  /** "Held" or "Not yet". */
  result: string;
  /** "On your own after 7 days". */
  gap: string;
  /** Why a pass earned nothing: seen before, or too soon. Null otherwise. */
  note: string | null;
  /** The stage this pass unlocked, if it was the one that earned it. */
  unlocked: CheckStage | null;
}

/** How long the learner went without seeing the concept before the check. */
export function gapPhrase(gapDays: number | null): string {
  if (gapDays === null) return "On your own";
  if (gapDays >= 1) {
    const days = Math.floor(gapDays);
    return `On your own after ${days} ${days === 1 ? "day" : "days"}`;
  }
  const hours = Math.floor(gapDays * 24);
  if (hours < 1) return "On your own, within the hour";
  return `On your own after ${hours} ${hours === 1 ? "hour" : "hours"}`;
}

/**
 * One row per check attempt up to `now`, newest first. `attempts` are one concept's attempts
 * of every kind in any order: practice is needed to measure gaps when the server sent none.
 */
export function checkRows(attempts: readonly Attempt[], now: number): CheckRow[] {
  const sorted = [...attempts].filter((a) => a.at <= now).sort((a, b) => a.at - b.at);
  const passes = qualifyingPasses(sorted);
  const unlockedAt = new Map<number, CheckStage>();
  passes.forEach((p, k) => {
    const before = stageFromPasses(passes.slice(0, k));
    const after = stageFromPasses(passes.slice(0, k + 1));
    if (after && after !== before) unlockedAt.set(p.index, after);
  });
  const counted = new Set(passes.map((p) => p.index));

  const rows: CheckRow[] = [];
  sorted.forEach((a, i) => {
    if (a.kind !== "check") return;
    const gapDays = gapDaysFor(sorted, i);
    const held = a.outcome === "alone";
    // A note only explains a pass that earned nothing; a miss never takes a stage away.
    let note: string | null = null;
    if (held && !counted.has(i)) {
      if (a.fresh === false) note = SEEN_BEFORE;
      else if (gapDays !== null && gapDays < MIN_CHECK_GAP_DAYS) note = TOO_SOON;
    }
    rows.push({
      at: a.at,
      held,
      result: held ? "Held" : "Not yet",
      gap: gapPhrase(gapDays),
      note,
      unlocked: unlockedAt.get(i) ?? null,
    });
  });
  return rows.reverse();
}

/** A short date in the learner's locale; the year only when it is not this year's. */
export function checkDate(at: number, now: number, locale?: string): string {
  const sameYear = new Date(at).getFullYear() === new Date(now).getFullYear();
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(at);
}

/**
 * Practice in one line, from what the attempts can prove: problems solved and how many of
 * those were solved alone. Help opened without a solve is not in the attempts, so it is not
 * counted. Null when there was no practice.
 */
export function practiceSummary(attempts: readonly Attempt[]): string | null {
  const practice = attempts.filter((a) => a.kind === "practice");
  if (practice.length === 0) return null;
  const solved = practice.filter((a) => a.outcome !== "not-yet").length;
  const alone = practice.filter((a) => a.outcome === "alone").length;
  if (solved === 0) return "Practice: tried, not solved yet.";
  const problems = `${solved} ${solved === 1 ? "problem" : "problems"}`;
  if (alone === solved) return `Practice: solved ${problems}, ${solved === 1 ? "on your own" : "all on your own"}.`;
  if (alone === 0) return `Practice: solved ${problems}, with help or on a later try.`;
  return `Practice: solved ${problems}, ${alone} on your own.`;
}

type CheckMemory = Pick<ApiMemory, "last_review_at" | "last_exposure_at">;

/** When a check can first be taken: a day after the last practice or answer seen. Null before the first solve. */
export function firstCheckOpensAt(memory: CheckMemory | null): number | null {
  if (!memory) return null;
  return Date.parse(memory.last_exposure_at ?? memory.last_review_at) + MIN_CHECK_GAP_DAYS * DAY_MS;
}

/** What the log says before the first check. */
export function noChecksYet(memory: CheckMemory | null, now: number): string {
  const opens = firstCheckOpensAt(memory);
  if (opens === null) return "Solve it once, with help if you like, to schedule a check.";
  if (opens <= now) return "No checks yet. The first check is open now.";
  return `No checks yet. The first check opens ${whenDue(opens, now)}, a day after you last practise it.`;
}
