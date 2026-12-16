import { useEffect, useMemo, useRef } from "react";
import type { ApiGarden } from "@/lib/api/types";
import { painter, type Lit } from "./canopy-painter";
import { orbit, catalogBranches } from "./canopy-model";
import type { TreeStyle } from "./TreeSettings";

/** Space between a marker and its name: the selection ring (3.5px) and a little air. Matches `--ring-gap` in branch-scene.css. */
const RING_GAP = 10;

export function useCanopy(garden: ApiGarden, style: TreeStyle, activate: (id: number, concept?: string) => void, focusConcept?: string) {
  const scene = useRef<HTMLDivElement>(null);
  const view = useRef({ yaw: 0, zoom: 1 });
  const started = useRef(false);
  /** The selection the lit path leads to, and a way to redraw when it changes. */
  const lit = useRef<Lit>(null);
  const redraw = useRef<() => void>(() => {});
  const rotate = useRef<(index: number, reset?: boolean, concept?: string) => void>(() => {});
  const growth = useMemo(() => catalogBranches(garden), [garden]);
  // The tree opens on the mission's branch, else the first planted one, so it never starts on a skill the learner has not planted.
  const start = useRef<number | null>(null);
  if (start.current === null && growth.length) {
    const own = focusConcept ? growth.findIndex((b) => b.planted && b.nodes.some((n) => n.id === focusConcept)) : -1;
    start.current = own >= 0 ? own : Math.max(0, growth.findIndex((b) => b.planted));
  }
  useEffect(() => {
    if (!scene.current) return;
    const host = scene.current,
      canvas = host.querySelector("canvas")!;
    const labels = Array.from(host.querySelectorAll<HTMLElement>(".branch-name"));
    // Branch labels and marker labels keep clear of the controls bar and of every marker as the tree turns.
    const bar = host.parentElement?.querySelector<HTMLElement>(".th-controls") ?? null;
    const { nearest, turnTo } = orbit(growth.length);
    const buttons = new Map(
      Array.from(host.querySelectorAll<HTMLElement>("[data-concept-id]")).map((el) => [el.dataset.conceptId, el]),
    );
    const draw = painter(canvas, style, growth);
    const state = view.current;
    if (!started.current && start.current) {
      state.yaw = turnTo(0, start.current);
      activate(start.current);
    }
    started.current = true;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let pointer: number | null = null;
    let lastX = 0;
    let lastTime = 0;
    let rotationVelocity = 0;
    let frame = 0;
    let width = canvas.clientWidth;
    let height = canvas.clientHeight;
    let zoomTarget = state.zoom;
    let selected = nearest(state.yaw);
    let previous = performance.now();
    let focus: { start: number; goal: number; velocity: number; time: number } | null = null;

    function position(element: HTMLElement, x: number, y: number, turn = 0, shrink = 1) {
      element.style.transform = `translate3d(${x * width}px, ${y * height}px, 0) translate(-50%, -50%)${turn ? ` rotate(${turn.toFixed(1)}deg)` : ""}${shrink < 1 ? ` scale(${shrink})` : ""}`;
    }
    type Box = { l: number; t: number; r: number; b: number };
    const hits = (a: Box, b: Box) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
    const around = (x: number, y: number, w: number, h: number, pad = 0): Box => ({ l: x - w - pad, t: y - h - pad, r: x + w + pad, b: y + h + pad });
    function paint() {
      const { labels: points, tips, tracks, track, ground } = draw(state.yaw, state.zoom, lit.current);
      // Measure everything first, then move things, so each frame lays out once.
      const box = host.getBoundingClientRect();
      const barRect = bar && bar.offsetWidth > 0 ? bar.getBoundingClientRect() : null;
      // Wider clearance across than down, so a label never reads as part of a button's row.
      const obstacles: Box[] = barRect
        ? [{ l: barRect.left - box.left - 24, t: barRect.top - box.top - 8, r: barRect.right - box.left + 24, b: barRect.bottom - box.top + 8 }]
        : [];
      const pill = host.querySelector<HTMLElement>(".skill-pill");
      if (pill) {
        const r = pill.getBoundingClientRect();
        obstacles.push({ l: r.left - box.left - 6, t: r.top - box.top - 6, r: r.right - box.left + 6, b: r.bottom - box.top + 6 });
      }
      const marker = (buttons.values().next().value as HTMLElement | undefined)?.offsetWidth ?? 0;
      const sizes = labels.map((el) => ({ w: el.offsetWidth / 2, h: el.offsetHeight / 2, lit: el.classList.contains("lit") }));
      const named = tips.flatMap((tip) => {
        const el = buttons.get(tip.id);
        const text = el?.querySelector("span") ?? null;
        return el && text && el.dataset.label ? [{ el, tip, w: text.offsetWidth, h: text.offsetHeight }] : [];
      });

      const end = tips.find((t) => t.id === lit.current?.concept) ?? null;
      track.forEach((p, k) => {
        if (k % 2) return;
        const x = (p.x / 690) * width,
          y = (p.y / 556) * height;
        if (end && Math.hypot(x - (end.x / 690) * width, y - (end.y / 556) * height) < marker * 1.1) return;
        obstacles.push(around(x, y, 9, 9));
      });
      const spots = tips.map((tip) => ({ id: tip.id, x: tip.x / 690, y: tip.y / 556 }));
      for (const tip of tips) {
        const el = buttons.get(tip.id);
        if (el) position(el, tip.x / 690, tip.y / 556);
      }
      const markers = spots.map((s) => ({ id: s.id, box: around(s.x * width, s.y * height, marker / 2, marker / 2, 2) }));
      const free = (candidate: Box, own?: string) =>
        candidate.l >= 0 &&
        candidate.r <= width &&
        !obstacles.some((o) => hits(candidate, o)) &&
        !markers.some((m) => m.id !== own && hits(candidate, m.box));

      // A marker's name sits beside it: to the left, or to the right when the left is taken or off the stage.
      // The selected concept is placed first, then the rest.
      const rank = (el: HTMLElement) => (el.getAttribute("aria-pressed") === "true" ? 2 : 0) + (el.dataset.due ? 1 : 0);
      named.sort((p, q) => rank(q.el) - rank(p.el));
      for (const { el, tip, w, h } of named) {
        const x = tip.x / 690 * width;
        const y = tip.y / 556 * height;
        // The name starts past the selection ring (the CSS margin `--ring-gap`), not at the marker's edge.
        const gap = marker / 2 + RING_GAP;
        const left = { l: x - gap - w, t: y - h / 2, r: x - gap, b: y + h / 2 };
        const right = { l: x + gap, t: y - h / 2, r: x + gap + w, b: y + h / 2 };
        const fits = free(left, tip.id) ? "l" : free(right, tip.id) ? "r" : "";
        // Where neither side is clear (a phone), the name waits for a tap or focus; the selection always says its name.
        const crowded = !fits && rank(el) < 2;
        const side = fits || "l";
        if (el.dataset.side !== side) el.dataset.side = side;
        if (crowded) el.dataset.crowded = "";
        else delete el.dataset.crowded;
        obstacles.push(side === "l" ? left : right);
      }

      // Area names lie along their own bough, on the stretch that is clear of plants, plant names, the lit path and
      // other area names. A name with no clear stretch shrinks, then goes quiet (still a focusable button).
      const order = points.map((_, i) => i).sort((i, j) => Number(sizes[j].lit) - Number(sizes[i].lit));
      for (const i of order) {
        const { w, h, lit: isLit } = sizes[i];
        const nominal = { x: (points[i].x / 690) * width, y: (points[i].y / 556) * height };
        const spots = tracks[i]
          .map((p) => ({ x: (p.x / 690) * width, y: (p.y / 556) * height, turn: Math.max(-24, Math.min(24, (p.angle * 180) / Math.PI)) }))
          .sort((p, q) => Math.hypot(p.x - nominal.x, p.y - nominal.y) - Math.hypot(q.x - nominal.x, q.y - nominal.y));
        let chosen: { x: number; y: number; turn: number; shrink: number } | null = null;
        search: for (const shrink of [1, 0.82, 0.68]) {
          for (const spot of spots) {
            const r = (spot.turn * Math.PI) / 180;
            const hw = (w * Math.abs(Math.cos(r)) + h * Math.abs(Math.sin(r))) * shrink;
            const hh = (w * Math.abs(Math.sin(r)) + h * Math.abs(Math.cos(r))) * shrink;
            if (spot.x - hw < 0 || spot.x + hw > width || spot.y - hh < 0 || spot.y + hh > height) continue;
            if (free({ l: spot.x - hw - 2, t: spot.y - hh - 2, r: spot.x + hw + 2, b: spot.y + hh + 2 })) {
              chosen = { ...spot, shrink };
              break search;
            }
          }
        }
        const clear = !!chosen;
        if (!chosen) {
          // Nowhere fully clear: at least keep off the plants.
          for (const shrink of [1, 0.82, 0.68]) {
            const spot = spots.find((p) => {
              const box = around(p.x, p.y, w * shrink, h * shrink, 2);
              return box.l >= 0 && box.r <= width && !markers.some((m) => hits(box, m.box));
            });
            if (spot) {
              chosen = { ...spot, shrink };
              break;
            }
          }
        }
        chosen ??= { ...spots[0], shrink: 0.82 };
        // The lit name always reads; any other name with no clear stretch dims.
        if (clear || isLit) delete labels[i].dataset.quiet;
        else labels[i].dataset.quiet = "";
        const r = (chosen.turn * Math.PI) / 180;
        obstacles.push({
          l: chosen.x - (w * Math.abs(Math.cos(r)) + h * Math.abs(Math.sin(r))) * chosen.shrink - 2,
          t: chosen.y - (w * Math.abs(Math.sin(r)) + h * Math.abs(Math.cos(r))) * chosen.shrink - 2,
          r: chosen.x + (w * Math.abs(Math.cos(r)) + h * Math.abs(Math.sin(r))) * chosen.shrink + 2,
          b: chosen.y + (w * Math.abs(Math.sin(r)) + h * Math.abs(Math.cos(r))) * chosen.shrink + 2,
        });
        position(labels[i], chosen.x / width, chosen.y / height, chosen.turn, chosen.shrink);
      }
      if (pill) pill.style.left = (ground.x / 690) * 100 + "%";
      canvas.dataset.yaw = String(state.yaw);
      const moving = pointer !== null || focus !== null || rotationVelocity !== 0 || state.zoom !== zoomTarget;
      host.classList.toggle("turning", moving);
      host.classList.toggle(
        "off-axis",
        Math.abs(state.yaw - turnTo(state.yaw, nearest(state.yaw))) > 0.15 || Math.abs(state.zoom - 1) > 0.09,
      );
      if (!moving && nearest(state.yaw) !== selected) {
        selected = nearest(state.yaw);
        activate(selected);
      }
    }
    redraw.current = paint;
    function request() {
      if (!frame) frame = requestAnimationFrame(tick);
    }
    function tick(time: number) {
      frame = 0;
      const dt = Math.max(0, time - previous);
      previous = time;
      if (focus) {
        // A critically damped spring starts from the current speed and arrives
        // without bouncing. Use elapsed time so missed frames do not slow it down.
        const elapsed = Math.max(0, time - focus.time);
        const response = 0.014;
        const offset = focus.start - focus.goal;
        const rate = focus.velocity + response * offset;
        const decay = Math.exp(-elapsed * response);
        state.yaw = focus.goal + (offset + rate * elapsed) * decay;
        rotationVelocity = (focus.velocity - response * rate * elapsed) * decay;
        if (reduce.matches || (Math.abs(state.yaw - focus.goal) < 0.002 && Math.abs(rotationVelocity) < 0.00003)) {
          state.yaw = focus.goal;
          rotationVelocity = 0;
          focus = null;
        }
      } else if (pointer === null && rotationVelocity !== 0) {
        const decay = Math.exp(-dt / 155);
        if (!reduce.matches) state.yaw += rotationVelocity * 155 * (1 - decay);
        rotationVelocity *= decay;
        if (reduce.matches || Math.abs(rotationVelocity) < 0.00006) rotationVelocity = 0;
      }

      state.zoom += (zoomTarget - state.zoom) * (1 - Math.exp(-dt / 78));
      if (reduce.matches || Math.abs(state.zoom - zoomTarget) < 0.0005) state.zoom = zoomTarget;
      if (focus || (pointer === null && rotationVelocity !== 0) || state.zoom !== zoomTarget) request();
      paint();
    }
    rotate.current = (index, reset, concept) => {
      if (pointer !== null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
      pointer = null;
      const now = performance.now();
      const goal = turnTo(state.yaw, index);
      if (Math.abs(goal - state.yaw) < 0.002 && !rotationVelocity) {
        focus = null;
      } else {
        focus = { start: state.yaw, goal, velocity: rotationVelocity, time: now };
      }
      if (reset) zoomTarget = 1;
      previous = now;
      selected = index;
      activate(index, concept);
      request();
    };
    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      pointer = e.pointerId;
      focus = null;
      rotationVelocity = 0;
      lastX = e.clientX;
      lastTime = e.timeStamp;
      request();
    }
    function move(e: PointerEvent) {
      if (e.pointerId !== pointer) return;
      const delta = ((e.clientX - lastX) * Math.PI * 2) / Math.max(1, width);
      const elapsed = Math.max(1, e.timeStamp - lastTime);
      state.yaw += delta;
      const blend = 1 - Math.exp(-elapsed / 30);
      const speed = Math.min(0.012, Math.max(-0.012, delta / elapsed));
      rotationVelocity += (speed - rotationVelocity) * blend;
      lastX = e.clientX;
      lastTime = e.timeStamp;
      request();
    }
    function up(e: PointerEvent) {
      if (e.pointerId !== pointer) return;
      const idle = Math.max(0, e.timeStamp - lastTime);
      if (e.type !== "pointerup" || reduce.matches) {
        rotationVelocity = 0;
      } else {
        // Treat time paused before lifting as part of the drag handoff.
        rotationVelocity *= Math.max(0, 1 - idle / 100) ** 2;
      }
      pointer = null;
      previous = performance.now();
      request();
    }
    function wheel(e: WheelEvent) {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1);
      const zoom = Math.min(1.32, Math.max(0.8, zoomTarget - delta * 0.001));
      if (zoom === zoomTarget) return;
      if (state.zoom === zoomTarget) previous = performance.now();
      zoomTarget = zoom;
      e.preventDefault();
      request();
    }
    function resize() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const pixelRatio = Math.min(devicePixelRatio, 2);
      const pixelsAcross = Math.round(width * pixelRatio);
      const pixelsDown = Math.round((pixelsAcross * 556) / 690);
      if (canvas.width !== pixelsAcross || canvas.height !== pixelsDown) {
        canvas.width = pixelsAcross;
        canvas.height = pixelsDown;
      }
      paint();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("lostpointercapture", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("wheel", wheel, { passive: false });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("lostpointercapture", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("wheel", wheel);
    };
  }, [activate, style, growth]);
  return { scene, rotate, branches: growth, lit, redraw };
}
