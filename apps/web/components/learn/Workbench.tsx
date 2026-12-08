"use client";
/**
 * Practice: attempt -> help ladder (if wanted) -> solved -> a similar one.
 * Every answer goes to the server, which keeps the key, so nothing here can
 * mark itself right.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Loading, Problem } from "@/components/app/States";
import { Staff } from "@/components/music/Staff";
import { api, ApiError } from "@/lib/api/client";
import { useLearner } from "@/lib/api/learner";
import type { ApiAnswer, ApiConcept, ApiItem } from "@/lib/api/types";
import { btn } from "@/lib/ui";
import { rememberGrowthStage } from "@/lib/valley/recent-growth";
import { Choices } from "./Choices";
import { HelpLadder } from "./HelpLadder";
import { PlantCard } from "./PlantCard";

export function Workbench({ conceptId }: { conceptId: string }) {
  const { learnerId, error: learnerError, reset } = useLearner();
  const [item, setItem] = useState<ApiItem | null>(null);
  const [concept, setConcept] = useState<ApiConcept | null>(null);
  const [now, setNow] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [ruledOut, setRuledOut] = useState<Set<string>>(new Set());
  const [why, setWhy] = useState<string | null>(null);
  const [result, setResult] = useState<ApiAnswer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [waterKey, setWaterKey] = useState(0);
  const [pulseKey, setPulseKey] = useState(0);
  const started = useRef<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const whyRef = useRef<HTMLParagraphElement>(null);

  const refreshPlant = useCallback(
    async (lid: string, skillId: string) => {
      const plot = await api.plot(lid, skillId);
      setNow(Date.parse(plot.now));
      setConcept(plot.concepts.find((c) => c.id === conceptId) ?? null);
    },
    [conceptId],
  );

  const load = useCallback(
    async (lid: string) => {
      setBusy(true);
      setError(null);
      try {
        const next = await api.practise(lid, conceptId);
        setItem(next);
        setSelected(null);
        setRuledOut(new Set());
        setWhy(null);
        setResult(null);
        await refreshPlant(lid, next.skill_id);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (e) {
        if (e instanceof ApiError && e.status === 404 && e.code === null) reset();
        else setError(e instanceof Error ? e.message : "Something went wrong.");
      } finally {
        setBusy(false);
      }
    },
    [conceptId, refreshPlant, reset],
  );

  useEffect(() => {
    // One problem per visit, even when React runs effects twice in development.
    if (learnerId && started.current !== learnerId) {
      started.current = learnerId;
      void load(learnerId);
    }
  }, [learnerId, load]);

  const openHelp = async () => {
    if (!learnerId || !item) return;
    setBusy(true);
    try {
      setItem(await api.help(learnerId, item.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!learnerId || !item || !selected) return;
    setBusy(true);
    try {
      const r = await api.answer(learnerId, item.id, selected);
      setItem(r.item);
      if (!r.correct) {
        setRuledOut((s) => new Set(s).add(selected));
        setSelected(null);
        setWhy(r.why ?? null);
        requestAnimationFrame(() => whyRef.current?.focus());
      } else {
        rememberGrowthStage(learnerId, item.skill_id, concept, now);
        setResult(r);
        setWhy(null);
        await refreshPlant(learnerId, item.skill_id);
        setWaterKey((k) => k + 1);
        if (r.outcome === "alone") setPulseKey((k) => k + 1);
        requestAnimationFrame(() => resultRef.current?.focus());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  if (learnerError) return <Shell><Problem message={learnerError} /></Shell>;
  if (error && !item) return <Shell><Problem message={error}><Link className={btn.secondary} href="/">Back to the orchard</Link></Problem></Shell>;
  if (!item) return <Shell><Loading label="Writing a fresh problem" /></Shell>;

  const finished = item.resolved;

  return (
    <Shell>
      <nav aria-label="Breadcrumb" className="text-sm text-ink-3">
        <Link className="hover:underline" href={`/skills/${item.skill_id}?c=${item.concept_id}`}>
          ← {item.concept_title}
        </Link>
      </nav>
      <div className="mt-3 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <form onSubmit={submit} className="rounded-lg border border-rule bg-surface">
          <div className="border-b border-rule px-5 py-4 md:px-6">
            <p className="font-mono text-[11px] uppercase tracking-wide text-ink-3">Practice · help allowed</p>
            <h1 className="mt-1 font-display text-2xl font-bold md:text-3xl">{item.prompt}</h1>
          </div>
          <div className="border-b border-rule bg-sunk px-4 py-6">
            <Staff figure={item.figure} className="mx-auto h-auto w-full max-h-72" />
          </div>
          <div className="space-y-4 px-5 py-5 md:px-6">
            <Choices
              choices={item.choices}
              selected={selected}
              onSelect={(id) => {
                setSelected(id);
                setWhy(null);
              }}
              ruledOut={ruledOut}
              correctId={finished && result ? selected : null}
              disabled={finished || busy}
            />
            {ruledOut.size > 0 && !finished && (
              <p ref={whyRef} tabIndex={-1} role="status" className="rounded-md border-l-[3px] border-attn bg-[color-mix(in_oklab,var(--color-action)_10%,white)] px-3 py-2 text-ink outline-none">
                <span className="font-medium text-attn">Not yet.</span> {why ?? "Have another look, or take a hint."}
              </p>
            )}
            {!finished && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button type="submit" className={btn.primary} disabled={!selected || busy}>
                  Check answer
                </button>
              </div>
            )}
            {finished && result && <Outcome result={result} onNext={() => learnerId && load(learnerId)} busy={busy} skillId={item.skill_id} conceptId={item.concept_id} innerRef={resultRef} />}
            {error && <p role="alert" className="text-attn">{error}</p>}
          </div>
        </form>

        <aside className="space-y-4">
          <HelpLadder opened={item.help_rung} rungs={item.help} onOpen={openHelp} busy={busy} finished={finished} />
          {concept && <PlantCard concept={concept} now={now} waterKey={waterKey} pulseKey={pulseKey} />}
        </aside>
      </div>
    </Shell>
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
  result: ApiAnswer;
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
        <Link className={btn.quiet} href="/">View orchard</Link>
      </div>
    </div>
  );
}
