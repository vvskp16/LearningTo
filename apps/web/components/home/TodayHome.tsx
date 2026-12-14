"use client";
/**
 * Home: Today. Ready checks come first, then the learner's skills as beds of
 * plants, with upcoming checks and recent concepts beside them. A new learner
 * gets a three-step first session and chooses their own first skill. The skill
 * tree is one link away at /tree.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppHeader } from "@/components/app/AppHeader";
import { Loading, Problem } from "@/components/app/States";
import { DemoClock } from "@/components/tree/DemoClock";
import { KeepGarden } from "@/components/tree/KeepGarden";
import { BranchIcon } from "@/components/tree/StageGlyph";
import { TreeSearch } from "@/components/tree/TreeSearch";
import { api, ApiError } from "@/lib/api/client";
import { localZone, useLearner } from "@/lib/api/learner";
import type { ApiGarden } from "@/lib/api/types";
import {
  dueItems,
  nextCheckAt,
  nextCheckDays,
  placeConcepts,
  plural,
  searchHref,
  suggestedNext,
  todayLine,
  welcomeBack,
  type Placed,
} from "@/lib/home/today";
import { buildTree, progressByConcept } from "@/lib/tree/catalog";
import { leafStatus, type LeafStatus } from "@/lib/tree/leaf";
import { loadRecent, recordRecent, SHOWN, type RecentEntry } from "@/lib/tree/recent";
import { btn } from "@/lib/ui";
import { FirstSession } from "./FirstSession";
import { bedHeadingId, SkillBeds } from "./SkillBeds";
import { NextChecks, RecentlyOpened } from "./SidePanels";
import { TODAY_HEADING_ID, TodayCard } from "./TodayCard";

const SKIP_LABEL: Record<number, string> = { 1: "1 day", 7: "1 week", 30: "1 month", 120: "1 season" };

export function TodayHome() {
  const router = useRouter();
  const { learnerId, error: learnerError, reset } = useLearner();
  const [garden, setGarden] = useState<ApiGarden | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState<RecentEntry[]>([]);
  const [announce, setAnnounce] = useState("");
  const [justPlanted, setJustPlanted] = useState<string | null>(null);
  // Where focus goes once the page has redrawn after an action.
  const focusNext = useRef<string | null>(null);

  const load = useCallback(
    async (lid: string) => {
      try {
        const g = await api.garden(lid);
        setGarden(g);
        setError(null);
        const tz = localZone();
        if (g.learner.timezone !== tz) void api.setTimezone(lid, tz).catch(() => {});
        return g;
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) reset();
        else setError(e instanceof Error ? e.message : "Something went wrong.");
        return null;
      }
    },
    [reset],
  );

  useEffect(() => {
    if (learnerId) {
      void load(learnerId);
      setRecent(loadRecent(learnerId));
    }
  }, [learnerId, load]);

  useEffect(() => {
    if (!focusNext.current) return;
    const el = document.getElementById(focusNext.current);
    focusNext.current = null;
    el?.focus();
  }, [garden, justPlanted]);

  const now = garden ? Date.parse(garden.now) : 0;
  const tree = useMemo(() => (garden ? buildTree(garden.catalog) : null), [garden]);
  const leaves = useMemo(() => {
    const out = new Map<string, LeafStatus>();
    if (!tree || !garden) return out;
    const progress = progressByConcept(garden);
    for (const cid of tree.byConcept.keys()) out.set(cid, leafStatus(progress.get(cid), now, garden.desired_retention));
    return out;
  }, [tree, garden, now]);
  const placed = useMemo(() => (garden ? placeConcepts(garden, now) : new Map<string, Placed>()), [garden, now]);
  const plantedIds = useMemo(() => new Set(garden?.beds.map((b) => b.skill.id) ?? []), [garden]);

  const opened = useCallback(
    (conceptId: string) => {
      if (learnerId && placed.has(conceptId)) setRecent(recordRecent(learnerId, conceptId, now));
    },
    [learnerId, placed, now],
  );

  const plant = async (skillId: string) => {
    if (!learnerId || !garden || busy) return;
    const hadChecks = garden.due.length > 0;
    const title = garden.catalog.find((s) => s.id === skillId)?.title ?? "That skill";
    setBusy(true);
    setActionError(null);
    try {
      const plot = await api.plant(learnerId, skillId);
      const g = await load(learnerId);
      const n = plot.concepts.length;
      setAnnounce(`Planted ${title}. ${n === 1 ? "Its concept is now a seed." : `${n} concepts are now seeds.`}`);
      // With checks ready the card keeps them, so the new bed takes focus; otherwise the card says what was planted.
      focusNext.current = hadChecks || (g?.due.length ?? 0) > 0 ? bedHeadingId(skillId) : TODAY_HEADING_ID;
      setJustPlanted(skillId);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : `Couldn't plant ${title}. Try again.`);
    } finally {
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
      setAnnounce(`The demo clock moved forward ${SKIP_LABEL[days] ?? plural(days, "day")}.`);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Couldn't advance the demo clock. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (learnerError || error) {
    return (
      <Wrap plants={false}>
        <Problem message={learnerError ?? error ?? ""}>
          <button type="button" className={btn.secondary} onClick={() => window.location.reload()}>Try again</button>
        </Problem>
      </Wrap>
    );
  }
  if (!garden || !tree) return <Wrap plants={false}><Loading label="Getting today ready" /></Wrap>;

  const isNew = garden.beds.length === 0;
  const due = dueItems(garden, now);
  const justPlot = justPlanted ? garden.beds.find((b) => b.skill.id === justPlanted) : undefined;
  const justFirst = justPlot ? justPlot.concepts.find((c) => c.id === justPlot.suggested) ?? justPlot.concepts[0] : undefined;
  const next = (justFirst && placed.get(justFirst.id)) || suggestedNext(garden, now);
  const days = nextCheckDays(garden, now);
  const started = garden.beds.some((b) => b.concepts.some((c) => c.memory));
  const recentShown = recent.slice(0, SHOWN);
  const hasRecent = recentShown.some((r) => tree.byConcept.has(r.conceptId));
  const clock = garden.time_travel && !isNew;
  const side = !isNew && (days.length > 0 || hasRecent || started || clock);
  const search = (
    <TreeSearch
      tree={tree}
      leaves={leaves}
      label="Find a skill"
      placeholder="Find a skill, topic or concept"
      enterHint="Open"
      browseLabel="Browse the skill tree"
      onChoose={(id) => {
        const conceptId = tree.nodes.get(id)?.conceptId;
        if (conceptId) opened(conceptId);
        router.push(searchHref(tree, id, plantedIds));
      }}
      onBrowse={() => router.push("/tree")}
    />
  );

  return (
    <>
      {/* The Day/Night switch only shows once plants are drawn here, so it never does nothing. */}
      <AppHeader current="today" plants={!isNew} />
      <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <p className="sr-only" role="status" aria-live="polite">{announce}</p>

        {isNew ? (
          <div className="max-w-3xl pt-6 sm:pt-7">
            <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-balance sm:text-4xl">
              Start a skill you can keep
            </h1>
            <p className="mt-2 text-lg text-pretty text-ink-2">
              Practise with help as much as you like. A day later, LearningTo asks one question without help, so you know what you
              can really do.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-end sm:justify-between sm:gap-8 sm:pt-7">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 sm:block">
              <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-balance sm:text-4xl">Today</h1>
              <p className="text-ink-2 sm:mt-1">{todayLine(now)}</p>
            </div>
            {search}
          </div>
        )}

        {actionError && <Problem message={actionError} />}

        <div className={`mt-6 grid gap-6 ${side || isNew ? "lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start" : "max-w-3xl"}`}>
          {isNew && (
            // First in reading order so phones get the search near the top; beside the first session on wide screens.
            <section aria-labelledby="find-h" className="min-w-0 lg:col-start-2 lg:row-start-1 lg:rounded-xl lg:border lg:border-rule lg:bg-surface lg:p-4">
              <h2 id="find-h" className="sr-only lg:not-sr-only lg:font-display lg:text-lg lg:font-bold">Find a skill</h2>
              <p className="mb-3 hidden text-sm text-pretty text-ink-2 lg:mt-1 lg:block">
                Search every area, skill, topic and concept. Or look around the whole catalog first.
              </p>
              {search}
              <Link href="/tree" className={btn.quiet + " mt-1 min-h-11 px-0 text-sm"}>
                <BranchIcon size={16} />
                Browse the skill tree
              </Link>
            </section>
          )}
          <div className="flex min-w-0 flex-col gap-8 lg:col-start-1 lg:row-start-1">
            {isNew ? (
              <FirstSession skills={garden.catalog.filter((s) => !plantedIds.has(s.id))} busy={busy} onPlant={plant} />
            ) : (
              <>
                <TodayCard
                  due={due}
                  next={next}
                  nextAt={nextCheckAt(garden)}
                  welcome={welcomeBack(garden, now)}
                  planted={justPlot && due.length === 0 ? { title: justPlot.skill.title, concepts: justPlot.concepts.length } : null}
                  now={now}
                />
                <SkillBeds
                  beds={garden.beds}
                  catalog={garden.catalog}
                  now={now}
                  target={garden.desired_retention}
                  busy={busy}
                  justPlanted={due.length > 0 ? justPlanted : null}
                  onPlant={plant}
                  onOpen={opened}
                />
              </>
            )}
          </div>

          {side && (
            <div className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-start-1">
              <NextChecks days={days} />
              <RecentlyOpened recent={recentShown} placed={placed} tree={tree} now={now} onOpen={opened} />
              {started && <KeepGarden id={garden.learner.id} />}
              {clock && <DemoClock busy={busy} onSkip={skip} />}
            </div>
          )}
        </div>
      </main>
    </>
  );
}

function Wrap({ plants, children }: { plants: boolean; children: React.ReactNode }) {
  return (
    <>
      <AppHeader current="today" plants={plants} />
      <main className="mx-auto max-w-6xl px-4 sm:px-6">{children}</main>
    </>
  );
}
