/**
 * The plant drawn as one continuous growth model.
 *
 * `plantScene({ growth, health, look, variant })` takes growth as any number
 * from 0 to 6. Whole numbers are the named stages (seed, sprout, seedling,
 * sapling, blossom, green fruit, ripe fruit). Between them the plant really
 * grows:
 *  - the seed swells and a hooked shoot pushes up and straightens;
 *  - the stem lays down leaves at its tip, which unfold as they ride upwards;
 *  - seed leaves yellow and drop, the stem turns woody and branches;
 *  - lower leaves are shed, buds swell and open, petals fall;
 *  - fruit sets, swells and ripens from green through amber to red.
 *
 * Every part keeps one id and one path shape for its whole life, so a renderer
 * can draw any growth value, or morph between health states, by tweening the
 * numbers in each path. Whole-number growth values are kept quiet: nothing is
 * mid-air or half-open exactly on a named stage.
 *
 * Pure and deterministic: the same input always returns the same scene.
 */

export type PlantLook = "journal" | "glasshouse";
type Pt = [number, number];
type Curve = (t: number) => Pt;

export interface SceneInput {
  /** 0..6, fractional values are between stages. */
  growth: number;
  /** 0 lush, 1 thirsty, 2 wilting, 3 withering, 4 dormant. */
  health: number;
  look?: PlantLook;
  /** Picks this plant's own small differences in lean, leaf angle and size. */
  variant?: number;
}

export interface SceneLimb {
  id: string;
  parent: string | null;
  d: string;
  pivot: Pt;
  /** Sway amplitude in degrees. */
  amp: number;
}
export interface SceneLeaf {
  id: string;
  parent: string | null;
  pivot: Pt;
  back: boolean;
  d: string;
  lit: string;
  vein: string;
  /** 0..1, how freshly unfolded (drawn as a pale tint). */
  young: number;
  /** 0..1, how far it has yellowed before it drops. */
  old: number;
  op: number;
}
export interface SceneBloom {
  id: string;
  parent: string | null;
  pivot: Pt;
  petals: string;
  heart: string;
  bud: string;
  petalOp: number;
}
export interface SceneFruit {
  id: string;
  parent: string | null;
  pivot: Pt;
  stalk: string;
  body: string;
  shade: string;
  shine: string;
  fill: string;
  /** Centre, radius and ripeness (0 green .. 1 red) of the fruit body, for art that draws its own fruit shape. */
  cx: number;
  cy: number;
  r: number;
  ripe: number;
}
export interface SceneBud {
  id: string;
  parent: string | null;
  pivot: Pt;
  d: string;
}
export interface SceneFallen {
  id: string;
  /** The leaf on the plant this one fell from. */
  from: string;
  d: string;
}

export interface SceneColours {
  leafDark: string;
  leafMid: string;
  leafLight: string;
  vein: string;
  wood: string;
  soil: string;
  soilTop: string;
  young: string;
  petal: string;
  petalEdge: string;
  heart: string;
  fruitEdge: string;
  stalk: string;
  bud: string;
  budEdge: string;
  seed: string;
  stake: string;
  tag: string;
  dead: string;
  wet: string;
  water: string;
  glow: string;
  glowOp: number;
  shadowOp: number;
}

export interface PlantScene {
  g: number;
  h: number;
  night: boolean;
  /** Ground line and stem base, in the 160 x 200 view box. */
  X: number;
  G: number;
  /** Rough drawn height, used to stagger animation from the base up. */
  height: number;
  dormant: boolean;
  /** Whole-plant lean in degrees as it droops. */
  lean: number;
  /** 1 lively sway, falling towards 0 as the plant dries out. */
  liveliness: number;
  limbs: SceneLimb[];
  leaves: SceneLeaf[];
  blooms: SceneBloom[];
  fruits: SceneFruit[];
  buds: SceneBud[];
  fallen: SceneFallen[];
  ground: {
    mound: string;
    moundTop: string;
    cracks: string;
    cracksOp: number;
    seed: string;
    stake: string;
    seedOp: number;
    stakeOp: number;
    glow: string;
  };
  c: SceneColours;
}

