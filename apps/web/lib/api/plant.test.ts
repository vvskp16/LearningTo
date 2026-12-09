import { describe, expect, it } from "vitest";
import { whenDue } from "./plant";

const at = (d: number, h = 0, m = 0) => new Date(2026, 11, d, h, m).getTime(); // December 2026, local time

describe("whenDue", () => {
  it("says tomorrow for a check due at the start of tomorrow", () => {
    expect(whenDue(at(9), at(8, 21))).toBe("tomorrow");
  });
  it("names the time when a check opens partway through a day", () => {
    expect(whenDue(at(9, 21, 5), at(8, 21))).toMatch(/^tomorrow from 9:05\s?PM$/);
    expect(whenDue(at(8, 23, 30), at(8, 9))).toMatch(/^today from 11:30\s?PM$/);
  });
  it("uses the weekday within a week, then relative weeks", () => {
    expect(whenDue(at(11), at(8, 10))).toBe("on Friday");
    expect(whenDue(at(29), at(8, 10))).toBe("in 3 weeks");
  });
  it("says now once it has passed", () => {
    expect(whenDue(at(8, 9), at(8, 10))).toBe("now");
  });
});
