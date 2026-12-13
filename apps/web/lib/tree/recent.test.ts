import { describe, expect, it } from "vitest";
import { addRecent, openedWhen } from "./recent";

describe("addRecent", () => {
  it("keeps one entry per skill, newest first", () => {
    let list = addRecent([], "a", 1);
    list = addRecent(list, "b", 2);
    list = addRecent(list, "a", 3);
    expect(list).toEqual([
      { conceptId: "a", at: 3 },
      { conceptId: "b", at: 2 },
    ]);
  });
});

describe("openedWhen", () => {
  const now = new Date(2026, 11, 13, 15).getTime();
  it("names the day on the learner's clock", () => {
    expect(openedWhen(new Date(2026, 11, 13, 1).getTime(), now)).toBe("Today");
    expect(openedWhen(new Date(2026, 11, 12, 23).getTime(), now)).toBe("Yesterday");
    expect(openedWhen(new Date(2026, 11, 10, 9).getTime(), now)).toBe("3 days ago");
    expect(openedWhen(new Date(2026, 10, 20).getTime(), now)).toBe("3 weeks ago");
  });
});
