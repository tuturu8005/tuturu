import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { loadTexturesAsync, buildIndoorEnvMap } from "./textures.js";
import { buildRoomShell } from "./room-shell.js";
import { buildCoreFurniture } from "./furniture-core.js";
import { buildPropsLayers } from "./props-lab-clutter.js";
import { buildZone2Bedroom } from "./zone2-bedroom.js";
import { buildZone34FoyerGuest } from "./zone34-foyer-guest.js";
import { buildZone5Bathroom } from "./zone5-bathroom.js";
import { buildZone6Corridor } from "./zone6-corridor.js";
import { createInteractionManager } from "./interactables.js";
import { createPlayerControls, computeResponsiveFov } from "./player-controls.js";

const canvas = document.getElementById("scene-canvas");
const loadingOverlay = document.getElementById("loading-overlay");
const loadingBar = document.getElementById("loading-bar");
const btnEnter = document.getElementById("btn-enter-room");
const toastBox = document.getElementById("toast-box");

let toastTimer = null;
function showToast(msg, ms = 2700) {
  if (!toastBox || !msg) return;
  toastBox.textContent = msg;
  toastBox.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastBox.classList.add("hidden"), ms);
}

const MODAL_IDS = ["modal-curtain", "modal-lights", "modal-rby1", "modal-phone", "modal-help"];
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
  if (document.pointerLockElement) document.exitPointerLock();
  closeAllModals();
  const el = document.getElementById(id);
  if (el) el.classList.remove("hidden");
}

// 1. 렌더러 (PCFSoftShadowMap + 중립 실내 PMREM + ACES Filmic)
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x637b92);
scene.environment = buildIndoorEnvMap(renderer);

let isWideFov = false;
const camera = new THREE.PerspectiveCamera(
  computeResponsiveFov(window.innerWidth / window.innerHeight, isWideFov),
  window.innerWidth / window.innerHeight,
  0.07,
  55
);

function updateCameraProjection() {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.fov = computeResponsiveFov(aspect, isWideFov);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}

// 2. 2800K 호텔 웜화이트 조명 + ZONE 1 & 2 통합 소프트 그림자 키라이트
const hemi = new THREE.HemisphereLight(0xffe9c7, 0x3a2e25, 0.80);
scene.add(hemi);

const keyShadow = new THREE.DirectionalLight(0xffdba8, 0.95);
keyShadow.position.set(3.6, 2.75, 2.0);
keyShadow.target.position.set(2.1, 0.0, 2.0);
keyShadow.castShadow = true;
keyShadow.shadow.mapSize.set(1024, 1024);
keyShadow.shadow.camera.near = 0.4;
keyShadow.shadow.camera.far = 14.0;
keyShadow.shadow.camera.left = -7.2;
keyShadow.shadow.camera.right = 7.2;
keyShadow.shadow.camera.top = 7.5;
keyShadow.shadow.camera.bottom = -7.5;
keyShadow.shadow.bias = -0.0004;
keyShadow.shadow.normalBias = 0.035;
keyShadow.shadow.radius = 2.4;
scene.add(keyShadow, keyShadow.target);

const coffer1 = new THREE.PointLight(0xffcf88, 1.55, 9.0, 1.35);
coffer1.position.set(2.82, 2.52, 2.25);
scene.add(coffer1);

const coffer2 = new THREE.PointLight(0xffce84, 1.65, 9.5, 1.35);
coffer2.position.set(2.82, 2.52, 6.15);
scene.add(coffer2);

const chandelierLight = new THREE.PointLight(0xffc36b, 1.20, 6.2, 1.45);
chandelierLight.position.set(2.86, 2.26, 2.22);
scene.add(chandelierLight);

const alcoveSpot = new THREE.PointLight(0xffc873, 0.85, 4.2, 1.5);
alcoveSpot.position.set(5.40, 2.10, 1.75);
scene.add(alcoveSpot);

const slitGlow = new THREE.PointLight(0xffcb78, 0.55, 3.6, 1.5);
slitGlow.position.set(5.15, 2.58, 1.75);
scene.add(slitGlow);

const swLamp = new THREE.PointLight(0xffc777, 0.85, 4.5, 1.5);
swLamp.position.set(0.42, 1.56, 7.36);
scene.add(swLamp);

const windowBlue1 = new THREE.PointLight(0x88b0d4, 1.05, 7.2, 1.4);
windowBlue1.position.set(0.45, 1.65, 1.65);
scene.add(windowBlue1);

const windowBlue2 = new THREE.PointLight(0x88b0d4, 1.25, 8.2, 1.4);
windowBlue2.position.set(0.45, 1.65, 5.85);
scene.add(windowBlue2);

const lights = {
  hemi,
  keyShadow,
  coffer1,
  coffer2,
  chandelier: chandelierLight,
  alcoveSpot,
  slitGlow,
  swLamp,
  windowBlue1,
  windowBlue2
};

