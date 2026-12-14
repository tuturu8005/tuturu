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
import { REAL_MIRRORS } from "./mirror-reflector.js";

const canvas = document.getElementById("scene-canvas");
const loadingOverlay = document.getElementById("loading-overlay");
const loadingBar = document.getElementById("loading-bar");
const loadingSub = document.getElementById("loading-sub-msg");
const btnEnter = document.getElementById("btn-enter-room");
const toastBox = document.getElementById("toast-box");

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 45)));

function setLoadStatus(pct, msg) {
  if (loadingBar) loadingBar.style.width = `${Math.round(pct)}%`;
  if (loadingSub && msg) loadingSub.textContent = msg;
}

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

// 1. 렌더러 (고성능 픽셀비 제한 1.5 + PCFSoftShadowMap + 실내 PMREM + ACES Filmic)
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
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

// 2. 메인룸 기본 웜화이트 조명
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
  hemi, keyShadow, coffer1, coffer2, chandelier: chandelierLight,
  alcoveSpot, slitGlow, swLamp, windowBlue1, windowBlue2
};

// 구역별 실시간 거울(Reflector) 활성화 제어 (내가 있는 방 거울만 렌더 -> 0 FPS 손실!)
function updateMirrorCulling(px, pz) {
  let curZone = "zone1";
  if (px > 8.15) curZone = "zone6";
  else if (px > 5.20 && pz < 3.40) curZone = "zone5";
  else if (px > 4.90 && pz >= 3.40) curZone = "zone34";
  else if (pz < -0.11) curZone = "zone2";

  for (let i = 0; i < REAL_MIRRORS.length; i++) {
    const m = REAL_MIRRORS[i];
    const mz = m.userData.mirrorZone;
    // 인접 열린 문 너머까지 자연스럽게 비치도록 현재 구역 + 근접 시 활성화
    m.userData.mirrorActive = (mz === curZone) || (curZone === "zone2" && mz === "zone5") || (curZone === "zone1" && mz === "zone34");
  }
}

