import { z } from "zod";
import { ApiError, responseError } from "./client";

export const catalogId = "https://learningto.app/catalogs/workbench/v1";

export const helpRung = z.object({
  kind: z.enum(["key-idea", "walkthrough", "solution"]),
  title: z.string(),
  steps: z.array(z.string()),
}).strict();

const itemId = z.string().regex(/^[0-9a-f]{32}$/);
const item = z.object({
  id: itemId,
  skill_id: z.string(),
  concept_title: z.string(),
  concept_id: z.string(),
  purpose: z.enum(["practice", "check"]),
  resolved: z.boolean(),
  fresh: z.boolean().optional(),
  gap_days: z.number().nullable().optional(),
}).strict();

const result = z.object({
  correct: z.boolean(),
  resolved: z.boolean(),
  outcome: z.enum(["alone", "with-help", "not-yet"]).optional(),
  why: z.string().nullable().optional(),
  memory_started: z.boolean().optional(),
  wrong_tries: z.number().int().nonnegative().optional(),
  help_used: z.boolean().optional(),
  solution: helpRung.optional(),
  answer_id: z.string().optional(),
  stability_before: z.number().optional(),
  stability_after: z.number().optional(),
  next_due_at: z.string().optional(),
  next: z.enum(["similar", "another", "another-check", "practise"]).optional(),
  fresh: z.boolean().optional(),
  gap_days: z.number().nullable().optional(),
}).strict();

const duration = z.enum(["w", "h", "q", "8", "16"]);
const accidental = z.enum(["sharp", "flat", "natural"]);
const staffEvent = z.discriminatedUnion("type", [
  z.object({ type: z.literal("note"), pos: z.number().int().min(-24).max(24), dur: duration,
    acc: accidental.nullable(), dots: z.number().int().min(0).max(2), tie: z.boolean(), mark: z.boolean() }).strict(),
  z.object({ type: z.literal("rest"), dur: duration, dots: z.number().int().min(0).max(2) }).strict(),
  z.object({ type: z.literal("gap") }).strict(),
]);
export const staffFigure = z.object({
  clef: z.enum(["treble", "bass"]).nullable(),
  key: z.object({ kind: z.enum(["sharp", "flat"]), count: z.number().int().min(0).max(7),
    positions: z.array(z.number().int()).max(7) }).strict().nullable(),
  time: z.tuple([z.number().int().positive(), z.number().int().positive()]).nullable(),
  events: z.array(staffEvent).max(64),
}).strict();
export const textFigure = z.string().min(1).max(400);

export const exerciseState = z.object({ item, result: result.nullable(), ruledOut: z.array(z.string()) }).strict();
const payload = z.object({ state: exerciseState, messages: z.array(z.unknown()).min(1) }).strict();
export type ExerciseItem = z.infer<typeof item>;
export type ExerciseResult = z.infer<typeof result>;

const baseEvent = {
  surfaceId: z.string(),
  sourceComponentId: z.string(),
  timestamp: z.string(),
};
export const exerciseAction = z.object({
  version: z.literal("1.0"),
  action: z.discriminatedUnion("name", [
    z.object({ ...baseEvent, name: z.literal("open-help"), context: z.object({
      itemId, opened: z.number().int().min(0).max(3),
    }) }),
    z.object({ ...baseEvent, name: z.literal("submit-answer"), context: z.object({
      itemId, choiceId: z.string().min(1).max(16),
    }) }),
    z.object({ ...baseEvent, name: z.literal("skip-answer"), context: z.object({
      itemId, choiceId: z.literal("dont-know"),
    }) }),
  ]),
});

export type ExerciseAction = z.infer<typeof exerciseAction>;
type Command = { operation: "practice"; conceptId: string }
  | { operation: "check"; conceptId: string | null }
  | ({ operation: "action" } & ExerciseAction);

export type ExerciseFrame = z.infer<typeof exerciseState> & { messages: unknown[] };

export class ExerciseInterrupted extends ApiError {
  constructor(readonly retry: () => Promise<ExerciseFrame>) {
    super("A connection problem interrupted the exercise. Try again.", 0, "request-interrupted");
  }
}

export async function runExercise(
  learnerId: string, command: Command, idempotencyKey = crypto.randomUUID(),
): Promise<ExerciseFrame> {
  // A retry keeps its key so the server can replay a response it already committed.
  for (let attempt = 0; attempt < 2; attempt++) {
    let body: unknown;

    try {
      const response = await fetch(`/api/learners/${learnerId}/workbench/commands`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
        body: JSON.stringify(command),
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      if (response.status >= 500) continue;
      if (!response.ok) throw await responseError(response);
      body = await response.json();
    } catch (error) {
      if (error instanceof ApiError) throw error;
      continue;
    }

    const parsed = payload.safeParse(body);
    if (!parsed.success) {
      throw new ApiError("The server returned an incomplete exercise. Try again.", 502, "invalid-exercise");
    }
    return { ...parsed.data.state, messages: parsed.data.messages };
  }
  throw new ExerciseInterrupted(() => runExercise(learnerId, command, idempotencyKey));
}
