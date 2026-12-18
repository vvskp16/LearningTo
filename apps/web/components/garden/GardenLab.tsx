"use client";

import { useMemo, useRef, useState } from "react";
import { Plant } from "@/components/plant/Plant";
import { RecallGauge, RootsGauge } from "@/components/garden/Gauges";
import {
  derivePlant,
  GROWTH_STAGES,
  HEALTH_LABEL,
  HEALTH_MEANING,
  MIN_CHECK_GAP_DAYS,
  nextGrowthStep,
  type Attempt,
  type AttemptKind,
  type Outcome,
} from "@/lib/plant/lifecycle";
import { DAY_MS } from "@/lib/plant/recall";
import { STAGE_EARNED_BY, stageName } from "@/lib/plant/stage-words";
import { btn } from "@/lib/ui";

const START = Date.UTC(2026, 0, 5, 9);
const STEP = 3 * 60_000;

interface LogEntry {
  id: number;
  day: number;
  text: string;
}

const ACTION_WORDS: Record<`${AttemptKind}:${Outcome}`, string> = {
  "practice:not-yet": "Tried it, not yet",
  "practice:with-help": "Solved it with help",
  "practice:alone": "Solved a similar one alone",
  "check:alone": "Check: recalled it alone",
  "check:not-yet": "Check: not yet",
  "check:with-help": "Check with help (not possible)",
};

