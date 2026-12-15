import {
  BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute, Group,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, QuadraticBezierCurve3, SphereGeometry, TorusGeometry, Vector3, type Curve,
} from "three";
import { pathTo, type SkillTree } from "./catalog";
import { GARDEN_PALETTE, gardenCoordinates, ornament, partStyle, seeded, type GardenPalette } from "./garden-art";
import type { TreeGeometry } from "./geometry";
import type { LeafStatus } from "./leaf";

type PickMesh = Mesh<BufferGeometry, MeshStandardMaterial>;

// Bark: grey-brown plates, dark fissures, and a little lichen on sunlit sides.
const barkPlate = new Color("#7b6656");
const barkFissure = new Color("#2a201b");
const lichen = new Color("#8f9a6c");
const up = new Vector3(0, 1, 0);

/** Collects several tubes into one geometry, so a limb and its twigs are one mesh. */
class Mesher {
  vertices: number[] = [];
  colors: number[] = [];
  indices: number[] = [];

  /** Light falls from above: undersides and the insides of forks sit in shade. */
  build() {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(this.vertices, 3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const normals = geometry.getAttribute("normal");
    for (let i = 0; i < normals.count; i++) {
      const light = 0.62 + 0.38 * (normals.getY(i) * 0.5 + 0.5);
      for (let k = 0; k < 3; k++) this.colors[i * 3 + k] *= light;
    }
    geometry.setAttribute("color", new Float32BufferAttribute(this.colors, 3));
    return geometry;
  }
}

/**
 * A tapered tube with vertical bark fissures that twist slowly along its length.
 * `flare` widens the base, as a trunk does where it meets its roots.
 */
function addTimber(out: Mesher, curve: Curve<Vector3>, base: number, tip: number, seed: string, flare = 0) {
  const length = curve.getLength();
  const steps = Math.max(10, Math.min(32, Math.round(length * 11)));
  const sides = base > 0.08 ? 16 : base > 0.03 ? 10 : 6;
  const frame = curve.computeFrenetFrames(steps, false);
  const random = seeded(seed);
  const fissures = Array.from({ length: sides }, () => random());
  const phase = random() * 6.28;
  const twist = (random() - 0.5) * 0.9;
  const lichenSide = random() * 6.28;
  const offset = out.vertices.length / 3;
  const color = new Color();
  const point = new Vector3();

  for (let row = 0; row <= steps; row++) {
    const t = row / steps;
    const center = curve.getPointAt(t);
    const radius = (tip + (base - tip) * (1 - t) ** 1.35) * (1 + flare * (1 - t) ** 3);
    for (let side = 0; side < sides; side++) {
      const angle = side / sides * Math.PI * 2 + twist * t;
      // Deep, narrow fissures between broad plates; shallower on thin twigs.
      const groove = fissures[side] < 0.4 ? 1 : 0;
      // Plates break every so often along the length, at a fixed size in world units.
      const plate = Math.sin(t * length * 9 + fissures[side] * 9 + phase) * 0.5 + 0.5;
      const depth = Math.min(1, base * 6);
      const r = radius * (1 - depth * (groove * 0.15 + plate * 0.04));
      point.copy(center)
        .addScaledVector(frame.normals[row], Math.cos(angle) * r)
        .addScaledVector(frame.binormals[row], Math.sin(angle) * r);
      out.vertices.push(point.x, point.y, point.z);
      color.copy(barkPlate).lerp(barkFissure, groove * 0.78 * depth + (1 - plate) * 0.3);
      const moss = Math.max(0, Math.cos(angle - lichenSide)) * (1 - t) * 0.32 * depth;
      color.lerp(lichen, moss * (1 - groove));
      out.colors.push(color.r, color.g, color.b);
      if (row < steps) {
        const a = offset + row * sides + side;
        const b = offset + row * sides + (side + 1) % sides;
        out.indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }
  // Round off the tip, so no flat collar shows where a limb continues from it.
  const tipCenter = curve.getPointAt(1);
  const tangent = curve.getTangentAt(1);
  const tipRadius = tip;
  color.copy(barkPlate).lerp(barkFissure, 0.2);
  let last = offset + steps * sides;
  for (const lift of [0.5, 0.85]) {
    const ringStart = out.vertices.length / 3;
    const r = tipRadius * Math.cos(Math.asin(lift));
    const center = tipCenter.clone().addScaledVector(tangent, tipRadius * lift);
    for (let side = 0; side < sides; side++) {
      const angle = side / sides * Math.PI * 2 + twist;
      point.copy(center)
        .addScaledVector(frame.normals[steps], Math.cos(angle) * r)
        .addScaledVector(frame.binormals[steps], Math.sin(angle) * r);
      out.vertices.push(point.x, point.y, point.z);
      out.colors.push(color.r, color.g, color.b);
      const a = last + side;
      const b = last + (side + 1) % sides;
      out.indices.push(a, b, ringStart + side, b, ringStart + (side + 1) % sides, ringStart + side);
    }
    last = ringStart;
  }
  const capIndex = out.vertices.length / 3;
  const apex = tipCenter.clone().addScaledVector(tangent, tipRadius);
  out.vertices.push(apex.x, apex.y, apex.z);
  out.colors.push(color.r, color.g, color.b);
  for (let side = 0; side < sides; side++) out.indices.push(last + side, last + (side + 1) % sides, capIndex);
}

/** A grown limb wanders a little; it is never a perfect arc. */
function gnarl(curve: QuadraticBezierCurve3, seed: string, amount = 0.05) {
  const random = seeded(`${seed}:gnarl`);
  const length = curve.getLength();
  const points = [0, 0.3, 0.62, 1].map((t, i, all) => {
    const p = curve.getPoint(t);
    if (i === 0 || i === all.length - 1) return p;
    return p.add(new Vector3(random() - 0.5, (random() - 0.5) * 0.6, random() - 0.5).multiplyScalar(length * amount));
  });
  return new CatmullRomCurve3(points, false, "centripetal");
}

/** Bare side shoots along a limb. They carry no markers, so they never imply progress. */
function addTwigs(out: Mesher, curve: Curve<Vector3>, base: number, tip: number, seed: string, count: number) {
  const random = seeded(`${seed}:twigs`);
  const length = curve.getLength();
  for (let i = 0; i < count; i++) {
    const t = 0.3 + random() * 0.6;
    const at = curve.getPointAt(t);
    const along = curve.getTangentAt(t);
    const side = new Vector3(random() - 0.5, random() * 0.6, random() - 0.5).cross(along).normalize();
    const direction = along.clone().multiplyScalar(0.55).add(side).add(new Vector3(0, 0.35, 0)).normalize();
    const reach = length * (0.16 + random() * 0.14);
    const thickness = Math.max(0.006, (tip + (base - tip) * (1 - t)) * 0.38);
    const end = at.clone().addScaledVector(direction, reach);
    const mid = at.clone().addScaledVector(direction, reach * 0.5).add(new Vector3(0, reach * 0.12, 0));
    const twig = new QuadraticBezierCurve3(at.clone().addScaledVector(direction, -thickness), mid, end);
    addTimber(out, twig, thickness, 0.003, `${seed}:twig${i}`);
    // A fork near the end of longer shoots.
    if (reach > 0.28) {
      const forkAt = twig.getPointAt(0.65);
      const fork = direction.clone().applyAxisAngle(along, random() < 0.5 ? 0.9 : -0.9).add(new Vector3(0, 0.25, 0)).normalize();
      const forkEnd = forkAt.clone().addScaledVector(fork, reach * 0.4);
      addTimber(out, new QuadraticBezierCurve3(forkAt, forkAt.clone().lerp(forkEnd, 0.5).add(new Vector3(0, reach * 0.05, 0)), forkEnd), thickness * 0.5, 0.002, `${seed}:fork${i}`);
    }
  }
}

/** Indexed sheet over (u along, v across), with a colour per vertex. */
function sheet(rows: number, cols: number, at: (u: number, v: number) => [number, number, number], shade: (u: number, v: number) => number) {
  const vertices: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= cols; j++) {
      const u = i / rows;
      const v = j / cols * 2 - 1;
      vertices.push(...at(u, v));
      const c = shade(u, v);
      colors.push(c, c, c);
      if (i < rows && j < cols) {
        const a = i * (cols + 1) + j;
        indices.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1);
      }
    }
  }
  return { vertices, colors, indices };
}

