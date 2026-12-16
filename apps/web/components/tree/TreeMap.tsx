"use client";
/**
 * The skill tree drawn as a tree. The whole tree is always there, so it reads
 * as one living thing; only the level being explored carries signs. Selecting
 * a group moves the camera to fit it and its children, with its parent kept in
 * view. Signs are real buttons over a decorative drawing, so keyboard and
 * screen-reader users get the same choices as everyone else.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { countLine, KIND_LABEL, pathTo, type SkillTree, type TreeNode } from "@/lib/tree/catalog";
import { fitCamera, focusBox, foliageScale, separate, shrinkToward, signAnchor, toScreen, type Camera, type Clump, type TreeGeometry } from "@/lib/tree/geometry";
import type { LeafStatus } from "@/lib/tree/leaf";
import { BranchIcon, StageIcon, StageMark } from "./StageGlyph";

/** More signs than this at one level would crowd; the rest go behind a "more" sign. */
const MAX_SIGNS = 8;
const TWEEN_MS = 520;

export interface TreeMapProps {
  tree: SkillTree;
  geo: TreeGeometry;
  selectedId: string;
  leaves: Map<string, LeafStatus>;
  /** Concept ids opened recently, newest first. */
  recent: string[];
  onSelect: (id: string) => void;
  /** Open the full list of a crowded group. */
  onShowList: (id: string) => void;
  /** Concept id to "Needs <X> first", for concepts not practised whose prerequisites are not either. */
  needs: Map<string, string>;
  /** Switch to the flat List view. */
  onFlat: () => void;
  reducedMotion: boolean;
  /** Bumped when the selection came from the map, to keep keyboard focus on it. */
  focusToken: number;
}

interface Sign {
  node: TreeNode;
  role: "focus" | "child" | "parent" | "more";
  more?: number;
}

const ease = (t: number) => 1 - Math.pow(1 - t, 3);