export function GardenLab({ name = "Ledger lines" }: { name?: string }) {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [now, setNow] = useState(START);
  const [waterKey, setWaterKey] = useState(0);
  const [pulseKey, setPulseKey] = useState(0);
  const [log, setLog] = useState<LogEntry[]>([]);
  const logId = useRef(0);

  const state = useMemo(() => derivePlant({ plantedAt: START, attempts }, now), [attempts, now]);
  const day = Math.floor((now - START) / DAY_MS);
  const firstSolve = attempts.find((a) => a.outcome !== "not-yet");
  // A check only counts a day after the last exposure, so it opens then.
  const lastAttempt = attempts.at(-1);
  const checkOpensAt = firstSolve && lastAttempt ? lastAttempt.at + MIN_CHECK_GAP_DAYS * DAY_MS : null;
  const canCheck = checkOpensAt !== null && now >= checkOpensAt;
  const dueInDays = state.dueAt === null ? null : (state.dueAt - now) / DAY_MS;

  const note = (text: string, d = day) => {
    const id = ++logId.current;
    setLog((l) => [{ id, day: d, text }, ...l].slice(0, 8));
  };

  function attempt(kind: AttemptKind, outcome: Outcome) {
    const t = now + STEP;
    setAttempts((a) => [...a, { at: t, kind, outcome }]);
    setNow(t);
    if (kind === "practice") setWaterKey((k) => k + 1);
    if (outcome === "alone") setPulseKey((k) => k + 1);
    note(ACTION_WORDS[`${kind}:${outcome}`]);
  }

  function wait(days: number, words: string) {
    setNow((t) => t + days * DAY_MS);
    note(words, day + days);
  }

  function reset() {
    setAttempts([]);
    setNow(START);
    setLog([]);
    setWaterKey(0);
    setPulseKey(0);
  }

  const next = nextGrowthStep(state);

  return (
    // Explicit tracks at every width: an implicit `auto` column would grow to the 400 px plant and overflow a phone.
    <div className="card-flush grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      {/* the plant: rounded itself, so the panel needs no overflow-hidden that would hide anything too wide */}
      <div className="relative flex min-h-96 items-center justify-center world-stage rounded-t-(--card-radius) px-(--card-pad) pb-6 pt-14 md:rounded-l-(--card-radius) md:rounded-tr-none">
        <div className="absolute left-5 top-4 flex items-baseline gap-2">
          <span className="font-display text-2xl font-semibold tabular-nums text-ink">Day {day}</span>
          <span className="text-sm text-ink-3">{name}</span>
        </div>
        <Plant state={state} name={name} size={320} waterKey={waterKey} pulseKey={pulseKey} framed={false} className="h-auto w-full max-w-80" />
        <p className="sr-only" aria-live="polite">
          {`${stageName(state.stage)}, ${HEALTH_LABEL[state.health].toLowerCase()}.`}
        </p>
      </div>

      {/* what it means and what you can do */}
      <div className="flex min-w-0 flex-col border-t border-rule md:border-l md:border-t-0 lg:grid lg:grid-cols-2">
        <section className="space-y-3 border-b border-rule px-5 py-4 lg:border-b-0 lg:border-r" aria-label="Plant state">
          <div>
            <ol className="mb-2 flex gap-1" aria-label={`Growth stage ${state.stageIndex + 1} of ${GROWTH_STAGES.length}`}>
              {GROWTH_STAGES.map((g, i) => (
                <li
                  key={g}
                  className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= state.stageIndex ? "bg-grow" : "bg-rule"}`}
                />
              ))}
            </ol>
            <h3 className="font-display text-xl font-bold">{stageName(state.stage)}</h3>
            <p className="text-sm text-ink-2">{STAGE_EARNED_BY[state.stage]}.</p>
            {next && <p className="mt-1 text-sm text-ink-3">{next}</p>}
          </div>
          <div className="rounded-md bg-sunk px-3 py-2">
            <p className="font-medium">{HEALTH_LABEL[state.health]}</p>
            <p className="text-sm text-ink-2">{state.recall === null ? "Nothing to fade until you first solve it." : HEALTH_MEANING[state.health]}</p>
          </div>
          <RecallGauge recall={state.recall} />
          <RootsGauge stabilityDays={state.stabilityDays} />
          <p className="text-sm text-ink-3">
            {dueInDays === null
              ? "No check scheduled yet."
              : dueInDays <= 0
                ? "A check is due now."
                : `Next check in about ${Math.ceil(dueInDays)} ${Math.ceil(dueInDays) === 1 ? "day" : "days"}.`}
          </p>
        </section>

        <section className="space-y-4 px-5 py-4" aria-label="Actions">
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-ink-2">Practise (waters the soil)</legend>
            <div className="flex flex-wrap gap-2">
              <Btn onClick={() => attempt("practice", "not-yet")}>Try it</Btn>
              <Btn onClick={() => attempt("practice", "with-help")}>Solve with help</Btn>
              <Btn onClick={() => attempt("practice", "alone")}>Solve alone</Btn>
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-ink-2">Check: an unseen problem, no help</legend>
            <div className="flex flex-wrap gap-2">
              <Btn primary disabled={!canCheck} onClick={() => attempt("check", "alone")}>
                Recalled it
              </Btn>
              <Btn disabled={!canCheck} onClick={() => attempt("check", "not-yet")}>
                Not yet
              </Btn>
            </div>
            {!canCheck && (
              <p className="mt-2 text-sm text-ink-3">
                {firstSolve ? "Checks open a day after you last practise it." : "Solve it once first, with or without help."}
              </p>
            )}
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-ink-2">Let time pass</legend>
            <div className="flex flex-wrap gap-2">
              <Btn onClick={() => wait(1, "A day passed")}>A day</Btn>
              <Btn onClick={() => wait(7, "A week passed")}>A week</Btn>
              <Btn onClick={() => wait(30, "A month passed")}>A month</Btn>
              <Btn onClick={() => wait(120, "A season passed")}>A season</Btn>
            </div>
          </fieldset>
        </section>

        <section className="mt-auto border-t border-rule px-5 py-3 lg:col-span-2" aria-label="What happened">
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <h3 className="text-sm font-medium text-ink-2">What happened</h3>
            {/* 44 px tall so it is an easy tap on phones; still a quiet text action. */}
            <button
              type="button"
              onClick={reset}
              className="-mr-2 inline-flex min-h-11 items-center rounded px-2 text-sm font-medium text-link underline-offset-4 hover:underline"
            >
              Start over
            </button>
          </div>
          {log.length === 0 ? (
            <p className="mt-1 text-sm text-ink-3">The seed is planted. Try it to make it sprout.</p>
          ) : (
            <ul className="mt-1 space-y-0.5 text-sm">
              {log.map((e) => (
                <li key={e.id} className="grid grid-cols-[4.5rem_1fr] gap-2">
                  <span className="tabular-nums text-ink-3">Day {e.day}</span>
                  <span className="text-ink-2">{e.text}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Btn({
  children,
  onClick,
  primary = false,
  disabled = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      // The app's shared buttons: 44 px tall, sans text. A primary that can't be used yet is recessed, not faded saffron.
      className={`${primary ? btn.primary : btn.secondary} transition-colors`}
    >
      {children}
    </button>
  );
}
