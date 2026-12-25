/**
 * Fill in catalog fields an older API leaves out, so the web app survives version skew.
 *
 * The web app and the API deploy separately. A preview web build can talk to the production
 * API, and a production web deploy can land before its API. An older API sends catalog entries
 * without `domain`, `areas` or `outline`. Without them the skill tree would crash. With these
 * defaults it draws every skill and fills in leaves from the learner's planted beds.
 */
import { firstCheckOpensAt } from "@/lib/plant/evidence";
import type { ApiArea, ApiCatalogSkill, ApiConcept, ApiGarden, ApiMemory } from "./types";

export const FALLBACK_DOMAIN = "Other";

type RawCatalogSkill = Partial<ApiCatalogSkill> & Pick<ApiCatalogSkill, "id">;

export function normalizeGarden(raw: ApiGarden): ApiGarden {
  const beds = new Map((raw.beds ?? []).map((b) => [b.skill.id, b]));
  const catalog = ((raw.catalog ?? []) as RawCatalogSkill[]).map((s): ApiCatalogSkill => {
    const bed = beds.get(s.id);
    const outline =
      s.outline ?? bed?.concepts.map((c) => ({ id: c.id, title: c.title, summary: c.summary })) ?? [];
    // A bed's single implicit area shares the skill's id; the tree skips that level.
    const bedAreas: ApiArea[] = (bed?.areas ?? []).filter((a) => a.id !== s.id);
    return {
      id: s.id,
      title: s.title ?? s.id,
      summary: s.summary ?? "",
      concepts: s.concepts ?? outline.length,
      planted: s.planted ?? !!bed?.planted,
      domain: s.domain?.trim() || FALLBACK_DOMAIN,
      areas: s.areas ?? (s.outline ? [] : bedAreas),
      outline,
    };
  });
  // An older API lists every due check and has no away skills: show the first three, count the rest.
  const due = raw.due ?? [];
  const waiting = raw.waiting ?? Math.max(0, due.length - 3);
  return { ...raw, beds: raw.beds ?? [], catalog, due: due.slice(0, 3), waiting, away: raw.away ?? [] };
}

/**
 * The catalog skill a concept belongs to. Practice uses it to ask before planting a skill the
 * learner hasn't chosen. Null when the catalog doesn't list the concept (an older API, or a bad link).
 */
export function skillForConcept(
  garden: ApiGarden,
  conceptId: string,
): { skill: ApiCatalogSkill; concept: ApiCatalogSkill["outline"][number] } | null {
  for (const skill of garden.catalog) {
    const concept = skill.outline.find((c) => c.id === conceptId);
    if (concept) return { skill, concept };
  }
  return null;
}

/**
 * When a concept's next check really opens: the later of the scheduler's due time and a day after
 * the last practice or answer seen (the API's rule). Practising moves the second, so this can be
 * later than `memory.due_at`. Every sentence naming when a check opens reads this.
 */
export function checkOpensAt(memory: ApiMemory): number {
  const due = Date.parse(memory.due_at);
  const gap = firstCheckOpensAt(memory);
  return gap !== null && Number.isFinite(gap) ? Math.max(due, gap) : due;
}

/** A skill's own rest: the learner paused or removed the whole skill (calm check list). */
export type SkillRest = { paused_until?: string | null; removed?: boolean };

/**
 * When a concept's next check opens, after the learner's answer to a recall nudge: never while it or its whole
 * skill is removed from recall, and not before its own or its skill's pause ends (follow-up review N11). Null when
 * it has no memory yet or was removed.
 */
export function conceptCheckAt(concept: ApiConcept, skill?: SkillRest): number | null {
  if (!concept.memory || concept.removed || skill?.removed) return null;
  let at = checkOpensAt(concept.memory);
  if (concept.paused_until) at = Math.max(at, Date.parse(concept.paused_until));
  if (skill?.paused_until) at = Math.max(at, Date.parse(skill.paused_until));
  return at;
}

/** Why there's no check to take right now, so the empty state can say something true for this learner. */
export type CheckIdle =
  | { kind: "unplanted" }
  | { kind: "unstarted"; practice: { id: string; title: string } | null }
  | { kind: "waiting"; next: number; practice: { id: string; title: string } | null };

export function checkIdle(garden: ApiGarden): CheckIdle {
  if (garden.beds.length === 0) return { kind: "unplanted" };
  const bed = garden.beds.find((b) => b.suggested);
  const fresh = bed?.concepts.find((c) => c.id === bed.suggested);
  const practice = fresh ? { id: fresh.id, title: fresh.title } : null;
  const next = garden.beds
    .flatMap((b) => b.concepts.map((c) => conceptCheckAt(c, b)))
    .filter((d): d is number => d !== null)
    .sort((a, b) => a - b)[0];
  return next === undefined ? { kind: "unstarted", practice } : { kind: "waiting", next, practice };
}