// 3. ★ v9 여유로운 4단계 분산 로딩 + GPU 텍스처 업로드 + 셰이더 전체 프리컴파일 + 12프레임 워밍업! ★
async function boot() {
  setLoadStatus(5, "1/4 · 실사 텍스처 25종 디코딩 중...");
  const tex = await loadTexturesAsync(renderer, (ratio) => {
    setLoadStatus(5 + ratio * 28, `1/4 · 실사 텍스처 25종 디코딩 중 (${Math.round(ratio * 100)}%)...`);
  });

  const colliders = [];
  const pendingInteractables = [];
  const registerInteractable = (obj, meta) => pendingInteractables.push([obj, meta]);

  let interactMgr = null;

  setLoadStatus(36, "2/4 · ZONE 1 메인룸 · 4열 수납장 · RB-Y1 빌드 중...");
  await nextFrame();
  const shell = buildRoomShell(scene, tex, registerInteractable, colliders);
  const core = buildCoreFurniture(scene, tex, registerInteractable, colliders);
  const props = buildPropsLayers(scene, tex, registerInteractable, colliders, {
    openRby1Modal: () => openModal("modal-rby1"),
    toggleTopLight: () => interactMgr.toggleTopLight(),
    toggleBottomLight: () => interactMgr.toggleBottomLight()
  });

  setLoadStatus(48, "2/4 · ZONE 2 침실 · 1+6 터치 전화기 빌드 중...");
  await nextFrame();
  const zone2 = buildZone2Bedroom(scene, tex, shell, registerInteractable, colliders, {
    openPhoneModal: () => openModal("modal-phone"),
    toggleBathVanity: () => interactMgr.toggleBathVanity(),
    toggleBathShower: () => interactMgr.toggleBathShower()
  });

  setLoadStatus(58, "2/4 · ZONE 3 현관 · ZONE 4 게스트 화장실 · 실시간 거울 빌드 중...");
  await nextFrame();
  const zone34 = buildZone34FoyerGuest(scene, tex, shell, registerInteractable, colliders, {
    toggleGuestLight: () => interactMgr.toggleGuestLight()
  });

  setLoadStatus(68, "2/4 · ZONE 5 메인 욕실 · 실시간 거울 2기 빌드 중...");
  await nextFrame();
  const zone5 = buildZone5Bathroom(scene, tex, shell, registerInteractable, colliders);

  setLoadStatus(76, "2/4 · ZONE 6 34층 복도 · 4기 대리석 엘리베이터 홀 빌드 중...");
  await nextFrame();
  const zone6 = buildZone6Corridor(scene, tex, shell, registerInteractable, colliders);

  interactMgr = createInteractionManager({ camera, shell, core, zone2, zone34, zone5, zone6, lights, showToast });
  pendingInteractables.forEach(([obj, meta]) => interactMgr.register(obj, meta));
  interactMgr.bindUI(props);

  // 3/4 단계: 모든 텍스처 GPU 사전 업로드 + 전체 셰이더 사전 컴파일 (입장 후 렉 방지!)
  setLoadStatus(84, "3/4 · GPU 텍스처 업로드 & 셰이더 전체 프리컴파일 중...");
  await nextFrame();
  Object.values(tex).forEach((t) => {
    if (t && t.isTexture) {
      try { renderer.initTexture(t); } catch (_) {}
    }
  });
  await nextFrame();
  try { renderer.compile(scene, camera); } catch (_) {}

  // 4/4 단계: 전 구역 6개 시점 & 실시간 거울 12프레임 워밍업 렌더링 (로딩 화면 뒤에서 GPU 파이프라인 예열!)
  const warmupShots = [
    [4.65, 1.56,  4.95, 2.2, 1.3, 4.0],   // ZONE 1 메인룸
    [2.40, 1.56, -2.50, 4.2, 1.2, -3.5],  // ZONE 2 침실
    [6.80, 1.56,  4.95, 7.4, 1.5, 5.70],  // ZONE 3 현관 & 거울
    [6.22, 1.56,  6.25, 6.2, 1.5, 7.31],  // ZONE 4 게스트 화장실 & 거울
    [6.50, 1.56, -1.72, 8.3, 1.6, -1.80], // ZONE 5 메인 욕실 & 거울 2기
    [9.49, 1.56,  5.00, 9.49, 1.5, 13.0], // ZONE 6 34층 복도
    [13.4, 1.56, 13.65, 16.3, 1.8, 13.65] // ZONE 6 엘리베이터 홀 & 대형 거울
  ];
  for (let w = 0; w < warmupShots.length; w++) {
    const [cx, cy, cz, tx, ty, tz] = warmupShots[w];
    setLoadStatus(86 + ((w + 1) / warmupShots.length) * 14, `4/4 · 전 구역 GPU & 실시간 거울 워밍업 중 (${w + 1}/${warmupShots.length})...`);
    camera.position.set(cx, cy, cz);
    camera.lookAt(tx, ty, tz);
    interactMgr.updateZoneLightCulling(cx, cz);
    updateMirrorCulling(cx, cz);
    renderer.render(scene, camera);
    await nextFrame();
  }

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
    showToast(isPhotoReal ? "📸 [실사 모드] 스위트 전체 생활 짐 표시" : "🧪 [깔끔 연구실 모드] 스위트 전체 생활 짐 정리 완료");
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

  // 초기 스폰 시점 복귀 후 한 번 더 워밍업
  controls.resetToEntrance();
  interactMgr.updateZoneLightCulling(camera.position.x, camera.position.z);
  updateMirrorCulling(camera.position.x, camera.position.z);
  renderer.render(scene, camera);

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

  setLoadStatus(100, "✅ 전 구역(ZONE 1~6) 셰이더 & 실시간 거울 5기 최적화 완료!");
  if (btnEnter) {
    btnEnter.classList.remove("hidden");
    btnEnter.onclick = () => {
      interactMgr.sfx.play("click");
      loadingOverlay.classList.add("fade-out");
      setTimeout(() => loadingOverlay.classList.add("hidden"), 460);
      showToast("✨ SUITE 3416 v10 입장! 메인룸 실측 비율 7종 전면 교정 · 방재과 PC 카트/철판 · 메인 욕실 양문 독립 충돌 완비!", 4600);
    };
  }

  const clock = new THREE.Clock();
  let tick = 0;
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;
    controls.update(dt);
    interactMgr.updateAnimations(dt, elapsed, props);
    tick++;
    if (tick % 3 === 0) {
      interactMgr.updateZoneLightCulling(camera.position.x, camera.position.z);
      updateMirrorCulling(camera.position.x, camera.position.z);
      if (!isAnyModalOpen()) interactMgr.updateRaycast();
    }
    renderer.render(scene, camera);
  }
  animate();
}

boot();
