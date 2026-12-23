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
/**
 * When the daily reminder job runs: 03:30 UTC (apps/web/vercel.json, "30 3 * * *"), which is 9 AM in India. Vercel's
 * Hobby plan runs a daily job once within that hour, so the words say "around" (review F9: the time is the same
 * instant everywhere, so it is shown in the learner's own clock, not assumed to be 9 AM).
 */
export const REMINDER_UTC = { hour: 3, minute: 30 };

/** The first daily run at or after the moment a check opens (or now, if it is already open). */
export function nextReminderAt(opens: number, now: number): number {
  const at = new Date(Math.max(opens, now));
  const run = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate(), REMINDER_UTC.hour, REMINDER_UTC.minute));
  if (run.getTime() < at.getTime()) run.setUTCDate(run.getUTCDate() + 1);
  return run.getTime();
}

/** "around 9 AM" in the learner's own clock. */
export function reminderTime(at: number): string {
  return `around ${new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }).replace(":00", "")}`;
}

/**
 * When the first reminder would arrive for a check that opens at `opens`, in Home's day words and the learner's
 * clock: "tomorrow around 9 AM", "on Thursday around 9 AM".
 */
export function firstReminderDay(opens: number, now: number): string {
  const run = nextReminderAt(opens, now);
  const label = dayLabel(run, now);
  const day =
    label === "Later today"
      ? "today"
      : label === "Tomorrow" || label.startsWith("Next ") || label.startsWith("In ")
        ? label[0].toLowerCase() + label.slice(1)
        : `on ${label}`;
  return `${day} ${reminderTime(run)}`;
}
