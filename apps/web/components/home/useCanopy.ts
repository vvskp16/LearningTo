import { useEffect, useMemo, useRef } from "react";
import type { ApiGarden } from "@/lib/api/types";
import { leafStatus } from "@/lib/tree/leaf";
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
    let pointer: number | null = null,
      lastX = 0,
      lastTime = 0,
      velocity = 0;
    let target: number | null = null,
      frame = 0,
      previous = 0,
      selected = nearest(state.yaw);
    function paint() {
      const { labels: points, tips } = draw(state.yaw, state.zoom);
      for (const tip of tips) {
        const el = buttons.get(tip.id);
        if (el) {
          el.style.left = tip.x / 6.9 + "%";
          el.style.top = tip.y / 5.56 + "%";
        }
      }
      points.forEach((p, i) => {
        const el = labels[i];
        el.style.left = Math.min(81, Math.max(19, p.x / 6.9)) + "%";
        el.style.top = Math.min(74, Math.max(13, p.y / 5.56)) + "%";
      });
      canvas.dataset.yaw = String(state.yaw);
      const moving = pointer !== null || target !== null || velocity !== 0;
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
    function request() {
      if (!frame) frame = requestAnimationFrame(tick);
    }
    function tick(time: number) {
      frame = 0;
      const dt = Math.min(48, Math.max(1, time - previous));
      previous = time;
      if (target !== null) {
        state.yaw += (target - state.yaw) * (1 - Math.exp(-dt / 112));
        if (Math.abs(target - state.yaw) < 0.004 || reduce.matches) {
          state.yaw = target;
          target = null;
        } else request();
      } else if (pointer === null && velocity !== 0) {
        state.yaw += velocity * dt;
        velocity *= Math.exp(-dt / 140);
        if (Math.abs(velocity) < 0.00009 || reduce.matches) velocity = 0;
        else request();
      }
      paint();
    }
    rotate.current = (index, reset, concept) => {
      pointer = null;
      velocity = 0;
      target = turnTo(state.yaw, index);
      if (reset) state.zoom = 1;
      selected = index;
      activate(index, concept);
      request();
    };
    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      pointer = e.pointerId;
      target = null;
      velocity = 0;
      lastX = e.clientX;
      lastTime = e.timeStamp;
      request();
    }
    function move(e: PointerEvent) {
      if (e.pointerId !== pointer) return;
      const delta = ((e.clientX - lastX) * Math.PI * 2) / canvas.clientWidth;
      const elapsed = Math.max(5, e.timeStamp - lastTime);
      state.yaw += delta;
      velocity = Math.min(0.012, Math.max(-0.012, velocity * 0.4 + (delta / elapsed) * 0.6));
      lastX = e.clientX;
      lastTime = e.timeStamp;
      request();
    }
    function up(e: PointerEvent) {
      if (e.pointerId !== pointer) return;
      if (e.type !== "pointerup" || e.timeStamp - lastTime > 70 || reduce.matches) velocity = 0;
      pointer = null;
      previous = performance.now();
      request();
    }
    function wheel(e: WheelEvent) {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const zoom = Math.min(1.32, Math.max(0.8, state.zoom - e.deltaY * 0.001));
      if (zoom !== state.zoom) {
        state.zoom = zoom;
        e.preventDefault();
        request();
      }
    }
    function resize() {
      canvas.width = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2));
      canvas.height = Math.round((canvas.width * 556) / 690);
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
