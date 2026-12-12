"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Loading, Problem } from "@/components/app/States";
import { api } from "@/lib/api/client";
import { isMissingLearner, useLearner } from "@/lib/api/learner";
import type { ApiConcept } from "@/lib/api/types";
import { ExerciseInterrupted, runExercise, type ExerciseAction, type ExerciseFrame, type ExerciseResult } from "@/lib/api/workbench";
import { btn } from "@/lib/ui";
import { ExerciseSurface, useExerciseSurfaces } from "./ExerciseSurface";
import { PlantCard } from "./PlantCard";

export function Workbench({ conceptId }: { conceptId: string }) {
  const { learnerId, error: learnerError, reset } = useLearner();
  const [frame, setFrame] = useState<ExerciseFrame | null>(null);
  const [concept, setConcept] = useState<ApiConcept | null>(null);
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState<{ action?: ExerciseAction; send: ExerciseInterrupted["retry"] }>();
  const [focusHint, setFocusHint] = useState(false);
  const [why, setWhy] = useState<string | null>(null);
  const [waterKey, setWaterKey] = useState(0);
  const [pulseKey, setPulseKey] = useState(0);
  const pending = useRef(false);
  const started = useRef<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const refreshPlant = useCallback(async (lid: string, skillId: string) => {
    const plot = await api.plot(lid, skillId);
    setNow(Date.parse(plot.now));
    setConcept(plot.concepts.find((entry) => entry.id === conceptId) ?? null);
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
      if (!action) window.scrollTo({ top: 0, behavior: "smooth" });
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

  useEffect(() => {
    if (learnerId && started.current !== learnerId) {
      started.current = learnerId;
      void play(learnerId);
    }
  }, [learnerId, play]);

  const rendered = useExerciseSurfaces(frame, (action) => {
    if (learnerId) void play(learnerId, action);
  }, focusHint);

  useEffect(() => {
    if (rendered?.surfaces && rendered.frame.result?.correct) resultRef.current?.focus();
  }, [rendered]);

  const retryButton = (primary: boolean) => (
    <button type="button" className={primary ? btn.primary : btn.secondary} disabled={busy}
      onClick={() => learnerId && play(learnerId, retry?.action, retry?.send)}>Try again</button>
  );

  const loadError = rendered?.error ?? (!frame ? error : null);
  if (learnerError) return <Shell><Problem message={learnerError} /></Shell>;
  if (loadError) return (
    <Shell>
      <Problem message={loadError}>
        {retryButton(true)}
        <Link className={btn.secondary} href="/">Back to the orchard</Link>
      </Problem>
    </Shell>
  );
  if (!rendered?.surfaces) return <Shell><Loading label="Writing a fresh problem" /></Shell>;

  const { item, result, ruledOut } = rendered.frame;
  const feedback = ruledOut.length > 0 && !item.resolved && <WrongFeedback why={why} focus={result?.correct === false} />;
  return (
    <Shell>
      <nav aria-label="Breadcrumb" className="text-sm text-ink-3">
        <Link className="hover:underline" href={`/skills/${item.skill_id}?c=${item.concept_id}`}>
          ← {item.concept_title}
        </Link>
      </nav>
      <div className="mt-3 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="rounded-lg border border-rule bg-surface">
          <ExerciseSurface busy={busy || !!retry} surface={rendered.surfaces.main} feedback={feedback} />
          {(result?.resolved || error) && (
            <div className="space-y-4 px-5 pb-5 md:px-6">
              {result?.resolved && <Outcome result={result} onNext={() => learnerId && play(learnerId)} busy={busy} skillId={item.skill_id} conceptId={item.concept_id} innerRef={resultRef} />}
              {error && <p role="alert" className="text-attn">{error}</p>}
              {retry && retryButton(false)}
            </div>
          )}
        </div>
        <aside className="flex flex-col gap-4">
          {rendered.surfaces.aside && <div><ExerciseSurface busy={busy || !!retry} surface={rendered.surfaces.aside} focusHint={focusHint} /></div>}
          {concept && <PlantCard concept={concept} now={now} waterKey={waterKey} pulseKey={pulseKey} />}
        </aside>
      </div>
    </Shell>
  );
}

function WrongFeedback({ why, focus }: { why: string | null; focus: boolean }) {
  const status = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (focus) status.current?.focus();
  }, [focus, why]);
  return (
    <p ref={status} tabIndex={-1} role="status" className="rounded-md border-l-[3px] border-attn bg-[color-mix(in_oklab,var(--color-action)_10%,white)] px-3 py-2 text-ink outline-none">
      <span className="font-medium text-attn">Not yet.</span> {why ?? "Have another look, or take a hint."}
    </p>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto max-w-6xl px-4 py-6 md:px-6">{children}</main>;
}

function Outcome({
  result,
  onNext,
  busy,
  skillId,
  conceptId,
  innerRef,
}: {
  result: ExerciseResult;
  onNext: () => void;
  busy: boolean;
  skillId: string;
  conceptId: string;
  innerRef: React.RefObject<HTMLDivElement | null>;
}) {
  const alone = result.outcome === "alone";
  const title = alone ? "Solved on your own" : "Solved with help";
  const body = alone
    ? result.memory_started
      ? "That starts the memory. A check in a few days, with no help, will show whether it stuck."
      : "Good practice. It waters the plant; the next check is what grows it."
    : "That waters the plant. Now try a similar one on your own: that's what grows it.";
  return (
    <div ref={innerRef} tabIndex={-1} role="status" className="space-y-3 rounded-lg border-2 border-grow p-4 outline-none">
      <p className="font-display text-xl font-bold text-grow">{title}</p>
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
        <button type="button" className={btn.primary} onClick={onNext} disabled={busy}>
          {alone ? "Another one" : "Try a similar one"}
        </button>
        <Link className={btn.secondary} href={`/skills/${skillId}?c=${conceptId}`}>
          Back to the bed
        </Link>
      </div>
    </div>
  );
}
