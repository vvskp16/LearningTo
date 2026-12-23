/**
 * Today's mission: the one next step at the top of Today, chosen from the
 * learner's state. It words what the garden payload says; it never schedules,
 * grades or guesses. The hero card shows it, and it holds the page's only
 * saffron action.
 */
import type { ApiGarden } from "@/lib/api/types";
import type { GrowthStage } from "@/lib/plant/lifecycle";
import { stageWord } from "@/lib/plant/stage-words";
import { dueItems, FIRST_CHECK_RULE, nextCheckAt, nextCheckLine, plural, relearnLine, suggestedNext, welcomeBack, type Suggestion } from "./today";

export type MissionKind =
  | "first-visit"
  | "welcome-back-with-checks"
  | "checks-ready"
  | "practise-next"
  | "all-clear-just-planted"
  | "all-clear";

/** A link, or an in-page jump that also moves focus to `focus` (an element id). */
export type MissionCta =
  | { label: string; href: string; ariaLabel?: string }
  | { label: string; href: string; focus: string; ariaLabel?: string };

export interface Mission {
  kind: MissionKind;
  heading: string;
  body: string;
  /** An optional second line, such as how many checks a welcome back leads to. */
  detail?: string;
  /** Concept names inside `detail`, so the page can keep each one on a single line. */
  detailNames?: string[];
  /** The concept this step is about, so the hero tree can open on its branch. */
  conceptId?: string;
  cta: MissionCta;
}

/** Where the first-session chooser starts on Today. */
export const FIRST_SESSION_ID = "first-h";
/** The skill beds on Today. */
export const SKILLS_ID = "skills-h";

/** "1 check ready", "3 checks ready": the one phrase for due checks across Today. */
export const checksReady = (n: number) => `${plural(n, "check")} ready`;
/** "Start 1 check", "Start 3 checks". */
export const startChecks = (n: number) => `Start ${plural(n, "check")}`;
/** A run left part-way: "Continue checks · 2 left". */
export const continueChecks = (left: number) => `Continue checks · ${left} left`;

export function todayMission({
  garden,
  now,
  next = suggestedNext(garden, now),
}: {
  garden: ApiGarden;
  now: number;
  /** The concept to practise next: a missed check to relearn, else the API's suggestion. */
  next?: Suggestion | null;
}): Mission {
  if (garden.beds.length === 0) {
    return {
      kind: "first-visit",
      heading: "Start a skill you can keep",
      body: "Practise a skill with help, then come back after a gap to see what you can do on your own.",
      cta: { label: "Choose a skill", href: `#${FIRST_SESSION_ID}`, focus: FIRST_SESSION_ID },
    };
  }

  const due = dueItems(garden, now);
  const welcome = welcomeBack(garden, now);
  const checks = { label: startChecks(due.length), href: "/check" };

  if (due.length > 0 && welcome) {
    return {
      kind: "welcome-back-with-checks",
      heading: "Welcome back",
      body:
        welcome.faded > 0
          ? `${plural(welcome.faded, "concept")} faded while you were away; everything you earned is kept.`
          : `${plural(due.length, "check")} ${due.length === 1 ? "is" : "are"} ready after ${welcome.away} away; everything you earned is kept.`,
      detail: welcome.faded > 0 ? `${checksReady(due.length)}. Each is one new question, with no help.` : "Each is one new question, with no help.",
      conceptId: due[0].concept.id,
      cta: checks,
    };
  }
  if (due.length > 0) {
    return {
      kind: "checks-ready",
      heading: checksReady(due.length),
      body: "Each is one new question, with no help. It shows what you can still do on your own.",
      detail: names(due.map((p) => p.concept.title)),
      detailNames: due.map((p) => p.concept.title),
      conceptId: due[0].concept.id,
      cta: checks,
    };
  }

  // Nothing is due. A welcome back still says that nothing earned was lost.
  const back = welcome ? `Welcome back after ${welcome.away}; everything you earned is kept. ` : "";
  const at = nextCheckAt(garden);
  const practise = next
    ? { label: "Try a problem", href: `/practice/${next.concept.id}`, ariaLabel: `Try a problem: ${next.concept.title}` }
    : null;
  const skills = { label: "See your skills", href: `#${SKILLS_ID}`, focus: SKILLS_ID };

  // A check missed and not practised since: relearning it with help is the way back (J4).
  if (next?.reason === "relearn" && practise) {
    return {
      kind: "practise-next",
      heading: `Relearn ${next.concept.title}`,
      body: `${back}${relearnLine(next.concept, now)}`,
      detail: `In ${next.skillTitle}.`,
      conceptId: next.concept.id,
      cta: practise,
    };
  }

  if (at === null) {
    // No concept has a memory yet, so there has never been a check to clear.
    return {
      kind: "all-clear-just-planted",
      heading: next ? `Start with ${next.concept.title}` : "Practise a concept",
      body: `${back}Help is allowed. Solve it once. ${FIRST_CHECK_RULE}`,
      conceptId: next?.concept.id,
      cta: practise ?? skills,
    };
  }
  const opens = nextCheckLine(at, now);
  if (next && practise) {
    return {
      kind: "practise-next",
      heading: `Practise ${next.concept.title}`,
      body: `${back}Nothing to check today. ${opens} Until then, try ${next.concept.title} in ${next.skillTitle}, with help.`,
      conceptId: next.concept.id,
      cta: practise,
    };
  }
  return {
    kind: "all-clear",
    heading: "Nothing to check today",
    body: `${back}${opens}`,
    cta: skills,
  };
}

/** "A", "A and B", "A, B and C", "A, B, C and 2 more". */
export function names(list: string[], max = 3): string {
  if (list.length <= 1) return list.join("");
  if (list.length > max) return `${list.slice(0, max).join(", ")} and ${list.length - max} more`;
  return `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
}

/**
 * The hero tree's words for a lifecycle stage, matching its key: the tree draws
 * every stage between a bud and a blossom as a leaf.
 */
export function heroStageWord(stage: GrowthStage | null): string {
  return stageWord(stage);
}
