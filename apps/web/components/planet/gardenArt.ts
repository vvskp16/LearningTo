/**
 * The garden's own plant drawings, for the island planet.
 *
 * These are the same plants as on the "How skills grow" page (lib/plant/scene), drawn once as static SVG
 * markup instead of being kept alive by the PlantEngine. Two changes suit the islands:
 *  - flowers and fruit are drawn larger, so they read at island scale;
 *  - early stages are drawn small and later ones large, so a concept grows from a plant into a tree.
 *
 * The markup sits in a box whose ground is at y = 0 and which grows upward, like the rest of the planet art.
 */
import { plantScene, type PlantScene } from "@/lib/plant/scene";
import type { PlanetPlant, StageIndex } from "@/lib/planet/model";

const f1 = (n: number) => Math.round(n * 10) / 10;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Flowers and fruit are this much larger than on the garden page. */
export const BLOOM_SCALE = 1.7;
export const FRUIT_SCALE = 1.75;

/** Planet stage (0 not planted, 1 seed .. 7 ripe fruit) to the garden's growth value (0 seed .. 6 ripe). */
export const growthOf = (stage: StageIndex) => Math.max(0, stage - 1);

/** Size of a stage on the island: a seedling stays small and a fruit tree stands well above it, and above the scenery. */
export const sizeOf = (growth: number) => 0.78 + 0.6 * smooth(2, 6, growth);

/** 0 lush .. 4 dormant. The planet only knows wilted or not, so a wilted plant is drawn as wilting. */
const healthOf = (wilted: boolean) => (wilted ? 2 : 0);

function variantOf(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 97) + 1;
}

const around = (p: [number, number], k: number) => `translate(${f1(p[0])},${f1(p[1])}) scale(${k}) translate(${f1(-p[0])},${f1(-p[1])})`;

const mix = (a: string, b: string, t: number) => {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const k = Math.max(0, Math.min(1, t));
  return "#" + [0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * k).toString(16).padStart(2, "0")).join("");
};

/** An apple's outline: two shoulders and a dimple at the top where the stalk goes in, a little narrower at the base. */
export function appleOutline(cx: number, cy: number, r: number): string {
  const P = (x: number, y: number) => `${f1(cx + x * r)} ${f1(cy + y * r)}`;
  return (
    `M${P(0, -0.66)}` +
    `C${P(0.26, -1.06)} ${P(1.06, -1.02)} ${P(1.02, -0.12)}` +
    `C${P(0.98, 0.62)} ${P(0.56, 1.02)} ${P(0.22, 0.97)}` +
    `C${P(0.1, 0.94)} ${P(-0.1, 0.94)} ${P(-0.22, 0.97)}` +
    `C${P(-0.56, 1.02)} ${P(-0.98, 0.62)} ${P(-1.02, -0.12)}` +
    `C${P(-1.06, -1.02)} ${P(-0.26, -1.06)} ${P(0, -0.66)}Z`
  );
}

/**
 * One apple. Green while it sets, then a red blush spreads over a yellow-green skin as it ripens, so colour alone
 * says green fruit or ripe fruit. Only apples grow on the islands: one fruit keeps that colour meaning plain.
 */
function apple(cx: number, cy: number, r: number, ripe: number, leaf: string): string {
  const d = appleOutline(cx, cy, r);
  const skin = mix("#8fc244", "#cfd25a", ripe);
  const blush = ripe > 0.02 ? `<path d="${d}" fill="#d0302b" opacity="${f1(Math.min(1, ripe * 1.05))}"/>` : "";
  const edge = ripe > 0.5 ? "#6e1410" : "#3d5a1a";
  return (
    `<path d="${d}" fill="${skin}"/>` +
    blush +
    `<path d="${appleOutline(cx + r * 0.22, cy + r * 0.16, r * 0.8)}" fill="#000" opacity=".13"/>` +
    `<path d="${d}" fill="none" stroke="${edge}" stroke-width=".55" opacity=".8"/>` +
    `<ellipse cx="${f1(cx - r * 0.45)}" cy="${f1(cy - r * 0.32)}" rx="${f1(r * 0.2)}" ry="${f1(r * 0.34)}" transform="rotate(25 ${f1(cx - r * 0.45)} ${f1(cy - r * 0.32)})" fill="#fff" opacity=".6"/>` +
    `<ellipse cx="${f1(cx + r * 0.38)}" cy="${f1(cy - r * 0.98)}" rx="${f1(r * 0.42)}" ry="${f1(r * 0.17)}" transform="rotate(-28 ${f1(cx + r * 0.38)} ${f1(cy - r * 0.98)})" fill="${leaf}"/>`
  );
}

