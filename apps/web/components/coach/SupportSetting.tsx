"use client";
import { useId, useState } from "react";
import type { CoachSnapshot, SupportLevel } from "@/lib/api/coach";

const LEVELS = ["Show me one first", "Start me off", "On my own"] as const;

/**
 * How much help comes with each problem, why, and three ways to change it. The learner's choice always wins.
 * Beside the conversation it stays open; on narrow screens it is a button by the input that opens in place.
 */
export function SupportSetting({ compact, ...props }: SettingProps & { compact?: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  if (!compact) return <section aria-labelledby={id} className="coach-support"><Levels id={id} {...props} /></section>;
  return (
    <div className="coach-support-compact">
      <button type="button" aria-expanded={open} aria-controls={`${id}-panel`} onClick={() => setOpen(!open)}
        className="flex min-h-9 w-full items-center gap-2 text-left text-ui text-ink-2">
        <span className="min-w-0 flex-1 truncate">Help: <strong className="font-semibold text-ink">{LEVELS[props.support.level]}</strong></span>
        <span className="font-medium text-link">{open ? "Close" : "Change"}</span>
      </button>
      {open && (
        <div id={`${id}-panel`} className="reveal grid gap-2 pb-1">
          <Levels id={id} {...props} onChange={(level) => { setOpen(false); props.onChange(level); }} />
        </div>
      )}
    </div>
  );
}

type SettingProps = {
  support: NonNullable<CoachSnapshot["support"]>;
  busy: boolean;
  onChange: (level: SupportLevel) => void;
};

function Levels({ id, support, busy, onChange }: SettingProps & { id: string }) {
  return (
    <>
      <h2 id={id} className="font-semibold text-ink">Help with each problem</h2>
      <div role="group" aria-labelledby={id} className="coach-support-levels">
        {LEVELS.map((label, level) => (
          <button key={label} type="button" aria-pressed={support.level === level} aria-disabled={busy || undefined}
            onClick={() => !busy && support.level !== level && onChange(level as SupportLevel)}>
            {label}
          </button>
        ))}
      </div>
      <p role="status" className="text-ui text-ink-2">{support.reason}</p>
    </>
  );
}
