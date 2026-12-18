/**
 * Draws the island planet into an SVG and moves the camera. It is plain DOM work on purpose: the scene redraws on
 * every animation frame while it turns, and going through React for that would cost a render per frame for nothing.
 * React owns what is selected; this class only shows it and reports clicks.
 *
 * The planet is a unit sphere seen from the front. The camera turns it (yaw, pitch) and scales it (Rk, the radius
 * in pixels) around a screen centre (cx, cy). Flying to an island tips it away from the viewer, so the ground and
 * its shore edge show at an angle with the sea and the horizon behind it, instead of a flat map from straight above.
 */
import { clamp, dot3, inCoast, makeIsland, mulberry32, onSphere, TAU, wrapAngle, type Frame, type IslandShape, type Stand, type Vec3 } from "@/lib/planet/geometry";
import type { PlanetIsland, PlanetModel, PlanetPlant, PlanetView } from "@/lib/planet/model";
import { gardenPlantArt, gardenPlantHeight } from "./gardenArt";
import { KOI, KOI_FIN, KOI_TAIL, koiPose, type KoiColours } from "./koi";
import { PLANET_DEFS, SCENERY } from "./plantArt";
import { DRAW_MS, pencilCopy, shiver, windLean } from "./life";

const NS = "http://www.w3.org/2000/svg";
const f1 = (n: number) => Math.round(n * 10) / 10;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Land stands a little above the sea, so islands have an edge. */
const LAND = 1.014;
/** How far an island tips away when you fly to it. */
const TILT = 0.86;
const PLANT_SCALE = 0.00084;
const TREE_SCALE = 0.00036;
/** The camera may tip the poles towards the viewer this far, and no further. */
const MAX_PITCH = 1.25;

/** Colour of each plant kind's status line and map dot. */
export const KIND_COLOR: Record<PlanetPlant["kind"], string> = {
  none: "#93a3ae",
  seed: "#c9a27a",
  grow: "#8fe39a",
  bloom: "#f6c177",
  green: "#b9ea6c",
  ripe: "#ff8f7e",
  wilt: "#f2a65a",
};

export interface Insets {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface SceneEvents {
  /** An island was clicked or tapped. */
  island(id: string): void;
  /** A plant was clicked, tapped, or chosen with Enter. */
  plant(id: string): void;
  /** Open sea or sky was clicked. */
  ocean(): void;
  /** The selected plant's action bubble was pressed: plant the skill, or water or grow this plant. */
  act(id: string): void;
}

/** What a plant asks for, shown as one icon above it instead of words on the map. */
export type PlantNeed = "plant" | "water" | "grow" | null;

export function needOf(p: PlanetPlant): PlantNeed {
  // An example plant is a picture of what could grow; the real one still waits to be planted.
  if (p.stage === 0 || p.example) return "plant";
  if (p.due || p.wilted) return "water";
  // A ripe tree is done; it asks for nothing until it needs water again.
  return p.stage >= 7 ? null : "grow";
}

const NEED_WORD: Record<Exclude<PlantNeed, null>, string> = { plant: "Plant", water: "Water", grow: "Grow" };
export const NEED_ICON: Record<Exclude<PlantNeed, null>, string> = {
  // A watering can with a drop.
  water:
    '<path d="M-6.5,-2.5h8.5v7.2a1.8,1.8 0 0 1-1.8,1.8h-4.9a1.8,1.8 0 0 1-1.8-1.8z" fill="#6cc7ff"/>' +
    '<path d="M2,-0.6L7.4,-5" stroke="#6cc7ff" stroke-width="1.9" stroke-linecap="round" fill="none"/>' +
    '<path d="M-6.5,-0.8c-3,0-3,4.8,0,4.8" stroke="#6cc7ff" stroke-width="1.5" fill="none"/>' +
    '<path d="M8.6,-2.2c.9,1.3 1.3,2 1.3,2.6a1.3,1.3 0 0 1-2.6,0c0-.6.4-1.3 1.3-2.6z" fill="#bfe8ff"/>',
  // A sun: give it time and practice.
  grow:
    '<circle r="3.4" fill="#ffd36b"/>' +
    '<path d="M0,-7.4v2M0,5.4v2M-7.4,0h2M5.4,0h2M-5.2,-5.2l1.4,1.4M3.8,3.8l1.4,1.4M-5.2,5.2l1.4-1.4M3.8,-3.8l1.4-1.4" stroke="#ffd36b" stroke-width="1.6" stroke-linecap="round"/>',
  // A seed going into the soil.
  plant:
    '<path d="M-7.5,4.6h15" stroke="#c9a27a" stroke-width="1.8" stroke-linecap="round"/>' +
    '<ellipse cx="0" cy="1.6" rx="2.6" ry="1.9" fill="#d9b48a"/>' +
    '<path d="M0,-.2c0-2.4.6-4 2.6-5.4M0,-1.8c-.6-1.6-1.8-2.6-3.6-2.8" stroke="#8fe39a" stroke-width="1.5" stroke-linecap="round" fill="none"/>',
};

interface Cam {
  yaw: number;
  pitch: number;
  Rk: number;
  cx: number;
  cy: number;
  /** How far this view tips the ground away (TILT over an island, 0 over the globe); part of pitch and cy. */
  tilt?: number;
}

/** A flight. Far moves rise to the globe, turn it, and come down again; near ones just glide. */
interface Flight {
  t0: number;
  dur: number;
  f: Cam;
  t: Cam;
  dy: number;
  globe: null | { lnM: number; rise: [number, number]; turn: [number, number]; desc: [number, number] };
}

interface PlantView {
  p: PlanetPlant;
  isl: IslandView;
  u: number;
  v: number;
  g: SVGGElement;
  sw: SVGGElement;
  art: SVGGElement;
  halo: SVGCircleElement;
  ring: SVGEllipseElement;
  hit: SVGRectElement;
  dot: SVGCircleElement;
  lbl: SVGGElement;
  name: SVGTextElement;
  /** The need bubble: an icon over a plant that wants something, with its word when the plant is selected. */
  act: SVGGElement;
  actIcon: SVGGElement;
  actBg: SVGRectElement;
  actWord: SVGTextElement;
  need: PlantNeed;
  h: number;
  sx: number;
  sy: number;
  s: number;
  shown: boolean;
  /** When the pointer last arrived (scene seconds), for the little shake. */
  shiverT: number;
  /** Grew while it was out of sight: draw it in the first time it shows. */
  pendingDraw: boolean;
  /** The draw-in now playing, so a later repaint is not undone when it ends. */
  drawTok: number;
}

interface TreeView extends Stand {
  isl: IslandView;
  g: SVGGElement;
  sw: SVGGElement;
  on: boolean;
  sx: number | null;
  sy: number;
  s: number;
}

interface IslandView {
  shape: IslandShape;
  data: PlanetIsland;
  g: SVGGElement;
  halo: SVGPathElement;
  cliff: SVGPathElement;
  beach: SVGPathElement;
  land: SVGPathElement;
  hill: SVGPathElement;
  walk: SVGPathElement;
  dots: SVGGElement;
  lbl: SVGGElement;
  plants: PlantView[];
  trees: TreeView[];
  vis: boolean;
  zc: number;
}

type StandItem =
  | { kind: "tree"; isl: IslandView; u: number; v: number; g: SVGGElement; obj: TreeView }
  | { kind: "deco"; isl: IslandView; u: number; v: number; g: SVGGElement }
  | { kind: "plant"; isl: IslandView; u: number; v: number; g: SVGGElement; obj: PlantView };

interface Wave {
  p: Vec3;
  e: Vec3;
  ph: number;
  L: number;
}

/** A koi swimming a slow loop in the sea around the island you are looking at. */
interface Fish {
  g: SVGGElement;
  /** The body, turned and squashed with the sea, holding the parts that bend with it. */
  b: SVGGElement;
  body: SVGPathElement;
  clip: SVGPathElement;
  tail: SVGPathElement;
  fins: [SVGPathElement, SVGPathElement];
  eyes: [SVGCircleElement, SVGCircleElement];
  spots: SVGEllipseElement[];
  c: KoiColours;
  /** Loop size, as a multiple of the island's half widths. */
  k: number;
  a0: number;
  spd: number;
  ph: number;
}

/** A bird circling over the island you are looking at, with its shadow on the ground. */
interface Bird {
  g: SVGGElement;
  wing: SVGPathElement;
  line: SVGPathElement;
  shadow: SVGEllipseElement;
  k: number;
  a0: number;
  spd: number;
  /** Height above the ground, in planet radii. */
  h: number;
  ph: number;
}

interface Cloud {
  f: Frame;
  U: number[];
  V: number[];
  g: SVGGElement;
  sh: SVGPathElement;
  p: SVGPathElement;
  spd: number;
}

interface Falling {
  g: SVGGElement;
  t: number;
  dur: number;
  drift: number;
  spin: number;
  x0: number;
  y0: number;
  dist: number;
  petal: boolean;
  plant: PlantView | null;
  tree: TreeView | null;
}

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent?: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  if (parent) parent.appendChild(e);
  return e;
}

