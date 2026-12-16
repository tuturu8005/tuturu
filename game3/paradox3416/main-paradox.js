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

import { createParadoxAudio } from "./paradox-audio.js?v=2";
import {
  LOOP_DURATION_SEC,
  MAX_LOOPS,
  createParadoxAvatar,
  animateParadoxAvatar,
  createTimeLoopManager
} from "./paradox-timeloop.js?v=2";
import { HUD_PIECES, createHudSlabMesh, createHudMetaManager } from "./paradox-hud-meta.js?v=2";
import { CCTV_CAMS, createSentinelRby1 } from "./paradox-cctv.js?v=2";
import { createParadoxMultiplayer } from "./paradox-multiplayer.js?v=2";
import { createSoloParadoxRival } from "./paradox-ai.js?v=2";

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

const MOVE_SPEED = 3.25;
const GRAVITY    = -14.8;
const JUMP_VEL   = 5.75;

// =========================================================================
// 1. 렌더러 (모바일 발열 절전 36fps/0.82x 기본) · 씬 · 카메라 · 들고 있는 HUD 뷰모델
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
renderer.toneMappingExposure = 1.16;
renderer.shadowMap.enabled = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x131724);
scene.fog = new THREE.FogExp2(0x141826, 0.015);

const camera = new THREE.PerspectiveCamera(
  computeResponsiveFov(window.innerWidth / window.innerHeight, false),
  window.innerWidth / window.innerHeight,
  0.10,
  isMobile ? 40 : 56
);
camera.rotation.order = "YXZ";
scene.add(camera);

// 손에 뜯어 들고 있는 3D HUD 뷰모델 (카메라 우하단 부착!)
const heldHudGroup = new THREE.Group();
heldHudGroup.position.set(0.32, -0.24, -0.62);
heldHudGroup.rotation.set(0.08, -0.26, 0.06);
camera.add(heldHudGroup);
let heldHudMeshObj = null;

window.addEventListener("resize", () => {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.fov = computeResponsiveFov(aspect, false);
  camera.updateProjectionMatrix();
  applyRendererThermal();
});

const hemi = new THREE.HemisphereLight(0xf2f7ff, 0x7c8aa4, 1.28);
scene.add(hemi);
const fillDir = new THREE.DirectionalLight(0xfff8ee, 0.50);
fillDir.position.set(12, 24, 10);
scene.add(fillDir);

const flashLight = new THREE.SpotLight(0xe0f2fe, 4.2, 26.0, Math.PI * 0.38, 0.48, 1.15);
const flashTarget = new THREE.Object3D();
scene.add(flashLight, flashTarget);
flashLight.target = flashTarget;

const selfGlow = new THREE.PointLight(0x38bdf8, 1.1, 9.0, 1.4);
scene.add(selfGlow);

// =========================================================================
// 2. 토스트 · 플래시 · 로딩 UI
// =========================================================================
let toastT = null;
function showToast(msg, ms = 2600) {
  const el = $("paradox-toast");
  if (!el || !msg) return;
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.add("hidden"), ms);
}

function triggerGlitchFlash(cls = "rewind") {
  const el = $("glitch-flash");
  if (!el) return;
  el.classList.remove("rewind", "hit", "blackout");
  void el.offsetWidth;
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 580);
}

let rewBannerT = null;
function showRewindBanner(title, sub, ms = 1750) {
  const el = $("rewind-banner");
  if (!el) return;
  $("rew-title").textContent = title;
  $("rew-sub").textContent = sub;
  el.classList.remove("hidden");
  clearTimeout(rewBannerT);
  rewBannerT = setTimeout(() => el.classList.add("hidden"), ms);
}

function setLoad(pct, msg) {
  const b = $("load-bar"), s = $("load-sub");
  if (b) b.style.width = `${Math.round(pct)}%`;
  if (s && msg) s.textContent = `[${Math.round(pct)}%] ${msg}`;
}

// =========================================================================
// 3. 3416호(34F + 1F) 맵 재활용 + 패러독스 코어(공중 코어 포함 -> HUD 발판 밟고 획득!)
// =========================================================================
const colliders = [];
const doorsList = [];
let mapReady = false;
let zone6Ref = null;
let zone7Ref = null;
let zoneGroups = {};

const CORE_SPOTS = [
  { x: 2.95, y: 0.95, z: 4.80 },  // 메인룸 중앙
  { x: 3.04, y: 1.85, z: 1.56 },  // 메인룸 흰 책상 위 공중 (HUD 발판 or 책상 점프!)
  { x: 5.75, y: 1.55, z: 1.75 },  // 동쪽 검은 대리석 수납장 위!
  { x: 2.85, y: 1.25, z: -2.65 }, // 침실 킹 베드 위
  { x: 6.95, y: 1.15, z: -1.65 }, // 메인 욕실
  { x: 9.48, y: 1.25, z: 5.20 },  // 3416 앞 복도
  { x: 9.48, y: 1.90, z: 14.20 }, // 34F 복도 공중 (HUD 발판 밟고 점프!)
  { x: 14.4, y: 1.25, z: 19.60 }, // 34F 엘리베이터 홀
  { x: 115.6, y: 1.35, z: 0.40 }, // 1F 엘리베이터 홀
  { x: 132.4, y: 1.55, z: 2.20 }  // 1F 그랜드 로비 중앙
];

const paradoxCores = [];
function buildParadoxCores() {
  const coreGeom = new THREE.OctahedronGeometry(0.26, 0);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.05, roughness: 0.12, metalness: 0.60
  });
  const beamGeom = new THREE.CylinderGeometry(0.05, 0.14, 2.3, 10, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false
  });
  const ringGeom = new THREE.RingGeometry(0.26, 0.34, 20);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.72, side: THREE.DoubleSide });

  CORE_SPOTS.forEach((sp, i) => {
    const g = new THREE.Group();
    g.position.set(sp.x, sp.y, sp.z);
    const orb = new THREE.Mesh(coreGeom, coreMat);
    g.add(orb);
    const beam = new THREE.Mesh(beamGeom, beamMat);
    beam.position.y = 0.25;
    g.add(beam);
    const floorRing = new THREE.Mesh(ringGeom, ringMat);
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = -sp.y + 0.03;
    g.add(floorRing);
    scene.add(g);
    paradoxCores.push({ id: i, x: sp.x, y: sp.y, z: sp.z, floor: sp.x > 80 ? 1 : 34, taken: false, mesh: g, orb });
  });
}

function resetParadoxCores() {
  paradoxCores.forEach((c) => { c.taken = false; c.mesh.visible = true; });
}

function applyCyberMoodPass(rootGroup) {
  if (!rootGroup) return;
  rootGroup.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (!m) return;
      if (m.emissive && m.emissiveIntensity > 0.25) {
        const hex = m.emissive.getHex();
        if (hex !== 0x4de6ff && hex !== 0x38bdf8 && hex !== 0xdc2626) {
          m.emissiveIntensity = Math.min(m.emissiveIntensity * 0.72, 0.95);
        }
      }
    });
  });
}

function updateFloorVisibility(refX, refZ = 4.95) {
  const on1F = refX > 80.0;
  const inBath = !on1F && refX > 5.55 && refX < 8.40 && refZ < 3.10;
  const deepCorr = !on1F && (refX > 10.6 || refZ < -6.2 || refZ > 9.4);
  const farDoor = !on1F && (refX > 11.4 || refZ < -8.0 || refZ > 11.5);
  const canSeeCorr = !on1F && ((refX >= 6.4 && refZ >= 3.2) || refX >= 8.2);

  if (zoneGroups.shell) zoneGroups.shell.visible = !on1F && !farDoor;
  if (zoneGroups.core) zoneGroups.core.visible = !on1F && !deepCorr && !inBath;
  if (zoneGroups.lab) zoneGroups.lab.visible = !on1F && !deepCorr && !inBath;
  if (zoneGroups.clutter) zoneGroups.clutter.visible = !on1F && !deepCorr && !inBath;
  if (zoneGroups.zone2) zoneGroups.zone2.visible = !on1F && !deepCorr;
  if (zoneGroups.zone34) zoneGroups.zone34.visible = !on1F && !farDoor && !inBath;
  if (zoneGroups.zone5) zoneGroups.zone5.visible = !on1F && !deepCorr;
  if (zoneGroups.zone6) zoneGroups.zone6.visible = canSeeCorr;
  if (zoneGroups.zone7) zoneGroups.zone7.visible = on1F;
}

