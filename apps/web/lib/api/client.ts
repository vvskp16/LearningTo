/** Thin fetch wrapper. Requests go to /api, which Next rewrites to the API server. */
import { normalizeGarden } from "./garden";
import type { ApiGarden, ApiPlot, NudgeAction, PauseLength } from "./types";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string | null,
  ) {
    super(message);
  }
}

export async function responseError(res: Response): Promise<ApiError> {
  let detail = res.statusText || "Something went wrong.";
  let code: string | null = null;
  try {
    const body = (await res.json()) as { detail?: unknown; code?: string };
    if (typeof body.detail === "string") detail = body.detail;
    code = body.code ?? null;
  } catch {
    /* The response may come from a proxy. */
  }
  return new ApiError(detail, res.status, code);
}

async function call<T>(path: string, init?: { method?: "GET" | "POST" | "PUT"; body?: unknown }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: init?.method ?? "GET",
      headers: init?.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Can't reach the garden server. Is the API running?", 0, "offline");
  }
  if (!res.ok) throw await responseError(res);
  return (await res.json()) as T;
}

export const api = {
  createLearner: (timezone: string, claimKey?: string) =>
    call<{ id: string; name: string; timezone: string }>("/learners", {
      method: "POST",
      body: { name: "", timezone, claim_key: claimKey },
    }),
  claimKey: (lid: string, key: string) =>
    call<{ kept: boolean }>(`/learners/${lid}/claim-key`, { method: "POST", body: { claim_key: key } }),
  setTimezone: (lid: string, timezone: string) =>
    call<{ timezone: string }>(`/learners/${lid}/timezone`, { method: "POST", body: { timezone } }),
  garden: async (lid: string) => normalizeGarden(await call<ApiGarden>(`/learners/${lid}/garden`)),
  plant: (lid: string, skillId: string) =>
    call<ApiPlot>(`/learners/${lid}/beds`, { method: "POST", body: { skill_id: skillId } }),
  plot: (lid: string, skillId: string) => call<ApiPlot>(`/learners/${lid}/skills/${skillId}`),
  /** Answer a recall nudge. Remove of a concept held fewer than two checks fails with code "confirm-remove"
   * and the warning to show, until it is sent again with `confirm`. */
  nudge: (lid: string, conceptId: string, action: NudgeAction, confirm = false, length: PauseLength = "week") =>
    call<ApiPlot>(`/learners/${lid}/concepts/${conceptId}/nudge`, {
      method: "POST",
      body: { action, confirm, length },
    }),
  /** The same choice for a whole skill: pause it, take it out of recall, or bring it back. */
  skillNudge: (lid: string, skillId: string, action: NudgeAction, confirm = false, length: PauseLength = "week") =>
    call<ApiPlot>(`/learners/${lid}/skills/${skillId}/nudge`, { method: "POST", body: { action, confirm, length } }),
  /** Keep the learner's own links for one block of a skill's map (guided building). */
  saveMap: (lid: string, skillId: string, block: string, links: { concept: string; builds_on: string }[]) =>
    call<ApiPlot>(`/learners/${lid}/skills/${skillId}/map`, { method: "PUT", body: { block, links } }),
  advanceClock: (lid: string, days: number) =>
    call<{ offset_days: number; now: string }>(`/learners/${lid}/clock`, { method: "POST", body: { days } }),
};