export const VIEW_W = 160;
export const VIEW_H = 200;

const LEAF: Pt[] = [[0, 0], [6, -7], [16, -8], [22, 0], [16, 7], [6, 6], [0, 0]];
const COT: Pt[] = [[0, 0], [2, -8], [14, -9], [15, 0], [14, 8], [2, 7], [0, 0]];
const UNIT: Pt[] = [
  [-1, 0], [-1, -0.55], [-0.55, -1], [0, -1], [0.55, -1], [1, -0.55], [1, 0],
  [1, 0.55], [0.55, 1], [0, 1], [-0.55, 1], [-1, 0.55], [-1, 0],
];

const f = (n: number) => Math.round(n * 10) / 10;
const rad = (d: number) => (d * Math.PI) / 180;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const interp = (tab: readonly number[], g: number) => {
  const i = Math.min(tab.length - 2, Math.floor(g));
  return lerp(tab[i], tab[i + 1], clamp01(g - i));
};
const hexRgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mixHex = (a: string, b: string, t: number) => {
  const A = hexRgb(a);
  const B = hexRgb(b);
  return "#" + A.map((v, i) => Math.round(lerp(v, B[i], clamp01(t))).toString(16).padStart(2, "0")).join("");
};

function tf(pts: Pt[], x: number, y: number, deg: number, kx: number, ky: number): Pt[] {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return pts.map(([px, py]) => [f(x + px * kx * c - py * ky * s), f(y + px * kx * s + py * ky * c)]);
}
const closed = (p: Pt[]) => `M${p[0]} C${p[1]} ${p[2]} ${p[3]} C${p[4]} ${p[5]} ${p[6]}Z`;
const half = (p: Pt[]) => `M${p[0]} C${p[1]} ${p[2]} ${p[3]}Z`;
function ellipse(cx: number, cy: number, rx: number, ry: number, deg = 0) {
  const p = tf(UNIT, cx, cy, deg, Math.max(0, rx), Math.max(0, ry));
  return `M${p[0]} C${p[1]} ${p[2]} ${p[3]} C${p[4]} ${p[5]} ${p[6]} C${p[7]} ${p[8]} ${p[9]} C${p[10]} ${p[11]} ${p[12]}Z`;
}
function curve(p0: Pt, p1: Pt, p2: Pt, p3: Pt): Curve {
  return (t) => {
    const u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ];
  };
}
/** A tapered limb along a curve, as one closed outline with a fixed point count. */
function limb(at: Curve, w0: number, w1: number) {
  const L: Pt[] = [];
  const Rt: Pt[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const [x, y] = at(t);
    const [x2, y2] = at(Math.min(1, t + 0.01));
    const [x1, y1] = at(Math.max(0, t - 0.01));
    let dx = x2 - x1;
    let dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const w = (w0 + (w1 - w0) * t) / 2;
    L.push([f(x - dy * w), f(y + dx * w)]);
    Rt.push([f(x + dy * w), f(y - dx * w)]);
  }
  return "M" + [...L, ...Rt.reverse()].map((p) => p.join(" ")).join(" L") + "Z";
}

