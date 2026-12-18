import { describe, expect, it } from "vitest";
import { plantFor } from "@/lib/api/plant";
import type { ApiConcept, ApiGarden, ApiMemory, ApiPlot } from "@/lib/api/types";
import { DEMO_CATALOG } from "@/lib/tree/fixtures";
import { checksReady, heroStageWord, names, startChecks, todayMission } from "./mission";

// Monday 14 December 2026, mid-morning on the local clock.
const NOW = new Date(2026, 11, 14, 10).getTime();
const day = (d: number, h = 0) => new Date(2026, 11, d, h).toISOString();

function memory(dueAt: string, lastAt: string): ApiMemory {
  return { stability_days: 10, difficulty: 5, first_solved_at: lastAt, last_review_at: lastAt, last_recall_at: lastAt, due_at: dueAt, checks: 0, lapses: 0 };
}

function concept(id: string, over: Partial<ApiConcept> = {}): ApiConcept {
  return {
    id,
    title: `Concept ${id}`,
    summary: "",
    prerequisites: [],
    col: 0,
    row: 0,
    planted_at: day(1),
    attempts: [],
    memory: null,
    recall: null,
    can_check: false,
    due: false,
    ready: true,
    suggested: false,
    ...over,
  };
}

const solved = (id: string, at: string, dueAt: string, over: Partial<ApiConcept> = {}) =>
  concept(id, { attempts: [{ at, kind: "practice", outcome: "alone" }], memory: memory(dueAt, at), ...over });

function plot(concepts: ApiConcept[]): ApiPlot {
  return {
    now: new Date(NOW).toISOString(),
    skill: { id: "s", title: "Some skill", summary: "" },
    planted: true,
    planted_at: day(1),
    concepts,
    areas: [{ id: "s", title: "Some skill", summary: "", concepts: concepts.map((c) => c.id) }],
    edges: [],
    due_count: concepts.filter((c) => c.due).length,
    suggested: concepts.find((c) => c.suggested)?.id ?? null,
  };
}

const garden = (beds: ApiPlot[]): ApiGarden => ({
  now: new Date(NOW).toISOString(),
  learner: { id: "l", name: "", timezone: "UTC" },
  beds,
  due: [],
  catalog: DEMO_CATALOG,
  desired_retention: 0.9,
  time_travel: false,
});

