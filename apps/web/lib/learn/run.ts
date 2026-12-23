/**
 * A run outlives a reload (follow-up review N1): which checks are left, how many are done and which one is open,
 * kept for this tab and this run's starting point (Home, a skill page or one concept).
 */
export type SavedRun = {
  learner: string;
  id: string;
  /** Where the run started. Home offers to continue only a run it started (review N7). */
  from?: "home" | "skill" | "concept";
  left: string[];
  done: number;
  open: string | null;
};
const RUN_KEY = "learningto.check-run";

function readRun(): SavedRun | null {
  try {
    return JSON.parse(sessionStorage.getItem(RUN_KEY) ?? "null") as SavedRun | null;
  } catch {
    return null;
  }
}

export function loadRun(learner: string, id: string | null): SavedRun | null {
  if (!id) return null;
  const saved = readRun();
  return saved && saved.learner === learner && saved.id === id ? saved : null;
}

export function saveRun(run: SavedRun) {
  try {
    sessionStorage.setItem(RUN_KEY, JSON.stringify(run));
  } catch { /* Private browsing: a reload then starts a new run, as before. */ }
}

/**
 * A run this tab left before it ended, with the checks still to ask that are still due. Home offers to continue it
 * instead of starting a fresh three (follow-up review N5: "starting again offers the 2 left of the 3").
 */
export function unfinishedRun(learner: string, due: ReadonlySet<string>): { id: string; left: number } | null {
  const saved = readRun();
  if (!saved || saved.learner !== learner || !saved.id || saved.from !== "home") return null;
  const left = [...(saved.open ? [saved.open] : []), ...saved.left].filter((id) => due.has(id));
  return left.length > 0 ? { id: saved.id, left: left.length } : null;
}
