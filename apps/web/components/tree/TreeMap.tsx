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
import { fitCamera, signAnchor, toScreen, type Box, type Camera, type TreeGeometry } from "@/lib/tree/geometry";
import type { LeafStatus } from "@/lib/tree/leaf";
import { FAR_LEAF, kitPlantName, kitSrc, NEAR_LEAF, TIP_LEAF, TRUNK_ART } from "./kit";
import { KitPlant } from "./KitPlant";
import { BranchIcon } from "./StageGlyph";
import { TreeMiniMap, type MiniDot } from "./TreeMiniMap";
import { accentFor, isFaded, statusLine } from "./treeLook";
import { chainPath, chainPoints, paintTree, type Painted } from "./treePaint";
import { layoutLabels, type AreaIn, type PlantIn, type Rect } from "./treeLayout";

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

function zoneBox(tree: SkillTree, geo: TreeGeometry, zone: TreeNode, pos: Map<string, { x: number; y: number }>, close = false): Box {
  if (zone.kind === "root") return geo.bounds;
  const box: Box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const add = (x: number, y: number, pad: number) => {
    box.x0 = Math.min(box.x0, x - pad);
    box.y0 = Math.min(box.y0, y - pad);
    box.x1 = Math.max(box.x1, x + pad);
    box.y1 = Math.max(box.y1, y + pad);
  };
  const walk = (nid: string) => {
    const p = pos.get(nid)!;
    add(p.x, p.y, 44);
    tree.nodes.get(nid)!.childIds.forEach(walk);
  };
  walk(zone.id);
  // The foot of the trunk stays in view, so the lit path can be followed from where it starts; a close view keeps the fork.
  // On wide screens the trunk's foot runs off the bottom edge, as in the target, so the crown gets the room.
  if (close) add(0, -250, 40);
  else add(0, -70, 0);
  return box;
}

interface Inset { l: number; r: number; t: number; b: number }

