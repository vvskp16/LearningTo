/**
 * Draws a plantScene() into an SVG group and keeps it alive.
 *
 *  idle        limbs sway and leaves flutter; a gust ripples across from the
 *              left; a thirsty plant moves less
 *  growTo()    grows continuously to a growth value: the scene is recomputed
 *              every frame, so leaves, branches, flowers and fruit really grow
 *  update()    morphs every keyed part to a new health; new parts grow in from
 *              their pivot, removed leaves fall to their spot on the soil
 *  water()     droplets and a wet patch spreading through the soil
 *  celebrate() a few motes of pollen rising from the crown
 *
 * Browser only. One shared animation clock drives every plant on the page.
 */
import { plantScene, type PlantScene, type SceneInput } from "@/lib/plant/scene";

const SVGNS = "http://www.w3.org/2000/svg";
type Ease = (t: number) => number;
type Pt = [number, number];
type Nums = number[];

const E = {
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t: number) => 1 - Math.pow(1 - t, 3),
  in: (t: number) => t * t,
  /** Constant pace with a soft start and stop: for long time-lapses. */
  steady: (t: number) => {
    const a = 0.1;
    const v = 1 / (1 - a);
    return t < a ? (v * t * t) / (2 * a) : t > 1 - a ? 1 - (v * (1 - t) * (1 - t)) / (2 * a) : v * (t - a / 2);
  },
  back: (t: number) => {
    const c1 = 1.5;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
} satisfies Record<string, Ease>;

const NUM = /-?\d*\.?\d+(?:e[-+]?\d+)?/g;
function parse(d: string) {
  const nums: number[] = [];
  const tpl = d.replace(NUM, (m) => {
    nums.push(+m);
    return "#";
  });
  return { tpl, nums };
}
function build(tpl: string, nums: Nums) {
  let i = 0;
  return tpl.replace(/#/g, () => String(Math.round(nums[i++] * 100) / 100));
}

/** A tweened number or list of numbers. */
class Tw<T extends number | Nums> {
  private a: T;
  private b: T;
  private t0 = 0;
  private d = 0;
  private e: Ease = E.inOut;
  constructor(v: T) {
    this.a = v;
    this.b = v;
  }
  to(v: T, now: number, dur = 0, delay = 0, ease: Ease = E.inOut) {
    this.a = this.val(now);
    this.b = v;
    this.t0 = now + delay;
    this.d = dur;
    this.e = ease;
    if (!this.d) this.a = v;
  }
  end() {
    return this.t0 + this.d;
  }
  target() {
    return this.b;
  }
  val(now: number): T {
    if (this.d <= 0 || now >= this.t0 + this.d) return this.b;
    if (now <= this.t0) return this.a;
    const p = this.e((now - this.t0) / this.d);
    if (typeof this.a === "number") return (this.a + ((this.b as number) - this.a) * p) as T;
    const b = this.b as Nums;
    return (this.a as Nums).map((x, i) => x + (b[i] - x) * p) as T;
  }
}

/** One SVG path whose numbers tween while its command template stays the same. */
class PathRec {
  private tpl: string;
  private tw: Tw<Nums>;
  private until = -1;
  constructor(
    readonly el: SVGPathElement,
    d: string,
  ) {
    const p = parse(d);
    this.tpl = p.tpl;
    this.tw = new Tw(p.nums);
    el.setAttribute("d", d);
  }
  set(d: string, now: number, dur: number, delay = 0, ease: Ease = E.inOut) {
    const p = parse(d);
    if (p.tpl === this.tpl && dur > 0 && p.nums.length) {
      this.tw.to(p.nums, now, dur, delay, ease);
      this.until = this.tw.end();
    } else {
      this.tpl = p.tpl;
      this.tw = new Tw(p.nums);
      this.el.setAttribute("d", d);
      this.until = -1;
    }
  }
  current() {
    return build(this.tpl, this.tw.target());
  }
  render(now: number) {
    if (this.until < 0) return;
    this.el.setAttribute("d", build(this.tpl, this.tw.val(now)));
    if (now >= this.until) this.until = -1;
  }
}

// ---------------------------------------------------------------- shared clock
const LIVE = new Set<PlantEngine>();
let simT = 0;
let last = 0;
let rafId = 0;
const clock = () => simT;
function tick(t: number) {
  const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
  last = t;
  simT += dt;
  for (const p of LIVE) p.frame(simT);
  rafId = LIVE.size ? requestAnimationFrame(tick) : 0;
  if (!rafId) last = 0;
}
function ensureTicker() {
  if (!rafId) rafId = requestAnimationFrame(tick);
}

// Colours animate through registered custom properties.
const VARS = ["lm", "ld", "ll", "lv", "wd", "st", "sb", "gl", "fe", "dd", "wt"] as const;
let styled = false;
function injectStyle() {
  if (styled) return;
  styled = true;
  if (window.CSS && "registerProperty" in CSS) {
    for (const v of VARS) {
      try {
        CSS.registerProperty({ name: "--" + v, syntax: "<color>", inherits: true, initialValue: "black" });
      } catch {
        /* already registered */
      }
    }
  }
  const st = document.createElement("style");
  st.dataset.plant = "";
  st.textContent = `
.lp{transition-property:${VARS.map((v) => "--" + v).join(",")};transition-duration:var(--lp-cdur,1s);transition-timing-function:ease}
.lp .lm{fill:var(--lm)}.lp .lb{fill:var(--ld)}.lp .ll{fill:var(--ll)}.lp .lv{fill:none;stroke:var(--lv);stroke-width:.6;stroke-linecap:round;opacity:.7}
.lp .wd{fill:var(--wd)}.lp .dd{fill:var(--dd)}.lp .s1{stop-color:var(--st)}.lp .s2{stop-color:var(--sb)}.lp .g1{stop-color:var(--gl)}
.lp .fb{stroke:var(--fe);stroke-width:.6}
.lp .mt{fill:none;stroke:var(--st);stroke-width:1.4;stroke-linecap:round;opacity:.8}
.lp .ck{fill:none;stroke:var(--sb);stroke-width:.9;stroke-linecap:round;transition:opacity var(--lp-cdur,1s)}
.lp .wet{fill:var(--wt)}.lp .fade{transition:opacity calc(var(--lp-cdur,1s) * .6)}
`;
  document.head.appendChild(st);
}

let uidN = 0;
function mk<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent?: Element): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVGNS, tag);
  for (const k in attrs) el.setAttribute(k, String(attrs[k]));
  if (parent) parent.appendChild(el);
  return el;
}
const LAYERS = ["back", "wood", "buds", "front", "blooms", "fruit"] as const;
type Layer = (typeof LAYERS)[number];
type Groups = Record<Layer, SVGGElement>;

