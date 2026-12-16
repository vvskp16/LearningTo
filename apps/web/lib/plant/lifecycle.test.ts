import { describe, expect, it } from "vitest";
import { derivePlant, gapDaysFor, healthFor, nextGrowthStep, type Attempt } from "./lifecycle";
import { DAY_MS, daysUntilRecall, estimateStability, retrievability } from "./recall";

const T0 = Date.UTC(2026, 11, 1);
const day = (n: number) => T0 + n * DAY_MS;
const plant = (attempts: Attempt[], now: number) => derivePlant({ plantedAt: T0, attempts }, now);

describe("recall curve", () => {
  it("is 90% when elapsed time equals stability", () => {
    expect(retrievability(10, 10)).toBeCloseTo(0.9, 6);
  });
  it("inverts cleanly", () => {
    expect(daysUntilRecall(0.9, 7)).toBeCloseTo(7, 6);
    expect(retrievability(daysUntilRecall(0.7, 4), 4)).toBeCloseTo(0.7, 6);
  });
  it("rewards a success after a longer gap more", () => {
    const short = estimateStability([{ at: day(1), recalled: true }], T0);
    const long = estimateStability([{ at: day(6), recalled: true }], T0);
    expect(long).toBeGreaterThan(short);
  });
});

describe("growth", () => {
  it("starts as a seed", () => {
    expect(plant([], T0).stage).toBe("seed");
  });

  it("walks the whole lifecycle from evidence", () => {
    const steps: [Attempt, string][] = [
      [{ at: day(0), kind: "practice", outcome: "not-yet" }, "sprout"],
      [{ at: day(0) + 60_000, kind: "practice", outcome: "with-help" }, "seedling"],
      [{ at: day(0) + 120_000, kind: "practice", outcome: "alone" }, "sapling"],
      [{ at: day(1.5), kind: "check", outcome: "alone" }, "blossom"],
      [{ at: day(9), kind: "check", outcome: "alone" }, "green-fruit"],
      [{ at: day(40), kind: "check", outcome: "alone" }, "ripe-fruit"],
    ];
    const done: Attempt[] = [];
    for (const [attempt, stage] of steps) {
      done.push(attempt);
      expect(plant(done, attempt.at).stage).toBe(stage);
    }
    expect(plant(done, day(40)).checksPassed).toBe(3);
  });

  const solved: Attempt = { at: day(0), kind: "practice", outcome: "alone" };
  const check = (at: number, extra: Partial<Attempt> = {}): Attempt => ({ at, kind: "check", outcome: "alone", ...extra });

  it("gives one pass a week after practice a blossom, not fruit", () => {
    const s = plant([solved, check(day(7))], day(7));
    expect(s.stage).toBe("blossom");
    expect(s.checksPassed).toBe(1);
  });

  it("sets green fruit from a week's hold after an earlier pass on another date", () => {
    const s = plant([solved, check(day(1)), check(day(9))], day(9));
    expect(s.stage).toBe("green-fruit");
    expect(s.checksPassed).toBe(2);
  });

  it("does not set fruit from two passes on the same date", () => {
    // Local noon and evening, so the date is the same in any time zone.
    const morning = new Date(2026, 11, 10, 11).getTime();
    const evening = new Date(2026, 11, 10, 18).getTime();
    const s = plant(
      [
        { at: new Date(2026, 11, 1, 11).getTime(), kind: "practice", outcome: "alone" },
        check(morning, { gapDays: 9 }),
        check(evening, { gapDays: 9 }),
      ],
      evening,
    );
    expect(s.stage).toBe("blossom");
    expect(s.checksPassed).toBe(2);
  });

  it("does not count a pass on a problem already seen", () => {
    const s = plant([solved, check(day(2), { fresh: false })], day(2));
    expect(s.stage).toBe("sapling");
    expect(s.checksPassed).toBe(0);
  });

  it("measures the hold from the last practice, not the first solve", () => {
    const s = plant(
      [solved, check(day(1)), { at: day(6), kind: "practice", outcome: "alone" }, check(day(7))],
      day(7),
    );
    expect(s.stage).toBe("blossom");
    expect(s.checksPassed).toBe(2);
  });

  it("uses the server's gap when it sends one", () => {
    // The server knows of an exposure the attempts don't show, so the hold is short.
    const s = plant([solved, check(day(1)), check(day(9), { gapDays: 2 })], day(9));
    expect(s.stage).toBe("blossom");
    const unseen = plant([solved, check(day(1)), check(day(1.5), { gapDays: 0.5 })], day(1.5));
    expect(unseen.checksPassed).toBe(1);
  });

  it("falls back to the time since the previous attempt for older responses", () => {
    const attempts = [solved, { at: day(3), kind: "practice", outcome: "with-help" } as Attempt, check(day(5))];
    expect(gapDaysFor(attempts, 0)).toBeNull();
    expect(gapDaysFor(attempts, 2)).toBeCloseTo(2, 9);
    expect(gapDaysFor([solved, check(day(5), { gapDays: 4 })], 1)).toBe(4);
    expect(gapDaysFor([solved, check(day(5), { gapDays: null })], 1)).toBeCloseTo(5, 9);
  });

  it("ripens only with a month's hold and passes on three dates", () => {
    expect(plant([solved, check(day(31))], day(31)).stage).toBe("blossom");
    expect(plant([solved, check(day(1)), check(day(32))], day(32)).stage).toBe("green-fruit");
    expect(plant([solved, check(day(1)), check(day(9)), check(day(40))], day(40)).stage).toBe("ripe-fruit");
    expect(plant([solved, check(day(1)), check(day(9)), check(day(20))], day(20)).stage).toBe("green-fruit");
  });

  it("ignores a check taken less than a day after first solving", () => {
    const s = plant(
      [
        { at: day(0), kind: "practice", outcome: "alone" },
        { at: day(0.5), kind: "check", outcome: "alone" },
      ],
      day(0.5),
    );
    expect(s.stage).toBe("sapling");
    expect(s.checksPassed).toBe(0);
  });

  it("never loses growth after a failed check", () => {
    const s = plant(
      [
        { at: day(0), kind: "practice", outcome: "alone" },
        { at: day(1), kind: "check", outcome: "alone" },
        { at: day(9), kind: "check", outcome: "not-yet" },
      ],
      day(9),
    );
    expect(s.stage).toBe("blossom");
  });

  it("keeps fruit after a late miss", () => {
    const s = plant(
      [solved, check(day(1)), check(day(9)), { at: day(60), kind: "check", outcome: "not-yet" }],
      day(60),
    );
    expect(s.stage).toBe("green-fruit");
    expect(s.checksPassed).toBe(2);
  });

  it("names the next step", () => {
    expect(nextGrowthStep(plant([], T0))).toBe("To reach Sprout: try a problem.");
  });
});

