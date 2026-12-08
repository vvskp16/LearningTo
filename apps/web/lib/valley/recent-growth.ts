import { plantFor } from "@/lib/api/plant";
import type { ApiConcept } from "@/lib/api/types";
import { GROWTH_STAGES } from "@/lib/plant/lifecycle";

const keyFor = (learner: string, skill: string) => `learningto.growth:${learner}:${skill}`;

export function readGrowthStages(learner: string, skill: string): Map<string, number> {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(keyFor(learner, skill)) ?? "{}");
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return new Map();
    return new Map(Object.entries(saved).filter(
      ([, stage]) => Number.isInteger(stage) && stage >= 0 && stage < GROWTH_STAGES.length,
    ));
  } catch {
    return new Map();
  }
}

/** Keep the earliest stage before successful answers in this tab, until the valley presents the update. */
export function rememberGrowthStage(learner: string, skill: string, concept: ApiConcept | null, now: number) {
  if (!concept) return;
  const stages = readGrowthStages(learner, skill);
  if (stages.has(concept.id)) return;
  stages.set(concept.id, plantFor(concept, now).stageIndex);
  try {
    sessionStorage.setItem(keyFor(learner, skill), JSON.stringify(Object.fromEntries(stages)));
  } catch {
    // The orchard can still show the current stage when storage is unavailable.
  }
}

export function clearGrowthStages(learner: string, skill: string, shown: ReadonlyMap<string, number>) {
  const pending = readGrowthStages(learner, skill);
  for (const [id, stage] of shown) if (pending.get(id) === stage) pending.delete(id);
  try {
    if (pending.size) sessionStorage.setItem(keyFor(learner, skill), JSON.stringify(Object.fromEntries(pending)));
    else sessionStorage.removeItem(keyFor(learner, skill));
  } catch {
    // Growth is still stored on the server.
  }
}
