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
  /** Also try the label above or below the plant. */
  vertical?: boolean;
  /** A label that may be hidden (shown on hover and focus) when there is no clear spot beside the plant. */
  optional?: boolean;
  /** Lower numbers are placed first, so they get the clear spots: the selection, then check-ready and its topic, then the rest. */
  priority?: number;
  /** The side a label tries first: 1 right, -1 left. */
  prefer: 1 | -1;
}

export interface AreaIn {
  id: string;
  /** The name of where the learner is: always drawn, at its best spot. */
  required?: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LabelLayout {
  /** `place`: where the label sits against its plant. `hidden`: no clear spot, so it shows only on hover and focus. */
  plants: Map<string, { place: "right" | "left" | "up" | "down"; dy: number; hidden: boolean }>;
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

export function layoutLabels({ plants, areas, obstacles, soft = [], safe }: { plants: PlantIn[]; areas: AreaIn[]; obstacles: Rect[]; soft?: Rect[]; safe: Rect }): LabelLayout {
  const out: LabelLayout = { plants: new Map(), areas: new Map() };
  const circles = new Map(plants.map((p) => [p.id, centred(p.x, p.y, p.r * 2, p.r * 2)]));
  const placed: Rect[] = [...obstacles];

  // Plant labels first, required ones before optional ones, then top to bottom. Each stays right beside its plant: either
  // side with a small nudge up or down, or (when asked) above or below. A label with no clear spot is hidden, and shows
  // on hover and focus.
  const DYS = [0, -14, 14, -28, 28];
  const FAR_DYS = [...DYS, -44, 44];
  const order = [...plants].sort((p, q) => Number(!!p.optional) - Number(!!q.optional) || (p.priority ?? 0) - (q.priority ?? 0) || p.y - q.y || p.x - q.x);
  for (const p of order) {
    if (p.textW <= 0) {
      out.plants.set(p.id, { place: p.prefer === 1 ? "right" : "left", dy: 0, hidden: false });
      continue;
    }
    const w = p.textW;
    const h = p.textH;
    type Cand = { place: "right" | "left" | "up" | "down"; dy: number; rect: Rect; extra: number };
    const cands: Cand[] = [];
    for (const side of [p.prefer, (-p.prefer) as 1 | -1]) {
      for (const dy of FAR_DYS) {
        const x0 = side === 1 ? p.x + p.r + GAP : p.x - p.r - GAP - w;
        cands.push({ place: side === 1 ? "right" : "left", dy, rect: { x0, y0: p.y + dy - h / 2, x1: x0 + w, y1: p.y + dy + h / 2 }, extra: (side === p.prefer ? 0 : 4) + Math.abs(dy) * 0.3 });
      }
    }
    if (p.vertical) {
      cands.push({ place: "up", dy: 0, rect: { x0: p.x - w / 2, y0: p.y - p.r - 4 - h, x1: p.x + w / 2, y1: p.y - p.r - 4 }, extra: 8 });
      cands.push({ place: "down", dy: 0, rect: { x0: p.x - w / 2, y0: p.y + p.r + 4, x1: p.x + w / 2, y1: p.y + p.r + 4 + h }, extra: 9 });
    }
    let best: { c: Cand; hit: number; score: number } | null = null;
    for (const c of cands) {
      let hit = 0;
      for (const o of placed) hit += overlap(c.rect, o);
      for (const [id, circle] of circles) if (id !== p.id) hit += overlap(c.rect, circle);
      // Soft obstacles (the lit path) count fully against a label that may be hidden, but only lightly against one that must show.
      let softHit = 0;
      for (const o of soft) softHit += overlap(c.rect, o);
      // The lit path is faint: a label may cross it, but would rather not.
      const score = outside(c.rect, safe) * 6 + c.extra + hit * 2 + softHit * (p.optional ? 0.8 : 1.5);
      if (!best || score < best.score) best = { c, hit, score };
    }
    // Label boxes are a little wider than their words, so a graze of a neighbour's box does not hide a name.
    const clear = best!.hit <= 300 && outside(best!.c.rect, safe) === 0;
    // A required label is kept at its best spot even if it is not clear; an optional one is hidden.
    const hidden = !clear && !!p.optional;
    out.plants.set(p.id, { place: best!.c.place, dy: best!.c.dy, hidden });
    if (!hidden) placed.push(best!.c.rect);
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
        for (const o of soft) hit += overlap(r, o);
        const score = outside(r, safe) * 6 + (Math.abs(dx) + Math.abs(dy)) * 0.4 + hit * 4;
        if (score < best.score) best = { x: a.x + dx, y: a.y + dy, score, hit };
      }
    }
    const hidden = !a.required && (best.hit > 0 || outside(centred(best.x, best.y, a.w, a.h), safe) > 0);
    out.areas.set(a.id, { x: best.x, y: best.y, hidden });
    if (!hidden) placed.push(centred(best.x, best.y, a.w, a.h));
  }
  return out;
}
