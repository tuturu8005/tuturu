// v1.2.2 3D 포아너 스타일 1:1 콜로세움 검술 엔진 (5단계 무컷 인트로 · 12종 종족 포즈 · 3방향 가드/패링/캔슬/가브 · 8점 관통방지 · 3중 시야 카메라)
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { db, rtdb } from "./firebase-config.js";
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { ref, set, update, onValue, onDisconnect, get } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { USER_COLLECTION, saveUserData } from "./auth-rank.js";
import { getSwordInfo, rollNewSword, buildSwordMesh } from "./sword-data.js";
import { DEFAULT_AVATAR } from "./avatar-3d.js";
import { safeKey, formatPresence, setMyActivity, getInboxInvites, openSendInviteModal, acceptDuelInvite, rejectDuelInvite } from "./v12-social.js";
import { sendGlobalChat } from "./global-social.js";
import { showAlert } from "./patch-notes.js";
import { isMuted } from "./sound-engine.js";

const AI_DAILY_REWARD_LIMIT = 10;
const MATCH_DURATION = 60;
const ARENA_RADIUS = 10.5;
const START_HALF_DIST = 3.4; // 시작 거리 6.8 유닛

// v1.2.2: 기존 AI 보상의 1/5 → 추가 소폭 너프 (~20% 추가 하향, 최소 1G)
const AI_REWARD_TABLE = [
  0, 1, 2, 6, 12, 25, 60, 135, 290, 580, 1150,
  2250, 4500, 8300, 15200, 35000, 86000, 200000, 450000, 960000, 2400000,
  5600000, 12800000, 28800000, 64000000, 144000000, 320000000, 720000000, 1600000000, 4000000000, 8000000000
];

const WEAPON_COMBAT_TRAITS = {
  club:     { reach: 1.02, spdM: 0.94, dmgM: 1.15, parryWin: 0.00, tag: "강타 +15%" },
  knife:    { reach: 0.92, spdM: 1.10, dmgM: 0.98, parryWin: 0.02, tag: "쾌속 공속↑" },
  sword:    { reach: 1.06, spdM: 1.00, dmgM: 1.05, parryWin: 0.03, tag: "밸런스 명검" },
  katana:   { reach: 1.12, spdM: 1.06, dmgM: 1.06, parryWin: 0.02, tag: "발도 리치↑" },
  dagger:   { reach: 0.86, spdM: 1.18, dmgM: 0.94, parryWin: 0.00, tag: "초고속 연타" },
  trident:  { reach: 1.24, spdM: 0.94, dmgM: 1.06, parryWin: -0.01, tag: "최장 리치 +24%" },
  scythe:   { reach: 1.18, spdM: 0.92, dmgM: 1.16, parryWin: -0.01, tag: "사신 참격" },
  saber:    { reach: 1.08, spdM: 1.08, dmgM: 1.08, parryWin: 0.02, tag: "광선 쾌검" },
  axe:      { reach: 1.00, spdM: 0.90, dmgM: 1.22, parryWin: 0.00, tag: "파괴 +22%" },
  umbrella: { reach: 1.04, spdM: 1.00, dmgM: 0.96, parryWin: 0.08, tag: "철벽 패링↑↑" },
  leek:     { reach: 1.14, spdM: 1.05, dmgM: 1.02, parryWin: 0.03, tag: "긴 리치·경쾌" },
  fish:     { reach: 1.06, spdM: 1.06, dmgM: 1.04, parryWin: 0.02, tag: "스텝 민첩" }
};
const getWeaponTrait = (fam) => WEAPON_COMBAT_TRAITS[fam] || WEAPON_COMBAT_TRAITS.sword;

const SPECIES_POSE_NAME = {
  human: "기사 경례 발도", shiba: "쾌속 발도술", cat: "도약 할퀴기 세팅", chick: "삐약 점프 검무",
  duck: "뒤뚱 윙크 가드", penguin: "배슬라이드 기립", bear: "대지 포효 세팅", panda: "태극 회전 검무",
  frog: "폴짝 개구리 착지", rabbit: "하이점프 백스텝", fox: "여우불 검기 전개", capybara: "해탈 귤 밸런스"
};

const FALLBACK_NPCS = [
  { nick: "방파제초보", swordLevel: 1, sword: { family: "club", element: "normal" }, avatar: { species: "chick", color: "#facc15", hat: "none" } },
  { nick: "갯벌단검객", swordLevel: 5, sword: { family: "dagger", element: "water" }, avatar: { species: "frog", color: "#22c55e", hat: "straw" } },
  { nick: "우럭사냥꾼", swordLevel: 10, sword: { family: "katana", element: "fire" }, avatar: { species: "shiba", color: "#e59a4b", hat: "beanie" } },
  { nick: "심연검사", swordLevel: 13, sword: { family: "scythe", element: "dark" }, avatar: { species: "cat", color: "#334155", hat: "glasses" } },
  { nick: "태양의기사", swordLevel: 15, sword: { family: "sword", element: "sun" }, avatar: { species: "fox", color: "#ea580c", hat: "crown" } },
  { nick: "동해검호", swordLevel: 17, sword: { family: "katana", element: "ice" }, avatar: { species: "capybara", color: "#a16207", hat: "crown" } }
];

const CAM_MODES = [
  { id: "auto", label: "🎥 자동숄더" },
  { id: "high", label: "🎥 하이뷰" },
  { id: "diag", label: "🎥 대각락온" }
];

const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const easeOutCubic = (t) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
const easeInOutCubic = (t) => { const x = Math.max(0, Math.min(1, t)); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

let mounted = false;
let curUser = null;
let onExitCb = null;
let onUserMutatedCb = null;
let lobbyTab = "ai";
let cachedUsers = [];

let inMatch = false;
let matchRaf = 0;
let roomUnsubs = [];
let myRoomRef = null;
let activeCleanupFn = null;

// === Web Audio 효과음 ===
let sfxCtx = null;
function getAudio() {
  if (!sfxCtx) sfxCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (sfxCtx.state === "suspended") sfxCtx.resume().catch(() => {});
  return sfxCtx;
}

function playDuelSfx(type) {
  if (isMuted()) return;
  try {
    const ac = getAudio(), t = ac.currentTime;
    if (type === "heartbeat") {
      [0, 0.14].forEach((off, i) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(i === 0 ? 78 : 62, t + off);
        o.frequency.exponentialRampToValueAtTime(34, t + off + 0.12);
        g.gain.setValueAtTime(i === 0 ? 0.22 : 0.14, t + off);
        g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.14);
        o.connect(g); g.connect(ac.destination); o.start(t + off); o.stop(t + off + 0.15);
      });
      return;
    }
    if (type === "unsheathe") {
      [980, 1760, 2840].forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(f * 0.7, t);
        o.frequency.exponentialRampToValueAtTime(f * 1.15, t + 0.24);
        g.gain.setValueAtTime(0.08 / (i + 1), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
        o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.28);
      });
      return;
    }
    if (type === "gong") {
      [140, 212, 318, 495].forEach((freq, i) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = i % 2 ? "triangle" : "sawtooth";
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(freq * 0.94, t + 0.65);
        g.gain.setValueAtTime(0.11 / (i + 1), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.68);
        o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.7);
      });
      return;
    }
    if (type === "parry") {
      [1520, 2440, 3820].forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(f * 0.88, t + 0.3);
        g.gain.setValueAtTime(0.17 / (i + 1), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
        o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.34);
      });
      return;
    }
    if (type === "block") {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(620, t); o.frequency.exponentialRampToValueAtTime(240, t + 0.14);
      g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.17);
      return;
    }
    if (type === "swing") {
      const buf = ac.createBuffer(1, ac.sampleRate * 0.14, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const src = ac.createBufferSource(); src.buffer = buf;
      const flt = ac.createBiquadFilter(); flt.type = "bandpass";
      flt.frequency.setValueAtTime(1600, t); flt.frequency.exponentialRampToValueAtTime(420, t + 0.13);
      const g = ac.createGain(); g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      src.connect(flt); flt.connect(g); g.connect(ac.destination); src.start(t);
      return;
    }
    if (type === "hit" || type === "crit" || type === "gb") {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(type === "crit" ? 310 : type === "gb" ? 160 : 210, t);
      o.frequency.exponentialRampToValueAtTime(40, t + (type === "crit" ? 0.24 : 0.16));
      g.gain.setValueAtTime(type === "crit" ? 0.28 : 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.28);
      return;
    }
    if (type === "ko") {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(145, t); o.frequency.exponentialRampToValueAtTime(26, t + 0.55);
      g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.6);
      return;
    }
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(460, t); o.frequency.exponentialRampToValueAtTime(280, t + 0.08);
    g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.1);
  } catch (_) {}
}

function getTodayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getAiUsedToday() {
  if (!curUser) return 0;
  const today = getTodayStr();
  if (!curUser.aiDaily || curUser.aiDaily.date !== today) {
    curUser.aiDaily = { date: today, count: 0 };
  }
  return curUser.aiDaily.count || 0;
}

export async function checkPendingRealDuelPenalty(user) {
  if (!user || !user.activeRealDuel || !user.activeRealDuel.matchId) return false;
  const pen = user.activeRealDuel;
  try {
    const snap = await get(ref(rtdb, `duel_rooms/${pen.matchId}`));
    const room = snap.exists() ? snap.val() : null;
    const isFinishedWin = room && room.winner === user.nickname;
    if (!isFinishedWin) {
      const oldLv = user.swordLevel || 0;
      user.swordLevel = 0;
      user.sword = rollNewSword();
      user.activeRealDuel = null;
      if (user.battleStats) {
        user.battleStats.losses = (user.battleStats.losses || 0) + 1;
        user.battleStats.realLosses = (user.battleStats.realLosses || 0) + 1;
        user.battleStats.streak = 0;
      }
      await saveUserData(user).catch(() => {});
      if (oldLv > 0) {
        await showAlert("💀 이탈 패배 처리", `[${pen.opponent}] 진검승부 도중 이탈하여\n+${oldLv}강 검이 0강으로 초기화되었습니다.`);
        return true;
      }
    } else {
      user.activeRealDuel = null;
      await saveUserData(user).catch(() => {});
    }
  } catch (_) {}
  return false;
}

