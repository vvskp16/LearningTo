"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Loading, Problem } from "@/components/app/States";
import { api } from "@/lib/api/client";
import { skillForConcept } from "@/lib/api/garden";
import { isMissingLearner, useLearner } from "@/lib/api/learner";
import { whenDue } from "@/lib/api/plant";
import type { ApiConcept } from "@/lib/api/types";
import { ExerciseInterrupted, runExercise, type ExerciseAction, type ExerciseFrame, type ExerciseResult } from "@/lib/api/workbench";
import { downloadCheckEvent } from "@/lib/calendar";
import { btn } from "@/lib/ui";
import { ExerciseSurface, useExerciseSurfaces } from "./ExerciseSurface";
import { PlantCard } from "./PlantCard";
import { afterLayout, reducedMotion, reveal } from "./reveal";

/** An unplanted skill: practice waits until the learner chooses to plant it (the app never plants on its own). */
type Gate = { skillId: string; skillTitle: string; concepts: number; conceptTitle: string; conceptSummary: string };

export function Workbench({ conceptId }: { conceptId: string }) {
  const { learnerId, error: learnerError, reset } = useLearner();
  const [frame, setFrame] = useState<ExerciseFrame | null>(null);
  const [concept, setConcept] = useState<ApiConcept | null>(null);
  const [nextNew, setNextNew] = useState<{ id: string; title: string } | null>(null);
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState<{ action?: ExerciseAction; send: ExerciseInterrupted["retry"] }>();
  const [focusHint, setFocusHint] = useState(false);
  const [why, setWhy] = useState<string | null>(null);
  const [waterKey, setWaterKey] = useState(0);
  const [pulseKey, setPulseKey] = useState(0);
  const [gate, setGate] = useState<Gate | null>(null);
  const [planted, setPlanted] = useState<string | null>(null);
  const pending = useRef(false);
  const started = useRef<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const refreshPlant = useCallback(async (lid: string, skillId: string) => {
    const plot = await api.plot(lid, skillId);
    setNow(Date.parse(plot.now));
    setConcept(plot.concepts.find((entry) => entry.id === conceptId) ?? null);
    const fresh = plot.concepts.find((entry) => entry.id === plot.suggested && entry.id !== conceptId);
    setNextNew(fresh ? { id: fresh.id, title: fresh.title } : null);
  }, [conceptId]);

  const play = useCallback(async (lid: string, action?: ExerciseAction, resend?: ExerciseInterrupted["retry"]) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    setRetry(undefined);
    try {
      const next = await (resend?.() ?? runExercise(lid, action ? { operation: "action", ...action } : {
        operation: "practice", conceptId,
      }));
      const openedHelp = action?.action.name === "open-help";
      setFocusHint(openedHelp);
      if (!openedHelp) setWhy(next.result?.why ?? null);
      setFrame(next);
      if (!openedHelp) await refreshPlant(lid, next.item.skill_id);
      if (!action) window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
      if (next.result?.correct) {
        setWaterKey((key) => key + 1);
        if (next.result.outcome === "alone") setPulseKey((key) => key + 1);
      }
    } catch (cause) {
      if (isMissingLearner(cause)) {
        setFrame(null);
        reset();
      } else {
        setError(cause instanceof Error ? cause.message : "Something went wrong.");
        if (cause instanceof ExerciseInterrupted) setRetry({ action, send: cause.retry });
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }, [conceptId, refreshPlant, reset]);

  // Opening a practice link must not plant anything: look the concept's skill up first, and if it isn't
  // planted, ask. Practice only starts (and the API only plants) once the learner says so.
  const begin = useCallback(async (lid: string) => {
    setError(null);
    let found: ReturnType<typeof skillForConcept> = null;
    try {
      found = skillForConcept(await api.garden(lid), conceptId);
    } catch (cause) {
      if (isMissingLearner(cause)) reset();
      else setError(cause instanceof Error ? cause.message : "Something went wrong.");
      return;
    }
    if (found && !found.skill.planted) {
      setGate({
        skillId: found.skill.id, skillTitle: found.skill.title,
        concepts: found.skill.concepts, conceptTitle: found.concept.title, conceptSummary: found.concept.summary,
      });
      return;
    }
    await play(lid);
  }, [conceptId, play, reset]);

  const plantAndStart = useCallback(async (lid: string, chosen: Gate) => {
    if (pending.current) return;
    setBusy(true);
    setError(null);
    try {
      await api.plant(lid, chosen.skillId);
    } catch (cause) {
      setBusy(false);
      if (isMissingLearner(cause)) reset();
      else setError(cause instanceof Error ? cause.message : "Something went wrong.");
      return;
    }
    setPlanted(chosen.skillTitle);
    setGate(null);
    await play(lid);
  }, [play, reset]);

  useEffect(() => {
    if (learnerId && started.current !== learnerId) {
      started.current = learnerId;
      void begin(learnerId);
    }
  }, [learnerId, begin]);

  const rendered = useExerciseSurfaces(frame, (action) => {
    if (learnerId) void play(learnerId, action);
  }, focusHint);

  useEffect(() => {
    if (rendered?.surfaces && rendered.frame.result?.correct) reveal(resultRef.current);
  }, [rendered]);

  // After planting, the first problem replaces the button that was focused: put focus on its heading.
  const surfaceRef = useRef<HTMLDivElement>(null);
  const plantedFocus = useRef(false);
  useEffect(() => {
    if (!planted || plantedFocus.current || !rendered?.surfaces) return;
    plantedFocus.current = true;
    afterLayout(() => {
      const heading = surfaceRef.current?.querySelector<HTMLElement>("h1");
      if (!heading) return;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    });
  }, [planted, rendered]);

  const retryButton = (primary: boolean) => (
    <button type="button" className={primary ? btn.primary : btn.secondary} disabled={busy}
      onClick={() => {
        if (!learnerId) return;
        // Nothing loaded yet and no request to resend: start over, which checks the skill is planted.
        if (!frame && !retry) void begin(learnerId);
        else void play(learnerId, retry?.action, retry?.send);
      }}>Try again</button>
  );

  const loadError = rendered?.error ?? (!frame && !gate ? error : null);
  if (learnerError) return <Shell><Problem message={learnerError} /></Shell>;
  if (gate) return (
    <Shell>
      <PlantFirst gate={gate} busy={busy} error={error} onPlant={() => learnerId && plantAndStart(learnerId, gate)} />
    </Shell>
  );
  if (loadError) return (
    <Shell>
      <Problem message={loadError}>
        <div className="flex flex-wrap gap-3">
          {retryButton(true)}
          <Link className={btn.secondary} href="/">Back to today</Link>
        </div>
      </Problem>
    </Shell>
  );
  if (!rendered?.surfaces) return <Shell><Loading label="Writing a fresh problem" /></Shell>;

  const { item, result, ruledOut } = rendered.frame;
  const feedback = ruledOut.length > 0 && !item.resolved && (
    <WrongFeedback why={why} focus={result?.correct === false} ruledOut={ruledOut.length} />
  );
  return (
    <Shell>
      <nav aria-label="Breadcrumb" className="text-sm text-ink-3">
        <Link className="inline-flex min-h-6 items-center hover:underline" href={`/skills/${item.skill_id}?c=${item.concept_id}`}>
          ← {item.concept_title}
        </Link>
      </nav>
      {planted && <p role="status" className="sr-only">Planted {planted}. Here is your first problem.</p>}
      <div className="mt-3 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div ref={surfaceRef} className="rounded-lg border border-rule bg-surface">
          <ExerciseSurface busy={busy || !!retry} surface={rendered.surfaces.main} feedback={feedback} />
          {(result?.resolved || error) && (
            <div className="space-y-4 px-4 pb-5 sm:px-5 md:px-6">
              {result?.resolved && (
                <Outcome result={result} onNext={() => learnerId && play(learnerId)} busy={busy}
                  skillId={item.skill_id} conceptId={item.concept_id} concept={concept} now={now}
                  nextNew={nextNew} innerRef={resultRef} />
              )}
              {error && <p role="alert" className="text-attn">{error}</p>}
              {retry && retryButton(false)}
            </div>
          )}
        </div>
        <aside className="flex flex-col gap-4">
          {rendered.surfaces.aside && <div id="practice-help" tabIndex={-1}><ExerciseSurface busy={busy || !!retry} surface={rendered.surfaces.aside} focusHint={focusHint} /></div>}
          {concept && <PlantCard concept={concept} now={now} waterKey={waterKey} pulseKey={pulseKey} />}
        </aside>
      </div>
    </Shell>
  );
}

function WrongFeedback({ why, focus, ruledOut }: { why: string | null; focus: boolean; ruledOut: number }) {
  const status = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focus) reveal(status.current);
  }, [focus, why]);
  return (
    <div ref={status} tabIndex={-1} role="status" className="space-y-2 rounded-md border-l-[3px] border-attn bg-[color-mix(in_oklab,var(--color-action)_10%,white)] px-3 py-2 text-ink outline-none">
      <p><span className="font-medium text-attn">Not yet.</span> {why ?? "Have another look, or take a hint."}</p>
      {ruledOut >= 2 && (
        <p className="text-sm text-ink-2">
          Ruling out the rest would find the answer, but it wouldn&apos;t show you know it, so it won&apos;t start the plant.{" "}
          <a href="#practice-help" className="font-medium text-link underline">Go to help</a>
        </p>
      )}
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto max-w-6xl px-4 py-4 sm:py-6 md:px-6">{children}</main>;
}

