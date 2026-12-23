/** The coach conversation. The server returns the whole sitting each time, so nothing is merged here. */
import { z } from "zod";
import { ApiError, responseError } from "./client";
import { exerciseState, type ExerciseAction } from "./workbench";

const figure = { prompt: z.string(), figure: z.record(z.unknown()), figure_kind: z.enum(["staff", "text"]) };
const base = { id: z.number().int(), role: z.enum(["coach", "learner"]) };

const turn = z.discriminatedUnion("kind", [
  z.object({ ...base, kind: z.literal("text"), text: z.string(), source: z.enum(["authored", "model"]).optional() }),
  z.object({
    ...base, kind: z.literal("hint"), title: z.string(), steps: z.array(z.string()),
    rung: z.number().int(), given: z.boolean(),
  }),
  z.object({
    ...base, kind: z.literal("example"), ...figure, answer: z.string(), steps: z.array(z.string()),
    idea: z.object({ title: z.string(), steps: z.array(z.string()) }).nullable(),
  }),
  z.object({
    ...base, kind: z.literal("task"), ...figure, purpose: z.enum(["practice", "check"]), answer: z.string(),
    picked: z.string().nullable(), correct: z.boolean(), outcome: z.enum(["alone", "with-help", "not-yet"]),
    why: z.string().nullable(), wrong_tries: z.number().int(), hints: z.number().int(), steps: z.array(z.string()),
    gap_days: z.number().nullable(), fresh: z.boolean().nullable(), next_due_at: z.string().nullable(),
  }),
]);

const move = z.object({
  label: z.string(), primary: z.boolean(), detail: z.string().nullish(),
  /** "place" goes somewhere else (another topic or skill); "here" acts on this problem or sitting. */
  group: z.enum(["here", "place"]).optional(),
  command: z.object({
    operation: z.literal("move"), move: z.string(), conceptId: z.string().optional(), skillId: z.string().optional(),
  }),
});

const snapshot = z.object({
  session_id: z.string(),
  now: z.string(),
  concept: z.object({
    id: z.string(), title: z.string(), summary: z.string(), skill_id: z.string(), skill_title: z.string(),
  }).nullable(),
  support: z.object({
    level: z.union([z.literal(0), z.literal(1), z.literal(2)]), reason: z.string(), chosen: z.boolean(),
  }).nullable(),
  turns: z.array(turn),
  live: z.object({ state: exerciseState, messages: z.array(z.unknown()).min(1), feedback: z.string().nullable() }).nullable(),
  moves: z.array(move),
});

export type CoachSnapshot = z.infer<typeof snapshot>;
export type CoachTurn = CoachSnapshot["turns"][number];
export type CoachMove = z.infer<typeof move>;
export type SupportLevel = 0 | 1 | 2;
export type CoachCommand =
  | { operation: "open"; conceptId: string | null }
  | { operation: "say"; text: string }
  | { operation: "support"; level: SupportLevel }
  | CoachMove["command"]
  | ({ operation: "action" } & ExerciseAction);

/** Sends one command. A retry keeps its key, so a command that did land is answered, never repeated. */
export async function sendToCoach(learnerId: string, command: CoachCommand, key: string): Promise<CoachSnapshot> {
  for (let attempt = 0; attempt < 2; attempt++) {
    let body: unknown;
    try {
      const response = await fetch(`/api/learners/${learnerId}/coach/commands`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": key },
        body: JSON.stringify(command),
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      if (response.status >= 500) continue;
      if (!response.ok) {
        const error = await responseError(response);
        // A server from before the chat existed has no such address. Asking again can't help.
        if (error.status === 404 && !error.code && error.message === "Not Found") {
          throw new ApiError("The chat isn't switched on here yet. Your garden and checks still work.", 404, "coach-missing");
        }
        throw error;
      }
      body = await response.json();
    } catch (error) {
      if (error instanceof ApiError) throw error;
      continue;
    }
    const parsed = snapshot.safeParse(body);
    if (!parsed.success) throw new ApiError("The server sent something this page can't show. Try again.", 502, "invalid-coach");
    return parsed.data;
  }
  throw new ApiError("The connection dropped before that went through. Nothing is lost.", 0, "request-interrupted");
}