// === 관절형 3D 포아너 로우폴리 전사 빌더 (12종 종족 + 등 뒤/손 전환 + 8포인트 관통 방지용 리깅) ===
function buildArticulatedFighter3D(cfg = DEFAULT_AVATAR, swordLv = 0, swordMeta = null) {
  const sp = (cfg && cfg.species) || "shiba";
  const mainCol = (cfg && cfg.color) || "#e59a4b";
  const hat = (cfg && cfg.hat) || "none";
  const matCache = [];

  const mkBox = (w, h, d, col, x = 0, y = 0, z = 0) => {
    const mat = new THREE.MeshStandardMaterial({ color: col, flatShading: true, roughness: 0.72, transparent: true, opacity: 1 });
    matCache.push(mat);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    return m;
  };

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.28;
  root.add(bodyPivot);

  const legCol = sp === "panda" ? 0x111827 : (sp === "chick" || sp === "duck" || sp === "penguin") ? 0xf97316 : sp === "human" ? 0x1e3a8a : mainCol;
  const leftLeg = new THREE.Group(); leftLeg.position.set(-0.15, 0.28, 0);
  leftLeg.add(mkBox(0.2, 0.28, 0.2, legCol, 0, -0.14, 0));
  const rightLeg = new THREE.Group(); rightLeg.position.set(0.15, 0.28, 0);
  rightLeg.add(mkBox(0.2, 0.28, 0.2, legCol, 0, -0.14, 0));
  root.add(leftLeg, rightLeg);

  const torsoCol = sp === "human" ? 0x2563eb : mainCol;
  bodyPivot.add(mkBox(0.56, 0.48, 0.42, torsoCol, 0, 0.22, 0));
  if (sp === "penguin" || sp === "shiba" || sp === "fox" || sp === "frog") {
    bodyPivot.add(mkBox(0.36, 0.34, 0.06, sp === "frog" ? 0xbef264 : 0xf8fafc, 0, 0.2, 0.2));
  }

  // 꼬리
  let tailMesh = null;
  if (sp === "shiba" || sp === "cat" || sp === "fox") {
    tailMesh = mkBox(0.16, 0.16, sp === "fox" ? 0.42 : 0.26, sp === "fox" ? 0xf8fafc : mainCol, 0, 0.16, -0.34);
    bodyPivot.add(tailMesh);
  } else if (sp === "rabbit") {
    tailMesh = mkBox(0.16, 0.16, 0.16, 0xffffff, 0, 0.12, -0.28);
    bodyPivot.add(tailMesh);
  }

  // 왼팔
  const armCol = sp === "panda" ? 0x111827 : mainCol;
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.36, 0.36, 0);
  leftArm.add(mkBox(0.16, 0.34, 0.18, armCol, 0, -0.14, 0));
  bodyPivot.add(leftArm);

  // 오른팔 다관절 리깅 (어깨 -> 팔꿈치 -> 손목 -> 검 마운트, 외곽 오프셋으로 관통 최소화)
  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(0.42, 0.36, 0.04);
  rightShoulder.add(mkBox(0.16, 0.22, 0.16, armCol, 0, -0.09, 0));
  bodyPivot.add(rightShoulder);

  const rightElbow = new THREE.Group();
  rightElbow.position.set(0.02, -0.2, 0.02);
  rightElbow.add(mkBox(0.14, 0.22, 0.14, armCol, 0, -0.09, 0));
  rightShoulder.add(rightElbow);

  const rightWrist = new THREE.Group();
  rightWrist.position.set(0, -0.2, 0.04);
  rightElbow.add(rightWrist);

  const handSwordMount = new THREE.Group();
  handSwordMount.position.set(0.05, 0, 0.08);
  rightWrist.add(handSwordMount);

  // 등 뒤 장착 마운트
  const backSwordMount = new THREE.Group();
  backSwordMount.position.set(0.05, 0.24, -0.3);
  backSwordMount.rotation.set(0.08, 0, -0.58);
  bodyPivot.add(backSwordMount);

  // 머리 그룹 (인사 고개 숙이기·들기 독립 회전!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.48, 0);
  bodyPivot.add(headGroup);

  const headCol = sp === "human" ? 0xfed7aa : mainCol;
  headGroup.add(mkBox(0.62, 0.54, 0.56, headCol, 0, 0.24, 0));
  const eyeY = sp === "frog" ? 0.54 : 0.28;
  const eyeZ = sp === "frog" ? 0.18 : 0.29;
  if (sp === "frog") {
    headGroup.add(mkBox(0.18, 0.18, 0.18, mainCol, -0.18, 0.54, 0.12), mkBox(0.18, 0.18, 0.18, mainCol, 0.18, 0.54, 0.12));
  }
  if (sp === "panda") {
    headGroup.add(mkBox(0.16, 0.14, 0.05, 0x111827, -0.15, 0.28, 0.28), mkBox(0.16, 0.14, 0.05, 0x111827, 0.15, 0.28, 0.28));
  }
  const eyeH = sp === "capybara" ? 0.035 : 0.08;
  headGroup.add(mkBox(0.08, eyeH, 0.05, 0x0f172a, -0.15, eyeY, eyeZ), mkBox(0.08, eyeH, 0.05, 0x0f172a, 0.15, eyeY, eyeZ));

  if (sp === "human") headGroup.add(mkBox(0.66, 0.18, 0.6, mainCol, 0, 0.48, -0.02));
  if (sp === "shiba" || sp === "cat" || sp === "fox") {
    const ec = sp === "fox" ? 0x1e293b : mainCol;
    headGroup.add(mkBox(0.16, 0.2, 0.12, ec, -0.21, 0.58, 0), mkBox(0.16, 0.2, 0.12, ec, 0.21, 0.58, 0));
    headGroup.add(mkBox(0.22, 0.14, 0.16, 0xf8fafc, 0, 0.16, 0.32), mkBox(0.08, 0.06, 0.06, sp === "cat" ? 0xf472b6 : 0x0f172a, 0, 0.2, 0.4));
  }
  if (sp === "chick" || sp === "duck" || sp === "penguin") {
    headGroup.add(mkBox(sp === "duck" ? 0.28 : 0.16, 0.09, sp === "duck" ? 0.22 : 0.14, 0xf97316, 0, 0.18, 0.34));
    if (sp === "chick") headGroup.add(mkBox(0.08, 0.14, 0.16, 0xef4444, 0, 0.56, 0.04));
  }
  if (sp === "bear" || sp === "panda") {
    const ec = sp === "panda" ? 0x111827 : mainCol;
    headGroup.add(mkBox(0.18, 0.18, 0.12, ec, -0.25, 0.54, 0), mkBox(0.18, 0.18, 0.12, ec, 0.25, 0.54, 0));
    headGroup.add(mkBox(0.22, 0.15, 0.14, 0xfef3c7, 0, 0.16, 0.3), mkBox(0.08, 0.06, 0.06, 0x0f172a, 0, 0.2, 0.37));
  }
  if (sp === "rabbit") {
    headGroup.add(mkBox(0.14, 0.42, 0.12, mainCol, -0.17, 0.7, 0), mkBox(0.14, 0.42, 0.12, mainCol, 0.17, 0.7, 0));
  }
  if (sp === "capybara") {
    headGroup.add(mkBox(0.12, 0.12, 0.1, mainCol, -0.24, 0.52, -0.05), mkBox(0.12, 0.12, 0.1, mainCol, 0.24, 0.52, -0.05));
    headGroup.add(mkBox(0.32, 0.22, 0.24, 0x78350f, 0, 0.17, 0.34));
    headGroup.add(mkBox(0.18, 0.16, 0.18, 0xf97316, 0, 0.59, 0.05), mkBox(0.06, 0.06, 0.06, 0x22c55e, 0, 0.69, 0.05));
  }

  if (hat === "beanie") {
    headGroup.add(mkBox(0.68, 0.18, 0.62, 0xe11d48, 0, 0.54, 0), mkBox(0.16, 0.16, 0.16, 0xf8fafc, 0, 0.68, 0));
  } else if (hat === "straw") {
    headGroup.add(mkBox(0.95, 0.06, 0.9, 0xeab308, 0, 0.52, 0), mkBox(0.56, 0.18, 0.52, 0xfacc15, 0, 0.62, 0), mkBox(0.58, 0.05, 0.54, 0xdc2626, 0, 0.56, 0));
  } else if (hat === "crown") {
    headGroup.add(mkBox(0.42, 0.16, 0.42, 0xfacc15, 0, 0.6, 0), mkBox(0.1, 0.12, 0.1, 0xef4444, 0, 0.7, 0.14));
  } else if (hat === "glasses") {
    headGroup.add(mkBox(0.58, 0.13, 0.08, 0x0f172a, 0, eyeY, eyeZ + 0.04));
  }

  // 검 메시 생성 (초기 등 뒤 장착, 발도 시 handSwordMount로 이동)
  const swordMesh = buildSwordMesh(THREE, swordLv, swordMeta);
  const swLen = 0.56 + Math.min(swordLv || 0, 30) * 0.036;
  swordMesh.scale.setScalar(1.22);
  backSwordMount.add(swordMesh);

  const bladeTip = new THREE.Object3D();
  bladeTip.position.set(0, swLen * 1.05, 0);
  const bladeBase = new THREE.Object3D();
  bladeBase.position.set(0, 0.12, 0);
  swordMesh.add(bladeTip, bladeBase);

  return {
    root, bodyPivot, headGroup, leftLeg, rightLeg, leftArm,
    rightShoulder, rightElbow, rightWrist, handSwordMount, backSwordMount,
    swordMesh, bladeTip, bladeBase, tailMesh, matCache, species: sp,
    swordLen: swLen * 1.22,
    headRadius: hat === "straw" ? 0.54 : 0.43,
    isDrawn: false,
    setDrawn(drawn) {
      if (this.isDrawn === drawn) return;
      this.isDrawn = drawn;
      if (drawn) {
        handSwordMount.add(swordMesh);
        swordMesh.position.set(0, 0, 0);
        swordMesh.rotation.set(0, 0, 0);
      } else {
        backSwordMount.add(swordMesh);
        swordMesh.position.set(0, 0, 0);
        swordMesh.rotation.set(0, 0, 0);
      }
    },
    setOpacity(alpha) {
      const a = Math.max(0.32, Math.min(1, alpha));
      for (let i = 0; i < matCache.length; i++) {
        matCache[i].opacity = a;
        matCache[i].depthWrite = a > 0.92;
      }
    }
  };
}

// === 8포인트 정밀 관통 방지 솔버 (몸통·머리·모자 캡슐 외곽으로 칼날 5회 반복 밀어내기) ===
const _tmpPt = new THREE.Vector3();
const _tmpLocal = new THREE.Vector3();
const _tmpBase = new THREE.Vector3();
const _tmpTip = new THREE.Vector3();

function solveAntiClipping(rig) {
  if (!rig.isDrawn) return;
  rig.handSwordMount.position.set(0.05, 0, 0.08);
  rig.root.updateMatrixWorld(true);

  const invBody = new THREE.Matrix4().copy(rig.bodyPivot.matrixWorld).invert();
  const torsoR = 0.42;
  const headR = rig.headRadius;

  for (let iter = 0; iter < 5; iter++) {
    rig.bladeBase.getWorldPosition(_tmpBase);
    rig.bladeTip.getWorldPosition(_tmpTip);

    let maxPushX = 0, maxPushZ = 0, pushed = false;
    for (let s = 0; s < 8; s++) {
      const f = s / 7;
      _tmpPt.lerpVectors(_tmpBase, _tmpTip, f);
      _tmpLocal.copy(_tmpPt).applyMatrix4(invBody);

      // 몸통 실린더 검사 (y: -0.05 ~ 0.52)
      if (_tmpLocal.y >= -0.05 && _tmpLocal.y <= 0.52) {
        const d = Math.hypot(_tmpLocal.x, _tmpLocal.z);
        if (d < torsoR) {
          const pen = torsoR - d + 0.04;
          const nx = d > 0.001 ? _tmpLocal.x / d : 1;
          const nz = d > 0.001 ? _tmpLocal.z / d : 0.4;
          maxPushX += nx * pen * 0.55;
          maxPushZ += nz * pen * 0.55;
          pushed = true;
        }
      }
      // 머리+모자 구 검사 (center y: 0.78)
      const dyH = _tmpLocal.y - 0.78;
      const dH = Math.hypot(_tmpLocal.x, dyH, _tmpLocal.z);
      if (dH < headR) {
        const pen = headR - dH + 0.05;
        const nx = dH > 0.001 ? _tmpLocal.x / dH : 1;
        const nz = dH > 0.001 ? _tmpLocal.z / dH : 0.4;
        maxPushX += nx * pen * 0.6;
        maxPushZ += nz * pen * 0.6;
        pushed = true;
      }
    }
    if (!pushed) break;
    rig.rightShoulder.position.x = Math.min(0.68, rig.rightShoulder.position.x + Math.max(0.03, Math.abs(maxPushX) * 0.4));
    rig.rightShoulder.position.z = Math.min(0.42, rig.rightShoulder.position.z + maxPushZ * 0.4);
    rig.handSwordMount.position.x = Math.min(0.32, rig.handSwordMount.position.x + 0.035);
    rig.root.updateMatrixWorld(true);
  }
}

// === 3D 검기 궤적 리본 (프리할당 버퍼) ===
function createSwordRibbon(scene, colorHex) {
  const MAX_SEG = 16;
  const positions = new Float32Array(MAX_SEG * 2 * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const indices = [];
  for (let i = 0; i < MAX_SEG - 1; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  geo.setIndex(indices);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.72,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);

  const history = [];
  const vTip = new THREE.Vector3(), vBase = new THREE.Vector3();

  return {
    mesh,
    reset() { history.length = 0; mesh.visible = false; },
    push(bladeBase, bladeTip, active) {
      if (!active) {
        if (history.length > 0) history.pop();
        if (history.length < 2) { mesh.visible = false; return; }
      } else {
        bladeBase.getWorldPosition(vBase);
        bladeTip.getWorldPosition(vTip);
        history.unshift({ bx: vBase.x, by: vBase.y, bz: vBase.z, tx: vTip.x, ty: vTip.y, tz: vTip.z });
        if (history.length > MAX_SEG) history.pop();
      }
      if (history.length < 2) { mesh.visible = false; return; }
      mesh.visible = true;
      const pos = geo.attributes.position.array;
      const last = history[history.length - 1];
      for (let i = 0; i < MAX_SEG; i++) {
        const p = history[i] || last;
        const o = i * 6;
        pos[o] = p.bx; pos[o + 1] = p.by; pos[o + 2] = p.bz;
        pos[o + 3] = p.tx; pos[o + 4] = p.ty; pos[o + 5] = p.tz;
      }
      geo.attributes.position.needsUpdate = true;
    },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); }
  };
}

// === DOM 마운트 ===
const input = {
  moveX: 0, moveY: 0, guard: "top",
  lightQ: false, heavyQ: false, feintQ: false, gbQ: false, dodgeQ: false
};
const kb = {};

function resetInput() {
  input.moveX = 0; input.moveY = 0; input.guard = "top";
  input.lightQ = input.heavyQ = input.feintQ = input.gbQ = input.dodgeQ = false;
  Object.keys(kb).forEach((k) => { kb[k] = false; });
}

