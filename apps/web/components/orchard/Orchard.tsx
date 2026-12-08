"use client";
/** Home: every planted skill as a bed of plants, what needs a check, and planting more. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Loading, Problem } from "@/components/app/States";
import { Plant } from "@/components/plant/Plant";
import { api, ApiError } from "@/lib/api/client";
import { useLearner } from "@/lib/api/learner";
import { plantFor, relativeDay } from "@/lib/api/plant";
import type { ApiGarden } from "@/lib/api/types";
import { btn } from "@/lib/ui";
import { HealthBar } from "./HealthBar";

const DATE = new Intl.DateTimeFormat("en", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export function Orchard() {
  const { learnerId, error: learnerError, reset } = useLearner();
  const [garden, setGarden] = useState<ApiGarden | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const load = useCallback(
    async (lid: string) => {
      try {
        setGarden(await api.garden(lid));
        setError(null);
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) reset();
        else setError(e instanceof Error ? e.message : "Something went wrong.");
      }
    },
    [reset],
  );

  useEffect(() => {
    if (learnerId) void load(learnerId);
  }, [learnerId, load]);

  const plant = async (skillId: string) => {
    if (!learnerId) return;
    setBusy(true);
    try {
      await api.plant(learnerId, skillId);
      router.push(`/skills/${skillId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setBusy(false);
    }
  };

  const skip = async (days: number) => {
    if (!learnerId) return;
    setBusy(true);
    try {
      await api.advanceClock(learnerId, days);
      await load(learnerId);
    } finally {
      setBusy(false);
    }
  };

  if (learnerError || error) return <Wrap><Problem message={learnerError ?? error ?? ""} /></Wrap>;
  if (!garden) return <Wrap><Loading label="Opening your orchard" /></Wrap>;

  const now = Date.parse(garden.now);
  const target = garden.desired_retention;
  const unplanted = garden.catalog.filter((s) => !s.planted);
  const nextDue = garden.beds
    .flatMap((b) => b.concepts.map((c) => c.memory?.due_at))
    .filter((d): d is string => !!d)
    .map(Date.parse)
    .sort((a, b) => a - b)[0];

  return (
    <main>
      <section className="border-t border-deck-rule bg-deck text-on-deck">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end gap-6 px-6 pb-8 pt-7">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-xs text-on-deck-2">{DATE.format(now)}</p>
            <h1 className="mt-1 font-display text-3xl font-bold md:text-4xl">Your orchard</h1>
            <p className="mt-2 max-w-xl text-on-deck-2">
              {garden.beds.length === 0
                ? "Plant a skill to start. Each concept in it becomes a plant that grows from what you recall on your own."
                : garden.due.length > 0
                  ? `${garden.due.length} ${garden.due.length === 1 ? "plant is" : "plants are"} thirsty: recall has dipped below ${Math.round(target * 100)}%. A quick check, no help, waters it.`
                  : nextDue
                    ? `Nothing needs a check. The next one is due ${relativeDay(nextDue, now)}.`
                    : "Nothing to check yet. Solve a concept once and its first check comes a day or more later."}
            </p>
          </div>
          {garden.due.length > 0 && (
            <Link href="/check" className={btn.primary + " text-base"}>
              Start checks · {garden.due.length}
            </Link>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-10 px-6 py-8">
        {garden.beds.map((bed) => {
          const states = bed.concepts.map((c) => plantFor(c, now, target));
          return (
            <section key={bed.skill.id} aria-labelledby={`bed-${bed.skill.id}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <h2 id={`bed-${bed.skill.id}`} className="font-display text-2xl font-bold">
                    {bed.skill.title}
                  </h2>
                  <p className="text-ink-3">{bed.skill.summary}</p>
                </div>
                <Link className={btn.secondary} href={`/skills/${bed.skill.id}`}>
                  Open the bed
                </Link>
              </div>
              <ul className="mt-4 grid grid-cols-3 gap-x-1 gap-y-3 rounded-t-lg border border-b-0 border-rule bg-surface px-3 pt-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-12">
                {bed.concepts.map((c, i) => (
                  <li key={c.id}>
                    <Link
                      href={`/skills/${bed.skill.id}?c=${c.id}`}
                      className="group block rounded-md px-1 pb-2 text-center hover:bg-sunk"
                    >
                      <Plant state={states[i]} name={c.title} seed={c.id} phase={i * 0.45} size={96} className="mx-auto h-auto w-full max-w-[96px]" />
                      <span className="mt-1 block text-[13px] leading-tight text-ink-2 group-hover:text-ink">{c.title}</span>
                      {c.due && <span className="mt-1 inline-block rounded-full bg-action px-2 text-[11px] font-medium text-on-action">check due</span>}
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="rounded-b-lg border border-rule bg-sunk px-4 py-3">
                <HealthBar states={states} />
              </div>
            </section>
          );
        })}

        <section aria-labelledby="plant-h" className={garden.beds.length === 0 ? "" : "border-t border-rule pt-8"}>
          <h2 id="plant-h" className="font-display text-xl font-bold">
            {garden.beds.length === 0 ? "Choose a skill to plant" : "Plant another skill"}
          </h2>
          {unplanted.length > 0 ? (
            <ul className="mt-4 grid gap-3 md:grid-cols-2">
              {unplanted.map((s) => (
                <li key={s.id} className="flex items-center gap-4 rounded-lg border border-rule bg-surface p-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg font-bold">{s.title}</p>
                    <p className="text-sm text-ink-2">{s.summary}</p>
                    <p className="mt-1 font-mono text-xs text-ink-3">{s.concepts} concepts</p>
                  </div>
                  <button type="button" className={garden.beds.length === 0 ? btn.primary : btn.secondary} onClick={() => plant(s.id)} disabled={busy}>
                    Plant it
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 max-w-2xl text-ink-3">
              More skills are on the way. Each one needs problem writers whose answers are checked by code before it can
              be planted, so a wrong answer key never reaches you.
            </p>
          )}
        </section>

        {garden.time_travel && garden.beds.length > 0 && (
          <section aria-labelledby="clock-h" className="rounded-lg border border-dashed border-rule-strong p-4">
            <h2 id="clock-h" className="font-display font-bold">Demo clock</h2>
            <p className="text-sm text-ink-3">This server lets you skip ahead to watch recall fade and checks fall due.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[
                [1, "1 day"],
                [7, "1 week"],
                [30, "1 month"],
                [120, "1 season"],
              ].map(([d, label]) => (
                <button key={label} type="button" className={btn.secondary} disabled={busy} onClick={() => skip(Number(d))}>
                  Skip {label}
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function Wrap({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto max-w-6xl px-6">{children}</main>;
}
