/**
 * The island planet's shape: where each island sits on the sphere, its coast, and where its plants, trees and
 * rocks stand. Everything here comes from the catalog alone (island ids and concept counts), never from a
 * learner's progress, so the same catalog always makes the same planet and it can be cached for everyone.
 *
 * Coordinates: the planet is a unit sphere. An island has a centre `c` on the sphere and two tangent axes,
 * `e` (east) and `n` (north). A point on an island is (u, v) along those axes, in sphere units.
 */

export type Vec3 = [number, number, number];

export const TAU = Math.PI * 2;
/** Points around each coast. */
export const COAST_POINTS = 44;

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const dot3 = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const wrapAngle = (a: number) => {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
};

export function hashStr(s: string): number {
  let h = 2166136261;
  for (const ch of s) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A small seeded random generator, so shapes repeat exactly for the same id. */
export function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Frame {
  c: Vec3;
  e: Vec3;
  n: Vec3;
}

export function frameAt(lat: number, lon: number): Frame {
  return {
    c: [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)],
    e: [Math.cos(lon), 0, -Math.sin(lon)],
    n: [-Math.sin(lat) * Math.sin(lon), Math.cos(lat), -Math.sin(lat) * Math.cos(lon)],
  };
}

/** The point on the sphere at (u, v) from a frame's centre. */
export function onSphere(f: Frame, u: number, v: number): Vec3 {
  const w = Math.sqrt(Math.max(0, 1 - u * u - v * v));
  return [f.c[0] * w + f.e[0] * u + f.n[0] * v, f.c[1] * w + f.e[1] * u + f.n[1] * v, f.c[2] * w + f.e[2] * u + f.n[2] * v];
}

export type StandKind = "round" | "pine" | "tuft" | "rock";

export interface Stand {
  id: string;
  u: number;
  v: number;
  kind: StandKind;
  /** Sway phase and speed, for trees. */
  ph: number;
  w: number;
}

export interface IslandShape extends Frame {
  id: string;
  index: number;
  lat: number;
  lon: number;
  /** Half widths of the island along e and n. */
  rx: number;
  ry: number;
  /** The coast, as offsets along e and n. */
  U: Float64Array;
  V: Float64Array;
  /** One spot per concept, in learning order, along a path. */
  spots: [number, number][];
  /** Trees at the back and sides, never in front of the names. */
  trees: Stand[];
  /** Grass tufts and rocks, kept clear of the plants. */
  deco: Stand[];
  /** A lighter patch of ground. */
  hill: [number, number];
  /** A phase for the shore's slow breathing. */
  ph: number;
}

/**
 * Size of an island for `k` concepts on a planet of `count` islands. A planet with few islands gets bigger
 * ones, one with many gets smaller ones, so the sea between them stays about the same.
 */
export function islandRadius(k: number, count: number): number {
  const spread = clamp(Math.sqrt(12 / Math.max(1, count)), 0.42, 1.12);
  return (0.125 + 0.011 * Math.min(k, 14)) * spread;
}

/** Spots for k plants: a zigzag path across the island, in two rows, or three when there are many. */
export function plantSpots(k: number, rx: number, ry: number): [number, number][] {
  const out: [number, number][] = [];
  if (k <= 3) {
    for (let i = 0; i < k; i++) out.push([k === 1 ? 0 : (-0.46 + (0.92 * i) / (k - 1)) * rx, (i % 2 ? 0.14 : -0.1) * ry]);
    return out;
  }
  const rows = k <= 8 ? [-0.3, 0.34] : [-0.38, 0.04, 0.42];
  for (let i = 0; i < k; i++) out.push([(-0.68 + (1.36 * i) / (k - 1)) * rx, rows[i % rows.length] * ry]);
  return out;
}

const TREE_SLOTS: [number, number][] = [
  [0, 0.92],
  [180, 0.92],
  [58, 0.84],
  [90, 0.86],
  [122, 0.84],
];

/** One island: placed by a Fibonacci spiral so neighbours never line up, shaped from a hash of its id. */
export function makeIsland(id: string, index: number, count: number, k: number): IslandShape {
  const rnd = mulberry32(hashStr("island:" + id));
  const lat = Math.asin(clamp(0.78 - (1.56 * (index + 0.5)) / count, -1, 1)) + (rnd() - 0.5) * 0.08;
  const lon = index * 2.39996323 + (rnd() - 0.5) * 0.25;
  const r = islandRadius(k, count);
  const rx = 1.22 * r;
  const ry = 0.86 * r;
  const harm = [2, 3, 4, 5, 7].map((h) => [h, (rnd() * 0.09 + 0.02) / Math.sqrt(h - 1), rnd() * TAU] as const);
  const U = new Float64Array(COAST_POINTS);
  const V = new Float64Array(COAST_POINTS);
  for (let i = 0; i < COAST_POINTS; i++) {
    const t = (i / COAST_POINTS) * TAU;
    let m = 1;
    for (const [h, amp, ph] of harm) m += amp * Math.sin(h * t + ph);
    m = clamp(m, 0.86, 1.24);
    U[i] = Math.cos(t) * rx * m;
    V[i] = Math.sin(t) * ry * m;
  }
  const spots = plantSpots(k, rx, ry);

  const slots = TREE_SLOTS.slice();
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  const nTrees = 3 + Math.floor(rnd() * 3);
  const trees: Stand[] = [];
  for (let i = 0; i < nTrees; i++) {
    const [deg, rr] = slots[i];
    const t = (deg * Math.PI) / 180;
    trees.push({ id: `${id}-t${i}`, u: Math.cos(t) * rx * rr, v: Math.sin(t) * ry * rr, kind: rnd() < 0.35 ? "pine" : "round", ph: rnd() * TAU, w: 0.6 + rnd() * 0.5 });
  }
  const hill: [number, number] = [(rnd() - 0.5) * 0.3 * rx, (0.1 + rnd() * 0.15) * ry];
  const deco: Stand[] = [];
  for (let t = 0; deco.length < 9 && t < 60; t++) {
    const ang = rnd() * TAU;
    const rr = 0.35 + rnd() * 0.5;
    const u = Math.cos(ang) * rx * rr;
    const v = Math.sin(ang) * ry * rr;
    if (spots.some((p) => Math.abs(p[0] - u) < 0.3 * rx && Math.abs(p[1] - v) < 0.46 * ry)) continue;
    deco.push({ id: `${id}-d${deco.length}`, u, v, kind: rnd() < 0.7 ? "tuft" : "rock", ph: 0, w: 0 });
  }
  return { id, index, lat, lon, ...frameAt(lat, lon), rx, ry, U, V, spots, trees, deco, hill, ph: rnd() * TAU };
}

/** Is (u, v) inside the coast grown by factor f? */
export function inCoast(I: IslandShape, u: number, v: number, f: number): boolean {
  u /= f;
  v /= f;
  let inside = false;
  for (let i = 0, j = COAST_POINTS - 1; i < COAST_POINTS; j = i++) {
    const xi = I.U[i], yi = I.V[i], xj = I.U[j], yj = I.V[j];
    if (yi > v !== yj > v && u < ((xj - xi) * (v - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
