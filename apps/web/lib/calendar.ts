/**
 * A calendar reminder for the next check, made in the browser: no account and
 * no server needed. The learner's clock can run ahead in the demo, so the
 * event is placed on the real calendar by removing that offset. The demo skips
 * whole days, so the offset is counted in whole days: the minutes between
 * loading the page and clicking, or a little clock skew, never move the event.
 */
const DAY_MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, "0");
const date = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
const stamp = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
const text = (s: string) => s.replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");

export function checkEvent(dueAt: number, learnerNow: number, origin: string, count = 1): string {
  // Checks fall due at the start of the learner's day: decide that on their clock, before shifting.
  const due = new Date(dueAt);
  const allDay = due.getHours() === 0 && due.getMinutes() === 0;
  const real = new Date(due);
  real.setDate(real.getDate() - Math.round((learnerNow - Date.now()) / DAY_MS));
  const next = new Date(real);
  next.setDate(next.getDate() + 1);
  const when = allDay
    ? [`DTSTART;VALUE=DATE:${date(real)}`, `DTEND;VALUE=DATE:${date(next)}`]
    : [`DTSTART:${stamp(real)}`, `DTEND:${stamp(new Date(real.getTime() + 15 * 60_000))}`];
  const what = count === 1 ? "A check is due" : `${count} checks are due`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LearningTo//Checks//EN",
    "BEGIN:VEVENT",
    `UID:${real.getTime()}-${Math.random().toString(36).slice(2)}@learningto`,
    `DTSTAMP:${stamp(new Date())}`,
    ...when,
    `SUMMARY:${text(`LearningTo: ${what.toLowerCase()}`)}`,
    `DESCRIPTION:${text(`${what}. A minute or two, no help: it's what grows your plants.\n${origin}`)}`,
    `URL:${origin}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${text(what)}`,
    allDay ? "TRIGGER:PT9H" : "TRIGGER:PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export function downloadCheckEvent(dueAt: number, learnerNow: number, count = 1): void {
  const ics = checkEvent(dueAt, learnerNow, window.location.origin, count);
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "learningto-check.ics";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
