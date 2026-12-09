"use client";
/**
 * Checks: a problem this learner has not seen for the concept, no help, one
 * answer. Only this moves memory strength, because it is the one time we see
 * unaided recall.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Loading, Problem } from "@/components/app/States";
import { Staff } from "@/components/music/Staff";
import { api, ApiError } from "@/lib/api/client";
import { useLearner } from "@/lib/api/learner";
import { whenDue } from "@/lib/api/plant";
import type { ApiAnswer, ApiConcept, ApiItem } from "@/lib/api/types";
import { btn } from "@/lib/ui";
import { rememberGrowthStage } from "@/lib/valley/recent-growth";
import { Choices } from "./Choices";
import { PlantCard } from "./PlantCard";

type Phase =
  | { kind: "loading" }
  | { kind: "none"; message: string; code: string | null }
  | { kind: "asking"; item: ApiItem }
  | { kind: "done"; item: ApiItem; result: ApiAnswer };

export function CheckRun({ conceptId }: { conceptId: string | null }) {
  const { learnerId, error: learnerError, reset } = useLearner();
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [selected, setSelected] = useState<string | null>(null);
  const [concept, setConcept] = useState<ApiConcept | null>(null);
  const [now, setNow] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [nextNew, setNextNew] = useState<{ id: string; title: string } | null>(null);
  const [done, setDone] = useState(0);
  const [busy, setBusy] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);
  const started = useRef<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async (lid: string, item: ApiItem) => {
    const [plot, garden] = await Promise.all([api.plot(lid, item.skill_id), api.garden(lid)]);
    setNow(Date.parse(plot.now));
    setConcept(plot.concepts.find((c) => c.id === item.concept_id) ?? null);
    setRemaining(garden.due.filter((d) => d.concept_id !== item.concept_id).length);
    // Something new to learn, for when the checks run out.
    const bed = garden.beds.find((b) => b.suggested);
    const fresh = bed?.concepts.find((c) => c.id === bed.suggested);
    setNextNew(fresh ? { id: fresh.id, title: fresh.title } : null);
  }, []);

  const next = useCallback(
    async (lid: string, target: string | null) => {
      setBusy(true);
      setSelected(null);
      try {
        const item = await api.check(lid, target ?? undefined);
        setPhase({ kind: "asking", item });
        await refresh(lid, item);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (e) {
        if (e instanceof ApiError && e.status === 404 && e.code === null) reset();
        else if (e instanceof ApiError) setPhase({ kind: "none", message: e.message, code: e.code });
        else setPhase({ kind: "none", message: "Something went wrong.", code: null });
      } finally {
        setBusy(false);
      }
    },
    [refresh, reset],
  );

  useEffect(() => {
    if (learnerId && started.current !== learnerId) {
      started.current = learnerId;
      void next(learnerId, conceptId);
    }
  }, [learnerId, conceptId, next]);

  const send = async (choice: string) => {
    if (!learnerId || phase.kind !== "asking") return;
    setBusy(true);
    try {
      const result = await api.answer(learnerId, phase.item.id, choice);
      if (result.correct) rememberGrowthStage(learnerId, phase.item.skill_id, concept, now);
      setPhase({ kind: "done", item: result.item, result });
      setDone((n) => n + 1);
      await refresh(learnerId, phase.item);
      if (result.correct) setPulseKey((k) => k + 1);
      requestAnimationFrame(() => resultRef.current?.focus());
    } catch (e) {
      setPhase({ kind: "none", message: e instanceof Error ? e.message : "Something went wrong.", code: null });
    } finally {
      setBusy(false);
    }
  };

  if (learnerError) return <Shell><Problem message={learnerError} /></Shell>;
  if (phase.kind === "loading") return <Shell><Loading label="Finding a problem you haven't seen" /></Shell>;
  if (phase.kind === "none") {
    const caughtUp = phase.code === "nothing-due";
    return (
      <Shell>
        <div className="my-10 rounded-lg border border-rule bg-surface p-6">
          <h1 className="font-display text-2xl font-bold">{caughtUp ? (done ? "All caught up" : "Nothing to check yet") : "Not now"}</h1>
          <p className="mt-2 text-ink-2">
            {caughtUp
              ? "Every plant's recall is above the line. Checks come back as memories fade."
              : phase.message}
          </p>
          <div className="mt-5 flex gap-3">
            <Link className={btn.primary} href="/">Back to the orchard</Link>
          </div>
        </div>
      </Shell>
    );
  }

  const { item } = phase;
  const result = phase.kind === "done" ? phase.result : null;

  return (
    <Shell>
      <div className="mt-3 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <form
          className="rounded-lg border border-rule bg-surface"
          onSubmit={(e) => {
            e.preventDefault();
            if (selected) void send(selected);
          }}
        >
          <div className="border-b border-rule bg-deck px-5 py-4 text-on-deck md:px-6 rounded-t-lg">
            <p className="font-mono text-[11px] uppercase tracking-wide text-sky">
              Check · {item.concept_title} · no help
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold md:text-3xl">{item.prompt}</h1>
          </div>
          <div className="border-b border-rule bg-sunk px-4 py-6">
            <Staff figure={item.figure} className="mx-auto h-auto w-full max-h-72" />
          </div>
          <div className="space-y-4 px-5 py-5 md:px-6">
            <Choices
              choices={item.choices}
              selected={result ? (result.correct ? null : selected) : selected}
              onSelect={setSelected}
              ruledOut={result && !result.correct && selected && selected !== "dont-know" ? new Set([selected]) : new Set()}
              correctId={result?.answer_id ?? null}
              disabled={!!result || busy}
            />
            {!result && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button type="submit" className={btn.primary} disabled={!selected || busy}>
                  Submit
                </button>
                <button type="button" className={btn.secondary} disabled={busy} onClick={() => { setSelected("dont-know"); void send("dont-know"); }}>
                  I don&apos;t know yet
                </button>
                <span className="text-sm text-ink-3">One answer. That&apos;s what makes it count.</span>
              </div>
            )}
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
                      <button type="button" className={btn.primary} onClick={() => learnerId && next(learnerId, null)} disabled={busy}>
                        Next check · {remaining} left
                      </button>
                    ) : nextNew ? (
                      <Link className={btn.primary} href={`/practice/${nextNew.id}`}>Learn something new: {nextNew.title}</Link>
                    ) : (
                      <Link className={btn.primary} href="/">Back to the orchard</Link>
                    )
                  ) : (
                    <Link className={btn.primary} href={`/practice/${item.concept_id}`}>Practise it</Link>
                  )}
                  {!result.correct && remaining > 0 && (
                    <button type="button" className={btn.secondary} onClick={() => learnerId && next(learnerId, null)} disabled={busy}>
                      Next check · {remaining} left
                    </button>
                  )}
                  {(result.correct ? remaining > 0 || nextNew !== null : true) && <Link className={btn.secondary} href="/">Orchard</Link>}
                </div>
              </div>
            )}
          </div>
        </form>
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
