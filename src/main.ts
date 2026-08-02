import "./style.css";
import * as THREE from "three";
import { loadRoute } from "./route";
import { buildRoad } from "./road";
import { buildTerrain } from "./terrain";
import { buildTrees } from "./trees";
import { buildLandmarks } from "./landmarks";
import { initPhysics } from "./physics";
import { createVehicle } from "./vehicle";
import { createInput } from "./input";
import { createHud } from "./hud";
import { CheckpointSystem } from "./checkpoints";

const app = document.querySelector<HTMLDivElement>("#app")!;
app.innerHTML = "";

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fd0ff);
scene.fog = new THREE.Fog(0x9fd0ff, 100, 900);

const route = loadRoute();
const terrain = buildTerrain(route);
scene.add(terrain);
const road = buildRoad(route);
scene.add(road);
const trees = buildTrees(route);
scene.add(trees);
const landmarks = buildLandmarks(route);
scene.add(landmarks);

const hemi = new THREE.HemisphereLight(0xffffff, 0x445533, 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.2);
sun.position.set(300, 500, 200);
scene.add(sun);

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 3000);

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const world = await initPhysics(route);
const vehicle = createVehicle(world, route, scene);
const input = createInput();
const hud = createHud(app);
const checkpoints = new CheckpointSystem(route);
hud.showStart();

const chaseOffset = new THREE.Vector3(0, 3.2, -8);
const lookOffset = new THREE.Vector3(0, 1.2, 6);
const camPos = new THREE.Vector3();
const camTarget = new THREE.Vector3();
let camInitialized = false;

function updateCamera(dt: number) {
  const desiredPos = chaseOffset.clone().applyQuaternion(vehicle.group.quaternion).add(vehicle.group.position);
  const desiredTarget = lookOffset.clone().applyQuaternion(vehicle.group.quaternion).add(vehicle.group.position);

  if (!camInitialized) {
    camPos.copy(desiredPos);
    camTarget.copy(desiredTarget);
    camInitialized = true;
  } else {
    const lerpFactor = 1 - Math.pow(0.001, dt);
    camPos.lerp(desiredPos, lerpFactor);
    camTarget.lerp(desiredTarget, lerpFactor);
  }

  camera.position.copy(camPos);
  camera.lookAt(camTarget);
}

const clock = new THREE.Clock();
const FIXED_DT = 1 / 60;
let accumulator = 0;
let elapsedTime = 0;

function animate() {
  requestAnimationFrame(animate);
  const frameDt = Math.min(clock.getDelta(), 0.1);
  accumulator += frameDt;

  while (accumulator >= FIXED_DT) {
    vehicle.update(input, FIXED_DT);
    if (!checkpoints.finished) elapsedTime += FIXED_DT;
    accumulator -= FIXED_DT;
  }

  if (checkpoints.update(vehicle.group.position, elapsedTime) && checkpoints.finished) {
    hud.showFinish(elapsedTime);
  }

  const speedKmh = Math.abs(vehicle.controller.currentVehicleSpeed()) * 3.6;
  hud.update(speedKmh, elapsedTime, checkpoints.passedCount, checkpoints.totalCount);

  updateCamera(frameDt);
  renderer.render(scene, camera);
}
animate();