async function loadParadoxMap() {
  const noopReg = () => {};
  const tagClimbable = (s0, s1, fn) => {
    for (let i = s0; i < s1; i++) {
      const b = colliders[i];
      if (!b) continue;
      const h = fn(b);
      if (h && h > 0.1 && h < 2.2) { b.maxY = h; b.climbable = true; }
    }
  };

  setLoad(6, "3416호 핵심 텍스처 로딩 중...");
  await yieldUI();
  if (!isMobile) { try { scene.environment = buildIndoorEnvMap(renderer); } catch (_) {} }
  const tex = await loadCoreTexturesAsync(renderer, (r) => setLoad(8 + r * 22, "핵심 텍스처 디코딩 중..."));

  setLoad(32, "ZONE 1 메인룸 구축 중...");
  await yieldUI();
  const shell = buildRoomShell(scene, tex, noopReg, colliders);
  // 동쪽 대리석 4열 수납장 앞 통짜 벽 분할 -> 밟고 점프 가능!
  for (let i = colliders.length - 1; i >= 0; i--) {
    const b = colliders[i];
    if (b.minX > 5.2 && b.maxX > 6.0 && b.minZ < 0.0 && b.maxZ > 4.2 && b.maxZ < 4.6) {
      colliders.splice(i, 1);
      colliders.push(
        { minX: 5.42, maxX: 6.18, minZ: -0.20, maxZ: 0.50, solidWall: true },
        { minX: 5.42, maxX: 6.18, minZ: 3.00,  maxZ: 4.38, solidWall: true },
        { minX: 6.10, maxX: 6.26, minZ: 0.45,  maxZ: 3.05, solidWall: true },
        { minX: 5.50, maxX: 6.10, minZ: 0.52,  maxZ: 2.98, maxY: 0.88, climbable: true }
      );
      break;
    }
  }

  const c0 = colliders.length;
  const core = buildCoreFurniture(scene, tex, noopReg, colliders);
  tagClimbable(c0, colliders.length, (b) => {
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    if (cz > 7.2 && cx > 1.4) return 0.50;
    if (cx < 1.15 && cz > 4.6) return 0.50;
    if (cz > 0.9 && cz < 2.2 && cx > 1.7) return 0.93;
    if (cx < 1.35 && cz > 2.8 && cz < 4.6) return 0.76;
    return 0.50;
  });

  const cP0 = colliders.length;
  const props = buildPropsLayers(scene, tex, noopReg, colliders, {});
  props.labGroup.children.forEach((ch) => {
    if (Math.abs(ch.position.x - 3.26) < 0.2 && Math.abs(ch.position.z - 4.62) < 0.2) ch.visible = false;
  });
  for (let i = colliders.length - 1; i >= cP0; i--) {
    const b = colliders[i];
    if (b.minX > 2.7 && b.maxX < 3.9 && b.minZ > 4.0 && b.maxZ < 5.3) colliders.splice(i, 1);
    else { b.maxY = 1.32; b.climbable = true; }
  }
  [shell.shellGroup, core.coreGroup, props.labGroup, props.clutterGroup].forEach(applyCyberMoodPass);

  setLoad(48, "확장 텍스처(34F 복도 + 1F 로비) 디코딩 중...");
  await yieldUI();
  await loadExtraTexturesAsync(renderer, tex, (r) => setLoad(48 + r * 18, "확장 텍스처 디코딩 중..."));

  setLoad(68, "침실 · 현관 · 욕실 구축 중...");
  await yieldUI();
  const cZ2 = colliders.length;
  const zone2 = buildZone2Bedroom(scene, tex, shell, noopReg, colliders, {});
  tagClimbable(cZ2, colliders.length, (b) => {
    if (b.minX < 0.05 || b.maxX > 5.42 || b.minZ < -4.55) return 0;
    return (b.maxX - b.minX) > 1.8 ? 0.58 : 0.50;
  });
  const zone34 = buildZone34FoyerGuest(scene, tex, shell, noopReg, colliders, {});
  const zone5 = buildZone5Bathroom(scene, tex, shell, noopReg, colliders);
  [zone2.bedGroup, zone34.z34Group, zone5.bathGroup].forEach(applyCyberMoodPass);

  setLoad(80, "34층 복도 & 엘리베이터 홀 구축 중...");
  await yieldUI();
  zone6Ref = buildZone6Corridor(scene, tex, shell, noopReg, colliders, {});
  // 3418 맞은편 4면 밀폐 보강
  colliders.push(
    { minX: 10.50, maxX: 15.65, minZ: 8.65,  maxZ: 9.16,  solidWall: true },
    { minX: 10.50, maxX: 15.65, minZ: 13.64, maxZ: 14.15, solidWall: true },
    { minX: 15.04, maxX: 15.80, minZ: 8.90,  maxZ: 13.90, solidWall: true }
  );
  applyCyberMoodPass(zone6Ref.z6Group);

  setLoad(90, "1F 그랜드 로비 구축 중...");
  await yieldUI();
  zone7Ref = buildZone7Lobby(scene, tex, shell, noopReg, colliders, {});
  applyCyberMoodPass(zone7Ref.z7Group);
  zone7Ref.z7Group.visible = false;

  REAL_MIRRORS.forEach((m) => { m.userData.mirrorActive = false; });

  const regDoor = (doorObj, wx, wz, label) => {
    if (!doorObj) return;
    if (doorObj.maxAngle !== undefined) {
      doorObj.target = doorObj.maxAngle;
      doorObj.angle = doorObj.maxAngle;
      if (doorObj.pivot) doorObj.pivot.rotation.y = doorObj.angle;
      if (doorObj.colBox) doorObj.colBox.disabled = true;
    } else if (doorObj.targetRatio !== undefined) {
      doorObj.targetRatio = 1.0;
      doorObj.openRatio = 1.0;
      if (doorObj.syncCollider) doorObj.syncCollider();
    }
    doorsList.push({ obj: doorObj, x: wx, z: wz, label });
  };
  if (zone34.mainEntryDoor) regDoor(zone34.mainEntryDoor, 8.35, 5.00, "3416호 현관문");
  if (zone34.latticeDoor) regDoor(zone34.latticeDoor, 6.25, 5.75, "게스트 화장실 문");
  if (zone2.bathDoors) zone2.bathDoors.forEach((bd, idx) => regDoor(bd, 5.52, idx === 0 ? -2.12 : -1.05, "욕실 유리문"));
  if (zone6Ref.serviceDoors) zone6Ref.serviceDoors.forEach((sd) => regDoor(sd, 10.58, 11.30, "3418 화물실 문"));

  zoneGroups = {
    shell: shell.shellGroup, core: core.coreGroup, lab: props.labGroup, clutter: props.clutterGroup,
    zone2: zone2.bedGroup, zone34: zone34.z34Group, zone5: zone5.bathGroup,
    zone6: zone6Ref.z6Group, zone7: zone7Ref.z7Group
  };

  buildParadoxCores();
  updateFloorVisibility(2.85, 3.65);
  mapReady = true;
  setLoad(100, "✅ 패러독스 3416 준비 완료!");
  setTimeout(() => {
    $("loading-screen").classList.add("hidden");
    $("lobby-overlay").classList.remove("hidden");
  }, 220);
}

// =========================================================================
// 4. 게임 상태 (4대 기믹 통합: 타임루프 · HUD 뜯기 · 감각 강탈 · 관제실 해킹!)
// =========================================================================
const timeLoop = createTimeLoopManager(scene);
const hudMeta = createHudMetaManager(scene);
const sentinelRby1 = createSentinelRby1(scene);
const soloAi = createSoloParadoxRival(scene);

const game = {
  mode: "none",         // "solo" | "multi"
  phase: "LOBBY",       // "LOBBY" | "PLAY" | "END"
  matchId: 0,
  loopNum: 1,
  loopStartMs: 0,
  loopEndsAt: 0,
  score: 0,
  hp: 100,
  joinedAt: Date.now(),
  // 뜯어 들고 있는 HUD 조각 ("timer" | "hp" | "nick" | null)
  heldHud: null,
  rippedUntil: { timer: 0, hp: 0, nick: 0 },
  // 감각 강탈 디버프 상태!
  sense: {
    visionHijackUntil: 0,
    visionAttackerId: "",
    invertUntil: 0,
    blackoutStolenUntil: 0,
    superLightUntil: 0
  },
  // 호텔 관제실 CCTV 모드 & 원격 해킹!
  cctv: {
    active: false,
    camIdx: 0,
    hackCdUntil: 0
  },
  globalBlackoutUntil: 0,
  globalLockdownUntil: 0,
  timeSlowUntil: 0,
  transLockUntil: 0
};

const player = {
  x: 2.85,
  y: 0,
  z: 3.65,
  vx: 0,
  vy: 0,
  vz: 0,
  yaw: 0,
  pitch: -0.04,
  bob: 0,
  walkPhase: 0,
  grounded: true,
  lastGroundAt: 0,
  jumpBufUntil: 0
};

// 내 아바타 (시야 강탈 당하거나 CCTV 볼 때 내 몸이 3D 맵에 그대로 보임!)
const mySelfMesh = createParadoxAvatar({ colorHex: 0x38bdf8, isGhost: false });
mySelfMesh.visible = false;
scene.add(mySelfMesh);

// 원격 멀티 플레이어 3D 메시
const remoteMeshes = new Map();
function ensureRemoteMesh(id) {
  let rec = remoteMeshes.get(id);
  if (rec) return rec;
  const mesh = createParadoxAvatar({ colorHex: 0xf43f5e, isGhost: false });
  scene.add(mesh);
  rec = { mesh };
  remoteMeshes.set(id, rec);
  return rec;
}
function clearRemoteMeshes() {
  remoteMeshes.forEach((r) => scene.remove(r.mesh));
  remoteMeshes.clear();
  clearAllLabels();
}

// =========================================================================
// 5. 3D 머리 위 이름표 투영 (무제한 거리)
// =========================================================================
const labelMap = new Map();
const _camVec = new THREE.Vector3();
function clearAllLabels() {
  labelMap.forEach((el) => el.remove());
  labelMap.clear();
}
function showLabel(key, wx, wy, wz, text, cls = "") {
  const wrap = $("name-labels");
  if (!wrap) return;
  let el = labelMap.get(key);
  if (!el) {
    el = document.createElement("div");
    el.className = "name-tag";
    wrap.appendChild(el);
    labelMap.set(key, el);
  }
  _camVec.set(wx, wy, wz).applyMatrix4(camera.matrixWorldInverse);
  if (_camVec.z >= -0.15) { el.style.display = "none"; return; }
  const depth = -_camVec.z;
  const th = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  const sx = ((_camVec.x / (depth * th * camera.aspect)) * 0.5 + 0.5) * window.innerWidth;
  const sy = (-(_camVec.y / (depth * th)) * 0.5 + 0.5) * window.innerHeight;
  if (sx < -90 || sx > window.innerWidth + 90 || sy < -40 || sy > window.innerHeight + 40) { el.style.display = "none"; return; }
  el.style.display = "block";
  el.style.left = `${sx}px`;
  el.style.top = `${sy}px`;
  el.className = `name-tag ${cls}`;
  el.textContent = text;
}
function hideUnusedLabels(activeSet) {
  labelMap.forEach((el, k) => { if (!activeSet.has(k)) el.style.display = "none"; });
}

// =========================================================================
// 6. 싱가포르 RTDB 멀티 + 실시간 공용 엘리베이터 연동
// =========================================================================
let sharedElev = null;

