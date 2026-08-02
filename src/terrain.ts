import * as THREE from "three";
import type { RouteData } from "./route";

const TERRAIN_HALF_WIDTH = 220;
const CROSS_SEGMENTS = 14;
const ALONG_SPACING = 35;
const VALLEY_RISE = 70;

function noise2(a: number, b: number): number {
  return (
    Math.sin(a * 0.013 + b * 1.7) * 0.6 +
    Math.sin(a * 0.031 - b * 0.9 + 3.1) * 0.3 +
    Math.sin(a * 0.07 + b * 3.3 - 1.2) * 0.15
  );
}

/**
 * Wysokosc terenu wzgledem drogi w danym punkcie t krzywej i przesunieciu
 * bocznym f w [-1,1]. Przy f=0 (na drodze) MUSI zwracac dokladnie roadY -
 * bez tego szum terenu potrafi "wystawac" ponad jezdnie.
 */
function terrainHeight(roadY: number, distAlong: number, f: number): number {
  const af = Math.abs(f);
  const rise = VALLEY_RISE * Math.pow(af, 1.6);
  const bumps = noise2(distAlong, f * 40) * (12 * af);
  return roadY + rise + bumps;
}

export function buildTerrain(route: RouteData): THREE.Mesh {
  const along = Math.max(20, Math.round(route.totalLength / ALONG_SPACING));
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  const lowColor = new THREE.Color(0x5b7a42); // laka przy drodze
  const highColor = new THREE.Color(0x2e4a2a); // ciemny las na zboczach

  for (let i = 0; i <= along; i++) {
    const t = i / along;
    const point = route.curve.getPointAt(t);
    const tangent = route.curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const distAlong = t * route.totalLength;

    for (let j = 0; j <= CROSS_SEGMENTS; j++) {
      const f = (j / CROSS_SEGMENTS) * 2 - 1; // -1..1
      const offset = f * TERRAIN_HALF_WIDTH;
      const pos = point.clone().addScaledVector(right, offset);
      const y = terrainHeight(point.y, distAlong, f);
      positions.push(pos.x, y, pos.z);

      const c = lowColor.clone().lerp(highColor, Math.min(1, Math.abs(f) * 1.3));
      colors.push(c.r, c.g, c.b);

      if (i < along && j < CROSS_SEGMENTS) {
        const cols = CROSS_SEGMENTS + 1;
        const a = i * cols + j;
        const b = a + 1;
        const c2 = (i + 1) * cols + j;
        const d = c2 + 1;
        indices.push(a, c2, b, b, c2, d);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.position.y -= 0.15; // ciut nizej niz droga, zeby nie z-fightowac z asfaltem
  return mesh;
}
