/** Words for the calm check list (design-system "Calm check list", 2026-12-23). */
import type { ApiAway, ApiPlot, NudgeAction } from "@/lib/api/types";
import { dayLabel, shortDate } from "@/lib/home/today";

/** "2 more can wait." Never a list: the rest come back as these are done (design-system "Calm check list"). */
export const waitingLine = (n: number) => (n === 1 ? "1 more can wait." : `${n} more can wait.`);

/** What happened, for the status line: "Mental addition is paused until Tue 26 Jan." */
export function skillMessage(action: NudgeAction, plot: ApiPlot): string {
  const title = plot.skill.title;
  if (action === "pause" && plot.paused_until) return `${title} is paused until ${shortDate(Date.parse(plot.paused_until))}.`;
  if (action === "remove") return `${title} is out of recall. Your progress is kept.`;
  return `${title} is back in recall.`;
}

/** "Away 25 days · 1 check ready" */
export function awayLine(a: ApiAway): string {
  const days = a.days_away >= 2 ? `${a.days_away} days` : "a while";
  return `Away ${days} · ${a.due_count === 1 ? "1 check ready" : `${a.due_count} checks ready`}`;
}

/** Reminders go out in the morning (09:00 in India from the daily job); a check opening later waits a day. */
export const REMINDER_HOUR = 9;

/**
 * The day the first reminder would arrive for a check that opens at `opens`, in Home's day words: "Tomorrow",
 * "Thursday". A check opening after the morning time is reminded the next morning.
 */
export function firstReminderDay(opens: number, now: number): string {
  const at = new Date(Math.max(opens, now));
  const morning = new Date(at);
  morning.setHours(REMINDER_HOUR, 0, 0, 0);
  if (at.getTime() > morning.getTime()) morning.setDate(morning.getDate() + 1);
  const label = dayLabel(morning.getTime(), now);
  if (label === "Later today") return "today";
  if (label === "Tomorrow" || label.startsWith("Next ") || label.startsWith("In ")) return label[0].toLowerCase() + label.slice(1);
  return `on ${label}`;
}