// ---------------------------------------------------------------- timetable
// All in growth units.
const HEIGHT = [0, 30, 52, 84, 100, 112, 122] as const;
const WIDTH = [1.4, 2, 2.6, 3.4, 5, 6.2, 7.4] as const;
/** Alternate leaves laid down by the shoot tip. */
const ALT = [1.75, 2.0, 2.25, 2.45, 2.65, 2.85] as const;
const BRANCHES = [
  { y: 44, side: -1, born: 2.95 },
  { y: 62, side: 1, born: 3.05 },
  { y: 74, side: -1, born: 3.15 },
  { y: 53, side: 1, born: 4.35 },
  { y: 90, side: -1, born: 5.2 },
] as const;
/** Crown leaves fill from the centre outwards. */
const SLOT = [4, 3, 5, 2, 6, 1, 7, 0, 8] as const;
/** Per crown node: bud starts, opens, fully open, petals start to fall, gone. */
const BLOOM: Record<string, readonly [number, number, number, number, number]> = {
  n0: [3.5, 3.8, 3.98, 4.15, 4.45],
  n1: [3.55, 3.82, 3.98, 4.18, 4.45],
  n2: [3.6, 3.84, 3.98, 4.2, 4.47],
  n3: [3.62, 3.85, 3.98, 4.22, 4.48],
  n4: [4.7, 4.86, 4.98, 5.12, 5.4],
};
/** Where a flower was, fruit sets at this growth value. */
const FRUIT: Record<string, number> = { n0: 4.3, n1: 4.33, n2: 4.36, n4: 5.3 };
/** Stem leaves drop lowest first: four as branches start, the rest before fruit. */
const STEM_LEAF_DROP = [3.3, 3.38, 3.46, 3.54, 4.1, 4.25, 4.4, 4.55] as const;

interface LeafSlot {
  id: string;
  parent: string | null;
  x: number;
  y: number;
  a: number;
  k: number;
  ky: number;
  back: boolean;
  cot: boolean;
  young: number;
  old?: number;
  op?: number;
  loose?: boolean;
}
interface CrownNode {
  id: string;
  x: number;
  y: number;
  parent: string;
  born: number;
  dir: number;
  mid?: Pt;
}

const JOURNAL = {
  dark: ["#3f6e3c", "#6d7a3a", "#86793a", "#9a6a32"],
  mid: ["#5e9450", "#93a052", "#b39c4a", "#c98a42"],
  light: ["#8cbc6a", "#bcc174", "#d6bd68", "#e4ac5e"],
  vein: ["#d9ecc4", "#e6e7c0", "#f1e6bc", "#f4dcb4"],
  stem: ["#4d7a42", "#6c7c3e", "#7c7444", "#7a6243", "#6e5a44"],
  bark: "#6e5640",
  winter: "#6d5a48",
  soil: ["#6b5040", "#8c7055", "#a08668", "#b9a283", "#b3a083"],
  soilTop: ["#7f6150", "#a88b6c", "#bfa584", "#d2bd9c", "#c8b799"],
};
const GLASSHOUSE: typeof JOURNAL = {
  dark: ["#1f6f4a", "#4f6e3a", "#76693a", "#8a5c2c"],
  mid: ["#38a466", "#86a050", "#ab9548", "#cc8540"],
  light: ["#86e49c", "#c4d878", "#ddc570", "#f0b062"],
  vein: ["#d8ffe0", "#f0f5cc", "#f6edc6", "#f8dfba"],
  stem: ["#4fae6e", "#7f9a58", "#8a8650", "#8a7050", "#7a6650"],
  bark: "#8a6a4c",
  winter: "#8a7560",
  soil: ["#2e221a", "#3c2e22", "#45372b", "#4f4235", "#4a3f34"],
  soilTop: ["#47362a", "#5e4a35", "#6b5a45", "#77664f", "#6e604f"],
};

