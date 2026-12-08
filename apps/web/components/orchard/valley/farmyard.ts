import * as THREE from "three";
import { height } from "@/lib/valley/layout";

interface Buildings {
  limestone: THREE.Texture;
  tiles: THREE.Texture;
}

export function makeFarmyard(scene: THREE.Scene, textures: Buildings, random: () => number) {
  const warm = new THREE.MeshLambertMaterial({ color: "#e5d5b1", map: textures.limestone });
  const cool = new THREE.MeshLambertMaterial({ color: "#b9ad96", map: textures.limestone });
  const clay = new THREE.MeshLambertMaterial({ color: "#bd927d", map: textures.tiles, side: THREE.DoubleSide });
  const timber = new THREE.MeshLambertMaterial({ color: "#514031" });
  const trim = new THREE.MeshLambertMaterial({ color: "#99836a" });
  const shutters = new THREE.MeshLambertMaterial({ color: "#4a5951" });
  const glass = new THREE.MeshLambertMaterial({ color: "#2b3539", emissiveIntensity: 0.48 });
  const scale = new THREE.Vector3(), orientation = new THREE.Quaternion(), point = new THREE.Vector3(), matrix = new THREE.Matrix4();

  const box = (group: THREE.Group, material: THREE.Material, dimensions: [number, number, number], position: [number, number, number]) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...dimensions), material);
    mesh.position.set(...position);
    group.add(mesh);
    return mesh;
  };

  function building(x: number, z: number, w: number, d: number, h: number, rise: number, yaw: number, house: boolean) {
    const group = new THREE.Group();
    const stone = house ? warm : cool;
    box(group, cool, [w + 0.22, 1.2, d + 0.24], [0, 0, 0]);
    box(group, stone, [w, h, d], [0, h / 2, 0]);

    const gable = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, rise)]);
    const gableMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: d, bevelEnabled: false }), stone);
    // ExtrudeGeometry defaults to world units; translate the masonry UVs into tile coordinates.
    const uv = gableMesh.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h);
    gableMesh.position.set(0, h, -d / 2);
    group.add(gableMesh);

    const pitch = Math.atan2(rise, w / 2);
    const eave = 0.55;
    const roof = new THREE.PlaneGeometry(Math.hypot(w / 2, rise) + eave, d + 1);
    roof.rotateX(-Math.PI / 2);
    const roofUV = roof.attributes.uv;
    for (let i = 0; i < roofUV.count; i++) roofUV.setXY(i, roofUV.getY(i), roofUV.getX(i));
    for (const side of [-1, 1]) {
      const panel = new THREE.Mesh(roof, clay);
      panel.rotation.z = -side * pitch;
      panel.position.set(side * (w / 4 + Math.cos(pitch) * eave / 2), h + rise / 2 - Math.sin(pitch) * eave / 2 + 0.075, 0);
      group.add(panel);
      box(group, timber, [0.28, 0.27, d + 1], [side * (w / 2 + Math.cos(pitch) * eave), h - Math.sin(pitch) * eave, 0]);
    }
    box(group, clay, [0.31, 0.22, d + 1.02], [0, h + rise + 0.07, 0]);
    if (house) {
      box(group, stone, [0.95, 2.9, 0.8], [-1.2, h + rise + 0.32, -1.4]);
      box(group, trim, [1.1, 0.22, 0.98], [-1.2, h + rise + 1.74, -1.4]);
    }

    const front = d / 2;
    const entryWidth = house ? 1.3 : 3;
    const entryHeight = house ? 2.45 : 3.4;
    box(group, trim, [entryWidth + 0.36, entryHeight + 0.17, 0.23], [0, entryHeight / 2, front + 0.05]);
    box(group, timber, [entryWidth, entryHeight, 0.21], [0, entryHeight / 2, front + 0.19]);
    for (let board = 1; board < 7; board++) {
      box(group, trim, [0.024, entryHeight - 0.12, 0.02], [(board / 7 - 0.5) * entryWidth, entryHeight / 2, front + 0.3]);
    }

    const windowPositions = house
      ? [[-4.5, 2], [4.5, 2], [-4.5, 4.7], [0, 4.7], [4.5, 4.7]]
      : [[-3.15, 3.3], [3.15, 3.3]];
    for (const [wx, wy] of windowPositions) {
      box(group, trim, [1.42, 1.58, 0.22], [wx, wy, front + 0.05]);
      box(group, glass, [1.05, 1.21, 0.12], [wx, wy, front + 0.18]);
      box(group, timber, [0.055, 1.23, 0.075], [wx, wy, front + 0.25]);
      box(group, timber, [1.07, 0.06, 0.075], [wx, wy, front + 0.25]);
      box(group, trim, [1.54, 0.14, 0.38], [wx, wy - 0.79, front + 0.12]);
      if (house) {
        box(group, shutters, [0.39, 1.34, 0.15], [wx - 0.82, wy, front + 0.14]);
        box(group, shutters, [0.39, 1.34, 0.15], [wx + 0.82, wy, front + 0.14]);
      }
    }

    group.traverse((part) => {
      if (part instanceof THREE.Mesh) part.castShadow = part.receiveShadow = true;
    });
    group.position.set(x, height(x, z) - 0.33, z);
    group.rotation.y = yaw;
    scene.add(group);
  }

  building(-37, 73, 13, 8, 6.4, 3.1, 0.19, true);
  building(-16, 69, 10, 12, 5.2, 3.7, -0.2, false);

  // Two dry-stone walls outline the farmyard and leave the driveway open.
  const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1), cool, 128);
  let count = 0;
  for (const [start, end, z] of [[-60, -46, 64], [-41, -9, 61]]) {
    for (let course = 0; course < 3; course++) {
      for (let x = start + (course % 2) * 0.6; x < end; x += 1.25) {
        const pz = z + Math.sin(x * 0.1) * 1.25 + random() * 0.2;
        point.set(x, height(x, pz) + course * 0.35 + 0.08, pz);
        orientation.setFromAxisAngle(new THREE.Vector3(0, 1, 0), random() * 3);
        scale.set(0.74 + random() * 0.17, 0.24 + random() * 0.08, 0.42 + random() * 0.11);
        stones.setMatrixAt(count++, matrix.compose(point, orientation, scale));
      }
    }
  }
  stones.count = count;
  stones.castShadow = stones.receiveShadow = true;
  scene.add(stones);
  return glass;
}
