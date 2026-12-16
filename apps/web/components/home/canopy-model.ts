import { ornament, seeded } from "@/lib/tree/garden-art";
import type { ApiGarden } from "@/lib/api/types";
import { leafStatus } from "@/lib/tree/leaf";

import type { TreeStyle } from "./TreeSettings";
import type { GrowthStage } from "@/lib/plant/lifecycle";

export function orbit(count: number) {
  const step = (Math.PI * 2) / Math.max(1, count);
  const wrap = (n: number) => (count ? ((n % count) + count) % count : 0);
  const nearest = (yaw: number) => wrap(Math.round(yaw / step));
  const turnTo = (yaw: number, index: number) =>
    yaw + Math.atan2(Math.sin(index * step - yaw), Math.cos(index * step - yaw));
  return { step, wrap, nearest, turnTo };
}

// Only the API's individual concepts carry evidence. The outline fixes their
// positions so a new attempt changes the part in place, never its identity.
export function catalogBranches(garden: ApiGarden) {
  const now = Date.parse(garden.now);
  return garden.catalog.flatMap((skill) => {
    const plot = garden.beds.find((b) => b.skill.id === skill.id);
    const assigned = new Set<string>();
    const groups = [
      ...skill.areas,
      { id: "", title: skill.title, summary: skill.summary, concepts: skill.outline.map((c) => c.id) },
    ];
    return groups.flatMap((group) => {
      const nodes = skill.outline
        .filter((c) => {
          if (assigned.has(c.id) || !group.concepts.includes(c.id)) return false;
          assigned.add(c.id);
          return true;
        })
        .map((c) => ({
          ...c,
          status: leafStatus(
            plot?.concepts.find((x) => x.id === c.id),
            now,
            garden.desired_retention,
          ),
        }));
      return nodes.length
        ? [{ id: skill.id + "/" + group.id, title: group.title, summary: group.summary, skill, planted: !!plot, nodes }]
        : [];
    });
  });
}
export type Growth = ReturnType<typeof catalogBranches>;
export type Point = { x: number; y: number; z: number };
type Limb = { kind: "branch"; rings: { center: Point; radius: number }[]; sides: number };

/** A translucent leaf on a twig: where it grows, which way it points (unit vector), its length and which of three tints it takes. */
export type Leaf = { at: Point; dir: Point; size: number; tint: 0 | 1 | 2 };

/** Wood is drawn fuller than the old sketch: thick boughs stay thick and twigs a little thicker, so the tree reads as a tree. */
const girth = (radius: number) => 1.3 + 0.35 * Math.min(1, radius / 14);

type Part = {
  kind: "leaf" | "flower" | "fruit" | "seed" | "empty";
  conceptId: string;
  stage: GrowthStage | null;
  to: Point;
  direction: Point;
  width: number;
};
export type Piece = Limb | Part;

const cameraTilt = 0.27;
/** The scene is wider than the sketch is tall, so the view stretches the tree sideways: boughs spread, the trunk fills out. */
const spread = 1.2;
const cameraRise = Math.sqrt(1 - cameraTilt ** 2);

// Orthographic camera looking down into the crown. Y increases towards the roots.
export function camera(yaw: number, zoom: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return (p: Point) => {
    const z = p.z * c - p.x * s;
    return {
      x: 345 + zoom * spread * (p.x * c + p.z * s),
      y: 276 + zoom * (p.y * cameraRise + z * cameraTilt),
      z: z * cameraRise - p.y * cameraTilt,
    };
  };
}

/**
 * One smooth curve through a chain of centreline points: resampled evenly, then relaxed so the corner where
 * a bough leaves the trunk becomes a bend. Ends stay where they are. Stays inside the wood: the boughs are thick.
 */
function smooth(points: Point[]): Point[] {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    lengths.push(lengths[i - 1] + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
  }
  const total = lengths[lengths.length - 1] || 1;
  const count = 72;
  let out: Point[] = [];
  let at = 1;
  for (let k = 0; k < count; k++) {
    const d = (k / (count - 1)) * total;
    while (at < points.length - 1 && lengths[at] < d) at++;
    const a = points[at - 1],
      b = points[at];
    const t = lengths[at] === lengths[at - 1] ? 0 : Math.min(1, Math.max(0, (d - lengths[at - 1]) / (lengths[at] - lengths[at - 1])));
    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
  }
  const first = out[0],
    last = out[out.length - 1];
  for (let pass = 0; pass < 6; pass++) {
    out = out.map((_, i) => {
      const w = Math.min(8, i, out.length - 1 - i);
      if (w === 0) return out[i];
      let x = 0,
        y = 0,
        z = 0;
      for (let j = -w; j <= w; j++) {
        x += out[i + j].x;
        y += out[i + j].y;
        z += out[i + j].z;
      }
      const n = 2 * w + 1;
      return { x: x / n, y: y / n, z: z / n };
    });
    out[0] = first;
    out[out.length - 1] = last;
  }
  return out;
}

