import * as THREE from "three";
import type { RouteData } from "./route";

interface CheckpointPlane {
  position: THREE.Vector3;
  tangent: THREE.Vector3;
}

export class CheckpointSystem {
  readonly totalCount: number;
  passedCount = 0;
  finished = false;
  startTime: number | null = null;
  finishTime: number | null = null;
  lastCheckpointTime: number | null = null;

  private checkpoints: CheckpointPlane[];
  private nextIndex = 0;

  constructor(route: RouteData) {
    const distances = [...route.checkpointDistances, route.totalLength];
    this.checkpoints = distances.map((d) => {
      const t = d / route.totalLength;
      return {
        position: route.curve.getPointAt(t),
        tangent: route.curve.getTangentAt(t).normalize(),
      };
    });
    this.totalCount = this.checkpoints.length;
  }

  update(carPosition: THREE.Vector3, elapsedTime: number): boolean {
    if (this.startTime === null) this.startTime = elapsedTime;
    if (this.finished || this.nextIndex >= this.checkpoints.length) return false;

    const cp = this.checkpoints[this.nextIndex];
    const rel = carPosition.clone().sub(cp.position);
    const signedDist = rel.dot(cp.tangent);
    const lateral = rel.clone().sub(cp.tangent.clone().multiplyScalar(signedDist)).length();

    if (signedDist > 0 && lateral < 30) {
      this.nextIndex++;
      this.passedCount = this.nextIndex;
      this.lastCheckpointTime = elapsedTime;
      if (this.nextIndex >= this.checkpoints.length) {
        this.finished = true;
        this.finishTime = elapsedTime;
      }
      return true;
    }
    return false;
  }
}
