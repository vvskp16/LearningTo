/** Shapes returned by the LearningTo API. Times arrive as ISO strings. */
import type { AttemptKind, Outcome } from "@/lib/plant/lifecycle";

export interface ApiAttempt {
  at: string;
  kind: AttemptKind;
  outcome: Outcome;
}

export interface ApiMemory {
  stability_days: number;
  difficulty: number;
  first_solved_at: string;
  last_review_at: string;
  last_recall_at: string;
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
}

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

export interface ApiGarden {
  now: string;
  learner: { id: string; name: string; timezone: string };
  beds: ApiPlot[];
  due: ApiDue[];
  catalog: { id: string; title: string; summary: string; concepts: number; planted: boolean }[];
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

export interface ApiItem {
  id: string;
  skill_id: string;
  concept_title: string;
  concept_id: string;
  purpose: "practice" | "check";
  prompt: string;
  figure: Figure;
  choices: { id: string; label: string }[];
  help_rung: number;
  help_total: number;
  help: HelpRung[];
  resolved: boolean;
  outcome: Outcome | null;
}

export interface ApiAnswer {
  correct: boolean;
  resolved: boolean;
  outcome?: Outcome;
  why?: string | null;
  memory_started?: boolean;
  /** Practice only: wrong picks before the right one, and whether any hint was opened. */
  wrong_tries?: number;
  help_used?: boolean;
  solution?: HelpRung;
  answer_id?: string;
  stability_before?: number;
  stability_after?: number;
  next_due_at?: string;
  next?: "similar" | "another" | "another-check" | "practise";
  item: ApiItem;
}
