/**
 * Fill in catalog fields an older API leaves out, so the web app survives version skew.
 *
 * The web app and the API deploy separately. A preview web build can talk to the production
 * API, and a production web deploy can land before its API. An older API sends catalog entries
 * without `domain`, `areas` or `outline`. Without them the skill tree would crash. With these
 * defaults it draws every skill and fills in leaves from the learner's planted beds.
 */
import type { ApiArea, ApiCatalogSkill, ApiGarden } from "./types";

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
  return { ...raw, beds: raw.beds ?? [], catalog };
}
