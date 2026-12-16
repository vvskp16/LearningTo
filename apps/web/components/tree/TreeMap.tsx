"use client";
/**
 * The skill tree drawn as a painted tree on a dark scene. The whole tree is always there, so it reads as one living
 * thing; only the level being explored carries signs. Concepts are large plants with their name and one status line,
 * groups are faint names on their boughs, and the selected concept is lit from the foot of the trunk. Selecting a
 * group moves the camera to fit it; selecting a concept keeps its whole skill in view, with room left for the info
 * card. Signs are real buttons over a decorative drawing, so keyboard and screen-reader users get the same choices as
 * everyone else. Nothing animates except the camera move on selection, which reduced motion turns into a jump.
 */
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { countLine, KIND_LABEL, pathTo, type SkillTree, type TreeNode } from "@/lib/tree/catalog";
import { fitCamera, separate, signAnchor, toScreen, type Box, type Camera, type TreeGeometry } from "@/lib/tree/geometry";
import type { LeafStatus } from "@/lib/tree/leaf";
import { PlantArt, PlantArtMark } from "./PlantArt";
import { BranchIcon } from "./StageGlyph";
import { TreeMiniMap, type MiniDot } from "./TreeMiniMap";
import { accentFor, isFaded, pictureWord } from "./treeLook";
import { chainPath, paintTree, type Painted } from "./treePaint";

/** More concept signs than this at one time would crowd; the rest go behind a "more" sign. */
export const MAX_SIGNS = 14;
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
  /** Where the selected concept's card sits over the scene: beside the tree, as a phone sheet, or not open. */
  card: "side" | "sheet" | null;
}

interface Sign {
  node: TreeNode;
  role: "focus" | "child" | "more";
  look: "pill" | "area" | "plant";
  more?: number;
}

const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const SQUASH = { x: 1.1, y: 0.84 };

/** The skill a concept, topic or skill sits in, or the selected area or root: what the camera frames. */
function zoneOf(tree: SkillTree, selected: TreeNode): TreeNode {
  if (selected.kind === "subarea" || selected.kind === "topic" || selected.kind === "skill") {
    return pathTo(tree, selected.id).find((n) => n.kind === "subarea") ?? selected;
  }
  return selected;
}

function conceptsUnder(tree: SkillTree, id: string): TreeNode[] {
  const out: TreeNode[] = [];
  const walk = (nid: string) => {
    const n = tree.nodes.get(nid)!;
    if (n.kind === "skill") out.push(n);
    else n.childIds.forEach(walk);
  };
  walk(id);
  return out;
}

/** Everything the zone owns, and the boughs that lead to it: these stay bright, the rest of the tree falls back. */
function nearSet(tree: SkillTree, zone: TreeNode): Set<string> | null {
  if (zone.kind === "root") return null;
  const out = new Set<string>(pathTo(tree, zone.id).map((n) => n.id));
  const walk = (nid: string) => {
    out.add(nid);
    tree.nodes.get(nid)!.childIds.forEach(walk);
  };
  walk(zone.id);
  return out;
}

function zoneBox(tree: SkillTree, geo: TreeGeometry, zone: TreeNode): Box {
  if (zone.kind === "root") return geo.bounds;
  const box: Box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const add = (x: number, y: number, pad: number) => {
    box.x0 = Math.min(box.x0, x - pad);
    box.y0 = Math.min(box.y0, y - pad);
    box.x1 = Math.max(box.x1, x + pad);
    box.y1 = Math.max(box.y1, y + pad);
  };
  const walk = (nid: string) => {
    const p = geo.nodes.get(nid)!;
    add(p.x, p.y, 44);
    tree.nodes.get(nid)!.childIds.forEach(walk);
  };
  walk(zone.id);
  // The foot of the trunk stays in view, so the lit path can be followed from where it starts.
  add(0, 20, 30);
  return box;
}

