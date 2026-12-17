/**
 * Where the skill tree grows: a broadleaf tree laid out from the catalog.
 *
 * The trunk rises from its roots to a crown fork. Each area is a main limb,
 * each subarea a bough, each topic a twig, and each skill a leaf on the rim of
 * the crown. Every limb gets a share of the crown's arc in proportion to the
 * skills it carries, so a branch's thickness and spread say how much is in it.
 * Foliage clumps around every branch tip give the crown its silhouette, so the
 * whole thing reads as a tree before a single label appears.
 *
 * Plain numbers only, so it can be tested without a browser. World units:
 * x to the right, y down (as in SVG); the ground line is y = 0.
 */
import type { NodeKind, SkillTree } from "./catalog";

export interface Pt {
  x: number;
  y: number;
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface PlacedNode {
  id: string;
  kind: NodeKind;
  x: number;
  y: number;
  /** Outward direction, radians from straight up (negative leans left). */
  angle: number;
  /** Branch thickness where it reaches this node. */
  width: number;
}

export interface Branch {
  /** The node this branch carries. */
  id: string;
  kind: NodeKind;
  /** A filled, tapered outline. */
  d: string;
}

export interface Clump extends Pt {
  r: number;
  /** Drawn in this order: shade under the crown, the crown, its sunlit tops, then clumps in front of branches. */
  layer: "shade" | "back" | "light" | "front";
  /** The node whose part of the crown this clump belongs to, for dimming. */
  owner: string;
  /** The crown clump a shade or highlight sits on, so both can shrink about the same centre. */
  anchor?: Pt;
}

export interface Twig {
  d: string;
  owner: string;
}

/** A small leaf mark that gives the crown texture. Decorative only. */
export interface Speckle extends Pt {
  rot: number;
  owner: string;
  /** Centre of the clump it sits on. */
  anchor: Pt;
}

export interface TreeGeometry {
  nodes: Map<string, PlacedNode>;
  speckles: Speckle[];
  trunk: string;
  roots: string[];
  branches: Branch[];
  twigs: Twig[];
  clumps: Clump[];
  /** Where the "All skills" sign stands: the foot of the trunk. */
  base: Pt;
  bounds: Box;
}

const TRUNK_HEIGHT = 250;
const CROWN: Pt = { x: 0, y: -TRUNK_HEIGHT };
/** Distance from the crown fork, by kind. Leaves form the rim. */
const RADIUS: Record<Exclude<NodeKind, "root">, number> = { area: 150, subarea: 270, topic: 385, skill: 480 };
/** A crown is wider than it is tall. */
const SQUASH = { x: 1.1, y: 0.84 };
const ARC = 1.32; // radians either side of straight up

const LEAF_WIDTH = 3.2;
export const widthFor = (kind: NodeKind, leaves: number) => (kind === "skill" ? LEAF_WIDTH : 4 + 7 * Math.sqrt(leaves));

/** Small seeded random numbers, so the same catalog always grows the same tree. */
function rng(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Point and unit tangent on a quadratic Bézier. */
function quad(p0: Pt, c: Pt, p1: Pt, t: number): { p: Pt; tx: number; ty: number } {
  const u = 1 - t;
  const p = { x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x, y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y };
  const dx = 2 * u * (c.x - p0.x) + 2 * t * (p1.x - c.x);
  const dy = 2 * u * (c.y - p0.y) + 2 * t * (p1.y - c.y);
  const len = Math.hypot(dx, dy) || 1;
  return { p, tx: dx / len, ty: dy / len };
}

/** A branch as a filled shape that tapers from w0 to w1, with a rounded tip. */
export function taper(p0: Pt, c: Pt, p1: Pt, w0: number, w1: number, steps = 14): string {
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const { p, tx, ty } = quad(p0, c, p1, t);
    const w = (w0 + (w1 - w0) * t) / 2;
    left.push({ x: p.x - ty * w, y: p.y + tx * w });
    right.push({ x: p.x + ty * w, y: p.y - tx * w });
  }
  const tip = w1 / 2;
  const pts = (ps: Pt[]) => ps.map((q) => `${r1(q.x)} ${r1(q.y)}`).join(" L ");
  return `M ${pts(left)} A ${r1(tip)} ${r1(tip)} 0 0 0 ${pts(right.reverse())} Z`;
}

const dirOf = (angle: number): Pt => ({ x: Math.sin(angle) * SQUASH.x, y: -Math.cos(angle) * SQUASH.y });

/**
 * `mirror` grows the first areas on the right instead of the left. The skill tree page uses it so the open skill's
 * concepts fan out to the right of the trunk, clear of the concept card on the left.
 */
export function layoutTree(tree: SkillTree, { mirror = false }: { mirror?: boolean } = {}): TreeGeometry {
  const nodes = new Map<string, PlacedNode>();
  const root = tree.nodes.get(tree.rootId)!;
  const rootWidth = widthFor("root", root.leaves);
  nodes.set(root.id, { id: root.id, kind: "root", x: CROWN.x, y: CROWN.y, angle: 0, width: rootWidth });

  // Give every node a slice of the crown's arc, in proportion to what it carries.
  const weight = (id: string) => {
    const n = tree.nodes.get(id)!;
    return n.kind === "area" ? Math.max(n.leaves, 2.5) : Math.max(n.leaves, 1);
  };
  const place = (id: string, a0: number, a1: number, siblingIndex: number) => {
    const n = tree.nodes.get(id)!;
    if (n.kind !== "root") {
      const angle = (a0 + a1) / 2;
      const random = rng(id);
      // Leaves alternate in and out of the rim so neighbours have room for their names.
      const stagger = n.kind === "skill" ? (siblingIndex % 2) * 42 + (random() - 0.5) * 14 : (random() - 0.5) * 18;
      const r = RADIUS[n.kind] + stagger;
      const d = dirOf(angle);
      nodes.set(id, { id, kind: n.kind, x: CROWN.x + d.x * r, y: CROWN.y + d.y * r, angle, width: widthFor(n.kind, n.leaves) });
    }
    const total = n.childIds.reduce((s, c) => s + weight(c), 0);
    let at = a0;
    n.childIds.forEach((cid, i) => {
      const span = ((a1 - a0) * weight(cid)) / total;
      place(cid, at, at + span, i);
      at += span;
    });
  };
  if (mirror) place(root.id, ARC, -ARC, 0);
  else place(root.id, -ARC, ARC, 0);

  // ---- branches: each leaves its parent along the parent's own direction, then bends out
  const branches: Branch[] = [];
  const twigs: Twig[] = [];
  const clumps: Clump[] = [];
  for (const n of tree.nodes.values()) {
    if (!n.parentId) continue;
    const p = nodes.get(n.parentId)!;
    const c = nodes.get(n.id)!;
    const dist = Math.hypot(c.x - p.x, c.y - p.y);
    const out = p.kind === "root" ? { x: 0, y: -1 } : dirOf(p.angle);
    const ctrl = { x: p.x + out.x * dist * 0.45, y: p.y + out.y * dist * 0.45 };
    const w0 = Math.min(p.width, c.width * 1.3);
    branches.push({ id: n.id, kind: n.kind, d: taper(p, ctrl, c, w0, c.width) });

    const random = rng(`${n.id}:twig`);
    if (n.kind !== "skill") {
      // Side twigs that carry no label: they make a limb look grown, not drawn.
      for (const t of [0.42, 0.7]) {
        const { p: at, tx, ty } = quad(p, ctrl, c, t);
        const side = random() < 0.5 ? -1 : 1;
        const turn = side * (0.55 + random() * 0.35);
        const len = dist * (0.2 + random() * 0.12);
        const dx = tx * Math.cos(turn) - ty * Math.sin(turn);
        const dy = tx * Math.sin(turn) + ty * Math.cos(turn);
        const end = { x: at.x + dx * len, y: at.y + dy * len };
        const mid = { x: at.x + (dx * len) / 2 + tx * len * 0.2, y: at.y + (dy * len) / 2 + ty * len * 0.2 };
        const w = Math.max(2, (w0 + (c.width - w0) * t) * 0.38);
        twigs.push({ d: taper(at, mid, end, w, 1.6, 8), owner: n.id });
        clumps.push({ x: end.x, y: end.y, r: 20 + random() * 14, layer: "front", owner: n.id });
      }
    }
    // Foliage: the crown is a union of clumps around every branch tip.
    if (n.kind === "skill") {
      const d = dirOf(c.angle);
      clumps.push({ x: c.x + d.x * 8, y: c.y + d.y * 8, r: 56 + random() * 10, layer: "back", owner: n.id });
      clumps.push({ x: c.x - d.x * 26, y: c.y - d.y * 26, r: 36 + random() * 8, layer: "front", owner: n.id });
    } else {
      // A group's own foliage grows with what it holds, so a one-concept area doesn't look as full as a big one.
      const full = 0.55 + 0.45 * Math.min(1, Math.sqrt(n.leaves / 8));
      clumps.push({ x: c.x, y: c.y, r: (n.kind === "area" ? 70 : 86) * full, layer: "back", owner: n.id });
      if (n.kind !== "area") {
        const { p: mid } = quad(p, ctrl, c, 0.55);
        clumps.push({ x: mid.x, y: mid.y, r: (58 + random() * 12) * full, layer: "back", owner: n.id });
      }
    }
  }

  // ---- trunk, roots
  const base = { x: 0, y: 0 };
  const baseWidth = rootWidth * 1.75;
  const trunk = taper({ x: 0, y: 6 }, { x: -18, y: -TRUNK_HEIGHT * 0.5 }, CROWN, baseWidth, rootWidth, 18);
  const roots: string[] = [];
  const rootRandom = rng("roots");
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const spread = 60 + i * 55 + rootRandom() * 25;
      const depth = 14 + (2 - i) * 16 + rootRandom() * 10;
      const start = { x: side * baseWidth * 0.32, y: -4 };
      const end = { x: side * spread, y: depth };
      const ctrl = { x: side * spread * 0.35, y: depth * 0.15 };
      roots.push(taper(start, ctrl, end, baseWidth * (0.42 - i * 0.08), 2, 10));
    }
  }

  // ---- bounds
  const box: Box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const grow = (x: number, y: number, r = 0) => {
    box.x0 = Math.min(box.x0, x - r);
    box.y0 = Math.min(box.y0, y - r);
    box.x1 = Math.max(box.x1, x + r);
    box.y1 = Math.max(box.y1, y + r);
  };
  for (const c of clumps) grow(c.x, c.y, c.r);
  for (const n of nodes.values()) grow(n.x, n.y, 20);
  grow(-230, 60);
  grow(230, 60);

  // Each crown clump gets a shade below it, a sunlit top, and a few leaf marks.
  const crown = clumps.filter((c) => c.layer === "back");
  const speckles: Speckle[] = [];
  for (const [i, c] of crown.entries()) {
    const random = rng(`${c.owner}:${i}`);
    const anchor = { x: c.x, y: c.y };
    clumps.push({ x: c.x + c.r * 0.1, y: c.y + c.r * 0.16, r: c.r * 1.02, layer: "shade", owner: c.owner, anchor });
    clumps.push({ x: c.x - c.r * 0.22, y: c.y - c.r * 0.26, r: c.r * 0.56, layer: "light", owner: c.owner, anchor });
    for (let j = 0; j < 4; j++) {
      const a = random() * Math.PI * 2;
      const d = Math.sqrt(random()) * c.r * 0.85;
      speckles.push({ x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, rot: random() * 360, owner: c.owner, anchor });
    }
  }

  return { nodes, speckles, trunk, roots, branches, twigs, clumps, base, bounds: box };
}

