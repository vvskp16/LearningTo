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
export const TRUNK_BASE = 146;
export const TRUNK_TOP = 92;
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
  const trunk = taper({ x: 0, y: 14 }, { x: -18, y: -TRUNK_HEIGHT * 0.5 }, { x: 0, y: -TRUNK_HEIGHT }, TRUNK_BASE, TRUNK_TOP, 22);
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
    const out = p.kind === "root" ? { x: 0, y: -1 } : dirOf(p.angle);
    const ctrl = { x: p.x + out.x * dist * 0.45, y: p.y + out.y * dist * 0.45 };
    const w1 = Math.max(5, widthOf(n.id));
    const w0 = Math.max(w1, Math.min(widthOf(n.parentId), w1 * 1.35));
    segs.push({ id: n.id, kind: n.kind, p0: { x: p.x, y: p.y }, c: ctrl, p1: { x: c.x, y: c.y }, w0, w1 });
    boughs.push({ id: n.id, d: taper(p, ctrl, c, w0, w1, 18) });

    const random = rand(`${n.id}:leaf`);
    // Leaves along the bough, on both sides, angled away from it.
    const along = n.kind === "skill" ? 3 : Math.max(3, Math.round(dist / 24));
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
        s: r1(0.75 + random() * 0.65),
        v: Math.floor(random() * 3) as 0 | 1 | 2,
        owner: n.id,
        front: random() < 0.22,
      });
    }
    // A cluster at the tip, so the end of every bough is leafy.
    const around = n.kind === "skill" ? 5 : n.kind === "topic" ? 7 : 6;
    const reach = n.kind === "skill" ? 56 : 48;
    for (let i = 0; i < around; i++) {
      const a = random() * Math.PI * 2;
      const d = Math.sqrt(random()) * reach;
      leaves.push({
        x: r1(c.x + Math.cos(a) * d),
        y: r1(c.y + Math.sin(a) * d * 0.8),
        rot: r1((a * 180) / Math.PI + (random() - 0.5) * 50),
        s: r1(0.8 + random() * 0.6),
        v: Math.floor(random() * 3) as 0 | 1 | 2,
        owner: n.id,
        front: random() < 0.18,
      });
    }
  }
  // The layout's own side twigs, kept slim.
  for (const t of geo.twigs) twigs.push(t);
  return { pos, trunk, segs, boughs, leaves, twigs };
}

/**
 * The curve the lit path follows: up the trunk, then out along each bough to the node. Null for the root, which has
 * no path to light.
 */
export function chainPath(tree: SkillTree, geo: TreeGeometry, id: string, pos?: Map<string, Pt>): string | null {
  const chain = pathTo(tree, id);
  if (chain.length < 2) return null;
  let d = `M 0 8 Q -18 ${-TRUNK_HEIGHT * 0.5} 0 ${-TRUNK_HEIGHT}`;
  for (let i = 1; i < chain.length; i++) {
    const p = geo.nodes.get(chain[i - 1].id)!;
    const c = pos?.get(chain[i].id) ?? geo.nodes.get(chain[i].id)!;
    const dist = Math.hypot(c.x - p.x, c.y - p.y);
    const out = p.kind === "root" ? { x: 0, y: -1 } : dirOf(p.angle);
    d += ` Q ${r1(p.x + out.x * dist * 0.45)} ${r1(p.y + out.y * dist * 0.45)} ${r1(c.x)} ${r1(c.y)}`;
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
  sample({ x: 0, y: 8 }, { x: -18, y: -TRUNK_HEIGHT * 0.5 }, { x: 0, y: -TRUNK_HEIGHT });
  for (let i = 1; i < chain.length; i++) {
    const p = geo.nodes.get(chain[i - 1].id)!;
    const c = pos?.get(chain[i].id) ?? geo.nodes.get(chain[i].id)!;
    const dist = Math.hypot(c.x - p.x, c.y - p.y);
    const out2 = p.kind === "root" ? { x: 0, y: -1 } : dirOf(p.angle);
    sample({ x: p.x, y: p.y }, { x: p.x + out2.x * dist * 0.45, y: p.y + out2.y * dist * 0.45 }, c);
  }
  return out;
}
