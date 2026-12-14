"use client";
/**
 * Home: the skill tree. One selection drives the map, the list, the
 * breadcrumbs, search and the side panel, and it lives in the address bar so
 * refresh, sharing and Back all return to the same place. Learner history
 * stays in this browser and never goes into the link.
 */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loading, Problem } from "@/components/app/States";
import { KeepGarden } from "@/components/tree/KeepGarden";
import { useReducedMotion } from "@/components/plant/look";
import { api, ApiError } from "@/lib/api/client";
import { localZone, useLearner } from "@/lib/api/learner";
import { plantFor, whenDue } from "@/lib/api/plant";
import type { ApiGarden } from "@/lib/api/types";
import { downloadCheckEvent } from "@/lib/calendar";
import { HEALTH_LABEL, STAGE_LABEL, type GrowthStage, type HealthBand } from "@/lib/plant/lifecycle";
import { buildTree, countLine, KIND_LABEL, pathTo, progressByConcept, ROOT_ID } from "@/lib/tree/catalog";
import { layoutTree } from "@/lib/tree/geometry";
import { leafStatus, type LeafStatus } from "@/lib/tree/leaf";
import { loadRecent, recordRecent, SHOWN, type RecentEntry } from "@/lib/tree/recent";
import { btn, pct } from "@/lib/ui";
import { GroupPanel, LeafDetail, NodeRows, RecentPanel, SkillAction } from "./TreePanels";
import { TreeMap } from "./TreeMap";
import { TreeSearch } from "./TreeSearch";
import { BranchIcon, StageIcon } from "./StageGlyph";

