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

type Part = {
  kind: "leaf" | "flower" | "fruit" | "seed" | "empty";
  conceptId: string;
  stage: GrowthStage | null;
  to: Point;
  direction: Point;
  width: number;
};
export type Piece = Limb | Part;

// Orthographic camera looking down into the crown. Y increases towards the roots.
export function camera(yaw: number, zoom: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return (p: Point) => {
    const z = p.z * c - p.x * s;
    return { x: 345 + zoom * (p.x * c + p.z * s), y: 276 + zoom * (p.y * 0.76 + z * 0.65), z: z * 0.76 - p.y * 0.65 };
  };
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

export function buildCanopy(style: TreeStyle, growth: Growth) {
  const { step } = orbit(growth.length);
  const point = (id: number, radius: number, height: number, side = 0) =>
    polar(-id * step - 0.48, radius, height, side);
  const anchors: Point[] = [];
  const pieces: Piece[] = [];

  function limb(id: number, curve: Curve, base: number, tip: number, count: number) {
    const rings = Array.from({ length: count + 2 }, (_, index) => {
      if (index === 0) {
        const baseCap = id === -1 && base >= 20 ? { ...curve[0], y: curve[0].y + 13 } : curve[0];
        return { center: baseCap, radius: 0.07 };
      }
      const t = (index - 1) / count || 0.001;
      const flare = Math.exp(-18 * t) * base * 0.08;
      const radius = (tip + (base - tip) * (1 - t) ** 0.87 + flare) * style.branch.size;
      // Side branches start inside their parent. The first visible ring grows
      // out of the wood instead of exposing a cut plane at the junction.
      const emergence = id === -1 && base >= 20 ? 1 : Math.min(1, 0.35 + t * count * 0.44);
      return { center: along(curve, t), radius: radius * emergence };
    });
    pieces.push({ kind: "branch", rings, sides: base >= 11 ? 18 : base >= 3 ? 10 : 6 });
  }

  const foot = { x: -7, y: 242, z: 0 };
  const trunk: Curve = [foot, { x: 39, y: 171, z: -29 }, { x: -44, y: 74, z: 16 }, { x: 0, y: -11, z: -9 }];
  limb(-1, trunk, 25, 0.4, 33);
  for (let index = 0; index < 6; index++) {
    const angle = index * 1.02 + 0.35;
    const length = [68, 46, 82, 53, 45, 61][index];
    limb(
      -1,
      [along(trunk, 0.14), polar(angle, 29, 234), polar(angle, length * 0.72, 247), polar(angle, length, 253)],
      10,
      0.4,
      10,
    );
  }

  growth.forEach((branch, id) => {
    const random = seeded(branch.id);
    const forkHeight = 0.47 + (0.4 * id) / Math.max(1, growth.length - 1);
    const leaderTip = point(id, 247, -73 + 30 * random(), -30 + 46 * random());
    const leader: Curve = [
      along(trunk, forkHeight),
      point(id, 48, along(trunk, forkHeight).y - 36, -16 + 31 * random()),
      point(id, 164, 14 - 62 * random(), -43 + 59 * random()),
      leaderTip,
    ];
    anchors.push(along(leader, 0.78));
    limb(id, leader, 15 - (6 * id) / Math.max(1, growth.length - 1), 0.9, 22);

    // Spare twigs give the woody scaffold some asymmetry without implying growth.
    const twigCount = Math.round(style.branch.amount * 4);
    for (let index = 0; index < twigCount; index++) {
      const side = (index % 2 ? 1 : -1) * (24 + random() * 51);
      const start = along(leader, 0.46 + (index * 0.41) / Math.max(1, twigCount));
      const middle = point(id, 163 + 54 * random(), start.y - 20 - 23 * random(), side * 0.75);
      const end = point(id, 217 + 42 * random(), middle.y - 19 - 27 * random(), side);
      const shoot: Curve = [
        start,
        { x: (start.x + middle.x) / 2, y: start.y - 15, z: (start.z + middle.z) / 2 },
        middle,
        end,
      ];
      limb(id, shoot, 2.8, 0.42, 11);
      const fork = along(shoot, 0.59);
      limb(
        id,
        [fork, along(shoot, 0.74), point(id, 225, fork.y - 27, side * 1.18), point(id, 238, fork.y - 41, side * 1.43)],
        1.3,
        0.35,
        7,
      );
    }

    branch.nodes.forEach(({ id: conceptId, status: { stage } }, index) => {
      const kind = ornament(stage) ?? "empty";
      const t = branch.nodes.length === 1 ? 0.4 : index / (branch.nodes.length - 1);
      const side = -112 + 168 * t * t;
      const tip = point(id, 230 + 22 * Math.sin(t * Math.PI), -95 + 157 * t, side);
      const shootRise = index % 2 === 0 ? 16 : -22;
      const start = along(leader, 0.55 + t * 0.35);
      const towardTip = point(id, 210, tip.y * 0.78 + start.y * 0.22 + shootRise, side * 0.77);
      limb(id, [start, along(leader, 0.63 + t * 0.32), towardTip, tip], 3.7 - t * 0.8, 0.68, 15);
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
        direction: { x: tip.x - towardTip.x, y: tip.y - towardTip.y, z: tip.z - towardTip.z },
      });
    });
  });
  return { pieces, anchors };
}
