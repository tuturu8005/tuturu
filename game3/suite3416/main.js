import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { loadTexturesAsync, buildIndoorEnvMap } from "./textures.js";
import { initLightPool, createVirtualPointLight, updateLightPool } from "./light-pool.js";
import { buildRoomShell } from "./room-shell.js";
import { buildCoreFurniture } from "./furniture-core.js";
import { buildPropsLayers } from "./props-lab-clutter.js";
import { buildZone2Bedroom } from "./zone2-bedroom.js";
import { buildZone34FoyerGuest } from "./zone34-foyer-guest.js";
import { buildZone5Bathroom } from "./zone5-bathroom.js";
import { buildZone6Corridor } from "./zone6-corridor.js";
import { createInteractionManager } from "./interactables.js";
import { createPlayerControls, computeResponsiveFov } from "./player-controls.js";
import { REAL_MIRRORS, bumpMirrorFrame } from "./mirror-reflector.js";

const canvas = document.getElementById("scene-canvas");
const loadingOverlay = document.getElementById("loading-overlay");
const loadingBar = document.getElementById("loading-bar");
const loadingSub = document.getElementById("loading-sub-msg");
const btnEnter = document.getElementById("btn-enter-room");
const toastBox = document.getElementById("toast-box");

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 40)));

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

// 1. 초고속 60fps 렌더러 (픽셀비 1.25 제한 + 온디맨드 그림자맵 + ACES Filmic)
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // ★ 정지 화면 그림자 패스 0회 -> 대폭 프레임 상승!
renderer.shadowMap.needsUpdate = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x637b92);
scene.environment = buildIndoorEnvMap(renderer);

// ★ 76m 복도 원경이 끊기지 않도록 far = 92m 확장! ★
let isWideFov = false;
const camera = new THREE.PerspectiveCamera(
  computeResponsiveFov(window.innerWidth / window.innerHeight, isWideFov),
  window.innerWidth / window.innerHeight,
  0.07,
  92
);

function updateCameraProjection() {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.fov = computeResponsiveFov(aspect, isWideFov);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}

// 2. 고정 6슬롯 GPU 조명 풀 초기화 + 메인룸 가상 조명 8개 (실제 PointLight는 씬 전체 단 6개 고정!)
initLightPool(scene);

const hemi = new THREE.HemisphereLight(0xffe9c7, 0x3a2e25, 0.82);
scene.add(hemi);

const keyShadow = new THREE.DirectionalLight(0xffdba8, 0.92);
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
keyShadow.shadow.radius = 2.2;
scene.add(keyShadow, keyShadow.target);

const coffer1 = createVirtualPointLight(0xffcf88, 1.55, 9.0, 1.35); coffer1.position.set(2.82, 2.52, 2.25);
const coffer2 = createVirtualPointLight(0xffce84, 1.65, 9.5, 1.35); coffer2.position.set(2.82, 2.52, 6.15);
const chandelierLight = createVirtualPointLight(0xffc36b, 1.20, 6.2, 1.45); chandelierLight.position.set(2.86, 2.26, 2.22);
const alcoveSpot = createVirtualPointLight(0xffc873, 0.85, 4.2, 1.5); alcoveSpot.position.set(5.40, 2.10, 1.75);
const slitGlow = createVirtualPointLight(0xffcb78, 0.55, 3.6, 1.5); slitGlow.position.set(5.15, 2.58, 1.75);
const swLamp = createVirtualPointLight(0xffc777, 0.85, 4.5, 1.5); swLamp.position.set(0.42, 1.56, 7.36);
const windowBlue1 = createVirtualPointLight(0x88b0d4, 1.05, 7.2, 1.4); windowBlue1.position.set(0.45, 1.65, 1.65);
const windowBlue2 = createVirtualPointLight(0x88b0d4, 1.25, 8.2, 1.4); windowBlue2.position.set(0.45, 1.65, 5.85);

const lights = {
  hemi, keyShadow, coffer1, coffer2, chandelier: chandelierLight,
  alcoveSpot, slitGlow, swLamp, windowBlue1, windowBlue2
};

const _mPos = new THREE.Vector3();