function haloOf(p: PlanetPlant): [string, number] {
  if (p.due || p.kind === "wilt") return ["pl-h-amber", 0.6];
  if (p.kind === "bloom") return ["pl-h-gold", 0.55];
  if (p.kind === "ripe") return ["pl-h-red", 0.35];
  if (p.kind === "green") return ["pl-h-teal", 0.25];
  return ["pl-h-teal", 0];
}

/** The planet's layout: the same island ids in the same order always make the same planet. */
const layoutKey = (m: PlanetModel) => m.islands.map((i) => `${i.id}:${i.plants.length}`).join("|");

export class PlanetScene {
  private svg: SVGSVGElement;
  private ev: SceneEvents;
  private L: Record<"stars" | "fish" | "isles" | "stand" | "shadows" | "leaves" | "clouds" | "plants" | "birds" | "labels", SVGGElement>;
  private ocean: SVGCircleElement;
  private atmo: SVGCircleElement;
  private shade: SVGCircleElement;
  private rim: SVGCircleElement;
  private spec: SVGEllipseElement;
  private waves: SVGPathElement;

  private W = 800;
  private H = 600;
  private insets: Insets = { left: 16, top: 16, right: 16, bottom: 16 };
  private RM = false;
  private cam: Cam = { yaw: -0.35, pitch: 0.3, Rk: 300, cx: 400, cy: 300 };
  private CY = 1;
  private SY = 0;
  private CP = 1;
  private SP = 0;
  private anim: Flight | null = null;

  private key = "";
  private islands: IslandView[] = [];
  private byId = new Map<string, IslandView>();
  private plantById = new Map<string, PlantView>();
  private stand: StandItem[] = [];
  private waveList: Wave[] = [];
  private clouds: Cloud[] = [];
  private fish: Fish[] = [];
  private birds: Bird[] = [];
  private falling: Falling[] = [];

  private view: PlanetView = { mode: "overview", islands: [] };
  private hoverId: string | null = null;
  private T = 0;
  private idle = 0;
  private plantsOn = 0;
  private nextLeaf = 2;
  private dirty = true;
  private raf = 0;
  private last = 0;
  private running = true;
  private started = false;

  private ptrs = new Map<number, [number, number]>();
  private dragMoved = false;
  private pinch0: { d: number; k: number } | null = null;
  private vyaw = 0;
  private vpitch = 0;
  private lastMove = 0;
  private ro: ResizeObserver;
  private off: (() => void)[] = [];

  constructor(svg: SVGSVGElement, events: SceneEvents) {
    this.svg = svg;
    this.ev = events;
    svg.innerHTML = "";
    const defs = el("defs", {}, svg);
    defs.innerHTML = PLANET_DEFS;
    const bg = el("g", {}, svg);
    el("rect", { width: "100%", height: "100%", fill: "url(#pl-sky)" }, bg);
    const stars = el("g", {}, bg);
    const globe = el("g", {}, svg);
    this.atmo = el("circle", { fill: "url(#pl-atmo)" }, globe);
    this.ocean = el("circle", { fill: "url(#pl-ocean)" }, globe);
    this.waves = el("path", { fill: "none", stroke: "#bfefff", "stroke-linecap": "round", opacity: 0.32 }, globe);
    const isles = el("g", {}, globe);
    const fish = el("g", { "pointer-events": "none" }, globe);
    const stand = el("g", {}, globe);
    const shadows = el("g", { "pointer-events": "none" }, globe);
    const leaves = el("g", {}, globe);
    const clouds = el("g", {}, globe);
    this.shade = el("circle", { fill: "url(#pl-shade)", "pointer-events": "none" }, globe);
    this.spec = el("ellipse", { fill: "url(#pl-spec)", "pointer-events": "none" }, globe);
    this.rim = el("circle", { fill: "none", stroke: "#9fe6ff", "stroke-opacity": 0.28, "stroke-width": 1.5, "pointer-events": "none" }, globe);
    const plants = el("g", {}, svg);
    const birds = el("g", { "pointer-events": "none" }, svg);
    const labels = el("g", {}, svg);
    this.L = { stars, fish, isles, stand, shadows, leaves, clouds, plants, birds, labels };

    const rnd = mulberry32(99);
    for (let i = 0; i < 150; i++) {
      const s = el("circle", { cx: (rnd() * 100).toFixed(2) + "%", cy: (rnd() * 100).toFixed(2) + "%", r: f1(0.4 + rnd() * rnd() * 1.5), fill: "#e8f4ff", opacity: f1(0.3 + rnd() * 0.6) }, stars);
      if (i % 6 === 0) {
        s.classList.add("pl-twinkle");
        s.style.setProperty("--d", (2.5 + rnd() * 3).toFixed(1) + "s");
        s.style.setProperty("--dl", (-rnd() * 4).toFixed(1) + "s");
      }
    }
    this.makeSea();
    this.makeLife();

    const r = svg.getBoundingClientRect();
    this.W = r.width || 800;
    this.H = r.height || 600;
    this.ro = new ResizeObserver(() => {
      const b = svg.getBoundingClientRect();
      if (!b.width || !b.height || (b.width === this.W && b.height === this.H)) return;
      this.W = b.width;
      this.H = b.height;
      this.refit(0);
    });
    this.ro.observe(svg);
    this.bindInput();
    const vis = () => {
      this.running = !document.hidden;
      if (this.running) this.kick();
    };
    document.addEventListener("visibilitychange", vis);
    this.off.push(() => document.removeEventListener("visibilitychange", vis));
  }

