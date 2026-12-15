import type { GrowthStage } from "@/lib/plant/lifecycle";

/** Deterministic randomness for the Today tree, so a concept keeps its shape between visits. */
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
