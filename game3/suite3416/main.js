import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { loadCoreTexturesAsync, loadExtraTexturesAsync, buildIndoorEnvMap } from "./textures.js";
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

const BOOT_T0 = performance.now();
const canvas = document.getElementById("scene-canvas");
const loadingOverlay = document.getElementById("loading-overlay");
const loadingBar = document.getElementById("loading-bar");
const loadingSub = document.getElementById("loading-sub-msg");
const loadingElapsedEl = document.getElementById("loading-elapsed");
const loadingStepsLog = document.getElementById("loading-steps-log");
const bgBuildBadge = document.getElementById("bg-build-badge");
const btnEnter = document.getElementById("btn-enter-room");
const toastBox = document.getElementById("toast-box");

// ★ v28 절대 멈추지 않는 양보 헬퍼: 헤드리스/백그라운드 탭에서 rAF가 멈춰도 setTimeout(32ms)로 100% 진행 보장! ★
const yieldUI = (ms = 18) =>
  new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    setTimeout(finish, Math.max(ms, 28));
    if (typeof requestAnimationFrame === "function" && document.visibilityState !== "hidden") {
      requestAnimationFrame(() => setTimeout(finish, 0));
    }
  });

const bootTelemetry = {
  version: "v32",
  startedAt: Date.now(),
  stage: "init",
  pct: 0,
  readyMs: null,
  bgDoneMs: null,
  steps: [],
  bgSteps: [],
  error: null
};
window.__SUITE3416_BOOT__ = bootTelemetry;

let bootReadyFrozen = false;
let lastElapsedTick = 0;

function formatSec(ms) {
  return `${(ms / 1000).toFixed(2)}초`;
}

function updateElapsedDisplay(prefix = "로딩 경과") {
  if (!loadingElapsedEl) return;
  const elapsedMs = performance.now() - BOOT_T0;
  loadingElapsedEl.textContent = `⏱️ ${prefix}: ${formatSec(elapsedMs)}`;
}

const elapsedInterval = setInterval(() => {
  if (!bootReadyFrozen) updateElapsedDisplay("로딩 경과");
}, 100);

function setLoadStatus(pct, msg) {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  bootTelemetry.pct = clamped;
  bootTelemetry.stage = msg;
  if (loadingBar) loadingBar.style.width = `${clamped}%`;
  if (loadingSub && msg) loadingSub.textContent = `[${clamped}%] ${msg}`;
  if (!bootReadyFrozen) updateElapsedDisplay("로딩 경과");
}

function pushStepLog(label, ms) {
  const entry = `${label} (${(ms / 1000).toFixed(2)}s)`;
  bootTelemetry.steps.push({ label, ms: Math.round(ms) });
  if (loadingStepsLog) {
    loadingStepsLog.textContent = bootTelemetry.steps
      .slice(-4)
      .map((s) => `${s.label} ${(s.ms / 1000).toFixed(2)}s`)
      .join(" · ");
  }
  return entry;
}

function setBgBadge(visible, text = "", done = false) {
  if (!bgBuildBadge) return;
  bgBuildBadge.classList.toggle("hidden", !visible);
  bgBuildBadge.classList.toggle("done", done);
  if (text) bgBuildBadge.textContent = text;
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

// 1. 초고속 60fps 렌더러 (모바일 1.1x · 온디맨드 그림자맵 · ACES Filmic)
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth < 820;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobileDevice ? 1.0 : 1.25));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1f1914);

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

// 2. 고정 6슬롯 GPU 조명 풀 초기화 + 메인룸 가상 조명 6개
initLightPool(scene);

const hemi = new THREE.HemisphereLight(0xffe9c7, 0x3f3329, 0.90);
scene.add(hemi);

const keyShadow = new THREE.DirectionalLight(0xffdba8, 0.92);
keyShadow.position.set(3.6, 2.75, 2.0);
keyShadow.target.position.set(2.1, 0.0, 2.0);
keyShadow.castShadow = true;
keyShadow.shadow.mapSize.set(isMobileDevice ? 512 : 1024, isMobileDevice ? 512 : 1024);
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

