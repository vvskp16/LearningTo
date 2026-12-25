"use client";
/**
 * Home: the island planet of every skill, with today's task beside it. One selection drives the map, the list, the
 * breadcrumbs, search and the side panel, and it lives in the address bar so
 * refresh, sharing and Back all return to the same place. Learner history
 * stays in this browser and never goes into the link.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Loading, Problem } from "@/components/app/States";
import { DemoClock } from "@/components/tree/DemoClock";
import { KeepGarden } from "@/components/tree/KeepGarden";
import { HomeAccount } from "@/components/account/HomeAccount";
import { currentAccount } from "@/lib/auth/account";
import { useReducedMotion } from "@/components/plant/look";
import { api } from "@/lib/api/client";
import { conceptCheckAt } from "@/lib/api/garden";
import { isMissingLearner, localZone, useLearner } from "@/lib/api/learner";
import { plantFor, whenDue } from "@/lib/api/plant";
import type { ApiGarden } from "@/lib/api/types";
import { downloadCheckEvent } from "@/lib/calendar";
import type { GrowthStage, HealthBand } from "@/lib/plant/lifecycle";
import { stageWord } from "@/lib/plant/stage-words";
import { checksReady, continueChecks, FIRST_SESSION_ID, startChecks } from "@/lib/home/mission";
import { unfinishedRun } from "@/lib/learn/run";
import { nextCheckDays } from "@/lib/home/today";
import { FirstSession } from "@/components/home/FirstSession";
import { NextChecks } from "@/components/home/SidePanels";
import { RecallList } from "@/components/recall/RecallNudge";
import { statusPhrase } from "@/lib/plant/status";
import { buildTree, countLine, KIND_LABEL, pathTo, progressByConcept, ROOT_ID } from "@/lib/tree/catalog";
import { leafStatus, type LeafStatus } from "@/lib/tree/leaf";
import { conceptRelations, softNeedsLine } from "@/lib/tree/relations";
import { loadRecent, recordRecent, SHOWN, type RecentEntry } from "@/lib/tree/recent";
import { btn } from "@/lib/ui";
import { GroupPanel, LeafDetail, NodeRows, RecentPanel, SkillAction } from "./TreePanels";
import { IslandPlanet } from "@/components/planet/IslandPlanet";
import { TreeSearch } from "./TreeSearch";
import { TreeHud } from "./TreeHud";
import { BranchIcon, StageIcon } from "./StageGlyph";

type View = "tree" | "list";
type How = "map" | "panel" | "search" | "list";
const VIEW_KEY = "learningto.treeView";
const PARAM = "at";
/** Below this width a skill's details open as a modal bottom sheet; above it they sit in the side column. */
const NARROW = "(max-width: 1023px)";

function isNarrow() {
  return window.matchMedia(NARROW).matches;
}
function useNarrow(): boolean {
  return useSyncExternalStore(
    (fn) => {
      const mq = window.matchMedia(NARROW);
      mq.addEventListener("change", fn);
      return () => mq.removeEventListener("change", fn);
    },
    isNarrow,
    () => false,
  );
}

/**
 * Makes everything outside `keep` inert (unfocusable, hidden from assistive
 * technology, not clickable) and returns a function that undoes it. The
 * sheet's backdrop stays clickable, and live regions stay reachable so
 * announcements made from inside the sheet are heard.
 */