/** Static SVG for one plant scene, in the scene's own 160 x 200 box. */
export function sceneSvg(sc: PlantScene): string {
  const c = sc.c;
  const gr = sc.ground;
  let back = "";
  let front = "";
  for (const L of sc.leaves) {
    const op = L.op < 1 ? ` opacity="${f1(L.op)}"` : "";
    if (L.back) {
      back += `<path d="${L.d}" fill="${c.leafDark}"${op}/>`;
      continue;
    }
    front +=
      `<g${op}><path d="${L.d}" fill="${c.leafMid}"/><path d="${L.lit}" fill="${c.leafLight}"/>` +
      (L.young > 0.02 ? `<path d="${L.d}" fill="${c.young}" opacity="${(L.young * 0.65).toFixed(2)}"/>` : "") +
      (L.old > 0.02 ? `<path d="${L.d}" fill="${c.dead}" opacity="${(L.old * 0.9).toFixed(2)}"/>` : "") +
      `<path d="${L.vein}" fill="none" stroke="${c.vein}" stroke-width=".6" stroke-linecap="round" opacity=".7"/></g>`;
  }
  let wood = "";
  for (const L of sc.limbs) wood += `<path d="${L.d}" fill="${c.wood}"/>`;
  let buds = "";
  for (const b of sc.buds) buds += `<path d="${b.d}" fill="${c.bud}" stroke="${c.budEdge}" stroke-width=".6"/>`;
  let blooms = "";
  for (const b of sc.blooms) {
    blooms +=
      `<g transform="${around(b.pivot, BLOOM_SCALE)}"><path d="${b.bud}" fill="${c.bud}" stroke="${c.budEdge}" stroke-width=".5"/>` +
      `<path d="${b.petals}" fill="${c.petal}" stroke="${c.petalEdge}" stroke-width=".5" opacity="${f1(b.petalOp)}"/><path d="${b.heart}" fill="${c.heart}"/></g>`;
  }
  let fruit = "";
  for (const fr of sc.fruits) {
    fruit +=
      `<g transform="${around(fr.pivot, FRUIT_SCALE)}"><path d="${fr.stalk}" fill="none" stroke="${c.stalk}" stroke-width="1" stroke-linecap="round"/>` +
      apple(fr.cx, fr.cy, fr.r, fr.ripe, c.leafMid) +
      `</g>`;
  }
  let fallen = "";
  for (const fl of sc.fallen) fallen += `<path d="${fl.d}" fill="${c.dead}" opacity=".9"/>`;
  const seed =
    (gr.stakeOp > 0.02 ? `<path d="${gr.stake}" fill="${c.tag}" stroke="${c.stake}" stroke-width="1.6" stroke-linejoin="round" opacity="${f1(gr.stakeOp)}"/>` : "") +
    (gr.seedOp > 0.02 ? `<path d="${gr.seed}" fill="${c.seed}" opacity="${f1(gr.seedOp)}"/>` : "");
  return fallen + seed + back + wood + buds + front + blooms + fruit;
}

/** A small soil mound under the plant, sized to it, so it sits in the grass. */
function soil(w: number, sc: PlantScene): string {
  return (
    `<ellipse cx="0" cy="1.5" rx="${f1(w)}" ry="${f1(w * 0.28)}" fill="#000" opacity=".16"/>` +
    `<ellipse cx="0" cy="0" rx="${f1(w * 0.8)}" ry="${f1(w * 0.24)}" fill="${sc.c.soil}"/>` +
    `<ellipse cx="${f1(-w * 0.15)}" cy="${f1(-w * 0.06)}" rx="${f1(w * 0.45)}" ry="${f1(w * 0.1)}" fill="${sc.c.soilTop}" opacity=".7"/>`
  );
}

interface Drawn {
  svg: string;
  height: number;
}
const cache = new Map<string, Drawn>();

/**
 * Not planted: a bare, raked plot and nothing in it. A seed and its tag appear only once the skill is planted, so an
 * untouched skill never looks as if seeds had been sown in it.
 */
const PLOT =
  `<ellipse cx="0" cy="2.4" rx="29" ry="8.6" fill="#000" opacity=".16"/>` +
  `<ellipse cx="0" cy="0" rx="26" ry="7.6" fill="#8a6440"/>` +
  `<ellipse cx="0" cy="-0.8" rx="23.5" ry="6.4" fill="#5c3c24"/>` +
  `<path d="M-19 -3.4 Q0 -6.2 19 -3.4 M-22 -0.4 Q0 -3.4 22 -0.4 M-19 2.6 Q0 -0.2 19 2.6" fill="none" stroke="#3f2816" stroke-width="1.6" stroke-linecap="round" opacity=".85"/>` +
  `<path d="M-18 -4.4 Q0 -7.1 18 -4.4 M-21 -1.4 Q0 -4.3 21 -1.4 M-18 1.6 Q0 -1.2 18 1.6" fill="none" stroke="#9c7349" stroke-width="1" stroke-linecap="round" opacity=".75"/>`;

function draw(stage: StageIndex, wilted: boolean, id: string): Drawn {
  const key = `${stage}|${wilted ? 1 : 0}|${variantOf(id)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (stage === 0) {
    const plot = { svg: PLOT, height: 18 };
    cache.set(key, plot);
    return plot;
  }
  const g = growthOf(stage);
  const sc = plantScene({ growth: g, health: healthOf(wilted), look: "journal", variant: variantOf(id) });
  const k = sizeOf(g);
  const w = 10 + 14 * smooth(0, 6, g);
  const svg = soil(w, sc) + `<g transform="scale(${k.toFixed(3)}) translate(${-sc.X},${-sc.G})">${sceneSvg(sc)}</g>`;
  const out = { svg, height: Math.max(22, sc.height * k) };
  cache.set(key, out);
  return out;
}

export function gardenPlantArt(p: Pick<PlanetPlant, "stage" | "wilted" | "id">): string {
  return draw(p.stage, p.wilted, p.id).svg;
}

/** Drawn height of a plant on the island, for its halo, tap area and falling petals. */
export function gardenPlantHeight(p: Pick<PlanetPlant, "stage"> & Partial<Pick<PlanetPlant, "wilted" | "id">>): number {
  return draw(p.stage, !!p.wilted, p.id ?? "").height;
}