/** The camera that fits a box into the part of the scene the info card leaves free. */
function fitInset(box: Box, w: number, h: number, inset: { l: number; b: number }, pad: number, maxK: number): Camera {
  const fit = fitCamera(box, Math.max(1, w - inset.l), Math.max(1, h - inset.b), pad, maxK);
  return { x: fit.x - inset.l / 2 / fit.k, y: fit.y + inset.b / 2 / fit.k, k: fit.k };
}

const dirDeg = (angle: number) => {
  let deg = (Math.atan2(-Math.cos(angle) * SQUASH.y, Math.sin(angle) * SQUASH.x) * 180) / Math.PI;
  if (deg < -90) deg += 180;
  if (deg > 90) deg -= 180;
  return Math.max(-38, Math.min(38, deg));
};

function quadPt(p0: { x: number; y: number }, c: { x: number; y: number }, p1: { x: number; y: number }, t: number) {
  const u = 1 - t;
  return { x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x, y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y };
}
/** Reading angle of a bough near its middle, kept legible. */
function segDeg(p0: { x: number; y: number }, c: { x: number; y: number }, p1: { x: number; y: number }) {
  const a = quadPt(p0, c, p1, 0.45);
  const b = quadPt(p0, c, p1, 0.75);
  let deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  if (deg < -90) deg += 180;
  if (deg > 90) deg -= 180;
  return Math.max(-32, Math.min(32, deg));
}

// ---- the painted drawing, memoised: it only changes with the zone and the zoom's leaf size, not on every pan frame
const LEAF = { 0: "#tm-leaf-a", 1: "#tm-leaf-b", 2: "#tm-leaf-c" } as const;