const mp = createParadoxMultiplayer({
  onPlayersChanged(playersMap, hostId) {
    renderMultiLobby(playersMap, hostId);
    remoteMeshes.forEach((r, id) => {
      if (!playersMap.has(id)) { scene.remove(r.mesh); remoteMeshes.delete(id); }
    });
    updateHud();
  },
  onCloneAdded(cid, d) {
    if (game.mode !== "multi") return;
    if (d.matchId !== game.matchId) return;
    timeLoop.addClone({
      id: cid,
      ownerId: d.ownerId,
      nick: d.nick,
      isMine: d.ownerId === mp.getMyId(),
      loopIdx: d.loopIdx,
      frames: d.frames,
      events: d.events
    });
  },
  onElevatorChanged(elevData) {
    if (game.mode === "multi" && sharedElev) sharedElev.applyRemoteState(elevData);
  },
  onEventReceived(ev) {
    if (game.phase !== "PLAY") return;
    if (ev.type === "hud_throw") {
      hudMeta.spawnProjectile({
        ownerId: ev.fromId, ownerNick: ev.fromNick, isMine: false,
        pieceId: ev.pieceId, text: ev.text,
        x: ev.x, y: ev.y, z: ev.z, dx: ev.dx, dy: ev.dy, dz: ev.dz
      });
    } else if (ev.type === "hud_place") {
      hudMeta.spawnPlatform({
        ownerId: ev.fromId, pieceId: ev.pieceId, text: ev.text,
        x: ev.x, y: ev.y, z: ev.z, yaw: ev.yaw
      });
    } else if (ev.type === "sense_hit" && ev.targetId === mp.getMyId()) {
      receiveSenseAttack(ev.sense, ev.fromId, ev.fromNick, ev.dmg || 25);
    } else if (ev.type === "shatter_clone") {
      timeLoop.shatterClone(ev.cloneId);
    } else if (ev.type === "cctv_hack") {
      applyHotelHack(ev.hackType, ev.fromId, ev.fromNick, ev.spawnX, ev.spawnZ);
    }
  },
  onStateChanged(st) {
    if (game.mode !== "multi") return;
    const nextPhase = st.phase || "LOBBY";
    const sNow = mp.serverNow();

    // 잔류 END / 만료 상태 자동 정리
    const staleEnd = nextPhase === "END" && (game.matchId === 0 || game.matchId !== st.matchId);
    const staleExp = nextPhase === "PLAY" && game.matchId !== st.matchId && (!st.loopEndsAt || st.loopEndsAt < sNow - 4000);
    if (staleEnd || staleExp) {
      game.phase = "LOBBY";
      $("result-overlay").classList.add("hidden");
      $("lobby-overlay").classList.remove("hidden");
      if (mp.isHost() || mp.getPlayers().size <= 1) {
        mp.setRoomState({ phase: "LOBBY", loopNum: 1, loopEndsAt: 0, winnerNick: "", winnerScore: 0 });
      }
      return;
    }

    if (nextPhase === "LOBBY") {
      game.phase = "LOBBY";
      exitCctvMode();
      $("result-overlay").classList.add("hidden");
      $("lobby-overlay").classList.remove("hidden");
      return;
    }

    if (nextPhase === "PLAY") {
      $("lobby-overlay").classList.add("hidden");
      $("result-overlay").classList.add("hidden");
      const isNewMatch = st.matchId !== game.matchId;
      const isNextLoop = !isNewMatch && (st.loopNum || 1) > game.loopNum;
      game.phase = "PLAY";
      game.loopEndsAt = Number(st.loopEndsAt || 0);

      if (isNewMatch) {
        game.matchId = st.matchId;
        beginNewMatchLocal(1);
      } else if (isNextLoop) {
        // 직전 루프 기록을 RTDB로 업로드 + 내 로컬 과거 잔상 즉시 생성 + 리와인드!
        const rec = timeLoop.exportRecording();
        mp.uploadClone(game.matchId, game.loopNum, rec);
        timeLoop.addClone({
          id: `${game.matchId}_L${game.loopNum}_${mp.getMyId()}`,
          ownerId: mp.getMyId(),
          nick: mp.getMyNick(),
          isMine: true,
          loopIdx: game.loopNum,
          frames: rec.frames,
          events: rec.events
        });
        advanceToLoopLocal(st.loopNum);
      }
    } else if (nextPhase === "END") {
      game.phase = "END";
      exitCctvMode();
      showEndScreen(st.winnerNick || "승자", st.winnerScore || game.score);
    }
  },
  onPingMs(ms) {
    const el = $("hud-ping");
    if (el) el.textContent = `${ms}ms`;
  }
});

sharedElev = createSharedElevatorController({
  getZone6: () => zone6Ref,
  getZone7: () => zone7Ref,
  getNow: () => (game.mode === "multi" ? mp.serverNow() : Date.now()),
  isAuthority: () => (game.mode !== "multi" || mp.isHost()),
  publishState: (st) => { if (game.mode === "multi") mp.setElevatorState(st); },
  onFloorArrivedForRider: (newFloor, nx, nz) => {
    player.x = nx; player.y = 0; player.vy = 0; player.z = nz;
    player.yaw = (player.yaw + Math.PI) % (Math.PI * 2);
    updateFloorVisibility(player.x, player.z);
    audio.play("cctv");
    showToast(newFloor === 1 ? "🛗 1F 로비 도착!" : "🛗 34F 스위트층 도착!", 2400);
  },
  onToast: (m) => showToast(m, 2200),
  audio
});

function renderMultiLobby(playersMap, hostId) {
  const list = $("multi-player-list");
  const startBtn = $("btn-multi-start");
  const note = $("multi-wait-note");
  if (!list) return;
  const arr = Array.from(playersMap.values());
  list.innerHTML = arr.map((p) => {
    const isMe = p.id === mp.getMyId();
    const isHost = p.id === hostId;
    return `<div class="mp-chip ${isMe ? "me" : ""}">${isHost ? "👑 " : ""}${p.nick}${isMe ? " (나)" : ""}</div>`;
  }).join("") || `<div class="mp-empty">대기 중...</div>`;

  const amHost = mp.isHost();
  if (startBtn) {
    startBtn.classList.toggle("hidden", !amHost);
    startBtn.disabled = arr.length < 2;
    startBtn.textContent = arr.length >= 2 ? `⏳ 패러독스 시작 (${arr.length}명)` : `⏳ 최소 2명 필요 (${arr.length}명)`;
  }
  if (note) {
    note.textContent = amHost
      ? "방장입니다. 20초×4루프 타임루프 + HUD 파괴 + 감각 강탈 + 관제실 해킹!"
      : "방장이 시작할 때까지 대기 중...";
  }
}

// =========================================================================
// 7. 매치 시작 · 루프 리와인드 (과거의 나 증식!) · 종료 정산
// =========================================================================
function respawnPlayerForLoop() {
  let ox = 0, oz = 0;
  if (game.mode === "multi") {
    const ids = Array.from(mp.getPlayers().keys()).sort();
    const idx = Math.max(0, ids.indexOf(mp.getMyId()));
    if (ids.length > 1) {
      const a = (idx / ids.length) * Math.PI * 2;
      ox = Math.cos(a) * 0.9;
      oz = Math.sin(a) * 0.9;
    }
  }
  player.x = 2.85 + ox;
  player.y = 0;
  player.vy = 0;
  player.z = 3.65 + oz;
  player.yaw = 0;
  player.pitch = -0.04;
  game.hp = 100;
  game.heldHud = null;
  syncHeldHudViewmodel();
  updateFloorVisibility(player.x, player.z);
}

function beginNewMatchLocal(loopNum = 1) {
  timeLoop.clearAll();
  hudMeta.clearAll();
  sentinelRby1.stop();
  resetParadoxCores();
  exitCctvMode();

  game.loopNum = loopNum;
  game.loopStartMs = performance.now();
  game.score = 0;
  game.hp = 100;
  game.rippedUntil = { timer: 0, hp: 0, nick: 0 };
  game.sense = { visionHijackUntil: 0, visionAttackerId: "", invertUntil: 0, blackoutStolenUntil: 0, superLightUntil: 0 };
  game.globalBlackoutUntil = 0;
  game.globalLockdownUntil = 0;
  game.timeSlowUntil = 0;
  game.transLockUntil = performance.now() + 2000;

  respawnPlayerForLoop();
  timeLoop.resetRecording();
  if (game.mode === "solo") {
    soloAi.score = 0;
    soloAi.startLoop(1);
  }
  audio.play("rewind");
  triggerGlitchFlash("rewind");
  showRewindBanner("⏳ LOOP 1 / 4 시작!", "위쪽 HUD(⏱️/❤️/🏷️)를 뜯어 던지거나 발판으로 깔고 ⚡코어를 먹으세요!", 2100);
  updateHud();
}

function advanceToLoopLocal(nextLoop) {
  game.loopNum = nextLoop;
  game.loopStartMs = performance.now();
  game.transLockUntil = performance.now() + 2000;
  exitCctvMode();
  resetParadoxCores();
  timeLoop.resetRecording();
  timeLoop.rewindAllClones();
  respawnPlayerForLoop();
  if (game.mode === "solo") soloAi.startLoop(nextLoop);

  audio.play("rewind");
  triggerGlitchFlash("rewind");
  const myCloneCnt = timeLoop.getClones().filter((c) => c.isMine).length;
  showRewindBanner(`⏪ 타임 리와인드! LOOP ${nextLoop} / ${MAX_LOOPS}`, `방금 당신의 행동이 [과거의 나 #${nextLoop - 1}] 클론으로 복제됐습니다! (내 클론 ${myCloneCnt}명)`, 2100);
  updateHud();
}

function startSoloMatch() {
  mp.leaveRoom();
  clearRemoteMeshes();
  game.mode = "solo";
  game.phase = "PLAY";
  game.matchId = Date.now();
  game.loopEndsAt = Date.now() + LOOP_DURATION_SEC * 1000;
  $("lobby-overlay").classList.add("hidden");
  $("result-overlay").classList.add("hidden");
  beginNewMatchLocal(1);
}

