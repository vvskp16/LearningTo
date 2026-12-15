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
  const wood = pieces.flatMap((piece) => (piece.kind === "branch" ? barkFaces(piece) : []));
  const markers = pieces.filter((piece): piece is Exclude<Piece, { kind: "branch" }> => piece.kind !== "branch");
  const bark = [1, 3, 5].map((start) => parseInt(style.branch.color.slice(start, start + 2), 16));
  const shades = Array.from(
    { length: 96 },
    (_, index) =>
      "rgb(" +
      bark.map((channel, i) => Math.min(255, Math.round((channel * index) / 75 + (i === 2 ? 5 : 2)))).join(",") +
      ")",
  );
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
    // Cache projections of vertices shared by neighboring bark faces each frame.
    const projectedVertices = new Map<Point, Point>();
    const faces: { depth: number; paint: () => void }[] = [];
    for (const face of wood) {
      const points = face.map(({ position }) => {
        let point = projectedVertices.get(position);
        if (!point) {
          point = project(position);
          projectedVertices.set(position, point);
        }
        return point;
      });
      const [a, b, c] = points;
      if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) <= 0) continue;
      const light = face.reduce((sum, vertex) => sum + vertex.light, 0) / 4;
      faces.push({
        depth: points.reduce((sum, p) => sum + p.z, 0) / 4,
        paint() {
          const color = shades[Math.min(95, Math.round(light * 75))];
          ctx.fillStyle = ctx.strokeStyle = color;
          ctx.lineWidth = 0.46;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.lineTo(c.x, c.y);
          ctx.lineTo(points[3].x, points[3].y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        },
      });
    }
    for (const marker of markers) {
      const base = project(marker.to);
      const size = marker.width * zoom;
      const center = marker.kind === "fruit" ? project({ ...marker.to, y: marker.to.y + marker.width * 1.18 }) : base;
      faces.push({
        depth: base.z + 1.4,
        paint() {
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
            return;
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
            return;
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
        },
      });
    }
    faces.sort((a, b) => a.depth - b.depth).forEach(({ paint }) => paint());
    return { labels, tips };
  };
}