export type MotionMode = "instant" | "live" | "morph" | "water" | "grow" | "decline";
type PartKind = "leaf" | "bloom" | "fruit" | "bud";
type ScenePart = PlantScene["leaves"][number] | PlantScene["blooms"][number] | PlantScene["fruits"][number] | PlantScene["buds"][number];

interface LimbRec {
  id: string;
  groups: Groups;
  path: PathRec;
  pivot: Tw<Pt>;
  appear: Tw<number>;
  amp: number;
  T: number;
  ph: number;
  dying: boolean;
}
interface PartRec {
  key: string;
  kind: PartKind;
  parent: string | null;
  layer: Layer;
  g: SVGGElement;
  paths: Record<string, PathRec>;
  pivot: Tw<Pt>;
  appear: Tw<number>;
  T: number;
  ph: number;
  dying: boolean;
}
interface Fx {
  t0: number;
  dur: number;
  step?: (t: number) => void;
  done?: () => void;
}

const TIMING: Record<MotionMode, { morph: number; spread: number; appear: number; gone: number; base: number; ease: Ease }> = {
  instant: { morph: 0, spread: 0, appear: 0, gone: 0, base: 0, ease: E.inOut },
  live: { morph: 0, spread: 0, appear: 0, gone: 0, base: 0, ease: E.inOut },
  morph: { morph: 0.8, spread: 0.25, appear: 0.45, gone: 0.3, base: 0.1, ease: E.inOut },
  water: { morph: 0.9, spread: 0.7, appear: 0.5, gone: 0.3, base: 0, ease: E.back },
  grow: { morph: 1.1, spread: 0.8, appear: 0.6, gone: 0.4, base: 0.12, ease: E.inOut },
  decline: { morph: 1.5, spread: 0.3, appear: 0.4, gone: 0.4, base: 0, ease: E.inOut },
};

export interface EngineOptions {
  reduced?: boolean;
  /** Offsets this plant in a passing gust, so a bed ripples instead of moving as one. */
  phase?: number;
  wind?: number;
}