function finish(parts: { vertices: number[]; colors: number[]; indices: number[] }[]) {
  const vertices: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (const part of parts) {
    const offset = vertices.length / 3;
    vertices.push(...part.vertices);
    colors.push(...part.colors);
    indices.push(...part.indices.map((i) => i + offset));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * An ovate leaf on a short stalk: finely toothed edge, a folded midrib,
 * pinnate veins, a tip that curls back, and a paler base.
 */
function leafBlade() {
  const blade = sheet(22, 12, (u, v) => {
    const width = 0.3 * Math.sin(Math.PI * u ** 0.85) ** 0.8;
    const edge = Math.abs(v) > 0.99 ? 1 - 0.07 * Math.abs(Math.sin(u * Math.PI * 11)) : 1;
    const x = width * v * edge;
    const y = u + (Math.abs(v) > 0.99 ? 0.012 * Math.sin(u * Math.PI * 11) : 0);
    const z = 0.07 * Math.abs(v) * width / 0.3 - 0.16 * u * u + 0.018 * Math.sin(u * 13 + v * 2) * Math.abs(v);
    return [x, y, z];
  }, (u, v) => {
    const midrib = Math.abs(v) < 0.09 ? 0.2 : 0;
    // Side veins run out from the midrib and forward toward the edge.
    const vein = Math.abs(((u - Math.abs(v) * 0.22) * 9) % 1 - 0.5) < 0.09 && Math.abs(v) < 0.85 ? 0.09 : 0;
    const base = 0.78 + 0.12 * (1 - u) - 0.1 * Math.abs(v) ** 3;
    return Math.min(1, base + midrib + vein);
  });
  const stalk = sheet(4, 6, (u, v) => {
    const a = v * Math.PI;
    return [Math.cos(a) * 0.016, -0.13 + u * 0.14, Math.sin(a) * 0.016 + 0.02 * u];
  }, () => 0.62);
  return finish([blade, stalk]);
}

/** A cupped blossom petal, rounded at the tip with a shallow notch, deeper in colour at its base. */
function petalShape() {
  return finish([sheet(10, 8, (u, v) => {
    const width = 0.55 * Math.sin(Math.PI * Math.min(1, u * 0.62 + 0.08)) ** 0.7;
    const notch = u > 0.9 ? 0.06 * (1 - Math.abs(v)) * (u - 0.9) * 10 : 0;
    return [width * v, u - notch, 0.28 * u * u + 0.12 * v * v];
  }, (u, v) => 0.82 + 0.18 * u - 0.05 * Math.abs(v))]);
}

const bend = (start: Vector3, mid: Vector3, end: Vector3) => new QuadraticBezierCurve3(start, mid, end);

/** A soft contact shadow where the roots meet the ground. Not selectable. */
function groundShadow() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const paint = canvas.getContext("2d")!;
  const fade = paint.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, "rgba(3, 16, 18, 0.55)");
  fade.addColorStop(0.55, "rgba(3, 16, 18, 0.22)");
  fade.addColorStop(1, "rgba(3, 16, 18, 0)");
  paint.fillStyle = fade;
  paint.fillRect(0, 0, 128, 128);
  const texture = new CanvasTexture(canvas);
  const shadow = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(3.6, 2.6, 1);
  shadow.position.y = -0.5;
  shadow.renderOrder = -1;
  shadow.userData.dispose = () => {
    texture.dispose();
    shadow.geometry.dispose();
    shadow.material.dispose();
  };
  return shadow;
}

