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
  /** A label that may be left off, to the screen reader only, when there is no clear spot beside the plant. */
  optional?: boolean;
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
  plants: Map<string, { side: 1 | -1; dy: number; compact: boolean; hidden: boolean }>;
  /** `hidden` when no spot on the bough misses every plant and label. */
  areas: Map<string, { x: number; y: number; hidden: boolean }>;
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

  // Plant labels first, top to bottom: each stays right beside its plant (a small nudge up or down, either side). If the
  // full label has no clear spot and the plant may drop its status line, the name alone is tried; a label that is
  // still blocked and optional goes to the screen reader only.
  const DYS = [0, -14, 14, -28, 28];
  // Labels that must show go first, so optional ones give way to them.
  const order = [...plants].sort((p, q) => Number(!!p.optional) - Number(!!q.optional) || p.y - q.y || p.x - q.x);
  const labelRects: Rect[] = [];
  for (const p of order) {
    if (p.textW <= 0) {
      out.plants.set(p.id, { side: p.prefer, dy: 0, compact: false, hidden: false });
      continue;
    }
    const attempt = (w: number, h: number) => {
      let best: { side: 1 | -1; dy: number; score: number; hit: number; rect: Rect } | null = null;
      for (const side of [p.prefer, (-p.prefer) as 1 | -1]) {
        for (const dy of DYS) {
          const x0 = side === 1 ? p.x + p.r + GAP : p.x - p.r - GAP - w;
          const rect = { x0, y0: p.y + dy - h / 2, x1: x0 + w, y1: p.y + dy + h / 2 };
          let hit = 0;
          for (const o of placed) hit += overlap(rect, o);
          for (const [id, c] of circles) if (id !== p.id) hit += overlap(rect, c);
          const score = outside(rect, safe) * 6 + Math.abs(dy) * 0.3 + (side === p.prefer ? 0 : 4) + hit * 2;
          if (!best || score < best.score) best = { side, dy, score, hit, rect };
        }
      }
      return best!;
    };
    let best = attempt(p.textW, p.textH);
    let compact = false;
    if (best.hit > 0 && p.nameW && p.nameH) {
      const alt = attempt(p.nameW, p.nameH);
      if (alt.score < best.score) {
        best = alt;
        compact = true;
      }
    }
    const hidden = !!p.optional && best.hit > 0;
    out.plants.set(p.id, { side: best.side, dy: best.dy, compact, hidden });
    if (!hidden) {
      placed.push(best.rect);
      labelRects.push(best.rect);
    }
  }

  // Group names last. Plants and their labels are obstacles, so a name slides along its bough to a clear spot, and is
  // left off the picture when there is none.
  for (const a of areas) {
    let best = { x: a.x, y: a.y, score: Infinity, hit: 0 };
    for (const dy of [0, -30, 30, -60, 60, -90, 90]) {
      for (const dx of [0, -60, 60, -120, 120, -180, 180]) {
        const r = centred(a.x + dx, a.y + dy, a.w, a.h);
        let hit = 0;
        for (const c of circles.values()) hit += overlap(r, c);
        for (const o of placed) hit += overlap(r, o);
        const score = outside(r, safe) * 6 + (Math.abs(dx) + Math.abs(dy)) * 0.4 + hit * 4;
        if (score < best.score) best = { x: a.x + dx, y: a.y + dy, score, hit };
      }
    }
    const hidden = best.hit > 0 || outside(centred(best.x, best.y, a.w, a.h), safe) > 0;
    out.areas.set(a.id, { x: best.x, y: best.y, hidden });
    if (!hidden) placed.push(centred(best.x, best.y, a.w, a.h));
  }
  return out;
}
