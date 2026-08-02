import * as THREE from "three";
import type { RouteData } from "./route";

function makeLabelSprite(text: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "rgba(20, 20, 20, 0.55)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = "bold 64px sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(20, 5, 1);
  return sprite;
}

function buildLandmarkBuilding(color: number): THREE.Group {
  const group = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(10, 9, 10),
    new THREE.MeshStandardMaterial({ color, roughness: 0.8 })
  );
  base.position.y = 4.5;
  base.castShadow = true;
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(8, 5, 4),
    new THREE.MeshStandardMaterial({ color: 0x7a2e2e, roughness: 0.9 })
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 9 + 2.5;
  roof.castShadow = true;
  group.add(base, roof);
  return group;
}

/** Stylizowane, umowne landmarki (nie kopie realnych budynkow) na wjazdach do miejscowosci. */
export function buildLandmarks(route: RouteData): THREE.Group {
  const group = new THREE.Group();
  const up = new THREE.Vector3(0, 1, 0);

  const placeAt = (t: number, label: string, color: number) => {
    const point = route.curve.getPointAt(t);
    const tangent = route.curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const pos = point.clone().addScaledVector(right, 18);

    const building = buildLandmarkBuilding(color);
    building.position.copy(pos);
    group.add(building);

    const label3d = makeLabelSprite(label);
    label3d.position.copy(pos).add(new THREE.Vector3(0, 16, 0));
    group.add(label3d);
  };

  placeAt(0.002, "WADOWICE", 0xd8c9a3);
  placeAt(0.998, "SUCHA BESKIDZKA", 0xc9b79c);

  return group;
}
