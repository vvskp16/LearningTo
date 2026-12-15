import { drawCanopyLeaf } from "./canopy-leaf";
import { barkFaces } from "./canopy-wood";
import { buildCanopy, camera, type Growth, type Piece, type Point } from "./canopy-model";
import type { TreeStyle } from "./TreeSettings";

// Cache the shaded botanical details once per palette, outside the frame loop.
function sprite(kind: "fruit" | "flower", color: string) {
  const image = document.createElement("canvas");
  image.width = image.height = 112;
  const ctx = image.getContext("2d")!;
  ctx.translate(56, 56);
  if (kind === "flower") {
    const g = ctx.createLinearGradient(0, 0, 0, -46);
    g.addColorStop(0, "#bd645b");
    g.addColorStop(0.54, color);
    g.addColorStop(1, "#fffce3");
    for (let i = 0; i < 5; i++) {
      ctx.rotate((2 * Math.PI) / 5);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, -22, 17, 25, 0, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = "#ffb437";
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, 7);
    ctx.fill();
  } else {
    const g = ctx.createRadialGradient(-13, -19, 1, 0, 0, 46);
    g.addColorStop(0, "#fff4d8");
    g.addColorStop(0.28, color);
    g.addColorStop(0.57, color);
    g.addColorStop(1, "#361311");
    ctx.fillStyle = g;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.bezierCurveTo(-68, -55, -45, 53, 0, 38);
    ctx.bezierCurveTo(45, 53, 68, -55, 0, -28);
    ctx.fill();
  }
  return image;
}

export function painter(canvas: HTMLCanvasElement, style: TreeStyle, growth: Growth) {
  const ctx = canvas.getContext("2d")!;
  const { pieces, anchors } = buildCanopy(style, growth);
  const bark = [1, 3, 5].map((start) => parseInt(style.branch.color.slice(start, start + 2), 16));
  const shades = Array.from(
    { length: 96 },
    (_, index) =>
      "rgb(" +
      bark.map((channel, i) => Math.min(255, Math.round((channel * index) / 75 + (i === 2 ? 5 : 2)))).join(",") +
      ")",
  );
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
      const color = shades[Math.min(95, Math.round(light * 75))];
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
  };
  return (yaw: number, zoom: number) => {
    const project = camera(yaw, zoom);
    const scale = canvas.width / 690;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, 690, 556);
    ctx.lineJoin = "round";
    const labels = anchors.map(project);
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
      if (marker.kind === "empty" || marker.kind === "seed") {
        ctx.beginPath();
        ctx.ellipse(base.x, base.y, size * 0.66, size * 0.87, 0.55, 0, 2 * Math.PI);
        ctx.fillStyle = marker.kind === "seed" ? "#ac783e" : "#15353b";
        ctx.strokeStyle = marker.kind === "seed" ? "#e0bc80" : "#93bec3";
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
