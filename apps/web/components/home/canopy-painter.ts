import { barkFaces } from "./canopy-wood";
import { buildCanopy, camera, type Growth, type Piece, type Point } from "./canopy-model";
import type { TreeStyle } from "./TreeSettings";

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
      // The marker itself is the stage glyph on its button (BranchScene), so the canvas only
      // places it: at the twig's end, or under it for fruit that hangs.
      const { marker, base } = face;
      const at = marker.kind === "fruit" ? project(face.center) : base;
      tips.push({ id: marker.conceptId, x: at.x, y: at.y });
    }
    return { labels, tips };
  };
}
