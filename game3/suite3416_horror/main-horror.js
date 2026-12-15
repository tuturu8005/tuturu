import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { loadCoreTexturesAsync, loadExtraTexturesAsync, buildIndoorEnvMap } from "../suite3416/textures.js";
import { initLightPool, updateLightPool } from "../suite3416/light-pool.js";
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

import { createHorrorAudio } from "./horror-audio.js";
import {
  PROP_CATALOG,
  getPropInfo,
  createHorrorRby1Model,
  animateHorrorRby1,
  createPropModel,
  createSurvivorAvatar
} from "./horror-entities.js";
import { createChaosPropManager } from "./horror-props-chaos.js";
import {
  createSharedElevatorController,
  isInsideCabin34,
  isInsideCabin1F,
  isNearCall34,
  isNearCall1F
} from "./horror-elevator.js";
import { createAiSeeker, createSoloAiHiders, HIDER_SPAWNS } from "./horror-ai.js";
import { createHorrorMultiplayer } from "./horror-multiplayer.js";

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

const audio = createHorrorAudio();

// =========================================================================
// 1. 렌더러 · 공포 암전 안개 씬 · 카메라 · 손전등/적색 광학빔
// =========================================================================
const canvas = $("horror-canvas");
const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth < 820;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.0 : 1.2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.88;
renderer.shadowMap.enabled = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050304);
scene.fog = new THREE.FogExp2(0x060304, 0.082);

const camera = new THREE.PerspectiveCamera(
  computeResponsiveFov(window.innerWidth / window.innerHeight, false),
  window.innerWidth / window.innerHeight,
  0.12,
  54
);
camera.rotation.order = "YXZ";

window.addEventListener("resize", () => {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.fov = computeResponsiveFov(aspect, false);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

initLightPool(scene);

const hemi = new THREE.HemisphereLight(0x281e24, 0x0a0708, 0.34);
scene.add(hemi);

// 34F + 1F 공포 붉은 비상등 3기
const emergencyRed1 = new THREE.PointLight(0xff1822, 1.35, 13.0, 1.6);
emergencyRed1.position.set(9.49, 2.52, 5.00);
scene.add(emergencyRed1);

const emergencyRed2 = new THREE.PointLight(0xff1822, 1.45, 15.0, 1.6);
emergencyRed2.position.set(13.80, 2.65, 19.80);
scene.add(emergencyRed2);

const emergencyRed1F = new THREE.PointLight(0xff1822, 1.55, 18.0, 1.5);
emergencyRed1F.position.set(116.5, 3.20, 0.0);
scene.add(emergencyRed1F);

const emergencyRedLobby = new THREE.PointLight(0xff1822, 1.45, 22.0, 1.5);
emergencyRedLobby.position.set(132.5, 3.60, 4.0);
scene.add(emergencyRedLobby);

// 플레이어 손전등 / 공포 RB-Y1 핏빛 스캔 빔
const flashLight = new THREE.SpotLight(0xeef6ff, 2.8, 17.5, Math.PI * 0.28, 0.55, 1.35);
const flashTarget = new THREE.Object3D();
scene.add(flashLight, flashTarget);
flashLight.target = flashTarget;

const playerSelfGlow = new THREE.PointLight(0x94a3b8, 0.45, 3.6, 1.6);
scene.add(playerSelfGlow);

// =========================================================================
// 2. 토스트 & UI 헬퍼
// =========================================================================
let toastT = null;
function showToast(msg, ms = 2800) {
  const box = $("horror-toast");
  if (!box || !msg) return;
  box.textContent = msg;
  box.classList.remove("hidden");
  clearTimeout(toastT);
  toastT = setTimeout(() => box.classList.add("hidden"), ms);
}

function triggerBloodFlash(intense = false) {
  const el = $("blood-flash");
  if (!el) return;
  el.classList.remove("hidden", "intense", "hit");
  void el.offsetWidth;
  el.classList.add(intense ? "intense" : "hit");
  setTimeout(() => el.classList.remove("hit", "intense"), intense ? 680 : 360);
}

function setLoad(pct, msg) {
  const b = $("load-bar"), s = $("load-sub");
  if (b) b.style.width = `${Math.round(pct)}%`;
  if (s && msg) s.textContent = `[${Math.round(pct)}%] ${msg}`;
}

// =========================================================================
// 3. 3416호(ZONE 1~6) + 1층 그랜드 로비(ZONE 7) 재활용 빌드 & 공포 정전 리라이팅!
// =========================================================================
const colliders = [];
const doorsList = [];
let mapReady = false;
let zone6Ref = null;
let zone7Ref = null;
let zoneGroups = {};

const chaosProps = createChaosPropManager(scene, colliders);

function applyHorrorBlackoutPass(rootGroup) {
  if (!rootGroup) return;
  rootGroup.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (!m) return;
      if (m.emissive && m.emissiveIntensity > 0.14) {
        const hex = m.emissive.getHex();
        const keepBright = hex === 0x4de6ff || hex === 0x7f1d1d || hex === 0xdc2626 || hex === 0x38bdf8;
        if (!keepBright) {
          m.emissiveIntensity = Math.min(m.emissiveIntensity * 0.15, 0.10);
        }
      }
      if (m.isMeshBasicMaterial && m.color && !m.map) {
        const c = m.color.getHex();
        if (c !== 0x4de6ff && c !== 0xff2222 && c !== 0x38bdf8) {
          m.color.multiplyScalar(0.26);
        }
      }
    });
  });
}

function updateFloorVisibility(px) {
  const on1F = px > 80.0;
  if (zoneGroups.shell) zoneGroups.shell.visible = !on1F;
  if (zoneGroups.core) zoneGroups.core.visible = !on1F;
  if (zoneGroups.lab) zoneGroups.lab.visible = !on1F;
  if (zoneGroups.clutter) zoneGroups.clutter.visible = !on1F;
  if (zoneGroups.zone2) zoneGroups.zone2.visible = !on1F;
  if (zoneGroups.zone34) zoneGroups.zone34.visible = !on1F;
  if (zoneGroups.zone5) zoneGroups.zone5.visible = !on1F;
  if (zoneGroups.zone6) zoneGroups.zone6.visible = !on1F;
  if (zoneGroups.zone7) zoneGroups.zone7.visible = on1F;
  chaosProps.setFloorVisible(on1F);
}

