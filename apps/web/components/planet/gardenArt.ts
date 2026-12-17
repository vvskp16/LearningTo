/**
 * The garden's own plant drawings, for the island planet.
 *
 * These are the same plants as on the "How plants grow" page (lib/plant/scene), drawn once as static SVG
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

/** Size of a stage on the island: plants stay small, trees grow larger. */
export const sizeOf = (growth: number) => 0.7 + 0.22 * smooth(2.5, 6, growth);

/** 0 lush .. 4 dormant. The planet only knows wilted or not, so a wilted plant is drawn as wilting. */
const healthOf = (wilted: boolean) => (wilted ? 2 : 0);

function variantOf(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 97) + 1;
}

const around = (p: [number, number], k: number) => `translate(${f1(p[0])},${f1(p[1])}) scale(${k}) translate(${f1(-p[0])},${f1(-p[1])})`;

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
      `<path d="${fr.body}" fill="${fr.fill}" stroke="${c.fruitEdge}" stroke-width=".6"/><path d="${fr.shade}" fill="#000" opacity=".16"/>` +
      `<path d="${fr.shine}" fill="#fff" opacity=".75"/></g>`;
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

function draw(stage: StageIndex, wilted: boolean, id: string): Drawn {
  const key = `${stage}|${wilted ? 1 : 0}|${variantOf(id)}`;
  const hit = cache.get(key);
  if (hit) return hit;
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