/** Shown instead of a problem when the concept's skill isn't planted: what planting means, and an explicit choice. */
function PlantFirst({ gate, busy, error, onPlant }: { gate: Gate; busy: boolean; error: string | null; onPlant: () => void }) {
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-sm text-ink-3">
        <Link className="inline-flex min-h-6 items-center hover:underline" href={`/skills/${gate.skillId}`}>
          ← {gate.skillTitle}
        </Link>
      </nav>
      <section aria-labelledby="plant-first-h" className="mt-3 max-w-2xl rounded-lg border border-rule bg-surface">
        <div className="border-b border-rule px-4 py-3 sm:px-5 sm:py-4 md:px-6">
          <p className="font-mono text-caption uppercase tracking-wide text-ink-3">Practice · help allowed</p>
          <h1 id="plant-first-h" className="mt-1 font-display text-2xl font-bold md:text-3xl">{gate.conceptTitle}</h1>
          {gate.conceptSummary && <p className="mt-1 text-ink-2">{gate.conceptSummary}</p>}
        </div>
        <div className="space-y-4 px-4 py-4 sm:px-5 sm:py-5 md:px-6">
          <p className="text-ink-2">
            This concept is part of <span className="font-medium text-ink">{gate.skillTitle}</span>, which you haven&apos;t
            planted yet.{" "}
            {gate.concepts > 1
              ? `Planting it adds its ${gate.concepts} concepts to your garden, starting with this one.`
              : "Planting it adds it to your garden."}{" "}
            Nothing is planted until you choose.
          </p>
          {error && <p role="alert" className="text-attn">{error}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={`${btn.primary} min-h-11 aria-disabled:cursor-wait`} aria-disabled={busy || undefined}
              onClick={() => !busy && onPlant()}>
              Plant {gate.skillTitle} and start
            </button>
            <Link className={btn.secondary} href={`/skills/${gate.skillId}`}>See the skill first</Link>
          </div>
        </div>
      </section>
    </>
  );
}

