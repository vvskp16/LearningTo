/**
 * Plant art for the island planet, as SVG markup in a box whose ground is at y = 0 and which grows upward.
 * A concept grows in size as it grows in stage: a seed in soil, a sprout, a seedling, then a young tree that
 * flowers and finally bears ripe fruit. A wilted young tree keeps its shape but dries, with a watering can.
 * Colours come from the gradients in PLANET_DEFS.
 */
import type { PlanetPlant, StageIndex } from "@/lib/planet/model";

const f1 = (n: number) => Math.round(n * 10) / 10;

/** Height of each stage's art, from not planted (a seed) to ripe fruit. */
export const STAGE_HEIGHT: Record<StageIndex, number> = { 0: 26, 1: 26, 2: 30, 3: 44, 4: 60, 5: 86, 6: 100, 7: 112 };

const SOIL = '<ellipse cx="0" cy="2" rx="22" ry="6" fill="url(#pl-soil)"/><ellipse cx="-4" cy="0" rx="9" ry="2" fill="#a07a50" opacity=".35"/>';

function sproutArt(h: number, pairs: number): string {
  let s = SOIL + `<path d="M0,2 C-1,${f1(-h * 0.35)} 2,${f1(-h * 0.7)} 0,${-h}" stroke="#3faa55" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  for (let i = 0; i < pairs; i++) {
    const y = -h + i * (h * 0.28);
    const sz = 1 - i * 0.18;
    s +=
      `<g transform="translate(0,${f1(y + 2)}) scale(${f1(sz)})"><path d="M0,0 C-6,-11 -19,-12 -24,-5 C-17,1 -7,2 0,0Z" fill="url(#pl-sprout)"/>` +
      `<path d="M0,-1 C6,-13 20,-14 25,-7 C18,0 7,1 0,-1Z" fill="url(#pl-sprout)"/></g>`;
  }
  return s;
}

function seedArt(): string {
  return (
    SOIL +
    '<path d="M-2,1 C-7,5 -11,3 -15,7" stroke="#6b4a2a" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
    '<g transform="translate(0,-13) rotate(-22)"><path d="M0,-17 C10,-15 14,-4 12,6 C10,14 4,18 0,18 C-4,18 -10,14 -12,6 C-14,-4 -10,-15 0,-17Z" fill="url(#pl-seed)" stroke="#3a2412" stroke-width="1.2"/>' +
    '<path d="M0,-14 C3,-6 3,8 0,15" stroke="#f0c08a" stroke-opacity=".45" stroke-width="1.4" fill="none"/><ellipse cx="-5" cy="-6" rx="2.6" ry="6" fill="#fff" opacity=".22"/></g>'
  );
}

/** A young plant that wilted before it became a tree: a bent stem, a closed bud and a watering can. */
function wiltedSprout(): string {
  return (
    '<path d="M0,2 C-2,-16 4,-34 14,-38 C22,-41 28,-34 27,-25" stroke="#8d9448" stroke-width="3" fill="none" stroke-linecap="round"/>' +
    '<path d="M1,-13 C-8,-17 -16,-13 -19,-7 C-11,-5 -4,-7 1,-13Z" fill="#a08f48"/><path d="M3,-24 C10,-30 17,-29 19,-25 C14,-21 8,-21 3,-24Z" fill="#8f9a4a"/>' +
    '<g transform="translate(27,-25) rotate(8)"><path d="M0,0 C-8,2 -10,13 -7,19 C-4,24 4,24 7,19 C10,13 8,2 0,0Z" fill="url(#pl-bud)"/></g>' +
    CAN
  );
}

export const CAN =
  '<g class="pl-can" transform="translate(-24,-4)"><path d="M-9,-10 h13 a2,2 0 0 1 2,2 v10 a2,2 0 0 1 -2,2 h-13 a2,2 0 0 1 -2,-2 v-10 a2,2 0 0 1 2,-2Z" fill="#8fb6c8"/>' +
  '<path d="M6,-6 L14,-13" stroke="#8fb6c8" stroke-width="2.6" stroke-linecap="round"/><path d="M-9,-10 a6,6 0 0 1 9,-4" stroke="#6f97aa" stroke-width="2" fill="none"/><circle cx="15" cy="-14" r="2.2" fill="#6f97aa"/></g>';

const LEAF_PAL = ["pl-leaf-e", "pl-leaf-d", "pl-leaf-a", "pl-leaf-a", "pl-leaf-b"];
const DRY_PAL = ["#a68a48", "#b99b52", "#c9ab60", "#c9ab60", "#d6bb72"];
const BLOBS: [number, number, number][] = [
  [0, 0, 1],
  [-0.64, 0.3, 0.7],
  [0.64, 0.27, 0.74],
  [-0.32, -0.44, 0.68],
  [0.36, -0.4, 0.66],
];

function canopy(cy: number, r: number, pal: string[]): string {
  let s = "";
  BLOBS.forEach(([x, y, k], i) => {
    const f = pal[i];
    s += `<circle cx="${f1(x * r)}" cy="${f1(cy + y * r)}" r="${f1(k * r)}" fill="${f.startsWith("#") ? f : `url(#${f})`}"/>`;
  });
  return s + `<circle cx="${f1(-0.3 * r)}" cy="${f1(cy - 0.45 * r)}" r="${f1(0.32 * r)}" fill="#fff" opacity=".13"/>`;
}