describe("todayMission", () => {
  it("explains the product to a first visit and jumps to the skill chooser", () => {
    const m = todayMission({ garden: garden([]), now: NOW });
    expect(m.kind).toBe("first-visit");
    expect(m.body).toBe("Practise a skill with help, then come back after a gap to see what you can do on your own. The first check opens no sooner than a day later.");
    expect(m.cta).toEqual({ label: "Choose a skill", href: "#first-h", focus: "first-h" });
  });

  it("counts ready checks the same way in the heading and the action", () => {
    const g = garden([plot([solved("a", day(10), day(13), { due: true }), solved("b", day(11), day(13), { due: true })])]);
    const m = todayMission({ garden: g, now: NOW });
    expect(m.kind).toBe("checks-ready");
    expect(m.heading).toBe("2 checks ready");
    expect(m.detail).toBe("Concept a and Concept b");
    expect(m.cta).toEqual({ label: "Start 2 checks", href: "/check" });
  });

  it("welcomes back a learner whose concepts held a check and says what faded", () => {
    const held = (id: string, due: boolean) =>
      concept(id, {
        attempts: [
          { at: day(1), kind: "practice", outcome: "alone" },
          { at: day(3), kind: "check", outcome: "alone" },
        ],
        memory: memory(day(5), day(3)),
        due,
      });
    const g = garden([plot([held("a", true), held("b", false)])]);
    const later = NOW + 60 * 86_400_000;
    const m = todayMission({ garden: { ...g, now: new Date(later).toISOString() }, now: later });
    expect(m.kind).toBe("welcome-back-with-checks");
    expect(m.heading).toBe("Welcome back");
    expect(m.body).toMatch(/^\d+ concepts? faded while you were away; everything you earned is kept\.$/);
    expect(m.detail).toBe("1 check ready. Each is one new question, with no help.");
    expect(m.cta.label).toBe("Start 1 check");
  });

  it("says checks are ready, not faded, when nothing had held a check", () => {
    const g = garden([plot([solved("a", day(1), day(5), { due: true }), solved("b", day(1), day(5), { due: true }), solved("c", day(1), day(30))])]);
    const later = NOW + 60 * 86_400_000;
    const m = todayMission({ garden: { ...g, now: new Date(later).toISOString() }, now: later });
    expect(m.kind).toBe("welcome-back-with-checks");
    expect(m.body).toMatch(/^2 checks are ready after \d+ weeks away; everything you earned is kept\.$/);
    expect(m.body).not.toMatch(/faded/);
    expect(m.detail).toBe("Each is one new question, with no help.");
  });

  it("never says checks are clear to someone who has never had one", () => {
    const g = garden([plot([concept("a", { suggested: true }), concept("b")])]);
    const m = todayMission({ garden: g, now: NOW });
    expect(m.kind).toBe("all-clear-just-planted");
    expect(m.heading).toBe("Start with Concept a");
    expect(m.body).toContain("first check opens no sooner than a day after you last practise it");
    expect(m.body).not.toMatch(/clear|nothing to check/i);
    expect(m.cta).toEqual({ label: "Try a problem", href: "/practice/a", ariaLabel: "Try a problem: Concept a" });
  });

  it("names the suggested concept and when the next check opens when nothing is due", () => {
    const g = garden([plot([solved("a", day(13), day(16)), concept("b", { suggested: true })])]);
    const m = todayMission({ garden: g, now: NOW });
    expect(m.kind).toBe("practise-next");
    expect(m.heading).toBe("Practise Concept b");
    expect(m.body).toContain("Next check: Wednesday 16 Dec.");
    expect(m.cta.href).toBe("/practice/b");
  });

  it("follows the page's own next concept, such as one just planted", () => {
    const b = concept("b");
    const g = garden([plot([concept("a", { suggested: true }), b])]);
    const next = { concept: b, skillId: "s", skillTitle: "Some skill", state: plantFor(b, NOW, 0.9), reason: "next" as const };
    expect(todayMission({ garden: g, now: NOW, next }).cta.href).toBe("/practice/b");
  });

  it("offers to relearn a concept whose last check missed, before anything new", () => {
    const missed = solved("a", day(10), day(16), {
      attempts: [
        { at: day(10), kind: "practice", outcome: "alone" },
        { at: day(13, 9), kind: "check", outcome: "not-yet" },
      ],
    });
    const g = garden([plot([missed, concept("b", { suggested: true })])]);
    const m = todayMission({ garden: g, now: NOW });
    expect(m.kind).toBe("practise-next");
    expect(m.heading).toBe("Relearn Concept a");
    expect(m.body).toBe(
      "Your last check missed this one. A few problems with help now. Next check: Wednesday 16 Dec. Practising first can move it later, to a day after you practise.",
    );
    expect(m.cta).toEqual({ label: "Try a problem", href: "/practice/a", ariaLabel: "Try a problem: Concept a" });
  });

  it("is all clear only after a check has been scheduled and nothing is left to practise", () => {
    const g = garden([plot([solved("a", day(13), day(16))])]);
    const m = todayMission({ garden: g, now: NOW });
    expect(m.kind).toBe("all-clear");
    expect(m.heading).toBe("Nothing to check today");
    expect(m.cta).toEqual({ label: "See your skills", href: "#skills-h", focus: "skills-h" });
  });
});

describe("wording helpers", () => {
  it("uses one phrase for due checks", () => {
    expect(checksReady(1)).toBe("1 check ready");
    expect(startChecks(3)).toBe("Start 3 checks");
  });

  it("lists names in plain English and caps long lists", () => {
    expect(names(["A"])).toBe("A");
    expect(names(["A", "B", "C"])).toBe("A, B and C");
    expect(names(["A", "B", "C", "D", "E"])).toBe("A, B, C and 2 more");
  });

  it("names stages with the hero key's words", () => {
    expect(heroStageWord(null)).toBe("Not planted");
    expect(heroStageWord("seed")).toBe("Planted");
    expect(heroStageWord("sapling")).toBe("Solved alone");
    expect(heroStageWord("blossom")).toBe("Recalled");
    expect(heroStageWord("green-fruit")).toBe("Held a week");
    expect(heroStageWord("ripe-fruit")).toBe("Held a month");
  });
});
