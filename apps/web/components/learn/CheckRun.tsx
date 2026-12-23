"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Loading, Problem } from "@/components/app/States";
import { api, ApiError } from "@/lib/api/client";
import { checkIdle, checkOpensAt, type CheckIdle } from "@/lib/api/garden";
import { isMissingLearner, useLearner } from "@/lib/api/learner";
import { FIRST_CHECK_RULE, opensWhen } from "@/lib/home/today";
import { waitingLine } from "@/lib/home/calm";

/** At most this many checks in one run (design-system "Calm check list"; the API's DUE_LIMIT). */
const CHECK_LIMIT = 3;

/**
 * A run outlives a reload (follow-up review N1): which checks are left, how many are done and which one is open,
 * kept for this tab and this run's starting point (Home, a skill page or one concept).
 */
type SavedRun = { learner: string; id: string; left: string[]; done: number; open: string | null };
const RUN_KEY = "learningto.check-run";
function loadRun(learner: string, id: string | null): SavedRun | null {
  if (!id) return null;
  try {
    const saved = JSON.parse(sessionStorage.getItem(RUN_KEY) ?? "null") as SavedRun | null;
    return saved && saved.learner === learner && saved.id === id ? saved : null;
  } catch {
    return null;
  }
}
function saveRun(run: SavedRun) {
  try {
    sessionStorage.setItem(RUN_KEY, JSON.stringify(run));
  } catch { /* Private browsing: a reload then starts a new run, as before. */ }
}
import type { ApiConcept, ApiGarden } from "@/lib/api/types";
import { ExerciseInterrupted, runExercise, type ExerciseAction, type ExerciseFrame, type ExerciseItem } from "@/lib/api/workbench";
import { btn } from "@/lib/ui";
import { ExerciseSurface, useExerciseSurfaces } from "./ExerciseSurface";
import { PlantCard } from "./PlantCard";
import { reducedMotion, reveal } from "./reveal";
import { useTaskFocus } from "./useTaskFocus";

