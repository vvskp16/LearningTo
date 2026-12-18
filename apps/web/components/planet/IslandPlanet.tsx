"use client";
/**
 * The skill tree as a small planet of islands. Each island is one group of concepts, and each concept is a plant
 * on it that grows from a seed into a fruit tree as the learner earns it. The whole planet turns by itself until you
 * touch it; drag to spin it, pinch or scroll to zoom, and choose an island to fly down to it, seen at an angle so
 * the ground and the horizon show.
 *
 * Selection lives in the page (the address's ?at=), as it did for the painted tree: this component shows what is
 * selected and asks the page to change it. A row of island buttons under the scene gives keyboard and screen-reader
 * users every island without spinning, and the List view stays one press away for everything else.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { buildPlanet, viewFor, type PlanetModel, type PlanetView } from "@/lib/planet/model";
import { ROOT_ID, type SkillTree } from "@/lib/tree/catalog";
import type { LeafStatus } from "@/lib/tree/leaf";
import { PlanetScene, type Insets } from "./PlanetScene";

export interface IslandPlanetProps {
  tree: SkillTree;
  selectedId: string;
  leaves: Map<string, LeafStatus>;
  /** Concept id to "Needs <X> first", for concepts not practised whose prerequisites are not either. */
  needs: Map<string, string>;
  onSelect: (id: string) => void;
  /** The selected plant's bubble was pressed: plant its skill, or open its practice or check. */
  onAct: (id: string) => void;
  reducedMotion: boolean;
  /** Where the selected concept's card sits over the scene: beside the planet, as a phone sheet, or not open. */
  card: "side" | "sheet" | null;
}

/** Room the scene keeps clear for the glass bar, the info card, the zoom buttons and the island row. */
function insetsFor(width: number, card: IslandPlanetProps["card"]): Insets {
  if (width < 640) return { left: 8, top: 12, right: 8, bottom: 84 };
  if (width < 1000) return { left: 16, top: 20, right: 68, bottom: 92 };
  return { left: card === "side" ? 362 : 24, top: 76, right: 72, bottom: 96 };
}

function Ring({ value, due }: { value: number; due: boolean }) {
  const L = 2 * Math.PI * 11;
  return (
    <span className="pl-ring-icon" aria-hidden="true">
      <svg viewBox="0 0 28 28" width={22} height={22}>
        <circle cx={14} cy={14} r={11} fill="none" className="pl-trk" strokeWidth={3.5} />
        <circle cx={14} cy={14} r={11} fill="none" className="pl-arc" strokeWidth={3.5} strokeLinecap="round" strokeDasharray={`${Math.max(0.01, value) * L} ${L}`} transform="rotate(-90 14 14)" />
      </svg>
      {due && <i className="pl-due-dot" />}
    </span>
  );
}

export function IslandPlanet({ tree, selectedId, leaves, needs, onSelect, onAct, reducedMotion, card }: IslandPlanetProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const scene = useRef<PlanetScene | null>(null);
  const model: PlanetModel = useMemo(() => buildPlanet(tree, leaves, needs), [tree, leaves, needs]);
  const view: PlanetView = useMemo(() => viewFor(tree, model, selectedId), [tree, model, selectedId]);
  const [width, setWidth] = useState(0);

  // The scene reports clicks; these read the latest selection without rebuilding it.
  const latest = useRef({ view, selectedId, onSelect, onAct, tree });
  latest.current = { view, selectedId, onSelect, onAct, tree };

  useLayoutEffect(() => {
    const s = new PlanetScene(svgRef.current!, {
      island: (id) => {
        const { view: v, onSelect: go } = latest.current;
        if (v.mode === "island" && v.island === id && !v.plant) return;
        go(id);
      },
      plant: (id) => latest.current.onSelect(id),
      act: (id) => latest.current.onAct(id),
      ocean: () => {
        // Open sea goes up one level: from a plant to its island, from an island to its skill, and so on.
        const { selectedId: at, tree: t, onSelect: go } = latest.current;
        if (at === ROOT_ID) return;
        go(t.nodes.get(at)?.parentId ?? ROOT_ID);
      },
    });
    scene.current = s;
    return () => {
      s.destroy();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    const el = wrapRef.current!;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  useEffect(() => scene.current?.setReducedMotion(reducedMotion), [reducedMotion]);
  useEffect(() => {
    if (width) scene.current?.setInsets(insetsFor(width, card));
  }, [width, card]);
  useEffect(() => scene.current?.setModel(model), [model]);
  useEffect(() => scene.current?.setView(view), [view]);

  const focusIsland = view.mode === "island" ? view.island : null;
  const lit = new Set(view.mode === "overview" ? view.islands : []);
  const onKey = (e: React.KeyboardEvent) => {
    const s = scene.current;
    if (!s) return;
    const step = 0.14;
    if (e.key === "ArrowLeft") s.turn(-step);
    else if (e.key === "ArrowRight") s.turn(step);
    else if (e.key === "ArrowUp") s.turn(0, -step);
    else if (e.key === "ArrowDown") s.turn(0, step);
    else if (e.key === "+" || e.key === "=") s.zoom(1.4);
    else if (e.key === "-") s.zoom(1 / 1.4);
    else return;
    e.preventDefault();
  };
  const planted = model.islands.reduce((n, i) => n + i.plants.filter((p) => p.stage > 0).length, 0);
  const total = model.islands.reduce((n, i) => n + i.plants.length, 0);

  return (
    <div className="tree-map-wrap">
      <div ref={wrapRef} className="tree-map pl-map">
        <svg
          ref={svgRef}
          className="pl-scene"
          role="application"
          tabIndex={0}
          aria-roledescription="planet of islands"
          aria-label={`A planet of ${model.islands.length} islands, one for each group of concepts. ${planted} of ${total} concepts planted. Arrow keys turn it; the island buttons below fly to each island.`}
          onKeyDown={onKey}
        />
        <div className="pl-zoom" role="group" aria-label="Zoom">
          <button type="button" aria-label="Zoom in" onClick={() => scene.current?.zoom(1.4)}>+</button>
          <button type="button" aria-label="Zoom out" onClick={() => scene.current?.zoom(1 / 1.4)}>−</button>
          <button type="button" aria-label="Show the whole planet" title="Whole planet" disabled={selectedId === ROOT_ID} onClick={() => onSelect(ROOT_ID)}>
            <svg viewBox="0 0 20 20" width={18} height={18} aria-hidden="true"><circle cx={10} cy={10} r={7} fill="none" stroke="currentColor" strokeWidth={1.8} /><path d="M3.5 8.5c3 1.6 10 1.6 13 0M3.5 11.8c3 1.6 10 1.6 13 0" fill="none" stroke="currentColor" strokeWidth={1.4} /></svg>
          </button>
        </div>
        <nav className="pl-strip" aria-label="Islands">
          {model.islands.map((i) => (
            <button
              key={i.id}
              type="button"
              aria-current={focusIsland === i.id ? "true" : undefined}
              data-lit={lit.has(i.id) ? "true" : undefined}
              aria-label={`${i.title}${i.skillTitle ? `, in ${i.skillTitle}` : ""}, ${Math.round(i.progress * 100)} percent grown${i.due ? `, ${i.due} ${i.due === 1 ? "check" : "checks"} ready` : ""}`}
              onClick={() => onSelect(i.id)}
            >
              <Ring value={i.progress} due={i.due > 0} />
              <span>{i.title}</span>
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
