/**
 * Small signs of life on the islands, kept apart from the drawing so they can be tested: the wind the plants lean
 * in, the shake a plant gives when the pointer arrives, the pencil copy a plant is sketched from when it grows, and
 * what changed in the garden since the learner was last here.
 */
import type { PlanetPlant } from "@/lib/planet/model";

/** One gust in every GUST_EVERY seconds rolls across each island, from one side to the other. */
export const GUST_EVERY = 9;

/**
 * How far a plant leans, in degrees, at time t (seconds). x runs from -1 (the island's west edge) to 1 (its east
 * edge), so neighbours lean together and a gust reaches them one after another, as wind does over grass.
 */
export function windLean(t: number, x: number): number {
  const breeze = 0.9 * Math.sin(t * 1.1 + x * 2.6) + 0.5 * Math.sin(t * 0.47 + x * 1.3 + 1.7);
  const p = t / GUST_EVERY - x * 0.12;
  const f = p - Math.floor(p);
  // The gust takes a quarter of the cycle to pass; the rest is calm.
  const gust = f < 0.25 ? Math.sin((f / 0.25) * Math.PI) ** 2 : 0;
  return breeze + gust * (3.2 + 0.8 * Math.sin(t * 7.3 + x * 5));
}

/** How long a plant shakes after the pointer arrives, in seconds. */
export const SHIVER_FOR = 0.7;

/** The extra lean, in degrees, `age` seconds after the pointer arrived; nothing before or after the shake. */
export function shiver(age: number): number {
  if (!(age >= 0) || age > SHIVER_FOR) return 0;
  return 5 * Math.sin(age * 38) * Math.exp(-age * 6);
}

/** How long a plant takes to draw itself in, pencil then colour, in milliseconds. */
export const DRAW_MS = 1900;

const SHAPES = /<(path|circle|ellipse|rect|polygon|polyline|line)\b/g;

/**
 * The pencil copy of a plant's art: every shape gets pathLength="1", so a stroke dash of 1 draws it from nothing to
 * whole. Fills, colours and highlights are left to the stylesheet, which shows only the lines.
 */
export function pencilCopy(art: string): string {
  return art.replace(SHAPES, '<$1 pathLength="1"');
}

/** What the garden looked like when the learner last saw it: each plant's stage, and whether it wanted water. */
export interface Seen {
  at: number;
  plants: Record<string, [stage: number, thirsty: 0 | 1]>;
}

/** What changed since then, as plant ids: newly ripe, grown a stage, and newly wanting water. */
export interface News {
  ripened: string[];
  grew: string[];
  water: string[];
}

const thirsty = (p: PlanetPlant) => (p.due || p.wilted ? 1 : 0);

export function snapshot(plants: PlanetPlant[], at: number): Seen {
  const out: Seen = { at, plants: {} };
  for (const p of plants) out.plants[p.id] = [p.stage, thirsty(p)];
  return out;
}

/** The news since `prev`. A first visit has no news: there is nothing to compare with. */
export function newsSince(prev: Seen | null, plants: PlanetPlant[]): News {
  const news: News = { ripened: [], grew: [], water: [] };
  if (!prev) return news;
  for (const p of plants) {
    const was = prev.plants[p.id];
    const stage = was ? was[0] : 0;
    if (p.stage > stage) (p.stage === 7 ? news.ripened : news.grew).push(p.id);
    if (thirsty(p) && !(was && was[1])) news.water.push(p.id);
  }
  return news;
}

export const hasNews = (n: News) => n.ripened.length + n.grew.length + n.water.length > 0;

/** Reads a saved snapshot, or null when there is none or it is not one. */
export function readSeen(raw: string | null): Seen | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Seen;
    return v && typeof v.at === "number" && v.plants && typeof v.plants === "object" ? v : null;
  } catch {
    return null;
  }
}
