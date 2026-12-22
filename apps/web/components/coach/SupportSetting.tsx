"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { CoachSnapshot, SupportLevel } from "@/lib/api/coach";

const LEVELS = ["Show me one first", "Start me off", "On my own"] as const;
const SHORT = ["Worked example", "Key idea", "No help"] as const;

/**
 * How much help comes with each problem, as one menu inside the input, the way the chat apps put the model menu by
 * the send button (UX pass 2026-12-22, .reviews/ux-pass). Closed, it shows the current level in two words; open, it
 * shows the three levels and why the current one was chosen. The learner's choice always wins and applies at once.
 */
export function SupportSetting({ support, busy, onChange }: {
  support: NonNullable<CoachSnapshot["support"]>;
  busy: boolean;
  onChange: (level: SupportLevel) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    root.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  return (
    <div ref={root} className="coach-help">
      <button ref={toggle} type="button" className="coach-help-toggle" aria-expanded={open} aria-controls={`${id}-menu`}
        aria-busy={busy || undefined} onClick={() => setOpen(!open)}>
        <span className="sr-only">Help with each problem: </span>
        {SHORT[support.level]}
        <svg viewBox="0 0 12 12" width={12} height={12} aria-hidden="true"><path d="M3 7.5 6 4.5l3 3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <div id={`${id}-menu`} className="coach-help-menu reveal">
          <p id={`${id}-h`} className="font-semibold text-ink">Help with each problem</p>
          <div role="group" aria-labelledby={`${id}-h`} className="coach-support-levels">
            {LEVELS.map((label, level) => (
              <button key={label} type="button" aria-pressed={support.level === level} aria-disabled={busy || undefined}
                onClick={() => {
                  if (busy) return;
                  setOpen(false);
                  toggle.current?.focus({ preventScroll: true });
                  if (support.level !== level) onChange(level as SupportLevel);
                }}>
                {/* The name the closed menu shows, then what it means, so the two read as one setting (review F7). */}
                <span className="block font-semibold">{SHORT[level]}</span>
                <span className="block text-ui text-ink-2">{label}</span>
              </button>
            ))}
          </div>
          <p className="text-ui text-ink-2">{support.reason}</p>
        </div>
      )}
    </div>
  );
}