const Canopy = memo(function Canopy({ painted, near, leafy, roots }: { painted: Painted; near: Set<string> | null; leafy: number; roots: string[] }) {
  const isNear = (id: string) => near === null || near.has(id);
  const parts = useMemo(() => {
    const nearB = painted.boughs.filter((b) => isNear(b.id));
    const farB = painted.boughs.filter((b) => !isNear(b.id));
    const nearT = painted.twigs.filter((t) => isNear(t.owner));
    const farT = painted.twigs.filter((t) => !isNear(t.owner));
    const nearL = painted.leaves.filter((l) => isNear(l.owner));
    const farL = painted.leaves.filter((l) => !isNear(l.owner));
    return { nearB, farB, nearT, farT, nearL, farL };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [painted, near]);

  const leafUse = (l: { x: number; y: number; rot: number; s: number; v: 0 | 1 | 2 }, i: number) => (
    <use key={i} href={LEAF[l.v]} transform={`translate(${l.x} ${l.y}) rotate(${l.rot}) scale(${(l.s * leafy).toFixed(2)})`} />
  );
  const path = (d: string, key: string | number) => <path key={key} d={d} vectorEffect="non-scaling-stroke" />;

  return (
    <>
      <defs>
        <g id="tm-set-near">
          {roots.map((d, i) => path(d, `r${i}`))}
          {path(painted.trunk, "trunk")}
          {parts.nearT.map((t, i) => path(t.d, `t${i}`))}
          {parts.nearB.map((b) => path(b.d, b.id))}
        </g>
        <g id="tm-set-far">
          {parts.farT.map((t, i) => path(t.d, `t${i}`))}
          {parts.farB.map((b) => path(b.d, b.id))}
        </g>
        <mask id="tm-mask-near" maskUnits="userSpaceOnUse" x={-1400} y={-1200} width={2800} height={1500}>
          <use href="#tm-set-near" fill="#fff" />
        </mask>
      </defs>

      {/* Leaves sit behind the wood: opaque, muted, sparse. Far ones are darker still. */}
      <g opacity={0.55}>{parts.farL.map(leafUse)}</g>
      <g>{parts.nearL.map(leafUse)}</g>

      {parts.farB.length > 0 && (
        <g opacity={0.6} filter="url(#tm-tint)">
          <use href="#tm-set-far" fill="#35261d" stroke="#150d09" strokeOpacity={0.5} strokeWidth={1} />
          <use href="#tm-set-far" fill="#5d4431" transform="translate(-1.2 -1)" />
        </g>
      )}

      {/* Near wood in layers: dark base, warm body with bark grain, a highlight on the lit side, a cool rim. */}
      <use href="#tm-set-near" fill="#2a1d16" stroke="#0f0806" strokeOpacity={0.7} strokeWidth={1} />
      <g mask="url(#tm-mask-near)">
        <g filter="url(#tm-bark)">
          <use href="#tm-set-near" fill="url(#tm-bark-grad)" />
        </g>
        <use href="#tm-set-near" fill="#d8b183" opacity={0.2} transform="translate(-3 -2)" filter="url(#tm-blur3)" />
      </g>

    </>
  );
});

function SceneDefs() {
  return (
    <defs>
      <linearGradient id="tm-bark-grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#7a5a3c" />
        <stop offset="0.5" stopColor="#4d3524" />
        <stop offset="1" stopColor="#26190f" />
      </linearGradient>
      <linearGradient id="tm-lg-a" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#4f9a7a" />
        <stop offset="1" stopColor="#1f5f55" />
      </linearGradient>
      <linearGradient id="tm-lg-b" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#3f8a62" />
        <stop offset="1" stopColor="#1a4f40" />
      </linearGradient>
      <linearGradient id="tm-lg-c" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#3f8c8a" />
        <stop offset="1" stopColor="#1c4f5a" />
      </linearGradient>
      <g id="tm-leaf-a">
        <path d="M0 0C7-9 19-9 28 0C19 9 7 9 0 0Z" fill="url(#tm-lg-a)" />
        <path d="M1 0H25" stroke="#8fc9b0" strokeOpacity=".35" strokeWidth=".8" />
      </g>
      <g id="tm-leaf-b">
        <path d="M0 0C6-8 17-8 24 0C17 8 6 8 0 0Z" fill="url(#tm-lg-b)" />
        <path d="M1 0H22" stroke="#8fc9b0" strokeOpacity=".3" strokeWidth=".8" />
      </g>
      <g id="tm-leaf-c">
        <path d="M0 0C8-10 22-8 30 0C22 8 8 10 0 0Z" fill="url(#tm-lg-c)" />
        <path d="M1 0H27" stroke="#8fc9b0" strokeOpacity=".3" strokeWidth=".8" />
      </g>
      <filter id="tm-blur2" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.8" /></filter>
      <filter id="tm-blur3" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3" /></filter>
      <filter id="tm-tint" x="-5%" y="-5%" width="110%" height="110%">
        <feColorMatrix type="matrix" values=".55 0 0 0 0  0 .7 0 0 .03  0 0 .8 0 .05  0 0 0 1 0" />
      </filter>
      <filter id="tm-bark" x="-3%" y="-3%" width="106%" height="106%">
        <feTurbulence type="fractalNoise" baseFrequency="0.022 0.1" numOctaves="2" seed="4" result="n" />
        <feDiffuseLighting in="n" surfaceScale="2.4" diffuseConstant="1.15" lightingColor="#fff0dc" result="l">
          <feDistantLight azimuth="235" elevation="50" />
        </feDiffuseLighting>
        <feComposite in="l" in2="SourceAlpha" operator="in" result="lc" />
        <feBlend in="SourceGraphic" in2="lc" mode="multiply" />
      </filter>
    </defs>
  );
}

export function TreeMap({ tree, geo, selectedId, leaves, recent, onSelect, onShowList, needs, onFlat, reducedMotion, focusToken, card }: TreeMapProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [cam, setCam] = useState<Camera | null>(null);
  const camRef = useRef<Camera | null>(null);
  camRef.current = cam;
  const anim = useRef<number | null>(null);

  const selected = tree.nodes.get(selectedId) ?? tree.nodes.get(tree.rootId)!;
  const zone = useMemo(() => zoneOf(tree, selected), [tree, selected]);
  const near = useMemo(() => nearSet(tree, zone), [tree, zone]);
  const painted = useMemo(() => paintTree(tree, geo), [tree, geo]);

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

  const phone = size.w > 0 && size.w < 640;
  const inset = useMemo(() => {
    if (card === "side") return { l: size.w >= 1100 ? 350 : 310, b: 0 };
    if (card === "sheet") return { l: 0, b: Math.round(size.h * 0.4) };
    return { l: 0, b: 0 };
  }, [card, size]);

  const target = useMemo(() => {
    if (!size.w || !size.h) return null;
    const root = zone.kind === "root";
    const box = { ...zoneBox(tree, geo, zone) };
    // Names run to the right of their plants, so leave room for them there.
    if (!root && !phone) box.x1 += 30;
    return fitInset(box, size.w, size.h, inset, root ? 28 : phone ? 28 : 40, root ? 1.2 : 1.5);
  }, [tree, geo, zone, size, inset, phone]);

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
    if (zone.kind === "root") {
      for (const id of zone.childIds) out.push({ node: tree.nodes.get(id)!, role: "child", look: "area" });
      return out;
    }
    out.push({ node: zone, role: "focus", look: "pill" });
    if (zone.kind === "area") {
      for (const id of zone.childIds) out.push({ node: tree.nodes.get(id)!, role: "child", look: "area" });
      return out;
    }
    // A skill: its topics are named on their boughs, and every concept is a plant with its name.
    for (const id of zone.childIds) {
      const n = tree.nodes.get(id)!;
      if (n.kind === "topic") out.push({ node: n, role: "child", look: "area" });
    }
    const all = conceptsUnder(tree, zone.id);
    const shown = all.length > MAX_SIGNS ? all.slice(0, MAX_SIGNS - 1) : all;
    // A selected concept stays signed even when it sits in the overflow.
    if (selected.kind === "skill" && !shown.includes(selected)) shown[shown.length - 1] = selected;
    for (const node of shown) out.push({ node, role: "child", look: "plant" });
    if (shown.length < all.length) out.push({ node: zone, role: "more", look: "area", more: all.length - shown.length });
    return out;
  }, [tree, zone, selected]);

  const plantPx = size.w >= 1100 ? 58 : size.w >= 800 ? 52 : size.w >= 600 ? 48 : 44;
  const areaFont = size.w >= 900 ? 23 : size.w >= 600 ? 21 : 16;

  const placed = useMemo(() => {
    if (!cam || !size.w) return [];
    const top = 72;
    const boxes = signs.map((s, i) => {
      const n = s.node;
      if (s.role === "more") {
        const base = toScreen(cam, size.w, size.h, { x: 0, y: -60 });
        return { id: String(i), x: base.x, y: base.y, w: 190, h: 44, flip: false, rot: 0, textW: 0, labels: true };
      }
      if (s.look === "pill") {
        const base = toScreen(cam, size.w, size.h, geo.base);
        return { id: String(i), x: base.x, y: Math.min(base.y - 30, size.h - 40), w: 0, h: 0, flip: false, rot: 0, textW: 0, labels: true, fixed: true };
      }
      if (s.look === "plant") {
        const at = toScreen(cam, size.w, size.h, geo.nodes.get(n.id)!);
        const leaf = leaves.get(n.conceptId!);
        const sub = needs.get(n.conceptId!) ?? leaf?.label ?? "";
        const current = n.id === selected.id;
        const labels = !phone || current || !!leaf?.due;
        const compact = !phone && size.w - inset.l < 720 && !current && !leaf?.due;
        const flip = at.x > size.w * 0.7;
        const textW = labels ? Math.min(250, Math.max(n.title.length * 8.6, compact ? 0 : (sub.length + 10) * 6.9, 90)) : 0;
        const w = plantPx + (labels ? textW + 10 : 0);
        const side = flip ? -1 : 1;
        return { id: String(i), x: at.x + (side * (w - plantPx)) / 2, y: at.y - plantPx * 0.12, w, h: Math.max(plantPx, 44) + 6, flip, rot: 0, textW, labels, compact };
      }
      const seg = painted.segs.find((g) => g.id === n.id);
      const mid = seg && n.kind === "topic" ? quadPt(seg.p0, seg.c, seg.p1, 0.88) : signAnchor(tree, geo, n.id);
      const at = toScreen(cam, size.w, size.h, mid);
      const sub = countLine(tree, n.id);
      const w = Math.min(320, Math.max(n.title.length * areaFont * 0.78, sub.length * 7, 80)) + 16;
      return { id: String(i), x: at.x, y: at.y, w, h: areaFont + 30, flip: false, rot: seg && n.kind === "topic" ? segDeg(seg.p0, seg.c, seg.p1) : dirDeg(geo.nodes.get(n.id)!.angle), textW: 0, labels: true };
    });
    // Signs sit in the free part of the scene: under the top bar, right of the card, above the controls.
    const free = boxes.filter((b) => !("fixed" in b && b.fixed));
    const pill = boxes.find((b) => "fixed" in b && b.fixed);
    const region = { l: inset.l, t: top, w: size.w - inset.l, h: size.h - (phone ? 10 : 24) - top - (pill && !phone ? 0 : 0) };
    const moved = separate(
      free.map((b) => ({ id: b.id, x: b.x - region.l, y: b.y - region.t, w: b.w, h: b.h })),
      region.w,
      region.h,
    );
    const byId = new Map(moved.map((m) => [m.id, m]));
    return boxes.map((b) => {
      const m = byId.get(b.id);
      return m ? { ...b, x: m.x + region.l, y: m.y + region.t } : b;
    });
  }, [signs, cam, size, geo, tree, painted, leaves, needs, selected.id, phone, plantPx, areaFont, inset]);

  // Keep keyboard focus on the sign the learner just chose.
  const signRefs = useRef(new Map<string, HTMLButtonElement>());
  useEffect(() => {
    if (focusToken === 0) return;
    signRefs.current.get(selectedId)?.focus({ preventScroll: true });
  }, [focusToken, selectedId]);

  const hint =
    selected.kind === "skill"
      ? `Showing ${selected.title}`
      : zone.kind === "root"
        ? "Choose an area to explore"
        : zone.kind === "area"
          ? "Choose a skill"
          : "Choose a concept to see its progress";

  const viewBox = cam && size.w ? `${cam.x - size.w / 2 / cam.k} ${cam.y - size.h / 2 / cam.k} ${size.w / cam.k} ${size.h / cam.k}` : "0 0 1 1";
  const k = cam?.k ?? 1;
  // Leaves keep a leaf's size on screen as the view zooms; the whole-tree view draws them at their true size.
  const wholeK = useMemo(() => (size.w && size.h ? fitCamera(geo.bounds, size.w, size.h, 28, 1.2).k : 0), [geo, size]);
  const leafy = Math.round(Math.min(1.5, Math.max(0.5, wholeK && k ? Math.pow(Math.max(wholeK, 0.2) / k, 0.5) * 1.1 : 1)) * 20) / 20;
  const recentSet = new Set(recent);
  const signed = new Set(signs.map((s) => s.node.id));
  const lit = selected.kind === "root" ? null : chainPath(tree, geo, selected.id);
  const litTo = geo.nodes.get(selected.id);

  const mini = useMemo<MiniDot[]>(
    () =>
      [...tree.nodes.values()]
        .filter((n) => n.kind === "skill")
        .map((n) => {
          const p = geo.nodes.get(n.id)!;
          const nf = needs.has(n.conceptId!);
          return { x: p.x, y: p.y, color: accentFor(leaves.get(n.conceptId!), nf), selected: n.id === selected.id };
        }),
    [tree, geo, leaves, needs, selected.id],
  );

  const reset = () => target && flyTo(target);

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
          <SceneDefs />
          <Canopy painted={painted} near={near} leafy={leafy} roots={geo.roots} />

          {lit && litTo && cam && (
            <g>
              <defs>
                <linearGradient id="tm-lit" gradientUnits="userSpaceOnUse" x1={0} y1={8} x2={litTo.x} y2={litTo.y}>
                  <stop offset="0" stopColor="#ffcf8a" />
                  <stop offset="0.5" stopColor="#b9f5d0" />
                  <stop offset="1" stopColor="#6ff0e2" />
                </linearGradient>
                <filter id="tm-lit-blur" x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB">
                  <feGaussianBlur stdDeviation={7 / k} />
                </filter>
              </defs>
              <path d={lit} fill="none" stroke="url(#tm-lit)" strokeWidth={18 / k} strokeLinecap="round" opacity={0.55} filter="url(#tm-lit-blur)" />
              <path d={lit} fill="none" stroke="url(#tm-lit)" strokeWidth={5 / k} strokeLinecap="round" opacity={0.9} />
              <path d={lit} fill="none" stroke="#f4fffb" strokeWidth={1.8 / k} strokeLinecap="round" opacity={0.95} />
            </g>
          )}

          {/* Concepts that carry no sign at this level are small plants on their twigs. */}
          {[...tree.nodes.values()]
            .filter((n) => n.kind === "skill" && !signed.has(n.id))
            .map((n) => {
              const p = geo.nodes.get(n.id)!;
              const leaf = leaves.get(n.conceptId!);
              return (
                <g
                  key={n.id}
                  transform={`translate(${p.x} ${p.y}) scale(${(34 / (22 * k)).toFixed(3)})`}
                  opacity={near === null || near.has(n.id) ? 1 : 0.7}
                  className="tree-leaf"
                  onClick={() => {
                    if (dragged.current < 6) onSelect(n.id);
                  }}
                >
                  {recentSet.has(n.conceptId!) && <circle r={15} fill="none" stroke="var(--tree-recent)" strokeWidth={1.6} strokeDasharray="3 2" />}
                  <PlantArtMark stage={leaf?.stage ?? null} faded={isFaded(leaf?.health ?? null)} needsFirst={needs.has(n.conceptId!)} />
                  {leaf?.due && <circle r={14} fill="none" stroke="var(--tree-ready)" strokeWidth={1.8} />}
                </g>
              );
            })}
        </svg>
        <div className="tree-vig" aria-hidden="true" />

        <p className="tree-hint" aria-live="polite">{hint}</p>

        {zone.kind === "root" && cam && size.w > 0 && (() => {
          const at = toScreen(cam, size.w, size.h, geo.base);
          const root = tree.nodes.get(tree.rootId)!;
          return (
            <span className="tree-pill" data-static style={{ left: at.x, top: Math.min(at.y - 30, size.h - 40) }}>
              <BranchIcon size={15} />
              <span>
                <span className="block text-sm font-bold uppercase leading-tight tracking-[0.12em]">All skills</span>
                <span className="block text-[13px] font-normal normal-case tracking-normal opacity-90">{root.leaves} concepts</span>
              </span>
            </span>
          );
        })()}

        {placed.map((box, i) => {
          const sign = signs[i];
          const n = sign.node;
          const at = { left: box.x, top: box.y };
          if (sign.role === "more") {
            return (
              <button key="more" type="button" className="tree-more" style={at} onClick={() => onShowList(n.id)}>
                {sign.more} more concepts · list
              </button>
            );
          }
          const current = n.id === selected.id;
          const setRef = (el: HTMLButtonElement | null) => {
            if (el) signRefs.current.set(n.id, el);
            else signRefs.current.delete(n.id);
          };

          if (sign.look === "pill") {
            return (
              <button key={n.id} ref={setRef} type="button" className="tree-pill" style={at} aria-current={current ? "true" : undefined} title={n.title} onClick={() => onSelect(n.id)}>
                <span className="block text-sm font-bold uppercase leading-tight tracking-[0.12em]">{n.title}</span>
                <span className="sr-only">{countLine(tree, n.id)}, {KIND_LABEL[n.kind]}</span>
              </button>
            );
          }

          if (sign.look === "area") {
            return (
              <button
                key={n.id}
                ref={setRef}
                type="button"
                className="tree-area"
                aria-current={current ? "true" : undefined}
                title={n.title}
                style={{ ...at, fontSize: areaFont, transform: `translate(-50%, -50%) rotate(${box.rot}deg)` }}
                onClick={() => onSelect(n.id)}
              >
                <span className="tree-area-name block">{n.title}</span>
                <span className="tree-area-count block">{countLine(tree, n.id)}</span>
                <span className="sr-only">, {KIND_LABEL[n.kind]}</span>
              </button>
            );
          }

          const leaf = leaves.get(n.conceptId!);
          const nf = needs.has(n.conceptId!);
          const sub = needs.get(n.conceptId!) ?? leaf?.label ?? "";
          const pic = pictureWord(leaf?.stage ?? null);
          return (
            <button
              key={n.id}
              ref={setRef}
              type="button"
              className="tree-plant"
              data-flip={box.flip ? "true" : undefined}
              data-current={current ? "true" : undefined}
              data-due={leaf?.due ? "true" : undefined}
              data-recent={recentSet.has(n.conceptId!) ? "true" : undefined}
              aria-current={current ? "true" : undefined}
              title={n.title}
              style={{ ...at, width: box.w, transform: "translate(-50%, -50%)" }}
              onClick={() => onSelect(n.id)}
            >
              <span className="tree-plant-art" style={{ width: plantPx, height: plantPx }}>
                <PlantArt stage={leaf?.stage ?? null} faded={isFaded(leaf?.health ?? null)} needsFirst={nf} size={plantPx} detail="full" />
              </span>
              <span className={box.labels ? "tree-plant-text" : "sr-only"} style={{ width: box.textW || undefined }}>
                <span className="tree-plant-name block">{n.title}</span>
                <span className={"tree-plant-line block" + (("compact" in box && box.compact) ? " sr-only" : "")} style={{ color: accentFor(leaf, nf) }}>
                  {pic && <span aria-hidden="true">{pic} · </span>}
                  {sub}
                </span>
                <span className="sr-only">, {KIND_LABEL[n.kind]}</span>
              </span>
            </button>
          );
        })}
      </div>

      <TreeMiniMap
        painted={painted}
        dots={mini}
        bounds={geo.bounds}
        cam={cam}
        size={size}
        onPan={(x, y) => {
          if (anim.current) cancelAnimationFrame(anim.current);
          setCam((c) => (c ? { ...c, x, y } : c));
        }}
        onReset={reset}
      />

      <div className="tree-controls" role="toolbar" aria-label="Tree view controls">
        <button type="button" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.35)}>
          <svg viewBox="0 0 20 20" width={18} height={18} aria-hidden="true"><path d="M4 10h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          <span className="tree-ctl-text">Zoom out</span>
        </button>
        <button type="button" aria-label="Zoom in" onClick={() => zoomBy(1.35)}>
          <svg viewBox="0 0 20 20" width={18} height={18} aria-hidden="true"><path d="M4 10h12M10 4v12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          <span className="tree-ctl-text">Zoom in</span>
        </button>
        <button type="button" aria-label="Reset view" onClick={reset}>
          <svg viewBox="0 0 20 20" width={18} height={18} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 10a6 6 0 1 0 2-4.5M4 3.5v3.2h3.2" /></svg>
          <span className="tree-ctl-text">Reset view</span>
        </button>
        <button type="button" aria-label="Flat view" onClick={onFlat}>
          <svg viewBox="0 0 20 20" width={18} height={18} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 5h12M4 10h12M4 15h12" /></svg>
          <span className="tree-ctl-text">Flat view</span>
        </button>
      </div>
    </div>
  );
}