async function loadHorrorMap() {
  const noopReg = () => {};
  setLoad(6, "3416호 핵심 텍스처 로딩 중...");
  await yieldUI();
  try { scene.environment = buildIndoorEnvMap(renderer); } catch (_) {}
  const tex = await loadCoreTexturesAsync(renderer, (r) => setLoad(8 + r * 22, "핵심 텍스처 디코딩 중..."));

  setLoad(32, "ZONE 1 메인룸 구축 중...");
  await yieldUI();
  const shell = buildRoomShell(scene, tex, noopReg, colliders);
  const core = buildCoreFurniture(scene, tex, noopReg, colliders);
  const props = buildPropsLayers(scene, tex, noopReg, colliders, {});
  // 장식용 정상 RB-Y1 숨김 & 충돌체 제거
  props.labGroup.children.forEach((ch) => {
    if (Math.abs(ch.position.x - 3.26) < 0.2 && Math.abs(ch.position.z - 4.62) < 0.2) ch.visible = false;
  });
  for (let i = colliders.length - 1; i >= 0; i--) {
    const b = colliders[i];
    if (b.minX > 2.7 && b.maxX < 3.9 && b.minZ > 4.0 && b.maxZ < 5.3) colliders.splice(i, 1);
  }
  [shell.shellGroup, core.coreGroup, props.labGroup, props.clutterGroup].forEach(applyHorrorBlackoutPass);

  setLoad(46, "확장 텍스처(34F 복도 + 1F 로비) 디코딩 중...");
  await yieldUI();
  await loadExtraTexturesAsync(renderer, tex, (r) => setLoad(46 + r * 18, "확장 텍스처 디코딩 중..."));

  setLoad(66, "ZONE 2~5 침실 · 현관 · 욕실 구축 중...");
  await yieldUI();
  const zone2 = buildZone2Bedroom(scene, tex, shell, noopReg, colliders, {});
  const zone34 = buildZone34FoyerGuest(scene, tex, shell, noopReg, colliders, {});
  const zone5 = buildZone5Bathroom(scene, tex, shell, noopReg, colliders);
  [zone2.bedGroup, zone34.z34Group, zone5.bathGroup].forEach(applyHorrorBlackoutPass);

  setLoad(78, "ZONE 6 34층 77m 복도 & 34F 엘리베이터 홀 구축 중...");
  await yieldUI();
  zone6Ref = buildZone6Corridor(scene, tex, shell, noopReg, colliders, {});
  applyHorrorBlackoutPass(zone6Ref.z6Group);

  setLoad(88, "ZONE 7 1F 8기 엘리베이터 홀 & 73m 그랜드 로비 구축 중...");
  await yieldUI();
  zone7Ref = buildZone7Lobby(scene, tex, shell, noopReg, colliders, {});
  applyHorrorBlackoutPass(zone7Ref.z7Group);
  zone7Ref.z7Group.visible = false;

  // 실시간 거울 비활성화 (호러 60fps 최적화)
  REAL_MIRRORS.forEach((m) => { m.userData.mirrorActive = false; });

  // 주요 연결 문 개방 + [E] 토글 등록
  const registerDoor = (doorObj, wx, wz, label) => {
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
  if (zone34.mainEntryDoor) registerDoor(zone34.mainEntryDoor, 8.35, 5.00, "3416호 현관문");
  if (zone34.latticeDoor) registerDoor(zone34.latticeDoor, 6.25, 5.75, "게스트 화장실 문");
  if (zone2.bathDoors) zone2.bathDoors.forEach((bd, idx) => registerDoor(bd, 5.52, idx === 0 ? -2.12 : -1.05, "욕실 유리문"));
  if (zone6Ref.serviceDoors) zone6Ref.serviceDoors.forEach((sd) => registerDoor(sd, 10.58, 11.30, "3418 맞은편 화물실 문"));

  // 기존 방 소품들 셔플 등록 + 초기 대혼돈 셔플 1회 실행!
  chaosProps.registerClutterGroups([
    props.clutterGroup,
    zone2.bedClutterGroup,
    zone34.z34ClutterGroup,
    zone5.bathClutterGroup,
    zone6Ref.z6ClutterGroup
  ]);
  chaosProps.shuffleRound(Date.now(), true);

  zoneGroups = {
    shell: shell.shellGroup,
    core: core.coreGroup,
    lab: props.labGroup,
    clutter: props.clutterGroup,
    zone2: zone2.bedGroup,
    zone34: zone34.z34Group,
    zone5: zone5.bathGroup,
    zone6: zone6Ref.z6Group,
    zone7: zone7Ref.z7Group
  };

  updateFloorVisibility(4.55);
  updateLightPool(4.5, 4.9);
  mapReady = true;
  setLoad(100, "✅ 34F + 1F 암전 공포 무대 & 랜덤 오브젝트 셔플 완료!");
  setTimeout(() => {
    $("loading-screen").classList.add("hidden");
    $("lobby-overlay").classList.remove("hidden");
  }, 240);
}

// =========================================================================
// 4. 게임 상태 & 하드코어 술래 난이도 파라미터
// =========================================================================
const game = {
  mode: "none",         // "solo_hider" | "solo_seeker" | "multi"
  phase: "LOBBY",       // "LOBBY" | "HIDE" | "HUNT" | "END"
  phaseEndsAt: 0,
  roundSeed: 0,
  myRole: "hider",      // "hider" | "seeker" | "infected"
  alive: true,
  hp: 100,
  maxHp: 100,
  propId: "extinguisher",
  propYaw: 0,
  locked: false,
  joinedAt: Date.now(),
  attackCd: 0,
  scanCd: 0,
  stunUntil: 0,         // ★ 술래 헛스윙 시 1.8초 서보 과열 경직!
  rebootUntil: 0,       // ★ 술래 HP 0 시 4.0초 강제 재부팅 블라인드!
  nextAutoPingAt: 0,
  attackAnimUntil: 0
};

const player = {
  x: 4.55,
  z: 4.95,
  vx: 0,
  vz: 0,
  yaw: Math.PI * 0.44,
  pitch: -0.04,
  bob: 0,
  moving: false
};

const myPropRoot = new THREE.Group();
scene.add(myPropRoot);
let myPropMesh = null;

function setMyPropVisual(propId) {
  if (myPropMesh) myPropRoot.remove(myPropMesh);
  game.propId = propId;
  const info = getPropInfo(propId);
  game.maxHp = info.hp;
  game.hp = Math.min(game.hp, info.hp);
  myPropMesh = createPropModel(propId);
  myPropRoot.add(myPropMesh);
  syncPropPickerUI();
  updateHud();
}
setMyPropVisual("extinguisher");

const remoteMeshes = new Map();
function ensureRemoteMesh(id, p) {
  let rec = remoteMeshes.get(id);
  const wantType = p.role === "seeker" ? "seeker" : (p.role === "infected" ? "infected" : (p.propId ? `prop:${p.propId}` : "human"));
  if (rec && rec.type === wantType) return rec;
  if (rec) scene.remove(rec.mesh);

  let mesh;
  if (wantType === "seeker") mesh = createHorrorRby1Model(1.06);
  else if (wantType === "infected") mesh = createHorrorRby1Model(0.76);
  else if (wantType.startsWith("prop:")) mesh = createPropModel(p.propId);
  else mesh = createSurvivorAvatar();

  scene.add(mesh);
  rec = { type: wantType, mesh };
  remoteMeshes.set(id, rec);
  return rec;
}
function clearRemoteMeshes() {
  remoteMeshes.forEach((r) => scene.remove(r.mesh));
  remoteMeshes.clear();
}

const aiSeeker = createAiSeeker(scene);
const aiHiders = createSoloAiHiders(scene);

const pingWaves = [];
function spawnPingWave(x, z, color = 0x38bdf8) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.28, 24),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, 0.12, z);
  scene.add(ring);
  pingWaves.push({ mesh: ring, t: 0 });
}

// =========================================================================
// 5. 실시간 공유 엘리베이터 + 싱가포르 RTDB 멀티 연동!
// =========================================================================
let sharedElev = null;

