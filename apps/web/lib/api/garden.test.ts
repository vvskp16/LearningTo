import { describe, expect, it } from "vitest";
import { buildTree, searchTree } from "@/lib/tree/catalog";
import { FALLBACK_DOMAIN, checkIdle, conceptCheckAt, normalizeGarden, skillForConcept } from "./garden";
import type { ApiConcept, ApiGarden } from "./types";

/** A garden as the API sent it before the skill tree: catalog entries without domain, areas or outline. */
function oldGarden(planted: boolean): ApiGarden {
  const concept = (id: string, title: string) => ({ id, title, summary: `${title} summary` });
  return {
    now: "2026-12-14T00:00:00Z",
    learner: { id: "l1", name: "", timezone: "UTC" },
    beds: planted
      ? [
          {
            now: "2026-12-14T00:00:00Z",
            skill: { id: "mental-addition", title: "Mental addition", summary: "" },
            planted: true,
            planted_at: "2026-12-01T00:00:00Z",
            concepts: [concept("add-tens", "Add tens"), concept("add-ones", "Add ones")],
            edges: [],
            due_count: 0,
            suggested: null,
          },
        ]
      : [],
    due: [],
    catalog: [
      { id: "read-sheet-music", title: "Read sheet music", summary: "Notes", concepts: 12, planted: false },
      { id: "mental-addition", title: "Mental addition", summary: "Sums", concepts: 2, planted },
    ],
    desired_retention: 0.9,
    time_travel: false,
  } as unknown as ApiGarden;
}

describe("normalizeGarden", () => {
  it("fills in what an older API leaves out instead of crashing the tree", () => {
    const g = normalizeGarden(oldGarden(false));
    for (const s of g.catalog) {
      expect(s.domain).toBe(FALLBACK_DOMAIN);
      expect(s.areas).toEqual([]);
      expect(s.outline).toEqual([]);
    }
    const tree = buildTree(g.catalog);
    expect(tree.nodes.get("s-read-sheet-music")?.leaves).toBe(0);
    expect(searchTree(tree, "sheet")[0]?.node.id).toBe("s-read-sheet-music");
  });

  it("grows leaves for planted skills from the learner's bed", () => {
    const tree = buildTree(normalizeGarden(oldGarden(true)).catalog);
    expect(tree.byConcept.get("add-tens")).toBe("k-add-tens");
    expect(tree.nodes.get("s-mental-addition")?.leaves).toBe(2);
  });

  it("shows at most three checks from an older API that lists them all, and counts the rest", () => {
    const g = oldGarden(true);
    const due = (n: number) => ({ skill_id: "mental-addition", concept_id: `c${n}`, title: `C${n}`, recall: 0.5, due_at: "" });
    g.due = [due(1), due(2), due(3), due(4), due(5)];
    const out = normalizeGarden(g);
    expect(out.due.map((d) => d.concept_id)).toEqual(["c1", "c2", "c3"]);
    expect(out.waiting).toBe(2);
    expect(out.away).toEqual([]);
  });

  it("keeps a current API's capped list, count and away skills", () => {
    const g = { ...oldGarden(true), waiting: 4, away: [{ skill_id: "x" }] } as unknown as ApiGarden;
    const out = normalizeGarden(g);
    expect(out.waiting).toBe(4);
    expect(out.away).toHaveLength(1);
  });

  it("leaves a current API's catalog as it is", () => {
    const current = oldGarden(false);
    const skill = { ...current.catalog[0], domain: "Music", areas: [], outline: [{ id: "c", title: "C", summary: "" }] };
    current.catalog = [skill];
    expect(normalizeGarden(current).catalog[0]).toEqual(skill);
  });
});

describe("skillForConcept", () => {
  it("finds the catalog skill a concept belongs to, planted or not", () => {
    const g = oldGarden(false);
    g.catalog = [{ ...g.catalog[1], domain: "Math", areas: [], outline: [{ id: "add-tens", title: "Add tens", summary: "" }] }];
    const found = skillForConcept(normalizeGarden(g), "add-tens");
    expect(found?.skill.id).toBe("mental-addition");
    expect(found?.skill.planted).toBe(false);
    expect(found?.concept.title).toBe("Add tens");
    expect(skillForConcept(normalizeGarden(g), "no-such-concept")).toBeNull();
  });
});

describe("checkIdle", () => {
  const memory = (due_at: string) => ({ due_at }) as unknown as ApiConcept["memory"];

  it("tells a learner with no beds to choose a skill", () => {
    expect(checkIdle(normalizeGarden(oldGarden(false)))).toEqual({ kind: "unplanted" });
  });

  it("names the first concept to solve when nothing has been solved yet", () => {
    const g = normalizeGarden(oldGarden(true));
    g.beds[0].suggested = "add-tens";
    g.beds[0].concepts = g.beds[0].concepts.map((c) => ({ ...c, memory: null }) as ApiConcept);
    expect(checkIdle(g)).toEqual({ kind: "unstarted", practice: { id: "add-tens", title: "Add tens" } });
  });

  it("names the soonest check when memories are waiting", () => {
    const g = normalizeGarden(oldGarden(true));
    g.beds[0].concepts = [
      { ...g.beds[0].concepts[0], memory: memory("2026-12-20T00:00:00Z") },
      { ...g.beds[0].concepts[1], memory: memory("2026-12-17T00:00:00Z") },
    ] as ApiConcept[];
    expect(checkIdle(g)).toEqual({ kind: "waiting", next: Date.parse("2026-12-17T00:00:00Z"), practice: null });
  });
});

describe("conceptCheckAt", () => {
  const memory = {
    due_at: "2026-12-20T00:00:00Z",
    last_review_at: "2026-12-10T00:00:00Z",
    last_exposure_at: "2026-12-10T00:00:00Z",
  };
  const concept = (extra: Partial<ApiConcept>) => ({ id: "c", memory, ...extra }) as unknown as ApiConcept;

  it("is the check's own date while recall runs as usual", () => {
    expect(conceptCheckAt(concept({}))).toBe(Date.parse("2026-12-20T00:00:00Z"));
  });

  it("waits for a pause to end and is never set for a removed concept", () => {
    expect(conceptCheckAt(concept({ paused_until: "2026-12-29T09:00:00Z" }))).toBe(Date.parse("2026-12-29T09:00:00Z"));
    expect(conceptCheckAt(concept({ removed: true }))).toBeNull();
    expect(conceptCheckAt({ id: "c", memory: null } as unknown as ApiConcept)).toBeNull();
  });
});