function joinMultiLobby() {
  soloAi.stop();
  const nick = ($("inp-nick").value || "요원").trim();
  const code = ($("inp-room").value || "3416").trim();
  localStorage.setItem("paradox3416_nick", nick);
  game.mode = "multi";
  game.phase = "LOBBY";
  game.matchId = 0;
  game.joinedAt = Date.now();
  $("result-overlay").classList.add("hidden");
  const info = mp.joinRoom(code, nick);
  $("multi-room-code-badge").textContent = `방 코드: ${info.roomCode}`;
  $("multi-lobby-panel").classList.remove("hidden");
  mp.sendMyState({ joinedAt: game.joinedAt, x: 2.85, y: 0, z: 3.65, vx: 0, vz: 0, yaw: 0, pitch: 0, score: 0, hp: 100 }, true);
  showToast(`🌐 [${info.roomCode}] 패러독스 방 입장!`, 2200);
}

function startMultiMatchAsHost() {
  if (!mp.isHost()) return;
  if (mp.getPlayers().size < 2) return showToast("최소 2명이 모여야 시작합니다!");
  const mid = Date.now();
  game.transLockUntil = performance.now() + 2200;
  mp.clearClonesNode();
  mp.setElevatorState({ floor: 34, targetFloor: 34, phase: "IDLE", doorOpenUntil: 0, closeStartAt: 0, moveStartAt: 0, pendingFloor: 0, seq: Date.now() % 100000 });
  mp.setRoomState({
    phase: "PLAY",
    hostId: mp.getMyId(),
    matchId: mid,
    loopNum: 1,
    loopEndsAt: mp.serverNow() + LOOP_DURATION_SEC * 1000,
    winnerNick: "",
    winnerScore: 0
  });
}

function showEndScreen(winNick, winScore) {
  $("res-title").textContent = `🏆 우승: ${winNick}`;
  $("res-desc").textContent = game.mode === "solo"
    ? `내 점수 ${game.score}점 vs AI 패러독스 ${soloAi.score}점 (4루프 타임 패러독스 종료!)`
    : `최고 점수 ${winScore}점 · 내 최종 점수 ${game.score}점`;
  $("result-overlay").classList.remove("hidden");
}

// =========================================================================
// 8. ★ HUD 파괴 메타 (타이머 / HP바 / 닉네임 뜯어내기 -> 던지기 OR 3D 발판 깔기!) ★
// =========================================================================
function syncHeldHudViewmodel() {
  if (heldHudMeshObj) {
    heldHudGroup.remove(heldHudMeshObj.mesh);
    heldHudMeshObj.mesh.geometry.dispose();
    heldHudMeshObj.mat.dispose();
    heldHudMeshObj.tex.dispose();
    heldHudMeshObj = null;
  }
  if (game.heldHud) {
    const labelTxt = game.heldHud === "timer" ? $("hud-timer").textContent
      : (game.heldHud === "hp" ? `HP ${game.hp}` : (mp.getMyNick() || $("inp-nick").value || "요원"));
    heldHudMeshObj = createHudSlabMesh(game.heldHud, labelTxt, false);
    heldHudMeshObj.mesh.scale.setScalar(0.56);
    heldHudGroup.add(heldHudMeshObj.mesh);
  }
  const has = !!game.heldHud;
  $("btn-hud-throw").classList.toggle("ready", has);
  $("btn-hud-place").classList.toggle("ready", has);
  $("btn-hud-throw").textContent = has ? `🎯 ${HUD_PIECES[game.heldHud].label} 던지기 [V]` : "🎯 HUD 던지기 [V]";
  $("btn-hud-place").textContent = has ? `🪜 ${HUD_PIECES[game.heldHud].label} 발판 [B]` : "🪜 HUD 발판 [B]";
}

function ripHudPiece(pieceId) {
  if (game.phase !== "PLAY" || game.cctv.active) return;
  const now = performance.now();
  if (now < (game.rippedUntil[pieceId] || 0)) {
    return showToast(`⏳ ${HUD_PIECES[pieceId].label} 복구 중...`, 1100);
  }
  game.heldHud = pieceId;
  game.rippedUntil[pieceId] = now + 5200; // 5.2초 동안 화면 HUD 자리가 실제로 뜯겨 나감!
  audio.play("rip");
  syncHeldHudViewmodel();
  showToast(`💥 [${HUD_PIECES[pieceId].label}] 화면에서 뜯어냄! 던지기(V) 또는 공중 발판(B)!`, 2200);
}

function throwHeldHud() {
  if (game.phase !== "PLAY" || game.cctv.active) return;
  // 아무것도 안 뜯었으면 자동으로 안 뜯긴 HUD 조각 하나 즉시 뜯어서 투척!
  if (!game.heldHud) {
    const now = performance.now();
    const avail = ["hp", "timer", "nick"].find((k) => now >= (game.rippedUntil[k] || 0));
    if (!avail) return showToast("⏳ 모든 HUD가 복구 중입니다! 잠시만 기다려주세요", 1300);
    ripHudPiece(avail);
  }
  const pieceId = game.heldHud;
  game.heldHud = null;
  syncHeldHudViewmodel();

  const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(player.pitch, player.yaw, 0, "YXZ"));
  const sx = player.x + dir.x * 0.55;
  const sy = player.y + 1.42 + dir.y * 0.35;
  const sz = player.z + dir.z * 0.55;
  const txt = pieceId === "timer" ? "TIME WARP" : (pieceId === "hp" ? `HP ${game.hp}` : (mp.getMyNick() || "PARADOX"));

  audio.play("throw");
  if (pieceId === "timer") {
    game.timeSlowUntil = performance.now() + 2600;
    showToast("⏱️ 타이머 투척! 주변 시간 흐름이 왜곡됩니다!", 1800);
  }

  hudMeta.spawnProjectile({
    ownerId: mp.getMyId() || "me",
    ownerNick: mp.getMyNick() || "나",
    isMine: true,
    pieceId,
    text: txt,
    x: sx, y: sy, z: sz,
    dx: dir.x, dy: dir.y, dz: dir.z
  });

  const loopSec = (performance.now() - game.loopStartMs) / 1000;
  timeLoop.recordAction(loopSec, { type: "throw", pieceId, text: txt, dx: +dir.x.toFixed(3), dy: +dir.y.toFixed(3), dz: +dir.z.toFixed(3) });
  if (game.mode === "multi") {
    mp.sendEvent({ type: "hud_throw", pieceId, text: txt, x: +sx.toFixed(2), y: +sy.toFixed(2), z: +sz.toFixed(2), dx: +dir.x.toFixed(3), dy: +dir.y.toFixed(3), dz: +dir.z.toFixed(3) });
  }
}

function placeHeldHudPlatform() {
  if (game.phase !== "PLAY" || game.cctv.active) return;
  if (!game.heldHud) {
    const now = performance.now();
    const avail = ["timer", "nick", "hp"].find((k) => now >= (game.rippedUntil[k] || 0));
    if (!avail) return showToast("⏳ 복구된 HUD 조각이 없습니다!", 1300);
    ripHudPiece(avail);
  }
  const pieceId = game.heldHud;
  game.heldHud = null;
  syncHeldHudViewmodel();

  const fwdX = -Math.sin(player.yaw);
  const fwdZ = -Math.cos(player.yaw);
  const px = player.x + fwdX * 1.15;
  const py = Math.min(player.x > 80 ? 3.0 : 1.95, player.y + 0.62);
  const pz = player.z + fwdZ * 1.15;
  const txt = HUD_PIECES[pieceId].label;

  audio.play("place");
  hudMeta.spawnPlatform({ ownerId: mp.getMyId() || "me", pieceId, text: txt, x: px, y: py, z: pz, yaw: player.yaw });

  const loopSec = (performance.now() - game.loopStartMs) / 1000;
  timeLoop.recordAction(loopSec, { type: "place", pieceId, text: txt, x: +px.toFixed(2), y: +py.toFixed(2), z: +pz.toFixed(2), yaw: +player.yaw.toFixed(2) });
  if (game.mode === "multi") {
    mp.sendEvent({ type: "hud_place", pieceId, text: txt, x: +px.toFixed(2), y: +py.toFixed(2), z: +pz.toFixed(2), yaw: +player.yaw.toFixed(2) });
  }
  showToast(`🪜 [${txt}] 3D 발판 설치! 점프해서 밟고 올라서세요!`, 2000);
}

// =========================================================================
// 9. ★ 감각 강탈 피격 처리 (시야 강탈 · 조작 역전 · 암전 강탈!) ★
// =========================================================================
function receiveSenseAttack(senseType, attackerId, attackerNick, dmg = 25) {
  const now = performance.now();
  game.hp = Math.max(10, game.hp - dmg);
  audio.play("hijack");
  triggerGlitchFlash("hit");

  if (senseType === "vision") {
    game.sense.visionHijackUntil = now + 5000;
    game.sense.visionAttackerId = attackerId || "__ai__";
    showToast(`👁️ [시야 강탈!] ${attackerNick}의 눈으로 5초간 강제 전환! (내 몸은 그대로 조작됨!)`, 3600);
  } else if (senseType === "invert") {
    game.sense.invertUntil = now + 5000;
    showToast(`🔀 [조작키 역전!] ${attackerNick}에게 시간 왜곡 피격 — 5초간 상하좌우 반전!`, 3200);
  } else {
    game.sense.blackoutStolenUntil = now + 5000;
    showToast(`🔦 [광원 강탈!] ${attackerNick}에게 시야 빛을 뺏겼습니다! (5초 암흑)`, 3200);
  }
  updateHud();
}

// =========================================================================
// 10. ★ 호텔 관제실 해킹 모드 (6대 CCTV + 정전 · 문 잠금 · 엘베 원격 · RB-Y1 투입!) ★
// =========================================================================
function toggleCctvMode() {
  if (game.phase !== "PLAY") return;
  if (game.cctv.active) exitCctvMode();
  else {
    game.cctv.active = true;
    audio.play("cctv");
    $("cctv-overlay").classList.remove("hidden");
    syncCctvUI();
    showToast("📹 [호텔 관제실 접속] 6대 CCTV로 호텔을 감시하고 원격 해킹하세요!", 2600);
  }
}

