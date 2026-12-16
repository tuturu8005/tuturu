import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { loadCoreTexturesAsync, loadExtraTexturesAsync, buildIndoorEnvMap } from "../suite3416/textures.js";
import { buildRoomShell } from "../suite3416/room-shell.js";
import { buildCoreFurniture } from "../suite3416/furniture-core.js";
import { buildPropsLayers } from "../suite3416/props-lab-clutter.js";
import { buildZone2Bedroom } from "../suite3416/zone2-bedroom.js";
import { buildZone34FoyerGuest } from "../suite3416/zone34-foyer-guest.js";
import { buildZone5Bathroom } from "../suite3416/zone5-bathroom.js";
import { buildZone6Corridor } from "../suite3416/zone6-corridor.js";
import { buildZone7Lobby } from "../suite3416/zone7-lobby.js";
import { computeResponsiveFov } from "../suite3416/player-controls.js";
import { REAL_MIRRORS } from "../suite3416/mirror-reflector.js";
import {
  createSharedElevatorController,
  isInsideCabin34,
  isInsideCabin1F,
  isNearCall34,
  isNearCall1F
} from "../suite3416_horror/horror-elevator.js";

import { createParadoxAudio } from "./paradox-audio.js?v=4";
import { generateParadoxEscapeMatch } from "./paradox-escape-gen.js?v=4";
import { mountParadoxMinigame } from "./paradox-minigames.js?v=4";
import { SECURITY_CAMS } from "./paradox-cctv.js?v=4";
import {
  createSuspectNpc,
  createDeadBodyMesh,
  createEmergencyButtonMesh,
  createVentMesh,
  createTaskMarker,
  createEscapeItemMesh,
  spawnRandomCaseProps,
  createPlayerAvatar,
  createPingBeaconMesh
} from "./paradox-entities.js?v=4";
import { createLivingNpcSimulator } from "./paradox-ai-sim.js?v=4";
import { createParadoxMultiplayer } from "./paradox-multiplayer.js?v=4";

const $ = (id) => document.getElementById(id);
const yieldUI = (ms = 12) =>
  new Promise((resolve) => {
    let done = false;
    const fin = () => { if (!done) { done = true; resolve(); } };
    setTimeout(fin, Math.max(ms, 22));
    if (typeof requestAnimationFrame === "function" && document.visibilityState !== "hidden") {
      requestAnimationFrame(() => setTimeout(fin, 0));
    }
  });

const audio = createParadoxAudio();
const npcSim = createLivingNpcSimulator();
const MOVE_SPEED = 3.12;

// =========================================================================
// 1. 렌더러 (모바일 발열절전 36fps/0.82x 기본) · 쾌적 34F+1F 씬 · 조명
// =========================================================================
const canvas = $("paradox-canvas");
const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth < 820;
let thermalCoolMode = isMobile;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: isMobile ? "low-power" : "high-performance" });
function applyRendererThermal() {
  const pr = thermalCoolMode ? Math.min(window.devicePixelRatio || 1, 0.82) : Math.min(window.devicePixelRatio || 1, isMobile ? 1.0 : 1.2);
  renderer.setPixelRatio(pr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}
applyRendererThermal();
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.shadowMap.enabled = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111522);
scene.fog = new THREE.FogExp2(0x131726, 0.014);

const camera = new THREE.PerspectiveCamera(
  computeResponsiveFov(window.innerWidth / window.innerHeight, false),
  window.innerWidth / window.innerHeight,
  0.10,
  isMobile ? 44 : 62
);
camera.rotation.order = "YXZ";
scene.add(camera);

window.addEventListener("resize", () => {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.fov = computeResponsiveFov(aspect, false);
  camera.updateProjectionMatrix();
  applyRendererThermal();
});

const hemi = new THREE.HemisphereLight(0xf4f7ff, 0x8690a8, 1.26);
scene.add(hemi);
const fillDir = new THREE.DirectionalLight(0xfff6ea, 0.52);
fillDir.position.set(12, 24, 10);
scene.add(fillDir);

const flashLight = new THREE.SpotLight(0xfffaf2, 5.2, 24.0, Math.PI * 0.38, 0.50, 1.05);
const flashTarget = new THREE.Object3D();
scene.add(flashLight, flashTarget);
flashLight.target = flashTarget;

const exitBeaconLight = new THREE.PointLight(0xff2436, 1.5, 8.0, 1.45);
exitBeaconLight.position.set(8.05, 1.65, 5.00);
scene.add(exitBeaconLight);

// =========================================================================
// 2. 토스트 · 연출 스플래시 · 로딩 UI
// =========================================================================
let toastT = null;
function showToast(msg, ms = 3000) {
  const el = $("px-toast");
  if (!el || !msg) return;
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.add("hidden"), ms);
}

function showDramaBanner(title, sub, cls = "red", ms = 2400) {
  const ov = $("drama-splash");
  if (!ov) return;
  ov.className = `drama-splash ${cls}`;
  $("drama-title").textContent = title;
  $("drama-sub").textContent = sub;
  ov.classList.remove("hidden");
  setTimeout(() => ov.classList.add("hidden"), ms);
}

function setLoad(pct, msg) {
  const b = $("load-bar"), s = $("load-sub");
  if (b) b.style.width = `${Math.round(pct)}%`;
  if (s && msg) s.textContent = `[${Math.round(pct)}%] ${msg}`;
}

// =========================================================================
// 3. 호텔 전 구역(ZONE 1~7) 구축 + 긴급 회의 버튼 + 주전원 배전반 + 보안실 CCTV 단말!
// =========================================================================
const colliders = [];
const doorsList = [];
let mapReady = false;
let rby1HeadRef = null;
let rby1LedMatRef = null;
let mainEntryDoorRef = null;
let safeDrawerRef = null;
let zone6Ref = null;
let zone7Ref = null;
let zoneGroups = {};
let exitBeaconMesh = null;
let exitBeaconMat = null;
let emergencyBtnMesh = null;
let powerPanelMesh = null;
let powerPanelMat = null;

function applyHotelMood(grp) {
  if (!grp) return;
  grp.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m) => {
      if (!m) return;
      if (m.emissive && m.emissiveIntensity > 0.32) {
        const h = m.emissive.getHex();
        if (h !== 0x4de6ff && h !== 0xdc2626 && h !== 0x38bdf8) m.emissiveIntensity = Math.min(m.emissiveIntensity * 0.70, 0.90);
      }
      if (m.isMeshBasicMaterial && m.color && !m.map) {
        const h = m.color.getHex();
        if (h !== 0x4de6ff && h !== 0xff2222) m.color.multiplyScalar(0.86);
      }
    });
  });
}

function updateZoneVisibility(px, pz) {
  const on1F = px > 80.0;
  const allowCorr = !!(state.matchData && state.matchData.scope.allowCorridor);
  const inBath = !on1F && px > 5.55 && px < 8.40 && pz < 3.10;
  const deepCorr = !on1F && (px > 10.6 || pz < -6.2 || pz > 9.4);
  const farDoor = !on1F && (px > 11.4 || pz < -8.0 || pz > 11.5);
  const canSeeCorr = !on1F && allowCorr && ((px >= 6.4 && pz >= 3.2) || px >= 8.2);

  if (zoneGroups.shell) zoneGroups.shell.visible = !on1F && !farDoor;
  if (zoneGroups.core) zoneGroups.core.visible = !on1F && !deepCorr && !inBath;
  if (zoneGroups.lab) zoneGroups.lab.visible = !on1F && !deepCorr && !inBath;
  if (zoneGroups.clutter) zoneGroups.clutter.visible = !on1F && !deepCorr && !inBath;
  if (zoneGroups.zone2) zoneGroups.zone2.visible = !on1F && !deepCorr;
  if (zoneGroups.zone34) zoneGroups.zone34.visible = !on1F && !farDoor && !inBath;
  if (zoneGroups.zone5) zoneGroups.zone5.visible = !on1F && !deepCorr;
  if (zoneGroups.zone6) zoneGroups.zone6.visible = canSeeCorr;
  if (zoneGroups.zone7) zoneGroups.zone7.visible = on1F;
  if (emergencyBtnMesh) emergencyBtnMesh.visible = !on1F && !deepCorr && !inBath;
  if (powerPanelMesh) powerPanelMesh.visible = !on1F && !farDoor && !inBath;

  if (randomPropsRef) {
    randomPropsRef.grp34.visible = !on1F;
    randomPropsRef.grp1F.visible = on1F;
  }
}

async function loadHotelMap() {
  const noopReg = () => {};
  const markSolidWalls = (s0, s1) => {
    for (let i = s0; i < s1; i++) if (colliders[i]) colliders[i].solidWall = true;
  };

  setLoad(6, "핵심 텍스처 로딩 중...");
  await yieldUI();
  if (!isMobile) { try { scene.environment = buildIndoorEnvMap(renderer); } catch (_) {} }
  const tex = await loadCoreTexturesAsync(renderer, (r) => setLoad(8 + r * 20, "핵심 텍스처 디코딩 중..."));

  setLoad(30, "ZONE 1 메인룸 · 긴급회의 버튼 · 배전반 구축 중...");
  await yieldUI();
  const sWall0 = colliders.length;
  const shell = buildRoomShell(scene, tex, noopReg, colliders);
  markSolidWalls(sWall0, colliders.length);

  // 동쪽 대리석 수납장 앞 통짜 벽 분할 -> 금고 100% 접근 가능
  for (let i = colliders.length - 1; i >= sWall0; i--) {
    const b = colliders[i];
    if (b.minX > 5.2 && b.maxX > 6.0 && b.minZ < 0.0 && b.maxZ > 4.2 && b.maxZ < 4.6) {
      colliders.splice(i, 1);
      colliders.push(
        { minX: 5.42, maxX: 6.18, minZ: -0.20, maxZ: 0.50, solidWall: true },
        { minX: 5.42, maxX: 6.18, minZ: 3.00,  maxZ: 4.38, solidWall: true },
        { minX: 6.10, maxX: 6.26, minZ: 0.45,  maxZ: 3.05, solidWall: true },
        { minX: 5.52, maxX: 6.10, minZ: 0.52,  maxZ: 2.98, solidWall: false }
      );
      break;
    }
  }

  const core = buildCoreFurniture(scene, tex, noopReg, colliders);
  const props = buildPropsLayers(scene, tex, noopReg, colliders, {});
  rby1HeadRef = props.rby1Head || null;
  rby1LedMatRef = props.rbyStatusLedMat || null;
  if (core.drawerStates && core.drawerStates.length > 0) safeDrawerRef = core.drawerStates[2] || core.drawerStates[0];
  [shell.shellGroup, core.coreGroup, props.labGroup, props.clutterGroup].forEach(applyHotelMood);

  emergencyBtnMesh = createEmergencyButtonMesh();
  scene.add(emergencyBtnMesh);

  powerPanelMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.95, roughness: 0.3 });
  powerPanelMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.08), powerPanelMat);
  powerPanelMesh.position.set(6.85, 1.32, 4.42);
  scene.add(powerPanelMesh);

  setLoad(46, "확장 텍스처(34F 복도 + 1F 로비) 디코딩 중...");
  await yieldUI();
  await loadExtraTexturesAsync(renderer, tex, (r) => setLoad(46 + r * 18, "확장 텍스처 디코딩 중..."));

  setLoad(66, "ZONE 2~5 침실 · 현관 · 욕실 구축 중...");
  await yieldUI();
  const cZ2Start = colliders.length;
  const zone2 = buildZone2Bedroom(scene, tex, shell, noopReg, colliders, {});
  for (let i = cZ2Start; i < colliders.length; i++) {
    const b = colliders[i];
    if (b.minX < 0.05 || b.maxX > 5.40 || b.minZ < -4.55) b.solidWall = true;
  }
  const cZ34Start = colliders.length;
  const zone34 = buildZone34FoyerGuest(scene, tex, shell, noopReg, colliders, {});
  for (let i = cZ34Start; i < colliders.length; i++) {
    const b = colliders[i];
    if ((b.maxX - b.minX) > 1.5 || (b.maxZ - b.minZ) > 1.5) b.solidWall = true;
  }
  const cZ5Start = colliders.length;
  const zone5 = buildZone5Bathroom(scene, tex, shell, noopReg, colliders);
  for (let i = cZ5Start; i < colliders.length; i++) {
    const b = colliders[i];
    if (b.maxX > 8.25 || b.minZ < -4.4 || b.maxZ > 2.85) b.solidWall = true;
  }
  [zone2.bedGroup, zone34.z34Group, zone5.bathGroup].forEach(applyHotelMood);

  setLoad(78, "ZONE 6 34층 복도 · 3418 화물실 · 34F 엘베홀 구축 중...");
  await yieldUI();
  zone6Ref = buildZone6Corridor(scene, tex, shell, noopReg, colliders, {});
  colliders.push(
    { minX: 10.50, maxX: 15.65, minZ: 8.65,  maxZ: 9.16,  solidWall: true },
    { minX: 10.50, maxX: 15.65, minZ: 13.64, maxZ: 14.15, solidWall: true },
    { minX: 15.04, maxX: 15.80, minZ: 8.90,  maxZ: 13.90, solidWall: true }
  );
  applyHotelMood(zone6Ref.z6Group);

  setLoad(88, "ZONE 7 1F 8기 엘베홀 · 73m 그랜드 로비 구축 중...");
  await yieldUI();
  zone7Ref = buildZone7Lobby(scene, tex, shell, noopReg, colliders, {});
  applyHotelMood(zone7Ref.z7Group);
  zone7Ref.z7Group.visible = false;

  REAL_MIRRORS.forEach((m) => { m.userData.mirrorActive = false; });
  if (zone34.mainEntryDoor) mainEntryDoorRef = zone34.mainEntryDoor;

  const regDoor = (d, x, z, label) => {
    if (!d) return;
    if (d.maxAngle !== undefined) {
      d.target = d.maxAngle; d.angle = d.maxAngle;
      if (d.pivot) d.pivot.rotation.y = d.angle;
      if (d.colBox) d.colBox.disabled = true;
    } else if (d.targetRatio !== undefined) {
      d.targetRatio = 1.0; d.openRatio = 1.0;
      if (d.syncCollider) d.syncCollider();
    }
    doorsList.push({ obj: d, x, z, label });
  };
  if (zone34.latticeDoor) regDoor(zone34.latticeDoor, 6.25, 5.75, "게스트 화장실 문");
  if (zone2.bathDoors) zone2.bathDoors.forEach((bd, idx) => regDoor(bd, 5.52, idx === 0 ? -2.12 : -1.05, "욕실 유리문"));
  if (zone6Ref.serviceDoors) zone6Ref.serviceDoors.forEach((sd) => regDoor(sd, 10.58, 11.30, "3418 화물실 문"));

  exitBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff2436 });
  exitBeaconMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.22), exitBeaconMat);
  scene.add(exitBeaconMesh);

  zoneGroups = {
    shell: shell.shellGroup, core: core.coreGroup, lab: props.labGroup, clutter: props.clutterGroup,
    zone2: zone2.bedGroup, zone34: zone34.z34Group, zone5: zone5.bathGroup,
    zone6: zone6Ref.z6Group, zone7: zone7Ref.z7Group
  };

  mapReady = true;
  setLoad(100, "✅ 패러독스 3416 (임포스터 방탈출 v4) 준비 완료!");
  setTimeout(() => {
    $("loading-screen").classList.add("hidden");
    $("lobby-overlay").classList.remove("hidden");
  }, 220);
}