const mp = createHorrorMultiplayer({
  onPlayersChanged(playersMap, hostId) {
    renderMultiLobbyPlayers(playersMap, hostId);
    remoteMeshes.forEach((r, id) => {
      if (!playersMap.has(id)) {
        scene.remove(r.mesh);
        remoteMeshes.delete(id);
      }
    });
    updateHud();
  },
  onElevatorChanged(elevData) {
    if (game.mode === "multi" && sharedElev) {
      sharedElev.applyRemoteState(elevData);
    }
  },
  onStateChanged(st) {
    if (game.mode !== "multi") return;
    const prevPhase = game.phase;
    game.phase = st.phase || "LOBBY";
    game.phaseEndsAt = st.phaseEndsAt || 0;

    if (st.roundSeed && st.roundSeed !== game.roundSeed) {
      game.roundSeed = st.roundSeed;
      const cnt = chaosProps.shuffleRound(st.roundSeed, true);
      showToast(`🎲 [매판 랜덤 셔플] 34F+1F 전역 소품 ${cnt}종이 완전히 뒤섞였습니다!`, 3200);
    }

    if (game.phase === "LOBBY") {
      $("lobby-overlay").classList.remove("hidden");
      $("result-overlay").classList.add("hidden");
      $("blindfold-overlay").classList.add("hidden");
      return;
    }

    if (prevPhase !== game.phase) {
      $("lobby-overlay").classList.add("hidden");
      $("result-overlay").classList.add("hidden");

      if (game.phase === "HIDE") {
        const isSeeker = st.seekerId === mp.getMyId();
        startRoleSetup(isSeeker ? "seeker" : "hider");
        showToast(isSeeker
          ? "🤖 당신은 [공포 RB-Y1 술래]! (하드코어: 헛스윙 시 경직·-15HP / 30초 뒤 사냥 개시)"
          : "🦎 당신은 [메챠카멜레온]! 30초 안에 뒤섞인 소품 틈에 위장하거나 엘베로 1F 도주하세요!", 5000);
      } else if (game.phase === "HUNT") {
        $("blindfold-overlay").classList.add("hidden");
        audio.play("spot");
        showToast("🚨 정전 사냥 개시! 실시간 공용 엘리베이터로 34F↔1F를 오가며 술래잡기가 시작됩니다!", 4400);
        game.nextAutoPingAt = performance.now() + 36000;
      } else if (game.phase === "END") {
        $("blindfold-overlay").classList.add("hidden");
        showEndResult(st.winner === "seeker" ? "🤖 공포 RB-Y1 승리!" : "🦎 메챠카멜레온 생존자 승리!",
          st.winner === "seeker" ? "34F와 1F의 모든 생존자가 포획되었습니다." : "생존자가 3분 동안 끝까지 들키지 않고 살아남았습니다!");
      }
      updateHud();
    }
  },
  onHitReceived(ev) {
    if (!game.alive || game.myRole !== "hider") return;
    applyDamageToMe(ev.dmg || 45, ev.fromNick || "공포 RB-Y1");
  },
  onPingReceived(ev) {
    const myOn1F = player.x > 80;
    const evOn1F = (ev.x || 0) > 80;
    if (myOn1F !== evOn1F) return; // 같은 층일 때만 근접 전자음 청취!
    const d = Math.hypot((ev.x || 0) - player.x, (ev.z || 0) - player.z);
    if (d <= 16.5) {
      spawnPingWave(ev.x, ev.z, 0xff3b3b);
      audio.play("ping");
      if (game.myRole === "seeker" || game.myRole === "infected") {
        showToast(`📡 근처 어딘가에서 미세한 전자음 핑! (약 ${Math.round(d)}m)`, 2000);
      }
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
    player.x = nx;
    player.z = nz;
    player.yaw = (player.yaw + Math.PI) % (Math.PI * 2); // 34F(+Z문) <-> 1F(-Z문) 180도 자동 정렬!
    updateFloorVisibility(player.x);
    if (game.mode === "solo_seeker") aiHiders.syncVisibility(newFloor === 1);
    audio.play("door");
    pushMyMultiPacket(true);
    showToast(
      newFloor === 1
        ? "🛗 [1F 그랜드 로비 도착!] 문이 열립니다 — 누가 앞에 서 있을지 모릅니다!"
        : "🛗 [34F 스위트층 도착!] 문이 열립니다 — 복도를 경계하세요!",
      3600
    );
  },
  onToast: (m) => showToast(m, 2600),
  audio
});

function renderMultiLobbyPlayers(playersMap, hostId) {
  const list = $("multi-player-list");
  const startBtn = $("btn-multi-start");
  const waitTxt = $("multi-wait-note");
  if (!list) return;
  const arr = Array.from(playersMap.values());
  list.innerHTML = arr.map((p) => {
    const isMe = p.id === mp.getMyId();
    const isHost = p.id === hostId;
    return `<div class="mp-chip ${isMe ? "me" : ""}">${isHost ? "👑 " : ""}${p.nick || "생존자"}${isMe ? " (나)" : ""}</div>`;
  }).join("") || `<div class="mp-empty">접속 대기 중...</div>`;

  const amHost = mp.isHost();
  if (startBtn) {
    startBtn.classList.toggle("hidden", !amHost);
    startBtn.disabled = arr.length < 2;
    startBtn.textContent = arr.length >= 2 ? `🔥 게임 시작 (${arr.length}명 · 랜덤 셔플)` : `⏳ 최소 2명 필요 (현재 ${arr.length}명)`;
  }
  if (waitTxt) {
    waitTxt.textContent = amHost
      ? "방장입니다. 시작 시 34F+1F 오브젝트 82개가 매판 완전 랜덤 셔플됩니다!"
      : "방장이 게임을 시작할 때까지 대기 중입니다...";
  }
}

// =========================================================================
// 6. 역할 초기화 · 데미지 · 감염 · UI 갱신
// =========================================================================
function startRoleSetup(role) {
  game.myRole = role;
  game.alive = true;
  game.locked = false;
  game.attackCd = 0;
  game.scanCd = 0;
  game.stunUntil = 0;
  game.rebootUntil = 0;

  if (role === "seeker" || role === "infected") {
    game.hp = 100;
    game.maxHp = 100;
    myPropRoot.visible = false;
    flashLight.color.setHex(0xff1e2a);
    flashLight.intensity = 3.6;
    playerSelfGlow.color.setHex(0xff1822);
    playerSelfGlow.intensity = 0.72;
    if (role === "seeker") {
      player.x = 4.55; player.z = 4.95; player.yaw = Math.PI * 0.44; player.pitch = -0.04;
      updateFloorVisibility(player.x);
      if (game.phase === "HIDE") $("blindfold-overlay").classList.remove("hidden");
    }
  } else {
    const sp = HIDER_SPAWNS[Math.floor(Math.random() * HIDER_SPAWNS.length)];
    player.x = sp.x; player.z = sp.z; player.yaw = Math.random() * Math.PI * 2; player.pitch = -0.05;
    updateFloorVisibility(player.x);
    myPropRoot.visible = true;
    const info = getPropInfo(game.propId);
    game.maxHp = info.hp;
    game.hp = info.hp;
    flashLight.color.setHex(0xdbeafe);
    flashLight.intensity = 2.4;
    playerSelfGlow.color.setHex(0x64748b);
    playerSelfGlow.intensity = 0.42;
    $("blindfold-overlay").classList.add("hidden");
  }

  const isHunter = role === "seeker" || role === "infected";
  $("prop-dock").classList.toggle("hidden", isHunter);
  $("hider-actions").classList.toggle("hidden", isHunter);
  $("seeker-actions").classList.toggle("hidden", !isHunter);
  updateHud();
}

function applyDamageToMe(dmg, attackerName) {
  game.hp = Math.max(0, game.hp - dmg);
  audio.play(game.hp <= 0 ? "jumpscare" : "attack");
  triggerBloodFlash(game.hp <= 0);
  updateHud();

  if (game.hp <= 0) {
    if (game.mode === "solo_hider") {
      game.alive = false;
      game.phase = "END";
      aiSeeker.despawn();
      showEndResult("💀 포획되었습니다...", "공포 RB-Y1의 핏빛 갈퀴에 붙잡혔습니다. 다시 도전하세요!");
    } else if (game.mode === "multi") {
      game.alive = false;
      startRoleSetup("infected");
      showToast(`🩸 ${attackerName}에게 포획됨! 이제 [감염 미니 RB-Y1]으로 남은 생존자를 사냥하세요!`, 5000);
      pushMyMultiPacket(true);
    }
  } else {
    showToast(`🩸 피격! (-${dmg} HP · 남은 체력 ${game.hp}/${game.maxHp})`, 1800);
  }
}

function showEndResult(title, desc) {
  $("res-title").textContent = title;
  $("res-desc").textContent = desc;
  $("result-overlay").classList.remove("hidden");
  if (document.pointerLockElement) document.exitPointerLock();
}

function updateHud() {
  const flTag = player.x > 80 ? "1F" : "34F";
  const roleTag = game.myRole === "seeker"
    ? `🤖 공포 RB-Y1 [${flTag}]`
    : (game.myRole === "infected" ? `🩸 감염 RB-Y1 [${flTag}]` : `🦎 ${getPropInfo(game.propId).emoji} ${getPropInfo(game.propId).name}${game.locked ? " 🔒" : ""} [${flTag}]`);
  $("hud-role").textContent = roleTag;
  $("hud-hp").textContent = `HP ${Math.max(0, Math.round(game.hp))}/${game.maxHp}`;
  $("hud-hp").classList.toggle("danger", game.hp <= 35);

  let aliveCount = 0;
  if (game.mode === "solo_hider") aliveCount = game.alive ? 1 : 0;
  else if (game.mode === "solo_seeker") aliveCount = aiHiders.bots.filter((b) => b.alive).length;
  else if (game.mode === "multi") {
    mp.getPlayers().forEach((p) => { if (p.role === "hider" && p.alive !== false) aliveCount++; });
  }
  $("hud-alive").textContent = `생존 ${aliveCount}명`;

  const lockBtn = $("btn-lock-prop");
  if (lockBtn) {
    lockBtn.classList.toggle("on", game.locked);
    lockBtn.textContent = game.locked ? "🔓 잠금해제" : "🔒 위치잠금";
  }
}

// =========================================================================
// 7. 솔로 & 멀티 라운드 시작 (매 라운드 새 시드로 82개 오브젝트 완전 셔플!)
// =========================================================================
function startSoloHider() {
  audio.startAmbientDrone();
  mp.leaveRoom();
  clearRemoteMeshes();
  aiHiders.clear();
  game.mode = "solo_hider";
  game.phase = "HIDE";
  game.phaseEndsAt = Date.now() + 20000;
  game.roundSeed = Date.now() ^ Math.floor(Math.random() * 999999);
  const cnt = chaosProps.shuffleRound(game.roundSeed, true);
  $("lobby-overlay").classList.add("hidden");
  $("result-overlay").classList.add("hidden");
  startRoleSetup("hider");
  aiSeeker.despawn();
  showToast(`🦎 [솔로 생존] 오브젝트 ${cnt}종 랜덤 셔플 완료! 20초 안에 숨거나 엘베로 1F에 도망치세요!`, 4600);
}

function startSoloSeeker() {
  audio.startAmbientDrone();
  mp.leaveRoom();
  clearRemoteMeshes();
  aiSeeker.despawn();
  game.mode = "solo_seeker";
  game.phase = "HUNT";
  game.phaseEndsAt = Date.now() + 180000; // 3분 안에 34F+1F 뒤섞인 82개 소품 속 5명 색출!
  game.roundSeed = Date.now() ^ Math.floor(Math.random() * 999999);
  const cnt = chaosProps.shuffleRound(game.roundSeed, true);
  $("lobby-overlay").classList.add("hidden");
  $("result-overlay").classList.add("hidden");
  aiHiders.spawn(5, true);
  startRoleSetup("seeker");
  aiHiders.syncVisibility(false);
  audio.play("spot");
  showToast(`🤖 [하드코어 술래] 미끼 소품 ${cnt}개 속에 진짜 카멜레온 5명(34F+1F)이 섞여 있습니다! 헛스윙 시 -15HP+경직!`, 5200);
}

function joinMultiLobby() {
  audio.startAmbientDrone();
  aiSeeker.despawn();
  aiHiders.clear();
  const nick = ($("inp-nick").value || "생존자").trim();
  const code = ($("inp-room").value || "3416").trim();
  localStorage.setItem("suite3416_horror_nick", nick);
  game.mode = "multi";
  game.phase = "LOBBY";
  game.joinedAt = Date.now();
  const info = mp.joinRoom(code, nick);
  $("multi-room-code-badge").textContent = `방 코드: ${info.roomCode}`;
  $("multi-lobby-panel").classList.remove("hidden");
  pushMyMultiPacket(true);
  showToast(`🌐 싱가포르 RTDB [${info.roomCode}] 방 접속 완료!`, 2600);
}

function startMultiRoundAsHost() {
  if (!mp.isHost()) return;
  const arr = Array.from(mp.getPlayers().values());
  if (arr.length < 2) return showToast("최소 2명이 접속해야 멀티를 시작할 수 있습니다!");
  const chosenSeeker = arr[Math.floor(Math.random() * arr.length)].id;
  const newSeed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
  // 공용 엘리베이터 34F로 초기화
  mp.setElevatorState({ floor: 34, targetFloor: 34, phase: "IDLE", doorOpenUntil: 0, closeStartAt: 0, moveStartAt: 0, pendingFloor: 0, seq: Date.now() % 100000 });
  mp.setRoomState({
    phase: "HIDE",
    hostId: mp.getMyId(),
    seekerId: chosenSeeker,
    roundSeed: newSeed,
    phaseEndsAt: mp.serverNow() + 30000, // 30초 숨기(1F 도주 가능!)
    winner: "",
    round: (mp.getState().round || 0) + 1
  });
}

function pushMyMultiPacket(force = false) {
  if (game.mode !== "multi") return;
  mp.sendMyState({
    joinedAt: game.joinedAt,
    x: player.x,
    z: player.z,
    vx: player.vx,
    vz: player.vz,
    yaw: game.myRole === "hider" ? game.propYaw : player.yaw,
    role: game.myRole,
    propId: game.myRole === "hider" ? game.propId : "",
    locked: game.locked,
    alive: game.alive,
    hp: game.hp,
    attacking: performance.now() < game.attackAnimUntil
  }, force);
}

// =========================================================================
// 8. ★ 하드코어 술래 액션 (정밀 판정 · 헛스윙 -15HP+1.8초 경직 · 과열 4초 재부팅 · 거짓신호 포함 스캔!) ★
// =========================================================================
function doSeekerAttack() {
  const now = performance.now();
  if (game.myRole !== "seeker" && game.myRole !== "infected") return;
  if (game.phase !== "HUNT" || game.attackCd > 0) return;
  if (now < game.rebootUntil) return showToast("⚠️ 시스템 강제 재부팅 중! 공격 불가", 1000);
  if (now < game.stunUntil) return showToast("⚡ 서보 과열 경직 중!", 900);

  game.attackCd = 1.45;
  game.attackAnimUntil = now + 420;
  audio.play("attack");
  pushMyMultiPacket(true);

  const fwdX = -Math.sin(player.yaw);
  const fwdZ = -Math.cos(player.yaw);
  const myFloor = player.x > 80 ? 1 : 34;
  let hitAny = false;

  if (game.mode === "solo_seeker") {
    aiHiders.bots.forEach((b) => {
      if (!b.alive || b.floor !== myFloor) return;
      const dx = b.x - player.x, dz = b.z - player.z;
      const dist = Math.hypot(dx, dz);
      const dot = dist > 0.01 ? (dx * fwdX + dz * fwdZ) / dist : 1;
      if (dist < 1.95 && dot > 0.62) {
        hitAny = true;
        b.hp -= 50;
        triggerBloodFlash(false);
        if (b.hp <= 0) {
          b.alive = false;
          b.mesh.visible = false;
          audio.play("jumpscare");
          const left = aiHiders.bots.filter((x) => x.alive).length;
          showToast(`🩸 [${b.name}] 포획 성공! (남은 생존자 ${left}명)`, 2600);
          if (left === 0) {
            game.phase = "END";
            showEndResult("🤖 공포 RB-Y1 완벽 사냥 성공!", "34F와 1F의 혼돈 소품 속에서 모든 카멜레온을 찾아냈습니다!");
          }
        } else {
          showToast(`💥 명중! [${b.name}] 정체 노출 (HP ${b.hp})`, 1600);
        }
      }
    });
  } else if (game.mode === "multi") {
    mp.getPlayers().forEach((p, id) => {
      if (id === mp.getMyId() || p.role !== "hider" || p.alive === false) return;
      const px = p.curX ?? p.x, pz = p.curZ ?? p.z;
      if ((px > 80 ? 1 : 34) !== myFloor) return;
      const dx = px - player.x, dz = pz - player.z;
      const dist = Math.hypot(dx, dz);
      const dot = dist > 0.01 ? (dx * fwdX + dz * fwdZ) / dist : 1;
      if (dist < 2.00 && dot > 0.62) {
        hitAny = true;
        mp.sendEvent({ type: "hit", targetId: id, dmg: 50 });
        triggerBloodFlash(false);
        showToast(`🩸 [${p.nick}] 명중! (-50 HP)`, 1800);
      }
    });
  }

  if (!hitAny) {
    // ★ 하드코어 헛스윙 페널티: -15 HP + 1.8초 서보 경직 + HP 0 시 4초 강제 재부팅! ★
    game.hp = Math.max(0, game.hp - 15);
    game.stunUntil = now + 1800;
    triggerBloodFlash(false);
    if (game.hp <= 0) {
      game.rebootUntil = now + 4000;
      game.hp = 60;
      audio.play("jumpscare");
      showToast("💥 [서보 치명적 과열!] 무리한 헛스윙으로 4초간 강제 재부팅(시야 차단)됩니다!", 3800);
    } else {
      showToast(`❌ 헛스윙! 진짜 소품입니다 (-15 HP · 1.8초 과열 경직!)`, 1700);
    }
  }
  updateHud();
}

function doSeekerScan() {
  const now = performance.now();
  if (game.myRole !== "seeker" && game.myRole !== "infected") return;
  if (game.phase !== "HUNT" || game.scanCd > 0 || now < game.rebootUntil) return;

  // ★ 하드코어 스캔: 24초 쿨타임 · 6.5m 좁은 반경 · 가짜 미끼 1~2개도 같이 글리치되는 심리전! ★
  game.scanCd = 24.0;
  audio.play("scan");
  spawnPingWave(player.x, player.z, 0xff2233);

  const myFloor = player.x > 80 ? 1 : 34;
  let realDetected = 0;

  if (game.mode === "solo_seeker") {
    realDetected = aiHiders.checkScanCount(player.x, player.z, myFloor, 6.5);
  } else if (game.mode === "multi") {
    mp.getPlayers().forEach((p, id) => {
      if (id === mp.getMyId() || p.role !== "hider" || p.alive === false) return;
      const px = p.curX ?? p.x, pz = p.curZ ?? p.z;
      if ((px > 80 ? 1 : 34) !== myFloor) return;
      if (Math.hypot(px - player.x, pz - player.z) <= 6.5) {
        const rec = remoteMeshes.get(id);
        if (rec && rec.mesh.userData.scanWire) {
          rec.mesh.userData.scanWire.visible = true;
          setTimeout(() => { if (rec.mesh.userData.scanWire) rec.mesh.userData.scanWire.visible = false; }, 1400);
        }
        realDetected++;
      }
    });
  }

  // 거짓 신호(미끼 소품 1~2개) 동시 글리치 -> 술래가 진짜/가짜를 직접 판별해야 함!
  const fakeDetected = chaosProps.flickerFalsePositives(player.x, player.z, myFloor, 6.5, realDetected > 0 ? 1 : 2);
  showToast(
    realDetected > 0
      ? "🔴 [열원 감지!] 반경 6.5m 내 진짜 생명 반응 있음! (주변 노이즈에 속지 마세요)"
      : (fakeDetected > 0 ? "🟡 [전자 노이즈만 감지] 주변 6.5m 내 생명 반응 없음." : "⚫ [스캔 종료] 반경 6.5m 내 이상 없음."),
    2800
  );
}

function doHiderPing(manual = false) {
  if (game.myRole !== "hider" || !game.alive) return;
  audio.play("ping");
  spawnPingWave(player.x, player.z, 0x38bdf8);
  if (game.mode === "solo_hider") aiSeeker.alertPing(player.x, player.z);
  else if (game.mode === "multi") mp.sendEvent({ type: "ping", x: player.x, z: player.z });
  showToast(manual ? "📡 도발 핑 발신! (근처 술래가 소리를 들었습니다)" : "⚠️ 위장 발열! 미세한 전자음 핑이 새어 나갔습니다...", 2000);
}

// =========================================================================
// 9. [E] 스마트 상호작용: 실시간 공용 엘리베이터 호출/층 이동 우선 + 문 여닫기!
// =========================================================================
function handleInteractAction() {
  const on1F = player.x > 80;
  // 1) 엘리베이터 캐빈 안에 있으면 -> 반대 층(1F ↔ 34F) 버튼 누르기!
  if (!on1F && isInsideCabin34(player.x, player.z)) {
    sharedElev.requestFloorInside(1);
    return;
  }
  if (on1F && isInsideCabin1F(player.x, player.z)) {
    sharedElev.requestFloorInside(34);
    return;
  }
  // 2) 엘리베이터 홀 호출 버튼 앞이면 -> 공용 엘리베이터 호출!
  if (!on1F && isNearCall34(player.x, player.z)) {
    sharedElev.requestCallFromHall(34);
    return;
  }
  if (on1F && isNearCall1F(player.x, player.z)) {
    sharedElev.requestCallFromHall(1);
    return;
  }
  // 3) 그 외에는 가장 가까운 문 여닫기!
  let best = null, bestD = 2.6;
  doorsList.forEach((d) => {
    const dist = Math.hypot(d.x - player.x, d.z - player.z);
    if (dist < bestD) { bestD = dist; best = d; }
  });
  if (!best) return showToast("주변에 조작할 문이나 엘리베이터 버튼이 없습니다.", 1300);
  const o = best.obj;
  audio.play("door");
  if (o.maxAngle !== undefined) {
    const isOpen = Math.abs(o.target) > 0.2;
    o.target = isOpen ? 0 : o.maxAngle;
    showToast(`🚪 ${best.label} ${isOpen ? "닫음" : "열림"}`, 1300);
  } else if (o.targetRatio !== undefined) {
    const isOpen = o.targetRatio > 0.5;
    o.targetRatio = isOpen ? 0 : 1;
    showToast(`🚪 ${best.label} ${isOpen ? "닫음" : "열림"}`, 1300);
  }
}

// =========================================================================
// 10. 입력 컨트롤 (PC WASD/마우스 + 모바일 조이스틱/터치)
// =========================================================================
const keys = {};
const joy = { x: 0, y: 0 };

function collidesAt(nx, nz, radius = 0.21) {
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (b.disabled) continue;
    const cx = Math.max(b.minX, Math.min(nx, b.maxX));
    const cz = Math.max(b.minZ, Math.min(nz, b.maxZ));
    const dx = nx - cx, dz = nz - cz;
    if (dx * dx + dz * dz < radius * radius) return true;
  }
  return false;
}