/** An apple with a dimpled top and calyx, a sunlit blush and pale streaks. */
function appleShape(blush: Color) {
  const apple = new SphereGeometry(1, 28, 20);
  const points = apple.getAttribute("position");
  const colors: number[] = [];
  const pale = new Color("#e9d27a");
  const tone = new Color();
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i);
    const y = points.getY(i);
    const z = points.getZ(i);
    const angle = Math.atan2(z, x);
    const ring = Math.hypot(x, z);
    const taper = 1 + 0.12 * y + 0.04 * Math.cos(angle * 5) * Math.abs(y);
    const dimple = y > 0 ? 0.3 * (1 - ring) ** 2 : 0.18 * (1 - ring) ** 2;
    points.setXYZ(i, x * taper, y * 0.92 - (y > 0 ? dimple : -dimple), z * taper);
    // Streaks follow the meridians; the shaded side keeps a little of the pale ground colour.
    const streak = 0.5 + 0.5 * Math.sin(angle * 17 + Math.sin(y * 4) * 2);
    const shade = Math.max(0, -Math.cos(angle - 0.6)) * 0.4 + (y < -0.4 ? 0.25 : 0);
    tone.copy(blush).lerp(pale, Math.min(0.7, shade + streak * 0.12));
    colors.push(tone.r, tone.g, tone.b);
  }
  apple.setAttribute("color", new Float32BufferAttribute(colors, 3));
  apple.computeVertexNormals();
  return apple;
}

