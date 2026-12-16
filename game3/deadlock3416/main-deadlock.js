import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { loadCoreTexturesAsync, loadExtraTexturesAsync, buildIndoorEnvMap } from "../suite3416/textures.js";
import { buildRoomShell } from "../suite3416/room-shell.js";
import { buildCoreFurniture } from "../suite3416/furniture-core.js";
import { buildPropsLayers } from "../suite3416/props-lab-clutter.js";
import { buildZone2Bedroom } from "../suite3416/zone2-bedroom.js";
import { buildZone34FoyerGuest } from "../suite3416/zone34-foyer-guest.js";
import { buildZone5Bathroom } from "../suite3416/zone5-bathroom.js";
import { computeResponsiveFov } from "../suite3416/player-controls.js";
import { REAL_MIRRORS } from "../suite3416/mirror-reflector.js";

import { createDeadlockAudio } from "./deadlock-audio.js?v=2";
import { generateDeadlockCase, METHODS, MOTIVES } from "./deadlock-case.js?v=2";
import { renderVrTimelineFrame } from "./deadlock-vr.js?v=2";
import { getSavedGeminiKey, setSavedGeminiKey, interrogateSuspect } from "./deadlock-ai-chat.js?v=2";
import { createSuspectNpc, animateSuspectNpc, createClueMarker, createCoopInvestigator } from "./deadlock-entities.js?v=2";
import { createDeadlockMultiplayer } from "./deadlock-multiplayer.js?v=2";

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

const audio = createDeadlockAudio();
const MOVE_SPEED = 2.65;

// =========================================================================
// 1. 렌더러 (모바일 발열절전 36fps/0.82x 기본) · 정전 공포 3416호 씬 · 손전등
// =========================================================================
const canvas = $("deadlock-canvas");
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
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x040306);
scene.fog = new THREE.FogExp2(0x0f0d16, 0.022);

const camera = new THREE.PerspectiveCamera(
  computeResponsiveFov(window.innerWidth / window.innerHeight, false),
  window.innerWidth / window.innerHeight,
  0.10,
  26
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

const hemi = new THREE.HemisphereLight(0xeae2f2, 0x7c7084, 1.05);
scene.add(hemi);

const flashLight = new THREE.SpotLight(0xfffaf2, 5.2, 22.0, Math.PI * 0.38, 0.50, 1.05);
const flashTarget = new THREE.Object3D();
scene.add(flashLight, flashTarget);
flashLight.target = flashTarget;

const deadlockRedLight = new THREE.PointLight(0xff1e2d, 1.45, 6.5, 1.6);
deadlockRedLight.position.set(8.05, 1.65, 5.00); // 잠긴 3416호 데드락 출입문 붉은 경고등!
scene.add(deadlockRedLight);

// =========================================================================
// 2. 토스트 & 로딩 UI
// =========================================================================
let toastT = null;
function showToast(msg, ms = 3000) {
  const el = $("dl-toast");
  if (!el || !msg) return;
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.add("hidden"), ms);
}

function setLoad(pct, msg) {
  const b = $("load-bar"), s = $("load-sub");
  if (b) b.style.width = `${Math.round(pct)}%`;
  if (s && msg) s.textContent = `[${Math.round(pct)}%] ${msg}`;
}

// =========================================================================
// 3. 3416호 밀실(ZONE 1~5) 구축 + 데드락 잠금 문 + 관측자 역설 RB-Y1 참조!
// =========================================================================
const colliders = [];
const doorsList = [];
let mapReady = false;
let rby1HeadRef = null;
let rby1LedMatRef = null;
let mainEntryDoorRef = null;
let safeDrawerRef = null;

function applyBlackoutMood(grp) {
  if (!grp) return;
  grp.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m) => {
      if (!m) return;
      if (m.emissive && m.emissiveIntensity > 0.14) {
        const h = m.emissive.getHex();
        if (h !== 0x4de6ff && h !== 0xdc2626 && h !== 0x38bdf8) m.emissiveIntensity = Math.min(m.emissiveIntensity * 0.58, 0.72);
      }
      if (m.isMeshBasicMaterial && m.color && !m.map) {
        const h = m.color.getHex();
        if (h !== 0x4de6ff && h !== 0xff2222) m.color.multiplyScalar(0.75);
      }
    });
  });
}

