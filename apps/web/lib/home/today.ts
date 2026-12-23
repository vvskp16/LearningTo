/**
 * What the Today home shows, worked out from the garden payload alone.
 *
 * Nothing here schedules or grades: due state, recall and growth come from the
 * API and the plant lifecycle. These helpers only order, group and word them.
 * A fact the payload does not carry (such as why the learner was away) is
 * never guessed at.
 */
import { checkOpensAt, conceptCheckAt } from "@/lib/api/garden";
import { plantFor, whenDue } from "@/lib/api/plant";
import type { ApiConcept, ApiGarden, ApiPlot } from "@/lib/api/types";
import type { PlantState } from "@/lib/plant/lifecycle";
import type { SkillTree } from "@/lib/tree/catalog";
import { gardenProgress } from "@/lib/tree/garden-progress";
import type { LeafStatus } from "@/lib/tree/leaf";

const DAY_MS = 86_400_000;
/** Blossom: the first stage only a held check earns. */
const HELD_STAGE_INDEX = 4;

/** Kept here so Today's code reads in one place; the phrases live with the plant status. */
export { HEALTH_WORDS, statusPhrase as stateWords } from "@/lib/plant/status";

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

/**
 * Why Today offers a concept to practise next:
 * - `relearn`: its latest check missed and it has not been practised since (journey J4, relearn after a miss).
 * - `next`: the API's suggestion, the next concept in the learner's beds.
 */
export type NextReason = "relearn" | "next";

export interface Suggestion extends Placed {
  reason: NextReason;
}

/**
 * When a concept's latest check missed ("not yet") and nothing has been practised
 * since, the time of that check; otherwise null. Read from recorded attempts only.
 */
export function missedCheckAt(concept: ApiConcept): number | null {
  let check: { at: number; missed: boolean } | null = null;
  let practised = -Infinity;
  for (const a of concept.attempts) {
    const at = Date.parse(a.at);
    if (a.kind === "check") {
      if (!check || at >= check.at) check = { at, missed: a.outcome === "not-yet" };
    } else practised = Math.max(practised, at);
  }
  return check && check.missed && practised <= check.at ? check.at : null;
}

/**
 * The concept to practise next. A concept whose last check missed comes first, as
 * long as it is not due again: relearning it with help is the way back. The most
 * recent miss wins. Otherwise the API's suggestion, from the first bed that has one.
 */
export function suggestedNext(garden: ApiGarden, now: number): Suggestion | null {
  let relearn: { at: number; s: Suggestion } | null = null;
  for (const bed of garden.beds)
    for (const c of bed.concepts) {
      if (c.due) continue;
      const at = missedCheckAt(c);
      if (at !== null && (!relearn || at > relearn.at)) relearn = { at, s: placedIn(garden, bed, c, now, "relearn") };
    }
  if (relearn) return relearn.s;
  for (const bed of garden.beds) {
    const c = bed.concepts.find((x) => x.suggested) ?? (bed.suggested ? bed.concepts.find((x) => x.id === bed.suggested) : undefined);
    if (c) return placedIn(garden, bed, c, now, "next");
  }
  return null;
}

function placedIn(garden: ApiGarden, bed: ApiPlot, c: ApiConcept, now: number, reason: NextReason): Suggestion {
  return { concept: c, skillId: bed.skill.id, skillTitle: bed.skill.title, state: plantFor(c, now, garden.desired_retention), reason };
}

/**
 * When a check opens, as the words after "Next check:": "tomorrow from 8:56 AM", "Saturday
 * 19 Dec from 8:56 AM", "in 2 weeks, Sat 2 Jan". The weekday is never said twice.
 */
export function opensWhen(at: number, now: number): string {
  const w = whenDue(at, now);
  if (w === "now" || w.startsWith("today") || w.startsWith("tomorrow")) return w;
  if (w.startsWith("on ")) return w.replace(/^on (\w+)/, `$1 ${DAY_MONTH.format(at)}`);
  return `${w}, ${shortDate(at)}`;
}