function polar(angle: number, r: number, h: number, side = 0) {
  const x = Math.sin(angle),
    z = Math.cos(angle);
  return { x: x * r + z * side, y: h, z: z * r - x * side };
}

type Curve = [Point, Point, Point, Point];

// Cubic curves give each branch a tangent where it grows out of its parent.
function along([a, b, c, d]: Curve, t: number): Point {
  const u = 1 - t;
  const coordinate = (axis: keyof Point) =>
    u ** 3 * a[axis] + 3 * u ** 2 * t * b[axis] + 3 * u * t ** 2 * c[axis] + t ** 3 * d[axis];
  return { x: coordinate("x"), y: coordinate("y"), z: coordinate("z") };
}

type SketchPoint = readonly [x: number, y: number, depth: number];

// Lay out the silhouette in the opening view and give each bend its own depth.
// Inverting camera(0, 1) keeps these control points in the orbiting wood mesh.
function fromSketch([x, y, depth]: SketchPoint): Point {
  return { x: x - 345, y: (y - 276 - depth * cameraTilt) / cameraRise, z: depth };
}

// The sketch gives the trunk its character; pull it near plumb so the tree
// stands upright, keeping a slight sway and no backward lean that would read
// as a tilt once the tree turns.
const plumb = ([x, y, depth]: SketchPoint): SketchPoint => [345 + (x - 345) * 0.22, y, depth * 0.25];

type CrownLimb = {
  trunk: number;
  join: number;
  sweep: readonly [SketchPoint, SketchPoint, SketchPoint];
  label: number | SketchPoint;
  radius: number;
  // Guide the smaller shoots around the outside of the crown.
  tips: readonly [SketchPoint, SketchPoint, SketchPoint];
  conceptTips?: readonly SketchPoint[];
};

const trunkSketch: readonly (readonly [SketchPoint, SketchPoint, SketchPoint, SketchPoint])[] = [
  [
    [335, 499, 5],
    [327, 461, -11],
    [369, 436, -10],
    [357, 387, 3],
  ],
  [
    [357, 387, 3],
    [345, 338, 16],
    [310, 324, 22],
    [331, 268, 12],
  ],
  [
    [331, 268, 12],
    [350, 216, 3],
    [319, 195, -17],
    [356, 143, -56],
  ],
  [
    [356, 143, -56],
    [381, 107, -83],
    [366, 91, -105],
    [382, 48, -126],
  ],
];

const crown: readonly CrownLimb[] = [
  {
    trunk: 1,
    join: 0.84,
    sweep: [
      [311, 324, 78],
      [260, 351, 137],
      [210, 447, 165],
    ],
    label: 0.44,
    radius: 12,
    tips: [
      [154, 319, 144],
      [128, 393, 171],
      [247, 481, 172],
    ],
  },
  {
    trunk: 2,
    join: 0.29,
    sweep: [
      [289, 200, -40],
      [190, 245, -90],
      [152, 143, -139],
    ],
    label: 0.62,
    radius: 13,
    tips: [
      [112, 201, -176],
      [158, 139, -151],
      [220, 115, -96],
    ],
  },
  {
    trunk: 3,
    join: 0.13,
    sweep: [
      [384, 106, -73],
      [448, 129, -137],
      [439, 70, -172],
    ],
    label: [380, 76, -49],
    radius: 8,
    tips: [
      [352, 79, -220],
      [390, 55, -143],
      [475, 75, -153],
    ],
    conceptTips: [
      [320, 92, -161],
      [360, 51, -202],
      [410, 45, -132],
      [458, 63, -123],
      [498, 100, -194],
    ],
  },
  {
    trunk: 1,
    join: 0.91,
    sweep: [
      [376, 192, 17],
      [480, 238, 72],
      [548, 171, 133],
    ],
    label: [485, 218, 73],
    radius: 15,
    tips: [
      [548, 141, 95],
      [585, 180, 119],
      [567, 247, 173],
    ],
  },
];