async function loadSuiteMap() {
  const noopReg = () => {};
  setLoad(8, "3416호 밀실 핵심 텍스처 로딩 중...");
  await yieldUI();
  if (!isMobile) { try { scene.environment = buildIndoorEnvMap(renderer); } catch (_) {} }
  const tex = await loadCoreTexturesAsync(renderer, (r) => setLoad(10 + r * 30, "핵심 텍스처 디코딩 중..."));

  setLoad(44, "ZONE 1 메인룸 · RB-Y1 · 랩 데스크 구축 중...");
  await yieldUI();
  const shell = buildRoomShell(scene, tex, noopReg, colliders);
  const core = buildCoreFurniture(scene, tex, noopReg, colliders);
  const props = buildPropsLayers(scene, tex, noopReg, colliders, {});
  rby1HeadRef = props.rby1Head || null;
  rby1LedMatRef = props.rbyStatusLedMat || null;
  if (core.drawerStates && core.drawerStates.length > 0) safeDrawerRef = core.drawerStates[2] || core.drawerStates[0];
  [shell.shellGroup, core.coreGroup, props.labGroup, props.clutterGroup].forEach(applyBlackoutMood);

  setLoad(62, "침실 · 현관 · 욕실 텍스처 디코딩 중...");
  await yieldUI();
  await loadExtraTexturesAsync(renderer, tex, (r) => setLoad(62 + r * 18, "확장 텍스처 디코딩 중..."));

  setLoad(84, "ZONE 2~5 침실 · 현관 데드락 · 욕실 구축 중...");
  await yieldUI();
  const zone2 = buildZone2Bedroom(scene, tex, shell, noopReg, colliders, {});
  const zone34 = buildZone34FoyerGuest(scene, tex, shell, noopReg, colliders, {});
  const zone5 = buildZone5Bathroom(scene, tex, shell, noopReg, colliders);
  [zone2.bedGroup, zone34.z34Group, zone5.bathGroup].forEach(applyBlackoutMood);

  // ★ 3416호 현관문은 데드락으로 완전 잠금! (추리 성공 시 열림!) ★
  if (zone34.mainEntryDoor) {
    mainEntryDoorRef = zone34.mainEntryDoor;
    mainEntryDoorRef.target = 0;
    mainEntryDoorRef.angle = 0;
    if (mainEntryDoorRef.pivot) mainEntryDoorRef.pivot.rotation.y = 0;
    if (mainEntryDoorRef.colBox) mainEntryDoorRef.colBox.disabled = false;
  }
  // 내부 방 문들은 자유롭게 열어 수색 가능
  const regInnerDoor = (d, x, z, label) => {
    if (!d) return;
    if (d.maxAngle !== undefined) {
      d.target = d.maxAngle; d.angle = d.maxAngle;
      if (d.pivot) d.pivot.rotation.y = d.angle;
      if (d.colBox) d.colBox.disabled = true;
    }
    doorsList.push({ obj: d, x, z, label });
  };
  if (zone34.latticeDoor) regInnerDoor(zone34.latticeDoor, 6.25, 5.75, "게스트 화장실 문");
  if (zone2.bathDoors) zone2.bathDoors.forEach((bd, idx) => regInnerDoor(bd, 5.52, idx === 0 ? -2.12 : -1.05, "욕실 유리문"));

  // 실시간 거울 비활성화 (모바일 쿨링)
  REAL_MIRRORS.forEach((m) => { m.userData.mirrorActive = false; });

  // 데드락 잠금 장치 3D 붉은 키패드 박스 (현관문 바로 앞)
  const kp = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.24, 0.16),
    new THREE.MeshBasicMaterial({ color: 0xff1e2d })
  );
  kp.position.set(8.26, 1.38, 4.95);
  scene.add(kp);

  mapReady = true;
  setLoad(100, "✅ SUITE 3416 : DEADLOCK 준비 완료!");
  setTimeout(() => {
    $("loading-screen").classList.add("hidden");
    $("lobby-overlay").classList.remove("hidden");
  }, 220);
}

// =========================================================================
// 4. 사건 상태 · 3D 용의자/단서 오브젝트 · 방탈출 퍼즐 · 관측자 역설 상태
// =========================================================================
const state = {
  mode: "none",          // "solo" | "multi"
  playing: false,
  caseData: null,
  discovered: new Set(), // 발견한 단서 ID 집합
  puzzles: { rosUnlocked: false, safeUnlocked: false, vrWatchedCrime: false },
  strikesLeft: 2,        // 최종 추리 기회 2회
  escaped: false,
  joinedAt: Date.now(),
  // 모달 & 심문 & VR 상태
  activeModal: null,     // "notebook" | "vr" | "keypad" | "chat" | "deduce" | "ai_key"
  keypadTarget: null,    // "ros" | "safe"
  chatSuspectId: null,
  chatLogs: {},          // suspectId -> [{ who, text, ai }]
  vrMin: 5,
  vrPlaying: false,
  // 관측자 역설 공포 수치 (VR을 볼수록 올라감!)
  paradoxStage: 0,
  flickerUntil: 0,
  nextCreepAt: 0
};

const player = { x: 4.45, z: 4.95, yaw: Math.PI * 0.48, pitch: -0.04, bob: 0 };

const suspectMeshes = new Map(); // id -> THREE.Group
const clueMeshes = new Map();    // id -> THREE.Group
const remoteCoopMeshes = new Map();

function clearCaseEntities() {
  suspectMeshes.forEach((m) => scene.remove(m));
  suspectMeshes.clear();
  clueMeshes.forEach((m) => scene.remove(m));
  clueMeshes.clear();
  clearAllLabels();
}

function loadCaseBySeed(seed) {
  clearCaseEntities();
  const c = generateDeadlockCase(seed);
  state.caseData = c;
  state.discovered = new Set();
  state.puzzles = { rosUnlocked: false, safeUnlocked: false, vrWatchedCrime: false };
  state.strikesLeft = 2;
  state.escaped = false;
  state.chatLogs = {};
  state.vrMin = 5;
  state.vrPlaying = false;
  state.paradoxStage = 0;
  state.nextCreepAt = performance.now() + 26000;

  if (mainEntryDoorRef) {
    mainEntryDoorRef.target = 0;
    mainEntryDoorRef.angle = 0;
    if (mainEntryDoorRef.pivot) mainEntryDoorRef.pivot.rotation.y = 0;
    if (mainEntryDoorRef.colBox) mainEntryDoorRef.colBox.disabled = false;
  }

  // 4명의 3D 용의자 배치
  c.suspects.forEach((sp) => {
    const m = createSuspectNpc(sp);
    scene.add(m);
    suspectMeshes.set(sp.id, m);
    state.chatLogs[sp.id] = [
      { who: sp.name, text: `...3416호 문이 잠겼어. 난 ${sp.role} ${sp.name}이야. 묻고 싶은 게 있으면 빨리 물어봐.`, ai: false }
    ];
  });

  // 6개 3D 물증 마커 배치 (금고 내부 문서는 금고 해제 후 표시!)
  c.clues.forEach((cl) => {
    const m = createClueMarker(cl);
    m.visible = !cl.lockedBySafe;
    scene.add(m);
    clueMeshes.set(cl.id, m);
  });

  player.x = 4.45; player.z = 4.95; player.yaw = Math.PI * 0.48; player.pitch = -0.04;
  $("hud-case-code").textContent = c.caseCode;
  syncProgressHud();
  showToast(`🔍 [${c.caseCode}] 새 사건 생성 완료! 3416호를 수색하고 용의자 4명을 심문하세요.`, 4600);
}