export class PlantEngine {
  private props: Required<SceneInput>;
  private readonly reduced: boolean;
  private readonly phase: number;
  private readonly wind: number;
  private readonly id: string;
  private scene!: PlantScene;
  private readonly root: SVGGElement;
  private readonly glowEl: SVGPathElement;
  private readonly shadowEl: SVGEllipseElement;
  private readonly moundEl: SVGPathElement;
  private readonly clipPath: SVGPathElement;
  private readonly wetEl: SVGEllipseElement;
  private readonly moundTopEl: SVGPathElement;
  private readonly cracksEl: SVGPathElement;
  private readonly fallenG: SVGGElement;
  private readonly stakeEl: SVGPathElement;
  private readonly seedEl: SVGPathElement;
  private readonly plantG: SVGGElement;
  private readonly fxG: SVGGElement;
  private readonly layer: Groups;
  private readonly glow: PathRec;
  private readonly lean = new Tw<number>(0);
  private readonly live = new Tw<number>(1);
  private readonly wetR = new Tw<number>(0);
  private readonly wetOp = new Tw<number>(0);
  private readonly limbs = new Map<string, LimbRec>();
  private readonly parts = new Map<string, PartRec>();
  private readonly fallen = new Map<string, SVGPathElement>();
  private readonly pendingFall = new Map<string, { landing?: SVGPathElement }>();
  private fx: Fx[] = [];
  private later: { at: number; fn: (t: number) => void }[] = [];
  private grow: { from: number; to: number; t0: number; dur: number; ease: Ease } | null = null;
  private popT0: number | null = null;
  private timers: number[] = [];
  private visible = true;

