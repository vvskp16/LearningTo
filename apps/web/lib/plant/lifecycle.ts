/**
 * The plant lifecycle: how one concept's learning evidence becomes a plant.
 *
 * Two independent axes:
 *  - Growth (seed to ripe fruit) is earned evidence. It only goes up, because
 *    something you once recalled unaided is a real record.
 *  - Health (lush to dormant) is predicted recall today. It falls slowly as
 *    memory fades and recovers the moment you recall the concept again.
 *
 * Roots stand for long-term memory strength (stability). They stay alive even
 * when a plant goes dormant, so a dormant plant is never lost: one successful
 * check brings it back.
 */
import { DAY_MS, daysUntilRecall, estimateStability, retrievability, type RecallEvent } from "./recall";

export type AttemptKind = "practice" | "check";
/** A check is an unseen sibling problem with help switched off. */
export type Outcome = "alone" | "with-help" | "not-yet";

export interface Attempt {
  /** Epoch milliseconds. */
  at: number;
  kind: AttemptKind;
  outcome: Outcome;
  /**
   * Days since the last relevant exposure to this concept, as the server
   * measured it. When absent, the time since the previous attempt stands in.
   */
  gapDays?: number | null;
  /** False when the problem was one the learner had already seen. Absent means unknown, treated as fresh. */
  fresh?: boolean | null;
}

export interface ConceptEvidence {
  plantedAt: number;
  /** Any order; sorted before use. */
  attempts: readonly Attempt[];
}

export const GROWTH_STAGES = [
  "seed",
  "sprout",
  "seedling",
  "sapling",
  "blossom",
  "green-fruit",
  "ripe-fruit",
] as const;
export type GrowthStage = (typeof GROWTH_STAGES)[number];

export const HEALTH_BANDS = ["lush", "thirsty", "wilting", "withering", "dormant"] as const;
export type HealthBand = (typeof HEALTH_BANDS)[number];

export interface SchedulerMemory {
  /** FSRS stability in days, from the server's scheduler. */
  stabilityDays: number;
  /** Epoch ms of the last unaided recall (the first solve counts). */
  lastRecallAt: number;
  /** Epoch ms when the scheduler says a check is due. */
  dueAt: number;
}

export interface LifecycleOptions {
  /** Recall level at which a check falls due. FSRS commonly uses 0.9. */
  targetRecall?: number;
  /**
   * The scheduler's memory for this concept. When given it replaces the local
   * stand-in estimate, so the plant and the check schedule agree.
   */
  memory?: SchedulerMemory | null;
}

export interface PlantState {
  stage: GrowthStage;
  stageIndex: number;
  health: HealthBand;
  /** 1 = fully healthy, 0 = dormant. Moves smoothly with recall. */
  vitality: number;
  /** Predicted unaided recall today, or null before the concept is first solved. */
  recall: number | null;
  /** Long-term memory strength in days; drawn as roots. */
  stabilityDays: number;
  /** Qualifying passes: unseen checks answered alone a day or more after the last exposure. */
  checksPassed: number;
  /** Epoch ms when a check is due, or null before the concept is first solved. */
  dueAt: number | null;
  /** Epoch ms of the last unaided recall (or first solve), used for the water pulse. */
  lastRecallAt: number | null;
}

/** A check only counts once a day or more has passed since the last exposure. */
export const MIN_CHECK_GAP_DAYS = 1;
const FRUIT_GAP_DAYS = 7;
const RIPE_GAP_DAYS = 30;
const RIPE_DISTINCT_DATES = 3;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/**
 * Days between attempt `i` and the last relevant exposure before it.
 * Uses the server's `gapDays` when it sent one; otherwise falls back to the time
 * since the previous attempt of any kind (older API responses, the garden lab).
 * `attempts` must be one concept's attempts in time order. Null when unknown.
 */
export function gapDaysFor(attempts: readonly Attempt[], i: number): number | null {
  const attempt = attempts[i];
  if (!attempt) return null;
  if (typeof attempt.gapDays === "number") return attempt.gapDays;
  const previous = attempts[i - 1];
  return previous ? (attempt.at - previous.at) / DAY_MS : null;
}

