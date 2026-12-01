import * as THREE from "https://unpkg.com/three@0.160.0/build/three.module.js";
import { getSeaEnvironment } from "./environment.js";

export let scene, camera, renderer, waterMesh, sunLight, ambientLight;
let waterGeo, lighthouseBeam;
export const mapBounds = { minX: -14, maxX: 14, minZ: -8, maxZ: 6 };

export function initWorld3D(container) {
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x93c5fd, 0.015);

  const aspect = container.clientWidth / container.clientHeight;
  const viewSize = 10.5;
  camera = new THREE.OrthographicCamera(
    -viewSize * aspect, viewSize * aspect, viewSize, -viewSize, 0.1, 100
  );
  camera.position.set(0, 15, 15);
  camera.lookAt(0, 0, 0);

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  container.appendChild(renderer.domElement);

  ambientLight = new THREE.HemisphereLight(0xe0f2fe, 0x78350f, 0.85);
  scene.add(ambientLight);

  sunLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
  sunLight.position.set(14, 24, 12);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -18;
  sunLight.shadow.camera.right = 18;
  sunLight.shadow.camera.top = 18;
  sunLight.shadow.camera.bottom = -18;
  scene.add(sunLight);

  buildWestSeaTerrain();
  applyEnvironmentTo3D();

  window.addEventListener("resize", () => {
    const a = container.clientWidth / container.clientHeight;
    camera.left = -viewSize * a;
    camera.right = viewSize * a;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  });
}

function buildWestSeaTerrain() {
  // 1. 실시간 출렁이는 3D 파도 바다
  waterGeo = new THREE.PlaneGeometry(64, 42, 48, 32);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7, roughness: 0.18, metalness: 0.25, flatShading: true, transparent: true, opacity: 0.9
  });
  waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, -0.2, -14);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  // 2. 부드러운 곡선 모래사장 & 물가 포말 라인
  const sand = new THREE.Mesh(
    new THREE.BoxGeometry(34, 0.9, 11),
    new THREE.MeshToonMaterial({ color: 0xfef08a })
  );
  sand.position.set(0, -0.35, 2.8);
  sand.receiveShadow = true;
  scene.add(sand);

  const foam = new THREE.Mesh(
    new THREE.BoxGeometry(34, 0.12, 0.7),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })
  );
  foam.position.set(0, 0.08,