/** The camera that fits a box into the safe part of the scene: clear of the top bar, the info card and the controls. */
function fitInset(box: Box, w: number, h: number, inset: Inset, pad: number, maxK: number): Camera {
  const aw = Math.max(1, w - inset.l - inset.r);
  const ah = Math.max(1, h - inset.t - inset.b);
  const fit = fitCamera(box, aw, ah, pad, maxK);
  // The fitted box's centre lands in the middle of the safe area, not the middle of the scene.
  const sx = inset.l + aw / 2;
  const sy = inset.t + ah / 2;
  return { x: fit.x - (sx - w / 2) / fit.k, y: fit.y - (sy - h / 2) / fit.k, k: fit.k };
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
/** Leaf sprites stand on their stem at 0,0 and point up; the engine's leaves point along +x, so they turn a quarter. */
const LEAF_LEN = 30;
const TIP_LEN = 44;

type PaintedLeaf = Painted["leaves"][number];

const Canopy = memo(function Canopy({ painted, near, leafy, roots }: { painted: Painted; near: Set<string> | null; leafy: number; roots: string[] }) {
  const isNear = (id: string) => near === null || near.has(id);
  const parts = useMemo(() => {
    const nearB = painted.boughs.filter((b) => isNear(b.id));
    const farB = painted.boughs.filter((b) => !isNear(b.id));
    const nearT = painted.twigs.filter((t) => isNear(t.owner));
    const farT = painted.twigs.filter((t) => !isNear(t.owner));
    const nearL = painted.leaves.filter((l) => isNear(l.owner) && !l.tip);
    const tipL = painted.leaves.filter((l) => isNear(l.owner) && l.tip);
    const farL = painted.leaves.filter((l) => !isNear(l.owner));
    return { nearB, farB, nearT, farT, nearL, tipL, farL };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [painted, near]);

  const leafImg = (names: readonly string[], len: number) => (l: PaintedLeaf, i: number) => (
    <image
      key={i}
      href={kitSrc(names[l.v])}
      x={-len / 2}
      y={-len}
      width={len}
      height={len}
      transform={`translate(${l.x} ${l.y}) rotate(${l.rot + 90}) scale(${(l.s * leafy).toFixed(2)})`}
    />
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

      {/* Far boughs and their leaves fall back into the dark; the zone being explored stays bright. */}
      <g opacity={0.5}>{parts.farL.map(leafImg(FAR_LEAF, LEAF_LEN))}</g>
      {parts.farB.length > 0 && (
        <g opacity={0.62}>
          <use href="#tm-set-far" fill="url(#tm-bark-pat)" stroke="#0f0806" strokeOpacity={0.5} strokeWidth={1} />
          <use href="#tm-set-far" fill="#06141b" opacity={0.35} />
        </g>
      )}

      {/* Leaves along the boughs sit behind the wood. */}
      <g>{parts.nearL.map(leafImg(NEAR_LEAF, LEAF_LEN))}</g>

      {/* Near wood: painted bark, shaded from a warm crown to a dark foot, with a soft rim on the lit side. */}
      <use href="#tm-set-near" fill="url(#tm-bark-pat)" stroke="#120a06" strokeOpacity={0.75} strokeWidth={1.2} />
      <use href="#tm-set-near" fill="url(#tm-bark-shade)" />
      {/* night bark sits darker, so the leaves, plants and names carry the light */}
      <use href="#tm-set-near" fill="#0b0604" opacity={0.3} />
      <g mask="url(#tm-mask-near)">
        <use href="#tm-set-near" fill="#ffd9a8" opacity={0.16} transform="translate(-3 -2)" filter="url(#tm-blur3)" />
      </g>

      {/* Clusters at the bough tips come in front, so every bough ends in leaves. */}
      <g>{parts.tipL.map(leafImg(TIP_LEAF, TIP_LEN))}</g>
    </>
  );
});

function SceneDefs() {
  return (
    <defs>
      {/* The kit's bark tiles along the wood; its grain runs up the trunk. */}
      <pattern id="tm-bark-pat" patternUnits="userSpaceOnUse" width={96} height={96}>
        <image href={kitSrc("bark")} width={96} height={96} preserveAspectRatio="none" />
      </pattern>
      <linearGradient id="tm-bark-shade" gradientUnits="userSpaceOnUse" x1="0" y1="-720" x2="0" y2="20">
        <stop offset="0" stopColor="#ffcf96" stopOpacity="0.12" />
        <stop offset="0.55" stopColor="#1a0f08" stopOpacity="0.12" />
        <stop offset="1" stopColor="#0c0604" stopOpacity="0.55" />
      </linearGradient>
      <filter id="tm-blur3" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3" /></filter>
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
  const inset = useMemo<Inset>(() => {
    // The top bar sits in the page header now; the trunk may run under the controls bar and off the bottom edge.
    const t = 12;
    const b = phone ? 10 : 24;
    if (card === "side") return { l: size.w >= 1100 ? 364 : 330, r: 8, t, b };
    return { l: phone ? 34 : 0, r: phone ? 34 : 8, t, b };
  }, [card, size, phone]);

  // Concept tips are spread so that, in the biggest skill's view, markers stand clear of each other and of the selection's halo.
  const minGap = phone ? 70 : size.w >= 1100 ? 100 : 90;
  const spread = useMemo(() => {
    if (!size.w || !size.h) return 0;
    const ref = [...tree.nodes.values()].filter((n) => n.kind === "subarea").sort((a, b) => b.leaves - a.leaves)[0];
    if (!ref) return 0;
    const refInset: Inset = { ...inset, l: phone ? inset.l : size.w >= 1100 ? 364 : 330 };
    const k0 = fitInset(zoneBox(tree, geo, ref, geo.nodes), size.w, size.h, refInset, phone ? 30 : 44, 1.5).k;
    const w1 = Math.min(420, minGap / k0);
    // The spread widens the tree a little, so measure again with it.
    const p1 = paintTree(tree, geo, w1);
    const k1 = fitInset(zoneBox(tree, geo, ref, p1.pos), size.w, size.h, refInset, phone ? 30 : 44, 1.5).k;
    return Math.round(Math.min(420, minGap / k1) / 8) * 8;
  }, [tree, geo, size.w, size.h, inset, phone, minGap]);
  const painted = useMemo(() => paintTree(tree, geo, spread), [tree, geo, spread]);

  const target = useMemo(() => {
    if (!size.w || !size.h) return null;
    const root = zone.kind === "root";
    // A phone shows the selected concept's own topic up close; the rest of the skill is a drag away.
    const close = phone && selected.kind === "skill";
    const box = { ...zoneBox(tree, geo, close ? tree.nodes.get(selected.parentId!)! : zone, painted.pos, close) };
    return fitInset(box, size.w, size.h, inset, root ? 28 : phone ? 30 : 44, root ? 1.2 : phone ? 1.5 : 2.4);
  }, [tree, geo, zone, size, inset, phone, painted, selected]);

  // ---- a skill on a wide screen is drawn on the painted trunk: placed in the world where the skill's own view puts it,
  // so it pans and zooms with the map, and every plant stands on one of its boughs.
  const artMode = !phone && size.w >= 1024 && zone.kind !== "root" && zone.kind !== "area";
  const art = useMemo(() => {
    if (!artMode || !target) return null;
    const ah = size.h * 0.9;
    const aw = (ah * TRUNK_ART.w) / TRUNK_ART.h;
    const sx = size.w * 0.48 - TRUNK_ART.foot * aw;
    const sy = size.h - ah + 8;
    const k = target.k;
    const x = target.x + (sx - size.w / 2) / k;
    const y = target.y + (sy - size.h / 2) / k;
    const w = aw / k;
    const h = ah / k;
    const at = (px: number, py: number) => ({ x: x + (px / TRUNK_ART.w) * w, y: y + (py / TRUNK_ART.h) * h });
    return { x, y, w, h, at };
  }, [artMode, target, size]);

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

  const plantPx = size.w >= 1100 ? 58 : size.w >= 800 ? 52 : size.w >= 600 ? 48 : 38;
  const areaFont = size.w >= 900 ? 23 : size.w >= 600 ? 21 : 14;

  const placed = useMemo(() => {
    if (!cam || !size.w) return [];
    const safe: Rect = { x0: inset.l, y0: inset.t, x1: size.w - inset.r, y1: size.h - inset.b };
    const pillSign = signs.find((s) => s.look === "pill");
    const base = toScreen(cam, size.w, size.h, geo.base);
    const pillW = pillSign ? Math.min(300, pillSign.node.title.length * 11 + 60) : 190;
    const pillTop = Math.min(base.y - 30, size.h - (phone ? 40 : 66));
    // On wide screens the skill's name sits at the foot of the scene, left of the controls bar, as in the target.
    const pillX = phone ? base.x : Math.max(size.w * 0.3, Math.min(base.x, size.w - 690));
    const obstacles: Rect[] = [{ x0: pillX - pillW / 2, y0: pillTop, x1: pillX + pillW / 2, y1: pillTop + 46 }];
    if (!phone) obstacles.push({ x0: 0, y0: size.h - 160, x1: card ? 0 : 220, y1: size.h });

    const plantIn: PlantIn[] = [];
    const areaIn: AreaIn[] = [];
    const info = new Map<string, { textW: number; labels: boolean; centre: { x: number; y: number }; rot: number; status: string }>();
    // The lit path is an obstacle too: no name runs along it.
    const soft: Rect[] = [];
    const selCentre = selected.kind === "skill" && painted.pos.get(selected.id) ? toScreen(cam, size.w, size.h, painted.pos.get(selected.id)!) : null;
    for (const w of art ? [] : chainPoints(tree, geo, selected.id, painted.pos)) {
      const p = toScreen(cam, size.w, size.h, w);
      if (selCentre && Math.hypot(p.x - selCentre.x, p.y - (selCentre.y - plantPx * 0.38)) < plantPx * 0.9) continue;
      soft.push({ x0: p.x - 9, y0: p.y - 9, x1: p.x + 9, y1: p.y + 9 });
    }
    // On the painted trunk the selected concept takes the best slot, the others the next ones in the skill's order.
    const slotOf = new Map<string, number>();
    const topicOf = new Map<string, number>();
    if (art) {
      const plants = signs.filter((s) => s.look === "plant").map((s) => s.node.id);
      const order = [...plants.filter((id) => id === selected.id), ...plants.filter((id) => id !== selected.id)];
      order.forEach((id, i) => slotOf.set(id, i));
      signs.filter((s) => s.look === "area" && s.node.kind === "topic").forEach((s, i) => topicOf.set(s.node.id, i));
    }
    signs.forEach((s, i) => {
      const n = s.node;
      const id = String(i);
      const slot = art ? TRUNK_ART.slots[slotOf.get(n.id) ?? -1] : undefined;
      if (s.look === "plant") {
        const at = toScreen(cam, size.w, size.h, slot && art ? art.at(slot[0], slot[1]) : painted.pos.get(n.id)!);
        const leaf = leaves.get(n.conceptId!);
        const current = n.id === selected.id;
        const status = statusLine(leaf, needs.get(n.conceptId!), current && !phone);
        const labels = !phone || current || !!leaf?.due;
        const textW = labels ? Math.min(300, Math.max(n.title.length * 8.2, status.length * 6.6, 70)) : 0;
        // The plant stands on its bough: the foot of the drawing is the node.
        const centre = { x: at.x, y: at.y - plantPx * 0.38 };
        info.set(id, { textW, labels, centre, rot: 0, status });
        plantIn.push({
          id, x: centre.x, y: centre.y, r: plantPx / 2, textW, textH: 40, optional: !current, vertical: true, priority: current ? 0 : leaf?.due ? 1 : n.parentId === selected.parentId || n.parentId === selected.id ? 2 : 3,
          prefer: (at.x > (safe.x0 + safe.x1) / 2 + 60 ? -1 : 1) as 1 | -1,
        });
      } else if (s.look === "area") {
        const seg = painted.segs.find((g) => g.id === n.id);
        const onArt = art ? TRUNK_ART.topics[topicOf.get(n.id) ?? -1] : undefined;
        const mid = onArt && art ? art.at(onArt[0], onArt[1]) : seg && n.kind === "topic" ? quadPt(seg.p0, seg.c, seg.p1, 0.88) : signAnchor(tree, geo, n.id);
        const at = toScreen(cam, size.w, size.h, mid);
        const w = Math.min(320, Math.max(n.title.length * areaFont * 0.78, countLine(tree, n.id).length * 7, 80)) + 16;
        const rot = onArt ? onArt[2] : seg && n.kind === "topic" ? segDeg(seg.p0, seg.c, seg.p1) : dirDeg(geo.nodes.get(n.id)!.angle);
        info.set(id, { textW: 0, labels: true, centre: at, rot, status: "" });
        // A tilted name takes more room than its own box.
        const h = areaFont + 30 + Math.abs(rot) * 0.9;
        areaIn.push({ id, x: at.x, y: at.y, w: w * Math.cos((rot * Math.PI) / 180) + h * 0.3, h });
      }
    });
    const out = layoutLabels({ plants: plantIn, areas: areaIn, obstacles, soft, safe });

    return signs.map((s, i) => {
      const id = String(i);
      const none = { flip: false, rot: 0, textW: 0, labels: true, place: "right" as "right" | "left" | "up" | "down", dy: 0, status: "", hide: false };
      if (s.role === "more") {
        const at = toScreen(cam, size.w, size.h, { x: 0, y: -60 });
        return { id, x: at.x, y: at.y, ...none };
      }
      if (s.look === "pill") return { id, x: pillX, y: pillTop, ...none, hidden: (phone && base.y - 30 > size.h - 40) || (phone && selected.kind === "skill") };
      const f = info.get(id)!;
      if (s.look === "area") {
        const a = out.areas.get(id)!;
        return { id, x: a.x, y: a.y, ...none, rot: f.rot, hidden: a.hidden };
      }
      const p = out.plants.get(id)!;
      return { id, x: f.centre.x, y: f.centre.y, ...none, textW: f.textW, labels: f.labels, place: p.place, dy: p.dy, status: f.status, hide: p.hidden || !f.labels };
    });
  }, [signs, cam, size, geo, tree, painted, leaves, needs, selected, phone, plantPx, areaFont, inset, card, art]);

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
  const lit = selected.kind === "root" ? null : chainPath(tree, geo, selected.id, painted.pos);
  const litTo = painted.pos.get(selected.id);

  const mini = useMemo<MiniDot[]>(
    () =>
      [...tree.nodes.values()]
        .filter((n) => n.kind === "skill")
        .map((n) => {
          const p = painted.pos.get(n.id)!;
          const nf = needs.has(n.conceptId!);
          return { x: p.x, y: p.y, color: accentFor(leaves.get(n.conceptId!), nf), selected: n.id === selected.id };
        }),
    [tree, painted, leaves, needs, selected.id],
  );

  const reset = () => target && flyTo(target);

  // Pan: drag always moves the map; the Pan button also lets the arrow keys move it, for keyboard users.
  const [panMode, setPanMode] = useState(false);
  const panBy = (dx: number, dy: number) => {
    const c = camRef.current;
    if (!c) return;
    if (anim.current) cancelAnimationFrame(anim.current);
    setCam({ ...c, x: c.x + dx / c.k, y: c.y + dy / c.k });
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!panMode) return;
    const step = e.shiftKey ? 240 : 80;
    const move: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const m = move[e.key];
    if (m) {
      e.preventDefault();
      panBy(m[0], m[1]);
    } else if (e.key === "Escape") setPanMode(false);
  };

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
        onKeyDown={onKeyDown}
        tabIndex={panMode ? 0 : undefined}
        data-pan={panMode ? "true" : undefined}
      >
        <svg className="absolute inset-0 size-full" viewBox={viewBox} aria-hidden="true" preserveAspectRatio="none">
          <SceneDefs />
          {art ? (
            <image href={kitSrc(TRUNK_ART.src)} x={art.x} y={art.y} width={art.w} height={art.h} preserveAspectRatio="none" />
          ) : (
            <Canopy painted={painted} near={near} leafy={leafy} roots={geo.roots} />
          )}

          {!art && lit && litTo && cam && (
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
              <path d={lit} fill="none" stroke="url(#tm-lit)" strokeWidth={14 / k} strokeLinecap="round" opacity={0.3} filter="url(#tm-lit-blur)" />
              <path d={lit} fill="none" stroke="url(#tm-lit)" strokeWidth={3 / k} strokeLinecap="round" opacity={0.55} />
              <path d={lit} fill="none" stroke="#f4fffb" strokeWidth={1.2 / k} strokeLinecap="round" opacity={0.7} />
            </g>
          )}

          {/* Concepts that carry no sign at this level are small plants on their twigs. */}
          {[...tree.nodes.values()]
            .filter((n) => !art && n.kind === "skill" && !signed.has(n.id))
            .map((n) => {
              const p = painted.pos.get(n.id)!;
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
                  <image
                    href={kitSrc(needs.has(n.conceptId!) ? "seed" : kitPlantName(leaf?.stage ?? null, isFaded(leaf?.health ?? null)))}
                    x={-12}
                    y={-14}
                    width={24}
                    height={24}
                    opacity={needs.has(n.conceptId!) || !leaf ? 0.7 : 1}
                  />
                  {needs.has(n.conceptId!) && <image href={kitSrc("lock")} x={2} y={-2} width={11} height={11} />}
                  {leaf?.due && <circle r={14} fill="none" stroke="var(--tree-ready)" strokeWidth={1.8} />}
                </g>
              );
            })}
        </svg>
        <div className="tree-vig" aria-hidden="true" />

        <p className="tree-hint" aria-live="polite">{panMode ? "Drag, or use the arrow keys, to move around. Esc stops." : hint}</p>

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
              <button key={n.id} ref={setRef} type="button" className="tree-pill" data-hidden={"hidden" in box && box.hidden ? "true" : undefined} style={at} aria-current={current ? "true" : undefined} title={n.title} onClick={() => onSelect(n.id)}>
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
                data-hidden={"hidden" in box && box.hidden ? "true" : undefined}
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
          const place = "place" in box ? box.place : "right";
          const hide = "hide" in box && box.hide;
          const textStyle: React.CSSProperties = { width: box.textW || undefined };
          if (place === "right") Object.assign(textStyle, { left: plantPx + 10, top: `calc(50% + ${box.dy}px)`, transform: "translateY(-50%)" });
          else if (place === "left") Object.assign(textStyle, { right: plantPx + 10, top: `calc(50% + ${box.dy}px)`, transform: "translateY(-50%)" });
          else if (place === "up") Object.assign(textStyle, { left: "50%", bottom: plantPx + 2, transform: "translateX(-50%)" });
          else Object.assign(textStyle, { left: "50%", top: plantPx + 2, transform: "translateX(-50%)" });
          return (
            <button
              key={n.id}
              ref={setRef}
              type="button"
              className="tree-plant"
              data-place={place}
              data-hide={hide ? "true" : undefined}
              data-current={current ? "true" : undefined}
              data-due={leaf?.due ? "true" : undefined}
              data-recent={recentSet.has(n.conceptId!) ? "true" : undefined}
              aria-current={current ? "true" : undefined}
              title={n.title}
              style={{ ...at, width: plantPx, height: plantPx, transform: "translate(-50%, -50%)" }}
              onClick={() => onSelect(n.id)}
            >
              <span className="tree-plant-art" style={{ width: plantPx, height: plantPx }}>
                <KitPlant stage={leaf?.stage ?? null} faded={isFaded(leaf?.health ?? null)} needsFirst={nf} size={plantPx} current={current} />
              </span>
              <span className="tree-plant-text" style={textStyle}>
                <span className="tree-plant-name block">{n.title}</span>
                <span className="tree-plant-line block" style={{ color: accentFor(leaf, nf) }}>{"status" in box ? box.status : ""}</span>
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
        <button
          type="button"
          aria-label="Pan"
          aria-pressed={panMode}
          onClick={() => {
            const on = !panMode;
            setPanMode(on);
            if (on) requestAnimationFrame(() => frame.current?.focus({ preventScroll: true }));
          }}
        >
          <svg viewBox="0 0 20 20" width={18} height={18} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10 2v16M2 10h16M10 2 7.5 4.5M10 2l2.5 2.5M10 18l-2.5-2.5M10 18l2.5-2.5M2 10l2.5-2.5M2 10l2.5 2.5M18 10l-2.5-2.5M18 10l-2.5 2.5" /></svg>
          <span className="tree-ctl-text">Pan</span>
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
