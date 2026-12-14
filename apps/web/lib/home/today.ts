/**
 * What the Today home shows, worked out from the garden payload alone.
 *
 * Nothing here schedules or grades: due state, recall and growth come from the
 * API and the plant lifecycle. These helpers only order, group and word them.
 * A fact the payload does not carry (such as why the learner was away) is
 * never guessed at.
 */
import { plantFor } from "@/lib/api/plant";
import type { ApiConcept, ApiGarden, ApiPlot } from "@/lib/api/types";
import { STAGE_LABEL, type HealthBand, type PlantState } from "@/lib/plant/lifecycle";
import type { SkillTree } from "@/lib/tree/catalog";

const DAY_MS = 86_400_000;

/** Health in plain words, for lists and tiles. Fading is said gently, and dormant always names the roots. */
export const HEALTH_WORDS: Record<HealthBand, string> = {
  lush: "recall strong",
  thirsty: "starting to fade",
  wilting: "faded for a while",
  withering: "faded a lot, roots hold",
  dormant: "dormant, roots alive",
};

/** A concept's stage and health in words: "Sapling, recall strong", "Seed, not tried yet". */
export function stateWords(concept: ApiConcept, state: PlantState): string {
  const stage = STAGE_LABEL[state.stage];
  if (concept.memory) return `${stage}, ${HEALTH_WORDS[state.health]}`;
  if (state.stageIndex === 0) return concept.suggested ? "Seed, suggested next" : "Seed, not tried yet";
  if (state.stageIndex === 1) return `${stage}, not solved yet`;
  return `${stage}, no check yet`;
}

export interface Placed {
  concept: ApiConcept;
  skillId: string;
  skillTitle: string;
  state: PlantState;
}

/** Every planted concept with its skill and plant state, by concept id. */
export function placeConcepts(garden: ApiGarden, now: number): Map<string, Placed> {
  const out = new Map<string, Placed>();
  for (const bed of garden.beds) {
    for (const concept of bed.concepts) {
      out.set(concept.id, {
        concept,
        skillId: bed.skill.id,
        skillTitle: bed.skill.title,
        state: plantFor(concept, now, garden.desired_retention),
      });
    }
  }
  return out;
}

/**
 * The checks that are ready, in the order the API lists them. That order is for
 * display only: /check still decides which question comes first.
 */
export function dueItems(garden: ApiGarden, now: number): Placed[] {
  const placed = placeConcepts(garden, now);
  const out: Placed[] = [];
  const seen = new Set<string>();
  for (const d of garden.due) {
    const p = placed.get(d.concept_id);
    if (p && !seen.has(p.concept.id)) {
      out.push(p);
      seen.add(p.concept.id);
    }
  }
  // A concept flagged due but missing from the list still counts.
  for (const p of placed.values()) if (p.concept.due && !seen.has(p.concept.id)) out.push(p);
  return out;
}

/** The concept the API suggests practising next, from the first bed that has one. */
export function suggestedNext(garden: ApiGarden, now: number): Placed | null {
  for (const bed of garden.beds) {
    const c = bed.concepts.find((x) => x.suggested) ?? (bed.suggested ? bed.concepts.find((x) => x.id === bed.suggested) : undefined);
    if (c) return { concept: c, skillId: bed.skill.id, skillTitle: bed.skill.title, state: plantFor(c, now, garden.desired_retention) };
  }
  return null;
}

export function dayStart(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

const WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "long" });
const SHORT_DATE = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
const LONG_DATE = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });

/** The learner's date for the page title: "Monday 14 December". */
export function todayLine(now: number): string {
  return LONG_DATE.format(now).replace(",", "");
}

/** A day's short date: "Tue 15 Dec". */
export function shortDate(t: number): string {
  return SHORT_DATE.format(t).replace(",", "");
}

/** "Later today", "Tomorrow", "Sunday", "Next Thursday" (a week or more away), then "In 3 weeks". */
export function dayLabel(t: number, now: number): string {
  const days = Math.round((dayStart(t) - dayStart(now)) / DAY_MS);
  if (days <= 0) return "Later today";
  if (days === 1) return "Tomorrow";
  if (days < 7) return WEEKDAY.format(t);
  if (days < 14) return `Next ${WEEKDAY.format(t)}`;
  return `In ${Math.round(days / 7)} weeks`;
}

export interface CheckDay {
  /** Start of the day, epoch ms on the learner's clock. */
  day: number;
  label: string;
  date: string;
  items: Placed[];
}

/**
 * Upcoming checks grouped by calendar day, soonest first. Only concepts with a
 * memory and not already due have a next check; `days` caps how many days show.
 */
export function nextCheckDays(garden: ApiGarden, now: number, days = 4): CheckDay[] {
  const upcoming = [...placeConcepts(garden, now).values()]
    .filter((p) => p.concept.memory && !p.concept.due)
    .map((p) => ({ p, at: Date.parse(p.concept.memory!.due_at) }))
    .sort((a, b) => a.at - b.at || a.p.concept.title.localeCompare(b.p.concept.title));
  const out: CheckDay[] = [];
  for (const { p, at } of upcoming) {
    const when = Math.max(at, now);
    const day = dayStart(when);
    let bucket = out.at(-1);
    if (!bucket || bucket.day !== day) {
      if (out.length === days) break;
      bucket = { day, label: dayLabel(when, now), date: shortDate(when), items: [] };
      out.push(bucket);
    }
    bucket.items.push(p);
  }
  return out;
}