function flowerAt(x: number, y: number, k: number): string {
  let s = `<g transform="translate(${f1(x)},${f1(y)}) scale(${k})">`;
  for (let i = 0; i < 5; i++) s += `<ellipse cy="-3.4" rx="2.6" ry="3.8" transform="rotate(${i * 72})" fill="url(#pl-petal)"/>`;
  return s + '<circle r="1.8" fill="#f2b23a"/></g>';
}

function fruitAt(x: number, y: number, ripe: boolean, k: number): string {
  return (
    `<g transform="translate(${f1(x)},${f1(y)}) scale(${k})"><path d="M0,-3 L.6,-7" stroke="#5a3a1c" stroke-width="1.2" stroke-linecap="round"/>` +
    `<path d="M0,-3 C-2,-5 -7,-5 -7,0 C-7,5 -3,7 0,6 C3,7 7,5 7,0 C7,-5 2,-5 0,-3Z" fill="url(#${ripe ? "pl-red" : "pl-green"})"/>` +
    '<ellipse cx="-2.6" cy="-.5" rx="1.4" ry="2.4" fill="#fff" opacity=".45"/></g>'
  );
}

interface TreeOpts {
  dry?: boolean;
  flowers?: boolean;
  fruit?: "green" | "ripe";
  n?: number;
  fk?: number;
  fallen?: boolean;
}

