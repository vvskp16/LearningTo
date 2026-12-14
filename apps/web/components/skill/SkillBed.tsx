"use client";
/** One skill's bed: its concepts as plants, laid out along their prerequisites. */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Loading, Problem } from "@/components/app/States";
import { RecallGauge, RootsGauge } from "@/components/garden/Gauges";
import { Plant } from "@/components/plant/Plant";
import { api, ApiError } from "@/lib/api/client";
import { useLearner } from "@/lib/api/learner";
import { plantFor, whenDue } from "@/lib/api/plant";
import type { ApiConcept, ApiPlot } from "@/lib/api/types";
import {
  GROWTH_STAGES,
  STAGE_LABEL,
  nextGrowthStep,
  type PlantState,
} from "@/lib/plant/lifecycle";
import { STATUS_CLASS, healthPhrase, plantStatus } from "@/lib/plant/status";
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
        <div className="mx-auto flex max-w-6xl flex-wrap items-end gap-6 px-6 pb-7 pt-6">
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
              concepts growing. Arrows show what each one builds on.
            </p>
          </div>
          {plot.due_count > 0 && (
            <Link href="/check" className={btn.primary}>
              Start checks · {plot.due_count}
            </Link>
          )}
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:px-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="overflow-x-auto rounded-lg border border-rule bg-surface p-4">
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

        <Detail concept={concept} state={states.get(concept.id)!} now={now} byId={byId} onSelect={setSelected} hasPrimary={plot.due_count > 0} />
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
        selected ? "border-action shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-action)_25%,transparent)]" : "border-transparent hover:border-rule"
      }`}
    >
      <Plant state={state} name={concept.title} seed={concept.id} size={92} />
      <span className="mt-0.5 text-[13px] font-medium leading-tight">{concept.title}</span>
      <span title={st.text} className={`mt-1 max-w-full truncate rounded-full px-2 text-[11px] ${STATUS_CLASS[st.tone]}`}>{st.text}</span>
    </button>
  );
}

function Detail({
  concept,
  state,
  now,
  byId,
  onSelect,
  hasPrimary,
}: {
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
  const checkReason = !m
    ? "Solve it once first. Its first check opens a day later."
    : !concept.can_check
      ? `Checks are a day or more apart. The next one opens ${whenDue(Date.parse(m.last_review_at) + 86_400_000, now)}.`
      : null;

  return (
    <aside aria-labelledby="detail-h" className="order-first self-start rounded-lg border border-rule bg-surface lg:order-none lg:sticky lg:top-4">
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
            <span className="font-medium">{STAGE_LABEL[state.stage]}</span>
            {next && <span className="text-ink-3"> · next: {next.charAt(0).toLowerCase() + next.slice(1)}</span>}
          </p>
          <ol className="mt-2 grid grid-cols-7 gap-1" aria-label={`Growth stage ${state.stageIndex + 1} of 7`}>
            {GROWTH_STAGES.map((g, i) => (
              <li key={g} title={STAGE_LABEL[g]} className={`h-2 rounded-full ${i <= state.stageIndex ? "bg-grow" : "bg-rule"}`} />
            ))}
          </ol>
        </div>

        {m ? (
          <div className="space-y-3">
            <p className="text-sm text-ink-2">
              <span className="font-medium text-ink">{healthPhrase(state.health)}.</span>{" "}
              {state.health === "dormant" ? "One check wakes it." : state.health === "lush" ? "Nothing to do yet." : "A check brings it back."}
            </p>
            <RecallGauge recall={state.recall} />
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
        {checkReason && <p className="text-xs text-ink-3">{checkReason}</p>}
      </div>
    </aside>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] text-ink-3">{label}</dt>
      <dd className="font-mono text-sm">{value}</dd>
    </div>
  );
}

function Wrap({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto max-w-6xl px-6">{children}</main>;
}
