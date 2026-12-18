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
import { buildPlanet, exampleGarden, viewFor, type PlanetModel, type PlanetView } from "@/lib/planet/model";
import { ROOT_ID, type SkillTree } from "@/lib/tree/catalog";
import type { LeafStatus } from "@/lib/tree/leaf";
import { NEED_ICON, PlanetScene, type Insets } from "./PlanetScene";
import { hasNews, newsSince, readSeen, snapshot, type News } from "./life";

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
  /** Where this browser remembers the garden as the learner last saw it, for the welcome-back card. One per learner. */
  memoryKey?: string;
}

const APPLE_ICON =
  '<path d="M0,-3.4C-2.3,-5.8-8,-5.8-8,0C-8,5.8-3.4,8 0,6.9C3.4,8 8,5.8 8,0C8,-5.8 2.3,-5.8 0,-3.4Z" fill="#e2453a"/>' +
  '<path d="M0,-3.6C0,-6 .6,-7.4 1.8,-8.4" stroke="#7a4a22" stroke-width="1.4" fill="none" stroke-linecap="round"/>' +
  '<path d="M1.4,-6.6C3.6,-9.4 7,-8.6 7.6,-7.6C5.6,-5.4 3,-5.4 1.4,-6.6Z" fill="#6cc46a"/>';
const SPROUT_ICON =
  '<path d="M0,8V-1" stroke="#5fbf6a" stroke-width="1.8" stroke-linecap="round"/>' +
  '<path d="M0,-1C-1,-6-6,-8-9,-6C-8,-2-3,-0.5 0,-1Z" fill="#7fdc7a"/>' +
  '<path d="M0,1C1,-5 6,-8 9.5,-6.4C8.6,-1.6 3.4,0.6 0,1Z" fill="#5fcf72"/>';

/** The welcome-back card: what grew, ripened or got thirsty while the learner was away. Each row flies to a plant. */
function NewsCard({ news, onShow, onClose }: { news: News; onShow: (id: string) => void; onClose: () => void }) {
  const rows = [
    { key: "ripened", ids: news.ripened, icon: APPLE_ICON, word: "ripened" },
    { key: "grew", ids: news.grew, icon: SPROUT_ICON, word: "grew" },
    { key: "water", ids: news.water, icon: NEED_ICON.water, word: news.water.length === 1 ? "needs water" : "need water" },
  ].filter((r) => r.ids.length);
  return (
    <section className="pl-news" aria-label="Since your last visit">
      <div className="pl-news-head">
        <span>Since your last visit</span>
        <button type="button" aria-label="Close" onClick={onClose}>×</button>
      </div>
      <ul>
        {rows.map((r) => (
          <li key={r.key}>
            <button type="button" onClick={() => onShow(r.ids[0])}>
              <svg viewBox="-11 -11 22 22" width={22} height={22} aria-hidden="true" dangerouslySetInnerHTML={{ __html: r.icon }} />
              <b>{r.ids.length}</b> {r.word}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Room the scene keeps clear for the info card, the zoom buttons and the island row. */
function insetsFor(width: number, card: IslandPlanetProps["card"]): Insets {
  if (width < 640) return { left: 8, top: 12, right: 8, bottom: 84 };
  if (width < 1000) return { left: 16, top: 20, right: 68, bottom: 92 };
  return { left: card === "side" ? 362 : 24, top: 28, right: 72, bottom: 96 };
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

export function IslandPlanet({ tree, selectedId, leaves, needs, onSelect, onAct, reducedMotion, card, memoryKey }: IslandPlanetProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const scene = useRef<PlanetScene | null>(null);
  const model: PlanetModel = useMemo(() => exampleGarden(buildPlanet(tree, leaves, needs)), [tree, leaves, needs]);
  const view: PlanetView = useMemo(() => viewFor(tree, model, selectedId), [tree, model, selectedId]);
  const [width, setWidth] = useState(0);
  const [news, setNews] = useState<News | null>(null);
  const compared = useRef(false);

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

  // Once per visit, compare the garden with how this browser last saw it; after that, keep that memory current so
  // what grows during the visit is not news next time. The plants that grew draw themselves in when first seen.
  useEffect(() => {
    // The example garden is not the learner's, so it is neither news nor worth remembering.
    if (!memoryKey || model.example) return;
    const plants = model.islands.flatMap((i) => i.plants);
    if (!compared.current) {
      compared.current = true;
      let raw: string | null = null;
      try {
        raw = localStorage.getItem(memoryKey);
      } catch {
        /* no memory: no card */
      }
      const n = newsSince(readSeen(raw), plants);
      if (hasNews(n)) {
        setNews(n);
        scene.current?.grow([...n.ripened, ...n.grew]);
      }
    }
    try {
      localStorage.setItem(memoryKey, JSON.stringify(snapshot(plants, Date.now())));
    } catch {
      /* a nicety only */
    }
  }, [model, memoryKey]);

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
  const planted = model.example ? 0 : model.islands.reduce((n, i) => n + i.plants.filter((p) => p.stage > 0).length, 0);
  const total = model.islands.reduce((n, i) => n + i.plants.length, 0);

  return (
    <div className="tree-map-wrap">
      <div ref={wrapRef} className="tree-map pl-map">
        <svg
          ref={svgRef}
          className="pl-scene"
          role="application"
          tabIndex={0}
          aria-roledescription="garden map"
          aria-label={`A map of your garden with ${model.islands.length} topics, one island each. ${model.example ? `Nothing planted yet, so it shows an example garden in every stage.` : `${planted} of ${total} concepts planted.`} Arrow keys turn it; the topic buttons below fly to each one.`}
          onKeyDown={onKey}
        />
        {model.example && (
          <p className="pl-news pl-example" role="note">
            <svg viewBox="-11 -11 22 22" width={22} height={22} aria-hidden="true" dangerouslySetInnerHTML={{ __html: SPROUT_ICON }} />
            <span><b>Example garden.</b> {selectedId === ROOT_ID ? "Tap an island to see each stage up close. " : ""}Plant a skill to start your own.</span>
          </p>
        )}
        {news && <NewsCard news={news} onShow={onSelect} onClose={() => setNews(null)} />}
        <div className="pl-zoom" role="group" aria-label="Zoom">
          <button type="button" aria-label="Zoom in" onClick={() => scene.current?.zoom(1.4)}>+</button>
          <button type="button" aria-label="Zoom out" onClick={() => scene.current?.zoom(1 / 1.4)}>−</button>
          <button type="button" aria-label="Show the whole garden" title="Whole garden" disabled={selectedId === ROOT_ID} onClick={() => onSelect(ROOT_ID)}>
            <svg viewBox="0 0 20 20" width={18} height={18} aria-hidden="true"><circle cx={10} cy={10} r={7} fill="none" stroke="currentColor" strokeWidth={1.8} /><path d="M3.5 8.5c3 1.6 10 1.6 13 0M3.5 11.8c3 1.6 10 1.6 13 0" fill="none" stroke="currentColor" strokeWidth={1.4} /></svg>
          </button>
        </div>
        <nav className="pl-strip" aria-label="Topics">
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
