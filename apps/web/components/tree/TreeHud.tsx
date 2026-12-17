import Link from "next/link";
import { GROWTH_STAGES } from "@/lib/plant/lifecycle";
import { checksReady } from "@/lib/home/mission";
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
 * The night view's header line, beside the search: how far the skill in view has grown, the checks that are
 * ready, and the learner. Shown only in the wide night view, where the page header gives it room.
 */
export function TreeHud({
  tree,
  leaves,
  at,
  due,
  name,
}: {
  tree: SkillTree;
  leaves: Map<string, LeafStatus>;
  at: string;
  due: number;
  name: string;
}) {
  const path = pathTo(tree, at);
  const scope = path.find((n) => n.kind === "subarea") ?? path[path.length - 1];
  const { earned, total } = stagesEarned(tree, leaves, scope.id);
  const initial = name.trim().charAt(0).toUpperCase();
  return (
    <div className="tree-hud" aria-label="Progress and checks">
      {total > 0 && (
        <p className="tree-hud-stages">
          <span>
            Stages earned: <b>{earned} of {total}</b>
            <span className="sr-only"> in {scope.title}</span>
          </span>
          <span className="tree-hud-bar" aria-hidden="true">
            <span style={{ width: `${Math.round((earned / total) * 100)}%` }} />
          </span>
        </p>
      )}
      {due > 0 ? (
        <Link href="/check" className="tree-hud-checks">
          <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
          {checksReady(due)}
        </Link>
      ) : (
        <span className="tree-hud-checks" data-none="true">No checks due</span>
      )}
      <Link href="/" className="tree-hud-me" aria-label={name.trim() ? `Today, ${name}` : "Today"} title="Today">
        {initial || (
          <svg viewBox="0 0 20 20" width={18} height={18} aria-hidden="true" fill="currentColor"><circle cx="10" cy="7" r="3.6" /><path d="M3.5 17.5a6.5 6.5 0 0 1 13 0z" /></svg>
        )}
      </Link>
    </div>
  );
}
