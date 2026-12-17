/**
 * The painted look of the skill tree, worked out from the plain layout in `lib/tree/geometry.ts`: a sturdy
 * tapered trunk and boughs, leaves scattered along every bough and around its tip, and the curve of a lit path from
 * the trunk's foot to any node. Plain numbers and path strings only, so it runs without a browser. The same
 * catalog always paints the same tree.
 */
import { pathTo, type NodeKind, type SkillTree } from "@/lib/tree/catalog";
import { taper, type Pt, type TreeGeometry } from "@/lib/tree/geometry";

/** Same outward squash the layout uses, so a bough leaves its parent the way the layout meant. */
const SQUASH = { x: 1.1, y: 0.84 };
const dirOf = (angle: number): Pt => ({ x: Math.sin(angle) * SQUASH.x, y: -Math.cos(angle) * SQUASH.y });

/** Painted thickness against the layout's: the layout's widths suit a flat sketch, a painted tree needs wood. */
const WOOD: Record<Exclude<NodeKind, "root">, number> = { area: 2.9, subarea: 2.7, topic: 2.6, skill: 2.9 };
export const TRUNK_BASE = 176;
export const TRUNK_TOP = 108;
const TRUNK_HEIGHT = 250;

export interface Seg {
  id: string;
  kind: NodeKind;
  p0: Pt;
  c: Pt;
  p1: Pt;
  /** Painted width at the start and at the tip. */
  w0: number;
  w1: number;
}

export interface Leaf {
  x: number;
  y: number;
  /** Degrees. */
  rot: number;
  s: number;
  /** Which of the three leaf drawings. */
  v: 0 | 1 | 2;
  /** The node whose bough carries it, for dimming. */
  owner: string;
  /** Drawn over the wood rather than behind it, so boughs read as passing through the foliage. */
  front?: boolean;
}

export interface Painted {
  /** Where each node stands in the painted tree: concepts are staggered along their twigs so neighbours do not touch. */
  pos: Map<string, Pt>;
  trunk: string;
  segs: Seg[];
  boughs: { id: string; d: string }[];
  leaves: Leaf[];
  /** Hairline twigs that carry no label. */
  twigs: { d: string; owner: string }[];
}