  destroy() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    for (const f of this.off) f();
    this.svg.innerHTML = "";
  }

  setReducedMotion(rm: boolean) {
    this.RM = rm;
    if (rm) {
      for (const f of this.falling) f.g.remove();
      this.falling = [];
    }
    this.kick();
  }

  setInsets(i: Insets) {
    const same = i.left === this.insets.left && i.top === this.insets.top && i.right === this.insets.right && i.bottom === this.insets.bottom;
    this.insets = i;
    if (!same && this.started) this.refit(450);
  }

  /** Builds the islands when the catalog changes, and repaints the plants when only progress changes. */
  setModel(model: PlanetModel) {
    const key = layoutKey(model);
    if (key !== this.key) {
      this.key = key;
      this.build(model);
    } else {
      for (const isl of model.islands) {
        const iv = this.byId.get(isl.id)!;
        iv.data = isl;
        isl.plants.forEach((p, i) => {
          const pv = iv.plants[i];
          const grew = p.stage > pv.p.stage;
          pv.p = p;
          this.paintPlant(pv);
          if (grew) this.drawIn(pv);
        });
        this.paintIsland(iv);
      }
    }
    this.dirty = true;
    this.kick();
  }

  setView(view: PlanetView) {
    const prev = this.view;
    this.view = view;
    const sel = view.mode === "island" ? view.plant : null;
    for (const pv of this.plantById.values()) {
      pv.g.classList.toggle("pl-sel", pv.p.id === sel);
      pv.lbl.classList.toggle("pl-sel", pv.p.id === sel);
      this.paintAct(pv);
    }
    const sameIsland = prev.mode === "island" && view.mode === "island" && prev.island === view.island;
    const sameOverview = prev.mode === "overview" && view.mode === "overview" && prev.islands.join() === view.islands.join();
    if (!this.started) {
      this.started = true;
      Object.assign(this.cam, this.targetCam());
      if (!this.RM && view.mode === "overview") {
        const t = { ...this.cam };
        this.cam.Rk = t.Rk * 0.55;
        this.cam.yaw = t.yaw - 1.4;
        this.flyTo(t, 2000);
      }
    } else if (!sameIsland && !sameOverview) {
      this.idle = 0;
      this.vyaw = this.vpitch = 0;
      this.flyTo(this.targetCam(), 1300);
    }
    this.dirty = true;
    this.kick();
  }

  /** Zoom by a factor, keeping the same view centre. */
  zoom(f: number) {
    this.anim = null;
    this.idle = 0;
    this.flyTo({ ...this.cam, Rk: clamp(this.cam.Rk * f, this.baseR() * 0.7, this.baseR() * 10) }, 350);
  }

  /** Turn the planet by keyboard. */
  turn(dYaw: number, dPitch = 0) {
    this.anim = null;
    this.idle = 0;
    this.cam.yaw += dYaw;
    this.cam.pitch = this.clampP(this.cam.pitch, this.cam.pitch + dPitch);
    this.dirty = true;
    this.kick();
  }

  /** Fly back to what is selected. */
  refit(dur = 500) {
    if (!this.started) return;
    this.flyTo(this.targetCam(), dur);
    this.dirty = true;
    this.kick();
  }

  /** Where a plant stands on screen, or null when it is hidden, so a caller can point at it. */
  plantPoint(id: string): { x: number; y: number } | null {
    const pv = this.plantById.get(id);
    return pv && pv.shown ? { x: pv.sx, y: pv.sy } : null;
  }

  // ---------- building ----------

  private makeSea() {
    let rnd = mulberry32(4242);
    for (let i = 0; i < 120; i++) {
      const z = rnd() * 2 - 1;
      const t = rnd() * TAU;
      const s = Math.sqrt(1 - z * z);
      const p: Vec3 = [s * Math.cos(t), z, s * Math.sin(t)];
      const lon = Math.atan2(p[0], p[2]);
      this.waveList.push({ p, e: [Math.cos(lon), 0, -Math.sin(lon)], ph: rnd() * TAU, L: 0.016 + rnd() * 0.016 });
    }
    rnd = mulberry32(777);
    for (let i = 0; i < 8; i++) {
      const lat = (rnd() - 0.45) * 1.7;
      const lon = rnd() * TAU;
      const f: Frame = {
        c: [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)],
        e: [Math.cos(lon), 0, -Math.sin(lon)],
        n: [-Math.sin(lat) * Math.sin(lon), Math.cos(lat), -Math.sin(lat) * Math.cos(lon)],
      };
      const rx = 0.1 + rnd() * 0.09;
      const ry = rx * (0.38 + rnd() * 0.18);
      const ph = rnd() * TAU;
      const U: number[] = [];
      const V: number[] = [];
      for (let j = 0; j < 36; j++) {
        const t = (j / 36) * TAU;
        const m = 0.82 + 0.3 * Math.pow(Math.abs(Math.sin(2.5 * t + ph)), 0.6) * (Math.sin(t) > 0 ? 1 : 0.35);
        U.push(Math.cos(t) * rx * m);
        V.push(Math.sin(t) * ry * m);
      }
      const g = el("g", {}, this.L.clouds);
      const sh = el("path", { fill: "#000814", opacity: 0.12, transform: "translate(6,9)" }, g);
      const p = el("path", { fill: "#ffffff", "fill-opacity": 0.5 }, g);
      this.clouds.push({ f, U, V, g, sh, p, spd: 0.008 + rnd() * 0.01 });
    }
  }

  /** A few fish and birds. They live around whichever island you are looking at, once you are close. */
  private makeLife() {
    const rnd = mulberry32(5150);
    KOI.forEach((c, i) => {
      const g = el("g", { display: "none" }, this.L.fish);
      el("ellipse", { cx: 2, cy: 5, rx: 13, ry: 3.6, fill: "#04283b", opacity: 0.16 }, g);
      const b = el("g", {}, g);
      const tail = el("path", { d: KOI_TAIL, fill: c.fin, "fill-opacity": 0.72 }, b);
      const fins: [SVGPathElement, SVGPathElement] = [
        el("path", { d: KOI_FIN, fill: c.fin, "fill-opacity": 0.75 }, b),
        el("path", { d: KOI_FIN, fill: c.fin, "fill-opacity": 0.75 }, b),
      ];
      const body = el("path", { fill: c.body }, b);
      // Patches stay inside the body as it bends.
      const clip = el("clipPath", { id: `pl-koi-${i}` }, b);
      const cp = el("path", {}, clip);
      const sg = el("g", { "clip-path": `url(#pl-koi-${i})` }, b);
      const spots = c.spots.map(([, , l, w, col]) => el("ellipse", { rx: l, ry: w / 2, fill: col, opacity: 0.95 }, sg));
      const eyes: [SVGCircleElement, SVGCircleElement] = [el("circle", { r: 0.7, fill: "#141a1f" }, b), el("circle", { r: 0.7, fill: "#141a1f" }, b)];
      // Slow and calm: a few pixels a second, the way koi cruise.
      this.fish.push({ g, b, body, clip: cp, tail, fins, eyes, spots, c, k: 1.4 + rnd() * 0.22, a0: rnd() * TAU, spd: (0.032 + rnd() * 0.02) * (i % 2 ? -1 : 1), ph: rnd() * TAU });
    });
    for (let i = 0; i < 4; i++) {
      const shadow = el("ellipse", { rx: 7, ry: 2.2, fill: "#000", opacity: 0.14, display: "none" }, this.L.shadows);
      const g = el("g", { display: "none" }, this.L.birds);
      const line = el("path", { fill: "none", stroke: "#1d3a44", "stroke-opacity": 0.35, "stroke-width": 3.6, "stroke-linecap": "round", "stroke-linejoin": "round" }, g);
      const wing = el("path", { fill: "none", stroke: "#ffffff", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round" }, g);
      this.birds.push({ g, wing, line, shadow, k: 0.45 + rnd() * 0.75, a0: rnd() * TAU, spd: (0.055 + rnd() * 0.03) * (i % 2 ? 1 : -1), h: 0.045 + rnd() * 0.035, ph: rnd() * TAU });
    }
  }

  private hideLife() {
    for (const f of this.fish) f.g.setAttribute("display", "none");
    for (const b of this.birds) {
      b.g.setAttribute("display", "none");
      b.shadow.setAttribute("display", "none");
    }
  }

  /** Fish and birds around one island, fading in as plants do. */
  private renderLife(iv: IslandView | undefined, ps: number) {
    const op = clamp((this.plantsOn - 0.3) / 0.4, 0, 1);
    if (!iv || !iv.vis || op <= 0) return this.hideLife();
    const I = iv.shape;
    const T = this.T;
    const at = (u: number, v: number, lift: number) => {
      const p = onSphere(I, u, v);
      return this.rotP([p[0] * lift, p[1] * lift, p[2] * lift]);
    };
    for (const f of this.fish) {
      // Cruise, ease off, cruise again: the speed drifts but never stops or turns back.
      const a = f.a0 + T * f.spd + Math.sign(f.spd) * 0.11 * Math.sin(T * 0.23 + f.ph);
      const wob = 1 + 0.05 * Math.sin(T * 0.31 + f.ph);
      const q = at(Math.cos(a) * I.rx * f.k * wob, Math.sin(a) * I.ry * f.k * wob, 1);
      const da = 0.02 * Math.sign(f.spd);
      const q2 = at(Math.cos(a + da) * I.rx * f.k * wob, Math.sin(a + da) * I.ry * f.k * wob, 1);
      const vis = clamp((q[2] - 0.2) / 0.2, 0, 1);
      if (vis <= 0) {
        f.g.setAttribute("display", "none");
        continue;
      }
      const [x, y] = this.scr(q);
      const [x2, y2] = this.scr(q2);
      // The sea is seen at a slant, so squash on screen, then turn the fish within that slant.
      const sq = 0.5 + 0.5 * q[2];
      const deg = (Math.atan2((y2 - y) / sq, x2 - x) * 180) / Math.PI;
      // Now and then a fish swims deeper and fades, then comes back up.
      const dive = 0.4 + 0.6 * clamp(0.5 + Math.sin(T * 0.21 + f.ph) * 1.4, 0, 1);
      const pose = koiPose(f.c, this.RM ? 0 : T * 3.1 + f.ph);
      f.body.setAttribute("d", pose.body);
      f.clip.setAttribute("d", pose.body);
      f.tail.setAttribute("transform", `translate(${f1(pose.tail[0])},${f1(pose.tail[1])}) rotate(${f1(pose.tail[2])}) scale(0.85)`);
      const fin = this.RM ? 0 : 14 * Math.sin(T * 1.7 + f.ph);
      f.fins[0].setAttribute("transform", `translate(${f1(pose.fins[0][0])},${f1(pose.fins[0][1])}) rotate(${f1(fin)})`);
      f.fins[1].setAttribute("transform", `translate(${f1(pose.fins[1][0])},${f1(pose.fins[1][1])}) scale(1,-1) rotate(${f1(fin)})`);
      pose.eyes.forEach(([ex, ey], i) => {
        f.eyes[i].setAttribute("cx", String(f1(ex)));
        f.eyes[i].setAttribute("cy", String(f1(ey)));
      });
      pose.spots.forEach(([sx, sy, sd], i) => f.spots[i].setAttribute("transform", `translate(${f1(sx)},${f1(sy)}) rotate(${f1(sd)})`));
      f.g.removeAttribute("display");
      f.g.setAttribute("transform", `translate(${f1(x)},${f1(y)}) scale(1,${sq.toFixed(3)}) rotate(${f1(deg)}) scale(${(ps * 1.25).toFixed(3)})`);
      f.g.setAttribute("opacity", (op * vis * dive * 0.92).toFixed(2));
    }
    for (const b of this.birds) {
      const a = b.a0 + T * b.spd;
      const u = Math.cos(a) * I.rx * b.k;
      const v = Math.sin(a) * I.ry * b.k * 1.15;
      const q = at(u, v, 1 + b.h);
      const ground = at(u, v, LAND);
      const da = 0.02 * Math.sign(b.spd);
      const q2 = at(Math.cos(a + da) * I.rx * b.k, Math.sin(a + da) * I.ry * b.k * 1.15, 1 + b.h);
      const vis = clamp((q[2] - 0.15) / 0.2, 0, 1);
      if (vis <= 0) {
        b.g.setAttribute("display", "none");
        b.shadow.setAttribute("display", "none");
        continue;
      }
      const [x, y] = this.scr(q);
      const [x2, y2] = this.scr(q2);
      const [gx, gy] = this.scr(ground);
      // Wings stay level, banking a little into the turn, so the bird reads from above at any heading.
      const len = Math.hypot(x2 - x, y2 - y) || 1;
      const deg = (22 * (x2 - x)) / len;
      // Flap in bursts, glide in between.
      // Mostly gliding, with a few slow wing beats now and then.
      const flapping = Math.sin(T * 0.33 + b.ph) > 0.45;
      const wy = this.RM ? 4 : flapping ? 2.5 + 5 * Math.sin(T * 6.5 + b.ph) : 3 + 0.6 * Math.sin(T * 1.2 + b.ph);
      const d = `M-13,${f1(-wy * 0.35 + 1)} Q-7,${f1(-wy - 1)} 0,1.5 Q7,${f1(-wy - 1)} 13,${f1(-wy * 0.35 + 1)}`;
      const s = ps * 1.05;
      b.wing.setAttribute("d", d);
      b.line.setAttribute("d", d);
      b.g.removeAttribute("display");
      b.g.setAttribute("transform", `translate(${f1(x)},${f1(y)}) rotate(${f1(deg)}) scale(${s.toFixed(3)})`);
      b.g.setAttribute("opacity", (op * vis).toFixed(2));
      b.shadow.removeAttribute("display");
      b.shadow.setAttribute("cx", String(f1(gx)));
      b.shadow.setAttribute("cy", String(f1(gy)));
      b.shadow.setAttribute("rx", String(f1(7 * s)));
      b.shadow.setAttribute("ry", String(f1(2.2 * s)));
      b.shadow.setAttribute("opacity", (0.14 * op * vis).toFixed(2));
    }
  }

  private build(model: PlanetModel) {
    for (const k of ["isles", "stand", "plants", "labels", "leaves"] as const) this.L[k].innerHTML = "";
    this.islands = [];
    this.byId.clear();
    this.plantById.clear();
    this.stand = [];
    this.falling = [];
    const n = model.islands.length;
    model.islands.forEach((data, idx) => {
      const shape = makeIsland(data.id, idx, n, data.plants.length);
      const g = el("g", { class: "pl-isl" }, this.L.isles);
      const iv: IslandView = {
        shape,
        data,
        g,
        halo: el("path", { class: "pl-halo", fill: "#6fe0d6", opacity: 0.5 }, g),
        cliff: el("path", { fill: "#9a7a46" }, g),
        beach: el("path", { fill: "#e2cd98" }, g),
        land: el("path", { fill: "url(#pl-land1)" }, g),
        hill: el("path", { fill: "#ffffff", opacity: 0.12 }, g),
        walk: el("path", { fill: "none", stroke: "#f4e2b0", "stroke-opacity": 0.75, "stroke-linecap": "round" }, g),
        dots: el("g", {}, g),
        lbl: el("g", { class: "pl-ilbl" }, this.L.labels),
        plants: [],
        trees: [],
        vis: false,
        zc: 0,
      };
      const lw = data.title.length * 7.3 + 24;
      el("rect", { rx: 12, height: 24, width: f1(lw), x: f1(-lw / 2) }, iv.lbl);
      const t = el("text", { "text-anchor": "middle", y: 16.5 }, iv.lbl);
      t.textContent = data.title;

      for (const tr of shape.trees) {
        const tg = el("g", { class: "pl-tree" });
        const sw = el("g", {}, tg);
        sw.innerHTML = SCENERY[tr.kind];
        const tv: TreeView = { ...tr, isl: iv, g: tg, sw, on: true, sx: null, sy: 0, s: 1 };
        iv.trees.push(tv);
        this.stand.push({ kind: "tree", isl: iv, u: tr.u, v: tr.v, g: tg, obj: tv });
      }
      for (const d of shape.deco) {
        const dg = el("g", { class: "pl-tree" });
        dg.innerHTML = SCENERY[d.kind];
        this.stand.push({ kind: "deco", isl: iv, u: d.u, v: d.v, g: dg });
      }
      data.plants.forEach((p, i) => {
        const [u, v] = shape.spots[i];
        const pg = el("g", { class: "pl-plant", role: "button", tabindex: -1 });
        const lift = el("g", { class: "pl-lift" }, pg);
        const ring = el("ellipse", { class: "pl-ring", cx: 0, cy: 2, rx: 30, ry: 9, fill: "none", stroke: "#7ff0dc", "stroke-width": 2.5 }, lift);
        const halo = el("circle", { class: "pl-halo2", cx: 0, cy: -36, r: 52 }, lift);
        const sw = el("g", {}, lift);
        const art = el("g", {}, sw);
        const hit = el("rect", { x: -30, y: -82, width: 60, height: 90, fill: "transparent" }, lift);
        const lbl = el("g", { class: "pl-clbl" }, this.L.labels);
        const name = el("text", { "text-anchor": "middle", y: 0, class: "pl-ln" }, lbl);
        const dot = el("circle", { class: "pl-dot", r: 3 }, iv.dots);
        const act = el("g", { class: "pl-act", role: "button", tabindex: -1, display: "none" }, this.L.labels);
        const bob = el("g", { class: "pl-bob" }, act);
        const actBg = el("rect", { rx: 15, height: 30, y: -15 }, bob);
        const actIcon = el("g", {}, bob);
        const actWord = el("text", { y: 4.6 }, bob);
        const pv: PlantView = { p, isl: iv, u, v, g: pg, sw, art, halo, ring, hit, dot, lbl, name, act, actIcon, actBg, actWord, need: null, h: 0, sx: 0, sy: 0, s: 1, shown: false, shiverT: -9, pendingDraw: false, drawTok: 0 };
        act.addEventListener("click", (e) => {
          e.stopPropagation();
          if (this.dragMoved) return;
          // On a plant that is not selected the bubble only selects it; the action itself is one press later.
          if (this.isSel(pv)) this.ev.act(pv.p.id);
          else this.ev.plant(pv.p.id);
        });
        act.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (this.isSel(pv)) this.ev.act(pv.p.id);
            else this.ev.plant(pv.p.id);
          }
        });
        pg.addEventListener("pointerenter", (e) => {
          if (e.pointerType === "touch" || this.RM) return;
          if (this.T - pv.shiverT > 0.5) pv.shiverT = this.T;
          this.kick();
        });
        pg.addEventListener("click", (e) => {
          e.stopPropagation();
          if (!this.dragMoved) this.ev.plant(pv.p.id);
        });
        pg.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            this.ev.plant(pv.p.id);
          }
        });
        iv.plants.push(pv);
        this.plantById.set(p.id, pv);
        this.stand.push({ kind: "plant", isl: iv, u, v, g: pg, obj: pv });
        this.paintPlant(pv);
      });
      this.paintIsland(iv);
      this.islands.push(iv);
      this.byId.set(data.id, iv);
    });
    // Back to front within each island; plants go in their own layer above the sea and trees.
    this.stand.sort((a, b) => a.isl.shape.index - b.isl.shape.index || b.v - a.v);
    for (const s of this.stand) (s.kind === "plant" ? this.L.plants : this.L.stand).appendChild(s.g);
  }

  private paintPlant(pv: PlantView) {
    const p = pv.p;
    pv.art.innerHTML = gardenPlantArt(p);
    const h = gardenPlantHeight(p);
    const hw = Math.max(26, h * 0.42);
    pv.halo.setAttribute("cy", String(f1(-h * 0.55)));
    pv.halo.setAttribute("r", String(f1(Math.max(34, h * 0.62))));
    pv.hit.setAttribute("x", String(f1(-hw)));
    pv.hit.setAttribute("width", String(f1(hw * 2)));
    pv.hit.setAttribute("y", String(f1(-h - 8)));
    pv.hit.setAttribute("height", String(f1(h + 16)));
    pv.ring.setAttribute("rx", String(f1(Math.max(24, hw * 0.95))));
    const [hid, ho] = haloOf(p);
    pv.halo.setAttribute("fill", `url(#${hid})`);
    pv.g.style.setProperty("--ho", String(ho));
    pv.g.classList.toggle("pl-needs", p.due || p.wilted);
    pv.g.classList.toggle("pl-none", p.stage === 0);
    // The map shows only the name: the plant's own look is its stage, and the bubble is what it needs.
    pv.g.setAttribute("aria-label", `${p.title}, ${p.line}`);
    pv.name.textContent = p.title;
    pv.h = h;
    pv.need = needOf(p);
    pv.act.classList.toggle("pl-act-due", pv.need === "water");
    if (pv.need) pv.actIcon.innerHTML = NEED_ICON[pv.need];
    this.paintAct(pv);
    pv.dot.setAttribute("fill", p.due ? KIND_COLOR.wilt : KIND_COLOR[p.kind]);
  }

  /**
   * The plant sketches itself in pencil and is then coloured in, as a drawing would be: the moment a learner sees a
   * stage they earned. Nothing plays with reduced motion.
   */
  private drawIn(pv: PlantView) {
    if (this.RM) return;
    const art = gardenPlantArt(pv.p);
    const tok = ++pv.drawTok;
    pv.art.innerHTML = `<g class="pl-pencil">${pencilCopy(art)}</g><g class="pl-colour">${art}</g>`;
    pv.g.classList.add("pl-drawing");
    window.setTimeout(() => {
      if (pv.drawTok !== tok) return;
      pv.g.classList.remove("pl-drawing");
      pv.art.innerHTML = gardenPlantArt(pv.p);
    }, DRAW_MS);
  }

  /** Plants that grew since the learner was last here: each draws itself in the first time it is seen. */
  grow(ids: string[]) {
    for (const id of ids) {
      const pv = this.plantById.get(id);
      if (!pv) continue;
      if (pv.shown) this.drawIn(pv);
      else pv.pendingDraw = true;
    }
    this.kick();
  }

  private isSel(pv: PlantView) {
    return this.view.mode === "island" && this.view.plant === pv.p.id;
  }

  /** A selected plant's bubble carries its word; any other is the icon alone. */
  private paintAct(pv: PlantView) {
    if (!pv.need) return;
    const sel = this.isSel(pv);
    const word = NEED_WORD[pv.need];
    pv.act.classList.toggle("pl-sel", sel);
    pv.act.setAttribute("aria-label", `${word}: ${pv.p.title}`);
    if (sel) {
      const w = 40 + word.length * 7.6;
      pv.actBg.setAttribute("x", String(f1(-w / 2)));
      pv.actBg.setAttribute("width", String(f1(w)));
      pv.actIcon.setAttribute("transform", `translate(${f1(-w / 2 + 17)},0)`);
      pv.actWord.setAttribute("x", String(f1(-w / 2 + 31)));
      pv.actWord.textContent = word;
    } else {
      pv.actBg.setAttribute("x", "-14");
      pv.actBg.setAttribute("width", "28");
      pv.actBg.setAttribute("rx", "14");
      pv.actBg.setAttribute("height", "28");
      pv.actBg.setAttribute("y", "-14");
      pv.actIcon.removeAttribute("transform");
      pv.actWord.textContent = "";
    }
    if (sel) {
      pv.actBg.setAttribute("rx", "15");
      pv.actBg.setAttribute("height", "30");
      pv.actBg.setAttribute("y", "-15");
    }
  }

  private paintIsland(iv: IslandView) {
    const p = iv.data.progress;
    iv.land.setAttribute("fill", `url(#pl-land${p < 0.2 ? 0 : p < 0.55 ? 1 : 2})`);
    // Trees fill in as the island grows.
    const nT = p < 0.2 ? 1 : p < 0.45 ? 2 : iv.trees.length;
    iv.trees.forEach((t, i) => (t.on = i < nT));
    iv.g.setAttribute("data-due", iv.data.due ? "true" : "false");
  }

  // ---------- camera ----------

  private phone() {
    return this.W < 640;
  }

  private rect() {
    const i = this.insets;
    return { x0: i.left, x1: Math.max(i.left + 120, this.W - i.right), y0: i.top, y1: Math.max(i.top + 120, this.H - i.bottom) };
  }

  private baseR() {
    const r = this.rect();
    return Math.max(90, Math.min(r.x1 - r.x0, r.y1 - r.y0) * 0.44);
  }

  private targetCam(): Cam {
    const r = this.rect();
    const v = this.view;
    if (v.mode === "island") {
      const iv = this.byId.get(v.island);
      if (iv) return this.focusCam(iv);
    }
    const base: Cam = { yaw: this.cam.yaw, pitch: 0.3, Rk: this.baseR(), cx: (r.x0 + r.x1) / 2, cy: (r.y0 + r.y1) / 2 };
    if (v.mode === "overview" && v.islands.length) {
      // Face the middle of the chosen islands.
      const m: Vec3 = [0, 0, 0];
      for (const id of v.islands) {
        const iv = this.byId.get(id);
        if (iv) for (let k = 0; k < 3; k++) m[k] += iv.shape.c[k];
      }
      const len = Math.hypot(m[0], m[1], m[2]);
      if (len > 1e-6) {
        const lat = Math.asin(clamp(m[1] / len, -1, 1));
        const lon = Math.atan2(m[0], m[2]);
        return { ...base, yaw: -lon, pitch: clamp(lat, -MAX_PITCH, MAX_PITCH), Rk: base.Rk * (v.islands.length === 1 ? 1.6 : 1.15) };
      }
    }
    return base;
  }

  private focusCam(iv: IslandView): Cam {
    const I = iv.shape;
    const r = this.rect();
    const rw = r.x1 - r.x0;
    const rh = r.y1 - r.y0;
    const Rk = Math.max(this.baseR() * 1.8, Math.min((0.92 * rw) / (2.5 * I.rx), (0.86 * rh - 130) / (2.5 * I.ry * Math.cos(TILT))));
    const ty = (r.y0 + r.y1) / 2 + Math.min(54, rh * 0.1);
    // Look from above the island's southern shore, so the ground tips away and the horizon shows behind it.
    return { yaw: -I.lon, pitch: I.lat - TILT, Rk, cx: (r.x0 + r.x1) / 2, cy: ty + Math.sin(TILT) * Rk * LAND, tilt: TILT };
  }

  private clampP(o: number, n: number) {
    return Math.abs(n) <= MAX_PITCH || Math.abs(n) < Math.abs(o) ? n : o;
  }

  private flyTo(t: Cam, dur: number) {
    if (this.RM || dur <= 0) {
      Object.assign(this.cam, { tilt: 0 }, t);
      this.anim = null;
      this.dirty = true;
      this.kick();
      return;
    }
    const f = { tilt: 0, ...this.cam };
    const to = { tilt: 0, ...t };
    const dy = wrapAngle(to.yaw - f.yaw);
    const ang = Math.hypot(dy, to.pitch + to.tilt - (f.pitch + f.tilt));
    let globe: Flight["globe"] = null;
    let d = dur;
    if (ang >= 0.2) {
      // Rise until the whole globe shows, turn it to the new place, then come down: you always see where you go.
      const lnF = Math.log(f.Rk), lnT = Math.log(to.Rk);
      const lnM = Math.log(Math.min(f.Rk, to.Rk, this.baseR() * 1.25));
      const ra = lnF - lnM, rc = lnT - lnM, ta = ang * 0.9;
      const tot = ra + ta + rc;
      const ov = 0.08;
      const a1 = ra / tot, a2 = (ra + ta) / tot;
      globe = {
        lnM,
        rise: [0, Math.max(0.05, a1 + ov)],
        turn: [Math.max(0, a1 - ov), Math.min(1, a2 + ov)],
        desc: [Math.min(0.95, a2 - ov), 1],
      };
      d = Math.min(3400, Math.max(dur, 700 + 420 * (ra + rc) + 380 * ang));
    }
    this.anim = { t0: performance.now(), dur: d, f, t: to, dy, globe };
    this.kick();
  }

  private stepCam(now: number) {
    const A = this.anim;
    if (!A) return;
    const q = clamp((now - A.t0) / A.dur, 0, 1);
    const e = ease(q);
    const c = this.cam;
    const f = A.f, t = A.t;
    const tf = f.tilt ?? 0, tt = t.tilt ?? 0;
    // Where the view centre would be with no tilt; the tilt then pushes it down by the tipped ground's height.
    const bf = f.cy - Math.sin(tf) * f.Rk * LAND;
    const bt = t.cy - Math.sin(tt) * t.Rk * LAND;
    const G = A.globe;
    if (!G) {
      c.yaw = f.yaw + A.dy * e;
      c.pitch = f.pitch + (t.pitch - f.pitch) * e;
      c.Rk = Math.exp(Math.log(f.Rk) + (Math.log(t.Rk) - Math.log(f.Rk)) * e);
      c.tilt = tf + (tt - tf) * e;
    } else {
      const ph = ([a, b]: [number, number]) => ease(clamp((q - a) / Math.max(1e-3, b - a), 0, 1));
      const rise = ph(G.rise), turn = ph(G.turn), desc = ph(G.desc);
      const P0 = f.pitch + tf, P1 = t.pitch + tt;
      c.Rk = Math.exp(Math.log(f.Rk) + (G.lnM - Math.log(f.Rk)) * rise + (Math.log(t.Rk) - G.lnM) * desc);
      c.yaw = f.yaw + A.dy * turn;
      c.tilt = tf * (1 - rise) + tt * desc;
      c.pitch = P0 + (P1 - P0) * turn - c.tilt;
    }
    c.cx = f.cx + (t.cx - f.cx) * e;
    c.cy = bf + (bt - bf) * e + Math.sin(c.tilt) * c.Rk * LAND;
    this.dirty = true;
    if (q >= 1) {
      Object.assign(c, t);
      this.anim = null;
    }
  }

  private setRot() {
    this.CY = Math.cos(this.cam.yaw);
    this.SY = Math.sin(this.cam.yaw);
    this.CP = Math.cos(this.cam.pitch);
    this.SP = Math.sin(this.cam.pitch);
  }

  private rotP(p: Vec3): Vec3 {
    const x1 = p[0] * this.CY + p[2] * this.SY;
    const z1 = -p[0] * this.SY + p[2] * this.CY;
    return [x1, p[1] * this.CP - z1 * this.SP, p[1] * this.SP + z1 * this.CP];
  }

  private scr(q: Vec3, s = 1): [number, number] {
    return [this.cam.cx + q[0] * this.cam.Rk * s, this.cam.cy - q[1] * this.cam.Rk * s];
  }

  private standXY(I: IslandShape, u: number, v: number): [number, number, number] {
    const q = this.rotP(onSphere(I, u, v));
    return [this.cam.cx + q[0] * this.cam.Rk * LAND, this.cam.cy - q[1] * this.cam.Rk * LAND, q[2]];
  }

  private ringD(I: IslandShape, f: number, ox = 0, oy = 0, rad = LAND) {
    let d = "";
    let any = false;
    const R = this.cam.Rk;
    for (let i = 0; i < I.U.length; i++) {
      const q = this.rotP(onSphere(I, ox + I.U[i] * f, oy + I.V[i] * f));
      let x = q[0] * rad;
      let y = q[1] * rad;
      if (q[2] < 0) {
        const l = Math.hypot(x, y) || 1;
        x /= l;
        y /= l;
      } else any = true;
      d += (i ? "L" : "M") + f1(this.cam.cx + x * R) + "," + f1(this.cam.cy - y * R);
    }
    return any ? d + "Z" : "";
  }

  private walkD(iv: IslandView) {
    const ps = iv.plants.map((p) => [p.u, p.v + 0.004]);
    if (ps.length < 2) return "";
    const pts: number[][] = [];
    for (let i = 0; i < ps.length - 1; i++) {
      const p0 = ps[Math.max(0, i - 1)], p1 = ps[i], p2 = ps[i + 1], p3 = ps[Math.min(ps.length - 1, i + 2)];
      for (let s = 0; s < 8; s++) {
        const t = s / 8, t2 = t * t, t3 = t2 * t;
        const cr = (k: number) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
        pts.push([cr(0), cr(1)]);
      }
    }
    pts.push(ps[ps.length - 1]);
    return "M" + pts.map((p) => { const s = this.scr(this.rotP(onSphere(iv.shape, p[0], p[1])), LAND); return f1(s[0]) + "," + f1(s[1]); }).join(" L");
  }

  private plantScale() {
    return Math.min(1.4, this.cam.Rk * PLANT_SCALE * (this.phone() ? 1.45 : 1));
  }

  private treeScale() {
    return clamp(this.cam.Rk * TREE_SCALE * (this.phone() ? 1.3 : 1) * 1.9, 0.2, 1.5);
  }

  // ---------- drawing ----------

  private render() {
    this.setRot();
    const { Rk: R, cx, cy } = this.cam;
    for (const c of [this.ocean, this.shade, this.rim]) {
      c.setAttribute("cx", String(f1(cx)));
      c.setAttribute("cy", String(f1(cy)));
      c.setAttribute("r", String(f1(R)));
    }
    this.atmo.setAttribute("cx", String(f1(cx)));
    this.atmo.setAttribute("cy", String(f1(cy)));
    this.atmo.setAttribute("r", String(f1(R * 1.1)));
    this.spec.setAttribute("cx", String(f1(cx - R * 0.38)));
    this.spec.setAttribute("cy", String(f1(cy - R * 0.42)));
    this.spec.setAttribute("rx", String(f1(R * 0.42)));
    this.spec.setAttribute("ry", String(f1(R * 0.3)));
    const zf = R / this.baseR();
    this.plantsOn = clamp((zf - 2.3) / 1.3, 0, 1);
    const plantsOn = this.plantsOn;
    const breath = this.RM ? 0 : 0.035 * Math.sin(this.T * 1.1);
    const ps = this.plantScale();
    const ts = this.treeScale();
    const phone = this.phone();
    const v = this.view;
    const focus = v.mode === "island" ? v.island : null;
    const lit = new Set(v.mode === "overview" ? v.islands : focus ? [focus] : []);
    const sel = v.mode === "island" ? v.plant : null;

    for (const iv of this.islands) {
      const I = iv.shape;
      const qc = this.rotP(I.c);
      iv.zc = qc[2];
      if (qc[2] < -0.3) {
        iv.g.setAttribute("display", "none");
        iv.lbl.setAttribute("display", "none");
        iv.vis = false;
        continue;
      }
      iv.vis = true;
      iv.g.removeAttribute("display");
      iv.g.setAttribute("opacity", clamp((qc[2] + 0.12) / 0.3, 0, 1).toFixed(2));
      iv.halo.setAttribute("d", this.ringD(I, 1.34 + breath + 0.02 * Math.sin(I.ph), 0, 0, 1));
      iv.cliff.setAttribute("d", this.ringD(I, 1.0, 0, 0, 1.0));
      iv.beach.setAttribute("d", this.ringD(I, 0.985));
      iv.land.setAttribute("d", this.ringD(I, 0.9));
      iv.hill.setAttribute("d", this.ringD(I, 0.42, I.hill[0], I.hill[1]));
      const showWalk = plantsOn > 0 && qc[2] > 0.3;
      iv.walk.setAttribute("d", showWalk ? this.walkD(iv) : "");
      if (showWalk) {
        const w = Math.max(1.5, R * 0.0028);
        iv.walk.setAttribute("stroke-width", String(f1(w)));
        iv.walk.setAttribute("stroke-dasharray", f1(w * 0.2) + " " + f1(w * 2.6));
        iv.walk.setAttribute("opacity", plantsOn.toFixed(2));
      }
      const dOp = 1 - plantsOn;
      iv.dots.setAttribute("opacity", dOp.toFixed(2));
      if (dOp > 0) {
        for (const pv of iv.plants) {
          const p = this.standXY(I, pv.u, pv.v);
          pv.dot.setAttribute("cx", String(f1(p[0])));
          pv.dot.setAttribute("cy", String(f1(p[1])));
          pv.dot.setAttribute("r", String(f1(clamp(R * 0.0095, 2.2, 6))));
        }
      }
      const lp = this.standXY(I, 0, -I.ry * 1.18);
      const lop = clamp((qc[2] - 0.3) / 0.25, 0, 1) * (1 - clamp(plantsOn * 2, 0, 1));
      if (lop > 0.01) {
        iv.lbl.removeAttribute("display");
        iv.lbl.setAttribute("transform", `translate(${f1(lp[0])},${f1(lp[1] + 6)})`);
        iv.lbl.setAttribute("opacity", lop.toFixed(2));
      } else iv.lbl.setAttribute("display", "none");
      const on = lit.has(iv.data.id);
      iv.g.classList.toggle("pl-on", on);
      iv.g.classList.toggle("pl-hov", iv.data.id === this.hoverId);
      iv.lbl.classList.toggle("pl-hov", iv.data.id === this.hoverId || on);
    }

    for (const s of this.stand) {
      const iv = s.isl;
      const I = iv.shape;
      if (!iv.vis || (s.kind === "tree" && !s.obj.on)) {
        s.g.setAttribute("display", "none");
        if (s.kind === "plant") this.hidePlant(s.obj);
        if (s.kind === "tree") s.obj.sx = null;
        continue;
      }
      const p = this.standXY(I, s.u, s.v);
      const dk = 1 - (0.12 * s.v) / I.ry; // farther things a little smaller
      if (s.kind === "deco") {
        const op = plantsOn * clamp((p[2] - 0.35) / 0.2, 0, 1);
        if (op <= 0) {
          s.g.setAttribute("display", "none");
          continue;
        }
        s.g.removeAttribute("display");
        s.g.setAttribute("transform", `translate(${f1(p[0])},${f1(p[1])}) scale(${(ps * dk).toFixed(3)})`);
        s.g.setAttribute("opacity", op.toFixed(2));
      } else if (s.kind === "tree") {
        const op = clamp(p[2] / 0.15, 0, 1);
        if (op <= 0) {
          s.g.setAttribute("display", "none");
          s.obj.sx = null;
          continue;
        }
        s.g.removeAttribute("display");
        s.g.setAttribute("transform", `translate(${f1(p[0])},${f1(p[1])}) scale(${(ts * dk).toFixed(3)})`);
        s.g.setAttribute("opacity", op.toFixed(2));
        if (!this.RM) s.obj.sw.setAttribute("transform", `rotate(${f1(0.45 * windLean(this.T, s.u / s.isl.shape.rx) + 0.6 * Math.sin(this.T * s.obj.w + s.obj.ph))})`);
        s.obj.sx = p[0];
        s.obj.sy = p[1];
        s.obj.s = ts;
      } else {
        const pv = s.obj;
        const op = plantsOn * clamp((p[2] - 0.35) / 0.2, 0, 1);
        if (op <= 0) {
          s.g.setAttribute("display", "none");
          this.hidePlant(pv);
          continue;
        }
        const sc = ps * dk;
        s.g.removeAttribute("display");
        s.g.setAttribute("transform", `translate(${f1(p[0])},${f1(p[1])}) scale(${sc.toFixed(3)})`);
        s.g.setAttribute("opacity", op.toFixed(2));
        // Plants lean in the island's wind, taller ones a little less, and shake when the pointer arrives.
        if (!this.RM) {
          const k = 1.25 - 0.45 * clamp(pv.h / 150, 0, 1);
          pv.sw.setAttribute("transform", `rotate(${f1(k * windLean(this.T, pv.u / pv.isl.shape.rx) + shiver(this.T - pv.shiverT))})`);
        }
        if (!pv.shown) {
          pv.g.setAttribute("tabindex", "0");
          if (pv.pendingDraw) {
            pv.pendingDraw = false;
            this.drawIn(pv);
          }
        }
        pv.shown = true;
        pv.sx = p[0];
        pv.sy = p[1];
        pv.s = sc;
        const isSel = pv.p.id === sel;
        const showL = (!phone || isSel) && op > 0.5;
        if (showL) {
          pv.lbl.removeAttribute("display");
          pv.lbl.setAttribute("transform", `translate(${f1(p[0])},${f1(p[1] + 18 + 8 * sc)})`);
          pv.lbl.setAttribute("opacity", op.toFixed(2));
        } else pv.lbl.setAttribute("display", "none");
        // A plant that needs water always shows it; the others show their bubble once you choose them.
        const showA = !!pv.need && op > 0.5 && (isSel || pv.need === "water");
        if (showA) {
          if (pv.act.hasAttribute("display")) {
            pv.act.removeAttribute("display");
            pv.act.setAttribute("tabindex", "0");
          }
          const top = p[1] - pv.h * sc * (isSel ? 1.06 : 1) - (isSel ? 18 : 16);
          pv.act.setAttribute("transform", `translate(${f1(p[0])},${f1(top)})`);
          pv.act.setAttribute("opacity", op.toFixed(2));
        } else if (!pv.act.hasAttribute("display")) {
          pv.act.setAttribute("display", "none");
          pv.act.setAttribute("tabindex", "-1");
        }
      }
    }

    if (zf < 9) {
      let d = "";
      for (const w of this.waveList) {
        const L = w.L * (this.RM ? 1 : 0.75 + 0.35 * Math.sin(this.T * 1.4 + w.ph));
        const a = this.rotP([w.p[0] - w.e[0] * L, w.p[1], w.p[2] - w.e[2] * L]);
        const b = this.rotP([w.p[0] + w.e[0] * L, w.p[1], w.p[2] + w.e[2] * L]);
        if (a[2] < 0.12 || b[2] < 0.12) continue;
        const A = this.scr(a), B = this.scr(b);
        const W = this.W, H = this.H;
        if ((A[0] < -50 && B[0] < -50) || (A[0] > W + 50 && B[0] > W + 50) || (A[1] < -50 && B[1] < -50) || (A[1] > H + 50 && B[1] > H + 50)) continue;
        d += "M" + f1(A[0]) + "," + f1(A[1]) + "L" + f1(B[0]) + "," + f1(B[1]);
      }
      this.waves.setAttribute("d", d);
      this.waves.setAttribute("stroke-width", String(f1(clamp(R / 300, 1, 2.6))));
    } else this.waves.setAttribute("d", "");

    // Clouds drift a little faster than the ground, and clear away as you come in close.
    const cOp = clamp(1 - (zf - 1.25) / 0.9, 0, 1);
    for (const C of this.clouds) {
      if (cOp <= 0) {
        C.g.setAttribute("display", "none");
        continue;
      }
      const dl = this.RM ? 0 : this.T * C.spd;
      const cd = Math.cos(dl), sd = Math.sin(dl);
      const turn = (p: Vec3) => this.rotP([p[0] * cd + p[2] * sd, p[1], -p[0] * sd + p[2] * cd]);
      const qc = turn(C.f.c);
      if (qc[2] < -0.1) {
        C.g.setAttribute("display", "none");
        continue;
      }
      let d = "";
      for (let j = 0; j < C.U.length; j++) {
        const q = turn(onSphere(C.f, C.U[j], C.V[j]));
        let x = q[0] * 1.035, y = q[1] * 1.035;
        if (q[2] < 0) {
          const l = Math.hypot(x, y) || 1;
          x /= l;
          y /= l;
        }
        d += (j ? "L" : "M") + f1(cx + x * R) + "," + f1(cy - y * R);
      }
      C.g.removeAttribute("display");
      C.g.setAttribute("opacity", (cOp * clamp((qc[2] + 0.1) / 0.35, 0, 1)).toFixed(2));
      C.p.setAttribute("d", d + "Z");
      C.sh.setAttribute("d", d + "Z");
    }

    let near: IslandView | undefined = focus ? this.byId.get(focus) : undefined;
    if (!near && plantsOn > 0) for (const iv of this.islands) if (iv.vis && (!near || iv.zc > near.zc)) near = iv;
    this.renderLife(near, ps);
  }

  private hidePlant(pv: PlantView) {
    pv.lbl.setAttribute("display", "none");
    pv.act.setAttribute("display", "none");
    if (pv.shown) pv.g.setAttribute("tabindex", "-1");
    pv.shown = false;
  }

  // ---------- falling leaves and petals ----------

  private spawnLeaf() {
    if (this.falling.length >= 5) return;
    const v = this.view;
    const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
    let pool: TreeView[];
    if (v.mode === "island" && this.plantsOn > 0.5) {
      const iv = this.byId.get(v.island);
      if (!iv) return;
      const blooms = iv.plants.filter((p) => p.p.stage === 5 && !p.p.wilted && p.shown);
      if (blooms.length && Math.random() < 0.35) return this.addFall({ petal: true, plant: pick(blooms), tree: null });
      const fruit = iv.plants.filter((p) => p.p.stage >= 6 && p.shown);
      if (fruit.length && Math.random() < 0.3) return this.addFall({ petal: false, plant: pick(fruit), tree: null });
      pool = iv.trees.filter((t) => t.on && t.sx != null);
    } else pool = this.islands.filter((i) => i.vis && i.zc > 0.45).flatMap((i) => i.trees.filter((t) => t.on && t.sx != null));
    if (pool.length) this.addFall({ petal: false, plant: null, tree: pick(pool) });
  }

  private addFall(o: { petal: boolean; plant: PlantView | null; tree: TreeView | null }) {
    const g = el("g", {}, this.L.leaves);
    const LEAF = "M0,0 C6,-7 18,-8 30,0 C18,8 6,7 0,0Z";
    let x0: number, y0: number, dist: number;
    if (o.petal) {
      el("ellipse", { rx: 4.5, ry: 7, fill: "#ffe8de" }, g);
      const h = gardenPlantHeight({ stage: 5 });
      x0 = (Math.random() - 0.5) * 36;
      y0 = -h * 0.7;
      dist = h * 0.75;
    } else if (o.plant) {
      el("path", { d: LEAF, fill: "url(#pl-leaf-b)", transform: "translate(-15,0)" }, g);
      const h = gardenPlantHeight(o.plant.p);
      x0 = (Math.random() - 0.5) * 40;
      y0 = -h * 0.62;
      dist = h * 0.7;
    } else {
      const autumn = Math.random() < 0.4;
      el("path", { d: LEAF, fill: autumn ? (Math.random() < 0.5 ? "#e7b54a" : "#d9893a") : "url(#pl-leaf-b)", transform: "translate(-15,0)" }, g);
      x0 = (Math.random() - 0.5) * 28;
      y0 = -58 - Math.random() * 14;
      dist = 78 + Math.random() * 24;
    }
    this.falling.push({ ...o, g, t: 0, dur: 4.2 + Math.random() * 1.6, drift: (Math.random() - 0.5) * 46, spin: (Math.random() - 0.5) * 2, x0, y0, dist });
  }

  private stepLeaves(dt: number) {
    if (this.RM) return;
    this.nextLeaf -= dt;
    if (this.nextLeaf <= 0) {
      this.spawnLeaf();
      this.nextLeaf = this.view.mode === "island" ? 1.4 + Math.random() * 1.8 : 2.4 + Math.random() * 2.5;
    }
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      f.t += dt;
      const q = f.t / f.dur;
      let bx: number, by: number, s: number;
      if (f.plant) {
        if (!f.plant.shown || this.plantsOn < 0.3) {
          f.g.remove();
          this.falling.splice(i, 1);
          continue;
        }
        bx = f.plant.sx;
        by = f.plant.sy;
        s = f.plant.s;
      } else {
        const t = f.tree!;
        if (t.sx == null || !t.on) {
          f.g.remove();
          this.falling.splice(i, 1);
          continue;
        }
        bx = t.sx;
        by = t.sy;
        s = t.s;
      }
      const x = bx + (f.x0 + f.drift * q + Math.sin(q * 9 + f.spin) * 9) * s;
      const y = by + (f.y0 + q * f.dist) * s;
      const sc = s * (f.petal ? 1 : 0.5);
      f.g.setAttribute("transform", `translate(${f1(x)},${f1(y)}) rotate(${f1(Math.sin(q * 7 + f.spin) * 55 + q * 120)}) scale(${sc.toFixed(3)})`);
      f.g.setAttribute("opacity", (q < 0.12 ? q / 0.12 : 1 - Math.max(0, (q - 0.7) / 0.3)).toFixed(2));
      if (q >= 1) {
        f.g.remove();
        this.falling.splice(i, 1);
      }
    }
  }

  // ---------- input ----------

  private local(e: { clientX: number; clientY: number }): [number, number] {
    const r = this.svg.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  /** What is under a screen point: an island, the sea, or nothing (off the planet). */
  private hit(sx: number, sy: number): IslandView | "ocean" | null {
    this.setRot();
    const x = (sx - this.cam.cx) / this.cam.Rk;
    const y = -(sy - this.cam.cy) / this.cam.Rk;
    const rr = x * x + y * y;
    if (rr > 1) return null;
    const z2 = Math.sqrt(1 - rr);
    const yw = y * this.CP + z2 * this.SP;
    const z1 = -y * this.SP + z2 * this.CP;
    const p: Vec3 = [x * this.CY - z1 * this.SY, yw, x * this.SY + z1 * this.CY];
    for (const iv of this.islands) {
      const I = iv.shape;
      if (dot3(p, I.c) < 0.8) continue;
      if (inCoast(I, dot3(p, I.e), dot3(p, I.n), 1.18)) return iv;
    }
    return "ocean";
  }

  private bindInput() {
    const svg = this.svg;
    const on = <K extends keyof SVGElementEventMap>(type: K, fn: (e: SVGElementEventMap[K]) => void, opts?: AddEventListenerOptions) => {
      svg.addEventListener(type, fn as EventListener, opts);
      this.off.push(() => svg.removeEventListener(type, fn as EventListener, opts));
    };
    on("pointerdown", (e) => {
      this.ptrs.set(e.pointerId, this.local(e));
      this.dragMoved = false;
      this.anim = null;
      this.vyaw = this.vpitch = 0;
      this.idle = 0;
      if (this.ptrs.size === 2) {
        const [a, b] = [...this.ptrs.values()];
        this.pinch0 = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: this.cam.Rk };
      }
    });
    on("pointermove", (e) => {
      const pt = this.local(e);
      if (!this.ptrs.has(e.pointerId)) {
        if (e.pointerType === "touch") return;
        const h = this.hit(pt[0], pt[1]);
        const id = h && h !== "ocean" && this.plantsOn < 0.9 ? h.data.id : null;
        if (id !== this.hoverId) {
          this.hoverId = id;
          svg.classList.toggle("pl-hovering", !!id);
          this.dirty = true;
          this.kick();
        }
        return;
      }
      const prev = this.ptrs.get(e.pointerId)!;
      const dx = pt[0] - prev[0], dy = pt[1] - prev[1];
      this.ptrs.set(e.pointerId, pt);
      this.idle = 0;
      if (this.ptrs.size === 2 && this.pinch0) {
        const [a, b] = [...this.ptrs.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        this.cam.Rk = clamp((this.pinch0.k * d) / this.pinch0.d, this.baseR() * 0.7, this.baseR() * 10);
        this.dirty = true;
        this.dragMoved = true;
        this.kick();
        return;
      }
      if (!this.dragMoved && Math.hypot(dx, dy) < 3) return;
      this.dragMoved = true;
      svg.classList.add("pl-dragging");
      if (!svg.hasPointerCapture(e.pointerId)) svg.setPointerCapture(e.pointerId);
      const ky = dx / this.cam.Rk, kp = dy / this.cam.Rk;
      this.cam.yaw += ky;
      this.cam.pitch = this.clampP(this.cam.pitch, this.cam.pitch + kp);
      const now = performance.now();
      const dt = Math.max(8, now - this.lastMove) / 1000;
      this.lastMove = now;
      this.vyaw = ky / dt;
      this.vpitch = kp / dt;
      this.dirty = true;
      this.kick();
    });
    const up = (e: PointerEvent) => {
      this.ptrs.delete(e.pointerId);
      if (this.ptrs.size < 2) this.pinch0 = null;
      svg.classList.remove("pl-dragging");
      if (performance.now() - this.lastMove > 80) this.vyaw = this.vpitch = 0;
      setTimeout(() => (this.dragMoved = false), 0);
      this.kick();
    };
    on("pointerup", up);
    on("pointercancel", up);
    on("pointerleave", () => {
      if (this.hoverId) {
        this.hoverId = null;
        svg.classList.remove("pl-hovering");
        this.dirty = true;
        this.kick();
      }
    });
    on("click", (e) => {
      if (this.dragMoved) return;
      const [x, y] = this.local(e);
      const h = this.hit(x, y);
      if (h && h !== "ocean") this.ev.island(h.data.id);
      else this.ev.ocean();
    });
    on(
      "wheel",
      (e) => {
        e.preventDefault();
        this.anim = null;
        this.idle = 0;
        this.cam.Rk = clamp(this.cam.Rk * Math.exp(-e.deltaY * 0.0015), this.baseR() * 0.7, this.baseR() * 10);
        this.dirty = true;
        this.kick();
      },
      { passive: false },
    );
  }

  // ---------- loop ----------

  /** Starts the frame loop if it is not running. With reduced motion it draws one frame and stops. */
  private kick() {
    if (!this.running || this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  private loop = (now: number) => {
    this.raf = 0;
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.stepCam(now);
    let moving = !!this.anim;
    if (!this.RM) {
      this.T += dt;
      this.idle += dt;
      if (!this.ptrs.size && (Math.abs(this.vyaw) > 0.001 || Math.abs(this.vpitch) > 0.001)) {
        this.cam.yaw += this.vyaw * dt;
        this.cam.pitch = this.clampP(this.cam.pitch, this.cam.pitch + this.vpitch * dt);
        const k = Math.exp(-dt * 3.2);
        this.vyaw *= k;
        this.vpitch *= k;
      }
      const v = this.view;
      // The whole planet turns slowly by itself when nobody is touching it.
      if (v.mode === "overview" && !v.islands.length && !this.anim && !this.ptrs.size && !this.hoverId && this.idle > 2.5) {
        this.cam.yaw += dt * 0.055 * clamp((this.idle - 2.5) / 2, 0, 1);
      }
      this.dirty = true;
      moving = true;
    }
    if (this.dirty) {
      this.render();
      this.dirty = false;
    }
    this.stepLeaves(dt);
    if (moving) this.raf = requestAnimationFrame(this.loop);
  };

  /** For tests and debugging: the camera, read only. */
  get camera(): Readonly<Cam> {
    return this.cam;
  }
}