// =========================================================================
// 5. 3D 머리 위 이름표 투영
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
function hideUnusedLabels(setKeys) {
  labelMap.forEach((el, k) => { if (!setKeys.has(k)) el.style.display = "none"; });
}

// =========================================================================
// 6. 싱가포르 RTDB 협동 멀티 연동 (`rooms/deadlock_3416/<code>`)
// =========================================================================
const mp = createDeadlockMultiplayer({
  onPlayersChanged(playersMap, hostId) {
    renderMultiLobby(playersMap, hostId);
    remoteCoopMeshes.forEach((m, id) => {
      if (!playersMap.has(id)) { scene.remove(m); remoteCoopMeshes.delete(id); }
    });
  },
  onCaseStateChanged(st) {
    if (gameModeIsMulti() && st.seed && (!state.caseData || state.caseData.seed !== st.seed)) {
      loadCaseBySeed(st.seed);
      state.playing = true;
      $("lobby-overlay").classList.add("hidden");
      $("result-overlay").classList.add("hidden");
    }
  },
  onClueShared(clueId, info) {
    if (!state.caseData || state.discovered.has(clueId)) return;
    state.discovered.add(clueId);
    const cl = state.caseData.clues.find((x) => x.id === clueId);
    if (cl) {
      const m = clueMeshes.get(clueId);
      if (m) m.visible = false;
      audio.play("clue");
      showToast(`🤝 [${info.by}] 단서 확보 공유: ${cl.title}`, 2800);
      syncProgressHud();
    }
  },
  onPuzzleShared(pz) {
    if (!pz) return;
    if (pz.rosUnlocked && !state.puzzles.rosUnlocked) {
      state.puzzles.rosUnlocked = true;
      showToast("💻 동료가 ROS2 터미널을 해제했습니다! 이제 VR 녹화를 볼 수 있습니다!", 3000);
    }
    if (pz.safeUnlocked && !state.puzzles.safeUnlocked) {
      state.puzzles.safeUnlocked = true;
      const sm = clueMeshes.get("clue_safe_doc");
      if (sm && !state.discovered.has("clue_safe_doc")) sm.visible = true;
      showToast("🔐 동료가 대리석 금고를 열었습니다! 금고 속 기밀 문서를 확인하세요!", 3000);
    }
    if (pz.vrWatchedCrime) state.puzzles.vrWatchedCrime = true;
    syncProgressHud();
  },
  onOutcomeShared(out) {
    if (!out || !state.caseData) return;
    showFinalOutcome(out.win, out.by, out.reason);
  },
  onPingMs(ms) {
    const el = $("hud-ping");
    if (el) el.textContent = `${ms}ms`;
  }
});

function gameModeIsMulti() { return state.mode === "multi"; }

function renderMultiLobby(playersMap, hostId) {
  const list = $("multi-player-list");
  if (!list) return;
  const arr = Array.from(playersMap.values());
  list.innerHTML = arr.map((p) => {
    const isMe = p.id === mp.getMyId();
    return `<div class="mp-chip ${isMe ? "me" : ""}">${p.id === hostId ? "👑 " : ""}${p.nick}${isMe ? " (나)" : ""}</div>`;
  }).join("") || `<div class="mp-empty">접속 중...</div>`;
  const btnNew = $("btn-multi-newcase");
  if (btnNew) btnNew.classList.toggle("hidden", !mp.isHost());
}

// =========================================================================
// 7. 단서 · 방탈출 장치 · 용의자 근접 상호작용 (`[E]` 스마트 탐지!)
// =========================================================================
// ★ v2 시선 방향·조준점 일치 상호작용 탐지 (등 뒤/벽 너머 대상 절대 오선택 안 함!) ★
function isBlockedByWallBetween(x1, z1, x2, z2) {
  const steps = 6;
  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    const mx = x1 + (x2 - x1) * t;
    const mz = z1 + (z2 - z1) * t;
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (b.disabled) continue;
      // 벽체(폭 또는 길이가 긴 구조물)만 시야 차단 검사
      const w = b.maxX - b.minX, d = b.maxZ - b.minZ;
      if (w < 1.2 && d < 1.2) continue;
      if (mx > b.minX + 0.04 && mx < b.maxX - 0.04 && mz > b.minZ + 0.04 && mz < b.maxZ - 0.04) return true;
    }
  }
  return false;
}

function findNearestInteractable() {
  if (!state.caseData || !state.playing) return null;
  const fwdX = -Math.sin(player.yaw);
  const fwdZ = -Math.cos(player.yaw);
  const cands = [];
  const addC = (type, id, x, z, label, maxD = 2.65) => {
    const dx = x - player.x;
    const dz = z - player.z;
    const d = Math.hypot(dx, dz);
    if (d > maxD) return;
    const dot = d > 0.05 ? (dx * fwdX + dz * fwdZ) / d : 1.0;
    // 전방 시야각 안에 있을 때만 후보 채택 (등 뒤 대상은 절대 선택 안 됨!)
    if (dot < (d < 1.05 ? 0.28 : 0.56)) return;
    if (d > 1.0 && isBlockedByWallBetween(player.x, player.z, x, z)) return;
    // 조준점 정중앙(dot→1)과 가까운 대상을 최우선 정렬
    const score = d - dot * 1.45;
    cands.push({ type, id, d, dot, score, label });
  };

  // 1) 미발견 3D 물증
  state.caseData.clues.forEach((cl) => {
    if (state.discovered.has(cl.id)) return;
    if (cl.lockedBySafe && !state.puzzles.safeUnlocked) return;
    addC("clue", cl.id, cl.pos.x, cl.pos.z, `🔎 단서 조사: ${cl.title}`, 2.45);
  });

  // 2) 방탈출 핵심 장치 4개 (ROS2 PC · VR 헤드셋 · 대리석 금고 · 3416 데드락 출입문!)
  addC("ros", "ros", 2.95, 1.56, state.puzzles.rosUnlocked ? "💻 ROS2 터미널 로그 확인" : "💻 ROS2 터미널 잠금 해제 (PIN 필요)", 2.55);
  addC("vr", "vr", 3.45, 1.56, state.puzzles.rosUnlocked ? "🥽 VR 헤드셋 — ZED-M 타임라인 리와인드" : "🥽 VR 헤드셋 (ROS2 해제 후 접속 가능)", 2.45);
  addC("safe", "safe", 5.45, 1.75, state.puzzles.safeUnlocked ? "🔐 대리석 금고 (열림)" : "🔐 동쪽 대리석 하부장 금고 해제 (PIN 필요)", 2.45);
  addC("deadlock", "deadlock", 8.10, 5.00, "🚨 3416 데드락 해제 & 최종 진범 지목", 2.65);

  // 3) 4명의 용의자 심문 (정면에서 바라보는 캐릭터와 100% 일치!)
  state.caseData.suspects.forEach((sp) => {
    addC("suspect", sp.id, sp.pos.x, sp.pos.z, `🗣️ [${sp.name}] 심문하기 (${sp.role})`, 3.10);
  });

  if (!cands.length) return null;
  cands.sort((a, b) => a.score - b.score);
  return cands[0];
}

