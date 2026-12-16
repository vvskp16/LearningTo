import { barkFaces } from "./canopy-wood";
import { buildCanopy, camera, type Growth, type Leaf, type Piece, type Point } from "./canopy-model";
import type { TreeStyle } from "./TreeSettings";

/** What the lit path leads to: a concept's tip, or (with no concept) the branch's name. */
export type Lit = { branch: number; concept?: string } | null;

/** Leaf tints: mint, deep green and teal, translucent, as in the approved tree-look mockup. */
const LEAF_TINTS: readonly (readonly [string, string])[] = [
  ["#3f6b58", "#244a3d"],
  ["#37604f", "#1f4136"],
  ["#3a6568", "#223f48"],
];
const LEAF_W = 28;
const LEAF_H = 16;

/** One leaf drawing per tint, made once at twice the size, so drawing hundreds of leaves is a cheap image copy. */
function leafSprites(): CanvasImageSource[] {
  return LEAF_TINTS.map(([light, dark]) => {
    const sprite = document.createElement("canvas");
    sprite.width = LEAF_W * 3;
    sprite.height = LEAF_H * 3;
    const g = sprite.getContext("2d")!;
    g.scale(3, 3);
    const fill = g.createLinearGradient(0, 0, LEAF_W, LEAF_H);
    fill.addColorStop(0, light);
    fill.addColorStop(1, dark);
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(0.5, LEAF_H / 2);
    g.bezierCurveTo(7, 0.5, 19, 0.5, LEAF_W - 0.5, LEAF_H / 2);
    g.bezierCurveTo(19, LEAF_H - 0.5, 7, LEAF_H - 0.5, 0.5, LEAF_H / 2);
    g.fill();
    g.strokeStyle = "rgba(150,190,170,.3)";
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(1.5, LEAF_H / 2);
    g.lineTo(LEAF_W - 4, LEAF_H / 2);
    g.stroke();
    return sprite;
  });
}

