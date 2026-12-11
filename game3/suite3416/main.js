import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { createTextures } from "./textures.js";
import { buildRoomShell } from "./room-shell.js";
import { buildCoreFurniture } from "./furniture-core.js";
import { buildPropsLayers } from "./props-lab-clutter.js";
import { createInteractionManager } from "./interactables.js";
import { createPlayerControls } from "./player-controls.js";

const canvas = document.getElementById("scene-canvas");
const loadingOverlay = document.getElementById("loading-overlay");
const loadingBar = document.getElementById("loading-bar");
const btnEnter = document.getElementById("btn-enter-room");
const toastBox = document.getElementById("toast-box");

let toastTimer = null;
function showToast(msg, ms = 2600) {
  if (!toastBox || !msg) return;
  toastBox.textContent = msg;
  toastBox.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastBox.classList.add("hidden"), ms);
}

// 모달 관리
const MODAL_IDS = ["modal-curtain", "modal-lights", "modal-rby1", "modal-help"];
function isAnyModalOpen() {
  return MODAL_IDS.some((id) => {
    const el = document.getElementById(id);
    return el && !el.classList.contains("hidden");
  });
}
function closeAllModals() {
  MODAL_IDS.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.add("hidden");
  });
}
function openModal(id) {
  if (document.pointerLockElement) {
    document.exitPointerLock();
  }
  closeAllModals();
  const el = document.getElementById(id);
  if (el) el.classList.remove("hidden");
}

// =========================================================================
// 1. Three.js 렌더러 · 씬 · 카메라 (모바일 60fps 최적화 + ACES Filmic 톤매핑)
// =========================================================================
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance"
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x526b82); // 16:56 겨울 블루아워 배경색

const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.08, 45);

// =========================================================================
// 2. 2800K 호텔 웜화이트 실내 조명 + 16:56 블루아워 창빛 시스템
// =========================================================================
const hemi = new THREE.HemisphereLight(0xffe9c7, 0x3b2f26, 0.85);
scene.add(hemi);

// 우물천장 ①(북) & ②(남) 메인 웜화이트 광원 (입구 아래 버튼)
const coffer1 = new THREE.PointLight(0xffcf88, 1.65, 9.0, 1.35);
coffer1.position.set(2.82, 2.52, 2.25);
scene.add(coffer1);

const coffer2 = new THREE.PointLight(0xffce84, 1.75, 9.5, 1.35);
coffer2.position.set(2.82, 2.52, 6.15);
scene.add(coffer2);

// 북쪽 6구 샹들리에 & 동쪽 붙박이장 2구 스포트라이트 (입구 위 버튼)
const chandelierLight = new THREE.PointLight(0xffc36b, 1.25, 6.2, 1.45);
chandelierLight.position.set(2.86, 2.26, 2.22);
scene.add(chandelierLight);

const alcoveSpot = new THREE.PointLight(0xffc873, 0.85, 4.2, 1.5);
alcoveSpot.position.set(5.40, 2.10, 1.75);
scene.add(alcoveSpot);

// 대리석 붙박이장 위 숨겨진 천장 5cm 틈빛 (침실 ROOM 연동)
const slitGlow = new THREE.PointLight(0xffcb78, 0.55, 3.6, 1.5);
slitGlow.position.set(5.15, 2.58, 1.75);
scene.add(slitGlow);

// 남서 크리스탈 플로어 램프
const swLamp = new THREE.PointLight(0xffc777, 0.85, 4.5, 1.5);
swLamp.position.set(0.42, 1.58, 7.42);
scene.add(swLamp);

// 서쪽 통창 ① & ②에서 들어오는 2026-12-10 16:56 겨울 블루아워 자연광 (커튼 개방도 실시간 연동!)
const windowBlue1 = new THREE.PointLight(0x88b4dc, 1.15, 7.0, 1.4);
windowBlue1.position.set(0.45, 1.65, 1.60);
scene.add(windowBlue1);

const windowBlue2 = new THREE.PointLight(0x88b4dc, 1.35, 8.0, 1.4);
windowBlue2.position.set(0.45, 1.65, 5.90);
scene.add(windowBlue2);

const lights = {
  hemi,
  coffer1,
  coffer2,
  chandelier: chandelierLight,
  alcoveSpot,
  slitGlow,
  swLamp,
  windowBlue1,
  windowBlue2
};

// =========================================================================
// 3. 텍스처 · 공간 뼈대 · 가구 · 연구/생활 소품 모듈 조립
// =========================================================================
if (loadingBar) loadingBar.style.width = "35%";
const tex = createTextures();

