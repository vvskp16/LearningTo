"use client";
/**
 * A new learner's first step: one line on what a first session is, then one card per skill, each with its own Plant
 * button that names the skill; the first is the screen's one primary action. There is no separate choose-then-confirm
 * step, so no button is ever shown disabled.
 */
import type { ApiCatalogSkill } from "@/lib/api/types";
import { plural } from "@/lib/home/today";
import { btn } from "@/lib/ui";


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
      {/* One line, not three numbered steps: the buttons below are the first step (review F3, 2026-12-22). */}
      <p className="mt-2 text-ink-2">Plant a skill and try its first problem, with free hints. A one-question check comes the next day.</p>

      {skills.length > 0 && <ul className="mt-6 grid gap-3 @md:grid-cols-2" aria-label="Skills you can plant">
        {skills.map((s, i) => {
          const topics = s.areas.length;
          return (
            <li key={s.id} className="flex flex-col rounded-lg border border-rule p-4">
              <span className="block text-lg font-semibold leading-snug">{s.title}</span>
              <span className="block text-caption text-ink-3">{s.domain}</span>
              <span className="mt-2 text-sm text-ink-2">
                {s.summary} {topics > 0 ? `${plural(topics, "topic")}, ` : ""}
                {plural(s.concepts, "concept")}.
              </span>
              <button
                type="button"
                aria-disabled={busy}
                onClick={() => !busy && onPlant(s.id)}
                // One primary on the screen: the first skill, so a new learner sees where to start.
                className={`${i === 0 ? btn.primary : btn.secondary} mt-4 min-h-11 self-start text-base aria-disabled:cursor-wait`}
              >
                Plant {s.title}
              </button>
            </li>
          );
        })}
      </ul>}
      <p className="mt-3 text-sm text-ink-2">You can add more skills later.</p>
    </section>
  );
}
