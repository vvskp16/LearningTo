"use client";
/**
 * Home: one app header, then today's mission beside the living tree (the page's
 * h1 and only saffron action), then progress (the action card, progress by area
 * and upcoming checks) and skill beds. The hero holds the page's only tree.
 */
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppHeader } from "@/components/app/AppHeader";
import { Loading, Problem } from "@/components/app/States";
import { DemoClock } from "@/components/tree/DemoClock";
import { HomeGarden } from "@/components/tree/HomeGarden";
import { KeepGarden } from "@/components/tree/KeepGarden";
import { TreeSearch } from "@/components/tree/TreeSearch";
import { api } from "@/lib/api/client";
import { isMissingLearner, localZone, useLearner } from "@/lib/api/learner";
import type { ApiGarden } from "@/lib/api/types";
import {
  areaSummaries,
  dueItems,
  nextCheckAt,
  nextCheckDays,
  placeConcepts,
  plural,
  searchHref,
  suggestedNext,
  todayLine,
  type Placed,
  type Suggestion,
} from "@/lib/home/today";
import { FIRST_SESSION_ID, SKILLS_ID, todayMission } from "@/lib/home/mission";
import { buildTree, progressByConcept } from "@/lib/tree/catalog";
import { leafStatus, type LeafStatus } from "@/lib/tree/leaf";
import { loadRecent, recordRecent, SHOWN, type RecentEntry } from "@/lib/tree/recent";
import { btn } from "@/lib/ui";
import { AreaProgress } from "./AreaProgress";
import { FirstSession } from "./FirstSession";
import { MISSION_HEADING_ID, TreeHero } from "./TreeHero";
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
        if (isMissingLearner(e)) reset();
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

  // Links such as /check's "Choose a skill" (/#first-h) arrive before Today has drawn, so the
  // browser cannot scroll to them. Once the data is in, go to that heading and focus it, once.
  const hashDone = useRef(false);
  useEffect(() => {
    if (!garden || hashDone.current) return;
    hashDone.current = true;
    const id = window.location.hash.slice(1);
    if (id !== FIRST_SESSION_ID && id !== SKILLS_ID) return;
    const el = document.getElementById(id);
    if (!el) return;
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" });
    el.focus({ preventScroll: true });
  }, [garden]);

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
  const justNext = justFirst && placed.get(justFirst.id);
  // A skill planted moments ago leads; otherwise a missed check to relearn, then the API's suggestion.
  const next: Suggestion | null = justNext ? { ...justNext, reason: "next" } : suggestedNext(garden, now);
  const days = nextCheckDays(garden, now);
  const started = garden.beds.some((b) => b.concepts.some((c) => c.memory));
  const recentShown = recent.slice(0, SHOWN);
  const hasRecent = recentShown.some((r) => tree.byConcept.has(r.conceptId));
  const clock = garden.time_travel && !isNew;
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

  const mission = todayMission({ garden, now, next });

  return (
    <>
      {/* The Day/Night switch only shows once plants are drawn here, so it never does nothing. */}
      <AppHeader current="today" plants={!isNew} skip={{ href: `#${MISSION_HEADING_ID}`, label: "Skip to today's task" }} />
      <main>
        <TreeHero garden={garden} mission={mission} date={todayLine(now)} />
        <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <p className="sr-only" role="status" aria-live="polite">{announce}</p>

          <div className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between sm:gap-8 sm:pt-8">
            <h2 className="font-display text-2xl font-bold leading-tight">{isNew ? "Explore skills" : "Your progress"}</h2>
            {search}
          </div>

          {actionError && <Problem message={actionError} />}

          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            {/* The hero holds the page's one tree; here the main column takes the next step and the side column says where things stand. */}
            <div className="min-w-0">
              {isNew ? (
                <FirstSession skills={garden.catalog.filter((s) => !plantedIds.has(s.id))} busy={busy} onPlant={plant} />
              ) : (
                <TodayCard
                  due={due}
                  next={next}
                  nextAt={nextCheckAt(garden)}
                  planted={justPlot && due.length === 0 ? { title: justPlot.skill.title, concepts: justPlot.concepts.length } : null}
                  now={now}
                />
              )}
              {/* The 3D tree: drag or use the buttons to turn it, pinch or + / − to zoom, pick an area or concept to fly into that branch. */}
              {/* A learner with nothing planted has nothing to show on it, and "Your first session" already offers the same choice. */}
              {!isNew && (
                <div className="mt-6">
                  <HomeGarden garden={garden} tree={tree} leaves={leaves} recent={recent} next={next?.concept.id} onOpen={opened} />
                </div>
              )}
            </div>
            <div className="flex min-w-0 flex-col gap-4">
              <AreaProgress areas={areaSummaries(tree, leaves)} />
              {!isNew && <NextChecks days={days} />}
              {hasRecent && <RecentlyOpened recent={recentShown} placed={placed} tree={tree} now={now} onOpen={opened} />}
              {started && <KeepGarden id={garden.learner.id} />}
              {clock && <DemoClock busy={busy} onSkip={skip} />}
            </div>
          </div>
          {!isNew && (
            <div className="mt-8">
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