if (loadingBar) loadingBar.style.width = "58%";
const colliders = [];
const pendingInteractables = [];
const registerInteractable = (obj, meta) => pendingInteractables.push([obj, meta]);

const shell = buildRoomShell(scene, tex, registerInteractable, colliders);
if (loadingBar) loadingBar.style.width = "76%";

const core = buildCoreFurniture(scene, tex, registerInteractable, colliders);
if (loadingBar) loadingBar.style.width = "90%";

let interactMgr = null;
const props = buildPropsLayers(scene, tex, registerInteractable, colliders, {
  openRby1Modal: () => openModal("modal-rby1"),
  toggleTopLight: () => interactMgr.toggleTopLight(),
  toggleBottomLight: () => interactMgr.toggleBottomLight()
});

interactMgr = createInteractionManager({
  camera,
  shell,
  core,
  lights,
  showToast
});
pendingInteractables.forEach(([obj, meta]) => interactMgr.register(obj, meta));
interactMgr.bindUI(props);

// =========================================================================
// 4. 실사 그대로 vs 깔끔 연구실 모드 전환
// =========================================================================
let isPhotoReal = true;
const btnPreset = document.getElementById("btn-preset-toggle");
function togglePropPreset() {
  isPhotoReal = !isPhotoReal;
  props.clutterGroup.visible = isPhotoReal;
  if (btnPreset) {
    btnPreset.textContent = isPhotoReal ? "📸 실사 그대로" : "🧪 깔끔 연구실";
    btnPreset.classList.toggle("active-pill", isPhotoReal);
  }
  interactMgr.sfx.play("click");
  showToast(
    isPhotoReal
      ? "📸 [실사 그대로 모드] 패딩 · 택배박스 · 멀티탭 · 생활 짐 표시"
      : "🧪 [깔끔 연구실 모드] 생활 짐 정리 완료 · 핵심 연구 장비만 유지"
  );
}
if (btnPreset) btnPreset.onclick = togglePropPreset;

// =========================================================================
// 5. 플레이어 조작 & 상단/하단 HUD 버튼 연결
// =========================================================================
const controls = createPlayerControls({
  camera,
  canvas,
  colliders,
  isModalOpen: isAnyModalOpen,
  onInteract: () => interactMgr.triggerHovered(),
  onShortcut: (cmd) => {
    if (cmd === "escape") closeAllModals();
    else if (cmd === "curtain") openModal("modal-curtain");
    else if (cmd === "lights") openModal("modal-lights");
    else if (cmd === "preset") togglePropPreset();
  }
});

const btnCurtain = document.getElementById("btn-open-curtain");
if (btnCurtain) btnCurtain.onclick = () => openModal("modal-curtain");

const btnLights = document.getElementById("btn-open-lights");
if (btnLights) btnLights.onclick = () => openModal("modal-lights");

const btnHelp = document.getElementById("btn-open-help");
if (btnHelp) btnHelp.onclick = () => openModal("modal-help");

const btnActInteract = document.getElementById("btn-action-interact");
if (btnActInteract) btnActInteract.onclick = () => interactMgr.triggerHovered();

const btnCamReset = document.getElementById("btn-cam-reset");
if (btnCamReset) {
  btnCamReset.onclick = () => {
    controls.resetToEntrance();
    interactMgr.sfx.play("click");
    showToast("↻ 3416호 메인룸 입구 시점으로 복귀했습니다.");
  };
}

document.querySelectorAll(".modal-x").forEach((b) => {
  b.onclick = () => closeAllModals();
});
document.querySelectorAll(".modal-backdrop").forEach((bg) => {
  bg.addEventListener("click", (e) => {
    if (e.target === bg) closeAllModals();
  });
});

// 로딩 완료 → 입장 버튼 표시
if (loadingBar) loadingBar.style.width = "100%";
if (btnEnter) {
  btnEnter.classList.remove("hidden");
  btnEnter.onclick = () => {
    interactMgr.sfx.play("click");
    loadingOverlay.classList.add("fade-out");
    setTimeout(() => loadingOverlay.classList.add("hidden"), 460);
    showToast("🚪 SUITE 3416 메인룸 입장 · 주변을 자유롭게 둘러보세요!", 3200);
  };
}

// 리사이즈 대응
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

// =========================================================================
// 6. 메인 렌더 루프
// =========================================================================
const clock = new THREE.Clock();
let rayTick = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  controls.update(dt);
  interactMgr.updateAnimations(dt, elapsed, props);

  // 레이캐스트는 3프레임마다 갱신해 모바일 배터리/프레임 최적화
  rayTick++;
  if (rayTick % 3 === 0 && !isAnyModalOpen()) {
    interactMgr.updateRaycast();
  }

  renderer.render(scene, camera);
}
animate();
