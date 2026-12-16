"use client";
/**
 * Progress by area in words, beside Today's action card: what the hero tree draws,
 * as counts a learner can read at a glance, and the way to the full skill tree.
 */
import Link from "next/link";
import { BranchIcon } from "@/components/tree/StageGlyph";
import { checksReady } from "@/lib/home/mission";
import { plural, type AreaSummary } from "@/lib/home/today";
import { btn } from "@/lib/ui";

export function AreaProgress({ areas }: { areas: AreaSummary[] }) {
  if (areas.length === 0) return null;
  return (
    <section aria-labelledby="areas-h" className="tree-card p-4">
      <h2 id="areas-h" className="font-display text-lg font-bold">By area</h2>
      <ul className="mt-2 divide-y divide-rule">
        {areas.map((a) => {
          const more = [
            a.recalled > 0 ? `${a.recalled} recalled later` : null,
            a.due > 0 ? checksReady(a.due) : null,
          ].filter(Boolean);
          return (
            <li key={a.id} className="flex items-baseline justify-between gap-3 py-2.5">
              <Link href={`/tree?at=${encodeURIComponent(a.id)}`} className={btn.quiet + " px-0 text-sm"}>
                {a.title}
              </Link>
              <span className="text-right text-sm text-ink-2">
                <span className="block">
                  {a.planted === 0 ? `${plural(a.concepts, "concept")}, not planted` : `${a.practised} of ${a.concepts} practised`}
                </span>
                {more.length > 0 && <span className="block text-caption">{more.join(", ")}</span>}
              </span>
            </li>
          );
        })}
      </ul>
      <Link href="/tree" className={btn.quiet + " mt-1 min-h-11 px-0 text-sm"}>
        <BranchIcon size={16} />
        Open the full skill tree
      </Link>
    </section>
  );
}