// =========================================================================
// 4. 통합 게임 상태 (연쇄 4단계 방탈출 × 어몽어스 × 라이브 보안실 CCTV!)
// =========================================================================
const state = {
  mode: "none",
  playing: false,
  myRole: "crewmate",
  alive: true,
  myColorHex: 0x38bdf8,
  matchData: null,
  // ★ 연쇄 4단계 협동 방탈출 공유 상태 (RTDB 100% 실시간 동기화!) ★
  escape: {
    fuseA: false,         // 1-A: 에너지 퓨즈 A 확보
    fuseB: false,         // 1-B: 에너지 퓨즈 B 확보
    powerOn: false,       // 1-C: 배전반 복구 완료 (CCTV & 금고 가동!)
    pin1: false,          // 2-A: 암호 앞 2자리 발견
    pin2: false,          // 2-B: 암호 뒤 2자리 발견
    safeUnlocked: false,  // 2-C: 동쪽 대리석 금고 해제
    cardGot: false,       // 2-D: 마스터 탈출 카드키 획득
    doneTasks: {}         // 3단계: 크루원 보안 미션 4개
  },
  emergenciesLeft: 1,
  killCd: 0,
  sabotageCd: 0,
  pingCd: 0,
  bodies: [],
  sabotage: null, // null | { type: "lights"|"meltdown"|"doors"|"invert", endsAt }
  cctv: { active: false, camIdx: 0 },
  meeting: { active: false, reason: "", reporter: "", reportedBody: null, endsAt: 0, myVote: null, votes: {}, chat: [], resolved: false },
  escaped: false,
  joinedAt: Date.now(),
  activeModal: null
};

const player = { x: 4.45, z: 4.95, yaw: Math.PI * 0.48, pitch: -0.04, bob: 0 };

// 내 아바타 (CCTV 감시 중일 때 내 몸이 3416 책상 앞에 그대로 보임!)
const myBodyMesh = createPlayerAvatar(0x38bdf8, false);
myBodyMesh.visible = false;
scene.add(myBodyMesh);

const suspectMeshes = new Map();
const itemMeshes = new Map();
const taskMeshes = new Map();
const ventMeshes = new Map();
const bodyMeshes = new Map();
const remotePlayerMeshes = new Map();
const activePings = [];
let randomPropsRef = null;
let sharedElev = null;

function clearAllMatchEntities() {
  [suspectMeshes, itemMeshes, taskMeshes, ventMeshes, bodyMeshes].forEach((mMap) => {
    mMap.forEach((m) => scene.remove(m));
    mMap.clear();
  });
  activePings.forEach((p) => scene.remove(p.mesh));
  activePings.length = 0;
  if (randomPropsRef) { scene.remove(randomPropsRef.grp34); scene.remove(randomPropsRef.grp1F); randomPropsRef = null; }
  clearAllLabels();
}

function addDeadBodyVisual(bodyObj) {
  if (!bodyObj || bodyMeshes.has(bodyObj.id)) return;
  const m = createDeadBodyMesh(bodyObj.colorHex || 0xef4444);
  m.position.set(bodyObj.x, 0, bodyObj.z);
  scene.add(m);
  bodyMeshes.set(bodyObj.id, m);
  if (!state.bodies.some((b) => b.id === bodyObj.id)) state.bodies.push(bodyObj);
}

function clearAllBodies() {
  bodyMeshes.forEach((m) => scene.remove(m));
  bodyMeshes.clear();
  state.bodies = [];
}

function isEscapeGateReady() {
  if (!state.matchData) return false;
  const doneCnt = Object.keys(state.escape.doneTasks || {}).length;
  return state.escape.powerOn && state.escape.cardGot && doneCnt >= state.matchData.tasks.length;
}

function getEscapeProgress() {
  if (!state.matchData) return { done: 0, total: 9, pct: 0 };
  const total = state.matchData.tasks.length + 5; // 퓨즈2 + 전원1 + 암호조합/카드키2 + 미션4 = 9!
  const done =
    (state.escape.fuseA ? 1 : 0) +
    (state.escape.fuseB ? 1 : 0) +
    (state.escape.powerOn ? 1 : 0) +
    ((state.escape.pin1 && state.escape.pin2) || state.escape.safeUnlocked ? 1 : 0) +
    (state.escape.cardGot ? 1 : 0) +
    Object.keys(state.escape.doneTasks || {}).length;
  return { done, total, pct: Math.min(100, Math.round((done / total) * 100)) };
}

function loadMatchBySeed(seed, scopeChoice = "RANDOM", roleChoice = "crewmate", aiCount = 4) {
  clearAllMatchEntities();
  exitCctvMode();
  const c = generateParadoxEscapeMatch(seed, scopeChoice, aiCount);
  state.matchData = c;
  state.myRole = roleChoice;
  state.alive = true;
  state.escape = { fuseA: false, fuseB: false, powerOn: false, pin1: false, pin2: false, safeUnlocked: false, cardGot: false, doneTasks: {} };
  state.emergenciesLeft = 1;
  state.killCd = 13.0;
  state.sabotageCd = 10.0;
  state.pingCd = 0;
  state.bodies = [];
  state.sabotage = null;
  state.meeting = { active: false, reason: "", reporter: "", reportedBody: null, endsAt: 0, myVote: null, votes: {}, chat: [], resolved: false };
  state.escaped = false;

  if (roleChoice === "impostor" || (state.mode === "multi" && mp.getState().impostorId)) {
    c.suspects.forEach((s) => { s.isCulprit = false; });
  }

  if (mainEntryDoorRef) {
    const openEntry = c.scope.allowCorridor;
    mainEntryDoorRef.target = openEntry ? mainEntryDoorRef.maxAngle : 0;
    mainEntryDoorRef.angle = mainEntryDoorRef.target;
    if (mainEntryDoorRef.pivot) mainEntryDoorRef.pivot.rotation.y = mainEntryDoorRef.angle;
    if (mainEntryDoorRef.colBox) mainEntryDoorRef.colBox.disabled = openEntry;
  }
  if (safeDrawerRef) { safeDrawerRef.target = 0; safeDrawerRef.open = 0; }
  if (exitBeaconMesh) {
    exitBeaconMesh.position.set(c.scope.exitPos.x, 1.38, c.scope.exitPos.z);
    exitBeaconLight.position.set(c.scope.exitPos.x, 1.75, c.scope.exitPos.z);
  }
  if (powerPanelMat) { powerPanelMat.color.setHex(0xf59e0b); powerPanelMat.emissive.setHex(0xd97706); }

  randomPropsRef = spawnRandomCaseProps(scene, seed, c.scope, colliders);

  c.suspects.forEach((sp) => {
    const m = createSuspectNpc(sp);
    scene.add(m);
    suspectMeshes.set(sp.id, m);
  });
  npcSim.initFromCase(c);

  c.escapeItems.forEach((it) => {
    const m = createEscapeItemMesh(it);
    m.visible = !it.lockedBySafe;
    scene.add(m);
    itemMeshes.set(it.id, m);
  });

  c.tasks.forEach((tk) => {
    const m = createTaskMarker(tk);
    scene.add(m);
    taskMeshes.set(tk.id, m);
  });

  c.vents.forEach((vt) => {
    const m = createVentMesh(vt);
    m.userData.ring.visible = roleChoice === "impostor";
    scene.add(m);
    ventMeshes.set(vt.id, m);
  });

  player.x = 4.45; player.z = 4.95; player.yaw = Math.PI * 0.48; player.pitch = -0.04;
  updateZoneVisibility(player.x, player.z);

  const isImp = roleChoice === "impostor";
  $("impostor-actions").classList.toggle("hidden", !isImp);
  $("hud-scope").textContent = c.scope.short;
  $("hud-role-badge").textContent = isImp ? "🔪 임포스터" : "🕵️ 크루원";
  $("hud-role-badge").className = `role-pill ${isImp ? "imp" : "crew"}`;
  $("elev-status-bar").classList.toggle("hidden", !c.scope.allowLobby);
  syncProgressHud();

  audio.play(isImp ? "sabotage" : "meeting");
  showDramaBanner(
    isImp ? "🔪 당신은 [임포스터]입니다" : "🕵️ 당신은 [크루원]입니다",
    isImp
      ? `방탈출을 저지하라! 암살(K) · 벤트(V) · 사보타지 4종(X: 정전/멜트다운/봉쇄/조작반전)!`
      : `협동 방탈출! ① 퓨즈 2개→배전반(CCTV 가동) ② 분할암호→금고 카드키 ③ 미션 4개 ④ 카드키 탈출!`,
    isImp ? "red" : "cyan",
    3200
  );
}

// =========================================================================
// 5. 3D 머리 위 이름표 투영
// =========================================================================
const labelMap = new Map();
const _camVec = new THREE.Vector3();
function clearAllLabels() { labelMap.forEach((el) => el.remove()); labelMap.clear(); }
function showLabel(key, wx, wy, wz, text, cls = "") {
  const wrap = $("name-labels");
  if (!wrap) return;
  let el = labelMap.get(key);
  if (!el) { el = document.createElement("div"); el.className = "name-tag"; wrap.appendChild(el); labelMap.set(key, el); }
  _camVec.set(wx, wy, wz).applyMatrix4(camera.matrixWorldInverse);
  if (_camVec.z >= -0.15) { el.style.display = "none"; return; }
  const depth = -_camVec.z;
  const th = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  const sx = ((_camVec.x / (depth * th * camera.aspect)) * 0.5 + 0.5) * window.innerWidth;
  const sy = (-(_camVec.y / (depth * th)) * 0.5 + 0.5) * window.innerHeight;
  if (sx < -90 || sx > window.innerWidth + 90 || sy < -40 || sy > window.innerHeight + 40) { el.style.display = "none"; return; }
  el.style.display = "block"; el.style.left = `${sx}px`; el.style.top = `${sy}px`;
  el.className = `name-tag ${cls}`; el.textContent = text;
}
function hideUnusedLabels(activeSet) {
  labelMap.forEach((el, k) => { if (!activeSet.has(k)) el.style.display = "none"; });
}

