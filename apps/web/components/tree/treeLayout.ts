/**
 * Where the names go on the tree scene. Plants stay exactly on their boughs; only their labels move: to the right or
 * the left of the plant, and a little up or down. Group names slide along their bough. Every name stays inside the safe
 * area (clear of the top bar, the info card, the mini-map and the controls) and away from the other names and plants.
 * Pure numbers, so it can be tested without a browser.
 */
export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface PlantIn {
  id: string;
  /** Centre of the drawing, in screen pixels. */
  x: number;
  y: number;
  /** Half the drawing's size. */
  r: number;
  /** Size of the label beside it; 0 when the plant carries no visible label. */
  textW: number;
  textH: number;
  /** The side a label tries first: 1 right, -1 left. */
  prefer: 1 | -1;
}

export interface AreaIn {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LabelLayout {
  plants: Map<string, { side: 1 | -1; dy: number }>;
  areas: Map<string, { x: number; y: number }>;
}

const GAP = 8;

export const overlap = (a: Rect, b: Rect) => {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return w > 0 && h > 0 ? w * h : 0;
};

/** How much of a rectangle lies outside the safe area. */
const outside = (r: Rect, safe: Rect) => (r.x1 - r.x0) * (r.y1 - r.y0) - overlap(r, safe);

const centred = (x: number, y: number, w: number, h: number): Rect => ({ x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 });

export function layoutLabels({ plants, areas, obstacles, safe }: { plants: PlantIn[]; areas: AreaIn[]; obstacles: Rect[]; safe: Rect }): LabelLayout {
  const out: LabelLayout = { plants: new Map(), areas: new Map() };
  const circles = new Map(plants.map((p) => [p.id, centred(p.x, p.y, p.r * 2, p.r * 2)]));
  const placed: Rect[] = [...obstacles];

  // Group names first: they are big and sit on boughs, so they pick a spot along it that misses the plants.
  for (const a of areas) {
    let best = { x: a.x, y: a.y, score: Infinity };
    for (const dy of [0, -34, 34, -68, 68, -102, 102]) {
      for (const dx of [0, -70, 70, -140, 140]) {
        const r = centred(a.x + dx, a.y + dy, a.w, a.h);
        let score = outside(r, safe) * 6 + (Math.abs(dx) + Math.abs(dy)) * 0.4;
        for (const c of circles.values()) score += overlap(r, c) * 2;
        for (const o of placed) score += overlap(r, o) * 2;
        if (score < best.score) best = { x: a.x + dx, y: a.y + dy, score };
      }
    }
    out.areas.set(a.id, { x: best.x, y: best.y });
    placed.push(centred(best.x, best.y, a.w, a.h));
  }

  // Plant labels, top to bottom. Each tries both sides and a few small vertical nudges.
  const order = [...plants].sort((p, q) => p.y - q.y || p.x - q.x);
  for (const p of order) {
    if (p.textW <= 0) {
      out.plants.set(p.id, { side: p.prefer, dy: 0 });
      continue;
    }
    let best: { side: 1 | -1; dy: number; score: number; rect: Rect } | null = null;
    for (const side of [p.prefer, (-p.prefer) as 1 | -1]) {
      for (const dy of [0, -16, 16, -30, 30]) {
        const x0 = side === 1 ? p.x + p.r + GAP : p.x - p.r - GAP - p.textW;
        const rect = { x0, y0: p.y + dy - p.textH / 2, x1: x0 + p.textW, y1: p.y + dy + p.textH / 2 };
        let score = outside(rect, safe) * 6 + Math.abs(dy) * 0.5 + (side === p.prefer ? 0 : 6);
        for (const o of placed) score += overlap(rect, o) * 2;
        for (const [id, c] of circles) if (id !== p.id) score += overlap(rect, c) * 2;
        if (!best || score < best.score) best = { side, dy, score, rect };
      }
    }
    out.plants.set(p.id, { side: best!.side, dy: best!.dy });
    placed.push(best!.rect);
  }
  return out;
}
