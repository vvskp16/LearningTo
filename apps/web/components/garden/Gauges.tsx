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

/** Long-term memory strength on a log scale: a day, a week, a month, a season. */
export function RootsGauge({ stabilityDays }: { stabilityDays: number }) {
  const share = stabilityDays > 0 ? Math.min(1, Math.log1p(stabilityDays) / Math.log1p(120)) : 0;
  const words =
    stabilityDays <= 0 ? "no roots yet" : stabilityDays < 1.5 ? "about a day" : `about ${Math.round(stabilityDays)} days`;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-ink-3">Roots: memory holds</span>
        <span className="font-medium tabular-nums text-ink">{words}</span>
      </div>
      <div className="mt-1.5 h-2 rounded-full bg-rule">
        <div className="h-full rounded-full bg-[var(--root)] transition-[width] duration-700" style={{ width: `${share * 100}%` }} />
      </div>
    </div>
  );
}
