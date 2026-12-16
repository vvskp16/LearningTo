import type { ApiGarden } from "@/lib/api/types";
import type { SkillTree } from "./catalog";
import type { LeafStatus } from "./leaf";
import type { RecentEntry } from "./recent";

export interface GardenProgress {
  planted: number;
  practised: number;
  recalled: number;
  due: number;
  recent: boolean;
}

export function gardenProgress(tree: SkillTree, leaves: ReadonlyMap<string, LeafStatus>, recent: ReadonlySet<string>) {
  const byNode = new Map<string, GardenProgress>();
  function visit(id: string): GardenProgress {
    const node = tree.nodes.get(id)!;
    const leaf = node.conceptId ? leaves.get(node.conceptId) : undefined;
    const result = {
      planted: leaf?.stage ? 1 : 0,
      practised: (leaf?.state?.stageIndex ?? 0) > 1 ? 1 : 0,
      recalled: (leaf?.state?.checksPassed ?? 0) > 0 ? 1 : 0,
      due: leaf?.due ? 1 : 0,
      recent: node.conceptId ? recent.has(node.conceptId) : false,
    };
    for (const id of node.childIds) {
      const child = visit(id);
      result.planted += child.planted;
      result.practised += child.practised;
      result.recalled += child.recalled;
      result.due += child.due;
      result.recent ||= child.recent;
    }
    byNode.set(id, result);
    return result;
  }
  visit(tree.rootId);
  return byNode;
}

export function gardenRecents(tree: SkillTree, garden: ApiGarden, opened: readonly RecentEntry[]) {
  const latest = new Map(opened.map(({ conceptId, at }) => [conceptId, at]));
  for (const bed of garden.beds) {
    for (const concept of bed.concepts) {
      for (const attempt of concept.attempts) {
        const at = Date.parse(attempt.at);
        if (at > (latest.get(concept.id) ?? -Infinity)) latest.set(concept.id, at);
      }
    }
  }
  return [...latest]
    .filter(([id]) => tree.byConcept.has(id))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id]) => id);
}

export function focusConcepts(tree: SkillTree, garden: ApiGarden, recent: readonly string[], next: string | undefined) {
  const focus = new Map<string, "Check due" | "Up next" | "Recently opened">();
  const ordered = [...garden.due].sort((a, b) => a.recall - b.recall);
  const due = new Set(ordered.map(({ concept_id }) => concept_id));
  const add = (concept: string | undefined) => {
    const id = concept ? tree.byConcept.get(concept) : undefined;
    if (concept && id && !focus.has(id) && focus.size < 3) focus.set(id, due.has(concept) ? "Check due" : concept === next ? "Up next" : "Recently opened");
  };
  add(ordered[0]?.concept_id);
  add(next);
  recent.forEach(add);
  ordered.forEach(({ concept_id }) => add(concept_id));
  return [...focus].map(([id, reason]) => ({ node: tree.nodes.get(id)!, reason }));
}
