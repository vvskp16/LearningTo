"use client";

import { btn } from "@/lib/ui";

const SKIPS = [
  [1, "1 day"],
  [7, "1 week"],
  [30, "1 month"],
  [120, "1 season"],
] as const;

/** The demo's time machine: skip the learner's clock forward to see recall change. Shared by Today and the skill tree. */
export function DemoClock({ busy, onSkip }: { busy: boolean; onSkip: (days: number) => void }) {
  return (
    <details className="tree-card px-4 py-3">
      <summary className="tree-disclosure">Demo clock</summary>
      <p className="mt-1 text-sm text-ink-3">Skip forward to see how recall changes over time.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {SKIPS.map(([d, label]) => (
          <button key={label} type="button" className={btn.secondary + " px-3 text-sm"} disabled={busy} onClick={() => onSkip(d)}>
            Skip {label}
          </button>
        ))}
      </div>
    </details>
  );
}
