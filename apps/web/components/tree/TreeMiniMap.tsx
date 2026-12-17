"use client";
/**
 * A small glass map of the whole tree with a rectangle for what the main map shows. Clicking it centres the main
 * map there. A keyboard press, which has no pointer position, resets the view instead.
 */
import type { Camera, Box } from "@/lib/tree/geometry";
import type { Painted } from "./treePaint";

export interface MiniDot {
  x: number;
  y: number;
  color: string;
  selected: boolean;
}

export function TreeMiniMap({
  painted,
  dots,
  bounds,
  cam,
  size,
  onPan,
  onReset,
}: {
  painted: Painted;
  dots: MiniDot[];
  bounds: Box;
  cam: Camera | null;
  size: { w: number; h: number };
  onPan: (x: number, y: number) => void;
  onReset: () => void;
}) {
  const pad = 30;
  const vb = { x: bounds.x0 - pad, y: bounds.y0 - pad, w: bounds.x1 - bounds.x0 + pad * 2, h: bounds.y1 - bounds.y0 + pad * 2 + 70 };
  const view = cam && size.w ? { x: cam.x - size.w / 2 / cam.k, y: cam.y - size.h / 2 / cam.k, w: size.w / cam.k, h: size.h / cam.k } : null;

  const press = (e: React.MouseEvent<HTMLButtonElement>) => {
    // A keyboard "click" has no position.
    if (e.detail === 0) return onReset();
    const svg = e.currentTarget.querySelector("svg")!;
    const r = svg.getBoundingClientRect();
    // The drawing is letterboxed inside its box: map the pointer through the same fit the browser used.
    const s = Math.min(r.width / vb.w, r.height / vb.h);
    const ox = (r.width - vb.w * s) / 2;
    const oy = (r.height - vb.h * s) / 2;
    onPan(vb.x + (e.clientX - r.left - ox) / s, vb.y + (e.clientY - r.top - oy) / s);
  };

  return (
    <div className="tree-mini">
      <span className="tree-mini-title" aria-hidden="true">Whole tree</span>
      <button type="button" aria-label="Whole tree. Choose a spot to move the view there" onClick={press}>
        <svg viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
          <g style={{ filter: "drop-shadow(0 0 10px rgb(245 177 58 / 0.55)) drop-shadow(0 0 5px rgb(111 240 226 / 0.8))" }}>
          <path d={painted.trunk} fill="#2f9d93" stroke="#6ff0e2" strokeWidth={5} opacity={0.95} />
          {painted.segs.map((s) => (
            <path
              key={s.id}
              d={`M ${s.p0.x} ${s.p0.y} Q ${s.c.x} ${s.c.y} ${s.p1.x} ${s.p1.y}`}
              fill="none"
              stroke="#3fb5aa"
              strokeWidth={Math.max(4, s.w1 * 0.9)}
              strokeLinecap="round"
              opacity={0.9}
            />
          ))}
          </g>
          {dots.map((d, i) => (
            <circle key={i} cx={d.x} cy={d.y} r={d.selected ? 26 : 17} fill={d.color} stroke={d.selected ? "#fff" : "none"} strokeWidth={6} style={{ filter: `drop-shadow(0 0 8px ${d.color})` }} />
          ))}
          {view && (
            <rect x={view.x} y={view.y} width={view.w} height={view.h} fill="rgba(80,170,230,.14)" stroke="#6fc4f2" strokeWidth={14} rx={18} />
          )}
        </svg>
      </button>
    </div>
  );
}
