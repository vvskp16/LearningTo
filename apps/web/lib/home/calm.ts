/** Words for the calm check list (design-system "Calm check list", 2026-12-23). */
import type { ApiAway, ApiPlot, NudgeAction } from "@/lib/api/types";
import { shortDate } from "@/lib/home/today";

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
