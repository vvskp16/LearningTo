"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useReducedMotion } from "@/components/plant/look";
import type { ApiGarden } from "@/lib/api/types";
import { pathTo, type SkillTree, type TreeNode } from "@/lib/tree/catalog";
import { GARDEN_PALETTE, type BotanicalPart, type GardenPalette } from "@/lib/tree/garden-art";
import { focusConcepts, gardenProgress, gardenRecents, type GardenProgress } from "@/lib/tree/garden-progress";
import { layoutTree, type TreeGeometry } from "@/lib/tree/geometry";
import type { LeafStatus } from "@/lib/tree/leaf";
import type { RecentEntry } from "@/lib/tree/recent";
import { BranchIcon, StageIcon, StageMark } from "./StageGlyph";
import { KEY_STAGES, stageWord } from "@/lib/plant/stage-words";
import "./home-garden.css";

const GardenScene = dynamic(() => import("./GardenScene").then((module) => module.GardenScene), { ssr: false });
const STAGES = KEY_STAGES.filter((s) => s !== null).map((s) => [s, stageWord(s)] as const);
const PARTS: BotanicalPart[] = ["leaf", "flower", "fruit"];
const MIN_ZOOM = 0.75;
const MAX_ZOOM = 2.4;
const PALETTE_KEY = "learningto.treePalette";

interface Props {
  garden: ApiGarden;
  tree: SkillTree;
  leaves: ReadonlyMap<string, LeafStatus>;
  recent: readonly RecentEntry[];
  next: string | undefined;
  onOpen: (id: string) => void;
}