/** "Next check: tomorrow from 8:56 AM." */
export const nextCheckLine = (at: number, now: number) => `Next check: ${opensWhen(at, now)}.`;

/**
 * The line Today shows wherever it offers a concept whose last check missed. The date is the real
 * one; the rule is said as a consequence, so it holds whatever the date turns out to be.
 */
export function relearnLine(concept: ApiConcept, now: number): string {
  const at = concept.memory ? checkOpensAt(concept.memory) : null;
  const when = at === null ? "" : ` ${nextCheckLine(at, now)}`;
  return `Your last check missed this one. A few problems with help now.${when} Practising first can move it later, to a day after you practise.`;
}

/** What a first check needs, for a concept with no memory yet. Never promises a date. */
export const FIRST_CHECK_RULE = "Its first check opens no sooner than a day after you last practise it.";

export function dayStart(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

const WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "long" });
const SHORT_DATE = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
const DAY_MONTH = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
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
    .filter((p) => !p.concept.due)
    .flatMap((p) => {
      const at = conceptCheckAt(p.concept, garden.beds.find((b) => b.skill.id === p.skillId));
      return at === null ? [] : [{ p, at }];
    })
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
      if (c.due) continue;
      const at = conceptCheckAt(c, bed);
      if (at === null) continue;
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
  /** Concepts that had held a check (Blossom or beyond) and whose recall is now below strong. Practice alone never "faded". */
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
    if (p.state.stageIndex >= HELD_STAGE_INDEX && p.state.health !== "lush") faded++;
    if (p.state.health === "dormant") dormant++;
  }
  const weeks = Math.round(daysAway / 7);
  const away = daysAway < 91 ? `${weeks} ${weeks === 1 ? "week" : "weeks"}` : `${Math.round(daysAway / 30)} months`;
  return { daysAway, away, faded, dormant };
}

/**
 * The welcome note's words, after "Welcome back." Short, because the check card
 * under it already says what a check is and lists each concept's state.
 */
export function welcomeLine(w: WelcomeBack): string {
  if (w.faded === 0) return `You were away ${w.away}. Nothing faded, and every stage you earned is kept.`;
  return `You were away ${w.away}, and ${w.faded} ${w.faded === 1 ? "concept" : "concepts"} faded. Every stage you earned is kept, and one check brings each one back.`;
}

/**
 * Where a search result goes from Today: a planted concept or skill opens its
 * skill bed; anything else opens the skill tree at that place, where it can be planted.
 */
export function searchHref(tree: SkillTree, nodeId: string, planted: ReadonlySet<string>): string {
  const node = tree.nodes.get(nodeId);
  if (!node || node.kind === "root") return "/";
  if (node.skillId && planted.has(node.skillId)) {
    if (node.kind === "skill" && node.conceptId) return `/skills/${node.skillId}?c=${node.conceptId}`;
    if (node.kind === "subarea") return `/skills/${node.skillId}`;
  }
  return `/?at=${encodeURIComponent(nodeId)}`;
}

export interface AreaSummary {
  /** The area's node id on the skill tree, for `/?at=`. */
  id: string;
  title: string;
  /** Concepts the catalog offers in this area. */
  concepts: number;
  planted: number;
  /** Solved at least once (seedling or beyond), solved with help or alone. A concept with only missed attempts is "Tried, not solved yet" and is not counted. */
  practised: number;
  /** Held at least one unaided check. */
  recalled: number;
  /** Checks ready now. */
  due: number;
}

/** Progress by area (Music, Math), in the skill tree's order, as counts the progress card words. */
export function areaSummaries(tree: SkillTree, leaves: ReadonlyMap<string, LeafStatus>): AreaSummary[] {
  const progress = gardenProgress(tree, leaves, new Set());
  return (tree.nodes.get(tree.rootId)?.childIds ?? []).map((id) => {
    const node = tree.nodes.get(id)!;
    const p = progress.get(id)!;
    return { id, title: node.title, concepts: node.leaves, planted: p.planted, practised: p.practised, recalled: p.recalled, due: p.due };
  });
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
