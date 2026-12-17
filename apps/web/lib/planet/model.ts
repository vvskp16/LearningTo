/**
 * The skill tree as a planet of islands. Every group that holds concepts directly (a skill's named part, or a
 * skill without parts) is one island; its concepts grow on it in catalog order. The catalog decides the shape;
 * a learner's progress only decides how each plant looks and how green each island is.
 */
import { GROWTH_STAGES } from "@/lib/plant/lifecycle";
import { pathTo, ROOT_ID, type SkillTree, type TreeNode } from "@/lib/tree/catalog";
import type { LeafStatus } from "@/lib/tree/leaf";

/** How far a concept has grown: 0 not planted, 1 seed up to 7 ripe fruit. */
export type StageIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
export const MAX_STAGE = 7;

/** The colour family a plant's status line and map dot use. */
export type PlantKind = "none" | "seed" | "grow" | "bloom" | "green" | "ripe" | "wilt";

export interface PlanetPlant {
  /** The concept's tree node id (k-…). */
  id: string;
  title: string;
  stage: StageIndex;
  /** Memory has faded far enough that the plant droops; one recall check brings it back. */
  wilted: boolean;
  /** A recall check is ready now. */
  due: boolean;
  kind: PlantKind;
  /** The status line under the name, in the words the rest of the app uses. */
  line: string;
}

export interface PlanetIsland {
  /** The group's tree node id (t-… or s-…). */
  id: string;
  title: string;
  /** The skill it belongs to, for names like "Rhythm · Read sheet music". */
  skillTitle: string;
  plants: PlanetPlant[];
  /** Stages earned over stages possible, 0 to 1. */
  progress: number;
  due: number;
}

export interface PlanetModel {
  islands: PlanetIsland[];
  byId: Map<string, PlanetIsland>;
  /** Island id for each concept node id. */
  islandOf: Map<string, string>;
}

const WILTED = new Set(["wilting", "withering", "dormant"]);

export function stageIndex(leaf: LeafStatus | undefined): StageIndex {
  if (!leaf?.stage) return 0;
  return (GROWTH_STAGES.indexOf(leaf.stage) + 1) as StageIndex;
}

export function kindOf(stage: StageIndex, wilted: boolean): PlantKind {
  if (stage === 0) return "none";
  if (wilted) return "wilt";
  if (stage === 1) return "seed";
  if (stage <= 4) return "grow";
  return stage === 5 ? "bloom" : stage === 6 ? "green" : "ripe";
}

/** Groups that hold concepts directly, in catalog order. */
export function islandNodes(tree: SkillTree): TreeNode[] {
  const out: TreeNode[] = [];
  const walk = (id: string) => {
    const n = tree.nodes.get(id)!;
    if (n.kind === "skill") return;
    if (n.childIds.some((c) => tree.nodes.get(c)!.kind === "skill")) out.push(n);
    n.childIds.forEach(walk);
  };
  walk(tree.rootId);
  return out;
}

export function buildPlanet(tree: SkillTree, leaves: Map<string, LeafStatus>, needs: Map<string, string>): PlanetModel {
  const islands: PlanetIsland[] = [];
  const byId = new Map<string, PlanetIsland>();
  const islandOf = new Map<string, string>();
  for (const node of islandNodes(tree)) {
    const skill = pathTo(tree, node.id).find((n) => n.kind === "subarea");
    const plants: PlanetPlant[] = node.childIds
      .map((cid) => tree.nodes.get(cid)!)
      .filter((n) => n.kind === "skill")
      .map((n) => {
        const leaf = leaves.get(n.conceptId!);
        const stage = stageIndex(leaf);
        const wilted = stage > 0 && !!leaf?.health && WILTED.has(leaf.health);
        const need = stage <= 1 ? needs.get(n.conceptId!) : undefined;
        return {
          id: n.id,
          title: n.title,
          stage,
          wilted,
          due: !!leaf?.due,
          kind: kindOf(stage, wilted),
          line: need ?? leaf?.label ?? "Not planted",
        };
      });
    const earned = plants.reduce((s, p) => s + p.stage, 0);
    const island: PlanetIsland = {
      id: node.id,
      title: node.title,
      skillTitle: skill && skill.id !== node.id ? skill.title : "",
      plants,
      progress: plants.length ? earned / (plants.length * MAX_STAGE) : 0,
      due: plants.filter((p) => p.due).length,
    };
    islands.push(island);
    byId.set(island.id, island);
    for (const p of plants) islandOf.set(p.id, island.id);
  }
  return { islands, byId, islandOf };
}

/** What the planet shows for a selection in the tree: the whole planet, some islands, one island, or one plant. */
export type PlanetView =
  | { mode: "overview"; islands: string[] }
  | { mode: "island"; island: string; plant: string | null };

export function viewFor(tree: SkillTree, model: PlanetModel, selectedId: string): PlanetView {
  if (model.byId.has(selectedId)) return { mode: "island", island: selectedId, plant: null };
  const isl = model.islandOf.get(selectedId);
  if (isl) return { mode: "island", island: isl, plant: selectedId };
  if (selectedId === ROOT_ID || !tree.nodes.has(selectedId)) return { mode: "overview", islands: [] };
  // An area, or a skill with parts: face its islands.
  const inside = model.islands.filter((i) => pathTo(tree, i.id).some((n) => n.id === selectedId)).map((i) => i.id);
  return { mode: "overview", islands: inside };
}