export function plantScene(input: SceneInput): PlantScene {
  const g = Math.max(0, Math.min(6, Number(input.growth)));
  const h = Math.max(0, Math.min(4, Math.round(Number(input.health))));
  const night = input.look === "glasshouse";
  const variant = Math.round(Number(input.variant ?? 1));
  const hash = (key: string) => {
    let x = (Math.imul(variant + 7, 0x9e3779b1) ^ 0x85ebca6b) >>> 0;
    for (let i = 0; i < key.length; i++) x = Math.imul(x ^ key.charCodeAt(i), 0x01000193) >>> 0;
    x ^= x >>> 16;
    x = Math.imul(x, 0x7feb352d) >>> 0;
    x ^= x >>> 15;
    x = Math.imul(x, 0x846ca68b) >>> 0;
    x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  };
  const R = (key: string, a: number, b: number) => a + (b - a) * hash(key);
  const G = 168;
  const X = 80;
  const dormant = h === 4;
  const droopDeg = [0, 30, 48, 72, 0][h];
  const fold = [1, 0.8, 0.7, 0.62, 1][h];
  const keep = [1, 1, 0.75, 0.3, 0][h];
  const dir = hash("dir") < 0.5 ? -1 : 1;
  const droop = (a: number, k: number) => {
    const d = droopDeg * k;
    return a > -90 ? Math.min(a + d, 75) : Math.max(a - d, -255);
  };

  const woody = smooth(2.9, 3.9, g);
  const Hof = (x: number) => (x < 1 ? 30 * smooth(0.15, 1, x) : interp(HEIGHT, x));
  const H = Hof(g);
  const limbs: SceneLimb[] = [];
  const leafSlots: LeafSlot[] = [];
  const blooms: SceneBloom[] = [];
  const fruits: SceneFruit[] = [];
  const buds: SceneBud[] = [];
  const fallen: SceneFallen[] = [];

  // ---------- seed
  const seedOp = 1 - smooth(0.3, 0.7, g);
  const swell = 1 + 0.18 * smooth(0, 0.3, g);
  const seed = ellipse(X - 2, G - 5, 6 * swell, 3.6 * swell, -18);
  const stake = `M${X + 16} ${G - 2} L${X + 16} ${G - 26} M${X + 9} ${G - 34} h14 v10 h-14 Z`;
  const stakeOp = 1 - smooth(0.6, 0.95, g);

  // ---------- main stem: emerges as a hook, straightens, lengthens, turns to wood
  const shoot = g > 0.15;
  const hook = 1 - smooth(0.45, 0.95, g);
  const lean = lerp(R("lean", -4, 4), R("tlean", -5, 5), woody);
  const bend = [0, 0.12, 0.35, 0.6, 0][h] * lerp(1, 0.35, woody);
  const hk = hook * Math.min(1, H / 14); // the hook is the first thing through the soil
  const topX = X + lean + dir * bend * H * 0.55 + hk * 6;
  const topY = G - H + bend * H * 0.25 + hk * Math.min(9, H * 0.45);
  const stem = curve(
    [X, G],
    [X + lean * 0.2, G - H * 0.4],
    [topX - lerp(2, 0, woody) - dir * bend * 10 - hk * 3, G - H * 0.85 - hk * Math.min(8, H * 0.3)],
    [topX, topY],
  );
  const stemAtY = (y: number) => stem(clamp01((G - y) / Math.max(1, G - topY)));
  if (shoot) {
    limbs.push({
      id: "trunk",
      parent: null,
      d: limb(stem, interp(WIDTH, g) * smooth(0.15, 0.4, g), lerp(1, 1.6, woody)),
      pivot: [X, G],
      amp: lerp(1.8, 0.9, woody),
    });
  }

  // A leaf is laid down at the shoot tip, rides the tip while its internode
  // stretches, then stays put. Young leaves unfold from folded and upright.
  const ridingY = (born: number, fixAt?: number) => G - Math.min(H, Hof(fixAt ?? born + 0.35)) + 2;
  const fallLeaf = (l: LeafSlot, gd: number): LeafSlot | null => {
    // yellow, drop, lie on the soil, fade
    l.old = smooth(gd - 0.22, gd, g);
    if (g < gd) return l;
    const p = smooth(gd, gd + 0.25, g);
    const gx = X + R(l.id + "gx", -34, 34);
    l.x = lerp(l.x, gx, p) + Math.sin(p * 7) * 6 * (1 - p);
    l.y = lerp(l.y, G - 1, p * p);
    l.a = lerp(l.a, hash(l.id + "f") < 0.5 ? 0 : 180, p) + Math.sin(p * 9) * 30 * (1 - p);
    l.ky = lerp(l.ky, 0.45, p);
    l.k *= lerp(1, 0.6, p);
    l.parent = null;
    l.loose = true;
    l.op = 1 - smooth(gd + 0.25, gd + 0.4, g);
    return l.op > 0.01 ? l : null;
  };
  const young = (born: number, span = 0.45) => smooth(born, born + span, g);
  const addLeaf = (l: LeafSlot | null) => {
    if (l) leafSlots.push(l);
  };

  if (shoot) {
    // seed leaves: closed inside the hook, open as it straightens
    const [cx, cyy] = g < 1 ? [topX, topY] : stemAtY(G - Math.min(H, 30) + 1);
    const open = smooth(0.5, 1.0, g);
    ["cot0", "cot1"].forEach((id, i) => {
      const shut = i ? 70 : 110; // pointing down along the hook
      const a = lerp(shut, i ? -30 : -150, open);
      const k = lerp(0.55, 0.9, open) * lerp(1, 0.85, smooth(1, 2, g)) * smooth(0.3, 0.6, g);
      addLeaf(
        fallLeaf(
          { id, parent: "trunk", x: cx, y: cyy, a: lerp(a, droop(a, 0.6), open), k, ky: lerp(0.5, 1, open), back: g > 1.6, cot: true, young: 0 },
          2.35,
        ),
      );
    });
    // the first true pair, then alternate leaves laid down by the tip
    const stemLeaves = [
      { id: "tl0", born: 1.15, side: -1 },
      { id: "tl1", born: 1.15, side: 1 },
      ...ALT.map((b, i) => ({ id: "al" + i, born: b, side: i % 2 ? 1 : -1 })),
    ].filter((l) => g >= l.born);
    stemLeaves.forEach((l, i) => {
      const y = ridingY(l.born, l.id.startsWith("tl") ? 1.5 : undefined);
      const [x, yy] = stemAtY(y);
      const u = young(l.born);
      const final = l.side > 0 ? R(l.id + "a", -50, -25) : R(l.id + "a", -155, -130);
      const a = lerp(-90 + l.side * 12, droop(final, 1), u);
      const t = clamp01((G - y) / 84);
      const k = (0.7 + 0.5 * Math.sin(Math.PI * (0.25 + t * 0.6))) * R(l.id + "k", 0.9, 1.08);
      const gd = STEM_LEAF_DROP[i] ?? 4.6;
      addLeaf(
        fallLeaf(
          { id: l.id, parent: "trunk", x, y: yy, a, k: k * lerp(0.12, 1, u), ky: lerp(0.35, 1, u) * fold, back: i % 3 === 0, cot: false, young: 1 - u },
          gd,
        ),
      );
    });
  }

  // ---------- crown: the shoot tip (n0) and branches from upper leaf joints
  const nodes: CrownNode[] = shoot ? [{ id: "n0", x: topX, y: topY, parent: "trunk", born: 1.0, dir: -90 }] : [];
  BRANCHES.forEach((b, i) => {
    if (g < b.born) return;
    const id = "b" + i;
    const u = smooth(b.born, b.born + 0.75, g);
    const t = b.y / 122;
    const len = R(id + "l", 24, 36) * (1 - t * 0.35) * u * (0.9 + 0.22 * smooth(4, 6, g));
    const ang = rad(-90 + b.side * lerp(18, R(id + "a", 38, 58), smooth(b.born, b.born + 1.2, g)));
    const [bx, by] = stemAtY(G - b.y);
    const sag = dormant ? 0 : [0, 0.08, 0.35, 0.6, 0][h] * 0.35 * 8;
    const ex = bx + Math.cos(ang) * len;
    const ey = by + Math.sin(ang) * len + sag * u;
    const at = curve(
      [bx, by],
      [bx + Math.cos(ang) * len * 0.3, by + Math.sin(ang) * len * 0.5],
      [ex - b.side * 4 * u, ey + 2 * u],
      [ex, ey],
    );
    limbs.push({ id, parent: "trunk", d: limb(at, interp([2.2, 2.2, 2.2, 2.4, 2.6, 3, 3.4], g) * lerp(0.4, 1, u), lerp(0.6, 1, u)), pivot: [f(bx), f(by)], amp: 2.4 });
    nodes.push({ id: "n" + (i + 1), x: ex, y: ey, parent: id, born: b.born, dir: -90 + b.side * 50, mid: [(bx + ex) / 2, (by + ey) / 2 - 1.5] });
  });
  nodes.forEach((n, ni) => {
    const tip = n.id === "n0";
    for (let j = 0; j < 9; j++) {
      const id = `L${n.id}_${j}`;
      const born = tip
        ? j < 2 ? 1.0 : j < 6 ? 2.95 + j * 0.08 : j < 8 ? 4.45 + (j - 6) * 0.1 : 5.3
        : j < 6 ? n.born + 0.15 + j * 0.08 : j < 8 ? Math.max(n.born + 0.8, 4.45) + (j - 6) * 0.1 : Math.max(n.born + 0.9, 5.3);
      if (g < born) continue;
      const u = young(born);
      const slot = SLOT[j];
      const crownA = -90 + (slot - 4) * (300 / 9) + R(id + "a", -12, 12);
      const tipPair = tip && j < 2;
      const tipA = tipPair ? (j ? -75 : -105) : crownA;
      const finalA = lerp(tipA, crownA, tipPair ? woody : 1);
      const crownK = R(id + "k", 0.65, 1.05) * (ni === 0 ? 1.05 : 0.95);
      const finalK = tipPair ? lerp(j ? 0.55 : 0.6, crownK, woody) : crownK;
      const off = u * lerp(0.3, 1, woody);
      leafSlots.push({
        id,
        parent: n.parent,
        x: n.x + R(id + "x", -3, 3) * off,
        y: n.y + R(id + "y", -3, 3) * off,
        a: lerp(n.dir, droop(finalA, h === 1 ? 1.2 : 0.7), u),
        k: finalK * lerp(0.12, 1, u),
        ky: lerp(0.35, 1, u) * fold,
        back: j % 3 === 1 || hash(id + "b") < 0.2,
        cot: false,
        young: 1 - u,
      });
    }
  });

  // ---------- health thins each branch evenly; a few leaves land on the soil
  const dropped = new Set<number>();
  const groups = new Map<string | null, number[]>();
  leafSlots.forEach((l, i) => {
    if (l.loose) return;
    const gr = groups.get(l.parent) ?? [];
    gr.push(i);
    groups.set(l.parent, gr);
  });
  const order = (i: number) => leafSlots[i].y + R(leafSlots[i].id + "o", -20, 20);
  for (const idx of groups.values()) {
    const kept = Math.round(idx.length * keep);
    idx
      .slice()
      .sort((a, b) => order(b) - order(a))
      .slice(0, idx.length - kept)
      .forEach((i) => dropped.add(i));
  }
  const onSoil = dormant ? 3 : 5;
  const leaves: SceneLeaf[] = [];
  leafSlots.forEach((l, i) => {
    if (dropped.has(i)) {
      if (fallen.length < onSoil && l.k > 0.3) {
        const fid = "F" + l.id;
        const fx = X + R(fid + "x", -36, 36);
        const fa = R(fid + "a", -20, 20) + (hash(fid + "f") < 0.5 ? 180 : 0);
        fallen.push({ id: fid, from: l.id, d: closed(tf(LEAF, fx, G + R(fid + "y", 0, 3), fa, 0.5, 0.45)) });
      }
      return;
    }
    const base = l.cot ? COT : LEAF;
    const ky = l.cot ? l.ky * (1 - (1 - fold) / 2) : l.ky;
    const p = tf(base, l.x, l.y, l.a, l.k, ky);
    const v = tf([[2, 0], [19, 0]], l.x, l.y, l.a, l.k, ky);
    leaves.push({
      id: l.id,
      parent: l.parent,
      pivot: [f(l.x), f(l.y)],
      back: l.back,
      d: closed(p),
      lit: half(tf(base.slice(0, 4), l.x, l.y, l.a, l.k, ky)),
      vein: l.cot ? `M${v[0]} L${v[0]}` : `M${v[0]} L${v[1]}`,
      young: f(l.young),
      old: f(l.old ?? 0),
      op: l.op ?? 1,
    });
  });

  // ---------- flowers: bud swells, opens, petals fall
  nodes.forEach((n) => {
    const sch = BLOOM[n.id];
    if (!sch || h >= 3 || g < sch[0] || g > sch[4] + 0.02) return;
    const id = "bl" + n.id;
    const swellB = smooth(sch[0], sch[1], g);
    const o = smooth(sch[1], sch[2], g);
    const fl = smooth(sch[3], sch[4], g);
    const cx = n.x + R(id + "x", -4, 4);
    const cy = n.y - 4 + R(id + "y", -3, 3);
    const r0 = R(id + "r", 0, 72) + 40 * fl;
    const petals: string[] = [];
    for (let k = 0; k < 5; k++) {
      const a = rad(r0 + k * 72);
      const rr = 3.6 * o + 7 * fl;
      petals.push(ellipse(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr + 16 * fl * fl, 3.8 * o, 2.6 * o, r0 + k * 72 + 70 * fl));
    }
    const budS = swellB * (1 - o);
    blooms.push({
      id,
      parent: n.parent,
      pivot: [f(cx), f(cy)],
      petals: petals.join(" "),
      heart: ellipse(cx, cy, 1.8 * o, 1.8 * o),
      bud: ellipse(cx, cy + 1, 2.2 * budS, 3.2 * budS),
      petalOp: f(1 - fl),
    });
  });

  // ---------- fruit: sets where a flower was, swells, ripens
  nodes.forEach((n) => {
    const set = FRUIT[n.id];
    if (set === undefined || g < set || dormant) return;
    const id = "fr" + n.id;
    const r5 = 3.8 + 0.8 * hash(id + "r");
    const r6 = 5 + hash(id + "r");
    let r = n.id === "n4" ? r6 * 0.85 * smooth(set, 6, g) : r5 * smooth(set, 5, g) + (r6 - r5) * smooth(5, 6, g);
    r = Math.max(0.3, r) * (h === 3 ? 0.72 : h === 2 ? 0.9 : 1);
    const ripe = n.id === "n4" ? smooth(5.55, 6, g) : smooth(5.15, 5.95, g);
    const fx = n.x + R(id + "x", -5, 5);
    const top = n.y + 2;
    const fy = top + R(id + "y", 7, 10) * smooth(set, set + 0.5, g) + 1;
    const green = night ? "#b9e46a" : "#8fb24e";
    const red = night ? "#ff6a3d" : "#cc4e2a";
    const amber = night ? "#ffb23d" : "#d9902e";
    let fill = ripe < 0.5 ? mixHex(green, amber, ripe * 2) : mixHex(amber, red, ripe * 2 - 1);
    if (h === 3) fill = mixHex(fill, night ? "#8a6a4a" : "#7a5a3a", 0.5);
    fruits.push({
      id,
      parent: n.parent,
      pivot: [f(n.x), f(top)],
      stalk: `M${f(n.x)} ${f(top)} Q${f(fx + 2)} ${f((top + fy) / 2)} ${f(fx)} ${f(fy - r)}`,
      body: ellipse(fx, fy, r, r),
      shade: ellipse(fx + r * 0.2, fy + r * 0.25, r * 0.75, r * 0.68),
      shine: ellipse(fx - r * 0.35, fy - r * 0.4, r * 0.32, r * 0.2, -30),
      fill,
      cx: f(fx),
      cy: f(fy),
      r: f(r),
      ripe: f(ripe),
    });
  });

  // ---------- dormant: bare, but winter buds say it is alive
  if (dormant && shoot) {
    nodes.forEach((n) => buds.push({ id: "bd" + n.id, parent: n.parent, pivot: [f(n.x), f(n.y - 1)], d: ellipse(n.x, n.y - 1, 2.25, 3) }));
    nodes.forEach((n) => {
      if (n.mid) buds.push({ id: "bm" + n.id, parent: n.parent, pivot: [f(n.mid[0]), f(n.mid[1])], d: ellipse(n.mid[0], n.mid[1], 1.5, 2) });
    });
    if (g < 3.5) {
      [0.45, 0.75].forEach((t, i) => {
        const [x, y] = stem(t);
        buds.push({ id: "bs" + i, parent: "trunk", pivot: [f(x), f(y)], d: ellipse(x + 1.5, y, 1.4, 1.9) });
      });
    }
  }

  // ---------- colours
  const hc = Math.min(3, h);
  const P = night ? GLASSHOUSE : JOURNAL;
  const ripeAll = smooth(5.15, 5.95, g);
  const glowR = Math.max(1, Math.min(68, H * 0.56));
  return {
    g,
    h,
    night,
    X,
    G,
    height: Math.max(30, H + (woody > 0.5 ? 30 : 0)),
    dormant,
    lean: dir * lerp(g > 0.5 ? [0, 7, 11, 15, 0][h] : 0, [0, 3, 5, 7, 0][h], woody),
    liveliness: [1, 0.45, 0.3, 0.15, 0.1][h],
    limbs,
    leaves,
    blooms,
    fruits,
    buds,
    fallen,
    ground: {
      mound: `M30 ${G + 2} C44 ${G - 9} 116 ${G - 9} 130 ${G + 2} Z`,
      moundTop: `M40 ${G - 2} C56 ${G - 8} 104 ${G - 8} 120 ${G - 2}`,
      cracks: `M58 ${G - 3} l3 3 l-2 2 M98 ${G - 4} l-2 3 l3 2 M78 ${G - 5} l2 3 l-1 2`,
      cracksOp: [0, 0.6, 1, 1, 0][h],
      seed,
      stake,
      seedOp: f(seedOp),
      stakeOp: f(stakeOp),
      glow: ellipse(X, G - H * 0.6, glowR, glowR),
    },
    c: {
      leafDark: P.dark[hc],
      leafMid: P.mid[hc],
      leafLight: P.light[hc],
      vein: P.vein[hc],
      wood: dormant ? mixHex(P.stem[4], P.winter, woody) : mixHex(P.stem[h], P.bark, woody),
      soil: P.soil[h],
      soilTop: P.soilTop[h],
      young: night ? "#c8ff9a" : "#b8dc7a",
      petal: night ? "#fff3ea" : "#fdf7f0",
      petalEdge: night ? "#f6c9d4" : "#e8c7cf",
      heart: "#e2a93b",
      fruitEdge: ripeAll > 0.5 ? (night ? "#5a1608" : "#4a160a") : night ? "#2f4a14" : "#2f4416",
      stalk: night ? "#9a8a5a" : "#6b5a3a",
      bud: night ? "#9ccf7a" : "#7d9a55",
      budEdge: night ? "#3c5a2a" : "#4a5a33",
      seed: night ? "#d4a467" : "#b98a52",
      stake: night ? "#c9b48a" : "#b49a70",
      tag: night ? "#f1e6cc" : "#fbf6ea",
      dead: night ? "#c08a4e" : "#c9924e",
      wet: night ? "#120c08" : "#3a281c",
      water: night ? "#8fd3e3" : "#4f9fbb",
      glow: ripeAll > 0.5 ? "#ffb070" : "#7fe0a0",
      glowOp: night && !dormant && g >= 1.5 ? (h === 0 ? 0.9 : h === 1 ? 0.25 : 0) * smooth(1.5, 2.2, g) : 0,
      shadowOp: night ? 0.55 : 0.22,
    },
  };
}
