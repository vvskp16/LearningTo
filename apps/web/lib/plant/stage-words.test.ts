import { describe, expect, it } from "vitest";
import { GROWTH_STAGES } from "./lifecycle";
import { NOT_PLANTED, STAGE_EARNED_BY, STAGE_MEANING, STAGE_PICTURE, STAGE_TO_REACH, stageGoal, stageName, stageWord } from "./stage-words";

describe("stage words", () => {
  it("gives every stage a picture name, a meaning, an earned-by line and a goal", () => {
    for (const g of GROWTH_STAGES) {
      expect(STAGE_PICTURE[g], g).toBeTruthy();
      expect(STAGE_MEANING[g], g).toBeTruthy();
      expect(STAGE_EARNED_BY[g], g).toBeTruthy();
      expect(STAGE_TO_REACH[g], g).toBeTruthy();
      expect(stageName(g)).toContain(STAGE_PICTURE[g]);
      expect(stageName(g).toLowerCase()).toContain(STAGE_MEANING[g].toLowerCase());
    }
  });

  it("pairs the fruit and blossom pictures with what they prove", () => {
    expect(stageName("blossom")).toBe("Blossom — recalled");
    expect(stageName("green-fruit")).toBe("Green fruit — held a week");
    expect(stageName("ripe-fruit")).toBe("Ripe fruit — held a month");
  });

  it("gives every stage its own words, with Not planted for no stage", () => {
    expect([null, ...GROWTH_STAGES].map(stageWord)).toEqual([NOT_PLANTED, "Planted", "Tried", "Solved with help", "Solved alone", "Recalled", "Held a week", "Held a month"]);
    expect(new Set(GROWTH_STAGES.map((g) => STAGE_MEANING[g])).size).toBe(GROWTH_STAGES.length);
  });

  it("words the next step as a goal, never as something already done", () => {
    expect(stageGoal("blossom")).toBe("To reach Blossom: recall it on your own at least a day after you last practised it.");
    for (const g of GROWTH_STAGES) expect(stageGoal(g)).toMatch(/^To reach .+: [a-z]/);
  });
});
