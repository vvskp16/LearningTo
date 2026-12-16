import { describe, expect, it } from "vitest";
import {
  SEEN_BEFORE,
  TOO_SOON,
  checkDate,
  checkRows,
  firstCheckOpensAt,
  gapPhrase,
  noChecksYet,
  practiceSummary,
} from "./evidence";
import { derivePlant, type Attempt } from "./lifecycle";
import { DAY_MS } from "./recall";

const T0 = new Date(2026, 11, 1, 9).getTime();
const day = (n: number) => T0 + n * DAY_MS;
const solved: Attempt = { at: day(0), kind: "practice", outcome: "alone" };
const check = (at: number, extra: Partial<Attempt> = {}): Attempt => ({ at, kind: "check", outcome: "alone", ...extra });

describe("gapPhrase", () => {
  it("counts whole days, so a check just short of a week never reads as a week", () => {
    expect(gapPhrase(1)).toBe("On your own after 1 day");
    expect(gapPhrase(6.998)).toBe("On your own after 6 days");
    expect(gapPhrase(30)).toBe("On your own after 30 days");
  });
  it("uses hours under a day", () => {
    expect(gapPhrase(0.5)).toBe("On your own after 12 hours");
    expect(gapPhrase(1 / 24)).toBe("On your own after 1 hour");
    expect(gapPhrase(0.01)).toBe("On your own, within the hour");
  });
  it("says nothing about time when the gap is unknown", () => {
    expect(gapPhrase(null)).toBe("On your own");
  });
});

describe("checkRows", () => {
  it("lists only checks, newest first, with results in words", () => {
    const rows = checkRows([solved, check(day(2)), { at: day(3), kind: "practice", outcome: "with-help" }, check(day(5), { outcome: "not-yet" })], day(6));
    expect(rows.map((r) => [r.at, r.result])).toEqual([
      [day(5), "Not yet"],
      [day(2), "Held"],
    ]);
  });

  it("uses the server's gap when sent, else the time since the previous attempt", () => {
    const rows = checkRows([solved, check(day(3), { gapDays: 9 }), check(day(5))], day(6));
    expect(rows.map((r) => r.gap)).toEqual(["On your own after 2 days", "On your own after 9 days"]);
  });

  it("marks the pass that earned each stage, using the lifecycle's rules", () => {
    const attempts = [solved, check(day(1)), check(day(3)), check(day(11)), check(day(45))];
    const rows = checkRows(attempts, day(45)).reverse();
    expect(rows.map((r) => r.unlocked)).toEqual(["blossom", null, "green-fruit", "ripe-fruit"]);
    expect(derivePlant({ plantedAt: T0, attempts }, day(45)).stage).toBe("ripe-fruit");
  });

  it("earns no week from a single pass a week after practice", () => {
    const rows = checkRows([solved, check(day(7))], day(7));
    expect(rows[0].unlocked).toBe("blossom");
  });

  it("tags a pass on a problem seen before, and it earns nothing", () => {
    const [row] = checkRows([solved, check(day(2), { fresh: false })], day(2));
    expect(row).toMatchObject({ held: true, note: SEEN_BEFORE, unlocked: null });
  });

  it("tags a pass under a day after the last exposure", () => {
    const [row] = checkRows([solved, check(day(0.5))], day(1));
    expect(row).toMatchObject({ held: true, note: TOO_SOON, unlocked: null, gap: "On your own after 12 hours" });
  });

  it("gives a miss no tag and no stage", () => {
    const [row] = checkRows([solved, check(day(2), { outcome: "not-yet", fresh: false })], day(2));
    expect(row).toMatchObject({ held: false, result: "Not yet", note: null, unlocked: null });
  });

  it("lets a later fresh pass earn the stage a stale one could not", () => {
    const rows = checkRows([solved, check(day(2), { fresh: false }), check(day(4))], day(4));
    expect(rows.map((r) => r.unlocked)).toEqual(["blossom", null]);
  });

  it("ignores attempts after now", () => {
    expect(checkRows([solved, check(day(3))], day(2))).toEqual([]);
  });
});

describe("checkDate", () => {
  it("is short and leaves out this year", () => {
    expect(checkDate(day(2), day(10), "en-GB")).toBe("3 Dec");
    expect(checkDate(day(2), day(40), "en-US")).toBe("Dec 3, 2026");
  });
});

describe("practiceSummary", () => {
  it("is omitted without practice", () => {
    expect(practiceSummary([check(day(1))])).toBeNull();
  });
  it("counts problems solved and how many alone", () => {
    expect(practiceSummary([solved])).toBe("Practice: solved 1 problem, on your own.");
    expect(practiceSummary([solved, { ...solved, at: day(1) }])).toBe("Practice: solved 2 problems, all on your own.");
    expect(
      practiceSummary([{ at: day(0), kind: "practice", outcome: "not-yet" }, { at: day(0), kind: "practice", outcome: "with-help" }, solved]),
    ).toBe("Practice: solved 2 problems, 1 on your own.");
    expect(practiceSummary([{ at: day(0), kind: "practice", outcome: "with-help" }])).toBe("Practice: solved 1 problem, with help or on a later try.");
    expect(practiceSummary([{ at: day(0), kind: "practice", outcome: "not-yet" }])).toBe("Practice: tried, not solved yet.");
  });
});

describe("before the first check", () => {
  const iso = (t: number) => new Date(t).toISOString();
  it("opens a day after the last exposure, falling back to the last review", () => {
    expect(firstCheckOpensAt({ last_review_at: iso(day(0)), last_exposure_at: iso(day(2)) })).toBe(day(3));
    expect(firstCheckOpensAt({ last_review_at: iso(day(0)) })).toBe(day(1));
    expect(firstCheckOpensAt(null)).toBeNull();
  });
  it("names when the first check opens", () => {
    // ICU may put a narrow no-break space before AM.
    expect(noChecksYet({ last_review_at: iso(day(0)) }, day(0.5))).toMatch(
      /^No checks yet\. The first check opens tomorrow from 9:00\sAM, a day after you last practise it\.$/,
    );
    expect(noChecksYet({ last_review_at: iso(day(0)) }, day(2))).toBe("No checks yet. The first check is open now.");
  });
  it("asks for a first solve when nothing is scheduled", () => {
    expect(noChecksYet(null, day(0))).toBe("Solve it once, with help if you like, to schedule a check.");
  });
});
