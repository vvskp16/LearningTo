/**
 * Recall model for one concept.
 *
 * Retrievability follows the FSRS power forgetting curve, where
 * `stabilityDays` is the gap after which recall falls to 90%:
 *
 *   R(t) = (1 + FACTOR * t / S) ^ DECAY,   DECAY = -0.5, FACTOR = 19/81
 *
 * Stability itself belongs to the scheduler service. `estimateStability`
 * is a small, transparent stand-in so the garden can run without it; swap
 * it for the scheduler's value as soon as one exists.
 */

export const DAY_MS = 86_400_000;

const DECAY = -0.5;
const FACTOR = 19 / 81;

/** Probability of recalling the concept unaided, from 0 to 1. */
export function retrievability(elapsedDays: number, stabilityDays: number): number {
  if (stabilityDays <= 0) return 0;
  const t = Math.max(0, elapsedDays);
  return Math.pow(1 + (FACTOR * t) / stabilityDays, DECAY);
}

/** Days until recall falls to `target`, counted from the last recall. */
export function daysUntilRecall(target: number, stabilityDays: number): number {
  if (target <= 0 || target >= 1) throw new RangeError("target must be between 0 and 1");
  return (stabilityDays / FACTOR) * (Math.pow(target, 1 / DECAY) - 1);
}

export interface RecallEvent {
  /** Epoch milliseconds. */
  at: number;
  /** Whether the learner recalled the concept with no help on an unseen problem. */
  recalled: boolean;
}

/**
 * Stand-in stability estimate from unaided recall events, oldest first.
 * A success after a longer gap earns more stability (the spacing effect);
 * a miss cuts it sharply but never below half a day.
 */
export function estimateStability(events: readonly RecallEvent[], firstLearnedAt: number): number {
  let stability = 1;
  let lastSuccess = firstLearnedAt;
  for (const event of events) {
    const gapDays = Math.max(0, (event.at - lastSuccess) / DAY_MS);
    if (event.recalled) {
      stability = Math.max(stability, gapDays) * 2.5;
      lastSuccess = event.at;
    } else {
      stability = Math.max(0.5, stability * 0.3);
    }
  }
  return stability;
}
