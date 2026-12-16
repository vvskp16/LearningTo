import type { Piece, Point } from "./canopy-model";

type Vertex = { position: Point; light: number; tone: number; rim: number };
export type BarkFace = readonly [Vertex, Vertex, Vertex, Vertex];

const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Point, b: Point): Point => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
function unit(p: Point): Point {
  const length = Math.hypot(p.x, p.y, p.z) || 1;
  return { x: p.x / length, y: p.y / length, z: p.z / length };
}
const lightDirection = unit({ x: -0.48, y: -0.8, z: 0.35 });
/** A cool light from the other side: a rim of teal along the edge of the wood that turns away from the warm light. */
const rimDirection = unit({ x: 0.85, y: -0.25, z: -0.45 });

/** Repeatable noise in [0, 1) for a pair of integers. */
function hash(a: number, b: number) {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * A connected tube with fissured bark. Carry the same cross-section frame down
 * the curve so fissures continue through bends and taper with the wood.
 * `tone` runs from 0 (a weathered plate) to 1 (the bottom of a fissure).
 */
export function barkFaces(limb: Extract<Piece, { kind: "branch" }>): BarkFace[] {
  const { rings, sides } = limb;
  const thick = rings.reduce((most, ring) => Math.max(most, ring.radius), 0);
  // Thin twigs stay smooth; old wood is deeply furrowed.
  const furrow = Math.min(1, Math.max(0, (thick - 2) / 10));
  const seed = Math.round(rings[0].center.x * 13 + rings[0].center.z * 7 + sides);
  let across = { x: 0, y: 0, z: 1 };
  const contours = rings.map(({ center, radius }, index) => {
    const next = rings[Math.min(index + 1, rings.length - 1)].center;
    const previous = rings[Math.max(index - 1, 0)].center;
    const tangent = unit({ x: next.x - previous.x, y: next.y - previous.y, z: next.z - previous.z });
    const vertical = unit(cross(tangent, across));
    across = unit(cross(vertical, tangent));
    return Array.from({ length: sides }, (_, side) => {
      const angle = (side * 2 * Math.PI) / sides;
      const a = Math.cos(angle);
      const b = Math.sin(angle);
      const normal = {
        x: a * across.x + b * vertical.x,
        y: a * across.y + b * vertical.y,
        z: a * across.z + b * vertical.z,
      };
      // Each fissure follows one line down the wood, fading out and back in
      // along its length so the broad plates between fissures join into a net.
      const pace = 0.06 + hash(seed + side, 2) * 0.12;
      const fade = Math.min(1, Math.max(0, Math.sin(index * pace + hash(seed + side, 1) * 6.3) * 1.8 + 0.2));
      // Uneven spacing: some fissures sit side by side, others leave wide plates.
      const groove = hash(seed + side, 3) < 0.3 + 0.25 * Math.sin(side * 0.9 + seed) ** 2 ? fade : 0;
      const ridge = 0.006 * Math.sin(7 * angle + index * 0.06) - furrow * 0.015 * groove;
      const r = radius * (1 + ridge);
      // Wood is a little shaded where a limb leaves its parent.
      const collar = Math.min(1, 0.86 + index * 0.035);
      const weather = Math.sin(index * 0.13 + side * 2.1) * Math.sin(index * 0.041 + side) * 0.015;
      return {
        position: { x: center.x + r * normal.x, y: center.y + r * normal.y, z: center.z + r * normal.z },
        light: (0.55 + 0.54 * Math.max(0, dot(normal, lightDirection)) + weather) * collar,
        tone: furrow * groove,
        rim: Math.max(0, dot(normal, rimDirection)) ** 3,
      };
    });
  });
  return contours.slice(1).flatMap((ring, index) =>
    ring.map((vertex, side): BarkFace => {
      const other = (side + 1) % sides;
      return [contours[index][side], contours[index][other], ring[other], vertex];
    }),
  );
}
