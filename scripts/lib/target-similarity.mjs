// How closely a screenshot matches a target design image, as a score from 0 to 100.
//
// Pure functions on RGBA pixels, no dependencies, so the score can be tested with plain `node --test`.
// scripts/ui-target-check.mjs decodes the images with Playwright and calls `targetSimilarity`.
//
// Both images are cropped to the same aspect (centred across, kept from the top), shrunk to 192x108,
// and compared three ways:
//   - layout (40%): structural similarity (SSIM) of the brightness at 48x27 and 32x18. Coarse on purpose:
//     it rewards the same shapes in the same places and ignores fine texture, so a vector build of a
//     painted target is not punished for being cleaner, but a different composition is.
//   - palette (30%): overlap of the two colour histograms (64 bins).
//   - colour placement (30%): mean colour of a 12x6 grid of regions, compared region by region.
//
// Calibration against the founder's minimum tree target (design/reference/tree/minimum-target.webp):
//   the target blurred or flattened to 16 colours   95-99
//   the target shifted by 24 px or zoomed by 3%    89-93
//   the target zoomed by 10%                         70
//   the target mirrored                              63
//   the approved static mockup (tree-look/index.png)  71
//   the best /tree build from PR #13 (2026-12-17)    68   (reviewers said 60-65% by eye)
//   production /tree on 2026-12-17                   57
//   an unrelated screen                            7-10
// So 80 or more means the same composition and colours; below about 72 means a different layout.

export const SIZE = { width: 192, height: 108 };
const WEIGHTS = { layout: 0.4, palette: 0.3, placement: 0.3 };

/**
 * @param {{width:number,height:number,data:Uint8ClampedArray|Uint8Array}} target RGBA pixels
 * @param {{width:number,height:number,data:Uint8ClampedArray|Uint8Array}} shot RGBA pixels
 * @returns {{score:number, layout:number, palette:number, placement:number}} parts in 0..1, score in 0..100
 */
export function targetSimilarity(target, shot) {
  const a = normalise(target);
  const b = normalise(shot);
  const ga = grey(a);
  const gb = grey(b);
  const layout = (Math.max(0, ssim(shrink(ga, 4), shrink(gb, 4))) + Math.max(0, ssim(shrink(ga, 6), shrink(gb, 6)))) / 2;
  const palette = histogramOverlap(a, b);
  const placement = regionColours(a, b, 12, 6);
  const score = 100 * (WEIGHTS.layout * layout + WEIGHTS.palette * palette + WEIGHTS.placement * placement);
  return { score: Math.round(score * 10) / 10, layout, palette, placement };
}

/** Crop to SIZE's aspect (centred across, from the top) and box-average down to SIZE. Returns RGB floats. */
export function normalise({ width, height, data }) {
  const { width: W, height: H } = SIZE;
  let cw = width;
  let ch = height;
  let x0 = 0;
  if (width / height > W / H) {
    cw = Math.floor(height * (W / H));
    x0 = Math.floor((width - cw) / 2);
  } else {
    ch = Math.floor(width / (W / H));
  }
  const out = new Float64Array(W * H * 3);
  for (let y = 0; y < H; y++) {
    const sy0 = (y * ch) / H;
    const sy1 = ((y + 1) * ch) / H;
    for (let x = 0; x < W; x++) {
      const sx0 = x0 + (x * cw) / W;
      const sx1 = x0 + ((x + 1) * cw) / W;
      let r = 0, g = 0, bl = 0, wsum = 0;
      for (let py = Math.floor(sy0); py < Math.ceil(sy1); py++) {
        const wy = Math.min(py + 1, sy1) - Math.max(py, sy0);
        for (let px = Math.floor(sx0); px < Math.ceil(sx1); px++) {
          const w = wy * (Math.min(px + 1, sx1) - Math.max(px, sx0));
          const i = (py * width + px) * 4;
          r += data[i] * w;
          g += data[i + 1] * w;
          bl += data[i + 2] * w;
          wsum += w;
        }
      }
      const o = (y * W + x) * 3;
      out[o] = r / wsum;
      out[o + 1] = g / wsum;
      out[o + 2] = bl / wsum;
    }
  }
  return out;
}