export function painter(canvas: HTMLCanvasElement, style: TreeStyle, growth: Growth) {
  const ctx = canvas.getContext("2d")!;
  const { pieces, anchors, anchorDirs, anchorTracks, foliage, paths, branchPaths } = buildCanopy(style, growth);
  const sprites = leafSprites();
  // Wood runs from a dark, cool base to a warm highlight. Weathered plates fade towards grey; fissures are deep.
  const channels = (color: string) => [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16));
  const bark = channels(style.branch.color);
  const weathered = channels("#8c7f72");
  const fissure = channels("#4a3226");
  const rimTint = [104, 188, 194];
  const TONES = 5;
  const RIMS = 9;
  const plates = Array.from({ length: TONES }, (_, tone) => {
    const deep = tone / (TONES - 1);
    return bark.map((channel, i) => {
      const plate = channel * 0.72 + weathered[i] * 0.28;
      return plate * (1 - deep) + fissure[i] * deep;
    });
  });
  const shades = new Map<number, string>();
  const shade = (tone: number, light: number, rim: number) => {
    const key = (tone * 96 + light) * RIMS + rim;
    let color = shades.get(key);
    if (!color) {
      const l = light / 75;
      const mix = (rim / (RIMS - 1)) * 0.34;
      // Highlights drift warm; shadows stay a little cool.
      const warm = Math.max(0, l - 0.8) * 80;
      color =
        "rgb(" +
        plates[tone]
          .map((channel, i) => {
            const lit = channel * l * 1.3 + (i === 0 ? warm : i === 1 ? warm * 0.55 : i === 2 ? -warm * 0.2 + 6 : 0) + (i === 2 ? 4 : 2);
            return Math.max(0, Math.min(255, Math.round(lit * (1 - mix) + rimTint[i] * l * mix)));
          })
          .join(",") +
        ")";
      shades.set(key, color);
    }
    return color;
  };
  // Compile shared vertices and immutable shading once. Faces keep direct
  // references to the projection slots, so the hot loop needs no map lookups.
  const positions: Point[] = [];
  const screen: Point[] = [];
  type Wood = { a: Point; b: Point; c: Point; d: Point; color: string; depth: number };
  type Foliage = { leaf: Leaf; depth: number; x: number; y: number; angle: number; length: number };
  const wood: Wood[] = [];
  const markers: { marker: Exclude<Piece, { kind: "branch" }>; base: Point; center: Point; depth: number }[] = [];
  for (const piece of pieces) {
    if (piece.kind !== "branch") {
      const center = piece.kind === "fruit" ? { ...piece.to, y: piece.to.y + piece.width * 1.18 } : piece.to;
      markers.push({ marker: piece, base: piece.to, center, depth: 0 });
      continue;
    }
    const slots = new Map<Point, Point>();
    function slot(position: Point) {
      let point = slots.get(position);
      if (!point) {
        point = { x: 0, y: 0, z: 0 };
        slots.set(position, point);
        positions.push(position);
        screen.push(point);
      }
      return point;
    }
    for (const [a, b, c, d] of barkFaces(piece)) {
      const light = (a.light + b.light + c.light + d.light) / 4;
      const tone = (a.tone + b.tone + c.tone + d.tone) / 4;
      const rim = (a.rim + b.rim + c.rim + d.rim) / 4;
      const color = shade(
        Math.min(TONES - 1, Math.round(tone * 0.12 * (TONES - 1))),
        Math.min(95, Math.round(light * 75)),
        Math.min(RIMS - 1, Math.round(rim * (RIMS - 1))),
      );
      wood.push({ a: slot(a.position), b: slot(b.position), c: slot(c.position), d: slot(d.position), color, depth: 0 });
    }
  }
  const leaves: Foliage[] = foliage.map((leaf) => ({ leaf, depth: 0, x: 0, y: 0, angle: 0, length: 0 }));
  const faces: (Wood | (typeof markers)[number] | Foliage)[] = [];
  const byDepth = (a: { depth: number }, b: { depth: number }) => a.depth - b.depth;
  const groundAt = pieces.find((piece) => piece.kind === "branch")!.rings[0].center;

  // Framing: for each turn of the tree, how wide the wood spreads and where its middle is. The view scales and
  // shifts to fill the scene's width whichever branch is in front, so the opening view is never narrow or lopsided.
  const STEPS = 48;
  const framing = Array.from({ length: STEPS }, (_, k) => {
    const look = camera((k / STEPS) * Math.PI * 2, 1);
    let lo = Infinity,
      hi = -Infinity;
    for (const p of positions) {
      const x = look(p).x;
      if (x < lo) lo = x;
      if (x > hi) hi = x;
    }
    // Leaves reach a little past the wood.
    const width = hi - lo + 56;
    // The trunk stays in the middle; the view fits whichever side reaches further.
    const half = Math.max(345 - lo, hi - 345) + 30;
    return { scale: Math.min(1.25, Math.max(0.85, 335 / half)), middle: 0 };
  });
  const frame = (yaw: number) => {
    const at = (((yaw / (Math.PI * 2)) % 1) + 1) % 1 * STEPS;
    const i = Math.floor(at) % STEPS;
    const j = (i + 1) % STEPS;
    const t = at - Math.floor(at);
    const a = framing[i],
      b = framing[j];
    return { scale: a.scale + (b.scale - a.scale) * t, middle: a.middle + (b.middle - a.middle) * t };
  };

  function litPath(project: (p: Point) => Point, lit: Exclude<Lit, null>, scale: number, zoom: number) {
    const path = (lit.concept && paths.get(lit.concept)) || branchPaths[lit.branch];
    if (!path || path.length < 2) return [];
    const points = path.map(project);
    const first = points[0];
    const last = points[points.length - 1];
    const gradient = ctx.createLinearGradient(first.x, first.y, last.x, last.y);
    gradient.addColorStop(0, "#ffcf8a");
    gradient.addColorStop(0.5, "#c9f6d0");
    gradient.addColorStop(1, "#7ff5ee");
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    for (const p of points.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.save();
    // Static glow: a soft wide stroke, warm at the trunk base fading to cyan, then a thin bright core.
    ctx.shadowColor = "rgba(110, 240, 225, 0.8)";
    ctx.shadowBlur = 14 * scale;
    ctx.strokeStyle = gradient;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 7 * zoom;
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = gradient;
    ctx.shadowColor = "rgba(150, 245, 230, 0.7)";
    ctx.shadowBlur = 4 * scale;
    ctx.lineWidth = 2.4 * zoom;
    ctx.stroke();
    ctx.restore();
    return points;
  }

  return (yaw: number, zoom: number, lit: Lit = null) => {
    const view = camera(yaw, zoom);
    const { scale: fit, middle } = frame(yaw);
    const project = (p: Point) => {
      const q = view(p);
      return { x: 345 + fit * (q.x - 345 - zoom * middle * 0.9), y: q.y, z: q.z };
    };
    const scale = canvas.width / 690;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, 690, 556);
    ctx.lineJoin = "round";
    const labels = anchors.map(project);
    const heading = anchorDirs.map((p, i) => {
      const to = project(p);
      return Math.atan2(to.y - labels[i].y, to.x - labels[i].x);
    });
    // A soft contact shadow where the roots meet the ground.
    const ground = project(groundAt);
    ctx.save();
    ctx.translate(ground.x, ground.y + 6 * zoom);
    ctx.scale(1, 0.2);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 170 * zoom);
    shadow.addColorStop(0, "rgba(2, 14, 16, 0.6)");
    shadow.addColorStop(0.55, "rgba(2, 14, 16, 0.25)");
    shadow.addColorStop(1, "rgba(2, 14, 16, 0)");
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.arc(0, 0, 170 * zoom, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
    const tips: { id: string; x: number; y: number }[] = [];
    for (let i = 0; i < positions.length; i++) {
      const point = project(positions[i]);
      screen[i].x = point.x;
      screen[i].y = point.y;
      screen[i].z = point.z;
    }
    // Refill in source order to preserve stable sorting at equal depths.
    let count = 0;
    for (const face of wood) {
      const { a, b, c, d } = face;
      if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) <= 0) continue;
      face.depth = (a.z + b.z + c.z + d.z) / 4;
      faces[count++] = face;
    }
    for (const face of markers) {
      face.base = project(face.marker.to);
      face.depth = face.base.z + 1.4;
      faces[count++] = face;
    }
    for (const item of leaves) {
      const { leaf } = item;
      const at = project(leaf.at);
      const end = project({ x: leaf.at.x + leaf.dir.x * leaf.size, y: leaf.at.y + leaf.dir.y * leaf.size, z: leaf.at.z + leaf.dir.z * leaf.size });
      item.x = at.x;
      item.y = at.y;
      item.angle = Math.atan2(end.y - at.y, end.x - at.x);
      item.length = Math.max(leaf.size * zoom * 0.42, Math.hypot(end.x - at.x, end.y - at.y));
      item.depth = -1e6 + at.z;
      faces[count++] = item;
    }
    faces.length = count;
    faces.sort(byDepth);
    let drawingLeaves = false;
    for (const face of faces) {
      if ("color" in face) {
        if (drawingLeaves) {
          ctx.globalAlpha = 1;
          ctx.setTransform(scale, 0, 0, scale, 0, 0);
          drawingLeaves = false;
        }
        const { a, b, c, d, color } = face;
        ctx.fillStyle = ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.1, 1.4 / scale);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineTo(c.x, c.y);
        ctx.lineTo(d.x, d.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        continue;
      }
      if ("leaf" in face) {
        const { leaf, x, y, angle, length } = face;
        const cos = Math.cos(angle),
          sin = Math.sin(angle);
        const along = length / LEAF_W;
        const across = (leaf.size * zoom * 0.92) / LEAF_W;
        ctx.setTransform(scale * cos * along, scale * sin * along, -scale * sin * across, scale * cos * across, scale * x, scale * y);
        // Leaves at the back of the crown sit dimmer, as the far boughs do in the mockup.
        drawingLeaves = true;
        ctx.globalAlpha = 1;
        ctx.drawImage(sprites[leaf.tint], 0, -LEAF_H / 2, LEAF_W, LEAF_H);
        continue;
      }
      if (drawingLeaves) {
        ctx.globalAlpha = 1;
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        drawingLeaves = false;
      }
      // The marker itself is the plant drawing on its button (BranchScene), so the canvas only
      // places it: at the twig's end, or under it for fruit that hangs.
      const { marker, base } = face;
      const at = marker.kind === "fruit" ? project(face.center) : base;
      tips.push({ id: marker.conceptId, x: at.x, y: at.y });
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const track = lit ? litPath(project, lit, scale, zoom) : [];
    const tracks = anchorTracks.map((line) => {
      const points = line.map(project);
      return points.map((p, i) => {
        const a = points[Math.max(0, i - 1)],
          b = points[Math.min(points.length - 1, i + 1)];
        return { x: p.x, y: p.y, angle: Math.atan2(b.y - a.y, b.x - a.x) };
      });
    });
    return { labels, tips, heading, tracks, track, ground };
  };
}