function exitCctvMode() {
  game.cctv.active = false;
  $("cctv-overlay").classList.add("hidden");
  updateFloorVisibility(player.x, player.z);
}

function syncCctvUI() {
  const cam = CCTV_CAMS[game.cctv.camIdx] || CCTV_CAMS[0];
  $("cctv-cam-name").textContent = `${cam.id} · ${cam.name}`;
  document.querySelectorAll(".cam-chip").forEach((b, i) => b.classList.toggle("on", i === game.cctv.camIdx));
}

function applyHotelHack(hackType, fromId, fromNick, spawnX, spawnZ) {
  const now = performance.now();
  if (hackType === "blackout") {
    game.globalBlackoutUntil = now + 6500;
    audio.play("blackout");
    triggerGlitchFlash("blackout");
    showToast(`💡 [관제실 해킹!] ${fromNick}이(가) 호텔 전체 정전을 일으켰습니다! (6.5초)`, 3200);
  } else if (hackType === "lockdown") {
    game.globalLockdownUntil = now + 6500;
    audio.play("shatter");
    doorsList.forEach(({ obj }) => {
      if (obj.maxAngle !== undefined) obj.target = 0;
      else if (obj.targetRatio !== undefined) obj.targetRatio = 0;
    });
    showToast(`🚪 [관제실 해킹!] ${fromNick}이(가) 전 구역 문을 6.5초간 봉쇄했습니다!`, 3200);
  } else if (hackType === "elev") {
    const curFl = sharedElev.getState().floor;
    sharedElev.requestFloorInside(curFl === 34 ? 1 : 34);
    showToast(`🛗 [관제실 해킹!] ${fromNick}이(가) 공용 엘리베이터를 원격 강제 이동시켰습니다!`, 2800);
  } else if (hackType === "rby1") {
    sentinelRby1.deploy(fromId, spawnX ?? 3.1, spawnZ ?? 4.4, 8.5);
    audio.play("blackout");
    showToast(`🤖 [관제실 해킹!] ${fromNick}이(가) 원격 RB-Y1 센티넬을 투입했습니다!`, 3400);
  }
}

function triggerMyHotelHack(hackType) {
  const now = performance.now();
  if (now < game.cctv.hackCdUntil) {
    return showToast(`⏳ 해킹 쿨타임 ${Math.ceil((game.cctv.hackCdUntil - now) / 1000)}초 남음`, 1400);
  }
  game.cctv.hackCdUntil = now + 9000;
  const cam = CCTV_CAMS[game.cctv.camIdx] || CCTV_CAMS[0];
  const myId = mp.getMyId() || "me";
  const myNick = mp.getMyNick() || $("inp-nick").value || "나";

  applyHotelHack(hackType, myId, myNick, cam.spawnX, cam.spawnZ);
  if (game.mode === "multi") {
    mp.sendEvent({ type: "cctv_hack", hackType, spawnX: cam.spawnX, spawnZ: cam.spawnZ });
  }
}

// =========================================================================
// 11. 3D 충돌 & 밟기 (가구 + 공중 HUD 발판!) + 상호작용 + 풀 동시 입력!
// =========================================================================
function collidesAt(nx, nz, radius = 0.21, footY = 0) {
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (b.disabled) continue;
    const topH = b.maxY !== undefined ? b.maxY : 4.5;
    if (footY + 0.18 >= topH) continue;
    const cx = Math.max(b.minX, Math.min(nx, b.maxX));
    const cz = Math.max(b.minZ, Math.min(nz, b.maxZ));
    const dx = nx - cx, dz = nz - cz;
    if (dx * dx + dz * dz < radius * radius) return true;
  }
  return false;
}

function getSupportHeightAt(px, pz, curFootY, radius = 0.22) {
  let bestY = 0.0;
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (b.disabled || !b.climbable || b.solidWall) continue;
    if (b.maxY > curFootY + 0.30) continue;
    if (px >= b.minX - radius && px <= b.maxX + radius && pz >= b.minZ - radius && pz <= b.maxZ + radius) {
      if (b.maxY > bestY) bestY = b.maxY;
    }
  }
  // ★ 뜯어서 허공에 깔아둔 3D HUD 발판도 단단히 밟고 올라설 수 있음! ★
  const fl = px > 80 ? 1 : 34;
  const plats = hudMeta.getPlatforms();
  for (let i = 0; i < plats.length; i++) {
    const pl = plats[i];
    if (pl.floor !== fl) continue;
    if (pl.topY > curFootY + 0.32) continue;
    if (px >= pl.minX - radius && px <= pl.maxX + radius && pz >= pl.minZ - radius && pz <= pl.maxZ + radius) {
      if (pl.topY > bestY) bestY = pl.topY;
    }
  }
  return bestY;
}

function requestJump() {
  if (game.phase !== "PLAY" || game.cctv.active) return;
  player.jumpBufUntil = performance.now() + 145;
}

function handleInteractE() {
  if (game.phase !== "PLAY" || game.cctv.active) return;
  const on1F = player.x > 80;
  const loopSec = (performance.now() - game.loopStartMs) / 1000;
  if (!on1F && isInsideCabin34(player.x, player.z)) {
    timeLoop.recordAction(loopSec, { type: "elev_in", dest: 1 });
    return sharedElev.requestFloorInside(1);
  }
  if (on1F && isInsideCabin1F(player.x, player.z)) {
    timeLoop.recordAction(loopSec, { type: "elev_in", dest: 34 });
    return sharedElev.requestFloorInside(34);
  }
  if (!on1F && isNearCall34(player.x, player.z)) {
    timeLoop.recordAction(loopSec, { type: "elev_call", floor: 34 });
    return sharedElev.requestCallFromHall(34);
  }
  if (on1F && isNearCall1F(player.x, player.z)) {
    timeLoop.recordAction(loopSec, { type: "elev_call", floor: 1 });
    return sharedElev.requestCallFromHall(1);
  }
  // 문 봉쇄 중 체크
  if (performance.now() < game.globalLockdownUntil) {
    return showToast("🔒 관제실 원격 봉쇄 중! 문이 잠겨 있습니다!", 1400);
  }
  let best = null, bestD = 2.6;
  doorsList.forEach((d) => {
    const dist = Math.hypot(d.x - player.x, d.z - player.z);
    if (dist < bestD) { bestD = dist; best = d; }
  });
  if (!best) return showToast("주변에 조작할 문·엘베가 없습니다.", 1200);
  const o = best.obj;
  audio.play("cctv");
  if (o.maxAngle !== undefined) o.target = Math.abs(o.target) > 0.2 ? 0 : o.maxAngle;
  else if (o.targetRatio !== undefined) o.targetRatio = o.targetRatio > 0.5 ? 0 : 1;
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
  if (document.activeElement && document.activeElement.tagName === "INPUT") return;
  keys[e.code] = true;
  if (game.phase !== "PLAY") return;
  if (e.code === "Space") { e.preventDefault(); requestJump(); return; }
  if (e.repeat) return;
  if (e.code === "Digit1") ripHudPiece("timer");
  if (e.code === "Digit2") ripHudPiece("hp");
  if (e.code === "Digit3") ripHudPiece("nick");
  if (e.code === "KeyV") throwHeldHud();
  if (e.code === "KeyB") placeHeldHudPlatform();
  if (e.code === "KeyH") toggleCctvMode();
  if (e.code === "KeyE") handleInteractE();
  if (e.code === "KeyC") sharedElev.requestForceClose();
  if (e.code === "Escape" && game.cctv.active) exitCctvMode();
});
window.addEventListener("keyup", (e) => { keys[e.code] = false; });