function triggerNearestInteract() {
  if (state.activeModal || !state.playing || !state.caseData) return;
  const hit = findNearestInteractable();
  if (!hit) return showToast("주변에 조사할 단서·장치·용의자가 없습니다. 빛나는 마커 가까이 다가가세요!", 1800);

  if (hit.type === "clue") {
    const cl = state.caseData.clues.find((x) => x.id === hit.id);
    if (!cl) return;
    state.discovered.add(cl.id);
    const m = clueMeshes.get(cl.id);
    if (m) m.visible = false;
    audio.play("clue");
    if (gameModeIsMulti()) mp.shareClue(cl.id);
    syncProgressHud();
    showToast(`🔎 [단서 확보] ${cl.title} — 수사 수첩에 자동 기록됨!`, 3400);
    openNotebookModal(cl.id);
  } else if (hit.type === "ros") {
    if (state.puzzles.rosUnlocked) {
      openVrModal();
    } else {
      openKeypadModal("ros");
    }
  } else if (hit.type === "vr") {
    if (!state.puzzles.rosUnlocked) {
      audio.play("wrong");
      showToast("🔒 VR ZED-M 녹화가 암호화되어 있습니다! 먼저 책상 ROS2 터미널(PIN)을 해제하세요!", 3200);
    } else {
      openVrModal();
    }
  } else if (hit.type === "safe") {
    if (state.puzzles.safeUnlocked) {
      showToast("🔓 금고가 열려 있습니다. 금고 위의 황금 기밀 문서를 [E]로 조사하세요!", 2400);
    } else {
      openKeypadModal("safe");
    }
  } else if (hit.type === "suspect") {
    openChatModal(hit.id);
  } else if (hit.type === "deadlock") {
    openDeduceModal();
  }
}

// =========================================================================
// 8. 모달 UI (수사 수첩 · VR 리와인드 · 방탈출 키패드 · AI 심문 · 최종 추리 · Gemini 키 설정)
// =========================================================================
function closeAllModals() {
  state.activeModal = null;
  state.vrPlaying = false;
  ["modal-notebook", "modal-vr", "modal-keypad", "modal-chat", "modal-deduce", "modal-aikey"].forEach((id) => {
    const el = $(id); if (el) el.classList.add("hidden");
  });
}

function syncProgressHud() {
  if (!state.caseData) return;
  const total = state.caseData.clues.length;
  const got = state.discovered.size;
  $("hud-progress").textContent = `단서 ${got}/${total} · ROS2 ${state.puzzles.rosUnlocked ? "✅" : "🔒"} · 금고 ${state.puzzles.safeUnlocked ? "✅" : "🔒"} · VR ${state.puzzles.vrWatchedCrime ? "✅" : "⏳"}`;
  const aiBadge = $("hud-ai-badge");
  if (aiBadge) {
    const hasKey = !!getSavedGeminiKey();
    aiBadge.textContent = hasKey ? "✨ Gemini AI ON" : "🧠 내장 추리AI";
    aiBadge.classList.toggle("ai-on", hasKey);
  }
}

// 8A) 수사 수첩 모달
function openNotebookModal(highlightId = null) {
  if (!state.caseData) return;
  closeAllModals();
  state.activeModal = "notebook";
  const c = state.caseData;
  $("nb-case-title").textContent = `${c.caseCode} · 피해자: ${c.victimName} (03:16 데드락)`;
  $("nb-clues-list").innerHTML = c.clues.map((cl) => {
    const found = state.discovered.has(cl.id);
    return `<div class="nb-item ${found ? "found" : "lock"} ${cl.id === highlightId ? "fresh" : ""}">
      <b>${found ? "✅" : "❓"} ${found ? cl.title : `미발견 단서 (${cl.loc})`}</b>
      <p>${found ? cl.summary : (cl.lockedBySafe ? "동쪽 검은 대리석 하부장 금고 내부에 잠겨 있음" : "현장에 직접 가서 [E]로 조사하세요.")}</p>
    </div>`;
  }).join("");
  $("nb-suspects-list").innerHTML = c.suspects.map((sp) =>
    `<div class="nb-sus"><span>${sp.badge} <b>${sp.name}</b> (${sp.role})</span><span class="bpm-pill ${sp.bpm >= 115 ? "hot" : ""}">♥ ${sp.bpm} BPM</span></div>`
  ).join("");
  $("modal-notebook").classList.remove("hidden");
}

// 8B) 방탈출 PIN 키패드 모달 (ROS2 터미널 / 대리석 금고)
function openKeypadModal(target) {
  closeAllModals();
  state.activeModal = "keypad";
  state.keypadTarget = target;
  $("kp-title").textContent = target === "ros" ? "💻 ROS2 터미널 복호화 PIN" : "🔐 동쪽 대리석 금고 비밀번호";
  $("kp-hint").textContent = target === "ros"
    ? "힌트: 메인룸 흰 대형 책상 위 피해자 수첩 메모를 확인하세요."
    : "힌트: 침실 침대 옆 협탁에 찢어진 메모를 확인하세요.";
  $("kp-input").value = "";
  $("kp-err").textContent = "";
  $("modal-keypad").classList.remove("hidden");
  setTimeout(() => $("kp-input").focus(), 60);
}

