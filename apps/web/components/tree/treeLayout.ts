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
  /** Width and height of the name alone: what stays when the status line has to go. 0 when the line must stay. */
  nameW?: number;
  nameH?: number;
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
  plants: Map<string, { side: 1 | -1; dy: number; compact: boolean }>;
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

  // Plant labels, top to bottom. Each tries both sides and vertical nudges; if the full label cannot find a clear spot
  // and the plant may drop its status line, the name alone is tried.
  const DYS = [0, -18, 18, -36, 36, -56, 56, -80, 80, -108, 108];
  const order = [...plants].sort((p, q) => p.y - q.y || p.x - q.x);
  for (const p of order) {
    if (p.textW <= 0) {
      out.plants.set(p.id, { side: p.prefer, dy: 0, compact: false });
      continue;
    }
    const attempt = (w: number, h: number) => {
      let best: { side: 1 | -1; dy: number; score: number; rect: Rect } | null = null;
      for (const side of [p.prefer, (-p.prefer) as 1 | -1]) {
        for (const dy of DYS) {
          const x0 = side === 1 ? p.x + p.r + GAP : p.x - p.r - GAP - w;
          const rect = { x0, y0: p.y + dy - h / 2, x1: x0 + w, y1: p.y + dy + h / 2 };
          let score = outside(rect, safe) * 6 + Math.abs(dy) * 0.3 + (side === p.prefer ? 0 : 4);
          let hit = 0;
          for (const o of placed) hit += overlap(rect, o);
          for (const [id, c] of circles) if (id !== p.id) hit += overlap(rect, c);
          score += hit * 2;
          if (!best || score < best.score) best = { side, dy, score, rect };
        }
      }
      return best!;
    };
    let best = attempt(p.textW, p.textH);
    let compact = false;
    if (best.score > 40 && p.nameW && p.nameH) {
      const alt = attempt(p.nameW, p.nameH);
      if (alt.score < best.score) {
        best = alt;
        compact = true;
      }
    }
    out.plants.set(p.id, { side: best.side, dy: best.dy, compact });
    placed.push(best.rect);
  }
  return out;
}