describe("health", () => {
  const learned: Attempt[] = [
    { at: day(0), kind: "practice", outcome: "alone" },
    { at: day(1), kind: "check", outcome: "alone" },
  ];

  it("declines slowly and continuously with time", () => {
    const bands = [1, 4, 10, 25, 60, 200].map((d) => plant(learned, day(1 + d)).health);
    expect(bands).toEqual(["lush", "lush", "thirsty", "wilting", "withering", "dormant"]);
    const vitality = [10, 25, 60, 200].map((d) => plant(learned, day(1 + d)).vitality);
    for (let i = 1; i < vitality.length; i++) expect(vitality[i]).toBeLessThan(vitality[i - 1]);
    expect(plant(learned, day(400)).health).toBe("dormant");
  });

  it("is due exactly when recall reaches the target", () => {
    const s = plant(learned, day(1));
    expect(s.dueAt).not.toBeNull();
    const atDue = plant(learned, s.dueAt as number);
    expect(atDue.recall).toBeCloseTo(0.9, 6);
  });

  it("keeps falling after a failed check instead of resetting", () => {
    const failed = [...learned, { at: day(20), kind: "check", outcome: "not-yet" } as Attempt];
    expect(plant(failed, day(20)).vitality).toBeLessThan(plant(learned, day(20)).vitality + 1e-9);
  });

  it("revives a dormant plant with one successful check", () => {
    const later = day(300);
    expect(plant(learned, later).health).toBe("dormant");
    const revived = plant([...learned, { at: later, kind: "check", outcome: "alone" }], later);
    expect(revived.health).toBe("lush");
    // A month's hold, but passes on only two dates: fruit, not yet ripe.
    expect(revived.stage).toBe("green-fruit");
  });

  it("uses bands relative to the target", () => {
    expect(healthFor(0.95)).toBe("lush");
    expect(healthFor(0.85)).toBe("thirsty");
    expect(healthFor(0.7)).toBe("wilting");
    expect(healthFor(0.5)).toBe("withering");
    expect(healthFor(0.3)).toBe("dormant");
  });
});

describe("scheduler memory", () => {
  it("replaces the stand-in estimate when the server supplies it", () => {
    const t0 = Date.UTC(2026, 0, 5);
    const evidence = {
      plantedAt: t0,
      attempts: [
        { at: t0, kind: "practice" as const, outcome: "alone" as const },
        { at: t0 + 3 * DAY_MS, kind: "check" as const, outcome: "alone" as const },
      ],
    };
    const memory = { stabilityDays: 20, lastRecallAt: t0 + 3 * DAY_MS, dueAt: t0 + 23 * DAY_MS };
    const state = derivePlant(evidence, t0 + 23 * DAY_MS, { memory });
    expect(state.stabilityDays).toBe(20);
    expect(state.recall).toBeCloseTo(0.9, 5);
    expect(state.dueAt).toBe(memory.dueAt);
    expect(state.stage).toBe("blossom");
  });
});