window.addEventListener("keydown", (e) => {
  if (document.activeElement && document.activeElement.tagName === "INPUT") return;
  keys[e.code] = true;
  if (game.phase !== "HIDE" && game.phase !== "HUNT") return;
  if (e.code === "KeyE") handleInteractAction();
  if (e.code === "KeyC") sharedElev.requestForceClose();
  if (e.code === "KeyO") sharedElev.requestForceOpen();
  if (e.code === "KeyF" && game.myRole === "hider") {
    game.locked = !game.locked;
    audio.play("click");
    updateHud();
    pushMyMultiPacket(true);
  }
  if (e.code === "KeyQ" && game.myRole === "hider") { game.propYaw += Math.PI / 4; pushMyMultiPacket(true); }
  if (e.code === "KeyR") doSeekerScan();
  if (e.code === "Space") {
    if (game.myRole === "hider") doHiderPing(true);
    else doSeekerAttack();
  }
  if (game.myRole === "hider" && e.code.startsWith("Digit")) {
    const n = Number(e.code.replace("Digit", ""));
    const idx = n === 0 ? 9 : n - 1;
    if (PROP_CATALOG[idx]) {
      setMyPropVisual(PROP_CATALOG[idx].id);
      audio.play("morph");
      pushMyMultiPacket(true);
    }
  }
});
window.addEventListener("keyup", (e) => { keys[e.code] = false; });