export function CheckRun({ conceptId, skillId = null, runId = null }: {
  conceptId: string | null;
  skillId?: string | null;
  runId?: string | null;
}) {
  const { learnerId, error: learnerError, reset } = useLearner();
  const [frame, setFrame] = useState<ExerciseFrame | null>(null);
  const [problem, setProblem] = useState<{
    message: string;
    code: string | null;
    resend?: ExerciseInterrupted["retry"];
    action?: ExerciseAction;
    target: string | null;
  }>();
  const [concept, setConcept] = useState<ApiConcept | null>(null);
  const [now, setNow] = useState(0);
  const [remaining, setRemaining] = useState(0);
  // Checks due beyond this run, which can wait for another day (design-system "Calm check list").
  const [later, setLater] = useState(0);
  // The checks this run will ask, fixed when it starts: "Start 3 checks" asks three and ends, however many
  // more become due behind them (review F1, 2026-12-23).
  const run = useRef<string[] | null>(null);
  // A run is named in the address (?run=…) once planned, so a reload or Back finds it; a fresh press starts anew.
  const runName = useRef<string | null>(runId);
  const doneRef = useRef(0);
  const [runDone, setRunDone] = useState<number | null>(null);
  const [nextNew, setNextNew] = useState<{ id: string; title: string } | null>(null);
  const [done, setDone] = useState(0);
  const [busy, setBusy] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);
  const pending = useRef(false);
  const started = useRef<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  // When nothing is due: why, when the next check opens, and something worth practising meanwhile.
  const [idle, setIdle] = useState<(CheckIdle & { now: number }) | null>(null);
  // A check asked for too soon after practice, or closed because the learner practised while it was open.
  const [soon, setSoon] = useState<Soon | null>(null);
  const shownConcept = useRef<string | null>(null);

  const refresh = useCallback(async (lid: string, item: ExerciseItem) => {
    const [plot, garden] = await Promise.all([api.plot(lid, item.skill_id), api.garden(lid)]);
    setNow(Date.parse(plot.now));
    setConcept(plot.concepts.find((entry) => entry.id === item.concept_id) ?? null);
    const left = run.current ?? [];
    setRemaining(left.length);
    const beyond = garden.due.filter((entry) => entry.concept_id !== item.concept_id && !left.includes(entry.concept_id));
    setLater(beyond.length + (garden.waiting ?? 0));
    const bed = garden.beds.find((entry) => entry.suggested);
    const fresh = bed?.concepts.find((entry) => entry.id === bed.suggested);
    setNextNew(fresh ? { id: fresh.id, title: fresh.title } : null);
  }, []);

  const showIdle = useCallback((garden: ApiGarden) => {
    setFrame(null);
    setIdle({ ...checkIdle(garden), now: Date.parse(garden.now) });
  }, []);

  const showSoon = useCallback(async (lid: string, target: string | null, voided: boolean) => {
    setFrame(null);
    try {
      const garden = await api.garden(lid);
      const found = garden.beds.flatMap((bed) => bed.concepts).find((c) => c.id === target);
      setSoon({
        title: found?.title ?? null,
        opens: found?.memory ? checkOpensAt(found.memory) : null,
        now: Date.parse(garden.now),
        due: run.current?.length ?? 0,
        voided,
      });
    } catch {
      setSoon({ title: null, opens: null, now: 0, due: 0, voided });
    }
  }, []);

  const play = useCallback(async (
    lid: string, target: string | null, action?: ExerciseAction, resend?: ExerciseInterrupted["retry"], voided = false,
  ): Promise<void> => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setProblem(undefined);
    let restart: string | null = null;
    try {
      if (!action && !resend && run.current === null) {
        // Plan the run once: the one concept asked for, a skill's most at-risk checks, or Home's offered ones.
        // After a reload, carry on with the run this tab started rather than planning a new one.
        const garden = await api.garden(lid);
        const saved = loadRun(lid, runName.current);
        if (saved) {
          doneRef.current = saved.done;
          setDone(saved.done);
          if (saved.open === null && saved.left.length === 0) {
            run.current = [];
            setFrame(null);
            setRunDone(garden.due.length + (garden.waiting ?? 0));
            setIdle({ ...checkIdle(garden), now: Date.parse(garden.now) });
            return;
          }
          run.current = saved.open ? [saved.open, ...saved.left] : saved.left;
        } else if (conceptId) run.current = [conceptId];
        else if (skillId) {
          const plot = await api.plot(lid, skillId);
          run.current = plot.concepts
            .filter((c) => c.due)
            .sort((a, b) => (a.recall ?? 1) - (b.recall ?? 1))
            .slice(0, CHECK_LIMIT)
            .map((c) => c.id);
        } else run.current = garden.due.map((entry) => entry.concept_id);
        if (!saved) {
          runName.current = Math.random().toString(36).slice(2, 10);
          const url = new URL(window.location.href);
          url.searchParams.set("run", runName.current);
          window.history.replaceState(window.history.state, "", url);
        }
        if (target === null && run.current.length === 0) {
          // Ask for a check only when one is due, so an empty visit is an empty state, not a refused request.
          showIdle(garden);
          return;
        }
      }
      if (!action && !resend) {
        if (target === null) target = run.current?.[0] ?? null;
        if (target === null) {
          showIdle(await api.garden(lid));
          return;
        }
        run.current = (run.current ?? []).filter((id) => id !== target);
        saveRun({ learner: lid, id: runName.current ?? "", left: run.current, done: doneRef.current, open: target });
      }
      if (voided && target !== null) {
        // The closed check's concept was just practised, so a new check would be refused as too soon.
        const garden = await api.garden(lid);
        const found = garden.beds.flatMap((bed) => bed.concepts).find((c) => c.id === target);
        if (found && !found.can_check) {
          await showSoon(lid, target, true);
          return;
        }
      }
      const next = await (resend?.() ?? runExercise(lid, action ? { operation: "action", ...action } : {
        operation: "check", conceptId: target,
      }));
      // Read the session's counts before showing the problem, so "Check 1 of 3" never flickers.
      await refresh(lid, next.item);
      setIdle(null);
      setSoon(null);
      shownConcept.current = next.item.concept_id;
      setFrame(next);
      if (action && next.result?.resolved) {
        doneRef.current += 1;
        setDone(doneRef.current);
        saveRun({ learner: lid, id: runName.current ?? "", left: run.current ?? [], done: doneRef.current, open: null });
        if (next.result.correct) setPulseKey((key) => key + 1);
      }
      if (!action) window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
    } catch (cause) {
      if (isMissingLearner(cause)) {
        setFrame(null);
        reset();
      } else if (action && cause instanceof ApiError && cause.code === "check-void") {
        // Practice or help closed this check after it opened. Quietly ask for a fresh one for the same
        // concept; that usually says it's too soon, which gets its own honest state.
        restart = shownConcept.current;
      } else if (!action && cause instanceof ApiError && cause.code === "too-soon") {
        await showSoon(lid, target, voided);
      } else if (!action && cause instanceof ApiError && cause.code === "nothing-due") {
        // The last due check went elsewhere (another tab): show the empty state quietly.
        try {
          showIdle(await api.garden(lid));
        } catch {
          setFrame(null);
          setIdle({ kind: "unstarted", practice: null, now: 0 });
        }
      } else {
        setProblem({
          message: cause instanceof Error ? cause.message : "Something went wrong.",
          code: cause instanceof ApiError ? cause.code : null,
          resend: cause instanceof ExerciseInterrupted ? cause.retry : undefined,
          action,
          target,
        });
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
    if (restart) await play(lid, restart, undefined, undefined, true);
  }, [conceptId, skillId, refresh, reset, showIdle, showSoon]);

  useEffect(() => {
    if (learnerId && started.current !== learnerId) {
      started.current = learnerId;
      void play(learnerId, conceptId);
    }
  }, [learnerId, conceptId, play]);

  const rendered = useExerciseSurfaces(frame, (action) => {
    if (learnerId) void play(learnerId, null, action);
  });

  useEffect(() => {
    if (rendered?.surfaces && rendered.frame.result?.resolved) reveal(resultRef.current);
  }, [rendered]);

  useTaskFocus(rendered?.surfaces ? rendered.frame.item.id : null);

  const retryButton = (
    <button type="button" className={btn.secondary} disabled={busy}
      onClick={() => learnerId && play(learnerId, problem ? problem.target : conceptId, problem?.action, problem?.resend)}>
      Try again
    </button>
  );

  if (learnerError) return <Shell><Problem message={learnerError} /></Shell>;
  if (rendered?.error) return (
    <Shell><Problem message={rendered.error}>
      <div className="flex flex-wrap gap-3">
        {retryButton}
        <Link className={btn.secondary} href="/">Back to your garden</Link>
      </div>
    </Problem></Shell>
  );
  if (!frame && idle) return <Shell><Idle idle={idle} done={done} later={runDone} /></Shell>;
  if (!frame && soon) return (
    <Shell>
      <TooSoon soon={soon} busy={busy} onNext={() => learnerId && play(learnerId, null)} />
    </Shell>
  );
  if (!frame && problem) {
    const retry = !!problem.resend || problem.code === "invalid-exercise";
    return (
      <Shell>
        <div className="card my-10 max-w-2xl">
          <h1 className="font-display text-2xl font-bold">Not now</h1>
          <p className="mt-2 text-ink-2">{problem.message}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            {retry && retryButton}
            <Link className={btn.primary} href="/">Back to your garden</Link>
          </div>
        </div>
      </Shell>
    );
  }
  if (!rendered?.surfaces) return <Shell><Loading label="Finding a problem you haven't seen" /></Shell>;

  const { item, result } = rendered.frame;
  const position = result?.resolved ? `${done} of ${done + remaining}` : `${done + 1} of ${done + 1 + remaining}`;
  // A check normally uses a problem the learner hasn't seen; when it can't, say so before they answer.
  const seenBefore = item.fresh === false;
  // The real date of the next check on this concept: the later of the due time and a day after this answer.
  const opensAt = concept?.memory ? checkOpensAt(concept.memory) : result?.next_due_at ? Date.parse(result.next_due_at) : null;
  return (
    <Shell>
      <div className="mt-3 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="card-flush overflow-hidden">
          <ExerciseSurface busy={busy || !!problem?.resend} surface={rendered.surfaces.main} position={position}
            feedback={seenBefore && !result ? (
              <p className="rounded-md border-l-[3px] border-rule-strong bg-sunk px-3 py-2 text-sm text-ink-2">
                You&apos;ve seen this problem before, so it can update your schedule but won&apos;t earn a stage.
              </p>
            ) : undefined} />
          {(result || problem) && <div className="space-y-4 px-(--card-pad) pb-(--card-pad)">
            {result && (
              <div
                ref={resultRef}
                tabIndex={-1}
                role="status"
                className={`space-y-3 rounded-lg border-2 p-4 outline-none ${result.correct ? "border-grow" : "border-attn"}`}
              >
                <p className={`font-display text-xl font-bold ${result.correct ? "text-grow" : "text-attn"}`}>
                  {result.correct ? "It held." : "Not yet. Everything you earned is kept."}
                </p>
                <p className="text-ink-2">
                  {result.correct
                    ? `You answered on your own${gapPhrase(result.gap_days)}.${opensAt !== null ? ` The next check opens ${opensWhen(opensAt, now)}.` : ""}${remaining === 0 ? (later === 0 ? " That's every check for now." : ` That's the run done. ${waitingLine(later)}`) : ""}`
                    : `${result.why ? result.why + " " : ""}Practise it now with help.${opensAt !== null ? ` The next check opens ${opensWhen(opensAt, now)}, or a day after you practise it if that is later.` : ` ${FIRST_CHECK_RULE}`}`}
                </p>
                {result.solution && (
                  <details open={!result.correct} className="text-ui">
                    <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-link sm:min-h-6">Worked answer</summary>
                    <ul className="mt-2 space-y-1 border-l-[3px] border-rule pl-3 text-ink-2">
                      {result.solution.steps.map((s) => <li key={s}>{s}</li>)}
                    </ul>
                  </details>
                )}
                <div className="flex flex-wrap gap-3 pt-1">
                  {result.correct ? (
                    remaining > 0 ? (
                      <button type="button" className={btn.primary} onClick={() => learnerId && play(learnerId, null)} disabled={busy}>
                        Next check · {remaining} left
                      </button>
                    ) : nextNew ? (
                      <Link className={btn.primary} href={`/learn?concept=${nextNew.id}`}>Learn something new: {nextNew.title}</Link>
                    ) : (
                      <Link className={btn.primary} href="/">Back to your garden</Link>
                    )
                  ) : (
                    <Link className={btn.primary} href={`/learn?concept=${item.concept_id}`}>Practise it</Link>
                  )}
                  {!result.correct && remaining > 0 && (
                    <button type="button" className={btn.secondary} onClick={() => learnerId && play(learnerId, null)} disabled={busy}>
                      Next check · {remaining} left
                    </button>
                  )}
                  {(!result.correct || remaining > 0 || nextNew !== null) && <Link className={btn.secondary} href="/">Your garden</Link>}
                </div>
              </div>
            )}
            {problem && <p role="alert" className="text-attn">{problem.message}</p>}
            {problem?.resend && retryButton}
          </div>}
        </div>
        <aside className="space-y-4">
          {concept && <PlantCard concept={concept} now={now} pulseKey={pulseKey} />}
          {!seenBefore && (
            <p className="text-sm text-ink-3">
              Checks use a problem you haven&apos;t seen for this concept, so a remembered answer can&apos;t pass for
              understanding.
            </p>
          )}
        </aside>
      </div>
    </Shell>
  );
}

