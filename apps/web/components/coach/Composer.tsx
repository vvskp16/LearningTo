"use client";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import type { CoachMove } from "@/lib/api/coach";
import { StageIcon } from "@/components/tree/StageGlyph";
import { btn } from "@/lib/ui";

const LIMIT = 500;

/**
 * What the learner can do next, and a place to say anything else (design-system "App shell"). Before the
 * conversation starts it sits in the middle of the page, with the first choices under it; once it starts it
 * docks at the foot of the screen, raised on a soft shadow so the talk scrolls beneath it.
 */
export function Composer({ centred = false, notice, support, moves, solving, busy, draft, inputRef, onDraft, onSay, onMove }: {
  /** An empty conversation: the input first, in the middle, with the choices below it. */
  centred?: boolean;
  /** A failure, kept in view here because the thread may be scrolled anywhere. */
  notice: ReactNode;
  /** The help-level menu, inside the input's box like the chat apps' model menu. */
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
  const chip = (move: CoachMove) => (
    <button key={move.label} type="button" title={move.detail ?? undefined} aria-disabled={busy || undefined}
      onClick={() => !busy && onMove(move)}
      className={`${move.primary ? btn.primary : move.command.move === "hint" ? btn.help : btn.secondary} coach-chip`}>
      {move.label}
    </button>
  );
  // A row wider than the screen fades at the edge with more to see, and a mouse wheel scrolls it (review M1).
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    // A new set of chips starts at its first chip (review N3); fades mark more on either side.
    el.scrollLeft = 0;
    const mark = () => {
      el.toggleAttribute("data-more", el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
      el.toggleAttribute("data-before", el.scrollLeft > 1);
    };
    mark();
    el.addEventListener("scroll", mark, { passive: true });
    // A chip reached by Tab scrolls fully into the row, clear of the fades (review M2).
    const focus = (event: FocusEvent) => (event.target as HTMLElement).scrollIntoView({ block: "nearest", inline: "nearest" });
    el.addEventListener("focusin", focus);
    const wheel = (event: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      event.preventDefault();
      el.scrollLeft += event.deltaY;
    };
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("resize", mark);
    return () => {
      el.removeEventListener("scroll", mark); el.removeEventListener("wheel", wheel); el.removeEventListener("focusin", focus);
      window.removeEventListener("resize", mark);
    };
  }, [moves]);
  const here = moves.filter((move) => move.group !== "place");
  const places = moves.filter((move) => move.group === "place");
  // The coach's order decides which group leads: places when the learner asked to go somewhere, this problem's
  // moves otherwise, as when a shaky earlier topic is offered after Skip (review F7, 2026-12-23).
  const placesFirst = moves[0]?.group === "place";
  const choices = moves.length > 0 && (centred ? (
    // The first choices of a sitting explain themselves, under the input in the middle of the page.
    <div className="coach-starts">
      {moves.map((move) => (
        <button key={move.label} type="button" aria-disabled={busy || undefined} onClick={() => !busy && onMove(move)}
          className={`${move.primary ? btn.primary : btn.secondary} min-h-11 text-left text-ui`}>
          {move.command.move === "plant" && <StageIcon stage="seed" health={null} size={40} />}
          {move.label}
          {move.detail && <span className="text-ui font-normal">{move.detail}</span>}
        </button>
      ))}
    </div>
  ) : (
    // Mid-way, next steps are one row of small chips above the input, as in the chat apps (founder's report,
    // 2026-12-23). The group of the coach's first move leads, and a hairline parts the two (review M1, N11, F7).
    <div ref={row} className="coach-chips">
      {(placesFirst ? [places, here] : [here, places]).map((group, i, both) => group.length > 0 && (
        <div key={group === places ? "place" : "here"} role="group" aria-label={group === places ? "Go to" : "This problem"}
          className={`coach-chip-group${i === 1 && both[0].length ? " coach-chip-after" : ""}`}>
          {group.map(chip)}
        </div>
      ))}
    </div>
  ));
  const say = (
    <form className="coach-say" onSubmit={(event) => { event.preventDefault(); if (text && !busy) onSay(text); }}>
      {support}
      <label htmlFor="coach-say" className="sr-only">{solving ? "Type your answer or ask a question" : "Write to the coach"}</label>
      <input id="coach-say" ref={inputRef} type="text" value={draft} maxLength={LIMIT} autoComplete="off" enterKeyHint="send"
        placeholder={centred ? "Say what you'd like to learn" : solving ? "Answer, or ask about it" : "Ask, or say what's next"}
        onChange={(event) => onDraft(event.target.value)} />
      <button type="submit" className={`${btn.secondary} min-h-11`} disabled={!text} aria-disabled={busy || undefined}>Send</button>
    </form>
  );
  return (
    <div className={centred ? "coach-dock coach-dock-centre" : "coach-dock"}>
      {notice}
      {centred ? <>{say}{choices}</> : <>{choices}{say}</>}
      {draft.length >= LIMIT && <p role="status" className="text-ui text-attn">That&apos;s the most that fits, {LIMIT} characters. Anything after it was left out.</p>}
    </div>
  );
}
