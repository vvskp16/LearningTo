"use client";
/**
 * A new learner's first step: what a first session is, then one card per skill,
 * each with its own Plant button that names the skill. There is no separate
 * choose-then-confirm step, so no button is ever shown disabled.
 */
import { NotPlantedIcon } from "@/components/tree/StageGlyph";
import type { ApiCatalogSkill } from "@/lib/api/types";
import { plural } from "@/lib/home/today";
import { btn } from "@/lib/ui";

const STEPS = [
  ["Plant a skill", "Each one is a few concepts you grow one at a time."],
  ["Try its first concept, with help", "Hints are free. Nothing is marked against you."],
  ["Come back the next day for a check", "One question, no help."],
] as const;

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
  return (
    <section aria-labelledby="first-h" className="card @container">
      <h2 id="first-h" tabIndex={-1} className="scroll-mt-6 font-display text-2xl font-bold text-balance">Your first session</h2>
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

      <ul className="mt-6 grid gap-3 @md:grid-cols-2" aria-label="Skills you can plant">
        {skills.map((s) => {
          const topics = s.areas.length;
          return (
            <li key={s.id} className="flex flex-col rounded-lg border border-rule p-4">
              <span className="block text-lg font-semibold leading-snug">{s.title}</span>
              <span className="block text-caption text-ink-3">{s.domain}</span>
              <span className="mt-2 text-sm text-ink-2">
                {s.summary} {topics > 0 ? `${plural(topics, "topic")}, ` : ""}
                {plural(s.concepts, "concept")}.
              </span>
              <span aria-hidden="true" className="mt-3 flex flex-wrap gap-1">
                {s.outline.map((c) => (
                  <NotPlantedIcon key={c.id} size={18} />
                ))}
              </span>
              <button
                type="button"
                aria-disabled={busy}
                onClick={() => !busy && onPlant(s.id)}
                className={`${btn.secondary} mt-4 min-h-11 self-start text-base aria-disabled:cursor-wait`}
              >
                Plant {s.title}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-sm text-ink-2">You can add more skills later.</p>
    </section>
  );
}