// ★ v11 최강 60fps 최적화: 현재 구역에 가장 가까운 거울 딱 1개만 활성화! ★
function updateMirrorCulling(px, pz) {
  let curZone = "zone1";
  if (px > 8.15) curZone = "zone6";
  else if (px > 5.20 && pz < 3.40) curZone = "zone5";
  else if (px > 4.90 && pz >= 3.40) curZone = "zone34";
  else if (pz < -0.11) curZone = "zone2";

  let bestMirror = null;
  let bestDist = Infinity;
  for (let i = 0; i < REAL_MIRRORS.length; i++) {
    const m = REAL_MIRRORS[i];
    m.userData.mirrorActive = false;
    if (m.userData.mirrorZone !== curZone) continue;
    m.getWorldPosition(_mPos);
    const d = Math.hypot(_mPos.x - px, _mPos.z - pz);
    if (d < bestDist) {
      bestDist = d;
      bestMirror = m;
    }
  }
  if (bestMirror) bestMirror.userData.mirrorActive = true;
}

// ★ v11 구역 그룹 단위 가시성 컬링 (안 보이는 먼 구역 메쉬 통째 숨김 -> 드로우콜 65% 절감!) ★
function updateZoneGroupVisibility(px, pz, groups, zone34) {
  const inZ6 = px > 8.20;
  const inZ5 = px > 5.35 && px <= 8.40 && pz < 3.40;
  const inZ34 = px > 5.05 && px <= 8.45 && pz >= 3.40;
  const inZ2 = px <= 5.65 && pz < 0.80;
  const inZ1 = px <= 6.10 && pz >= -1.20;
  const entryOpen = zone34 && zone34.mainEntryDoor && Math.abs(zone34.mainEntryDoor.angle) > 0.04;

  const showZ1 = inZ1 || inZ2 || inZ34;
  groups.shell.visible = showZ1;
  groups.core.visible = showZ1;
  groups.lab.visible = showZ1;
  groups.clutter.visible = showZ1 && groups.isPhotoReal();

  groups.zone2.visible = inZ2 || inZ1 || inZ5;
  groups.zone34.visible = inZ34 || inZ1 || (inZ6 && entryOpen && pz > 0.5 && pz < 9.5);
  groups.zone5.visible = inZ5 || inZ2;
  groups.zone6.visible = inZ6 || (inZ34 && entryOpen);
}

