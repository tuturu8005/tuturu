// v1.2.2 3D 콜로세움 — 테스트판(for-honor-colosseum.html) 1:1 무손실 이식 + 실서버 AI/실시간 진검승부 연동
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { db, rtdb } from "./firebase-config.js";
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { ref, set, update, onValue, onDisconnect, get } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { USER_COLLECTION, saveUserData } from "./auth-rank.js";
import { getSwordInfo, rollNewSword } from "./sword-data.js";
import { DEFAULT_AVATAR } from "./avatar-3d.js";
import { safeKey, formatPresence, setMyActivity, getInboxInvites, openSendInviteModal, acceptDuelInvite, rejectDuelInvite } from "./v12-social.js";
import { sendGlobalChat } from "./global-social.js";
import { showAlert } from "./patch-notes.js";
import { isMuted, toggleMute, startBgm } from "./sound-engine.js";

const AI_DAILY_REWARD_LIMIT = 10;
const MATCH_DURATION = 60;
const ARENA_RADIUS = 10.5;

// v1.2.2: AI 골드 보상 (기존 1/5 → 추가 ~20% 소폭 너프, 최소 1G)
const AI_REWARD_TABLE = [
  0, 1, 2, 6, 12, 25, 60, 135, 290, 580, 1150,
  2250, 4500, 8300, 15200, 35000, 86000, 200000, 450000, 960000, 2400000,
  5600000, 12800000, 28800000, 64000000, 144000000, 320000000, 720000000, 1600000000, 4000000000, 8000000000
];

const SPECIES_META = {
  human:    { name: "인간",     emoji: "🧑", defCol: 0x3b82f6, pose: "기사단 점프 경례" },
  shiba:    { name: "시바견",   emoji: "🐕", defCol: 0xe59a4b, pose: "쾌속 발도술" },
  cat:      { name: "고양이",   emoji: "🐱", defCol: 0xf8fafc, pose: "8자 칼돌리기" },
  chick:    { name: "병아리",   emoji: "🐥", defCol: 0xfacc15, pose: "파닥 더블홉" },
  duck:     { name: "오리",     emoji: "🦆", defCol: 0xf8fafc, pose: "뒤뚱 스핀 경례" },
  penguin:  { name: "펭귄",     emoji: "🐧", defCol: 0x1e293b, pose: "슬라이드 경례" },
  bear:     { name: "곰",       emoji: "🐻", defCol: 0x854d0e, pose: "쿵쾅 대포효" },
  panda:    { name: "판다",     emoji: "🐼", defCol: 0xf8fafc, pose: "360° 쿵푸 스핀" },
  frog:     { name: "개구리",   emoji: "🐸", defCol: 0x22c55e, pose: "개굴 하이점프" },
  rabbit:   { name: "토끼",     emoji: "🐰", defCol: 0xfbcfe8, pose: "깡총 더블홉" },
  fox:      { name: "여우",     emoji: "🦊", defCol: 0xea580c, pose: "쾌속 360° 검무" },
  capybara: { name: "카피바라", emoji: "🦫", defCol: 0xa16207, pose: "해탈 귤 밸런스" }
};

const WEAPON_TRAITS = {
  club:     { trait: "강타 +16%",     spd: "묵직", rch: "표준",   reachM: 1.00, dmgM: 1.12 },
  knife:    { trait: "쾌속 쿨-16%",   spd: "빠름", rch: "짧음",   reachM: 0.94, dmgM: 0.98 },
  sword:    { trait: "밸런스",        spd: "보통", rch: "표준",   reachM: 1.00, dmgM: 1.03 },
  katana:   { trait: "발도 리치↑",    spd: "빠름", rch: "길음",   reachM: 1.06, dmgM: 1.04 },
  dagger:   { trait: "초고속 쿨-24%", spd: "최속", rch: "짧음",   reachM: 0.90, dmgM: 0.95 },
  trident:  { trait: "최장 리치",     spd: "보통", rch: "최장",   reachM: 1.14, dmgM: 1.04 },
  scythe:   { trait: "고피해·사거리", spd: "보통", rch: "매우김", reachM: 1.10, dmgM: 1.12 },
  saber:    { trait: "광선 쾌검",     spd: "빠름", rch: "표준",   reachM: 1.03, dmgM: 1.06 },
  axe:      { trait: "파괴 +22%",     spd: "묵직", rch: "표준",   reachM: 0.98, dmgM: 1.16 },
  umbrella: { trait: "철벽 패링↑↑",   spd: "보통", rch: "표준",   reachM: 1.00, dmgM: 0.96 },
  leek:     { trait: "긴 리치·경쾌",  spd: "빠름", rch: "길음",   reachM: 1.08, dmgM: 1.00 },
  fish:     { trait: "스텝 이속↑",    spd: "빠름", rch: "길음",   reachM: 1.02, dmgM: 1.02 }
};

const FALLBACK_NPCS = [
  { nick: "방파제초보", swordLevel: 1,  sword: { family: "club",   element: "normal"  }, avatar: { species: "chick",    color: "#facc15", hat: "none" } },
  { nick: "갯벌단검객", swordLevel: 5,  sword: { family: "dagger", element: "water"   }, avatar: { species: "frog",     color: "#22c55e", hat: "straw" } },
  { nick: "우럭사냥꾼", swordLevel: 10, sword: { family: "katana", element: "fire"    }, avatar: { species: "shiba",    color: "#e59a4b", hat: "beanie" } },
  { nick: "심연검사",   swordLevel: 13, sword: { family: "scythe", element: "dark"    }, avatar: { species: "cat",      color: "#334155", hat: "glasses" } },
  { nick: "태양의기사", swordLevel: 15, sword: { family: "sword",  element: "sun"     }, avatar: { species: "fox",      color: "#ea580c", hat: "crown" } },
  { nick: "해탈바라",   swordLevel: 17, sword: { family: "sword",  element: "sun"     }, avatar: { species: "capybara", color: "#a16207", hat: "crown" } }
];

const CAM_MODES = ["자동숄더", "하이뷰", "대각락온"];
const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const hexStrToInt = (s, fallback) => {
  if (typeof s === "number") return s;
  const clean = String(s || "").replace("#", "");
  const n = parseInt(clean, 16);
  return Number.isFinite(n) ? n : fallback;
};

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

// === 테스트판 Web Audio SFX 1:1 ===
const SFX = {
  ctx: null,
  init() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    } catch (_) {}
  },
  play(type) {
    if (isMuted()) return;
    this.init();
    const ac = this.ctx;
    if (!ac) return;
    try {
      const t = ac.currentTime;
      if (type === "heartbeat") {
        [0, 0.14].forEach((off, idx) => {
          const o = ac.createOscillator(), g = ac.createGain();
          o.type = "sine";
          o.frequency.setValueAtTime(idx === 0 ? 78 : 60, t + off);
          o.frequency.exponentialRampToValueAtTime(30, t + off + 0.12);
          g.gain.setValueAtTime(idx === 0 ? 0.24 : 0.15, t + off);
          g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.14);
          o.connect(g); g.connect(ac.destination);
          o.start(t + off); o.stop(t + off + 0.15);
        });
      } else if (type === "gong") {
        [125, 190, 286, 445].forEach((f, idx) => {
          const o = ac.createOscillator(), g = ac.createGain();
          o.type = idx % 2 ? "triangle" : "sawtooth";
          o.frequency.setValueAtTime(f, t);
          o.frequency.exponentialRampToValueAtTime(f * 0.92, t + 0.78);
          g.gain.setValueAtTime(0.11 / (idx + 1), t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
          o.connect(g); g.connect(ac.destination);
          o.start(t); o.stop(t + 0.82);
        });
      } else if (type === "unsheathe") {
        [1900, 3200, 4600].forEach((f, idx) => {
          const o = ac.createOscillator(), g = ac.createGain();
          o.type = "triangle";
          o.frequency.setValueAtTime(f * 0.72, t);
          o.frequency.exponentialRampToValueAtTime(f * 1.18, t + 0.22);
          g.gain.setValueAtTime(0.09 / (idx + 1), t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
          o.connect(g); g.connect(ac.destination);
          o.start(t); o.stop(t + 0.27);
        });
      } else if (type === "hop") {
        const oh = ac.createOscillator(), gh = ac.createGain();
        oh.type = "sine";
        oh.frequency.setValueAtTime(320, t);
        oh.frequency.exponentialRampToValueAtTime(640, t + 0.11);
        gh.gain.setValueAtTime(0.11, t);
        gh.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        oh.connect(gh); gh.connect(ac.destination);
        oh.start(t); oh.stop(t + 0.13);
      } else if (type === "slam" || type === "bow") {
        const os = ac.createOscillator(), gs = ac.createGain();
        os.type = "sine";
        os.frequency.setValueAtTime(type === "slam" ? 132 : 88, t);
        os.frequency.exponentialRampToValueAtTime(34, t + 0.22);
        gs.gain.setValueAtTime(type === "slam" ? 0.24 : 0.12, t);
        gs.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        os.connect(gs); gs.connect(ac.destination);
        os.start(t); os.stop(t + 0.25);
      } else if (type === "parry") {
        [1580, 2520, 3980].forEach((f, idx) => {
          const o = ac.createOscillator(), g = ac.createGain();
          o.type = "triangle";
          o.frequency.setValueAtTime(f, t);
          o.frequency.exponentialRampToValueAtTime(f * 0.88, t + 0.32);
          g.gain.setValueAtTime(0.16 / (idx + 1), t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
          o.connect(g); g.connect(ac.destination);
          o.start(t); o.stop(t + 0.36);
        });
      } else if (type === "block") {
        const ob = ac.createOscillator(), gb = ac.createGain();
        ob.type = "square";
        ob.frequency.setValueAtTime(600, t);
        ob.frequency.exponentialRampToValueAtTime(220, t + 0.1);
        gb.gain.setValueAtTime(0.12, t);
        gb.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        ob.connect(gb); gb.connect(ac.destination);
        ob.start(t); ob.stop(t + 0.12);
      } else if (type === "whoosh") {
        const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.14), ac.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
        const src = ac.createBufferSource(); src.buffer = buf;
        const flt = ac.createBiquadFilter(); flt.type = "bandpass";
        flt.frequency.setValueAtTime(1850, t); flt.frequency.exponentialRampToValueAtTime(380, t + 0.13);
        const gw = ac.createGain(); gw.gain.setValueAtTime(0.2, t); gw.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        src.connect(flt); flt.connect(gw); gw.connect(ac.destination);
        src.start(t);
      } else if (type === "hit" || type === "heavyHit" || type === "ko") {
        const oi = ac.createOscillator(), gi = ac.createGain();
        oi.type = "sawtooth";
        const dur = type === "ko" ? 0.54 : type === "heavyHit" ? 0.25 : 0.15;
        oi.frequency.setValueAtTime(type === "ko" ? 155 : type === "heavyHit" ? 275 : 195, t);
        oi.frequency.exponentialRampToValueAtTime(34, t + dur);
        gi.gain.setValueAtTime(type === "ko" ? 0.3 : type === "heavyHit" ? 0.25 : 0.17, t);
        gi.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.02);
        oi.connect(gi); gi.connect(ac.destination);
        oi.start(t); oi.stop(t + dur + 0.04);
      }
    } catch (_) {}
  }
};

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

// 실서버 유저/무기 정보 -> 테스트판 spec 객체 포맷 변환
function buildFighterSpec(info) {
  const av = info.avatar || DEFAULT_AVATAR;
  const spId = SPECIES_META[av.species] ? av.species : "shiba";
  const spMeta = SPECIES_META[spId];
  const sw = getSwordInfo(info.lv || 1, info.sword);
  const tr = WEAPON_TRAITS[sw.family] || WEAPON_TRAITS.sword;
  return {
    id: spId,
    name: spMeta.name,
    emoji: spMeta.emoji,
    col: hexStrToInt(av.color, spMeta.defCol),
    hat: av.hat || "none",
    pose: spMeta.pose,
    nick: info.nick || "용사",
    lv: sw.lv,
    fam: sw.familyName,
    shape: sw.family,
    el: sw.elEmoji,
    elId: sw.element,
    elName: sw.elName,
    wpn: sw.name,
    trait: tr.trait,
    atk: sw.atk,
    sell: sw.sell,
    spd: tr.spd,
    rch: tr.rch,
    reachM: tr.reachM,
    dmgM: tr.dmgM,
    colHex: hexStrToInt(sw.col, 0xfef08a),
    glowHex: hexStrToInt(sw.glow, 0xf59e0b),
    rawSword: info.sword || null
  };
}