/** Nothing to check: say why in terms of this learner's garden, and offer the one next step. */
function Idle({ idle, done, later = null }: { idle: CheckIdle & { now: number }; done: number; later?: number | null }) {
  if (later !== null && later > 0) {
    // Back on a finished run (a reload, or Back from another page): it stays finished.
    return (
      <div className="card my-10 max-w-2xl">
        <h1 className="font-display text-2xl font-bold">That&apos;s the run done</h1>
        <p className="mt-2 text-ink-2">{waitingLine(later)} They&apos;ll be on your garden next time.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link className={btn.primary} href="/">Back to your garden</Link>
        </div>
      </div>
    );
  }
  const heading = idle.kind === "unplanted"
    ? "You haven't planted a skill yet"
    : done > 0 ? "All caught up" : "Nothing to check yet";
  const practice = idle.kind === "unplanted" ? null : idle.practice;
  let detail: string;
  let when: string | null = null;
  if (idle.kind === "unplanted") {
    detail = "A check asks you to recall something you've practised, with no help. Choose a skill and practise its first concept.";
  } else if (idle.kind === "unstarted") {
    detail = `Solve a concept once. ${FIRST_CHECK_RULE}`;
  } else {
    detail = done > 0 ? "That was every check that's due." : "No concept is due for a check yet.";
    when = `The next check opens ${opensWhen(idle.next, idle.now)}.`;
  }
  return (
    <div className="card my-10 max-w-2xl">
      <h1 className="font-display text-2xl font-bold">{heading}</h1>
      <p className="mt-2 text-ink-2">{detail}</p>
      {when && <p className="mt-2 font-medium text-ink">{when}</p>}
      <div className="mt-5 flex flex-wrap gap-3">
        {idle.kind === "unplanted" ? (
          <Link className={btn.primary} href="/#first-h">Choose a skill</Link>
        ) : (
          <>
            {practice && <Link className={btn.primary} href={`/learn?concept=${practice.id}`}>Practise {practice.title}</Link>}
            <Link className={practice ? btn.secondary : btn.primary} href="/">Back to your garden</Link>
          </>
        )}
      </div>
    </div>
  );
}