function submitKeypad() {
  if (!state.caseData || !state.keypadTarget) return;
  const val = ($("kp-input").value || "").trim();
  const want = state.keypadTarget === "ros" ? state.caseData.rosPin : state.caseData.safePin;
  if (val !== want) {
    audio.play("wrong");
    $("kp-err").textContent = "❌ 비밀번호가 일치하지 않습니다. 단서 메모를 다시 확인하세요!";
    return;
  }
  audio.play("unlock");
  if (state.keypadTarget === "ros") {
    state.puzzles.rosUnlocked = true;
    if (gameModeIsMulti()) mp.sharePuzzle({ rosUnlocked: true });
    syncProgressHud();
    closeAllModals();
    showToast("🔓 [ROS2 해제 성공!] 이제 VR 헤드셋으로 ZED-M 녹화 타임라인을 되감을 수 있습니다!", 3600);
    setTimeout(() => openVrModal(), 260);
  } else {
    state.puzzles.safeUnlocked = true;
    if (safeDrawerRef) safeDrawerRef.target = 1;
    const sm = clueMeshes.get("clue_safe_doc");
    if (sm && !state.discovered.has("clue_safe_doc")) sm.visible = true;
    if (gameModeIsMulti()) mp.sharePuzzle({ safeUnlocked: true });
    syncProgressHud();
    closeAllModals();
    showToast("🔓 [대리석 금고 개방!] 금고 안에 나타난 황금 기밀 문서를 [E]로 조사하세요!", 3800);
  }
}

// 8C) VR 헤드셋 · ZED-M 스테레오 타임라인 리와인드 모달!
function openVrModal() {
  if (!state.caseData) return;
  closeAllModals();
  state.activeModal = "vr";
  audio.play("vr");
  // VR을 열 때마다 관측자 역설 단계 상승 -> VR을 벗고 나면 RB-Y1이 고개를 돌리고 쳐다봄!
  state.paradoxStage++;
  $("vr-slider").value = String(state.vrMin);
  $("modal-vr").classList.remove("hidden");
  updateVrView(0);
}

function updateVrView(elapsed = 0) {
  if (!state.caseData || state.activeModal !== "vr") return;
  const ev = renderVrTimelineFrame($("vr-canvas"), state.caseData, state.vrMin, elapsed);
  const hh = state.vrMin >= 60 ? "03" : "02";
  const mm = String(Math.floor(state.vrMin % 60)).padStart(2, "0");
  $("vr-time-readout").textContent = `${hh}:${mm}`;
  if (ev) {
    $("vr-event-title").textContent = ev.title;
    $("vr-event-detail").textContent = ev.detail + (ev.audioNote ? ` [🔊 ${ev.audioNote}]` : "");
    if (ev.isCritical && !state.puzzles.vrWatchedCrime) {
      state.puzzles.vrWatchedCrime = true;
      audio.play("clue");
      if (gameModeIsMulti()) mp.sharePuzzle({ vrWatchedCrime: true });
      syncProgressHud();
      showToast(`🎥 [${state.caseData.crimeTime.label} 결정적 영상 확보!] 이제 용의자에게 VR 녹화를 들이대 보세요!`, 4200);
    }
    if (ev.isHorror) audio.play("servo");
  } else {
    $("vr-event-title").textContent = "정적 · 특이 사항 없음";
    $("vr-event-detail").textContent = "하단 타임라인 바의 붉은 오디오 파형 스파이크 구간으로 이동해 보세요.";
  }
}

// 8D) 하이브리드 AI 용의자 심문 모달 (내장 추궁 AI + 선택형 실시간 Gemini API!)
function openChatModal(suspectId) {
  if (!state.caseData) return;
  const sp = state.caseData.suspects.find((s) => s.id === suspectId);
  if (!sp) return;
  closeAllModals();
  state.activeModal = "chat";
  state.chatSuspectId = suspectId;
  $("chat-sus-name").textContent = `${sp.badge} ${sp.name} (${sp.role})`;
  $("chat-sus-trait").textContent = `특징: ${sp.trait} · 소지품: ${sp.personalItem}`;
  syncChatLogUI(sp);
  $("modal-chat").classList.remove("hidden");
}

function syncChatLogUI(sp) {
  const bpmEl = $("chat-bpm");
  if (bpmEl) {
    bpmEl.textContent = `♥ ${sp.bpm} BPM`;
    bpmEl.classList.toggle("hot", sp.bpm >= 115);
  }
  const box = $("chat-log");
  const logs = state.chatLogs[sp.id] || [];
  box.innerHTML = logs.map((m) =>
    `<div class="chat-msg ${m.who === "나" ? "me" : "sus"}"><b>${m.who}${m.ai ? " ✨" : ""}</b><p>${m.text}</p></div>`
  ).join("");
  box.scrollTop = box.scrollHeight;
}

async function sendInterrogation(qText) {
  if (!state.caseData || !state.chatSuspectId) return;
  const q = String(qText || "").trim();
  if (!q) return;
  const sp = state.caseData.suspects.find((s) => s.id === state.chatSuspectId);
  if (!sp) return;

  const logs = state.chatLogs[sp.id] || (state.chatLogs[sp.id] = []);
  logs.push({ who: "나", text: q, ai: false });
  syncChatLogUI(sp);
  $("chat-input").value = "";
  $("btn-chat-send").disabled = true;

  const res = await interrogateSuspect(sp, q, state.caseData, state.discovered, state.puzzles.vrWatchedCrime);
  logs.push({ who: sp.name, text: res.reply, ai: res.poweredByAi });
  if (res.bpmDelta >= 15) audio.play("bpm");
  else audio.play("click");
  syncChatLogUI(sp);
  $("btn-chat-send").disabled = false;
}

