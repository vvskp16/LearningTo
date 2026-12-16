/**
 * How one concept connects to the others in its skill: what it builds on ("Needs first") and what
 * builds on it ("Opens next"). Read from each concept's `prerequisites`, the same data the skill
 * bed shows as "Builds on". Words only: a prerequisite never locks anything, the learner may open any concept.
 * A skill that is not planted has no concept data here, so it has no links to show.
 */
import type { ApiGarden } from "@/lib/api/types";

export interface ConceptLink {
  id: string;
  title: string;
  /** The learner has started it (it has a memory), so it no longer needs doing first. */
  practised: boolean;
}

export interface ConceptLinks {
  /** False when the concept's skill is not planted, so nothing is known about its links. */
  known: boolean;
  needsFirst: ConceptLink[];
  opensNext: ConceptLink[];
}

export function conceptLinks(garden: ApiGarden, conceptId: string): ConceptLinks {
  const bed = garden.beds.find((b) => b.concepts.some((c) => c.id === conceptId));
  const concept = bed?.concepts.find((c) => c.id === conceptId);
  if (!bed || !concept) return { known: false, needsFirst: [], opensNext: [] };
  const byId = new Map(bed.concepts.map((c) => [c.id, c]));
  const link = (id: string): ConceptLink[] => {
    const c = byId.get(id);
    return c ? [{ id, title: c.title, practised: !!c.memory }] : [];
  };
  return {
    known: true,
    needsFirst: concept.prerequisites.flatMap(link),
    opensNext: bed.concepts.filter((c) => c.prerequisites.includes(conceptId)).flatMap((c) => link(c.id)),
  };
}

/** "A", "A and B", "A, B and C": a plain list of titles. */
export function linkNames(links: readonly ConceptLink[]): string {
  const t = links.map((l) => l.title);
  return t.length < 2 ? t.join("") : `${t.slice(0, -1).join(", ")} and ${t.at(-1)}`;
}
