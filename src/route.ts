import * as THREE from "three";
import rawRoute from "./data/route.json";
import { makeProjector, type GeoPoint, type LocalPoint } from "./geo";

export interface RouteData {
  /** Punkty trasy w metrach lokalnych, y = wysokosc wzgledna (0 = start). */
  points: LocalPoint[];
  curve: THREE.CatmullRomCurve3;
  totalLength: number;
  /** Dystanse (w metrach od startu) w ktorych stawiamy checkpointy. */
  checkpointDistances: number[];
}

const CHECKPOINT_SPACING_M = 500;

export function loadRoute(): RouteData {
  const geoPoints = rawRoute as GeoPoint[];
  const project = makeProjector(geoPoints[0].lat, geoPoints[0].lon);
  const baseElevation = geoPoints[0].elevation;

  const points: LocalPoint[] = geoPoints.map((p) => {
    const local = project(p);
    return { ...local, y: local.y - baseElevation };
  });

  const vec3Points = points.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const curve = new THREE.CatmullRomCurve3(vec3Points, false, "catmullrom", 0.15);

  // Dlugosc trasy i rozmieszczenie checkpointow co CHECKPOINT_SPACING_M.
  const totalLength = curve.getLength();
  const checkpointDistances: number[] = [];
  for (let d = CHECKPOINT_SPACING_M; d < totalLength; d += CHECKPOINT_SPACING_M) {
    checkpointDistances.push(d);
  }

  return { points, curve, totalLength, checkpointDistances };
}

/** Zwraca punkt i styczna (kierunek) na krzywej dla danego dystansu [m] od startu. */
export function sampleAtDistance(
  route: RouteData,
  distanceM: number
): { position: THREE.Vector3; tangent: THREE.Vector3 } {
  const t = THREE.MathUtils.clamp(distanceM / route.totalLength, 0, 1);
  return {
    position: route.curve.getPointAt(t),
    tangent: route.curve.getTangentAt(t),
  };
}