function inertOutside(keep: HTMLElement): () => void {
  const changed: HTMLElement[] = [];
  for (let el: HTMLElement | null = keep; el && el !== document.body; el = el.parentElement) {
    for (const sib of Array.from(el.parentElement?.children ?? [])) {
      if (sib === el || !(sib instanceof HTMLElement) || sib.inert) continue;
      if (sib.matches("script, style, next-route-announcer, [data-sheet-backdrop], [aria-live], [role=status], [role=alert]")) continue;
      sib.inert = true;
      changed.push(sib);
    }
  }
  return () => changed.forEach((el) => (el.inert = false));
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function visible(el: HTMLElement | null): el is HTMLElement {
  return !!el && el.getClientRects().length > 0;
}

function readAt(): string {
  return new URL(window.location.href).searchParams.get(PARAM) ?? ROOT_ID;
}

export function SkillTreeHome() {
  const { learnerId, error: learnerError, reset } = useLearner();
  const [garden, setGarden] = useState<ApiGarden | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(ROOT_ID);
  const [notice, setNotice] = useState<string | null>(null);
  const [view, setView] = useState<View>("tree");
  const [recent, setRecent] = useState<RecentEntry[]>([]);
  const [announce, setAnnounce] = useState("");
  const reducedMotion = useReducedMotion();
  const narrow = useNarrow();
  // Where focus goes after a selection renders: the new level's heading, the sheet, or back to what opened the sheet.
  const panelHeading = useRef<HTMLHeadingElement>(null);
  const listHeading = useRef<HTMLHeadingElement>(null);
  const leafHeading = useRef<HTMLHeadingElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const focusAfter = useRef<How | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const sheetOpenRef = useRef(false);

  const load = useCallback(
    async (lid: string) => {
      try {
        const g = await api.garden(lid);
        setGarden(g);
        setError(null);
        const tz = localZone();
        if (g.learner.timezone !== tz) void api.setTimezone(lid, tz).catch(() => {});
      } catch (e) {
        if (isMissingLearner(e)) reset();
        else setError(e instanceof Error ? e.message : "Something went wrong.");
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

  // The preferred view is remembered; narrow screens start in List for readable labels.
  useEffect(() => {
    const saved = localStorage.getItem(VIEW_KEY);
    if (saved === "tree" || saved === "list") setView(saved);
    // A link to one concept (from Today) opens on the tree, so the plant is seen where it grows; other phone links start in List.
    else if (window.matchMedia("(max-width: 639px)").matches && !readAt().startsWith("k-")) setView("list");
  }, []);
  const chooseView = (v: View) => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* a preference only */
    }
  };

  const tree = useMemo(() => (garden ? buildTree(garden.catalog) : null), [garden]);
  const now = garden ? Date.parse(garden.now) : 0;
  const router = useRouter();
  const progress = useMemo(() => (garden ? progressByConcept(garden) : new Map()), [garden]);
  const leaves = useMemo(() => {
    const out = new Map<string, LeafStatus>();
    if (!tree || !garden) return out;
    for (const cid of tree.byConcept.keys()) out.set(cid, leafStatus(progress.get(cid), now, garden.desired_retention));
    return out;
  }, [tree, garden, progress, now]);

  // "Needs <X> first": a soft hint on concepts not practised yet, whose prerequisites are not either.
  const needs = useMemo(() => {
    const out = new Map<string, string>();
    const practised = (id: string) => {
      const st = leaves.get(id)?.stage;
      return !!st && st !== "seed";
    };
    for (const [cid, leaf] of leaves) {
      const line = softNeedsLine(leaf, conceptRelations(cid, progress, practised).unpractised);
      if (line) out.set(cid, line);
    }
    return out;
  }, [leaves, progress]);

  // ---- selection, kept in the address bar
  useEffect(() => {
    if (!tree) return;
    const sync = () => {
      const at = readAt();
      if (tree.nodes.has(at)) {
        setSelectedId(at);
      } else {
        // A stale link: fall back to the overview and say so, rather than show nothing.
        setSelectedId(ROOT_ID);
        setNotice("That part of the tree isn’t available any more. Showing all skills.");
        const url = new URL(window.location.href);
        url.searchParams.delete(PARAM);
        window.history.replaceState(window.history.state, "", url);
      }
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [tree]);

  const select = useCallback(
    (id: string, how: How = "panel") => {
      if (!tree || !tree.nodes.has(id)) return;
      const node = tree.nodes.get(id)!;
      // Remember what opened the phone sheet, so closing it can hand focus back.
      if (node.kind === "skill" && isNarrow() && !sheetOpenRef.current) {
        const active = document.activeElement;
        opener.current = active instanceof HTMLElement && active !== document.body ? active : null;
      }
      setNotice(null);
      setSelectedId(id);
      const url = new URL(window.location.href);
      if (id === ROOT_ID) url.searchParams.delete(PARAM);
      else url.searchParams.set(PARAM, id);
      if (url.href !== window.location.href) window.history.pushState(window.history.state, "", url);
      if (node.kind === "skill" && learnerId && node.conceptId) setRecent(recordRecent(learnerId, node.conceptId, now));
      setAnnounce(node.kind === "skill" ? `${node.title}. ${leaves.get(node.conceptId!)?.label ?? ""}` : `${node.title}. ${KIND_LABEL[node.kind]}. ${countLine(tree, id)}.`);
      // Every other way of choosing hands focus to the new level's heading, as the content changes around it.
      focusAfter.current = how;
      setFocusTick((t) => t + 1);
    },
    [tree, learnerId, now, leaves],
  );

  const leafSelected = tree?.nodes.get(selectedId)?.kind === "skill";
  // On the tree a phone's sheet starts as a peek over the lower part of the scene and is not modal until expanded.
  const [expanded, setExpanded] = useState(false);
  useEffect(() => setExpanded(false), [selectedId]);
  const peek = leafSelected && narrow && view === "tree" && !expanded;
  const sheetOpen = leafSelected && narrow && !peek;

  // Bring the scene to the top of the screen, so the tree shows above the peeking sheet.
  useEffect(() => {
    if (!peek) return;
    const el = document.querySelector(".tree-browser");
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 8 });
  }, [peek, selectedId]);

  // While the phone sheet is open the rest of the page is inert, so Tab and screen readers stay inside it.
  useEffect(() => {
    sheetOpenRef.current = sheetOpen;
    if (!sheetOpen || !sheetRef.current) return;
    return inertOutside(sheetRef.current);
  }, [sheetOpen]);

  const prevSheet = useRef(false);
  const prevSelected = useRef(selectedId);
  useEffect(() => {
    const how = focusAfter.current;
    focusAfter.current = null;
    const wasSheet = prevSheet.current;
    const moved = prevSelected.current !== selectedId;
    prevSheet.current = sheetOpen;
    prevSelected.current = selectedId;
    const wide = !isNarrow();

    if (sheetOpen) {
      // Opening the sheet by any route (a row, a marker, search, Back or a link) puts focus on its heading.
      if (!wasSheet || how) leafHeading.current?.focus({ preventScroll: true });
      return;
    }
    if (wasSheet && (moved || how)) {
      // Closing it returns focus to the row or marker that opened it.
      const back = opener.current;
      opener.current = null;
      if (back?.isConnected && !back.closest("[inert]") && visible(back)) {
        back.focus();
        return;
      }
    }
    if (!how || how === "map") return;
    if (leafSelected) {
      leafHeading.current?.focus({ preventScroll: wide });
      return;
    }
    // The heading of the level the learner was working in: the list's own, or the side panel's.
    const first = how === "list" || (how !== "panel" && view === "list") ? listHeading.current : panelHeading.current;
    const other = first === listHeading.current ? panelHeading.current : listHeading.current;
    (visible(first) ? first : visible(other) ? other : null)?.focus({ preventScroll: wide });
  }, [focusTick, selectedId, sheetOpen, leafSelected, view]);

  // A modal sheet keeps Tab inside it, wrapping from the last control to the first.
  const trapTab = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!sheetOpen || e.key !== "Tab" || !sheetRef.current) return;
    const items = Array.from(sheetRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(visible);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === leafHeading.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  // Escape closes a skill's details and returns to its group, as the close button does.
  useEffect(() => {
    if (!tree) return;
    const node = tree.nodes.get(selectedId);
    if (node?.kind !== "skill") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest(".tree-search")) return;
      select(node.parentId!, "panel");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tree, selectedId, select]);

  // Links such as /check's "Choose a skill" (/#first-h) arrive before the page has drawn, so the
  // browser cannot scroll to them. Once the data is in, go to that heading and focus it, once.
  const hashDone = useRef(false);
  useEffect(() => {
    if (!garden || hashDone.current) return;
    hashDone.current = true;
    if (window.location.hash.slice(1) !== FIRST_SESSION_ID) return;
    const el = document.getElementById(FIRST_SESSION_ID);
    if (!el) return;
    el.scrollIntoView({ block: "start", behavior: reducedMotion ? "auto" : "smooth" });
    el.focus({ preventScroll: true });
  }, [garden, reducedMotion]);

  const plant = async (skillId: string) => {
    if (!learnerId || !tree) return;
    setBusy(true);
    setActionError(null);
    try {
      const plot = await api.plant(learnerId, skillId);
      await load(learnerId);
      // Land on the skill it suggests starting with, ready to try.
      const first = plot.suggested ?? plot.concepts[0]?.id;
      const id = first ? tree.byConcept.get(first) : undefined;
      select(id ?? `s-${skillId}`, "search");
      // Replaces the selection's own announcement, which would repeat the old "Not started".
      const n = plot.concepts.length;
      setAnnounce(`Planted ${plot.skill.title}: ${n} ${n === 1 ? "concept is now a seed" : "concepts are now seeds"}.`);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Couldn't plant that skill. Try again.");
    } finally {
      setBusy(false);
    }
  };

  // The bubble over a plant on the map: the same action its card offers, one press away.
  const act = (id: string) => {
    const node = tree?.nodes.get(id);
    if (!node?.conceptId) return;
    const concept = progress.get(node.conceptId);
    if (!concept) {
      if (node.skillId) void plant(node.skillId);
      return;
    }
    if (learnerId) recordRecent(learnerId, node.conceptId, now);
    router.push(concept.due ? `/check?concept=${concept.id}` : `/learn?concept=${concept.id}`);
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
  if (!garden || !tree) return <Wrap><Loading label="Opening your garden" /></Wrap>;

  const selected = tree.nodes.get(selectedId) ?? tree.nodes.get(ROOT_ID)!;
  const group = selected.kind === "skill" ? tree.nodes.get(selected.parentId!)! : selected;
  const crumbs = pathTo(tree, group.id);
  const catalogSkill = (id: string | null) => garden.catalog.find((s) => s.id === id) ?? null;
  const leafNode = selected.kind === "skill" ? selected : null;
  const night = view === "tree";
  // A skill's panel, or one of its islands, offers that skill's Plant or Open, so an island is one tap from either.
  // With a concept open, its own card carries the action instead, so the skill is never offered twice.
  const panelSkill = !leafNode && (group.kind === "subarea" || group.kind === "topic") ? catalogSkill(group.skillId) : null;
  const shownSkillId = leafNode ? leafNode.skillId : panelSkill?.id;
  const started = garden.beds.some((b) => b.concepts.some((c) => c.memory));
  // A garden saved to an account has no private link to keep (design-system "Bringing learners back").
  const signedIn = typeof window !== "undefined" && currentAccount() !== null;

  return (
    <main className={"page page-main tree-main" + (night ? " tree-night" : "")} data-look={night ? "night" : undefined} data-peek={peek ? "true" : undefined}>
      <p className="sr-only" role="status" aria-live="polite">{announce}</p>

      <div className="tree-top flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title">Your garden</h1>
          <p className="page-lede">Explore what you can learn and pick up where you left off.</p>
        </div>
        <TreeSearch tree={tree} leaves={leaves} onChoose={(id) => select(id, "search")} onBrowse={() => select(ROOT_ID, "search")} />
      </div>

      {actionError && !sheetOpen && <Problem message={actionError} />}
      {notice && (
        <p role="status" className="card mt-3 text-sm text-ink-2">{notice}</p>
      )}

      <div className="tree-layout mt-6" data-info={leafNode ? "open" : undefined} data-view={view}>
        <section aria-label="Skill browser" className="card-flush tree-browser flex min-w-0 flex-col overflow-hidden">
          <div className="tree-bar flex flex-wrap items-center gap-2 border-b border-rule/70 px-4 py-2.5">
            <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
              <ol className="flex flex-wrap items-center gap-1 text-sm">
                {crumbs.map((c, i) => (
                  <li key={c.id} className="flex items-center gap-1">
                    {i > 0 && <span aria-hidden="true" className="text-ink-3">›</span>}
                    {i === crumbs.length - 1 && !leafNode ? (
                      <span aria-current="location" className="px-1 font-semibold text-ink">{c.title}</span>
                    ) : (
                      <button type="button" className="inline-flex min-h-6 items-center rounded px-1 text-ink-2 hover:text-link hover:underline" onClick={() => select(c.id, "list")}>{c.title}</button>
                    )}
                  </li>
                ))}
                {leafNode && (
                  <li className="flex items-center gap-1">
                    <span aria-hidden="true" className="text-ink-3">›</span>
                    <span aria-current="location" className="px-1 font-semibold text-ink">{leafNode.title}</span>
                  </li>
                )}
              </ol>
            </nav>
            {night && <TreeHud tree={tree} leaves={leaves} at={selected.id} />}
            <div role="group" aria-label="View" className="tree-toggle">
              <button type="button" aria-pressed={view === "tree"} onClick={() => chooseView("tree")}>
                <BranchIcon size={13} /> Map
              </button>
              <button type="button" aria-pressed={view === "list"} onClick={() => chooseView("list")}>
                <span aria-hidden="true">☰</span> List
              </button>
            </div>
          </div>

          {view === "tree" ? (
            <IslandPlanet
              tree={tree}
              selectedId={selected.id}
              leaves={leaves}
              needs={needs}
              onSelect={(id) => select(id, "map")}
              onAct={act}
              reducedMotion={reducedMotion}
              card={null}
              memoryKey={learnerId ? `learningto.gardenSeen.${learnerId}` : undefined}
            />
          ) : (
            <div className="tree-list px-4 pb-4 pt-3">
              <h2 ref={listHeading} tabIndex={-1} className="font-display text-xl font-bold outline-none">{group.kind === "root" ? "All skills" : group.title}</h2>
              <p className="mt-1"><span className="tree-count">{countLine(tree, group.id)}</span></p>
              {/* On wide screens the side panel carries this; in a phone's List view it is the only place. */}
              {panelSkill && (
                <div className="lg:hidden">
                  <SkillAction skill={panelSkill} busy={busy} onPlant={plant} />
                </div>
              )}
              <div className="mt-2">
                <NodeRows tree={tree} node={group} leaves={leaves} selectedId={selected.id} onSelect={(id) => select(id, "list")} />
              </div>
            </div>
          )}

          <div className="tree-foot flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-rule/70 px-4 py-2.5 text-caption text-ink-3">
            {/* Each row already names its plant's stage in words, so the home needs no key; the plants are explained on one page. */}
            <Link href="/garden" className="ml-auto inline-flex min-h-6 items-center font-semibold text-grow hover:underline">What the plants mean</Link>
          </div>
        </section>

        {/* On wide screens the planet keeps the left and this pane fills the right; elsewhere it dissolves into the grid. */}
        <div className="tree-pane">
        {leafNode && (
          <div className="tree-info" data-glass={view === "tree" ? "true" : undefined} data-peek={peek ? "true" : undefined}>
            {!peek && <div className="tree-sheet-backdrop lg:hidden" data-sheet-backdrop aria-hidden="true" onClick={() => select(leafNode.parentId!, "panel")} />}
            <div
              ref={sheetRef}
              className="tree-sheet"
              role={sheetOpen ? "dialog" : undefined}
              aria-modal={sheetOpen ? true : undefined}
              aria-labelledby={sheetOpen ? "tree-leaf-h" : undefined}
              onKeyDown={trapTab}
            >
              {sheetOpen && actionError && <Problem message={actionError} />}
              <LeafDetail
                tree={tree}
                node={leafNode}
                leaf={leaves.get(leafNode.conceptId!)!}
                concept={progress.get(leafNode.conceptId!)}
                skill={catalogSkill(leafNode.skillId)!}
                relations={conceptRelations(leafNode.conceptId!, progress, (id) => {
                  const st = leaves.get(id)?.stage;
                  return !!st && st !== "seed";
                })}
                busy={busy}
                onSelect={(id) => select(id, "panel")}
                onClose={() => select(leafNode.parentId!, "panel")}
                onPlant={plant}
                onOpenAction={() => learnerId && recordRecent(learnerId, leafNode.conceptId!, now)}
                headingRef={leafHeading}
                glass={view === "tree"}
                peek={peek}
                onToggleSheet={narrow && view === "tree" ? () => setExpanded((e) => !e) : undefined}
              />
            </div>
          </div>
        )}

        {garden.beds.length === 0 ? (
          <div className="tree-today">
            <FirstSession skills={garden.catalog.filter((s) => !s.planted && s.id !== shownSkillId)} busy={busy} onPlant={plant} />
          </div>
        ) : (
          <TodayCard garden={garden} now={now} learnerId={learnerId} onChanged={() => (learnerId ? load(learnerId) : undefined)} />
        )}

        <div className="tree-side flex min-w-0 flex-col gap-4">
          {/* Always here: an old garden link opened on a new device says so even before anything is planted. */}
          <HomeAccount garden={garden} now={now} started={started} />
          <div className={view === "list" || leafNode ? "hidden lg:block" : ""}>
            <GroupPanel
              tree={tree}
              node={group}
              leaves={leaves}
              selectedId={selected.id}
              skill={panelSkill}
              busy={busy}
              onSelect={(id) => select(id, "panel")}
              onPlant={plant}
              headingRef={panelHeading}
            />
          </div>
          <NextChecks days={nextCheckDays(garden, now)} />
          <RecentPanel tree={tree} recent={recent.slice(0, SHOWN)} leaves={leaves} now={now} onSelect={(id) => select(id, "panel")} />
          {started && !signedIn && <KeepGarden id={garden.learner.id} />}
          {garden.time_travel && garden.beds.length > 0 && <DemoClock busy={busy} onSkip={skip} />}
        </div>
        </div>
      </div>
    </main>
  );
}

/**
 * What to do now: due checks first, then the suggestion, then the next check.
 * It sits beside the tree on wide screens and above it on phones, and shows
 * the plant it is about, so the action reads as part of the garden.
 */
function TodayCard({
  garden,
  now,
  learnerId,
  onChanged,
}: {
  garden: ApiGarden;
  now: number;
  learnerId: string | null;
  onChanged: () => Promise<void> | void;
}) {
  const due = garden.due.length;
  const all = garden.beds.flatMap((b) => b.concepts);
  // A run left part-way is continued, not replaced by a fresh three (follow-up review N5). Read after mount,
  // since the run lives in this tab's session storage.
  const [open, setOpen] = useState<{ id: string; left: number } | null>(null);
  useEffect(() => {
    setOpen(learnerId ? unfinishedRun(learnerId, new Set(all.filter((c) => c.due).map((c) => c.id))) : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [learnerId, garden]);
  const suggested = garden.beds.map((b) => b.concepts.find((c) => c.suggested)).find((c) => c !== undefined);
  // The next check still to come: a check that is ready now (an away skill's) is not "next" (review N14).
  const nextDue = garden.beds
    .flatMap((b) => b.concepts.filter((c) => !c.due).map((c) => conceptCheckAt(c, b)))
    .filter((d): d is number => d !== null)
    .sort((a, b) => a - b)[0];
  const dueConcepts = garden.due.flatMap(
    (d) => garden.beds.find((b) => b.skill.id === d.skill_id)?.concepts.find((c) => c.id === d.concept_id) ?? [],
  );
  // "Faded" only describes a concept that had held a check (Blossom or beyond) and is now due.
  const faintest = all
    .filter((c) => c.due)
    .map((c) => ({ c, s: plantFor(c, now, garden.desired_retention) }))
    .filter(({ s }) => s.stage === "blossom" || s.stage === "green-fruit" || s.stage === "ripe-fruit")
    .sort((a, b) => (a.s.recall ?? 1) - (b.s.recall ?? 1))[0];

  const action = btn.primary + " tree-today-action min-h-11 w-full text-ui font-semibold";
  let title: string;
  let body: React.ReactNode;
  let subject: { stage: GrowthStage | null; health: HealthBand | null; name: string; line: string } | null = null;
  let cta: React.ReactNode = null;
  if (due > 0) {
    title = open ? `${checksReady(open.left).replace(/ ready$/, "")} left in this run` : checksReady(due);
    body = "See what you can still recall on your own, without help.";
    // With the nudges below, each due concept shows its own plant, so the single "Most faded" line is left out.
    if (faintest && !learnerId) {
      subject = {
        stage: faintest.s.stage,
        health: faintest.s.health,
        name: faintest.c.title,
        line: `Most faded: ${statusPhrase(faintest.c, faintest.s)}`,
      };
    }
    cta = open ? (
      <Link href={`/check?run=${open.id}`} className={action}>{continueChecks(open.left)}</Link>
    ) : (
      <Link href="/check" className={action}>{startChecks(due)}</Link>
    );
  } else if (suggested) {
    const s = plantFor(suggested, now, garden.desired_retention);
    title = `Up next: ${suggested.title}`;
    body = nextDue ? `No checks due. Next check ${whenDue(nextDue, now)}.` : "Nothing is due. A good moment to grow something new.";
    subject = { stage: s.stage, health: suggested.memory ? s.health : null, name: suggested.title, line: stageWord(s.stage) };
    cta = <Link href={`/learn?concept=${suggested.id}`} className={action}>Start practice <span aria-hidden="true">→</span></Link>;
  } else {
    title = "You’re caught up";
    body = nextDue ? (
      <>
        Next check {whenDue(nextDue, now)}.{" "}
        <button type="button" className="inline-flex min-h-6 items-center font-medium text-link underline underline-offset-4 hover:text-ink" onClick={() => downloadCheckEvent(nextDue, now)}>
          Add it to my calendar
        </button>
      </>
    ) : (
      "Nothing is due."
    );
  }
  return (
    <section aria-labelledby="today-h" className="card tree-today">
      <h2 id="today-h" tabIndex={-1} className="font-display text-2xl font-semibold leading-[1.15] tracking-[-0.01em] outline-none">{title}</h2>
      <p className="mt-2 text-ui leading-snug text-ink-2">{body}</p>
      {subject && (
        <div className="tree-today-subject">
          <span className="tree-today-plant" aria-hidden="true">
            <StageIcon stage={subject.stage} health={subject.health} size={30} />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-semibold text-ink">{subject.name}</span>
            <span className="block text-caption text-ink-3">{subject.line}</span>
          </span>
        </div>
      )}
      {cta && <div className="mt-4">{cta}</div>}
      {learnerId && (
        <RecallList
          concepts={dueConcepts}
          away={garden.away}
          waiting={garden.waiting}
          learnerId={learnerId}
          onChanged={onChanged}
          icon={(c) => {
            const s = plantFor(c, now, garden.desired_retention);
            return <StageIcon stage={s.stage} health={s.health} size={20} />;
          }}
        />
      )}
    </section>
  );
}

function Wrap({ children }: { children: React.ReactNode }) {
  return <main className="page page-main">{children}</main>;
}