/** When the soonest upcoming check falls due, or null when nothing has a memory yet. */
export function nextCheckAt(garden: ApiGarden): number | null {
  let best: number | null = null;
  for (const bed of garden.beds)
    for (const c of bed.concepts) {
      if (!c.memory || c.due) continue;
      const at = Date.parse(c.memory.due_at);
      if (best === null || at < best) best = at;
    }
  return best;
}

export interface BedCounts {
  /** Sapling or beyond: solved without help at least once. */
  alone: number;
  /** Seedling: solved, with help allowed. */
  withHelp: number;
  /** Sprout: tried, not solved yet. */
  tried: number;
  /** Seed: planted, not tried yet. */
  notTried: number;
  /** Checks ready now. */
  ready: number;
}

export function bedCounts(plot: ApiPlot, now: number, target: number): BedCounts {
  const counts: BedCounts = { alone: 0, withHelp: 0, tried: 0, notTried: 0, ready: 0 };
  for (const c of plot.concepts) {
    const s = plantFor(c, now, target).stageIndex;
    if (s >= 3) counts.alone++;
    else if (s === 2) counts.withHelp++;
    else if (s === 1) counts.tried++;
    else counts.notTried++;
    if (c.due) counts.ready++;
  }
  return counts;
}

/** The non-zero counts as number-and-words pairs, in reading order. */
export function countParts(counts: BedCounts): { n: number; words: string; due?: boolean }[] {
  const parts: { n: number; words: string; due?: boolean }[] = [
    { n: counts.alone, words: "solved alone" },
    { n: counts.withHelp, words: "solved with help" },
    { n: counts.tried, words: "tried, not solved yet" },
    { n: counts.notTried, words: "not tried yet" },
    { n: counts.ready, words: "ready for a check", due: true },
  ];
  return parts.filter((p) => p.n > 0);
}

export interface Topic {
  id: string;
  /** Null when the skill has a single unnamed part. */
  title: string | null;
  concepts: ApiConcept[];
}

/** A bed's concepts grouped by topic, in the API's order. Concepts in no topic come last, untitled. */
export function bedTopics(plot: ApiPlot): Topic[] {
  const byId = new Map(plot.concepts.map((c) => [c.id, c]));
  const used = new Set<string>();
  const out: Topic[] = [];
  for (const area of plot.areas) {
    const concepts = area.concepts.map((id) => byId.get(id)).filter((c): c is ApiConcept => !!c && !used.has(c.id));
    concepts.forEach((c) => used.add(c.id));
    if (concepts.length) out.push({ id: area.id, title: area.id === plot.skill.id ? null : area.title, concepts });
  }
  const rest = plot.concepts.filter((c) => !used.has(c.id));
  if (rest.length) out.push({ id: `${plot.skill.id}-rest`, title: null, concepts: rest });
  return out;
}

export interface WelcomeBack {
  daysAway: number;
  /** "9 weeks", "3 months". */
  away: string;
  /** Solved concepts whose recall is below strong. */
  faded: number;
  dormant: number;
}

/**
 * A return after time away, from the last recorded attempt or check. Null for a
 * learner who has done nothing yet or was here within `minDays`.
 */
export function welcomeBack(garden: ApiGarden, now: number, minDays = 14): WelcomeBack | null {
  let last = -Infinity;
  for (const bed of garden.beds)
    for (const c of bed.concepts) {
      for (const a of c.attempts) last = Math.max(last, Date.parse(a.at));
      if (c.memory) last = Math.max(last, Date.parse(c.memory.last_review_at));
    }
  if (!Number.isFinite(last)) return null;
  const daysAway = Math.floor((now - last) / DAY_MS);
  if (daysAway < minDays) return null;
  let faded = 0;
  let dormant = 0;
  for (const p of placeConcepts(garden, now).values()) {
    if (!p.concept.memory) continue;
    if (p.state.health !== "lush") faded++;
    if (p.state.health === "dormant") dormant++;
  }
  const weeks = Math.round(daysAway / 7);
  const away = daysAway < 91 ? `${weeks} ${weeks === 1 ? "week" : "weeks"}` : `${Math.round(daysAway / 30)} months`;
  return { daysAway, away, faded, dormant };
}

/** The welcome note's words. Says what faded only when something did. */
export function welcomeLine(w: WelcomeBack): string {
  const n = (k: number) => `${k} ${k === 1 ? "concept" : "concepts"}`;
  if (w.faded === 0) return `You were away ${w.away}. Nothing faded while you were away, and every stage you earned is kept.`;
  const what =
    w.dormant === 0
      ? `${n(w.faded)} faded.`
      : w.dormant === w.faded
        ? `${n(w.faded)} went dormant.`
        : `${n(w.faded)} faded, and ${w.dormant} of them went dormant.`;
  return `You were away ${w.away}. ${what} Every stage you earned is kept, and one check with no help wakes each one.`;
}

/**
 * Where a search result goes from Today: a planted concept or skill opens its
 * skill bed; anything else opens the skill tree at that place, where it can be planted.
 */
export function searchHref(tree: SkillTree, nodeId: string, planted: ReadonlySet<string>): string {
  const node = tree.nodes.get(nodeId);
  if (!node || node.kind === "root") return "/tree";
  if (node.skillId && planted.has(node.skillId)) {
    if (node.kind === "skill" && node.conceptId) return `/skills/${node.skillId}?c=${node.conceptId}`;
    if (node.kind === "subarea") return `/skills/${node.skillId}`;
  }
  return `/tree?at=${encodeURIComponent(nodeId)}`;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
