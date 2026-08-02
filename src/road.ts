import * as THREE from "three";
import type { RouteData } from "./route";

const ROAD_WIDTH = 7;
const SHOULDER_WIDTH = 2.5;
const SAMPLES_PER_METER = 1 / 8; // jeden przekroj co ~8m

interface RibbonData {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
}

function buildRibbonData(
  curve: THREE.CatmullRomCurve3,
  divisions: number,
  halfWidth: number,
  yOffset: number,
  uvRepeat: number
): RibbonData {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i <= divisions; i++) {
    const t = i / divisions;
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();

    const left = point.clone().addScaledVector(right, -halfWidth);
    const rightPt = point.clone().addScaledVector(right, halfWidth);

    positions.push(left.x, left.y + yOffset, left.z);
    positions.push(rightPt.x, rightPt.y + yOffset, rightPt.z);
    normals.push(0, 1, 0, 0, 1, 0);

    const v = (t * curve.getLength()) / uvRepeat;
    uvs.push(0, v, 1, v);

    if (i < divisions) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  return { positions, normals, uvs, indices };
}

function ribbonMesh(data: RibbonData, color: number): THREE.Mesh {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(data.positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(data.uvs, 2));
  geometry.setIndex(data.indices);
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.95,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

export function buildRoad(route: RouteData): THREE.Group {
  const group = new THREE.Group();
  const divisions = Math.max(50, Math.round(route.totalLength * SAMPLES_PER_METER));

  const shoulders = ribbonMesh(
    buildRibbonData(route.curve, divisions, ROAD_WIDTH / 2 + SHOULDER_WIDTH, -0.05, 6),
    0x6b6a62
  );
  const asphalt = ribbonMesh(buildRibbonData(route.curve, divisions, ROAD_WIDTH / 2, 0, 6), 0x3a3b3f);
  const centerLine = ribbonMesh(buildRibbonData(route.curve, divisions, 0.08, 0.02, 4), 0xdcd06a);

  group.add(shoulders, asphalt, centerLine);
  return group;
}

export interface RoadColliderSegment {
  position: { x: number; y: number; z: number };
  quaternion: { x: number; y: number; z: number; w: number };
  halfExtents: { x: number; y: number; z: number };
}

const COLLIDER_SPACING = 6; // gestsza siatka - mniejsze "progi" na zlaczach skrzyn przy zakretach
const COLLIDER_HALF_HEIGHT = 0.5;

/**
 * Lancuch prostych, zorientowanych skrzyn (box) wzdluz trasy - solidniejszy
 * i stabilniejszy dla spoczywajacego pojazdu niz jeden duzy TriMesh (ktory
 * w Rapierze powodowal przepadanie auta przez podloze przy dluzszym kontakcie).
 */
const PHYSICS_HALF_WIDTH = 45; // szersza niz wizualne pobocze - margines na zjazd z jezdni

export function buildRoadColliderSegments(route: RouteData): RoadColliderSegment[] {
  const halfWidth = PHYSICS_HALF_WIDTH;
  const n = Math.max(10, Math.round(route.totalLength / COLLIDER_SPACING));
  const defaultForward = new THREE.Vector3(0, 0, 1);
  const segments: RoadColliderSegment[] = [];

  // Pas startowy: kawalek podloza PRZED t=0, zeby auto stojace/startujace
  // dokladnie na starcie nie mialo tylnych kol zwieszonych poza krawedzia toru.
  {
    const p0 = route.curve.getPointAt(0);
    const tangent = route.curve.getTangentAt(0).normalize();
    const padLen = 10;
    const padCenter = p0.clone().addScaledVector(tangent, -padLen / 2);
    const quat = new THREE.Quaternion().setFromUnitVectors(defaultForward, tangent);
    segments.push({
      position: { x: padCenter.x, y: padCenter.y, z: padCenter.z },
      quaternion: { x: quat.x, y: quat.y, z: quat.z, w: quat.w },
      halfExtents: { x: halfWidth, y: COLLIDER_HALF_HEIGHT, z: padLen / 2 },
    });
  }

  for (let i = 0; i < n; i++) {
    const p0 = route.curve.getPointAt(i / n);
    const p1 = route.curve.getPointAt((i + 1) / n);
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    const segLen = p0.distanceTo(p1);
    const dir = p1.clone().sub(p0).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(defaultForward, dir);

    segments.push({
      position: { x: mid.x, y: mid.y, z: mid.z },
      quaternion: { x: quat.x, y: quat.y, z: quat.z, w: quat.w },
      halfExtents: { x: halfWidth, y: COLLIDER_HALF_HEIGHT, z: segLen / 2 + 0.3 },
    });
  }

  return segments;
}