let lookId = null, lastLX = 0, lastLY = 0, downTime = 0, movedDist = 0;
canvas.addEventListener("pointerdown", (e) => {
  if (game.phase !== "HIDE" && game.phase !== "HUNT") return;
  audio.startAmbientDrone();
  lookId = e.pointerId; lastLX = e.clientX; lastLY = e.clientY;
  downTime = performance.now(); movedDist = 0;
});
window.addEventListener("pointermove", (e) => {
  if (document.pointerLockElement === canvas) {
    player.yaw -= e.movementX * 0.0024;
    player.pitch = Math.max(-1.15, Math.min(1.15, player.pitch - e.movementY * 0.0022));
    return;
  }
  if (e.pointerId !== lookId) return;
  const dx = e.clientX - lastLX, dy = e.clientY - lastLY;
  lastLX = e.clientX; lastLY = e.clientY;
  movedDist += Math.hypot(dx, dy);
  player.yaw -= dx * 0.0046;
  player.pitch = Math.max(-1.15, Math.min(1.15, player.pitch - dy * 0.0042));
});
window.addEventListener("pointerup", (e) => {
  if (e.pointerId !== lookId) return;
  lookId = null;
  if (movedDist < 8 && performance.now() - downTime < 220 && (game.myRole === "seeker" || game.myRole === "infected")) {
    doSeekerAttack();
  }
});