// === DOM 마운트 (테스트판 HTML 구조 1:1) ===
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
        <h3>⚔️ 콜로세움</h3>
        <span id="v12-bat-gold" class="v12-pill gold">0 G</span>
      </div>
      <div class="v12-tabs">
        <button id="v12-btab-ai" class="v12-tab on">🤖 AI 대전</button>
        <button id="v12-btab-pvp" class="v12-tab">🔥 1:1 대전</button>
        <button id="v12-btab-inbox" class="v12-tab">✉️ 도전장 <span id="v12-inbox-cnt"></span></button>
      </div>
      <div id="v12-bat-body" class="v12-scroll"></div>
    </div>

    <div id="v12-arena-wrap" class="hidden cinematic">
      <div id="fh-canvas-wrap"></div>
      <div id="fh-vignette"></div>
      <div id="fh-flash"></div>
      <div id="fh-lb-top" class="fh-letterbox"></div>
      <div id="fh-lb-bot" class="fh-letterbox"></div>

      <!-- Top Utility & Combat HUD -->
      <div id="fh-top-bar">
        <div class="fh-util-row">
          <div class="fh-util-group">
            <button id="fh-btn-cam-mode" class="fh-u-btn cam" type="button">🎥 시점: 자동숄더</button>
            <button id="fh-btn-quit" class="fh-u-btn" type="button">✖ 나가기</button>
          </div>
          <div class="fh-util-group">
            <button id="fh-btn-skip" class="fh-u-btn skip" type="button">⏭️ 스킵</button>
            <button id="fh-btn-mute" class="fh-u-btn" type="button">🔊</button>
          </div>
        </div>
        <div class="fh-hud-row">
          <div class="fh-fighter-hud left">
            <div class="fh-f-meta"><span id="fh-hud-p1-name">나</span><span id="fh-hud-p1-lv" class="fh-f-lv">+0</span></div>
            <div class="fh-hp-track"><div id="fh-p1-trail" class="fh-hp-trail"></div><div id="fh-p1-hp" class="fh-hp-fill"></div></div>
            <div class="fh-stam-track"><div id="fh-p1-stam" class="fh-stam-fill"></div></div>
          </div>
          <div id="fh-timer-box" class="fh-timer-box">
            <div id="fh-timer-num">60</div>
            <div id="fh-timer-lbl" class="fh-timer-lbl">TIME</div>
          </div>
          <div class="fh-fighter-hud right">
            <div class="fh-f-meta"><span id="fh-hud-p2-name">상대</span><span id="fh-hud-p2-lv" class="fh-f-lv">+0</span></div>
            <div class="fh-hp-track"><div id="fh-p2-trail" class="fh-hp-trail"></div><div id="fh-p2-hp" class="fh-hp-fill"></div></div>
            <div class="fh-stam-track"><div id="fh-p2-stam" class="fh-stam-fill"></div></div>
          </div>
        </div>
      </div>

      <!-- Spec Card -->
      <div id="fh-spec-card" class="hidden">
        <div class="fh-sc-inner">
          <div class="fh-sc-top">
            <span id="fh-sc-nick" class="fh-sc-nick">용사</span>
            <span id="fh-sc-lv" class="fh-sc-lv">+0</span>
          </div>
          <div id="fh-sc-sp" class="fh-sc-sp"></div>
          <div id="fh-sc-wpn" class="fh-sc-wpn"></div>
          <div class="fh-sc-sub">
            <span id="fh-sc-trait"></span>
            <span id="fh-sc-atk" class="fh-sc-atk"></span>
          </div>
          <div class="fh-sc-stats-row">
            <span>공속 <b id="fh-sc-spd"></b></span>
            <span>리치 <b id="fh-sc-rch"></b></span>
          </div>
        </div>
      </div>

      <!-- Countdown -->
      <div id="fh-cd-overlay" class="hidden">
        <div id="fh-cd-num">3</div>
      </div>

      <div id="fh-bow-caption" class="hidden">맞절</div>

      <!-- Projected 3-Direction Curved Wedge Guard Triangle HUD (Test Build 1:1) -->
      <div id="fh-guard-hud" class="hidden">
        <svg id="fh-guard-svg" viewBox="-60 -60 120 120">
          <path id="fh-w-top" class="fh-g-wedge" d="M 0,-4 L -34,-34 Q 0,-52 34,-34 Z" />
          <path id="fh-w-left" class="fh-g-wedge" d="M -4,2 L -38,-28 Q -52,14 -14,42 Z" />
          <path id="fh-w-right" class="fh-g-wedge" d="M 4,2 L 38,-28 Q 52,14 14,42 Z" />
          <text id="fh-guard-center-txt" x="0" y="2"></text>
        </svg>
      </div>

      <div id="fh-callout"></div>

      <!-- Controls (Test Build 1:1) -->
      <div id="fh-controls-layer">
        <div class="fh-ctrl-left">
          <button id="fh-btn-dodge" class="fh-act-btn" type="button">💨 회피</button>
          <div id="fh-joy-zone"><div id="fh-joy-knob"></div></div>
        </div>
        <div class="fh-ctrl-right">
          <button id="fh-btn-light" class="fh-act-btn" type="button">약공</button>
          <div id="fh-guard-pad">
            <div id="fh-gp-top" class="fh-gp-seg on">▲ 상</div>
            <div id="fh-gp-left" class="fh-gp-seg">◀ 좌</div>
            <div id="fh-gp-right" class="fh-gp-seg">우 ▶</div>
            <div id="fh-gp-dot"></div>
          </div>
          <button id="fh-btn-heavy" class="fh-act-btn" type="button">강공<br>패링</button>
          <button id="fh-btn-feint" class="fh-act-btn" type="button">캔슬</button>
          <button id="fh-btn-gb" class="fh-act-btn" type="button">가브</button>
        </div>
      </div>
    </div>

    <div id="v12-bat-result" class="v12-modal-bg hidden">
      <div class="v12-modal-box" style="text-align:center;">
        <div id="v12-res-ico" style="font-size:46px;margin-bottom:6px;">🏆</div>
        <h3 id="v12-res-title" style="margin:0 0 8px;font-size:24px;font-weight:900;font-style:italic;">VICTORY</h3>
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
  setMyActivity("콜로세움 로비");
  startBgm("battle");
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
  startBgm("home");
  if (onExitCb) onExitCb();
}

export function refreshBattleLobbyIfOpen() {
  const scr = document.getElementById("screen-v12-battle");
  if (scr && !scr.classList.contains("hidden") && !inMatch) renderLobby();
}

function renderLobby() {
  if (!curUser) return;
  const sw = getSwordInfo(curUser.swordLevel || 0, curUser.sword);
  const tr = WEAPON_TRAITS[sw.family] || WEAPON_TRAITS.sword;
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
            <span class="v12-chip">${tr.trait}</span>
            <span class="v12-chip gold">${bs.rating}pt</span>
            <span class="v12-chip hot">${bs.wins}승 ${bs.losses}패</span>
          </div>
        </div>
      </div>

      <button id="v12-btn-start-ai" class="v12-ai-cta" ${canEnter ? "" : "disabled"}>
        <b>${!canEnter ? "0강 참가 불가" : left > 0 ? "⚔️ AI 자동매칭" : "⚔️ AI 연습 매칭"}</b>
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
        <div><b class="sky">🤝 친선전:</b> 검·골드 변동 없는 순수 실력 대결</div>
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
              <button class="v12-mini-btn cancel" style="padding:9px 14px;" data-inv-no="${inv.id}">거절</button>
              <button class="v12-mini-btn real" style="flex:1;padding:9px;" data-inv-ok="${inv.id}">수락</button>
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
  SFX.init();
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
    p1Info: { nick: curUser.nickname, lv: curUser.swordLevel || 1, sword: curUser.sword, avatar: curUser.avatar || DEFAULT_AVATAR },
    p2Info: { nick: pick.nick, lv: pick.swordLevel || 1, sword: pick.sword || null, avatar: pick.avatar || DEFAULT_AVATAR }
  });
}

export function launchRealTimeMatch(user, matchInfo, callbacks) {
  curUser = user;
  if (callbacks && callbacks.onExit) onExitCb = callbacks.onExit;
  if (callbacks && callbacks.onUserMutated) onUserMutatedCb = callbacks.onUserMutated;
  mountBattleDOM();
  document.getElementById("screen-v12-battle").classList.remove("hidden");
  startBgm("battle");

  const meInfo = matchInfo.isHost ? matchInfo.host : matchInfo.guest;
  const oppInfo = matchInfo.isHost ? matchInfo.guest : matchInfo.host;

  launchArena3D({
    mode: matchInfo.mode,
    hasAiReward: false,
    matchId: matchInfo.matchId,
    isHost: matchInfo.isHost,
    p1Info: { nick: meInfo.nick, lv: meInfo.lv || 1, sword: meInfo.sword, avatar: meInfo.avatar || DEFAULT_AVATAR },
    p2Info: { nick: oppInfo.nick, lv: oppInfo.lv || 1, sword: oppInfo.sword, avatar: oppInfo.avatar || DEFAULT_AVATAR }
  });
}

function stopMatchCleanup() {
  inMatch = false;
  cancelAnimationFrame(matchRaf);
  roomUnsubs.forEach((u) => { try { u(); } catch (_) {} });
  roomUnsubs = [];
  myRoomRef = null;
  if (activeCleanupFn) { try { activeCleanupFn(); } catch (_) {} activeCleanupFn = null; }
}

