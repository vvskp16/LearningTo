import { describe, expect, it } from "vitest";
import { awayLine, firstReminderDay, nextReminderAt, skillMessage, waitingLine } from "./calm";
import type { ApiAway, ApiPlot } from "@/lib/api/types";

const away = (days: number, due: number) => ({ skill_id: "s", title: "S", days_away: days, due_count: due } as ApiAway);
const plot = (over: Partial<ApiPlot>) => ({ skill: { id: "mental-addition", title: "Mental addition", summary: "" }, ...over }) as ApiPlot;

describe("calm check list words", () => {
  it("counts the checks that can wait, never lists them", () => {
    expect(waitingLine(1)).toBe("1 more can wait.");
    expect(waitingLine(9)).toBe("9 more can wait.");
  });

  it("says how long a skill was left and what is ready", () => {
    expect(awayLine(away(25, 1))).toBe("Away 25 days · 1 check ready");
    expect(awayLine(away(14, 3))).toBe("Away 14 days · 3 checks ready");
  });

  it("says what a skill choice did", () => {
    expect(skillMessage("pause", plot({ paused_until: "2027-01-26T00:00:00Z" }))).toMatch(/^Mental addition is paused until /);
    expect(skillMessage("remove", plot({ removed: true }))).toBe("Mental addition is out of recall. Your progress is kept.");
    expect(skillMessage("resume", plot({}))).toBe("Mental addition is back in recall.");
  });
});

describe("first reminder day", () => {
  const at = (iso: string) => new Date(iso).getTime();
  it("names the next daily run after the check opens, in the learner's own clock", () => {
    const now = at("2026-12-22T20:00:00Z");
    expect(nextReminderAt(at("2026-12-24T01:00:00Z"), now)).toBe(at("2026-12-24T03:30:00Z"));
    expect(nextReminderAt(at("2026-12-24T05:00:00Z"), now)).toBe(at("2026-12-25T03:30:00Z"));
    expect(nextReminderAt(at("2026-12-22T10:00:00Z"), now)).toBe(at("2026-12-23T03:30:00Z")); // already open
    expect(firstReminderDay(at("2026-12-24T01:00:00Z"), now)).toMatch(/ around \d/);
  });
});
