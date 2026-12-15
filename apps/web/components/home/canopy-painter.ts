import { buildCanopy, camera, type Growth } from "./canopy-model";
import type { TreeStyle } from "./TreeSettings";

// Cache the shaded botanical details once per palette, outside the frame loop.
function sprite(kind: "fruit" | "flower" | "leaf", color: string) {
  const image = document.createElement("canvas");
  image.width = image.height = 112;
  const ctx = image.getContext("2d")!;
  ctx.translate(56, 56);
  if (kind === "leaf") {
    const g = ctx.createLinearGradient(-30, 0, 28, 0);
    g.addColorStop(0, color + "75");
    g.addColorStop(0.52, color);
    g.addColorStop(0.53, color + "bf");
    g.addColorStop(1, color + "50");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 45);
    ctx.bezierCurveTo(-35, 17, -36, -16, 0, -46);
    ctx.bezierCurveTo(38, -18, 31, 22, 0, 45);
    ctx.fill();
    ctx.strokeStyle = "#edffda77";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 43);
    ctx.lineTo(0, -38);
    for (const y of [-7, 6, 19]) {
      ctx.moveTo(-15, y - 15);
      ctx.lineTo(0, y);
      ctx.lineTo(15, y - 15);
    }
    ctx.stroke();
  } else if (kind === "flower") {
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
    ctx.strokeStyle = "#b1813e";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, -19);
    ctx.lineTo(9, -50);
    ctx.stroke();
    const g = ctx.createRadialGradient(-13, -19, 1, 0, 0, 46);
    g.addColorStop(0, "#fff7dd");
    g.addColorStop(0.18, color);
    g.addColorStop(0.52, color);
    g.addColorStop(1, "#361311");
    ctx.fillStyle = g;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.bezierCurveTo(-68, -55, -45, 53, 0, 38);
    ctx.bezierCurveTo(45, 53, 68, -55, 0, -28);
    ctx.fill();
    ctx.stroke();
  }
  return image;
}

export function painter(canvas: HTMLCanvasElement, style: TreeStyle, growth: Growth) {
  const ctx = canvas.getContext("2d")!;
  const { pieces, anchors } = buildCanopy(style, growth);
  const wood = document.createElement("canvas");
  wood.width = wood.height = 64;
  const bark = wood.getContext("2d")!;
  bark.fillStyle = style.branch.color;
  bark.fillRect(0, 0, 64, 64);
  const shade = bark.createLinearGradient(0, 0, 0, 64);
  shade.addColorStop(0, "#23100855");
  shade.addColorStop(0.24, "#ffe2ad55");
  shade.addColorStop(0.47, "#ffe2ad00");
  shade.addColorStop(1, "#200d05a8");
  bark.fillStyle = shade;
  bark.fillRect(0, 0, 64, 64);
  const art = {
    green: sprite("fruit", "#9bc657"),
    leaf: sprite("leaf", style.leaf.color),
    fruit: sprite("fruit", style.fruit.color),
    flower: sprite("flower", style.flower.color),
  };
  return (yaw: number, zoom: number) => {
    const project = camera(yaw, zoom);
    const scale = canvas.width / 690;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, 690, 556);
    ctx.lineCap = "round";
    const labels = anchors.map(project);
    const projected = pieces
      .map((p) => {
        const a = project(p.from),
          b = project(p.to);
        return { p, a, b, depth: (a.z + b.z) * 0.5 };
      })
      .sort((a, b) => a.depth - b.depth);
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 100);
    halo.addColorStop(0, "#ffc05555");
    halo.addColorStop(1, "#ffc05500");
    const tips: { id: string; x: number; y: number }[] = [];
    for (const { p, a, b, depth } of projected) {
      const w = p.width * zoom;
      const light = p.id < 0 ? 0 : Math.max(0, (labels[p.id].z - 90) / 64);
      ctx.globalAlpha = Math.min(1, Math.max(0.39, 0.74 + depth * 0.0017));
      if (p.kind === "branch") {
        if (w > 3) {
          ctx.globalAlpha = 1;
          const dx = b.x - a.x,
            dy = b.y - a.y;
          const angle = Math.atan2(dy, dx);
          const length = Math.hypot(dx, dy);
          ctx.save();
          ctx.translate(a.x, a.y);
          ctx.rotate(angle);
          if (Math.abs(dx) > Math.abs(dy) ? dx < 0 : dy > 0) ctx.scale(1, -1);
          ctx.drawImage(wood, -w * 0.22, -w / 2, length + w * 0.44, w);
          if (light > 0) {
            ctx.fillStyle = "rgba(255,204,99," + light * 0.53 + ")";
            ctx.fillRect(-w * 0.22, -w / 2, length + w * 0.44, w);
          }
          ctx.restore();
        } else {
          ctx.lineWidth = w;
          ctx.strokeStyle = light > 0.5 ? "#e8b26f" : style.branch.color;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      } else {
        ctx.save();
        tips.push({ id: p.conceptId, x: b.x, y: b.y });
        ctx.translate(b.x, b.y);
        if (p.kind === "empty" || p.kind === "seed") {
          ctx.beginPath();
          ctx.ellipse(0, 0, w * 0.75, w, 0.55, 0, 2 * Math.PI);
          ctx.fillStyle = p.kind === "seed" ? "#bc7535" : "#15353b";
          ctx.fill();
          ctx.strokeStyle = p.kind === "seed" ? "#ffe9ae" : "#93bec3";
          ctx.lineWidth = 1.6;
          ctx.stroke();
        } else {
          ctx.scale(w / 40, w / 40);
          if (p.kind === "leaf") ctx.rotate(p.id % 2 ? 0.65 : -0.65);
          ctx.fillStyle = halo;
          ctx.fillRect(-100, -100, 200, 200);
          const sprite = p.stage === "green-fruit" ? art.green : art[p.kind];
          ctx.drawImage(sprite, -56, -56, 112, 112);
        }
        ctx.restore();
      }
    }
    return { labels, tips };
  };
}
