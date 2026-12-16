"use client";
/** One skill's bed: its concepts as plants, laid out along their prerequisites. */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loading, Problem } from "@/components/app/States";
import { RecallGauge, RootsGauge } from "@/components/garden/Gauges";
import { Plant } from "@/components/plant/Plant";
import { StageIcon } from "@/components/tree/StageGlyph";
import { CheckLog } from "@/components/skill/CheckLog";
import { api, ApiError } from "@/lib/api/client";
import { useLearner } from "@/lib/api/learner";
import { plantFor, whenDue } from "@/lib/api/plant";
import type { ApiConcept, ApiPlot } from "@/lib/api/types";
import {
  GROWTH_STAGES,
  nextGrowthStep,
  recallChecked,
  type PlantState,
} from "@/lib/plant/lifecycle";
import { stageName, STAGE_PICTURE } from "@/lib/plant/stage-words";
import { startChecks } from "@/lib/home/mission";
import { firstCheckOpensAt } from "@/lib/plant/evidence";
import { STATUS_CLASS, plantStatus, recallPhrase } from "@/lib/plant/status";
import { btn, pct } from "@/lib/ui";

const TILE_W = 140;
const TILE_H = 164;
const COL = 176;
const ROW = 172;

export function SkillBed({ skillId, initial }: { skillId: string; initial: string | null }) {
  const { learnerId, error: learnerError, reset } = useLearner();
  const [plot, setPlot] = useState<ApiPlot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(initial);
  const detailRef = useRef<HTMLElement>(null);

  const load = useCallback(
    async (lid: string) => {
      try {
        const p = await api.plot(lid, skillId);
        setPlot(p);
        setSelected((s) => s ?? p.suggested ?? p.concepts[0]?.id ?? null);
      } catch (e) {
        if (e instanceof ApiError && e.status === 404 && e.code === null && e.message.includes("learner")) reset();
        else setError(e instanceof Error ? e.message : "Something went wrong.");
      }
    },
    [skillId, reset],
  );

  useEffect(() => {
    if (learnerId) void load(learnerId);
  }, [learnerId, load]);

  const now = plot ? Date.parse(plot.now) : 0;
  const states = useMemo(
    () => new Map((plot?.concepts ?? []).map((c) => [c.id, plantFor(c, now)] as const)),
    [plot, now],
  );

  if (learnerError || error) return <Wrap><Problem message={learnerError ?? error ?? ""} /></Wrap>;
  if (!plot) return <Wrap><Loading label="Walking to the bed" /></Wrap>;

  const concept = plot.concepts.find((c) => c.id === selected) ?? plot.concepts[0];
  const byId = new Map(plot.concepts.map((c) => [c.id, c]));
  const cols = Math.max(...plot.concepts.map((c) => c.col)) + 1;
  const rows = Math.max(...plot.concepts.map((c) => c.row)) + 1;
  const mapW = (cols - 1) * COL + TILE_W;
  const mapH = (rows - 1) * ROW + TILE_H;
  const solved = plot.concepts.filter((c) => c.memory).length;

  return (
    <main>
      <section className="border-t border-deck-rule bg-deck text-on-deck">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 pb-6 pt-5 sm:flex-row sm:flex-wrap sm:items-end sm:gap-6 sm:pb-7 sm:pt-6 md:px-6">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-on-deck-2">
              <nav aria-label="Breadcrumb">
                <Link href="/" className="inline-flex min-h-6 items-center hover:underline">← Today</Link>
              </nav>
              <Link href={`/tree?at=s-${skillId}`} className="inline-flex min-h-6 items-center underline underline-offset-4 hover:text-on-deck">
                See it on the tree
              </Link>
            </div>
            <h1 className="mt-1 font-display text-3xl font-bold">{plot.skill.title}</h1>
            <p className="mt-1 text-on-deck-2">
              <span className="font-mono">{solved}</span> of <span className="font-mono">{plot.concepts.length}</span>{" "}
              concepts growing.
              {/* Arrows are drawn only on the wider map; phones list "Builds on" under each concept. */}
              {plot.edges.length > 0 && <span className="hidden sm:inline"> Arrows show what each one builds on.</span>}
            </p>
          </div>
          {plot.due_count > 0 && (
            <Link href="/check" className={`${btn.primary} min-h-11 self-start sm:self-auto`}>
              {startChecks(plot.due_count)}
            </Link>
          )}
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:px-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <ConceptList
          plot={plot}
          states={states}
          selected={concept.id}
          onSelect={(id) => {
            setSelected(id);
            // On a phone the detail sits above the list: bring it into view so the choice visibly does something.
            const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            requestAnimationFrame(() => detailRef.current?.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" }));
          }}
        />
        <div className="hidden overflow-x-auto rounded-lg border border-rule bg-surface p-4 sm:block">
          <div className="relative mx-auto" style={{ width: mapW, height: mapH }}>
            <svg className="absolute inset-0" width={mapW} height={mapH} aria-hidden>
              {plot.edges.map((e) => {
                const a = byId.get(e.from);
                const b = byId.get(e.to);
                if (!a || !b) return null;
                const x1 = a.col * COL + TILE_W;
                const y1 = a.row * ROW + TILE_H * 0.62;
                const x2 = b.col * COL;
                const y2 = b.row * ROW + TILE_H * 0.62;
                const mx = (x1 + x2) / 2;
                const lit = a.memory !== null;
                return (
                  <g key={`${e.from}-${e.to}`}>
                    <path
                      d={`M ${x1} ${y1} C ${mx} ${y1} ${mx} ${y2} ${x2 - 6} ${y2}`}
                      fill="none"
                      stroke={lit ? "var(--root)" : "var(--color-rule)"}
                      strokeWidth={lit ? 2.2 : 1.6}
                      strokeDasharray={lit ? undefined : "5 4"}
                    />
                    <path d={`M ${x2 - 7} ${y2 - 4} L ${x2} ${y2} L ${x2 - 7} ${y2 + 4}`} fill="none" stroke={lit ? "var(--root)" : "var(--color-rule)"} strokeWidth={1.6} />
                  </g>
                );
              })}
            </svg>
            {plot.concepts.map((c) => (
              <Tile
                key={c.id}
                concept={c}
                state={states.get(c.id)!}
                selected={c.id === concept.id}
                onSelect={() => setSelected(c.id)}
                style={{ left: c.col * COL, top: c.row * ROW, width: TILE_W, height: TILE_H }}
              />
            ))}
          </div>
        </div>

        <Detail innerRef={detailRef} concept={concept} state={states.get(concept.id)!} now={now} byId={byId} onSelect={setSelected} hasPrimary={plot.due_count > 0} />
      </div>
    </main>
  );
}

function Tile({
  concept,
  state,
  selected,
  onSelect,
  style,
}: {
  concept: ApiConcept;
  state: PlantState;
  selected: boolean;
  onSelect: () => void;
  style: React.CSSProperties;
}) {
  const st = plantStatus(concept, state);
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      style={style}
      className={`absolute flex flex-col items-center rounded-lg border-2 bg-surface px-1.5 pb-2 pt-1 text-center transition-colors ${
        selected ? "border-deck bg-sunk" : "border-transparent hover:border-rule"
      }`}
    >
      <Plant state={state} name={concept.title} seed={concept.id} size={92} />
      <span className="mt-0.5 text-caption font-medium leading-tight">{concept.title}</span>
      <span title={st.text} className={`mt-1 max-w-full truncate rounded-full px-2 text-caption ${STATUS_CLASS[st.tone]}`}>{st.text}</span>
    </button>
  );
}

