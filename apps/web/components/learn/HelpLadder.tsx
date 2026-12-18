"use client";
import { useEffect, useRef } from "react";
import type { HelpRung } from "@/lib/api/types";
import { btn } from "@/lib/ui";

export const RUNGS = [
  { kind: "key-idea", label: "Key idea", ask: "Show the key idea" },
  { kind: "walkthrough", label: "Walkthrough", ask: "Walk me through it" },
  { kind: "solution", label: "Worked answer", ask: "Show the worked answer" },
] as const;

/**
 * Help comes one rung at a time, smallest first. Any rung makes this solve
 * "with help": it still waters the plant, and a similar problem solved alone grows it.
 */
export function HelpLadder({
  opened,
  rungs,
  onOpen,
  busy,
  finished,
  focusHint,
}: {
  opened: number;
  rungs: HelpRung[];
  onOpen: () => void;
  busy: boolean;
  finished: boolean;
  focusHint?: boolean;
}) {
  const next = RUNGS[opened];
  const newest = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusHint && opened) newest.current?.focus();
  }, [focusHint, opened]);
  return (
    <section aria-labelledby="help-h" className="card-flush overflow-hidden">
      <div className="flex items-baseline justify-between border-b border-rule px-(--card-pad) py-3">
        <h2 id="help-h" className="font-display text-lg font-bold">
          Help
        </h2>
        <ol className="flex gap-1" aria-label={`${opened} of 3 help steps open`}>
          {RUNGS.map((r, i) => (
            <li
              key={r.kind}
              title={r.label}
              className={`h-1.5 w-6 rounded-full ${i < opened ? "bg-help" : "bg-rule"}`}
            />
          ))}
        </ol>
      </div>
      <div className="space-y-4 p-(--card-pad)">
        {opened === 0 && !finished && (
          <p className="text-sm text-ink-2">Stuck? Take the smallest hint first. You can ask for more.</p>
        )}
        {opened === 0 && finished && <p className="text-sm text-ink-3">No hints used on this one.</p>}
        {rungs.map((r, i) => (
          <div key={r.kind} className="border-l-[3px] border-help pl-3">
            <p className="font-mono text-[11px] uppercase tracking-wide text-help">
              {i + 1} · {RUNGS[i].label}
            </p>
            <h3 ref={i === opened - 1 ? newest : undefined} tabIndex={-1} className="font-display font-bold">{r.title}</h3>
            <ul className="mt-1 space-y-1 text-[15px] text-ink-2">
              {r.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
        ))}
        {next && !finished && (
          <button type="button" className={`${btn.help} min-h-11 sm:min-h-0`} onClick={onOpen} disabled={busy}>
            {next.ask}
          </button>
        )}
        {opened > 0 && !finished && (
          <p className="text-xs text-ink-3">Solving with help waters the plant. A similar one solved alone grows it.</p>
        )}
      </div>
    </section>
  );
}