export function buildGardenMeshes(tree: SkillTree, geo: TreeGeometry, growth: ReadonlyMap<string, LeafStatus>, palette: GardenPalette, recent: ReadonlySet<string>) {
  const garden = new Group();
  const wood: PickMesh[] = [];
  const picks: PickMesh[] = [];
  const ornaments: Group[] = [];
  const points = new Map([...gardenCoordinates(tree, geo)].map(([id, point]) => [id, new Vector3(...point)]));
  const sphere = new SphereGeometry(1, 16, 12);
  const apples = new Map<string, BufferGeometry>();
  const appleFor = (color: string) => {
    let shape = apples.get(color);
    if (!shape) {
      shape = appleShape(new Color(color));
      apples.set(color, shape);
    }
    return shape;
  };
  const petal = petalShape();
  const halo = new TorusGeometry(1, 0.035, 6, 26);
  const paths = new Map([...tree.nodes.keys()].map((id) => [id, pathTo(tree, id).map((node) => node.id)]));
  const leafGeo = leafBlade();
  const solids = new Map<string, MeshStandardMaterial>();
  const solid = (color: string) => {
    let material = solids.get(color);
    if (!material) {
      material = new MeshStandardMaterial({ color, roughness: 0.54, emissive: color, emissiveIntensity: 0.11 });
      solids.set(color, material);
    }
    return material;
  };
  const tints = new Map<string, MeshStandardMaterial>();
  /** A vertex-coloured material: petals and apples carry their own shading. */
  const tinted = (color: string, sheen: number, roughness = 0.6) => {
    const key = `${color}:${sheen}:${roughness}`;
    let material = tints.get(key);
    if (!material) {
      material = new MeshStandardMaterial({ color, vertexColors: true, side: DoubleSide, roughness, emissive: color, emissiveIntensity: sheen * 0.2 });
      tints.set(key, material);
    }
    return material;
  };
  const addWood = (id: string, shape: Mesher, selectable = false) => {
    const mesh = new Mesh(shape.build(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.94, side: DoubleSide }));
    mesh.userData.nodeId = id;
    garden.add(mesh);
    wood.push(mesh);
    if (selectable) picks.push(mesh);
  };
  const root = points.get(tree.rootId)!;
  const trunk = new Mesher();
  // The trunk stands upright, with only a slight natural sway.
  // It runs a little past the crown fork and narrows to the limbs' width, so they grow out of it.
  const crownTop = root.clone().add(new Vector3(0, 0.12, 0));
  addTimber(trunk, gnarl(bend(new Vector3(root.x, -0.3, root.z), new Vector3(root.x - 0.05, 1.1, root.z), crownTop), tree.rootId, 0.012), 0.38, 0.24, tree.rootId, 0.45);
  addWood(tree.rootId, trunk, true);
  // Buttress roots leave the flared base, run along the ground and dive into it.
  const roots = new Mesher();
  for (let i = 0; i < 7; i++) {
    const angle = i * Math.PI * 2 / 7 + 0.35;
    const reach = 1.05 + i % 3 * 0.3;
    const tip = new Vector3(Math.cos(angle) * reach, -0.6, Math.sin(angle) * reach * 0.72);
    const start = new Vector3(Math.cos(angle) * 0.1, 0.18, Math.sin(angle) * 0.08);
    // Run outward along the ground first, then dip into it.
    const knee = new Vector3(Math.cos(angle) * reach * 0.7, -0.42, Math.sin(angle) * reach * 0.5);
    addTimber(roots, gnarl(bend(start, knee, tip), `root${i}`, 0.04), 0.21 - i * 0.01, 0.02, `root${i}`);
  }
  addWood(tree.rootId, roots);
  garden.add(groundShadow());

  // Each planted concept owns a single selectable marker at its branch tip.
  const leafMaterials = new Map<string, MeshStandardMaterial>();
  function addMilestone(id: string, at: Vector3, state: LeafStatus) {
    const kind = ornament(state.stage);
    if (!kind) return;
    const owner = tree.nodes.get(id)!;
    const path = paths.get(id)!;
    const mark = new Group();
    mark.userData.nodeId = id;
    mark.userData.conceptId = owner.conceptId;
    mark.userData.stage = state.stage;
    mark.position.copy(at);
    mark.position.z += 0.11;
    const dot = (color: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, rotation = 0, shape: BufferGeometry = sphere, material = solid(color)) => {
      const mesh = new Mesh(shape, material);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      mesh.rotation.z = rotation;
      mesh.userData.nodeId = id;
      picks.push(mesh);
      mark.add(mesh);
    };
    const style = kind === "seed" ? null : partStyle(path, kind, palette);
    if (kind === "seed") {
      // A planted concept shows a small, pale, still-folded bud that opens into a leaf with practice.
      const bud = new Mesh(leafGeo, solid("#c6e38e"));
      bud.scale.set(0.16, 0.3, 0.3);
      bud.rotation.z = at.x < 0 ? 0.4 : -0.4;
      bud.userData.nodeId = id;
      mark.add(bud);
      picks.push(bud);
    } else if (kind === "flower") {
      const blossom = tinted(style!.color, 0.5);
      for (let p = 0; p < 5; p++) {
        const angle = p * Math.PI * 2 / 5;
        const mesh = new Mesh(petal, blossom);
        mesh.scale.setScalar(0.2);
        mesh.rotation.set(-0.35, 0, -angle);
        mesh.userData.nodeId = id;
        picks.push(mesh);
        mark.add(mesh);
      }
      // Stamens: pale filaments topped with yellow anthers around a green centre.
      dot("#b8c872", 0, 0, 0.03, 0.04, 0.04, 0.03);
      for (let s = 0; s < 10; s++) {
        const angle = s * Math.PI * 2 / 10 + 0.3;
        const reach = 0.045 + (s % 2) * 0.014;
        dot("#f6e7c4", Math.sin(angle) * reach * 0.5, Math.cos(angle) * reach * 0.5, 0.05, 0.006, 0.006, 0.035);
        dot("#f2b937", Math.sin(angle) * reach, Math.cos(angle) * reach, 0.075, 0.013, 0.013, 0.011);
      }
    } else if (kind === "fruit") {
      const color = state.stage === "green-fruit" && style!.color === GARDEN_PALETTE.fruit.color ? "#a5c97d" : style!.color;
      dot(color, 0.022, -0.12, 0, 0.22, 0.245, 0.22, 0.1, appleFor(color), tinted("#ffffff", 0.08, 0.42));
      dot("#5c4030", 0.012, 0.1, 0, 0.018, 0.1, 0.018, -0.25);
    } else {
      const size = state.stage === "sprout" ? 0.32 : state.stage === "seedling" ? 0.43 : 0.55;
      const shade = state.health && state.health !== "lush" ? 0.82 : 1.25;
      const color = new Color(style!.color).multiplyScalar(shade);
      const key = color.getHexString();
      let material = leafMaterials.get(key);
      if (!material) {
        material = new MeshStandardMaterial({ color, side: DoubleSide, vertexColors: true, roughness: 0.55, metalness: 0 });
        leafMaterials.set(key, material);
      }
      const leaf = new Mesh(leafGeo, material);
      leaf.scale.setScalar(size);
      leaf.rotation.z = at.x < 0 ? 0.5 : -0.5;
      leaf.userData.nodeId = id;
      mark.add(leaf);
      picks.push(leaf);
    }
    if (style) {
      mark.scale.setScalar(style.scale);
      if (style.offset) mark.position.add(new Vector3(...style.offset));
      if (style.rotation) mark.rotation.set(...style.rotation);
    }
    if (recent.has(owner.conceptId!)) {
      const ring = new Mesh(halo, solid("#c69258"));
      ring.scale.setScalar(0.24);
      ring.position.set(0, 0.015, -0.13);
      mark.add(ring);
    }
    if (state.due) dot("#ffc164", 0.19, 0.16, 0.09, 0.063, 0.063, 0.055);
    garden.add(mark);
    ornaments.push(mark);
  }

  for (const node of tree.nodes.values()) {
    if (!node.parentId) continue;
    const at = points.get(node.id)!;
    const from = points.get(node.parentId)!;
    const parent = tree.nodes.get(node.parentId)!;
    const outward = parent.parentId ? from.clone().sub(points.get(parent.parentId)!).normalize() : up.clone();
    const width = geo.nodes.get(node.id)!.width / 170;
    const parentWidth = node.kind === "area" ? 0.23 : geo.nodes.get(node.parentId)!.width / 170 * 0.72;
    const base = Math.min(parentWidth * 0.96, node.kind === "area" ? Math.max(width * 1.45, 0.12) : width * 1.15);
    const midpoint = from.clone().addScaledVector(outward, from.distanceTo(at) * 0.46);
    const start = from.clone().addScaledVector(outward, -base * 0.82);
    const curve = gnarl(bend(start, midpoint, at), node.id, node.kind === "skill" ? 0.03 : 0.06);
    const tip = node.kind === "skill" ? 0.012 : width * 0.72;
    const limb = new Mesher();
    addTimber(limb, curve, base, tip, node.id);
    // Older wood carries more side shoots; concept stems stay clean so their markers read clearly.
    const shoots = node.kind === "area" ? 2 : node.kind === "subarea" ? 2 : node.kind === "topic" ? 1 : 0;
    if (shoots) addTwigs(limb, curve, base, tip, node.id, shoots);
    addWood(node.id, limb, true);

    const state = node.conceptId ? growth.get(node.conceptId) : undefined;
    if (state) addMilestone(node.id, at, state);
  }

  const paint = (selected: string) => {
    const focusPath = paths.get(selected) ?? [];
    const lit = (id: string) => selected === tree.rootId || focusPath.includes(id) || paths.get(id)?.includes(selected);
    for (const mesh of wood) mesh.material.color.set(lit(mesh.userData.nodeId) ? selected === tree.rootId ? "#fff5e7" : "#f6dcbc" : "#758c91");
    for (const mark of ornaments) mark.visible = lit(mark.userData.nodeId) || selected === tree.rootId;
  };

  const dispose = () => {
    garden.traverse((object) => object.userData.dispose?.());
    for (const mesh of wood) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    for (const material of solids.values()) material.dispose();
    sphere.dispose();
    for (const shape of apples.values()) shape.dispose();
    petal.dispose();
    for (const material of tints.values()) material.dispose();
    halo.dispose();
    for (const material of leafMaterials.values()) material.dispose();
    leafGeo.dispose();
  };
  return { garden, points, paint, dispose, picks };
}