const joyBase = $("joy-base"), joyKnob = $("joy-knob");
let joyId = null;
if (joyBase && joyKnob) {
  const updJoy = (cx, cy) => {
    const r = joyBase.getBoundingClientRect();
    let dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
    const maxR = r.width * 0.36;
    const d = Math.hypot(dx, dy);
    if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    joy.x = dx / maxR; joy.y = dy / maxR;
  };
  joyBase.addEventListener("pointerdown", (e) => { e.stopPropagation(); joyId = e.pointerId; joyBase.setPointerCapture(e.pointerId); updJoy(e.clientX, e.clientY); });
  joyBase.addEventListener("pointermove", (e) => { if (e.pointerId === joyId) updJoy(e.clientX, e.clientY); });
  const endJ = (e) => { if (e.pointerId === joyId) { joyId = null; joyKnob.style.transform = "translate(0,0)"; joy.x = 0; joy.y = 0; } };
  joyBase.addEventListener("pointerup", endJ);
  joyBase.addEventListener("pointercancel", endJ);
}

// =========================================================================
// 11. UI 바인딩 (변신 10종 · 공용 엘베 제어 바 · 로비)
// =========================================================================
function buildPropPickerUI() {
  const dock = $("prop-dock");
  if (!dock) return;
  dock.innerHTML = PROP_CATALOG.map((p) =>
    `<button class="prop-btn" data-prop="${p.id}" title="${p.name} (HP ${p.hp})"><span>${p.emoji}</span><small>${p.name}</small></button>`
  ).join("");
  dock.querySelectorAll(".prop-btn").forEach((b) => {
    b.onclick = () => {
      if (game.myRole !== "hider" || !game.alive) return;
      setMyPropVisual(b.dataset.prop);
      audio.play("morph");
      showToast(`🦎 [${getPropInfo(b.dataset.prop).name}] 변신 완료!`, 1400);
      pushMyMultiPacket(true);
    };
  });
  syncPropPickerUI();
}
function syncPropPickerUI() {
  document.querySelectorAll(".prop-btn").forEach((b) => b.classList.toggle("on", b.dataset.prop === game.propId));
}

function bindUI() {
  $("inp-nick").value = localStorage.getItem("suite3416_horror_nick") || "";
  $("btn-solo-hider").onclick = startSoloHider;
  $("btn-solo-seeker").onclick = startSoloSeeker;
  $("btn-multi-join").onclick = joinMultiLobby;
  $("btn-multi-start").onclick = startMultiRoundAsHost;
  $("btn-multi-leave").onclick = () => {
    mp.leaveRoom(); clearRemoteMeshes(); game.mode = "none";
    $("multi-lobby-panel").classList.add("hidden");
  };

  $("btn-lock-prop").onclick = () => {
    if (game.myRole !== "hider") return;
    game.locked = !game.locked; audio.play("click"); updateHud(); pushMyMultiPacket(true);
  };
  $("btn-rot-prop").onclick = () => {
    if (game.myRole !== "hider") return;
    game.propYaw += Math.PI / 4; audio.play("click"); pushMyMultiPacket(true);
  };
  $("btn-taunt-ping").onclick = () => doHiderPing(true);
  $("btn-door-toggle").onclick = handleInteractAction;
  $("btn-seeker-attack").onclick = doSeekerAttack;
  $("btn-seeker-scan").onclick = doSeekerScan;

  // 공용 엘리베이터 내부 즉시 제어 버튼
  $("btn-elev-go").onclick = () => {
    const on1F = player.x > 80;
    sharedElev.requestFloorInside(on1F ? 34 : 1);
  };
  $("btn-elev-close").onclick = () => sharedElev.requestForceClose();
  $("btn-elev-open").onclick = () => sharedElev.requestForceOpen();

  $("btn-mute").onclick = () => {
    const next = !audio.isMuted(); audio.setMuted(next);
    $("btn-mute").textContent = next ? "🔇" : "🔊";
  };
  $("btn-open-menu").onclick = () => $("lobby-overlay").classList.remove("hidden");
  $("btn-res-retry").onclick = () => {
    $("result-overlay").classList.add("hidden");
    if (game.mode === "solo_hider") startSoloHider();
    else if (game.mode === "solo_seeker") startSoloSeeker();
    else if (game.mode === "multi" && mp.isHost()) startMultiRoundAsHost();
    else $("lobby-overlay").classList.remove("hidden");
  };
  $("btn-res-lobby").onclick = () => {
    $("result-overlay").classList.add("hidden");
    $("lobby-overlay").classList.remove("hidden");
  };
}

