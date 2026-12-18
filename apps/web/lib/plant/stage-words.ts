/**
 * The one vocabulary for growth stages. Every screen that names a stage takes its words from here.
 *
 * Each stage has two words that always travel together:
 *  - the picture (`STAGE_PICTURE`): what the plant looks like, Seed to Ripe fruit;
 *  - the meaning (`STAGE_MEANING`): what that picture proves, in the tree key's words.
 *
 * Compact places (the tree keys, status lines, search results) use the meaning on its own.
 * Places that show one stage in detail (a concept's panel, the plant card, "How skills grow",
 * the check log) show both, as `stageName()`: "Blossom — recalled".
 *
 * The trees draw sprout, seedling and sapling as one leaf, so those three share "Practised";
 * `STAGE_EARNED_BY` tells them apart. Words only: the rules that earn a stage live in `lifecycle.ts`.
 */
import type { GrowthStage } from "./lifecycle";

/** What the plant looks like at each stage. */
export const STAGE_PICTURE: Record<GrowthStage, string> = {
  seed: "Seed",
  sprout: "Sprout",
  seedling: "Seedling",
  sapling: "Sapling",
  blossom: "Blossom",
  "green-fruit": "Green fruit",
  "ripe-fruit": "Ripe fruit",
};

/** What each stage proves, in one or two words: the words on the tree keys. */
export const STAGE_MEANING: Record<GrowthStage, string> = {
  seed: "Planted",
  sprout: "Practised",
  seedling: "Practised",
  sapling: "Practised",
  blossom: "Recalled",
  "green-fruit": "Held a week",
  "ripe-fruit": "Held a month",
};

/** A concept whose skill is not planted yet has no stage. */
export const NOT_PLANTED = "Not planted";

/**
 * Said in place of recall health until a check has proved unaided recall (Blossom). Before that,
 * predicted recall rests on practice alone, so "recall strong" would claim more than was shown.
 */
export const NO_CHECK_HELD = "no check held yet";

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

/** What to do to reach each stage, as an instruction. Mirrors the rules in `lifecycle.ts`; it does not set them. */
export const STAGE_TO_REACH: Record<GrowthStage, string> = {
  seed: "plant its skill",
  sprout: "try a problem",
  seedling: "solve one, with help if you like",
  sapling: "solve a similar one on your own",
  blossom: "recall it on your own at least a day after you last practised it",
  "green-fruit": "recall it again on a later day, at least a week after you last practised it",
  "ripe-fruit": "recall it a month or more after you last practised it, with checks held on three different days",
};

/** The goal for a stage not reached yet: "To reach Blossom: recall it on your own at least a day after …". */
export function stageGoal(stage: GrowthStage): string {
  return `To reach ${STAGE_PICTURE[stage]}: ${STAGE_TO_REACH[stage]}.`;
}

/**
 * The stages a key shows, one per drawing, in order. Null is a concept not planted yet.
 * Sapling stands for the one leaf the trees draw for sprout, seedling and sapling.
 */
export const KEY_STAGES = [null, "seed", "sapling", "blossom", "green-fruit", "ripe-fruit"] as const satisfies readonly (GrowthStage | null)[];

/** Said for a concept with only missed attempts so far: it has a sprout, not yet a solve. */
export const TRIED_NOT_SOLVED = "Tried, not solved yet";
/** Said for a concept whose recall has dulled (thirsty, wilting, withering, dormant). */
export const FADED = "Faded";

/** One line of a tree key: its words and the glyph(s) the trees draw for it. `faded` uses the dulled colours. */
export type KeyEntry = { label: string; stages: readonly (GrowthStage | null)[]; faded?: boolean };

/**
 * Every marker the trees draw, in key order: the one list both keys (Today and /tree) are built from.
 * Seedling and sapling are different drawings with one meaning, so "Practised" shows both. The saffron
 * "Check ready" ring is not a stage: each key adds it after these, around any glyph.
 */
export const KEY_ENTRIES: readonly KeyEntry[] = [
  { label: NOT_PLANTED, stages: [null] },
  { label: STAGE_MEANING.seed, stages: ["seed"] },
  { label: TRIED_NOT_SOLVED, stages: ["sprout"] },
  { label: STAGE_MEANING.sapling, stages: ["seedling", "sapling"] },
  { label: STAGE_MEANING.blossom, stages: ["blossom"] },
  { label: STAGE_MEANING["green-fruit"], stages: ["green-fruit"] },
  { label: STAGE_MEANING["ripe-fruit"], stages: ["ripe-fruit"] },
  { label: FADED, stages: ["sapling"], faded: true },
];

/** A stage in the key's words: "Recalled", or "Not planted" for no stage. */
export function stageWord(stage: GrowthStage | null): string {
  return stage ? STAGE_MEANING[stage] : NOT_PLANTED;
}

/** Picture and meaning together, for a stage shown in detail: "Blossom — recalled". */
export function stageName(stage: GrowthStage): string {
  const meaning = STAGE_MEANING[stage];
  return `${STAGE_PICTURE[stage]} — ${meaning.charAt(0).toLowerCase()}${meaning.slice(1)}`;
}

/** The accessible name of a stage glyph: "Blossom — recalled", "Not planted", plus "needs an earlier concept first" when soft-gated. */
export function glyphName(stage: GrowthStage | null, needsFirst = false): string {
  const name = stage ? stageName(stage) : NOT_PLANTED;
  return needsFirst ? `${name}, needs an earlier concept first` : name;
}
