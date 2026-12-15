"use client";
/**
 * A new learner's first step: what a first session is, then an explicit choice
 * of skill. Nothing is planted until the learner picks one, and the button
 * names the skill it will plant.
 */
import { useId, useState } from "react";
import { StageIcon } from "@/components/tree/StageGlyph";
import type { ApiCatalogSkill } from "@/lib/api/types";
import { plural } from "@/lib/home/today";
import { btn } from "@/lib/ui";

const STEPS = [
  ["Choose a skill", "Each one is a few concepts you practise one at a time."],
  ["Try its first concept, with help", "Hints are free. Nothing is marked against you."],
  ["Come back the next day for a check", "One question, no help. A concept's first check opens a day after you solve it."],
] as const;

/** Not yet usable: a quiet, recessed button rather than faded saffron, so it never reads as the main action (P9). */
const INACTIVE =
  "inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-md border border-rule bg-sunk px-4 py-2.5 font-medium text-ink-3";

export function FirstSession({
  skills,
  busy,
  onPlant,
}: {
  /** Skills the learner can plant. */
  skills: ApiCatalogSkill[];
  busy: boolean;
  onPlant: (skillId: string) => void;
}) {
  const [choice, setChoice] = useState<string | null>(null);
  const uid = useId();
  const chosen = skills.find((s) => s.id === choice) ?? null;
  const blocked = !chosen || busy;
  return (
    <section aria-labelledby="first-h" className="tree-card p-4 sm:p-6">
      <h2 id="first-h" tabIndex={-1} className="font-display text-2xl font-bold text-balance">Your first session</h2>
      {/* On wide screens the steps sit beside the choice, so the card uses the full width. */}
      <div className="lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-10">
      <ol className="mt-4 flex flex-col gap-3">
        {STEPS.map(([title, detail], i) => (
          <li key={title} className="flex gap-3">
            <span
              aria-hidden="true"
              className={`grid size-7 shrink-0 place-items-center rounded-full border text-sm font-semibold ${
                i === 0 ? "border-deck bg-deck text-on-deck" : "border-rule-strong text-ink-2"
              }`}
            >
              {i + 1}
            </span>
            <span className="min-w-0">
              <span className={`block ${i === 0 ? "font-semibold" : "font-medium text-ink-2"}`}>
                <span className="sr-only">Step {i + 1}: </span>
                {title}
              </span>
              <span className="block text-sm text-ink-2">{detail}</span>
            </span>
          </li>
        ))}
      </ol>

      <fieldset className="mt-6 lg:mt-4">
        <legend className="font-semibold">Choose a skill</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {skills.map((s) => {
            const topics = s.areas.length;
            return (
              <label
                key={s.id}
                className="flex cursor-pointer flex-col rounded-lg border-2 border-rule bg-surface p-4 hover:border-rule-strong has-[:checked]:border-deck has-[:checked]:bg-sunk"
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span id={`${uid}-${s.id}-t`} className="block text-lg font-semibold leading-snug">{s.title}</span>
                    <span className="block text-caption text-ink-3">{s.domain}</span>
                  </span>
                  <input
                    type="radio"
                    name={`${uid}-skill`}
                    value={s.id}
                    checked={choice === s.id}
                    onChange={() => setChoice(s.id)}
                    aria-labelledby={`${uid}-${s.id}-t`}
                    aria-describedby={`${uid}-${s.id}-d`}
                    className="size-6 shrink-0 accent-deck"
                  />
                </span>
                <span id={`${uid}-${s.id}-d`} className="mt-2 text-sm text-ink-2">
                  {s.summary} {topics > 0 ? `${plural(topics, "topic")}, ` : ""}
                  {plural(s.concepts, "concept")}.
                </span>
                <span aria-hidden="true" className="mt-3 flex flex-wrap gap-1">
                  {s.outline.map((c) => (
                    <StageIcon key={c.id} stage={null} health={null} size={18} />
                  ))}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
        <button
          type="button"
          aria-disabled={blocked}
          aria-describedby={`${uid}-note`}
          onClick={() => !blocked && onPlant(chosen.id)}
          className={`min-h-11 text-base sm:px-6 ${chosen ? btn.primary + " aria-disabled:cursor-wait" : INACTIVE}`}
        >
          {busy && chosen ? `Planting ${chosen.title}…` : chosen ? `Plant ${chosen.title}` : "Plant this skill"}
        </button>
        <p id={`${uid}-note`} className="text-sm text-ink-2">
          {chosen ? "Then try its first concept, with help." : "Choose a skill first. You can add more skills later."}
        </p>
      </div>
    </section>
  );
}
