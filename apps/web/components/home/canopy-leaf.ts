import { seeded } from "@/lib/tree/garden-art";
import type { Point } from "./canopy-model";

/** `narrow` below 1 draws a slim, still-folded bud instead of an open blade. */
type Leaf = { base: Point; direction: Point; size: number; color: string; seed: string; narrow?: number };

function along(p: Point, axis: Point, distance: number): Point {
  return { x: p.x + distance * axis.x, y: p.y + distance * axis.y, z: p.z + distance * axis.z };
}

function unit(p: Point) {
  const length = Math.hypot(p.x, p.y, p.z);
  return length > 1e-6 ? { x: p.x / length, y: p.y / length, z: p.z / length } : { x: 0, y: -1, z: 0 };
}

function cross(a: Point, b: Point) {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}

/** Shade a six-digit palette color, retaining its hue even on the underside. */
function tint(color: string, gain: number, light = 0) {
  const rgb = parseInt(color.slice(1), 16);
  const channel = (shift: number) => Math.round(((rgb >> shift) & 255) * gain + light);
  return `rgb(${channel(16)},${channel(8)},${channel(0)})`;
}

export function drawCanopyLeaf(
  ctx: CanvasRenderingContext2D,
  { base, direction, size, color, seed, narrow = 1 }: Leaf,
  project: (p: Point) => Point,
) {
  // The petiole follows the twig. The blade turns up towards daylight and
  // rolls slightly about its midrib, independently of the viewer's angle.
  const random = seeded(seed);
  const twig = unit(direction);
  const root = along(base, twig, size * (0.25 + random() * 0.12));
  // A woody twig can point down while the blade still reaches towards light.
  const spine = unit({
    x: twig.x + (random() - 0.5) * 0.46,
    y: twig.y * 0.35 - 0.3,
    z: twig.z + (random() - 0.5) * 0.46,
  });
  const horizontal =
    Math.hypot(spine.x, spine.z) < 0.01 ? { x: 1, y: 0, z: 0 } : unit({ x: spine.z, y: 0, z: -spine.x });
  const across = unit(along(horizontal, cross(horizontal, spine), (random() - 0.5) * 0.68));
  const normal = cross(across, spine);
  const length = size * (1.7 + random() * 0.38);
  const width = length * (0.235 + random() * 0.065) * narrow;
  const curve = length * (random() - 0.5) * 0.16;
  const arch = length * (0.08 + random() * 0.1);
  const twist = (random() - 0.5) * 0.48;

  // t runs from the stalk to the tip, s from one margin to the other.
  const surface = (t: number, s: number) => {
    const bow = 4 * t * (1 - t);
    // A finely toothed margin: each tooth leans towards the tip.
    const tooth = Math.abs(s) > 0.99 ? 1 - 0.07 * ((t * 13) % 1) : 1;
    const span = width * (1 - t) * (2.1 * Math.sqrt(t) + 0.7 * t) * tooth;
    const ridge = along(along(root, spine, t * length), across, bow * curve + s * span);
    return project(along(ridge, normal, arch * bow + span * (s * twist * (t - 0.5) - 0.22 * s * s)));
  };

  const stem = project(base);
  const midrib = Array.from({ length: 17 }, (_, i) => surface(i / 16, 0));
  // Project the world vertical to recover the camera scale
  // without enlarging or shrinking the veins when the tree turns.
  const vertical = project({ ...base, y: base.y + size });
  const scale = Math.hypot(vertical.x - stem.x, vertical.y - stem.y) / 14;
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = tint(color, 0.54, 32);
  ctx.lineWidth = 1.25 * scale;
  ctx.beginPath();
  ctx.moveTo(stem.x, stem.y);
  ctx.lineTo(midrib[0].x, midrib[0].y);
  ctx.stroke();

  const halves = [-1, 1].map((side) => ({ side, edge: surface(0.45, side) }));
  halves.sort((a, b) => a.edge.z - b.edge.z);
  for (const { side, edge } of halves) {
    const center = surface(0.45, 0);
    const light = 0.8 - 0.15 * normal.y + 0.12 * side * across.y;
    const gradient = ctx.createLinearGradient(center.x, center.y, edge.x, edge.y);
    gradient.addColorStop(0, tint(color, light * 0.84));
    gradient.addColorStop(0.46, tint(color, light, 12));
    gradient.addColorStop(1, tint(color, light * 0.68));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    for (const p of midrib) ctx.lineTo(p.x, p.y);
    for (let i = 15; i >= 0; i--) {
      const p = surface(i / 16, side);
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.fill();

    // Keep lateral veins on their half of the folded blade.
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const t = 0.1 + i * 0.14 + side * 0.018;
      const start = surface(t, 0);
      const bend = surface(t + 0.05, side * 0.63);
      const end = surface(t + 0.19, side * 0.88);
      ctx.moveTo(start.x, start.y);
      ctx.quadraticCurveTo(bend.x, bend.y, end.x, end.y);
    }
    ctx.lineWidth = 0.48 * scale;
    ctx.strokeStyle = "#e3fbc052";
    ctx.stroke();
    ctx.restore();
  }

  ctx.strokeStyle = "#e7ffc790";
  ctx.lineWidth = 0.75 * scale;
  ctx.beginPath();
  for (const p of midrib.slice(0, -1)) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.restore();
  return midrib[7];
}
