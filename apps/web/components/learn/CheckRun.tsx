"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Loading, Problem } from "@/components/app/States";
import { api, ApiError } from "@/lib/api/client";
import { isMissingLearner, useLearner } from "@/lib/api/learner";
import { whenDue } from "@/lib/api/plant";
import type { ApiConcept } from "@/lib/api/types";
import { ExerciseInterrupted, runExercise, type ExerciseAction, type ExerciseFrame, type ExerciseItem } from "@/lib/api/workbench";
import { btn } from "@/lib/ui";
import { rememberGrowthStage } from "@/lib/valley/recent-growth";
import { ExerciseSurface, useExerciseSurfaces } from "./ExerciseSurface";
import { PlantCard } from "./PlantCard";

export function CheckRun({ conceptId }: { conceptId: string | null }) {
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
  const [nextNew, setNextNew] = useState<{ id: string; title: string } | null>(null);
  const [done, setDone] = useState(0);
  const [busy, setBusy] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);
  const pending = useRef(false);
  const started = useRef<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  // When nothing is due: when the next check opens, and something worth practising meanwhile.
  const [idle, setIdle] = useState<{ now: number; next: number | null; practice: { id: string; title: string } | null } | null>(null);

  const refresh = useCallback(async (lid: string, item: ExerciseItem) => {
    const [plot, garden] = await Promise.all([api.plot(lid, item.skill_id), api.garden(lid)]);
    setNow(Date.parse(plot.now));
    setConcept(plot.concepts.find((entry) => entry.id === item.concept_id) ?? null);
    setRemaining(garden.due.filter((entry) => entry.concept_id !== item.concept_id).length);
    const bed = garden.beds.find((entry) => entry.suggested);
    const fresh = bed?.concepts.find((entry) => entry.id === bed.suggested);
    setNextNew(fresh ? { id: fresh.id, title: fresh.title } : null);
  }, []);

  const loadIdle = useCallback(async (lid: string) => {
    try {
      const garden = await api.garden(lid);
      const all = garden.beds.flatMap((bed) => bed.concepts);
      const next = all.map((c) => c.memory?.due_at).filter((d): d is string => !!d).map(Date.parse).sort((a, b) => a - b)[0] ?? null;
      const bed = garden.beds.find((entry) => entry.suggested);
      const fresh = bed?.concepts.find((entry) => entry.id === bed.suggested);
      setIdle({ now: Date.parse(garden.now), next, practice: fresh ? { id: fresh.id, title: fresh.title } : null });
    } catch {
      setIdle({ now: 0, next: null, practice: null });
    }
  }, []);

  const caughtUpNow = !frame && problem?.code === "nothing-due";
  useEffect(() => {
    if (caughtUpNow && learnerId) void loadIdle(learnerId);
  }, [caughtUpNow, learnerId, loadIdle]);

  const play = useCallback(async (
    lid: string, target: string | null, action?: ExerciseAction, resend?: ExerciseInterrupted["retry"],
  ) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setProblem(undefined);
    try {
      const next = await (resend?.() ?? runExercise(lid, action ? { operation: "action", ...action } : {
        operation: "check", conceptId: target,
      }));
      setFrame(next);
      if (action && next.result?.resolved) {
        setDone((count) => count + 1);
        if (next.result.correct) {
          rememberGrowthStage(lid, next.item.skill_id, concept, now);
          setPulseKey((key) => key + 1);
        }
      }
      if (!action) window.scrollTo({ top: 0, behavior: "smooth" });
      await refresh(lid, next.item);
    } catch (cause) {
      if (isMissingLearner(cause)) {
        setFrame(null);
        reset();
      } else {
        if (!action && cause instanceof ApiError && cause.code === "nothing-due") setFrame(null);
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
  }, [concept, now, refresh, reset]);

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
    if (rendered?.surfaces && rendered.frame.result?.resolved) resultRef.current?.focus();
  }, [rendered]);

  const retryButton = (
    <button type="button" className={btn.secondary} disabled={busy}
      onClick={() => learnerId && play(learnerId, problem ? problem.target : conceptId, problem?.action, problem?.resend)}>
      Try again
    </button>
  );

  if (learnerError) return <Shell><Problem message={learnerError} /></Shell>;
  if (rendered?.error) return (
    <Shell><Problem message={rendered.error}>
      {retryButton}
      <Link className={btn.secondary} href="/">Back to your skill tree</Link>
    </Problem></Shell>
  );
  if (!frame && problem) {
    const caughtUp = problem.code === "nothing-due";
    const retry = !!problem.resend || problem.code === "invalid-exercise";
    return (
      <Shell>
        <div className="my-10 rounded-lg border border-rule bg-surface p-6">
          <h1 className="font-display text-2xl font-bold">{caughtUp ? (done ? "All caught up" : "Nothing to check yet") : "Not now"}</h1>
          <p className="mt-2 text-ink-2">
            {caughtUp ? "Every plant's recall is above the line. Checks come back as memories fade." : problem.message}
          </p>
          {caughtUp && idle && (
            <p className="mt-2 font-medium text-ink">
              {idle.next ? `Next check opens ${whenDue(idle.next, idle.now)}.` : "Solve a concept once and its first check opens a day later."}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            {retry && retryButton}
            {caughtUp && idle?.practice && (
              <Link className={btn.primary} href={`/practice/${idle.practice.id}`}>Practise {idle.practice.title}</Link>
            )}
            <Link className={caughtUp && idle?.practice ? btn.secondary : btn.primary} href="/">Back to your skill tree</Link>
          </div>
        </div>
      </Shell>
    );
  }
  if (!rendered?.surfaces) return <Shell><Loading label="Finding a problem you haven't seen" /></Shell>;

  const { item, result } = rendered.frame;
  return (
    <Shell>
      <div className="mt-3 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="rounded-lg border border-rule bg-surface">
          <ExerciseSurface busy={busy || !!problem?.resend} surface={rendered.surfaces.main} />
          {(result || problem) && <div className="space-y-4 px-5 pb-5 md:px-6">
            {result && (
              <div
                ref={resultRef}
                tabIndex={-1}
                role="status"
                className={`space-y-3 rounded-lg border-2 p-4 outline-none ${result.correct ? "border-grow" : "border-attn"}`}
              >
                <p className={`font-display text-xl font-bold ${result.correct ? "text-grow" : "text-attn"}`}>
                  {result.correct ? "It held." : "Not yet. That's worth knowing."}
                </p>
                <p className="text-ink-2">
                  {result.correct
                    ? `You recalled it with no help. Memory strength went from ${days(result.stability_before)} to ${days(result.stability_after)}, so the next check is ${whenDue(Date.parse(result.next_due_at!), now)}.${remaining === 0 ? " That's every check for now." : ""}`
                    : `${result.why ? result.why + " " : ""}The plant keeps its growth. A little practice now, and the next check comes sooner.`}
                </p>
                {result.solution && (
                  <details open={!result.correct} className="text-[15px]">
                    <summary className="cursor-pointer font-medium text-link">Worked answer</summary>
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
                      <Link className={btn.primary} href={`/practice/${nextNew.id}`}>Learn something new: {nextNew.title}</Link>
                    ) : (
                      <Link className={btn.primary} href="/">Back to your skill tree</Link>
                    )
                  ) : (
                    <Link className={btn.primary} href={`/practice/${item.concept_id}`}>Practise it</Link>
                  )}
                  {!result.correct && remaining > 0 && (
                    <button type="button" className={btn.secondary} onClick={() => learnerId && play(learnerId, null)} disabled={busy}>
                      Next check · {remaining} left
                    </button>
                  )}
                  {(!result.correct || remaining > 0 || nextNew !== null) && <Link className={btn.secondary} href="/">Skill tree</Link>}
                </div>
              </div>
            )}
            {problem && <p role="alert" className="text-attn">{problem.message}</p>}
            {problem?.resend && retryButton}
          </div>}
        </div>
        <aside className="space-y-4">
          {concept && <PlantCard concept={concept} now={now} pulseKey={pulseKey} />}
          <p className="text-sm text-ink-3">
            Checks use a problem you haven&apos;t seen for this concept, so a remembered answer can&apos;t pass for
            understanding.
          </p>
        </aside>
      </div>
    </Shell>
  );
}

function days(n: number | undefined) {
  if (n === undefined) return "—";
  return n < 1.5 ? `${Math.round(n * 24)} hours` : `${Math.round(n)} days`;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto max-w-6xl px-4 py-6 md:px-6">{children}</main>;
}
