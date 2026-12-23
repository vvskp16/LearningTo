"use client";
import type { CoachTurn } from "@/lib/api/coach";
import { opensWhen } from "@/lib/home/today";
import { Figure } from "./Figure";

type Task = Extract<CoachTurn, { kind: "task" }>;

/**
 * The conversation so far, along a stem. The stem carries one mark per finished problem: a pair of leaves for one
 * solved alone, a single leaf for one solved with help, a bud for one not there yet, a flower for a check that held.
 * Each mark's meaning is also in the words beside it.
 */
export function Thread({ turns, now, pending, newFrom, elsewhere }: {
  turns: CoachTurn[];
  now: number;
  pending: string | null;
  newFrom: number;
  /** Turns shown somewhere else on the page (the help for the open problem, beside it on wide screens). */
  elsewhere?: ReadonlySet<number>;
}) {
  // Everything before the last finished problem folds to one line, so the problem in hand, its help and the reply
  // to the last answer are all that is open (UX pass 2026-12-22: earlier turns fold; the problem stays in view).
  const cut = turns.findLastIndex((turn) => turn.kind === "task");
  const earlier = cut > 0 ? turns.slice(0, cut) : [];
  const shown = (cut > 0 ? turns.slice(cut) : turns).filter((turn) => !elsewhere?.has(turn.id));
  // AI wording is explained once, on the first AI line in view; later lines carry a small tag (review M3, 2026-12-23).
  // In view means the open part: a caption folded under "Show earlier" is a caption nobody reads (review N10).
  const isAi = (turn: CoachTurn) => turn.kind === "text" && turn.role === "coach" && turn.source === "model";
  const firstAi = (shown.find(isAi) ?? turns.find(isAi))?.id;
  const row = (turn: CoachTurn) => (
    <div key={turn.id} id={`turn-${turn.id}`} tabIndex={-1} data-new={turn.id >= newFrom || undefined} className="outline-none">
      <Turn turn={turn} now={now} aiNote={turn.id === firstAi} />
    </div>
  );
  return (
    <div role="log" aria-label="Conversation" className="coach-thread">
      {earlier.length > 0 && (
        <details className="coach-earlier group">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-ui text-ink-2 [&::-webkit-details-marker]:hidden">
            <span className="text-link underline-offset-4 group-hover:underline">
              <span className="group-open:hidden">Show earlier</span><span className="hidden group-open:inline">Hide earlier</span>
            </span>
            <span>{earlier.length === 1 ? "1 message" : `${earlier.length} messages`}</span>
          </summary>
          <div className="coach-thread pt-2">{earlier.map(row)}</div>
        </details>
      )}
      {shown.map(row)}
      {pending !== null && (
        <>
          <Said text={pending} />
          <p className="text-ui text-ink-3">Reading that…</p>
        </>
      )}
    </div>
  );
}

export function Turn({ turn, now, narrow = false, aiNote = true }: { turn: CoachTurn; now: number; narrow?: boolean; aiNote?: boolean }) {
  if (turn.kind === "text" && turn.role === "learner") return <Said text={turn.text} />;
  if (turn.kind === "text") {
    return (
      <div className="max-w-2xl">
        <p className="text-lg leading-relaxed text-ink">
          {turn.text}
          {turn.source === "model" && !aiNote && <span className="coach-ai-tag" title="Written by AI. It can be wrong."><span aria-hidden="true">AI</span><span className="sr-only">Written by AI</span></span>}
        </p>
        {turn.source === "model" && aiNote && <p className="mt-1 text-caption text-ink-3">Written by AI. It can be wrong.</p>}
      </div>
    );
  }
  if (turn.kind === "hint") {
    return (
      <section aria-label="Help" className="max-w-2xl rounded-lg bg-help-bg px-4 py-3">
        <p className="font-semibold text-help">{turn.title}</p>
        <ul className="mt-1 space-y-1 text-ink">
          {turn.steps.map((step) => <li key={step}>{step}</li>)}
        </ul>
      </section>
    );
  }
  if (turn.kind === "example") {
    return (
      <section aria-label="Worked example" className={`grid max-w-2xl gap-x-8 gap-y-3 rounded-lg bg-help-bg px-4 py-4 ${narrow ? "" : "sm:grid-cols-[auto_minmax(0,1fr)] sm:px-5"}`}>
        <div className={narrow ? "" : "sm:w-56"}>
          <p className="font-semibold text-help">Worked example</p>
          <p className="mt-1 text-ink">{turn.prompt}</p>
          <div className="mt-2"><Figure kind={turn.figure_kind} figure={turn.figure} /></div>
        </div>
        <div>
          {/* No idea when the key idea already shows for this problem, so it isn't said twice. */}
          {turn.idea && <p className="font-semibold text-ink">{turn.idea.title}</p>}
          <Steps steps={[...(turn.idea?.steps ?? []), ...turn.steps]} />
          {/* Say the answer once: when the last step already ends on it, a separate line only repeats it. */}
          {!endsOn(turn.steps.at(-1), turn.answer) && <p className="mt-3 text-ink">Answer: <strong className="font-semibold">{turn.answer}</strong></p>}
        </div>
      </section>
    );
  }
  return <Receipt task={turn} now={now} />;
}

