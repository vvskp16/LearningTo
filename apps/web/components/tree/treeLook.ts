/**
 * How the dark tree draws a concept's words and colour: the stage accent used on its status line and on the
 * mini-map, and whether its drawing is the faded one. Words come from `stage-words.ts` and `leaf.ts`; nothing here
 * decides a stage.
 */
import type { GrowthStage, HealthBand } from "@/lib/plant/lifecycle";
import { STAGE_PICTURE } from "@/lib/plant/stage-words";
import type { LeafStatus } from "@/lib/tree/leaf";

/** Health bands whose drawing is the dulled one (the same rule the stage glyphs use). */
export function isFaded(health: HealthBand | null): boolean {
  return health === "withering" || health === "dormant" || health === "wilting" || health === "thirsty";
}

/** Status-line colours on the dark scene, each at least 7:1 on the scene's background. */
export const ACCENT = {
  none: "#c3dcda",
  seed: "#f0cf9a",
  practised: "#a9ee9a",
  blossom: "#ffdcae",
  green: "#d0f59a",
  ripe: "#ffb09a",
  faded: "#ede0d0",
  due: "#ffd48a",
  needsFirst: "#d3e2e1",
} as const;

export function accentFor(leaf: LeafStatus | undefined, needsFirst: boolean): string {
  if (!leaf || !leaf.stage) return ACCENT.none;
  if (leaf.due) return ACCENT.due;
  if (isFaded(leaf.health)) return ACCENT.faded;
  if (needsFirst) return ACCENT.needsFirst;
  switch (leaf.stage) {
    case "seed":
      return ACCENT.seed;
    case "blossom":
      return ACCENT.blossom;
    case "green-fruit":
      return ACCENT.green;
    case "ripe-fruit":
      return ACCENT.ripe;
    default:
      return ACCENT.practised;
  }
}

/** The stage's picture word ("Blossom") that leads a status line, or "" before a skill is planted. */
export function pictureWord(stage: GrowthStage | null): string {
  return stage ? STAGE_PICTURE[stage] : "";
}
