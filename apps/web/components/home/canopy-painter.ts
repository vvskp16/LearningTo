import { drawCanopyLeaf } from "./canopy-leaf";
import { barkFaces } from "./canopy-wood";
import { buildCanopy, camera, type Growth, type Piece, type Point } from "./canopy-model";
import type { TreeStyle } from "./TreeSettings";

// Cache the shaded botanical details once per palette, outside the frame loop.
/** Mix two #rrggbb colours; t = 0 gives a, 1 gives b. */
function mix(a: string, b: string, t: number) {
  const x = parseInt(a.slice(1), 16);
  const y = parseInt(b.slice(1), 16);
  const channel = (shift: number) => Math.round(((x >> shift) & 255) * (1 - t) + ((y >> shift) & 255) * t);
  return `rgb(${channel(16)},${channel(8)},${channel(0)})`;
}

function blossom(ctx: CanvasRenderingContext2D, color: string) {
  // Five cupped petals, each rounded with a shallow notch, deeper in colour at the base
  // and paler towards the rim, with a faint shadow where it tucks under its neighbour.
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate((i * 2 * Math.PI) / 5 + 0.2);
    const g = ctx.createLinearGradient(0, -4, 0, -46);
    g.addColorStop(0, mix(color, "#9c3f4c", 0.45));
    g.addColorStop(0.35, color);
    g.addColorStop(1, mix(color, "#fffaf2", 0.7));
    ctx.shadowColor = "rgba(60, 20, 30, 0.28)";
    ctx.shadowBlur = 4;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.bezierCurveTo(-22, -10, -24, -40, -8, -45);
    ctx.quadraticCurveTo(0, -40, 0, -41);
    ctx.quadraticCurveTo(0, -40, 8, -45);
    ctx.bezierCurveTo(24, -40, 22, -10, 0, -3);
    ctx.fill();
    ctx.shadowColor = "transparent";
    // Fine veins fanning out from the base.
    ctx.strokeStyle = mix(color, "#8a3346", 0.35).replace("rgb", "rgba").replace(")", ",0.35)");
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (const lean of [-9, -4, 0, 4, 9]) {
      ctx.moveTo(0, -6);
      ctx.quadraticCurveTo(lean * 0.6, -22, lean, -36);
    }
    ctx.stroke();
    ctx.restore();
  }
  // Stamens: pale filaments with golden anthers around a green-yellow centre.
  ctx.fillStyle = "#b7c35d";
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, 7);
  ctx.fill();
  for (let i = 0; i < 14; i++) {
    const angle = (i * 2 * Math.PI) / 14;
    const reach = 11 + (i % 3) * 2.5;
    const x = Math.sin(angle) * reach;
    const y = -Math.cos(angle) * reach;
    ctx.strokeStyle = "#f4ead0";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(Math.sin(angle) * 4, -Math.cos(angle) * 4);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = i % 2 ? "#f0b52e" : "#e09a1f";
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, 7);
    ctx.fill();
  }
}

function apple(ctx: CanvasRenderingContext2D, color: string) {
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(0, -27);
    ctx.bezierCurveTo(-12, -36, -48, -36, -44, -2);
    ctx.bezierCurveTo(-41, 30, -18, 44, 0, 38);
    ctx.bezierCurveTo(18, 44, 41, 30, 44, -2);
    ctx.bezierCurveTo(48, -36, 12, -36, 0, -27);
  };
  // A blush over a pale ground colour, lit from the upper left.
  const body = ctx.createRadialGradient(-14, -16, 2, 0, 2, 50);
  body.addColorStop(0, mix(color, "#fff0c8", 0.55));
  body.addColorStop(0.3, color);
  body.addColorStop(0.72, mix(color, "#3a1410", 0.35));
  body.addColorStop(1, mix(color, "#1e0b09", 0.7));
  ctx.fillStyle = body;
  outline();
  ctx.fill();
  ctx.save();
  outline();
  ctx.clip();
  // Pale ground colour shows on the shaded lower right.
  const ground = ctx.createLinearGradient(-30, -30, 34, 34);
  ground.addColorStop(0.55, "rgba(233, 210, 122, 0)");
  ground.addColorStop(1, "rgba(233, 210, 122, 0.4)");
  ctx.fillStyle = ground;
  ctx.fillRect(-50, -50, 100, 100);
  // Streaks follow the curve of the fruit from the stem to the base.
  ctx.strokeStyle = "rgba(255, 228, 170, 0.16)";
  ctx.lineWidth = 1.6;
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 2, -26);
    ctx.quadraticCurveTo(i * 12, 4, i * 4, 38);
    ctx.stroke();
  }
  // Lenticels: small pale dots in the skin.
  ctx.fillStyle = "rgba(255, 240, 200, 0.45)";
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996;
    const r = 8 + ((i * 37) % 30);
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r * 0.9 + 3, 0.9, 0, 7);
    ctx.fill();
  }
  ctx.restore();
  // The stem cavity and a soft highlight.
  const cavity = ctx.createRadialGradient(0, -26, 0, 0, -26, 11);
  cavity.addColorStop(0, "rgba(40, 18, 10, 0.55)");
  cavity.addColorStop(1, "rgba(40, 18, 10, 0)");
  ctx.fillStyle = cavity;
  ctx.beginPath();
  ctx.ellipse(0, -25, 12, 6, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
  ctx.beginPath();
  ctx.ellipse(-19, -14, 6, 9, -0.6, 0, 7);
  ctx.fill();
}

