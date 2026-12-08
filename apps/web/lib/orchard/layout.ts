/**
 * Lays a skill's bed out as a small estate seen from above: each area is a
 * fenced bed, its plants stand in rows inside it, and paths join areas that
 * build on each other.
 *
 * Areas are placed in columns by how early their concepts come (the area whose
 * concepts need nothing else sits first), so the estate reads from the entrance
 * outwards. Pure: the same plot always gives the same map, in world units.
 */
import type { ApiArea, ApiConcept } from "@/lib/api/types";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface PlacedPlant {
  conceptId: string;
  /** Top-left of the plant's cell. */
  x: number;
  y: number;
  /** Position within its area, in learning order. */
  index: number;
}
export interface PlacedArea extends Rect {
  id: string;
  title: string;
  summary: string;
  depth: number;
  plants: PlacedPlant[];
  /** Wobbly outline of the bed, so it reads as ground rather than a box. */
  outline: string;
}
export interface EstatePath {
  from: string;
  to: string;
  d: string;
}
export interface Estate {
  width: number;
  height: number;
  areas: PlacedArea[];
  paths: EstatePath[];
}

/** One plant's cell, in world units. The plant is drawn PLANT_W wide inside it. */
export const CELL_W = 112;
export const CELL_H = 172;
export const PLANT_W = 96;
const PAD = 26;
/** Room at the top of each bed for its sign. */
const SIGN = 58;
const GAP_X = 96;
const GAP_Y = 64;
const MARGIN = 36;

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Columns of plants in an area: a square-ish block, never wider than three. */
export function areaColumns(n: number) {
  return n <= 2 ? Math.max(1, n) : n <= 4 ? 2 : 3;
}

export function columnCount(n: number) {
  return n <= 1 ? 1 : n <= 4 ? 2 : 3;
}

/** Split items, in order, into k runs whose summed heights are as even as possible. */
function partition<T extends { h: number }>(items: T[], k: number): T[][] {
  const n = items.length;
  if (k >= n) return items.map((i) => [i]);
  const height = (run: T[]) => run.reduce((s, i) => s + i.h, 0) + GAP_Y * (run.length - 1);
  let best: T[][] = [items];
  let bestH = Infinity;
  const walk = (start: number, left: number, acc: T[][]) => {
    if (left === 1) {
      const cols = [...acc, items.slice(start)];
      const h = Math.max(...cols.map(height));
      if (h < bestH) {
        bestH = h;
        best = cols;
      }
      return;
    }
    for (let end = start + 1; end <= n - left + 1; end++) walk(end, left - 1, [...acc, items.slice(start, end)]);
  };
  walk(0, k, []);
  return best;
}

