/**
 * How a concept connects to its neighbours in a skill, and what to do next.
 * Prerequisite data exists only for planted skills (the API sends it with each
 * bed's concepts), so an unplanted concept has no relations to show.
 * "Needs first" is soft: it informs, it never blocks.
 */
import type { ApiConcept } from "@/lib/api/types";
import { GROWTH_STAGES } from "@/lib/plant/lifecycle";
import { stageGoal } from "@/lib/plant/stage-words";
import type { LeafStatus } from "./leaf";

export interface Relations {
  /** Concepts this one builds on, all of them. */
  needsFirst: ApiConcept[];
  /** The subset of those not practised yet. */
  unpractised: ApiConcept[];
  /** Concepts that list this one as a prerequisite. */
  opensNext: ApiConcept[];
}

export function conceptRelations(conceptId: string, progress: Map<string, ApiConcept>, practised: (id: string) => boolean): Relations {
  const concept = progress.get(conceptId);
  const needsFirst = (concept?.prerequisites ?? []).flatMap((id) => progress.get(id) ?? []);
  const opensNext = [...progress.values()].filter((c) => c.prerequisites.includes(conceptId));
  return { needsFirst, unpractised: needsFirst.filter((c) => !practised(c.id)), opensNext };
}

/** "Needs A first", "Needs A and B first", "Needs A, B and 1 more first"; null when nothing is missing. */
export function needsFirstLine(unpractised: { title: string }[]): string | null {
  if (unpractised.length === 0) return null;
  const t = unpractised.map((c) => c.title);
  if (t.length === 1) return `Needs ${t[0]} first`;
  if (t.length === 2) return `Needs ${t[0]} and ${t[1]} first`;
  return `Needs ${t[0]}, ${t[1]} and ${t.length - 2} more first`;
}

/** The label on the tree and in the card: the soft hint only while the concept itself is not practised. */
export function softNeedsLine(leaf: LeafStatus, unpractised: { title: string }[]): string | null {
  return leaf.stage === null || leaf.stage === "seed" ? needsFirstLine(unpractised) : null;
}

/** The one thing to do next, in a sentence. */
export function nextStep(leaf: LeafStatus, concept: ApiConcept | undefined, skillTitle: string): string {
  if (!concept) return `Plant ${skillTitle} to add this concept as a seed.`;
  if (concept.due) return "Recall it on your own, without help.";
  const i = leaf.stage ? GROWTH_STAGES.indexOf(leaf.stage) : -1;
  if (i >= 0 && i < GROWTH_STAGES.indexOf("blossom")) return stageGoal(GROWTH_STAGES[i + 1]);
  return leaf.checkLine ?? "Practise it to keep it fresh.";
}
