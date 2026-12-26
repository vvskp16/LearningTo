"use client";
/**
 * The quick tour (/how): three presses on a sample plant show what the app does with what you learn. It runs
 * wholly in the browser, on the app's own recall model, and reads or changes nothing of the learner's.
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Plant } from "@/components/plant/Plant";
import { derivePlant, type Attempt } from "@/lib/plant/lifecycle";
import { DAY_MS } from "@/lib/plant/recall";
import { btn } from "@/lib/ui";
import { markTourSeen } from "./TourHint";

const T0 = Date.UTC(2026, 0, 5, 9);
const LATER = T0 + 7 * DAY_MS;
const HOUR = DAY_MS / 24;
const SOLVED: Attempt = { at: T0, kind: "practice", outcome: "alone" };
const CHECKED: Attempt = { at: LATER, kind: "check", outcome: "alone" };

const plantAt = (attempts: Attempt[], now: number) => derivePlant({ plantedAt: T0, attempts }, now);
const inDays = (dueAt: number | null, now: number) => Math.max(1, Math.round(((dueAt ?? now) - now) / DAY_MS));

const first = plantAt([SOLVED], T0 + HOUR);
const second = plantAt([SOLVED, CHECKED], LATER + HOUR);
const STEPS = [
  { day: "Today", state: plantAt([], T0), line: "We bring each skill back before you forget it. Solve one to plant it.", ask: { q: "7 + 8", choices: [13, 15, 16], right: 15 } },
  { day: "Today", state: first, line: `Planted. It comes back for a check in ${inDays(first.dueAt, T0 + HOUR)} days.` },
  { day: "A week later", state: plantAt([SOLVED], LATER), line: "It's wilting, so we ask again. One check revives it.", ask: { q: "6 + 8", choices: [14, 15, 16], right: 14 } },
  { day: "A week later", state: second, line: `Remembered. It grew, and the next check can wait ${inDays(second.dueAt, LATER + HOUR)} days.` },
] as const;

export function QuickTour() {
  const [step, setStep] = useState(0);
  const [wrong, setWrong] = useState(0); // counted, so a second miss is read out again
  const line = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(markTourSeen, []);
  // Each new step is read out and takes focus, so a keyboard learner carries on from it.
  useEffect(() => {
    if (moved.current) line.current?.focus({ preventScroll: true });
  }, [step]);
  const go = (next: number) => {
    moved.current = true;
    setWrong(0);
    setStep(next);
  };
  const now = STEPS[step];

  return (
    <main className="page page-main">
      <div className="card mx-auto grid max-w-md justify-items-center gap-3 text-center">
        <h1 className="font-display text-xl font-semibold">Quick tour</h1>
        <p className="text-caption text-ink-3">A sample plant, not yours · {now.day}</p>
        <Plant state={now.state} name="Sample plant" seed="tour" size={140} />
        <h2 key={step} ref={line} tabIndex={-1} className="reveal font-medium">{now.line}</h2>
        {"ask" in now ? (
          <div className="grid justify-items-center gap-2">
            <p className="font-display text-2xl">{now.ask.q} = ?</p>
            <div role="group" aria-label={`Answer to ${now.ask.q}`} className="flex gap-2">
              {now.ask.choices.map((c) => (
                <button
                  key={`${step}-${c}`}
                  type="button"
                  className={btn.secondary + " min-h-11 min-w-16"}
                  // A double-click is one press: its second half must not land on the next step.
                  onClick={(e) => e.detail < 2 && (c === now.ask.right ? go(step + 1) : setWrong((n) => n + 1))}
                >
                  {c}
                </button>
              ))}
            </div>
            <p role="status" className="min-h-6 text-ink-2">{wrong > 0 && <span key={wrong}>Not quite. Try another.</span>}</p>
          </div>
        ) : step === 1 ? (
          <button type="button" className={btn.primary + " min-h-11"} onClick={(e) => e.detail < 2 && go(2)}>
            Skip a week
          </button>
        ) : (
          <button type="button" className={btn.quiet + " min-h-11"} onClick={(e) => e.detail < 2 && go(0)}>
            See it again
          </button>
        )}
        <Link href="/learn" className={(step === 3 ? btn.primary : btn.quiet) + " min-h-11"} onClick={(e) => e.detail > 1 && e.preventDefault()}>
          Start learning
        </Link>
      </div>
    </main>
  );
}
