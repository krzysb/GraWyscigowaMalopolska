import * as THREE from "three";
import type { RouteData } from "./route";

const TREES_PER_KM_PER_SIDE = 90;
const MIN_OFFSET = 12;
const MAX_OFFSET = 190;
const ROAD_CLEARANCE = 12;

function noise2(a: number, b: number): number {
  return (
    Math.sin(a * 0.013 + b * 1.7) * 0.6 +
    Math.sin(a * 0.031 - b * 0.9 + 3.1) * 0.3 +
    Math.sin(a * 0.07 + b * 3.3 - 1.2) * 0.15
  );
}

function terrainHeight(roadY: number, distAlong: number, f: number): number {
  const af = Math.abs(f);
  const rise = 70 * Math.pow(af, 1.6);
  const bumps = noise2(distAlong, f * 40) * (12 * af);
  return roadY + rise + bumps;
}

/** Prosty generator liczb pseudolosowych (deterministyczny, zeby drzewa nie "skakaly" przy kazdym reload). */
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildTrees(route: RouteData): THREE.Group {
  const group = new THREE.Group();
  const totalTrees = Math.round((route.totalLength / 1000) * TREES_PER_KM_PER_SIDE * 2);

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.24, 2.2, 6);
  const canopyGeo = new THREE.ConeGeometry(1.6, 4.2, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 1 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x2f5233, roughness: 1 });

  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, totalTrees);
  const canopyMesh = new THREE.InstancedMesh(canopyGeo, canopyMat, totalTrees);
  trunkMesh.castShadow = true;
  canopyMesh.castShadow = true;

  const rand = mulberry32(12345);
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < totalTrees; i++) {
    const t = rand();
    const side = rand() < 0.5 ? -1 : 1;
    const offset = MIN_OFFSET + rand() * (MAX_OFFSET - MIN_OFFSET);
    // wiecej drzew dalej od drogi (na zboczach), mniej tuz przy poboczu
    if (rand() > (offset - MIN_OFFSET) / (MAX_OFFSET - MIN_OFFSET) + 0.15) {
      dummy.position.set(0, -1000, 0);
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(i, dummy.matrix);
      canopyMesh.setMatrixAt(i, dummy.matrix);
      continue;
    }

    const point = route.curve.getPointAt(t);
    const tangent = route.curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const distAlong = t * route.totalLength;
    const f = (offset * side) / 220;
    const y = terrainHeight(point.y, distAlong, f) - 0.15;

    const pos = point.clone().addScaledVector(right, offset * side + ROAD_CLEARANCE * side);
    const scale = 0.7 + rand() * 0.8;
    const rotY = rand() * Math.PI * 2;

    dummy.position.set(pos.x, y + 1.1 * scale, pos.z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(pos.x, y + 2.6 * scale, pos.z);
    dummy.updateMatrix();
    canopyMesh.setMatrixAt(i, dummy.matrix);
  }

  trunkMesh.instanceMatrix.needsUpdate = true;
  canopyMesh.instanceMatrix.needsUpdate = true;
  group.add(trunkMesh, canopyMesh);
  return group;
}