/**
 * What the camera frames when a node is selected: the node and its children,
 * with the parent kept in view as an anchor. A leaf frames its topic, so
 * neighbouring skills stay in reach. The root frames the whole tree.
 */
export function focusBox(tree: SkillTree, geo: TreeGeometry, id: string): Box {
  const node = tree.nodes.get(id);
  if (!node || node.kind === "root") return geo.bounds;
  if (node.kind === "skill") return focusBox(tree, geo, node.parentId!);

  const box: Box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const add = (nid: string, pad: number) => {
    const p = geo.nodes.get(nid)!;
    box.x0 = Math.min(box.x0, p.x - pad);
    box.y0 = Math.min(box.y0, p.y - pad);
    box.x1 = Math.max(box.x1, p.x + pad);
    box.y1 = Math.max(box.y1, p.y + pad);
  };
  add(id, 40);
  for (const c of node.childIds) add(c, 46);
  if (node.parentId && node.parentId !== tree.rootId) add(node.parentId, 30);
  return box;
}

/**
 * Where a group's sign hangs: partway from the branch fork out towards its
 * leaves, so an area's name sits on its own part of the crown, not the trunk.
 */
export function signAnchor(tree: SkillTree, geo: TreeGeometry, id: string): Pt {
  const node = tree.nodes.get(id)!;
  const at = geo.nodes.get(id)!;
  if (node.kind === "skill" || node.kind === "root") return at;
  const tips: Pt[] = [];
  const walk = (nid: string) => {
    const n = tree.nodes.get(nid)!;
    if (n.kind === "skill") tips.push(geo.nodes.get(nid)!);
    n.childIds.forEach(walk);
  };
  walk(id);
  if (!tips.length) return at;
  const cx = tips.reduce((s, p) => s + p.x, 0) / tips.length;
  const cy = tips.reduce((s, p) => s + p.y, 0) / tips.length;
  const pull = node.kind === "area" ? 0.55 : node.kind === "subarea" ? 0.35 : 0;
  return { x: at.x + (cx - at.x) * pull, y: at.y + (cy - at.y) * pull };
}

