"use client";
/**
 * A recall nudge: Recall, Pause or Remove, never forced (design-system "Nudge, never force", 2026-12-22).
 * It names the learner's last slip, which the check it opens aims at ("Recall targets the misconception").
 * The rule that corrects the slip is not shown here: a check is unaided, and the answer screen explains it.
 */
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { api, ApiError } from "@/lib/api/client";
import type { ApiConcept, ApiPlot, NudgeAction } from "@/lib/api/types";
import { shortDate } from "@/lib/home/today";
import { btn } from "@/lib/ui";

export type NudgeDone = { plot: ApiPlot; action: NudgeAction; concept: ApiConcept; message: string };

/** "Last time you counted the lines and spaces from the top." */
export const slipLine = (c: ApiConcept) => (c.slip ? `Last time you ${c.slip.did}.` : null);

/** The warning before removing a concept held fewer than two checks (the API asks the same). */
export function removeWarning(c: ApiConcept): string {
  const soFar = (c.memory?.checks ?? 0) === 1 ? "You've recalled this once." : "You haven't recalled this after a break yet.";
  return `${soFar} People who drop a concept this early tend to remember it less well later. Remove it anyway?`;
}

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
  icon,
}: {
  concept: ApiConcept;
  learnerId: string;
  /** Whether Recall may take the screen's one primary look. */
  primary: boolean;
  onDone: (done: NudgeDone) => void;
  headingLevel?: 2 | 3;
  /** A plant or stage icon shown beside the name, so the row carries the concept's state. */
  icon?: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const warningRef = useRef<HTMLParagraphElement>(null);
  const removeRef = useRef<HTMLButtonElement>(null);
  const slip = slipLine(concept);
  const H = headingLevel === 2 ? "h2" : "h3";
  const id = `nudge-${concept.id}`;

  function askRemove() {
    // The client knows when Remove needs a yes, so the warning shows without a refused request; the API
    // still refuses an unconfirmed remove.
    if (concept.remove_needs_confirm) {
      setWarning(removeWarning(concept));
      requestAnimationFrame(() => warningRef.current?.focus());
    } else void answer("remove");
  }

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
      <div className="flex items-start gap-2.5">
        {icon && <span className="mt-0.5 shrink-0" aria-hidden="true">{icon}</span>}
        <div className="min-w-0">
          <H id={`${id}-h`} className="font-semibold leading-snug">{concept.title}</H>
          {slip && <p className="mt-0.5 text-sm text-ink-2">{slip} This recall asks about it.</p>}
        </div>
      </div>
      {warning ? (
        <div className="reveal mt-2 rounded-md bg-sunk p-3">
          <p ref={warningRef} tabIndex={-1} className="text-sm text-ink outline-none">{warning}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
            <button
              type="button"
              className={`${btn.secondary} min-h-11`}
              onClick={() => {
                setWarning(null);
                requestAnimationFrame(() => removeRef.current?.focus());
              }}
            >
              Keep it
            </button>
            <button type="button" className={`${btn.quiet} min-h-11`} disabled={busy} onClick={() => void answer("remove", true)}>
              Remove anyway
            </button>
          </div>
        </div>
      ) : (
        <div className={`mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 ${icon ? "pl-[calc(1.25rem+0.625rem)]" : ""}`}>
          <Link href={`/check?concept=${concept.id}`} className={`${primary ? btn.primary : btn.quiet} min-h-11`}>
            Recall<span className="sr-only"> {concept.title}</span>
          </Link>
          <button type="button" className={`${btn.quiet} min-h-11`} disabled={busy} onClick={() => void answer("pause")}>
            Pause<span className="sr-only"> {concept.title}</span> a week
          </button>
          <button ref={removeRef} type="button" className={`${btn.quiet} min-h-11`} disabled={busy} onClick={askRemove}>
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
 * Today's checks, each a nudge: a row per concept ready for recall with its plant, its last slip and Recall,
 * Pause a week or Remove. It sits inside the Today card, under "Start N checks", which stays the page's one
 * primary action. After a choice, a status line says what changed, with Undo.
 */
export function RecallList({
  concepts,
  learnerId,
  icon,
  onChanged,
}: {
  concepts: ApiConcept[];
  learnerId: string;
  icon: (c: ApiConcept) => ReactNode;
  onChanged: () => Promise<void> | void;
}) {
  const [said, setSaid] = useState<{ message: string; conceptId: string; undo: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  if (concepts.length === 0 && !said) return null;
  return (
    <div className="mt-4 border-t border-rule pt-3">
      {concepts.length > 0 && (
        <>
          <p className="text-sm text-ink-2">Or choose for each one:</p>
          <ul className="mt-1 divide-y divide-rule">
            {concepts.map((c) => (
              <li key={c.id} className="py-2.5">
                <RecallNudge
                  concept={c}
                  learnerId={learnerId}
                  primary={false}
                  icon={icon(c)}
                  onDone={(done) => {
                    setSaid({ message: done.message, conceptId: c.id, undo: done.action !== "resume" });
                    void onChanged();
                  }}
                />
              </li>
            ))}
          </ul>
        </>
      )}
      <p role="status" className="mt-1 text-sm text-ink-2 empty:hidden">
        {said && (
          <>
            {said.message}{" "}
            {said.undo && (
              <button
                type="button"
                className={btn.quiet}
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await api.nudge(learnerId, said.conceptId, "resume");
                    setSaid(null);
                    await onChanged();
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Undo
              </button>
            )}
          </>
        )}
      </p>
    </div>
  );
}