export function buildCanopy(style: TreeStyle, growth: Growth) {
  const { step } = orbit(growth.length);
  const point = (id: number, radius: number, height: number, side = 0) =>
    polar(-id * step - 0.48, radius, height, side);
  const anchors: Point[] = [];
  const anchorDirs: Point[] = [];
  const pieces: Piece[] = [];
  const foliage: Leaf[] = [];
  // The wood from the foot of the trunk to each concept's tip and to each branch's name, for the lit path.
  const paths = new Map<string, Point[]>();
  const branchPaths: Point[][] = [];
  // Where each area's name may lie: points along its leader, on the straight stretch of the bough.
  const anchorTracks: Point[][] = [];

  function ring(center: Point, radius: number) {
    return { center, radius: radius * girth(radius) * style.branch.size };
  }

  const unitOf = (p: Point): Point => {
    const length = Math.hypot(p.x, p.y, p.z) || 1;
    return { x: p.x / length, y: p.y / length, z: p.z / length };
  };

  /** Leaves in pairs along the outer part of a limb. Seeded by the limb, so the tree never reshuffles. */
  function leaves(rings: { center: Point; radius: number }[], random: () => number, from: number, tail: number, step: number, size: number) {
    const last = rings.length - 1;
    for (let i = Math.floor(last * from); i <= last - Math.floor(last * tail); i += step) {
      const a = rings[Math.max(0, i - 1)].center;
      const b = rings[Math.min(last, i + 1)].center;
      const tangent = unitOf({ x: b.x - a.x, y: b.y - a.y, z: b.z - a.z });
      const spread = unitOf({ x: random() - 0.5, y: random() - 0.5, z: random() - 0.5 });
      const along = spread.x * tangent.x + spread.y * tangent.y + spread.z * tangent.z;
      const across = unitOf({ x: spread.x - tangent.x * along, y: spread.y - tangent.y * along, z: spread.z - tangent.z * along });
      for (const side of [-1, 1]) {
        const dir = unitOf({
          x: tangent.x * 0.55 + across.x * 0.85 * side,
          y: tangent.y * 0.55 + across.y * 0.85 * side - 0.18,
          z: tangent.z * 0.55 + across.z * 0.85 * side,
        });
        const center = rings[i].center;
        const reach = rings[i].radius * 0.6;
        foliage.push({
          at: { x: center.x + dir.x * reach, y: center.y + dir.y * reach, z: center.z + dir.z * reach },
          dir,
          size: size * (0.8 + random() * 0.45),
          tint: Math.floor(random() * 3) as 0 | 1 | 2,
        });
      }
    }
  }

  function limb(curve: Curve, base: number, tip: number, count: number, foliate?: { from: number; tail?: number; step?: number; size?: number }) {
    // Start inside the parent with nearly full width, so no flat end face shows at the fork.
    const rings: { center: Point; radius: number }[] = [];
    for (let index = 0; index <= count; index++) {
      const t = index / count || 0.001;
      const collar = Math.min(1, 0.82 + t * count * 0.09);
      rings.push(ring(along(curve, t), collar * (tip + (base - tip) * (1 - t) ** 1.07)));
    }
    pieces.push({ kind: "branch", rings, sides: base >= 10 ? 24 : base >= 3 ? 10 : 6 });
    if (foliate) leaves(rings, seeded(rings[0].center.x.toFixed(2) + "/" + rings[0].center.y.toFixed(2) + "/" + count), foliate.from, foliate.tail ?? 0, foliate.step ?? 5, foliate.size ?? 24);
  }

  const trunk = trunkSketch.map((section) => section.map((p) => fromSketch(plumb(p))) as Curve);
  const trunkRadii = [17, 17, 14, 8, 1.6];
  // The trunk widens into a root flare where it meets the ground.
  const trunkRings = [ring(fromSketch(plumb([334, 512, 5])), 27)];
  const trunkTo = (section: number, t: number) => {
    const points: Point[] = [];
    for (let s = 0; s < section; s++) for (let k = 0; k <= 12; k++) points.push(along(trunk[s], k / 12));
    const steps = Math.max(1, Math.ceil(12 * t));
    for (let k = 0; k <= steps; k++) points.push(along(trunk[section], Math.min(t, k / 12)));
    return points;
  };
  const sample = (curve: Curve, to: number) => Array.from({ length: Math.round(to * 16) + 1 }, (_, k) => along(curve, (k / Math.max(1, Math.round(to * 16))) * to));
  for (const [index, section] of trunk.entries()) {
    for (let sample = index === 0 ? 0 : 1; sample <= 18; sample++) {
      const t = sample / 18;
      const flare = index === 0 ? 11 * (1 - t) ** 2.2 : 0;
      const radius = trunkRadii[index] * (1 - t) + trunkRadii[index + 1] * t + flare;
      trunkRings.push(ring(along(section, t), radius));
    }
  }
  pieces.push({ kind: "branch", rings: trunkRings, sides: 34 });
  // The leader ends in a small fork rather than a bare spike.
  const crownTip = trunk[3][3];
  const leaderFork = along(trunk[3], 0.78);
  for (const side of [-1, 1]) {
    const end = { x: crownTip.x + side * 20, y: crownTip.y - 14, z: crownTip.z + side * 8 };
    limb([leaderFork, along(trunk[3], 0.9), { x: end.x - side * 8, y: end.y + 10, z: end.z }, end], 2.2, 0.3, 10);
  }

  // Buttress roots leave the foot of the trunk and spread low along the ground.
  // Roots further back sit a little higher on screen, as the ground recedes.
  const root = along(trunk[0], 0.04);
  const roots: readonly (readonly [SketchPoint, SketchPoint, SketchPoint])[] = [
    [
      [326, 503, 14],
      [298, 512, 24],
      [258, 521, 30],
    ],
    [
      [364, 503, 12],
      [394, 510, 16],
      [434, 518, 18],
    ],
    [
      [330, 500, -18],
      [302, 501, -34],
      [266, 503, -50],
    ],
    [
      [360, 500, -14],
      [388, 500, -38],
      [420, 502, -56],
    ],
  ];
  roots.forEach((sweep) => limb([root, ...sweep.map(fromSketch)] as Curve, 13, 0.6, 16));

  if (style.branch.amount >= 0.5) {
    const base = along(trunk[0], 0.72);
    const lowerLimb = [
      base,
      fromSketch([377, 398, -44]),
      fromSketch([459, 383, -116]),
      fromSketch([516, 446, -157]),
    ] as Curve;
    limb(lowerLimb, 9.6, 0.5, 27, { from: 0.3, step: 5, size: 30 });
    const fork = along(lowerLimb, 0.66);
    limb([fork, along(lowerLimb, 0.8), fromSketch([474, 438, -152]), fromSketch([440, 454, -153])], 3.2, 0.4, 19, { from: 0.1, step: 5, size: 26 });
    const tip = along(lowerLimb, 0.87);
    limb([tip, along(lowerLimb, 0.94), fromSketch([522, 419, -155]), fromSketch([545, 438, -136])], 2.4, 0.35, 17, { from: 0.1, step: 5, size: 26 });
  }

  // Boughs with no markers of their own fill out the crown, as in the target: full of leaves, never a stage.
  const fill: readonly (readonly [number, number, SketchPoint, SketchPoint, SketchPoint])[] = [
    [1, 0.55, [290, 340, 60], [205, 320, 100], [120, 270, 125]],
    [1, 0.35, [405, 340, 40], [480, 300, 70], [560, 305, 95]],
    [2, 0.35, [405, 190, -30], [470, 150, -60], [545, 100, -75]],
    [2, 0.55, [295, 165, -60], [225, 130, -90], [165, 112, -100]],
    [3, 0.25, [362, 92, -90], [330, 62, -140], [292, 72, -150]],
    [2, 0.7, [340, 150, 60], [380, 110, 110], [350, 104, 140]],
  ];
  fill.forEach(([section, join, a, b, c], index) => {
    const base = along(trunk[section], join);
    const curve = [base, ...[a, b, c].map(fromSketch)] as Curve;
    limb(curve, 6.5, 0.5, 26, { from: 0.25, step: 6, size: 30 });
    const fork = along(curve, 0.55);
    const side = index % 2 ? -1 : 1;
    limb([fork, along(curve, 0.7), { x: curve[3].x + side * 24, y: curve[3].y - 12, z: curve[3].z + 20 }, { x: curve[3].x + side * 40, y: curve[3].y - 20, z: curve[3].z + 30 }], 2.4, 0.3, 14, { from: 0.1, step: 5, size: 26 });
  });

  // The opening crown has four hand-shaped limbs. Additional catalog layouts
  // use the same rising sweep, distributed around the trunk.
  growth.forEach((branch, id) => {
    const shape = growth.length === crown.length ? crown[id] : undefined;
    const random = seeded(branch.id);
    const fork = shape
      ? along(trunk[shape.trunk], shape.join)
      : along(trunk[1 + (id % 2)], 0.2 + (0.64 * id) / growth.length);
    const leader: Curve = shape
      ? ([fork, ...shape.sweep.map(fromSketch)] as Curve)
      : [fork, point(id, 43, fork.y - 49, -26), point(id, 209, -17, 24), point(id, 256, -91, -1)];
    const label = shape?.label ?? 0.68;
    const anchor = typeof label === "number" ? along(leader, label) : fromSketch(label);
    const heading = typeof label === "number" ? label : 0.7;
    const ahead = along(leader, Math.min(1, heading + 0.08)),
      behind = along(leader, heading - 0.02);
    anchors.push(anchor);
    anchorDirs.push({ x: anchor.x + ahead.x - behind.x, y: anchor.y + ahead.y - behind.y, z: anchor.z + ahead.z - behind.z });
    const stem = shape ? trunkTo(shape.trunk, shape.join) : trunkTo(1 + (id % 2), 0.2 + (0.64 * id) / growth.length);
    branchPaths.push(smooth([...stem, ...sample(leader, typeof label === "number" ? label : 0.72)]));
    anchorTracks.push(Array.from({ length: 11 }, (_, k) => along(leader, 0.3 + k * 0.06)));
    limb(leader, shape?.radius ?? 12, 0.55, 32, { from: 0.2, step: 5, size: 32 });

    function shoot(tangentAt: number, tip: Point, radius: number, bend: number, marked = false) {
      const base = along(leader, tangentAt);
      const parentTangent = along(leader, tangentAt + 0.17);
      const shoulder = {
        x: base.x + 0.38 * (tip.x - base.x) + bend,
        y: base.y + 0.64 * (tip.y - base.y),
        z: base.z + 0.64 * (tip.z - base.z),
      };
      const curve: Curve = [base, parentTangent, shoulder, tip];
      limb(curve, radius, 0.39, 19, marked ? { from: 0.12, tail: 0.34, step: 5, size: 28 } : { from: 0.15, step: 5, size: 30 });
      return curve;
    }

    // Bare forks add detail to the silhouette without adding stage markers.
    const twigCount = Math.round(style.branch.amount * 3);
    for (let index = 0; index < twigCount; index++) {
      const fraction = (index + 0.5) / twigCount;
      const profile = shape?.tips[index % 3];
      const variation = index % 2 ? -1 : 1;
      const tip = profile
        ? fromSketch([
            profile[0] + variation * (22 + random() * 12),
            profile[1] - 11 - random() * 17,
            profile[2] + variation * 24,
          ])
        : point(id, 190 + random() * 78, -75 - random() * 42, variation * (35 + random() * 37));
      const twig = shoot(0.25 + fraction * 0.51, tip, 3.2 - fraction, variation * 21);
      const joint = along(twig, 0.59);
      const secondaryTip = { x: tip.x + variation * 22, y: tip.y - 16, z: tip.z - variation * 15 };
      limb(
        [
          joint,
          along(twig, 0.78),
          { x: secondaryTip.x - variation * 8, y: secondaryTip.y + 18, z: secondaryTip.z },
          secondaryTip,
        ],
        1.25,
        0.26,
        10,
        { from: 0.1, step: 5, size: 26 },
      );
    }

    branch.nodes.forEach(({ id: conceptId, status: { stage } }, index) => {
      const kind = ornament(stage) ?? "empty";
      const t = branch.nodes.length === 1 ? 0.4 : index / (branch.nodes.length - 1);
      const position = t * 2;
      const start = Math.min(1, Math.floor(position));
      const blend = position - start;
      const placed = shape?.conceptTips?.length === branch.nodes.length ? shape.conceptTips[index] : undefined;
      const tip = placed
        ? fromSketch(placed)
        : shape
          ? fromSketch([
              shape.tips[start][0] * (1 - blend) + shape.tips[start + 1][0] * blend + (index % 2 ? -13 : 0),
              shape.tips[start][1] * (1 - blend) + shape.tips[start + 1][1] * blend + (index % 2 ? 13 : 0),
              shape.tips[start][2] * (1 - blend) + shape.tips[start + 1][2] * blend,
            ])
          : point(id, 230 + 22 * Math.sin(t * Math.PI), -95 + 157 * t, -112 + 168 * t * t);
      const reach = 0.32 + t * 0.45;
      const curve = shoot(reach, tip, 3.6 - t * 0.75, index % 2 ? 19 : -17, true);
      paths.set(conceptId, smooth([...stem, ...sample(leader, reach), ...sample(curve, 1)]));
      const previous = curve[2];
      const width =
        kind === "empty"
          ? 5
          : kind === "seed"
            ? 9
            : style[kind].size *
              (kind === "leaf"
                ? stage === "sprout"
                  ? 12
                  : stage === "seedling"
                    ? 16
                    : 19
                : kind === "fruit"
                  ? 14
                  : 15);
      pieces.push({
        kind,
        conceptId,
        stage,
        to: tip,
        width,
        direction: { x: tip.x - previous.x, y: tip.y - previous.y, z: tip.z - previous.z },
      });
    });
  });
  return { pieces, anchors, anchorDirs, anchorTracks, foliage, paths, branchPaths };
}
