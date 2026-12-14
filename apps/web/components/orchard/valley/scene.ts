/**
 * The farm valley, drawn with three.js. This module is loaded only in the
 * browser, on demand, so the library never weighs on other pages.
 *
 * The scene owns the canvas, the camera and the labels that sit over it.
 * React owns which field is open and which concept is chosen: the scene
 * reports taps and camera moves through `events`, and React answers through
 * the returned handle.
 */
import * as THREE from "three";
import { branchGeometry, canopyGeometry, orchardFruitGeometry, ORCHARD_CLUSTERS, SHADE_CLUSTERS } from "./foliage";
import { makeFarmyard } from "./farmyard";
import {
  BAND,
  fbm,
  fieldToWorld,
  forestMask,
  height as H,
  inField,
  mownAt,
  nearRoad,
  ROW_GAP,
  ROWS,
  ss,
  TREE_GAP,
  vnoise,
  type BlockLook,
  type ValleyField,
  type ValleyLayout,
} from "@/lib/valley/layout";

export type ValleyLook = "day" | "evening";

export interface ValleyAreaInfo {
  title: string;
  growing: number;
  total: number;
  due: number;
  closed: boolean;
  /** A concept here is the suggested next start. */
  start: boolean;
}

export interface ValleyConceptInfo {
  title: string;
  status: string;
  tone: "due" | "start" | "quiet" | "plain";
  look: BlockLook;
  needs: string[];
}

export interface ValleyModel {
  areas: Record<string, ValleyAreaInfo>;
  concepts: Record<string, ValleyConceptInfo>;
}

export interface ValleyEvents {
  /** A field sign or a far-away block was tapped. */
  onOpenArea(areaId: string): void;
  /** The person moved the camera close to a field (or away from all of them). */
  onNear(areaId: string | null): void;
  /** A block was tapped while its field is open, or empty ground (null). */
  onSelect(conceptId: string | null): void;
  onReady(): void;
}

export interface ValleyHandle {
  update(model: ValleyModel): void;
  setLook(look: ValleyLook): void;
  /** Fly to a field, or to the whole valley. */
  view(areaId: string | null, fly: boolean): void;
  select(conceptId: string | null): void;
  zoom(factor: number): void;
  setInteractive(enabled: boolean): void;
  setGroundView(enabled: boolean): void;
  destroy(): void;
}

const LOOKS = {
  day: { top: "#779bbe", hor: "#f5e3bd", fog: "#e5dcc3", sunEl: 35, sunAz: -52, sunCol: "#ffe0ac", sunI: 2.7, sky: "#d5e3f2", ground: "#685937", hemiI: 1.05, exp: 1.08, win: "#000000", winBody: "#2d3338", stone: "#efe6cf", cloud: "#fff1d8" },
  evening: { top: "#4a6aa0", hor: "#f4c28f", fog: "#e7b98f", sunEl: 17, sunAz: -62, sunCol: "#ffbf7f", sunI: 2.9, sky: "#f6d2b0", ground: "#4a4632", hemiI: 1.0, exp: 1.12, win: "#ffc46b", winBody: "#6b5232", stone: "#ffe9c4", cloud: "#ffd9c0" },
} as const;

const SCALE = [0, 0.26, 0.42, 0.6, 0.8, 0.95, 1.1];
const TREE_S = 1.75;
const FOV = 38;
const TAN = Math.tan((FOV * Math.PI) / 360);

interface Slot {
  id: string;
  x: number;
  y: number;
  z: number;
  rot: number;
  js: number;
  base: THREE.Color;
  col: THREE.Color;
  cur: number;
  to: number;
  delay: number;
}

interface Orbit {
  tx: number;
  ty: number;
  tz: number;
  dist: number;
  yaw: number;
  pitch: number;
}

