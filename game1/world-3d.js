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
  foam.position.set(0, 0.08, -2.3);
  scene.add(foam);

  // 3. 언덕 잔디밭 + 동물의 숲 스타일 3단 수관 나무 & 바위 소품
  const grass = new THREE.Mesh(
    new THREE.BoxGeometry(34, 1.4, 6.5),
    new THREE.MeshToonMaterial({ color: 0x4ade80 })
  );
  grass.position.set(0, -0.05, 7.6);
  grass.receiveShadow = true;
  scene.add(grass);

  [-11.5, -5.2, 2.4, 10.8].forEach((tx, idx) => addStylizedTree(tx, 6.2 + (idx % 2) * 0.6));

  // 4. 디테일한 서해 선착장 부둣가 (나무 판자 12개 + 말뚝 + 줄무늬 등대)
  buildDetailedPier();

  // 5. 오밀조밀 입체 바위치기 갯바위 지대
  buildRockyPoint();
}

function buildDetailedPier() {
  const pierGroup = new THREE.Group();
  const plankMat = new THREE.MeshToonMaterial({ color: 0x92400e });
  const postMat = new THREE.MeshToonMaterial({ color: 0x451a03 });

  for (let i = 0; i < 13; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 0.56), plankMat);
    plank.position.set(-9, 0.32, 1.4 - i * 0.62);
    plank.castShadow = true;
    plank.receiveShadow = true;
    pierGroup.add(plank);
  }

  // 나무 말뚝 & 밧줄 기둥
  [[-10.9, 1.2], [-7.1, 1.2], [-10.9, -2.4], [-7.1, -2.4], [-10.9, -5.8], [-7.1, -5.8]].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.4, 8), postMat);
    post.position.set(px, 0.35, pz);
    post.castShadow = true;
    pierGroup.add(post);
  });

  // 빨간/하얀 줄무늬 등대 + 회전 불빛
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 1.2, 12), new THREE.MeshToonMaterial({ color: 0xef4444 }));
  base.position.set(-10.5, 0.9, -5.5);
  const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 1.2, 12), new THREE.MeshToonMaterial({ color: 0xf8fafc }));
  mid.position.set(-10.5, 2.1, -5.5);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 1.0, 12), new THREE.MeshToonMaterial({ color: 0xef4444 }));
  top.position.set(-10.5, 3.2, -5.5);
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 10), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  lantern.position.set(-10.5, 3.9, -5.5);

  lighthouseBeam = new THREE.SpotLight(0xfef08a, 2.5, 18, Math.PI / 7, 0.5);
  lighthouseBeam.position.set(-10.5, 3.9, -5.5);
  lighthouseBeam.target.position.set(-6, 0, -10);
  pierGroup.add(base, mid, top, lantern, lighthouseBeam, lighthouseBeam.target);
  scene.add(pierGroup);
}

function buildRockyPoint() {
  const palette = [0x475569, 0x334155, 0x64748b];
  const rocks = [
    { x: 7.4, z: -1.4, s: [2.2, 0.9, 2.0], r: 0.4 },
    { x: 9.8, z: -2.6, s: [2.8, 1.4, 2.5], r: 1.1 },
    { x: 11.6, z: -0.8, s: [2.3, 1.1, 2.4], r: 2.1 },
    { x: 8.6, z: -3.9, s: [2.1, 1.3, 1.9], r: 0.8 },
    { x: 11.2, z: -3.5, s: [1.8, 1.6, 1.8], r: 1.7 },
    { x: 6.8, z: -2.8, s: [1.4, 0.7, 1.5], r: 2.6 }
  ];
  rocks.forEach((rk, i) => {
    const mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshToonMaterial({ color: palette[i % palette.length] })
    );
    mesh.scale.set(...rk.s);
    mesh.rotation.set(0.2, rk.r, 0.1);
    mesh.position.set(rk.x, 0.25, rk.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  });
}

function addStylizedTree(x, z) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.34, 1.4, 8),
    new THREE.MeshToonMaterial({ color: 0x78350f })
  );
  trunk.position.y = 1.0;
  trunk.castShadow = true;

  const leafMat = new THREE.MeshToonMaterial({ color: 0x22c55e });
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), leafMat);
  c1.position.set(0, 2.1, 0);
  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 1), leafMat);
  c2.position.set(0.55, 1.85, 0.25);
  const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 1), leafMat);
  c3.position.set(-0.5, 1.9, -0.2);
  [c1, c2, c3].forEach((c) => { c.castShadow = true; g.add(c); });

  g.add(trunk);
  g.position.set(x, 0, z);
  scene.add(g);
}

// 매 프레임 파도 물결 & 등대 불빛 회전
export function updateWorldAnimation(timeSec) {
  if (waterGeo) {
    const pos = waterGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, Math.sin(x * 0.45 + timeSec * 1.8) * 0.07 + Math.cos(z * 0.55 + timeSec * 1.4) * 0.06);
    }
    pos.needsUpdate = true;
  }
  if (lighthouseBeam) {
    lighthouseBeam.target.position.x = -10.5 + Math.cos(timeSec * 0.7) * 8;
    lighthouseBeam.target.position.z = -5.5 + Math.sin(timeSec * 0.7) * 8;
  }
}

export function applyEnvironmentTo3D() {
  const env = getSeaEnvironment();
  if (waterMesh) waterMesh.position.y = -0.35 + env.tideLevel * 0.42;

  if (env.isNight) {
    scene.background = new THREE.Color(0x090d16);
    scene.fog.color.setHex(0x090d16);
    sunLight.intensity = 0.35;
    ambientLight.intensity = 0.45;
  } else if (env.timeLabel === "서해 노을") {
    scene.background = new THREE.Color(0xfb923c);
    scene.fog.color.setHex(0xfb923c);
    sunLight.color.setHex(0xf97316);
    sunLight.intensity = 1.3;
  } else {
    scene.background = new THREE.Color(0x7dd3fc);
    scene.fog.color.setHex(0x7dd3fc);
    sunLight.color.setHex(0xfffbeb);
    sunLight.intensity = 1.35;
  }
  return env;
}

export function getZoneAt(x, z) {
  if (x <= -6.5 && z <= 1.5) return { name: "부둣가 선착장", canFish: z <= -1.2 };
  if (x >= 6.2 && z <= 1.2) return { name: "바위치기 갯바위", canFish: z <= -0.5 };
  return { name: "서해 모래해변", canFish: z <= -1.6 };
}