/** A young tree: trunk height th, trunk half width w, canopy radius cr. */
function youngTree(th: number, w: number, cr: number, o: TreeOpts = {}): string {
  const cy = -th - cr * 0.5;
  const pal = o.dry ? DRY_PAL : LEAF_PAL;
  let s =
    `<ellipse cx="0" cy="2" rx="${f1(cr * 0.95)}" ry="${f1(cr * 0.2 + 2)}" fill="#000" opacity=".2"/>` +
    `<path d="M${-w},2 C${f1(-w * 0.8)},${f1(-th * 0.4)} ${f1(-w * 0.55)},${f1(-th * 0.75)} ${f1(-w * 0.3)},${f1(-th - 2)} L${f1(w * 0.3)},${f1(-th - 2)} C${f1(w * 0.55)},${f1(-th * 0.75)} ${f1(w * 0.8)},${f1(-th * 0.4)} ${w},2Z" fill="#6c4328"/>` +
    `<path d="M0,${f1(-th * 0.72)} C${f1(-cr * 0.25)},${f1(-th * 0.85)} ${f1(-cr * 0.45)},${f1(-th - cr * 0.1)} ${f1(-cr * 0.55)},${f1(-th - cr * 0.3)}" stroke="#6c4328" stroke-width="${f1(w * 0.6)}" fill="none" stroke-linecap="round"/>` +
    `<path d="M0,${f1(-th * 0.8)} C${f1(cr * 0.25)},${f1(-th * 0.9)} ${f1(cr * 0.45)},${f1(-th - cr * 0.15)} ${f1(cr * 0.55)},${f1(-th - cr * 0.35)}" stroke="#6c4328" stroke-width="${f1(w * 0.55)}" fill="none" stroke-linecap="round"/>` +
    canopy(cy, cr, pal);
  if (o.flowers)
    for (const [x, y] of [[-0.55, 0.1], [0.1, -0.55], [0.55, 0.05], [-0.15, 0.4], [0.35, 0.45], [-0.45, -0.45], [0.6, -0.45]]) s += flowerAt(x * cr, cy + y * cr, o.dry ? 0.8 : 1);
  if (o.dry)
    for (const [x, y] of [[-0.7, 0.55], [0.5, 0.7]]) s += `<path d="M${f1(x * cr)},${f1(cy + y * cr)} c1,4 0,7 -1,9" stroke="#b9842f" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  if (o.fruit)
    for (const [x, y] of [[-0.55, 0.42], [0.05, 0.6], [0.6, 0.35], [-0.2, -0.05], [0.38, -0.25], [-0.6, -0.25]].slice(0, o.n ?? 5))
      s += fruitAt(x * cr, cy + y * cr, o.fruit === "ripe", o.fk ?? 1);
  if (o.fallen) s += fruitAt(cr * 0.85, -2, true, 0.9);
  return s;
}

function stageArt(stage: StageIndex, dry: boolean): string {
  switch (stage) {
    case 0:
    case 1:
      return `<g transform="scale(.72)">${seedArt()}</g>`;
    case 2:
      return `<g transform="scale(.8)">${sproutArt(22, 1)}</g>`;
    case 3:
      return sproutArt(34, 2);
    case 4:
      return youngTree(30, 2.4, 15, { dry });
    case 5:
      return youngTree(38, 3.2, 22, { flowers: true, dry });
    case 6:
      return youngTree(43, 4, 26, { fruit: "green", n: 5, dry });
    default:
      return youngTree(46, 4.6, 29, { fruit: "ripe", n: 6, fk: 1.12, fallen: true, dry });
  }
}

export function plantArt(p: Pick<PlanetPlant, "stage" | "wilted">): string {
  if (p.wilted) return p.stage >= 4 ? stageArt(p.stage, true) + CAN : wiltedSprout();
  return stageArt(p.stage, false);
}

export const plantHeight = (p: Pick<PlanetPlant, "stage">) => STAGE_HEIGHT[p.stage];

/** Scenery that is not a concept: trees, grass and rocks. */
export const SCENERY = {
  round:
    '<ellipse cy="2" rx="17" ry="4.5" fill="#000" opacity=".18"/><path d="M-3.5,2 C-2.5,-14 -3,-30 -.5,-44 L.5,-44 C3,-30 2.5,-14 3.5,2Z" fill="#6c4328"/><path d="M0,-30 C-5,-36 -9,-38 -12,-44" stroke="#6c4328" stroke-width="2.2" fill="none"/>' +
    '<circle cx="-13" cy="-50" r="15" fill="url(#pl-leaf-e)"/><circle cx="13" cy="-52" r="15" fill="url(#pl-leaf-d)"/><circle cx="0" cy="-64" r="19" fill="url(#pl-leaf-a)"/><circle cx="-7" cy="-70" r="7" fill="#fff" opacity=".14"/>',
  pine:
    '<ellipse cy="2" rx="13" ry="4" fill="#000" opacity=".18"/><path d="M-2.5,2 L-1.5,-16 L1.5,-16 L2.5,2Z" fill="#5c3a22"/>' +
    '<path d="M0,-70 L15,-38 L-15,-38Z" fill="url(#pl-leaf-d)"/><path d="M0,-58 L19,-22 L-19,-22Z" fill="url(#pl-leaf-e)"/><path d="M0,-82 L11,-56 L-11,-56Z" fill="url(#pl-leaf-a)"/><path d="M0,-80 L-6,-62 L-1,-62Z" fill="#fff" opacity=".16"/>',
  tuft: '<path d="M-9,1 C-8,-6 -6,-10 -5,-14 C-4,-9 -3,-5 -2,0 C-1,-8 0,-13 1,-17 C2,-11 2,-6 3,0 C4,-6 6,-10 8,-12 C7,-7 7,-3 8,1Z" fill="#3f8f45"/><path d="M-2,0 C-1,-8 0,-13 1,-17 C2,-11 2,-6 3,0Z" fill="#6cc25e"/>',
  rock: '<ellipse cy="1" rx="10" ry="3" fill="#000" opacity=".16"/><path d="M-9,1 C-10,-5 -4,-9 1,-8 C7,-8 10,-4 9,1Z" fill="#9aa49c"/><path d="M-6,-3 C-4,-7 0,-7 3,-6" stroke="#fff" stroke-opacity=".35" stroke-width="1.4" fill="none"/>',
} as const;

/** Gradients the scene and the art share. Prefixed so they never clash with the rest of the page. */
export const PLANET_DEFS = `
<radialGradient id="pl-sky" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#0b2236"/><stop offset=".6" stop-color="#06131f"/><stop offset="1" stop-color="#03090f"/></radialGradient>
<radialGradient id="pl-ocean" cx="38%" cy="34%" r="72%"><stop offset="0" stop-color="#1f7fa0"/><stop offset=".55" stop-color="#0e4c6e"/><stop offset="1" stop-color="#062a44"/></radialGradient>
<radialGradient id="pl-atmo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#7fd8ff" stop-opacity="0"/><stop offset=".86" stop-color="#7fd8ff" stop-opacity="0"/><stop offset=".915" stop-color="#7fd8ff" stop-opacity=".42"/><stop offset="1" stop-color="#7fd8ff" stop-opacity="0"/></radialGradient>
<radialGradient id="pl-shade" cx="36%" cy="30%" r="80%"><stop offset="0" stop-color="#010812" stop-opacity="0"/><stop offset=".5" stop-color="#010812" stop-opacity="0"/><stop offset="1" stop-color="#010812" stop-opacity=".62"/></radialGradient>
<radialGradient id="pl-spec" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="pl-land0" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="#e0cc8e"/><stop offset=".6" stop-color="#bca263"/><stop offset="1" stop-color="#8f7a45"/></linearGradient>
<linearGradient id="pl-land1" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="#b6dc7c"/><stop offset=".55" stop-color="#7fb85a"/><stop offset="1" stop-color="#4f8a45"/></linearGradient>
<linearGradient id="pl-land2" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="#8fe07e"/><stop offset=".55" stop-color="#47a75a"/><stop offset="1" stop-color="#256f45"/></linearGradient>
<linearGradient id="pl-leaf-a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fe8bf"/><stop offset=".6" stop-color="#2fae8a"/><stop offset="1" stop-color="#17705e"/></linearGradient>
<linearGradient id="pl-leaf-b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a9ea86"/><stop offset=".6" stop-color="#4fb05a"/><stop offset="1" stop-color="#2a7a43"/></linearGradient>
<linearGradient id="pl-leaf-d" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f9a86"/><stop offset="1" stop-color="#0f4a48"/></linearGradient>
<linearGradient id="pl-leaf-e" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3f9a63"/><stop offset="1" stop-color="#14503a"/></linearGradient>
<radialGradient id="pl-soil" cx="50%" cy="35%" r="60%"><stop offset="0" stop-color="#6a4a2c"/><stop offset="1" stop-color="#2c1b0e"/></radialGradient>
<radialGradient id="pl-seed" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#d9a36a"/><stop offset=".55" stop-color="#9b6535"/><stop offset="1" stop-color="#5a3519"/></radialGradient>
<linearGradient id="pl-sprout" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b8f37c"/><stop offset="1" stop-color="#3aa14a"/></linearGradient>
<radialGradient id="pl-petal" cx="50%" cy="95%" r="95%"><stop offset="0" stop-color="#ffd9c4"/><stop offset=".45" stop-color="#fff6ef"/><stop offset="1" stop-color="#f6b9a5"/></radialGradient>
<radialGradient id="pl-green" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#e2ff9c"/><stop offset=".5" stop-color="#8fd63f"/><stop offset="1" stop-color="#3f8f1e"/></radialGradient>
<radialGradient id="pl-red" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ff9a86"/><stop offset=".45" stop-color="#e8333a"/><stop offset="1" stop-color="#8e1019"/></radialGradient>
<radialGradient id="pl-bud" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#ffd58a"/><stop offset=".6" stop-color="#e59a36"/><stop offset="1" stop-color="#9a5a17"/></radialGradient>
<radialGradient id="pl-h-gold"><stop offset="0" stop-color="#ffd98a" stop-opacity=".75"/><stop offset=".45" stop-color="#f6c177" stop-opacity=".22"/><stop offset="1" stop-color="#f6c177" stop-opacity="0"/></radialGradient>
<radialGradient id="pl-h-teal"><stop offset="0" stop-color="#7ff0dc" stop-opacity=".6"/><stop offset=".45" stop-color="#2fd0b8" stop-opacity=".2"/><stop offset="1" stop-color="#2fd0b8" stop-opacity="0"/></radialGradient>
<radialGradient id="pl-h-red"><stop offset="0" stop-color="#ffb3a6" stop-opacity=".6"/><stop offset=".45" stop-color="#ff6b5a" stop-opacity=".18"/><stop offset="1" stop-color="#ff6b5a" stop-opacity="0"/></radialGradient>
<radialGradient id="pl-h-amber"><stop offset="0" stop-color="#ffc56e" stop-opacity=".7"/><stop offset=".45" stop-color="#f2a65a" stop-opacity=".22"/><stop offset="1" stop-color="#f2a65a" stop-opacity="0"/></radialGradient>
`;
