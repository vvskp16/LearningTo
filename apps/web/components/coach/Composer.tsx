"use client";
import type { ReactNode, RefObject } from "react";
import type { CoachMove } from "@/lib/api/coach";
import { btn } from "@/lib/ui";

const LIMIT = 500;

/** What the learner can do next, and a place to say anything else. It stays at the foot of the screen. */
export function Composer({ notice, support, moves, solving, busy, draft, inputRef, onDraft, onSay, onMove }: {
  /** A failure, kept in view here because the thread may be scrolled anywhere. */
  notice: ReactNode;
  /** The help setting on narrow screens, where there is no room beside the conversation. */
  support: ReactNode;
  moves: CoachMove[];
  solving: boolean;
  busy: boolean;
  draft: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onDraft: (text: string) => void;
  onSay: (text: string) => void;
  onMove: (move: CoachMove) => void;
}) {
  const text = draft.trim();
  return (
    <div className="coach-dock">
      {notice}
      {support}
      {/* Choices that open a sitting explain themselves; next steps mid-way are short and sit in a row. */}
      {moves.length > 0 && (
        <div className={moves.some((move) => move.detail) ? "coach-starts" : "flex flex-wrap gap-2"}>
          {moves.map((move) => (
            <button key={move.label} type="button" aria-disabled={busy || undefined} onClick={() => !busy && onMove(move)}
              className={`${move.primary ? btn.primary : move.command.move === "hint" ? btn.help : btn.secondary} min-h-11 text-left text-ui`}>
              {move.label}
              {move.detail && <span className="text-ui font-normal">{move.detail}</span>}
            </button>
          ))}
        </div>
      )}
      <form className="coach-say" onSubmit={(event) => { event.preventDefault(); if (text && !busy) onSay(text); }}>
        <label htmlFor="coach-say" className="sr-only">{solving ? "Type your answer or ask a question" : "Write to the coach"}</label>
        <input id="coach-say" ref={inputRef} type="text" value={draft} maxLength={LIMIT} autoComplete="off" enterKeyHint="send"
          placeholder={solving ? "Answer, or ask about it" : "Ask, or say what's next"}
          onChange={(event) => onDraft(event.target.value)} />
        <button type="submit" className={`${btn.secondary} min-h-11`} disabled={!text} aria-disabled={busy || undefined}>Send</button>
      </form>
      {draft.length >= LIMIT && <p role="status" className="text-ui text-attn">That&apos;s the most that fits, {LIMIT} characters. Anything after it was left out.</p>}
    </div>
  );
}