let lookId = null, lastLX = 0, lastLY = 0;
canvas.addEventListener("pointerdown", (e) => {
  if (e.target !== canvas || game.phase !== "PLAY" || game.cctv.active) return;
  lookId = e.pointerId; lastLX = e.clientX; lastLY = e.clientY;
});
window.addEventListener("pointermove", (e) => {
  if (e.pointerId !== lookId) return;
  const dx = e.clientX - lastLX, dy = e.clientY - lastLY;
  lastLX = e.clientX; lastLY = e.clientY;
  player.yaw -= dx * 0.0046;
  player.pitch = Math.max(-1.15, Math.min(1.15, player.pitch - dy * 0.0042));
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

function updateHud() {
  $("hud-loop").textContent = `LOOP ${game.loopNum}/${MAX_LOOPS}`;
  $("hud-score").textContent = `${game.score}점`;
  const now = performance.now();
  const wantHint = game.phase === "PLAY" && !game.heldHud && !game.cctv.active;

  const tEl = $("hud-timer");
  const hEl = $("hud-hp");
  const nEl = $("hud-nick");
  if (hEl) {
    const ripped = now < game.rippedUntil.hp;
    hEl.classList.toggle("ripped", ripped);
    hEl.classList.toggle("pulse-rip", wantHint && !ripped);
    hEl.textContent = ripped ? "[HP 뜯김]" : `❤️ HP ${game.hp}`;
  }
  if (nEl) {
    const ripped = now < game.rippedUntil.nick;
    nEl.classList.toggle("ripped", ripped);
    nEl.classList.toggle("pulse-rip", wantHint && !ripped);
    nEl.textContent = ripped ? "[닉 뜯김]" : `🏷️ ${mp.getMyNick() || $("inp-nick").value || "요원"}`;
  }
  if (tEl) {
    const ripped = now < game.rippedUntil.timer;
    tEl.classList.toggle("ripped", ripped);
    tEl.classList.toggle("pulse-rip", wantHint && !ripped);
  }

  // ★ v2 직관적 라이브 점수 레이스 & 1줄 상황별 가이드 스트립! ★
  const raceEl = $("score-race");
  if (raceEl && game.phase === "PLAY") {
    let rivalName = "AI", rivalScore = soloAi.score;
    if (game.mode === "multi") {
      rivalName = "상대"; rivalScore = 0;
      mp.getPlayers().forEach((p, id) => {
        if (id !== mp.getMyId() && (p.score || 0) >= rivalScore) { rivalScore = p.score || 0; rivalName = p.nick || "상대"; }
      });
    }
    raceEl.textContent = `나 ${game.score}점  vs  ${rivalName} ${rivalScore}점`;
  }

  const gEl = $("guide-strip");
  if (gEl) {
    if (game.phase !== "PLAY") { gEl.classList.add("hidden"); return; }
    gEl.classList.remove("hidden");
    if (game.cctv.active) {
      gEl.textContent = "📹 카메라를 고르고 아래 해킹 버튼(정전 · 문 봉쇄 · 엘베 · RB-Y1)을 누르세요!";
    } else if (now < game.sense.visionHijackUntil) {
      gEl.textContent = "👁️ 시야 강탈됨! 상대 눈을 보면서 파란 [🔵 내 몸]을 움직여 피하세요!";
    } else if (game.heldHud) {
      const info = HUD_PIECES[game.heldHud];
      gEl.textContent = `✋ [${info.label}] 뜯어 들고 있음! 🎯 던지기(${info.desc})  또는  🪜 발판(밟고 점프!)`;
    } else if (game.loopNum === 1) {
      gEl.textContent = "👆 위쪽 [⏱️타이머 / ❤️HP / 🏷️닉네임]을 눌러 뜯거나, 빛기둥 ⚡코어(+25점)를 먹으세요!";
    } else {
      const myC = timeLoop.getClones().filter((c) => c.isMine && c.alive).length;
      gEl.textContent = `⏳ 과거의 나 ${myC}명 재생 중! ⚡코어(+25) · 🎯상대 명중(+30) · 💥적 잔상 분쇄(+15)`;
    }
  }
}

function bindUI() {
  $("inp-nick").value = localStorage.getItem("paradox3416_nick") || "";
  $("btn-solo-play").onclick = startSoloMatch;
  $("btn-multi-join").onclick = joinMultiLobby;
  $("btn-multi-start").onclick = startMultiMatchAsHost;
  $("btn-multi-leave").onclick = () => {
    mp.leaveRoom(); clearRemoteMeshes(); game.mode = "none";
    $("multi-lobby-panel").classList.add("hidden");
  };

  // ★ 진짜 HUD 자체를 클릭/터치해서 화면에서 뜯어내기! ★
  bindInstantBtn($("hud-timer"), () => ripHudPiece("timer"));
  bindInstantBtn($("hud-hp"), () => ripHudPiece("hp"));
  bindInstantBtn($("hud-nick"), () => ripHudPiece("nick"));

  bindInstantBtn($("btn-jump"), requestJump);
  bindInstantBtn($("btn-door-toggle"), handleInteractE);
  bindInstantBtn($("btn-hud-throw"), throwHeldHud);
  bindInstantBtn($("btn-hud-place"), placeHeldHudPlatform);
  bindInstantBtn($("btn-cctv-toggle"), toggleCctvMode);

  bindInstantBtn($("btn-elev-go"), () => sharedElev.requestFloorInside(player.x > 80 ? 34 : 1));
  bindInstantBtn($("btn-elev-close"), () => sharedElev.requestForceClose());

  // CCTV 6대 카메라 버튼 & 4종 호텔 원격 해킹!
  const camRow = $("cctv-cam-row");
  if (camRow) {
    camRow.innerHTML = CCTV_CAMS.map((c, i) => `<button class="cam-chip" data-idx="${i}">${c.id}</button>`).join("");
    camRow.querySelectorAll(".cam-chip").forEach((b) => {
      bindInstantBtn(b, () => {
        game.cctv.camIdx = Number(b.dataset.idx) || 0;
        audio.play("cctv");
        syncCctvUI();
      });
    });
  }
  bindInstantBtn($("btn-hack-blackout"), () => triggerMyHotelHack("blackout"));
  bindInstantBtn($("btn-hack-lockdown"), () => triggerMyHotelHack("lockdown"));
  bindInstantBtn($("btn-hack-elev"), () => triggerMyHotelHack("elev"));
  bindInstantBtn($("btn-hack-rby1"), () => triggerMyHotelHack("rby1"));
  bindInstantBtn($("btn-cctv-exit"), exitCctvMode);

  const syncThermal = () => {
    const tb = $("btn-thermal");
    if (!tb) return;
    tb.textContent = thermalCoolMode ? "❄️절전" : "⚡60fps";
    tb.classList.toggle("cool-on", thermalCoolMode);
  };
  syncThermal();
  $("btn-thermal").onclick = () => {
    thermalCoolMode = !thermalCoolMode;
    applyRendererThermal();
    syncThermal();
  };
  $("btn-mute").onclick = () => {
    const next = !audio.isMuted(); audio.setMuted(next);
    $("btn-mute").textContent = next ? "🔇" : "🔊";
  };
  $("btn-open-menu").onclick = () => $("lobby-overlay").classList.remove("hidden");
  $("btn-open-help").onclick = () => $("modal-help").classList.remove("hidden");
  $("btn-close-help").onclick = () => $("modal-help").classList.add("hidden");
  $("btn-res-retry").onclick = () => {
    $("result-overlay").classList.add("hidden");
    if (game.mode === "solo") startSoloMatch();
    else if (game.mode === "multi" && mp.isHost()) startMultiMatchAsHost();
    else $("lobby-overlay").classList.remove("hidden");
  };
  $("btn-res-lobby").onclick = () => {
    $("result-overlay").classList.add("hidden");
    $("lobby-overlay").classList.remove("hidden");
    if (game.mode === "multi" && mp.isHost()) {
      mp.setRoomState({ phase: "LOBBY", loopNum: 1, loopEndsAt: 0, winnerNick: "", winnerScore: 0 });
    }
  };
}

// =========================================================================
// 12. 메인 루프 (발열 절전 36fps 캡 + 타임루프 + HUD 메타 + 감각 강탈 + CCTV!)
// =========================================================================
const clock = new THREE.Clock();
let tick = 0;
let lastRenderMs = 0;

function animate() {
  requestAnimationFrame(animate);
  if (!mapReady) return;
  const nowMs = performance.now();
  if (game.phase === "LOBBY" && !$("lobby-overlay").classList.contains("hidden")) {
    clock.getDelta();
    return;
  }
  if (thermalCoolMode && nowMs - lastRenderMs < 27) return;
  lastRenderMs = nowMs;

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  tick++;

  const inPlay = game.phase === "PLAY";
  const on1F = player.x > 80.0;

  // 1) 문 애니메이션
  doorsList.forEach(({ obj }) => {
    if (obj.maxAngle !== undefined) {
      const diff = obj.target - obj.angle;
      if (Math.abs(diff) > 0.005) { obj.angle += diff * Math.min(1, dt * 6.5); if (obj.pivot) obj.pivot.rotation.y = obj.angle; }
      if (obj.colBox) obj.colBox.disabled = Math.abs(obj.angle) > 0.72;
    } else if (obj.targetRatio !== undefined) {
      const diff = obj.targetRatio - obj.openRatio;
      if (Math.abs(diff) > 0.005) { obj.openRatio += diff * Math.min(1, dt * 6.5); if (obj.syncCollider) obj.syncCollider(); }
    }
  });

  // 2) 공용 엘리베이터
  const elevInfo = sharedElev.update(dt, player.x, player.z, on1F);
  const elSt = elevInfo.state;
  $("elev-status-text").textContent = elSt.phase === "MOVING"
    ? `🛗 엘베 ${elevInfo.dirArrow}${elevInfo.dispFloor}F`
    : (elSt.phase === "DOOR_OPEN" ? `🛗 엘베 ${elSt.floor}F 열림` : `🛗 엘베 ${elSt.floor}F`);
  $("elev-cabin-controls").classList.toggle("hidden", !elevInfo.inCabin || game.cctv.active);
  if (elevInfo.inCabin) $("btn-elev-go").textContent = on1F ? "▲ 34F" : "▼ 1F";

  // 3) 20초×4루프 타임루프 타이머!
  const loopSec = inPlay ? Math.max(0, (nowMs - game.loopStartMs) / 1000) : 0;
  if (inPlay) {
    const nowEpoch = game.mode === "multi" ? mp.serverNow() : Date.now();
    const leftMs = Math.max(0, game.loopEndsAt - nowEpoch);
    const leftSec = Math.ceil(leftMs / 1000);
    const tRipped = nowMs < game.rippedUntil.timer;
    $("hud-timer").textContent = tRipped ? "[시간 뜯김]" : `⏱️ ${String(leftSec).padStart(2, "0")}s`;
    const lbFill = $("loop-bar-fill");
    if (lbFill) lbFill.style.width = `${Math.max(0, Math.min(100, (leftMs / (LOOP_DURATION_SEC * 1000)) * 100))}%`;

    if (leftMs <= 0 && nowMs > game.transLockUntil) {
      if (game.mode === "solo") {
        // 내 과거 잔상 + AI 과거 잔상 둘 다 생성 후 리와인드!
        const myRec = timeLoop.exportRecording();
        timeLoop.addClone({ id: `solo_me_L${game.loopNum}`, ownerId: "me", nick: "과거의 나", isMine: true, loopIdx: game.loopNum, frames: myRec.frames, events: myRec.events });
        const aiRec = soloAi.exportRecording();
        timeLoop.addClone({ id: `solo_ai_L${game.loopNum}`, ownerId: "__ai__", nick: "과거 AI", isMine: false, loopIdx: game.loopNum, frames: aiRec.frames, events: aiRec.events });

        if (game.loopNum < MAX_LOOPS) {
          game.loopEndsAt = Date.now() + LOOP_DURATION_SEC * 1000;
          advanceToLoopLocal(game.loopNum + 1);
        } else {
          game.phase = "END";
          soloAi.stop();
          const win = game.score >= soloAi.score ? ($("inp-nick").value || "나") : "AI 패러독스";
          showEndScreen(win, Math.max(game.score, soloAi.score));
        }
      } else if (game.mode === "multi" && mp.isHost()) {
        game.transLockUntil = nowMs + 2500;
        if (game.loopNum < MAX_LOOPS) {
          mp.setRoomState({ loopNum: game.loopNum + 1, loopEndsAt: mp.serverNow() + LOOP_DURATION_SEC * 1000 });
        } else {
          let bestN = mp.getMyNick(), bestS = game.score;
          mp.getPlayers().forEach((p) => { if ((p.score || 0) > bestS) { bestS = p.score; bestN = p.nick; } });
          mp.setRoomState({ phase: "END", winnerNick: bestN, winnerScore: bestS, loopEndsAt: 0 });
        }
      }
    }
  } else {
    $("hud-timer").textContent = "⏱️ 대기실";
  }

  // 4) 플레이어 이동 & 3D 점프 (조작키 역전 감각 강탈 + 시야 강탈 중에도 내 몸 조종!)
  const isInverted = nowMs < game.sense.invertUntil;
  const canMove = inPlay && !game.cctv.active;
  let mvX = 0, mvZ = 0;
  if (canMove) {
    let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    let r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    if (Math.hypot(joy.x, joy.y) > 0.08) { r = joy.x; f = -joy.y; }
    if (isInverted) { f = -f; r = -r; } // ★ 조작키 역전! ★
    const mag = Math.hypot(f, r);
    if (mag > 0.05) {
      f /= Math.max(1, mag); r /= Math.max(1, mag);
      const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
      mvX = (-sin * f + cos * r) * MOVE_SPEED;
      mvZ = (-cos * f - sin * r) * MOVE_SPEED;
      const nx = player.x + mvX * dt;
      const nz = player.z + mvZ * dt;
      if (!collidesAt(nx, player.z, 0.21, player.y)) player.x = nx; else mvX = 0;
      if (!collidesAt(player.x, nz, 0.21, player.y)) player.z = nz; else mvZ = 0;
      if (player.grounded) { player.bob += dt * 9.5; player.walkPhase += dt * 11.0; }
    }
  }
  player.vx = mvX; player.vz = mvZ;

  // 3D 수직 점프 & HUD 발판 착지!
  if (inPlay) {
    const supY = getSupportHeightAt(player.x, player.z, player.y, 0.22);
    const canCoyote = player.grounded || (nowMs - player.lastGroundAt < 110);
    if (nowMs <= player.jumpBufUntil && canCoyote) {
      player.vy = JUMP_VEL; player.grounded = false; player.jumpBufUntil = 0;
      audio.play("click");
    }
    player.vy += GRAVITY * dt;
    player.y += player.vy * dt;
    const maxCeil = (player.x > 80 ? 3.55 : 2.38) - 0.50;
    if (player.y > maxCeil) { player.y = maxCeil; if (player.vy > 0) player.vy = 0; }
    if (player.y <= supY) { player.y = supY; player.vy = 0; player.grounded = true; player.lastGroundAt = nowMs; }
    else player.grounded = false;

    // 현재 루프 프레임 기록 (다음 루프 '과거의 나' 클론 생성용!)
    timeLoop.recordFrame(loopSec, player.x, player.y, player.z, player.yaw);
  }

  // 5) 패러독스 코어 획득 (+25점!)
  if (inPlay) {
    paradoxCores.forEach((c) => {
      if (c.taken) { c.mesh.visible = false; return; }
      c.orb.rotation.y = elapsed * 2.5;
      c.orb.position.y = Math.sin(elapsed * 3.2 + c.id) * 0.10;
      if (Math.hypot(c.x - player.x, c.z - player.z) < 0.72 && Math.abs(c.y - (player.y + 0.9)) < 0.85) {
        c.taken = true; c.mesh.visible = false;
        game.score += 25;
        audio.play("score");
        showToast("⚡ 패러독스 코어 획득! (+25점)", 1500);
        updateHud();
      }
    });
  }

  // 6) 카메라 결정 (우선순위: 1. CCTV 관제실 > 2. 👁️ 시야 강탈(적의 눈!) > 3. 내 1인칭 시점!)
  const visionHijacked = inPlay && nowMs < game.sense.visionHijackUntil && !game.cctv.active;
  let camFloor1F = on1F;

  if (game.cctv.active) {
    const cam = CCTV_CAMS[game.cctv.camIdx] || CCTV_CAMS[0];
    camFloor1F = cam.floor === 1;
    updateFloorVisibility(cam.x, cam.z);
    camera.position.set(cam.x, cam.y, cam.z);
    camera.rotation.set(cam.pitch, cam.yaw + Math.sin(elapsed * 0.45) * 0.25, 0, "YXZ");
    heldHudGroup.visible = false;
    mySelfMesh.visible = (player.x > 80) === camFloor1F;
  } else if (visionHijacked) {
    // ★ 시야 강탈 상태: 내 화면이 공격자의 1인칭 눈으로 강제 고정! ★
    let ax = soloAi.x, ay = soloAi.y, az = soloAi.z, ayaw = soloAi.yaw, apitch = -0.05;
    if (game.mode === "multi") {
      const att = mp.getPlayers().get(game.sense.visionAttackerId);
      if (att) { ax = att.curX ?? att.x; ay = att.curY ?? att.y ?? 0; az = att.curZ ?? att.z; ayaw = att.yaw || 0; apitch = att.pitch || -0.05; }
    }
    camFloor1F = ax > 80;
    updateFloorVisibility(ax, az);
    camera.position.set(ax, ay + 1.62, az);
    camera.rotation.set(apitch, ayaw, 0, "YXZ");
    heldHudGroup.visible = false;
    mySelfMesh.visible = (player.x > 80) === camFloor1F;
  } else {
    updateFloorVisibility(player.x, player.z);
    const rideVib = elevInfo.inCabin && elevInfo.isMoving ? Math.sin(elapsed * 42) * 0.003 : 0;
    camera.position.set(player.x, Math.min(on1F ? 3.85 : 2.52, player.y + 1.62) + Math.sin(player.bob) * 0.02 + rideVib, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0, "YXZ");
    heldHudGroup.visible = true;
    mySelfMesh.visible = false;
  }

  mySelfMesh.position.set(player.x, player.y, player.z);
  mySelfMesh.rotation.y = player.yaw;
  animateParadoxAvatar(mySelfMesh, player.walkPhase, Math.hypot(mvX, mvZ) > 0.14, elapsed);

  // 패러독스 코어 층별 표시
  paradoxCores.forEach((c) => { if (!c.taken) c.mesh.visible = (c.floor === 1) === camFloor1F; });

  // 7) 정전 · 암전 강탈 · CCTV 야간투시 조명 연출
  const globalBlackout = nowMs < game.globalBlackoutUntil;
  const stolenDark = nowMs < game.sense.blackoutStolenUntil;
  const superBright = nowMs < game.sense.superLightUntil;
  if (game.cctv.active) {
    hemi.intensity = 0.85;
    flashLight.intensity = 6.5;
    scene.fog.density = 0.022;
  } else if (stolenDark || globalBlackout) {
    hemi.intensity = 0.06;
    flashLight.intensity = stolenDark ? 0.25 : 1.3;
    scene.fog.density = 0.125;
  } else {
    hemi.intensity = superBright ? 1.55 : 1.28;
    flashLight.intensity = superBright ? 8.5 : 4.2;
    scene.fog.density = 0.015;
  }

  flashLight.position.copy(camera.position);
  const lookDir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
  flashTarget.position.copy(camera.position).addScaledVector(lookDir, 8.0);
  selfGlow.position.set(camera.position.x, camera.position.y, camera.position.z);

  // 감각 강탈 상태 배너 표시!
  const sb = $("sense-banner");
  if (sb) {
    const msgs = [];
    if (visionHijacked) msgs.push(`👁️ 시야 강탈됨 (${((game.sense.visionHijackUntil - nowMs) / 1000).toFixed(1)}s)`);
    if (isInverted) msgs.push(`🔀 조작키 역전 (${((game.sense.invertUntil - nowMs) / 1000).toFixed(1)}s)`);
    if (stolenDark) msgs.push(`🔦 빛 강탈됨 (${((game.sense.blackoutStolenUntil - nowMs) / 1000).toFixed(1)}s)`);
    if (globalBlackout) msgs.push(`💡 관제실 정전 (${((game.globalBlackoutUntil - nowMs) / 1000).toFixed(1)}s)`);
    if (nowMs < game.globalLockdownUntil) msgs.push(`🚪 전 구역 문 봉쇄 (${((game.globalLockdownUntil - nowMs) / 1000).toFixed(1)}s)`);
    sb.classList.toggle("hidden", msgs.length === 0);
    if (msgs.length) sb.textContent = msgs.join("  |  ");
  }
  $("app").classList.toggle("fx-invert", isInverted);
  $("app").classList.toggle("fx-hijack", visionHijacked);

  // 8) 과거 잔상 클론 업데이트 & 과거 행동 실제 재실행!
  const timeMul = nowMs < game.timeSlowUntil ? 0.38 : 1.0;
  if (inPlay) {
    timeLoop.updateClones(loopSec, dt * timeMul, elapsed, camFloor1F, (clone, ev) => {
      if (ev.type === "throw") {
        hudMeta.spawnProjectile({
          ownerId: clone.ownerId, ownerNick: `${clone.nick} (L${clone.loopIdx})`, isMine: clone.isMine,
          pieceId: ev.pieceId, text: ev.text || "ECHO HUD",
          x: clone.x + (ev.dx || 0) * 0.5, y: clone.y + 1.38, z: clone.z + (ev.dz || 0) * 0.5,
          dx: ev.dx || 0, dy: ev.dy || 0, dz: ev.dz || -1
        });
      } else if (ev.type === "place") {
        hudMeta.spawnPlatform({
          ownerId: clone.ownerId, pieceId: ev.pieceId, text: ev.text || "과거 발판",
          x: ev.x, y: ev.y, z: ev.z, yaw: ev.yaw || 0
        });
      } else if (ev.type === "elev_call" && (game.mode === "solo" || mp.isHost())) {
        sharedElev.requestCallFromHall(ev.floor);
      } else if (ev.type === "elev_in" && (game.mode === "solo" || mp.isHost())) {
        sharedElev.requestFloorInside(ev.dest);
      }
    });
  }

  // 9) 솔로 AI 라이벌 & 원격 RB-Y1 센티넬 업데이트
  if (game.mode === "solo" && inPlay) {
    soloAi.update(dt * timeMul, elapsed, loopSec, camFloor1F, player, {
      onAiThrow: (ai, pieceId, dx, dy, dz) => {
        hudMeta.spawnProjectile({
          ownerId: "__ai__", ownerNick: ai.nick, isMine: false,
          pieceId, text: HUD_PIECES[pieceId].label,
          x: ai.x + dx * 0.5, y: ai.y + 1.38, z: ai.z + dz * 0.5, dx, dy, dz
        });
      },
      onAiHack: (ht) => applyHotelHack(ht, "__ai__", soloAi.nick, player.x + 2.5, player.z)
    });
  }

  // 원격 RB-Y1 센티넬 추적
  if (sentinelRby1.active) {
    const myId = mp.getMyId() || "me";
    const targetMe = sentinelRby1.ownerId !== myId ? player : (game.mode === "solo" ? soloAi : null);
    sentinelRby1.update(dt, elapsed, camFloor1F, targetMe, (ownerId) => {
      if (ownerId !== myId) {
        receiveSenseAttack("vision", ownerId, "원격 RB-Y1", 20);
      } else if (game.mode === "solo") {
        game.score += 20;
        audio.play("score");
        showToast("🤖 원격 RB-Y1이 AI 라이벌을 타격했습니다! (+20점)", 1800);
        updateHud();
      }
    });
  }

  // 10) 멀티 원격 플레이어 보간
  if (game.mode === "multi") {
    mp.sendMyState({
      joinedAt: game.joinedAt, x: player.x, y: player.y, z: player.z,
      vx: player.vx, vz: player.vz, yaw: player.yaw, pitch: player.pitch,
      score: game.score, hp: game.hp, inCctv: game.cctv.active
    }, false);
    const alpha = 1 - Math.exp(-15 * dt);
    const sNow = mp.serverNow();
    mp.getPlayers().forEach((p, id) => {
      if (id === mp.getMyId()) return;
      const rec = ensureRemoteMesh(id);
      const age = Math.max(0, Math.min(0.25, (sNow - (p.t || sNow)) / 1000));
      const tx = (p.x || 0) + (p.vx || 0) * age, ty = p.y || 0, tz = (p.z || 0) + (p.vz || 0) * age;
      if (Math.abs(tx - (p.curX ?? tx)) > 20) { p.curX = tx; p.curY = ty; p.curZ = tz; }
      else { p.curX = (p.curX ?? tx) + (tx - (p.curX ?? tx)) * alpha; p.curY = (p.curY ?? ty) + (ty - (p.curY ?? ty)) * alpha; p.curZ = (p.curZ ?? tz) + (tz - (p.curZ ?? tz)) * alpha; }
      const spd = Math.hypot(p.vx || 0, p.vz || 0);
      if (spd > 0.14) p.walkPhase = (p.walkPhase || 0) + dt * 11;
      const sameFl = (p.curX > 80) === camFloor1F;
      rec.mesh.visible = sameFl;
      if (sameFl) {
        rec.mesh.position.set(p.curX, p.curY || 0, p.curZ);
        rec.mesh.rotation.y = p.yaw || 0;
        animateParadoxAvatar(rec.mesh, p.walkPhase || 0, spd > 0.14, elapsed);
      }
    });
  }

  // 11) HUD 투사체 & 발판 물리 + 명중 판정 (본체 +30점 & 감각 강탈 / 과거 잔상 파괴 +15점!)
  hudMeta.update(dt, camFloor1F, (x, z, r, y) => collidesAt(x, z, r, y), (proj) => {
    const myId = mp.getMyId() || "me";
    // A. 적 투사체가 나한테 명중!
    if (!proj.isMine && (player.x > 80 ? 1 : 34) === proj.floor) {
      if (Math.hypot(proj.x - player.x, proj.z - player.z) < 0.58 && Math.abs(proj.y - (player.y + 1.0)) < 0.95) {
        receiveSenseAttack(proj.info.sense, proj.ownerId, proj.ownerNick, 24);
        if (game.mode === "solo") soloAi.score += 20;
        return true;
      }
    }
    // B. 내 투사체(또는 내 과거 클론의 투사체!)가 솔로 AI 명중!
    if (proj.isMine && game.mode === "solo" && soloAi.active && (soloAi.x > 80 ? 1 : 34) === proj.floor) {
      if (Math.hypot(proj.x - soloAi.x, proj.z - soloAi.z) < 0.62 && Math.abs(proj.y - (soloAi.y + 1.0)) < 0.95) {
        game.score += 30;
        if (proj.info.sense === "blackout") game.sense.superLightUntil = performance.now() + 5000;
        audio.play("score");
        showToast(`💥 AI 명중! (+30점 · ${proj.info.desc})`, 1800);
        updateHud();
        return true;
      }
    }
    // C. 내 투사체가 멀티 상대 명중!
    if (proj.isMine && game.mode === "multi") {
      let hitP = false;
      mp.getPlayers().forEach((p, id) => {
        if (hitP || id === myId) return;
        const px = p.curX ?? p.x, py = p.curY ?? p.y ?? 0, pz = p.curZ ?? p.z;
        if ((px > 80 ? 1 : 34) !== proj.floor) return;
        if (Math.hypot(proj.x - px, proj.z - pz) < 0.62 && Math.abs(proj.y - (py + 1.0)) < 0.95) {
          hitP = true;
          game.score += 30;
          if (proj.info.sense === "blackout") game.sense.superLightUntil = performance.now() + 5000;
          mp.sendEvent({ type: "sense_hit", targetId: id, sense: proj.info.sense, dmg: 25 });
          audio.play("score");
          showToast(`💥 [${p.nick}] 명중! (+30점 · ${proj.info.desc})`, 2000);
          updateHud();
        }
      });
      if (hitP) return true;
    }
    // D. 적 과거 잔상 클론 파괴 (+15점 — 그 루프 동안 잔상 삭제!)
    const clones = timeLoop.getClones();
    for (let i = 0; i < clones.length; i++) {
      const c = clones[i];
      if (!c.alive || c.ownerId === proj.ownerId) continue;
      if ((c.x > 80 ? 1 : 34) !== proj.floor) continue;
      if (Math.hypot(proj.x - c.x, proj.z - c.z) < 0.56 && Math.abs(proj.y - (c.y + 1.0)) < 0.95) {
        timeLoop.shatterClone(c.id);
        if (proj.isMine) {
          game.score += 15;
          audio.play("shatter");
          showToast(`✨ 과거 잔상 [${c.nick} L${c.loopIdx}] 분쇄! (+15점)`, 1800);
          if (game.mode === "multi") mp.sendEvent({ type: "shatter_clone", cloneId: c.id });
          updateHud();
        }
        return true;
      }
    }
    return false;
  });

  // 12) 3D 이름표 렌더링
  const activeLabels = new Set();
  if (mySelfMesh.visible) {
    showLabel("__me__", player.x, player.y + 1.85, player.z, "🔵 내 몸 (조종 중!)", "mine");
    activeLabels.add("__me__");
  }
  if (game.mode === "solo" && soloAi.active && soloAi.mesh.visible) {
    showLabel("__ai__", soloAi.x, soloAi.y + 1.85, soloAi.z, `🔴 ${soloAi.nick} (${soloAi.score}점)`, "enemy");
    activeLabels.add("__ai__");
  }
  if (game.mode === "multi") {
    mp.getPlayers().forEach((p, id) => {
      if (id === mp.getMyId()) return;
      const rec = remoteMeshes.get(id);
      if (rec && rec.mesh.visible) {
        showLabel(id, p.curX, (p.curY || 0) + 1.85, p.curZ, `🔴 ${p.nick} (${p.score || 0}점)${p.inCctv ? " 📹" : ""}`, "enemy");
        activeLabels.add(id);
      }
    });
  }
  paradoxCores.forEach((c) => {
    if (c.taken || !c.mesh.visible) return;
    const d = Math.hypot(c.x - camera.position.x, c.z - camera.position.z);
    if (d < 13) {
      showLabel(`core_${c.id}`, c.x, c.y + 0.55, c.z, c.y > 1.5 ? "⚡ 공중코어 +25 (발판 점프!)" : "⚡ 코어 +25", "core");
      activeLabels.add(`core_${c.id}`);
    }
  });
  timeLoop.getClones().forEach((c) => {
    if (!c.alive || !c.mesh.visible) return;
    showLabel(c.id, c.x, c.y + 1.82, c.z, `${c.isMine ? "⏳ 과거의 나" : `👻 ${c.nick}`} #${c.loopIdx}`, c.isMine ? "mine" : "enemy");
    activeLabels.add(c.id);
  });
  hideUnusedLabels(activeLabels);

  if (tick % 6 === 0 && inPlay) updateHud();
  renderer.render(scene, camera);
}

window.__PARADOX_BOOT_OK__ = true;
try {
  setLoad(3, "패러독스 3416 엔진 초기화 중...");
  bindUI();
  animate();
  loadParadoxMap().catch((err) => {
    console.error("[PARADOX BOOT ERROR]", err);
    setLoad(100, `❌ 로딩 오류: ${err && err.message ? err.message : err}`);
  });
} catch (initErr) {
  console.error("[PARADOX INIT ERROR]", initErr);
  setLoad(100, `❌ 초기화 오류: ${initErr && initErr.message ? initErr.message : initErr}`);
}