// =========================================================================
// 6. 싱가포르 RTDB 멀티플레이 (`rooms/paradox_3416/<code>`) + 실시간 공용 엘베
// =========================================================================
const mp = createParadoxMultiplayer({
  onPlayersChanged(playersMap, hostId) {
    renderMultiLobby(playersMap, hostId);
    remotePlayerMeshes.forEach((rec, id) => {
      if (!playersMap.has(id)) { scene.remove(rec.mesh); remotePlayerMeshes.delete(id); }
    });
  },
  onCaseStateChanged(st) {
    if (state.mode !== "multi") return;
    if (st.phase === "LOBBY") {
      state.playing = false; exitCctvMode(); closeAllModals();
      $("result-overlay").classList.add("hidden"); $("lobby-overlay").classList.remove("hidden");
      return;
    }
    if ((st.phase === "PLAY" || st.phase === "MEETING") && st.seed) {
      if (!state.matchData || state.matchData.seed !== st.seed) {
        const myRole = st.impostorId === mp.getMyId() ? "impostor" : "crewmate";
        loadMatchBySeed(st.seed, st.scope || "RANDOM", myRole, Number(st.aiCount || 0));
      }
      state.playing = true;
      $("lobby-overlay").classList.add("hidden"); $("result-overlay").classList.add("hidden");
      syncProgressHud();
      if (st.phase === "MEETING" && st.meeting && !state.meeting.active) {
        openMeetingModal(st.meeting.reason, st.meeting.reporter, st.meeting.bodyObj || null, st.meeting.endsAt);
      } else if (st.phase === "PLAY" && state.meeting.active) {
        if (st.ejectResult && !state.meeting.resolved) { state.meeting.resolved = true; playEjectionSequence(st.ejectResult); }
        else { state.meeting.active = false; closeAllModals(); }
      }
    }
  },
  onElevatorChanged(elevData) { if (state.mode === "multi" && sharedElev) sharedElev.applyRemoteState(elevData); },
  onEscapeShared(esc) {
    if (!esc || !state.matchData) return;
    if (esc.fuseA && !state.escape.fuseA) { state.escape.fuseA = true; audio.play("pickup"); showToast("🔋 동료가 [퓨즈 A] 확보!", 2400); }
    if (esc.fuseB && !state.escape.fuseB) { state.escape.fuseB = true; audio.play("pickup"); showToast("🔋 동료가 [퓨즈 B] 확보!", 2400); }
    if (esc.powerOn && !state.escape.powerOn) {
      state.escape.powerOn = true; audio.play("unlock");
      if (powerPanelMat) { powerPanelMat.color.setHex(0x22c55e); powerPanelMat.emissive.setHex(0x16a34a); }
      showToast("⚡ 주전원 ON! 이제 보안실 6대 CCTV & 금고가 가동됩니다!", 3400);
    }
    if (esc.pin1 && !state.escape.pin1) { state.escape.pin1 = true; audio.play("pickup"); showToast(`🔑 암호 앞 2자리 [${state.matchData.pinA}__] 공유됨!`, 3000); }
    if (esc.pin2 && !state.escape.pin2) { state.escape.pin2 = true; audio.play("pickup"); showToast(`🔑 암호 뒤 2자리 [__${state.matchData.pinB}] 공유됨!`, 3000); }
    if (esc.safeUnlocked && !state.escape.safeUnlocked) {
      state.escape.safeUnlocked = true; if (safeDrawerRef) safeDrawerRef.target = 1;
      audio.play("unlock"); showToast("🔐 대리석 금고 개방! 마스터 카드키를 챙기세요!", 3000);
    }
    if (esc.cardGot && !state.escape.cardGot) { state.escape.cardGot = true; audio.play("unlock"); showToast("💳 마스터 탈출 카드키 확보 완료!", 3000); }
    Object.keys(esc).forEach((k) => {
      if (k.startsWith("task_") && esc[k]) {
        const tid = k.replace("task_", "");
        if (!state.escape.doneTasks[tid]) {
          state.escape.doneTasks[tid] = true;
          const tk = state.matchData.tasks.find((x) => x.id === tid); if (tk) tk.done = true;
        }
      }
    });
    syncProgressHud();
  },
  onBodiesChanged(bodiesMap) {
    if (state.mode !== "multi") return;
    const ks = Object.keys(bodiesMap || {});
    if (ks.length === 0) { clearAllBodies(); return; }
    ks.forEach((k) => addDeadBodyVisual(bodiesMap[k]));
  },
  onSabotageChanged(sab) { if (state.mode === "multi") applySabotageLocal(sab); },
  onMeetingChatAdded(msg) { if (state.mode === "multi") { state.meeting.chat.push(msg); renderMeetingChat(); } },
  onVotesChanged(votesObj) {
    if (state.mode !== "multi") return;
    state.meeting.votes = votesObj || {};
    renderMeetingVoteList();
    if (mp.isHost() && state.meeting.active && !state.meeting.resolved) {
      let aliveUsers = 0;
      mp.getPlayers().forEach((p) => { if (p.alive !== false) aliveUsers++; });
      if (Object.keys(state.meeting.votes).length >= aliveUsers && aliveUsers > 0) resolveMeetingVotes();
    }
  },
  onKilledEvent() {
    if (!state.alive) return;
    state.alive = false; exitCctvMode(); audio.play("kill");
    showDramaBanner("💀 임포스터에게 암살당했습니다!", "이제 유령 상태로 벽을 통과해 남은 방탈출 미션을 지원하세요!", "red", 3000);
    mp.sendMyPos(player.x, player.z, player.yaw, false, state.myColorHex, state.joinedAt, true, false);
    updateGhostUI();
  },
  onPingEvent(ev) { spawnCoopPingLocal(ev.byNick, ev.x, ev.z, ev.floor, ev.label); },
  onOutcomeShared(out) { if (out && state.matchData) showFinalOutcome(out.winTeam, out.reason); },
  onPingMs(ms) { const el = $("hud-ping"); if (el) el.textContent = `${ms}ms`; }
});

sharedElev = createSharedElevatorController({
  getZone6: () => zone6Ref,
  getZone7: () => zone7Ref,
  getNow: () => (state.mode === "multi" ? mp.serverNow() : Date.now()),
  isAuthority: () => (state.mode !== "multi" || mp.isHost()),
  publishState: (st) => { if (state.mode === "multi") mp.setElevatorState(st); },
  onFloorArrivedForRider: (newFloor, nx, nz) => {
    player.x = nx; player.z = nz;
    player.yaw = (player.yaw + Math.PI) % (Math.PI * 2);
    updateZoneVisibility(player.x, player.z);
    audio.play("door");
    showToast(newFloor === 1 ? "🛗 1F 그랜드 로비 도착!" : "🛗 34F 스위트층 도착!", 2400);
  },
  onToast: (m) => showToast(m, 2200),
  audio
});

function renderMultiLobby(playersMap, hostId) {
  const list = $("multi-player-list"); if (!list) return;
  const arr = Array.from(playersMap.values());
  list.innerHTML = arr.map((p) => {
    const isMe = p.id === mp.getMyId();
    return `<div class="mp-chip ${isMe ? "me" : ""}">${p.id === hostId ? "👑 " : ""}${p.nick}${isMe ? " (나)" : ""}</div>`;
  }).join("") || `<div class="mp-empty">대기 중...</div>`;
  const btnNew = $("btn-multi-newcase"), note = $("multi-wait-note");
  if (btnNew) btnNew.classList.toggle("hidden", !mp.isHost());
  if (note) note.textContent = mp.isHost()
    ? `방장 (${arr.length}명) · 시작 시 1명이 비밀 임포스터가 됩니다!`
    : "방장이 시작할 때까지 대기 중...";
}

function updateGhostUI() {
  if (!state.alive) {
    $("hud-role-badge").textContent = "👻 유령 (벽 통과·미션 지원)";
    $("hud-role-badge").className = "role-pill ghost";
    $("impostor-actions").classList.add("hidden");
  }
}

// =========================================================================
// 7. ★ 어몽어스 보안실 6대 라이브 CCTV (전원 ON 시 3416 책상 PC에서 실시간 감시!) ★
// =========================================================================
function enterCctvMode() {
  if (!state.playing || state.activeModal) return;
  if (!state.escape.powerOn) {
    audio.play("wrong");
    return showToast("⚡ 보안실 CCTV는 [1단계 주전원 배전반]을 복구해야 켜집니다!", 2800);
  }
  state.cctv.active = true;
  audio.play("cctv");
  $("cctv-overlay").classList.remove("hidden");
  syncCctvUI();
  showToast("📹 [어몽어스 보안실 CCTV] 6대 라이브 카메라로 임포스터 동선과 벤트를 감시하세요!", 2800);
}

function exitCctvMode() {
  state.cctv.active = false;
  $("cctv-overlay").classList.add("hidden");
  updateZoneVisibility(player.x, player.z);
}

function syncCctvUI() {
  const cam = SECURITY_CAMS[state.cctv.camIdx] || SECURITY_CAMS[0];
  $("cctv-cam-name").textContent = `${cam.id} · ${cam.name}`;
  document.querySelectorAll(".cam-chip").forEach((b, i) => b.classList.toggle("on", i === state.cctv.camIdx));
}

// =========================================================================
// 8. 집결 핑 (`📣 [P]`) · 임포스터 액션 (암살 `K` · 벤트 `V` · 사보타지 4종 `X`) · 신고 `R`
// =========================================================================
function spawnCoopPingLocal(nick, x, z, floor, label) {
  const mesh = createPingBeaconMesh(0x38bdf8);
  mesh.position.set(x, 0, z);
  scene.add(mesh);
  activePings.push({ id: `ping_${Date.now()}_${Math.random()}`, nick, label, x, z, floor, expiresAt: performance.now() + 9000, mesh });
  audio.play("vote");
  showToast(`📣 [${nick}] 여기 모여! (${label})`, 2600);
}

function triggerCoopPing() {
  if (!state.playing || state.activeModal || state.cctv.active) return;
  if (state.pingCd > 0) return showToast(`⏳ 핑 쿨타임 ${Math.ceil(state.pingCd)}초`, 1000);
  state.pingCd = 5.0;
  const fl = player.x > 80 ? 1 : 34;
  const locTxt = fl === 1 ? "1F 그랜드 로비" : (player.x > 8.5 ? "34F 복도/엘베홀" : (player.z < 0 ? "3416 침실/욕실" : "3416 메인룸/현관"));
  const myNick = state.mode === "multi" ? mp.getMyNick() : ($("inp-nick").value || "나");
  if (state.mode === "multi") mp.sendCoopPing(player.x, player.z, fl, locTxt);
  else spawnCoopPingLocal(myNick, player.x, player.z, fl, locTxt);
}

function triggerImpostorKill() {
  if (!state.playing || !state.alive || state.myRole !== "impostor" || state.activeModal || state.cctv.active) return;
  if (state.killCd > 0) return showToast(`⏳ 암살 쿨타임 ${Math.ceil(state.killCd)}초`, 1200);
  const myFl = player.x > 80 ? 1 : 34;

  if (state.mode === "multi") {
    let bestP = null, bestD = 2.55;
    mp.getPlayers().forEach((p, id) => {
      if (id === mp.getMyId() || p.alive === false) return;
      const px = p.curX ?? p.x, pz = p.curZ ?? p.z;
      if ((px > 80 ? 1 : 34) !== myFl) return;
      const d = Math.hypot(px - player.x, pz - player.z);
      if (d < bestD) { bestD = d; bestP = { id, nick: p.nick, x: px, z: pz, colorHex: p.colorHex || 0x38bdf8 }; }
    });
    if (bestP) {
      state.killCd = 16.0; audio.play("kill");
      const bd = { id: `body_${Date.now()}`, victimId: bestP.id, name: bestP.nick, colorHex: bestP.colorHex, x: bestP.x, z: bestP.z, floor: myFl, timeLabel: "방금 전", reported: false };
      mp.addBody(bd); mp.sendKillEvent(bestP.id);
      showToast(`🔪 [${bestP.nick}] 암살 성공! 벤트(V)로 도주하세요!`, 2600);
      setTimeout(checkWinConditions, 400);
      return;
    }
  }

  if (!state.matchData) return;
  let bestNpc = null, bestD = 2.55;
  state.matchData.suspects.forEach((sp) => {
    if (!sp.alive || (sp.pos.floor || 34) !== myFl) return;
    const d = Math.hypot(sp.pos.x - player.x, sp.pos.z - player.z);
    if (d < bestD) { bestD = d; bestNpc = sp; }
  });
  if (!bestNpc) return showToast("🔪 2.5m 안에 암살할 크루원이 없습니다!", 1500);

  bestNpc.alive = false;
  const m = suspectMeshes.get(bestNpc.id); if (m) m.visible = false;
  state.killCd = 15.0; audio.play("kill");
  const bd = { id: `body_${bestNpc.id}_${Date.now()}`, victimId: bestNpc.id, name: bestNpc.name, colorHex: bestNpc.colorHex, x: bestNpc.pos.x, z: bestNpc.pos.z, floor: bestNpc.pos.floor || 34, timeLabel: "방금 전", reported: false };
  addDeadBodyVisual(bd);
  if (state.mode === "multi") mp.addBody(bd);
  showToast(`🔪 [${bestNpc.name}] 암살 완료! 벤트(V)로 빠지세요!`, 2600);
  checkWinConditions();
}

