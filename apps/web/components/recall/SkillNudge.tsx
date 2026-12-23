"use client";
/**
 * The recall nudge for a whole skill (design-system "Calm check list", 2026-12-23): pause it for a week or
 * a month, take it out of recall, or bring it back. A learner with many skills drops some, so a skill they
 * have left asks once, as one row, instead of check by check, and never forces.
 */
import Link from "next/link";
import { useRef, useState } from "react";
import { PauseChoice } from "@/components/recall/PauseChoice";
import { api, ApiError } from "@/lib/api/client";
import type { ApiPlot, NudgeAction, PauseLength } from "@/lib/api/types";
import { skillMessage } from "@/lib/home/calm";
import { shortDate } from "@/lib/home/today";
import { btn } from "@/lib/ui";

export type SkillDone = { plot: ApiPlot; action: NudgeAction; message: string };

/** The warning before removing a skill some of which has held fewer than two checks (the API asks the same). */
export const SKILL_REMOVE_WARNING =
  "Some of this skill hasn't been recalled after a break more than once. People who drop a skill this early tend to remember it less well later. Remove it anyway?";

/**
 * Pause or Remove for one skill, with the length choice and the remove warning in place. `recall` adds a
 * Recall link first (the away row on Home); on the skill page the skill's own checks already sit above.
 */
export function SkillChoices({
  skillId,
  title,
  learnerId,
  removeNeedsConfirm,
  recall,
  onDone,
}: {
  skillId: string;
  title: string;
  learnerId: string;
  removeNeedsConfirm: boolean;
  recall?: { conceptId: string; conceptTitle: string };
  onDone: (done: SkillDone) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [pausing, setPausing] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const warningRef = useRef<HTMLParagraphElement>(null);
  const removeRef = useRef<HTMLButtonElement>(null);
  const pauseRef = useRef<HTMLButtonElement>(null);

  async function answer(action: NudgeAction, confirm = false, length: PauseLength = "week") {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const plot = await api.skillNudge(learnerId, skillId, action, confirm, length);
      setWarning(null);
      setPausing(false);
      onDone({ plot, action, message: skillMessage(action, plot) });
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

  function askRemove() {
    if (removeNeedsConfirm) {
      setWarning(SKILL_REMOVE_WARNING);
      requestAnimationFrame(() => warningRef.current?.focus());
    } else void answer("remove");
  }

  return (
    <div>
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
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          {recall && (
            <Link href={`/check?concept=${recall.conceptId}`} className={`${btn.quiet} min-h-11`}>
              Recall<span className="sr-only"> {recall.conceptTitle} from {title}</span>
            </Link>
          )}
          {pausing ? (
            <PauseChoice
              name={title}
              busy={busy}
              onPick={(length) => void answer("pause", false, length)}
              onCancel={() => {
                setPausing(false);
                requestAnimationFrame(() => pauseRef.current?.focus());
              }}
            />
          ) : (
            <>
              <button ref={pauseRef} type="button" className={`${btn.quiet} min-h-11`} disabled={busy} onClick={() => setPausing(true)}>
                {recall ? "Pause" : "Pause skill"}
                <span className="sr-only"> {title}</span>
              </button>
              <button ref={removeRef} type="button" className={`${btn.quiet} min-h-11`} disabled={busy} onClick={askRemove}>
                {recall ? "Remove" : "Remove skill"}
                <span className="sr-only"> {title} from recall</span>
              </button>
            </>
          )}
        </div>
      )}
      {error && <p role="alert" className="mt-1 text-sm text-attn">{error}</p>}
    </div>
  );
}

/** A paused or removed skill says so, with Bring it back. Nothing when the skill is in recall. */
export function SkillResting({
  plot,
  learnerId,
  onDone,
}: {
  plot: ApiPlot;
  learnerId: string;
  onDone: (done: SkillDone) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const line = plot.removed
    ? "This skill is out of recall: no checks will ask about it. Your progress is kept."
    : plot.paused_until
      ? `This skill is paused until ${shortDate(Date.parse(plot.paused_until))}: no checks will ask about it.`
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
            if (busy) return;
            setBusy(true);
            setError(null);
            try {
              const after = await api.skillNudge(learnerId, plot.skill.id, "resume");
              onDone({ plot: after, action: "resume", message: skillMessage("resume", after) });
            } catch (e) {
              setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
            } finally {
              setBusy(false);
            }
          }}
        >
          Bring it back<span className="sr-only"> {plot.skill.title}</span>
        </button>
      </p>
      {error && <p role="alert" className="mt-1 text-attn">{error}</p>}
    </div>
  );
}
