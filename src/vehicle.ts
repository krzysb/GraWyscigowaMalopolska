import RAPIER from "@dimforge/rapier3d-compat";
import * as THREE from "three";
import type { RouteData } from "./route";
import type { InputState } from "./input";

const CHASSIS_HALF = { x: 0.9, y: 0.4, z: 2.0 };
const WHEEL_RADIUS = 0.35;
const WHEEL_OFFSET_X = 0.85;
const WHEEL_OFFSET_Z = 1.6;
const WHEEL_CONNECTION_Y = -0.25;
const SUSPENSION_REST = 0.35;

const MAX_ENGINE_FORCE = 3200;
const MAX_STEER = 0.32;

export interface Vehicle {
  group: THREE.Group;
  chassisBody: RAPIER.RigidBody;
  controller: RAPIER.DynamicRayCastVehicleController;
  update(input: InputState, dt: number): void;
}

const START_OFFSET_M = 5; // kawalek od samego t=0, zeby auto mialo podloze pod obiema osiami

export function createVehicle(world: RAPIER.World, route: RouteData, scene: THREE.Scene): Vehicle {
  const startT = START_OFFSET_M / route.totalLength;
  const startPoint = route.curve.getPointAt(startT);
  const startTangent = route.curve.getTangentAt(startT).normalize();

  const forward = new THREE.Vector3(startTangent.x, 0, startTangent.z).normalize();
  const defaultForward = new THREE.Vector3(0, 0, 1);
  const quat = new THREE.Quaternion().setFromUnitVectors(defaultForward, forward);

  const chassisDesc = RAPIER.RigidBodyDesc.dynamic()
    .setTranslation(startPoint.x, startPoint.y + 1.2, startPoint.z)
    .setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w })
    .setLinearDamping(0.12)
    .setAngularDamping(3.5);
  const chassisBody = world.createRigidBody(chassisDesc);
  const chassisCollider = RAPIER.ColliderDesc.cuboid(CHASSIS_HALF.x, CHASSIS_HALF.y, CHASSIS_HALF.z).setDensity(
    200
  );
  world.createCollider(chassisCollider, chassisBody);

  const controller = world.createVehicleController(chassisBody);
  controller.indexUpAxis = 1;
  controller.setIndexForwardAxis = 2;

  const wheelPositions: [number, number, number][] = [
    [-WHEEL_OFFSET_X, WHEEL_CONNECTION_Y, WHEEL_OFFSET_Z],
    [WHEEL_OFFSET_X, WHEEL_CONNECTION_Y, WHEEL_OFFSET_Z],
    [-WHEEL_OFFSET_X, WHEEL_CONNECTION_Y, -WHEEL_OFFSET_Z],
    [WHEEL_OFFSET_X, WHEEL_CONNECTION_Y, -WHEEL_OFFSET_Z],
  ];

  for (const [x, y, z] of wheelPositions) {
    controller.addWheel(
      { x, y, z },
      { x: 0, y: -1, z: 0 },
      { x: -1, y: 0, z: 0 },
      SUSPENSION_REST,
      WHEEL_RADIUS
    );
  }

  for (let i = 0; i < 4; i++) {
    controller.setWheelSuspensionStiffness(i, 20);
    controller.setWheelSuspensionCompression(i, 6);
    controller.setWheelSuspensionRelaxation(i, 4.5);
    controller.setWheelMaxSuspensionTravel(i, 0.2);
    controller.setWheelFrictionSlip(i, 3.5);
    controller.setWheelSideFrictionStiffness(i, 0.7);
  }

  // --- wizualizacja (placeholder: box + walce jako kola) ---
  const group = new THREE.Group();
  const bodyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(CHASSIS_HALF.x * 2, CHASSIS_HALF.y * 2, CHASSIS_HALF.z * 2),
    new THREE.MeshStandardMaterial({ color: 0xd4322c, roughness: 0.5, metalness: 0.3 })
  );
  bodyMesh.castShadow = true;
  group.add(bodyMesh);

  const wheelMeshes: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.28, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const wheel = new THREE.Mesh(wheelGeo, new THREE.MeshStandardMaterial({ color: 0x1a1a1a }));
    wheel.castShadow = true;
    group.add(wheel);
    wheelMeshes.push(wheel);
  }
  scene.add(group);

  function update(input: InputState, dt: number) {
    const engineForce = input.throttle ? MAX_ENGINE_FORCE : input.brake ? -MAX_ENGINE_FORCE * 0.6 : 0;

    // Im szybciej, tym mniejszy maksymalny skret - zapobiega dachowaniu na ostrym skrecie przy duzej predkosci.
    const speed = Math.abs(controller.currentVehicleSpeed());
    const steerLimit = MAX_STEER / (1 + speed / 6);
    const steer = input.left ? steerLimit : input.right ? -steerLimit : 0;

    controller.setWheelEngineForce(2, engineForce);
    controller.setWheelEngineForce(3, engineForce);
    controller.setWheelSteering(0, steer);
    controller.setWheelSteering(1, steer);

    controller.updateVehicle(dt);
    world.step();

    // Arcade anti-roll: tlumimy predkosc katowa wokol wlasnej osi jazdy (roll),
    // zeby auto nie dachowalo w ostrych zakretach. Pitch/yaw zostaja swobodne.
    {
      const rot = chassisBody.rotation();
      const quat = new THREE.Quaternion(rot.x, rot.y, rot.z, rot.w);
      const av = chassisBody.angvel();
      const localAngVel = new THREE.Vector3(av.x, av.y, av.z).applyQuaternion(quat.clone().invert());
      localAngVel.z *= 0.3;
      chassisBody.setAngvel(localAngVel.applyQuaternion(quat), true);
    }

    // Arcade safety net: raycast vehicle controller Rapiera potrafi przy duzym
    // poslizgu bocznym wygenerowac chwilowy, zbyt duzy impuls pionowy
    // ("wystrzelenie" w powietrze). Twardo przycinamy predkosc pionowa.
    {
      const lv = chassisBody.linvel();
      const MAX_VERTICAL_SPEED = 6;
      if (lv.y > MAX_VERTICAL_SPEED) {
        chassisBody.setLinvel({ x: lv.x, y: MAX_VERTICAL_SPEED, z: lv.z }, true);
      }
    }

    const t = chassisBody.translation();
    const r = chassisBody.rotation();
    group.position.set(t.x, t.y, t.z);
    group.quaternion.set(r.x, r.y, r.z, r.w);

    for (let i = 0; i < 4; i++) {
      const connection = wheelPositions[i];
      const suspensionLength = controller.wheelSuspensionLength(i) ?? SUSPENSION_REST;
      const steerAngle = controller.wheelSteering(i) ?? 0;
      const rotation = controller.wheelRotation(i) ?? 0;
      const wheel = wheelMeshes[i];
      wheel.position.set(connection[0], connection[1] - suspensionLength, connection[2]);
      wheel.rotation.set(0, steerAngle, 0);
      wheel.rotateOnAxis(new THREE.Vector3(1, 0, 0), rotation);
    }
  }

  return { group, chassisBody, controller, update };
}