// 3. 비동기 Base64 텍스처 로딩 후 ZONE 1 + ZONE 2 통합 씬 조립 & 렌더 시작
async function boot() {
  const tex = await loadTexturesAsync(renderer, (ratio) => {
    if (loadingBar) loadingBar.style.width = `${Math.round(15 + ratio * 70)}%`;
  });

  const colliders = [];
  const pendingInteractables = [];
  const registerInteractable = (obj, meta) => pendingInteractables.push([obj, meta]);

  const shell = buildRoomShell(scene, tex, registerInteractable, colliders);
  const core = buildCoreFurniture(scene, tex, registerInteractable, colliders);

  let interactMgr = null;
  const props = buildPropsLayers(scene, tex, registerInteractable, colliders, {
    openRby1Modal: () => openModal("modal-rby1"),
    toggleTopLight: () => interactMgr.toggleTopLight(),
    toggleBottomLight: () => interactMgr.toggleBottomLight()
  });

  const zone2 = buildZone2Bedroom(scene, tex, shell, registerInteractable, colliders, {
    openPhoneModal: () => openModal("modal-phone"),
    toggleBathVanity: () => interactMgr.toggleBathVanity(),
    toggleBathShower: () => interactMgr.toggleBathShower()
  });

  const zone34 = buildZone34FoyerGuest(scene, tex, shell, registerInteractable, colliders, {
    toggleGuestLight: () => interactMgr.toggleGuestLight()
  });
  const zone5 = buildZone5Bathroom(scene, tex, shell, registerInteractable, colliders);
  const zone6 = buildZone6Corridor(scene, tex, shell, registerInteractable, colliders);

  interactMgr = createInteractionManager({ camera, shell, core, zone2, zone34, zone5, zone6, lights, showToast });
  pendingInteractables.forEach(([obj, meta]) => interactMgr.register(obj, meta));
  interactMgr.bindUI(props);

  let isPhotoReal = true;
  const btnPreset = document.getElementById("btn-preset-toggle");
  function togglePropPreset() {
    isPhotoReal = !isPhotoReal;
    props.clutterGroup.visible = isPhotoReal;
    zone2.bedClutterGroup.visible = isPhotoReal;
    zone34.z34ClutterGroup.visible = isPhotoReal;
    zone5.bathClutterGroup.visible = isPhotoReal;
    if (btnPreset) {
      btnPreset.textContent = isPhotoReal ? "📸실사" : "🧪깔끔";
      btnPreset.classList.toggle("active-pill", isPhotoReal);
    }
    interactMgr.sfx.play("click");
    showToast(isPhotoReal ? "📸 [실사 모드] 메인룸·침실 생활 짐 전체 표시" : "🧪 [깔끔 연구실 모드] 메인룸·침실 생활 짐 정리 완료");
  }
  if (btnPreset) btnPreset.onclick = togglePropPreset;

  const btnFov = document.getElementById("btn-fov-toggle");
  function toggleFovMode() {
    isWideFov = !isWideFov;
    updateCameraProjection();
    if (btnFov) {
      btnFov.textContent = isWideFov ? "👁️0.6x" : "👁️표준";
      btnFov.classList.toggle("active-pill", isWideFov);
    }
    interactMgr.sfx.play("click");
    showToast(isWideFov ? "👁️ [0.6x 광각 모드] 촬영한 0.6배 광각 시야로 전환" : "👁️ [표준 시야 모드] 세로/가로 반응형 자연 시야");
  }
  if (btnFov) btnFov.onclick = toggleFovMode;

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
      else if (cmd === "fov") toggleFovMode();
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

  document.querySelectorAll(".modal-x").forEach((b) => { b.onclick = () => closeAllModals(); });
  document.querySelectorAll(".modal-backdrop").forEach((bg) => {
    bg.addEventListener("click", (e) => { if (e.target === bg) closeAllModals(); });
  });

  window.addEventListener("resize", updateCameraProjection);

  if (loadingBar) loadingBar.style.width = "100%";
  if (btnEnter) {
    btnEnter.classList.remove("hidden");
    btnEnter.onclick = () => {
      interactMgr.sfx.play("click");
      loadingOverlay.classList.add("fade-out");
      setTimeout(() => loadingOverlay.classList.add("hidden"), 460);
      showToast("✨ SUITE 3416 v8 COMPLETE 입장! ZONE 1~6 전체(34층 복도 & 4기 엘리베이터 홀) 개방 · 뽀얀 에칭 유리 & 고반사 통창 완료!", 4600);
    };
  }

  const clock = new THREE.Clock();
  let rayTick = 0;
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;
    controls.update(dt);
    interactMgr.updateAnimations(dt, elapsed, props);
    rayTick++;
    if (rayTick % 3 === 0 && !isAnyModalOpen()) interactMgr.updateRaycast();
    renderer.render(scene, camera);
  }
  animate();
}

boot();
