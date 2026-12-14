import {
  BufferGeometry, Color, DoubleSide, Euler, Float32BufferAttribute, Group, InstancedMesh,
  Mesh, MeshStandardMaterial, Object3D, QuadraticBezierCurve3, SphereGeometry, TorusGeometry, Vector3,
} from "three";
import { pathTo, type SkillTree } from "./catalog";
import { GARDEN_PALETTE, gardenCoordinates, ornament, partStyle, seeded, type GardenPalette, type PartOverride } from "./garden-art";
import type { TreeGeometry } from "./geometry";
import type { LeafStatus } from "./leaf";

interface Leaf {
  owner: string;
  at: Vector3;
  rotation: Euler;
  size: number;
  color: Color;
}

type PickMesh = Mesh<BufferGeometry, MeshStandardMaterial>;

const bark = new Color("#875b42");
const barkShadow = new Color("#3b2c2c");
const farLeaf = new Color("#254e51");
const up = new Vector3(0, 1, 0);

/** A tapered, ridged tube with a shared centreline for bark, twigs and leaf placement. */
function timber(curve: QuadraticBezierCurve3, base: number, tip: number, seed: string) {
  const steps = 16;
  const sides = 10;
  const frame = curve.computeFrenetFrames(steps, false);
  const vertices: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const random = seeded(seed);
  const ridges = Array.from({ length: sides }, () => 0.84 + random() * 0.3);
  const color = new Color();
  const point = new Vector3();

  for (let row = 0; row <= steps; row++) {
    const t = row / steps;
    const center = curve.getPointAt(t);
    const radius = tip + (base - tip) * (1 - t) ** 1.25;
    for (let side = 0; side < sides; side++) {
      const angle = side / sides * Math.PI * 2 + 0.08 * Math.sin(t * 4);
      const r = radius * ridges[side] * (0.98 + Math.sin(row * 0.44 + side) * 0.025);
      point.copy(center)
        .addScaledVector(frame.normals[row], Math.cos(angle) * r)
        .addScaledVector(frame.binormals[row], Math.sin(angle) * r);
      vertices.push(...point.toArray());
      color.copy(barkShadow).lerp(bark, 0.46 + ridges[side] * 0.42 + Math.sin(row * 0.78 + side * 1.2) * 0.06);
      colors.push(color.r, color.g, color.b);
      if (row < steps) {
        const a = row * sides + side;
        const b = row * sides + (side + 1) % sides;
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** A lanceolate silhouette with a raised midrib and short lateral veins. */
function leafBlade() {
  const points = [0, 0.1, 0.26, 0.44, 0.61, 0.79, 0.94, 1];
  const vertices: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (const [i, t] of points.entries()) {
    const width = 0.29 * Math.sin(Math.PI * t) ** 0.88;
    for (const side of [-1, -0.55, 0, 0.55, 1]) {
      const vein = side === 0 ? 1 : Math.abs(side) < 1 && i % 2 === 0 ? 0.76 : 0.62;
      vertices.push(width * side * (1 + 0.08 * Math.sin(t * 5 + side)), t + (side ? 0.075 * Math.sin(t * Math.PI) : 0), 0.10 * Math.sin(Math.PI * t) * (1 - Math.abs(side)) - 0.13 * t * t);
      colors.push(vein, vein, vein);
    }
    for (let col = 0; i < points.length - 1 && col < 4; col++) {
      const j = i * 5 + col;
      indices.push(j, j + 1, j + 5, j + 1, j + 6, j + 5);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const bend = (start: Vector3, mid: Vector3, end: Vector3) => new QuadraticBezierCurve3(start, mid, end);

function appleShape() {
  const apple = new SphereGeometry(1, 20, 15);
  const points = apple.getAttribute("position");
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i);
    const y = points.getY(i);
    const z = points.getZ(i);
    const angle = Math.atan2(z, x);
    const taper = 1 + 0.12 * y + 0.045 * Math.cos(angle * 5) * Math.abs(y);
    points.setXYZ(i, x * taper, y * (0.95 - 0.17 * Math.abs(y) ** 8), z * taper);
  }
  apple.computeVertexNormals();
  return apple;
}

export function buildGardenMeshes(tree: SkillTree, geo: TreeGeometry, growth: ReadonlyMap<string, LeafStatus>, palette: GardenPalette, recent: ReadonlySet<string>) {
  const garden = new Group();
  const wood: PickMesh[] = [];
  const picks: PickMesh[] = [];
  const ornaments: Group[] = [];
  const foliage: Leaf[] = [];
  const points = new Map([...gardenCoordinates(tree, geo)].map(([id, point]) => [id, new Vector3(...point)]));
  const sphere = new SphereGeometry(1, 16, 12);
  const apple = appleShape();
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
  const addWood = (id: string, curve: QuadraticBezierCurve3, base: number, tip: number, selectable = false) => {
    const mesh = new Mesh(timber(curve, base, tip, id), new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: DoubleSide }));
    mesh.userData.nodeId = id;
    garden.add(mesh);
    wood.push(mesh);
    if (selectable) picks.push(mesh);
  };
  const root = points.get(tree.rootId)!;
  addWood(tree.rootId, bend(new Vector3(0.14, -0.22, 0), new Vector3(-0.46, 1.08, 0.28), root), 0.39, 0.23, true);
  for (let i = 0; i < 7; i++) {
    const angle = i * Math.PI * 2 / 7 + 0.35;
    const tip = new Vector3(Math.cos(angle) * (1.0 + i % 3 * 0.38), -0.23, Math.sin(angle) * 0.68);
    addWood(tree.rootId, bend(new Vector3(0.1, 0.11, 0), tip.clone().multiplyScalar(0.45).setY(-0.11), tip), 0.15 - i * 0.009, 0.009);
  }

  function addLeaf(id: string, at: Vector3, rotation: Euler, size: number, style: PartOverride & { color: string; scale: number }, shade: number) {
    if (style.offset) at.add(new Vector3(...style.offset));
    if (style.rotation) rotation.set(rotation.x + style.rotation[0], rotation.y + style.rotation[1], rotation.z + style.rotation[2]);
    foliage.push({ owner: id, at, rotation, size: size * style.scale, color: new Color(style.color).multiplyScalar(shade) });
  }

  function addMilestone(id: string, at: Vector3, state: LeafStatus) {
    const kind = ornament(state.stage);
    if (!kind) return;
    const owner = tree.nodes.get(id)!;
    const path = paths.get(id)!;
    const mark = new Group();
    mark.userData.nodeId = id;
    mark.position.copy(at);
    mark.position.z += 0.11;
    const dot = (color: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, rotation = 0, shape: BufferGeometry = sphere) => {
      const mesh = new Mesh(shape, solid(color));
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      mesh.rotation.z = rotation;
      mesh.userData.nodeId = id;
      picks.push(mesh);
      mark.add(mesh);
    };
    const style = kind === "seed" ? null : partStyle(path, kind, palette);
    if (kind === "seed") {
      dot("#c59662", 0, 0.015, 0, 0.078, 0.135, 0.055, -0.63);
    } else if (kind === "flower") {
      for (let petal = 0; petal < 5; petal++) {
        const angle = petal * Math.PI * 2 / 5;
        dot(style!.color, Math.sin(angle) * 0.12, Math.cos(angle) * 0.12, 0, 0.074, 0.125, 0.045, -angle);
      }
      dot("#ffcc6e", 0, 0, 0.052, 0.068, 0.068, 0.048);
    } else if (kind === "fruit") {
      const color = state.stage === "green-fruit" && style!.color === GARDEN_PALETTE.fruit.color ? "#a5c97d" : style!.color;
      dot(color, 0.022, -0.12, 0, 0.22, 0.245, 0.22, 0.1, apple);
      dot("#6e4d39", 0.015, 0.115, 0, 0.025, 0.085, 0.023, -0.3);
      addLeaf(id, at.clone().add(new Vector3(0.02, 0.15, 0.13)), new Euler(0.2, 0.3, -0.9), 0.27, partStyle(path, "leaf", palette), 1.3);
    } else {
      const count = state.stage === "sprout" ? 2 : state.stage === "seedling" ? 3 : 4;
      for (let index = 0; index < count; index++) {
        const direction = index % 2 ? 1 : -1;
        const health = state.health && state.health !== "lush" ? 0.82 : 1.25;
        addLeaf(id, at.clone().add(new Vector3(0, index * 0.055, 0.18)), new Euler(0.16 * index, 0.24 * direction, direction * (0.87 - index * 0.15)), 0.33 + count * 0.036, style!, health);
      }
    }
    if (style && kind !== "leaf") {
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
    const curve = bend(start, midpoint, at);
    addWood(node.id, curve, base, node.kind === "skill" ? 0.012 : width * 0.72, true);

    const random = seeded(node.id);
    const style = partStyle(paths.get(node.id)!, "leaf", palette);
    const twigCount = node.kind === "skill" ? 3 : 2;
    for (let twig = 0; twig < twigCount; twig++) {
      const start = curve.getPoint(0.55 + twig / twigCount * 0.39);
      const direction = twig % 2 === 0 ? -1 : 1;
      const reach = 0.30 + random() * 0.34;
      const tip = start.clone().add(new Vector3(direction * reach, 0.22 + random() * 0.38, (random() - 0.5) * 0.65));
      const shoot = bend(start, start.clone().lerp(tip, 0.42).add(new Vector3(direction * 0.05, -0.08, 0)), tip);
      addWood(node.id, shoot, node.kind === "skill" ? 0.024 : 0.035, 0.005);
      for (let index = 0; index < 4; index++) {
        const turn = index % 2 ? -1 : 1;
        addLeaf(node.id, shoot.getPoint(0.35 + index * 0.21),
          new Euler((random() - 0.5) * 1.4, (random() - 0.5) * 1.7, -direction * 0.63 + turn * (0.46 + random() * 0.83)),
          0.24 + random() * 0.22, style, 0.57 + random() * 0.58);
      }
    }
    const state = node.conceptId ? growth.get(node.conceptId) : undefined;
    if (state) addMilestone(node.id, at, state);
  }

  const leafMaterial = new MeshStandardMaterial({ side: DoubleSide, vertexColors: true, roughness: 0.62 });
  const leaves = new InstancedMesh(leafGeo, leafMaterial, foliage.length);
  const pose = new Object3D();
  for (const [i, leaf] of foliage.entries()) {
    pose.position.copy(leaf.at);
    pose.rotation.copy(leaf.rotation);
    pose.scale.setScalar(leaf.size);
    pose.updateMatrix();
    leaves.setMatrixAt(i, pose.matrix);
  }
  garden.add(leaves);

  const paint = (selected: string) => {
    const focusPath = paths.get(selected) ?? [];
    const lit = (id: string) => selected === tree.rootId || focusPath.includes(id) || paths.get(id)?.includes(selected);
    for (const mesh of wood) mesh.material.color.set(lit(mesh.userData.nodeId) ? selected === tree.rootId ? "#fff5e7" : "#ffd49d" : "#758c91");
    foliage.forEach((leaf, i) => {
      leaves.setColorAt(i, lit(leaf.owner) ? leaf.color : leaf.color.clone().lerp(farLeaf, 0.77));
    });
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
    for (const mark of ornaments) mark.visible = lit(mark.userData.nodeId) || selected === tree.rootId;
  };

  const dispose = () => {
    for (const mesh of wood) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    for (const material of solids.values()) material.dispose();
    sphere.dispose();
    apple.dispose();
    halo.dispose();
    leaves.dispose();
    leafGeo.dispose();
    leafMaterial.dispose();
  };
  return { garden, points, paint, dispose, picks };
}