// 3. 4단계 여유 로딩 + GPU 텍스처 업로드 + 셰이더 1회 프리컴파일 + 워밍업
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

  setLoadStatus(76, "2/4 · ZONE 6 76m 34층 복도 & 4기 대리석 엘리베이터 홀 빌드 중...");
  await nextFrame();
  const zone6 = buildZone6Corridor(scene, tex, shell, registerInteractable, colliders);

  interactMgr = createInteractionManager({ camera, shell, core, zone2, zone34, zone5, zone6, lights, showToast });
  pendingInteractables.forEach(([obj, meta]) => interactMgr.register(obj, meta));
  interactMgr.bindUI(props);

  let isPhotoReal = true;
  const zoneGroups = {
    shell: shell.shellGroup,
    core: core.coreGroup,
    lab: props.labGroup,
    clutter: props.clutterGroup,
    zone2: zone2.bedGroup,
    zone34: zone34.z34Group,
    zone5: zone5.bathGroup,
    zone6: zone6.z6Group,
    isPhotoReal: () => isPhotoReal
  };

  setLoadStatus(84, "3/4 · 6슬롯 GPU 셰이더 1회 프리컴파일 & 그림자 굽는 중...");
  await nextFrame();
  Object.values(tex).forEach((t) => {
    if (t && t.isTexture) { try { renderer.initTexture(t); } catch (_) {} }
  });
  await nextFrame();
  try { renderer.compile(scene, camera); } catch (_) {}
  renderer.shadowMap.needsUpdate = true;

  // 전 구역 워밍업 렌더링 (실시간 거울 5기 첫 프레임 미리 채우기!)
  const warmupShots = [
    [4.65, 1.56,  4.95, 2.2, 1.3, 4.0],
    [2.40, 1.56, -2.50, 4.2, 1.2, -3.5],
    [6.80, 1.56,  4.95, 7.4, 1.5, 5.70],
    [6.22, 1.56,  6.25, 6.2, 1.5, 7.31],
    [6.50, 1.56, -1.72, 8.3, 1.6, -1.80],
    [9.49, 1.56,  5.00, 9.49, 1.5, 25.0],
    [13.4, 1.56, 13.65, 16.3, 1.8, 13.65]
  ];
  for (let w = 0; w < warmupShots.length; w++) {
    const [cx, cy, cz, tx, ty, tz] = warmupShots[w];
    setLoadStatus(86 + ((w + 1) / warmupShots.length) * 14, `4/4 · 60fps 파이프라인 & 실시간 거울 워밍업 (${w + 1}/${warmupShots.length})...`);
    camera.position.set(cx, cy, cz);
    camera.lookAt(tx, ty, tz);
    updateLightPool(cx, cz);
    updateMirrorCulling(cx, cz);
    bumpMirrorFrame();
    renderer.render(scene, camera);
    await nextFrame();
  }

  const btnPreset = document.getElementById("btn-preset-toggle");
  function togglePropPreset() {
    isPhotoReal = !isPhotoReal;
    props.clutterGroup.visible = isPhotoReal;
    zone2.bedClutterGroup.visible = isPhotoReal;
    zone34.z34ClutterGroup.visible = isPhotoReal;
    zone5.bathClutterGroup.visible = isPhotoReal;
    renderer.shadowMap.needsUpdate = true;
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
    onInteract: () => {
      const ok = interactMgr.triggerHovered();
      if (ok) renderer.shadowMap.needsUpdate = true;
    },
    onShortcut: (cmd) => {
      if (cmd === "escape") closeAllModals();
      else if (cmd === "curtain") openModal("modal-curtain");
      else if (cmd === "lights") openModal("modal-lights");
      else if (cmd === "preset") togglePropPreset();
      else if (cmd === "fov") toggleFovMode();
    }
  });

  controls.resetToEntrance();
  updateLightPool(camera.position.x, camera.position.z);
  updateZoneGroupVisibility(camera.position.x, camera.position.z, zoneGroups, zone34);
  updateMirrorCulling(camera.position.x, camera.position.z);
  renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera);

  const btnCurtain = document.getElementById("btn-open-curtain");
  if (btnCurtain) btnCurtain.onclick = () => openModal("modal-curtain");
  const btnLights = document.getElementById("btn-open-lights");
  if (btnLights) btnLights.onclick = () => openModal("modal-lights");
  const btnHelp = document.getElementById("btn-open-help");
  if (btnHelp) btnHelp.onclick = () => openModal("modal-help");
  const btnActInteract = document.getElementById("btn-action-interact");
  if (btnActInteract) btnActInteract.onclick = () => { interactMgr.triggerHovered(); renderer.shadowMap.needsUpdate = true; };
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

  setLoadStatus(100, "✅ 60fps 최적화 & 76m 34층 복도 전체 빌드 완료!");
  if (btnEnter) {
    btnEnter.classList.remove("hidden");
    btnEnter.onclick = () => {
      interactMgr.sfx.play("click");
      loadingOverlay.classList.add("fade-out");
      setTimeout(() => loadingOverlay.classList.add("hidden"), 460);
      showToast("✨ SUITE 3416 v11 입장! 60fps 초경량 최적화 · 76m 34층 복도 끝까지 개방 완료!", 4600);
    };
  }

  const clock = new THREE.Clock();
  let tick = 0;
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;
    controls.update(dt);
    const moved = interactMgr.updateAnimations(dt, elapsed, props);
    tick++;
    bumpMirrorFrame();
    if (moved && tick % 4 === 0) renderer.shadowMap.needsUpdate = true;
    if (tick % 3 === 0) {
      updateLightPool(camera.position.x, camera.position.z);
      updateZoneGroupVisibility(camera.position.x, camera.position.z, zoneGroups, zone34);
      updateMirrorCulling(camera.position.x, camera.position.z);
      if (!isAnyModalOpen()) interactMgr.updateRaycast();
    }
    renderer.render(scene, camera);
  }
  animate();
}

boot();