/** A small seeded random generator (mulberry32), so leaves never shuffle between renders. */
function rand(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function quad(p0: Pt, c: Pt, p1: Pt, t: number): { p: Pt; tx: number; ty: number } {
  const u = 1 - t;
  const p = { x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x, y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y };
  const dx = 2 * u * (c.x - p0.x) + 2 * t * (p1.x - c.x);
  const dy = 2 * u * (c.y - p0.y) + 2 * t * (p1.y - c.y);
  const len = Math.hypot(dx, dy) || 1;
  return { p, tx: dx / len, ty: dy / len };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** The trunk bows to one side and straightens, so it reads as grown rather than drawn with a ruler. */
const TRUNK_CTRL: Pt = { x: -70, y: -TRUNK_HEIGHT * 0.5 };

/** The owner id of the scenery boughs: they always stay bright. */
export const DECOR_ID = "decor";
const DECOR: { from: [number, number]; ctrl: [number, number]; to: [number, number]; w: number }[] = [
  { from: [-20, -140], ctrl: [-340, -80], to: [-610, -320], w: 56 },
  { from: [-10, -225], ctrl: [-230, -400], to: [-440, -750], w: 42 },
  { from: [0, -235], ctrl: [130, -520], to: [70, -790], w: 32 },
  { from: [10, -190], ctrl: [340, -290], to: [590, -570], w: 46 },
  { from: [10, -160], ctrl: [310, -50], to: [590, -190], w: 46 },
];

/** A stable number from 0 to 1 for a node, so every bough keeps the same bend between renders. */
function unit(seed: string): number {
  return rand(seed)();
}

/**
 * The control point of a bough: out along its parent's direction, then pulled to one side by an amount that
 * depends on the bough, so neighbours sweep in graceful, different curves.
 */
export function boughCtrl(p: Pt & { kind: NodeKind; angle: number }, c: Pt, id: string): Pt {
  const dist = Math.hypot(c.x - p.x, c.y - p.y) || 1;
  const out = p.kind === "root" ? { x: 0, y: -1 } : dirOf(p.angle);
  const nx = -(c.y - p.y) / dist;
  const ny = (c.x - p.x) / dist;
  const bend = (0.16 + unit(`${id}:bend`) * 0.2) * (unit(`${id}:side`) < 0.5 ? -1 : 1);
  return { x: p.x + out.x * dist * 0.45 + nx * dist * bend, y: p.y + out.y * dist * 0.45 + ny * dist * bend };
}

/** How far, in world units, the tips of neighbouring concepts are pushed along their twigs. */
const STAGGER = [-45, 10, 65, 120];

export function paintTree(tree: SkillTree, geo: TreeGeometry, spread = 0): Painted {
  const pos = new Map<string, Pt>();
  for (const [id, n] of geo.nodes) {
    let { x, y } = n;
    const node = tree.nodes.get(id)!;
    if (node.kind === "skill" && node.parentId) {
      const i = tree.nodes.get(node.parentId)!.childIds.indexOf(id);
      const d = dirOf(n.angle);
      const len = Math.hypot(d.x, d.y) || 1;
      const off = STAGGER[((i % 4) + 4) % 4];
      x += (d.x / len) * off;
      y += (d.y / len) * off;
    }
    pos.set(id, { x, y });
  }
  // Concept tips never stand closer than `spread` world units: neighbours are pushed apart (a little each round, never
  // far from where the layout put them), so markers keep clear of each other and of the selection's halo.
  if (spread > 0) {
    const ids = [...tree.nodes.values()].filter((n) => n.kind === "skill").map((n) => n.id);
    const home = new Map(ids.map((id) => [id, { ...pos.get(id)! }]));
    for (let round = 0; round < 60; round++) {
      let moved = false;
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const a = pos.get(ids[i])!;
          const b = pos.get(ids[j])!;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 0.01;
          if (d >= spread) continue;
          moved = true;
          const push = (spread - d) / 2 + 0.5;
          a.x -= (dx / d) * push;
          a.y -= (dy / d) * push;
          b.x += (dx / d) * push;
          b.y += (dy / d) * push;
        }
      }
      // Keep each tip within reach of its home.
      for (const id of ids) {
        const p = pos.get(id)!;
        const h = home.get(id)!;
        const off = Math.hypot(p.x - h.x, p.y - h.y);
        if (off > 280) {
          p.x = h.x + ((p.x - h.x) / off) * 280;
          p.y = h.y + ((p.y - h.y) / off) * 280;
        }
      }
      if (!moved) break;
    }
  }
  const trunk = taper({ x: 0, y: 14 }, TRUNK_CTRL, { x: 0, y: -TRUNK_HEIGHT }, TRUNK_BASE, TRUNK_TOP, 22);
  const segs: Seg[] = [];
  const boughs: Painted["boughs"] = [];
  const leaves: Leaf[] = [];
  const twigs: Painted["twigs"] = [];

  const widthOf = (id: string): number => {
    const n = geo.nodes.get(id)!;
    return n.kind === "root" ? TRUNK_TOP : n.width * WOOD[n.kind];
  };

  for (const n of tree.nodes.values()) {
    if (!n.parentId) continue;
    const p = geo.nodes.get(n.parentId)!;
    const c = { ...geo.nodes.get(n.id)!, ...pos.get(n.id)! };
    const dist = Math.hypot(c.x - p.x, c.y - p.y);
    const ctrl = boughCtrl(p, c, n.id);
    const w1 = Math.max(n.kind === "skill" ? 22 : 5, widthOf(n.id));
    const w0 = Math.max(w1, Math.min(widthOf(n.parentId), w1 * 1.35));
    segs.push({ id: n.id, kind: n.kind, p0: { x: p.x, y: p.y }, c: ctrl, p1: { x: c.x, y: c.y }, w0, w1 });
    boughs.push({ id: n.id, d: taper(p, ctrl, c, w0, w1, 18) });

    const random = rand(`${n.id}:leaf`);
    // Leaves along the bough, on both sides, angled away from it.
    const along = n.kind === "skill" ? 2 : Math.max(3, Math.round(dist / 70));
    for (let i = 0; i < along; i++) {
      const t = 0.2 + 0.8 * random();
      const { p: at, tx, ty } = quad(p, ctrl, c, t);
      const side = random() < 0.5 ? -1 : 1;
      const off = side * (w1 / 2 + 2 + random() * 14);
      const heading = (Math.atan2(ty, tx) * 180) / Math.PI;
      leaves.push({
        x: r1(at.x - ty * off),
        y: r1(at.y + tx * off),
        rot: r1(heading + side * (30 + random() * 60)),
        s: r1(1.2 + random() * 0.6),
        v: Math.floor(random() * 3) as 0 | 1 | 2,
        owner: n.id,
        front: random() < 0.16,
      });
    }
    // A cluster at the tip, so the end of every bough is leafy.
    const around = n.kind === "skill" ? 2 : 3;
    const reach = n.kind === "skill" ? 26 : 30;
    for (let i = 0; i < around; i++) {
      const a = random() * Math.PI * 2;
      const d = Math.sqrt(random()) * reach;
      leaves.push({
        x: r1(c.x + Math.cos(a) * d),
        y: r1(c.y + Math.sin(a) * d * 0.8),
        rot: r1((a * 180) / Math.PI + (random() - 0.5) * 50),
        s: r1(1.25 + random() * 0.55),
        v: Math.floor(random() * 3) as 0 | 1 | 2,
        owner: n.id,
        front: random() < 0.14,
      });
    }
  }
  // The layout's own side twigs, kept slim.
  geo.twigs.forEach((t, i) => {
    if (i % 2 === 0) twigs.push(t);
  });
  // Long bare boughs that sweep out to every side, so the scene reads as one big tree whichever part is in view.
  DECOR.forEach((b, i) => {
    const p0 = { x: b.from[0], y: b.from[1] };
    const c = { x: b.ctrl[0], y: b.ctrl[1] };
    const p1 = { x: b.to[0], y: b.to[1] };
    twigs.push({ d: taper(p0, c, p1, b.w, 5, 18), owner: DECOR_ID });
    const random = rand(`decor:${i}`);
    const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    const count = Math.round(len / 80);
    for (let k = 0; k < count; k++) {
      const t = 0.3 + 0.7 * ((k + random() * 0.8) / count);
      const { p: at, tx, ty } = quad(p0, c, p1, t);
      const side = random() < 0.5 ? -1 : 1;
      const off = side * (4 + random() * 16);
      const heading = (Math.atan2(ty, tx) * 180) / Math.PI;
      leaves.push({
        x: r1(at.x - ty * off),
        y: r1(at.y + tx * off),
        rot: r1(heading + side * (30 + random() * 60)),
        s: r1(1.2 + random() * 0.6),
        v: Math.floor(random() * 3) as 0 | 1 | 2,
        owner: DECOR_ID,
        front: random() < 0.12,
      });
    }
    // Thin curving forks off each scenery bough, each ending in a small leaf tuft: the fine branching of the target.
    for (let k = 0; k < 3; k++) {
      const t = 0.32 + k * 0.22 + random() * 0.08;
      const { p: at, tx, ty } = quad(p0, c, p1, t);
      const side = (k + i) % 2 === 0 ? -1 : 1;
      const ang = Math.atan2(ty, tx) + side * (0.45 + random() * 0.45);
      const flen = 110 + random() * 120;
      const f1 = { x: at.x + Math.cos(ang) * flen, y: at.y + Math.sin(ang) * flen };
      const bendAng = ang - side * 0.55;
      const fc = { x: at.x + Math.cos(bendAng) * flen * 0.55, y: at.y + Math.sin(bendAng) * flen * 0.55 };
      twigs.push({ d: taper(at, fc, f1, Math.max(8, b.w * 0.3), 3, 14), owner: DECOR_ID });
      for (let q = 0; q < 3; q++) {
        const a = random() * Math.PI * 2;
        const d = Math.sqrt(random()) * 20;
        leaves.push({ x: r1(f1.x + Math.cos(a) * d), y: r1(f1.y + Math.sin(a) * d * 0.8), rot: r1((a * 180) / Math.PI), s: r1(1.15 + random() * 0.5), v: Math.floor(random() * 3) as 0 | 1 | 2, owner: DECOR_ID });
      }
    }
    for (let k = 0; k < 5; k++) {
      const a = random() * Math.PI * 2;
      const d = Math.sqrt(random()) * 22;
      leaves.push({ x: r1(p1.x + Math.cos(a) * d), y: r1(p1.y + Math.sin(a) * d * 0.8), rot: r1((a * 180) / Math.PI), s: r1(1.25 + random() * 0.55), v: Math.floor(random() * 3) as 0 | 1 | 2, owner: DECOR_ID });
    }
  });
  // Keep a clear corridor around every concept, so its name reads on dark ground rather than on foliage.
  const spots = [...tree.nodes.values()].filter((n) => n.kind === "skill").map((n) => pos.get(n.id) ?? geo.nodes.get(n.id)!);
  const clear = (l: Leaf) => spots.some((q) => l.x > q.x - 70 && l.x < q.x + 160 && Math.abs(l.y - (q.y - 18)) < 26);
  return { pos, trunk, segs, boughs, leaves: leaves.filter((l) => !clear(l)), twigs };
}

