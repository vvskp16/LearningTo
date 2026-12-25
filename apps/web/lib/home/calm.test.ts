import { describe, expect, it } from "vitest";
import { awayLine, skillMessage, waitingLine } from "./calm";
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
