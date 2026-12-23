import { describe, expect, it } from "vitest";
import type { ApiConcept, ApiGarden, ApiMemory, ApiPlot } from "@/lib/api/types";
import { buildTree } from "@/lib/tree/catalog";
import { DEMO_CATALOG } from "@/lib/tree/fixtures";
import {
  areaSummaries,
  bedCounts,
  bedTopics,
  countParts,
  dayLabel,
  dueItems,
  missedCheckAt,
  nextCheckAt,
  nextCheckDays,
  searchHref,
  stateWords,
  suggestedNext,
  todayLine,
  welcomeBack,
  welcomeLine,
} from "./today";
import { plantFor } from "@/lib/api/plant";
import { leafStatus } from "@/lib/tree/leaf";

// Monday 14 December 2026, mid-morning on the local clock.
const NOW = new Date(2026, 11, 14, 10).getTime();
const day = (d: number, h = 0) => new Date(2026, 11, d, h).toISOString();
const DAY = 86_400_000;

function memory(dueAt: string, lastAt: string, stability = 10): ApiMemory {
  return { stability_days: stability, difficulty: 5, first_solved_at: lastAt, last_review_at: lastAt, last_recall_at: lastAt, due_at: dueAt, checks: 0, lapses: 0 };
}

function concept(id: string, over: Partial<ApiConcept> = {}): ApiConcept {
  return {
    id,
    title: id,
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

/** Solved alone in practice at `at`, so the plant is a sapling with a memory. */
function solved(id: string, at: string, dueAt: string, over: Partial<ApiConcept> = {}): ApiConcept {
  return concept(id, { attempts: [{ at, kind: "practice", outcome: "alone" }], memory: memory(dueAt, at), ...over });
}

function plot(skillId: string, title: string, concepts: ApiConcept[], areas: ApiPlot["areas"] = []): ApiPlot {
  return {
    now: new Date(NOW).toISOString(),
    skill: { id: skillId, title, summary: "" },
    planted: true,
    planted_at: day(1),
    concepts,
    areas: areas.length ? areas : [{ id: skillId, title, summary: "", concepts: concepts.map((c) => c.id) }],
    edges: [],
    due_count: concepts.filter((c) => c.due).length,
    suggested: concepts.find((c) => c.suggested)?.id ?? null,
  };
}

function garden(beds: ApiPlot[], due: ApiGarden["due"] = []): ApiGarden {
  return { now: new Date(NOW).toISOString(), learner: { id: "l", name: "", timezone: "UTC" }, beds, due, catalog: DEMO_CATALOG, desired_retention: 0.9, time_travel: false };
}

describe("dueItems", () => {
  it("follows the API's order and adds any due concept the list left out", () => {
    const a = solved("a", day(1), day(5), { due: true });
    const b = solved("b", day(2), day(6), { due: true });
    const c = solved("c", day(3), day(7), { due: true });
    const g = garden([plot("s", "Skill", [a, b, c])], [
      { skill_id: "s", concept_id: "b", title: "b", recall: 0.5, due_at: day(6) },
      { skill_id: "s", concept_id: "a", title: "a", recall: 0.5, due_at: day(5) },
    ]);
    expect(dueItems(g, NOW).map((p) => p.concept.id)).toEqual(["b", "a", "c"]);
    expect(dueItems(g, NOW)[0].skillTitle).toBe("Skill");
  });
});

describe("nextCheckDays", () => {
  it("groups upcoming checks by calendar day, soonest first, and caps the days", () => {
    const g = garden([
      plot("s", "Skill", [
        solved("tomorrow-a", day(12), day(15)),
        solved("tomorrow-b", day(12), day(15, 9)),
        solved("sunday", day(12), day(20)),
        solved("later", day(12), day(24)),
        solved("much-later", day(12), day(31)),
        solved("due", day(1), day(5), { due: true }),
        concept("seed"),
      ]),
    ]);
    const days = nextCheckDays(g, NOW, 3);
    expect(days.map((d) => d.label)).toEqual(["Tomorrow", "Sunday", "Next Thursday"]);
    expect(days[0].items.map((p) => p.concept.id)).toEqual(["tomorrow-a", "tomorrow-b"]);
    expect(days[0].date).toBe("Tue 15 Dec");
    expect(nextCheckAt(g)).toBe(Date.parse(day(15)));
  });

  it("leaves out a skill the learner paused or removed, and waits for a skill's pause to end", () => {
    // Follow-up review N11: a resting skill's concepts showed under "Next checks".
    const removed = { ...plot("r", "Removed", [solved("gone", day(12), day(15))]), removed: true };
    const paused = { ...plot("p", "Paused", [solved("rests", day(12), day(15))]), paused_until: day(30) };
    const g = garden([removed, paused, plot("s", "Skill", [solved("kept", day(12), day(20))])]);
    const days = nextCheckDays(g, NOW, 4);
    expect(days.flatMap((d) => d.items.map((p) => p.concept.id))).toEqual(["kept", "rests"]);
    expect(nextCheckAt(g)).toBe(Date.parse(day(20)));
  });

  it("is empty before anything has a memory", () => {
    const g = garden([plot("s", "Skill", [concept("seed")])]);
    expect(nextCheckDays(g, NOW)).toEqual([]);
    expect(nextCheckAt(g)).toBeNull();
  });
});

describe("dayLabel and todayLine", () => {
  it("names days the way people say them", () => {
    expect(dayLabel(NOW + 3 * 3_600_000, NOW)).toBe("Later today");
    expect(dayLabel(NOW + DAY, NOW)).toBe("Tomorrow");
    expect(dayLabel(NOW + 3 * DAY, NOW)).toBe("Thursday");
    expect(dayLabel(NOW + 7 * DAY, NOW)).toBe("Next Monday");
    expect(dayLabel(NOW + 21 * DAY, NOW)).toBe("In 3 weeks");
    expect(todayLine(NOW)).toBe("Monday 14 December");
  });
});

describe("bedCounts", () => {
  it("counts solved alone, with help, tried and not tried separately, plus checks ready", () => {
    const p = plot("s", "Skill", [
      solved("alone", day(10), day(20)),
      solved("alone-due", day(1), day(5), { due: true }),
      concept("help", { attempts: [{ at: day(12), kind: "practice", outcome: "with-help" }], memory: memory(day(16), day(12)) }),
      concept("tried", { attempts: [{ at: day(12), kind: "practice", outcome: "not-yet" }] }),
      concept("seed-1"),
      concept("seed-2"),
    ]);
    const counts = bedCounts(p, NOW, 0.9);
    expect(counts).toEqual({ alone: 2, withHelp: 1, tried: 1, notTried: 2, ready: 1 });
    expect(countParts(counts).map((x) => `${x.n} ${x.words}`)).toEqual([
      "2 solved alone",
      "1 solved with help",
      "1 tried, not solved yet",
      "2 not tried yet",
      "1 ready for a check",
    ]);
  });

  it("leaves out counts that are zero", () => {
    expect(countParts({ alone: 0, withHelp: 0, tried: 0, notTried: 3, ready: 0 })).toEqual([{ n: 3, words: "not tried yet" }]);
  });
});

describe("bedTopics", () => {
  it("keeps named topics in order and leaves a skill's single implicit part untitled", () => {
    const named = plot("music", "Music", [concept("a"), concept("b"), concept("c")], [
      { id: "staff", title: "The staff", summary: "", concepts: ["a", "b"] },
      { id: "rhythm", title: "Rhythm", summary: "", concepts: ["c"] },
    ]);
    expect(bedTopics(named).map((t) => [t.title, t.concepts.map((c) => c.id)])).toEqual([
      ["The staff", ["a", "b"]],
      ["Rhythm", ["c"]],
    ]);
    const single = plot("sums", "Sums", [concept("x")]);
    expect(bedTopics(single)).toEqual([{ id: "sums", title: null, concepts: [single.concepts[0]] }]);
  });

  it("puts concepts no topic names at the end", () => {
    const p = plot("m", "M", [concept("a"), concept("loose")], [{ id: "t", title: "T", summary: "", concepts: ["a"] }]);
    expect(bedTopics(p).map((t) => t.title)).toEqual(["T", null]);
  });
});

describe("stateWords", () => {
  it("says stage in the key's words, and health only once a check has held", () => {
    const practised = solved("a", day(13), day(24));
    expect(stateWords(practised, plantFor(practised, NOW))).toBe("Solved alone, no check held yet");
    const recalled = solved("r", day(3), day(24), {
      attempts: [
        { at: day(3), kind: "practice", outcome: "alone" },
        { at: day(13), kind: "check", outcome: "alone" },
      ],
    });
    expect(stateWords(recalled, plantFor(recalled, NOW))).toMatch(/^Recalled, /);
    const seed = concept("s");
    expect(stateWords(seed, plantFor(seed, NOW))).toBe("Planted, not tried yet");
    const next = concept("n", { suggested: true });
    expect(stateWords(next, plantFor(next, NOW))).toBe("Planted, suggested next");
  });
});

describe("welcomeBack", () => {
  const faded = (id: string, at: string, stability: number) =>
    concept(id, { attempts: [{ at, kind: "practice", outcome: "alone" }], memory: memory(day(1), at, stability), due: true });

  const held = (id: string, practised: string, checked: string) =>
    concept(id, {
      attempts: [
        { at: practised, kind: "practice", outcome: "alone" },
        { at: checked, kind: "check", outcome: "alone" },
      ],
      memory: memory(day(1), checked, 1),
      due: true,
    });

  it("appears after time away and counts only concepts that had held a check as faded", () => {
    const longAgo = new Date(2026, 9, 9, 10).toISOString(); // 9 October: about 9 weeks before
    const earlier = new Date(2026, 9, 7, 10).toISOString();
    const g = garden([plot("s", "Skill", [held("a", earlier, longAgo), faded("b", longAgo, 1), faded("c", longAgo, 1), concept("seed")])]);
    const w = welcomeBack(g, NOW)!;
    expect(w.away).toBe("9 weeks");
    expect(w.faded).toBe(1);
    expect(w.dormant).toBe(3);
    expect(welcomeLine(w)).toBe(
      "You were away 9 weeks, and 1 concept faded. Every stage you earned is kept, and one check brings each one back.",
    );
  });

  it("does not call practice-only concepts faded", () => {
    const longAgo = new Date(2026, 9, 9, 10).toISOString();
    const g = garden([plot("s", "Skill", [faded("a", longAgo, 40), faded("b", longAgo, 1)])]);
    expect(welcomeBack(g, NOW)!.faded).toBe(0);
  });

  it("stays away for a recent visit or a learner who has done nothing", () => {
    expect(welcomeBack(garden([plot("s", "Skill", [solved("a", day(12), day(20))])]), NOW)).toBeNull();
    expect(welcomeBack(garden([plot("s", "Skill", [concept("seed")])]), NOW)).toBeNull();
    expect(welcomeBack(garden([]), NOW)).toBeNull();
  });

  it("does not claim fading that did not happen", () => {
    expect(welcomeLine({ daysAway: 20, away: "3 weeks", faded: 0, dormant: 0 })).toBe(
      "You were away 3 weeks. Nothing faded, and every stage you earned is kept.",
    );
  });
});

describe("suggestedNext", () => {
  it("takes the first bed's suggestion", () => {
    const g = garden([plot("a", "A", [solved("x", day(12), day(20))]), plot("b", "B", [concept("y", { suggested: true })])]);
    expect(suggestedNext(g, NOW)).toMatchObject({ concept: { id: "y" }, reason: "next" });
    expect(suggestedNext(garden([]), NOW)).toBeNull();
  });

  /** Solved in practice on the 10th, then a check on `checkAt` with `outcome`. */
  const checked = (id: string, checkAt: string, outcome: "alone" | "not-yet", over: Partial<ApiConcept> = {}) =>
    solved(id, day(10), day(16), {
      attempts: [
        { at: day(10), kind: "practice", outcome: "alone" },
        { at: checkAt, kind: "check", outcome },
      ],
      ...over,
    });

  it("offers to relearn a concept whose last check missed before anything new", () => {
    const g = garden([plot("a", "A", [checked("x", day(13, 9), "not-yet"), concept("y", { suggested: true })])]);
    expect(suggestedNext(g, NOW)).toMatchObject({ concept: { id: "x" }, skillTitle: "A", reason: "relearn" });
  });

  it("stops offering the relearn once the concept has been practised since the miss", () => {
    const x = checked("x", day(13, 9), "not-yet");
    x.attempts.push({ at: day(13, 12), kind: "practice", outcome: "with-help" });
    const g = garden([plot("a", "A", [x, concept("y", { suggested: true })])]);
    expect(suggestedNext(g, NOW)).toMatchObject({ concept: { id: "y" }, reason: "next" });
    expect(missedCheckAt(x)).toBeNull();
  });

  it("leaves a due concept to the checks, even when its last check missed", () => {
    const x = checked("x", day(12, 9), "not-yet", { due: true });
    const g = garden([plot("a", "A", [x, concept("y", { suggested: true })])]);
    expect(suggestedNext(g, NOW)).toMatchObject({ concept: { id: "y" }, reason: "next" });
    expect(dueItems(g, NOW).map((p) => p.concept.id)).toEqual(["x"]);
  });

  it("only counts the latest check, and prefers the most recent miss", () => {
    const held = checked("h", day(11, 9), "not-yet");
    held.attempts.push({ at: day(13, 9), kind: "check", outcome: "alone" });
    expect(missedCheckAt(held)).toBeNull();
    const g = garden([
      plot("a", "A", [checked("older", day(11, 9), "not-yet")]),
      plot("b", "B", [checked("newer", day(13, 9), "not-yet")]),
    ]);
    expect(suggestedNext(g, NOW)?.concept.id).toBe("newer");
  });
});

describe("areaSummaries", () => {
  it("counts each area's concepts, practice, recall and ready checks from the learner's leaves", () => {
    const tree = buildTree(DEMO_CATALOG);
    const g = garden([plot("mental-addition", "Mental addition", [solved("add-two-digit-numbers", day(1), day(5), { due: true })])]);
    const leaves = new Map(
      [...tree.byConcept.keys()].map((cid) => [cid, leafStatus(g.beds[0].concepts.find((c) => c.id === cid), NOW, 0.9)]),
    );
    const areas = areaSummaries(tree, leaves);
    expect(areas.map((a) => a.title)).toEqual(["Music", "Math"]);
    expect(areas[0]).toMatchObject({ id: "a-music", planted: 0, practised: 0, due: 0 });
    expect(areas[0].concepts).toBeGreaterThan(1);
    expect(areas[1]).toMatchObject({ id: "a-math", concepts: 1, planted: 1, practised: 1, recalled: 0, due: 1 });
  });
});

describe("areaSummaries after a missed first answer", () => {
  it("reads a concept with only missed attempts as tried, not practised", () => {
    const tree = buildTree(DEMO_CATALOG);
    const missed = concept("add-two-digit-numbers", { attempts: [{ at: day(12), kind: "practice", outcome: "not-yet" }] });
    const g = garden([plot("mental-addition", "Mental addition", [missed])]);
    const leaves = new Map(
      [...tree.byConcept.keys()].map((cid) => [cid, leafStatus(g.beds[0].concepts.find((c) => c.id === cid), NOW, 0.9)]),
    );
    expect(leaves.get("add-two-digit-numbers")?.label).toBe("Tried, not solved yet");
    expect(areaSummaries(tree, leaves)[1]).toMatchObject({ planted: 1, practised: 0 });
  });
});

describe("searchHref", () => {
  const tree = buildTree(DEMO_CATALOG);
  it("opens a planted concept or skill in its bed, and anything else in the tree", () => {
    const planted = new Set(["read-sheet-music"]);
    expect(searchHref(tree, "k-ledger-lines", planted)).toBe("/skills/read-sheet-music?c=ledger-lines");
    expect(searchHref(tree, "s-read-sheet-music", planted)).toBe("/skills/read-sheet-music");
    expect(searchHref(tree, "t-read-sheet-music.staff", planted)).toBe("/?at=t-read-sheet-music.staff");
    expect(searchHref(tree, "s-mental-addition", planted)).toBe("/?at=s-mental-addition");
    expect(searchHref(tree, "a-music", planted)).toBe("/?at=a-music");
    expect(searchHref(tree, "all", planted)).toBe("/");
  });
});