function grey(rgb) {
  const { width: W, height: H } = SIZE;
  const g = new Float64Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = 0.299 * rgb[i * 3] + 0.587 * rgb[i * 3 + 1] + 0.114 * rgb[i * 3 + 2];
  return { w: W, h: H, v: g };
}

function shrink({ w, h, v }, f) {
  const nw = Math.floor(w / f);
  const nh = Math.floor(h / f);
  const out = new Float64Array(nw * nh);
  for (let y = 0; y < nh; y++)
    for (let x = 0; x < nw; x++) {
      let s = 0;
      for (let dy = 0; dy < f; dy++) for (let dx = 0; dx < f; dx++) s += v[(y * f + dy) * w + x * f + dx];
      out[y * nw + x] = s / (f * f);
    }
  return { w: nw, h: nh, v: out };
}

// Mean over a (2r+1) square window, edges clamped.
function boxBlur({ w, h, v }, r) {
  const out = new Float64Array(w * h);
  const k = (2 * r + 1) ** 2;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const yy = Math.min(h - 1, Math.max(0, y + dy));
          const xx = Math.min(w - 1, Math.max(0, x + dx));
          s += v[yy * w + xx];
        }
      out[y * w + x] = s / k;
    }
  return { w, h, v: out };
}

function ssim(x, y, r = 1) {
  const C1 = (0.01 * 255) ** 2;
  const C2 = (0.03 * 255) ** 2;
  const map = (f) => ({ w: x.w, h: x.h, v: x.v.map((_, i) => f(i)) });
  const mx = boxBlur(x, r).v;
  const my = boxBlur(y, r).v;
  const xx = boxBlur(map((i) => x.v[i] * x.v[i]), r).v;
  const yy = boxBlur(map((i) => y.v[i] * y.v[i]), r).v;
  const xy = boxBlur(map((i) => x.v[i] * y.v[i]), r).v;
  let sum = 0;
  for (let i = 0; i < mx.length; i++) {
    const sx = xx[i] - mx[i] * mx[i];
    const sy = yy[i] - my[i] * my[i];
    const sxy = xy[i] - mx[i] * my[i];
    sum += ((2 * mx[i] * my[i] + C1) * (2 * sxy + C2)) / ((mx[i] ** 2 + my[i] ** 2 + C1) * (sx + sy + C2));
  }
  return sum / mx.length;
}

function histogramOverlap(a, b) {
  const hist = (rgb) => {
    const h = new Float64Array(64);
    const n = rgb.length / 3;
    for (let i = 0; i < n; i++) {
      const q = (c) => Math.min(3, Math.floor(rgb[i * 3 + c] / 64));
      h[q(0) * 16 + q(1) * 4 + q(2)] += 1 / n;
    }
    return h;
  };
  const ha = hist(a);
  const hb = hist(b);
  let s = 0;
  for (let i = 0; i < 64; i++) s += Math.min(ha[i], hb[i]);
  return s;
}

function regionColours(a, b, gx, gy) {
  const { width: W, height: H } = SIZE;
  const cw = W / gx;
  const ch = H / gy;
  let total = 0;
  for (let ry = 0; ry < gy; ry++)
    for (let rx = 0; rx < gx; rx++) {
      const ma = [0, 0, 0];
      const mb = [0, 0, 0];
      for (let y = ry * ch; y < (ry + 1) * ch; y++)
        for (let x = rx * cw; x < (rx + 1) * cw; x++)
          for (let c = 0; c < 3; c++) {
            ma[c] += a[(y * W + x) * 3 + c];
            mb[c] += b[(y * W + x) * 3 + c];
          }
      const d = Math.sqrt(ma.reduce((s, v, c) => s + ((v - mb[c]) / (cw * ch)) ** 2, 0)) / (255 * Math.sqrt(3));
      total += 1 - Math.min(1, d * 2.5);
    }
  return total / (gx * gy);
}