// 8E) 최종 추리 & 3416 데드락 해제 모달
function openDeduceModal() {
  if (!state.caseData) return;
  closeAllModals();
  state.activeModal = "deduce";
  $("ded-strikes").textContent = `남은 추리 기회: ${state.strikesLeft}회 (모두 틀리면 배드엔딩!)`;
  $("sel-culprit").innerHTML = state.caseData.suspects.map((s) => `<option value="${s.id}">${s.badge} ${s.name} (${s.role})</option>`).join("");
  $("sel-method").innerHTML = METHODS.map((m) => `<option value="${m.id}">${m.name}</option>`).join("");
  $("sel-motive").innerHTML = MOTIVES.map((m) => `<option value="${m.id}">${m.name}</option>`).join("");
  $("ded-err").textContent = "";
  $("modal-deduce").classList.remove("hidden");
}

function submitFinalDeduction() {
  if (!state.caseData) return;
  const c = state.caseData;
  const pickC = $("sel-culprit").value;
  const pickM = $("sel-method").value;
  const pickV = $("sel-motive").value;

  const okC = pickC === c.culprit.id;
  const okM = pickM === c.method.id;
  const okV = pickV === c.motive.id;

  if (okC && okM && okV) {
    closeAllModals();
    audio.play("unlock");
    const reason = `진범 [${c.culprit.name}]이(가) ${c.crimeTime.label}에 '${c.motive.name}' 때문에 '${c.method.name}'으로 범행한 진실을 완벽히 밝혀내고 3416호 데드락을 해제했습니다!`;
    if (gameModeIsMulti()) mp.shareOutcome({ win: true, reason });
    showFinalOutcome(true, mp.getMyNick() || "수사관", reason);
  } else {
    state.strikesLeft--;
    audio.play("wrong");
    const matchCnt = (okC ? 1 : 0) + (okM ? 1 : 0) + (okV ? 1 : 0);
    if (state.strikesLeft <= 0) {
      closeAllModals();
      audio.play("jumpscare");
      const reason = `오답으로 데드락이 영구 봉쇄되었고, 정전된 어둠 속에서 진짜 범인 [${c.culprit.name}]과 깨어난 RB-Y1이 당신 뒤로 다가옵니다... (정답: ${c.culprit.name} / ${c.method.name} / ${c.motive.name})`;
      if (gameModeIsMulti()) mp.shareOutcome({ win: false, reason });
      showFinalOutcome(false, mp.getMyNick() || "수사관", reason);
    } else {
      $("ded-strikes").textContent = `남은 추리 기회: ${state.strikesLeft}회 (마지막 기회!)`;
      $("ded-err").textContent = `❌ 추리 불일치! (3개 중 ${matchCnt}개만 일치 — 수첩과 VR 녹화를 다시 확인하세요!)`;
    }
  }
}

function showFinalOutcome(win, solverName, reason) {
  state.escaped = !!win;
  if (win && mainEntryDoorRef) {
    mainEntryDoorRef.target = mainEntryDoorRef.maxAngle;
    if (mainEntryDoorRef.colBox) mainEntryDoorRef.colBox.disabled = true;
  }
  $("res-title").textContent = win ? "🔓 3416호 데드락 해제 — 완벽 탈출!" : "💀 BAD ENDING — 영구 봉쇄";
  $("res-desc").textContent = `${reason}`;
  $("result-overlay").classList.remove("hidden");
}

// =========================================================================
// 9. 입력 컨트롤 (PC WASD + 모바일 멀티터치 조이스틱/드래그/동시 버튼)
// =========================================================================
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

const keys = {};
const joy = { x: 0, y: 0 };

window.addEventListener("keydown", (e) => {
  if (e.code === "Escape" && state.activeModal) { closeAllModals(); return; }
  if (document.activeElement && (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "SELECT")) return;
  keys[e.code] = true;
  if (!state.playing || state.activeModal) return;
  if (e.repeat) return;
  if (e.code === "KeyE") triggerNearestInteract();
  if (e.code === "KeyN" || e.code === "Tab") { e.preventDefault(); openNotebookModal(); }
  if (e.code === "KeyV" && state.puzzles.rosUnlocked) openVrModal();
  if (e.code === "KeyG") openDeduceModal();
});
window.addEventListener("keyup", (e) => { keys[e.code] = false; });

