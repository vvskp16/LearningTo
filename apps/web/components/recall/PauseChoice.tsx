"use client";
import { useEffect, useRef } from "react";
import type { PauseLength } from "@/lib/api/types";
import { btn } from "@/lib/ui";

/**
 * Pause asks how long: a week or a month (design-system "Calm check list", 2026-12-23). The two lengths
 * replace the Pause button in place; Cancel puts it back. Used for a concept and for a whole skill.
 */
export function PauseChoice({
  name,
  busy,
  onPick,
  onCancel,
}: {
  /** What is paused, for screen readers: "Two-digit addition". */
  name: string;
  busy: boolean;
  onPick: (length: PauseLength) => void;
  onCancel: () => void;
}) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    first.current?.focus();
  }, []);
  return (
    <span role="group" aria-label={`Pause ${name} for how long?`} className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="text-sm text-ink-2">Pause for</span>
      <button ref={first} type="button" className={`${btn.quiet} min-h-11`} disabled={busy} onClick={() => onPick("week")}>
        a week<span className="sr-only">: pause {name} for a week</span>
      </button>
      <button type="button" className={`${btn.quiet} min-h-11`} disabled={busy} onClick={() => onPick("month")}>
        a month<span className="sr-only">: pause {name} for a month</span>
      </button>
      <button type="button" className={`${btn.quiet} min-h-11 text-ink-3`} disabled={busy} onClick={onCancel}>
        Cancel<span className="sr-only"> pausing {name}</span>
      </button>
    </span>
  );
}