/** The learner's local calendar date, so two checks on one day count as one date. */
function localDate(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export interface QualifyingPass {
  /** Position of the attempt in the time-ordered list it came from. */
  index: number;
  gap: number;
  /** The learner's local calendar date of the check. */
  date: string;
}

/**
 * Checks answered alone, correct, on an unseen problem, a day or more after the last exposure.
 * `attempts` must be one concept's attempts in time order.
 */
export function qualifyingPasses(attempts: readonly Attempt[]): QualifyingPass[] {
  const passes: QualifyingPass[] = [];
  attempts.forEach((a, i) => {
    if (a.kind !== "check" || a.outcome !== "alone" || a.fresh === false) return;
    const gap = gapDaysFor(attempts, i);
    if (gap === null || gap < MIN_CHECK_GAP_DAYS) return;
    passes.push({ index: i, gap, date: localDate(a.at) });
  });
  return passes;
}

/** The stages only qualifying passes can earn. */
export type CheckStage = "blossom" | "green-fruit" | "ripe-fruit";

/**
 * The highest stage these qualifying passes earn, or null when there are none.
 * Recalled (blossom) needs one pass. Held a week (green fruit) needs a pass a week or more
 * after its exposure, following an earlier pass on another date. Held a month (ripe fruit)
 * needs a pass a month or more after its exposure and passes on three dates.
 */
export function stageFromPasses(passes: readonly QualifyingPass[]): CheckStage | null {
  if (passes.length === 0) return null;
  const heldMonth =
    passes.some((p) => p.gap >= RIPE_GAP_DAYS) && new Set(passes.map((p) => p.date)).size >= RIPE_DISTINCT_DATES;
  if (heldMonth) return "ripe-fruit";
  const firstPassDate = passes[0].date;
  // A week's hold only counts after an earlier pass on another date.
  const heldWeek = passes.some((p, i) => i > 0 && p.date !== firstPassDate && p.gap >= FRUIT_GAP_DAYS);
  return heldWeek ? "green-fruit" : "blossom";
}

export function derivePlant(
  evidence: ConceptEvidence,
  now: number,
  { targetRecall = 0.9, memory = null }: LifecycleOptions = {},
): PlantState {
  const attempts = [...evidence.attempts].filter((a) => a.at <= now).sort((a, b) => a.at - b.at);

  const firstSolve = attempts.find((a) => a.outcome !== "not-yet");
  const firstSolveAt = firstSolve?.at ?? null;

  // ---- Growth: earned from qualifying passes, never lost
  const passes = qualifyingPasses(attempts);
  const checkStage = stageFromPasses(passes);

  let stageIndex = 0;
  if (attempts.length > 0) stageIndex = 1;
  if (firstSolve) stageIndex = 2;
  if (attempts.some((a) => a.kind === "practice" && a.outcome === "alone")) stageIndex = 3;
  if (checkStage) stageIndex = GROWTH_STAGES.indexOf(checkStage);

  // ---- Health: predicted recall today
  if (firstSolveAt === null) {
    return {
      stage: GROWTH_STAGES[stageIndex],
      stageIndex,
      health: "lush",
      vitality: 1,
      recall: null,
      stabilityDays: 0,
      checksPassed: 0,
      dueAt: null,
      lastRecallAt: null,
    };
  }

  // Memory strength still reads every check a day or more after the first solve, passed or missed.
  const countsForMemory = (a: Attempt) =>
    a.kind === "check" && (a.at - firstSolveAt) / DAY_MS >= MIN_CHECK_GAP_DAYS;
  const recallEvents: RecallEvent[] = attempts
    .filter((a) => a.at >= firstSolveAt && (a.outcome === "alone" || countsForMemory(a)))
    .map((a) => ({ at: a.at, recalled: a.outcome === "alone" }));

  const stabilityDays =
    memory?.stabilityDays ??
    (recallEvents.some((e) => e.recalled) ? estimateStability(recallEvents, firstSolveAt) : 0.5);

  // A failed check is not a recall: health keeps falling from the last success.
  const lastRecallAt =
    memory?.lastRecallAt ?? recallEvents.filter((e) => e.recalled).at(-1)?.at ?? firstSolveAt;
  const recall = retrievability((now - lastRecallAt) / DAY_MS, stabilityDays);

  return {
    stage: GROWTH_STAGES[stageIndex],
    stageIndex,
    health: healthFor(recall, targetRecall),
    vitality: clamp01((recall - (targetRecall - 0.5)) / 0.5),
    recall,
    stabilityDays,
    checksPassed: passes.length,
    dueAt: memory?.dueAt ?? lastRecallAt + daysUntilRecall(targetRecall, stabilityDays) * DAY_MS,
    lastRecallAt,
  };
}

export function healthFor(recall: number, targetRecall = 0.9): HealthBand {
  if (recall >= targetRecall) return "lush";
  if (recall >= targetRecall - 0.1) return "thirsty";
  if (recall >= targetRecall - 0.25) return "wilting";
  if (recall >= targetRecall - 0.45) return "withering";
  return "dormant";
}

// ---------------------------------------------------------------- words

export const STAGE_LABEL: Record<GrowthStage, string> = {
  seed: "Seed",
  sprout: "Sprout",
  seedling: "Seedling",
  sapling: "Sapling",
  blossom: "Blossom",
  "green-fruit": "Green fruit",
  "ripe-fruit": "Ripe fruit",
};

/** What the learner did to reach each stage. */
export const STAGE_EARNED_BY: Record<GrowthStage, string> = {
  seed: "You chose to learn it",
  sprout: "You tried it",
  seedling: "You solved one, help allowed",
  sapling: "You solved a similar one alone",
  blossom: "You recalled it alone a day later",
  "green-fruit": "It held for a week",
  "ripe-fruit": "It held for a month",
};

/** What earns the next stage, or null at the top. */
export function nextGrowthStep(state: PlantState): string | null {
  const next = GROWTH_STAGES[state.stageIndex + 1];
  return next ? STAGE_EARNED_BY[next] : null;
}

export const HEALTH_LABEL: Record<HealthBand, string> = {
  lush: "Lush",
  thirsty: "Thirsty",
  wilting: "Wilting",
  withering: "Withering",
  dormant: "Dormant",
};

export const HEALTH_MEANING: Record<HealthBand, string> = {
  lush: "Recall is strong. Nothing to do yet.",
  thirsty: "Recall is starting to fade. A check is due.",
  wilting: "Recall has faded for a while. A check will revive it.",
  withering: "Leaves and fruit are falling. The roots still hold.",
  dormant: "Above ground it looks bare, but the roots are alive. One check wakes it.",
};

/** Health in plain words, shared by every status phrase and plant label. Fading is said gently, and dormant always names the roots. */
export const HEALTH_WORDS: Record<HealthBand, string> = {
  lush: "recall strong",
  thirsty: "starting to fade",
  wilting: "faded for a while",
  withering: "faded a lot, roots hold",
  dormant: "dormant, roots alive",
};

/** The plant's accessible name, in the same words the learner reads beside it. No percentages. */
export function describePlant(name: string, state: PlantState): string {
  const stage = STAGE_LABEL[state.stage];
  if (state.recall === null) return `${name}: ${stage}, not solved yet.`;
  return `${name}: ${stage}, ${HEALTH_WORDS[state.health]}.`;
}
