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
type Segment = { kind: "branch"; from: Point; to: Point; width: number; id: number };
type Part = {
  kind: "leaf" | "flower" | "fruit" | "seed" | "empty";
  conceptId: string;
  stage: GrowthStage | null;
  from: Point;
  to: Point;
  width: number;
  id: number;
};
export type Piece = Segment | Part;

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

export function buildCanopy(style: TreeStyle, growth: Growth) {
  const { step } = orbit(growth.length);
  const point = (id: number, r: number, h: number, side = 0) => polar(-id * step - 0.48, r, h, side);
  const anchors = growth.map((_, id) => point(id, 192, -32));
  const pieces: Piece[] = [];
  function limb(id: number, a: Point, b: Point, end: Point, w: number, tip: number, steps = 8) {
    let from = a;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps,
        u = 1 - t;
      const axis = (k: keyof Point) => u * u * a[k] + 2 * u * t * b[k] + t * t * end[k];
      const to = { x: axis("x"), y: axis("y"), z: axis("z") };
      pieces.push({ kind: "branch", from, to, width: style.branch.size * (w * u + tip * t), id });
      from = to;
    }
  }
  const foot = { x: 0, y: 239, z: 0 },
    base = { x: -10, y: 155, z: 9 };
  limb(-1, foot, { x: 46, y: 199, z: -12 }, base, 42, 34, 16);
  limb(-1, base, { x: -44, y: 72, z: 20 }, point(0, 0, 16), 35, 29, 16);
  for (let i = 0; i < 7; i++)
    limb(-1, foot, polar((i * Math.PI * 2) / 7, 36, 241, -25), polar((i * Math.PI * 2) / 7, 91, 264), 22, 1);
  for (let id = 0; id < growth.length; id++) {
    const fork = point(id, 103, 5, -18);
    limb(id, point(id, 0, 18), point(id, 49, -14, 22), fork, 29, 15, 13);
    limb(id, fork, point(id, 150, 21, -23), point(id, 206, -22), 16, 6, 12);
    const count = 3 + Math.round(style.branch.amount * 4);
    for (let j = 0; j < count; j++) {
      const r = seeded(`shoot-${id}-${j}`);
      const side = j % 2 === 0 ? 1 : -1;
      const radius = j < 4 ? 205 : 105 + r() * 90;
      const start = radius === 205 ? point(id, 206, -22) : fork;
      const spread = side * (32 + r() * 68);
      const endR = Math.min(253, radius + 28 + r() * 56);
      const h = -13 - r() * 58 + (j % 3 === 0 ? 102 : 0);
      const end = point(id, endR, h, spread);
      limb(id, start, point(id, radius + 23, h * 0.26, spread * 0.35 - 18), end, 5.3, 1.4);
      for (let k = 0; k < 3; k++) {
        const tip = point(id, endR + 6 + r() * 14, h - 6 - r() * 26, spread + (k - 1) * 30);
        limb(id, end, point(id, endR, h - 13, spread + (k - 1) * 21), tip, 1.8, 0.7, 3);
      }
    }
    const nodes = growth[id].nodes;
    nodes.forEach(({ id: conceptId, status: { stage } }, i) => {
      const kind = ornament(stage) ?? "empty";
      // Fan the tips around the branch label. Keep a bare attachment point
      // before planting, then replace that point with exactly one earned part.
      const t = nodes.length === 1 ? 0.35 : i / (nodes.length - 1);
      const side = -112 + 168 * t * t;
      const tip = point(id, 231 + 22 * Math.sin(t * Math.PI), -100 + 161 * t, side);
      limb(id, point(id, 202, -22), point(id, 217, tip.y * 0.37, side * 0.63), tip, 4, 1.6);
      const width =
        kind === "empty"
          ? 5
          : kind === "seed"
            ? 10
            : style[kind].size *
              (kind === "leaf"
                ? stage === "sprout"
                  ? 13
                  : stage === "seedling"
                    ? 17
                    : 21
                : kind === "fruit"
                  ? 18
                  : 16);
      pieces.push({ kind, conceptId, stage, from: tip, to: tip, width, id });
    });
  }
  return { pieces, anchors };
}