let lookId = null, lastLX = 0, lastLY = 0;
canvas.addEventListener("pointerdown", (e) => {
  if (e.target !== canvas || !state.playing || state.activeModal) return;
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
  $("inp-nick").value = localStorage.getItem("deadlock3416_nick") || "";

  $("btn-solo-play").onclick = () => {
    audio.startDrone();
    mp.leaveRoom();
    remoteCoopMeshes.forEach((m) => scene.remove(m));
    remoteCoopMeshes.clear();
    state.mode = "solo";
    state.playing = true;
    $("lobby-overlay").classList.add("hidden");
    $("result-overlay").classList.add("hidden");
    loadCaseBySeed((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
  };

  $("btn-multi-join").onclick = () => {
    audio.startDrone();
    const nick = ($("inp-nick").value || "수사관").trim();
    const code = ($("inp-room").value || "3416").trim();
    localStorage.setItem("deadlock3416_nick", nick);
    state.mode = "multi";
    state.joinedAt = Date.now();
    const info = mp.joinRoom(code, nick);
    $("multi-room-code-badge").textContent = `협동 수사방: ${info.roomCode}`;
    $("multi-lobby-panel").classList.remove("hidden");
    mp.sendMyPos(player.x, player.z, player.yaw, state.joinedAt, true);
    showToast(`🌐 [${info.roomCode}] 싱가포르 협동 수사방 접속!`, 2400);
  };

  $("btn-multi-newcase").onclick = () => {
    if (!mp.isHost()) return;
    const newSeed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
    mp.setCaseSeed(newSeed);
    state.playing = true;
    $("lobby-overlay").classList.add("hidden");
    $("result-overlay").classList.add("hidden");
  };

  $("btn-multi-leave").onclick = () => {
    mp.leaveRoom(); state.mode = "none";
    $("multi-lobby-panel").classList.add("hidden");
  };

  // 액션 버튼들
  $("btn-act-e").onclick = triggerNearestInteract;
  $("btn-open-nb").onclick = () => openNotebookModal();
  $("btn-open-deduce").onclick = () => openDeduceModal();
  $("btn-open-menu").onclick = () => { closeAllModals(); $("lobby-overlay").classList.remove("hidden"); };

  // 모달 닫기
  document.querySelectorAll(".btn-close-modal").forEach((b) => { b.onclick = closeAllModals; });

  // 키패드 제출
  $("btn-kp-submit").onclick = submitKeypad;
  $("kp-input").onkeydown = (e) => { if (e.key === "Enter") submitKeypad(); };

  // VR 리와인드 제어
  $("vr-slider").oninput = () => { state.vrMin = Number($("vr-slider").value) || 0; updateVrView(clock.elapsedTime); };
  $("btn-vr-prev").onclick = () => { state.vrMin = Math.max(0, state.vrMin - 2); $("vr-slider").value = String(state.vrMin); updateVrView(clock.elapsedTime); };
  $("btn-vr-next").onclick = () => { state.vrMin = Math.min(76, state.vrMin + 2); $("vr-slider").value = String(state.vrMin); updateVrView(clock.elapsedTime); };
  $("btn-vr-play").onclick = () => {
    state.vrPlaying = !state.vrPlaying;
    $("btn-vr-play").textContent = state.vrPlaying ? "⏸ 정지" : "▶ 재생";
  };

  // AI 심문 빠른 추궁 칩 & 자유 입력
  document.querySelectorAll(".q-chip").forEach((b) => {
    b.onclick = () => sendInterrogation(b.dataset.q);
  });
  $("btn-chat-send").onclick = () => sendInterrogation($("chat-input").value);
  $("chat-input").onkeydown = (e) => { if (e.key === "Enter") sendInterrogation($("chat-input").value); };

  // 최종 추리 제출
  $("btn-ded-submit").onclick = submitFinalDeduction;

  // 선택형 Gemini API Key 모달 (sessionStorage 전용, GitHub 절대 미저장!)
  $("hud-ai-badge").onclick = () => {
    closeAllModals();
    state.activeModal = "ai_key";
    $("inp-gemini-key").value = getSavedGeminiKey();
    $("modal-aikey").classList.remove("hidden");
  };
  $("btn-save-aikey").onclick = () => {
    setSavedGeminiKey($("inp-gemini-key").value);
    syncProgressHud();
    closeAllModals();
    showToast(getSavedGeminiKey() ? "✨ 실시간 Gemini AI 자유 심문 모드가 활성화되었습니다!" : "🧠 기본 무료 내장 추리 AI 모드로 전환되었습니다.", 2800);
  };

  // 발열절전 & 음소거
  const syncT = () => {
    const tb = $("btn-thermal");
    tb.textContent = thermalCoolMode ? "❄️절전" : "⚡60fps";
    tb.classList.toggle("cool-on", thermalCoolMode);
  };
  syncT();
  $("btn-thermal").onclick = () => { thermalCoolMode = !thermalCoolMode; applyRendererThermal(); syncT(); };
  $("btn-mute").onclick = () => { const n = !audio.isMuted(); audio.setMuted(n); $("btn-mute").textContent = n ? "🔇" : "🔊"; };

  // 결과창 버튼
  $("btn-res-new").onclick = () => {
    $("result-overlay").classList.add("hidden");
    const newSeed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
    if (gameModeIsMulti() && mp.isHost()) mp.setCaseSeed(newSeed);
    else loadCaseBySeed(newSeed);
  };
  $("btn-res-lobby").onclick = () => {
    $("result-overlay").classList.add("hidden");
    $("lobby-overlay").classList.remove("hidden");
  };
}

// =========================================================================
// 10. 메인 루프 (관측자 역설 RB-Y1 공포 추적 · 단서 펄스 · 협동 동기화 · 36fps 발열 캡)
// =========================================================================
const clock = new THREE.Clock();
let tick = 0;
let lastRenderMs = 0;

function animate() {
  requestAnimationFrame(animate);
  if (!mapReady) return;
  const nowMs = performance.now();
  if (!state.playing && !$("lobby-overlay").classList.contains("hidden")) {
    clock.getDelta();
    return;
  }
  if (thermalCoolMode && nowMs - lastRenderMs < 27) return;
  lastRenderMs = nowMs;

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  tick++;

  // 1) 문 애니메이션 (데드락 해제 시 현관문 서서히 개방!)
  if (mainEntryDoorRef) {
    const d = mainEntryDoorRef.target - mainEntryDoorRef.angle;
    if (Math.abs(d) > 0.005) {
      mainEntryDoorRef.angle += d * Math.min(1, dt * 4.0);
      if (mainEntryDoorRef.pivot) mainEntryDoorRef.pivot.rotation.y = mainEntryDoorRef.angle;
    }
  }

  // 2) 플레이어 이동
  if (state.playing && !state.activeModal) {
    let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    let r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    if (Math.hypot(joy.x, joy.y) > 0.08) { r = joy.x; f = -joy.y; }
    const mag = Math.hypot(f, r);
    if (mag > 0.05) {
      f /= Math.max(1, mag); r /= Math.max(1, mag);
      const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
      const nx = player.x + (-sin * f + cos * r) * MOVE_SPEED * dt;
      const nz = player.z + (-cos * f - sin * r) * MOVE_SPEED * dt;
      if (!collidesAt(nx, player.z)) player.x = nx;
      if (!collidesAt(player.x, nz)) player.z = nz;
      player.bob += dt * 8.5;
    }
  }

  camera.position.set(player.x, 1.58 + Math.sin(player.bob) * 0.015, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0, "YXZ");

  // 3) ★ 관측자 역설 공포 기믹: 꺼져 있어야 할 RB-Y1이 등 뒤에서 조용히 고개를 돌려 당신을 응시! ★
  if (rby1HeadRef && state.playing) {
    const dxR = player.x - 3.26, dzR = player.z - 4.62;
    const lookAngle = Math.atan2(dxR, dzR);
    // 플레이어가 RB-Y1을 안 보고 있거나 VR을 1회 이상 봤으면 서서히 플레이어를 향해 고개가 돌아감!
    const playerFwdX = -Math.sin(player.yaw), playerFwdZ = -Math.cos(player.yaw);
    const toRobotLen = Math.max(0.1, Math.hypot(-dxR, -dzR));
    const facingRobot = ((-dxR) * playerFwdX + (-dzR) * playerFwdZ) / toRobotLen > 0.45;
    if (!facingRobot || state.paradoxStage >= 1) {
      const targetRot = lookAngle + Math.PI * 0.68;
      rby1HeadRef.rotation.y += (Math.max(-1.2, Math.min(1.2, targetRot * 0.45)) - rby1HeadRef.rotation.y) * Math.min(1, dt * (state.paradoxStage >= 2 ? 2.5 : 0.8));
    }
    if (rby1LedMatRef && rby1LedMatRef.emissive) {
      const eerie = state.paradoxStage >= 1 && Math.sin(elapsed * 7.5) > 0.6;
      rby1LedMatRef.emissive.setHex(eerie ? 0xff1122 : 0x0ea5e9);
      rby1LedMatRef.emissiveIntensity = eerie ? 2.2 : 0.35;
    }
    // 가끔씩 정전 깜빡임 + 서보 소리!
    if (nowMs > state.nextCreepAt && !state.activeModal) {
      state.nextCreepAt = nowMs + 28000 + Math.random() * 18000;
      state.flickerUntil = nowMs + 1400;
      audio.play("servo");
      showToast("👁️ ...방금 등 뒤에서 꺼져 있던 RB-Y1의 서보 모터 소리가 들렸다.", 3200);
    }
  }

  // 조명 & 손전등
  const flickering = nowMs < state.flickerUntil;
  flashLight.intensity = flickering ? (Math.sin(elapsed * 65) > 0 ? 0.6 : 4.4) : 5.2;
  flashLight.position.copy(camera.position);
  const lookDir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
  flashTarget.position.copy(camera.position).addScaledVector(lookDir, 6.0);
  deadlockRedLight.intensity = state.escaped ? 0.1 : (1.15 + Math.sin(elapsed * 4.5) * 0.4);

  // 4) VR 자동 재생
  if (state.activeModal === "vr") {
    if (state.vrPlaying) {
      state.vrMin = (state.vrMin + dt * 3.8) % 76.5;
      $("vr-slider").value = String(Math.floor(state.vrMin));
    }
    if (tick % 2 === 0) updateVrView(elapsed);
  }

  // 5) 단서 마커 펄스 + 용의자 NPC 애니메이션 + 이름표 + 상호작용 프롬프트
  const activeLabels = new Set();
  if (state.caseData && state.playing) {
    clueMeshes.forEach((m, cid) => {
      if (!m.visible) return;
      m.userData.diamond.rotation.y = elapsed * 2.4;
      m.userData.diamond.position.y = 0.16 + Math.sin(elapsed * 3.2) * 0.04;
    });
    state.caseData.suspects.forEach((sp) => {
      const m = suspectMeshes.get(sp.id);
      if (!m) return;
      animateSuspectNpc(m, elapsed, sp.bpm, player);
      showLabel(sp.id, sp.pos.x, 1.82, sp.pos.z, `${sp.badge} ${sp.name} (${sp.bpm}♥)`, sp.bpm >= 115 ? "hot" : "");
      activeLabels.add(sp.id);
    });

    if (tick % 3 === 0) {
      const near = findNearestInteractable();
      const prEl = $("interact-prompt");
      if (prEl) {
        prEl.classList.toggle("hidden", !near || !!state.activeModal);
        if (near) prEl.textContent = `[E] ${near.label}`;
      }
    }
  }

  // 6) 멀티 협동 동료 동기화
  if (gameModeIsMulti() && state.playing) {
    mp.sendMyPos(player.x, player.z, player.yaw, state.joinedAt, false);
    const alpha = 1 - Math.exp(-14 * dt);
    mp.getPlayers().forEach((p, id) => {
      if (id === mp.getMyId()) return;
      let m = remoteCoopMeshes.get(id);
      if (!m) { m = createCoopInvestigator(); scene.add(m); remoteCoopMeshes.set(id, m); }
      p.curX = (p.curX ?? p.x) + ((p.x || 3.2) - (p.curX ?? p.x)) * alpha;
      p.curZ = (p.curZ ?? p.z) + ((p.z || 4.8) - (p.curZ ?? p.z)) * alpha;
      m.position.set(p.curX, 0, p.curZ);
      m.rotation.y = p.yaw || 0;
      showLabel(`coop_${id}`, p.curX, 1.84, p.curZ, `🕵️ ${p.nick}`, "coop");
      activeLabels.add(`coop_${id}`);
    });
  }
  hideUnusedLabels(activeLabels);

  renderer.render(scene, camera);
}

window.__DEADLOCK_BOOT_OK__ = true;
try {
  setLoad(3, "수사 엔진 초기화 중...");
  bindUI();
  animate();
  loadSuiteMap().catch((err) => {
    console.error("[DEADLOCK BOOT ERROR]", err);
    setLoad(100, `❌ 로딩 오류: ${err && err.message ? err.message : err}`);
  });
} catch (initErr) {
  console.error("[DEADLOCK INIT ERROR]", initErr);
  setLoad(100, `❌ 초기화 오류: ${initErr && initErr.message ? initErr.message : initErr}`);
}
