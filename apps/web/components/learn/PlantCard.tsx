"use client";
import { RecallGauge } from "@/components/garden/Gauges";
import { Plant } from "@/components/plant/Plant";
import { plantFor } from "@/lib/api/plant";
import type { ApiConcept } from "@/lib/api/types";
import { nextGrowthStep, recallChecked } from "@/lib/plant/lifecycle";
import { stageName } from "@/lib/plant/stage-words";
import { recallPhrase } from "@/lib/plant/status";

/** The concept's plant beside the workbench, so every answer visibly does something. */
export function PlantCard({
  concept,
  now,
  waterKey,
  pulseKey,
}: {
  concept: ApiConcept;
  now: number;
  waterKey?: number;
  pulseKey?: number;
}) {
  const state = plantFor(concept, now);
  const next = nextGrowthStep(state);
  return (
    <section aria-label={`${concept.title} plant`} className="rounded-lg border border-rule bg-surface p-4">
      <div className="flex items-start gap-4">
        <Plant state={state} name={concept.title} seed={concept.id} size={132} waterKey={waterKey} pulseKey={pulseKey} className="shrink-0" />
        <div className="min-w-0 pt-2">
          <p className="text-caption text-ink-3">This concept</p>
          <p className="font-display text-lg font-bold leading-tight">{stageName(state.stage)}</p>
          {state.recall !== null && <p className="text-sm text-ink-2">{recallPhrase(state)}</p>}
          {next && <p className="mt-2 text-sm text-ink-2">{next}</p>}
        </div>
      </div>
      {state.recall !== null && recallChecked(state) && (
        <div className="mt-3">
          <RecallGauge recall={state.recall} />
        </div>
      )}
    </section>
  );
}
