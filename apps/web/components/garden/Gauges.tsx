/** A recall bar with a tick where a check falls due. */
export function RecallGauge({ recall, target = 0.9, label = "Predicted recall" }: { recall: number | null; target?: number; label?: string }) {
  const pct = recall === null ? 0 : Math.round(recall * 100);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-ink-3">{label}</span>
        <span className="font-medium tabular-nums text-ink">{recall === null ? "not yet" : `${pct}%`}</span>
      </div>
      <div
        className="relative mt-1.5 h-2 rounded-full bg-rule"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div
          className="h-full rounded-full transition-[width,background-color] duration-700"
          style={{ width: `${pct}%`, backgroundColor: recall !== null && recall < target ? "var(--color-attn)" : "var(--color-help)" }}
        />
        <div className="absolute -top-1 h-4 w-px bg-ink-2" style={{ left: `${target * 100}%` }} aria-hidden />
      </div>
    </div>
  );
}
