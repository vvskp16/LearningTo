"use client";
/**
 * "Your skills" on Today: one bed per planted skill, every concept a tile with
 * its plant, its stage and health in words, its next check and a Check ready
 * tag. Skills not planted yet show as dashed beds with a Plant button.
 */
import Link from "next/link";
import { Plant } from "@/components/plant/Plant";
import { BranchIcon } from "@/components/tree/StageGlyph";
import { checkOpensAt } from "@/lib/api/garden";
import { plantFor } from "@/lib/api/plant";
import type { ApiCatalogSkill, ApiConcept, ApiPlot } from "@/lib/api/types";
import { bedCounts, bedTopics, countParts, opensWhen, plural, stateWords } from "@/lib/home/today";
import { btn } from "@/lib/ui";

export const bedHeadingId = (skillId: string) => `bed-${skillId}-h`;

export function SkillBeds({
  beds,
  catalog,
  now,
  target,
  busy,
  justPlanted,
  onPlant,
  onOpen,
}: {
  beds: ApiPlot[];
  catalog: ApiCatalogSkill[];
  now: number;
  target: number;
  busy: boolean;
  /** The skill planted moments ago on this page, if any. */
  justPlanted: string | null;
  onPlant: (skillId: string) => void;
  /** A concept was opened: remember it as recently opened. */
  onOpen: (conceptId: string) => void;
}) {
  const plotOf = new Map(beds.map((b) => [b.skill.id, b]));
  const planted = catalog.filter((s) => plotOf.has(s.id));
  const unplanted = catalog.filter((s) => !plotOf.has(s.id));
  return (
    <section aria-labelledby="skills-h">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="skills-h" tabIndex={-1} className="scroll-mt-6 font-display text-2xl font-bold">Your skills</h2>
        <Link href="/tree" className={btn.quiet + " min-h-11 px-0 text-sm"}>
          <BranchIcon size={16} />
          See them as a tree
        </Link>
      </div>
      <div className="mt-3 flex flex-col gap-4">
        {planted.map((s) => (
          <Bed key={s.id} skill={s} plot={plotOf.get(s.id)!} now={now} target={target} fresh={justPlanted === s.id} onOpen={onOpen} />
        ))}
        {unplanted.map((s) => (
          <article
            key={s.id}
            aria-labelledby={bedHeadingId(s.id)}
            className="flex flex-col gap-3 rounded-xl border-2 border-dashed border-rule-strong p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
          >
            <div className="min-w-0">
              <p className="text-caption text-ink-3">{s.domain}</p>
              <h3 id={bedHeadingId(s.id)} className="font-display text-xl font-bold leading-tight">{s.title}</h3>
              <p className="mt-1 text-sm text-ink-2">{s.summary}</p>
              <p className="mt-1 text-caption text-ink-3">{plural(s.concepts, "concept")}, not planted yet</p>
            </div>
            <button type="button" className={btn.secondary + " min-h-11 shrink-0"} disabled={busy} onClick={() => onPlant(s.id)}>
              {busy ? "Planting…" : `Plant ${s.title}`}
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

function Bed({
  skill,
  plot,
  now,
  target,
  fresh,
  onOpen,
}: {
  skill: ApiCatalogSkill;
  plot: ApiPlot;
  now: number;
  target: number;
  fresh: boolean;
  onOpen: (conceptId: string) => void;
}) {
  const parts = countParts(bedCounts(plot, now, target));
  const topics = bedTopics(plot);
  return (
    <article aria-labelledby={bedHeadingId(skill.id)} className="tree-card p-3 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-1 sm:px-0">
        <div className="min-w-0">
          <p className="text-caption text-ink-3">{skill.domain}</p>
          <h3 id={bedHeadingId(skill.id)} tabIndex={-1} className="font-display text-xl font-bold leading-tight outline-none">
            {skill.title}
          </h3>
        </div>
        <Link href={`/skills/${skill.id}`} className={btn.quiet + " min-h-11 px-0 text-sm"}>
          Open skill bed<span className="sr-only">: {skill.title}</span>
        </Link>
      </div>
      {fresh && (
        <p className="mx-1 mt-2 rounded-lg bg-sunk p-3 text-sm text-ink-2 sm:mx-0">
          Planted just now. {plot.concepts.length === 1 ? "Its concept is a seed." : `Its ${plot.concepts.length} concepts are seeds.`}{" "}
          Open one to try a problem, with help.
        </p>
      )}
      <ul aria-label={`${skill.title} progress`} className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-1 text-sm text-ink-2 sm:px-0">
        {parts.map((p) => (
          <li key={p.words} className={p.due ? "font-medium text-help" : undefined}>
            <span className={`font-semibold ${p.due ? "" : "text-ink"}`}>{p.n}</span> {p.words}
          </li>
        ))}
      </ul>

      {topics.map((t) => (
        <div key={t.id} className="mt-4 border-t border-rule pt-3">
          {t.title && (
            <h4 className="px-1 text-sm font-semibold text-ink sm:px-0">
              {t.title} <span className="font-normal text-ink-3">{plural(t.concepts.length, "concept")}</span>
            </h4>
          )}
          <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
            {t.concepts.map((c) => (
              <li key={c.id}>
                <Tile concept={c} skillId={skill.id} now={now} target={target} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </article>
  );
}

function Tile({
  concept,
  skillId,
  now,
  target,
  onOpen,
}: {
  concept: ApiConcept;
  skillId: string;
  now: number;
  target: number;
  onOpen: (conceptId: string) => void;
}) {
  const state = plantFor(concept, now, target);
  const m = concept.memory;
  const nextCheck = m && !concept.due ? `Next check ${opensWhen(checkOpensAt(m), now)}` : null;
  return (
    <Link
      href={`/skills/${skillId}?c=${concept.id}`}
      onClick={() => onOpen(concept.id)}
      className={`flex h-full flex-col items-center rounded-lg border border-rule px-2 pb-3 pt-1 text-center ${
        concept.due ? "bg-help-bg hover:brightness-[0.98]" : "bg-surface hover:bg-sunk"
      }`}
    >
      {/* Every plant sits in the same box, so soil lines and names line up across a row. */}
      <span aria-hidden="true" className="flex h-21 items-end overflow-hidden">
        <Plant state={state} name={concept.title} seed={concept.id} size={68} framed={false} />
      </span>
      <span className="mt-1 text-sm font-semibold leading-snug">{concept.title}</span>
      <span className="mt-0.5 text-caption text-ink-2">{stateWords(concept, state)}</span>
      {nextCheck && <span className="text-caption text-ink-3">{nextCheck}</span>}
      {concept.due && (
        <span className="mt-1.5 rounded-full border border-help bg-help-bg px-2 text-caption font-medium text-help">Check ready</span>
      )}
    </Link>
  );
}