export interface Camera {
  /** World point at the centre of the view. */
  x: number;
  y: number;
  /** Screen pixels per world unit. */
  k: number;
}

/** The camera that fits a box into a view, leaving room for signs at the edges. */
export function fitCamera(box: Box, width: number, height: number, padding = 56, maxK = 2.6): Camera {
  const w = Math.max(1, box.x1 - box.x0);
  const h = Math.max(1, box.y1 - box.y0);
  const k = Math.min((width - padding * 2) / w, (height - padding * 2) / h, maxK);
  return { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2, k: Math.max(0.05, k) };
}

export const toScreen = (cam: Camera, width: number, height: number, p: Pt): Pt => ({
  x: (p.x - cam.x) * cam.k + width / 2,
  y: (p.y - cam.y) * cam.k + height / 2,
});

export interface LabelBox {
  id: string;
  /** Centre of the sign, in screen pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Nudge signs apart so none overlap, keeping each as close to its branch as it
 * can. Signs only move up and down (and a little sideways), and stay in view.
 */
export function separate(labels: LabelBox[], width: number, height: number, gap = 6, rounds = 60): LabelBox[] {
  const out = labels.map((l) => ({ ...l }));
  for (let round = 0; round < rounds; round++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i];
        const b = out[j];
        const ox = (a.w + b.w) / 2 + gap - Math.abs(a.x - b.x);
        const oy = (a.h + b.h) / 2 + gap - Math.abs(a.y - b.y);
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        if (oy <= ox) {
          const push = oy / 2 + 0.5;
          const up = a.y < b.y || (a.y === b.y && i < j) ? -1 : 1;
          a.y += up * push;
          b.y -= up * push;
        } else {
          const push = ox / 2 + 0.5;
          const left = a.x < b.x ? -1 : 1;
          a.x += left * push;
          b.x -= left * push;
        }
      }
    }
    for (const l of out) {
      l.x = Math.min(Math.max(l.x, l.w / 2 + 8), width - l.w / 2 - 8);
      l.y = Math.min(Math.max(l.y, l.h / 2 + 8), height - l.h / 2 - 8);
    }
    if (!moved) break;
  }
  return out;
}

/**
 * How much foliage shrinks at a zoom, so leaves stay leaf-sized on screen
 * instead of swelling into blobs that hide the branches and signs. 1 at the
 * whole-tree view, down to 0.3 when zoomed in far.
 */
export function foliageScale(k: number, wholeTreeK: number): number {
  if (!(k > 0) || !(wholeTreeK > 0)) return 1;
  return Math.min(1, Math.max(0.3, Math.pow(wholeTreeK / k, 0.7)));
}

/** A clump or speckle point pulled toward its anchor by the foliage scale. */
export function shrinkToward(p: Pt, anchor: Pt | undefined, scale: number): Pt {
  if (!anchor || scale === 1) return p;
  return { x: anchor.x + (p.x - anchor.x) * scale, y: anchor.y + (p.y - anchor.y) * scale };
}