export function createValley(
  host: HTMLElement,
  layout: ValleyLayout,
  first: ValleyModel,
  opts: { look: ValleyLook; reduced: boolean; previousStages: ReadonlyMap<string, number> },
  events: ValleyEvents,
): ValleyHandle | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  const reduced = opts.reduced;
  let model = first;
  let look: ValleyLook = opts.look;
  const small = host.clientWidth < 600 || (navigator.hardwareConcurrency || 8) <= 4;
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const fieldOf = new Map(layout.fields.map((f) => [f.id, f]));
  const conceptIds = Object.keys(layout.blocks);

  // ---------------------------------------------------------------- renderer, sky, light
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "absolute inset-0 block h-full w-full";
  host.prepend(canvas);
  const labels = document.createElement("div");
  labels.className = "pointer-events-none absolute inset-0 overflow-hidden";
  canvas.after(labels);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(FOV, 1.5, 1, 2000);
  const time = { value: 0 };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() } },
    vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position.z = gl_Position.w; }",
    fragmentShader: `
      uniform vec3 top;
      uniform vec3 hor;
      uniform vec3 sunDir;
      uniform vec3 sunCol;
      varying vec3 vD;
      void main() {
        float h = max(vD.y, 0.);
        vec3 color = mix(hor, top, pow(h, .55));
        float sunGlare = max(dot(normalize(vD), sunDir), 0.);
        color += sunCol * (pow(sunGlare, 60.) * .9 + pow(sunGlare, 6.) * .18);
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), skyMat);
  sky.frustumCulled = false;
  scene.add(sky);
  const fog = new THREE.Fog(0xdfe8ea, 300, 1100);
  scene.fog = fog;
  const hemi = new THREE.HemisphereLight(0xcfe2ff, 0x5a6b3a, 1.0);
  const sun = new THREE.DirectionalLight(0xfff3dc, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -170, right: 170, top: 150, bottom: -150, near: 10, far: 700 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.4;
  sun.target.position.set(0, 0, -15);
  scene.add(hemi, sun, sun.target);

  // ---------------------------------------------------------------- textures and helpers
  const loader = new THREE.TextureLoader();
  const textures = new Set<THREE.Texture>();
  const surface = (name: string, repeatX = 1, repeatY = repeatX) => {
    const texture = loader.load(`/orchard-materials/${name}.webp`, () => {
      renderer.shadowMap.needsUpdate = true;
      wake();
    });
    texture.colorSpace = THREE.SRGBColorSpace;
    if (repeatX !== 1 || repeatY !== 1) {
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(repeatX, repeatY);
    }
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    textures.add(texture);
    return texture;
  };
  const turf = surface("turf", 118);
  const limestone = surface("limestone", 2, 1);
  const tiles = surface("tiles", 3, 2);
  const leaves = surface("leaves");

  let grassCanvas: HTMLCanvasElement | null = null;
  const grassTex = (rep: number) => {
    if (!grassCanvas) {
      grassCanvas = document.createElement("canvas");
      grassCanvas.width = grassCanvas.height = 128;
      const x = grassCanvas.getContext("2d")!;
      const img = x.createImageData(128, 128);
      for (let i = 0; i < 128 * 128; i++) {
        const px = i % 128, py = (i / 128) | 0;
        const n = vnoise(px / 9, py / 9) * 0.5 + vnoise(px / 3, py / 3) * 0.3 + rnd() * 0.2;
        const v = 200 + n * 55;
        img.data.set([v, v + 4 * rnd(), v * 0.94, 255], i * 4);
      }
      x.putImageData(img, 0, 0);
    }
    const t = new THREE.CanvasTexture(grassCanvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rep, rep);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };

  /** A strip laid over the land along a path; `across` runs -1 to 1, one colour each. */
  function ribbon(samp: [number, number][], width: number, lift: number, across: number[], colors: THREE.Color[], closed = false) {
    const n = samp.length, m = across.length;
    const pos = new Float32Array(n * m * 3), col = new Float32Array(n * m * 3);
    const uv = new Float32Array(n * m * 2), idx: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = samp[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = samp[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1];
      const l = Math.hypot(tx, tz) || 1;
      tx /= l;
      tz /= l;
      for (let j = 0; j < m; j++) {
        const x = samp[i][0] - (tz * across[j] * width) / 2, z = samp[i][1] + (tx * across[j] * width) / 2, k = (i * m + j) * 3;
        pos[k] = x;
        pos[k + 1] = H(x, z) + lift;
        pos[k + 2] = z;
        uv.set([x / 760, -z / 760], (i * m + j) * 2);
        const variation = 0.88 + fbm(x * 0.55, z * 0.55) * 0.23;
        col[k] = colors[j].r * variation;
        col[k + 1] = colors[j].g * variation;
        col[k + 2] = colors[j].b * variation;
      }
    }
    for (let i = 0; i < (closed ? n : n - 1); i++)
      for (let j = 0; j < m - 1; j++) {
        const a = i * m + j, b = ((i + 1) % n) * m + j;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  const overlayMat = (extra: THREE.MeshLambertMaterialParameters = {}) =>
    new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...extra });

  // ---------------------------------------------------------------- land
  {
    const S = small ? 150 : 210;
    const g = new THREE.PlaneGeometry(760, 760, S, S);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -110);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, H(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const n = g.attributes.normal, col = new Float32Array(p.count * 3);
    const g1 = new THREE.Color("#668049"), g2 = new THREE.Color("#a9af6a"), dry = new THREE.Color("#bba571"), dark = new THREE.Color("#3f582e");
    const light = new THREE.Color("#c5c880"), deep = new THREE.Color("#637f49"), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      c.copy(g1).lerp(g2, fbm(x * 0.05, z * 0.05));
      c.lerp(dry, ss(0.56, 0.74, fbm(x * 0.011 + 3, z * 0.011 + 8)) * 0.7);
      c.lerp(dark, ss(0.35, 0.7, forestMask(x, z)) * 0.85);
      const mz = mownAt(x, z);
      if (mz) c.lerp(mz > 0 ? light : deep, Math.abs(mz) * 0.38);
      c.multiplyScalar(0.8 + fbm(x * 0.15, z * 0.15) * 0.38);
      c.multiplyScalar(1 - (1 - n.getY(i)) * 1.6);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const land = new THREE.Mesh(g, new THREE.MeshStandardMaterial({
      vertexColors: true, map: turf, roughness: 1,
      ...(small ? {} : { bumpMap: turf, bumpScale: 0.075 }),
    }));
    land.receiveShadow = true;
    land.name = "land";
    scene.add(land);
  }
  const land = scene.getObjectByName("land")!;
  const distantLand = new THREE.PlaneGeometry(2100, 880, 120, 60);
  distantLand.rotateX(-Math.PI / 2);
  distantLand.translate(0, 0, -899);
  const distantPositions = distantLand.attributes.position;
  const distantColors = new Float32Array(distantPositions.count * 3);
  const distantShade = new THREE.Color(), nearRidge = new THREE.Color("#777e68"), farRidge = new THREE.Color("#c3b69c");
  for (let i = 0; i < distantPositions.count; i++) {
    const x = distantPositions.getX(i), z = distantPositions.getZ(i);
    const depth = ss(-480, -1300, z);
    const ridge = Math.pow(fbm(x * 0.003, z * 0.007 + 4), 1.6);
    const rise = ss(-460, -630, z) * (68 + 90 * depth);
    distantPositions.setY(i, 24 + rise * (0.55 + 2.1 * ridge));
    distantShade.copy(nearRidge).lerp(farRidge, 0.28 + depth * 0.68).multiplyScalar(0.86 + ridge * 0.28);
    distantColors.set([distantShade.r, distantShade.g, distantShade.b], i * 3);
  }
  distantLand.setAttribute("color", new THREE.BufferAttribute(distantColors, 3));
  const distantMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  scene.add(new THREE.Mesh(distantLand, distantMaterial));

  // Roads: two wheel tracks with grass between; grassed over while their field is closed.
  const DIRT = new THREE.Color("#c2a77c"), DIRT2 = new THREE.Color("#ad9065"), VERGE = new THREE.Color("#7d9a4c"), MID = new THREE.Color("#93a85e"), OVERGROWN = new THREE.Color("#7f9d4e");
  const roads = layout.roads.map((r) => {
    const g = ribbon(r.samp, r.width, 0.28, [-1, -0.55, -0.1, 0.1, 0.55, 1], [VERGE, DIRT, DIRT2, MID, DIRT, VERGE]);
    const mesh = new THREE.Mesh(g, overlayMat({ map: turf }));
    mesh.receiveShadow = true;
    scene.add(mesh);
    const open = r.to ? (model.areas[r.to]?.closed ? 0 : 1) : 1;
    return { to: r.to, mesh, base: (g.attributes.color.array as Float32Array).slice(), open, shown: -1 };
  });
  const paintRoad = (r: (typeof roads)[number]) => {
    const a = r.mesh.geometry.attributes.color as THREE.BufferAttribute, c = new THREE.Color();
    for (let i = 0; i < a.count; i++) {
      c.setRGB(r.base[i * 3], r.base[i * 3 + 1], r.base[i * 3 + 2]).lerp(OVERGROWN, (1 - r.open) * 0.85);
      a.setXYZ(i, c.r, c.g, c.b);
    }
    a.needsUpdate = true;
    r.shown = r.open;
  };

  // ---------------------------------------------------------------- tree kits
  const TRUNK: [number, number, number] = [0.42, 0.3, 0.22];
  function merge(parts: { geo: THREE.BufferGeometry; shade: (y: number) => [number, number, number] }[]) {
    const pos: number[] = [], nor: number[] = [], col: number[] = [];
    for (const { geo, shade } of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo;
      const p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i), p.getY(i), p.getZ(i));
        nor.push(n.getX(i), n.getY(i), n.getZ(i));
        col.push(...shade(p.getY(i)));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    return g;
  }
  /** Uneven edges, so no crown reads as a perfect cone or ball. */
  function lumpy(g: THREE.BufferGeometry, amt: number) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (Math.hypot(x, z) < 1e-3) continue;
      const k = 1 + (amt * (Math.sin(x * 9.1 + y * 4.3) + Math.cos(z * 8.7 - y * 3.1))) / 2;
      p.setXYZ(i, x * k, y, z * k);
    }
    g.computeVertexNormals();
    return g;
  }
  const grey = (t: number): [number, number, number] => [t, t, t];
  const cone = (tiers: number[][], seg: number, hs: number, top: number, amt: number) =>
    merge([
      { geo: new THREE.CylinderGeometry(0.09, 0.13, 0.7, 5).translate(0, 0.35, 0), shade: () => TRUNK },
      ...tiers.map(([r, h, y]) => ({ geo: lumpy(new THREE.ConeGeometry(r, h, seg, hs).translate(0, y, 0), amt), shade: (yy: number) => grey(0.55 + 0.47 * Math.min(1, yy / top)) })),
    ]);
  const spruce = cone([[0.95, 1.3, 0.95], [0.8, 1.2, 1.55], [0.66, 1.1, 2.1], [0.52, 1.0, 2.62], [0.37, 0.9, 3.1], [0.2, 0.75, 3.55]], 7, 1, 3.9, 0.13);
  const broadleaf = merge([
    { geo: new THREE.CylinderGeometry(0.14, 0.22, 1.6, 5).translate(0, 0.8, 0), shade: () => TRUNK },
    ...[[0, 2.3, 0, 1.4, 0.95], [0.85, 1.95, 0.35, 1.05, 0.9], [-0.8, 2.0, -0.4, 1.0, 0.92], [0.2, 3.05, -0.25, 0.95, 0.9], [-0.3, 1.8, 0.8, 0.85, 0.9]].map(([x, y, z, r, sy]) => ({
      geo: lumpy(new THREE.SphereGeometry(r, 7, 5).scale(1, sy, 1).translate(x, y, z), 0.2),
      shade: (yy: number) => grey(0.62 + 0.42 * ss(1.2, 3.8, yy)),
    })),
  ]);
  const treeMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const leafMat = new THREE.MeshLambertMaterial({
    map: leaves, side: THREE.DoubleSide, alphaTest: 0.42,
    emissive: "#576641", emissiveMap: leaves, emissiveIntensity: 0.5,
  });
  const leafDepth = new THREE.MeshDepthMaterial({ map: leaves, side: THREE.DoubleSide, alphaTest: 0.42, depthPacking: THREE.RGBADepthPacking });
  const barkMat = new THREE.MeshLambertMaterial({ color: "#6d5940" });
  const addWind = (mat: THREE.Material) => {
    if (reduced) return;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = time;
      sh.vertexShader =
        "uniform float uTime;\n" +
        sh.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
#ifdef USE_INSTANCING
  float ph = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.11;
  float sw = sin(uTime * 1.3 + ph) * 0.6 + sin(uTime * 2.1 + ph * 1.7) * 0.4;
  transformed.x += sw * 0.012 * position.y * position.y;
  transformed.z += sw * 0.007 * position.y * position.y;
#endif`,
        );
    };
  };
  addWind(treeMat);
  addWind(leafMat);
  addWind(leafDepth);

  // ---------------------------------------------------------------- the rows: one block per concept
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V3 = new THREE.Vector3(), S3 = new THREE.Vector3(), YAX = new THREE.Vector3(0, 1, 0);
  const DRY = new THREE.Color("#9a9442");
  const slots: Slot[] = [];
  const slotsOf: Record<string, number[]> = {};
  for (const f of layout.fields)
    for (const id of f.conceptIds) {
      const b = layout.blocks[id];
      slotsOf[id] = [];
      const hueShift = rnd() * 0.04 - 0.02, blue = rnd() < 0.25 ? 0.45 : 0;
      for (let r = 0; r < ROWS; r++) {
        const v = b.vc + (r - 1) * ROW_GAP;
        for (let u = -f.w / 2 + 1.4 + ((r % 2) * TREE_GAP) / 2; u < f.w / 2 - 1; u += TREE_GAP) {
          const [x, z] = fieldToWorld(f, u + (rnd() - 0.5) * 0.5, v + (rnd() - 0.5) * 0.3);
          const base = new THREE.Color().setHSL(0.21 + hueShift, 0.12 + rnd() * 0.12, 0.66 + rnd() * 0.2);
          if (blue) base.lerp(new THREE.Color("#b6c6bd"), blue);
          slotsOf[id].push(slots.length);
          slots.push({ id, x, z, y: H(x, z) - 0.15, rot: rnd() * 6.28, js: 0.82 + rnd() * 0.3, base, col: base.clone(), cur: 0, to: 0, delay: 0 });
        }
      }
    }
  const rows = new THREE.InstancedMesh(canopyGeometry(ORCHARD_CLUSTERS, small ? 2 : 3), leafMat, Math.max(1, slots.length));
  const trunks = new THREE.InstancedMesh(branchGeometry(false), barkMat, Math.max(1, slots.length));
  const fruit = new THREE.InstancedMesh(orchardFruitGeometry(), new THREE.MeshLambertMaterial(), Math.max(1, slots.length));
  const fruitColors = ["#f3d2cb", "#9cbe56", "#d96835"].map((color) => new THREE.Color(color));
  fruit.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fruit.frustumCulled = false;
  fruit.receiveShadow = true;
  scene.add(fruit);
  rows.customDepthMaterial = leafDepth;
  for (const mesh of [rows, trunks]) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
  }
  const lookOf = (id: string): BlockLook => model.concepts[id]?.look ?? { ground: "meadow", stage: 0, health: 0, due: false, start: false };
  const scaleForStage = (stage: number, slot: Slot) => SCALE[Math.min(6, stage)] * TREE_S * slot.js;
  const slotTarget = (s: Slot) => {
    const l = lookOf(s.id);
    return l.ground === "rows" ? scaleForStage(l.stage, s) : 0;
  };
  const slotColor = (s: Slot) => {
    const l = lookOf(s.id);
    return s.base.clone().lerp(DRY, Math.min(1, l.health * 0.2 + (l.due ? 0.1 : 0)));
  };
  const writeSlot = (i: number) => {
    const s = slots[i], k = Math.max(0.0001, s.cur);
    Q.setFromAxisAngle(YAX, s.rot);
    V3.set(s.x, s.y, s.z);
    S3.set(k, k, k);
    M4.compose(V3, Q, S3);
    rows.setMatrixAt(i, M4);
    trunks.setMatrixAt(i, M4);
    rows.setColorAt(i, s.col);
  };
  const dirtyTrees = () => {
    fruit.count = 0;
    slots.forEach((slot, i) => {
      const stage = lookOf(slot.id).stage;
      if (stage < 4 || slot.cur < slot.to * 0.92) return;
      rows.getMatrixAt(i, M4);
      fruit.setMatrixAt(fruit.count, M4);
      fruit.setColorAt(fruit.count, fruitColors[Math.min(6, stage) - 4]);
      fruit.count++;
    });
    for (const mesh of [rows, trunks, fruit]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
  slots.forEach((s, i) => {
    s.to = s.cur = slotTarget(s);
    const previous = opts.previousStages.get(s.id);
    if (!reduced && previous !== undefined && previous < lookOf(s.id).stage) {
      s.cur = scaleForStage(previous, s);
      s.delay = 0.4 + rnd() * 0.7;
    }
    s.col = slotColor(s);
    writeSlot(i);
  });
  dirtyTrees();

  // Ground under each block: rough meadow until it can start, tilled rows after.
  const SOIL = new THREE.Color("#7b5b3d"), MOWN = new THREE.Color("#86a955"), MEADOW = new THREE.Color("#98a45e"), MEADOW2 = new THREE.Color("#7f9a4c");
  const blockTex = grassTex(14);
  const blockMesh: Record<string, { mesh: THREE.Mesh; local: [number, number][]; state: string; f: ValleyField; vc: number }> = {};
  const hitMeshes: THREE.Mesh[] = [];
  for (const f of layout.fields)
    for (const id of f.conceptIds) {
      const b = layout.blocks[id];
      const g = new THREE.PlaneGeometry(f.w, BAND - 0.6, Math.round(f.w / 2.5), ROWS * 6);
      g.rotateX(-Math.PI / 2);
      const p = g.attributes.position, local: [number, number][] = [];
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i), v = b.vc + p.getZ(i), [x, z] = fieldToWorld(f, u, v);
        local.push([u, v]);
        p.setXYZ(i, x, H(x, z) + 0.32, z);
      }
      g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(p.count * 4), 4));
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, overlayMat({ map: blockTex, transparent: true, depthWrite: false }));
      mesh.receiveShadow = true;
      mesh.userData.cid = id;
      scene.add(mesh);
      hitMeshes.push(mesh);
      blockMesh[id] = { mesh, local, state: "", f, vc: b.vc };
    }
  const paintBlock = (id: string) => {
    const bm = blockMesh[id], st = lookOf(id).ground === "meadow" ? "meadow" : "tilled";
    if (bm.state === st) return;
    bm.state = st;
    const a = bm.mesh.geometry.attributes.color as THREE.BufferAttribute, c = new THREE.Color();
    bm.local.forEach(([u, v], i) => {
      const [x, z] = fieldToWorld(bm.f, u, v);
      if (st === "tilled") {
        const t = Math.abs((((v - bm.vc + ROW_GAP * 1.5) / ROW_GAP) % 1) - 0.5);
        c.copy(MOWN).lerp(SOIL, ss(0.34, 0.12, t) * 0.85).lerp(MEADOW2, fbm(x * 0.2, z * 0.2) * 0.25);
      } else c.copy(MEADOW).lerp(MEADOW2, fbm(x * 0.15, z * 0.15));
      const edge = Math.min(bm.f.w / 2 - Math.abs(u), (BAND - 0.6) / 2 - Math.abs(v - bm.vc));
      a.setXYZW(i, c.r, c.g, c.b, ss(0, 1.45, edge) * (st === "tilled" ? 0.93 : 0.16));
    });
    a.needsUpdate = true;
  };
  conceptIds.forEach(paintBlock);

  // ---------------------------------------------------------------- woods on the rim, the farmyard
  {
    const con: [number, number, number][] = [], leaf: [number, number, number][] = [];
    const cap = small ? 1300 : 2400;
    for (let gx = -270; gx < 270; gx += 3.5)
      for (let gz = -340; gz < 110; gz += 3.5) {
        const x = gx + (rnd() - 0.5) * 3.2, z = gz + (rnd() - 0.5) * 3.2, m = forestMask(x, z);
        if (m < 0.5 + rnd() * 0.3) continue;
        if (layout.fields.some((f) => inField(x, z, f, 7)) || mownAt(x, z) || nearRoad(layout, x, z, 6)) continue;
        (rnd() < 0.5 ? con : leaf).push([x, z, m + rnd() * 0.15]);
      }
    // Keep the densest cores, so the woods form stands with clearings.
    const take = (arr: [number, number, number][], n: number) => arr.sort((a, b) => b[2] - a[2]).slice(0, n);
    const AUT = ["#8f6b3c", "#a0843f", "#7d5b39"].map((h) => new THREE.Color(h));
    const place = (arr: [number, number, number][], geo: THREE.BufferGeometry, color: () => THREE.Color, size: number, spread: number) => {
      const near = arr.filter(([x, z]) => Math.abs(x) < 175 && z > -200), far = arr.filter(([x, z]) => !(Math.abs(x) < 175 && z > -200));
      for (const [list, shadow] of [[near, true], [far, false]] as const) {
        if (!list.length) continue;
        const im = new THREE.InstancedMesh(geo, treeMat, list.length);
        list.forEach(([x, z], i) => {
          const k = (size + rnd() * spread) * (0.75 + 0.25 * forestMask(x, z));
          Q.setFromAxisAngle(YAX, rnd() * 6.28);
          V3.set(x, H(x, z) - 0.3, z);
          S3.set(k, k * (0.9 + rnd() * 0.25), k);
          im.setMatrixAt(i, M4.compose(V3, Q, S3));
          im.setColorAt(i, color());
        });
        im.castShadow = shadow;
        scene.add(im);
      }
    };
    place(take(con, cap / 2), spruce, () => new THREE.Color().setHSL(0.36 + rnd() * 0.05, 0.22 + rnd() * 0.1, 0.17 + rnd() * 0.05), 1.7, 1.6);
    place(take(leaf, cap / 2), broadleaf, () => (rnd() < 0.05 ? AUT[Math.floor(rnd() * 3)].clone() : new THREE.Color().setHSL(0.24 + rnd() * 0.05, 0.3 + rnd() * 0.1, 0.17 + rnd() * 0.05)), 1.5, 1.3);
  }

  const windowGlass = makeFarmyard(scene, { limestone, tiles }, rnd);

  // Full-detail shade trees close to the farmhouse; the woods use cheaper instanced crowns.
  {
    const shadeTrees = [
      [-52, 72, 2.25], [-60, 76, 1.75], [-64, 73, 1.5], [-52, 80, 1.5],
      [-24, 63, 1.8], [-6, 67, 1.85], [-9, 74, 1.6], [-30, 81, 1.4],
      [-96, 58, 1.6], [37, 52, 1.55], [45, 56, 1.5], [50, 61, 1.75],
    ];
    const canopy = new THREE.InstancedMesh(canopyGeometry(SHADE_CLUSTERS, 3), leafMat, shadeTrees.length);
    const branches = new THREE.InstancedMesh(branchGeometry(true), barkMat, shadeTrees.length);
    shadeTrees.forEach(([x, z, size], i) => {
      Q.setFromAxisAngle(YAX, rnd() * Math.PI * 2);
      V3.set(x, H(x, z) - 0.06, z);
      S3.set(size, size, size);
      M4.compose(V3, Q, S3);
      canopy.setMatrixAt(i, M4);
      branches.setMatrixAt(i, M4);
      canopy.setColorAt(i, new THREE.Color().setHSL(0.24 + rnd() * 0.055, 0.16, 0.64 + rnd() * 0.14));
    });
    canopy.customDepthMaterial = leafDepth;
    canopy.castShadow = branches.castShadow = true;
    canopy.receiveShadow = branches.receiveShadow = true;
    scene.add(canopy, branches);
  }
  {
    const verge = layout.roads.flatMap((road) =>
      road.samp.flatMap(([x, z], i) => {
        if (i < 2 || i >= road.samp.length - 3 || i % (small ? 5 : 3) !== 0 || rnd() < 0.35) return [];
        const [beforeX, beforeZ] = road.samp[i - 1], [afterX, afterZ] = road.samp[i + 1];
        const dx = afterX - beforeX, dz = afterZ - beforeZ, length = Math.hypot(dx, dz) || 1;
        const side = (rnd() > 0.5 ? 1 : -1) * (road.width / 2 + 0.35 + rnd() * 1.35);
        const drift = (rnd() - 0.5) * 2;
        const px = x - dz / length * side + dx / length * drift;
        const pz = z + dx / length * side + dz / length * drift;
        return layout.fields.some((field) => inField(px, pz, field, 0)) ? [] : [[px, pz]];
      }),
    );
    if (verge.length) {
      const shrubs = new THREE.InstancedMesh(canopyGeometry([[0, 0.27, 0, 1.1, 0.73]], 2), leafMat, verge.length);
      const dryLeaf = new THREE.Color("#a2925a"), greenLeaf = new THREE.Color("#879462");
      verge.forEach(([x, z], i) => {
        const size = 0.75 + rnd() * 0.65;
        Q.setFromAxisAngle(YAX, rnd() * Math.PI * 2);
        V3.set(x, H(x, z) - 0.03, z);
        S3.set(size, size, size);
        shrubs.setMatrixAt(i, M4.compose(V3, Q, S3));
        shrubs.setColorAt(i, dryLeaf.clone().lerp(greenLeaf, rnd()));
      });
      shrubs.receiveShadow = true;
      scene.add(shrubs);
    }
  }
  {
    const bale = new THREE.CylinderGeometry(0.9, 0.9, 1.4, 16).rotateZ(Math.PI / 2), baleMat = new THREE.MeshLambertMaterial({ color: "#b18b50", map: blockTex });
    for (let i = 0; i < 6; i++) {
      const x = -92 + i * 5.5 + rnd() * 2, z = 40 + rnd() * 10, m = new THREE.Mesh(bale, baleMat);
      m.position.set(x, H(x, z) + 0.7, z);
      m.rotation.y = rnd() * 3;
      m.castShadow = true;
      scene.add(m);
    }

  }

  // Gates where a road meets a field that is not open yet.
  const gates: Record<string, { hinge: THREE.Group; a: number }> = {};
  for (const r of layout.roads) {
    if (!r.to) continue;
    const [x, z] = r.samp[r.samp.length - 1], [px, pz] = r.samp[Math.max(0, r.samp.length - 4)];
    const wood = new THREE.MeshLambertMaterial({ color: "#7a6248" });
    const g = new THREE.Group();
    g.position.set(x, H(x, z), z);
    g.rotation.y = Math.atan2(x - px, z - pz);
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.4, 0.35), wood);
      p.position.set(s * 2.4, 1.2, 0);
      g.add(p);
    }
    const hinge = new THREE.Group();
    hinge.position.set(-2.2, 0, 0);
    g.add(hinge);
    for (const yy of [0.55, 1.05, 1.55]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 0.12), wood);
      b.position.set(2.2, yy, 0);
      hinge.add(b);
    }
    const brace = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.14, 0.1), wood);
    brace.position.set(2.2, 1.05, 0);
    brace.rotation.z = 0.24;
    hinge.add(brace);
    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
    scene.add(g);
    gates[r.to] = { hinge, a: model.areas[r.to]?.closed ? 0 : 1 };
  }

  // Blue flags: a check is due on this block.
  const flags: Record<string, THREE.Group | null> = {};
  const flagFor = (id: string) => {
    const bm = blockMesh[id], [x, z] = fieldToWorld(bm.f, bm.f.w / 2 + 1.6, bm.vc);
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.6, 5), new THREE.MeshLambertMaterial({ color: "#e9e4d8" }));
    pole.position.y = 1.8;
    const tri = new THREE.BufferGeometry();
    tri.setAttribute("position", new THREE.Float32BufferAttribute([0, 3.5, 0, 0, 2.6, 0, 1.5, 3.05, 0], 3));
    tri.computeVertexNormals();
    g.add(pole, new THREE.Mesh(tri, new THREE.MeshLambertMaterial({ color: "#2f7f9c", side: THREE.DoubleSide })));
    g.position.set(x, H(x, z), z);
    g.rotation.y = -bm.f.ang;
    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
    scene.add(g);
    return g;
  };
  const syncFlags = () =>
    conceptIds.forEach((id) => {
      const due = lookOf(id).due;
      if (due && !flags[id]) flags[id] = flagFor(id);
      if (!due && flags[id]) {
        scene.remove(flags[id]!);
        flags[id] = null;
      }
    });
  syncFlags();

  // Soft clouds.
  const clouds: THREE.Sprite[] = [];
  {
    const cv = document.createElement("canvas");
    cv.width = 256;
    cv.height = 128;
    const x = cv.getContext("2d")!;
    for (let i = 0; i < 14; i++) {
      const cx = 40 + rnd() * 176, cy = 55 + rnd() * 30, r = 18 + rnd() * 26, gr = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      gr.addColorStop(0, "rgba(255,255,255,.85)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = gr;
      x.fillRect(0, 0, 256, 128);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, opacity: 0.45 }));
      m.position.set(-500 + i * 125 + rnd() * 60, 170 + rnd() * 90, -520 - rnd() * 260);
      m.scale.set(190 + rnd() * 90, 70 + rnd() * 30, 1);
      scene.add(m);
      clouds.push(m);
    }
  }

  // ---------------------------------------------------------------- selection: outlines and stepping stones
  const stoneMat = new THREE.MeshLambertMaterial({ color: "#efe6cf" });
  const STONES_MAX = 260;
  const stones = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.95, 1.05, 0.28, 8), stoneMat, STONES_MAX);
  stones.count = 0;
  stones.receiveShadow = true;
  scene.add(stones);
  let outlines: THREE.Mesh[] = [];
  let sel: string | null = null;
  const ringPts = (id: string) => {
    const bm = blockMesh[id], hw = bm.f.w / 2 + 0.6, hd = BAND / 2 - 0.1, pts: [number, number][] = [];
    const corners = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
    for (let i = 0; i < 4; i++) {
      const [u0, v0] = corners[i], [u1, v1] = corners[(i + 1) % 4], n = Math.ceil(Math.hypot(u1 - u0, v1 - v0) / 1.5);
      for (let k = 0; k < n; k++) pts.push(fieldToWorld(bm.f, u0 + ((u1 - u0) * k) / n, bm.vc + v0 + ((v1 - v0) * k) / n));
    }
    return pts;
  };
  const showSelection = () => {
    outlines.forEach((m) => {
      scene.remove(m);
      m.geometry.dispose();
    });
    outlines = [];
    stones.count = 0;
    if (!sel || !blockMesh[sel]) return;
    const ring = (id: string, hex: string) => {
      const c = new THREE.Color(hex);
      const m = new THREE.Mesh(ribbon(ringPts(id), 1.1, 0.6, [-1, 1], [c, c], true), new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
      scene.add(m);
      outlines.push(m);
    };
    ring(sel, "#fff6df");
    const bm = blockMesh[sel], [tx, tz] = fieldToWorld(bm.f, -bm.f.w / 2 + 6, bm.vc);
    for (const n of model.concepts[sel]?.needs ?? []) {
      if (!blockMesh[n]) continue;
      const met = lookOf(n).ground === "rows" && lookOf(n).stage >= 2;
      ring(n, met ? "#9fe0c4" : "#d9d2c0");
      const nb = blockMesh[n], [sx, sz] = fieldToWorld(nb.f, -nb.f.w / 2 + 6, nb.vc);
      const steps = Math.floor(Math.hypot(tx - sx, tz - sz) / 3);
      for (let i = 1; i < steps && stones.count < STONES_MAX; i++) {
        const t = i / steps, x = sx + (tx - sx) * t + Math.sin(t * 9) * 0.5, z = sz + (tz - sz) * t;
        Q.setFromAxisAngle(YAX, rnd() * 3);
        V3.set(x, H(x, z) + 0.45, z);
        S3.set(1, 1, 1);
        stones.setMatrixAt(stones.count++, M4.compose(V3, Q, S3));
      }
    }
    stones.instanceMatrix.needsUpdate = true;
  };

  // ---------------------------------------------------------------- light
  const applyLook = () => {
    const L = LOOKS[look], el = (L.sunEl * Math.PI) / 180, az = (L.sunAz * Math.PI) / 180;
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    sun.position.copy(sun.target.position).addScaledVector(dir, 320);
    sun.color.set(L.sunCol);
    sun.intensity = L.sunI;
    hemi.color.set(L.sky);
    hemi.groundColor.set(L.ground);
    hemi.intensity = L.hemiI;
    skyMat.uniforms.top.value.set(L.top);
    skyMat.uniforms.hor.value.set(L.hor);
    skyMat.uniforms.sunDir.value.copy(dir);
    skyMat.uniforms.sunCol.value.set(L.sunCol);
    fog.color.set(L.fog);
    renderer.toneMappingExposure = L.exp;
    windowGlass.emissive.set(L.win);
    windowGlass.color.set(L.winBody);
    distantMaterial.color.set(look === "day" ? "#fff5df" : "#e5ab86");
    renderer.shadowMap.needsUpdate = true;
    stoneMat.color.set(L.stone);
    clouds.forEach((c) => c.material.color.set(L.cloud));
  };

  // ---------------------------------------------------------------- camera
  let Wd = 1, Ht = 1, view: string | null = null, ground = false;
  const orb: Orbit = { tx: 0, ty: 0, tz: -8, dist: 260, yaw: 0, pitch: 0.3 };
  let tween: { from: Orbit; to: Orbit; t0: number; dur: number } | null = null;
  const aspect = () => Wd / Ht;
  // Portrait screens crop the outer fields a little rather than shrink every field to a speck.
  const overview = (): Orbit =>
    aspect() < 1
      ? { tx: 0, ty: H(0, -14), tz: -14, dist: Math.min(330, Math.max(190, 66 / (TAN * aspect()))), yaw: 0, pitch: 0.5 }
      : { tx: 0, ty: H(0, -8), tz: -8, dist: Math.min(420, Math.max(195, 96 / (TAN * aspect()))), yaw: 0, pitch: 0.26 };
  const fieldView = (f: ValleyField): Orbit => {
    const narrow = Wd < 600;
    return {
      tx: f.cx,
      ty: H(f.cx, f.cz),
      tz: f.cz,
      dist: narrow ? Math.max(70, (f.w * 0.5 + 8) / (TAN * aspect())) : Math.max(80, (f.w * 0.62 + 16) / (TAN * Math.min(aspect(), 1.6))),
      yaw: f.ang + (narrow ? (f.cx < 0 ? 0.5 : f.cx > 0 ? -0.5 : 0.35) : 0),
      pitch: narrow ? 0.62 : 0.46,
    };
  };
  const goal = (): Orbit => {
    const field = view ? fieldOf.get(view) : undefined;
    if (!ground) return field ? fieldView(field) : overview();
    if (!field) return { tx: -18, ty: H(-18, 53), tz: 53, dist: 48, yaw: 0.24, pitch: 0.07 };
    const [tx, tz] = fieldToWorld(field, -field.w * 0.08, field.d * 0.18);
    return { tx, ty: H(tx, tz), tz, dist: 35, yaw: field.ang + 0.24, pitch: 0.09 };
  };
  const clampOrb = () => {
    orb.tx = Math.max(-150, Math.min(150, orb.tx));
    orb.tz = Math.max(-150, Math.min(110, orb.tz));
    orb.dist = Math.max(ground ? 12 : 26, Math.min(460, orb.dist));
    orb.pitch = Math.max(ground ? 0.04 : 0.2, Math.min(1.25, orb.pitch));
    orb.yaw = Math.max(-1.1, Math.min(1.1, orb.yaw));
  };
  const placeCam = () => {
    orb.ty = H(orb.tx, orb.tz);
    const cp = Math.cos(orb.pitch);
    cam.position.set(orb.tx + orb.dist * Math.sin(orb.yaw) * cp, orb.ty + orb.dist * Math.sin(orb.pitch), orb.tz + orb.dist * Math.cos(orb.yaw) * cp);
    const floor = H(cam.position.x, cam.position.z) + (ground ? 2.5 : 5);
    if (cam.position.y < floor) cam.position.y = floor;
    cam.lookAt(orb.tx, orb.ty, orb.tz);
    fog.near = orb.dist * 0.7 + 70;
    fog.far = fog.near + 620;
  };
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const flyTo = (g: Orbit, instant: boolean) => {
    if (instant || reduced) {
      Object.assign(orb, g);
      tween = null;
    } else tween = { from: { ...orb }, to: g, t0: performance.now(), dur: 1300 };
    wake();
  };

  // ---------------------------------------------------------------- labels over the scene
  const signs: Record<string, HTMLButtonElement> = {};
  const tags: Record<string, HTMLDivElement> = {};
  const chips: Record<string, HTMLDivElement> = {};
  const SIGN = "orchard-map-pin pointer-events-auto absolute left-0 top-0 cursor-pointer whitespace-nowrap text-center transition-opacity duration-300 motion-reduce:transition-none";
  for (const f of layout.fields) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = SIGN;
    const t = document.createElement("span");
    t.className = "block font-display text-[14px] font-bold leading-tight";
    const s = document.createElement("span");
    s.className = "block text-[11.5px] leading-tight text-[#6a5a44]";
    const go = document.createElement("span");
    go.className = "mx-auto mt-1 hidden w-fit rounded-full bg-grow px-2 text-[11px] font-semibold leading-[18px] text-white";
    go.textContent = "Start here";
    b.append(t, s, go);
    b.addEventListener("click", () => events.onOpenArea(f.id));
    labels.appendChild(b);
    signs[f.id] = b;
    for (const id of f.conceptIds) {
      const d = document.createElement("div");
      d.className = "absolute left-0 top-0 whitespace-nowrap rounded-md bg-[#fbf8f0]/95 px-2 py-0.5 text-[13px] font-medium leading-tight text-[#22301f] opacity-0 shadow-[0_2px_6px_rgba(20,30,10,.18)] transition-opacity duration-300 motion-reduce:transition-none";
      d.append(document.createElement("span"), document.createElement("small"));
      (d.children[1] as HTMLElement).className = "block text-[11.5px] font-normal";
      labels.appendChild(d);
      tags[id] = d;
      const c = document.createElement("div");
      c.className = "absolute left-0 top-0 rounded-full bg-grow px-2.5 py-1 text-[12px] font-semibold leading-none text-white opacity-0 shadow transition-opacity duration-300 motion-reduce:transition-none";
      c.textContent = "Start here";
      labels.appendChild(c);
      chips[id] = c;
    }
  }
  const fillLabels = () => {
    for (const f of layout.fields) {
      const a = model.areas[f.id];
      if (!a) continue;
      const b = signs[f.id], txt = a.closed ? "Suggested later" : `${a.growing} of ${a.total} growing${a.due ? ` · ${a.due} to check` : ""}`;
      (b.children[0] as HTMLElement).textContent = a.title;
      (b.children[1] as HTMLElement).textContent = txt;
      b.classList.toggle("border-dashed", a.closed);
      b.dataset.next = String(a.start);
      (b.children[2] as HTMLElement).classList.toggle("hidden", !a.start);
      b.setAttribute("aria-label", `Open ${a.title}, ${txt}${a.start ? ", start here" : ""}`);
    }
    for (const id of conceptIds) {
      const c = model.concepts[id];
      if (!c) continue;
      const d = tags[id];
      (d.children[0] as HTMLElement).textContent = c.title;
      const st = d.children[1] as HTMLElement;
      st.textContent = c.status;
      st.style.color = c.tone === "due" ? "#165d72" : c.tone === "start" ? "#2e6f55" : "#5f6b52";
    }
  };
  fillLabels();
  const PV = new THREE.Vector3();
  const toScreen = (x: number, y: number, z: number): [number, number, boolean] => {
    PV.set(x, y, z).project(cam);
    return [((PV.x + 1) / 2) * Wd, ((1 - PV.y) / 2) * Ht, PV.z < 1 && Math.abs(PV.x) < 1.3 && Math.abs(PV.y) < 1.3];
  };
  const placeLabels = () => {
    const moving = !!tween, narrow = Wd < 600;
    for (const f of layout.fields) {
      const b = signs[f.id], [x, z] = fieldToWorld(f, 0, f.d / 2), [sx, sy, vis] = toScreen(x, H(x, z) + 9, z);
      const show = vis && view !== f.id;
      b.style.opacity = show ? (view ? "0.7" : "1") : "0";
      b.style.pointerEvents = show ? "" : "none";
      b.tabIndex = show ? 0 : -1;
      b.toggleAttribute("inert", !show);
      if (show) {
        const hw = b.offsetWidth / 2 + 6;
        b.style.transform = `translate(${Math.max(hw, Math.min(Wd - hw, sx)).toFixed(1)}px, ${Math.max(b.offsetHeight + 6, sy).toFixed(1)}px) translate(-50%, -100%)`;
      }
      for (const id of f.conceptIds) {
        const bm = blockMesh[id], d = tags[id];
        const near = view === f.id || (!ground && orb.dist < 120 && Math.hypot(orb.tx - f.cx, orb.tz - f.cz) < f.w);
        const [lx, lz] = fieldToWorld(f, -f.w / 2 - 1.2, bm.vc), [tx, ty, tv] = toScreen(lx, H(lx, lz) + 1, lz);
        const on = tv && !moving && (narrow ? sel === id : near || sel === id);
        d.style.opacity = on ? "1" : "0";
        d.style.outline = sel === id ? "2px solid #2e6f55" : "";
        if (on) {
          const w = d.offsetWidth;
          d.style.transform = `translate(${Math.max(w + 8, Math.min(Wd - 8, tx)).toFixed(1)}px, ${Math.max(20, Math.min(Ht - 20, ty)).toFixed(1)}px) translate(-100%, -50%)`;
        }
        const chip = chips[id];
        if (lookOf(id).start) {
          const [cx, cz] = fieldToWorld(f, 0, bm.vc), [csx, csy, cv] = toScreen(cx, H(cx, cz) + 2.5, cz);
          chip.style.opacity = cv && !moving && view === f.id && !(narrow && sel === id) ? "1" : "0";
          chip.style.transform = `translate(${csx.toFixed(1)}px, ${csy.toFixed(1)}px) translate(-50%, -100%)`;
        } else chip.style.opacity = "0";
      }
    }
  };

  // ---------------------------------------------------------------- loop
  let raf = 0, lastT = performance.now(), visible = true, firstFrame = true, alive = true;
  const frame = (now: number) => {
    raf = 0;
    if (!alive) return;
    const elapsed = (now - lastT) / 1000;
    const dt = Math.min(0.05, elapsed);
    const growthStep = 1 - Math.exp(-elapsed * 3.6);
    lastT = now;
    let busy = !reduced;
    if (!reduced) time.value = now / 1000;
    if (tween) {
      const t = Math.min(1, (now - tween.t0) / tween.dur), e = ease(t);
      for (const k of ["tx", "tz", "dist", "yaw", "pitch"] as const) orb[k] = tween.from[k] + (tween.to[k] - tween.from[k]) * e;
      if (t >= 1) tween = null;
      busy = true;
    }
    let changed = false;
    slots.forEach((s, i) => {
      if (Math.abs(s.cur - s.to) <= 0.001) return;
      busy = true;
      if (s.delay > 0) {
        s.delay -= elapsed;
        return;
      }
      s.cur += (s.to - s.cur) * growthStep;
      if (Math.abs(s.cur - s.to) < 0.003) s.cur = s.to;
      writeSlot(i);
      changed = true;
    });
    if (changed) {
      dirtyTrees();
      renderer.shadowMap.needsUpdate = true;
    }
    for (const r of roads) {
      const want = r.to ? (model.areas[r.to]?.closed ? 0 : 1) : 1;
      if (Math.abs(r.open - want) > 0.001) {
        r.open = Math.max(0, Math.min(1, r.open + Math.sign(want - r.open) * (reduced ? 1 : dt * 0.6)));
        busy = true;
      }
      if (r.shown !== r.open) paintRoad(r);
    }
    for (const [a, g] of Object.entries(gates)) {
      const want = model.areas[a]?.closed ? 0 : 1;
      if (Math.abs(g.a - want) > 0.001) {
        g.a = Math.max(0, Math.min(1, g.a + Math.sign(want - g.a) * (reduced ? 1 : dt * 0.7)));
        renderer.shadowMap.needsUpdate = true;
        busy = true;
      }
      g.hinge.rotation.y = -g.a * 1.6;
    }
    if (!reduced)
      clouds.forEach((c, i) => {
        c.position.x += dt * (1.2 + (i % 3) * 0.4);
        if (c.position.x > 700) c.position.x = -700;
      });
    placeCam();
    renderer.render(scene, cam);
    placeLabels();
    if (firstFrame) {
      firstFrame = false;
      events.onReady();
    }
    if (busy && visible) raf = requestAnimationFrame(frame);
  };
  const wake = () => {
    if (!raf && visible && alive) {
      lastT = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };
  const io = new IntersectionObserver((es) => {
    visible = es[0].isIntersecting && !document.hidden;
    wake();
  });
  io.observe(host);
  const onVis = () => {
    visible = !document.hidden;
    wake();
  };
  document.addEventListener("visibilitychange", onVis);

  // ---------------------------------------------------------------- input
  const ray = new THREE.Raycaster(), NDC = new THREE.Vector2();
  const hit = (cx: number, cy: number, objs: THREE.Object3D[]) => {
    const r = canvas.getBoundingClientRect();
    NDC.set(((cx - r.left) / Wd) * 2 - 1, -((cy - r.top) / Ht) * 2 + 1);
    ray.setFromCamera(NDC, cam);
    return ray.intersectObjects(objs, false)[0];
  };
  const panBy = (dx: number, dy: number) => {
    const k = (2 * orb.dist * TAN) / Ht, fk = k / Math.max(0.45, Math.sin(orb.pitch));
    const rx = Math.cos(orb.yaw), rz = -Math.sin(orb.yaw), fx = -Math.sin(orb.yaw), fz = -Math.cos(orb.yaw);
    orb.tx += -rx * dx * k + fx * dy * fk;
    orb.tz += -rz * dx * k + fz * dy * fk;
  };
  // While the person explores freely, report the field the camera is closest to.
  const follow = () => {
    if (ground) return;
    let best: ValleyField | null = null, bd = 1e9;
    for (const f of layout.fields) {
      const d = Math.hypot(orb.tx - f.cx, orb.tz - f.cz);
      if (d < bd) {
        bd = d;
        best = f;
      }
    }
    const v = best && orb.dist < 140 && bd < best.w * 0.85 ? best.id : null;
    if (v !== view) {
      view = v;
      events.onNear(v);
    }
  };
  const zoomAt = (factor: number, cx?: number, cy?: number) => {
    const before = orb.dist;
    orb.dist *= factor;
    clampOrb();
    if (cx !== undefined && cy !== undefined && factor < 1) {
      const h = hit(cx, cy, [land]);
      if (h) {
        const t = 1 - orb.dist / before;
        orb.tx += (h.point.x - orb.tx) * t;
        orb.tz += (h.point.z - orb.tz) * t;
      }
    }
    clampOrb();
    follow();
    wake();
  };
  const ptrs = new Map<number, { x: number; y: number }>();
  let gesture: { rotate: boolean; sx: number; sy: number; pinch: { d: number; ang: number } | null } | null = null;
  let moved = false;
  let interactive = false;
  const onDown = (e: PointerEvent) => {
    if (!interactive) return;
    canvas.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    tween = null;
    moved = false;
    gesture = { rotate: e.button === 2 || e.shiftKey || e.ctrlKey, sx: e.clientX, sy: e.clientY, pinch: null };
  };
  const onMove = (e: PointerEvent) => {
    const p = ptrs.get(e.pointerId);
    if (!p || !gesture) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (!moved && Math.hypot(e.clientX - gesture.sx, e.clientY - gesture.sy) < 6) return;
    moved = true;
    host.style.cursor = "grabbing";
    if (ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
      if (gesture.pinch) {
        orb.dist *= gesture.pinch.d / d;
        orb.yaw -= ang - gesture.pinch.ang;
        panBy(dx / 2, dy / 2);
      }
      gesture.pinch = { d, ang };
    } else if (gesture.rotate) {
      orb.yaw -= dx * 0.005;
      orb.pitch += dy * 0.004;
    } else panBy(dx, dy);
    clampOrb();
    follow();
    wake();
  };
  const onUp = (e: PointerEvent) => {
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2 && gesture) gesture.pinch = null;
    if (!ptrs.size) {
      gesture = null;
      host.style.cursor = "";
    }
  };
  const onClick = (e: MouseEvent) => {
    if (!interactive) return;
    if (moved) {
      moved = false;
      return;
    }
    const h = hit(e.clientX, e.clientY, hitMeshes);
    if (!h) {
      if (sel) events.onSelect(null);
      return;
    }
    const id = h.object.userData.cid as string, fid = layout.blocks[id].fieldId;
    if (view !== fid && orb.dist > 140) events.onOpenArea(fid);
    else events.onSelect(sel === id ? null : id);
  };
  const onWheel = (e: WheelEvent) => {
    if (!interactive || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    tween = null;
    zoomAt(Math.exp(e.deltaY * 0.0011), e.clientX, e.clientY);
  };
  const noMenu = (e: Event) => { if (interactive) e.preventDefault(); };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("click", onClick);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("contextmenu", noMenu);

  const ro = new ResizeObserver(() => {
    Wd = Math.max(1, host.clientWidth);
    Ht = Math.max(1, host.clientHeight);
    cam.aspect = Wd / Ht;
    cam.updateProjectionMatrix();
    renderer.setSize(Wd, Ht, false);
    if (!tween) Object.assign(orb, goal());
    wake();
  });
  ro.observe(host);
  applyLook();

  return {
    update(next) {
      model = next;
      slots.forEach((s, i) => {
        const to = slotTarget(s);
        if (to > s.to && s.cur < 0.01) s.delay = rnd() * 1.2;
        s.to = to;
        if (reduced) s.cur = to;
        s.col = slotColor(s);
        writeSlot(i);
      });
      dirtyTrees();
      conceptIds.forEach(paintBlock);
      syncFlags();
      renderer.shadowMap.needsUpdate = true;
      fillLabels();
      showSelection();
      wake();
    },
    setLook(l) {
      look = l;
      applyLook();
      wake();
    },
    view(areaId, fly) {
      view = areaId && fieldOf.has(areaId) ? areaId : null;
      if (fly) flyTo(goal(), false);
      wake();
    },
    select(id) {
      sel = id;
      showSelection();
      wake();
    },
    zoom(f) {
      tween = null;
      zoomAt(f);
    },
    setInteractive(enabled) {
      interactive = enabled;
      canvas.style.touchAction = enabled ? "none" : "";
      canvas.style.cursor = enabled ? "grab" : "";
      if (!enabled) {
        for (const id of ptrs.keys()) if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
        ptrs.clear();
        gesture = null;
        moved = false;
        host.style.cursor = "";
      }
    },
    setGroundView(enabled) {
      if (ground === enabled) return;
      ground = enabled;
      flyTo(goal(), false);
    },
    destroy() {
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => {
          const t = (x as THREE.MeshLambertMaterial).map;
          if (t) t.dispose();
          x.dispose();
        });
      });
      leafDepth.dispose();
      textures.forEach((texture) => texture.dispose());
      renderer.dispose();
      // dispose() frees buffers but keeps the context alive until garbage collection; leaving
      // and returning to the orchard would pile contexts up until the browser drops or crashes.
      renderer.forceContextLoss();
      canvas.remove();
      labels.remove();
    },
  };
}
