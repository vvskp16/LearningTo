"use client";

import { useEffect, useRef } from "react";
import {
  AmbientLight, DirectionalLight, HemisphereLight, MathUtils, OrthographicCamera, Raycaster,
  Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from "three";
import type { SkillTree } from "@/lib/tree/catalog";
import type { TreeGeometry } from "@/lib/tree/geometry";
import type { GardenPalette } from "@/lib/tree/garden-art";
import { buildGardenMeshes } from "@/lib/tree/garden-meshes";
import type { LeafStatus } from "@/lib/tree/leaf";

interface View {
  selected: string;
  rotation: number;
  zoom: number;
  reducedMotion: boolean;
}

export interface GardenSceneProps extends View {
  tree: SkillTree;
  geometry: TreeGeometry;
  leaves: ReadonlyMap<string, LeafStatus>;
  palette: GardenPalette;
  recent: ReadonlySet<string>;
  onReady: (ready: boolean) => void;
  onPick: (id: string) => void;
  onRotate: (radians: number) => void;
  /** Multiply the zoom by this factor: from a two-finger pinch or ctrl/trackpad-pinch wheel. */
  onZoom: (factor: number) => void;
}

export function GardenScene({ tree, geometry, leaves, palette, recent, selected, rotation, zoom, reducedMotion, onReady, onPick, onRotate, onZoom }: GardenSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controller = useRef<((view: View) => void) | null>(null);
  const initialView = useRef<View>({ selected, rotation, zoom, reducedMotion });
  const onInteraction = useRef({ onPick, onRotate, onZoom });
  useEffect(() => { onInteraction.current = { onPick, onRotate, onZoom }; }, [onPick, onRotate, onZoom]);
  useEffect(() => {
    initialView.current = { selected, rotation, zoom, reducedMotion };
    controller.current?.(initialView.current);
  }, [selected, rotation, zoom, reducedMotion]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const context = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
    if (!context) {
      onReady(false);
      return;
    }
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
    } catch {
      onReady(false);
      return;
    }
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.setClearAlpha(0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));

    const scene = new Scene();
    scene.add(new AmbientLight("#bccfcc", 0.72), new HemisphereLight("#cef0d7", "#3c3145", 1.45));
    const daylight = new DirectionalLight("#ffe4bd", 2.55);
    daylight.position.set(-3, 8, 6);
    const rim = new DirectionalLight("#70ccc3", 1.25);
    rim.position.set(3, 3, -4);
    scene.add(daylight, rim);

    const camera = new OrthographicCamera(-5, 5, 4, -4, 0.1, 55);
    const model = buildGardenMeshes(tree, geometry, leaves, palette, recent);
    scene.add(model.garden);
    const raycaster = new Raycaster();
    const target = new Vector3();
    const center = (geometry.bounds.y1 - geometry.bounds.y0) / 200 - geometry.bounds.y1 / 100;
    const lookAt = new Vector3(0, center, 0);
    let view = initialView.current;
    let width = 1;
    let height = 1;
    let yaw = 0;
    let magnification = 1;
    let animation = 0;
    let available = true;
    let fresh = true;
    let painted = "";
    let drag: { id: number; x: number; y: number; travelled: number } | null = null;
    // Fingers (or the mouse) currently down, so two of them can pinch.
    const down = new Map<number, { x: number; y: number }>();
    let pinch = 0;
    const spread = () => {
      const [a, b] = [...down.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };

    function frame() {
      animation = 0;
      if (!available || !width || !height) return;
      const branch = model.points.get(view.selected);
      const overview = view.selected === tree.rootId || !branch;
      const bearing = MathUtils.clamp((branch?.x ?? 0) * -0.11, -0.5, 0.5);
      const nextYaw = 0.12 + bearing + view.rotation;
      // A concept is magnified and centred so its leaf fills the stage; an area or skill is framed more loosely.
      const closeUp = tree.nodes.get(view.selected)?.kind === "skill";
      const nextZoom = (overview ? 1 : closeUp ? 2.1 : 1.45) * view.zoom;
      const factor = fresh || view.reducedMotion ? 1 : 0.155;
      const aim = closeUp ? 1 : 0.8;
      target.set(overview ? 0 : branch.x * aim, overview ? center : MathUtils.lerp(center, branch.y, aim), overview ? 0 : branch.z * aim);
      yaw = MathUtils.lerp(yaw, nextYaw, factor);
      magnification = MathUtils.lerp(magnification, nextZoom, factor);
      lookAt.lerp(target, factor);
      const aspect = width / height;
      const visibleHeight = (geometry.bounds.y1 - geometry.bounds.y0) / 100 + 1.22;
      const visibleWidth = (geometry.bounds.x1 - geometry.bounds.x0) / 100 + 0.62;
      const half = Math.max(visibleHeight, visibleWidth / aspect) / magnification / 2;
      camera.left = -half * aspect;
      camera.right = half * aspect;
      camera.top = half;
      camera.bottom = -half;
      camera.position.set(lookAt.x + Math.sin(yaw) * 16, lookAt.y + 0.68, lookAt.z + Math.cos(yaw) * 16);
      camera.lookAt(lookAt);
      camera.updateProjectionMatrix();
      if (painted !== view.selected) {
        model.paint(view.selected);
        painted = view.selected;
      }
      renderer.render(scene, camera);
      if (fresh) onReady(true);
      fresh = false;
      if (Math.abs(yaw - nextYaw) + Math.abs(magnification - nextZoom) + lookAt.distanceTo(target) > 0.004) {
        animation = requestAnimationFrame(frame);
      }
    }

    const schedule = () => {
      if (!animation && available) animation = requestAnimationFrame(frame);
    };
    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (width && height) renderer.setSize(width, height, false);
      schedule();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const lost = (event: Event) => {
      event.preventDefault();
      available = false;
      onReady(false);
    };
    const restored = () => {
      available = true;
      fresh = true;
      schedule();
    };
    const start = (event: PointerEvent) => {
      down.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (down.size === 2) {
        // A second finger turns the gesture into a pinch and ends any drag.
        drag = null;
        pinch = spread();
        return;
      }
      if (!event.isPrimary || event.button !== 0) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, travelled: 0 };
    };
    const move = (event: PointerEvent) => {
      if (down.has(event.pointerId)) down.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (down.size === 2) {
        const now = spread();
        if (pinch > 0 && now > 0) onInteraction.current.onZoom(now / pinch);
        pinch = now;
        return;
      }
      if (!drag || drag.id !== event.pointerId) return;
      const distance = event.clientX - drag.x;
      const vertical = event.clientY - drag.y;
      if (!drag.travelled && Math.abs(vertical) > Math.abs(distance) + 5) return;
      if (!drag.travelled && Math.abs(distance) < 6) return;
      if (!canvas.hasPointerCapture(event.pointerId)) canvas.setPointerCapture(event.pointerId);
      drag.travelled += Math.abs(distance);
      drag.x = event.clientX;
      drag.y = event.clientY;
      onInteraction.current.onRotate(-distance * 0.008);
    };
    const cancel = (event: PointerEvent) => {
      down.delete(event.pointerId);
      pinch = 0;
      drag = null;
    };
    const wheel = (event: WheelEvent) => {
      // A trackpad pinch arrives as a ctrl-wheel; a plain wheel still scrolls the page.
      if (!event.ctrlKey) return;
      event.preventDefault();
      onInteraction.current.onZoom(Math.exp(-event.deltaY * 0.01));
    };
    const pick = (event: PointerEvent) => {
      down.delete(event.pointerId);
      pinch = 0;
      if (!drag || event.pointerId !== drag.id) return;
      const click = drag.travelled < 6 && Math.abs(event.clientY - drag.y) < 6;
      drag = null;
      if (!click || !available) return;
      const bounds = canvas.getBoundingClientRect();
      raycaster.setFromCamera(new Vector2((event.clientX - bounds.left) / bounds.width * 2 - 1, 1 - (event.clientY - bounds.top) / bounds.height * 2), camera);
      const hits = raycaster.intersectObjects(model.picks);
      const hit = hits.find(({ object }) => object.parent?.visible && object.visible);
      if (hit) onInteraction.current.onPick(hit.object.userData.nodeId);
    };
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    canvas.addEventListener("pointerdown", start);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", pick);
    canvas.addEventListener("pointercancel", cancel);
    canvas.addEventListener("pointerleave", cancel);
    canvas.addEventListener("wheel", wheel, { passive: false });
    controller.current = (next) => { view = next; schedule(); };
    resize();

    return () => {
      controller.current = null;
      if (animation) cancelAnimationFrame(animation);
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      canvas.removeEventListener("pointerdown", start);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", pick);
      canvas.removeEventListener("pointercancel", cancel);
      canvas.removeEventListener("pointerleave", cancel);
      canvas.removeEventListener("wheel", wheel);
      model.dispose();
      renderer.dispose();
    };
  }, [tree, geometry, leaves, palette, recent, onReady]);

  return <canvas ref={canvasRef} className="home-garden-canvas" aria-hidden="true" />;
}