type View = "tree" | "list";
const VIEW_KEY = "learningto.treeView";
const PARAM = "at";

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
  const [mapFocus, setMapFocus] = useState(0);
  const reducedMotion = useReducedMotion();
  const panelHeading = useRef<HTMLHeadingElement>(null);
  const focusPanel = useRef(false);

  const load = useCallback(
    async (lid: string) => {
      try {
        const g = await api.garden(lid);
        setGarden(g);
        setError(null);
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
    if (learnerId) {
      void load(learnerId);
      setRecent(loadRecent(learnerId));
    }
  }, [learnerId, load]);

  // The preferred view is remembered; narrow screens start in List for readable labels.
  useEffect(() => {
    const saved = localStorage.getItem(VIEW_KEY);
    if (saved === "tree" || saved === "list") setView(saved);
    else if (window.matchMedia("(max-width: 639px)").matches) setView("list");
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
  const geo = useMemo(() => (tree ? layoutTree(tree) : null), [tree]);
  const now = garden ? Date.parse(garden.now) : 0;
  const progress = useMemo(() => (garden ? progressByConcept(garden) : new Map()), [garden]);
  const leaves = useMemo(() => {
    const out = new Map<string, LeafStatus>();
    if (!tree || !garden) return out;
    for (const cid of tree.byConcept.keys()) out.set(cid, leafStatus(progress.get(cid), now, garden.desired_retention));
    return out;
  }, [tree, garden, progress, now]);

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
    (id: string, how: "map" | "panel" | "search" | "list" = "panel") => {
      if (!tree || !tree.nodes.has(id)) return;
      const node = tree.nodes.get(id)!;
      setNotice(null);
      setSelectedId(id);
      const url = new URL(window.location.href);
      if (id === ROOT_ID) url.searchParams.delete(PARAM);
      else url.searchParams.set(PARAM, id);
      if (url.href !== window.location.href) window.history.pushState(window.history.state, "", url);
      if (node.kind === "skill" && learnerId && node.conceptId) setRecent(recordRecent(learnerId, node.conceptId, now));
      setAnnounce(node.kind === "skill" ? `${node.title}. ${leaves.get(node.conceptId!)?.label ?? ""}` : `${node.title}. ${KIND_LABEL[node.kind]}. ${countLine(tree, id)}.`);
      if (how === "map") setMapFocus((t) => t + 1);
      // Search and recent rows hand focus to the destination, as the tree changes around it.
      focusPanel.current = how === "search" || how === "panel";
    },
    [tree, learnerId, now, leaves],
  );

  useEffect(() => {
    if (focusPanel.current) {
      focusPanel.current = false;
      panelHeading.current?.focus({ preventScroll: window.matchMedia("(min-width: 1024px)").matches });
    }
  }, [selectedId]);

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
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Couldn't plant that skill. Try again.");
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
  if (!garden || !tree || !geo) return <Wrap><Loading label="Growing your skill tree" /></Wrap>;

  const selected = tree.nodes.get(selectedId) ?? tree.nodes.get(ROOT_ID)!;
  const group = selected.kind === "skill" ? tree.nodes.get(selected.parentId!)! : selected;
  const crumbs = pathTo(tree, group.id);
  const catalogSkill = (id: string | null) => garden.catalog.find((s) => s.id === id) ?? null;
  const leafNode = selected.kind === "skill" ? selected : null;
  const started = garden.beds.some((b) => b.concepts.some((c) => c.memory));

  return (
    <main className="tree-frame pb-12">
      <p className="sr-only" role="status" aria-live="polite">{announce}</p>

      <div className="tree-top flex flex-col gap-4 pt-7 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="tree-title">Your skill tree</h1>
          <p className="mt-1.5 text-[15px] text-ink-2">Explore what you can learn and pick up where you left off.</p>
        </div>
        <TreeSearch tree={tree} leaves={leaves} onChoose={(id) => select(id, "search")} onBrowse={() => select(ROOT_ID, "search")} />
      </div>

      {actionError && <Problem message={actionError} />}
      {notice && (
        <p role="status" className="mt-3 rounded-lg border border-rule bg-surface px-4 py-2 text-sm text-ink-2">{notice}</p>
      )}

      <div className="tree-layout mt-6">
        <TodayCard garden={garden} now={now} busy={busy} onPlant={plant} />

        <section aria-label="Skill browser" className="tree-card tree-browser flex min-w-0 flex-col overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-rule/70 px-4 py-2.5">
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
            <div role="group" aria-label="View" className="tree-toggle">
              <button type="button" aria-pressed={view === "tree"} onClick={() => chooseView("tree")}>
                <BranchIcon size={13} /> Tree
              </button>
              <button type="button" aria-pressed={view === "list"} onClick={() => chooseView("list")}>
                <span aria-hidden="true">☰</span> List
              </button>
            </div>
          </div>

          {view === "tree" ? (
            <TreeMap
              tree={tree}
              geo={geo}
              selectedId={selected.id}
              leaves={leaves}
              recent={recent.slice(0, SHOWN).map((r) => r.conceptId)}
              onSelect={(id) => select(id, "map")}
              onShowList={(id) => {
                select(id, "list");
                chooseView("list");
              }}
              reducedMotion={reducedMotion}
              focusToken={mapFocus}
            />
          ) : (
            <div className="tree-list px-4 pb-4 pt-3">
              <h2 className="font-display text-xl font-bold">{group.kind === "root" ? "All skills" : group.title}</h2>
              <p className="mt-1"><span className="tree-count">{countLine(tree, group.id)}</span></p>
              {/* On wide screens the side panel carries this; in a phone's List view it is the only place. */}
              {group.kind === "subarea" && catalogSkill(group.skillId) && (
                <div className="lg:hidden">
                  <SkillAction skill={catalogSkill(group.skillId)!} busy={busy} onPlant={plant} />
                </div>
              )}
              <div className="mt-2">
                <NodeRows tree={tree} node={group} leaves={leaves} selectedId={selected.id} onSelect={(id) => select(id, "list")} />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-rule/70 px-4 py-2.5 text-[13px] text-ink-3">
            <span className="flex items-center gap-1.5"><BranchIcon size={13} /> Branch · group</span>
            <span className="flex items-center gap-1.5"><StageIcon stage="sapling" health="lush" size={16} /> Leaf · concept</span>
            <span className="flex items-center gap-1.5"><StageIcon stage={null} health={null} size={16} /> Not started</span>
            {recent.length > 0 && <span className="flex items-center gap-1.5"><span className="tree-recent-key" aria-hidden="true" /> Recently opened</span>}
            <Link href="/garden" className="ml-auto inline-flex min-h-6 items-center font-semibold text-grow hover:underline">How plants grow</Link>
          </div>
        </section>

        <div className="tree-side flex min-w-0 flex-col gap-4">
          {leafNode ? (
            <>
              <div className="tree-sheet-backdrop lg:hidden" aria-hidden="true" onClick={() => select(leafNode.parentId!, "list")} />
              <div className="tree-sheet">
                <LeafDetail
                  tree={tree}
                  node={leafNode}
                  leaf={leaves.get(leafNode.conceptId!)!}
                  concept={progress.get(leafNode.conceptId!)}
                  skill={catalogSkill(leafNode.skillId)!}
                  busy={busy}
                  onSelect={(id) => select(id, "panel")}
                  onClose={() => select(leafNode.parentId!, "panel")}
                  onPlant={plant}
                  onOpenAction={() => learnerId && recordRecent(learnerId, leafNode.conceptId!, now)}
                  headingRef={panelHeading}
                />
              </div>
            </>
          ) : (
            <div className={view === "list" ? "hidden lg:block" : ""}>
              <GroupPanel
                tree={tree}
                node={group}
                leaves={leaves}
                selectedId={selected.id}
                skill={group.kind === "subarea" ? catalogSkill(group.skillId) : null}
                busy={busy}
                onSelect={(id) => select(id, "panel")}
                onPlant={plant}
                headingRef={panelHeading}
              />
            </div>
          )}
          <RecentPanel tree={tree} recent={recent.slice(0, SHOWN)} leaves={leaves} now={now} onSelect={(id) => select(id, "panel")} />
          {started && <KeepGarden id={garden.learner.id} />}
          {garden.time_travel && garden.beds.length > 0 && (
            <details className="tree-card px-4 py-3">
              <summary className="tree-disclosure">Demo clock</summary>
              <p className="mt-1 text-sm text-ink-3">Skip forward to see how recall changes over time.</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {([[1, "1 day"], [7, "1 week"], [30, "1 month"], [120, "1 season"]] as const).map(([d, label]) => (
                  <button key={label} type="button" className={btn.secondary + " px-3 text-sm"} disabled={busy} onClick={() => skip(d)}>
                    Skip {label}
                  </button>
                ))}
              </div>
            </details>
          )}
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
function TodayCard({ garden, now, busy, onPlant }: { garden: ApiGarden; now: number; busy: boolean; onPlant: (id: string) => void }) {
  const due = garden.due.length;
  const all = garden.beds.flatMap((b) => b.concepts);
  const suggested = garden.beds.map((b) => b.concepts.find((c) => c.suggested)).find((c) => c !== undefined);
  const nextDue = all
    .map((c) => c.memory?.due_at)
    .filter((d): d is string => !!d)
    .map(Date.parse)
    .sort((a, b) => a - b)[0];
  const faintest = all
    .filter((c) => c.due)
    .map((c) => ({ c, s: plantFor(c, now, garden.desired_retention) }))
    .sort((a, b) => (a.s.recall ?? 1) - (b.s.recall ?? 1))[0];
  const starter = garden.beds.length === 0 ? garden.catalog.find((s) => !s.planted) : undefined;

  const action = btn.primary + " tree-today-action min-h-11 w-full text-[15px] font-semibold";
  let title: string;
  let body: React.ReactNode;
  let subject: { stage: GrowthStage | null; health: HealthBand | null; name: string; line: string } | null = null;
  let cta: React.ReactNode = null;
  if (due > 0) {
    title = `${due} recall ${due === 1 ? "check" : "checks"} ready`;
    body = "See what you can still recall on your own, without help.";
    if (faintest) {
      subject = {
        stage: faintest.s.stage,
        health: faintest.s.health,
        name: faintest.c.title,
        line: `Faintest · ${HEALTH_LABEL[faintest.s.health].toLowerCase()}, recall about ${pct(faintest.s.recall)}`,
      };
    }
    cta = <Link href="/check" className={action}>Start checks <span aria-hidden="true">→</span></Link>;
  } else if (starter) {
    title = "Every concept starts as a seed";
    body = "Open any branch to look around, or plant a first skill to start growing.";
    subject = { stage: "seed", health: null, name: starter.title, line: `${starter.concepts} ${starter.concepts === 1 ? "concept" : "concepts"} to plant` };
    cta = (
      <button type="button" className={action} disabled={busy} onClick={() => onPlant(starter.id)} aria-label={`Plant ${starter.title}`}>
        {busy ? "Planting…" : `Plant ${starter.title}`} <span aria-hidden="true">→</span>
      </button>
    );
  } else if (suggested) {
    const s = plantFor(suggested, now, garden.desired_retention);
    title = `Up next: ${suggested.title}`;
    body = nextDue ? `No checks due. Next check ${whenDue(nextDue, now)}.` : "Nothing is due. A good moment to grow something new.";
    subject = { stage: s.stage, health: suggested.memory ? s.health : null, name: suggested.title, line: STAGE_LABEL[s.stage] };
    cta = <Link href={`/practice/${suggested.id}`} className={action}>Start practice <span aria-hidden="true">→</span></Link>;
  } else {
    title = "You’re caught up";
    body = nextDue ? (
      <>
        Next check {whenDue(nextDue, now)}.{" "}
        <button type="button" className="inline-flex min-h-6 items-center font-medium text-sky underline underline-offset-4 hover:text-on-deck" onClick={() => downloadCheckEvent(nextDue, now)}>
          Add it to my calendar
        </button>
      </>
    ) : (
      "Nothing is due."
    );
  }
  return (
    <section aria-label="What to do now" className="tree-today">
      <p className="font-display text-[1.6rem] font-bold leading-[1.1] tracking-[-0.01em]">{title}</p>
      <p className="mt-2 text-[15px] leading-snug text-on-deck-2">{body}</p>
      {subject && (
        <div className="tree-today-subject">
          <span className="tree-today-plant" aria-hidden="true">
            <StageIcon stage={subject.stage} health={subject.health} size={30} />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-semibold text-on-deck">{subject.name}</span>
            <span className="block text-[13px] text-on-deck-2">{subject.line}</span>
          </span>
        </div>
      )}
      {cta && <div className="mt-4">{cta}</div>}
    </section>
  );
}

function Wrap({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto max-w-6xl px-6">{children}</main>;
}
