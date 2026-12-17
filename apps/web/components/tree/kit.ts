/**
 * The painted art kit for the tree map: one shared set of sprites in `public/tree-kit/`, placed by the layout
 * engine. Every learner and every catalog size uses the same files, so they are fetched once and cached.
 * How the kit was made: `design/reference/tree/kit.md`.
 */
import type { GrowthStage } from "@/lib/plant/lifecycle";

export const KIT = "/tree-kit";
export const kitSrc = (name: string) => `${KIT}/${name}.webp`;

export type KitPlantName = GrowthStage | "wilted";

/**
 * Which plant sprite a concept shows. Not yet planted, or waiting on another concept, shows the seed: the lock
 * or the watering can says why, so the picture never carries the meaning by colour alone.
 */
export function kitPlantName(stage: GrowthStage | null, faded: boolean): KitPlantName {
  if (stage === null) return "seed";
  if (faded) return "wilted";
  return stage;
}

/** Leaf sprites by the engine's seeded leaf variant: near boughs get the bright greens, far ones the deep ones. */
export const NEAR_LEAF = ["leaf-2", "leaf-1", "leaf-4"] as const;
export const FAR_LEAF = ["leaf-5", "leaf-3", "leaf-5"] as const;
export const TIP_LEAF = ["cluster-3", "cluster-2", "cluster-3"] as const;

/** Everything the map can draw, for preloading the sprites that the first view needs. */
export const KIT_FILES = [
  "bark", "seed", "sprout", "seedling", "sapling", "blossom", "green-fruit", "ripe-fruit", "wilted",
  "leaf-1", "leaf-2", "leaf-3", "leaf-4", "leaf-5", "cluster-2", "cluster-3", "lock", "watering-can", "sparkle", "trunk",
] as const;

/**
 * The skill view's painted trunk and boughs on wide screens: one fixed picture, so the wood looks hand drawn as in
 * the target, with slots along its boughs where the concepts' plants stand. Coordinates are pixels in the picture.
 * `foot` is where the trunk leaves the bottom edge, as a share of the width. Slots come best first: the selected
 * concept takes the first, the rest follow in the skill's order. `topics` are where a topic's name runs along a bough.
 */
export const TRUNK_ART = {
  src: "trunk",
  w: 1536,
  h: 864,
  foot: 0.35,
  slots: [
    [1138, 397], [994, 170], [1168, 689], [972, 426], [480, 222], [262, 603], [894, 649],
    [706, 151], [122, 584], [1122, 114], [1308, 337], [1394, 648], [395, 132], [587, 278],
  ] as const,
  topics: [
    [520, 300, 40], [1010, 470, -8], [330, 650, -4],
  ] as const,
};
