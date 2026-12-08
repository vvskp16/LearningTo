import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type Cluster = readonly [x: number, y: number, z: number, width: number, height: number];

/** Branches and intersecting leaf cards have genuine volume when seen from above or in profile. */
export function canopyGeometry(clusters: readonly Cluster[], cardsPerCluster: number) {
  const cards: THREE.BufferGeometry[] = [];
  clusters.forEach(([x, y, z, width, height], index) => {
    for (let card = 0; card < cardsPerCluster; card++) {
      cards.push(new THREE.PlaneGeometry(width, height)
        .rotateZ(Math.sin(index + card) * 0.3)
        .rotateX(card === 0 ? 0.35 : card === 1 ? -0.44 : 1.23)
        .rotateY(index * 1.7 + card * 1.9)
        .translate(x, y, z));
    }
  });
  const geometry = mergeGeometries(cards);
  cards.forEach((card) => card.dispose());
  return geometry;
}

export function branchGeometry(wide: boolean) {
  const branches: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const branch = (from: THREE.Vector3, to: THREE.Vector3, radius: number) => {
    const direction = to.clone().sub(from);
    branches.push(new THREE.CylinderGeometry(radius * 0.33, radius, direction.length(), 6)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, direction.normalize()))
      .translate(...from.clone().lerp(to, 0.5).toArray()));
  };
  const fork = new THREE.Vector3(0.08, wide ? 1.1 : 0.9, 0);
  branch(new THREE.Vector3(0, -0.16, 0), fork, wide ? 0.32 : 0.19);
  for (let i = 0; i < 5; i++) {
    const angle = i * 2.4;
    const tip = new THREE.Vector3(Math.cos(angle) * (wide ? 1.45 : 0.8), 2.1 + i * 0.14, Math.sin(angle) * (wide ? 1.25 : 0.68));
    branch(fork, tip, wide ? 0.15 : 0.08);
  }
  const geometry = mergeGeometries(branches);
  branches.forEach((part) => part.dispose());
  return geometry;
}

/** Visible hints at the tips of a tree, tinted for blossom and the two fruit stages. */
export function orchardFruitGeometry() {
  const buds = ORCHARD_CLUSTERS.flatMap(([x, y, z], j) => {
    const angle = j * 2.4;
    const dx = Math.cos(angle) * 0.38, dz = Math.sin(angle) * 0.38;
    return [
      new THREE.IcosahedronGeometry(0.1).translate(x + dx, y + 0.33, z + dz),
      new THREE.IcosahedronGeometry(0.085).translate(x - dx, y + 0.39, z - dz),
    ];
  });
  const geometry = mergeGeometries(buds);
  buds.forEach((bud) => bud.dispose());
  return geometry;
}

export const ORCHARD_CLUSTERS: readonly Cluster[] = [
  [-0.59, 1.72, 0.15, 1.58, 1.44],
  [0.58, 1.92, 0.24, 1.64, 1.48],
  [0.08, 1.86, -0.54, 1.68, 1.42],
  [0.1, 2.46, 0.1, 1.46, 1.4],
  [-0.02, 1.58, 0.61, 1.43, 1.24],
];

export const SHADE_CLUSTERS: readonly Cluster[] = [
  [-1.02, 2.19, 0.3, 2.35, 2.1],
  [1.04, 2.45, 0.22, 2.4, 2.18],
  [0.14, 2.34, -1.01, 2.36, 2.15],
  [0.12, 3.18, 0.16, 2.24, 2.02],
  [-0.15, 2.14, 1.01, 2.05, 1.88],
  [-0.72, 2.76, -0.48, 1.92, 1.69],
];