// =========================================================================
// 12. 메인 60fps 공포 게임 루프
// =========================================================================
const clock = new THREE.Clock();
let tick = 0;

function animate() {
  requestAnimationFrame(animate);
  if (!mapReady) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  const nowMs = performance.now();
  tick++;

  const on1F = player.x > 80.0;

  // 1) 문 애니메이션
  doorsList.forEach(({ obj }) => {
    if (obj.maxAngle !== undefined) {
      const diff = obj.target - obj.angle;
      if (Math.abs(diff) > 0.005) {
        obj.angle += diff * Math.min(1, dt * 6.5);
        if (obj.pivot) obj.pivot.rotation.y = obj.angle;
      }
      if (obj.colBox) obj.colBox.disabled = Math.abs(obj.angle) > 0.72;
    } else if (obj.targetRatio !== undefined) {
      const diff = obj.targetRatio - obj.openRatio;
      if (Math.abs(diff) > 0.005) {
        obj.openRatio += diff * Math.min(1, dt * 6.5);
        if (obj.syncCollider) obj.syncCollider();
      }
    }
  });

  // 2) 실시간 공용 엘리베이터 업데이트 & HUD 표시!
  const elevInfo = sharedElev.update(dt, player.x, player.z, on1F);
  const elevStatusEl = $("elev-status-text");
  const elevCabCtrl = $("elev-cabin-controls");
  const doorBtn = $("btn-door-toggle");
  if (elevStatusEl) {
    const st = elevInfo.state;
    const statusStr = st.phase === "MOVING"
      ? `🛗 공용 엘베 ${elevInfo.dirArrow}${elevInfo.dispFloor}F 운행 중`
      : (st.phase === "DOOR_OPEN" ? `🛗 공용 엘베 ${st.floor}F 문 열림` : `🛗 공용 엘베 ${st.floor}F 대기`);
    elevStatusEl.textContent = statusStr;
  }
  if (elevCabCtrl) {
    elevCabCtrl.classList.toggle("hidden", !elevInfo.inCabin);
    if (elevInfo.inCabin) {
      $("btn-elev-go").textContent = on1F ? "▲ 34F 이동" : "▼ 1F 이동";
    }
  }
  if (doorBtn) {
    if (elevInfo.inCabin) doorBtn.textContent = on1F ? "🛗 34F [E]" : "🛗 1F [E]";
    else if ((!on1F && isNearCall34(player.x, player.z)) || (on1F && isNearCall1F(player.x, player.z))) doorBtn.textContent = "🛗 엘베호출 [E]";
    else doorBtn.textContent = "🚪 문 [E]";
  }

  // 3) 페이즈 타이머 & 승패 판정
  const inRound = game.phase === "HIDE" || game.phase === "HUNT";
  if (inRound) {
    const nowEpoch = game.mode === "multi" ? mp.serverNow() : Date.now();
    const leftSec = Math.max(0, Math.ceil((game.phaseEndsAt - nowEpoch) / 1000));
    const mm = String(Math.floor(leftSec / 60)).padStart(2, "0");
    const ss = String(leftSec % 60).padStart(2, "0");
    $("hud-timer").textContent = game.phase === "HIDE" ? `숨기 ${leftSec}s` : `${mm}:${ss}`;
    const bf = $("blindfold-sec");
    if (bf && game.phase === "HIDE") bf.textContent = `${leftSec}초 후 사냥 개시...`;

    if (leftSec <= 0) {
      if (game.mode === "solo_hider") {
        if (game.phase === "HIDE") {
          game.phase = "HUNT";
          game.phaseEndsAt = Date.now() + 150000;
          aiSeeker.spawn(4.55, 4.95);
          audio.play("spot");
          showToast("🚨 공포 RB-Y1 기동 완료! 엘베 타고 1F까지 쫓아오니 끝까지 살아남으세요!", 4500);
          game.nextAutoPingAt = nowMs + 36000;
        } else if (game.phase === "HUNT") {
          game.phase = "END";
          aiSeeker.despawn();
          showEndResult("🎉 3416호 정전 생존 성공!", "34F와 1F를 넘나드는 공포 RB-Y1의 추격을 따돌리고 살아남았습니다!");
        }
      } else if (game.mode === "solo_seeker" && game.phase === "HUNT") {
        game.phase = "END";
        showEndResult("⏱️ 시간 초과 — 생존자 승리", `아직 ${aiHiders.bots.filter((b) => b.alive).length}명의 카멜레온을 찾지 못했습니다.`);
      } else if (game.mode === "multi" && mp.isHost()) {
        if (game.phase === "HIDE") mp.setRoomState({ phase: "HUNT", phaseEndsAt: mp.serverNow() + 180000 });
        else if (game.phase === "HUNT") mp.setRoomState({ phase: "END", winner: "hider", phaseEndsAt: 0 });
      }
    }

    if (game.mode === "multi" && game.phase === "HUNT" && mp.isHost() && tick % 15 === 0) {
      let aliveHiders = 0;
      mp.getPlayers().forEach((p) => { if (p.role === "hider" && p.alive !== false) aliveHiders++; });
      if (aliveHiders === 0 && mp.getPlayers().size >= 2) mp.setRoomState({ phase: "END", winner: "seeker", phaseEndsAt: 0 });
    }

    // 36초 주기 자동 핑 (하드코어 술래 밸런스)
    if (game.phase === "HUNT" && game.myRole === "hider" && game.alive && nowMs >= game.nextAutoPingAt && game.nextAutoPingAt > 0) {
      game.nextAutoPingAt = nowMs + 36000;
      doHiderPing(false);
    }
  } else {
    $("hud-timer").textContent = "대기실";
  }

  // 술래 과열 재부팅 블라인드 오버레이 표시
  const rebooting = nowMs < game.rebootUntil;
  const rbOv = $("reboot-overlay");
  if (rbOv) {
    rbOv.classList.toggle("hidden", !rebooting);
    if (rebooting) $("reboot-sec").textContent = `서보 과열 재부팅 중... ${((game.rebootUntil - nowMs) / 1000).toFixed(1)}s`;
  }

  // 4) 쿨타임 & 이동
  game.attackCd = Math.max(0, game.attackCd - dt);
  game.scanCd = Math.max(0, game.scanCd - dt);
  const scanBtn = $("btn-seeker-scan");
  if (scanBtn) scanBtn.textContent = game.scanCd > 0 ? `🔴 스캔 ${Math.ceil(game.scanCd)}s` : "🔴 적외선 스캔";

  const stunned = nowMs < game.stunUntil;
  const canMove = inRound && !rebooting && !(game.phase === "HIDE" && game.myRole === "seeker") && !(game.myRole === "hider" && game.locked);
  let mvX = 0, mvZ = 0;
  if (canMove) {
    let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    let r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    if (Math.hypot(joy.x, joy.y) > 0.08) { r = joy.x; f = -joy.y; }
    const mag = Math.hypot(f, r);
    if (mag > 0.05) {
      f /= Math.max(1, mag); r /= Math.max(1, mag);
      let baseSpd = game.myRole === "seeker" ? 3.05 : (game.myRole === "infected" ? 3.20 : 2.90 * getPropInfo(game.propId).speed);
      if (stunned) baseSpd *= 0.35; // 헛스윙 과열 경직 시 이동속도 35%!
      const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
      mvX = (-sin * f + cos * r) * baseSpd;
      mvZ = (-cos * f - sin * r) * baseSpd;
      const rad = game.myRole === "hider" ? getPropInfo(game.propId).radius : 0.22;
      const nx = player.x + mvX * dt;
      const nz = player.z + mvZ * dt;
      if (!collidesAt(nx, player.z, rad)) player.x = nx; else mvX = 0;
      if (!collidesAt(player.x, nz, rad)) player.z = nz; else mvZ = 0;
      player.bob += dt * 9.0;
      if (game.myRole === "hider") game.propYaw = player.yaw;
    }
  }
  player.vx = mvX; player.vz = mvZ;
  player.moving = Math.hypot(mvX, mvZ) > 0.15;

  // 5) 카메라 (술래=1인칭 / 생존자=3인칭 위장 시점) + 엘베 주행 중 미세 진동!
  const rideVib = elevInfo.inCabin && elevInfo.isMoving ? Math.sin(elapsed * 42.0) * 0.003 : 0;
  if (game.myRole === "hider") {
    const info = getPropInfo(game.propId);
    myPropRoot.visible = true;
    myPropRoot.position.set(player.x, 0, player.z);
    myPropRoot.rotation.y = game.propYaw;
    let dist = info.camDist;
    const backX = Math.sin(player.yaw) * Math.cos(player.pitch);
    const backZ = Math.cos(player.yaw) * Math.cos(player.pitch);
    while (dist > 0.45 && collidesAt(player.x + backX * dist, player.z + backZ * dist, 0.12)) dist -= 0.15;
    const camY = Math.max(0.32, Math.min(2.42, info.eyeH + 0.42 - Math.sin(player.pitch) * dist)) + rideVib;
    camera.position.set(player.x + backX * dist, camY, player.z + backZ * dist);
    camera.rotation.set(player.pitch, player.yaw, 0, "YXZ");
  } else {
    myPropRoot.visible = false;
    camera.position.set(player.x, 1.66 + Math.sin(player.bob) * 0.022 + rideVib, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0, "YXZ");
  }

  flashLight.position.copy(camera.position);
  const lookDir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
  flashTarget.position.copy(camera.position).addScaledVector(lookDir, 6.0);
  playerSelfGlow.position.set(player.x, 1.1, player.z);

  // 6) 비상등 & 1F 회전문
  const flick = Math.sin(elapsed * 23.0) * Math.cos(elapsed * 9.7);
  emergencyRed1.intensity = !on1F ? (flick > 0.78 ? 0.25 : 1.35 + Math.sin(elapsed * 2.8) * 0.35) : 0;
  emergencyRed2.intensity = !on1F ? (flick < -0.76 ? 0.30 : 1.45 + Math.cos(elapsed * 2.4) * 0.35) : 0;
  emergencyRed1F.intensity = on1F ? (flick > 0.74 ? 0.35 : 1.65 + Math.sin(elapsed * 2.5) * 0.35) : 0;
  emergencyRedLobby.intensity = on1F ? (flick < -0.72 ? 0.30 : 1.55 + Math.cos(elapsed * 2.1) * 0.35) : 0;
  if (on1F && zone7Ref && zone7Ref.revWings && Array.isArray(zone7Ref.revWings)) {
    zone7Ref.revWings.forEach((rw) => { rw.rotation.y += dt * 0.25; });
  }

  // 7) AI 공포 RB-Y1 업데이트 (엘리베이터 탑승 추적 포함!)
  let nearestKillerDist = 999;
  if (game.mode === "solo_hider" && aiSeeker.active) {
    aiSeeker.update(dt, elapsed, {
      x: player.x, z: player.z, alive: game.alive, moving: player.moving, locked: game.locked, morphed: true
    }, sharedElev, {
      onSpotted: () => { audio.play("spot"); showToast("🚨 발각됐다! 공포 RB-Y1이 당신을 향해 돌진합니다!", 2200); },
      onAttackHit: (dmg) => applyDamageToMe(dmg, "공포 RB-Y1"),
      onAiChangedFloor: (fl) => showToast(`🚨 경고! 공포 RB-Y1이 엘리베이터를 타고 ${fl}F에 도착했습니다!`, 3400)
    });
    if ((aiSeeker.floor === 1) === on1F) {
      nearestKillerDist = Math.hypot(aiSeeker.x - player.x, aiSeeker.z - player.z);
    }
  }

  // 8) 멀티 원격 플레이어 60fps 보간 + 층별 가시성 동기화!
  if (game.mode === "multi") {
    pushMyMultiPacket(false);
    const alpha = 1 - Math.exp(-15 * dt);
    const sNow = mp.serverNow();
    mp.getPlayers().forEach((p, id) => {
      if (id === mp.getMyId()) return;
      const rec = ensureRemoteMesh(id, p);
      const age = Math.max(0, Math.min(0.25, (sNow - (p.t || sNow)) / 1000));
      const tx = (p.x || 0) + (p.vx || 0) * age;
      const tz = (p.z || 0) + (p.vz || 0) * age;
      // 층 전환(34F↔1F 100m 점프) 시 보간 없이 즉시 스냅!
      if (Math.abs(tx - (p.curX ?? tx)) > 20) {
        p.curX = tx; p.curZ = tz;
      } else {
        p.curX = (p.curX ?? tx) + (tx - (p.curX ?? tx)) * alpha;
        p.curZ = (p.curZ ?? tz) + (tz - (p.curZ ?? tz)) * alpha;
      }
      const sameFl = (p.curX > 80) === on1F;
      rec.mesh.visible = sameFl;
      if (!sameFl) return;

      rec.mesh.position.set(p.curX, 0, p.curZ);
      rec.mesh.rotation.y = p.yaw || 0;
      if (p.role === "seeker" || p.role === "infected") {
        animateHorrorRby1(rec.mesh, elapsed, Math.hypot(p.vx || 0, p.vz || 0), !!p.attacking);
        if (game.myRole === "hider") {
          nearestKillerDist = Math.min(nearestKillerDist, Math.hypot(p.curX - player.x, p.curZ - player.z));
        }
      }
    });
  }

  // 9) 근접 심장박동 오디오 + 붉은 비네트
  const vig = $("heartbeat-vignette");
  if (game.myRole === "hider" && game.phase === "HUNT" && nearestKillerDist < 14.0) {
    audio.updateProximityHeartbeat(nowMs, nearestKillerDist);
    const danger = Math.max(0, Math.min(1, 1 - (nearestKillerDist - 2.0) / 12.0));
    if (vig) vig.style.opacity = String((0.15 + danger * 0.72) * (0.75 + 0.25 * Math.sin(elapsed * (5 + danger * 9))));
  } else if (vig) {
    vig.style.opacity = "0";
  }

  // 핑 파동 링
  for (let i = pingWaves.length - 1; i >= 0; i--) {
    const pw = pingWaves[i];
    pw.t += dt * 1.4;
    pw.mesh.scale.setScalar(1 + pw.t * 8.5);
    pw.mesh.material.opacity = Math.max(0, 0.88 * (1 - pw.t));
    if (pw.t >= 1) {
      scene.remove(pw.mesh);
      pw.mesh.geometry.dispose();
      pw.mesh.material.dispose();
      pingWaves.splice(i, 1);
    }
  }

  if (tick % 4 === 0) updateLightPool(player.x, player.z);
  renderer.render(scene, camera);
}

buildPropPickerUI();
bindUI();
animate();
loadHorrorMap().catch((err) => {
  console.error("[HORROR BOOT ERROR]", err);
  setLoad(100, `❌ 로딩 오류: ${err && err.message ? err.message : err}`);
});
