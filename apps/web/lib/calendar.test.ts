import { describe, expect, it } from "vitest";
import { checkEvent } from "./calendar";

describe("checkEvent", () => {
  it("makes an all-day event for a check due at the start of a day", () => {
    const now = Date.now();
    const due = new Date(now + 3 * 86_400_000);
    due.setHours(0, 0, 0, 0);
    const ics = checkEvent(due.getTime(), now, "https://example.test");
    expect(ics).toMatch(/BEGIN:VEVENT[\s\S]*DTSTART;VALUE=DATE:\d{8}\r\n/);
    expect(ics).toContain("SUMMARY:LearningTo: a check is due");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
  it("removes the demo clock's offset so the event lands on the real calendar", () => {
    const real = Date.now();
    const learnerNow = real + 10 * 86_400_000; // ten days skipped ahead
    const due = new Date(learnerNow + 86_400_000);
    due.setHours(14, 30, 0, 0);
    const ics = checkEvent(due.getTime(), learnerNow, "https://example.test", 3);
    const start = /DTSTART:(\d{8}T\d{4})/.exec(ics)![1];
    const expected = new Date(due.getTime() - (learnerNow - real));
    const p = (n: number) => String(n).padStart(2, "0");
    expect(start.slice(0, 8)).toBe(`${expected.getUTCFullYear()}${p(expected.getUTCMonth() + 1)}${p(expected.getUTCDate())}`);
    expect(ics).toContain("3 checks are due");
  });
});