function mountBattleDOM() {
  if (mounted) return;
  mounted = true;
  const el = document.createElement("div");
  el.id = "screen-v12-battle";
  el.className = "v12-screen hidden";
  el.innerHTML = `
    <div id="v12-bat-lobby" style="display:flex;flex-direction:column;height:100%;">
      <div class="v12-topbar">
        <button id="v12-bat-back" class="v12-pill">← 홈</button>
        <h3>⚔️ 3D 콜로세움</h3>
        <span id="v12-bat-gold" class="v12-pill gold">0 G</span>
      </div>
      <div class="v12-tabs">
        <button id="v12-btab-ai" class="v12-tab on">🤖 AI 대전</button>
        <button id="v12-btab-pvp" class="v12-tab">🔥 1:1 대전</button>
        <button id="v12-btab-inbox" class="v12-tab">✉️ 도전장 <span id="v12-inbox-cnt"></span></button>
      </div>
      <div id="v12-bat-body" class="v12-scroll"></div>
    </div>

    <div id="v12-arena-wrap" class="hidden">
      <div id="v12-3d-stage"></div>

      <div class="fh-hud">
        <div class="fh-hud-row">
          <div class="fh-side left">
            <div class="fh-top">
              <span id="fh-p1-name" class="fh-name">나</span>
              <span id="fh-p1-lv" class="fh-lv">+0</span>
            </div>
            <div class="fh-hp-bg"><div id="fh-p1-trail" class="fh-hp-trail"></div><div id="fh-p1-hp" class="fh-hp-fill"></div></div>
            <div class="fh-stm-bg"><div id="fh-p1-stm" class="fh-stm-fill"></div></div>
          </div>
          <div id="fh-timer-box" class="fh-timer-box">
            <div id="fh-timer-num" class="fh-timer-num">60</div>
            <div id="fh-timer-tag" class="fh-timer-tag">AI</div>
          </div>
          <div class="fh-side right">
            <div class="fh-top">
              <span id="fh-p2-name" class="fh-name">상대</span>
              <span id="fh-p2-lv" class="fh-lv">+0</span>
            </div>
            <div class="fh-hp-bg"><div id="fh-p2-trail" class="fh-hp-trail"></div><div id="fh-p2-hp" class="fh-hp-fill"></div></div>
            <div class="fh-stm-bg"><div id="fh-p2-stm" class="fh-stm-fill"></div></div>
          </div>
        </div>
        <div class="fh-sub-bar">
          <button id="fh-btn-cam" class="fh-cam-btn" type="button">🎥 자동숄더</button>
          <button id="fh-btn-quit" class="fh-cam-btn" type="button">✖ 나가기</button>
        </div>
      </div>

      <!-- 포아너 3방향 가드/공격 인디케이터 (상대 몸 중앙 투영) -->
      <div id="fh-guard-ui" class="hidden">
        <svg viewBox="-60 -60 120 120">
          <polygon id="fh-tri-top" points="0,-48 -24,-12 24,-12" fill="rgba(148,163,184,0.22)" stroke="rgba(255,255,255,0.45)" stroke-width="2.2"/>
          <polygon id="fh-tri-left" points="-46,32 -28,-8 -4,14" fill="rgba(148,163,184,0.22)" stroke="rgba(255,255,255,0.45)" stroke-width="2.2"/>
          <polygon id="fh-tri-right" points="46,32 28,-8 4,14" fill="rgba(148,163,184,0.22)" stroke="rgba(255,255,255,0.45)" stroke-width="2.2"/>
          <circle id="fh-tri-core" cx="0" cy="4" r="7" fill="rgba(15,23,42,0.8)" stroke="#f8fafc" stroke-width="1.8"/>
        </svg>
      </div>

      <div id="fh-callout"></div>
      <div id="fh-flash"></div>

      <!-- 시네마틱 5단계 인트로 오버레이 -->
      <div id="fh-intro-ov" class="hidden">
        <div class="fh-letter-top">
          <span id="fh-intro-stake" class="fh-intro-badge">⚔️ COLOSSEUM</span>
          <button id="fh-intro-skip" class="fh-skip-btn" type="button">⏭ 스킵</button>
        </div>
        <div id="fh-cd-center" class="fh-cd-center">3</div>
        <div style="display:flex;flex-direction:column;">
          <div id="fh-spec-card" class="fh-spec-card"></div>
          <div class="fh-letter-bot">
            <span id="fh-intro-step" style="font-size:11px;color:#94a3b8;font-weight:800;">COLOSSEUM DUEL</span>
            <span style="font-size:11px;color:#fde047;font-weight:800;">3D FOR HONOR</span>
          </div>
        </div>
      </div>

      <!-- 하단 모바일 멀티터치 조작계 -->
      <div id="fh-controls" class="hidden">
        <div class="fh-left-dock">
          <button id="fh-btn-dodge" class="fh-dodge-btn" type="button">💨 회피</button>
          <div id="fh-joy-base" class="fh-joy-base"><div id="fh-joy-stick" class="fh-joy-stick"></div></div>
        </div>
        <div class="fh-right-dock">
          <div id="fh-guard-pad" class="fh-guard-pad">
            <span id="fh-gz-top" class="fh-gzone top on">상 ▲</span>
            <span id="fh-gz-left" class="fh-gzone left">◀ 좌</span>
            <span id="fh-gz-right" class="fh-gzone right">우 ▶</span>
            <div id="fh-gdot" class="fh-gdot"></div>
          </div>
          <div class="fh-act-grid">
            <button id="fh-btn-light" class="fh-act-btn light" type="button">⚡ 약공</button>
            <button id="fh-btn-heavy" class="fh-act-btn heavy" type="button">🔥 강공·패링</button>
            <button id="fh-btn-feint" class="fh-act-btn feint" type="button">🎭 캔슬</button>
            <button id="fh-btn-gb" class="fh-act-btn gb" type="button">💥 가브</button>
          </div>
        </div>
      </div>
    </div>

    <div id="v12-bat-result" class="v12-modal-bg hidden">
      <div class="v12-modal-box" style="text-align:center;">
        <div id="v12-res-ico" style="font-size:46px;margin-bottom:6px;">🏆</div>
        <h3 id="v12-res-title" style="margin:0 0 8px;font-size:21px;font-weight:900;">승리</h3>
        <div id="v12-res-desc" style="font-size:13px;color:#cbd5e1;line-height:1.55;margin-bottom:14px;"></div>
        <div style="display:flex;gap:8px;">
          <button id="v12-res-ok" class="v12-btn-big gray" style="flex:1;">로비</button>
          <button id="v12-res-again" class="v12-btn-big red hidden" style="flex:1.4;">⚔️ 다시 매칭</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(el);

  document.getElementById("v12-bat-back").onclick = () => closeBattleHub();
  document.getElementById("v12-btab-ai").onclick = () => { lobbyTab = "ai"; renderLobby(); };
  document.getElementById("v12-btab-pvp").onclick = () => { lobbyTab = "pvp"; loadAllUsers().then(renderLobby); };
  document.getElementById("v12-btab-inbox").onclick = () => { lobbyTab = "inbox"; renderLobby(); };

  // 왼손 조이스틱
  const jb = document.getElementById("fh-joy-base"), js = document.getElementById("fh-joy-stick");
  let joyPid = null;
  const updJoy = (cx, cy) => {
    const r = jb.getBoundingClientRect();
    let dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy), max = 30;
    if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
    js.style.transform = `translate(${dx}px,${dy}px)`;
    input.moveX = dx / max;
    input.moveY = dy / max;
  };
  jb.addEventListener("pointerdown", (e) => { e.preventDefault(); joyPid = e.pointerId; jb.setPointerCapture(e.pointerId); updJoy(e.clientX, e.clientY); }, { passive: false });
  jb.addEventListener("pointermove", (e) => { if (e.pointerId === joyPid) updJoy(e.clientX, e.clientY); });
  const endJoy = (e) => { if (e.pointerId === joyPid) { joyPid = null; js.style.transform = "translate(0,0)"; input.moveX = 0; input.moveY = 0; } };
  jb.addEventListener("pointerup", endJoy); jb.addEventListener("pointercancel", endJoy);

  // 오른손 3방향 스와이프 가드 패드
  const gp = document.getElementById("fh-guard-pad"), gdot = document.getElementById("fh-gdot");
  let gPid = null;
  const setGuardDir = (dir) => {
    input.guard = dir;
    ["top", "left", "right"].forEach((d) => document.getElementById(`fh-gz-${d}`).classList.toggle("on", d === dir));
    const posMap = { top: [0, -24], left: [-28, 16], right: [28, 16] };
    const [gx, gy] = posMap[dir] || [0, 0];
    gdot.style.transform = `translate(${gx}px,${gy}px)`;
  };
  const updGuard = (cx, cy) => {
    const r = gp.getBoundingClientRect();
    const dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
    if (Math.hypot(dx, dy) < 8) return;
    if (dy < -Math.abs(dx) * 0.45) setGuardDir("top");
    else if (dx < 0) setGuardDir("left");
    else setGuardDir("right");
  };
  gp.addEventListener("pointerdown", (e) => { e.preventDefault(); gPid = e.pointerId; gp.setPointerCapture(e.pointerId); updGuard(e.clientX, e.clientY); }, { passive: false });
  gp.addEventListener("pointermove", (e) => { if (e.pointerId === gPid) updGuard(e.clientX, e.clientY); });
  gp.addEventListener("pointerup", (e) => { if (e.pointerId === gPid) gPid = null; });
  gp.addEventListener("pointercancel", (e) => { if (e.pointerId === gPid) gPid = null; });

  const bindTap = (id, key) => {
    document.getElementById(id).addEventListener("pointerdown", (e) => { e.preventDefault(); input[key] = true; }, { passive: false });
  };
  bindTap("fh-btn-light", "lightQ");
  bindTap("fh-btn-heavy", "heavyQ");
  bindTap("fh-btn-feint", "feintQ");
  bindTap("fh-btn-gb", "gbQ");
  bindTap("fh-btn-dodge", "dodgeQ");

  // PC 키보드 지원
  window.addEventListener("keydown", (e) => {
    if (!inMatch) return;
    const k = e.key.toLowerCase();
    kb[k] = true;
    if (k === "arrowup" || k === "1") setGuardDir("top");
    if (k === "arrowleft" || k === "2") setGuardDir("left");
    if (k === "arrowright" || k === "3") setGuardDir("right");
    if (k === "j") input.lightQ = true;
    if (k === "k") input.heavyQ = true;
    if (k === "l") input.feintQ = true;
    if (k === "u") input.gbQ = true;
    if (k === " ") { e.preventDefault(); input.dodgeQ = true; }
    if (k === "v") document.getElementById("fh-btn-cam").click();
  });
  window.addEventListener("keyup", (e) => { kb[e.key.toLowerCase()] = false; });
}

async function loadAllUsers() {
  try {
    const snap = await getDocs(collection(db, USER_COLLECTION));
    const list = [];
    snap.forEach((d) => list.push({ nick: d.id, ...d.data() }));
    cachedUsers = list;
  } catch (_) {}
}

export function openBattleHub(user, { onExit, onUserMutated }) {
  curUser = user;
  onExitCb = onExit;
  onUserMutatedCb = onUserMutated;
  mountBattleDOM();
  setMyActivity("3D 콜로세움 로비");
  document.getElementById("screen-v12-battle").classList.remove("hidden");
  document.getElementById("v12-bat-lobby").classList.remove("hidden");
  document.getElementById("v12-arena-wrap").classList.add("hidden");
  document.getElementById("v12-bat-result").classList.add("hidden");
  loadAllUsers().then(renderLobby);
  renderLobby();
}

export function closeBattleHub() {
  stopMatchCleanup();
  const scr = document.getElementById("screen-v12-battle");
  if (scr) scr.classList.add("hidden");
  setMyActivity("검 강화 중");
  if (onExitCb) onExitCb();
}

export function refreshBattleLobbyIfOpen() {
  const scr = document.getElementById("screen-v12-battle");
  if (scr && !scr.classList.contains("hidden") && !inMatch) renderLobby();
}

function renderLobby() {
  if (!curUser) return;
  const sw = getSwordInfo(curUser.swordLevel || 0, curUser.sword);
  const tr = getWeaponTrait(sw.family);
  const bs = curUser.battleStats || { wins: 0, losses: 0, streak: 0, rating: 1000, realWins: 0 };
  const invites = getInboxInvites();

  document.getElementById("v12-bat-gold").textContent = `${(curUser.gold || 0).toLocaleString()} G`;
  document.getElementById("v12-inbox-cnt").textContent = invites.length ? `(${invites.length})` : "";
  document.getElementById("v12-btab-ai").classList.toggle("on", lobbyTab === "ai");
  document.getElementById("v12-btab-pvp").classList.toggle("on", lobbyTab === "pvp");
  document.getElementById("v12-btab-inbox").classList.toggle("on", lobbyTab === "inbox");

  const body = document.getElementById("v12-bat-body");

  if (lobbyTab === "ai") {
    const used = getAiUsedToday();
    const left = Math.max(0, AI_DAILY_REWARD_LIMIT - used);
    const canEnter = sw.lv >= 1;
    body.innerHTML = `
      <div class="v12-my-banner">
        <div class="v12-my-lv">+${sw.lv}</div>
        <div class="v12-my-meta">
          <div class="v12-my-name" style="color:${sw.col};">${esc(sw.fullName)}</div>
          <div class="v12-stat-chips">
            <span class="v12-chip">${tr.tag}</span>
            <span class="v12-chip gold">${bs.rating}pt</span>
            <span class="v12-chip hot">${bs.wins}승 ${bs.losses}패</span>
          </div>
        </div>
      </div>

      <button id="v12-btn-start-ai" class="v12-ai-cta" ${canEnter ? "" : "disabled"}>
        <b>${!canEnter ? "0강 참가 불가" : left > 0 ? "⚔️ 3D AI 자동매칭" : "⚔️ 3D AI 연습 매칭"}</b>
        <span>${!canEnter ? "+1강 이상 필요" : left > 0 ? `오늘 보상 잔여 ${left} / ${AI_DAILY_REWARD_LIMIT}회` : "오늘 보상 완료 · 무료 무제한 연습전 (0G)"}</span>
      </button>
    `;
    const btn = document.getElementById("v12-btn-start-ai");
    if (btn) btn.onclick = () => startAiMatchmaking();
    return;
  }

  if (lobbyTab === "pvp") {
    const others = cachedUsers
      .filter((u) => u.nick !== curUser.nickname)
      .sort((a, b) => {
        const oa = formatPresence(a.nick).online ? 1 : 0;
        const ob = formatPresence(b.nick).online ? 1 : 0;
        return ob - oa || (b.swordLevel || 0) - (a.swordLevel || 0);
      });

    body.innerHTML = `
      <div class="v12-pvp-note">
        <div><b class="hot">🔥 진검승부:</b> 패배·이탈 시 <b>내 검 0강 초기화</b> / 승리 시 <b>상대 검 판매가의 1.5배 골드</b> 획득 (양측 서약서 필수)</div>
        <div><b class="sky">🤝 친선전:</b> 검·골드 변동 없는 순수 3D 실력 대결</div>
      </div>
      <div id="v12-pvp-list" style="display:flex;flex-direction:column;gap:7px;">
        ${others.length ? others.map((u) => {
          const pres = formatPresence(u.nick);
          const uSw = getSwordInfo(u.swordLevel || 0, u.sword);
          const canDuel = (u.swordLevel || 0) >= 1;
          return `
            <div class="v12-user-row">
              <div class="v12-user-info">
                <div class="v12-user-name">
                  <span class="${pres.online ? "v12-dot-on" : "v12-dot-off"}"></span>
                  <span>${esc(u.nick)}</span>
                  <span style="font-size:12px;color:#fde047;">+${uSw.lv}</span>
                  <span style="font-size:11px;color:${uSw.col};">${uSw.elEmoji}${uSw.familyName}</span>
                </div>
                <div class="v12-user-sub">${esc(pres.text)} · 진검 +${Math.round(uSw.sell * 1.5).toLocaleString()}G</div>
              </div>
              <div class="v12-row-btns">
                <button class="v12-mini-btn real" data-act="real" data-nick="${esc(u.nick)}" ${canDuel ? "" : "disabled style='opacity:0.35'"}>🔥진검</button>
                <button class="v12-mini-btn friendly" data-act="friendly" data-nick="${esc(u.nick)}" ${canDuel ? "" : "disabled style='opacity:0.35'"}>🤝친선</button>
              </div>
            </div>
          `;
        }).join("") : `<div style="text-align:center;color:#64748b;padding:40px 0;font-size:13px;">상대 없음</div>`}
      </div>
    `;
    const listEl = document.getElementById("v12-pvp-list");
    if (listEl) {
      listEl.onclick = (e) => {
        const b = e.target.closest("button[data-act]");
        if (!b) return;
        const target = others.find((u) => u.nick === b.dataset.nick);
        if (target) openSendInviteModal(target, b.dataset.act);
      };
    }
    return;
  }

  body.innerHTML = invites.length
    ? invites.map((inv) => {
        const isReal = inv.mode === "real";
        const pres = formatPresence(inv.fromNick);
        return `
          <div class="v12-card ${isReal ? "hot" : "sky"}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
              <b style="font-size:13px;">${isReal ? "🔥 진검" : "🤝 친선"} · ${esc(inv.fromNick)} <span style="color:#fde047;">+${inv.fromLv}</span></b>
              <span style="font-size:11px;color:${pres.online ? "#4ade80" : "#94a3b8"};">${pres.online ? "🟢 온라인" : "⚫ 오프라인"}</span>
            </div>
            <div style="font-size:12px;color:#fde047;margin:6px 0 9px;padding:7px 9px;background:rgba(0,0,0,0.32);border-radius:8px;">"${esc(inv.taunt)}"</div>
            <div style="display:flex;gap:6px;">
              <button class="v12-mini-btn real" style="flex:1;padding:9px;" data-inv-ok="${inv.id}">수락</button>
              <button class="v12-mini-btn cancel" style="padding:9px 14px;" data-inv-no="${inv.id}">거절</button>
            </div>
          </div>
        `;
      }).join("")
    : `<div style="text-align:center;color:#64748b;padding:44px 0;font-size:13px;">도착한 도전장 없음</div>`;

  body.onclick = (e) => {
    const okBtn = e.target.closest("[data-inv-ok]");
    if (okBtn) { const inv = invites.find((it) => it.id === okBtn.dataset.invOk); if (inv) acceptDuelInvite(inv); }
    const noBtn = e.target.closest("[data-inv-no]");
    if (noBtn) rejectDuelInvite(noBtn.dataset.invNo);
  };
}

async function startAiMatchmaking() {
  if (!curUser || (curUser.swordLevel || 0) < 1) return;
  await loadAllUsers();
  const pool = cachedUsers.filter((u) => u.nick !== curUser.nickname && (u.swordLevel || 0) >= 1);
  const fullPool = pool.length >= 3 ? pool : [...pool, ...FALLBACK_NPCS];
  const myLv = curUser.swordLevel || 1;

  const lows = fullPool.filter((u) => (u.swordLevel || 1) < myLv - 2);
  const mids = fullPool.filter((u) => Math.abs((u.swordLevel || 1) - myLv) <= 2);
  const highs = fullPool.filter((u) => (u.swordLevel || 1) > myLv + 2);

  const r = Math.random();
  let bucket = mids;
  if (r < 0.30 && lows.length) bucket = lows;
  else if (r >= 0.75 && highs.length) bucket = highs;
  else if (!mids.length) bucket = fullPool;

  const pick = bucket[Math.floor(Math.random() * bucket.length)] || FALLBACK_NPCS[0];
  const hasReward = getAiUsedToday() < AI_DAILY_REWARD_LIMIT;
  if (hasReward) {
    curUser.aiDaily = { date: getTodayStr(), count: getAiUsedToday() + 1 };
    saveUserData(curUser).catch(() => {});
  }

  launchArena3D({
    mode: "ai",
    hasAiReward: hasReward,
    matchId: null,
    isHost: true,
    p1: { nick: curUser.nickname, lv: curUser.swordLevel || 1, sword: curUser.sword, avatar: curUser.avatar || DEFAULT_AVATAR },
    p2: { nick: pick.nick, lv: pick.swordLevel || 1, sword: pick.sword || null, avatar: pick.avatar || DEFAULT_AVATAR }
  });
}

export function launchRealTimeMatch(user, matchInfo, callbacks) {
  curUser = user;
  if (callbacks && callbacks.onExit) onExitCb = callbacks.onExit;
  if (callbacks && callbacks.onUserMutated) onUserMutatedCb = callbacks.onUserMutated;
  mountBattleDOM();
  document.getElementById("screen-v12-battle").classList.remove("hidden");

  launchArena3D({
    mode: matchInfo.mode,
    hasAiReward: false,
    matchId: matchInfo.matchId,
    isHost: matchInfo.isHost,
    p1: { nick: matchInfo.host.nick, lv: matchInfo.host.lv || 1, sword: matchInfo.host.sword, avatar: matchInfo.host.avatar || DEFAULT_AVATAR },
    p2: { nick: matchInfo.guest.nick, lv: matchInfo.guest.lv || 1, sword: matchInfo.guest.sword, avatar: matchInfo.guest.avatar || DEFAULT_AVATAR }
  });
}

function stopMatchCleanup() {
  inMatch = false;
  cancelAnimationFrame(matchRaf);
  roomUnsubs.forEach((u) => { try { u(); } catch (_) {} });
  roomUnsubs = [];
  myRoomRef = null;
  if (activeCleanupFn) { try { activeCleanupFn(); } catch (_) {} activeCleanupFn = null; }
  resetInput();
}

// === 12종 종족별 통통 튀는 고유 인트로 포즈 ===
function applySpeciesIntroPose(rig, phaseT, nowSec) {
  const sp = rig.species;
  const u = rig;
  // 기본 초기화
  u.bodyPivot.position.set(0, 0.28, 0);
  u.bodyPivot.rotation.set(0, 0, 0);
  u.bodyPivot.scale.set(1, 1, 1);
  u.headGroup.rotation.set(0, 0, 0);
  u.leftArm.rotation.set(0, 0, 0.15);
  u.leftLeg.rotation.set(0, 0, 0);
  u.rightLeg.rotation.set(0, 0, 0);
  u.rightShoulder.position.set(0.42, 0.36, 0.04);
  u.rightShoulder.rotation.set(-0.5, 0, -0.35);
  u.rightElbow.rotation.set(-0.4, 0, 0);
  u.rightWrist.rotation.set(0, 0, 0);

  // 0 ~ 0.65초: 등 뒤에서 발도
  if (phaseT < 0.65) {
    const p = phaseT / 0.65;
    if (p < 0.45) {
      const k = p / 0.45;
      u.rightShoulder.rotation.set(-2.5 * k, 0, -0.3);
      u.rightElbow.rotation.set(-0.9 * k, 0, 0);
    } else {
      u.setDrawn(true);
      const k = (p - 0.45) / 0.55;
      u.rightShoulder.rotation.set(-2.5 + 1.8 * k, 0, -0.3 - 0.3 * k);
      u.rightElbow.rotation.set(-0.9 + 0.5 * k, 0, 0);
    }
    return;
  }

  u.setDrawn(true);
  const pt = phaseT - 0.65;
  const b = Math.sin(nowSec * 6);
  const hop = Math.max(0, Math.sin(Math.min(1, pt / 0.75) * Math.PI));

  if (sp === "shiba") {
    // 쾌속 발도술: 낮게 웅크렸다가 번쩍 앞겨냥 + 꼬리 흔들기
    const k = easeOutCubic(Math.min(1, pt / 0.6));
    u.bodyPivot.position.y = 0.24 + hop * 0.16;
    u.bodyPivot.rotation.y = -0.35 * k;
    u.rightShoulder.rotation.set(-1.35 * k, 0.2, -0.45);
    u.rightElbow.rotation.set(-0.3, 0, 0);
    u.leftArm.rotation.set(0.5, 0, 0.45);
    if (u.tailMesh) u.tailMesh.rotation.y = Math.sin(nowSec * 18) * 0.45;
  } else if (sp === "cat") {
    // 도약 착지 + 검 사선 과시
    u.bodyPivot.position.y = 0.28 + hop * 0.45;
    u.bodyPivot.scale.set(1 + hop * 0.08, 1 - hop * 0.08, 1);
    u.rightShoulder.rotation.set(-1.6, 0.3, -0.75);
    u.leftArm.rotation.set(-0.9, 0, 0.55);
  } else if (sp === "chick" || sp === "duck") {
    // 통통 두 번 점프 + 귀여운 뒤뚱 검 치켜들기
    const h2 = Math.abs(Math.sin(pt * 5.2)) * (pt < 1.2 ? 0.36 : 0.08);
    u.bodyPivot.position.y = 0.28 + h2;
    u.bodyPivot.rotation.z = Math.sin(nowSec * 7) * 0.12;
    u.rightShoulder.rotation.set(-2.2, 0, -0.55);
    u.leftArm.rotation.set(-0.6, 0, 0.7);
  } else if (sp === "penguin") {
    // 배 통통 튕기며 양팔 펼치고 검 올리기
    u.bodyPivot.position.y = 0.28 + hop * 0.3;
    u.bodyPivot.rotation.z = Math.sin(nowSec * 8) * 0.14;
    u.rightShoulder.rotation.set(-1.8, 0, -0.8);
    u.leftArm.rotation.set(0, 0, 0.95);
  } else if (sp === "bear" || sp === "panda") {
    // 묵직한 포효 + 검 머리 위 치켜올리기
    const k = easeOutCubic(Math.min(1, pt / 0.7));
    u.bodyPivot.scale.set(1 + k * 0.06, 1 + k * 0.05, 1 + k * 0.06);
    u.bodyPivot.rotation.x = -0.14 * k;
    u.rightShoulder.rotation.set(-2.35 * k, 0, -0.65);
    u.leftArm.rotation.set(-1.4 * k, 0, 0.6);
  } else if (sp === "frog" || sp === "rabbit") {
    // 폴짝 하이점프 + 스쿼시&스트레치 착지
    const j = Math.sin(Math.min(1, pt / 0.8) * Math.PI);
    u.bodyPivot.position.y = 0.28 + j * 0.72;
    u.bodyPivot.scale.set(1 - j * 0.1, 1 + j * 0.14, 1 - j * 0.1);
    u.rightShoulder.rotation.set(-1.5, 0, -0.6);
    u.leftArm.rotation.set(-0.7, 0, 0.65);
  } else if (sp === "fox") {
    // 우아한 회전 발도
    const spin = easeOutCubic(Math.min(1, pt / 0.75)) * Math.PI * 2;
    u.bodyPivot.rotation.y = spin - 0.25;
    u.rightShoulder.rotation.set(-1.25, 0.15, -0.65);
    if (u.tailMesh) u.tailMesh.rotation.y = Math.sin(nowSec * 12) * 0.35;
  } else if (sp === "capybara") {
    // 해탈 귤 밸런스 — 고요하게 흔들리며 검 수평 받치기
    u.bodyPivot.position.y = 0.28 + Math.sin(nowSec * 3.5) * 0.04;
    u.headGroup.rotation.z = Math.sin(nowSec * 2.5) * 0.08;
    u.rightShoulder.rotation.set(-1.1, 0, -0.4);
    u.rightElbow.rotation.set(-0.75, 0, 0);
  } else {
    // 인간 기사 경례 발도
    u.bodyPivot.position.y = 0.28 + b * 0.02;
    u.rightShoulder.rotation.set(-1.9, 0.1, -0.45);
    u.rightElbow.rotation.set(-0.35, 0, 0);
    u.leftArm.rotation.set(0.35, 0, 0.3);
  }
}

// === 전투 중 3방향 가드 & 200~220° 풀 팔로우스루 스윙 포즈 ===
function applyCombatPose(f, rig, nowSec) {
  rig.setDrawn(true);
  const u = rig;
  const sw = Math.sin(f.walk) * 0.48;
  u.leftLeg.rotation.x = sw;
  u.rightLeg.rotation.x = -sw;
  u.bodyPivot.scale.set(1, 1, 1);
  u.bodyPivot.position.set(0, 0.28 + (Math.abs(f.vx) + Math.abs(f.vz) > 0.3 ? Math.abs(Math.sin(f.walk)) * 0.11 : Math.sin(nowSec * 4) * 0.025), 0);
  u.bodyPivot.rotation.set(0, 0, 0);
  u.headGroup.rotation.set(0, 0, 0);
  u.leftArm.rotation.set(-0.35 - sw * 0.4, 0, 0.28);
  u.rightShoulder.position.set(0.44, 0.36, 0.06);

  if (f.stun > 0) {
    u.bodyPivot.rotation.x = -0.35;
    u.rightShoulder.rotation.set(-0.3, 0, -1.2);
    u.rightElbow.rotation.set(-0.2, 0, 0);
    u.rightWrist.rotation.set(0, 0, 0);
    u.leftArm.rotation.set(-0.8, 0, 0.9);
    return;
  }

  if (f.state === "gb") {
    const p = Math.min(1, f.stateT / 0.38);
    const push = Math.sin(p * Math.PI);
    u.bodyPivot.rotation.x = 0.26 * push;
    u.leftArm.rotation.set(-1.6 * push, 0, 0.15);
    u.rightShoulder.rotation.set(-0.8, 0, -0.5);
    u.rightElbow.rotation.set(-0.6, 0, 0);
    return;
  }

  if (f.state === "attack") {
    const isH = f.atkType === "heavy";
    const windDur = isH ? 0.44 : 0.24;
    const swingDur = isH ? 0.20 : 0.15;
    const holdDur = 0.10;
    const recDur = isH ? 0.24 : 0.16;
    const t = f.stateT;

    // 상/좌/우 200~220° 풀 팔로우스루 회전 테이블
    const dir = f.atkDir || "top";
    if (t < windDur) {
      const p = easeOutCubic(t / windDur);
      if (dir === "top") {
        u.bodyPivot.rotation.x = -0.22 * p;
        u.rightShoulder.rotation.set(-2.95 * p, 0, -0.45);
        u.rightElbow.rotation.set(-0.45 * p, 0, 0);
        u.rightWrist.rotation.set(-0.3 * p, 0, 0);
      } else if (dir === "right") {
        u.bodyPivot.rotation.y = -0.65 * p;
        u.rightShoulder.rotation.set(-1.45, -0.95 * p, -1.35 * p);
        u.rightElbow.rotation.set(-0.25, 0, 0);
        u.rightWrist.rotation.set(0, 0, -0.55 * p);
      } else {
        u.bodyPivot.rotation.y = 0.55 * p;
        u.rightShoulder.rotation.set(-1.55, 0.75 * p, -0.55);
        u.rightElbow.rotation.set(-0.55 * p, 0, 0);
        u.rightWrist.rotation.set(0, 0, 0.45 * p);
      }
    } else if (t < windDur + swingDur + holdDur) {
      const p = easeOutCubic(Math.min(1, (t - windDur) / swingDur));
      if (dir === "top") {
        // 위(-2.95) -> 아래(+0.78) = 213° 수직 풀 내려베기!
        u.bodyPivot.rotation.x = -0.22 + 0.58 * p;
        u.rightShoulder.rotation.set(-2.95 + 3.73 * p, 0, -0.45 + 0.15 * p);
        u.rightElbow.rotation.set(-0.45 * (1 - p), 0, 0);
        u.rightWrist.rotation.set(-0.3 + 0.85 * p, 0, 0);
      } else if (dir === "right") {
        // 우측 깊게 -> 좌측 끝까지 205° 풀 대각 횡베기!
        u.bodyPivot.rotation.y = -0.65 + 1.55 * p;
        u.bodyPivot.rotation.x = 0.22 * p;
        u.rightShoulder.rotation.set(-1.35 + 0.45 * p, -0.95 + 2.35 * p, -1.35 + 1.05 * p);
        u.rightElbow.rotation.set(-0.2, 0, 0);
        u.rightWrist.rotation.set(0.3 * p, 0, -0.55 + 1.25 * p);
      } else {
        // 좌측 깊게 -> 우측 끝까지 205° 역횡베기!
        u.bodyPivot.rotation.y = 0.55 - 1.50 * p;
        u.bodyPivot.rotation.x = 0.22 * p;
        u.rightShoulder.rotation.set(-1.45 + 0.4 * p, 0.75 - 2.15 * p, -0.55 - 0.95 * p);
        u.rightElbow.rotation.set(-0.3 * (1 - p), 0, 0);
        u.rightWrist.rotation.set(0.3 * p, 0, 0.45 - 1.15 * p);
      }
    } else {
      // 회수
      const p = Math.min(1, (t - windDur - swingDur - holdDur) / recDur);
      u.bodyPivot.rotation.x = 0.2 * (1 - p);
      u.rightShoulder.rotation.set(-1.2 * p, 0, -0.45);
      u.rightElbow.rotation.set(-0.35, 0, 0);
      u.rightWrist.rotation.set(0, 0, 0);
    }
    return;
  }

  // 기본 3방향 가드 자세 (칼끝 위치만 봐도 상/좌/우 명확)
  const g = f.guard || "top";
  if (g === "top") {
    u.rightShoulder.rotation.set(-2.1, 0, -0.48);
    u.rightElbow.rotation.set(-0.45, 0, 0);
    u.rightWrist.rotation.set(0, 0, 0.55);
  } else if (g === "right") {
    u.rightShoulder.rotation.set(-1.25, -0.25, -1.05);
    u.rightElbow.rotation.set(-0.3, 0, 0);
    u.rightWrist.rotation.set(0, 0, -0.25);
  } else {
    u.rightShoulder.rotation.set(-1.35, 0.55, -0.35);
    u.rightElbow.rotation.set(-0.55, 0, 0);
    u.rightWrist.rotation.set(0, 0, 0.65);
  }
}

// === 3D 포아너 콜로세움 매치 실행 본체 ===
function launchArena3D({ mode, hasAiReward, matchId: mId, isHost, p1, p2 }) {
  stopMatchCleanup();
  inMatch = true;
  setMyActivity(mode === "real" ? "🔥 3D 진검승부" : mode === "friendly" ? "🤝 3D 친선전" : "⚔️ 3D 콜로세움");

  document.getElementById("v12-bat-lobby").classList.add("hidden");
  document.getElementById("v12-bat-result").classList.add("hidden");
  document.getElementById("v12-arena-wrap").classList.remove("hidden");

  const stageEl = document.getElementById("v12-3d-stage");
  stageEl.innerHTML = "";

  // Three.js 황혼 콜로세움 씬 구성
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(mode === "real" ? 0x180710 : 0x140d1e);
  scene.fog = new THREE.FogExp2(mode === "real" ? 0x260916 : 0x1d132b, 0.024);

  const camera = new THREE.PerspectiveCamera(50, (stageEl.clientWidth || 360) / (stageEl.clientHeight || 640), 0.15, 160);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  stageEl.appendChild(renderer.domElement);

  const onResize = () => {
    const w = stageEl.clientWidth || window.innerWidth;
    const h = stageEl.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  window.addEventListener("resize", onResize);
  onResize();

  // 무디한 황혼 조명 + 6개 화로 불빛
  scene.add(new THREE.HemisphereLight(0xc4b5fd, 0x291a12, 0.55));
  const sunL = new THREE.DirectionalLight(0xffb470, 1.15);
  sunL.position.set(12, 11, -14);
  sunL.castShadow = true;
  sunL.shadow.mapSize.set(1024, 1024);
  sunL.shadow.camera.left = -13; sunL.shadow.camera.right = 13;
  sunL.shadow.camera.top = 13; sunL.shadow.camera.bottom = -13;
  scene.add(sunL);

  const rimL = new THREE.DirectionalLight(0x60a5fa, 0.48);
  rimL.position.set(-10, 8, 12);
  scene.add(rimL);

  // 넓은 원형 모래 투기장 (반경 10.5)
  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(ARENA_RADIUS + 0.8, ARENA_RADIUS + 1.1, 0.6, 36),
    new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.94, flatShading: true })
  );
  floor.position.y = -0.3;
  floor.receiveShadow = true;
  scene.add(floor);

  const ringLine = new THREE.Mesh(
    new THREE.RingGeometry(ARENA_RADIUS - 0.25, ARENA_RADIUS, 40),
    new THREE.MeshBasicMaterial({ color: mode === "real" ? 0xef4444 : 0xd97706, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })
  );
  ringLine.rotation.x = -Math.PI / 2; ringLine.position.y = 0.015;
  scene.add(ringLine);

  // 콜로세움 기둥 + 6개 화로 불빛
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3b3346, roughness: 0.88, flatShading: true });
  const fireFlames = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rx = Math.cos(a) * (ARENA_RADIUS + 1.3), rz = Math.sin(a) * (ARENA_RADIUS + 1.3);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 5.5, 7), stoneMat);
    col.position.set(rx, 2.75, rz); col.castShadow = true; scene.add(col);

    if (i % 2 === 0) {
      const bx = Math.cos(a) * (ARENA_RADIUS + 0.4), bz = Math.sin(a) * (ARENA_RADIUS + 0.4);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.25, 0.85, 7), new THREE.MeshStandardMaterial({ color: 0x1f2937, flatShading: true }));
      bowl.position.set(bx, 0.42, bz); scene.add(bowl);
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
      flame.position.set(bx, 1.05, bz); scene.add(flame);
      const pl = new THREE.PointLight(0xf97316, 1.2, 11);
      pl.position.set(bx, 1.4, bz); scene.add(pl);
      fireFlames.push({ flame, pl, phase: i });
    }
  }
  const outerWall = new THREE.Mesh(
    new THREE.CylinderGeometry(ARENA_RADIUS + 2.8, ARENA_RADIUS + 2.8, 7.5, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x221b2d, side: THREE.BackSide, flatShading: true })
  );
  outerWall.position.y = 3.5;
  scene.add(outerWall);

  // 두 전사 데이터 & 3D 리그 생성 (시작 거리 6.8유닛: z = +3.4 vs z = -3.4)
  const makeFighterState = (info, isP1) => {
    const sw = getSwordInfo(info.lv || 1, info.sword);
    const tr = getWeaponTrait(sw.family);
    const rig = buildArticulatedFighter3D(info.avatar || DEFAULT_AVATAR, sw.lv, info.sword);
    const z0 = isP1 ? START_HALF_DIST : -START_HALF_DIST;
    rig.root.position.set(0, 0, z0);
    rig.root.rotation.y = isP1 ? Math.PI : 0;
    scene.add(rig.root);
    const ribbon = createSwordRibbon(scene, parseInt((sw.glow || "#f43f5e").slice(1), 16));
    return {
      nick: info.nick, lv: sw.lv, sword: info.sword || null, sw, tr,
      avatar: info.avatar || DEFAULT_AVATAR,
      rig, ribbon,
      x: 0, z: z0, vx: 0, vz: 0, rotY: isP1 ? Math.PI : 0,
      hp: 100, stm: 100, guard: "top",
      state: "idle", stateT: 0, atkDir: "top", atkType: "light", atkHitDone: false,
      stun: 0, dodgeT: 0, walk: 0, burnT: 0, poisonT: 0, poisonStacks: 0, slowT: 0
    };
  };

  const f1 = makeFighterState(p1, true);
  const f2 = makeFighterState(p2, false);
  const myF = isHost ? f1 : f2;
  const oppF = isHost ? f2 : f1;

  // 진검승부 이탈 페널티 기록
  if (mode === "real" && mId && curUser) {
    const oppSw = getSwordInfo(oppF.lv, oppF.sword);
    curUser.activeRealDuel = {
      matchId: mId, opponent: oppF.nick, mySwordLv: myF.lv,
      oppSellReward: Math.round(oppSw.sell * 1.5), startedAt: Date.now()
    };
    saveUserData(curUser).catch(() => {});
  }

  // 3D 스파크 파티클 풀
  const sparks3d = [];
  const sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.24);
  const spawnSparks3D = (pos, hex, cnt = 14) => {
    const mat = new THREE.MeshBasicMaterial({ color: hex });
    for (let i = 0; i < cnt; i++) {
      const m = new THREE.Mesh(sparkGeo, mat);
      m.position.copy(pos);
      const a = Math.random() * Math.PI * 2, spd = 2.8 + Math.random() * 4.5;
      scene.add(m);
      sparks3d.push({ m, vx: Math.cos(a) * spd, vy: 1.5 + Math.random() * 3.5, vz: Math.sin(a) * spd, t: 0.35 + Math.random() * 0.22 });
    }
  };

  // HUD 초기 세팅
  document.getElementById("fh-p1-name").textContent = myF.nick;
  document.getElementById("fh-p1-lv").textContent = `+${myF.lv}`;
  document.getElementById("fh-p2-name").textContent = oppF.nick;
  document.getElementById("fh-p2-lv").textContent = `+${oppF.lv}`;
  document.getElementById("fh-p1-hp").style.width = "100%";
  document.getElementById("fh-p1-trail").style.width = "100%";
  document.getElementById("fh-p2-hp").style.width = "100%";
  document.getElementById("fh-p2-trail").style.width = "100%";
  document.getElementById("fh-timer-box").classList.remove("urgent");
  document.getElementById("fh-timer-tag").textContent = mode === "real" ? "🔥진검" : mode === "friendly" ? "🤝친선" : hasAiReward ? "🤖AI" : "연습";

  let camIdx = 0;
  const camBtn = document.getElementById("fh-btn-cam");
  camBtn.textContent = CAM_MODES[0].label;
  camBtn.onclick = () => { camIdx = (camIdx + 1) % CAM_MODES.length; camBtn.textContent = CAM_MODES[camIdx].label; };

  const calloutEl = document.getElementById("fh-callout");
  const flashEl = document.getElementById("fh-flash");
  let calloutTimer = 0, flashT = 0;
  const showCallout = (txt, col = "#fef08a", dur = 0.7) => {
    calloutEl.textContent = txt; calloutEl.style.color = col;
    calloutEl.classList.add("show"); calloutTimer = dur;
  };
  const triggerFlash = (rgba) => { flashEl.style.background = rgba; flashT = 0.18; };

  // 인트로 오버레이 세팅
  const introOv = document.getElementById("fh-intro-ov");
  const introStake = document.getElementById("fh-intro-stake");
  const introStep = document.getElementById("fh-intro-step");
  const specCard = document.getElementById("fh-spec-card");
  const cdCenter = document.getElementById("fh-cd-center");
  const guardUi = document.getElementById("fh-guard-ui");
  const controlsEl = document.getElementById("fh-controls");

  const aiPrize = AI_REWARD_TABLE[Math.max(1, Math.min(30, oppF.lv))] || 1;
  const realPrize = Math.round(oppF.sw.sell * 1.5);
  introStake.textContent = mode === "real"
    ? `🩸 진검승부 · 승리 +${realPrize.toLocaleString()}G / 패배 0강`
    : mode === "friendly" ? "🤝 친선전 · 3D 포아너"
    : hasAiReward ? `💰 승리 상금 +${aiPrize.toLocaleString()} G` : "⚔️ AI 연습전 (오늘 보상 완료)";

  const renderSpecCard = (f, isOpp) => {
    specCard.className = `fh-spec-card show ${isOpp ? "opp" : ""}`;
    specCard.innerHTML = `
      <div class="fh-spec-top">
        <span class="fh-spec-nick">${isOpp ? "🔴 " : "🔵 "}${esc(f.nick)}</span>
        <span class="fh-spec-lv">+${f.lv}</span>
      </div>
      <div class="fh-spec-sw" style="color:${f.sw.col};">${f.sw.elEmoji} ${esc(f.sw.name)} · ${SPECIES_POSE_NAME[f.rig.species] || "발도"}</div>
      <div class="fh-spec-stats">
        <span class="v12-chip">공격 ${f.sw.atk.toLocaleString()}</span>
        <span class="v12-chip gold">${f.tr.tag}</span>
        <span class="v12-chip">리치 ${Math.round(f.tr.reach * 100)}%</span>
        <span class="v12-chip">공속 ${Math.round(f.tr.spdM * 100)}%</span>
      </div>
    `;
  };

  introOv.classList.remove("hidden");
  guardUi.classList.add("hidden");
  controlsEl.classList.add("hidden");
  specCard.className = "fh-spec-card";
  cdCenter.className = "fh-cd-center";

  // 5단계 무컷 인트로 타임라인
  // 0~5.4s: orbit → 5.4~9.4s: bow → 9.4~14.0s: p1Pose → 14.0~18.6s: p2Pose → 18.6~21.8s: 3-2-1-FIGHT!
  const T_ORBIT = 5.4, T_BOW = 4.0, T_P1 = 4.6, T_P2 = 4.6, T_CD = 3.2;
  const T_TOTAL_INTRO = T_ORBIT + T_BOW + T_P1 + T_P2 + T_CD;
  let introT = 0;
  let introPhase = "intro"; // intro | fight | ko | ended
  let p1DrawnSfx = false, p2DrawnSfx = false, p1CardShown = false, p2CardShown = false, lastCdNum = 4;

  // 맞절 기준 카메라 위치 (내 캐릭터 가운데 아래, 상대 가운데 위 마주보기)
  const mySign = myF.z >= 0 ? 1 : -1;
  const BOW_CAM_POS = new THREE.Vector3(0, 4.35, mySign * 7.6);
  const BOW_CAM_LOOK = new THREE.Vector3(0, 0.9, -mySign * 1.1);
  const camPos = new THREE.Vector3(0, 6.5, mySign * 12);
  const camLook = new THREE.Vector3(0, 1.0, 0);

  const skipIntro = () => {
    if (introPhase !== "intro") return;
    introPhase = "fight";
    myF.rig.setDrawn(true); oppF.rig.setDrawn(true);
    introOv.classList.add("hidden");
    guardUi.classList.remove("hidden");
    controlsEl.classList.remove("hidden");
    playDuelSfx("gong");
    resetInput();
  };
  document.getElementById("fh-intro-skip").onclick = skipIntro;

  // 나가기 버튼 (진검승부 외에는 즉시 로비 복귀)
  document.getElementById("fh-btn-quit").onclick = () => {
    if (mode === "real") return showAlert("🔥 진검승부", "진검승부 중에는 중도 퇴장할 수 없습니다!");
    stopMatchCleanup();
    document.getElementById("v12-arena-wrap").classList.add("hidden");
    document.getElementById("v12-bat-lobby").classList.remove("hidden");
    setMyActivity("3D 콜로세움 로비");
    renderLobby();
  };

  let timeLeft = MATCH_DURATION;
  let matchEnded = false;
  let hitstopT = 0, slowMoT = 0, shakeMag = 0;
  let lastSyncAt = 0, lastEvSeq = 0;
  let remoteTarget = { x: oppF.x, z: oppF.z, rotY: oppF.rotY, guard: "top", state: "idle", atkDir: "top", atkType: "light", hp: 100, stun: 0 };

  const sendEv = (ev) => {
    if (mode === "ai" || !mId) return;
    update(ref(rtdb, `duel_rooms/${mId}/events`), {
      seq: Date.now() + Math.floor(Math.random() * 1000), from: safeKey(curUser.nickname), ...ev
    }).catch(() => {});
  };

  if (mode !== "ai" && mId) {
    const myKey = safeKey(curUser.nickname), oppKey = safeKey(oppF.nick);
    myRoomRef = ref(rtdb, `duel_rooms/${mId}/players/${myKey}`);
    const oppRef = ref(rtdb, `duel_rooms/${mId}/players/${oppKey}`);
    const evRef = ref(rtdb, `duel_rooms/${mId}/events`);
    const rootRef = ref(rtdb, `duel_rooms/${mId}`);

    set(myRoomRef, { x: myF.x, z: myF.z, rotY: myF.rotY, guard: "top", state: "idle", hp: 100, stun: 0, disconnected: false, t: Date.now() }).catch(() => {});
    onDisconnect(myRoomRef).update({ disconnected: true, leftAt: Date.now() }).catch(() => {});

    roomUnsubs.push(onValue(oppRef, (snap) => {
      const d = snap.val();
      if (!d) return;
      if (d.disconnected && !matchEnded) { triggerMatchEnd(myF.nick, "상대 이탈 몰수승"); return; }
      remoteTarget = { ...remoteTarget, ...d };
      if (d.state && d.state !== oppF.state) {
        oppF.state = d.state; oppF.stateT = 0;
        oppF.atkDir = d.atkDir || oppF.atkDir; oppF.atkType = d.atkType || oppF.atkType;
        oppF.atkHitDone = false;
      }
      oppF.guard = d.guard || oppF.guard;
    }));

    roomUnsubs.push(onValue(evRef, (snap) => {
      const ev = snap.val();
      if (!ev || ev.seq === lastEvSeq || ev.from === myKey) return;
      lastEvSeq = ev.seq;
      if (ev.type === "hit") {
        myF.hp = Math.max(0, myF.hp - (ev.dmg || 0));
        hitstopT = ev.crit ? 0.08 : 0.045; shakeMag = ev.crit ? 0.25 : 0.12;
        playDuelSfx(ev.crit ? "crit" : "hit");
        triggerFlash("rgba(239,68,68,0.34)");
        showCallout(ev.crit ? `💥 -${Math.round(ev.dmg)}` : `-${Math.round(ev.dmg)}`, "#fb7185");
        if (myF.hp <= 0 && !matchEnded) {
          update(rootRef, { winner: oppF.nick, reason: "K.O." }).catch(() => {});
          triggerKo(oppF, myF, "K.O.");
        }
      } else if (ev.type === "parried") {
        myF.stun = 1.2; myF.state = "idle";
        hitstopT = 0.11; shakeMag = 0.22;
        playDuelSfx("parry"); triggerFlash("rgba(56,189,248,0.35)");
        showCallout("⚡ 패링당함!", "#38bdf8");
      } else if (ev.type === "gbHit") {
        myF.stun = 1.05; myF.state = "idle";
        playDuelSfx("gb"); showCallout("💥 가드 브레이크!", "#fb923c");
      } else if (ev.type === "ko" && !matchEnded) {
        triggerMatchEnd(ev.winner, ev.reason || "K.O.");
      }
    }));

    roomUnsubs.push(onValue(rootRef, (snap) => {
      const r = snap.val();
      if (r && r.winner && !matchEnded) triggerMatchEnd(r.winner, r.reason || "종료");
    }));
  }

  function calcDamage(att, def, type, isCrit) {
    const diff = (att.lv || 1) - (def.lv || 1);
    const base = type === "heavy" ? 26 : 14;
    let dmg = base * Math.pow(1.26, Math.max(-7, Math.min(7, diff))) * att.tr.dmgM;
    const el = att.sw.element;
    if (el === "fire") dmg *= 1.08;
    if (el === "dark") dmg *= (Math.random() < 0.32 ? 1.4 : 1.1);
    if (el === "sun") dmg *= 1.18;
    if (isCrit) dmg *= 1.32;
    return Math.max(2, Math.min(85, dmg));
  }

  function startAttack(f, type) {
    const stmNeed = type === "heavy" ? 22 : 12;
    if (f.state !== "idle" || f.stun > 0 || f.stm < stmNeed) return false;
    f.stm = Math.max(0, f.stm - stmNeed);
    f.state = "attack";
    f.stateT = 0;
    f.atkType = type;
    f.atkDir = f.guard;
    f.atkHitDone = false;
    playDuelSfx("swing");
    return true;
  }

  function tryParryWithHeavy(meF, targetF) {
    // 상대 공격이 패링 윈도우(선딜 막바지~타격 직전)에 있고, 내 가드 방향이 일치하면 퍼펙트 패링!
    if (targetF.state !== "attack" || targetF.atkHitDone) return false;
    const isH = targetF.atkType === "heavy";
    const windDur = isH ? 0.44 : 0.24;
    const winStart = windDur - (0.20 + meF.tr.parryWin);
    const winEnd = windDur + 0.08;
    if (targetF.stateT < winStart || targetF.stateT > winEnd) return false;
    // 정면 대치 시 상대의 'left' 공격은 내 시점 'right' 가드로 막고, 'right'는 'left', 'top'은 'top'
    const neededGuard = targetF.atkDir === "top" ? "top" : (targetF.atkDir === "left" ? "right" : "left");
    if (meF.guard !== neededGuard) return false;

    const dist = Math.hypot(meF.x - targetF.x, meF.z - targetF.z);
    if (dist > 3.9 * targetF.tr.reach) return false;

    targetF.atkHitDone = true;
    targetF.state = "idle";
    targetF.stun = 1.25;
    targetF.stm = Math.max(0, targetF.stm - 28);
    meF.stm = Math.min(100, meF.stm + 18);
    hitstopT = 0.11; shakeMag = 0.22;
    playDuelSfx("parry");
    triggerFlash("rgba(56,189,248,0.38)");
    showCallout("🛡️ PERFECT PARRY!", "#38bdf8", 0.9);
    const mid = new THREE.Vector3((meF.x + targetF.x) / 2, 1.05, (meF.z + targetF.z) / 2);
    spawnSparks3D(mid, 0x38bdf8, 22);
    if (mode !== "ai" && meF === myF) sendEv({ type: "parried" });
    return true;
  }

  function resolveAttackHit(att, def, isMyAtk) {
    if (att.state !== "attack" || att.atkHitDone) return;
    const isH = att.atkType === "heavy";
    const windDur = isH ? 0.44 : 0.24;
    const swingDur = isH ? 0.20 : 0.15;
    if (att.stateT < windDur + 0.03 || att.stateT > windDur + swingDur) return;

    const dist = Math.hypot(att.x - def.x, att.z - def.z);
    const reach = 2.85 * att.tr.reach + Math.min(att.lv, 30) * 0.015;
    if (dist > reach) return;
    att.atkHitDone = true;

    if (def.dodgeT > 0.05) {
      showCallout("💨 회피!", "#7dd3fc", 0.5);
      return;
    }

    // 가드 블록 검사 (상단 강공은 가드불가 주황불!)
    const isUnblockable = isH && att.atkDir === "top";
    const neededGuard = att.atkDir === "top" ? "top" : (att.atkDir === "left" ? "right" : "left");
    if (!isUnblockable && def.stun <= 0 && def.state === "idle" && def.guard === neededGuard) {
      const chip = isH ? 3.5 : 0;
      def.hp = Math.max(1, def.hp - chip);
      def.stm = Math.max(0, def.stm - (isH ? 14 : 8));
      hitstopT = 0.04; shakeMag = 0.08;
      playDuelSfx("block");
      spawnSparks3D(new THREE.Vector3((att.x + def.x) / 2, 1.05, (att.z + def.z) / 2), 0xfef08a, 10);
      showCallout("🛡️ 가드!", "#cbd5e1", 0.45);
      return;
    }

    const isCrit = def.stun > 0 || isUnblockable;
    const dmg = calcDamage(att, def, att.atkType, isCrit);
    def.hp = Math.max(0, def.hp - dmg);
    def.stun = 0;
    hitstopT = isCrit ? 0.09 : 0.048;
    shakeMag = isCrit ? 0.26 : 0.13;
    playDuelSfx(isCrit ? "crit" : "hit");
    triggerFlash(isCrit ? "rgba(250,204,21,0.34)" : "rgba(239,68,68,0.28)");
    showCallout(isCrit ? `💥 -${Math.round(dmg)}` : `-${Math.round(dmg)}`, isCrit ? "#fde047" : "#fb7185", 0.65);
    spawnSparks3D(new THREE.Vector3(def.x, 1.05, def.z), parseInt((att.sw.glow || "#fb7185").slice(1), 16), isCrit ? 22 : 12);

    const el = att.sw.element;
    if (el === "fire") def.burnT = 2.6;
    if (el === "ice") def.slowT = 2.4;
    if (el === "poison") { def.poisonStacks = Math.min(3, def.poisonStacks + 1); def.poisonT = 3.2; }
    if (el === "water") att.hp = Math.min(100, att.hp + dmg * 0.2);

    if (mode !== "ai" && isMyAtk) sendEv({ type: "hit", dmg, crit: isCrit });

    if (def.hp <= 0 && !matchEnded) {
      if (mode !== "ai" && isMyAtk) {
        update(ref(rtdb, `duel_rooms/${mId}`), { winner: att.nick, reason: "K.O." }).catch(() => {});
        sendEv({ type: "ko", winner: att.nick, reason: "K.O." });
      }
      triggerKo(att, def, "K.O.");
    }
  }

  function triggerKo(att, def, reason) {
    if (matchEnded) return;
    introPhase = "ko";
    slowMoT = 0.85;
    shakeMag = 0.35;
    playDuelSfx("ko");
    triggerFlash("rgba(255,255,255,0.5)");
    showCallout("K.O.!", "#fde047", 1.3);
    spawnSparks3D(new THREE.Vector3(def.x, 1.0, def.z), 0xfde047, 32);
    triggerMatchEnd(att.nick, reason, 950);
  }

  async function triggerMatchEnd(winnerNick, reasonTxt, delayMs = 600) {
    if (matchEnded) return;
    matchEnded = true;
    const iWon = winnerNick === curUser.nickname;
    const bs = curUser.battleStats || { wins: 0, losses: 0, streak: 0, bestStreak: 0, rating: 1000, realWins: 0, realLosses: 0 };
    curUser.battleStats = bs;
    curUser.activeRealDuel = null;

    let title = iWon ? "🏆 VICTORY" : "💀 DEFEAT";
    let desc = "";

    if (mode === "ai") {
      if (iWon) {
        const oppLv = Math.max(1, Math.min(30, oppF.lv || 1));
        const prize = hasAiReward ? (AI_REWARD_TABLE[oppLv] || 1) : 0;
        const upset = oppLv > myF.lv;
        if (prize > 0) curUser.gold += prize;
        bs.wins++; bs.streak++; bs.bestStreak = Math.max(bs.bestStreak || 0, bs.streak);
        bs.rating = (bs.rating || 1000) + (upset ? 28 : 14);
        desc = `<b>${esc(oppF.nick)} (+${oppLv})</b> 격파 · ${reasonTxt}<br>` +
          (hasAiReward
            ? `<b style="color:#fde047;font-size:20px;">+${prize.toLocaleString()} G</b>` + (upset ? `<br><b style="color:#fb7185;">🔥 하극상 승리!</b>` : "")
            : `<b style="color:#94a3b8;font-size:15px;">연습전 승리 (0 G · 오늘 보상 10회 완료)</b>`);
        if (upset && hasAiReward) {
          sendGlobalChat("", `🔥 [3D 콜로세움 하극상] ${curUser.nickname}(+${myF.lv}) → ${oppF.nick}(+${oppLv}) 격파 (+${prize.toLocaleString()}G)`, true);
        }
      } else {
        bs.losses++; bs.streak = 0;
        bs.rating = Math.max(600, (bs.rating || 1000) - 10);
        desc = `<b>${esc(oppF.nick)} (+${oppF.lv})</b>에게 패배 · ${reasonTxt}`;
      }
    } else if (mode === "real") {
      if (iWon) {
        const prize = Math.round(oppF.sw.sell * 1.5);
        curUser.gold += prize;
        bs.wins++; bs.realWins = (bs.realWins || 0) + 1; bs.streak++;
        bs.bestStreak = Math.max(bs.bestStreak || 0, bs.streak);
        bs.rating = (bs.rating || 1000) + 40;
        title = "🔥 진검승부 승리!";
        desc = `<b>${esc(oppF.nick)} (+${oppF.lv})</b> 처단<br><b style="color:#fde047;font-size:20px;">+${prize.toLocaleString()} G (1.5배)</b>`;
        sendGlobalChat("", `🚨⚔️ [3D 진검승부] ${curUser.nickname}(+${myF.lv}) 승! ${oppF.nick}(+${oppF.lv}) 0강 리셋 · +${prize.toLocaleString()}G`, true);
      } else {
        const lostLv = curUser.swordLevel || 0;
        curUser.swordLevel = 0; curUser.sword = rollNewSword();
        bs.losses++; bs.realLosses = (bs.realLosses || 0) + 1; bs.streak = 0;
        bs.rating = Math.max(600, (bs.rating || 1000) - 30);
        title = "💀 진검승부 패배";
        desc = `<b>+${lostLv}강 검 → 0강 초기화</b>`;
      }
    } else {
      if (iWon) { bs.wins++; desc = `🤝 친선전 승리 · ${reasonTxt}`; }
      else { bs.losses++; desc = `🤝 친선전 패배 · ${reasonTxt}`; }
    }

    await saveUserData(curUser).catch(() => {});
    if (onUserMutatedCb) onUserMutatedCb();

    setTimeout(() => {
      stopMatchCleanup();
      document.getElementById("v12-res-ico").textContent = iWon ? "🏆" : "💀";
      document.getElementById("v12-res-title").textContent = title;
      document.getElementById("v12-res-desc").innerHTML = desc;
      const againBtn = document.getElementById("v12-res-again");
      const canAgain = mode === "ai" && (curUser.swordLevel || 0) >= 1;
      againBtn.classList.toggle("hidden", !canAgain);
      againBtn.onclick = () => {
        document.getElementById("v12-bat-result").classList.add("hidden");
        startAiMatchmaking();
      };
      document.getElementById("v12-res-ok").onclick = () => {
        document.getElementById("v12-bat-result").classList.add("hidden");
        document.getElementById("v12-arena-wrap").classList.add("hidden");
        document.getElementById("v12-bat-lobby").classList.remove("hidden");
        setMyActivity("3D 콜로세움 로비");
        renderLobby();
      };
      document.getElementById("v12-bat-result").classList.remove("hidden");
    }, delayMs);
  }

  // AI 두뇌 (3방향 가드 심리전 · 가끔 패링 · 강공 캔슬)
  const aiBrain = { thinkT: 0.25, strafe: 0, approach: 0 };
  function updateAI(dt) {
    const ai = oppF, pl = myF;
    aiBrain.thinkT -= dt;
    if (ai.stun > 0) return;
    const dx = pl.x - ai.x, dz = pl.z - ai.z;
    const dist = Math.hypot(dx, dz);

    // 플레이어 공격 반응 (가드 맞추기 또는 22% 패링)
    if (pl.state === "attack" && ai.state === "idle" && dist < 3.8) {
      const needG = pl.atkDir === "top" ? "top" : (pl.atkDir === "left" ? "right" : "left");
      if (Math.random() < dt * 7) ai.guard = needG;
      if (pl.stateT > 0.14 && Math.random() < dt * 1.4) {
        if (tryParryWithHeavy(ai, pl)) return;
      }
    }

    if (aiBrain.thinkT <= 0) {
      aiBrain.thinkT = 0.22 + Math.random() * 0.28;
      aiBrain.strafe = Math.random() < 0.35 ? 1 : Math.random() < 0.7 ? -1 : 0;
      aiBrain.approach = dist > 2.6 ? 1 : dist < 1.9 ? -0.7 : 0;

      if (ai.state === "idle") {
        if (Math.random() < 0.45) ai.guard = ["top", "left", "right"][Math.floor(Math.random() * 3)];
        if (dist <= 2.95 * ai.tr.reach) {
          const r = Math.random();
          if (pl.stun > 0) startAttack(ai, "heavy");
          else if (r < 0.42) startAttack(ai, "light");
          else if (r < 0.68) startAttack(ai, "heavy");
          else if (r < 0.80 && dist < 2.2) {
            ai.state = "gb"; ai.stateT = 0; ai.atkHitDone = false; playDuelSfx("swing");
          }
        }
      } else if (ai.state === "attack" && ai.atkType === "heavy" && ai.stateT > 0.16 && ai.stateT < 0.32 && Math.random() < 0.28) {
        // AI 강공 캔슬 페이크!
        ai.state = "idle"; ai.guard = ["top", "left", "right"][Math.floor(Math.random() * 3)];
      }
    }

    if (ai.state === "idle") {
      const fwdX = dx / (dist || 1), fwdZ = dz / (dist || 1);
      const rightX = -fwdZ, rightZ = fwdX;
      const spd = 2.9 * ai.tr.spdM * (ai.slowT > 0 ? 0.68 : 1);
      ai.vx = (fwdX * aiBrain.approach + rightX * aiBrain.strafe * 0.75) * spd;
      ai.vz = (fwdZ * aiBrain.approach + rightZ * aiBrain.strafe * 0.75) * spd;
    } else {
      ai.vx *= 0.85; ai.vz *= 0.85;
    }
  }

  function updateFighterPhysics(f, other, dt) {
    f.stun = Math.max(0, f.stun - dt);
    f.dodgeT = Math.max(0, f.dodgeT - dt);
    f.slowT = Math.max(0, f.slowT - dt);
    if (f.burnT > 0) { f.burnT -= dt; f.hp = Math.max(1, f.hp - 2.4 * dt); }
    if (f.poisonT > 0) { f.poisonT -= dt; f.hp = Math.max(1, f.hp - (1.3 * f.poisonStacks) * dt); }

    if (f.state === "idle" && f.stun <= 0) f.stm = Math.min(100, f.stm + 20 * dt);

    if (f.state === "attack") {
      f.stateT += dt * f.tr.spdM;
      const isH = f.atkType === "heavy";
      const wind = isH ? 0.44 : 0.24;
      const total = wind + (isH ? 0.20 : 0.15) + 0.10 + (isH ? 0.24 : 0.16);
      // 풀 스윙 전진 런지 스텝!
      if (f.stateT >= wind && f.stateT <= wind + 0.14) {
        const dx = other.x - f.x, dz = other.z - f.z, d = Math.hypot(dx, dz) || 1;
        if (d > 1.55) { f.x += (dx / d) * (isH ? 4.8 : 3.2) * dt; f.z += (dz / d) * (isH ? 4.8 : 3.2) * dt; }
      }
      if (f.stateT >= total) { f.state = "idle"; f.stateT = 0; }
    } else if (f.state === "gb") {
      f.stateT += dt;
      if (f.stateT >= 0.16 && !f.atkHitDone) {
        f.atkHitDone = true;
        const d = Math.hypot(other.x - f.x, other.z - f.z);
        if (d < 2.25 && other.state === "idle" && other.dodgeT <= 0) {
          other.stun = 1.05;
          playDuelSfx("gb");
          showCallout("💥 GUARD BREAK!", "#fb923c", 0.75);
          if (mode !== "ai" && f === myF) sendEv({ type: "gbHit" });
        }
      }
      if (f.stateT >= 0.42) { f.state = "idle"; f.stateT = 0; }
    }

    f.x += f.vx * dt;
    f.z += f.vz * dt;

    // 겹침 방지 최소 간격
    const dx = f.x - other.x, dz = f.z - other.z, d = Math.hypot(dx, dz);
    if (d < 1.35 && d > 0.001) {
      const push = (1.35 - d) * 0.5;
      f.x += (dx / d) * push; f.z += (dz / d) * push;
    }

    // 원형 투기장 경계 유지
    const rad = Math.hypot(f.x, f.z);
    if (rad > ARENA_RADIUS - 0.8) {
      const k = (ARENA_RADIUS - 0.8) / rad;
      f.x *= k; f.z *= k;
    }

    f.rotY = Math.atan2(other.x - f.x, other.z - f.z);
    if (Math.hypot(f.vx, f.vz) > 0.25) f.walk += dt * 11;
    f.rig.root.position.set(f.x, 0, f.z);
    f.rig.root.rotation.y = f.rotY;
  }

  // 리소스 정리 핸들러 등록
  activeCleanupFn = () => {
    window.removeEventListener("resize", onResize);
    f1.ribbon.dispose(); f2.ribbon.dispose();
    renderer.dispose();
    stageEl.innerHTML = "";
  };

  // === 60FPS 메인 루프 ===
  const projV = new THREE.Vector3();
  let lastT = performance.now();

  const loop = (now) => {
    if (!inMatch) return;
    matchRaf = requestAnimationFrame(loop);
    const rawDt = Math.min(0.04, (now - lastT) / 1000);
    lastT = now;
    const sec = now / 1000;

    // 화로 불꽃 일렁임
    fireFlames.forEach((fl) => {
      const s = 0.85 + Math.sin(sec * 16 + fl.phase) * 0.22;
      fl.flame.scale.set(s, s * 1.3, s);
      fl.pl.intensity = 1.0 + Math.sin(sec * 18 + fl.phase) * 0.28;
    });

    if (calloutTimer > 0) { calloutTimer -= rawDt; if (calloutTimer <= 0) calloutEl.classList.remove("show"); }
    if (flashT > 0) { flashT = Math.max(0, flashT - rawDt); flashEl.style.opacity = String(flashT / 0.18); } else { flashEl.style.opacity = "0"; }
    if (shakeMag > 0) shakeMag = Math.max(0, shakeMag - rawDt * 1.4);

    // 3D 스파크 업데이트
    for (let i = sparks3d.length - 1; i >= 0; i--) {
      const sp = sparks3d[i];
      sp.t -= rawDt;
      if (sp.t <= 0) { scene.remove(sp.m); sparks3d.splice(i, 1); continue; }
      sp.vy -= 11 * rawDt;
      sp.m.position.x += sp.vx * rawDt; sp.m.position.y += sp.vy * rawDt; sp.m.position.z += sp.vz * rawDt;
      sp.m.rotation.x += 12 * rawDt;
    }

    // === 1. 시네마틱 5단계 무컷 인트로 ===
    if (introPhase === "intro") {
      introT += rawDt;

      if (introT < T_ORBIT) {
        // ① 5.4초 380° 와이드 → 미디엄 오빗 (정확히 맞절 카메라로 무컷 안착!)
        introStep.textContent = "ARENA OVERVIEW";
        specCard.className = "fh-spec-card";
        const p = easeInOutCubic(introT / T_ORBIT);
        const startAng = Math.atan2(BOW_CAM_POS.x, BOW_CAM_POS.z) - Math.PI * 2.11;
        const endAng = Math.atan2(BOW_CAM_POS.x, BOW_CAM_POS.z);
        const ang = startAng + (endAng - startAng) * p;
        const dist = 12.2 + (BOW_CAM_POS.length() - 12.2) * p;
        const h = 6.8 + (BOW_CAM_POS.y - 6.8) * p;
        camPos.set(Math.sin(ang) * dist, h, Math.cos(ang) * dist);
        camLook.lerpVectors(new THREE.Vector3(0, 1.1, 0), BOW_CAM_LOOK, p);
        f1.rig.setDrawn(false); f2.rig.setDrawn(false);
      } else if (introT < T_ORBIT + T_BOW) {
        // ② 4.0초 여유로운 맞절 인사 (눈맞춤 -> 숙임 -> 정지 -> 허리 먼저 세우고 고개 들기 -> 눈맞춤)
        introStep.textContent = "RESPECTFUL BOW";
        const bt = introT - T_ORBIT;
        camPos.copy(BOW_CAM_POS);
        camLook.copy(BOW_CAM_LOOK);

        let torsoBow = 0, headBow = 0;
        if (bt < 0.6) { torsoBow = 0; headBow = 0; }
        else if (bt < 1.55) { const k = easeInOutCubic((bt - 0.6) / 0.95); torsoBow = 0.56 * k; headBow = 0.25 * k; }
        else if (bt < 2.25) { torsoBow = 0.56; headBow = 0.25; }
        else if (bt < 3.30) {
          const kT = easeOutCubic(Math.min(1, (bt - 2.25) / 0.72));
          const kH = easeOutCubic(Math.max(0, Math.min(1, (bt - 2.55) / 0.75)));
          torsoBow = 0.56 * (1 - kT);
          headBow = 0.25 * (1 - kH);
        }
        [f1, f2].forEach((f) => {
          f.rig.bodyPivot.rotation.set(torsoBow, 0, 0);
          f.rig.headGroup.rotation.set(headBow, 0, 0);
        });
      } else if (introT < T_ORBIT + T_BOW + T_P1) {
        // ③ P1(내 캐릭터) 4.6초 발도 + 종족 고유 포즈 + 스펙 카드
        const pt = introT - (T_ORBIT + T_BOW);
        introStep.textContent = `CHALLENGER · ${myF.nick}`;
        if (!p1DrawnSfx && pt > 0.28) { p1DrawnSfx = true; playDuelSfx("unsheathe"); }
        applySpeciesIntroPose(myF.rig, pt, sec);
        solveAntiClipping(myF.rig);
        if (pt > 0.55 && !p1CardShown) { p1CardShown = true; renderSpecCard(myF, false); }

        const push = easeOutCubic(Math.min(1, pt / 4.6)) * 0.55;
        const fDir = new THREE.Vector3(Math.sin(myF.rotY), 0, Math.cos(myF.rotY));
        camPos.set(myF.x + fDir.x * (3.1 - push) + 0.65, 1.48, myF.z + fDir.z * (3.1 - push));
        camLook.set(myF.x, 0.95, myF.z);
      } else if (introT < T_ORBIT + T_BOW + T_P1 + T_P2) {
        // ④ P2(상대 캐릭터) 4.6초 발도 + 종족 고유 포즈 + 스펙 카드
        const pt = introT - (T_ORBIT + T_BOW + T_P1);
        introStep.textContent = `OPPONENT · ${oppF.nick}`;
        if (!p2DrawnSfx && pt > 0.28) { p2DrawnSfx = true; playDuelSfx("unsheathe"); }
        applySpeciesIntroPose(oppF.rig, pt, sec);
        solveAntiClipping(oppF.rig);
        if (pt > 0.55 && !p2CardShown) { p2CardShown = true; renderSpecCard(oppF, true); }

        const push = easeOutCubic(Math.min(1, pt / 4.6)) * 0.55;
        const fDir = new THREE.Vector3(Math.sin(oppF.rotY), 0, Math.cos(oppF.rotY));
        camPos.set(oppF.x + fDir.x * (3.1 - push) - 0.65, 1.48, oppF.z + fDir.z * (3.1 - push));
        camLook.set(oppF.x, 0.95, oppF.z);
      } else if (introT < T_TOTAL_INTRO) {
        // ⑤ 3 · 2 · 1 · FIGHT! 카운트다운
        const ct = introT - (T_ORBIT + T_BOW + T_P1 + T_P2);
        specCard.className = "fh-spec-card";
        introStep.textContent = "GET READY";
        const num = Math.ceil(3.0 - ct);
        if (num >= 1 && num !== lastCdNum) {
          lastCdNum = num;
          cdCenter.className = "fh-cd-center show";
          cdCenter.textContent = String(num);
          playDuelSfx("heartbeat");
        } else if (ct >= 2.75 && lastCdNum !== 0) {
          lastCdNum = 0;
          cdCenter.className = "fh-cd-center show fight";
          cdCenter.textContent = "FIGHT!";
          playDuelSfx("gong");
        }
        // 전투 숄더 카메라로 부드럽게 정착
        const dx = oppF.x - myF.x, dz = oppF.z - myF.z, d = Math.hypot(dx, dz) || 1;
        const tgtCam = new THREE.Vector3(myF.x - (dx / d) * 4.2 + (-dz / d) * 0.65, 2.75, myF.z - (dz / d) * 4.2 + (dx / d) * 0.65);
        camPos.lerp(tgtCam, Math.min(1, rawDt * 6));
        camLook.lerp(new THREE.Vector3((myF.x + oppF.x) * 0.5, 1.05, (myF.z + oppF.z) * 0.5), Math.min(1, rawDt * 7));
        applyCombatPose(f1, f1.rig, sec); applyCombatPose(f2, f2.rig, sec);
      } else {
        skipIntro();
      }

      camera.position.copy(camPos);
      camera.lookAt(camLook);
      renderer.render(scene, camera);
      return;
    }

    // === 2. 실시간 3D 포아너 전투 페이즈 ===
    let dt = rawDt;
    if (hitstopT > 0) { hitstopT -= rawDt; dt = 0; }
    else if (slowMoT > 0) { slowMoT -= rawDt; dt = rawDt * 0.24; }

    if (!matchEnded && dt > 0) {
      timeLeft = Math.max(0, timeLeft - dt);
      if (timeLeft <= 10) document.getElementById("fh-timer-box").classList.add("urgent");

      // 입력 결합 (모바일 조이스틱 + PC WASD)
      const kx = (kb.d ? 1 : 0) - (kb.a ? 1 : 0);
      const ky = (kb.s ? 1 : 0) - (kb.w ? 1 : 0);
      const mx = Math.abs(input.moveX) > 0.08 ? input.moveX : kx;
      const my = Math.abs(input.moveY) > 0.08 ? input.moveY : ky;

      myF.guard = input.guard;

      // 이동 벡터 (락온 상대 기준 전후좌우)
      const dx = oppF.x - myF.x, dz = oppF.z - myF.z, d = Math.hypot(dx, dz) || 1;
      const fwdX = dx / d, fwdZ = dz / d;
      const rightX = -fwdZ, rightZ = fwdX;

      if (myF.stun <= 0 && myF.state === "idle") {
        const spd = 3.25 * myF.tr.spdM * (myF.slowT > 0 ? 0.68 : 1);
        myF.vx = (fwdX * (-my) + rightX * mx) * spd;
        myF.vz = (fwdZ * (-my) + rightZ * mx) * spd;

        if (input.dodgeQ && myF.stm >= 18) {
          myF.stm -= 18; myF.dodgeT = 0.28;
          const dX = Math.abs(mx) > 0.15 ? mx : 1;
          myF.vx = rightX * dX * 8.2; myF.vz = rightZ * dX * 8.2;
          playDuelSfx("swing");
        }
        if (input.lightQ) startAttack(myF, "light");
        if (input.heavyQ) {
          if (!tryParryWithHeavy(myF, oppF)) startAttack(myF, "heavy");
        }
        if (input.gbQ && myF.stm >= 15) {
          myF.stm -= 15; myF.state = "gb"; myF.stateT = 0; myF.atkHitDone = false;
          playDuelSfx("swing");
        }
      } else {
        // 강공 캔슬 (페이크!)
        if (input.feintQ && myF.state === "attack" && myF.atkType === "heavy" && myF.stateT < 0.38) {
          myF.state = "idle"; myF.stateT = 0;
          playDuelSfx("fake");
          showCallout("🎭 FEINT", "#c084fc", 0.45);
        }
        myF.vx *= 0.84; myF.vz *= 0.84;
      }
      input.lightQ = input.heavyQ = input.feintQ = input.gbQ = input.dodgeQ = false;

      if (mode === "ai") {
        updateAI(dt);
        updateFighterPhysics(myF, oppF, dt);
        updateFighterPhysics(oppF, myF, dt);
        resolveAttackHit(myF, oppF, true);
        resolveAttackHit(oppF, myF, false);
      } else {
        updateFighterPhysics(myF, oppF, dt);
        const a = 1 - Math.exp(-18 * dt);
        oppF.x += ((remoteTarget.x ?? oppF.x) - oppF.x) * a;
        oppF.z += ((remoteTarget.z ?? oppF.z) - oppF.z) * a;
        oppF.rotY = Math.atan2(myF.x - oppF.x, myF.z - oppF.z);
        oppF.rig.root.position.set(oppF.x, 0, oppF.z);
        oppF.rig.root.rotation.y = oppF.rotY;
        if (oppF.state === "attack") oppF.stateT += dt * oppF.tr.spdM;
        resolveAttackHit(myF, oppF, true);

        if (now - lastSyncAt >= 50 && myRoomRef) {
          lastSyncAt = now;
          update(myRoomRef, {
            x: +myF.x.toFixed(2), z: +myF.z.toFixed(2), rotY: +myF.rotY.toFixed(2),
            guard: myF.guard, state: myF.state, atkDir: myF.atkDir, atkType: myF.atkType,
            hp: +myF.hp.toFixed(1), stun: +myF.stun.toFixed(2), t: Date.now()
          }).catch(() => {});
        }
      }

      if (timeLeft <= 0 && !matchEnded) {
        const w = f1.hp >= f2.hp ? f1.nick : f2.nick;
        if (mode !== "ai" && isHost) update(ref(rtdb, `duel_rooms/${mId}`), { winner: w, reason: "판정승" }).catch(() => {});
        triggerMatchEnd(w, `판정 (${Math.round(myF.hp)}% vs ${Math.round(oppF.hp)}%)`, 500);
      }
    }

    // 포즈 + 8점 관통 방지 + 3D 검기 리본
    [f1, f2].forEach((f) => {
      applyCombatPose(f, f.rig, sec);
      solveAntiClipping(f.rig);
      const isSwinging = f.state === "attack" && f.stateT >= (f.atkType === "heavy" ? 0.36 : 0.18) && f.stateT <= (f.atkType === "heavy" ? 0.72 : 0.48);
      f.ribbon.push(f.rig.bladeBase, f.rig.bladeTip, isSwinging);
    });

    // === 우측 이동 시야 3중 보호 카메라 (자동숄더 / 하이뷰 / 대각락온) ===
    const dxC = oppF.x - myF.x, dzC = oppF.z - myF.z, distC = Math.hypot(dxC, dzC) || 1;
    const fX = dxC / distC, fZ = dzC / distC;
    const rX = -fZ, rZ = fX;
    const kxNow = (kb.d ? 1 : 0) - (kb.a ? 1 : 0);
    const rightMove = Math.abs(input.moveX) > 0.08 ? input.moveX : kxNow;

    const cm = CAM_MODES[camIdx].id;
    let camBack = 4.35, camH = 2.85, sideOff = 0.78;
    if (cm === "auto") {
      // 오른쪽으로 돌 때 카메라가 더 오른쪽·위쪽으로 열려 아바타 가림 원천 차단!
      sideOff = rightMove > 0.12 ? 1.38 + rightMove * 0.45 : (rightMove < -0.12 ? 0.42 : 0.85);
      camH = rightMove > 0.12 ? 3.25 : 2.85;
    } else if (cm === "high") {
      camBack = 4.9; camH = 4.35; sideOff = 0.55;
    } else {
      camBack = 5.1; camH = 3.1; sideOff = 1.95;
    }

    const tgtPos = new THREE.Vector3(myF.x - fX * camBack + rX * sideOff, camH, myF.z - fZ * camBack + rZ * sideOff);
    const tgtLook = new THREE.Vector3(
      myF.x * 0.25 + oppF.x * 0.75,
      1.05,
      myF.z * 0.25 + oppF.z * 0.75
    );
    const trackA = 1 - Math.exp(-22 * rawDt);
    camPos.lerp(tgtPos, trackA);
    camLook.lerp(tgtLook, trackA);

    // 3중 보호: 초근접/우측 회전 겹침 시 내 캐릭터 자동 반투명
    const alphaMe = distC < 2.15 && rightMove > 0.1 ? 0.36 : 1.0;
    myF.rig.setOpacity(alphaMe);

    camera.position.copy(camPos);
    if (shakeMag > 0.01) {
      camera.position.x += (Math.random() - 0.5) * shakeMag;
      camera.position.y += (Math.random() - 0.5) * shakeMag * 0.7;
    }
    camera.lookAt(camLook);

    // 포아너 3방향 삼각 인디케이터를 상대 몸 중앙에 실시간 투영
    projV.set(oppF.x, 1.05, oppF.z).project(camera);
    const swW = stageEl.clientWidth || window.innerWidth, swH = stageEl.clientHeight || window.innerHeight;
    guardUi.style.left = `${(projV.x * 0.5 + 0.5) * swW}px`;
    guardUi.style.top = `${(-projV.y * 0.5 + 0.5) * swH}px`;

    const atkOpp = oppF.state === "attack";
    const oppDirMirror = oppF.atkDir === "top" ? "top" : (oppF.atkDir === "left" ? "right" : "left");
    const isH = oppF.atkType === "heavy";
    const wind = isH ? 0.44 : 0.24;
    const inParryFlash = atkOpp && oppF.stateT >= wind - 0.20 && oppF.stateT <= wind + 0.08;
    const isUnblock = atkOpp && isH && oppF.atkDir === "top";

    ["top", "left", "right"].forEach((dir) => {
      const poly = document.getElementById(`fh-tri-${dir}`);
      if (!poly) return;
      if (atkOpp && oppDirMirror === dir) {
        poly.setAttribute("fill", inParryFlash ? "#ffffff" : isUnblock ? "#f97316" : "#ef4444");
        poly.setAttribute("stroke", inParryFlash ? "#38bdf8" : "#fef08a");
      } else if (myF.guard === dir) {
        poly.setAttribute("fill", "rgba(250,204,21,0.52)");
        poly.setAttribute("stroke", "#fef08a");
      } else {
        poly.setAttribute("fill", "rgba(148,163,184,0.18)");
        poly.setAttribute("stroke", "rgba(255,255,255,0.38)");
      }
    });

    // HUD 갱신
    const p1Pct = `${Math.max(0, Math.min(100, myF.hp))}%`;
    const p2Pct = `${Math.max(0, Math.min(100, oppF.hp))}%`;
    document.getElementById("fh-p1-hp").style.width = p1Pct;
    document.getElementById("fh-p1-trail").style.width = p1Pct;
    document.getElementById("fh-p2-hp").style.width = p2Pct;
    document.getElementById("fh-p2-trail").style.width = p2Pct;
    document.getElementById("fh-p1-stm").style.width = `${Math.max(0, Math.min(100, myF.stm))}%`;
    document.getElementById("fh-p2-stm").style.width = `${Math.max(0, Math.min(100, oppF.stm))}%`;
    document.getElementById("fh-timer-num").textContent = String(Math.ceil(timeLeft));

    renderer.render(scene, camera);
  };
  matchRaf = requestAnimationFrame(loop);
}