function Outcome({
  result,
  onNext,
  busy,
  skillId,
  conceptId,
  concept,
  now,
  nextNew,
  innerRef,
}: {
  result: ExerciseResult;
  onNext: () => void;
  busy: boolean;
  skillId: string;
  conceptId: string;
  concept: ApiConcept | null;
  now: number;
  nextNew: { id: string; title: string } | null;
  innerRef: React.RefObject<HTMLDivElement | null>;
}) {
  const alone = result.outcome === "alone";
  const eliminated = result.outcome === "not-yet";
  const dueAt = concept?.memory ? Date.parse(concept.memory.due_at) : null;
  const when = dueAt !== null ? whenDue(dueAt, now) : null;

  const title = alone ? "Solved on your own" : eliminated ? "Found by ruling out" : result.help_used ? "Solved with help" : "Solved on a later try";
  const body = alone
    ? result.memory_started
      ? `That starts the memory. Its first check comes ${when ?? "in a day or more"}, with no help.`
      : `Good practice. It waters the plant; the check ${when ?? "later"} is what grows it.`
    : eliminated
      ? "Ruling out the other choices finds the answer, but it doesn't show you know it, so the plant doesn't grow yet. Read the worked answer, then try a similar one."
      : `That waters the plant. Now try a similar one on your own, first pick and no hints: that's what grows it.${result.memory_started ? " It also starts the memory." : ""}`;
  // After a solo solve, more of the same today adds little next to a spaced check: lead with something new.
  const leadNew = alone && nextNew !== null;

  return (
    <div ref={innerRef} tabIndex={-1} role="status" className={`space-y-3 rounded-lg border-2 p-4 outline-none ${eliminated ? "border-attn" : "border-grow"}`}>
      <p className={`font-display text-xl font-bold ${eliminated ? "text-attn" : "text-grow"}`}>{title}</p>
      <p className="text-ink-2">{body}</p>
      {result.solution && (
        <details className="group text-[15px]" open={!alone}>
          <summary className="cursor-pointer font-medium text-link">Worked answer</summary>
          <ul className="mt-2 space-y-1 border-l-[3px] border-rule pl-3 text-ink-2">
            {result.solution.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </details>
      )}
      <div className="flex flex-wrap gap-3 pt-1">
        {leadNew ? (
          <>
            <Link className={btn.primary} href={`/practice/${nextNew.id}`}>
              Next: {nextNew.title}
            </Link>
            <button type="button" className={btn.secondary} onClick={onNext} disabled={busy}>
              One more of these
            </button>
          </>
        ) : (
          <button type="button" className={btn.primary} onClick={onNext} disabled={busy}>
            {alone ? "Another one" : "Try a similar one"}
          </button>
        )}
        <Link className={btn.secondary} href={`/skills/${skillId}?c=${conceptId}`}>
          Back to the bed
        </Link>
        <Link className={btn.quiet} href={`/tree?at=k-${conceptId}`}>View in skill tree</Link>
      </div>
      {result.memory_started && dueAt !== null && (
        <button type="button" className={btn.quiet + " px-0 text-sm"} onClick={() => downloadCheckEvent(dueAt, now)}>
          Add the check to my calendar
        </button>
      )}
    </div>
  );
}