function triggerImpostorVent() {
  if (!state.playing || !state.alive || state.myRole !== "impostor" || state.activeModal || state.cctv.active || !state.matchData) return;
  const myFl = player.x > 80 ? 1 : 34;
  const vents = state.matchData.vents || [];
  let nearIdx = -1, bestD = 2.4;
  vents.forEach((v, idx) => {
    if (v.floor !== myFl) return;
    const d = Math.hypot(v.x - player.x, v.z - player.z);
    if (d < bestD) { bestD = d; nearIdx = idx; }
  });
  if (nearIdx < 0) return showToast("🕳️ 바닥의 붉은 벤트 격자 위에서 누르세요!", 1600);
  const dest = vents[(nearIdx + 1) % vents.length];
  audio.play("vent");
  player.x = dest.x; player.z = dest.z;
  updateZoneVisibility(player.x, player.z);
  showToast(`🕳️ 벤트 워프 → [${dest.label}]`, 2000);
}

function openSabotageModal() {
  if (!state.playing || !state.alive || state.myRole !== "impostor") return;
  if (state.sabotageCd > 0) return showToast(`⏳ 사보타지 쿨타임 ${Math.ceil(state.sabotageCd)}초`, 1300);
  if (state.sabotage) return showToast("⚠️ 이미 사보타지가 진행 중입니다!", 1400);
  exitCctvMode(); closeAllModals(); state.activeModal = "sabotage";
  $("modal-sabotage").classList.remove("hidden");
}

function triggerSabotage(type) {
  closeAllModals();
  state.sabotageCd = 24.0;
  const now = state.mode === "multi" ? mp.serverNow() : Date.now();
  const dur = type === "meltdown" ? 35000 : (type === "doors" ? 10000 : (type === "invert" ? 8000 : 0));
  const sab = { type, endsAt: dur ? now + dur : 0 };
  applySabotageLocal(sab);
  if (state.mode === "multi") mp.setSabotage(sab);
}

function applySabotageLocal(sab) {
  state.sabotage = sab;
  if (!sab) {
    $("sabotage-banner").classList.add("hidden");
    $("app").classList.remove("fx-invert");
    doorsList.forEach(({ obj }) => { if (obj.maxAngle !== undefined) obj.target = obj.maxAngle; });
    return;
  }
  audio.play("sabotage");
  if (sab.type === "lights") showToast("💡 [정전 사보타지!] 현관 배전반(X=6.9, Z=4.5)에서 수리하세요!", 4000);
  else if (sab.type === "meltdown") showToast("☢️ [보안 코어 멜트다운!] 35초 안에 메인룸 ROS2 책상에서 복구하세요!", 4400);
  else if (sab.type === "doors") {
    doorsList.forEach(({ obj }) => { if (obj.maxAngle !== undefined) obj.target = 0; });
    showToast("🚪 [전 구역 문 10초 긴급 봉쇄!]", 3000);
  } else if (sab.type === "invert") {
    showToast("🔀 [패러독스 교란!] 8초간 크루원 전체 상하좌우 조작 반전!", 3400);
  }
}

function repairSabotageComplete() {
  audio.play("unlock");
  applySabotageLocal(null);
  if (state.mode === "multi") mp.setSabotage(null);
  showToast("✅ 사보타지 복구 완료!", 2400);
}

function findReportableBody() {
  if (!state.playing || !state.alive || state.cctv.active) return null;
  const myFl = player.x > 80 ? 1 : 34;
  let best = null, bestD = 2.75;
  state.bodies.forEach((b) => {
    if (b.reported || b.floor !== myFl) return;
    const d = Math.hypot(b.x - player.x, b.z - player.z);
    if (d < bestD) { bestD = d; best = b; }
  });
  return best;
}

function triggerReportBody() {
  if (!state.playing || !state.alive || state.activeModal || state.cctv.active) return;
  const bd = findReportableBody();
  if (!bd) return showToast("📢 근처에 신고할 시체가 없습니다!", 1500);
  bd.reported = true;
  const rep = state.mode === "multi" ? mp.getMyNick() : ($("inp-nick").value || "크루원");
  callMeeting(`💀 시체 발견! (${bd.name})`, rep, bd);
}

function triggerEmergencyButton() {
  if (!state.playing || !state.alive) return;
  if (state.emergenciesLeft <= 0) return showToast("⚠️ 긴급 회의 횟수 소진!", 1600);
  if (state.sabotage && state.sabotage.type === "meltdown") return showToast("☢️ 멜트다운 중엔 회의 불가! 먼저 복구하세요!", 2200);
  state.emergenciesLeft--;
  const rep = state.mode === "multi" ? mp.getMyNick() : ($("inp-nick").value || "크루원");
  callMeeting("🚨 긴급 회의 소집!", rep, null);
}

// =========================================================================
// 9. 어몽어스 긴급 회의 · 토론 · 빠른 발언 칩 · 추방 투표 & 연출!
// =========================================================================
function callMeeting(reason, reporter, bodyObj = null) {
  exitCctvMode();
  const now = state.mode === "multi" ? mp.serverNow() : Date.now();
  const endsAt = now + 45000;
  if (state.mode === "multi") {
    mp.startMeeting({ reason, reporter, bodyObj: bodyObj ? { id: bodyObj.id, name: bodyObj.name, timeLabel: bodyObj.timeLabel } : null, endsAt });
  } else openMeetingModal(reason, reporter, bodyObj, endsAt);
}

function openMeetingModal(reason, reporter, bodyObj, endsAt) {
  exitCctvMode(); closeAllModals();
  state.activeModal = "meeting";
  state.meeting = {
    active: true, reason, reporter, reportedBody: bodyObj,
    endsAt: endsAt || (Date.now() + 45000), myVote: null, votes: {},
    chat: [{ who: "🚨 시스템", text: `${reason} — 소집자: ${reporter}` }],
    resolved: false
  };
  audio.play(bodyObj ? "report" : "meeting");
  showDramaBanner(bodyObj ? "💀 DEAD BODY REPORTED!" : "🚨 EMERGENCY MEETING!", `${reason} · 소집자: ${reporter}`, "red", 1800);

  if (state.mode === "solo" && state.matchData) {
    const aiLines = npcSim.buildAiMeetingStatements(state.matchData, reporter, bodyObj, state.myRole, $("inp-nick").value || "나");
    aiLines.forEach((ln, idx) => {
      setTimeout(() => {
        if (!state.meeting.active) return;
        state.meeting.chat.push(ln); renderMeetingChat(); audio.play("click");
      }, 600 + idx * 700);
    });
  }
  $("meet-title").textContent = reason;
  $("meet-sub").textContent = `소집자: ${reporter} · 토론 후 임포스터를 투표해 추방하세요!`;
  renderMeetingChat();
  renderMeetingVoteList();
  $("modal-meeting").classList.remove("hidden");
}

function renderMeetingChat() {
  const box = $("meet-chat-log"); if (!box) return;
  box.innerHTML = state.meeting.chat.map((m) =>
    `<div class="chat-msg ${m.who === "🚨 시스템" ? "sys" : "sus"}"><b>${m.who}</b><p>${m.text}</p></div>`
  ).join("");
  box.scrollTop = box.scrollHeight;
}

function renderMeetingVoteList() {
  const box = $("meet-vote-list"); if (!box || !state.matchData) return;
  const candidates = [];
  if (state.mode === "multi") {
    mp.getPlayers().forEach((p, id) => {
      candidates.push({ id, name: p.nick, role: id === mp.getMyId() ? "(나)" : "유저", alive: p.alive !== false, badge: "🧑‍🚀" });
    });
    state.matchData.suspects.forEach((s) => candidates.push({ id: s.id, name: s.name, role: `AI · ${s.role}`, alive: s.alive, badge: s.badge }));
  } else {
    candidates.push({ id: "__player__", name: ($("inp-nick").value || "나") + " (나)", role: state.myRole === "impostor" ? "임포스터" : "크루원", alive: state.alive, badge: "🧑‍🚀" });
    state.matchData.suspects.forEach((s) => candidates.push({ id: s.id, name: s.name, role: s.role, alive: s.alive, badge: s.badge }));
  }

  const tally = {};
  Object.values(state.meeting.votes).forEach((t) => { tally[t] = (tally[t] || 0) + 1; });
  const canVote = state.alive && !state.meeting.myVote && !state.meeting.resolved;

  box.innerHTML = candidates.map((c) => {
    const cnt = tally[c.id] || 0;
    const picked = state.meeting.myVote === c.id;
    return `<div class="vote-row ${!c.alive ? "dead" : ""} ${picked ? "picked" : ""}">
      <div><b>${c.badge} ${c.name}</b> <small>${c.alive ? c.role : "💀 사망"}</small></div>
      <div class="vote-r">
        ${cnt > 0 ? `<span class="v-cnt">${"🗳️".repeat(Math.min(cnt, 5))} ${cnt}</span>` : ""}
        ${c.alive && canVote ? `<button class="v-btn" data-vid="${c.id}">투표</button>` : ""}
      </div>
    </div>`;
  }).join("");

  box.querySelectorAll(".v-btn").forEach((b) => { b.onclick = () => submitMyVote(b.dataset.vid); });
  const skipBtn = $("btn-vote-skip");
  if (skipBtn) { skipBtn.disabled = !canVote; skipBtn.textContent = state.meeting.myVote === "SKIP" ? "⏭️ 스킵 완료" : `⏭️ 스킵 (${tally.SKIP || 0})`; }
}

function submitMyVote(targetId) {
  if (!state.alive || state.meeting.myVote || state.meeting.resolved) return;
  state.meeting.myVote = targetId; audio.play("vote");
  if (state.mode === "multi") { mp.castVote(targetId); renderMeetingVoteList(); }
  else {
    const aiVotes = npcSim.computeAiVotes(state.matchData, targetId, state.myRole, "__player__");
    state.meeting.votes = { __player__: targetId, ...aiVotes };
    renderMeetingVoteList();
    setTimeout(() => resolveMeetingVotes(), 850);
  }
}

function resolveMeetingVotes() {
  if (state.meeting.resolved) return;
  state.meeting.resolved = true;
  const counts = {};
  Object.values(state.meeting.votes).forEach((t) => { counts[t] = (counts[t] || 0) + 1; });
  let topId = "SKIP", topCnt = 0, tie = false;
  Object.entries(counts).forEach(([k, v]) => {
    if (v > topCnt) { topCnt = v; topId = k; tie = false; }
    else if (v === topCnt) tie = true;
  });

  let ejectRes = { ejectedId: null, name: "", wasImpostor: false, text: "투표 동률 또는 스킵 — 아무도 추방되지 않았습니다." };
  if (!tie && topId && topId !== "SKIP" && topCnt > 0) {
    if (state.mode === "multi" && mp.getPlayers().has(topId)) {
      const p = mp.getPlayers().get(topId);
      const isImp = topId === mp.getState().impostorId;
      ejectRes = { ejectedId: topId, name: p.nick, wasImpostor: isImp, text: isImp ? `[${p.nick}]은(는) 진짜 임포스터였습니다!` : `[${p.nick}]은(는) 선량한 크루원이었습니다...` };
    } else if (topId === "__player__") {
      const isImp = state.myRole === "impostor";
      ejectRes = { ejectedId: "__player__", name: $("inp-nick").value || "나", wasImpostor: isImp, text: isImp ? "임포스터 정체가 들통나 추방되었습니다!" : "억울하게 추방되었습니다..." };
    } else {
      const sp = state.matchData.suspects.find((s) => s.id === topId);
      if (sp) ejectRes = { ejectedId: sp.id, name: sp.name, wasImpostor: sp.isCulprit, text: sp.isCulprit ? `[${sp.name}]은(는) 진짜 임포스터였습니다!` : `[${sp.name}]은(는) 선량한 크루원이었습니다...` };
    }
  }

  if (state.mode === "multi" && mp.isHost()) {
    mp.clearBodies();
    mp.patchState({ phase: "PLAY", meeting: null, ejectResult: ejectRes });
  } else playEjectionSequence(ejectRes);
}

function playEjectionSequence(res) {
  state.meeting.active = false;
  closeAllModals();
  clearAllBodies();
  if (res.ejectedId) {
    if (res.ejectedId === "__player__" || (state.mode === "multi" && res.ejectedId === mp.getMyId())) {
      state.alive = false; updateGhostUI();
      if (state.mode === "multi") mp.sendMyPos(player.x, player.z, player.yaw, false, state.myColorHex, state.joinedAt, true, false);
    } else if (state.matchData) {
      const sp = state.matchData.suspects.find((s) => s.id === res.ejectedId);
      if (sp) { sp.alive = false; sp.ejected = true; const m = suspectMeshes.get(sp.id); if (m) m.visible = false; }
    }
  }
  audio.play("eject");
  showDramaBanner(res.ejectedId ? `🌌 ${res.name} 추방됨` : "⏭️ 추방 없음", res.text, res.wasImpostor ? "cyan" : "red", 3200);
  player.x = 4.45; player.z = 4.95; updateZoneVisibility(player.x, player.z);
  state.killCd = Math.max(state.killCd, 11.0);
  setTimeout(() => checkWinConditions(res), 2500);
}