function Said({ text }: { text: string }) {
  return (
    <p className="coach-said ml-auto w-fit wrap-anywhere rounded-2xl rounded-br-sm bg-grow-bg px-4 py-2 text-lg text-ink">
      <span className="sr-only">You said: </span>{text}
    </p>
  );
}

function Steps({ steps }: { steps: string[] }) {
  return <ul className="mt-1 space-y-1 text-ink-2">{steps.map((step) => <li key={step}>{step}</li>)}</ul>;
}

/** A finished problem, folded to one line. Opening it shows the picture and how it works. */
function Receipt({ task, now }: { task: Task; now: number }) {
  const missed = task.outcome === "not-yet";
  const checkMiss = task.purpose === "check" && !task.correct;
  const opens = task.next_due_at ? opensWhen(Date.parse(task.next_due_at), now) : null;
  return (
    <div className="relative max-w-2xl">
      <Mark task={task} />
      <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-0.5 rounded-lg py-1 [&::-webkit-details-marker]:hidden">
          <span className="text-lg font-semibold text-ink">{checkMiss ? `The answer was ${task.answer}` : task.answer}</span>
          <span className={`font-medium ${missed ? "text-attn" : "text-grow"}`}>{verdict(task)}</span>
          <span className="text-ui text-link underline-offset-4 group-hover:underline"><span className="group-open:hidden">See how</span><span className="hidden group-open:inline">Hide</span></span>
        </summary>
        <div className="pb-1 text-ink-2">
          <p>{task.prompt}</p>
          {checkMiss && <p className="text-ink">{task.picked ? `You answered ${task.picked}.` : "You said you didn't know yet."}</p>}
          <Figure kind={task.figure_kind} figure={task.figure} />
          {missed && task.why && <p className="mb-1 text-ink">{task.why}</p>}
          <Steps steps={task.steps} />
          {/* When it comes back, and why a seen problem doesn't count, sit with the working, not in the talk. */}
          {opens && <p className="mt-1 text-ui text-ink-3">Next check opens {opens}.</p>}
          {task.purpose === "check" && task.correct && task.fresh === false && (
            <p className="mt-1 text-ui text-ink-3">You had seen this problem before, so it doesn&apos;t count towards growth.</p>
          )}
        </div>
      </details>
    </div>
  );
}

function verdict(task: Task): string {
  if (task.purpose === "check") {
    if (!task.correct) return "Not this time";
    const days = Math.floor(task.gap_days ?? 0);
    return days > 1 ? `Recalled after ${days} days` : "Recalled after a day";
  }
  if (task.outcome === "alone") return "Solved on your own";
  if (task.outcome === "not-yet") return "Found by ruling out";
  if (task.hints >= 3) return "Worked through with the answer shown";
  return task.hints > 0 ? "Solved with help" : "Solved on a later try";
}

function Mark({ task }: { task: Task }) {
  const kind = task.outcome === "not-yet" ? "bud" : task.purpose === "check" ? "flower" : task.outcome === "alone" ? "pair" : "leaf";
  return (
    <svg viewBox="-16 -16 32 32" width={32} height={32} aria-hidden="true" className="coach-mark" data-mark={kind}>
      {kind === "pair" && <><path className="leaf" d="M0 4C-2-6-8-10-15-9-14-1-8 5 0 4Z" /><path className="leaf" d="M0 1C2-8 8-12 15-11 14-3 8 2 0 1Z" /></>}
      {kind === "leaf" && <path className="leaf leaf-open" d="M0 3C2-6 8-10 14.5-9 13.5-1 8 4 0 3Z" />}
      {kind === "bud" && <circle className="bud" r="4" />}
      {kind === "flower" && <>{[0, 72, 144, 216, 288].map((turn) => <ellipse key={turn} className="petal" cx="0" cy="-6.5" rx="4" ry="5.5" transform={`rotate(${turn})`} />)}<circle className="heart" r="3" /></>}
    </svg>
  );
}

/** Whether a step's last word is the answer ("… = 75." for 75), so the example need not state it again. */
export function endsOn(step: string | undefined, answer: string): boolean {
  if (!step) return false;
  const last = step.trim().replace(/[.!]$/, "").split(/\s+/).at(-1);
  return last === answer;
}