/** A rounded rectangle whose edges wander a little, seeded by the area id. */
function bedOutline(id: string, r: Rect) {
  const k = 14;
  const j = (i: number, amp: number) => (hash(id + i) - 0.5) * amp;
  const { x, y, w, h } = r;
  const pts: [number, number][] = [
    [x + w * 0.5 + j(0, 20), y + j(1, 8)],
    [x + w - k + j(2, 6), y + k * 0.4 + j(3, 6)],
    [x + w + j(4, 8), y + h * 0.5 + j(5, 16)],
    [x + w - k * 0.5 + j(6, 6), y + h - k * 0.5 + j(7, 6)],
    [x + w * 0.5 + j(8, 20), y + h + j(9, 8)],
    [x + k * 0.5 + j(10, 6), y + h - k * 0.4 + j(11, 6)],
    [x + j(12, 8), y + h * 0.5 + j(13, 16)],
    [x + k * 0.4 + j(14, 6), y + k * 0.5 + j(15, 6)],
  ];
  // Closed Catmull-Rom through the points, as cubic Béziers.
  let d = `M${r1(pts[0][0])} ${r1(pts[0][1])}`;
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[(i - 1 + pts.length) % pts.length];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    const p3 = pts[(i + 2) % pts.length];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${r1(c1[0])} ${r1(c1[1])} ${r1(c2[0])} ${r1(c2[1])} ${r1(p2[0])} ${r1(p2[1])}`;
  }
  return d + "Z";
}

export function layoutEstate(
  areas: readonly ApiArea[],
  concepts: readonly ApiConcept[],
  edges: readonly { from: string; to: string }[],
): Estate {
  const byId = new Map(concepts.map((c) => [c.id, c]));
  const areaOf = new Map<string, string>();
  areas.forEach((a) => a.concepts.forEach((c) => areaOf.set(c, a.id)));

  // Size each area and find how early it comes.
  const sized = areas.map((a) => {
    const members = a.concepts
      .map((id) => byId.get(id))
      .filter((c): c is ApiConcept => !!c)
      .sort((p, q) => p.col - q.col || p.row - q.row);
    const cols = areaColumns(members.length);
    const rows = Math.max(1, Math.ceil(members.length / cols));
    const depth = Math.min(...members.map((c) => c.col), 99);
    return { a, members, cols, rows, depth, w: PAD * 2 + cols * CELL_W, h: SIGN + rows * CELL_H + PAD * 0.4 };
  });

  // Areas in learning order, split into a few columns of even height, so the
  // estate stays roughly square however many areas there are.
  const ordered = [...sized].sort((p, q) => p.depth - q.depth);
  const columns = partition(ordered, columnCount(ordered.length));
  const colW = columns.map((c) => Math.max(...c.map((s) => s.w)));
  const colH = columns.map((c) => c.reduce((sum, s) => sum + s.h, 0) + GAP_Y * (c.length - 1));
  const innerH = Math.max(...colH);

  const placed: PlacedArea[] = [];
  let cx = MARGIN;
  columns.forEach((col, ci) => {
    let cy = MARGIN + (innerH - colH[ci]) / 2;
    for (const s of col) {
      const rect = { x: cx + (colW[ci] - s.w) / 2, y: cy, w: s.w, h: s.h };
      const plants = s.members.map((c, i) => {
        const row = Math.floor(i / s.cols);
        const inRow = Math.min(s.cols, s.members.length - row * s.cols);
        const shift = ((s.cols - inRow) * CELL_W) / 2; // centre a short last row
        return {
          conceptId: c.id,
          index: i,
          x: r1(rect.x + PAD + shift + (i % s.cols) * CELL_W + (hash(c.id + "x") - 0.5) * 8),
          y: r1(rect.y + SIGN + row * CELL_H + (hash(c.id + "y") - 0.5) * 6),
        };
      });
      placed.push({ id: s.a.id, title: s.a.title, summary: s.a.summary, depth: s.depth, ...rect, plants, outline: bedOutline(s.a.id, rect) });
      cy += s.h + GAP_Y;
    }
    cx += colW[ci] + GAP_X;
  });

  // One path for each pair of areas that a prerequisite crosses.
  const pairs = new Set<string>();
  for (const e of edges) {
    const f = areaOf.get(e.from);
    const t = areaOf.get(e.to);
    if (f && t && f !== t) pairs.add(`${f}>${t}`);
  }
  const at = new Map(placed.map((p) => [p.id, p]));
  const paths: EstatePath[] = [...pairs].map((pair) => {
    const [f, t] = pair.split(">");
    const A = at.get(f)!;
    const B = at.get(t)!;
    let d: string;
    if (B.x >= A.x + A.w) {
      const x1 = A.x + A.w;
      const y1 = A.y + A.h / 2;
      const x2 = B.x;
      const y2 = B.y + B.h / 2;
      const mx = (x1 + x2) / 2;
      d = `M${r1(x1)} ${r1(y1)} C${r1(mx)} ${r1(y1)} ${r1(mx)} ${r1(y2)} ${r1(x2)} ${r1(y2)}`;
    } else {
      const down = B.y >= A.y;
      const x1 = A.x + A.w / 2;
      const y1 = down ? A.y + A.h : A.y;
      const x2 = B.x + B.w / 2;
      const y2 = down ? B.y : B.y + B.h;
      const my = (y1 + y2) / 2;
      d = `M${r1(x1)} ${r1(y1)} C${r1(x1)} ${r1(my)} ${r1(x2)} ${r1(my)} ${r1(x2)} ${r1(y2)}`;
    }
    return { from: f, to: t, d };
  });

  return {
    width: r1(cx - GAP_X + MARGIN),
    height: r1(innerH + MARGIN * 2),
    areas: placed,
    paths,
  };
}

/** Where the camera should look to show one area, with some ground around it. */
export function areaView(area: Rect, margin = 22): Rect {
  return { x: area.x - margin, y: area.y - margin, w: area.w + margin * 2, h: area.h + margin * 2 };
}