function checkWinConditions(lastEject = null) {
  if (!state.playing || !state.matchData) return;
  if (lastEject && lastEject.wasImpostor) {
    const r = `긴급 회의 투표로 임포스터 [${lastEject.name}]을(를) 완벽히 추방했습니다!`;
    if (state.mode === "multi" && mp.isHost()) mp.shareOutcome({ winTeam: "crewmate", reason: r });
    else showFinalOutcome("crewmate", r);
    return;
  }
  if (state.mode === "solo") {
    if (state.myRole === "impostor") {
      if (!state.alive) return showFinalOutcome("crewmate", "회의 투표에서 정체가 들통나 추방되었습니다!");
      if (state.matchData.suspects.filter((s) => s.alive).length <= 1) return showFinalOutcome("impostor", "크루원들을 완벽히 제압하고 호텔을 장악했습니다!");
    } else {
      if (!state.alive) return showFinalOutcome("impostor", `임포스터 [${state.matchData.culprit ? state.matchData.culprit.name : "살인마"}]에게 암살당했습니다...`);
      const aliveInno = state.matchData.suspects.filter((s) => s.alive && !s.isCulprit).length + 1;
      if (aliveInno <= 1) return showFinalOutcome("impostor", "남은 크루원이 임포스터 수와 같아져 호텔이 함락되었습니다!");
    }
  } else if (state.mode === "multi" && mp.isHost()) {
    const impId = mp.getState().impostorId;
    let aliveImp = 0, aliveCrew = 0;
    mp.getPlayers().forEach((p, id) => { if (p.alive === false) return; if (id === impId) aliveImp++; else aliveCrew++; });
    state.matchData.suspects.forEach((s) => { if (s.alive) aliveCrew++; });
    if (impId && aliveImp === 0) mp.shareOutcome({ winTeam: "crewmate", reason: "임포스터를 추방해 크루원이 승리했습니다!" });
    else if (impId && aliveCrew <= aliveImp && mp.getPlayers().size >= 2) mp.shareOutcome({ winTeam: "impostor", reason: "임포스터가 남은 크루원을 제압했습니다!" });
  }
}

// =========================================================================
// 10. 카메라 공간 정중앙 투영 `[E]` 상호작용 (연쇄 4단계 방탈출 + CCTV + 긴급버튼!)
// =========================================================================
function isBlockedBySolidWall(x1, z1, x2, z2) {
  for (let s = 1; s < 6; s++) {
    const t = s / 6;
    const mx = x1 + (x2 - x1) * t, mz = z1 + (z2 - z1) * t;
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (b.disabled || !b.solidWall) continue;
      if (mx > b.minX + 0.04 && mx < b.maxX - 0.04 && mz > b.minZ + 0.04 && mz < b.maxZ - 0.04) return true;
    }
  }
  return false;
}

function findNearestInteractable() {
  if (!state.matchData || !state.playing || state.cctv.active) return null;
  const myFloor = player.x > 80 ? 1 : 34;

  if (state.matchData.scope.allowLobby) {
    if (myFloor === 34 && isInsideCabin34(player.x, player.z)) return { type: "elev_go", id: "1", label: "🛗 1F 로비로 이동" };
    if (myFloor === 1  && isInsideCabin1F(player.x, player.z)) return { type: "elev_go", id: "34", label: "🛗 34F 스위트층으로 이동" };
    if (myFloor === 34 && isNearCall34(player.x, player.z)) return { type: "elev_call", id: "34", label: "🛗 34F 공용 엘베 호출" };
    if (myFloor === 1  && isNearCall1F(player.x, player.z)) return { type: "elev_call", id: "1", label: "🛗 1F 공용 엘베 호출" };
  }

  camera.updateMatrixWorld();
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  const cands = [];
  const addC = (type, id, x, z, fl, label, maxD = 2.85, bonus = 0, targetY = 1.10) => {
    if (fl !== myFloor) return;
    const dx = x - player.x, dz = z - player.z;
    const d = Math.hypot(dx, dz);
    if (d > maxD) return;
    _camVec.set(x, targetY, z).applyMatrix4(camera.matrixWorldInverse);
    if (_camVec.z >= -0.15) return;
    const depth = -_camVec.z;
    const ndcX = _camVec.x / (depth * tanHalf * camera.aspect);
    const ndcY = _camVec.y / (depth * tanHalf);
    if (Math.abs(ndcX) > (d < 1.15 ? 0.74 : 0.50) || Math.abs(ndcY) > 0.78) return;
    if (d > 1.05 && isBlockedBySolidWall(player.x, player.z, x, z)) return;
    cands.push({ type, id, d, score: Math.hypot(ndcX, ndcY * 0.5) * 2.4 + d * 0.35 - bonus, label });
  };

  // 0) 사보타지 수리 최우선!
  if (state.sabotage && state.sabotage.type === "lights") addC("fix_sab", "fix_lights", 6.85, 4.45, 34, "💡 정전 사보타지 배전반 수리!", 2.9, 2.0);
  if (state.sabotage && state.sabotage.type === "meltdown") addC("fix_sab", "fix_meltdown", 2.95, 1.56, 34, "☢️ 멜트다운 보안 코어 복구!", 2.9, 2.0);

  // 1) 방탈출 1단계: 현관 주전원 배전반 (퓨즈 2개 모두 필요!)
  if (!state.escape.powerOn && state.myRole === "crewmate") {
    const fCnt = (state.escape.fuseA ? 1 : 0) + (state.escape.fuseB ? 1 : 0);
    addC("power_panel", "power", 6.85, 4.45, 34,
      fCnt >= 2 ? "⚡ [1단계] 퓨즈 2개 장착 & 주전원 배전반 복구!" : `⚡ [1단계] 주전원 배전반 (퓨즈 ${fCnt}/2 필요)`,
      2.75, 0.55
    );
  }

  // 2) 방탈출 아이템 (퓨즈 A/B, 암호 앞/뒤 2자리, 마스터 카드키)
  if (state.myRole === "crewmate") {
    state.matchData.escapeItems.forEach((it) => {
      if (it.id === "fuse_a" && state.escape.fuseA) return;
      if (it.id === "fuse_b" && state.escape.fuseB) return;
      if (it.id === "pin_part1" && state.escape.pin1) return;
      if (it.id === "pin_part2" && state.escape.pin2) return;
      if (it.id === "master_card" && (!state.escape.safeUnlocked || state.escape.cardGot)) return;
      addC("esc_item", it.id, it.pos.x, it.pos.z, it.pos.floor || 34, `${it.title} 획득`, 2.65, 0.45, it.pos.y || 0.5);
    });
    if (!state.escape.safeUnlocked) {
      const pTxt = `${state.escape.pin1 ? state.matchData.pinA : "__"}${state.escape.pin2 ? state.matchData.pinB : "__"}`;
      addC("safe", "safe", 5.45, 1.75, 34,
        state.escape.powerOn ? `🔐 [2단계] 동쪽 대리석 금고 열기 (현재 암호: ${pTxt})` : "🔐 동쪽 대리석 금고 (먼저 주전원 ON 필요)",
        2.65, 0.35
      );
    }
  }

  // 3) 방탈출 3단계: 크루원 보안 미션 4종
  if (state.myRole === "crewmate") {
    state.matchData.tasks.forEach((tk) => {
      if (!state.escape.doneTasks[tk.id]) addC("task", tk.id, tk.x, tk.z, tk.floor || 34, `🔧 [3단계 미션] ${tk.title}`, 2.65, 0.35);
    });
  }

  // 4) 방탈출 4단계: 최종 탈출 게이트 (카드키 스와이프!)
  if (state.myRole === "crewmate") {
    const ex = state.matchData.scope.exitPos;
    const ready = isEscapeGateReady();
    addC("exit_gate", "exit_gate", ex.x, ex.z, ex.floor,
      ready ? state.matchData.scope.exitLabel : "🔒 최종 탈출 게이트 (전원·카드키·미션4개 필요)",
      2.95, ready ? 1.3 : 0.1
    );
  }

  // 5) 어몽어스 긴급 회의 버튼 + 보안실 6대 라이브 CCTV 단말!
  if (state.alive) addC("emergency", "emergency", 3.04, 1.62, 34, `🚨 긴급 회의 버튼 (남음 ${state.emergenciesLeft}회)`, 2.25, 0.25);
  addC("cctv_pc", "cctv_pc", 2.35, 1.56, 34, state.escape.powerOn ? "📹 [보안실] 6대 라이브 CCTV 감시!" : "📹 보안실 CCTV (주전원 복구 후 가동)", 2.45, 0.2);

  if (!cands.length) return null;
  cands.sort((a, b) => a.score - b.score);
  return cands[0];
}

function triggerNearestInteract() {
  if (state.activeModal || !state.playing || !state.matchData || state.cctv.active) return;
  const hit = findNearestInteractable();
  if (!hit) return showToast("정면에 조작할 장치·아이템·미션이 없습니다.", 1500);

  if (hit.type === "elev_go") return sharedElev.requestFloorInside(Number(hit.id));
  if (hit.type === "elev_call") return sharedElev.requestCallFromHall(Number(hit.id));
  if (hit.type === "emergency") return triggerEmergencyButton();
  if (hit.type === "cctv_pc") return enterCctvMode();

  if (hit.type === "fix_sab") {
    openMinigameModal(hit.id, hit.label, () => { closeAllModals(); repairSabotageComplete(); });
    return;
  }

  if (hit.type === "power_panel") {
    if (!state.escape.fuseA || !state.escape.fuseB) {
      audio.play("wrong");
      const need = [];
      if (!state.escape.fuseA) need.push(`퓨즈 A(${state.matchData.escapeItems[0].loc})`);
      if (!state.escape.fuseB) need.push(`퓨즈 B(${state.matchData.escapeItems[1].loc})`);
      return showToast(`🔋 퓨즈가 부족합니다! 찾을 위치: ${need.join(" · ")}`, 3600);
    }
    openMinigameModal("wires", "⚡ [1단계] 주전원 배전반 복구", () => {
      state.escape.powerOn = true;
      if (powerPanelMat) { powerPanelMat.color.setHex(0x22c55e); powerPanelMat.emissive.setHex(0x16a34a); }
      closeAllModals(); audio.play("unlock");
      if (state.mode === "multi") mp.patchEscape({ powerOn: true });
      syncProgressHud();
      showToast("⚡ [1단계 완료!] 주전원 ON! 이제 보안실 6대 CCTV & 대리석 금고가 열립니다!", 3800);
    });
    return;
  }

  if (hit.type === "esc_item") {
    audio.play(hit.id === "master_card" ? "unlock" : "pickup");
    if (hit.id === "fuse_a") { state.escape.fuseA = true; if (state.mode === "multi") mp.patchEscape({ fuseA: true }); showToast("🔋 퓨즈 A 획득! 2개 모아 현관 배전반에 꽂으세요!", 2800); }
    else if (hit.id === "fuse_b") { state.escape.fuseB = true; if (state.mode === "multi") mp.patchEscape({ fuseB: true }); showToast("🔋 퓨즈 B 획득! 2개 모아 현관 배전반에 꽂으세요!", 2800); }
    else if (hit.id === "pin_part1") { state.escape.pin1 = true; if (state.mode === "multi") mp.patchEscape({ pin1: true }); showToast(`🔑 금고 암호 앞 2자리 [${state.matchData.pinA}__] 확보!`, 3200); }
    else if (hit.id === "pin_part2") { state.escape.pin2 = true; if (state.mode === "multi") mp.patchEscape({ pin2: true }); showToast(`🔑 금고 암호 뒤 2자리 [__${state.matchData.pinB}] 확보!`, 3200); }
    else if (hit.id === "master_card") { state.escape.cardGot = true; if (state.mode === "multi") mp.patchEscape({ cardGot: true }); showToast("💳 [2단계 완료!] 마스터 탈출 카드키 획득!", 3200); }
    syncProgressHud();
    return;
  }

  if (hit.type === "safe") {
    if (!state.escape.powerOn) { audio.play("wrong"); return showToast("⚡ 먼저 퓨즈 2개로 [현관 주전원 배전반]을 켜야 금고 키패드가 작동합니다!", 3200); }
    openKeypadModal();
    return;
  }

  if (hit.type === "task") {
    const tk = state.matchData.tasks.find((x) => x.id === hit.id);
    if (!tk || state.escape.doneTasks[tk.id]) return;
    openMinigameModal(tk.kind, `🔧 ${tk.title}`, () => {
      tk.done = true; state.escape.doneTasks[tk.id] = true;
      closeAllModals();
      if (state.mode === "multi") mp.patchEscape({ [`task_${tk.id}`]: true });
      syncProgressHud();
      if (isEscapeGateReady()) showToast(`🚪 탈출 준비 100%! [${state.matchData.scope.exitLabel}]로 달려가 카드키를 그으세요!`, 4500);
      else showToast(`✅ 미션 [${tk.title}] 완료!`, 2200);
    });
    return;
  }

  if (hit.type === "exit_gate") {
    if (!isEscapeGateReady()) {
      audio.play("wrong");
      const miss = [];
      if (!state.escape.powerOn) miss.push("주전원 ON");
      if (!state.escape.cardGot) miss.push("금고 카드키");
      const leftT = state.matchData.tasks.length - Object.keys(state.escape.doneTasks).length;
      if (leftT > 0) miss.push(`보안 미션 ${leftT}개`);
      return showToast(`🔒 탈출 잠김! 남은 조건: ${miss.join(" · ")}`, 3200);
    }
    // ★ 4단계 최종 어몽어스 카드키 스와이프 미니게임 -> 탈출 대성공! ★
    openMinigameModal("card_swipe", "🚪 최종 탈출 게이트 — 마스터 카드키 스와이프!", () => {
      closeAllModals(); audio.play("unlock");
      const r = `💳 퓨즈·전원·분할암호 금고·미션4개·카드키 스와이프까지 완주해 [${state.matchData.scope.name}] 방탈출에 대성공했습니다!`;
      if (state.mode === "multi") mp.shareOutcome({ winTeam: "crewmate", reason: r });
      else showFinalOutcome("crewmate", r);
    });
  }
}