/**
 * Below 640px the prerequisite map would need a sideways scroller, so phones get the same concepts as a
 * vertical list grouped by topic, with "Builds on" in words instead of arrows.
 */
function ConceptList({
  plot,
  states,
  selected,
  onSelect,
}: {
  plot: ApiPlot;
  states: Map<string, PlantState>;
  selected: string;
  onSelect: (id: string) => void;
}) {
  const byId = new Map(plot.concepts.map((c) => [c.id, c]));
  const named = plot.areas.filter((a) => a.id !== plot.skill.id && a.concepts.length > 0);
  const grouped = new Set(named.flatMap((a) => a.concepts));
  const rest = plot.concepts.filter((c) => !grouped.has(c.id));
  const groups = [
    ...named.map((a) => ({ id: a.id, title: a.title as string | null, concepts: a.concepts.flatMap((id) => byId.get(id) ?? []) })),
    ...(rest.length ? [{ id: "rest", title: named.length ? "Other concepts" : null, concepts: rest }] : []),
  ];
  return (
    <div className="space-y-5 sm:hidden">
      {groups.map((g) => (
        <section key={g.id} aria-labelledby={g.title ? `list-${g.id}` : undefined} aria-label={g.title ? undefined : "Concepts"}
          className="rounded-lg border border-rule bg-surface p-2">
          {g.title && <h2 id={`list-${g.id}`} className="px-2 pb-1 pt-2 font-display text-lg font-bold">{g.title}</h2>}
          <ul className="space-y-1">
            {g.concepts.map((c) => {
              const state = states.get(c.id)!;
              const st = plantStatus(c, state);
              const after = c.prerequisites.map((p) => byId.get(p)?.title).filter(Boolean);
              const isSelected = c.id === selected;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSelect(c.id)}
                    className={`flex w-full items-center gap-3 rounded-lg border-2 px-2 py-1 text-left transition-colors ${
                      isSelected ? "border-deck bg-sunk" : "border-transparent hover:border-rule"
                    }`}
                  >
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-sunk">
                      <StageIcon stage={state.stage} health={c.memory ? state.health : null} size={36} needsFirst={!c.memory && !c.attempts.length && !c.ready} />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-medium leading-tight">{c.title}</span>
                      <span className={`mt-1 inline-block rounded-full text-caption ${st.tone === "due" ? "px-2" : ""} ${STATUS_CLASS[st.tone]}`}>{st.text}</span>
                      {after.length > 0 && <span className="mt-0.5 block text-caption text-ink-3">Builds on {after.join(", ")}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Detail({
  innerRef,
  concept,
  state,
  now,
  byId,
  onSelect,
  hasPrimary,
}: {
  innerRef: React.RefObject<HTMLElement | null>;
  concept: ApiConcept;
  state: PlantState;
  now: number;
  byId: Map<string, ApiConcept>;
  onSelect: (id: string) => void;
  /** "Start checks" already holds the screen's one saffron button. */
  hasPrimary: boolean;
}) {
  const main = hasPrimary ? btn.secondary : btn.primary;
  const m = concept.memory;
  const next = nextGrowthStep(state);
  const missing = concept.prerequisites.filter((p) => !byId.get(p)?.memory);
  // Before the first check, "Your checks" says when it opens; this line explains a later wait.
  const hasChecks = concept.attempts.some((a) => a.kind === "check");
  const opensAt = firstCheckOpensAt(m);
  const checkReason =
    m && hasChecks && !concept.can_check && opensAt !== null
      ? `Checks are a day or more after you last practise. The next one opens ${whenDue(opensAt, now)}.`
      : null;

  return (
    <aside ref={innerRef} aria-labelledby="detail-h" className="order-first scroll-mt-4 self-start rounded-lg border border-rule bg-surface lg:order-none lg:sticky lg:top-4">
      <div className="flex items-center gap-3 border-b border-rule p-4">
        <Plant state={state} name={concept.title} seed={concept.id} size={120} className="shrink-0" />
        <div className="min-w-0">
          <h2 id="detail-h" className="font-display text-xl font-bold leading-tight">{concept.title}</h2>
          <p className="mt-1 text-sm text-ink-2">{concept.summary}</p>
        </div>
      </div>

      <div className="space-y-4 p-4">
        <div>
          <p className="text-sm">
            <span className="font-medium">{stageName(state.stage)}</span>
            {next && <span className="block text-ink-3">{next}</span>}
          </p>
          <ol className="mt-2 grid grid-cols-7 gap-1" aria-label={`Growth stage ${state.stageIndex + 1} of 7`}>
            {GROWTH_STAGES.map((g, i) => (
              <li key={g} title={STAGE_PICTURE[g]} className={`h-2 rounded-full ${i <= state.stageIndex ? "bg-grow" : "bg-rule"}`} />
            ))}
          </ol>
        </div>

        {m ? (
          <div className="space-y-3">
            <p className="text-sm text-ink-2">
              <span className="font-medium text-ink">{recallPhrase(state)}.</span>{" "}
              {!recallChecked(state)
                ? "Practice alone can't show you've recalled it. A check can."
                : state.health === "dormant" ? "One check wakes it." : state.health === "lush" ? "Nothing to do yet." : "A check brings it back."}
            </p>
            {recallChecked(state) && <RecallGauge recall={state.recall} />}
            <RootsGauge stabilityDays={m.stability_days} />
            <dl className="grid grid-cols-3 gap-2 border-t border-rule pt-3 text-center">
              <Fact label="checks held" value={m.checks} />
              <Fact label="not yet" value={m.lapses} />
              <Fact label="next check" value={concept.due ? "now" : whenDue(Date.parse(m.due_at), now)} />
            </dl>
          </div>
        ) : (
          <p className="text-sm text-ink-2">
            {concept.attempts.length
              ? "You've tried it. Solve one, with hints if you like, to start the memory. Ruling out every other choice doesn't count."
              : "A seed. Start practice to grow it."}
          </p>
        )}

        {missing.length > 0 && (
          <p className="rounded-md bg-sunk p-3 text-sm text-ink-2">
            Grows best after{" "}
            {missing.map((p, i) => (
              <span key={p}>
                {i > 0 && (i === missing.length - 1 ? " and " : ", ")}
                <button type="button" className={btn.quiet + " px-0"} onClick={() => onSelect(p)}>
                  {byId.get(p)?.title}
                </button>
              </span>
            ))}
            . You can still try it now.
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          {concept.due ? (
            <>
              <Link href={`/check?concept=${concept.id}`} className={main}>Take the check</Link>
              <Link href={`/practice/${concept.id}`} className={btn.secondary}>Practise</Link>
            </>
          ) : (
            <>
              <Link href={`/practice/${concept.id}`} className={main}>
                {m ? "Practise" : "Start practice"}
              </Link>
              {concept.can_check && (
                <Link href={`/check?concept=${concept.id}`} className={btn.secondary}>Check early</Link>
              )}
            </>
          )}
        </div>
        {checkReason && <p className="text-caption text-ink-3">{checkReason}</p>}

        <CheckLog concept={concept} now={now} />
      </div>
    </aside>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-caption text-ink-3">{label}</dt>
      <dd className="font-mono text-sm">{value}</dd>
    </div>
  );
}

function Wrap({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto max-w-6xl px-6">{children}</main>;
}
