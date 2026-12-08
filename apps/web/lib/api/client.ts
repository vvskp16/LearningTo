/** Thin fetch wrapper. Requests go to /api, which Next rewrites to the API server. */
import type { ApiAnswer, ApiGarden, ApiItem, ApiPlot } from "./types";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string | null,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init?: { method?: "GET" | "POST"; body?: unknown }): Promise<T> {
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
  if (!res.ok) {
    let detail = res.statusText;
    let code: string | null = null;
    try {
      const body = (await res.json()) as { detail?: unknown; code?: string };
      if (typeof body.detail === "string") detail = body.detail;
      code = body.code ?? null;
    } catch {
      /* not JSON */
    }
    throw new ApiError(detail, res.status, code);
  }
  return (await res.json()) as T;
}

export const api = {
  createLearner: (timezone: string, name = "") =>
    call<{ id: string; name: string; timezone: string }>("/learners", { method: "POST", body: { name, timezone } }),
  setTimezone: (lid: string, timezone: string) =>
    call<{ timezone: string }>(`/learners/${lid}/timezone`, { method: "POST", body: { timezone } }),
  garden: (lid: string) => call<ApiGarden>(`/learners/${lid}/garden`),
  plant: (lid: string, skillId: string) =>
    call<ApiPlot>(`/learners/${lid}/beds`, { method: "POST", body: { skill_id: skillId } }),
  plot: (lid: string, skillId: string) => call<ApiPlot>(`/learners/${lid}/skills/${skillId}`),
  practise: (lid: string, conceptId: string) =>
    call<ApiItem>(`/learners/${lid}/practice`, { method: "POST", body: { concept_id: conceptId } }),
  check: (lid: string, conceptId?: string) =>
    call<ApiItem>(`/learners/${lid}/checks`, { method: "POST", body: { concept_id: conceptId ?? null } }),
  help: (lid: string, itemId: string) => call<ApiItem>(`/learners/${lid}/items/${itemId}/help`, { method: "POST" }),
  answer: (lid: string, itemId: string, choiceId: string) =>
    call<ApiAnswer>(`/learners/${lid}/items/${itemId}/answer`, { method: "POST", body: { choice_id: choiceId } }),
  advanceClock: (lid: string, days: number) =>
    call<{ offset_days: number; now: string }>(`/learners/${lid}/clock`, { method: "POST", body: { days } }),
};
