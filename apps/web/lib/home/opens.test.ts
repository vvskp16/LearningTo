import { describe, expect, it } from "vitest";
import { checkOpensAt } from "@/lib/api/garden";
import type { ApiConcept, ApiMemory } from "@/lib/api/types";
import { FIRST_CHECK_RULE, nextCheckLine, opensWhen, relearnLine } from "./today";

// Monday 14 December 2026, 10:00 local.
const NOW = new Date(2026, 11, 14, 10).getTime();
const at = (d: number, h = 0, m = 0) => new Date(2026, 11, d, h, m);

function memory(dueAt: Date, exposure?: Date): ApiMemory {
  const last = at(13).toISOString();
  return {
    stability_days: 3, difficulty: 5, first_solved_at: last, last_review_at: last, last_recall_at: last,
    last_exposure_at: exposure?.toISOString(), due_at: dueAt.toISOString(), checks: 1, lapses: 0,
  };
}

describe("checkOpensAt", () => {
  it("is the due time when nothing was practised since", () => {
    expect(checkOpensAt(memory(at(17), at(13)))).toBe(at(17).getTime());
  });
  it("is a day after the last exposure when that is later than the due time", () => {
    expect(checkOpensAt(memory(at(14), at(14, 8, 56)))).toBe(at(15, 8, 56).getTime());
  });
  it("falls back to the last review for an older API", () => {
    expect(checkOpensAt(memory(at(13)))).toBe(at(14).getTime());
  });
});

describe("opensWhen", () => {
  it("names tomorrow and the time without repeating a date", () => {
    expect(opensWhen(at(15, 8, 56).getTime(), NOW)).toBe("tomorrow from 8:56 AM");
  });
  it("says the weekday once, with the date", () => {
    expect(opensWhen(at(19).getTime(), NOW)).toBe("Saturday 19 Dec");
    expect(nextCheckLine(at(19, 9).getTime(), NOW)).toBe("Next check: Saturday 19 Dec from 9:00 AM.");
  });
  it("uses a relative span with the short date a week or more away", () => {
    expect(opensWhen(at(30).getTime(), NOW)).toMatch(/^in 2 weeks, \w{3} 30 Dec$/);
  });
});

describe("relearnLine", () => {
  const missed = (m: ApiMemory | null) => ({ memory: m }) as ApiConcept;
  it("states the real date and the rule as a consequence", () => {
    const line = relearnLine(missed(memory(at(15), at(13))), NOW);
    expect(line).toContain("Next check: tomorrow.");
    expect(line).toContain("Practising first can move it later");
    expect(line).not.toMatch(/opens a day after/);
  });
  it("uses the pushed-back date after a recent exposure", () => {
    expect(relearnLine(missed(memory(at(14), at(14, 9))), NOW)).toContain("Next check: tomorrow from 9:00 AM.");
  });
  it("omits the date when there is no memory", () => {
    expect(relearnLine(missed(null), NOW)).not.toContain("Next check");
  });
});

describe("first check rule", () => {
  it("promises no date", () => {
    expect(FIRST_CHECK_RULE).toContain("no sooner than a day after");
  });
});