// =========================================================================
// 11. 모달 UI (방탈출 4단계 체크리스트 · 미니게임 · 금고 키패드 · 결과)
// =========================================================================
function closeAllModals() {
  state.activeModal = null;
  ["modal-checklist", "modal-keypad", "modal-task", "modal-sabotage", "modal-meeting"].forEach((id) => {
    const el = $(id); if (el) el.classList.add("hidden");
  });
}

function openMinigameModal(kind, title, onDone) {
  closeAllModals();
  state.activeModal = "task";
  $("task-modal-title").textContent = title;
  mountParadoxMinigame($("task-modal-body"), kind, title, onDone, (s) => audio.play(s));
  $("modal-task").classList.remove("hidden");
}

function syncProgressHud() {
  if (!state.matchData) return;
  const { done, total, pct } = getEscapeProgress();
  const ready = isEscapeGateReady();
  $("task-bar-fill").style.width = `${pct}%`;
  $("task-bar-text").textContent = ready
    ? `🚪 탈출 준비 완료! 출구로 가서 카드키를 그으세요!`
    : `방탈출 ${pct}% (${done}/${total}) · 퓨즈 ${(state.escape.fuseA ? 1 : 0) + (state.escape.fuseB ? 1 : 0)}/2 · 전원 ${state.escape.powerOn ? "✅" : "❌"} · 카드키 ${state.escape.cardGot ? "✅" : "❌"}`;

  const fl = player.x > 80 ? "1F" : "34F";
  const pinStr = `${state.escape.pin1 ? state.matchData.pinA : "__"}${state.escape.pin2 ? state.matchData.pinB : "__"}`;
  $("hud-progress").textContent = `[${fl}] 암호:${pinStr} · 미션 ${Object.keys(state.escape.doneTasks).length}/${state.matchData.tasks.length}`;

  if (exitBeaconMat) {
    exitBeaconMat.color.setHex(ready ? 0x22c55e : 0xff2436);
    exitBeaconLight.color.setHex(ready ? 0x22c55e : 0xff2436);
  }
}

function openChecklistModal() {
  if (!state.matchData) return;
  closeAllModals();
  state.activeModal = "checklist";
  const c = state.matchData;
  const fA = c.escapeItems[0], fB = c.escapeItems[1], p1 = c.escapeItems[2], p2 = c.escapeItems[3];
  $("cl-title").textContent = `📋 방탈출 4단계 목표 · ${c.scope.name}`;
  $("cl-steps").innerHTML = `
    <div class="nb-task ${state.escape.fuseA && state.escape.fuseB ? "done" : ""}">${state.escape.fuseA && state.escape.fuseB ? "✅" : "🔋"} <b>1-A · 에너지 퓨즈 2개 찾기</b> <small>A:${state.escape.fuseA ? "확보" : fA.loc} / B:${state.escape.fuseB ? "확보" : fB.loc}</small></div>
    <div class="nb-task ${state.escape.powerOn ? "done" : ""}">${state.escape.powerOn ? "✅" : "⚡"} <b>1-B · 현관 주전원 배전반 복구</b> <small>(복구 시 보안실 6대 CCTV + 금고 가동!)</small></div>
    <div class="nb-task ${state.escape.pin1 && state.escape.pin2 ? "done" : ""}">${state.escape.pin1 && state.escape.pin2 ? "✅" : "🔑"} <b>2-A · 분할 금고 암호 조합</b> <small>앞2자리:${state.escape.pin1 ? c.pinA : p1.loc} / 뒤2자리:${state.escape.pin2 ? c.pinB : p2.loc}</small></div>
    <div class="nb-task ${state.escape.cardGot ? "done" : ""}">${state.escape.cardGot ? "✅" : "💳"} <b>2-B · 동쪽 대리석 금고 해제 → 마스터 카드키</b> <small>(3416 메인룸 동쪽)</small></div>
    ${c.tasks.map((t) => `<div class="nb-task ${state.escape.doneTasks[t.id] ? "done" : ""}">${state.escape.doneTasks[t.id] ? "✅" : "🔧"} <b>3단계 미션 · ${t.title}</b> <small>(${t.loc})</small></div>`).join("")}
    <div class="nb-task ${isEscapeGateReady() ? "ready-exit" : ""}">🚪 <b>4단계 · 출구 게이트 카드키 스와이프 탈출!</b> <small>(${c.scope.exitLabel})</small></div>
  `;
  $("modal-checklist").classList.remove("hidden");
}

function openKeypadModal() {
  closeAllModals();
  state.activeModal = "keypad";
  const c = state.matchData;
  const both = state.escape.pin1 && state.escape.pin2;
  const pTxt = `${state.escape.pin1 ? c.pinA : "__"}${state.escape.pin2 ? c.pinB : "__"}`;
  $("kp-hint").textContent = both
    ? `조합 완료된 4자리 금고 암호: [ ${c.safePin} ]`
    : `현재 확보 암호: [ ${pTxt} ] — 남은 조각은 체크리스트([N]) 위치를 확인하세요!`;
  $("kp-input").value = both ? c.safePin : "";
  $("kp-err").textContent = "";
  $("modal-keypad").classList.remove("hidden");
  setTimeout(() => $("kp-input").focus(), 60);
}

function submitKeypad() {
  if (!state.matchData) return;
  if (($("kp-input").value || "").trim() !== state.matchData.safePin) {
    audio.play("wrong"); $("kp-err").textContent = "❌ 암호가 틀립니다! 앞/뒤 2자리 조각을 모두 찾아 조합하세요!"; return;
  }
  audio.play("unlock");
  state.escape.safeUnlocked = true;
  if (safeDrawerRef) safeDrawerRef.target = 1;
  if (state.mode === "multi") mp.patchEscape({ safeUnlocked: true });
  syncProgressHud();
  closeAllModals();
  showToast("🔓 금고 개방! 나타난 [💳 마스터 탈출 카드키]를 [E]로 챙기세요!", 3400);
}

function showFinalOutcome(winTeam, reason) {
  state.playing = false; state.escaped = winTeam === "crewmate";
  exitCctvMode(); closeAllModals();
  if (state.escaped && mainEntryDoorRef) {
    mainEntryDoorRef.target = mainEntryDoorRef.maxAngle;
    if (mainEntryDoorRef.colBox) mainEntryDoorRef.colBox.disabled = true;
  }
  const iWon = winTeam === state.myRole;
  $("res-title").textContent = winTeam === "crewmate"
    ? (iWon ? "🏆 크루원 방탈출 대성공!" : "💀 크루원 탈출 성공 (임포스터 패배)")
    : (iWon ? "🔪 임포스터 완벽 승리!" : "💀 임포스터 승리 — 탈출 저지됨");
  $("res-desc").textContent = reason;
  $("result-overlay").classList.remove("hidden");
}

// =========================================================================
// 12. 입력 컨트롤 (PC 동시 입력 + 모바일 멀티터치 + 감각 교란 반전 + 유령 벽 통과!)
// =========================================================================
function collidesAt(nx, nz, radius = 0.21) {
  if (!state.alive) return false;
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i]; if (b.disabled) continue;
    const cx = Math.max(b.minX, Math.min(nx, b.maxX));
    const cz = Math.max(b.minZ, Math.min(nz, b.maxZ));
    if ((nx - cx) * (nx - cx) + (nz - cz) * (nz - cz) < radius * radius) return true;
  }
  if (state.matchData) {
    const myFl = nx > 80 ? 1 : 34;
    for (const sp of state.matchData.suspects) {
      if (!sp.alive || (sp.pos.floor || 34) !== myFl) continue;
      if (Math.hypot(nx - sp.pos.x, nz - sp.pos.z) < 0.40) return true;
    }
  }
  return false;
}

function bindInstantBtn(el, handler) {
  if (!el) return;
  let lastFire = 0;
  const run = (e) => {
    if (e) { e.stopPropagation(); if (e.type === "pointerdown") e.preventDefault(); }
    const now = performance.now();
    if (now - lastFire < 85) return;
    lastFire = now;
    handler(e);
  };
  el.addEventListener("pointerdown", run, { passive: false });
  el.addEventListener("click", run);
}

const keys = {};
const joy = { x: 0, y: 0 };

window.addEventListener("keydown", (e) => {
  if (e.code === "Escape") {
    if (state.cctv.active) { exitCctvMode(); return; }
    if (state.activeModal && state.activeModal !== "meeting") { closeAllModals(); return; }
  }
  if (document.activeElement && (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "SELECT")) return;
  keys[e.code] = true;
  if (!state.playing || state.activeModal) return;
  if (e.repeat) return;
  if (e.code === "KeyH") { state.cctv.active ? exitCctvMode() : enterCctvMode(); return; }
  if (state.cctv.active) return;
  if (e.code === "KeyE") triggerNearestInteract();
  if (e.code === "KeyR") triggerReportBody();
  if (e.code === "KeyP") triggerCoopPing();
  if (e.code === "KeyK") triggerImpostorKill();
  if (e.code === "KeyV") triggerImpostorVent();
  if (e.code === "KeyX") openSabotageModal();
  if (e.code === "KeyN" || e.code === "Tab") { e.preventDefault(); openChecklistModal(); }
  if (e.code === "KeyC" && state.matchData?.scope.allowLobby) sharedElev.requestForceClose();
});
window.addEventListener("keyup", (e) => { keys[e.code] = false; });

let lookId = null, lastLX = 0, lastLY = 0;
canvas.addEventListener("pointerdown", (e) => {
  if (e.target !== canvas || !state.playing || state.activeModal || state.cctv.active) return;
  audio.startDrone();
  lookId = e.pointerId; lastLX = e.clientX; lastLY = e.clientY;
});
window.addEventListener("pointermove", (e) => {
  if (e.pointerId !== lookId) return;
  const dx = e.clientX - lastLX, dy = e.clientY - lastLY;
  lastLX = e.clientX; lastLY = e.clientY;
  player.yaw -= dx * 0.0046;
  player.pitch = Math.max(-1.10, Math.min(1.10, player.pitch - dy * 0.0042));
});
window.addEventListener("pointerup", (e) => { if (e.pointerId === lookId) lookId = null; });

const joyBase = $("joy-base"), joyKnob = $("joy-knob");
let joyId = null;
if (joyBase && joyKnob) {
  const updJ = (cx, cy) => {
    const r = joyBase.getBoundingClientRect();
    let dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
    const maxR = r.width * 0.36, d = Math.hypot(dx, dy);
    if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    joy.x = dx / maxR; joy.y = dy / maxR;
  };
  joyBase.addEventListener("pointerdown", (e) => { e.stopPropagation(); joyId = e.pointerId; joyBase.setPointerCapture(e.pointerId); updJ(e.clientX, e.clientY); });
  joyBase.addEventListener("pointermove", (e) => { if (e.pointerId === joyId) updJ(e.clientX, e.clientY); });
  const endJ = (e) => { if (e.pointerId === joyId) { joyId = null; joyKnob.style.transform = "translate(0,0)"; joy.x = 0; joy.y = 0; } };
  joyBase.addEventListener("pointerup", endJ);
  joyBase.addEventListener("pointercancel", endJ);
}