// =========================================================================
// 테스트판 for-honor-colosseum.html 3D 아레나 1:1 무손실 이식 본체
// =========================================================================
function launchArena3D({ mode, hasAiReward, matchId: mId, isHost, p1Info, p2Info }) {
  stopMatchCleanup();
  inMatch = true;
  setMyActivity(mode === "real" ? "🔥 진검승부" : mode === "friendly" ? "🤝 친선전" : "⚔️ 콜로세움");

  const $ = (id) => document.getElementById(id);
  const arenaWrap = $("v12-arena-wrap");
  $("v12-bat-lobby").classList.add("hidden");
  $("v12-bat-result").classList.add("hidden");
  arenaWrap.classList.remove("hidden");

  const wrap = $("fh-canvas-wrap");
  wrap.innerHTML = "";
  const initW = Math.max(320, wrap.clientWidth || window.innerWidth || 360);
  const initH = Math.max(240, wrap.clientHeight || window.innerHeight || 640);

  // 1) Moody Dusk Colosseum Scene (테스트판 1:1)
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c0a16);
  scene.fog = new THREE.FogExp2(0x161020, 0.022);

  const camera = new THREE.PerspectiveCamera(48, initW / initH, 0.1, 140);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(initW, initH);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  wrap.appendChild(renderer.domElement);

  // r160 물리 라이팅 기준 r128 황혼 무드 동일 보정
  const hemiLight = new THREE.HemisphereLight(0x4c4675, 0x1b1218, 0.88);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xff9d5c, 1.85);
  sunLight.position.set(14, 11, 9);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 50;
  const scBound = 14;
  sunLight.shadow.camera.left = -scBound;
  sunLight.shadow.camera.right = scBound;
  sunLight.shadow.camera.top = scBound;
  sunLight.shadow.camera.bottom = -scBound;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.72);
  rimLight.position.set(-12, 7, -11);
  scene.add(rimLight);

  // Procedural Weathered Sandstone & Combat Rings Ground Texture (1:1)
  function createSandTexture() {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 512;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
    g.addColorStop(0, "#3d2c22");
    g.addColorStop(0.68, "#31231b");
    g.addColorStop(1, "#221712");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6500; i++) {
      const x = Math.random() * 512, y = Math.random() * 512;
      ctx.fillStyle = Math.random() < 0.5 ? "rgba(255,210,170,0.045)" : "rgba(0,0,0,0.08)";
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.strokeStyle = "rgba(250, 204, 21, 0.18)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(256, 256, 110, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(244, 63, 94, 0.22)";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(256, 256, 232, 0, Math.PI * 2); ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  const sandFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(ARENA_RADIUS + 0.9, ARENA_RADIUS + 1.3, 0.6, 48),
    new THREE.MeshStandardMaterial({ map: createSandTexture(), roughness: 0.94, metalness: 0.04 })
  );
  sandFloor.position.y = -0.3;
  sandFloor.receiveShadow = true;
  scene.add(sandFloor);

  // Dark Stone Perimeter Walls, Tiered Arches & 6 Flickering Braziers (1:1)
  const darkStone = new THREE.MeshStandardMaterial({ color: 0x262335, roughness: 0.92 });
  const midStone = new THREE.MeshStandardMaterial({ color: 0x342f44, roughness: 0.88 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.7, roughness: 0.4 });
  const torchLights = [];

  const PILLAR_CNT = 18;
  for (let i = 0; i < PILLAR_CNT; i++) {
    const ang = (i / PILLAR_CNT) * Math.PI * 2;
    const px = Math.cos(ang) * 12.2, pz = Math.sin(ang) * 12.2;
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.45, 6.2, 1.45), i % 2 === 0 ? midStone : darkStone);
    pillar.position.set(px, 3.1, pz);
    pillar.lookAt(0, 3.1, 0);
    pillar.castShadow = true; pillar.receiveShadow = true;
    scene.add(pillar);

    const angMid = ((i + 0.5) / PILLAR_CNT) * Math.PI * 2;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.3, 1.25), darkStone);
    lintel.position.set(Math.cos(angMid) * 12.5, 5.8, Math.sin(angMid) * 12.5);
    lintel.lookAt(0, 5.8, 0);
    scene.add(lintel);

    const outerWall = new THREE.Mesh(new THREE.BoxGeometry(5.2, 8.2, 1.1), darkStone);
    outerWall.position.set(Math.cos(angMid) * 14.0, 4.1, Math.sin(angMid) * 14.0);
    outerWall.lookAt(0, 4.1, 0);
    scene.add(outerWall);

    if (i % 3 === 0) {
      const bx = Math.cos(ang) * 11.45, bz = Math.sin(ang) * 11.45;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.24, 0.45, 8), ironMat);
      bowl.position.set(bx, 2.35, bz);
      scene.add(bowl);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.85, 6),
        new THREE.MeshBasicMaterial({ color: 0xff7b29 })
      );
      flame.position.set(bx, 2.9, bz);
      scene.add(flame);

      const pl = new THREE.PointLight(0xff6b2b, 2.2, 14, 1);
      pl.position.set(bx, 3.1, bz);
      scene.add(pl);
      torchLights.push({ light: pl, mesh: flame, base: 2.2, phase: i * 1.3 });
    }
  }

  const duskDisc = new THREE.Mesh(
    new THREE.CircleGeometry(10, 24),
    new THREE.MeshBasicMaterial({ color: 0xea580c, transparent: true, opacity: 0.14 })
  );
  duskDisc.position.set(0, 7.5, -42);
  scene.add(duskDisc);

  // 2) Weapons, 3D Ribbon & Cute 12-Species Avatar Builder (테스트판 1:1)
  const SHOULDER_BASE = new THREE.Vector3(0.48, 0.56, 0.12);
  const WRIST_BASE = new THREE.Vector3(0.0, -0.32, 0.08);
  const RIBBON_SEGS = 14;

  function createBladeRibbon(colorHex) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(RIBBON_SEGS * 2 * 3);
    const indices = [];
    for (let i = 0; i < RIBBON_SEGS - 1; i++) {
      const a = i * 2, b = a + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
      indices.push(a, b, c, b, d, c);
    }
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setIndex(indices);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.0,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { mesh, geo, mat, history: [] };
  }

  const _rbBase = new THREE.Vector3();
  const _rbTip = new THREE.Vector3();
  function updateBladeRibbon(m, active, isUnblockable, dt) {
    const rb = m.ribbon;
    if (!rb) return;
    if (active && m.handSword.visible) {
      m.handSwordMount.updateMatrixWorld(true);
      _rbBase.set(0, 0.14, 0).applyMatrix4(m.handSwordMount.matrixWorld);
      _rbTip.set(0, m.bladeLen, 0).applyMatrix4(m.handSwordMount.matrixWorld);
      rb.history.unshift({ base: _rbBase.clone(), tip: _rbTip.clone() });
      if (rb.history.length > RIBBON_SEGS) rb.history.pop();
      rb.mat.color.setHex(isUnblockable ? 0xff7b00 : m.baseEmissive);
      rb.mat.opacity = Math.min(0.84, rb.mat.opacity + dt * 14);
    } else {
      rb.mat.opacity = Math.max(0, rb.mat.opacity - dt * 6.0);
      if (rb.mat.opacity <= 0.01) rb.history.length = 0;
    }
    const posAttr = rb.geo.attributes.position;
    if (rb.history.length >= 2) {
      for (let i = 0; i < RIBBON_SEGS; i++) {
        const idx = Math.min(i, rb.history.length - 1);
        const h = rb.history[idx];
        posAttr.setXYZ(i * 2, h.base.x, h.base.y, h.base.z);
        posAttr.setXYZ(i * 2 + 1, h.tip.x, h.tip.y, h.tip.z);
      }
      posAttr.needsUpdate = true;
      rb.mesh.visible = true;
    } else {
      rb.mesh.visible = false;
    }
  }

  function buildWeapon3D(spec) {
    const g = new THREE.Group();
    const hiltMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.7 });
    const guardMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.72, roughness: 0.25 });
    const bladeMat = new THREE.MeshStandardMaterial({
      color: spec.colHex, emissive: spec.glowHex, emissiveIntensity: 0.72,
      metalness: 0.65, roughness: 0.22
    });

    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.3, 8), hiltMat);
    hilt.position.y = -0.04;
    g.add(hilt);

    if (spec.shape !== "leek" && spec.shape !== "fish") {
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.1), guardMat);
      guard.position.y = 0.12;
      g.add(guard);
    }

    const len = spec.shape === "dagger" || spec.shape === "knife" ? 1.0 :
                spec.shape === "trident" || spec.shape === "scythe" ? 1.62 : 1.38;

    if (spec.shape === "axe") {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len, 8), hiltMat);
      shaft.position.y = 0.12 + len * 0.5; g.add(shaft);
      const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.07), bladeMat);
      axeHead.position.set(0.14, 0.12 + len * 0.82, 0); g.add(axeHead);
    } else if (spec.shape === "trident") {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len * 0.85, 8), guardMat);
      pole.position.y = 0.12 + len * 0.42; g.add(pole);
      [-0.14, 0, 0.14].forEach((ox) => {
        const prong = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.42, 6), bladeMat);
        prong.position.set(ox, 0.12 + len * 0.92, 0); g.add(prong);
      });
    } else if (spec.shape === "scythe") {
      const sPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len, 8), hiltMat);
      sPole.position.y = 0.12 + len * 0.5; g.add(sPole);
      const sBlade = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.05), bladeMat);
      sBlade.position.set(0.24, 0.12 + len * 0.94, 0); sBlade.rotation.z = -0.35; g.add(sBlade);
    } else if (spec.shape === "club") {
      const club = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.05, len, 8), bladeMat);
      club.position.y = 0.12 + len * 0.5; g.add(club);
    } else if (spec.shape === "umbrella") {
      const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 8), guardMat);
      uPole.position.y = 0.12 + len * 0.5; g.add(uPole);
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.65, 8), bladeMat);
      canopy.position.y = 0.12 + len * 0.65; g.add(canopy);
    } else if (spec.shape === "leek") {
      const white = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, len * 0.45, 8), new THREE.MeshStandardMaterial({ color: 0xf8fafc, flatShading: true }));
      white.position.y = 0.12 + len * 0.22; g.add(white);
      const green = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.06, len * 0.6, 8), spec.lv >= 12 ? bladeMat : new THREE.MeshStandardMaterial({ color: 0x22c55e, flatShading: true }));
      green.position.y = 0.12 + len * 0.72; g.add(green);
    } else {
      const w = spec.shape === "knife" || spec.shape === "fish" ? 0.18 : spec.shape === "katana" ? 0.075 : 0.11;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.04), bladeMat);
      blade.position.y = 0.12 + len * 0.5; g.add(blade);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(w * 0.62, 0.22, 4), bladeMat);
      tip.position.y = 0.12 + len + 0.11; tip.rotation.y = Math.PI / 4; g.add(tip);
    }

    const tipFlash = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })
    );
    tipFlash.position.y = 0.12 + len + 0.08;
    g.add(tipFlash);

    const ubGlow = new THREE.PointLight(0xff6b00, 0, 5.2, 1);
    ubGlow.position.set(0, 0.9, 0);
    g.add(ubGlow);

    return { group: g, bladeMat, ubGlow, tipFlash, bladeLen: len + 0.18 };
  }

  function createFighterMesh(spec) {
    const hatId = spec.hat || "none";
    const root = new THREE.Group();
    const fadeMats = [];
    function mkMat(col, rough) {
      const mat = new THREE.MeshStandardMaterial({
        color: col, roughness: rough !== undefined ? rough : 0.72,
        flatShading: true, transparent: true, opacity: 1.0
      });
      fadeMats.push(mat);
      return mat;
    }

    const bodyMat = mkMat(spec.id === "human" ? 0x2563eb : spec.col);
    const headMat = mkMat(spec.id === "human" ? 0xfed7aa : spec.col);
    const legMat = mkMat(spec.id === "panda" ? 0x111827 : (spec.id === "chick" || spec.id === "duck" || spec.id === "penguin") ? 0xf97316 : spec.id === "human" ? 0x1e3a8a : spec.col);
    const darkMat = mkMat(0x0f172a, 0.5);
    const whiteMat = mkMat(0xf8fafc, 0.8);

    const pelvis = new THREE.Group();
    pelvis.position.y = 0.72;
    root.add(pelvis);

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.18, 0, 0);
    const lLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, 0.24), legMat);
    lLegMesh.position.y = -0.36; lLegMesh.castShadow = true;
    leftLeg.add(lLegMesh); pelvis.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.18, 0, 0);
    const rLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, 0.24), legMat);
    rLegMesh.position.y = -0.36; rLegMesh.castShadow = true;
    rightLeg.add(rLegMesh); pelvis.add(rightLeg);

    const torso = new THREE.Group();
    pelvis.add(torso);
    const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.74, 0.42), bodyMat);
    torsoMesh.position.y = 0.37; torsoMesh.castShadow = true;
    torso.add(torsoMesh);

    if (spec.id === "penguin" || spec.id === "shiba" || spec.id === "fox" || spec.id === "frog") {
      const belly = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.52, 0.06), spec.id === "frog" ? mkMat(0xbef264) : whiteMat);
      belly.position.set(0, 0.35, 0.21); torso.add(belly);
    }

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.16, -0.22);
    torso.add(tailPivot);
    if (spec.id === "shiba" || spec.id === "cat" || spec.id === "fox" || spec.id === "rabbit") {
      const tLen = spec.id === "fox" ? 0.44 : spec.id === "rabbit" ? 0.18 : 0.28;
      const tMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, tLen), spec.id === "fox" || spec.id === "rabbit" ? whiteMat : bodyMat);
      tMesh.position.set(0, 0.04, -tLen * 0.5); tailPivot.add(tMesh);
    }

    const head = new THREE.Group();
    head.position.set(0, 0.76, 0);
    torso.add(head);
    const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.54, 0.54), headMat);
    headMesh.position.y = 0.27; headMesh.castShadow = true; head.add(headMesh);

    [-0.14, 0.14].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, spec.id === "capybara" ? 0.04 : 0.09, 0.05), darkMat);
      eye.position.set(ex, 0.3, 0.27); head.add(eye);
    });

    const earsGroup = new THREE.Group();
    head.add(earsGroup);

    if (spec.id === "human") {
      const hair = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.58), mkMat(0x1e293b));
      hair.position.set(0, 0.52, -0.02); head.add(hair);
    } else if (spec.id === "shiba" || spec.id === "cat" || spec.id === "fox") {
      const earMat = spec.id === "fox" ? darkMat : headMat;
      [-0.2, 0.2].forEach((ex) => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 4), earMat);
        ear.position.set(ex, 0.62, 0); earsGroup.add(ear);
      });
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.18), whiteMat);
      snout.position.set(0, 0.18, 0.32); head.add(snout);
    } else if (spec.id === "chick" || spec.id === "duck" || spec.id === "penguin") {
      const beak = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, spec.id === "duck" ? 0.26 : 0.16), mkMat(0xf97316));
      beak.position.set(0, 0.2, 0.33); head.add(beak);
    } else if (spec.id === "rabbit") {
      [-0.14, 0.14].forEach((ex) => {
        const rEar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.44, 0.1), headMat);
        rEar.position.set(ex, 0.72, -0.04); earsGroup.add(rEar);
      });
    } else if (spec.id === "bear" || spec.id === "panda") {
      const bEarMat = spec.id === "panda" ? darkMat : headMat;
      [-0.22, 0.22].forEach((ex) => {
        const bEar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.12), bEarMat);
        bEar.position.set(ex, 0.56, 0); earsGroup.add(bEar);
      });
    } else if (spec.id === "frog") {
      [-0.16, 0.16].forEach((ex) => {
        const fEye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), headMat);
        fEye.position.set(ex, 0.56, 0.14); earsGroup.add(fEye);
      });
    } else if (spec.id === "capybara") {
      const cSnout = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.22), mkMat(0x78350f));
      cSnout.position.set(0, 0.2, 0.32); head.add(cSnout);
      const tang = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mkMat(0xf97316));
      tang.position.set(0, 0.64, 0.04); head.add(tang);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.04), mkMat(0x22c55e));
      leaf.position.set(0, 0.77, 0.04); head.add(leaf);
    }

    if (hatId === "beanie") {
      const beanie = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.58), mkMat(0xe11d48));
      beanie.position.set(0, 0.56, 0); head.add(beanie);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), whiteMat);
      pom.position.set(0, 0.7, 0); head.add(pom);
    } else if (hatId === "straw") {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.05, 16), mkMat(0xeab308));
      brim.position.set(0, 0.54, 0); head.add(brim);
      const topH = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.22, 16), mkMat(0xfacc15));
      topH.position.set(0, 0.66, 0); head.add(topH);
    } else if (hatId === "crown") {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.2, 6), mkMat(0xfacc15, 0.3));
      crown.position.set(0, 0.63, 0); head.add(crown);
    } else if (hatId === "glasses") {
      const gl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.08), darkMat);
      gl.position.set(0, 0.3, 0.29); head.add(gl);
    }

    const leftShoulder = new THREE.Group();
    leftShoulder.position.set(-0.46, 0.56, 0.08);
    torso.add(leftShoulder);
    const lUpper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.18), legMat);
    lUpper.position.y = -0.17; leftShoulder.add(lUpper);
    const leftElbow = new THREE.Group(); leftElbow.position.set(0, -0.32, 0); leftShoulder.add(leftElbow);
    const lFore = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.32, 0.16), legMat);
    lFore.position.y = -0.16; leftElbow.add(lFore);

    const rightShoulder = new THREE.Group();
    rightShoulder.position.copy(SHOULDER_BASE);
    torso.add(rightShoulder);
    const rUpper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.18), legMat);
    rUpper.position.y = -0.17; rightShoulder.add(rUpper);

    const rightElbow = new THREE.Group(); rightElbow.position.set(0, -0.32, 0); rightShoulder.add(rightElbow);
    const rFore = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.32, 0.16), legMat);
    rFore.position.y = -0.16; rightElbow.add(rFore);

    const rightWrist = new THREE.Group(); rightWrist.position.copy(WRIST_BASE); rightElbow.add(rightWrist);
    const handSwordMount = new THREE.Group(); rightWrist.add(handSwordMount);
    const handWpn = buildWeapon3D(spec);
    handSwordMount.add(handWpn.group);

    const backSwordMount = new THREE.Group();
    backSwordMount.position.set(-0.18, 0.52, -0.28);
    backSwordMount.rotation.z = -0.58;
    torso.add(backSwordMount);
    const backWpn = buildWeapon3D(spec);
    backSwordMount.add(backWpn.group);

    const ribbon = createBladeRibbon(spec.glowHex);

    return {
      root, pelvis, torso, head, earsGroup, tailPivot,
      leftLeg, rightLeg, leftShoulder, leftElbow,
      rightShoulder, rightElbow, rightWrist, handSwordMount,
      handSword: handWpn.group, backSword: backSwordMount,
      bladeMat: handWpn.bladeMat, ubGlow: handWpn.ubGlow, tipFlash: handWpn.tipFlash,
      bladeLen: handWpn.bladeLen, baseEmissive: spec.glowHex,
      fadeMats, curOpacity: 1.0, ribbon
    };
  }

  // 3) Strict 8-Point Anti-Clipping Solver (5 Iterations — 테스트판 1:1)
  const _invRoot = new THREE.Matrix4();
  const _pt = new THREE.Vector3();
  const SWORD_SAMPLES = [0.0, 0.143, 0.286, 0.429, 0.571, 0.714, 0.857, 1.0];

  function checkCapsulePenetration(px, py, pz, cx, cz, yMin, yMax, radius) {
    const clampedY = Math.max(yMin, Math.min(yMax, py));
    const dx = px - cx, dy = py - clampedY, dz = pz - cz;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist < radius) return { pen: radius - dist, dx, dy, dz, dist: Math.max(0.0001, dist) };
    return null;
  }

  function solveSwordAntiClipping(m) {
    m.rightShoulder.position.copy(SHOULDER_BASE);
    m.handSwordMount.position.set(0, 0, 0);
    if (!m.handSword.visible) return;

    let accShX = 0, accShZ = 0, accMtZ = 0, accPitch = 0;
    for (let iter = 0; iter < 5; iter++) {
      m.root.updateMatrixWorld(true);
      _invRoot.copy(m.root.matrixWorld).invert();

      let worstPen = 0, bestPushX = 0, bestPushZ = 0, hitHead = false;
      for (let i = 0; i < SWORD_SAMPLES.length; i++) {
        _pt.set(0, SWORD_SAMPLES[i] * m.bladeLen, 0);
        _pt.applyMatrix4(m.handSwordMount.matrixWorld);
        _pt.applyMatrix4(_invRoot);

        const c1 = checkCapsulePenetration(_pt.x, _pt.y, _pt.z, 0, 0, 0.12, 0.86, 0.52);
        const c2 = checkCapsulePenetration(_pt.x, _pt.y, _pt.z, 0, 0.02, 0.72, 1.72, 0.56);
        const hit = (c1 && c2) ? (c1.pen >= c2.pen ? c1 : c2) : (c1 || c2);
        if (hit && hit.pen > worstPen) {
          worstPen = hit.pen;
          hitHead = (hit === c2);
          bestPushX = (_pt.x >= -0.05 ? 1 : -1) * Math.max(0.25, Math.abs(hit.dx) / hit.dist) * hit.pen;
          bestPushZ = Math.max(0.55, (hit.dz > -0.15 ? 1 : 0.6)) * hit.pen;
        }
      }
      if (worstPen <= 0.004) break;
      accShX += bestPushX * 0.42;
      accShZ += bestPushZ * 0.55;
      accMtZ += bestPushZ * 0.48;
      if (hitHead) accPitch += worstPen * 0.45;

      m.rightShoulder.position.set(
        SHOULDER_BASE.x + Math.max(-0.22, Math.min(0.42, accShX)),
        SHOULDER_BASE.y,
        SHOULDER_BASE.z + Math.min(0.52, accShZ)
      );
      m.handSwordMount.position.set(0, 0, Math.min(0.45, accMtZ));
      if (accPitch > 0) m.rightWrist.rotation.x += Math.min(0.28, accPitch * 0.25);
    }
  }

  // 4) VFX Sparks & Shockwaves (1:1)
  const sparks = [];
  const sparkGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
  function spawnSparks(pos, colorHex, count, speed) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.position.copy(pos);
      scene.add(mesh);
      sparks.push({
        mesh,
        vx: (Math.random() - 0.5) * speed,
        vy: (Math.random() * 0.7 + 0.25) * speed,
        vz: (Math.random() - 0.5) * speed,
        life: 0.36 + Math.random() * 0.22
      });
    }
  }
  const shockwaves = [];
  function spawnShockwave(pos, colorHex) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.48, 24),
      new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    ring.position.copy(pos);
    ring.lookAt(camera.position);
    scene.add(ring);
    shockwaves.push({ mesh: ring, t: 0.34 });
  }

  // 5) Build Both Fighters (6.8-unit separation: P1 +3.4 vs P2 -3.4)
  const s1 = buildFighterSpec(p1Info);
  const s2 = buildFighterSpec(p2Info);
  const p1Mesh = createFighterMesh(s1);
  const p2Mesh = createFighterMesh(s2);
  scene.add(p1Mesh.root, p2Mesh.root);

  const createFighterState = (spec, mesh, isPlayer, startZ, startYaw) => ({
    spec, mesh, isPlayer,
    pos: new THREE.Vector3(0, 0, startZ),
    vel: new THREE.Vector3(),
    yaw: startYaw,
    hp: 100, stam: 100, exhausted: false,
    guard: "TOP", state: "idle", stateT: 0,
    attackDir: "TOP", unblockable: false, hitResolved: false,
    chainCount: 0, walkPhase: 0, dodgeDir: new THREE.Vector3(),
    burnT: 0, poisonT: 0, poisonStacks: 0, slowT: 0
  });

  const p1 = createFighterState(s1, p1Mesh, true, 3.4, Math.PI);
  const p2 = createFighterState(s2, p2Mesh, false, -3.4, 0);

  // 진검승부 이탈 페널티 마커 기록
  if (mode === "real" && mId && curUser) {
    curUser.activeRealDuel = {
      matchId: mId, opponent: s2.nick, mySwordLv: s1.lv,
      oppSellReward: Math.round(s2.sell * 1.5), startedAt: Date.now()
    };
    saveUserData(curUser).catch(() => {});
  }

  // HUD 초기 세팅
  $("fh-hud-p1-name").textContent = s1.nick;
  $("fh-hud-p1-lv").textContent = `+${s1.lv} ${s1.el}`;
  $("fh-hud-p2-name").textContent = s2.nick;
  $("fh-hud-p2-lv").textContent = `+${s2.lv} ${s2.el}`;
  $("fh-p1-hp").style.width = "100%"; $("fh-p1-trail").style.width = "100%";
  $("fh-p2-hp").style.width = "100%"; $("fh-p2-trail").style.width = "100%";
  $("fh-p1-stam").style.width = "100%"; $("fh-p2-stam").style.width = "100%";
  $("fh-timer-num").textContent = String(MATCH_DURATION);
  $("fh-timer-lbl").textContent = mode === "real" ? "🔥진검" : mode === "friendly" ? "🤝친선" : hasAiReward ? "AI" : "연습";
  $("fh-timer-box").classList.remove("urgent");
  $("fh-bow-caption").textContent = "맞절";
  $("fh-bow-caption").classList.add("hidden");
  $("fh-cd-overlay").classList.add("hidden");
  $("fh-spec-card").classList.add("hidden");
  $("fh-guard-hud").classList.add("hidden");
  $("fh-btn-skip").classList.toggle("hidden", mode !== "ai");
  $("fh-btn-mute").textContent = isMuted() ? "🔇" : "🔊";
  arenaWrap.classList.add("cinematic");

  p1Mesh.backSword.visible = true; p1Mesh.handSword.visible = false;
  p2Mesh.backSword.visible = true; p2Mesh.handSword.visible = false;

  let phase = "orbit"; // orbit -> bow -> p1_intro -> p2_intro -> countdown -> fight -> ko -> ended
  let stageT = 0;
  let stageFlags = {};
  let lastCdSec = 4;
  let matchTimer = MATCH_DURATION;
  let hitstopT = 0, slowMoT = 0, shakeMag = 0;
  let camModeIdx = 0;
  let matchEnded = false;
  let lastSyncAt = 0, lastEvSeq = 0, oppIntroReady = false;
  let remoteTarget = { x: p2.pos.x, z: p2.pos.z, guard: "TOP", state: "idle", attackDir: "TOP", unblockable: false };

  function showSpecCard(spec, isOpp) {
    const card = $("fh-spec-card");
    card.className = isOpp ? "opp" : "";
    $("fh-sc-nick").textContent = spec.nick;
    $("fh-sc-lv").textContent = `+${spec.lv}`;
    $("fh-sc-sp").textContent = `${spec.emoji} ${spec.name} · ${spec.pose}`;
    $("fh-sc-wpn").textContent = `${spec.el} [${spec.elName}] ${spec.wpn}`;
    $("fh-sc-trait").textContent = `${spec.fam} · ${spec.trait}`;
    $("fh-sc-atk").textContent = `ATK ${spec.atk.toLocaleString()}`;
    $("fh-sc-spd").textContent = spec.spd;
    $("fh-sc-rch").textContent = spec.rch;
    card.classList.remove("hidden");
    card.style.animation = "none";
    void card.offsetWidth;
    card.style.animation = "";
  }
  const hideSpecCard = () => $("fh-spec-card").classList.add("hidden");

  function showCallout(text, col) {
    const el = $("fh-callout");
    el.textContent = text;
    el.style.color = col || "#fef08a";
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("show"), 650);
  }
  function flashScreen(rgba, opacity) {
    const el = $("fh-flash");
    el.style.background = rgba;
    el.style.opacity = String(opacity || 0.35);
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.style.opacity = "0"; }, 95);
  }

  function enterFightNow() {
    p1Mesh.backSword.visible = false; p1Mesh.handSword.visible = true;
    p2Mesh.backSword.visible = false; p2Mesh.handSword.visible = true;
    hideSpecCard();
    $("fh-bow-caption").classList.add("hidden");
    $("fh-cd-overlay").classList.add("hidden");
    arenaWrap.classList.remove("cinematic");
    $("fh-btn-skip").classList.add("hidden");
    $("fh-guard-hud").classList.remove("hidden");
    phase = "fight";
    SFX.play("gong");
  }

  // 실시간 PvP RTDB 연동
  const sendEv = (ev) => {
    if (mode === "ai" || !mId) return;
    update(ref(rtdb, `duel_rooms/${mId}/events`), {
      seq: Date.now() + Math.floor(Math.random() * 1000), from: safeKey(curUser.nickname), ...ev
    }).catch(() => {});
  };

  if (mode !== "ai" && mId) {
    const myKey = safeKey(curUser.nickname), oppKey = safeKey(s2.nick);
    myRoomRef = ref(rtdb, `duel_rooms/${mId}/players/${myKey}`);
    const oppRef = ref(rtdb, `duel_rooms/${mId}/players/${oppKey}`);
    const evRef = ref(rtdb, `duel_rooms/${mId}/events`);
    const rootRef = ref(rtdb, `duel_rooms/${mId}`);

    set(myRoomRef, { x: p1.pos.x, z: p1.pos.z, guard: "TOP", state: "idle", attackDir: "TOP", unblockable: false, hp: 100, introReady: false, disconnected: false, t: Date.now() }).catch(() => {});
    onDisconnect(myRoomRef).update({ disconnected: true, leftAt: Date.now() }).catch(() => {});

    roomUnsubs.push(onValue(oppRef, (snap) => {
      const d = snap.val();
      if (!d) return;
      if (d.disconnected && !matchEnded) { finishMatch(p1, "상대 이탈 몰수승", 450); return; }
      if (d.introReady) oppIntroReady = true;
      // 상대 좌표는 180도 미러링(내가 항상 +Z, 상대가 -Z 기준)
      remoteTarget = { x: -(d.x || 0), z: -(d.z || 0), guard: d.guard || "TOP", state: d.state || "idle", attackDir: d.attackDir || "TOP", unblockable: !!d.unblockable };
      if (d.state && d.state !== p2.state) {
        p2.state = d.state; p2.stateT = 0; p2.attackDir = d.attackDir || "TOP"; p2.unblockable = !!d.unblockable; p2.hitResolved = false;
      }
      p2.guard = d.guard || p2.guard;
    }));

    roomUnsubs.push(onValue(evRef, (snap) => {
      const ev = snap.val();
      if (!ev || ev.seq === lastEvSeq || ev.from === myKey) return;
      lastEvSeq = ev.seq;
      if ((ev.type === "hit" || ev.type === "parried" || ev.type === "gb") && phase !== "fight") return;
      if (ev.type === "hit") {
        p1.hp = Math.max(0, p1.hp - (ev.dmg || 0));
        p1.state = "hurt"; p1.stateT = 0; p1.chainCount = 0;
        hitstopT = ev.heavy ? 0.09 : 0.05; shakeMag = ev.heavy ? 0.28 : 0.15;
        SFX.play(ev.heavy ? "heavyHit" : "hit");
        flashScreen("rgba(225, 29, 72, 0.52)", 0.36);
        spawnSparks(p1.pos.clone().add(new THREE.Vector3(0, 1.18, 0)), s2.glowHex, ev.heavy ? 24 : 14, 7.6);
        if (p1.hp <= 0 && !matchEnded) {
          update(rootRef, { winner: s2.nick, reason: "K.O." }).catch(() => {});
          triggerKO(p2, p1, "K.O.");
        }
      } else if (ev.type === "parried") {
        p1.state = "stagger"; p1.stateT = 0; p1.unblockable = false; p1.chainCount = 0;
        p1.stam = Math.max(0, p1.stam - 26);
        hitstopT = 0.11; shakeMag = 0.26;
        SFX.play("parry"); flashScreen("rgba(56, 189, 248, 0.45)", 0.42);
        showCallout("⚡ 패링당함!", "#38bdf8");
      } else if (ev.type === "gb") {
        p1.state = "stagger"; p1.stateT = 0; p1.chainCount = 0;
        SFX.play("heavyHit"); showCallout("💥 GUARD BREAK!", "#f97316");
      } else if (ev.type === "ko" && !matchEnded) {
        finishMatch(ev.winner === s1.nick ? p1 : p2, ev.reason || "K.O.", 500);
      }
    }));

    roomUnsubs.push(onValue(rootRef, (snap) => {
      const r = snap.val();
      if (r && r.winner && !matchEnded) finishMatch(r.winner === s1.nick ? p1 : p2, r.reason || "종료", 500);
    }));
  }

  // 6) Cute Snappy 12-Species Poses & 5-Step Uncut Intro (테스트판 1:1)
  const BOW_CAM_POS = new THREE.Vector3(0, 6.2, 10.6);
  const BOW_CAM_LOOK = new THREE.Vector3(0, 0.85, -0.8);
  const BOW_CAM_ANGLE = Math.atan2(BOW_CAM_POS.z, BOW_CAM_POS.x);
  const BOW_CAM_RADIUS = Math.hypot(BOW_CAM_POS.x, BOW_CAM_POS.z);

  const easeInOutCubic = (x) => { const c = Math.max(0, Math.min(1, x)); return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2; };
  const easeOutBack = (x) => { const c = Math.max(0, Math.min(1, x)); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2); };

  function applyNeutralPose(m, dt) {
    const k = Math.min(1, dt * 12);
    m.pelvis.position.y += (0.72 - m.pelvis.position.y) * k;
    m.pelvis.scale.lerp(new THREE.Vector3(1, 1, 1), k);
    m.torso.rotation.x += (0 - m.torso.rotation.x) * k;
    m.torso.rotation.y += (0 - m.torso.rotation.y) * k;
    m.head.rotation.x += (0 - m.head.rotation.x) * k;
    m.head.rotation.z += (0 - m.head.rotation.z) * k;
    m.earsGroup.rotation.z += (0 - m.earsGroup.rotation.z) * k;
    m.tailPivot.rotation.y += (0 - m.tailPivot.rotation.y) * k;
    m.leftShoulder.rotation.x += (0 - m.leftShoulder.rotation.x) * k;
    m.leftShoulder.rotation.z += (-0.14 - m.leftShoulder.rotation.z) * k;
    m.rightShoulder.rotation.x += (0 - m.rightShoulder.rotation.x) * k;
    m.rightShoulder.rotation.z += (0.14 - m.rightShoulder.rotation.z) * k;
    m.rightElbow.rotation.x += (0 - m.rightElbow.rotation.x) * k;
    m.rightWrist.rotation.x += (0 - m.rightWrist.rotation.x) * k;
    m.rightWrist.rotation.z += (0 - m.rightWrist.rotation.z) * k;
    solveSwordAntiClipping(m);
    updateBladeRibbon(m, false, false, dt);
  }

  function applySpeciesIntroPose(actor, t, dt) {
    const m = actor.mesh, sp = actor.spec.id, k = Math.min(1, dt * 18);
    let hipY = 0.72, sx = 1, sy = 1, sz = 1;
    let torsoY = 0, torsoX = 0, headX = 0, headZ = 0, earZ = 0, tailY = 0;
    let rShX = -1.35, rShZ = 0.35, rElX = -0.25, wX = 0.35, wZ = 0;
    let lShX = -0.35, lShZ = -0.25, extraYaw = 0;

    if (t < 0.58) {
      const pre = Math.min(1, t / 0.58);
      hipY = 0.72 - Math.sin(pre * Math.PI) * 0.10;
      sy = 1 - Math.sin(pre * Math.PI) * 0.10;
      sx = sz = 1 + Math.sin(pre * Math.PI) * 0.06;
      rShX = -2.55; rShZ = 0.28; rElX = -0.55;
    } else {
      const pt = t - 0.58;
      const snap = easeOutBack(Math.min(1, pt / 0.38));
      const hop1 = pt < 0.42 ? Math.sin((pt / 0.42) * Math.PI) : 0;
      const dblHop = pt < 0.72 ? Math.abs(Math.sin((pt / 0.36) * Math.PI)) : 0;

      if (sp === "shiba") {
        hipY = 0.72 + hop1 * 0.34; sy = 1 + hop1 * 0.14; sx = sz = 1 - hop1 * 0.06;
        torsoY = -0.42 * snap; headZ = 0.22 * Math.sin(pt * 5.5) + 0.14;
        tailY = Math.sin(pt * 24) * 0.75;
        rShX = -1.45 * snap; rShZ = 0.62 * snap; wX = 0.85 * snap; wZ = -0.28;
        lShX = -0.7; lShZ = -0.4;
      } else if (sp === "cat") {
        hipY = 0.72 + hop1 * 0.42; sy = 1 + hop1 * 0.16; sx = sz = 1 - hop1 * 0.07;
        torsoY = 0.38 * snap; headZ = -0.22; tailY = Math.sin(pt * 10) * 0.5;
        rShX = -1.45; rShZ = 0.78; wX = 0.55 + Math.sin(pt * 9) * 0.32; wZ = Math.cos(pt * 9) * 0.55;
      } else if (sp === "chick") {
        hipY = 0.72 + dblHop * 0.32 + Math.abs(Math.sin(pt * 7)) * 0.06;
        sy = 1 + dblHop * 0.15; sx = sz = 1 - dblHop * 0.07;
        lShX = -1.4; lShZ = -0.55 - Math.abs(Math.sin(pt * 18)) * 0.75;
        rShX = -2.65 * snap; rShZ = 0.28; wX = 0.1; headX = -0.15;
      } else if (sp === "duck") {
        extraYaw = easeOutBack(Math.min(1, pt / 0.55)) * Math.PI * 2;
        hipY = 0.72 + Math.abs(Math.sin(pt * 10)) * 0.14; torsoX = -0.12;
        rShX = -1.75 * snap; rShZ = 0.85; wX = 0.25; lShX = -1.1; lShZ = -0.85;
      } else if (sp === "penguin") {
        hipY = 0.72 + hop1 * 0.24; torsoX = 0.24 * Math.exp(-pt * 2.5) - 0.06;
        lShX = -1.9 * snap; lShZ = 0.25; rShX = -1.55 * snap; rShZ = 0.24; wX = 0.12;
        headZ = Math.sin(pt * 6) * 0.12;
      } else if (sp === "bear") {
        hipY = 0.72 + hop1 * 0.32; sy = 1 + hop1 * 0.12; sx = sz = 1 + (1 - hop1) * 0.05;
        torsoX = -0.18 * snap; headX = -0.22; rShX = -2.45 * snap; rShZ = 0.62; wX = 0.2;
        lShX = -2.1 * snap; lShZ = -0.68;
      } else if (sp === "panda") {
        extraYaw = easeOutBack(Math.min(1, pt / 0.52)) * Math.PI * 2;
        hipY = 0.72 + hop1 * 0.38 + Math.sin(pt * 8) * 0.05; torsoY = -0.32 * snap;
        rShX = -1.4 * snap; rShZ = 0.62; wX = 0.45; lShX = -1.55 * snap; lShZ = 0.15;
      } else if (sp === "frog") {
        const fHop = pt < 0.48 ? Math.sin((pt / 0.48) * Math.PI) : 0;
        hipY = fHop > 0 ? (0.72 + fHop * 0.68) : 0.56;
        sy = fHop > 0 ? (1 + fHop * 0.22) : 0.88; sx = sz = fHop > 0 ? (1 - fHop * 0.1) : 1.1;
        torsoX = 0.18; rShX = -1.3 * snap; rShZ = 0.72; wX = 0.92 * snap;
      } else if (sp === "rabbit") {
        hipY = 0.72 + dblHop * 0.46; sy = 1 + dblHop * 0.18; sx = sz = 1 - dblHop * 0.08;
        earZ = Math.sin(pt * 14) * 0.24; tailY = Math.sin(pt * 18) * 0.4;
        rShX = -2.25 * snap; rShZ = 0.58; wX = 0.35; wZ = -0.35; lShX = -1.2; lShZ = -0.5;
      } else if (sp === "fox") {
        extraYaw = easeOutBack(Math.min(1, pt / 0.46)) * Math.PI * 2;
        hipY = 0.72 + hop1 * 0.28; torsoY = 0.44 * snap;
        headX = Math.sin(Math.min(Math.PI, Math.max(0, (pt - 0.55) * 6))) * 0.24;
        tailY = Math.sin(pt * 12) * 0.6; rShX = -1.52 * snap; rShZ = 0.72; wX = 0.55; wZ = -0.45;
      } else if (sp === "capybara") {
        hipY = 0.72 + hop1 * 0.22; sy = 1 + hop1 * 0.1; sx = sz = 1 - hop1 * 0.05;
        rShX = -1.55 * snap; rShZ = 0.32; wX = 0.05; lShX = -0.25; lShZ = -0.18;
      } else {
        hipY = 0.72 + hop1 * 0.3; sy = 1 + hop1 * 0.12; sx = sz = 1 - hop1 * 0.06;
        rShX = -1.62 * snap; rShZ = 0.28; wX = 0.15; lShX = -1.25 * snap; lShZ = 0.32;
      }
    }

    m.root.rotation.y = actor.yaw + extraYaw;
    m.pelvis.position.y += (hipY - m.pelvis.position.y) * k;
    m.pelvis.scale.lerp(new THREE.Vector3(sx, sy, sz), k);
    m.torso.rotation.y += (torsoY - m.torso.rotation.y) * k;
    m.torso.rotation.x += (torsoX - m.torso.rotation.x) * k;
    m.head.rotation.x += (headX - m.head.rotation.x) * k;
    m.head.rotation.z += (headZ - m.head.rotation.z) * k;
    m.earsGroup.rotation.z += (earZ - m.earsGroup.rotation.z) * k;
    m.tailPivot.rotation.y += (tailY - m.tailPivot.rotation.y) * k;
    m.rightShoulder.rotation.x += (rShX - m.rightShoulder.rotation.x) * k;
    m.rightShoulder.rotation.z += (rShZ - m.rightShoulder.rotation.z) * k;
    m.rightElbow.rotation.x += (rElX - m.rightElbow.rotation.x) * k;
    m.rightWrist.rotation.x += (wX - m.rightWrist.rotation.x) * k;
    m.rightWrist.rotation.z += (wZ - m.rightWrist.rotation.z) * k;
    m.leftShoulder.rotation.x += (lShX - m.leftShoulder.rotation.x) * k;
    m.leftShoulder.rotation.z += (lShZ - m.leftShoulder.rotation.z) * k;

    solveSwordAntiClipping(m);
    updateBladeRibbon(m, t >= 0.56 && t <= 1.35, false, dt);
  }

  function updateIntroSequence(rawDt) {
    stageT += rawDt;
    p1Mesh.root.position.copy(p1.pos);
    p2Mesh.root.position.copy(p2.pos);
    if (phase !== "p1_intro") p1Mesh.root.rotation.y = p1.yaw;
    if (phase !== "p2_intro") p2Mesh.root.rotation.y = p2.yaw;

    if (phase === "orbit") {
      const p = Math.min(1, stageT / 5.4);
      const e = easeInOutCubic(p);
      const totalRad = (380 * Math.PI) / 180;
      const angle = (BOW_CAM_ANGLE - totalRad) + e * totalRad;
      const radius = 12.2 + (BOW_CAM_RADIUS - 12.2) * e;
      const height = 3.2 + (BOW_CAM_POS.y - 3.2) * e + Math.sin(p * Math.PI) * 0.65;
      camera.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
      camera.lookAt(0, 1.2 + (BOW_CAM_LOOK.y - 1.2) * e, BOW_CAM_LOOK.z * e);

      applyNeutralPose(p1Mesh, rawDt);
      applyNeutralPose(p2Mesh, rawDt);

      if (stageT >= 5.4) {
        phase = "bow"; stageT = 0; stageFlags = {};
        $("fh-bow-caption").classList.remove("hidden");
        SFX.play("bow");
      }
      return;
    }

    if (phase === "bow") {
      const smooth = (x) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
      const drift = smooth(stageT / 4.0);
      camera.position.set(0, BOW_CAM_POS.y - drift * 0.35, BOW_CAM_POS.z - drift * 0.7);
      camera.lookAt(BOW_CAM_LOOK.x, BOW_CAM_LOOK.y, BOW_CAM_LOOK.z);

      let torsoBow = 0, headBow = 0;
      if (stageT >= 0.6 && stageT < 1.55) {
        const bp = smooth((stageT - 0.6) / 0.95);
        torsoBow = bp * 0.58; headBow = bp * 0.40;
      } else if (stageT >= 1.55 && stageT < 2.25) {
        torsoBow = 0.58; headBow = 0.40;
      } else if (stageT >= 2.25 && stageT < 3.30) {
        const pT = smooth((stageT - 2.25) / 0.70);
        const pH = smooth((stageT - 2.70) / 0.60);
        torsoBow = 0.58 * (1 - pT); headBow = 0.40 * (1 - pH);
      }

      [p1Mesh, p2Mesh].forEach((m) => {
        m.pelvis.position.y = 0.72;
        m.pelvis.scale.set(1, 1, 1);
        m.torso.rotation.x = torsoBow;
        m.head.rotation.x = headBow;
        m.leftShoulder.rotation.x = torsoBow * 0.35;
        m.rightShoulder.rotation.x = torsoBow * 0.35;
        solveSwordAntiClipping(m);
      });

      if (stageT >= 4.0) {
        $("fh-bow-caption").classList.add("hidden");
        phase = "p1_intro"; stageT = 0; stageFlags = {};
      }
      return;
    }

    if (phase === "p1_intro" || phase === "p2_intro") {
      const isP1 = phase === "p1_intro";
      const actor = isP1 ? p1 : p2;
      const other = isP1 ? p2 : p1;
      const fwd = new THREE.Vector3(Math.sin(actor.yaw), 0, Math.cos(actor.yaw));
      const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      const holdP = Math.max(0, Math.min(1, (stageT - 1.6) / 3.0));
      const camDist = 3.05 - holdP * 0.34;
      const camPos = actor.pos.clone()
        .addScaledVector(fwd, camDist)
        .addScaledVector(right, (isP1 ? 0.78 : -0.78) + (stageT - 2.3) * 0.1);
      camPos.y = 1.34 - holdP * 0.06;
      camera.position.lerp(camPos, Math.min(1, rawDt * 9));
      camera.lookAt(actor.pos.x, 1.12, actor.pos.z);

      if (stageT >= 0.56 && !stageFlags.drawn) {
        stageFlags.drawn = true;
        actor.mesh.backSword.visible = false;
        actor.mesh.handSword.visible = true;
        SFX.play("unsheathe");
        SFX.play("hop");
        spawnSparks(actor.pos.clone().add(new THREE.Vector3(0, 1.45, 0)), actor.spec.glowHex, 20, 6.2);
      }
      if (stageT >= 1.2 && !stageFlags.card) {
        stageFlags.card = true;
        SFX.play("slam");
        shakeMag = Math.max(shakeMag, 0.14);
        showSpecCard(actor.spec, !isP1);
      }

      applySpeciesIntroPose(actor, stageT, rawDt);
      applyNeutralPose(other.mesh, rawDt);

      if (stageT >= 4.6) {
        hideSpecCard();
        if (isP1) {
          phase = "p2_intro"; stageT = 0; stageFlags = {};
        } else if (mode !== "ai") {
          if (myRoomRef) update(myRoomRef, { introReady: true }).catch(() => {});
          if (oppIntroReady) {
            phase = "countdown"; stageT = 0; stageFlags = {}; lastCdSec = 4;
            arenaWrap.classList.remove("cinematic");
            $("fh-btn-skip").classList.add("hidden");
            $("fh-cd-overlay").classList.remove("hidden");
          } else {
            phase = "wait_sync"; stageT = 0; stageFlags = {};
            $("fh-bow-caption").textContent = "상대 준비 대기...";
            $("fh-bow-caption").classList.remove("hidden");
          }
        } else {
          phase = "countdown"; stageT = 0; stageFlags = {}; lastCdSec = 4;
          arenaWrap.classList.remove("cinematic");
          $("fh-btn-skip").classList.add("hidden");
          $("fh-cd-overlay").classList.remove("hidden");
        }
      }
      return;
    }

    if (phase === "wait_sync") {
      updateCombatCamera(rawDt);
      applyFighterPose(p1, rawDt);
      applyFighterPose(p2, rawDt);
      if (oppIntroReady || stageT >= 3.0) {
        $("fh-bow-caption").textContent = "맞절";
        $("fh-bow-caption").classList.add("hidden");
        phase = "countdown"; stageT = 0; stageFlags = {}; lastCdSec = 4;
        arenaWrap.classList.remove("cinematic");
        $("fh-btn-skip").classList.add("hidden");
        $("fh-cd-overlay").classList.remove("hidden");
      }
      return;
    }

    if (phase === "countdown") {
      updateCombatCamera(rawDt);
      applyFighterPose(p1, rawDt);
      applyFighterPose(p2, rawDt);
      const left = Math.ceil(3.0 - stageT);
      if (left !== lastCdSec && left >= 1) {
        lastCdSec = left;
        const el = $("fh-cd-num");
        el.className = "";
        el.textContent = String(left);
        void el.offsetWidth;
        SFX.play("heartbeat");
      }
      if (stageT >= 3.0) {
        phase = "fight";
        const elF = $("fh-cd-num");
        elF.className = "fight";
        elF.textContent = "FIGHT!";
        SFX.play("gong");
        shakeMag = 0.18;
        flashScreen("rgba(254, 240, 138, 0.35)", 0.35);
        $("fh-guard-hud").classList.remove("hidden");
        setTimeout(() => { if ($("fh-cd-overlay")) $("fh-cd-overlay").classList.add("hidden"); }, 480);
      }
    }
  }

  // 7) Full Follow-Through Combat Engine (테스트판 1:1 + 강화/속성 보정)
  function getAttackTimings(f) {
    const slow = (f.exhausted ? 1.28 : 1.0) * (f.slowT > 0 ? 1.18 : 1.0);
    if (f.state === "light") return { windup: 0.34 * slow, active: 0.17, hold: 0.11, recover: 0.16 };
    if (f.state === "heavy") return { windup: 0.68 * slow, active: 0.20, hold: 0.15, recover: 0.22 };
    if (f.state === "gb")    return { windup: 0.36, active: 0.14, hold: 0.10, recover: 0.20 };
    return { windup: 0.36, active: 0.16, hold: 0.10, recover: 0.18 };
  }

  function isParryWindow(att) {
    if (att.state !== "light" && att.state !== "heavy") return false;
    const tm = getAttackTimings(att);
    return att.stateT >= tm.windup - 0.22 && att.stateT <= tm.windup + 0.04;
  }

  function startAttack(f, type) {
    if (f.state !== "idle") return false;
    const cost = type === "heavy" ? 18 : type === "gb" ? 14 : 10;
    if (f.stam < 5) return false;
    f.stam = Math.max(0, f.stam - cost);
    if (f.stam <= 0) f.exhausted = true;
    f.state = type;
    f.stateT = 0;
    f.attackDir = f.guard;
    f.hitResolved = false;
    f.unblockable = (type === "heavy" && (f.chainCount >= 1 || Math.random() < 0.28));
    f.chainCount++;
    SFX.play("whoosh");
    return true;
  }

  function tryFeint(f) {
    if (f.state === "heavy") {
      const tm = getAttackTimings(f);
      if (f.stateT < tm.windup * 0.76) {
        f.state = "idle"; f.stateT = 0; f.unblockable = false; f.chainCount = 0;
        if (f.isPlayer) showCallout("FEINT", "#c084fc");
        return true;
      }
    }
    return false;
  }

  function tryDodge(f, dirVec) {
    if (f.state !== "idle" || f.stam < 12) return false;
    f.stam = Math.max(0, f.stam - 14);
    if (f.stam <= 0) f.exhausted = true;
    f.state = "dodge"; f.stateT = 0;
    if (dirVec.lengthSq() > 0.05) f.dodgeDir.copy(dirVec).normalize();
    else f.dodgeDir.set(-Math.sin(f.yaw), 0, -Math.cos(f.yaw));
    SFX.play("whoosh");
    return true;
  }

  function tryParry(def, att) {
    if (def.state !== "idle") return false;
    if (!isParryWindow(att)) return false;
    if (def.guard !== att.attackDir) return false;

    att.state = "stagger"; att.stateT = 0; att.unblockable = false; att.chainCount = 0;
    att.stam = Math.max(0, att.stam - 26);
    hitstopT = 0.11; shakeMag = 0.26;
    SFX.play("parry");
    flashScreen("rgba(56, 189, 248, 0.45)", 0.42);
    const mid = def.pos.clone().lerp(att.pos, 0.5).add(new THREE.Vector3(0, 1.35, 0));
    spawnSparks(mid, 0x38bdf8, 26, 8.5);
    spawnSparks(mid, 0xffffff, 14, 6.8);
    spawnShockwave(mid, 0x38bdf8);
    showCallout("🛡️ PARRY!", "#38bdf8");
    if (mode !== "ai" && def.isPlayer) sendEv({ type: "parried" });
    return true;
  }

  function calcActualDamage(att, def) {
    const base = att.state === "heavy" ? (att.unblockable ? 28 : 22) : 11;
    const lvDiff = (att.spec.lv || 1) - (def.spec.lv || 1);
    let dmg = base * Math.pow(1.22, Math.max(-6, Math.min(6, lvDiff))) * (att.spec.dmgM || 1.0);
    if (att.spec.elId === "fire") dmg *= 1.08;
    if (att.spec.elId === "dark") dmg *= (Math.random() < 0.30 ? 1.35 : 1.08);
    if (att.spec.elId === "sun") dmg *= 1.15;
    return Math.max(2, Math.min(82, dmg));
  }

  function resolveAttackImpact(att, def) {
    att.hitResolved = true;
    const dist = att.pos.distanceTo(def.pos);
    const rM = att.spec.reachM || 1.0;
    const range = att.state === "gb" ? 2.7 : (att.state === "heavy" ? 3.55 : 3.2) * rM;
    if (dist > range) return;

    if (def.state === "dodge" && def.stateT >= 0.03 && def.stateT <= 0.34 && att.state !== "gb") {
      if (def.isPlayer) showCallout("DODGE!", "#38bdf8");
      return;
    }

    att.mesh.handSwordMount.updateMatrixWorld(true);
    const bladeMid = new THREE.Vector3(0, att.mesh.bladeLen * 0.75, 0).applyMatrix4(att.mesh.handSwordMount.matrixWorld);
    const defCenter = def.pos.clone().add(new THREE.Vector3(0, 1.18, 0));
    const impactPos = bladeMid.lerp(defCenter, 0.42);

    if (att.state === "gb") {
      def.state = "stagger"; def.stateT = 0; def.chainCount = 0;
      hitstopT = 0.07; shakeMag = 0.16;
      SFX.play("heavyHit");
      spawnSparks(impactPos, 0xf97316, 18, 6.8);
      showCallout("💥 GUARD BREAK!", "#f97316");
      if (mode !== "ai" && att.isPlayer) sendEv({ type: "gb" });
      return;
    }

    const blocked = (!att.unblockable && def.state === "idle" && def.guard === att.attackDir);
    if (blocked) {
      def.stam = Math.max(0, def.stam - (att.state === "heavy" ? 12 : 6));
      hitstopT = 0.038; shakeMag = 0.08;
      SFX.play("block");
      spawnSparks(impactPos, 0xe2e8f0, 14, 5.8);
      if (def.isPlayer) showCallout("BLOCK", "#94a3b8");
      return;
    }

    const dmg = calcActualDamage(att, def);
    def.hp = Math.max(0, def.hp - dmg);
    def.state = "hurt"; def.stateT = 0; def.chainCount = 0;
    hitstopT = att.state === "heavy" ? (att.unblockable ? 0.115 : 0.09) : 0.05;
    shakeMag = att.state === "heavy" ? 0.28 : 0.15;
    SFX.play(att.state === "heavy" ? "heavyHit" : "hit");
    flashScreen(def.isPlayer ? "rgba(225, 29, 72, 0.52)" : "rgba(254, 240, 138, 0.28)", 0.36);
    spawnSparks(impactPos, att.spec.glowHex, att.state === "heavy" ? 28 : 16, 8.2);
    if (att.unblockable) showCallout("🔥 UNBLOCKABLE!", "#f97316");

    if (att.spec.elId === "fire") def.burnT = 2.4;
    if (att.spec.elId === "ice") def.slowT = 2.2;
    if (att.spec.elId === "poison") { def.poisonStacks = Math.min(3, def.poisonStacks + 1); def.poisonT = 3.0; }
    if (att.spec.elId === "water") att.hp = Math.min(100, att.hp + dmg * 0.18);

    const push = def.pos.clone().sub(att.pos).setY(0).normalize();
    def.pos.addScaledVector(push, att.state === "heavy" ? 0.58 : 0.30);

    if (mode !== "ai" && att.isPlayer) sendEv({ type: "hit", dmg, heavy: att.state === "heavy" });
    if (def.hp <= 0) {
      if (mode !== "ai" && att.isPlayer) {
        update(ref(rtdb, `duel_rooms/${mId}`), { winner: att.spec.nick, reason: "K.O." }).catch(() => {});
        sendEv({ type: "ko", winner: att.spec.nick, reason: "K.O." });
      }
      triggerKO(att, def, "K.O.");
    }
  }

  function triggerKO(winner, loser, reason = "K.O.") {
    if (phase === "ko" || phase === "ended" || matchEnded) return;
    phase = "ko";
    slowMoT = 0.88;
    shakeMag = 0.36;
    SFX.play("ko");
    flashScreen("rgba(255,255,255,0.65)", 0.5);
    showCallout("K.O.!", "#fde047");
    finishMatch(winner, reason, 950);
  }

  async function finishMatch(winnerObj, reasonTxt, delayMs = 600) {
    if (matchEnded) return;
    matchEnded = true;
    const iWon = winnerObj.isPlayer;
    const bs = curUser.battleStats || { wins: 0, losses: 0, streak: 0, bestStreak: 0, rating: 1000, realWins: 0, realLosses: 0 };
    curUser.battleStats = bs;
    curUser.activeRealDuel = null;

    let title = iWon ? "🏆 VICTORY" : "💀 DEFEAT";
    let desc = "";

    if (mode === "ai") {
      if (iWon) {
        const oppLv = Math.max(1, Math.min(30, s2.lv || 1));
        const prize = hasAiReward ? (AI_REWARD_TABLE[oppLv] || 1) : 0;
        const upset = oppLv > s1.lv;
        if (prize > 0) curUser.gold += prize;
        bs.wins++; bs.streak++; bs.bestStreak = Math.max(bs.bestStreak || 0, bs.streak);
        bs.rating = (bs.rating || 1000) + (upset ? 28 : 14);
        desc = `<b>${esc(s2.nick)} (+${oppLv})</b> 격파 · ${reasonTxt}<br>` +
          (hasAiReward
            ? `<b style="color:#fde047;font-size:20px;">+${prize.toLocaleString()} G</b>` + (upset ? `<br><b style="color:#fb7185;">🔥 하극상 승리!</b>` : "")
            : `<b style="color:#94a3b8;font-size:14px;">연습전 승리 (0 G · 오늘 보상 10회 완료)</b>`);
        if (upset && hasAiReward) {
          sendGlobalChat("", `🔥 [콜로세움 하극상] ${curUser.nickname}(+${s1.lv}) → ${s2.nick}(+${oppLv}) 격파 (+${prize.toLocaleString()}G)`, true);
        }
      } else {
        bs.losses++; bs.streak = 0;
        bs.rating = Math.max(600, (bs.rating || 1000) - 10);
        desc = `<b>${esc(s2.nick)} (+${s2.lv})</b>에게 패배 · ${reasonTxt}`;
      }
    } else if (mode === "real") {
      if (iWon) {
        const prize = Math.round(s2.sell * 1.5);
        curUser.gold += prize;
        bs.wins++; bs.realWins = (bs.realWins || 0) + 1; bs.streak++;
        bs.bestStreak = Math.max(bs.bestStreak || 0, bs.streak);
        bs.rating = (bs.rating || 1000) + 40;
        title = "🔥 진검승부 승리!";
        desc = `<b>${esc(s2.nick)} (+${s2.lv})</b> 처단<br><b style="color:#fde047;font-size:20px;">+${prize.toLocaleString()} G (1.5배)</b>`;
        sendGlobalChat("", `🚨⚔️ [진검승부] ${curUser.nickname}(+${s1.lv}) 승! ${s2.nick}(+${s2.lv}) 0강 리셋 · +${prize.toLocaleString()}G`, true);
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
      phase = "ended";
      stopMatchCleanup();
      $("fh-guard-hud").classList.add("hidden");
      $("v12-res-ico").textContent = iWon ? "🏆" : "💀";
      $("v12-res-title").textContent = title;
      $("v12-res-title").style.color = iWon ? "#fde047" : "#fb7185";
      $("v12-res-desc").innerHTML = desc;
      const againBtn = $("v12-res-again");
      const canAgain = mode === "ai" && (curUser.swordLevel || 0) >= 1;
      againBtn.classList.toggle("hidden", !canAgain);
      againBtn.onclick = () => {
        $("v12-bat-result").classList.add("hidden");
        startAiMatchmaking();
      };
      $("v12-res-ok").onclick = () => {
        $("v12-bat-result").classList.add("hidden");
        arenaWrap.classList.add("hidden");
        $("v12-bat-lobby").classList.remove("hidden");
        setMyActivity("콜로세움 로비");
        renderLobby();
      };
      $("v12-bat-result").classList.remove("hidden");
    }, delayMs);
  }

  function updateFighter(f, opp, dt) {
    if (f.burnT > 0) { f.burnT -= dt; f.hp = Math.max(1, f.hp - 2.0 * dt); }
    if (f.poisonT > 0) { f.poisonT -= dt; f.hp = Math.max(1, f.hp - (1.1 * f.poisonStacks) * dt); }
    if (f.slowT > 0) f.slowT = Math.max(0, f.slowT - dt);

    if (f.state === "idle") {
      f.stam = Math.min(100, f.stam + (f.exhausted ? 16 : 24) * dt);
      if (f.exhausted && f.stam >= 40) f.exhausted = false;
    }

    const toOpp = opp.pos.clone().sub(f.pos);
    toOpp.y = 0;
    if (toOpp.lengthSq() > 0.001) {
      const targetYaw = Math.atan2(toOpp.x, toOpp.z);
      let diff = targetYaw - f.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      f.yaw += diff * Math.min(1, dt * 14);
    }

    if (f.state !== "idle") {
      f.stateT += dt;
      if (f.state === "light" || f.state === "heavy" || f.state === "gb") {
        const tm = getAttackTimings(f);
        if (f.stateT >= tm.windup - 0.10 && f.stateT <= tm.windup + tm.active) {
          const curDist = f.pos.distanceTo(opp.pos);
          const targetDist = f.state === "gb" ? 1.6 : 1.95;
          if (curDist > targetDist) {
            const lungeSpd = f.state === "heavy" ? 7.4 : 5.4;
            const step = Math.min(curDist - targetDist, lungeSpd * dt);
            f.pos.addScaledVector(new THREE.Vector3(Math.sin(f.yaw), 0, Math.cos(f.yaw)), step);
          }
        }
        if (!f.hitResolved && f.stateT >= tm.windup + tm.active * 0.42 && (mode === "ai" || f.isPlayer)) {
          resolveAttackImpact(f, opp);
        }
        if (f.stateT >= tm.windup + tm.active + tm.hold + tm.recover) {
          f.state = "idle"; f.stateT = 0; f.unblockable = false; f.chainCount = 0;
        }
      } else if (f.state === "dodge") {
        f.pos.addScaledVector(f.dodgeDir, 8.2 * dt);
        if (f.stateT >= 0.36) { f.state = "idle"; f.stateT = 0; }
      } else if (f.state === "hurt") {
        if (f.stateT >= 0.28) { f.state = "idle"; f.stateT = 0; }
      } else if (f.state === "stagger") {
        if (f.stateT >= 0.92) { f.state = "idle"; f.stateT = 0; }
      }
    }

    const r = Math.hypot(f.pos.x, f.pos.z);
    if (r > ARENA_RADIUS - 0.55) {
      const scale = (ARENA_RADIUS - 0.55) / r;
      f.pos.x *= scale; f.pos.z *= scale;
    }
    const sep = f.pos.clone().sub(opp.pos).setY(0);
    const dist = sep.length();
    if (dist > 0.001 && dist < 1.3) f.pos.addScaledVector(sep.normalize(), (1.3 - dist) * 0.5);
  }

  function applyFighterPose(f, dt) {
    const m = f.mesh;
    m.root.position.copy(f.pos);
    m.root.rotation.y = f.yaw;
    m.pelvis.scale.set(1, 1, 1);

    let torsoY = 0, torsoX = 0, rShX = -1.35, rShZ = 0.35, rElX = -0.30, wX = 0.45, wZ = 0;
    let lShX = -0.45, lShZ = -0.25, hipY = 0.72, lLegX = 0, rLegX = 0;
    let ribbonActive = false;

    if (f.guard === "TOP") {
      rShX = -2.42; rShZ = 0.18; rElX = -0.28; wX = 0.55; wZ = 0.08; lShX = -1.35; lShZ = 0.25;
    } else if (f.guard === "LEFT") {
      rShX = -1.38; rShZ = -0.25; rElX = -0.30; wX = 0.55; wZ = 0.78; torsoY = 0.30;
    } else {
      rShX = -1.25; rShZ = 0.75; rElX = -0.28; wX = 0.48; wZ = -0.78; torsoY = -0.30;
    }

    const parryFlashNow = isParryWindow(f);
    m.tipFlash.material.opacity = parryFlashNow ? 0.95 : 0;
    if (parryFlashNow) m.tipFlash.rotation.y += dt * 18;

    if (f.state === "light" || f.state === "heavy") {
      const tm = getAttackTimings(f);
      const amp = f.state === "heavy" ? 1.15 : 1.0;

      if (f.stateT < tm.windup) {
        const p = Math.min(1, f.stateT / tm.windup);
        if (f.attackDir === "TOP") {
          rShX = -2.42 - 0.58 * p * amp; rShZ = 0.22; rElX = -0.22;
          torsoX = -0.26 * p * amp; wX = 0.22; lShX = -1.85 * p;
        } else if (f.attackDir === "LEFT") {
          torsoY = -0.92 * p * amp; rShX = -1.48; rShZ = 0.72 + 0.65 * p; rElX = -0.15;
          wX = 0.82; wZ = -1.05;
        } else {
          torsoY = 0.92 * p * amp; rShX = -1.48; rShZ = -0.28 - 0.35 * p; rElX = -0.18;
          wX = 0.90; wZ = 1.08;
        }
        hipY = 0.72 - 0.05 * p;
      } else if (f.stateT < tm.windup + tm.active) {
        const p2 = Math.min(1, (f.stateT - tm.windup) / tm.active);
        const ease = 1 - Math.pow(1 - p2, 3);
        ribbonActive = true;
        hipY = 0.61;
        lLegX = 0.56 * ease; rLegX = -0.48 * ease;

        if (f.attackDir === "TOP") {
          rShX = -3.00 + 3.25 * ease; rShZ = 0.22 - 0.45 * ease; rElX = -0.02;
          torsoX = -0.26 + 0.76 * ease; wX = 0.22 + 1.75 * ease; wZ = -0.28 * ease;
        } else if (f.attackDir === "LEFT") {
          torsoY = -0.92 + 1.98 * ease; torsoX = 0.28 * ease;
          rShX = -1.42; rShZ = 1.37 - 2.15 * ease; rElX = -0.04;
          wX = 0.98 + 0.48 * ease; wZ = -1.05 + 2.35 * ease;
        } else {
          torsoY = 0.92 - 1.98 * ease; torsoX = 0.28 * ease;
          rShX = -1.42; rShZ = -0.63 + 2.25 * ease; rElX = -0.04;
          wX = 0.98 + 0.48 * ease; wZ = 1.08 - 2.38 * ease;
        }
      } else if (f.stateT < tm.windup + tm.active + tm.hold) {
        const p3 = Math.min(1, (f.stateT - tm.windup - tm.active) / tm.hold);
        ribbonActive = p3 < 0.55;
        hipY = 0.62; lLegX = 0.52; rLegX = -0.44;
        if (f.attackDir === "TOP") {
          rShX = 0.25; rShZ = -0.23; rElX = -0.02; torsoX = 0.50; wX = 1.97; wZ = -0.28;
        } else if (f.attackDir === "LEFT") {
          torsoY = 1.06; torsoX = 0.28; rShX = -1.42; rShZ = -0.78; rElX = -0.04; wX = 1.46; wZ = 1.30;
        } else {
          torsoY = -1.06; torsoX = 0.28; rShX = -1.42; rShZ = 1.62; rElX = -0.04; wX = 1.46; wZ = -1.30;
        }
      }
    } else if (f.state === "gb") {
      torsoX = 0.30; lShX = -1.55; lShZ = 0.22; rShX = -1.2; rShZ = 0.58;
    } else if (f.state === "stagger") {
      torsoX = -0.40; rShX = -2.45; rShZ = 0.78; lShX = -1.7; lShZ = -0.75; wX = 0.25;
    } else if (f.state === "hurt") {
      torsoX = -0.25; rShZ = 0.58;
    } else if (f.state === "dodge") {
      hipY = 0.58; torsoX = 0.24;
    }

    const k = Math.min(1, dt * 28);
    m.pelvis.position.y += (hipY - m.pelvis.position.y) * k;
    m.torso.rotation.y += (torsoY - m.torso.rotation.y) * k;
    m.torso.rotation.x += (torsoX - m.torso.rotation.x) * k;
    m.head.rotation.x += (0 - m.head.rotation.x) * k;
    m.head.rotation.z += (0 - m.head.rotation.z) * k;
    m.rightShoulder.rotation.x += (rShX - m.rightShoulder.rotation.x) * k;
    m.rightShoulder.rotation.z += (rShZ - m.rightShoulder.rotation.z) * k;
    m.rightElbow.rotation.x += (rElX - m.rightElbow.rotation.x) * k;
    m.rightWrist.rotation.x += (wX - m.rightWrist.rotation.x) * k;
    m.rightWrist.rotation.z += (wZ - m.rightWrist.rotation.z) * k;
    m.leftShoulder.rotation.x += (lShX - m.leftShoulder.rotation.x) * k;
    m.leftShoulder.rotation.z += (lShZ - m.leftShoulder.rotation.z) * k;

    const legSw = Math.sin(f.walkPhase) * 0.44 * Math.min(1, f.vel.length() / 2);
    m.leftLeg.rotation.x += ((lLegX || legSw) - m.leftLeg.rotation.x) * k;
    m.rightLeg.rotation.x += ((rLegX || -legSw) - m.rightLeg.rotation.x) * k;

    if (f.unblockable) {
      m.bladeMat.emissive.setHex(0xff5500);
      m.bladeMat.emissiveIntensity = 1.8;
      m.ubGlow.intensity = 5.0;
    } else {
      m.bladeMat.emissive.setHex(m.baseEmissive);
      m.bladeMat.emissiveIntensity = 0.72;
      m.ubGlow.intensity = 0;
    }

    solveSwordAntiClipping(m);
    updateBladeRibbon(m, ribbonActive, f.unblockable, dt);
  }

  // 8) Reactive AI Opponent (테스트판 1:1)
  let aiThinkT = 0.25, aiStrafe = 0;
  function updateAI(dt) {
    if (p2.state !== "idle") return;
    aiThinkT -= dt;
    const dist = p2.pos.distanceTo(p1.pos);
    const toP1 = p1.pos.clone().sub(p2.pos).setY(0).normalize();
    const right = new THREE.Vector3(-toP1.z, 0, toP1.x);

    if ((p1.state === "light" || p1.state === "heavy") && dist < 3.6) {
      if (Math.random() < dt * 7.5) p2.guard = p1.attackDir;
      if (isParryWindow(p1) && Math.random() < dt * 2.1) { tryParry(p2, p1); return; }
    }

    if (aiThinkT <= 0) {
      aiThinkT = 0.24 + Math.random() * 0.24;
      const dirs = ["TOP", "LEFT", "RIGHT"];
      if (Math.random() < 0.48) p2.guard = dirs[Math.floor(Math.random() * 3)];
      aiStrafe = Math.random() < 0.35 ? 1 : Math.random() < 0.7 ? -1 : 0;
      if (dist <= 3.2) {
        const r = Math.random();
        if (r < 0.42) startAttack(p2, "light");
        else if (r < 0.72) startAttack(p2, "heavy");
        else if (r < 0.86) startAttack(p2, "gb");
      }
    }

    const move = new THREE.Vector3();
    if (dist > 2.8) move.addScaledVector(toP1, 1);
    else if (dist < 1.85) move.addScaledVector(toP1, -0.7);
    move.addScaledVector(right, aiStrafe * 0.78);
    if (move.lengthSq() > 0.01) {
      move.normalize();
      const spd = p2.slowT > 0 ? 2.4 : 3.2;
      p2.pos.addScaledVector(move, spd * dt);
      p2.vel.copy(move).multiplyScalar(spd);
      p2.walkPhase += dt * 11;
    } else {
      p2.vel.set(0, 0, 0);
    }
  }

  // 9) 3-Layer Right-Move Visibility Camera (테스트판 1:1)
  const inputMove = { x: 0, y: 0 };
  const kb = {};

  function updateCombatCamera(dt) {
    const toOpp = p2.pos.clone().sub(p1.pos).setY(0).normalize();
    const right = new THREE.Vector3(-toOpp.z, 0, toOpp.x);

    const cm = CAM_MODES[camModeIdx];
    const desiredPos = new THREE.Vector3();
    const desiredLook = p2.pos.clone().add(new THREE.Vector3(0, 1.15, 0));

    if (cm === "자동숄더") {
      const rightLead = inputMove.x > 0.15 ? 1.62 : inputMove.x < -0.15 ? 0.88 : 1.18;
      const lift = inputMove.x > 0.15 ? 2.72 : 2.40;
      desiredPos.copy(p1.pos).addScaledVector(toOpp, -3.7).addScaledVector(right, rightLead);
      desiredPos.y = lift;
      desiredLook.lerp(p1.pos.clone().add(new THREE.Vector3(0, 1.1, 0)), 0.22);
    } else if (cm === "하이뷰") {
      desiredPos.copy(p1.pos).addScaledVector(toOpp, -4.6).addScaledVector(right, 0.75);
      desiredPos.y = 4.8;
      desiredLook.lerp(p1.pos.clone().add(new THREE.Vector3(0, 0.9, 0)), 0.34);
    } else {
      desiredPos.copy(p1.pos).addScaledVector(toOpp, -3.6).addScaledVector(right, 2.65);
      desiredPos.y = 3.0;
      desiredLook.lerp(p1.pos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0.3);
    }

    const trackAlpha = 1 - Math.exp(-22 * dt);
    camera.position.lerp(desiredPos, trackAlpha);
    if (shakeMag > 0.005) {
      camera.position.x += (Math.random() - 0.5) * shakeMag;
      camera.position.y += (Math.random() - 0.5) * shakeMag * 0.7;
    }
    camera.lookAt(desiredLook);

    // Layer 3: Auto-fade player avatar to 0.35 if overlapping sightline
    const camToOpp = p2.pos.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(camera.position);
    const camToP1 = p1.pos.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(camera.position);
    const proj = camToP1.dot(camToOpp) / Math.max(0.01, camToOpp.lengthSq());
    let nearLine = false;
    if (proj > 0.05 && proj < 0.95) {
      const closest = camToOpp.clone().multiplyScalar(proj);
      if (camToP1.distanceTo(closest) < 0.80) nearLine = true;
    }
    const targetOp = nearLine ? 0.35 : 1.0;
    p1Mesh.curOpacity += (targetOp - p1Mesh.curOpacity) * Math.min(1, dt * 14);
    for (let i = 0; i < p1Mesh.fadeMats.length; i++) p1Mesh.fadeMats[i].opacity = p1Mesh.curOpacity;
  }

  // 10) Projected 3-Direction Curved Wedge Guard HUD (테스트판 1:1)
  const _projV = new THREE.Vector3();
  function updateGuardHUD() {
    if (phase !== "fight") return;
    _projV.copy(p2.pos).add(new THREE.Vector3(0, 1.24, 0)).project(camera);
    const w = wrap.clientWidth || window.innerWidth || 360;
    const h = wrap.clientHeight || window.innerHeight || 640;
    const sx = (_projV.x * 0.5 + 0.5) * w;
    const sy = (-_projV.y * 0.5 + 0.5) * h;
    const hud = $("fh-guard-hud");
    hud.style.left = `${Math.max(64, Math.min(w - 64, sx))}px`;
    hud.style.top = `${Math.max(110, Math.min(h - 170, sy))}px`;

    const map = { TOP: $("fh-w-top"), LEFT: $("fh-w-left"), RIGHT: $("fh-w-right") };
    const p2Atk = (p2.state === "light" || p2.state === "heavy");
    const parryNow = isParryWindow(p2);

    ["TOP", "LEFT", "RIGHT"].forEach((dir) => {
      const el = map[dir];
      el.className.baseVal = "fh-g-wedge";
      if (p1.guard === dir) el.classList.add("my-active");
      if (p2.guard === dir) el.classList.add("opp-guard");
      if (p2Atk && p2.attackDir === dir) {
        el.classList.add(p2.unblockable ? "unblockable" : "incoming");
        if (parryNow) el.classList.add("parry-flash");
      }
    });

    $("fh-guard-center-txt").textContent = p2.state === "gb" ? "GB!" : (parryNow && p1.guard === p2.attackDir ? "패링!" : "");
    $("fh-btn-heavy").classList.toggle("parry-ready", parryNow && p1.guard === p2.attackDir);
    $("fh-btn-feint").classList.toggle("feint-ready", p1.state === "heavy" && p1.stateT < getAttackTimings(p1).windup * 0.76);
  }

  // 11) Controls Binding (Scoped per-match with full cleanup!)
  function setMyGuard(dir) {
    p1.guard = dir;
    $("fh-gp-top").classList.toggle("on", dir === "TOP");
    $("fh-gp-left").classList.toggle("on", dir === "LEFT");
    $("fh-gp-right").classList.toggle("on", dir === "RIGHT");
    const dot = $("fh-gp-dot");
    if (dir === "TOP") dot.style.transform = "translate(0px, -24px)";
    else if (dir === "LEFT") dot.style.transform = "translate(-22px, 12px)";
    else dot.style.transform = "translate(22px, 12px)";
  }
  setMyGuard("TOP");

  const joyZone = $("fh-joy-zone"), joyKnob = $("fh-joy-knob");
  let joyId = null;
  function updateJoy(cx, cy) {
    const r = joyZone.getBoundingClientRect();
    let dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
    const maxR = r.width * 0.4, d = Math.hypot(dx, dy);
    if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
    joyKnob.style.transform = `translate(${dx}px,${dy}px)`;
    inputMove.x = dx / maxR; inputMove.y = dy / maxR;
  }

  const guardPad = $("fh-guard-pad");
  let gpId = null;
  function updateGuardFromPoint(cx, cy) {
    const r = guardPad.getBoundingClientRect();
    const nx = (cx - (r.left + r.width / 2)) / (r.width / 2);
    const ny = (cy - (r.top + r.height / 2)) / (r.height / 2);
    if (ny < -0.18 && Math.abs(ny) >= Math.abs(nx) * 0.75) setMyGuard("TOP");
    else if (nx < 0) setMyGuard("LEFT");
    else setMyGuard("RIGHT");
  }

  function getPlayerMoveWorld() {
    const toOpp = p2.pos.clone().sub(p1.pos).setY(0).normalize();
    const right = new THREE.Vector3(-toOpp.z, 0, toOpp.x);
    const v = new THREE.Vector3();
    v.addScaledVector(right, inputMove.x);
    v.addScaledVector(toOpp, -inputMove.y);
    return v;
  }

  const onJoyDown = (e) => { e.preventDefault(); SFX.init(); joyId = e.pointerId; updateJoy(e.clientX, e.clientY); };
  const onGpDown = (e) => { e.preventDefault(); SFX.init(); gpId = e.pointerId; updateGuardFromPoint(e.clientX, e.clientY); };
  const onWinMove = (e) => {
    if (e.pointerId === joyId) updateJoy(e.clientX, e.clientY);
    if (e.pointerId === gpId) updateGuardFromPoint(e.clientX, e.clientY);
  };
  const onWinUp = (e) => {
    if (e.pointerId === joyId) { joyId = null; joyKnob.style.transform = "translate(0,0)"; inputMove.x = 0; inputMove.y = 0; }
    if (e.pointerId === gpId) gpId = null;
  };
  const onLightDown = (e) => { e.preventDefault(); SFX.init(); if (phase === "fight") startAttack(p1, "light"); };
  const onHeavyDown = (e) => { e.preventDefault(); SFX.init(); if (phase === "fight" && !tryParry(p1, p2)) startAttack(p1, "heavy"); };
  const onFeintDown = (e) => { e.preventDefault(); SFX.init(); if (phase === "fight") tryFeint(p1); };
  const onGbDown = (e) => { e.preventDefault(); SFX.init(); if (phase === "fight") startAttack(p1, "gb"); };
  const onDodgeDown = (e) => { e.preventDefault(); SFX.init(); if (phase === "fight") tryDodge(p1, getPlayerMoveWorld()); };

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    kb[k] = true;
    if (k === "v") {
      camModeIdx = (camModeIdx + 1) % CAM_MODES.length;
      $("fh-btn-cam-mode").textContent = `🎥 시점: ${CAM_MODES[camModeIdx]}`;
    }
    if (phase !== "fight") return;
    if (k === "arrowup" || k === "1") setMyGuard("TOP");
    if (k === "arrowleft" || k === "2") setMyGuard("LEFT");
    if (k === "arrowright" || k === "3") setMyGuard("RIGHT");
    if (k === "j") startAttack(p1, "light");
    if (k === "k") { if (!tryParry(p1, p2)) startAttack(p1, "heavy"); }
    if (k === "l") tryFeint(p1);
    if (k === "u") startAttack(p1, "gb");
    if (k === " ") { e.preventDefault(); tryDodge(p1, getPlayerMoveWorld()); }
  };
  const onKeyUp = (e) => { kb[e.key.toLowerCase()] = false; };
  const onResize = () => {
    const w = Math.max(320, wrap.clientWidth || window.innerWidth || 360);
    const h = Math.max(240, wrap.clientHeight || window.innerHeight || 640);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };

  joyZone.addEventListener("pointerdown", onJoyDown, { passive: false });
  guardPad.addEventListener("pointerdown", onGpDown, { passive: false });
  window.addEventListener("pointermove", onWinMove);
  window.addEventListener("pointerup", onWinUp);
  window.addEventListener("pointercancel", onWinUp);
  $("fh-btn-light").addEventListener("pointerdown", onLightDown, { passive: false });
  $("fh-btn-heavy").addEventListener("pointerdown", onHeavyDown, { passive: false });
  $("fh-btn-feint").addEventListener("pointerdown", onFeintDown, { passive: false });
  $("fh-btn-gb").addEventListener("pointerdown", onGbDown, { passive: false });
  $("fh-btn-dodge").addEventListener("pointerdown", onDodgeDown, { passive: false });
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("resize", onResize);

  $("fh-btn-cam-mode").textContent = `🎥 시점: ${CAM_MODES[0]}`;
  $("fh-btn-cam-mode").onclick = () => {
    camModeIdx = (camModeIdx + 1) % CAM_MODES.length;
    $("fh-btn-cam-mode").textContent = `🎥 시점: ${CAM_MODES[camModeIdx]}`;
  };
  $("fh-btn-mute").onclick = () => {
    toggleMute();
    $("fh-btn-mute").textContent = isMuted() ? "🔇" : "🔊";
  };
  $("fh-btn-skip").onclick = () => { if (mode !== "ai") return; SFX.init(); enterFightNow(); };
  $("fh-btn-quit").onclick = () => {
    if (mode === "real") return showAlert("🔥 진검승부", "진검승부 중에는 중도 퇴장할 수 없습니다!");
    stopMatchCleanup();
    arenaWrap.classList.add("hidden");
    $("v12-bat-lobby").classList.remove("hidden");
    setMyActivity("콜로세움 로비");
    renderLobby();
  };

  activeCleanupFn = () => {
    joyZone.removeEventListener("pointerdown", onJoyDown);
    guardPad.removeEventListener("pointerdown", onGpDown);
    window.removeEventListener("pointermove", onWinMove);
    window.removeEventListener("pointerup", onWinUp);
    window.removeEventListener("pointercancel", onWinUp);
    $("fh-btn-light").removeEventListener("pointerdown", onLightDown);
    $("fh-btn-heavy").removeEventListener("pointerdown", onHeavyDown);
    $("fh-btn-feint").removeEventListener("pointerdown", onFeintDown);
    $("fh-btn-gb").removeEventListener("pointerdown", onGbDown);
    $("fh-btn-dodge").removeEventListener("pointerdown", onDodgeDown);
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("resize", onResize);
    joyKnob.style.transform = "translate(0,0)";
    if (p1Mesh.ribbon) { scene.remove(p1Mesh.ribbon.mesh); p1Mesh.ribbon.geo.dispose(); p1Mesh.ribbon.mat.dispose(); }
    if (p2Mesh.ribbon) { scene.remove(p2Mesh.ribbon.mesh); p2Mesh.ribbon.geo.dispose(); p2Mesh.ribbon.mat.dispose(); }
    renderer.dispose();
    wrap.innerHTML = "";
  };

  // 12) Main Animation Loop (테스트판 1:1)
  let lastTime = performance.now();
  function animate(now) {
    if (!inMatch) return;
    matchRaf = requestAnimationFrame(animate);
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (shakeMag > 0) shakeMag = Math.max(0, shakeMag - rawDt * 1.45);

    for (let tIdx = 0; tIdx < torchLights.length; tIdx++) {
      const tl = torchLights[tIdx];
      tl.light.intensity = tl.base + Math.sin(now * 0.014 + tl.phase) * 0.55;
      tl.mesh.scale.y = 0.88 + Math.sin(now * 0.02 + tl.phase) * 0.16;
    }

    if (phase === "orbit" || phase === "bow" || phase === "p1_intro" || phase === "p2_intro" || phase === "wait_sync" || phase === "countdown") {
      updateIntroSequence(rawDt);
    } else {
      let dt = rawDt;
      if (hitstopT > 0) { hitstopT -= rawDt; dt = 0; }
      else if (slowMoT > 0) { slowMoT -= rawDt; dt = rawDt * 0.22; }

      if (phase === "fight" && dt > 0) {
        matchTimer = Math.max(0, matchTimer - dt);
        $("fh-timer-num").textContent = String(Math.ceil(matchTimer));
        if (matchTimer <= 10) $("fh-timer-box").classList.add("urgent");
        if (matchTimer <= 0 && !matchEnded) {
          const wObj = p1.hp >= p2.hp ? p1 : p2;
          if (mode !== "ai" && isHost) update(ref(rtdb, `duel_rooms/${mId}`), { winner: wObj.spec.nick, reason: "판정승" }).catch(() => {});
          triggerKO(wObj, wObj === p1 ? p2 : p1, `판정 (${Math.round(p1.hp)}% vs ${Math.round(p2.hp)}%)`);
        }

        if (joyId === null) {
          inputMove.x = (kb["d"] ? 1 : 0) - (kb["a"] ? 1 : 0);
          inputMove.y = (kb["s"] ? 1 : 0) - (kb["w"] ? 1 : 0);
        }
        if (p1.state === "idle") {
          const mv = getPlayerMoveWorld();
          if (mv.lengthSq() > 0.01) {
            mv.normalize();
            const spd = p1.slowT > 0 ? 2.9 : 3.9;
            p1.pos.addScaledVector(mv, spd * dt);
            p1.vel.copy(mv).multiplyScalar(spd);
            p1.walkPhase += dt * 12;
          } else {
            p1.vel.set(0, 0, 0);
          }
        }

        if (mode === "ai") {
          updateAI(dt);
          updateFighter(p1, p2, dt);
          updateFighter(p2, p1, dt);
        } else {
          updateFighter(p1, p2, dt);
          const a = 1 - Math.exp(-18 * dt);
          p2.pos.x += (remoteTarget.x - p2.pos.x) * a;
          p2.pos.z += (remoteTarget.z - p2.pos.z) * a;
          updateFighter(p2, p1, dt);
          if (now - lastSyncAt >= 50 && myRoomRef) {
            lastSyncAt = now;
            update(myRoomRef, {
              x: +p1.pos.x.toFixed(2), z: +p1.pos.z.toFixed(2),
              guard: p1.guard, state: p1.state, attackDir: p1.attackDir,
              unblockable: !!p1.unblockable, hp: +p1.hp.toFixed(1), t: Date.now()
            }).catch(() => {});
          }
        }
      }

      applyFighterPose(p1, dt > 0 ? dt : rawDt * 0.2);
      applyFighterPose(p2, dt > 0 ? dt : rawDt * 0.2);
      updateCombatCamera(rawDt);
      updateGuardHUD();

      $("fh-p1-hp").style.width = `${p1.hp}%`;
      $("fh-p1-trail").style.width = `${p1.hp}%`;
      $("fh-p2-hp").style.width = `${p2.hp}%`;
      $("fh-p2-trail").style.width = `${p2.hp}%`;
      $("fh-p1-stam").style.width = `${p1.stam}%`;
      $("fh-p2-stam").style.width = `${p2.stam}%`;
      $("fh-p1-stam").classList.toggle("exhausted", p1.exhausted);
      $("fh-p2-stam").classList.toggle("exhausted", p2.exhausted);
    }

    for (let s = sparks.length - 1; s >= 0; s--) {
      const sp = sparks[s];
      sp.life -= rawDt;
      if (sp.life <= 0) { scene.remove(sp.mesh); sparks.splice(s, 1); continue; }
      sp.vy -= 14 * rawDt;
      sp.mesh.position.x += sp.vx * rawDt;
      sp.mesh.position.y += sp.vy * rawDt;
      sp.mesh.position.z += sp.vz * rawDt;
      sp.mesh.scale.setScalar(Math.max(0.1, sp.life * 2.5));
    }

    for (let w = shockwaves.length - 1; w >= 0; w--) {
      const sw = shockwaves[w];
      sw.t -= rawDt;
      if (sw.t <= 0) { scene.remove(sw.mesh); shockwaves.splice(w, 1); continue; }
      const prog = 1 - sw.t / 0.34;
      sw.mesh.scale.setScalar(1 + prog * 4.8);
      sw.mesh.material.opacity = 1 - prog;
    }

    renderer.render(scene, camera);
  }
  matchRaf = requestAnimationFrame(animate);
}
