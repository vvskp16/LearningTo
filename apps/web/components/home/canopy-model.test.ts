import { it, expect } from "vitest";
import type { ApiGarden, ApiConcept } from "@/lib/api/types";
import { DEMO_CATALOG } from "@/lib/tree/fixtures";
import { buildCanopy, catalogBranches } from "./canopy-model";
import { GROWTH_STAGES } from "@/lib/plant/lifecycle";

const day = (n: number) => new Date(2026, 0, n + 1, 12).toISOString();
const garden: ApiGarden = {
  now: day(40),
  learner: { id: "learner", name: "", timezone: "UTC" },
  catalog: DEMO_CATALOG,
  beds: [],
  due: [],
  time_travel: false,
  desired_retention: 0.9,
};
const appearance = { size: 1, color: "#123456", amount: 1 };
const markers = (g: ApiGarden, amount: number) => {
  const style = { ...appearance, amount };
  return buildCanopy({ branch: style, leaf: style, fruit: style, flower: style }, catalogBranches(g)).pieces.filter(
    (p) => p.kind !== "branch",
  );
};

it("uses a bare tip for every unplanted concept", () => {
  const tips = markers(garden, 1.5);
  expect(tips).toHaveLength(13);
  expect(tips.every((p) => p.kind === "empty" && p.stage === null)).toBe(true);
  expect(new Set(tips.map((p) => p.conceptId)).size).toBe(13);
});
it("keeps one marker per concept and replaces it in place as evidence changes, regardless of old density preferences", () => {
  const skill = DEMO_CATALOG[0];
  const concept: ApiConcept = {
    ...skill.outline[0],
    prerequisites: [],
    col: 0,
    row: 0,
    planted_at: day(0),
    attempts: [],
    memory: null,
    recall: null,
    can_check: false,
    due: false,
    ready: true,
    suggested: false,
  };
  const planted = {
    ...garden,
    beds: [
      {
        now: garden.now,
        skill,
        planted: true,
        planted_at: day(0),
        concepts: [concept],
        areas: [],
        edges: [],
        due_count: 0,
        suggested: null,
      },
    ],
  };
  const position = markers(garden, 1)[0].to;
  GROWTH_STAGES.forEach((stage, i) => {
    concept.attempts =
      i === 0 ? [] : [{ at: day(0), kind: "practice", outcome: i === 1 ? "not-yet" : i === 2 ? "with-help" : "alone" }];
    // Fruit needs passes on separate dates after real gaps: day 1, then a week on, then a month on.
    for (const d of [[1], [1, 9], [1, 9, 40]][i - 4] ?? []) concept.attempts.push({ at: day(d), kind: "check", outcome: "alone" });
    for (const density of [0, 1, 1.5]) {
      const grown = markers(planted, density).filter((p) => p.kind !== "empty");
      expect(grown).toHaveLength(1);
      expect(grown[0]).toMatchObject({
        conceptId: concept.id,
        stage,
        to: position,
        kind: ["seed", "leaf", "leaf", "leaf", "flower", "fruit", "fruit"][i],
      });
    }
  });
});
