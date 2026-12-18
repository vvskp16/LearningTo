/**
 * A koi seen from above, drawn in its own frame: head at +x, tail at -x, about 26 units long. The body bends in a
 * travelling wave that grows toward the tail, the way a real fish swims, so the outline is rebuilt each frame from
 * the wave phase rather than wagging a fixed shape.
 */

/** Points along the body, from the nose (0) to the root of the tail (1), and the half width at each. */
const S = [0, 0.06, 0.16, 0.3, 0.45, 0.6, 0.74, 0.86, 0.95, 1];
const W = [0.9, 2.5, 3.6, 4, 3.75, 3.1, 2.2, 1.4, 0.95, 0.8];
const LEN = 26;
/** How far the tail end swings, in body units. */
const AMP = 2.3;

export interface KoiColours {
  body: string;
  /** Patches as [position along the body 0..1, sideways offset, length, width, colour]. */
  spots: [number, number, number, number, string][];
  fin: string;
}

/**
 * One quiet colour family for every fish: a soft apricot, a shade lighter or darker each, with a pale line down
 * the back. Colour on this scene means something (a plant's stage, a ripe apple, what a plant needs), so the
 * fish stay in one tone and never compete for the eye.
 */
const BACK = "#f8d3a2";
export const KOI: KoiColours[] = ["#e9a463", "#e39a58", "#eeae70", "#e6a05f", "#f0b479", "#e29656"].map((body) => ({
  body,
  fin: "#f4c592",
  spots: [[0.38, 0, 8.5, 1.3, BACK]],
}));

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Where the centre line is at s, for a wave phase. */
function spine(s: number, phase: number): [number, number] {
  return [LEN / 2 - LEN * s, AMP * s * s * Math.sin(phase - 4.4 * s)];
}

/** A closed smooth path through points (Catmull-Rom as cubic curves). */
function smoothClosed(p: [number, number][]): string {
  const n = p.length;
  let d = `M${r1(p[0][0])},${r1(p[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = p[(i - 1 + n) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += `C${r1(c1x)},${r1(c1y)} ${r1(c2x)},${r1(c2y)} ${r1(p2[0])},${r1(p2[1])}`;
  }
  return d + "Z";
}

export interface KoiPose {
  body: string;
  /** Where the tail fin joins and the angle it points, in degrees. */
  tail: [number, number, number];
  /** Pectoral fins: where each joins, for the left and right side. */
  fins: [[number, number], [number, number]];
  eyes: [[number, number], [number, number]];
  /** Each patch: centre and angle. */
  spots: [number, number, number][];
}

/** The koi's outline and where its parts sit for one wave phase. */
export function koiPose(c: KoiColours, phase: number): KoiPose {
  const L: [number, number][] = [];
  const R: [number, number][] = [];
  const at = S.map((s) => spine(s, phase));
  S.forEach((s, i) => {
    const [x, y] = at[i];
    // The normal to the centre line; the line runs toward -x so its slope is small and this stays close to up.
    const j = Math.min(S.length - 1, i + 1), k = Math.max(0, i - 1);
    const tx = at[j][0] - at[k][0], ty = at[j][1] - at[k][1];
    const l = Math.hypot(tx, ty) || 1;
    const nx = -ty / l, ny = tx / l;
    L.push([x - nx * W[i], y - ny * W[i]]);
    R.push([x + nx * W[i], y + ny * W[i]]);
  });
  const body = smoothClosed([...L, ...R.reverse()]);
  const end = at[at.length - 1], pre = at[at.length - 3];
  const tailDeg = (Math.atan2(end[1] - pre[1], end[0] - pre[0]) * 180) / Math.PI;
  const f = spine(0.2, phase);
  const e = spine(0.07, phase);
  const spots = c.spots.map(([s, off, , , ]) => {
    const [x, y] = spine(s, phase);
    const [x2, y2] = spine(Math.min(1, s + 0.05), phase);
    return [x, y + off, (Math.atan2(y2 - y, x2 - x) * 180) / Math.PI + 180] as [number, number, number];
  });
  return {
    body,
    tail: [end[0], end[1], tailDeg],
    fins: [[f[0], f[1] - 3.4], [f[0], f[1] + 3.4]],
    eyes: [[e[0] + 0.5, e[1] - 1.9], [e[0] + 0.5, e[1] + 1.9]],
    spots,
  };
}

/** The tail fin, pointing along +x from where it joins; drawn at the end of the body and turned to match. */
export const KOI_TAIL = "M0,0 C2.5,-1.6 6,-5 8.6,-6.4 C8.2,-3.4 7.2,-1.4 6.2,0 C7.2,1.4 8.2,3.4 8.6,6.4 C6,5 2.5,1.6 0,0Z";
/** A pectoral fin on the left side; the right one is the same shape mirrored. */
export const KOI_FIN = "M0,0 C-1.4,-1.2 -3.6,-3.2 -5,-3.8 C-4.6,-2 -2.6,-0.6 0,0Z";