const coffer1 = createVirtualPointLight(0xffcf88, 1.55, 9.5, 1.35); coffer1.position.set(2.82, 2.52, 2.25);
const coffer2 = createVirtualPointLight(0xffce84, 1.65, 9.8, 1.35); coffer2.position.set(2.82, 2.52, 6.15);
const chandelierLight = createVirtualPointLight(0xffc36b, 1.20, 6.4, 1.45); chandelierLight.position.set(2.86, 2.26, 2.22);
const alcoveSpot = createVirtualPointLight(0xffc873, 1.15, 4.8, 1.45); alcoveSpot.position.set(5.32, 2.24, 1.75);
const swLamp = createVirtualPointLight(0xffc777, 0.90, 4.8, 1.45); swLamp.position.set(0.42, 1.56, 7.36);
const windowBlueMain = createVirtualPointLight(0x88b0d4, 1.25, 10.5, 1.35); windowBlueMain.position.set(0.50, 1.65, 3.85);
let _alcBase = 0.85, _slitBase = 0.45, _wb1 = 1.05, _wb2 = 1.25;
const alcoveProxy = { get intensity() { return _alcBase; }, set intensity(v) { _alcBase = v; alcoveSpot.intensity = _alcBase + _slitBase; } };
const slitGlow = { get intensity() { return _slitBase; }, set intensity(v) { _slitBase = v; alcoveSpot.intensity = _alcBase + _slitBase; } };
const windowBlue1 = { get intensity() { return _wb1; }, set intensity(v) { _wb1 = v; windowBlueMain.intensity = (_wb1 + _wb2) * 0.56; } };
const windowBlue2 = { get intensity() { return _wb2; }, set intensity(v) { _wb2 = v; windowBlueMain.intensity = (_wb1 + _wb2) * 0.56; } };

const lights = {
  hemi, keyShadow, coffer1, coffer2, chandelier: chandelierLight,
  alcoveSpot: alcoveProxy, slitGlow, swLamp, windowBlue1, windowBlue2
};

// ★ 구역별 실시간 거울 컬링 (현재 위치한 방의 거울만 활성!) ★
let isPerfMode = false;

// ★ v31 초정밀 거울 컬링: 실제로 해당 방 안에 있을 때만 반사 활성 (문턱 밖/벽 뒤 0회!) ★
function updateMirrorCulling(px, pz, z2Obj = null) {
  const on1F = px > 80.0;
  const bathDoorOpen = !!(z2Obj && z2Obj.bathDoors && z2Obj.bathDoors.some((d) => Math.abs(d.angle) > 0.25));
  for (let i = 0; i < REAL_MIRRORS.length; i++) {
    const m = REAL_MIRRORS[i];
    if (on1F || isPerfMode) {
      m.userData.mirrorActive = false;
      continue;
    }
    const z = m.userData.mirrorZone;
    if (z === "zone34") m.userData.mirrorActive = px > 5.45 && px < 8.45 && pz > 4.05 && pz < 7.60;
    else if (z === "zone5") m.userData.mirrorActive = px < 8.45 && pz < 3.15 && (px > 5.48 || (bathDoorOpen && px > 4.95));
    else if (z === "zone6") m.userData.mirrorActive = px > 10.10 && pz > 15.40 && pz < 24.40;
    else m.userData.mirrorActive = true;
  }
}

// ★ v31 욕실 전용 초고속 가시성 컬링: 욕실 진입 시 77m 복도(zone6) 오작동 차단 + 메인룸/현관(70% 메시) 숨김! ★
function updateZoneGroupVisibility(px, pz, groups, z34Obj = null) {
  const on1F = px > 80.0;
  const inBathroom = !on1F && px > 5.55 && px < 8.40 && pz < 3.10;
  const deepInCorridor = !on1F && (px > 10.6 || pz < -6.2 || pz > 9.4);
  const farFromDoor = !on1F && (px > 11.4 || pz < -8.0 || pz > 11.5);
  const entryOpen = !!(z34Obj && z34Obj.mainEntryDoor && Math.abs(z34Obj.mainEntryDoor.angle) > 0.08);
  // ★ 핵심 수리: px >= 6.6 조건에 반드시 현관 구간(pz >= 3.3) 제한 추가 -> 욕실 안에서 77m 복도 절대 안 켜짐! ★
  const canSeeCorridor = !on1F && (px >= 8.35 || (entryOpen && px >= 4.2 && pz >= 3.35 && pz <= 6.20));

  if (groups.shell) groups.shell.visible = !on1F && !farFromDoor;
  if (groups.core) groups.core.visible = !on1F && !deepInCorridor && !inBathroom;
  if (groups.lab) groups.lab.visible = !on1F && !deepInCorridor && !inBathroom;
  if (groups.clutter) groups.clutter.visible = !on1F && !deepInCorridor && !inBathroom && groups.isPhotoReal();
  if (groups.zone2) groups.zone2.visible = !on1F && !deepInCorridor;
  if (groups.zone34) groups.zone34.visible = !on1F && !farFromDoor && !inBathroom;
  if (groups.zone5) groups.zone5.visible = !on1F && !deepInCorridor;
  if (groups.zone6) groups.zone6.visible = canSeeCorridor;
  if (groups.zone7) groups.zone7.visible = on1F;
}

