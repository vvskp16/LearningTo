/**
 * The farm valley: one planted skill as a tree farm on rolling hills.
 *
 * Each area of the skill is a field; each concept is one block of three tree
 * rows in it. The first area to learn lies by the barn at the foot of the
 * valley, later ones up the hill, each with a farm road that opens once the
 * field can be started. Woods grow only on the rim, so every tree on the
 * farmland is one the learner is growing.
 *
 * Everything here is plain numbers, so it can be tested without a browser.
 * World units are roughly metres: x east, y up, z south (towards the viewer).
 */
import type { ApiArea, ApiConcept } from "@/lib/api/types";
import { HEALTH_BANDS, type PlantState } from "@/lib/plant/lifecycle";

// ---------------------------------------------------------------- land

const hash2 = (x: number, z: number) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export function vnoise(x: number, z: number): number {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export const fbm = (x: number, z: number) =>
  vnoise(x, z) * 0.55 + vnoise(x * 2.1 + 5, z * 2.1 + 3) * 0.28 + vnoise(x * 4.3 + 9, z * 4.3 + 1) * 0.17;

/** Smoothstep from a to b (either order). */
export const ss = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Ground height: a valley floor rising to the north, long swells, and higher sides. */
export function height(x: number, z: number): number {
  let h = 24 * ss(60, -130, z);
  h += 4.5 * Math.sin(x * 0.03 + 0.6) * Math.cos(z * 0.024 - 0.3);
  h += 9 * (fbm(x * 0.012, z * 0.012) - 0.5);
  h += 30 * ss(105, 230, Math.abs(x)) + 34 * ss(-150, -290, z);
  return h;
}

/** How far into the wooded rim a point is: 0 on the farmland, 1 deep in the woods. */
export const rimAmt = (x: number, z: number) => Math.max(ss(112, 145, Math.abs(x)), ss(-112, -150, z));

/** Woods density: only on the rim, broken by noise into stands and clearings. */
export const forestMask = (x: number, z: number) =>
  rimAmt(x, z) * Math.min(1, 0.3 + 0.85 * ss(0.42, 0.64, fbm(x * 0.013 + 11, z * 0.013 + 4)));

/** Mown hay meadows on the farmland: light and dark passes, like a field cut with a mower. */
const MEADOWS: [number, number, number, number, number][] = [
  [70, 150, 6, 66, 0.45],
  [-150, -78, -6, 46, -0.3],
];
export function mownAt(x: number, z: number): number {
  for (const [x0, x1, z0, z1, a] of MEADOWS) {
    const e = ss(x0, x0 + 6, x) * ss(x1, x1 - 6, x) * ss(z0, z0 + 6, z) * ss(z1, z1 - 6, z);
    if (e <= 0) continue;
    const t = (x * Math.cos(a) - z * Math.sin(a)) / 7;
    return (Math.floor(t) % 2 ? 0.85 : -0.6) * e;
  }
  return 0;
}

// ---------------------------------------------------------------- fields

/** Three tree rows per concept, a mown lane between concepts. */
export const ROWS = 3;
export const ROW_GAP = 2.8;
export const LANE = 2.8;
export const BAND = ROWS * ROW_GAP + LANE;
export const TREE_GAP = 2.6;

export interface ValleyField {
  id: string;
  title: string;
  summary: string;
  /** Learning order: 0 is the field by the barn. */
  order: number;
  cx: number;
  cz: number;
  /** Width along the rows and depth across them. */
  w: number;
  d: number;
  ang: number;
  ca: number;
  sa: number;
  /** Concepts front (by the road) to back. */
  conceptIds: string[];
}

export interface ValleyBlock {
  conceptId: string;
  fieldId: string;
  /** 0 is the block nearest the road. */
  k: number;
  /** Centre of the block across the rows, in the field's own frame. */
  vc: number;
}

export interface ValleyRoad {
  /** Sampled centre line, about every 1.6 m. */
  samp: [number, number][];
  width: number;
  /** The field this road leads up to; it is grassed over while that field is closed. */
  to: string | null;
}

export interface ValleyLayout {
  fields: ValleyField[];
  blocks: Record<string, ValleyBlock>;
  roads: ValleyRoad[];
  /** Farmhouse yard: kept clear of woods. */
  yard: [number, number, number];
}

/** Where fields go, in learning order. Later slots climb further up the valley. */
const SLOTS: { cx: number; cz: number; ang: number; w: number; road?: [number, number][] }[] = [
  { cx: 0, cz: 14, ang: 0.04, w: 64 },
  { cx: -62, cz: -50, ang: 0.3, w: 56, road: [[-30, 49], [-42, 32], [-50, 10], [-53, -8]] },
  { cx: 58, cz: -58, ang: -0.32, w: 54, road: [[32, 42], [43, 25], [50, 4], [53, -20]] },
  { cx: -4, cz: -96, ang: 0.02, w: 52, road: [[6, 38], [10, 2], [4, -40], [0, -64]] },
  { cx: -88, cz: 6, ang: 0.15, w: 44, road: [[-62, 54], [-76, 40]] },
  { cx: 86, cz: -6, ang: -0.2, w: 44, road: [[70, 50], [80, 34]] },
];

/** Field frame (u along the rows, v across them, v > 0 towards the viewer) to world x, z. */
export function fieldToWorld(f: Pick<ValleyField, "cx" | "cz" | "ca" | "sa">, u: number, v: number): [number, number] {
  return [f.cx + u * f.ca + v * f.sa, f.cz - u * f.sa + v * f.ca];
}

export function inField(x: number, z: number, f: ValleyField, margin: number): boolean {
  const dx = x - f.cx, dz = z - f.cz;
  const u = dx * f.ca - dz * f.sa, v = dx * f.sa + dz * f.ca;
  return Math.abs(u) < f.w / 2 + margin && Math.abs(v) < f.d / 2 + margin;
}

/** Points along a Catmull-Rom curve through the given points, about `step` apart. */
export function sampleCurve(pts: [number, number][], step = 1.6): [number, number][] {
  const out: [number, number][] = [];
  const P = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    const n = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** The main road through the farm, and a lane from the yard to the farmhouse. */
const MAIN_ROAD: [number, number][] = [[-150, 70], [-90, 64], [-52, 58], [-28, 50], [-6, 43], [22, 41], [48, 45], [82, 58], [125, 78], [190, 104]];
const YARD_LANE: [number, number][] = [[-46, 60], [-44, 74], [-34, 82]];

export function layoutValley(areas: readonly ApiArea[], concepts: readonly ApiConcept[]): ValleyLayout {
  const byId = new Map(concepts.map((c) => [c.id, c]));
  const sized = areas
    .map((a, i) => {
      const members = a.concepts
        .map((id) => byId.get(id))
        .filter((c): c is ApiConcept => !!c)
        .sort((p, q) => p.col - q.col || p.row - q.row);
      return { a, i, members, depth: members.length ? Math.min(...members.map((c) => c.col)) : 99 };
    })
    .filter((s) => s.members.length > 0)
    .sort((p, q) => p.depth - q.depth || p.i - q.i);

  const fields: ValleyField[] = [];
  const blocks: Record<string, ValleyBlock> = {};
  const roads: ValleyRoad[] = [
    { samp: sampleCurve(MAIN_ROAD), width: 4.2, to: null },
    { samp: sampleCurve(YARD_LANE), width: 3.6, to: null },
  ];

  sized.forEach((s, order) => {
    // Past the planned slots, keep climbing in a row along the far slope.
    const slot = SLOTS[order] ?? { cx: -150 + ((order - SLOTS.length) % 5) * 70, cz: -110 - Math.floor((order - SLOTS.length) / 5) * 40, ang: 0, w: 44 };
    const f: ValleyField = {
      id: s.a.id,
      title: s.a.title,
      summary: s.a.summary,
      order,
      cx: slot.cx,
      cz: slot.cz,
      w: slot.w,
      d: s.members.length * BAND,
      ang: slot.ang,
      ca: Math.cos(slot.ang),
      sa: Math.sin(slot.ang),
      conceptIds: s.members.map((c) => c.id),
    };
    fields.push(f);
    f.conceptIds.forEach((id, k) => {
      blocks[id] = { conceptId: id, fieldId: f.id, k, vc: f.d / 2 - (k + 0.5) * BAND };
    });
    if (order > 0) {
      const gate = fieldToWorld(f, 0, f.d / 2 + 3);
      const via: [number, number][] = slot.road ?? [[f.cx * 0.4, 42], [f.cx * 0.8, (f.cz + 42) / 2]];
      roads.push({ samp: sampleCurve([...via, gate]), width: 3.4, to: f.id });
    }
  });

  return { fields, blocks, roads, yard: [-30, 74, 30] };
}

export function nearRoad(layout: ValleyLayout, x: number, z: number, margin: number): boolean {
  const m2 = margin * margin;
  return layout.roads.some((r) => r.samp.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < m2));
}

// ---------------------------------------------------------------- what each block shows

export interface BlockLook {
  /** Meadow: nothing can start here yet. Tilled: ready, no trees yet. Rows: trees growing. */
  ground: "meadow" | "tilled" | "rows";
  /** Growth stage index, 0 (seed) to 6 (ripe fruit): how tall the rows stand. */
  stage: number;
  /** 0 lush to 4 dormant: how far the rows have yellowed. */
  health: number;
  due: boolean;
  start: boolean;
}

export function blockLook(c: ApiConcept, s: PlantState): BlockLook {
  const tried = c.memory !== null || c.attempts.length > 0;
  return {
    ground: tried ? "rows" : c.ready ? "tilled" : "meadow",
    stage: tried ? Math.max(1, s.stageIndex) : 0,
    health: c.memory ? HEALTH_BANDS.indexOf(s.health) : 0,
    due: c.due,
    start: c.suggested,
  };
}

/** A field is closed while nothing in it can be started or has been tried. */
export function fieldClosed(concepts: readonly ApiConcept[]): boolean {
  return concepts.every((c) => !c.memory && !c.ready && !c.attempts.length);
}
