import { useEffect, useMemo, useRef } from "react";
import type { ApiGarden } from "@/lib/api/types";
import { painter } from "./canopy-painter";
import { orbit, catalogBranches } from "./canopy-model";
import type { TreeStyle } from "./TreeSettings";

export function useCanopy(garden: ApiGarden, style: TreeStyle, activate: (id: number, concept?: string) => void) {
  const scene = useRef<HTMLDivElement>(null);
  const view = useRef({ yaw: 0, zoom: 1 });
  const rotate = useRef<(index: number, reset?: boolean, concept?: string) => void>(() => {});
  const growth = useMemo(() => catalogBranches(garden), [garden]);
  useEffect(() => {
    if (!scene.current) return;
    const host = scene.current,
      canvas = host.querySelector("canvas")!;
    const labels = Array.from(host.querySelectorAll<HTMLElement>(".branch-name"));
    const { nearest, turnTo } = orbit(growth.length);
    const buttons = new Map(
      Array.from(host.querySelectorAll<HTMLElement>("[data-concept-id]")).map((el) => [el.dataset.conceptId, el]),
    );
    const draw = painter(canvas, style, growth);
    const state = view.current;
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

    function position(element: HTMLElement, x: number, y: number) {
      element.style.transform = `translate3d(${x * width}px, ${y * height}px, 0) translate(-50%, -50%)`;
    }
    function paint() {
      const { labels: points, tips } = draw(state.yaw, state.zoom);
      const placed = new Map<HTMLElement, { x: number; y: number }>();
      for (const tip of tips) {
        const el = buttons.get(tip.id);
        if (el) {
          position(el, tip.x / 690, tip.y / 556);
          placed.set(el, { x: (tip.x / 690) * width, y: (tip.y / 556) * height });
        }
      }
      points.forEach((p, i) => {
        const el = labels[i];
        position(el, Math.min(0.81, Math.max(0.19, p.x / 690)), Math.min(0.74, Math.max(0.13, p.y / 556)));
      });
      canvas.dataset.yaw = String(state.yaw);
      const moving = pointer !== null || focus !== null || rotationVelocity !== 0 || state.zoom !== zoomTarget;
      host.classList.toggle("turning", moving);
      host.classList.toggle(
        "off-axis",
        Math.abs(state.yaw - turnTo(state.yaw, nearest(state.yaw))) > 0.15 || Math.abs(state.zoom - 1) > 0.09,
      );
      if (!moving) separateLabels(placed);
      if (!moving && nearest(state.yaw) !== selected) {
        selected = nearest(state.yaw);
        activate(selected);
      }
    }
    // Concept names sit to the left of their tips. Where two tips are close, push the lower name
    // down until it clears the one above, so names never overlap.
    function separateLabels(placed: Map<HTMLElement, { x: number; y: number }>) {
      const boxes: { left: number; right: number; top: number; bottom: number }[] = [];
      const shown = [...placed]
        .filter(([el]) => el.classList.contains("focused-tip"))
        .sort((a, b) => a[1].y - b[1].y);
      for (const [el, at] of shown) {
        const label = el.querySelector("span");
        if (!label || !label.offsetWidth) continue;
        const right = at.x - el.offsetWidth / 2;
        // Keep the name inside the scene so it never runs under the legend panel; it wraps instead.
        label.style.maxWidth = "";
        if (label.offsetWidth > right - 2) label.style.maxWidth = `${Math.max(64, right - 2)}px`;
        const box = { left: right - label.offsetWidth, right, top: at.y - label.offsetHeight / 2, bottom: 0 };
        let shift = 0;
        for (const b of boxes)
          if (box.left < b.right && box.right > b.left && box.top + shift < b.bottom + 3) shift = b.bottom + 3 - box.top;
        box.top += shift;
        box.bottom = box.top + label.offsetHeight;
        boxes.push(box);
        label.style.translate = shift ? `0 ${shift}px` : "";
      }
    }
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
  return { scene, rotate, branches: growth };
}
