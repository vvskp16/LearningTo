"use client";
/**
 * A recall nudge: Recall, Pause or Remove, never forced (design-system "Nudge, never force", 2026-12-22).
 * It names the learner's last slip, which the check it opens aims at ("Recall targets the misconception").
 * The rule that corrects the slip is not shown here: a check is unaided, and the answer screen explains it.
 */
import Link from "next/link";
import { useRef, useState } from "react";
import { api, ApiError } from "@/lib/api/client";
import type { ApiConcept, ApiPlot, NudgeAction } from "@/lib/api/types";
import { shortDate } from "@/lib/home/today";
import { btn } from "@/lib/ui";

export type NudgeDone = { plot: ApiPlot; action: NudgeAction; concept: ApiConcept; message: string };

/** "Last time you counted the lines and spaces from the top." */
export const slipLine = (c: ApiConcept) => (c.slip ? `Last time you ${c.slip.did}.` : null);

/** What happened, for the status line after a choice: "Note values is paused until Tue 29 Dec." */
export function nudgeMessage(action: NudgeAction, concept: ApiConcept | undefined, title: string): string {
  if (action === "pause" && concept?.paused_until) return `${title} is paused until ${shortDate(Date.parse(concept.paused_until))}.`;
  if (action === "remove") return `${title} is out of recall. Your progress is kept.`;
  return `${title} is back in recall.`;
}

export function RecallNudge({
  concept,
  learnerId,
  primary,
  onDone,
  headingLevel = 3,
}: {
  concept: ApiConcept;
  learnerId: string;
  /** Whether Recall may take the screen's one primary look. */
  primary: boolean;
  onDone: (done: NudgeDone) => void;
  headingLevel?: 2 | 3;
}) {
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const warningRef = useRef<HTMLParagraphElement>(null);
  const removeRef = useRef<HTMLButtonElement>(null);
  const slip = slipLine(concept);
  const H = headingLevel === 2 ? "h2" : "h3";
  const id = `nudge-${concept.id}`;

  async function answer(action: NudgeAction, confirm = false) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const plot = await api.nudge(learnerId, concept.id, action, confirm);
      const after = plot.concepts.find((c) => c.id === concept.id);
      setWarning(null);
      onDone({ plot, action, concept: after ?? concept, message: nudgeMessage(action, after, concept.title) });
    } catch (e) {
      if (e instanceof ApiError && e.code === "confirm-remove") {
        setWarning(e.message);
        requestAnimationFrame(() => warningRef.current?.focus());
      } else {
        setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div role="group" aria-labelledby={`${id}-h`} className="recall-nudge">
      <H id={`${id}-h`} className="font-semibold leading-snug">{concept.title}</H>
      {slip && <p className="mt-0.5 text-sm text-ink-2">{slip} This recall asks about it.</p>}
      {warning ? (
        <div className="mt-2 rounded-md border border-attn/40 bg-sunk p-3">
          <p ref={warningRef} tabIndex={-1} className="text-sm text-ink outline-none">{warning}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
            <button type="button" className={`${btn.secondary} min-h-11`} disabled={busy} onClick={() => void answer("remove", true)}>
              Remove anyway
            </button>
            <button
              type="button"
              className={`${btn.quiet} min-h-11`}
              onClick={() => {
                setWarning(null);
                requestAnimationFrame(() => removeRef.current?.focus());
              }}
            >
              Keep it
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          <Link href={`/check?concept=${concept.id}`} className={`${primary ? btn.primary : btn.secondary} min-h-11`}>
            Recall<span className="sr-only"> {concept.title}</span>
          </Link>
          <button type="button" className={`${btn.quiet} min-h-11`} disabled={busy} onClick={() => void answer("pause")}>
            Pause<span className="sr-only"> {concept.title}</span> a week
          </button>
          <button ref={removeRef} type="button" className={`${btn.quiet} min-h-11`} disabled={busy} onClick={() => void answer("remove")}>
            Remove<span className="sr-only"> {concept.title} from recall</span>
          </button>
        </div>
      )}
      {error && <p role="alert" className="mt-1 text-sm text-attn">{error}</p>}
    </div>
  );
}

/** Bring a paused or removed concept back into recall. */
export function ResumeRecall({
  concept,
  learnerId,
  onDone,
}: {
  concept: ApiConcept;
  learnerId: string;
  onDone: (done: NudgeDone) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const line = concept.removed
    ? "Out of recall: no checks will ask about this. Your progress is kept."
    : concept.paused_until
      ? `Recall paused until ${shortDate(Date.parse(concept.paused_until))}.`
      : null;
  if (!line) return null;
  return (
    <div className="text-sm text-ink-2">
      <p>
        {line}{" "}
        <button
          type="button"
          className={btn.quiet}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              const plot = await api.nudge(learnerId, concept.id, "resume");
              const after = plot.concepts.find((c) => c.id === concept.id) ?? concept;
              onDone({ plot, action: "resume", concept: after, message: nudgeMessage("resume", after, concept.title) });
            } catch (e) {
              setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
            } finally {
              setBusy(false);
            }
          }}
        >
          Bring it back
        </button>
      </p>
      {error && <p role="alert" className="mt-1 text-attn">{error}</p>}
    </div>
  );
}

/**
 * Home's list of concepts ready for recall, each a nudge. "Start N checks" on the Today card keeps the
 * page's one primary action, so every Recall here is secondary.
 */
export function ReadyForRecall({
  concepts,
  learnerId,
  onDone,
}: {
  concepts: ApiConcept[];
  learnerId: string;
  onDone: (done: NudgeDone) => void;
}) {
  const [said, setSaid] = useState<string | null>(null);
  if (concepts.length === 0 && !said) return null;
  return (
    <section aria-labelledby="ready-recall-h" className="card">
      <h2 id="ready-recall-h" className="font-display text-lg font-bold">Ready for recall</h2>
      <p className="mt-1 text-sm text-ink-2">Recall each one now, pause it for a week, or take it out of recall.</p>
      {concepts.length > 0 && (
        <ul className="mt-2 divide-y divide-rule">
          {concepts.map((c) => (
            <li key={c.id} className="py-3 first:pt-1 last:pb-0">
              <RecallNudge
                concept={c}
                learnerId={learnerId}
                primary={false}
                onDone={(done) => {
                  setSaid(done.message);
                  onDone(done);
                }}
              />
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="mt-2 text-sm text-ink-2 empty:hidden">{said}</p>
    </section>
  );
}