// Cache the shaded botanical details once per palette, outside the frame loop.
function sprite(kind: "fruit" | "flower", color: string) {
  const image = document.createElement("canvas");
  image.width = image.height = 112;
  const ctx = image.getContext("2d")!;
  ctx.translate(56, 56);
  if (kind === "flower") blossom(ctx, color);
  else apple(ctx, color);
  return image;
}

/** A slim, still-folded leaf bud on a short stem, pointing up, with a light rim so it shows on dark teal. */
function budSprite() {
  const image = document.createElement("canvas");
  image.width = 64;
  image.height = 72;
  const ctx = image.getContext("2d")!;
  ctx.translate(32, 0);
  ctx.strokeStyle = "#8a7a4a";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 70);
  ctx.quadraticCurveTo(-2, 62, 0, 52);
  ctx.stroke();
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.bezierCurveTo(15, 18, 15, 40, 0, 54);
    ctx.bezierCurveTo(-15, 40, -15, 18, 0, 4);
  };
  const body = ctx.createLinearGradient(-14, 0, 14, 0);
  body.addColorStop(0, "#a8cf6e");
  body.addColorStop(0.45, "#d6efa0");
  body.addColorStop(1, "#86b35a");
  ctx.fillStyle = body;
  shape();
  ctx.fill();
  ctx.strokeStyle = "#eef9cf";
  ctx.lineWidth = 2.4;
  shape();
  ctx.stroke();
  // The fold down the middle where the bud will open.
  ctx.strokeStyle = "#6f9a46";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(1, 10);
  ctx.quadraticCurveTo(4, 30, 1, 50);
  ctx.stroke();
  return image;
}