  constructor(host: SVGGElement, props: Required<SceneInput>, opts: EngineOptions = {}) {
    injectStyle();
    this.props = { ...props };
    this.reduced = !!opts.reduced;
    this.phase = opts.phase ?? 0;
    this.wind = opts.wind ?? 1;
    this.id = "lp" + ++uidN;
    const id = this.id;
    host.replaceChildren();
    host.classList.add("lp");
    this.root = host;

    const defs = mk("defs", {}, host);
    const g = mk("radialGradient", { id: id + "g", cx: 0.5, cy: 0.5, r: 0.5 }, defs);
    mk("stop", { offset: 0, class: "g1", "stop-opacity": 0.6 }, g);
    mk("stop", { offset: 1, class: "g1", "stop-opacity": 0 }, g);
    const sg = mk("linearGradient", { id: id + "s", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    mk("stop", { offset: 0, class: "s1" }, sg);
    mk("stop", { offset: 1, class: "s2" }, sg);
    const cp = mk("clipPath", { id: id + "c" }, defs);
    this.clipPath = mk("path", {}, cp);

    this.glowEl = mk("path", { fill: `url(#${id}g)`, class: "fade" }, host);
    this.shadowEl = mk("ellipse", { cx: 80, cy: 171, rx: 56, ry: 5, fill: "#000" }, host);
    this.moundEl = mk("path", { fill: `url(#${id}s)` }, host);
    this.wetEl = mk("ellipse", { cx: 80, cy: 166, rx: 0, ry: 0, class: "wet", "clip-path": `url(#${id}c)`, opacity: 0 }, host);
    this.moundTopEl = mk("path", { class: "mt" }, host);
    this.cracksEl = mk("path", { class: "ck" }, host);
    this.fallenG = mk("g", {}, host);
    this.stakeEl = mk("path", { "stroke-width": 1.6, "stroke-linejoin": "round", class: "fade" }, host);
    this.seedEl = mk("path", { class: "fade" }, host);
    this.plantG = mk("g", {}, host);
    this.layer = Object.fromEntries(LAYERS.map((L) => [L, mk("g", {}, this.plantG)])) as Groups;
    this.fxG = mk("g", {}, host);
    this.glow = new PathRec(this.glowEl, "");

    this.update({}, "instant");
    LIVE.add(this);
    ensureTicker();
  }

  destroy() {
    LIVE.delete(this);
    this.timers.forEach((t) => clearTimeout(t));
    this.root.replaceChildren();
  }

  /** Skip per-frame work while the plant is scrolled out of view. */
  setVisible(v: boolean) {
    this.visible = v;
  }

  get growth() {
    return this.props.growth;
  }

  private hashf(key: string) {
    let x = 2166136261;
    for (const ch of this.id + key) x = Math.imul(x ^ ch.charCodeAt(0), 16777619) >>> 0;
    return x / 4294967296;
  }
  private after(ms: number, fn: () => void) {
    this.timers.push(window.setTimeout(fn, ms));
  }

  // ---------------------------------------------------------------- reconcile
  update(props: Partial<SceneInput>, requested: MotionMode = "morph") {
    Object.assign(this.props, props);
    const sc = plantScene(this.props);
    const now = clock();
    const mode: MotionMode = this.reduced ? "instant" : requested;
    const liveG = mode === "live";
    const I = mode === "instant" || liveG;
    const M = TIMING[mode];
    const ht = Math.max(40, sc.height);
    const stag = (py: number) => M.base + Math.max(0, Math.min(1, (sc.G - py) / ht)) * M.spread;
    this.scene = sc;
    const c = sc.c;

    // colours
    const S = this.root.style;
    if (I && !liveG) S.setProperty("--lp-cdur", "0s");
    const cv: Record<(typeof VARS)[number], string> = {
      lm: c.leafMid, ld: c.leafDark, ll: c.leafLight, lv: c.vein, wd: c.wood, st: c.soilTop, sb: c.soil,
      gl: c.glow, fe: c.fruitEdge, dd: c.dead, wt: c.wet,
    };
    for (const k of VARS) S.setProperty("--" + k, cv[k]);
    if (I && !liveG && !this.grow) {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!this.grow) S.removeProperty("--lp-cdur");
      }));
    }
    this.shadowEl.setAttribute("opacity", String(c.shadowOp));

    // ground
    const gr = sc.ground;
    this.moundEl.setAttribute("d", gr.mound);
    this.clipPath.setAttribute("d", gr.mound);
    this.moundTopEl.setAttribute("d", gr.moundTop);
    this.cracksEl.setAttribute("d", gr.cracks);
    this.cracksEl.style.opacity = String(gr.cracksOp);
    this.glow.set(gr.glow, now, M.morph, 0, E.inOut);
    this.glowEl.style.opacity = String(c.glowOp);
    this.seedEl.setAttribute("d", gr.seed);
    this.stakeEl.setAttribute("d", gr.stake);
    this.seedEl.setAttribute("fill", c.seed);
    this.stakeEl.setAttribute("fill", c.tag);
    this.stakeEl.setAttribute("stroke", c.stake);
    this.seedEl.style.opacity = String(gr.seedOp);
    this.stakeEl.style.opacity = String(gr.stakeOp);

    this.lean.to(sc.lean, now, M.morph * 1.1, mode === "water" ? 0.1 : 0, mode === "water" ? E.back : E.inOut);
    this.live.to(sc.liveliness, now, I ? 0 : 1.5, 0, E.inOut);

    // limbs, parents first
    const seenL = new Set<string>();
    for (const L of sc.limbs) {
      seenL.add(L.id);
      let r = this.limbs.get(L.id);
      const delay = stag(L.pivot[1]);
      if (r) {
        r.path.set(L.d, now, M.morph, delay * 0.4, M.ease === E.back ? E.inOut : M.ease);
        r.pivot.to(L.pivot, now, M.morph, delay * 0.4);
        r.amp = L.amp;
        if (r.dying) {
          r.dying = false;
          r.appear.to(1, now, M.appear, 0, E.out);
        }
      } else {
        const parent = L.parent ? this.limbs.get(L.parent) : undefined;
        const groups = Object.fromEntries(LAYERS.map((Ly) => [Ly, mk("g", {}, parent ? parent.groups[Ly] : this.layer[Ly])])) as Groups;
        const path = new PathRec(mk("path", { class: "wd" }), L.d);
        groups.wood.insertBefore(path.el, groups.wood.firstChild);
        r = {
          id: L.id, groups, path, pivot: new Tw<Pt>(L.pivot), appear: new Tw<number>(I ? 1 : 0), amp: L.amp,
          T: 4.2 + this.hashf(L.id) * 2.8, ph: this.hashf(L.id + "p") * 6.28, dying: false,
        };
        if (!I) r.appear.to(1, now, M.appear * 1.4, delay, E.out);
        this.limbs.set(L.id, r);
      }
    }
    for (const r of this.limbs.values()) {
      if (!seenL.has(r.id) && !r.dying) {
        r.dying = true;
        r.appear.to(0, now, M.gone, 0, E.in);
      }
    }

    // leaves, flowers, fruit, buds
    const want = new Map<string, [PartKind, ScenePart]>();
    sc.leaves.forEach((p) => want.set("leaf:" + p.id, ["leaf", p]));
    sc.blooms.forEach((p) => want.set("bloom:" + p.id, ["bloom", p]));
    sc.fruits.forEach((p) => want.set("fruit:" + p.id, ["fruit", p]));
    sc.buds.forEach((p) => want.set("bud:" + p.id, ["bud", p]));
    const fallTargets = new Map(sc.fallen.map((p) => ["leaf:" + p.from, p] as const));

    for (const [key, [kind, p]] of want) {
      let r = this.parts.get(key);
      const layer: Layer = kind === "leaf" ? ((p as PlantScene["leaves"][number]).back ? "back" : "front") : kind === "bloom" ? "blooms" : kind === "fruit" ? "fruit" : "buds";
      let delay = stag(p.pivot[1]) + (kind === "bloom" ? 0.45 : kind === "fruit" ? 0.1 : 0);
      if (mode === "water") delay = stag(p.pivot[1]) + 0.08 * this.hashf(key);
      const hostG = () => (p.parent ? this.limbs.get(p.parent)?.groups : undefined)?.[layer] ?? this.layer[layer];
      if (!r) {
        r = {
          key, kind, parent: p.parent, layer, g: mk("g", {}, hostG()), paths: {}, pivot: new Tw<Pt>(p.pivot),
          appear: new Tw<number>(I ? 1 : 0), T: 2.3 + this.hashf(key) * 1.6, ph: this.hashf(key + "p") * 6.28, dying: false,
        };
        this.makePaths(r, p);
        this.attrs(r, p);
        if (!I) r.appear.to(1, now, M.appear, delay, kind === "leaf" || kind === "bloom" ? E.back : E.out);
        this.parts.set(key, r);
      } else {
        if (r.dying) {
          r.dying = false;
          r.appear.to(1, now, M.appear, 0, E.out);
        }
        if (r.layer !== layer || r.parent !== p.parent) {
          r.layer = layer;
          r.parent = p.parent;
          hostG().appendChild(r.g);
          this.setLeafLayer(r);
        }
        for (const k in r.paths) r.paths[k].set(pathD(kind, k, p), now, M.morph, delay, M.ease);
        r.pivot.to(p.pivot, now, M.morph, delay, M.ease);
        this.attrs(r, p);
      }
    }
    for (const r of this.parts.values()) {
      if (want.has(r.key) || r.dying) continue;
      const tgt = fallTargets.get(r.key);
      if (tgt && !I) this.drop(r, tgt, now);
      else if (!I && mode === "decline" && r.kind === "leaf") {
        this.drift(r, now);
        r.dying = true;
        r.appear.to(0, now, 0, 0);
        continue;
      }
      r.dying = true;
      const hold = mode === "grow" ? (r.kind === "bloom" ? 0.25 : 0.55) : 0;
      r.appear.to(0, now, tgt && !I ? 0 : M.gone, tgt ? 0 : hold, E.in);
    }

    // leaves lying on the soil
    const wantF = new Map(sc.fallen.map((p) => [p.id, p] as const));
    for (const [id, p] of wantF) {
      if (this.fallen.has(id)) continue;
      const el = mk("path", { d: p.d, class: "dd" }, this.fallenG);
      el.style.opacity = "0.9";
      this.fallen.set(id, el);
      const pend = this.pendingFall.get(id);
      if (pend) {
        el.style.visibility = "hidden";
        pend.landing = el;
      } else if (!I) el.animate([{ opacity: 0 }, { opacity: 0.9 }], { duration: 600 });
    }
    for (const [id, el] of this.fallen) {
      if (wantF.has(id)) continue;
      this.fallen.delete(id);
      if (I) el.remove();
      else el.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 700, fill: "forwards" }).onfinish = () => el.remove();
    }
    if (mode === "grow") this.later.push({ at: now + 1.25, fn: (t) => this.celebrate(t) });
    if (I && !liveG) this.frame(now, true);
  }

  private makePaths(r: PartRec, p: ScenePart) {
    const c = this.scene.c;
    const add = (k: string, attrs: Record<string, string | number>) => {
      r.paths[k] = new PathRec(mk("path", attrs, r.g), pathD(r.kind, k, p));
    };
    if (r.kind === "leaf") {
      add("mid", { class: "lm" });
      add("lit", { class: "ll" });
      add("yt", { fill: c.young, opacity: 0 });
      add("ot", { class: "dd", opacity: 0 });
      add("vein", { class: "lv" });
      this.setLeafLayer(r);
    } else if (r.kind === "bloom") {
      add("bud", { fill: c.bud, stroke: c.budEdge, "stroke-width": 0.5 });
      add("petals", { fill: c.petal, stroke: c.petalEdge, "stroke-width": 0.5 });
      add("heart", { fill: c.heart });
    } else if (r.kind === "fruit") {
      add("stalk", { fill: "none", stroke: c.stalk, "stroke-width": 1, "stroke-linecap": "round" });
      add("body", { class: "fb" });
      add("shade", { fill: "#000", opacity: 0.16 });
      add("shine", { fill: "#fff", opacity: 0.75 });
    } else add("d", { fill: c.bud, stroke: c.budEdge, "stroke-width": 0.6 });
  }

  /** Per-part values that are not shapes: fade, leaf youth and age, fruit colour. */
  private attrs(r: PartRec, p: ScenePart) {
    if (r.kind === "leaf" && "young" in p) {
      r.g.style.opacity = String(p.op);
      r.paths.yt.el.setAttribute("opacity", (p.young * 0.65).toFixed(2));
      r.paths.ot.el.setAttribute("opacity", (p.old * 0.9).toFixed(2));
    } else if (r.kind === "bloom" && "petalOp" in p) {
      r.paths.petals.el.setAttribute("opacity", String(p.petalOp));
    } else if (r.kind === "fruit" && "fill" in p) {
      r.paths.body.el.style.fill = p.fill;
    }
  }

  private setLeafLayer(r: PartRec) {
    if (r.kind !== "leaf") return;
    const back = r.layer === "back";
    r.paths.mid.el.setAttribute("class", back ? "lb" : "lm");
    r.paths.lit.el.style.display = back ? "none" : "";
    r.paths.vein.el.style.display = back ? "none" : "";
  }

  // ---------------------------------------------------------------- actions

  /** Grow continuously to a growth value (0..6) over `dur` seconds. */
  growTo(target: number, dur: number) {
    const from = this.props.growth;
    if (this.reduced || !(dur > 0) || target === from) {
      this.grow = null;
      this.update({ growth: target }, "instant");
      return;
    }
    this.root.style.setProperty("--lp-cdur", "0s");
    this.grow = { from, to: target, t0: clock(), dur, ease: dur > 6 ? E.steady : E.inOut };
  }

  /** A removed leaf drifts down to its spot on the soil, browning as it goes. */
  private drop(r: PartRec, tgt: { id: string; d: string }, now: number) {
    const src = r.paths.mid;
    const el = mk("path", { class: "lm" }, this.fxG);
    const rec = new PathRec(el, src.current());
    const delay = 0.15 + this.hashf(r.key + "d") * 1.1;
    const dur = 1.8 + this.hashf(r.key + "u") * 0.6;
    rec.set(tgt.d, now, dur, delay, E.inOut);
    src.el.style.visibility = "hidden";
    this.after(delay * 1000, () => {
      el.style.transition = "fill 1.4s ease";
      el.setAttribute("class", "dd");
    });
    const sway = 5 + this.hashf(r.key + "s") * 5;
    const pend: { landing?: SVGPathElement } = {};
    this.pendingFall.set(tgt.id, pend);
    const t0 = now + delay;
    this.fx.push({
      t0,
      dur,
      step: (t) => {
        rec.render(t);
        const p = Math.max(0, Math.min(1, (t - t0) / dur));
        el.setAttribute("transform", `translate(${(Math.sin(p * 8.5) * sway * (1 - p)).toFixed(2)} 0)`);
      },
      done: () => {
        el.remove();
        if (pend.landing) pend.landing.style.visibility = "";
        this.pendingFall.delete(tgt.id);
      },
    });
  }

  /** A leaf the plant lets go of while drying out floats down and fades. */
  private drift(r: PartRec, now: number) {
    const src = r.paths.mid;
    const el = mk("path", { d: src.current(), class: r.layer === "back" ? "lb" : "lm" }, this.fxG);
    src.el.style.visibility = "hidden";
    const delay = 0.1 + this.hashf(r.key + "d") * 1.2;
    const dur = 1.7 + this.hashf(r.key + "u") * 0.7;
    const [px, py] = r.pivot.val(now);
    const dy = 166 - py;
    const dx = (this.hashf(r.key + "x") - 0.5) * 40;
    const sway = 5 + this.hashf(r.key + "s") * 6;
    this.after(delay * 1000, () => {
      el.style.transition = "fill 1.2s ease";
      el.setAttribute("class", "dd");
    });
    const t0 = now + delay;
    this.fx.push({
      t0,
      dur,
      step: (t) => {
        const p = Math.min(1, (t - t0) / dur);
        const x = dx * p + Math.sin(p * 8.5) * sway * (1 - p);
        el.setAttribute("transform", `translate(${x.toFixed(2)} ${(E.inOut(p) * dy).toFixed(2)}) rotate(${(Math.sin(p * 6) * 25).toFixed(1)} ${px} ${py})`);
        el.setAttribute("opacity", p > 0.7 ? ((1 - p) / 0.3).toFixed(3) : "1");
      },
      done: () => el.remove(),
    });
  }

  /** A quiet reward: a few motes of pollen rise from the crown and the plant gives a small lift. */
  celebrate(now = clock()) {
    if (this.reduced) return;
    const pts = [...this.parts.values()].filter((r) => r.kind === "leaf" || r.kind === "bloom").map((r) => r.pivot.val(now));
    if (!pts.length) return;
    const night = this.scene.night;
    const col = night ? "#eaffd0" : "#d9b84a";
    for (let i = 0; i < 7; i++) {
      const [x, y] = pts[Math.floor(this.hashf("m" + i + now) * pts.length)];
      const el = mk("circle", { cx: x, cy: y, r: 1.1 + this.hashf("mr" + i + now) * 0.9, fill: col, opacity: 0 }, this.fxG);
      if (night) el.style.filter = "drop-shadow(0 0 2px #b8ffcf)";
      const t0 = now + i * 0.08;
      const dur = 1.3;
      const dx = (this.hashf("mx" + i + now) - 0.5) * 14;
      this.fx.push({
        t0,
        dur,
        step: (t) => {
          const p = Math.min(1, (t - t0) / dur);
          el.setAttribute("transform", `translate(${(dx * p + Math.sin(p * 7 + i) * 2).toFixed(2)} ${(-E.out(p) * 22).toFixed(2)})`);
          el.setAttribute("opacity", (p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8).toFixed(3));
        },
        done: () => el.remove(),
      });
    }
    if (night) {
      const o = this.glowEl.style.opacity || "0";
      this.glowEl.animate([{ opacity: o }, { opacity: 1 }, { opacity: o }], { duration: 1200 });
    }
    this.popT0 = now;
  }

  /**
   * Water the plant: droplets fall, a wet patch spreads through the soil.
   * If `health` is given the plant then lifts to it, from the bottom up.
   */
  water(health?: number) {
    const now = clock();
    if (health !== undefined) this.props.health = health;
    if (this.reduced) {
      this.update({}, "instant");
      return;
    }
    const colour = this.scene.c.water;
    for (let i = 0; i < 5; i++) {
      const x = 62 + i * 9 + (this.hashf("wx" + i + now) - 0.5) * 6;
      const y0 = 40 + this.hashf("wy" + i + now) * 30;
      const el = mk("path", {
        d: `M${x} ${y0 - 5} C${x + 2.5} ${y0 - 1} ${x + 3} ${y0 + 2} ${x} ${y0 + 3} C${x - 3} ${y0 + 2} ${x - 2.5} ${y0 - 1} ${x} ${y0 - 5}Z`,
        fill: colour,
        opacity: 0.9,
      }, this.fxG);
      const t0 = now + i * 0.07;
      const fall = 0.42;
      const dy = 160 - y0;
      this.fx.push({
        t0,
        dur: fall + 0.18,
        step: (t) => {
          const q = Math.min(1, (t - t0) / fall);
          if (q < 1) el.setAttribute("transform", `translate(0 ${E.in(q) * dy})`);
          else {
            const s = (t - t0 - fall) / 0.18;
            el.setAttribute("transform", `translate(${x} ${y0 + dy}) scale(${1 + s * 1.5} ${1 - s * 0.8}) translate(${-x} ${-y0})`);
            el.setAttribute("opacity", String(0.9 * (1 - s)));
          }
        },
        done: () => el.remove(),
      });
    }
    this.wetR.to(62, now, 0.7, 0.35, E.out);
    this.wetOp.to(0.55, now, 0.3, 0.35, E.out);
    this.later.push({ at: now + 1.9, fn: (t) => this.wetOp.to(0, t, 0.9, 0, E.inOut) });
    this.later.push({ at: now + 2.9, fn: (t) => this.wetR.to(0, t, 0) });
    if (health !== undefined) this.later.push({ at: now + 0.45, fn: () => this.update({}, "water") });
  }

  // ---------------------------------------------------------------- per frame
  frame(now: number, force = false) {
    if (this.grow) {
      const G0 = this.grow;
      const p = Math.min(1, (now - G0.t0) / G0.dur);
      this.update({ growth: G0.from + (G0.to - G0.from) * G0.ease(p) }, "live");
      if (p >= 1) {
        this.grow = null;
        this.root.style.removeProperty("--lp-cdur");
        if (G0.to > G0.from) this.celebrate(now);
      }
    }
    if (!this.visible && !force) return;
    const live = this.reduced ? 0 : this.live.val(now);
    const lean = this.lean.val(now);
    const pp = this.popT0 == null ? 1 : Math.min(1, (now - this.popT0) / 0.7);
    const pop = 1 + 0.03 * Math.sin(Math.PI * pp);
    this.plantG.setAttribute("transform", `rotate(${lean.toFixed(2)} 80 168) translate(80 168) scale(${pop.toFixed(4)}) translate(-80 -168)`);
    const gustAt = (x: number, y: number) =>
      this.reduced ? 0 : this.wind * live * Math.pow(Math.max(0, Math.sin(((now - (x - 50) / 220 - (168 - y) / 400) / 9) * 6.283 - this.phase)), 3) * 2.2;
    for (const [id, r] of this.limbs) {
      const [px, py] = r.pivot.val(now);
      const a = live * r.amp * (Math.sin((now / r.T) * 6.283 + r.ph) + 0.35 * Math.sin((now / (r.T * 0.43)) * 6.283 + r.ph * 1.7)) + gustAt(px, py) * (r.amp / 2);
      const sc = r.appear.val(now);
      const tr = `translate(${px.toFixed(2)} ${py.toFixed(2)}) rotate(${a.toFixed(2)}) scale(${sc.toFixed(3)}) translate(${(-px).toFixed(2)} ${(-py).toFixed(2)})`;
      for (const L of LAYERS) r.groups[L].setAttribute("transform", tr);
      r.path.render(now);
      if (r.dying && now >= r.appear.end()) {
        for (const L of LAYERS) r.groups[L].remove();
        this.limbs.delete(id);
      }
    }
    for (const [key, r] of this.parts) {
      const [px, py] = r.pivot.val(now);
      const a = r.kind === "leaf"
        ? live * 4 * Math.sin((now / r.T) * 6.283 + r.ph) + gustAt(px, py) * 1.8
        : live * 1.5 * Math.sin((now / r.T) * 6.283 + r.ph);
      const sc = r.appear.val(now);
      r.g.setAttribute("transform", `translate(${px.toFixed(2)} ${py.toFixed(2)}) rotate(${a.toFixed(2)}) scale(${Math.max(0, sc).toFixed(3)}) translate(${(-px).toFixed(2)} ${(-py).toFixed(2)})`);
      for (const k in r.paths) r.paths[k].render(now);
      if (r.dying && now >= r.appear.end()) {
        r.g.remove();
        this.parts.delete(key);
      }
    }
    this.glow.render(now);
    const wr = this.wetR.val(now);
    this.wetEl.setAttribute("rx", wr.toFixed(2));
    this.wetEl.setAttribute("ry", (wr * 0.3).toFixed(2));
    this.wetEl.setAttribute("opacity", this.wetOp.val(now).toFixed(3));
    if (this.later.length) {
      const due = this.later.filter((l) => now >= l.at);
      this.later = this.later.filter((l) => now < l.at);
      due.forEach((l) => l.fn(now));
    }
    if (this.fx.length) {
      this.fx = this.fx.filter((f) => {
        if (f.step && now >= f.t0) f.step(now);
        if (now >= f.t0 + f.dur) {
          f.done?.();
          return false;
        }
        return true;
      });
    }
  }
}

function pathD(kind: PartKind, k: string, p: ScenePart): string {
  if (kind === "leaf" && "lit" in p) return k === "lit" ? p.lit : k === "vein" ? p.vein : p.d;
  return (p as unknown as Record<string, string>)[k];
}
