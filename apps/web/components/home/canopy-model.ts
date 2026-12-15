import { seeded } from "@/lib/tree/garden-art";
import type { TreeStyle } from "./TreeSettings";
import type { GrowthStage } from "@/lib/plant/lifecycle";

export const quarter = Math.PI / 2;
export const wrap = (n: number) => ((n % 4) + 4) % 4;
export const nearest = (yaw: number) => wrap(Math.round(yaw / quarter));
export const turnTo = (yaw: number, index: number) =>
  yaw + Math.atan2(Math.sin(index * quarter - yaw), Math.cos(index * quarter - yaw));
export type Point = { x: number; y: number; z: number };
type Segment = { kind: "branch"; from: Point; to: Point; width: number; id: number };
type Part = { kind: "leaf" | "flower" | "fruit"; from: Point; to: Point; width: number; id: number };
export type Piece = Segment | Part;
export type Growth = (GrowthStage | null)[][];

// Orthographic camera looking down into the crown. Y increases towards the roots.
export function camera(yaw: number, zoom: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return (p: Point) => {
    const z = p.z * c - p.x * s;
    return { x: 345 + zoom * (p.x * c + p.z * s), y: 276 + zoom * (p.y * 0.76 + z * 0.65), z: z * 0.76 - p.y * 0.65 };
  };
}

function point(id: number, r: number, h: number, side = 0) {
  const angle = -id * quarter - 0.48;
  const x = Math.sin(angle),
    z = Math.cos(angle);
  return { x: x * r + z * side, y: h, z: z * r - x * side };
}
export const anchors = [0, 1, 2, 3].map((id) => point(id, 202, -20));

export function buildCanopy(style: TreeStyle, growth: Growth) {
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
  for (let i = 0; i < 7; i++) limb(-1, foot, point((i * 4) / 7, 36, 241, -25), point((i * 4) / 7, 91, 264), 22, 1);
  for (let id = 0; id < 4; id++) {
    const rand = seeded("bough-" + id);
    const fork = point(id, 103, 5, -18);
    limb(id, point(id, 0, 18), point(id, 49, -14, 22), fork, 29, 15, 13);
    limb(id, fork, point(id, 150, 21, -23), point(id, 206, -22), 16, 6, 12);
    const count = 4 + Math.round(style.branch.amount * 6);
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
        for (let n = 0; n < 3; n++) {
          const dx = r() * 48 - 24,
            dy = r() * 37 - 28,
            dz = r() * 42 - 21;
          if (r() < style.leaf.amount * 0.55)
            pieces.push({
              kind: "leaf",
              from: tip,
              to: { x: tip.x + dx, y: tip.y + dy, z: tip.z + dz },
              width: style.leaf.size * (10 + r() * 7),
              id,
            });
        }
      }
    }
    // Fruit and flowers belong to specific earned concepts, even on the far side.
    growth[id].forEach((stage, i) => {
      const kind = stage === "blossom" ? "flower" : stage?.endsWith("fruit") ? "fruit" : null;
      if (!kind) return;
      const angle = i * 2.4,
        dist = 62 + rand() * 49;
      const side = Math.sin(angle) * dist;
      const tip =
        id === 0 && kind === "fruit"
          ? i === 1
            ? point(id, 241, -65, -72)
            : point(id, 255, 119, -49)
          : point(id, 210 + Math.cos(angle) * 39, Math.cos(angle) * dist * 0.7, side);
      const amount = style[kind].amount;
      if (amount === 0 || (amount < 1 && ((i + 1) * 0.618) % 1 >= amount)) return;
      limb(id, point(id, 206, -22), point(id, 236, tip.y * 0.3, side * 0.57), tip, 3, 1);
      for (let n = 0; n < (amount > 1 && ((i + 1) * 0.618) % 1 < amount - 1 ? 2 : 1); n++) {
        const to = { x: tip.x + n * 18, y: tip.y + (kind === "fruit" ? 14 : 0) + n * 9, z: tip.z };
        pieces.push({ kind, id, from: tip, to, width: (kind === "fruit" ? 17 : 13) * style[kind].size });
      }
    });
  }
  return pieces;
}
