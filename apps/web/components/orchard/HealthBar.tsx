import type { PlantState } from "@/lib/plant/lifecycle";
import { HEALTH_LABEL } from "@/lib/plant/lifecycle";

const BANDS = [
  { key: "lush", color: "var(--leaf-lush)" },
  { key: "thirsty", color: "color-mix(in oklab, var(--leaf-lush) 45%, var(--leaf-dull))" },
  { key: "wilting", color: "var(--leaf-dull)" },
  { key: "withering", color: "color-mix(in oklab, var(--leaf-dull) 40%, var(--leaf-dead))" },
  { key: "dormant", color: "var(--leaf-dead)" },
] as const;

/** How a bed's solved plants are doing, as one stacked bar. Seeds are counted apart. */
export function HealthBar({ states }: { states: PlantState[] }) {
  const solved = states.filter((s) => s.recall !== null);
  const seeds = states.length - solved.length;
  const counts = BANDS.map((b) => ({ ...b, n: solved.filter((s) => s.health === b.key).length })).filter((b) => b.n);
  return (
    <div>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-rule" aria-hidden>
        {counts.map((b) => (
          <span key={b.key} style={{ flexGrow: b.n, background: b.color }} />
        ))}
        {seeds > 0 && <span style={{ flexGrow: seeds }} className="bg-[repeating-linear-gradient(135deg,var(--color-rule)_0_4px,var(--color-sunk)_4px_8px)]" />}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
        {counts.map((b) => (
          <li key={b.key} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: b.color }} />
            <span className="font-mono">{b.n}</span> {HEALTH_LABEL[b.key].toLowerCase()}
          </li>
        ))}
        {seeds > 0 && (
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm border border-rule-strong bg-sunk" />
            <span className="font-mono">{seeds}</span> not started
          </li>
        )}
      </ul>
    </div>
  );
}

/** The same bar without its legend, for small places. */
export function HealthStrip({ states, className = "" }: { states: PlantState[]; className?: string }) {
  const solved = states.filter((s) => s.recall !== null);
  const seeds = states.length - solved.length;
  return (
    <div className={`flex h-1.5 overflow-hidden rounded-full bg-rule ${className}`} aria-hidden>
      {BANDS.map((b) => {
        const n = solved.filter((s) => s.health === b.key).length;
        return n ? <span key={b.key} style={{ flexGrow: n, background: b.color }} /> : null;
      })}
      {seeds > 0 && <span style={{ flexGrow: seeds }} className="bg-[repeating-linear-gradient(135deg,var(--color-rule)_0_3px,var(--color-sunk)_3px_6px)]" />}
    </div>
  );
}