function bindUI() {
  $("inp-nick").value = localStorage.getItem("paradox3416_nick") || "";

  const startSolo = (role) => {
    audio.startDrone(); mp.leaveRoom();
    remotePlayerMeshes.forEach((r) => scene.remove(r.mesh)); remotePlayerMeshes.clear();
    state.mode = "solo"; state.playing = true;
    $("lobby-overlay").classList.add("hidden"); $("result-overlay").classList.add("hidden");
    loadMatchBySeed((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0, $("sel-scope").value || "RANDOM", role, 4);
  };
  $("btn-solo-crew").onclick = () => startSolo("crewmate");
  $("btn-solo-imp").onclick = () => startSolo("impostor");

  $("btn-multi-join").onclick = () => {
    audio.startDrone();
    const nick = ($("inp-nick").value || "크루원").trim();
    const code = ($("inp-room").value || "3416").trim();
    localStorage.setItem("paradox3416_nick", nick);
    state.mode = "multi"; state.playing = false; state.joinedAt = Date.now();
    const info = mp.joinRoom(code, nick);
    $("multi-room-code-badge").textContent = `방 코드: ${info.roomCode}`;
    $("multi-lobby-panel").classList.remove("hidden");
    mp.sendMyPos(player.x, player.z, player.yaw, true, state.myColorHex, state.joinedAt, true, false);
    showToast(`🌐 [${info.roomCode}] 패러독스 방탈출×어몽어스 대기실 입장!`, 2400);
  };

  $("btn-multi-newcase").onclick = () => {
    if (!mp.isHost()) return;
    const ids = Array.from(mp.getPlayers().keys());
    const chosenImp = ids.length >= 2 ? ids[Math.floor(Math.random() * ids.length)] : "";
    const aiMode = $("sel-multi-ai").value || "AUTO";
    const aiCnt = aiMode === "AUTO" ? (ids.length >= 4 ? 0 : 2) : Number(aiMode);
    const newSeed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
    const sc = $("sel-scope").value || "RANDOM";
    mp.setElevatorState({ floor: 34, targetFloor: 34, phase: "IDLE", doorOpenUntil: 0, closeStartAt: 0, moveStartAt: 0, pendingFloor: 0, seq: Date.now() % 100000 });
    mp.startNewMatch(newSeed, sc, aiCnt, chosenImp);
  };

  $("btn-multi-leave").onclick = () => { mp.leaveRoom(); state.mode = "none"; state.playing = false; $("multi-lobby-panel").classList.add("hidden"); };

  bindInstantBtn($("btn-act-e"), triggerNearestInteract);
  bindInstantBtn($("btn-report"), triggerReportBody);
  bindInstantBtn($("btn-coop-ping"), triggerCoopPing);
  bindInstantBtn($("btn-open-cl"), openChecklistModal);
  bindInstantBtn($("btn-imp-kill"), triggerImpostorKill);
  bindInstantBtn($("btn-imp-vent"), triggerImpostorVent);
  bindInstantBtn($("btn-imp-sab"), openSabotageModal);
  bindInstantBtn($("btn-elev-go"), () => sharedElev.requestFloorInside(player.x > 80 ? 34 : 1));
  bindInstantBtn($("btn-elev-close"), () => sharedElev.requestForceClose());
  $("btn-open-menu").onclick = () => { if (!state.meeting.active) { exitCctvMode(); closeAllModals(); $("lobby-overlay").classList.remove("hidden"); } };

  // CCTV 6대 카메라 전환 버튼
  const camRow = $("cctv-cam-row");
  if (camRow) {
    camRow.innerHTML = SECURITY_CAMS.map((c, i) => `<button class="cam-chip" data-idx="${i}">${c.id}</button>`).join("");
    camRow.querySelectorAll(".cam-chip").forEach((b) => {
      bindInstantBtn(b, () => { state.cctv.camIdx = Number(b.dataset.idx) || 0; audio.play("cctv"); syncCctvUI(); });
    });
  }
  bindInstantBtn($("btn-cctv-exit"), exitCctvMode);

  // 사보타지 4종 (정전 · 멜트다운 · 문봉쇄 · 패러독스 조작반전!)
  $("btn-sab-lights").onclick = () => triggerSabotage("lights");
  $("btn-sab-meltdown").onclick = () => triggerSabotage("meltdown");
  $("btn-sab-doors").onclick = () => triggerSabotage("doors");
  $("btn-sab-invert").onclick = () => triggerSabotage("invert");

  const sendMeetMsg = (txtOvr = null) => {
    const t = String(txtOvr !== null ? txtOvr : ($("meet-chat-inp").value || "")).trim();
    if (!t || !state.alive) return;
    if (txtOvr === null) $("meet-chat-inp").value = "";
    if (state.mode === "multi") mp.sendMeetingChat(t);
    else { state.meeting.chat.push({ who: `${$("inp-nick").value || "나"} (나)`, text: t }); renderMeetingChat(); }
  };
  $("btn-meet-send").onclick = () => sendMeetMsg(null);
  $("meet-chat-inp").onkeydown = (e) => { if (e.key === "Enter") sendMeetMsg(null); };
  document.querySelectorAll(".m-qchip").forEach((b) => { b.onclick = () => sendMeetMsg(b.dataset.q); });
  $("btn-vote-skip").onclick = () => submitMyVote("SKIP");

  document.querySelectorAll(".btn-close-modal").forEach((b) => { b.onclick = closeAllModals; });
  $("btn-kp-submit").onclick = submitKeypad;
  $("kp-input").onkeydown = (e) => { if (e.key === "Enter") submitKeypad(); };

  const syncT = () => { const tb = $("btn-thermal"); tb.textContent = thermalCoolMode ? "❄️절전" : "⚡60fps"; tb.classList.toggle("cool-on", thermalCoolMode); };
  syncT();
  $("btn-thermal").onclick = () => { thermalCoolMode = !thermalCoolMode; applyRendererThermal(); syncT(); };
  $("btn-mute").onclick = () => { const n = !audio.isMuted(); audio.setMuted(n); $("btn-mute").textContent = n ? "🔇" : "🔊"; };

  $("btn-res-new").onclick = () => {
    $("result-overlay").classList.add("hidden");
    const newSeed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
    const sc = $("sel-scope").value || "RANDOM";
    if (state.mode === "multi" && mp.isHost()) {
      const ids = Array.from(mp.getPlayers().keys());
      const aiMode = $("sel-multi-ai").value || "AUTO";
      const aiCnt = aiMode === "AUTO" ? (ids.length >= 4 ? 0 : 2) : Number(aiMode);
      mp.startNewMatch(newSeed, sc, aiCnt, ids.length >= 2 ? ids[Math.floor(Math.random() * ids.length)] : "");
    } else { state.playing = true; loadMatchBySeed(newSeed, sc, state.myRole, 4); }
  };
  $("btn-res-lobby").onclick = () => {
    $("result-overlay").classList.add("hidden"); $("lobby-overlay").classList.remove("hidden");
    if (state.mode === "multi" && mp.isHost()) mp.resetToLobby();
  };
}

// =========================================================================
// 13. 메인 루프 (연쇄 방탈출 · 보안실 CCTV · 어몽어스 AI · 사보타지 4종 · 36fps 쿨링!)
// =========================================================================
const clock = new THREE.Clock();
let tick = 0;
let lastRenderMs = 0;

function animate() {
  requestAnimationFrame(animate);
  if (!mapReady) return;
  const nowMs = performance.now();
  if (!state.playing && !$("lobby-overlay").classList.contains("hidden")) { clock.getDelta(); return; }
  if (thermalCoolMode && nowMs - lastRenderMs < 27) return;
  lastRenderMs = nowMs;

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  tick++;

  const nowEpoch = state.mode === "multi" ? mp.serverNow() : Date.now();
  state.killCd = Math.max(0, state.killCd - dt);
  state.sabotageCd = Math.max(0, state.sabotageCd - dt);
  state.pingCd = Math.max(0, state.pingCd - dt);
  if (state.myRole === "impostor") {
    $("btn-imp-kill").textContent = state.killCd > 0 ? `🔪 암살 ${Math.ceil(state.killCd)}s` : "🔪 암살 [K]";
    $("btn-imp-sab").textContent = state.sabotageCd > 0 ? `⚡ 사보 ${Math.ceil(state.sabotageCd)}s` : "⚡ 사보타지 [X]";
  }

  // 1) 문 & 금고 서랍 애니메이션
  if (mainEntryDoorRef) {
    const d = mainEntryDoorRef.target - mainEntryDoorRef.angle;
    if (Math.abs(d) > 0.005) { mainEntryDoorRef.angle += d * Math.min(1, dt * 4.5); if (mainEntryDoorRef.pivot) mainEntryDoorRef.pivot.rotation.y = mainEntryDoorRef.angle; }
  }
  doorsList.forEach(({ obj }) => {
    if (obj.maxAngle !== undefined) {
      const d = obj.target - obj.angle;
      if (Math.abs(d) > 0.005) { obj.angle += d * Math.min(1, dt * 5.5); if (obj.pivot) obj.pivot.rotation.y = obj.angle; }
      if (obj.colBox) obj.colBox.disabled = Math.abs(obj.angle) > 0.65;
    }
  });
  if (safeDrawerRef && safeDrawerRef.group) {
    const cur = safeDrawerRef.open || 0, tgt = safeDrawerRef.target || 0;
    if (Math.abs(tgt - cur) > 0.005) {
      safeDrawerRef.open = cur + (tgt - cur) * Math.min(1, dt * 5.0);
      safeDrawerRef.group.position.x = (safeDrawerRef.closedX ?? -0.275) - safeDrawerRef.open * (safeDrawerRef.maxSlide ?? 0.34);
    }
  }

  // 2) 사보타지 4종 타이머
  const sabBanner = $("sabotage-banner");
  const isLightsOut = !!(state.sabotage && state.sabotage.type === "lights");
  const isMeltdown = !!(state.sabotage && state.sabotage.type === "meltdown");
  const isInvertSab = !!(state.sabotage && state.sabotage.type === "invert" && state.myRole === "crewmate" && state.alive);
  $("app").classList.toggle("fx-invert", isInvertSab);

  if (state.sabotage) {
    if ((state.sabotage.type === "doors" || state.sabotage.type === "invert") && nowEpoch >= state.sabotage.endsAt) {
      applySabotageLocal(null);
    } else if (isMeltdown) {
      const leftS = Math.max(0, Math.ceil((state.sabotage.endsAt - nowEpoch) / 1000));
      sabBanner.classList.remove("hidden");
      sabBanner.textContent = `☢️ 코어 멜트다운까지 ${leftS}초! (메인룸 ROS2 책상에서 복구!)`;
      if (leftS <= 0 && (state.mode === "solo" || mp.isHost())) {
        const r = "☢️ 보안 코어 멜트다운 폭발! 임포스터의 사보타지 승리!";
        applySabotageLocal(null);
        if (state.mode === "multi") mp.shareOutcome({ winTeam: "impostor", reason: r });
        else showFinalOutcome("impostor", r);
      }
    } else if (isLightsOut) {
      sabBanner.classList.remove("hidden");
      sabBanner.textContent = "💡 정전 사보타지! 현관 배전반(X=6.9, Z=4.5)에서 복구하세요!";
    } else if (state.sabotage.type === "invert") {
      const leftI = Math.max(0, Math.ceil((state.sabotage.endsAt - nowEpoch) / 1000));
      sabBanner.classList.remove("hidden");
      sabBanner.textContent = `🔀 패러독스 조작 반전 교란 중! (${leftI}초)`;
    }
  } else sabBanner.classList.add("hidden");

  if (state.meeting.active && !state.meeting.resolved) {
    const leftM = Math.max(0, Math.ceil((state.meeting.endsAt - nowEpoch) / 1000));
    $("meet-timer").textContent = `⏱️ ${leftM}s`;
    if (leftM <= 0 && (state.mode === "solo" || mp.isHost())) resolveMeetingVotes();
  }

  // 3) FULL_HOTEL 실시간 공용 엘리베이터
  const playerOn1F = player.x > 80.0;
  if (state.matchData && state.matchData.scope.allowLobby) {
    const elevInfo = sharedElev.update(dt, player.x, player.z, playerOn1F);
    const st = elevInfo.state;
    $("elev-status-text").textContent = st.phase === "MOVING"
      ? `🛗 공용 엘베 ${elevInfo.dirArrow}${elevInfo.dispFloor}F`
      : (st.phase === "DOOR_OPEN" ? `🛗 공용 엘베 ${st.floor}F 열림` : `🛗 공용 엘베 ${st.floor}F`);
    $("elev-cabin-controls").classList.toggle("hidden", !elevInfo.inCabin || state.cctv.active);
    if (elevInfo.inCabin) $("btn-elev-go").textContent = playerOn1F ? "▲ 34F" : "▼ 1F";
  }

  // 4) 플레이어 이동 (조작 반전 사보타지 반영!)
  if (state.playing && !state.activeModal && !state.cctv.active) {
    let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    let r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    if (Math.hypot(joy.x, joy.y) > 0.08) { r = joy.x; f = -joy.y; }
    if (isInvertSab) { f = -f; r = -r; }
    const mag = Math.hypot(f, r);
    if (mag > 0.05) {
      f /= Math.max(1, mag); r /= Math.max(1, mag);
      const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
      const spd = state.alive ? MOVE_SPEED : MOVE_SPEED * 1.35;
      const nx = player.x + (-sin * f + cos * r) * spd * dt;
      const nz = player.z + (-cos * f - sin * r) * spd * dt;
      if (!collidesAt(nx, player.z)) player.x = nx;
      if (!collidesAt(player.x, nz)) player.z = nz;
      player.bob += dt * 8.5;
    }
  }

  // 5) 카메라 (라이브 보안실 CCTV vs 1인칭 시점!)
  let camOn1F = playerOn1F;
  if (state.cctv.active) {
    const cam = SECURITY_CAMS[state.cctv.camIdx] || SECURITY_CAMS[0];
    camOn1F = cam.floor === 1;
    updateZoneVisibility(cam.x, cam.z);
    camera.position.set(cam.x, cam.y, cam.z);
    camera.rotation.set(cam.pitch, cam.yaw + Math.sin(elapsed * 0.42) * 0.28, 0, "YXZ");
    myBodyMesh.position.set(player.x, 0, player.z);
    myBodyMesh.rotation.y = player.yaw;
    myBodyMesh.visible = playerOn1F === camOn1F;
  } else {
    myBodyMesh.visible = false;
    camera.position.set(player.x, 1.58 + Math.sin(player.bob) * 0.015, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0, "YXZ");
    if (tick % 4 === 0) updateZoneVisibility(player.x, player.z);
  }

  // 6) 조명
  const crewBlinded = isLightsOut && state.myRole === "crewmate" && state.alive && !state.cctv.active;
  if (crewBlinded) {
    hemi.intensity = 0.09; fillDir.intensity = 0.05; flashLight.intensity = 1.65; flashLight.distance = 6.5; scene.fog.density = 0.145;
  } else {
    hemi.intensity = state.cctv.active ? 1.45 : (state.myRole === "impostor" ? 1.38 : 1.26);
    fillDir.intensity = 0.52;
    flashLight.intensity = state.myRole === "impostor" ? 6.8 : 5.2;
    flashLight.distance = state.myRole === "impostor" ? 32.0 : 24.0;
    scene.fog.density = state.cctv.active ? 0.010 : 0.014;
  }
  flashLight.position.copy(camera.position);
  const lookDir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
  flashTarget.position.copy(camera.position).addScaledVector(lookDir, 6.0);

  if (exitBeaconMesh && state.matchData) {
    const exSame = (state.matchData.scope.exitPos.floor === 1) === camOn1F;
    exitBeaconMesh.visible = exSame;
    exitBeaconLight.intensity = (!exSame || state.escaped) ? 0.0 : (isMeltdown ? 2.8 : 1.3 + Math.sin(elapsed * 4.5) * 0.4);
  }
  if (camOn1F && zone7Ref && zone7Ref.revWings && Array.isArray(zone7Ref.revWings)) {
    zone7Ref.revWings.forEach((rw) => { rw.rotation.y += dt * 0.25; });
  }
  if (rby1HeadRef && state.playing && !camOn1F) {
    const lookA = Math.atan2(player.x - 3.26, player.z - 4.62);
    rby1HeadRef.rotation.y += (Math.max(-1.2, Math.min(1.2, (lookA + Math.PI * 0.68) * 0.45)) - rby1HeadRef.rotation.y) * Math.min(1, dt * 1.1);
    if (rby1LedMatRef && rby1LedMatRef.emissive) {
      rby1LedMatRef.emissive.setHex(isMeltdown ? 0xff1122 : 0x0ea5e9);
      rby1LedMatRef.emissiveIntensity = isMeltdown ? 2.4 : 0.45;
    }
  }

  // 7) 살아 움직이는 AI 크루원 & AI 임포스터 시뮬레이션
  if (state.playing && state.matchData && state.matchData.suspects.length > 0 && !state.meeting.active) {
    npcSim.update({
      dt, elapsed, caseData: state.matchData, suspectMeshes,
      playerPos: { x: camOn1F ? 120 : player.x, z: player.z }, // 층 가시성은 카메라 층 기준!
      playerRole: state.myRole, playerAlive: state.alive,
      bodies: state.bodies, sabotage: state.sabotage,
      callbacks: {
        onAiTaskTick: () => {},
        onAiSabotage: (sabType) => { if (state.mode === "solo") triggerSabotage(sabType); },
        onAiKillNpc: (killer, victim, vx, vz, vfl) => {
          victim.alive = false;
          const vm = suspectMeshes.get(victim.id); if (vm) vm.visible = false;
          const bd = { id: `body_${victim.id}_${Date.now()}`, victimId: victim.id, name: victim.name, colorHex: victim.colorHex, x: vx, z: vz, floor: vfl, timeLabel: "방금 전", reported: false };
          addDeadBodyVisual(bd);
          audio.play("vent");
          showToast("👁️ ...어딘가에서 비명과 벤트 닫히는 소리가 들렸다!", 3200);
          checkWinConditions();
        },
        onAiKillPlayer: (killer) => {
          state.alive = false; exitCctvMode(); audio.play("kill");
          showFinalOutcome("impostor", `💀 임포스터 [${killer.name}]에게 암살당했습니다!`);
        },
        onAiReportBody: (reporter, bd) => {
          callMeeting(`💀 [${reporter.name}]이(가) ${bd.name}의 시체를 발견!`, reporter.name, bd);
        }
      }
    });
  }

  // 8) 3D 마커 · 집결 핑 · 이름표 · `[E]` 프롬프트 업데이트
  const activeLabels = new Set();
  const flNum = camOn1F ? 1 : 34;

  for (let i = activePings.length - 1; i >= 0; i--) {
    const pg = activePings[i];
    if (nowMs >= pg.expiresAt) { scene.remove(pg.mesh); activePings.splice(i, 1); continue; }
    const sameFl = pg.floor === flNum; pg.mesh.visible = sameFl;
    if (sameFl) {
      pg.mesh.userData.ring.scale.setScalar(1 + Math.sin(elapsed * 6) * 0.14);
      showLabel(pg.id, pg.x, 1.95, pg.z, `📣 ${pg.nick}: 여기 모여!`, "ping");
      activeLabels.add(pg.id);
    }
  }

  if (state.matchData && state.playing) {
    if (!state.escape.powerOn && flNum === 34 && state.myRole === "crewmate" && Math.hypot(6.85 - camera.position.x, 4.45 - camera.position.z) < 12) {
      showLabel("lbl_pwr", 6.85, 1.72, 4.45, `⚡ 주전원 배전반 (퓨즈 ${(state.escape.fuseA ? 1 : 0) + (state.escape.fuseB ? 1 : 0)}/2)`, "task");
      activeLabels.add("lbl_pwr");
    }
    if (state.escape.powerOn && flNum === 34 && !state.cctv.active && Math.hypot(2.35 - camera.position.x, 1.56 - camera.position.z) < 8) {
      showLabel("lbl_cctv", 2.35, 1.52, 1.56, "📹 보안실 6대 CCTV [E/H]", "task");
      activeLabels.add("lbl_cctv");
    }
    const ex = state.matchData.scope.exitPos;
    if (ex.floor === flNum && Math.hypot(ex.x - camera.position.x, ex.z - camera.position.z) < 16) {
      showLabel("lbl_exit", ex.x, 1.85, ex.z, isEscapeGateReady() ? "🚪 카드키 탈출 게이트! [E]" : "🔒 최종 탈출 게이트 (잠김)", isEscapeGateReady() ? "exit-ok" : "hot");
      activeLabels.add("lbl_exit");
    }

    state.matchData.escapeItems.forEach((it) => {
      const m = itemMeshes.get(it.id); if (!m) return;
      const got = (it.id === "fuse_a" && state.escape.fuseA) || (it.id === "fuse_b" && state.escape.fuseB) ||
        (it.id === "pin_part1" && state.escape.pin1) || (it.id === "pin_part2" && state.escape.pin2) ||
        (it.id === "master_card" && state.escape.cardGot);
      const showI = state.myRole === "crewmate" && !got && (!it.lockedBySafe || state.escape.safeUnlocked) && ((it.pos.floor || 34) === flNum);
      m.visible = showI;
      if (showI) {
        m.userData.diamond.rotation.y = elapsed * 2.4;
        if (Math.hypot(it.pos.x - camera.position.x, it.pos.z - camera.position.z) < 11) {
          showLabel(it.id, it.pos.x, (it.pos.y || 0.2) + 0.68, it.pos.z, it.shortTitle ? `🔑 ${it.shortTitle}` : it.title, "task");
          activeLabels.add(it.id);
        }
      }
    });

    state.matchData.tasks.forEach((tk) => {
      const m = taskMeshes.get(tk.id); if (!m) return;
      const showT = state.myRole === "crewmate" && !state.escape.doneTasks[tk.id] && ((tk.floor || 34) === flNum);
      m.visible = showT;
      if (showT) {
        m.userData.cube.rotation.y = elapsed * 2.2;
        if (Math.hypot(tk.x - camera.position.x, tk.z - camera.position.z) < 11) {
          showLabel(tk.id, tk.x, tk.y + 0.55, tk.z, `🔧 ${tk.title}`, "task");
          activeLabels.add(tk.id);
        }
      }
    });

    state.matchData.vents.forEach((vt) => { const m = ventMeshes.get(vt.id); if (m) m.visible = (vt.floor || 34) === flNum; });

    state.bodies.forEach((bd) => {
      const m = bodyMeshes.get(bd.id); if (!m) return;
      const sameFl = (bd.floor || 34) === flNum; m.visible = sameFl;
      if (sameFl) {
        m.userData.ring.scale.setScalar(1 + Math.sin(elapsed * 5) * 0.08);
        if (Math.hypot(bd.x - camera.position.x, bd.z - camera.position.z) < 16) { showLabel(bd.id, bd.x, 0.72, bd.z, `💀 ${bd.name} 시체 [R 신고]`, "hot"); activeLabels.add(bd.id); }
      }
    });

    state.matchData.suspects.forEach((sp) => {
      const m = suspectMeshes.get(sp.id); if (!m || !m.visible || !sp.alive) return;
      if (Math.hypot(sp.pos.x - camera.position.x, sp.pos.z - camera.position.z) < (crewBlinded ? 5.5 : 24)) {
        showLabel(sp.id, sp.pos.x, 1.82, sp.pos.z, `${sp.badge} ${sp.name}`, "");
        activeLabels.add(sp.id);
      }
    });

    if (tick % 3 === 0) {
      syncProgressHud();
      const repBody = findReportableBody();
      const repBtn = $("btn-report");
      if (repBtn) { repBtn.classList.toggle("ready", !!repBody); repBtn.textContent = repBody ? "📢 시체 신고! [R]" : "📢 신고 [R]"; }
      const near = findNearestInteractable();
      const prEl = $("interact-prompt");
      if (prEl) { prEl.classList.toggle("hidden", !near || !!state.activeModal || state.cctv.active); if (near) prEl.textContent = `[E] ${near.label}`; }
    }
  }

  // 9) 멀티플레이 동료/유령 아바타 동기화
  if (state.mode === "multi" && state.playing) {
    mp.sendMyPos(player.x, player.z, player.yaw, state.alive, state.myColorHex, state.joinedAt, false, state.cctv.active);
    const alpha = 1 - Math.exp(-14 * dt);
    mp.getPlayers().forEach((p, id) => {
      if (id === mp.getMyId()) return;
      const isGhost = p.alive === false;
      let rec = remotePlayerMeshes.get(id);
      if (!rec || rec.isGhost !== isGhost) {
        if (rec) scene.remove(rec.mesh);
        const mesh = createPlayerAvatar(p.colorHex || 0x38bdf8, isGhost);
        scene.add(mesh); rec = { mesh, isGhost }; remotePlayerMeshes.set(id, rec);
      }
      const tx = p.x || 3.2, tz = p.z || 4.8;
      if (Math.abs(tx - (p.curX ?? tx)) > 20) { p.curX = tx; p.curZ = tz; }
      else { p.curX = (p.curX ?? tx) + (tx - (p.curX ?? tx)) * alpha; p.curZ = (p.curZ ?? tz) + (tz - (p.curZ ?? tz)) * alpha; }
      const sameFl = (p.curX > 80) === camOn1F;
      const vis = sameFl && (!isGhost || !state.alive);
      rec.mesh.visible = vis;
      if (vis) {
        rec.mesh.position.set(p.curX, isGhost ? 0.25 : 0, p.curZ);
        rec.mesh.rotation.y = p.yaw || 0;
        if (Math.hypot(p.curX - camera.position.x, p.curZ - camera.position.z) < (crewBlinded ? 5.5 : 28)) {
          showLabel(`mp_${id}`, p.curX, 1.84, p.curZ, `${isGhost ? "👻" : "🧑‍🚀"} ${p.nick}${p.inCctv ? " 📹감시중" : ""}`, "coop");
          activeLabels.add(`mp_${id}`);
        }
      }
    });
  }
  hideUnusedLabels(activeLabels);

  renderer.render(scene, camera);
}

window.__PARADOX_BOOT_OK__ = true;
try {
  setLoad(3, "패러독스 3416 (임포스터 방탈출) 초기화 중...");
  bindUI();
  animate();
  loadHotelMap().catch((err) => {
    console.error("[PARADOX BOOT ERROR]", err);
    setLoad(100, `❌ 로딩 오류: ${err && err.message ? err.message : err}`);
  });
} catch (initErr) {
  console.error("[PARADOX INIT ERROR]", initErr);
  setLoad(100, `❌ 초기화 오류: ${initErr && initErr.message ? initErr.message : initErr}`);
}
