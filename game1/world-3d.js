import * as THREE from "https://unpkg.com/three@0.160.0/build/three.module.js";
import { getSeaEnvironment } from "./environment.js";

export let scene, camera, renderer, waterMesh, sunLight, ambientLight;
export const mapBounds = { minX: -14, maxX: 14, minZ: -8, maxZ: 6 };

export function initWorld3D(container) {
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x87ceeb, 0.018);

  const aspect = container.clientWidth / container.clientHeight;
  const viewSize = 11;
  camera = new THREE.OrthographicCamera(
    -viewSize * aspect, viewSize * aspect, viewSize, -viewSize, 0.1, 100
  );
  camera.position.set(0, 16, 16);
  camera.lookAt(0, 0, 0);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);

  ambientLight = new THREE.AmbientLight(0xffffff, 0.75);
  scene.add(ambientLight);

  sunLight = new THREE.DirectionalLight(0xfff5e4, 1.1);
  sunLight.position.set(12, 22, 10);
  sunLight.castShadow = true;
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
  // 1. 바다 (전방 Z < -1 영역)
  const waterGeo = new THREE.PlaneGeometry(60, 40);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.88
  });
  waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, -0.2, -14);
  scene.add(waterMesh);

  // 2. 모래사장 (중앙 해변)
  const sand = new THREE.Mesh(
    new THREE.BoxGeometry(32, 0.8, 12),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.9 })
  );
  sand.position.set(0, -0.35, 3);
  sand.receiveShadow = true;
  scene.add(sand);

  // 3. 뒤쪽 아기자기한 풀밭 언덕 & 나무
  const grass = new THREE.Mesh(
    new THREE.BoxGeometry(32, 1.2, 6),
    new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.85 })
  );
  grass.position.set(0, -0.1, 7.5);
  grass.receiveShadow = true;
  scene.add(grass);

  [-11, -4, 3, 11].forEach((tx) => addTree(tx, 6.2));

  // 4. 왼쪽 서해 선착장 부둣가 (나무 데크 + 빨간 등대)
  const pierDeck = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.4, 8.5),
    new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 })
  );
  pierDeck.position.set(-9, 0.15, -2.2);
  pierDeck.receiveShadow = true;
  scene.add(pierDeck);

  // 등대
  const lighthouse = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.75, 3.2, 12),
    new THREE.MeshStandardMaterial({ color: 0xef4444 })
  );
  lighthouse.position.set(-10.4, 1.8, -5.4);
  lighthouse.castShadow = true;
  scene.add(lighthouse);

  // 5. 오른쪽 바위치기 갯바위 지대 (오밀조밀 갯바위 군락)
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.95 });
  const rockClusters = [
    { x: 7.5, z: -1.5, sx: 3.4, sy: 1.1, sz: 3.2 },
    { x: 10.2, z: -2.8, sx: 4.2, sy: 1.5, sz: 3.8 },
    { x: 11.8, z: -0.5, sx: 3.0, sy: 0.9, sz: 3.4 },
    { x: 8.8, z: -4.2, sx: 2.6, sy: 1.2, sz: 2.5 }
  ];
  rockClusters.forEach((r) => {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rockMat);
    rock.scale.set(r.sx, r.sy, r.sz);
    rock.position.set(r.x, 0.25, r.z);
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
  });
}

function addTree(x, z) {
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.3, 1.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x78350f })
  );
  trunk.position.set(x, 0.9, z);
  const leaves = new THREE.Mesh(
    new THREE.SphereGeometry(1.05, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0x22c55e })
  );
  leaves.position.set(x, 2.1, z);
  leaves.castShadow = true;
  scene.add(trunk, leaves);
}

export function applyEnvironmentTo3D() {
  const env = getSeaEnvironment();
  // 밀물/썰물에 맞춰 실제 3D 바다 수위 높이 변경 (-0.35 ~ +0.08)
  if (waterMesh) {
    waterMesh.position.y = -0.35 + env.tideLevel * 0.43;
  }
  if (env.isNight) {
    scene.background = new THREE.Color(0x090d16);
    scene.fog.color.setHex(0x090d16);
    sunLight.intensity = 0.35;
    ambientLight.intensity = 0.45;
  } else if (env.timeLabel === "서해 노을") {
    scene.background = new THREE.Color(0xfb923c);
    scene.fog.color.setHex(0xfb923c);
    sunLight.color.setHex(0xf97316);
    sunLight.intensity = 1.2;
  } else {
    scene.background = new THREE.Color(0x7dd3fc);
    scene.fog.color.setHex(0x7dd3fc);
    sunLight.color.setHex(0xfffbeb);
    sunLight.intensity = 1.1;
  }
  return env;
}

// 현재 아바타 좌표가 어느 낚시 구역인지 판별
export function getZoneAt(x, z) {
  if (x <= -6.5 && z <= 1.5) return { name: "부둣가 선착장", canFish: z <= -1.2 };
  if (x >= 6.2 && z <= 1.2) return { name: "바위치기 갯바위", canFish: z <= -0.5 };
  return { name: "서해 모래해변", canFish: z <= -1.6 };
}
