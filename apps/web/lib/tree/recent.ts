/**
 * Recently opened skills, kept in this browser for this learner only. They
 * never go into a shared link. Opening a skill's details, practice or check
 * counts; merely passing over it on the map does not.
 */
export interface RecentEntry {
  conceptId: string;
  /** Epoch ms on the learner's clock. */
  at: number;
}

const KEY = "learningto.recent";
const KEEP = 12;
export const SHOWN = 3;

type Store = Record<string, RecentEntry[]>;

function read(): Store {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as unknown;
    return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Store) : {};
  } catch {
    return {};
  }
}

/** Newest first, one entry per skill. */
export function addRecent(list: readonly RecentEntry[], conceptId: string, at: number): RecentEntry[] {
  return [{ conceptId, at }, ...list.filter((e) => e.conceptId !== conceptId)].slice(0, KEEP);
}

export function loadRecent(learnerId: string): RecentEntry[] {
  const list = read()[learnerId];
  return Array.isArray(list) ? list.filter((e) => typeof e?.conceptId === "string" && Number.isFinite(e?.at)) : [];
}

export function recordRecent(learnerId: string, conceptId: string, at: number): RecentEntry[] {
  const store = read();
  const next = addRecent(store[learnerId] ?? [], conceptId, at);
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...store, [learnerId]: next }));
  } catch {
    /* Private browsing or a full store: the list is a convenience. */
  }
  return next;
}

const DAY_MS = 86_400_000;

function dayStart(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** "Today", "Yesterday", "3 days ago", "2 weeks ago". */
export function openedWhen(at: number, now: number): string {
  const days = Math.round((dayStart(now) - dayStart(at)) / DAY_MS);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  return `${Math.round(days / 30)} months ago`;
}
