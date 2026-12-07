import { derivePlant, GROWTH_STAGES, type Attempt, type ConceptEvidence, type PlantState } from "./lifecycle";
import { DAY_MS } from "./recall";

/** A fixed start date keeps every sample identical on every render. */
export const SAMPLE_T0 = Date.UTC(2026, 0, 5, 9);
const at = (days: number) => SAMPLE_T0 + days * DAY_MS;
const MIN = 60_000;

const journey: Attempt[] = [
  { at: at(0), kind: "practice", outcome: "not-yet" },
  { at: at(0) + 2 * MIN, kind: "practice", outcome: "with-help" },
  { at: at(0) + 5 * MIN, kind: "practice", outcome: "alone" },
  { at: at(2), kind: "check", outcome: "alone" },
  { at: at(9), kind: "check", outcome: "alone" },
  { at: at(23), kind: "check", outcome: "alone" },
  { at: at(41), kind: "check", outcome: "alone" },
];
/** How many attempts in `journey` each stage needs. */
const STEPS_FOR_STAGE = [0, 1, 2, 3, 4, 5, 7] as const;

export interface StageSample {
  stage: (typeof GROWTH_STAGES)[number];
  state: PlantState;
}

/** One plant per growth stage, each shown half a day after it got there. */
export function lifecycleSamples(): StageSample[] {
  return GROWTH_STAGES.map((stage, i) => {
    const attempts = journey.slice(0, STEPS_FOR_STAGE[i]);
    const last = attempts.at(-1)?.at ?? SAMPLE_T0;
    return { stage, state: derivePlant({ plantedAt: SAMPLE_T0, attempts }, last + DAY_MS / 2) };
  });
}

export interface DeclineSample {
  daysSinceRecall: number;
  revived: boolean;
  state: PlantState;
}

/**
 * The same concept left alone for longer and longer, then one successful check.
 * It was recalled on day 2 and day 9, so its roots hold about two and a half weeks.
 */
export function declineSamples(days: readonly number[] = [5, 25, 60, 150, 400]): DeclineSample[] {
  const evidence: ConceptEvidence = { plantedAt: SAMPLE_T0, attempts: journey.slice(0, 5) };
  const lastRecall = journey[4].at;
  const faded = days.map((d) => ({
    daysSinceRecall: d,
    revived: false,
    state: derivePlant(evidence, lastRecall + d * DAY_MS),
  }));
  const wake = lastRecall + days[days.length - 1] * DAY_MS;
  const revived = derivePlant(
    { ...evidence, attempts: [...evidence.attempts, { at: wake, kind: "check", outcome: "alone" }] },
    wake + 60 * MIN,
  );
  return [...faded, { daysSinceRecall: 0, revived: true, state: revived }];
}