export function TreeMap({ tree, geo, selectedId, leaves, recent, onSelect, onShowList, needs, onFlat, reducedMotion, focusToken }: TreeMapProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [cam, setCam] = useState<Camera | null>(null);
  const camRef = useRef<Camera | null>(null);
  camRef.current = cam;
  const anim = useRef<number | null>(null);

  const selected = tree.nodes.get(selectedId) ?? tree.nodes.get(tree.rootId)!;
  const focus = selected.kind === "skill" ? tree.nodes.get(selected.parentId!)! : selected;
  const onPath = useMemo(() => new Set(pathTo(tree, selected.id).map((n) => n.id)), [tree, selected.id]);
  const inFocus = useCallback(
    (id: string) => focus.kind === "root" || pathTo(tree, id).some((n) => n.id === focus.id),
    [tree, focus],
  );

  // ---- size
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const target = useMemo(() => {
    if (!size.w || !size.h) return null;
    const root = focus.kind === "root";
    return fitCamera(focusBox(tree, geo, focus.id), size.w, size.h, root ? 24 : 64, root ? 1.2 : 2.4);
  }, [tree, geo, focus, size]);

  // The whole-tree zoom, which foliage is drawn true to; closer views draw it smaller.
  const wholeK = useMemo(
    () => (size.w && size.h ? fitCamera(focusBox(tree, geo, tree.rootId), size.w, size.h, 24, 1.2).k : 0),
    [tree, geo, size],
  );

  const flyTo = useCallback(
    (to: Camera) => {
      if (anim.current) cancelAnimationFrame(anim.current);
      const from = camRef.current;
      if (!from || reducedMotion) {
        setCam(to);
        return;
      }
      const start = performance.now();
      const step = (t: number) => {
        const p = ease(Math.min(1, (t - start) / TWEEN_MS));
        // Zoom moves in log space so it feels even whether zooming in or out.
        const k = Math.exp(Math.log(from.k) + (Math.log(to.k) - Math.log(from.k)) * p);
        setCam({ x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p, k });
        anim.current = p < 1 ? requestAnimationFrame(step) : null;
      };
      anim.current = requestAnimationFrame(step);
    },
    [reducedMotion],
  );

  useEffect(() => {
    if (target) flyTo(target);
  }, [target, flyTo]);
  useEffect(() => () => {
    if (anim.current) cancelAnimationFrame(anim.current);
  }, []);

  // ---- zoom and pan: buttons, drag, pinch, and ctrl/trackpad wheel
  const fit = target?.k ?? 1;
  const clampK = (k: number) => Math.min(Math.max(k, fit * 0.5), Math.max(fit * 5, 3));
  const zoomBy = (factor: number, sx = size.w / 2, sy = size.h / 2) => {
    const c = camRef.current;
    if (!c) return;
    const k = clampK(c.k * factor);
    const wx = (sx - size.w / 2) / c.k + c.x;
    const wy = (sy - size.h / 2) / c.k + c.y;
    if (anim.current) cancelAnimationFrame(anim.current);
    setCam({ x: wx - (sx - size.w / 2) / k, y: wy - (sy - size.h / 2) / k, k });
  };

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const dragged = useRef(0);
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragged.current = 0;
    if (anim.current) cancelAnimationFrame(anim.current);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    const c = camRef.current;
    if (!prev || !c) return;
    const all = [...pointers.current.entries()];
    if (all.length === 2) {
      const other = all.find(([id]) => id !== e.pointerId)![1];
      const before = Math.hypot(prev.x - other.x, prev.y - other.y);
      const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      const rect = frame.current!.getBoundingClientRect();
      if (before > 0) zoomBy(after / before, (e.clientX + other.x) / 2 - rect.left, (e.clientY + other.y) / 2 - rect.top);
    } else {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      dragged.current += Math.abs(dx) + Math.abs(dy);
      // Capture only once it is a drag, so a plain click still reaches the leaf.
      if (dragged.current > 4) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setCam({ ...c, x: c.x - dx / c.k, y: c.y - dy / c.k });
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
  };
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    // Plain wheel scrolls the page; pinch on a trackpad (ctrl+wheel) zooms the map.
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomBy(Math.exp(-e.deltaY * 0.01), e.clientX - rect.left, e.clientY - rect.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  // ---- signs for the level being explored
  const signs = useMemo<Sign[]>(() => {
    const out: Sign[] = [];
    if (focus.kind !== "root") {
      const parent = tree.nodes.get(focus.parentId!)!;
      if (parent.kind !== "root") out.push({ node: parent, role: "parent" });
      out.push({ node: focus, role: "focus" });
    }
    const kids = focus.childIds.map((id) => tree.nodes.get(id)!);
    const shown = kids.length > MAX_SIGNS ? kids.slice(0, MAX_SIGNS - 1) : kids;
    // A selected leaf stays signed even when it sits in the overflow.
    if (selected.kind === "skill" && !shown.includes(selected)) shown[shown.length - 1] = selected;
    for (const node of shown) out.push({ node, role: "child" });
    if (shown.length < kids.length) out.push({ node: focus, role: "more", more: kids.length - shown.length });
    return out;
  }, [tree, focus, selected]);

  const placed = useMemo(() => {
    if (!cam || !size.w) return [];
    const boxes = signs.map((s, i) => {
      const p = s.role === "child" ? signAnchor(tree, geo, s.node.id) : geo.nodes.get(s.node.id)!;
      const at = toScreen(cam, size.w, size.h, s.role === "more" ? { x: p.x, y: p.y + 70 } : p);
      const sub = s.node.kind === "skill" ? (needs.get(s.node.conceptId!) ?? leaves.get(s.node.conceptId!)?.label ?? "") : countLine(tree, s.node.id);
      const text = Math.max(s.node.title.length * 8, sub.length * 6.9, 70);
      const w = Math.min(260, Math.max(120, 64 + text));
      return { id: String(i), x: at.x, y: at.y, w, h: 50 };
    });
    return separate(boxes, size.w, size.h);
  }, [signs, cam, size, geo, tree, leaves, needs]);

  // Keep keyboard focus on the sign the learner just chose.
  const signRefs = useRef(new Map<string, HTMLButtonElement>());
  useEffect(() => {
    if (focusToken === 0) return;
    signRefs.current.get(selectedId)?.focus({ preventScroll: true });
  }, [focusToken, selectedId]);

  const hint =
    selected.kind === "skill"
      ? `Showing ${selected.title}`
      : focus.kind === "root"
        ? "Choose an area to explore"
        : focus.childIds.some((id) => tree.nodes.get(id)!.kind === "skill")
          ? "Choose a concept to see its progress"
          : focus.kind === "area"
            ? "Choose a skill"
            : "Choose a topic to see its concepts";

  const viewBox = cam && size.w ? `${cam.x - size.w / 2 / cam.k} ${cam.y - size.h / 2 / cam.k} ${size.w / cam.k} ${size.h / cam.k}` : "0 0 1 1";
  const dim = (owner: string) => (inFocus(owner) ? 1 : 0.38);
  const leafy = cam ? foliageScale(cam.k, wholeK) : 1;
  const clump = (c: Clump, i: number, fill: string) => {
    const at = shrinkToward(c, c.anchor, leafy);
    return <circle key={i} cx={at.x} cy={at.y} r={c.r * leafy} fill={fill} />;
  };
  const recentSet = new Set(recent);
  // A leaf with a sign shows its stage on the sign; rings around it would only peek out.
  const signed = new Set(signs.map((s) => s.node.id));

  return (
    <div className="tree-map-wrap">
    <div
      ref={frame}
      className="tree-map"
      role="group"
      aria-label="Skill tree map"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <svg className="absolute inset-0 size-full" viewBox={viewBox} aria-hidden="true" preserveAspectRatio="none">
        <defs>
          <linearGradient id="tree-bark" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="var(--tree-bark-dark)" />
            <stop offset="0.55" stopColor="var(--tree-bark)" />
            <stop offset="1" stopColor="var(--tree-bark-dark)" />
          </linearGradient>
          <radialGradient id="tree-ground" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="var(--tree-ground)" />
            <stop offset="1" stopColor="var(--tree-ground)" stopOpacity="0" />
          </radialGradient>
        </defs>

        <ellipse cx={0} cy={18} rx={520} ry={70} fill="url(#tree-ground)" />
        <path d="M -620 2 Q 0 -10 620 2" stroke="var(--tree-grass)" strokeWidth={3} fill="none" opacity={0.7} />
        <g fill="var(--root)" opacity={0.85}>
          {geo.roots.map((d, i) => <path key={i} d={d} />)}
        </g>

        {/* Solid colours, so overlapping clumps merge into one crown. Dim parts are paler, not see-through. */}
        {(["shade", "back", "light"] as const).map((layer) => (
          <g key={layer}>
            {geo.clumps.filter((c) => c.layer === layer).map((c, i) => clump(c, i, `var(--tree-canopy-${layer}${inFocus(c.owner) ? "" : "-dim"})`))}
          </g>
        ))}
        <g>
          {geo.speckles.map((p, i) => {
            const at = shrinkToward(p, p.anchor, leafy);
            return (
              <path key={i} d="M0 -7 C 4 -4 4 3 0 7 C -4 3 -4 -4 0 -7 Z" transform={`translate(${at.x} ${at.y}) rotate(${p.rot}) scale(${Math.sqrt(leafy)})`} fill={inFocus(p.owner) ? "var(--tree-speckle)" : "var(--tree-speckle-dim)"} />
            );
          })}
        </g>

        <path d={geo.trunk} fill="url(#tree-bark)" />
        <g>
          {geo.twigs.map((t, i) => (
            <path key={i} d={t.d} fill="var(--tree-bark)" opacity={dim(t.owner) * 0.9} />
          ))}
          {geo.branches.map((b) => (
            <path
              key={b.id}
              d={b.d}
              fill={onPath.has(b.id) && selected.kind !== "root" ? "var(--tree-bark-on)" : b.kind === "skill" ? "var(--stem)" : "var(--tree-bark)"}
              opacity={dim(b.id)}
            />
          ))}
        </g>

        <g>
          {geo.clumps.filter((c) => c.layer === "front").map((c, i) => clump(c, i, inFocus(c.owner) ? "var(--tree-canopy-front)" : "var(--tree-canopy-front-dim)"))}
        </g>

        {[...tree.nodes.values()].filter((n) => n.kind === "skill").map((n) => {
          const p = geo.nodes.get(n.id)!;
          const leaf = leaves.get(n.conceptId!);
          const isSel = n.id === selected.id;
          return (
            <g
              key={n.id}
              transform={`translate(${p.x} ${p.y})`}
              opacity={dim(n.id)}
              className="tree-leaf"
              onClick={() => {
                if (dragged.current < 6) onSelect(n.id);
              }}
            >
              {recentSet.has(n.conceptId!) && !signed.has(n.id) && <circle r={22} fill="none" stroke="var(--tree-recent)" strokeWidth={3} strokeDasharray="5 3" />}
              {isSel && !signed.has(n.id) && <circle r={25} fill="none" stroke="var(--color-deck)" strokeWidth={3} />}
              <g transform={`scale(1.9)`}>
                <StageMark stage={leaf?.stage ?? null} health={leaf?.health ?? null} />
              </g>
              {leaf?.due && !signed.has(n.id) && <circle cx={14} cy={-14} r={6} fill="var(--color-help)" stroke="#fff" strokeWidth={1.5} />}
            </g>
          );
        })}
      </svg>

      <p className="tree-hint" aria-live="polite">{hint}</p>

      {focus.kind === "root" && cam && size.w > 0 && (() => {
        const at = toScreen(cam, size.w, size.h, { x: geo.base.x, y: geo.base.y + 26 });
        const root = tree.nodes.get(tree.rootId)!;
        return (
          <span className="tree-root-chip" style={{ left: at.x, top: Math.min(at.y, size.h - 30) }}>
            <BranchIcon size={14} />
            <span>
              <span className="block text-sm font-semibold leading-tight">All skills</span>
              <span className="block text-[13px] opacity-80">{root.leaves} concepts</span>
            </span>
          </span>
        );
      })()}

      {placed.map((box, i) => {
        const sign = signs[i];
        const n = sign.node;
        if (sign.role === "more") {
          return (
            <button key="more" type="button" className="tree-sign tree-sign-more" style={{ left: box.x, top: box.y, width: box.w }} onClick={() => onShowList(n.id)}>
              {sign.more} more {n.childIds.some((id) => tree.nodes.get(id)!.kind === "skill") ? "concepts" : "groups"} · list
            </button>
          );
        }
        const leaf = n.kind === "skill" ? leaves.get(n.conceptId!) : undefined;
        const sub = n.kind === "skill" ? (needs.get(n.conceptId!) ?? leaf?.label ?? "") : countLine(tree, n.id);
        const current = n.id === selected.id;
        return (
          <button
            key={n.id}
            ref={(el) => {
              if (el) signRefs.current.set(n.id, el);
              else signRefs.current.delete(n.id);
            }}
            type="button"
            className="tree-sign"
            data-role={sign.role}
            aria-current={current ? "true" : undefined}
            title={n.title}
            style={{ left: box.x, top: box.y, width: box.w }}
            onClick={() => onSelect(n.id)}
          >
            {n.kind === "skill" ? (
              <span className={recentSet.has(n.conceptId!) ? "tree-recent-icon" : "contents"}>
                <StageIcon stage={leaf?.stage ?? null} health={leaf?.health ?? null} size={22} />
              </span>
            ) : (
              <span className="tree-sign-icon"><BranchIcon size={15} /></span>
            )}
            <span className="min-w-0 flex-1 text-left">
              <span className="block truncate text-sm font-semibold leading-tight">{n.title}</span>
              <span className="mt-0.5 block truncate text-[13px] leading-tight text-ink-3">{sub}</span>
              <span className="sr-only">, {KIND_LABEL[n.kind]}</span>
            </span>
            {n.kind !== "skill" && sign.role !== "focus" && <span aria-hidden="true" className="text-ink-3">›</span>}
          </button>
        );
      })}
    </div>

    <div className="tree-controls" role="toolbar" aria-label="Tree view controls">
      <button type="button" onClick={() => zoomBy(1 / 1.35)}>
        <span aria-hidden="true" className="tree-controls-glyph">−</span> Zoom out
      </button>
      <button type="button" onClick={() => zoomBy(1.35)}>
        <span aria-hidden="true" className="tree-controls-glyph">+</span> Zoom in
      </button>
      <button type="button" onClick={() => target && flyTo(target)}>Reset view</button>
      <button type="button" onClick={onFlat}>Flat view</button>
    </div>
    </div>
  );
}