export function painter(canvas: HTMLCanvasElement, style: TreeStyle, growth: Growth) {
  const ctx = canvas.getContext("2d")!;
  const { pieces, anchors } = buildCanopy(style, growth);
  // Weathered plates fade towards grey; fissures are deep and slightly cool.
  const channels = (color: string) => [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16));
  const bark = channels(style.branch.color);
  const weathered = channels("#8c7f72");
  const fissure = channels("#2b201b");
  const TONES = 5;
  const shades = Array.from({ length: TONES }, (_, tone) => {
    const deep = tone / (TONES - 1);
    const base = bark.map((channel, i) => {
      const plate = channel * 0.72 + weathered[i] * 0.28;
      return plate * (1 - deep) + fissure[i] * deep;
    });
    return Array.from(
      { length: 96 },
      (_, index) =>
        "rgb(" + base.map((channel, i) => Math.min(255, Math.round((channel * index) / 75 + (i === 2 ? 5 : 2)))).join(",") + ")",
    );
  });
  // Compile shared vertices and immutable shading once. Faces keep direct
  // references to the projection slots, so the hot loop needs no map lookups.
  const positions: Point[] = [];
  const screen: Point[] = [];
  const wood: { a: Point; b: Point; c: Point; d: Point; color: string; depth: number }[] = [];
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
      const color = shades[Math.min(shades.length - 1, Math.round(tone * (shades.length - 1)))][Math.min(95, Math.round(light * 75))];
      wood.push({
        a: slot(a.position),
        b: slot(b.position),
        c: slot(c.position),
        d: slot(d.position),
        color,
        depth: 0,
      });
    }
  }
  const faces: ((typeof wood)[number] | (typeof markers)[number])[] = [];
  const byDepth = (a: { depth: number }, b: { depth: number }) => a.depth - b.depth;
  const art = {
    green: sprite("fruit", "#9bc657"),
    fruit: sprite("fruit", style.fruit.color),
    flower: sprite("flower", style.flower.color),
    bud: budSprite(),
  };
  const groundAt = pieces.find((piece) => piece.kind === "branch")!.rings[0].center;
  return (yaw: number, zoom: number) => {
    const project = camera(yaw, zoom);
    const scale = canvas.width / 690;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, 690, 556);
    ctx.lineJoin = "round";
    const labels = anchors.map(project);
    // A soft contact shadow where the roots meet the ground.
    const ground = project(groundAt);
    ctx.save();
    ctx.translate(ground.x, ground.y + 6 * zoom);
    ctx.scale(1, 0.2);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 130 * zoom);
    shadow.addColorStop(0, "rgba(2, 14, 16, 0.5)");
    shadow.addColorStop(0.55, "rgba(2, 14, 16, 0.2)");
    shadow.addColorStop(1, "rgba(2, 14, 16, 0)");
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.arc(0, 0, 130 * zoom, 0, 2 * Math.PI);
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
    faces.length = count;
    faces.sort(byDepth);
    for (const face of faces) {
      if ("color" in face) {
        const { a, b, c, d, color } = face;
        ctx.fillStyle = ctx.strokeStyle = color;
        ctx.lineWidth = 0.46;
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
      const { marker, base } = face;
      const size = marker.width * zoom;
      const center = marker.kind === "fruit" ? project(face.center) : base;
      if (marker.kind === "seed") {
        // A planted concept shows a small, pale bud that opens into a leaf with practice.
        // It always faces the viewer and never draws smaller than a readable size.
        const toward = project({
          x: marker.to.x + marker.direction.x,
          y: marker.to.y + marker.direction.y,
          z: marker.to.z + marker.direction.z,
        });
        const angle = Math.atan2(toward.y - base.y, toward.x - base.x) + Math.PI / 2;
        const height = Math.max(size * 1.9, 15);
        ctx.save();
        ctx.translate(base.x, base.y);
        ctx.rotate(angle);
        ctx.drawImage(art.bud, -height * 0.5, -height, height, height * 1.12);
        ctx.restore();
        const tip = { x: base.x + Math.sin(angle) * height * 0.55, y: base.y - Math.cos(angle) * height * 0.55 };
        tips.push({ id: marker.conceptId, x: tip.x, y: tip.y });
        continue;
      }
      if (marker.kind === "leaf") {
        const blade = drawCanopyLeaf(
          ctx,
          {
            base: marker.to,
            direction: marker.direction,
            size: marker.width,
            color: style.leaf.color,
            seed: marker.conceptId,
          },
          project,
        );
        tips.push({ id: marker.conceptId, x: blade.x, y: blade.y });
        continue;
      }
      tips.push({ id: marker.conceptId, x: center.x, y: center.y });
      if (marker.kind === "empty") {
        ctx.beginPath();
        ctx.ellipse(base.x, base.y, size * 0.66, size * 0.87, 0.55, 0, 2 * Math.PI);
        ctx.fillStyle = "#15353b";
        ctx.strokeStyle = "#93bec3";
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.stroke();
        continue;
      }
      if (marker.kind === "fruit") {
        ctx.lineWidth = Math.max(1, size * 0.12);
        ctx.strokeStyle = "#877447";
        ctx.beginPath();
        ctx.moveTo(base.x, base.y);
        ctx.quadraticCurveTo(base.x - size * 0.22, (base.y + center.y) / 2, center.x, center.y - size * 0.46);
        ctx.stroke();
      }
      const sprite = marker.stage === "green-fruit" ? art.green : art[marker.kind];
      const span = size * 1.4;
      ctx.drawImage(sprite, center.x - span, center.y - span, span * 2, span * 2);
    }
    return { labels, tips };
  };
}