// =========================================================================
// 3. ★ v28 초고속 프로그레시브 부트: ZONE 1 핵심 준비 즉시 입장 버튼 활성화 + ZONE 2~7 백그라운드 스트리밍! ★
// =========================================================================
async function boot() {
  setLoadStatus(4, "1/4 · 실내 환경맵 & 핵심 텍스처(12종) 디코딩 중...");
  await yieldUI(12);

  let stepT = performance.now();
  try {
    scene.environment = buildIndoorEnvMap(renderer);
  } catch (_) {}
  const tex = await loadCoreTexturesAsync(renderer, (ratio, done, total) => {
    setLoadStatus(6 + ratio * 24, `1/4 · 핵심 텍스처 디코딩 (${done}/${total})...`);
  });
  pushStepLog("핵심 텍스처", performance.now() - stepT);
  await yieldUI(12);

  const colliders = [];
  const pendingInteractables = [];
  const registerInteractable = (obj, meta) => pendingInteractables.push([obj, meta]);
  let interactMgr = null;

  function flushPendingInteractables() {
    if (!interactMgr || pendingInteractables.length === 0) return;
    while (pendingInteractables.length > 0) {
      const [obj, meta] = pendingInteractables.shift();
      interactMgr.register(obj, meta);
    }
    interactMgr.invalidateRaycast();
  }

  // 임시 문틈 안전 가드 (ZONE 2 / ZONE 3 백그라운드 빌드 완료 전까지 1~2초간 미완성 구역 진입 방지!)
  const tempBedDoorGuard = { minX: 0.0, maxX: 5.5, minZ: -0.22, maxZ: 0.04, disabled: false };
  const tempFoyerDoorGuard = { minX: 5.42, maxX: 5.65, minZ: 4.30, maxZ: 5.70, disabled: false };
  colliders.push(tempBedDoorGuard, tempFoyerDoorGuard);

  // [PHASE 1-A] ZONE 1 메인룸 쉘
  stepT = performance.now();
  setLoadStatus(36, "2/4 · ZONE 1 메인룸 건축 쉘 빌드 중...");
  await yieldUI(12);
  const shell = buildRoomShell(scene, tex, registerInteractable, colliders);
  pushStepLog("ZONE 1 쉘", performance.now() - stepT);

  // [PHASE 1-B] ZONE 1 핵심 가구
  stepT = performance.now();
  setLoadStatus(54, "2/4 · ZONE 1 핵심 가구 & 수납장 빌드 중...");
  await yieldUI(12);
  const core = buildCoreFurniture(scene, tex, registerInteractable, colliders);
  pushStepLog("ZONE 1 가구", performance.now() - stepT);

  // [PHASE 1-C] ZONE 1 연구실·소품·RB-Y1
  stepT = performance.now();
  setLoadStatus(70, "2/4 · ZONE 1 RB-Y1 & 실사 소품 빌드 중...");
  await yieldUI(12);
  const props = buildPropsLayers(scene, tex, registerInteractable, colliders, {
    openRby1Modal: () => openModal("modal-rby1"),
    toggleTopLight: () => interactMgr && interactMgr.toggleTopLight(),
    toggleBottomLight: () => interactMgr && interactMgr.toggleBottomLight()
  });
  pushStepLog("ZONE 1 소품", performance.now() - stepT);

  let currentFloor = 34;
  let elevRiding = false;
  let pendingDestFloor = null;
  let controls = null;
  let zone2 = null;
  let zone34 = null;
  let zone5 = null;
  let zone6 = null;
  let zone7 = null;
  let active34CabIdx = 0;

  let isPhotoReal = true;
  const zoneGroups = {
    shell: shell.shellGroup,
    core: core.coreGroup,
    lab: props.labGroup,
    clutter: props.clutterGroup,
    zone2: null,
    zone34: null,
    zone5: null,
    zone6: null,
    zone7: null,
    isPhotoReal: () => isPhotoReal
  };

  function syncElevatorModalDisplay(flNum, statusMsg = "", arrow = "") {
    const st = document.getElementById("elev-ride-status");
    if (st) st.textContent = statusMsg || (flNum === 34 ? "현재 34F 스위트층 정차 중 · 1F 로비를 눌러 이동하세요" : "현재 1F 그랜드 로비 정차 중 · 34F를 눌러 복귀하세요");
    document.querySelectorAll("#elev-red-strip .red-fl").forEach((el) => {
      el.classList.toggle("active", el.dataset.rfl === String(flNum));
    });
    const upEl = document.getElementById("elev-red-up");
    const dnEl = document.getElementById("elev-red-dn");
    if (upEl) upEl.classList.toggle("lit", arrow.includes("▲"));
    if (dnEl) dnEl.classList.toggle("lit", arrow.includes("▼"));
    document.querySelectorAll(".elev-fl-btn").forEach((b) => {
      b.classList.toggle("active-fl", b.dataset.floor === String(flNum));
    });
  }

  function openElevatorPanel(fl) {
    currentFloor = fl;
    syncElevatorModalDisplay(fl);
    openModal("modal-elevator");
  }

  function getActiveDoorObj() {
    if (currentFloor === 34 && zone6) {
      active34CabIdx = camera.position.x > 14.2 ? 1 : 0;
      return zone6.elevatorDoors[active34CabIdx] || null;
    }
    if (currentFloor === 1 && zone7) {
      return zone7.lobbyElevDoors[0] || null;
    }
    return null;
  }

  function handleCabinDoorOpen() {
    if (elevRiding) return;
    if (currentFloor === 34 && zone6) {
      active34CabIdx = camera.position.x > 14.2 ? 1 : 0;
      zone6.setNorthElevOpen(active34CabIdx, true);
      if (zone6.elevatorDoors[active34CabIdx]) zone6.elevatorDoors[active34CabIdx].autoCloseAt = performance.now() + 6500;
    } else if (currentFloor === 1 && zone7) {
      zone7.setLobbyElev6Open(true);
      if (zone7.lobbyElevDoors[0]) zone7.lobbyElevDoors[0].autoCloseAt = performance.now() + 6500;
    }
    if (pendingDestFloor !== null) {
      setTransitHud(true, `◀|▶ 열림 유지 · ${pendingDestFloor}F 예약됨 (▶|◀ 닫기로 즉시 출발)`);
    }
  }

  function handleCabinDoorClose() {
    if (elevRiding) return;
    if (currentFloor === 34 && zone6) {
      zone6.setNorthElevOpen(0, false);
      zone6.setNorthElevOpen(1, false);
      zone6.elevatorDoors.forEach((ed) => { ed.autoCloseAt = 0; });
    } else if (currentFloor === 1 && zone7) {
      zone7.setLobbyElev6Open(false);
      zone7.lobbyElevDoors.forEach((ed) => { ed.autoCloseAt = 0; });
    }
    if (pendingDestFloor !== null) {
      setTransitHud(true, `▶|◀ 문 닫히는 중... (${currentFloor}F → ${pendingDestFloor}F)`);
      const ed = getActiveDoorObj();
      if (ed && ed.open <= 0.005) {
        executeElevatorRide(pendingDestFloor);
      }
    }
  }

  function handleDoorFullyClosed(ed) {
    if (elevRiding || pendingDestFloor === null) return;
    const isMyDoor =
      (currentFloor === 34 && (ed.id === "north_0" || ed.id === "north_1")) ||
      (currentFloor === 1 && ed.id === "elev_1f_6");
    if (isMyDoor) {
      executeElevatorRide(pendingDestFloor);
    }
  }

  function setTransitHud(visible, text = "") {
    const hud = document.getElementById("elev-transit-hud");
    const lbl = document.getElementById("elev-transit-text");
    if (!hud) return;
    hud.classList.toggle("hidden", !visible);
    if (lbl && text) lbl.textContent = text;
  }

  // ★ v29 실제 엘리베이터 방식: 층수 눌러도 바로 문 안 닫힘! 원래 자동 닫힘 시간만큼 대기하고, 급하면 ▶|◀ 닫기 버튼으로 즉시 출발! ★
  function requestElevatorFloor(targetFl) {
    if (elevRiding) return;
    if (targetFl === 1 && !zone7) {
      showToast("⏳ 1F 그랜드 로비를 백그라운드에서 마무리 중입니다. 잠시만 기다려주세요!");
      return;
    }
    if (targetFl === currentFloor) {
      showToast(`🛗 이미 ${targetFl}층에 정차해 있습니다.`);
      closeAllModals();
      return;
    }
    pendingDestFloor = targetFl;
    closeAllModals();
    if (currentFloor === 34 && zone6) zone6.setCabinDisplay(34, "", targetFl);
    if (currentFloor === 1 && zone7) zone7.setCabinDisplay(1, "", targetFl);

    const ed = getActiveDoorObj();
    // 이미 문이 완전히 닫혀 있으면 바로 출발!
    if (!ed || (ed.open <= 0.005 && ed.target <= 0.005)) {
      executeElevatorRide(targetFl);
      return;
    }
    // 문이 열려 있으면 원래 자동 닫힘 타이머 그대로 대기 (타이머 미설정 시에만 6.5초 부여)
    if (!ed.autoCloseAt || ed.autoCloseAt < performance.now() + 800) {
      ed.autoCloseAt = performance.now() + 6500;
    }
    setTransitHud(true, `🛗 ${targetFl}F 예약됨 · 자동 닫힘 대기 중 (▶|◀ 닫기로 즉시 출발)`);
    showToast(`🛗 ${targetFl}F 버튼 점등! 자동 문 닫힘을 기다리거나 ▶|◀ 닫기 버튼으로 바로 출발하세요.`, 3600);
  }

  async function executeElevatorRide(targetFl) {
    if (elevRiding) return;
    elevRiding = true;
    pendingDestFloor = null;
    closeAllModals();
    setTransitHud(true, `🛗 출발 준비 중... (${currentFloor}F → ${targetFl}F)`);
    await new Promise((r) => setTimeout(r, 450));

    // 2단계: 전 층 순차 주행 (~9.2초 + 빨간 가로바 실시간 이동)
    if (interactMgr) interactMgr.sfx.play("motor");
    const arrow = targetFl === 1 ? "▼ " : "▲ ";
    const seq = targetFl === 1
      ? [34, 33, 32, 31, 30, 29, 28, 27, 26, 25, 24, 23, 22, 21, 4, 3, 2, 1]
      : [1, 2, 3, 4, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34];

    for (let i = 0; i < seq.length; i++) {
      const flNow = seq[i];
      const msg = targetFl === 1
        ? `▼ ${flNow}F 하강 중... (목적지: 1F 그랜드 로비)`
        : `▲ ${flNow}F 상승 중... (목적지: 34F 스위트층)`;
      setTransitHud(true, msg);
      if (currentFloor === 34 && zone6) zone6.setCabinDisplay(flNow, arrow);
      if (currentFloor === 1 && zone7) zone7.setCabinDisplay(flNow, arrow);
      const isExpressGap = (targetFl === 1 && flNow === 21) || (targetFl === 34 && flNow === 4);
      await new Promise((r) => setTimeout(r, isExpressGap ? 880 : 460));
    }
    setTransitHud(true, `🛎️ ${targetFl}F 도착 — 문이 열립니다...`);
    await new Promise((r) => setTimeout(r, 550));

    // 3단계: 목적지 층 캐빈 내부로 무결점 전환 + 도착 차임 + 문 스르륵 개방
    currentFloor = targetFl;
    if (controls) {
      if (targetFl === 1) {
        controls.teleportTo(115.65, 4.44, 0.0, -0.02);
      } else {
        const destX = active34CabIdx === 1 ? 15.74 : 12.64;
        controls.teleportTo(destX, 15.18, Math.PI, -0.02);
      }
    }
    updateZoneGroupVisibility(camera.position.x, camera.position.z, zoneGroups);
    if (targetFl === 1 && zone7) {
      zone7.setCabinDisplay(1, "");
      zone7.setLobbyElev6Open(true);
      if (zone7.lobbyElevDoors[0]) zone7.lobbyElevDoors[0].autoCloseAt = performance.now() + 7000;
    }
    if (targetFl === 34 && zone6) {
      zone6.setCabinDisplay(34, "");
      zone6.setNorthElevOpen(active34CabIdx, true);
      if (zone6.elevatorDoors[active34CabIdx]) zone6.elevatorDoors[active34CabIdx].autoCloseAt = performance.now() + 7000;
    }
    if (interactMgr) interactMgr.sfx.play("chime");
    setTransitHud(false);

    showToast(
      targetFl === 1
        ? "🛗 [1F 그랜드 로비 도착] 띵— ♪ 문이 열립니다! (7초 후 자동 닫힘)"
        : "🛗 [34F 스위트층 도착] 띵— ♪ 문이 열립니다! (7초 후 자동 닫힘)",
      4200
    );
    elevRiding = false;
  }

  // [PHASE 1-D] 인터랙션·조작 즉시 바인딩 & ZONE 1 첫 프레임 1회 렌더!
  setLoadStatus(84, "3/4 · 조작계 & 인터페이스 초기화 중...");
  await yieldUI(12);

  interactMgr = createInteractionManager({
    scene, camera, shell, core, zone2, zone34, zone5, zone6, zone7, lights, showToast,
    onElevatorRide: requestElevatorFloor,
    onDoorOpen: handleCabinDoorOpen,
    onDoorClose: handleCabinDoorClose,
    onDoorFullyClosed: handleDoorFullyClosed,
    isElevRiding: () => elevRiding
  });
  flushPendingInteractables();
  interactMgr.bindUI(props);

  const btnPreset = document.getElementById("btn-preset-toggle");
  function togglePropPreset() {
    isPhotoReal = !isPhotoReal;
    props.clutterGroup.visible = isPhotoReal;
    if (zone2 && zone2.bedClutterGroup) zone2.bedClutterGroup.visible = isPhotoReal;
    if (zone34 && zone34.z34ClutterGroup) zone34.z34ClutterGroup.visible = isPhotoReal;
    if (zone5 && zone5.bathClutterGroup) zone5.bathClutterGroup.visible = isPhotoReal;
    if (zone6 && zone6.z6ClutterGroup) zone6.z6ClutterGroup.visible = isPhotoReal;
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

  const btnPerf = document.getElementById("btn-perf-toggle");
  function togglePerfMode() {
    isPerfMode = !isPerfMode;
    const basePR = isMobileDevice ? 1.0 : 1.25;
    renderer.setPixelRatio(isPerfMode ? 0.85 : Math.min(window.devicePixelRatio || 1, basePR));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.shadowMap.enabled = !isPerfMode;
    keyShadow.castShadow = !isPerfMode;
    updateMirrorCulling(camera.position.x, camera.position.z);
    if (!isPerfMode) renderer.shadowMap.needsUpdate = true;
    if (btnPerf) {
      btnPerf.textContent = isPerfMode ? "⚡경량ON" : "⚡경량";
      btnPerf.classList.toggle("active-pill", isPerfMode);
    }
    interactMgr.sfx.play("click");
    showToast(isPerfMode ? "⚡ [초경량 60fps 모드 ON] 실시간 거울·그림자 OFF & 해상도 최적화" : "✨ [표준 화질 복귀] 실시간 거울·그림자 ON");
  }
  if (btnPerf) btnPerf.onclick = togglePerfMode;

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

  stepT = performance.now();
  setLoadStatus(94, "4/4 · ZONE 1 첫 프레임 렌더링 중...");
  await yieldUI(12);
  renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera);
  pushStepLog("첫 프레임", performance.now() - stepT);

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

  // ★ ZONE 1 핵심 준비 완료 -> 즉시 입장 버튼 활성화 + 정확한 소요 시간 화면 고정 표시! ★
  const readyMs = performance.now() - BOOT_T0;
  bootTelemetry.readyMs = Math.round(readyMs);
  bootReadyFrozen = true;
  clearInterval(elapsedInterval);
  if (loadingElapsedEl) {
    loadingElapsedEl.textContent = `⏱️ 입장 준비 완료: ${formatSec(readyMs)} (나머지 구역 백그라운드 빌드)`;
    loadingElapsedEl.classList.add("ready");
  }
  setLoadStatus(100, `✅ 3416호 핵심 구역 준비 완료! (${formatSec(readyMs)})`);

  let hasEnteredRoom = false;

  if (btnEnter) {
    btnEnter.classList.remove("hidden");
    btnEnter.onclick = () => {
      hasEnteredRoom = true;
      interactMgr.sfx.play("click");
      loadingOverlay.classList.add("fade-out");
      setTimeout(() => loadingOverlay.classList.add("hidden"), 420);
      showToast(`✨ SUITE 3416 v32 입장! (${formatSec(readyMs)} 초고속 부트 · 전 구역 초고속 스트리밍)`, 4200);
    };
  }

  // ★ v32 핵심 가속: 입장 전 불투명 로딩 화면이 떠 있는 동안은 3D 렌더 루프 일시 정지 -> CPU/GPU 100% 백그라운드 빌드에 집중! ★
  const clock = new THREE.Clock();
  let tick = 0;
  function animate() {
    requestAnimationFrame(animate);
    if (!hasEnteredRoom) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;
    controls.update(dt);
    const moved = interactMgr.updateAnimations(dt, elapsed, props);
    tick++;
    bumpMirrorFrame();
    if (moved && !isPerfMode && camera.position.x < 5.6 && camera.position.z > -0.5 && tick % 12 === 0) renderer.shadowMap.needsUpdate = true;
    if (tick % 3 === 0) {
      updateLightPool(camera.position.x, camera.position.z);
      updateZoneGroupVisibility(camera.position.x, camera.position.z, zoneGroups, zone34);
      updateMirrorCulling(camera.position.x, camera.position.z, zone2);
      if (!isAnyModalOpen()) interactMgr.updateRaycast();
    }
    if (elevRiding) {
      camera.position.y = 1.56 + Math.sin(elapsed * 44.0) * 0.0024;
    }
    renderer.render(scene, camera);
  }
  animate();

  // ★ v32 적응형 양보: 입장 전에는 4ms 매크로태스크로 즉시 진행, 입장 후에는 20ms 프레임 양보로 60fps 유지! ★
  const yieldBg = () => (hasEnteredRoom ? yieldUI(20) : new Promise((r) => setTimeout(r, 4)));

  // =========================================================================
  // 4. ★ v32 초고속 비차단 백그라운드 스트리밍 빌드 (ZONE 2 → 3·4 → 5 → 6 → 7) ★
  // =========================================================================
  (async function buildBackgroundZones() {
    const recBg = (label, tStart) => {
      bootTelemetry.bgSteps.push({ label, ms: Math.round(performance.now() - tStart) });
    };
    try {
      let bt = performance.now();
      setBgBadge(true, "⚙️ 백그라운드 준비 중: 확장 텍스처 (1/6)...");
      await yieldBg();
      const newExtraTexList = await loadExtraTexturesAsync(renderer, tex, (ratio, done, total) => {
        setBgBadge(true, `⚙️ 확장 텍스처 디코딩 (${done}/${total}) · 1/6`);
      });
      recBg("확장 텍스처 23종", bt);

      // ★ v32 신규 23종만 8장씩 3배치로 GPU 사전 업로드 (기존 45종 22회 양보 -> 23종 3회 양보로 90% 단축!) ★
      bt = performance.now();
      for (let ti = 0; ti < newExtraTexList.length; ti++) {
        try { renderer.initTexture(newExtraTexList[ti]); } catch (_) {}
        if ((ti + 1) % 8 === 0) await yieldBg();
      }
      recBg("GPU 텍스처 업로드", bt);

      // ZONE 2 침실
      bt = performance.now();
      setBgBadge(true, "⚙️ 백그라운드 빌드: ZONE 2 침실 (2/6)...");
      await yieldBg();
      zone2 = buildZone2Bedroom(scene, tex, shell, registerInteractable, colliders, {
        openPhoneModal: () => openModal("modal-phone"),
        toggleBathVanity: () => interactMgr.toggleBathVanity(),
        toggleBathShower: () => interactMgr.toggleBathShower()
      });
      if (zone2.bedClutterGroup) zone2.bedClutterGroup.visible = isPhotoReal;
      zoneGroups.zone2 = zone2.bedGroup;
      tempBedDoorGuard.disabled = true;
      interactMgr.attachZone("zone2", zone2);
      flushPendingInteractables();
      recBg("ZONE 2 침실", bt);

      // ZONE 3·4 현관 & 게스트 화장실
      bt = performance.now();
      setBgBadge(true, "⚙️ 백그라운드 빌드: ZONE 3·4 현관/화장실 (3/6)...");
      await yieldBg();
      zone34 = buildZone34FoyerGuest(scene, tex, shell, registerInteractable, colliders, {
        toggleGuestLight: () => interactMgr.toggleGuestLight()
      });
      if (zone34.z34ClutterGroup) zone34.z34ClutterGroup.visible = isPhotoReal;
      zoneGroups.zone34 = zone34.z34Group;
      tempFoyerDoorGuard.disabled = true;
      interactMgr.attachZone("zone34", zone34);
      flushPendingInteractables();
      recBg("ZONE 3·4 현관", bt);

      // ZONE 5 메인 욕실
      bt = performance.now();
      setBgBadge(true, "⚙️ 백그라운드 빌드: ZONE 5 메인 욕실 (4/6)...");
      await yieldBg();
      zone5 = buildZone5Bathroom(scene, tex, shell, registerInteractable, colliders);
      if (zone5.bathClutterGroup) zone5.bathClutterGroup.visible = isPhotoReal;
      zoneGroups.zone5 = zone5.bathGroup;
      interactMgr.attachZone("zone5", zone5);
      flushPendingInteractables();
      recBg("ZONE 5 욕실", bt);

      // ZONE 6 34층 복도 & 34F 엘베홀
      bt = performance.now();
      setBgBadge(true, "⚙️ 백그라운드 빌드: ZONE 6 34층 복도·엘베홀 (5/6)...");
      await yieldBg();
      zone6 = buildZone6Corridor(scene, tex, shell, registerInteractable, colliders, {
        openElevatorPanel,
        onDoorOpen: handleCabinDoorOpen,
        onDoorClose: handleCabinDoorClose
      });
      if (zone6.z6ClutterGroup) zone6.z6ClutterGroup.visible = isPhotoReal;
      zoneGroups.zone6 = zone6.z6Group;
      interactMgr.attachZone("zone6", zone6);
      flushPendingInteractables();
      recBg("ZONE 6 34F 복도", bt);

      // ZONE 7 1층 8기 엘베홀 & 73m 그랜드 로비
      bt = performance.now();
      setBgBadge(true, "⚙️ 백그라운드 빌드: ZONE 7 1F 그랜드 로비 (6/6)...");
      await yieldBg();
      zone7 = buildZone7Lobby(scene, tex, shell, registerInteractable, colliders, {
        openElevatorPanel,
        onDoorOpen: handleCabinDoorOpen,
        onDoorClose: handleCabinDoorClose
      });
      zoneGroups.zone7 = zone7.z7Group;
      interactMgr.attachZone("zone7", zone7);
      flushPendingInteractables();
      recBg("ZONE 7 1F 로비", bt);

      const totalMs = performance.now() - BOOT_T0;
      bootTelemetry.bgDoneMs = Math.round(totalMs);
      setBgBadge(true, `✅ 전 구역(34F+1F) 완료 (${formatSec(totalMs)})`, true);
      if (loadingElapsedEl) {
        loadingElapsedEl.textContent = `⏱️ 입장 준비: ${formatSec(readyMs)} · 전 구역 완료: ${formatSec(totalMs)}`;
      }
      setTimeout(() => setBgBadge(false), 3800);
    } catch (bgErr) {
      console.error("[SUITE 3416 BG BUILD ERROR]", bgErr);
      bootTelemetry.error = String(bgErr && bgErr.message ? bgErr.message : bgErr);
      setBgBadge(true, `⚠️ 백그라운드 오류: ${bootTelemetry.error}`);
    }
  })();
}

boot().catch((err) => {
  console.error("[SUITE 3416 BOOT ERROR]", err);
  bootTelemetry.error = String(err && err.message ? err.message : err);
  bootReadyFrozen = true;
  clearInterval(elapsedInterval);
  setLoadStatus(100, `❌ 로딩 오류: ${bootTelemetry.error}`);
});