/** " 3 days after you last practised it": the real gap the check measured, when the API sends it. */
function gapPhrase(gap: number | null | undefined) {
  if (gap === null || gap === undefined) return "";
  if (gap < 1) return ", less than a day after you last practised it";
  const n = Math.round(gap);
  return ` ${n === 1 ? "a day" : `${n} days`} after you last practised it`;
}

type Soon = { title: string | null; opens: number | null; now: number; due: number; voided: boolean };

/** A check can't count yet: it's less than a day since the learner practised or saw the answer. */
function TooSoon({ soon, busy, onNext }: { soon: Soon; busy: boolean; onNext: () => void }) {
  const what = soon.title ?? "this concept";
  return (
    <div className="card my-10 max-w-2xl">
      <h1 className="font-display text-2xl font-bold">
        {soon.voided ? "That check was closed" : `A check on ${what} opens later`}
      </h1>
      <p className="mt-2 text-ink-2">
        {soon.voided
          ? `You practised ${what} or opened its answer after the check began, so it no longer shows what you recall on your own. Nothing you earned is lost.`
          : "A check only counts a day or more after you last practised or saw the answer."}
      </p>
      <p className="mt-2 font-medium text-ink">
        {soon.opens !== null && soon.opens > soon.now
          ? `The next check on ${what} opens ${opensWhen(soon.opens, soon.now)}.`
          : FIRST_CHECK_RULE}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        {soon.due > 0 && (
          <button type="button" className={btn.primary} disabled={busy} onClick={onNext}>
            Next check · {soon.due} left
          </button>
        )}
        <Link className={soon.due > 0 ? btn.secondary : btn.primary} href="/">Back to your garden</Link>
      </div>
    </div>
  );
}


function Shell({ children }: { children: React.ReactNode }) {
  return <main className="page page-main">{children}</main>;
}