/**
 * The curve the lit path follows: up the trunk, then out along each bough to the node. Null for the root, which has
 * no path to light.
 */
export function chainPath(tree: SkillTree, geo: TreeGeometry, id: string, pos?: Map<string, Pt>): string | null {
  const chain = pathTo(tree, id);
  if (chain.length < 2) return null;
  let d = `M 0 8 Q ${TRUNK_CTRL.x} ${TRUNK_CTRL.y} 0 ${-TRUNK_HEIGHT}`;
  for (let i = 1; i < chain.length; i++) {
    const p = geo.nodes.get(chain[i - 1].id)!;
    const c = pos?.get(chain[i].id) ?? geo.nodes.get(chain[i].id)!;
    const k = boughCtrl(p, c, chain[i].id);
    d += ` Q ${r1(k.x)} ${r1(k.y)} ${r1(c.x)} ${r1(c.y)}`;
  }
  return d;
}

/** Points along the lit path, in world units, for keeping names clear of it. */
export function chainPoints(tree: SkillTree, geo: TreeGeometry, id: string, pos?: Map<string, Pt>, step = 24): Pt[] {
  const chain = pathTo(tree, id);
  if (chain.length < 2) return [];
  const out: Pt[] = [];
  const sample = (p0: Pt, c: Pt, p1: Pt) => {
    const len = Math.hypot(p1.x - p0.x, p1.y - p0.y) + Math.hypot(c.x - p0.x, c.y - p0.y);
    const n = Math.max(2, Math.round(len / step));
    for (let i = 0; i <= n; i++) out.push(quad(p0, c, p1, i / n).p);
  };
  sample({ x: 0, y: 8 }, TRUNK_CTRL, { x: 0, y: -TRUNK_HEIGHT });
  for (let i = 1; i < chain.length; i++) {
    const p = geo.nodes.get(chain[i - 1].id)!;
    const c = pos?.get(chain[i].id) ?? geo.nodes.get(chain[i].id)!;
    sample({ x: p.x, y: p.y }, boughCtrl(p, c, chain[i].id), c);
  }
  return out;
}