export function HomeGarden({ garden, tree, leaves, recent, next, onOpen }: Props) {
  const [selected, setSelected] = useState(tree.rootId);
  const [available, setAvailable] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [authoring, setAuthoring] = useState(false);
  const [palette, setPalette] = useState(GARDEN_PALETTE);
  const reducedMotion = useReducedMotion();
  const geometry = useMemo(() => layoutTree(tree), [tree]);
  const recentIds = useMemo(() => gardenRecents(tree, garden, recent), [tree, garden, recent]);
  const recentSet = useMemo(() => new Set(recentIds), [recentIds]);
  const progress = useMemo(() => gardenProgress(tree, leaves, recentSet), [tree, leaves, recentSet]);
  const featured = useMemo(() => focusConcepts(tree, garden, recentIds, next), [tree, garden, recentIds, next]);
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const node = tree.nodes.get(selected) ?? tree.nodes.get(tree.rootId)!;
  const overview = node.kind === "root";
  const parent = node.parentId ? tree.nodes.get(node.parentId) : undefined;
  const currentLeaf = node.conceptId ? leaves.get(node.conceptId) : undefined;

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tree-style") !== "1") return;
    setAuthoring(true);
    try {
      const saved = JSON.parse(localStorage.getItem(PALETTE_KEY) ?? "null") as GardenPalette | null;
      if (saved && PARTS.every((part) => /^#[a-f\d]{6}$/i.test(saved[part]?.color) && saved[part].scale >= 0.25 && saved[part].scale <= 2.5)) setPalette(saved);
    } catch { /* Authoring is optional even if browser storage is unavailable. */ }
  }, []);
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    heading.current?.focus({ preventScroll: true });
  }, [selected]);
  const zoomBy = useCallback((factor: number) => setZoom((last) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, last * factor))), []);
  const rotate = useCallback((radians: number) => setRotation((last) => (last + radians) % (2 * Math.PI)), []);
  const visit = useCallback((id: string) => {
    if (id === selected) return;
    const target = tree.nodes.get(id);
    if (!target) return;
    moveFocus.current = true;
    setSelected(id);
    setRotation(0);
    setZoom(1);
    if (target.conceptId) onOpen(target.conceptId);
  }, [tree, selected, onOpen]);

  const totals = progress.get(node.id)!;
  const applyPalette = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next = {} as GardenPalette;
    for (const part of PARTS) {
      const color = String(data.get(`${part}-color`));
      const scale = Number(data.get(`${part}-scale`));
      next[part] = { color, scale };
    }
    setPalette(next);
    try { localStorage.setItem(PALETTE_KEY, JSON.stringify(next)); } catch { /* The preview still updates. */ }
  };

  return (
    <section className="home-garden" aria-labelledby="home-garden-title">
      <div className="home-garden-heading">
        <h2 id="home-garden-title" className="font-display text-2xl font-bold">Your skill tree</h2>
        <Link href={overview ? "/tree" : `/tree?at=${encodeURIComponent(node.id)}`} className="home-garden-link">Full skill tree</Link>
      </div>
      <div className="home-garden-stage" data-renderer={available ? "3d" : "2d"}>
        <GardenSilhouette geometry={geometry} tree={tree} leaves={leaves} />
        <GardenScene
          tree={tree} geometry={geometry} leaves={leaves} palette={palette} recent={recentSet}
          selected={node.id} rotation={rotation} zoom={zoom} reducedMotion={reducedMotion}
          onReady={setAvailable} onPick={visit} onRotate={rotate} onZoom={zoomBy}
        />
        {available && (
          <div role="group" aria-label="Tree view controls" className="home-garden-view">
            <button type="button" aria-label="Rotate tree left" onClick={() => rotate(-Math.PI / 7)}>↶</button>
            <button type="button" aria-label="Rotate tree right" onClick={() => rotate(Math.PI / 7)}>↷</button>
            <button type="button" aria-label="Zoom out of tree" onClick={() => zoomBy(1 / 1.25)} aria-disabled={zoom <= MIN_ZOOM || undefined}>−</button>
            <button type="button" aria-label="Zoom in on tree" onClick={() => zoomBy(1.25)} aria-disabled={zoom >= MAX_ZOOM || undefined}>+</button>
            <button type="button" onClick={() => { setZoom(1); setRotation(0); }} className="home-garden-fit" aria-label="Reset view of this tree">Reset view</button>
          </div>
        )}
      </div>

      <ul aria-label="Growth stages" className="home-garden-legend">
        {STAGES.map(([stage, label]) => <li key={stage}><StageIcon stage={stage} health="lush" size={17} /> {label}</li>)}
      </ul>

      <div className="home-garden-explore">
        <div className="home-garden-path">
          {parent && <button type="button" onClick={() => visit(parent.id)} className="home-garden-link"><span aria-hidden="true">←</span> {parent.kind === "root" ? "All areas" : parent.title}</button>}
          <h3 ref={heading} tabIndex={-1} className="text-base font-semibold">{overview ? "Explore areas" : node.title}</h3>
        </div>
        {totals.planted > 0 && !currentLeaf && (
          <p className="home-garden-metrics">
            <span><strong>{totals.practised}</strong> practised</span>
            <span><strong>{totals.recalled}</strong> recalled later</span>
            <span><strong>{totals.due}</strong> checks due</span>
          </p>
        )}
        {node.childIds.length > 0 && (
          <ul className="home-garden-nodes">
            {node.childIds.map((id) => {
              const child = tree.nodes.get(id)!;
              const leaf = child.conceptId ? leaves.get(child.conceptId) : undefined;
              return <li key={id}><BranchButton node={child} leaf={leaf} progress={progress.get(id)!} onClick={() => visit(id)} /></li>;
            })}
          </ul>
        )}
        {currentLeaf && (
          <div className="home-garden-leaf">
            <StageIcon stage={currentLeaf.stage} health={currentLeaf.health} size={32} />
            <div>
              <p className="font-semibold">{currentLeaf.label}</p>
              <p>{currentLeaf.checkLine ?? currentLeaf.earned}</p>
              {currentLeaf.due
                ? <Link className="home-garden-link" href={`/check?concept=${node.conceptId}`}>Take the check</Link>
                : currentLeaf.stage
                  ? <Link className="home-garden-link" href={`/practice/${node.conceptId}`}>Practise {node.title}</Link>
                  : <Link className="home-garden-link" href={`/tree?at=${node.id}`}>Open concept</Link>}
            </div>
          </div>
        )}
        {overview && featured.length > 0 && (
          <div className="home-garden-focus">
            <h3 className="font-semibold">In focus</h3>
            <ul className="home-garden-nodes">
              {featured.map(({ node, reason }) => (
                <li key={node.id}>
                  <button type="button" className="home-garden-node" onClick={() => visit(node.id)}>
                    <span className="home-garden-node-icon"><StageIcon stage={leaves.get(node.conceptId!)?.stage ?? null} health={leaves.get(node.conceptId!)?.health ?? null} size={20} /></span>
                    <span className="min-w-0">
                      <strong>{node.title}</strong>
                      <small>{pathTo(tree, node.id).slice(1, -1).map((part) => part.title).join(" › ")}</small>
                      <small data-due={reason === "Check due"}>{reason}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {authoring && (
          <details className="home-garden-focus">
            <summary>Tree appearance preview</summary>
            <form className="home-garden-authoring" onSubmit={applyPalette}>
              {PARTS.map((part) => (
                <fieldset key={part}>
                  <legend>{part}</legend>
                  <label>Color <input type="color" name={`${part}-color`} defaultValue={palette[part].color} /></label>
                  <label>Scale <input type="number" name={`${part}-scale`} min="0.25" max="2.5" step="0.05" defaultValue={palette[part].scale} required /></label>
                </fieldset>
              ))}
              <button className="home-garden-link" type="submit">Apply appearance</button>
            </form>
          </details>
        )}
      </div>
    </section>
  );
}

function BranchButton({ node, leaf, progress, onClick }: { node: TreeNode; leaf?: LeafStatus; progress: GardenProgress; onClick: () => void }) {
  const programme = progress.practised > 0
    ? `${progress.practised}/${node.leaves} practised`
    : progress.planted > 0 ? `${progress.planted}/${node.leaves} planted` : `${node.leaves} ${node.leaves === 1 ? "concept" : "concepts"}`;
  return (
    <button type="button" className="home-garden-node" onClick={onClick}>
      <span className="home-garden-node-icon" data-recent={progress.recent}>
        {leaf ? <StageIcon stage={leaf.stage} health={leaf.health} size={20} /> : <BranchIcon size={18} />}
      </span>
      <span className="min-w-0">
        <strong>{node.title}</strong>
        <small>{leaf?.label ?? programme}</small>
        {!leaf && progress.due > 0 && <small data-due="true">{progress.due} due</small>}
        {progress.recent && <span className="sr-only">Recently opened</span>}
      </span>
      <span className="home-garden-node-chevron" aria-hidden="true">›</span>
    </button>
  );
}

function GardenSilhouette({ geometry, tree, leaves }: { geometry: TreeGeometry; tree: SkillTree; leaves: ReadonlyMap<string, LeafStatus> }) {
  const { x0, y0, x1, y1 } = geometry.bounds;
  return (
    <svg aria-hidden="true" className="home-garden-silhouette" viewBox={`${x0 - 20} ${y0} ${x1 - x0 + 40} ${y1 - y0}`}>
      <g fill="var(--garden-timber)">
        <path d={geometry.trunk} />
        {geometry.roots.map((d) => <path key={d} d={d} />)}
        {geometry.branches.map(({ id, d }) => <path key={id} d={d} />)}
      </g>
      {[...tree.byConcept].map(([conceptId, id]) => {
        const { x, y } = geometry.nodes.get(id)!;
        const leaf = leaves.get(conceptId);
        if (!leaf?.stage) return null;
        return (
          <g key={id} data-concept={conceptId} data-stage={leaf.stage} transform={`translate(${x} ${y}) scale(1.65)`}>
            <StageMark stage={leaf.stage} health={leaf.health} />
          </g>
        );
      })}
    </svg>
  );
}
