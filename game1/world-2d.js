import * as THREE from "https://unpkg.com/three@0.160.0/build/three.module.js";
import { getSeaEnvironment } from "./environment.js";

export let scene, camera, renderer, waterGeo, sunLight;
export const WORLD = { width: 1500, height: 820 };

export function initWorld2D(canvasEl) {
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x93c5fd, 0.022);

  camera = new THREE.PerspectiveCamera(42, canvasEl.clientWidth / canvasEl.clientHeight, 0.1, 120);
  camera.position.set(-6, 8.5, 14);

  renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true });
  renderer.setSize(canvasEl.clientWidth, canvasEl.clientHeight, false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;

  scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x78350f, 0.95));
  sunLight = new THREE.DirectionalLight(0xfffbeb, 1.3);
  sunLight.position.set(12, 20, 14);
  sunLight.castShadow = true;
  scene.add(sunLight);

  buildHD2DTerrain();

  window.addEventListener("resize", () => {
    camera.aspect = canvasEl.clientWidth / canvasEl.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(canvasEl.clientWidth, canvasEl.clientHeight, false);
  });
}

function buildHD2DTerrain() {
  // 1. 입체 파도 바다 (3D 버텍스 물결)
  waterGeo = new THREE.PlaneGeometry(56, 36, 48, 32);
  waterGeo.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(waterGeo, new THREE.MeshStandardMaterial({
    color: 0x0284c7, roughness: 0.2, metalness: 0.3, flatShading: true, transparent: true, opacity: 0.88
  }));
  water.position.set(0, -0.15, -10);
  water.receiveShadow = true;
  scene.add(water);

  // 2. 황금 모래해변 & 해안 풀밭 언덕
  const sand = new THREE.Mesh(new THREE.BoxGeometry(36, 0.6, 11), new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.9 }));
  sand.position.set(0, -0.25, 3.5);
  sand.receiveShadow = true;
  scene.add(sand);

  const grass = new THREE.Mesh(new THREE.BoxGeometry(36, 1.2, 6), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 }));
  grass.position.set(0, 0.1, 8.2);
  grass.receiveShadow = true;
  scene.add(grass);

  // 3. 나무판자 부둣가 선착장 (왼쪽)
  const pier = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.25, 8.2), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 }));
  pier.position.set(-8.5, 0.15, -1.8);
  pier.castShadow = true; pier.receiveShadow = true;
  scene.add(pier);

  // 4. 울퉁불퉁 다층 갯바위 지대 (오른쪽 바위치기)
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.95, flatShading: true });
  [
    { x: 7.2, z: -1.2, s: [2.4, 0.9, 2.2] }, { x: 9.8, z: -2.4, s: [3.1, 1.5, 2.7] },
    { x: 11.6, z: -0.6, s: [2.5, 1.1, 2.4] }, { x: 8.8, z: -3.6, s: [2.2, 1.3, 2.0] }
  ].forEach((r) => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), rockMat);
    m.scale.set(...r.s); m.position.set(r.x, 0.2, r.z);
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
  });

  // 5. HD-2D 빌보드 등대 & 나무 배치
  addBillboardProp(-10.2, 0.3, -5.2, 2.4, 4.2, drawLighthouseTex());
  [-11, -4, 3, 10.5].forEach((tx) => addBillboardProp(tx, 0.7, 6.4, 2.4, 2.8, drawTreeTex()));
}

function addBillboardProp(x, y, z, w, h, tex) {
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sp = new THREE.Sprite(mat);
  sp.center.set(0.5, 0);
  sp.scale.set(w, h, 1);
  sp.position.set(x, y, z);
  scene.add(sp);
}

function drawLighthouseTex() {
  const c = document.createElement("canvas"); c.width = 64; c.height = 128;
  const g = c.getContext("2d");
  ["#dc2626", "#f8fafc", "#dc2626", "#f8fafc"].forEach((col, i) => {
    g.fillStyle = col; g.fillRect(18 + i * 1.5, 96 - i * 22, 28 - i * 3, 22);
  });
  g.fillStyle = "#fef08a"; g.fillRect(23, 16, 18, 12);
  g.fillStyle = "#b91c1c"; g.beginPath(); g.moveTo(18, 16); g.lineTo(46, 16); g.lineTo(32, 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t;
}

function drawTreeTex() {
  const c = document.createElement("canvas"); c.width = 64; c.height = 64;
  const g = c.getContext("2d");
  g.fillStyle = "#5c2d16"; g.fillRect(27, 36, 10, 28);
  [{ x: 20, y: 32, r: 14, col: "#14532d" }, { x: 44, y: 32, r: 14, col: "#14532d" }, { x: 32, y: 22, r: 17, col: "#16a34a" }, { x: 28, y: 17, r: 10, col: "#4ade80" }]
    .forEach((p) => { g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill(); });
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t;
}

export function getZoneAt(x, y) {
  if (x <= 390 && y <= 460) return { name: "부둣가 선착장", canFish: y <= 390 };
  if (x >= 960 && y <= 460) return { name: "바위치기 갯바위", canFish: y <= 425 };
  return { name: "서해 모래해변", canFish: y <= 435 };
}

export function isWalkable(x, y) {
  if (x < 45 || x > WORLD.width - 45 || y > WORLD.height - 40) return false;
  if (x >= 115 && x <= 345 && y >= 175 && y <= 470) return true;
  if (x >= 980 && x <= 1380 && y >= 220 && y <= 455) return true;
  return y >= 415;
}

export function updateHD2DFrame(t) {
  const env = getSeaEnvironment();
  if (waterGeo) {
    const p = waterGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      p.setY(i, Math.sin(p.getX(i) * 0.5 + t * 2.2) * 0.08 + Math.cos(p.getZ(i) * 0.6 + t * 1.6) * 0.06 - 0.2 + env.tideLevel * 0.35);
    }
    p.needsUpdate = true;
  }
  const sky = env.isNight ? 0x070d19 : (env.timeLabel === "서해 노을" ? 0xfb923c : 0x7dd3fc);
  scene.background = new THREE.Color(sky);
  scene.fog.color.setHex(sky);
  sunLight.intensity = env.isNight ? 0.35 : 1.35;
}
