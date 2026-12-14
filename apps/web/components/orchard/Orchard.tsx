"use client";
/** Home: every planted skill as a bed of plants, what needs a check, and planting more. */
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Loading, Problem } from "@/components/app/States";
import { api, ApiError } from "@/lib/api/client";
import { gardenLink, localZone, useLearner } from "@/lib/api/learner";
import { plantFor, whenDue } from "@/lib/api/plant";
import type { ApiGarden } from "@/lib/api/types";
import { downloadCheckEvent } from "@/lib/calendar";
import { HEALTH_LABEL } from "@/lib/plant/lifecycle";
import { btn, pct } from "@/lib/ui";
import { Valley } from "./Valley";

// The learner's own day: checks fall due at its start.
const DATE = new Intl.DateTimeFormat("en", { weekday: "long", day: "numeric", month: "long" });
const DAY_MS = 86_400_000;
/** Away this long, the orchard greets you with what faded instead of a count. */
const AWAY_DAYS = 7;

export function Orchard() {
  const { learnerId, error: learnerError, reset } = useLearner();
  const [garden, setGarden] = useState<ApiGarden | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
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
    setActionError(null);
    try {
      await api.plant(learnerId, skillId);
      router.push(`/skills/${skillId}`);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Couldn't plant that skill. Try again.");
      setBusy(false);
    }
  };

  const skip = async (days: number) => {
    if (!learnerId) return;
    setBusy(true);
    setActionError(null);
    try {
      await api.advanceClock(learnerId, days);
      await load(learnerId);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Couldn't advance the demo clock. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (learnerError || error) {
    return (
      <Wrap>
        <Problem message={learnerError ?? error ?? ""}>
          <button type="button" className={btn.secondary} onClick={() => window.location.reload()}>Try again</button>
        </Problem>
      </Wrap>
    );
  }
  if (!garden) return <Wrap><Loading label="Opening your orchard" /></Wrap>;

  const now = Date.parse(garden.now);
  const target = garden.desired_retention;
  const unplanted = garden.catalog.filter((s) => !s.planted);
  const firstBed = garden.beds[0];
  const starting = !firstBed;
  const due = garden.due.length;
  const suggested = garden.beds
    .map((bed) => bed.concepts.find((concept) => concept.suggested))
    .find((concept) => concept !== undefined);
  const nextDue = garden.beds
    .flatMap((b) => b.concepts.map((c) => c.memory?.due_at))
    .filter((d): d is string => !!d)
    .map(Date.parse)
    .sort((a, b) => a - b)[0];

  // What's due, faintest first, named by its real state rather than a fixed word.
  const all = garden.beds.flatMap((b) => b.concepts);
  const faintest = all
    .filter((c) => c.due)
    .map((c) => ({ c, s: plantFor(c, now, target) }))
    .sort((a, b) => (a.s.recall ?? 1) - (b.s.recall ?? 1))[0];
  const lastActive = Math.max(0, ...all.flatMap((c) => c.attempts.map((a) => Date.parse(a.at))));
  const awayDays = lastActive > 0 ? Math.floor((now - lastActive) / DAY_MS) : 0;
  const away = due > 0 && awayDays >= AWAY_DAYS;
  const started = all.some((c) => c.memory);

  const starter = starting ? unplanted[0] : undefined;
  const otherSkills = starter ? unplanted.slice(1) : unplanted;
  const nextAction = firstBed && (
    <div className="orchard-next">
      <div className="min-w-0">
        <p className="orchard-caption text-on-deck-2">
          {away ? "Welcome back" : due > 0 ? "Recall review" : suggested ? "Up next" : "Recall checks"}
        </p>
        <p className="mt-1 text-lg font-semibold leading-tight text-on-deck sm:text-xl">
          {due > 0 ? `${due} ${due === 1 ? "check" : "checks"} ready` : suggested?.title ?? "You’re caught up"}
        </p>
        {due > 0 && faintest && (
          <p className="mt-1 text-sm text-on-deck-2">
            {away ? `${awayDays} days away. Nothing is lost: the roots hold. ` : ""}
            {due === 1 ? "" : "Faintest: "}
            {faintest.c.title} is {HEALTH_LABEL[faintest.s.health].toLowerCase()}, recall about {pct(faintest.s.recall)}.
          </p>
        )}
        {due === 0 && nextDue && (
          <p className="mt-1 text-sm text-on-deck-2">
            Next check: {whenDue(nextDue, now)}.{" "}
            <button type="button" className="inline-flex min-h-6 items-center font-medium text-sky underline-offset-4 hover:underline" onClick={() => downloadCheckEvent(nextDue, now)}>
              Add it to my calendar
            </button>
          </p>
        )}
      </div>
      <Link
        href={due > 0 ? "/check" : suggested ? `/practice/${suggested.id}` : `/skills/${firstBed.skill.id}`}
        className={btn.primary + " min-h-11 shrink-0 rounded-full px-4 text-sm"}
      >
        {due > 0 ? "Start checks" : suggested ? "Start practice" : "Open skill"}
        <span aria-hidden="true">→</span>
      </Link>
    </div>
  );

  return (
    <main className="orchard-frame space-y-7 pb-10">
      {actionError && <Problem message={actionError} />}
      {starting ? (
        <section className="orchard-cover">
          <Image src="/orchard-cover.webp" alt="" fill sizes="100vw" preload className="orchard-cover-image object-cover" unoptimized />
          <div className="orchard-cover-copy">
            <h1 className="orchard-title">Grow what<br />you <em>learn.</em></h1>
            <p className="mt-5 max-w-[26ch] text-base leading-relaxed text-on-deck-2 sm:text-lg">
              Every concept starts as a seed. When you remember it on your own, it grows.
            </p>
            {starter && (
              <div className="orchard-cover-start">
                <div>
                  <h2 className="text-lg font-semibold leading-snug">{starter.title}</h2>
                  <p className="mt-1 text-sm text-on-deck-2">{starter.concepts} {starter.concepts === 1 ? "concept" : "concepts"} · {starter.summary}</p>
                </div>
                <button type="button" className={btn.primary + " min-h-11 shrink-0 rounded-full"}
                  onClick={() => plant(starter.id)} disabled={busy}>
                  {busy ? "Planting…" : `Plant ${starter.title}`} <span aria-hidden="true">→</span>
                </button>
              </div>
            )}
          </div>
        </section>
      ) : (
        <>
          <div className="orchard-heading">
            <div>
              <time dateTime={new Date(now).toISOString().slice(0, 10)} className="orchard-caption text-ink-3">{DATE.format(now)}</time>
              <h1 className="orchard-title mt-1">Your <em>orchard</em></h1>
            </div>
            <a href="#orchard-fields" className="orchard-field-link">Browse fields <span aria-hidden="true">↓</span></a>
          </div>
          {garden.beds.map((bed, index) => (
            <Valley key={bed.skill.id} learnerId={garden.learner.id} bed={bed} now={now} target={target} first={index === 0}>
              {index === 0 ? nextAction : null}
            </Valley>
          ))}
        </>
      )}

      {started && <KeepGarden id={garden.learner.id} />}

      {otherSkills.length > 0 && (
        <section aria-labelledby="plant-h" className="border-t border-rule pt-6">
          <h2 id="plant-h" className="font-display text-xl font-bold">{starting ? "Other skills" : "Plant another skill"}</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {otherSkills.map((skill) => (
              <li key={skill.id} className="rounded-2xl border border-rule bg-surface p-5">
                <p className="text-sm text-ink-3">{skill.concepts} {skill.concepts === 1 ? "concept" : "concepts"}</p>
                <h3 className="mt-1 font-display text-2xl font-bold">{skill.title}</h3>
                <p className="mt-2 text-ink-2">{skill.summary}</p>
                <button type="button" className={btn.secondary + " mt-4 min-h-11"}
                  onClick={() => plant(skill.id)} disabled={busy}>
                  Plant<span className="sr-only"> {skill.title}</span> <span aria-hidden="true">→</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {garden.time_travel && !starting && (
        <details className="rounded-xl border border-rule bg-surface p-4">
          <summary className="w-fit cursor-pointer font-medium text-ink-2">Demo clock</summary>
          <p className="mt-2 text-sm text-ink-3">Skip forward to see how recall changes over time.</p>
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
        </details>
      )}
    </main>
  );
}

/** The garden lives in this browser; its link opens it anywhere. */
export function KeepGarden({ id }: { id: string }) {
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
    <section aria-labelledby="keep-h" className="rounded-2xl border border-rule bg-surface p-5">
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
        <button type="button" className={btn.secondary + " min-h-11"} onClick={copy} disabled={!link}>
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
    </section>
  );
}

function Wrap({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto max-w-6xl px-6">{children}</main>;
}
