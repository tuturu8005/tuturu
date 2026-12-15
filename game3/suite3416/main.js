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
import { buildZone7Lobby } from "./zone7-lobby.js";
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

const MODAL_IDS = ["modal-curtain", "modal-lights", "modal-rby1", "modal-phone", "modal-elevator", "modal-help"];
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
scene.background = new THREE.Color(0x1f1914); // v13: 존 간 하늘색 빈틈 원천 차단 (창밖 하늘은 3D skyCyl 렌더)
scene.environment = buildIndoorEnvMap(renderer);

// ★ 76m 복도 원경이 끊기지 않도록 far = 92m 확장! ★
let isWideFov = false;
const camera = new THREE.PerspectiveCamera(
  computeResponsiveFov(window.innerWidth / window.innerHeight, isWideFov),
  window.innerWidth / window.innerHeight,
  0.14,
  125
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

const hemi = new THREE.HemisphereLight(0xffe9c7, 0x3f3329, 0.90);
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

// v15: 메인룸 6개 영구 고정 슬롯 (동일 위치 중복 조명 통합 -> 총 15슬롯 내 100% 상시 점등, 이동 중 팝핑 0%!)
const coffer1 = createVirtualPointLight(0xffcf88, 1.55, 9.5, 1.35); coffer1.position.set(2.82, 2.52, 2.25);
const coffer2 = createVirtualPointLight(0xffce84, 1.65, 9.8, 1.35); coffer2.position.set(2.82, 2.52, 6.15);
const chandelierLight = createVirtualPointLight(0xffc36b, 1.20, 6.4, 1.45); chandelierLight.position.set(2.86, 2.26, 2.22);
const alcoveSpot = createVirtualPointLight(0xffc873, 1.15, 4.8, 1.45); alcoveSpot.position.set(5.32, 2.24, 1.75);
const swLamp = createVirtualPointLight(0xffc777, 0.90, 4.8, 1.45); swLamp.position.set(0.42, 1.56, 7.36);
const windowBlueMain = createVirtualPointLight(0x88b0d4, 1.25, 10.5, 1.35); windowBlueMain.position.set(0.50, 1.65, 3.85);
// 하위호환 가상 합산 래퍼 (slitGlow -> alcoveSpot 합산, windowBlue1+2 -> windowBlueMain 합산)
let _alcBase = 0.85, _slitBase = 0.45, _wb1 = 1.05, _wb2 = 1.25;
const alcoveProxy = { get intensity() { return _alcBase; }, set intensity(v) { _alcBase = v; alcoveSpot.intensity = _alcBase + _slitBase; } };
const slitGlow = { get intensity() { return _slitBase; }, set intensity(v) { _slitBase = v; alcoveSpot.intensity = _alcBase + _slitBase; } };
const windowBlue1 = { get intensity() { return _wb1; }, set intensity(v) { _wb1 = v; windowBlueMain.intensity = (_wb1 + _wb2) * 0.56; } };
const windowBlue2 = { get intensity() { return _wb2; }, set intensity(v) { _wb2 = v; windowBlueMain.intensity = (_wb1 + _wb2) * 0.56; } };

const lights = {
  hemi, keyShadow, coffer1, coffer2, chandelier: chandelierLight,
  alcoveSpot: alcoveProxy, slitGlow, swLamp, windowBlue1, windowBlue2
};

const _mPos = new THREE.Vector3();

// ★ v14 구역 경계 무관 무결점 실시간 거울: 모든 거울 상시 활성(카메라 프러스텀·정면·거리 자동 필터 -> 경계 넘어도 멈춤/깨짐 0%!) ★
function updateMirrorCulling() {
  for (let i = 0; i < REAL_MIRRORS.length; i++) {
    REAL_MIRRORS[i].userData.mirrorActive = true;
  }
}

// ★ v19 층간 완전 분리 가시성 전환: 34F(ZONE 1~6)와 1F(ZONE 7)를 깔끔히 스왑 -> 60fps 유지 & 존 간 하늘색 0%! ★
function updateZoneGroupVisibility(px, pz, groups) {
  const on1F = px > 80.0;
  groups.shell.visible = !on1F;
  groups.core.visible = !on1F;
  groups.lab.visible = !on1F;
  groups.clutter.visible = !on1F && groups.isPhotoReal();
  groups.zone2.visible = !on1F;
  groups.zone34.visible = !on1F;
  groups.zone5.visible = !on1F;
  groups.zone6.visible = !on1F;
  if (groups.zone7) groups.zone7.visible = on1F;
}

// 3. 4단계 여유 로딩 + GPU 텍스처 업로드 + 셰이더 1회 프리컴파일 + 워밍업
async function boot() {
  setLoadStatus(5, "1/4 · 실사 텍스처 35종 디코딩 중...");
  const tex = await loadTexturesAsync(renderer, (ratio) => {
    setLoadStatus(5 + ratio * 28, `1/4 · 실사 텍스처 35종 디코딩 중 (${Math.round(ratio * 100)}%)...`);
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

  let currentFloor = 34;
  let elevRiding = false;
  let controls = null;
  let zone6 = null;
  let zone7 = null;

  function syncElevatorModalDisplay(flNum, statusMsg = "") {
    const disp = document.getElementById("elev-led-floor");
    const st = document.getElementById("elev-ride-status");
    if (disp) disp.textContent = String(flNum);
    if (st) st.textContent = statusMsg || (flNum === 34 ? "현재 34F 스위트층 정차 중 · 1F 로비를 눌러 이동하세요" : "현재 1F 그랜드 로비 정차 중 · 34F를 눌러 복귀하세요");
    document.querySelectorAll(".elev-fl-btn").forEach((b) => {
      b.classList.toggle("active-fl", b.dataset.floor === String(flNum));
    });
  }

  function openElevatorPanel(fl) {
    currentFloor = fl;
    syncElevatorModalDisplay(fl);
    openModal("modal-elevator");
  }

  async function startElevatorRide(targetFl) {
    if (elevRiding) return;
    if (targetFl === currentFloor) {
      showToast(`🛗 이미 ${targetFl}층에 정차해 있습니다.`);
      closeAllModals();
      return;
    }
    elevRiding = true;
    // 1) 문 닫기 시작 + 카운트다운 표시
    if (currentFloor === 34 && zone6) {
      zone6.setNorthElevOpen(0, false);
      zone6.setNorthElevOpen(1, false);
    } else if (currentFloor === 1 && zone7) {
      zone7.setLobbyElev6Open(false);
    }
    syncElevatorModalDisplay(currentFloor, targetFl === 1 ? "▼ 문이 닫힙니다... 1F 로비로 하강 중" : "▲ 문이 닫힙니다... 34F 스위트로 상승 중");
    if (interactMgr) interactMgr.sfx.play("motor");

    const seq = targetFl === 1 ? [34, 30, 26, 22, 14, 7, 1] : [1, 7, 14, 22, 26, 30, 34];
    for (let i = 0; i < seq.length; i++) {
      await new Promise((r) => setTimeout(r, 310));
      syncElevatorModalDisplay(seq[i], targetFl === 1 ? `▼ ${seq[i]}F 통과 중... (목적지: 1F 그랜드 로비)` : `▲ ${seq[i]}F 통과 중... (목적지: 34F 스위트)`);
    }

    // 2) 도착 층 캐빈 내부로 순간 이동 + 층 가시성 스왑 + 문 자동 개방!
    currentFloor = targetFl;
    if (controls) {
      if (targetFl === 1) {
        // 1F 고층부 6호기 캐빈 내부(X=115.65, Z=4.28), 북쪽 홀(-Z -> yaw=0)을 바라봄!
        controls.teleportTo(115.65, 4.28, 0.0, -0.02);
      } else {
        // 34F 북측 1호기 캐빈 내부(X=12.64, Z=15.32), 남쪽 홀(+Z -> yaw=PI)을 바라봄!
        controls.teleportTo(12.64, 15.32, Math.PI, -0.02);
      }
    }
    updateZoneGroupVisibility(camera.position.x, camera.position.z, zoneGroups);
    if (targetFl === 1 && zone7) zone7.setLobbyElev6Open(true);
    if (targetFl === 34 && zone6) zone6.setNorthElevOpen(0, true);
    if (interactMgr) interactMgr.sfx.play("chime");

    closeAllModals();
    showToast(
      targetFl === 1
        ? "🛗 [1F 그랜드 로비 도착] 띵— ♪ 엘리베이터 문이 열립니다! 폭포와 1층 그랜드 로비를 탐험하세요."
        : "🛗 [34F 스위트층 도착] 띵— ♪ 34층 엘리베이터 홀로 복귀했습니다.",
      4200
    );
    elevRiding = false;
  }

  setLoadStatus(72, "2/4 · ZONE 6 34층 복도 & 실사 엘리베이터 캐빈 빌드 중...");
  await nextFrame();
  zone6 = buildZone6Corridor(scene, tex, shell, registerInteractable, colliders, { openElevatorPanel });

  setLoadStatus(79, "2/4 · ZONE 7 1F 8기 엘리베이터 홀 & 360° 그랜드 로비 빌드 중...");
  await nextFrame();
  zone7 = buildZone7Lobby(scene, tex, shell, registerInteractable, colliders, { openElevatorPanel });

  interactMgr = createInteractionManager({
    scene, camera, shell, core, zone2, zone34, zone5, zone6, zone7, lights, showToast,
    onElevatorRide: startElevatorRide
  });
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
    zone7: zone7.z7Group,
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
    [14.3, 1.56, 19.80, 18.3, 1.8, 19.80],
    [116.0, 1.56, 0.0, 102.0, 1.6, 0.0],
    [131.0, 1.56, 0.0, 140.0, 1.6, 0.0]
  ];
  for (let w = 0; w < warmupShots.length; w++) {
    const [cx, cy, cz, tx, ty, tz] = warmupShots[w];
    setLoadStatus(86 + ((w + 1) / warmupShots.length) * 14, `4/4 · 34F & 1F 60fps 파이프라인 워밍업 (${w + 1}/${warmupShots.length})...`);
    camera.position.set(cx, cy, cz);
    camera.lookAt(tx, ty, tz);
    updateZoneGroupVisibility(cx, cz, zoneGroups);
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
    if (zone6.z6ClutterGroup) zone6.z6ClutterGroup.visible = isPhotoReal;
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

  controls = createPlayerControls({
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
  updateZoneGroupVisibility(camera.position.x, camera.position.z, zoneGroups);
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
      currentFloor = 34;
      controls.resetToEntrance();
      updateZoneGroupVisibility(camera.position.x, camera.position.z, zoneGroups);
      interactMgr.sfx.play("click");
      showToast("↻ 3416호 메인룸 입구 시점으로 복귀했습니다.");
    };
  }

  document.querySelectorAll(".modal-x").forEach((b) => { b.onclick = () => closeAllModals(); });
  document.querySelectorAll(".modal-backdrop").forEach((bg) => {
    bg.addEventListener("click", (e) => { if (e.target === bg) closeAllModals(); });
  });

  window.addEventListener("resize", updateCameraProjection);

  setLoadStatus(100, "✅ 34F 스위트·복도 + 1F 그랜드 로비 & 엘리베이터 탑승 빌드 완료!");
  if (btnEnter) {
    btnEnter.classList.remove("hidden");
    btnEnter.onclick = () => {
      interactMgr.sfx.play("click");
      loadingOverlay.classList.add("fade-out");
      setTimeout(() => loadingOverlay.classList.add("hidden"), 460);
      showToast("✨ SUITE 3416 v20 입장! 실사 정면 좌/우 버튼 엘리베이터 · 1F 지상 야외 차도 · 73m 그랜드 로비 & 아케이드 전면 리마스터 완료!", 5000);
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
      updateZoneGroupVisibility(camera.position.x, camera.position.z, zoneGroups);
      updateMirrorCulling(camera.position.x, camera.position.z);
      if (!isAnyModalOpen()) interactMgr.updateRaycast();
    }
    renderer.render(scene, camera);
  }
  animate();
}

boot();
