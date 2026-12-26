import { afterEach, describe, expect, it, vi } from "vitest";
import { checkEvent } from "./calendar";

const DAY = 86_400_000;
const lines = (ics: string, prefix: string) => ics.split("\r\n").filter((l) => l.startsWith(prefix));
const ymd = (d: Date) =>
  `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;

describe("checkEvent", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("makes an all-day event for a check due at the start of a day", () => {
    const now = Date.now();
    const due = new Date(now + 3 * DAY);
    due.setHours(0, 0, 0, 0);
    const ics = checkEvent(due.getTime(), now, "https://example.test");
    expect(ics).toMatch(/BEGIN:VEVENT[\s\S]*DTSTART;VALUE=DATE:\d{8}\r\n/);
    expect(ics).toContain("SUMMARY:LearningTo: a check is due");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it.each([
    ["at load", 0],
    ["two minutes after load", 2 * 60_000],
    ["an hour after load", 60 * 60_000],
    ["with the server clock five minutes ahead", -5 * 60_000],
  ])("stays all-day on the due date with a 9:00 alarm when clicked %s", (_label, drift) => {
    const fetchedNow = new Date(2026, 11, 16, 23, 59).getTime(); // close to midnight on purpose
    const due = new Date(2026, 11, 19); // start of the learner's day
    vi.useFakeTimers();
    vi.setSystemTime(fetchedNow + drift);
    const ics = checkEvent(due.getTime(), fetchedNow, "https://example.test");
    expect(lines(ics, "DTSTART")).toEqual(["DTSTART;VALUE=DATE:20261219"]);
    expect(lines(ics, "DTEND")).toEqual(["DTEND;VALUE=DATE:20261220"]);
    expect(lines(ics, "TRIGGER")).toEqual(["TRIGGER:PT9H"]);
  });

  it("moves an all-day event back by the days the learner's clock is ahead", () => {
    const real = new Date(2026, 11, 16, 10, 0).getTime();
    const learnerNow = real + 10 * DAY; // ten days skipped ahead
    const due = new Date(2026, 11, 29); // due on the learner's clock
    vi.useFakeTimers();
    vi.setSystemTime(real + 3 * 60_000); // clicked a few minutes after load
    const ics = checkEvent(due.getTime(), learnerNow, "https://example.test", 3);
    expect(lines(ics, "DTSTART")).toEqual([`DTSTART;VALUE=DATE:${ymd(new Date(2026, 11, 19))}`]);
    expect(lines(ics, "TRIGGER")).toEqual(["TRIGGER:PT9H"]);
    expect(ics).toContain("3 checks are due");
  });

  it("keeps a timed check at its time, on the real calendar, with the alarm at that time", () => {
    const real = Date.now();
    const learnerNow = real + 10 * DAY; // ten days skipped ahead
    const due = new Date(learnerNow + DAY);
    due.setHours(14, 30, 0, 0);
    vi.useFakeTimers();
    vi.setSystemTime(real + 2 * 60_000);
    const ics = checkEvent(due.getTime(), learnerNow, "https://example.test");
    const expected = new Date(due);
    expected.setDate(expected.getDate() - 10);
    const p = (n: number) => String(n).padStart(2, "0");
    const utc = `${expected.getUTCFullYear()}${p(expected.getUTCMonth() + 1)}${p(expected.getUTCDate())}T${p(expected.getUTCHours())}${p(expected.getUTCMinutes())}00Z`;
    expect(lines(ics, "DTSTART")).toEqual([`DTSTART:${utc}`]);
    expect(lines(ics, "TRIGGER")).toEqual(["TRIGGER:PT0M"]);
  });
});
