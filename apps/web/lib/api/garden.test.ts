import { describe, expect, it } from "vitest";
import { buildTree, searchTree } from "@/lib/tree/catalog";
import { layoutTree } from "@/lib/tree/geometry";
import { FALLBACK_DOMAIN, normalizeGarden } from "./garden";
import type { ApiGarden } from "./types";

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
    expect(() => layoutTree(tree)).not.toThrow();
    expect(tree.nodes.get("s-read-sheet-music")?.leaves).toBe(0);
    expect(searchTree(tree, "sheet")[0]?.node.id).toBe("s-read-sheet-music");
  });

  it("grows leaves for planted skills from the learner's bed", () => {
    const tree = buildTree(normalizeGarden(oldGarden(true)).catalog);
    expect(tree.byConcept.get("add-tens")).toBe("k-add-tens");
    expect(tree.nodes.get("s-mental-addition")?.leaves).toBe(2);
    expect(() => layoutTree(tree)).not.toThrow();
  });

  it("leaves a current API's catalog as it is", () => {
    const current = oldGarden(false);
    const skill = { ...current.catalog[0], domain: "Music", areas: [], outline: [{ id: "c", title: "C", summary: "" }] };
    current.catalog = [skill];
    expect(normalizeGarden(current).catalog[0]).toEqual(skill);
  });
});
