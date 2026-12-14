import type { GrowthStage } from "@/lib/plant/lifecycle";
import type { SkillTree } from "./catalog";
import type { TreeGeometry } from "./geometry";

export type BotanicalPart = "leaf" | "flower" | "fruit";

export interface PartStyle {
  color: string;
  scale: number;
}

type Coordinates = readonly [number, number, number];

export interface PartOverride extends Partial<PartStyle> {
  /** In scene units, where one unit is roughly the length of a short twig. */
  offset?: Coordinates;
  /** Pitch, yaw, roll in radians. */
  rotation?: Coordinates;
}

export type GardenPalette = Record<BotanicalPart, PartStyle>;

export const GARDEN_PALETTE: GardenPalette = {
  leaf: { color: "#72b69a", scale: 1 },
  flower: { color: "#f4acae", scale: 1 },
  fruit: { color: "#d84e45", scale: 1 },
};

/** Use catalog node IDs to art-direct an area, skill, topic or individual concept. */
export const GARDEN_OVERRIDES: Record<string, Partial<Record<BotanicalPart, PartOverride>>> = {};

export function partStyle(path: readonly string[], part: BotanicalPart, palette: GardenPalette): PartStyle & PartOverride {
  return Object.assign({}, palette[part], ...path.map((id) => GARDEN_OVERRIDES[id]?.[part]));
}

export function seeded(seed: string) {
  let hash = 2166136261;
  for (const c of seed) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  return () => {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    return (hash >>> 0) / 4294967296;
  };
}

export function gardenCoordinates(tree: SkillTree, geometry: TreeGeometry): Map<string, Coordinates> {
  const coordinates = new Map<string, Coordinates>();
  const place = (id: string, parentDepth: number) => {
    const n = tree.nodes.get(id)!;
    const p = geometry.nodes.get(id)!;
    const random = seeded(id);
    const depth = n.parentId ? parentDepth + (random() - 0.5) * (n.kind === "area" ? 2.3 : 1.1) : 0;
    coordinates.set(id, [p.x / 100, -p.y / 100, depth]);
    for (const child of n.childIds) place(child, depth);
  };
  place(tree.rootId, 0);
  return coordinates;
}

/** Stage comes from learner evidence, independent of the appearance controls. */
export function ornament(stage: GrowthStage | null) {
  switch (stage) {
    case "seed": return "seed";
    case "sprout":
    case "seedling":
    case "sapling": return "leaf";
    case "blossom": return "flower";
    case "green-fruit":
    case "ripe-fruit": return "fruit";
    case null: return null;
  }
}
