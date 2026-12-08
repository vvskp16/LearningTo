"use client";
/** Home: every planted skill as a bed of plants, what needs a check, and planting more. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Loading, Problem } from "@/components/app/States";
import { api, ApiError } from "@/lib/api/client";
import { gardenLink, localZone, useLearner } from "@/lib/api/learner";
import { plantFor, whenDue } from "@/lib/api/plant";
import type { ApiConcept, ApiGarden } from "@/lib/api/types";
import { downloadCheckEvent } from "@/lib/calendar";
import { HEALTH_LABEL, type PlantState } from "@/lib/plant/lifecycle";
import { btn, pct } from "@/lib/ui";
import { Valley } from "./Valley";

const DATE = new Intl.DateTimeFormat("en", { weekday: "long", day: "numeric", month: "long" });
const DAY_MS = 86_400_000;
/** Away this long, the orchard greets you with a plan instead of a count. */
const AWAY_DAYS = 7;
/** A check is one problem; most take well under a minute. */
const CHECK_MINUTES = 0.5;

export function Orchard() {
  const { learnerId, error: learnerError, reset } = useLearner();
  const [garden, setGarden] = useState<ApiGarden | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const load = useCallback(
    async (lid: string) => {
      try {
        const g = await api.garden(lid);
        setGarden(g);
        setError(null);
        // Checks fall due at the start of the learner's day, so keep the server on their zone.
        const tz = localZone();
        if (g.learner.timezone !== tz) void api.setTimezone(lid, tz).catch(() => {});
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
  const all = garden.beds.flatMap((b) => b.concepts);
  const nextDue = all
    .map((c) => c.memory?.due_at)
    .filter((d): d is string => !!d)
    .map(Date.parse)
    .sort((a, b) => a - b)[0];

  // What's due, faintest first, with each plant's real state.
  const dueNow = all
    .filter((c) => c.due)
    .map((c) => ({ c, s: plantFor(c, now, target) }))
    .sort((a, b) => (a.s.recall ?? 1) - (b.s.recall ?? 1));
  const lastActive = Math.max(0, ...all.flatMap((c) => c.attempts.map((a) => Date.parse(a.at))));
  const away = lastActive > 0 && now - lastActive >= AWAY_DAYS * DAY_MS;
  const minutes = Math.max(1, Math.ceil(dueNow.length * CHECK_MINUTES));

  // Something new to learn: the first bed's suggested start.
  const bedWithNext = garden.beds.find((b) => b.suggested);
  const continueTo = bedWithNext?.concepts.find((c) => c.id === bedWithNext.suggested) ?? null;
  const showContinue = dueNow.length === 0 && continueTo !== null;
  const started = all.some((c) => c.memory);

  return (
    <main>
      <section className="border-t border-deck-rule bg-deck text-on-deck">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end gap-6 px-6 pb-8 pt-7">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-xs text-on-deck-2">{DATE.format(now)}</p>
            <h1 className="mt-1 font-display text-3xl font-bold md:text-4xl">
              {away && dueNow.length > 0 ? "Welcome back" : "Your orchard"}
            </h1>
            {garden.beds.length === 0 ? (
              <p className="mt-2 max-w-xl text-on-deck-2">
                Plant a skill to start. Each concept in it becomes a plant that grows from what you recall on your own.
              </p>
            ) : dueNow.length > 0 ? (
              away ? (
                <ReturnPlan due={dueNow} days={Math.round((now - lastActive) / DAY_MS)} minutes={minutes} />
              ) : (
                <p className="mt-2 max-w-xl text-on-deck-2">{dueSentence(dueNow)}</p>
              )
            ) : (
              <p className="mt-2 max-w-xl text-on-deck-2">
                {nextDue ? (
                  <>
                    Nothing needs a check. The next one is due {whenDue(nextDue, now)}.{" "}
                    <button type="button" className="font-medium text-sky underline-offset-4 hover:underline" onClick={() => downloadCheckEvent(nextDue, now)}>
                      Add it to my calendar
                    </button>
                  </>
                ) : (
                  "Nothing to check yet. Solve a concept once and its first check comes a day or more later."
                )}
              </p>
            )}
          </div>
          {dueNow.length > 0 ? (
            <Link href="/check" className={btn.primary + " text-base"}>
              Start checks · {dueNow.length}
            </Link>
          ) : (
            showContinue && (
              <Link href={`/practice/${continueTo.id}`} className={btn.primary + " text-base"}>
                Continue: {continueTo.title}
              </Link>
            )
          )}
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-10 px-6 py-8">
        {garden.beds.map((bed) => (
          <Valley key={bed.skill.id} bed={bed} now={now} target={target} hasPrimary={dueNow.length > 0 || showContinue} />
        ))}

        {garden.beds.length === 0 && <LoopStrip />}

        {started && <KeepGarden id={garden.learner.id} />}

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

function dueSentence(due: { c: ApiConcept; s: PlantState }[]): string {
  const faintest = due[0];
  const state = `${HEALTH_LABEL[faintest.s.health].toLowerCase()}, recall about ${pct(faintest.s.recall)}`;
  if (due.length === 1) return `${faintest.c.title} needs a check: it's ${state}. One check, no help, brings it back.`;
  return `${due.length} plants need a check. The faintest, ${faintest.c.title}, is ${state}. A check each, no help, brings them back.`;
}

/** After time away: what faded, how many checks, about how long. */
function ReturnPlan({ due, days, minutes }: { due: { c: ApiConcept; s: PlantState }[]; days: number; minutes: number }) {
  const shown = due.slice(0, 4);
  return (
    <div className="mt-2 max-w-xl text-on-deck-2">
      <p>
        {days} days since you were last here. Nothing is lost: the roots hold. {due.length === 1 ? "One check" : `${due.length} checks`}, about{" "}
        {minutes} {minutes === 1 ? "minute" : "minutes"}, brings {due.length === 1 ? "it" : "them"} back.
      </p>
      <ul className="mt-3 space-y-1 text-sm">
        {shown.map(({ c, s }) => (
          <li key={c.id} className="flex gap-3">
            <span className="min-w-0 flex-1 truncate text-on-deck">{c.title}</span>
            <span className="shrink-0">
              {HEALTH_LABEL[s.health]} · {pct(s.recall)}
            </span>
          </li>
        ))}
        {due.length > shown.length && <li>and {due.length - shown.length} more</li>}
      </ul>
    </div>
  );
}

/** How a plant grows, before the first one is planted. */
function LoopStrip() {
  const steps = [
    ["Try a problem", "Your own attempt comes first."],
    ["Take a hint if stuck", "Key idea, walkthrough, then the answer."],
    ["A check a day later", "No help. Recalling it is what grows the plant."],
  ];
  return (
    <section aria-labelledby="loop-h">
      <h2 id="loop-h" className="font-display text-xl font-bold">How a plant grows</h2>
      <ol className="mt-4 flex flex-col gap-2 md:flex-row md:items-stretch">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex flex-col gap-2 md:flex-1 md:flex-row md:items-center">
            <div className="flex-1 rounded-lg border border-rule bg-surface p-4">
              <p className="font-mono text-xs text-ink-3">{i + 1}</p>
              <p className="font-display text-lg font-bold">{t}</p>
              <p className="text-sm text-ink-2">{d}</p>
            </div>
            {i < steps.length - 1 && (
              <span aria-hidden className="self-center text-xl text-ink-3 md:px-1">
                <span className="md:hidden">↓</span>
                <span className="hidden md:inline">→</span>
              </span>
            )}
          </li>
        ))}
      </ol>
      <Link className={btn.quiet + " mt-3 px-0 text-sm"} href="/garden">
        See every stage of a plant
      </Link>
    </section>
  );
}

/** The garden lives in this browser; its link opens it anywhere. */
function KeepGarden({ id }: { id: string }) {
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => setLink(gardenLink(id)), [id]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <section aria-labelledby="keep-h" className="rounded-lg border border-rule bg-surface p-4">
      <h2 id="keep-h" className="font-display text-lg font-bold">Keep this garden</h2>
      <p className="mt-1 max-w-2xl text-sm text-ink-2">
        It lives in this browser only. Your garden link opens it on any device. Keep it private: anyone with it can use your
        garden.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label htmlFor="garden-link" className="sr-only">Your garden link</label>
        <input
          id="garden-link"
          readOnly
          value={link}
          onFocus={(e) => e.currentTarget.select()}
          className="min-w-0 flex-1 basis-64 rounded-md border border-rule bg-sunk px-3 py-2 font-mono text-sm text-ink-2"
        />
        <button type="button" className={btn.secondary} onClick={copy} disabled={!link}>
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
    </section>
  );
}

function Wrap({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto max-w-6xl px-6">{children}</main>;
}
