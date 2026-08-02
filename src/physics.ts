import RAPIER from "@dimforge/rapier3d-compat";
import type { RouteData } from "./route";
import { buildRoadColliderSegments } from "./road";

export async function initPhysics(route: RouteData): Promise<RAPIER.World> {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });

  for (const seg of buildRoadColliderSegments(route)) {
    const desc = RAPIER.ColliderDesc.cuboid(seg.halfExtents.x, seg.halfExtents.y, seg.halfExtents.z)
      .setTranslation(seg.position.x, seg.position.y, seg.position.z)
      .setRotation(seg.quaternion)
      .setFriction(1.2);
    world.createCollider(desc);
  }

  // Siatka bezpieczenstwa: gdyby auto zjechalo poza fizyczny pas drogi,
  // nie spada w nieskonczonosc tylko ladujecej na dnie "doliny".
  const netDesc = RAPIER.ColliderDesc.cuboid(4000, 5, 12000).setTranslation(0, -80, -6000);
  world.createCollider(netDesc);

  return world;
}

export { RAPIER };
