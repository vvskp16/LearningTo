"use client";
/** One skill's bed: its concepts as plants, grouped by topic, each naming what it builds on. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loading, Problem } from "@/components/app/States";
import { Plant } from "@/components/plant/Plant";
import { StageIcon } from "@/components/tree/StageGlyph";
import { CheckLog } from "@/components/skill/CheckLog";
import { RecallNudge, ResumeRecall, type NudgeDone } from "@/components/recall/RecallNudge";
import { SkillChoices, SkillResting, type SkillDone } from "@/components/recall/SkillNudge";
import { SkillMap } from "@/components/map/SkillMap";
import { api, ApiError } from "@/lib/api/client";
import { useLearner } from "@/lib/api/learner";
import { plantFor } from "@/lib/api/plant";
import type { ApiConcept, ApiPlot } from "@/lib/api/types";
import type { PlantState } from "@/lib/plant/lifecycle";
import { startChecks } from "@/lib/home/mission";
import { STATUS_CLASS, plantStatus } from "@/lib/plant/status";
import { btn } from "@/lib/ui";

export function SkillBed({ skillId, initial }: { skillId: string; initial: string | null }) {
  const { learnerId, error: learnerError, reset } = useLearner();
  const [plot, setPlot] = useState<ApiPlot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(initial);
  const [said, setSaid] = useState<{ message: string; conceptId: string } | null>(null);
  const [skillSaid, setSkillSaid] = useState<{ message: string; undo: boolean } | null>(null);
  const [undoing, setUndoing] = useState(false);
  // While the learner builds their own map, the "Builds on" lines would give the answers away.
  const [building, setBuilding] = useState(false);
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
  const solved = plot.concepts.filter((c) => c.memory).length;

  return (
    <main className="page page-main">
      <section>
        <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:gap-6">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-ink-3">
              <nav aria-label="Breadcrumb">
                <Link href="/" className="inline-flex min-h-6 items-center hover:underline">← Your garden</Link>
              </nav>
              <Link href={`/?at=s-${skillId}`} className="inline-flex min-h-6 items-center text-link underline underline-offset-4 hover:text-ink">
                See it on the map
              </Link>
            </div>
            <h1 className="page-title mt-2">{plot.skill.title}</h1>
            <p className="page-lede tabular-nums">
              {plot.planted
                ? `${solved} of ${plot.concepts.length} concepts growing.`
                : `Not in your garden yet. ${plot.concepts.length} concepts to grow.`}
            </p>
            {plot.planted && learnerId && (
              <div className="mt-2">
                {plot.removed || plot.paused_until ? (
                  // Just paused or removed: the status line below says so once, with Undo (review F2).
                  skillSaid?.undo ? null : <SkillResting
                    plot={plot}
                    learnerId={learnerId}
                    onDone={(done: SkillDone) => {
                      setPlot(done.plot);
                      setSkillSaid({ message: done.message, undo: false });
                    }}
                  />
                ) : (
                  <SkillChoices
                    skillId={skillId}
                    title={plot.skill.title}
                    learnerId={learnerId}
                    removeNeedsConfirm={!!plot.remove_needs_confirm}
                    onDone={(done: SkillDone) => {
                      setPlot(done.plot);
                      setSkillSaid({ message: done.message, undo: done.action !== "resume" });
                    }}
                  />
                )}
                <p role="status" className="mt-1 text-sm text-ink-2 empty:hidden">
                  {skillSaid && (
                    <>
                      {skillSaid.message}{" "}
                      {skillSaid.undo && (
                        <button
                          type="button"
                          className={btn.quiet}
                          disabled={undoing}
                          onClick={async () => {
                            if (undoing) return;
                            setUndoing(true);
                            try {
                              setPlot(await api.skillNudge(learnerId, skillId, "resume"));
                              setSkillSaid(null);
                            } finally {
                              setUndoing(false);
                            }
                          }}
                        >
                          Undo
                        </button>
                      )}
                    </>
                  )}
                </p>
              </div>
            )}
          </div>
          {plot.due_count > 0 && (
            <Link href={`/check?skill=${skillId}`} className={`${btn.primary} min-h-11 self-start sm:self-auto`}>
              {startChecks(Math.min(plot.due_count, 3))}
            </Link>
          )}
        </div>
      </section>

      <div className="mt-6">
        <SkillMap plot={plot} learnerId={learnerId} onPlot={setPlot} onBuilding={setBuilding} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <ConceptList
          plot={plot}
          states={states}
          hideLinks={building}
          selected={concept.id}
          onSelect={(id) => {
            setSelected(id);
            // Below the wide layout the detail sits above the list: bring it into view so the choice visibly
            // does something. Beside the list it is already in view, so the page stays put.
            requestAnimationFrame(() => {
              const el = detailRef.current;
              if (!el) return;
              const top = el.getBoundingClientRect().top;
              if (top >= 0 && top < window.innerHeight / 2) return;
              const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
              el.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
            });
          }}
        />
        <Detail
          innerRef={detailRef}
          concept={concept}
          state={states.get(concept.id)!}
          now={now}
          hasPrimary={plot.due_count > 0}
          plant={plot.planted || !learnerId ? null : { learnerId, skillId }}
          learnerId={learnerId}
          said={said?.conceptId === concept.id ? said : null}
          onNudge={(done: NudgeDone) => {
            setPlot(done.plot);
            setSaid({ message: done.message, conceptId: done.concept.id });
          }}
        />
      </div>
    </main>
  );
}

/**
 * Concepts grouped by topic, the same at every width, with "Builds on" in words. A topic is a few
 * concepts, so a list reads faster than a map of arrows, and it needs no sideways scroller on a phone.
 */
