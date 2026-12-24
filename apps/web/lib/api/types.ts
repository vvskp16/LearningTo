/** Shapes returned by the LearningTo API. Times arrive as ISO strings. */
import type { AttemptKind, Outcome } from "@/lib/plant/lifecycle";

export interface ApiAttempt {
  at: string;
  kind: AttemptKind;
  outcome: Outcome;
  /** Days since the last relevant exposure; older responses omit it. */
  gap_days?: number | null;
  /** False when the problem had been seen before; not sent yet. */
  fresh?: boolean | null;
}

export interface ApiMemory {
  stability_days: number;
  difficulty: number;
  first_solved_at: string;
  last_review_at: string;
  last_recall_at: string;
  /** When the learner last practised or saw the answer; a check counts only a day after it. Older APIs omit it. */
  last_exposure_at?: string;
  due_at: string;
  checks: number;
  lapses: number;
}

export interface ApiConcept {
  id: string;
  title: string;
  summary: string;
  prerequisites: string[];
  col: number;
  row: number;
  planted_at: string;
  attempts: ApiAttempt[];
  memory: ApiMemory | null;
  recall: number | null;
  can_check: boolean;
  due: boolean;
  ready: boolean;
  suggested: boolean;
  /** The learner's answer to a recall nudge: paused until this time (never due until then). */
  paused_until?: string | null;
  /** Taken out of recall by the learner: never due until they bring it back. Evidence is kept. */
  removed?: boolean;
  /** Removing asks first while the concept has held fewer than two checks. */
  remove_needs_confirm?: boolean;
  /** The learner's last named mistake since their last held check: what the next recall aims at. */
  slip?: ApiSlip | null;
}

/** A named mistake (apps/api content/slips.py). `did` finishes "Last time you ..."; `rule` corrects it. */
export interface ApiSlip {
  id: string;
  did: string;
  rule: string;
}

export type NudgeAction = "pause" | "remove" | "resume";

/** A part of a skill's bed: concepts that belong together. */
export interface ApiArea {
  id: string;
  title: string;
  summary: string;
  concepts: string[];
}

export interface ApiPlot {
  now: string;
  skill: { id: string; title: string; summary: string };
  planted: boolean;
  planted_at: string | null;
  concepts: ApiConcept[];
  areas: ApiArea[];
  edges: { from: string; to: string }[];
  /** The links the learner built in their own map of this skill (guided building), shaped like `edges`. */
  my_links?: { from: string; to: string }[];
  due_count: number;
  suggested: string | null;
}

export interface ApiDue {
  skill_id: string;
  concept_id: string;
  title: string;
  recall: number;
  due_at: string;
}

/** A skill the product offers, with the outline the home skill tree is drawn from. */
export interface ApiCatalogSkill {
  id: string;
  title: string;
  summary: string;
  concepts: number;
  planted: boolean;
  /** The broad field on the skill tree, such as Music or Math. */
  domain: string;
  /** Named parts of the skill; empty when the skill is one implicit part. */
  areas: ApiArea[];
  /** Every concept, in catalog order. */
  outline: { id: string; title: string; summary: string }[];
}

export interface ApiGarden {
  now: string;
  learner: { id: string; name: string; timezone: string };
  beds: ApiPlot[];
  due: ApiDue[];
  catalog: ApiCatalogSkill[];
  desired_retention: number;
  time_travel: boolean;
}

// ---- problems

export type Accidental = "sharp" | "flat" | "natural";
export type Duration = "w" | "h" | "q" | "8" | "16";

export type StaffEvent =
  | { type: "note"; pos: number; dur: Duration; acc: Accidental | null; dots: number; tie: boolean; mark: boolean }
  | { type: "rest"; dur: Duration; dots: number }
  | { type: "gap" };

export interface Figure {
  clef: "treble" | "bass" | null;
  key: { kind: "sharp" | "flat"; count: number; positions: number[] } | null;
  time: [number, number] | null;
  events: StaffEvent[];
}

export interface HelpRung {
  kind: "key-idea" | "walkthrough" | "solution";
  title: string;
  steps: string[];
}
