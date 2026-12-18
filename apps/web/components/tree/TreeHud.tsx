import { GROWTH_STAGES } from "@/lib/plant/lifecycle";
import { pathTo, type SkillTree } from "@/lib/tree/catalog";
import type { LeafStatus } from "@/lib/tree/leaf";

/** Stages earned across the concepts under a node: each concept can earn every growth stage once. */
export function stagesEarned(tree: SkillTree, leaves: Map<string, LeafStatus>, id: string): { earned: number; total: number } {
  let earned = 0;
  let total = 0;
  const walk = (nid: string) => {
    const n = tree.nodes.get(nid)!;
    if (n.conceptId) {
      total += GROWTH_STAGES.length;
      const st = leaves.get(n.conceptId)?.stage;
      if (st) earned += GROWTH_STAGES.indexOf(st) + 1;
    }
    n.childIds.forEach(walk);
  };
  walk(id);
  return { earned, total };
}

/**
 * A quiet line beside the view switch in the island view: how far the skill in view has grown. Checks that are
 * ready are today's task, so they live in the Today card, not here.
 */
export function TreeHud({
  tree,
  leaves,
  at,
}: {
  tree: SkillTree;
  leaves: Map<string, LeafStatus>;
  at: string;
}) {
  const path = pathTo(tree, at);
  const scope = path.find((n) => n.kind === "subarea") ?? path[path.length - 1];
  const { earned, total } = stagesEarned(tree, leaves, scope.id);
  if (total === 0) return null;
  return (
    <div className="tree-hud">
      <p className="tree-hud-stages">
        <span>
          <b>{Math.round((earned / total) * 100)}%</b> grown
          <span className="sr-only"> in {scope.title}</span>
        </span>
        <span className="tree-hud-bar" aria-hidden="true">
          <span style={{ width: `${Math.round((earned / total) * 100)}%` }} />
        </span>
      </p>
    </div>
  );
}