function ConceptList({
  plot,
  states,
  hideLinks,
  selected,
  onSelect,
}: {
  plot: ApiPlot;
  states: Map<string, PlantState>;
  hideLinks: boolean;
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
    <div className="space-y-5">
      {groups.map((g) => (
        <section key={g.id} aria-labelledby={g.title ? `list-${g.id}` : undefined} aria-label={g.title ? undefined : "Concepts"}
          className="card-flush px-(--card-pad) py-3">
          {/* Rows pull out by their own padding and border, so each row's icon lines up with the topic heading. */}
          {g.title && <h2 id={`list-${g.id}`} className="pb-1 font-display text-lg font-bold">{g.title}</h2>}
          <ul className="grid gap-1 sm:grid-cols-2 sm:gap-x-6">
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
                    className={`-mx-2.5 flex w-[calc(100%+1.25rem)] items-center gap-3 rounded-lg border-2 px-2 py-1 text-left transition-colors ${
                      isSelected ? "border-deck bg-sunk" : "border-transparent hover:border-rule"
                    }`}
                  >
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-sunk">
                      <StageIcon stage={state.stage} health={c.memory ? state.health : null} size={36} needsFirst={!c.memory && !c.attempts.length && !c.ready} />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-medium leading-tight">{c.title}</span>
                      {st.text && <span className={`mt-1 inline-block rounded-full text-caption ${st.tone === "due" ? "px-2" : ""} ${STATUS_CLASS[st.tone]}`}>{st.text}</span>}
                      {after.length > 0 && !hideLinks && <span className="mt-0.5 block text-caption text-ink-3">Builds on {after.join(", ")}</span>}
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
  hasPrimary,
  plant,
  learnerId,
  said,
  onNudge,
}: {
  innerRef: React.RefObject<HTMLElement | null>;
  concept: ApiConcept;
  state: PlantState;
  now: number;
  /** "Start checks" already holds the screen's one saffron button. */
  hasPrimary: boolean;
  /** Set while the skill isn't planted: the one button plants it and opens practice, so there is no second gate. */
  plant: { learnerId: string; skillId: string } | null;
  learnerId: string | null;
  /** What the learner's last nudge choice did, announced once; the panel itself shows the new state. */
  said: { message: string } | null;
  onNudge: (done: NudgeDone) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [plantError, setPlantError] = useState<string | null>(null);
  // The plant shows the stage and its health, so the panel adds only the name, what the
  // concept is, and the one next step. Words never restate what the picture already says.
  const cls = hasPrimary ? btn.secondary : btn.primary;
  const action = concept.due
    ? { href: `/check?concept=${concept.id}`, label: "Take the check" }
    : { href: `/learn?concept=${concept.id}`, label: concept.memory ? "Practise" : "Start practice" };
  const hasChecks = concept.attempts.some((a) => a.kind === "check");

  return (
    <aside ref={innerRef} aria-labelledby="detail-h" className="order-first scroll-mt-4 self-start card-flush overflow-hidden lg:order-none lg:sticky lg:top-4">
      <div className="space-y-4 p-(--card-pad)">
        <div className="flex items-center gap-4">
          <Plant state={state} name={concept.title} seed={concept.id} size={120} className="h-auto w-20 shrink-0 sm:w-[120px]" />
          <div className="min-w-0">
            <h2 id="detail-h" className="font-display text-xl font-bold leading-tight">{concept.title}</h2>
            <p className="mt-1 text-sm text-ink-2">{concept.summary}</p>
          </div>
        </div>
        {plant ? (
          <>
            <button
              type="button"
              className={`${cls} aria-disabled:cursor-wait`}
              aria-disabled={busy || undefined}
              onClick={async () => {
                if (busy) return;
                setBusy(true);
                setPlantError(null);
                try {
                  await api.plant(plant.learnerId, plant.skillId);
                  router.push(`/learn?concept=${concept.id}`);
                } catch (e) {
                  setPlantError(e instanceof Error ? e.message : "Couldn't plant the skill. Try again.");
                  setBusy(false);
                }
              }}
            >
              Plant and start
            </button>
            {plantError && <p role="alert" className="text-sm text-attn">{plantError}</p>}
          </>
        ) : concept.due && learnerId ? (
          <RecallNudge concept={concept} learnerId={learnerId} primary={!hasPrimary} onDone={onNudge} />
        ) : (
          <>
            <Link href={action.href} className={cls}>{action.label}</Link>
            {learnerId && <ResumeRecall concept={concept} learnerId={learnerId} onDone={onNudge} />}
          </>
        )}
        <p role="status" className="sr-only">{said?.message}</p>
        {hasChecks && <CheckLog concept={concept} now={now} />}
      </div>
    </aside>
  );
}

function Wrap({ children }: { children: React.ReactNode }) {
  return <main className="page page-main">{children}</main>;
}
