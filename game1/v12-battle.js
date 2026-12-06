// v1.2 콜로세움 2D 사이드뷰 실시간 펜싱 엔진 (리마스터: 5-4-3-2-1 VS 인트로 · 히트스톱 · 슬로우 KO · 다이나믹 카메라)
import { db, rtdb } from "./firebase-config.js";
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { ref, set, update, onValue, onDisconnect, get } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { USER_COLLECTION, saveUserData } from "./auth-rank.js";
import { getSwordInfo, rollNewSword } from "./sword-data.js";
import { DEFAULT_AVATAR } from "./avatar-3d.js";
import { drawFighter2D, getWeaponCombatTrait } from "./v12-weapon-2d.js";
import { safeKey, formatPresence, setMyActivity, getInboxInvites, openSendInviteModal, acceptDuelInvite, rejectDuelInvite } from "./v12-social.js";
import { sendGlobalChat } from "./global-social.js";
import { showAlert } from "./patch-notes.js";

const AI_DAILY_LIMIT = 12;
const MATCH_DURATION = 30;
const INTRO_SECONDS = 5;
const ARENA_W = 540;
const ARENA_H = 300;
const FLOOR_Y = 248;
const GRAVITY = 1650;

const AI_REWARD_TABLE = [
  0, 1, 12, 35, 75, 160, 380, 850, 1800, 3600, 7200,
  14000, 28000, 52000, 95000, 220000, 540000, 1250000, 2800000, 6000000, 15000000,
  35000000, 80000000, 180000000, 400000000, 900000000, 2000000000, 4500000000, 10000000000, 25000000000, 50000000000
];

const FALLBACK_NPCS = [
  { nick: "방파제초보", swordLevel: 1, sword: { family: "club", element: "normal" }, avatar: { species: "chick", color: "#facc15", hat: "none" } },
  { nick: "갯벌단검객", swordLevel: 5, sword: { family: "dagger", element: "water" }, avatar: { species: "frog", color: "#22c55e", hat: "straw" } },
  { nick: "우럭사냥꾼", swordLevel: 10, sword: { family: "katana", element: "fire" }, avatar: { species: "shiba", color: "#e59a4b", hat: "beanie" } },
  { nick: "심연검사", swordLevel: 13, sword: { family: "scythe", element: "dark" }, avatar: { species: "cat", color: "#334155", hat: "glasses" } },
  { nick: "태양의기사", swordLevel: 15, sword: { family: "sword", element: "sun" }, avatar: { species: "fox", color: "#ea580c", hat: "crown" } },
  { nick: "참치해체왕", swordLevel: 17, sword: { family: "knife", element: "thunder" }, avatar: { species: "bear", color: "#854d0e", hat: "crown" } }
];

const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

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
let lastSyncAt = 0;
let pingMs = 0;

// === 리마스터 Web Audio (심장박동 · 콜로세움 징 · 금속 깡!! 패링 · 칼바람 찌르기 · 묵직한 참격) ===
let sfxCtx = null;
function getAudio() {
  if (!sfxCtx) sfxCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (sfxCtx.state === "suspended") sfxCtx.resume();
  return sfxCtx;
}

function playDuelSfx(type) {
  try {
    const ac = getAudio();
    const t = ac.currentTime;

    if (type === "heartbeat") {
      // 5-4-3-2-1 긴장 심장박동 (쿵-쿵)
      [0, 0.14].forEach((off, i) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(i === 0 ? 78 : 62, t + off);
        o.frequency.exponentialRampToValueAtTime(34, t + off + 0.12);
        g.gain.setValueAtTime(i === 0 ? 0.24 : 0.16, t + off);
        g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.14);
        o.connect(g); g.connect(ac.destination);
        o.start(t + off); o.stop(t + off + 0.15);
      });
      return;
    }

    if (type === "gong") {
      // FIGHT! 콜로세움 징 타격음
      [140, 212, 318, 495].forEach((freq, i) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = i % 2 ? "triangle" : "sawtooth";
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(freq * 0.94, t + 0.7);
        g.gain.setValueAtTime(0.11 / (i + 1), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
        o.connect(g); g.connect(ac.destination);
        o.start(t); o.stop(t + 0.75);
      });
      return;
    }

    if (type === "parry") {
      // 철검 깡!! 고주파 금속 충돌 배음
      [1480, 2340, 3680].forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(f * 0.88, t + 0.28);
        g.gain.setValueAtTime(0.16 / (i + 1), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        o.connect(g); g.connect(ac.destination);
        o.start(t); o.stop(t + 0.32);
      });
      return;
    }

    if (type === "thrust") {
      // 날카로운 칼바람 + 휙!
      const buf = ac.createBuffer(1, ac.sampleRate * 0.12, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const src = ac.createBufferSource(); src.buffer = buf;
      const flt = ac.createBiquadFilter(); flt.type = "bandpass"; flt.frequency.setValueAtTime(1900, t); flt.frequency.exponentialRampToValueAtTime(520, t + 0.11);
      const g = ac.createGain(); g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      src.connect(flt); flt.connect(g); g.connect(ac.destination);
      src.start(t);
      return;
    }

    if (type === "hit" || type === "crit") {
      // 묵직한 베기 임팩트
      const isCrit = type === "crit";
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(isCrit ? 320 : 210, t);
      o.frequency.exponentialRampToValueAtTime(42, t + (isCrit ? 0.24 : 0.15));
      g.gain.setValueAtTime(isCrit ? 0.28 : 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (isCrit ? 0.26 : 0.16));
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.28);
      return;
    }

    if (type === "ko") {
      // KO 저음 충격파
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(28, t + 0.55);
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.6);
      return;
    }

    // fake / guard raise
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(type === "guard" ? 720 : 420, t);
    o.frequency.exponentialRampToValueAtTime(type === "guard" ? 980 : 290, t + 0.08);
    g.gain.setValueAtTime(0.1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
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

// === 이동·점프 중 동시 입력 멀티터치 컨트롤러 ===
const inputState = { left: false, right: false, jumpQueued: false, thrustQueued: false, parryQueued: false, fakeQueued: false };
const activePointers = { left: new Set(), right: new Set() };
const kbState = {};

function resetInputs() {
  inputState.left = false; inputState.right = false;
  inputState.jumpQueued = false; inputState.thrustQueued = false;
  inputState.parryQueued = false; inputState.fakeQueued = false;
  activePointers.left.clear(); activePointers.right.clear();
  Object.keys(kbState).forEach((k) => { kbState[k] = false; });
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

    <div id="v12-arena-wrap" class="hidden">
      <div class="v12-fight-hud">
        <div class="v12-hp-side left">
          <div class="v12-hp-top">
            <span id="v12-p1-name" class="v12-hp-name">나</span>
            <span id="v12-p1-lv" class="v12-hp-lv">+0</span>
          </div>
          <div class="v12-hp-bar-bg">
            <div id="v12-p1-trail" class="v12-hp-trail"></div>
            <div id="v12-p1-hp" class="v12-hp-fill"></div>
          </div>
          <div id="v12-p1-sub" class="v12-hp-sub"></div>
        </div>
        <div id="v12-timer-box" class="v12-timer-box">
          <div id="v12-timer-num" class="v12-timer-num">30</div>
          <div id="v12-timer-tag" class="v12-timer-tag">AI</div>
        </div>
        <div class="v12-hp-side right">
          <div class="v12-hp-top">
            <span id="v12-p2-name" class="v12-hp-name">상대</span>
            <span id="v12-p2-lv" class="v12-hp-lv">+0</span>
          </div>
          <div class="v12-hp-bar-bg">
            <div id="v12-p2-trail" class="v12-hp-trail"></div>
            <div id="v12-p2-hp" class="v12-hp-fill"></div>
          </div>
          <div id="v12-p2-sub" class="v12-hp-sub"></div>
        </div>
      </div>

      <div class="v12-stage-area">
        <canvas id="v12-battle-canvas"></canvas>

        <!-- 5-4-3-2-1 카운트다운 + 상대 닉네임·검 정보 대면 오버레이 -->
        <div id="v12-vs-intro" class="v12-vs-intro hidden">
          <div id="v12-vs-stake" class="v12-vs-stake"></div>
          <div id="v12-vs-cards" class="v12-vs-cards"></div>
          <div id="v12-cd-num" class="v12-cd-num">5</div>
        </div>
      </div>

      <div class="v12-controls">
        <div class="v12-ctrl-left">
          <button id="btn-f-jump" class="v12-pad-btn jump">⬆️ 점프</button>
          <button id="btn-f-left" class="v12-pad-btn">◀</button>
          <button id="btn-f-right" class="v12-pad-btn">▶</button>
        </div>
        <div class="v12-ctrl-right">
          <button id="btn-f-thrust" class="v12-pad-btn thrust">
            ⚔️ 찌르기
            <span id="cd-thrust" class="v12-cd-mask hidden"></span>
          </button>
          <button id="btn-f-parry" class="v12-pad-btn parry">
            🛡️ 패링
            <span id="cd-parry" class="v12-cd-mask hidden"></span>
          </button>
          <button id="btn-f-fake" class="v12-pad-btn fake">
            🎭 페이크
            <span id="cd-fake" class="v12-cd-mask hidden"></span>
          </button>
        </div>
      </div>
    </div>

    <div id="v12-bat-result" class="v12-modal-bg hidden">
      <div class="v12-modal-box" style="text-align:center;">
        <div id="v12-res-ico" style="font-size:46px;margin-bottom:6px;">🏆</div>
        <h3 id="v12-res-title" style="margin:0 0 8px;font-size:21px;font-weight:900;">승리</h3>
        <div id="v12-res-desc" style="font-size:13px;color:#cbd5e1;line-height:1.55;margin-bottom:14px;"></div>
        <div id="v12-res-btns" style="display:flex;gap:8px;">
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

  const bindHold = (id, key) => {
    const btn = document.getElementById(id);
    const down = (e) => {
      e.preventDefault();
      activePointers[key].add(e.pointerId);
      btn.classList.add("active");
      inputState[key] = true;
    };
    const up = (e) => {
      activePointers[key].delete(e.pointerId);
      if (activePointers[key].size === 0) {
        btn.classList.remove("active");
        inputState[key] = !!kbState[key];
      }
    };
    btn.addEventListener("pointerdown", down, { passive: false });
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", up);
    btn.addEventListener("pointerleave", up);
  };
  bindHold("btn-f-left", "left");
  bindHold("btn-f-right", "right");

  const bindTap = (id, queueKey) => {
    const btn = document.getElementById(id);
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      btn.classList.add("active");
      inputState[queueKey] = true;
      setTimeout(() => btn.classList.remove("active"), 100);
    }, { passive: false });
  };
  bindTap("btn-f-jump", "jumpQueued");
  bindTap("btn-f-thrust", "thrustQueued");
  bindTap("btn-f-parry", "parryQueued");
  bindTap("btn-f-fake", "fakeQueued");

  window.addEventListener("keydown", (e) => {
    if (!inMatch) return;
    const k = e.key.toLowerCase();
    if (k === "a" || k === "arrowleft") { kbState.left = true; inputState.left = true; }
    if (k === "d" || k === "arrowright") { kbState.right = true; inputState.right = true; }
    if (k === "w" || k === "arrowup" || k === " ") { e.preventDefault(); inputState.jumpQueued = true; }
    if (k === "j" || k === "z") inputState.thrustQueued = true;
    if (k === "k" || k === "x") inputState.parryQueued = true;
    if (k === "l" || k === "c") inputState.fakeQueued = true;
  });
  window.addEventListener("keyup", (e) => {
    if (!inMatch) return;
    const k = e.key.toLowerCase();
    if (k === "a" || k === "arrowleft") { kbState.left = false; inputState.left = activePointers.left.size > 0; }
    if (k === "d" || k === "arrowright") { kbState.right = false; inputState.right = activePointers.right.size > 0; }
  });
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

// === 로비 UI (사족 100% 제거) ===
function renderLobby() {
  if (!curUser) return;
  const sw = getSwordInfo(curUser.swordLevel || 0, curUser.sword);
  const tr = getWeaponCombatTrait(sw.family);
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
    const left = Math.max(0, AI_DAILY_LIMIT - used);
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

      <button id="v12-btn-start-ai" class="v12-ai-cta" ${sw.lv < 1 || left <= 0 ? "disabled" : ""}>
        <b>${sw.lv < 1 ? "0강 참가 불가" : left <= 0 ? "오늘 도전 소진" : "⚔️ AI 자동매칭"}</b>
        <span>${sw.lv < 1 ? "+1강 이상 필요" : `남은 횟수 ${left} / ${AI_DAILY_LIMIT}`}</span>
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
    if (okBtn) {
      const inv = invites.find((it) => it.id === okBtn.dataset.invOk);
      if (inv) acceptDuelInvite(inv);
    }
    const noBtn = e.target.closest("[data-inv-no]");
    if (noBtn) rejectDuelInvite(noBtn.dataset.invNo);
  };
}

async function startAiMatchmaking() {
  if (!curUser || (curUser.swordLevel || 0) < 1) return;
  if (getAiUsedToday() >= AI_DAILY_LIMIT) return;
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

  curUser.aiDaily = { date: getTodayStr(), count: getAiUsedToday() + 1 };
  saveUserData(curUser).catch(() => {});

  launchArena({
    mode: "ai",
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

  launchArena({
    mode: matchInfo.mode,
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
  resetInputs();
}

function buildFighter(info, side) {
  const sw = getSwordInfo(info.lv || 1, info.sword);
  const tr = getWeaponCombatTrait(sw.family);
  return {
    nick: info.nick,
    side,
    swordLevel: sw.lv,
    sword: info.sword || null,
    swInfo: sw,
    trait: tr,
    avatar: info.avatar || DEFAULT_AVATAR,
    x: side === 0 ? 128 : ARENA_W - 128,
    y: FLOOR_Y,
    vx: 0,
    vy: 0,
    dir: side === 0 ? 1 : -1,
    hp: 100,
    maxHp: 100,
    walk: 0,
    state: "idle",
    stateT: 0,
    thrustHitDone: false,
    cdThrust: 0,
    cdParry: 0,
    cdFake: 0,
    stun: 0,
    hurt: 0,
    landT: 0,
    wasAir: false,
    burnT: 0,
    poisonStacks: 0,
    poisonT: 0,
    slowT: 0,
    afterimages: []
  };
}

function calcHitDamagePct(att, def, isCritStun = false) {
  const diff = (att.swordLevel || 1) - (def.swordLevel || 1);
  let dmg = 21 * Math.pow(1.32, Math.max(-8, Math.min(8, diff)));
  dmg *= att.trait.dmgM;
  const el = att.swInfo.element;
  if (el === "fire") dmg *= 1.08;
  if (el === "dark") dmg *= (Math.random() < 0.34 ? 1.48 : 1.12);
  if (el === "sun") dmg *= 1.20;
  if (isCritStun) dmg *= 1.42;
  return Math.max(2.2, Math.min(96, dmg));
}

// === 아레나 실행 본체 ===
function launchArena({ mode, matchId: mId, isHost: hostFlag, p1, p2 }) {
  stopMatchCleanup();
  inMatch = true;
  setMyActivity(mode === "real" ? "🔥 진검승부" : mode === "friendly" ? "🤝 친선전" : "⚔️ 콜로세움");

  document.getElementById("v12-bat-lobby").classList.add("hidden");
  document.getElementById("v12-bat-result").classList.add("hidden");
  document.getElementById("v12-arena-wrap").classList.remove("hidden");

  const f1 = buildFighter(p1, 0);
  const f2 = buildFighter(p2, 1);
  const myF = isHost ? f1 : f2;
  const oppF = isHost ? f2 : f1;

  if (mode === "real" && mId && curUser) {
    const oppSw = getSwordInfo(oppF.swordLevel, oppF.sword);
    curUser.activeRealDuel = {
      matchId: mId,
      opponent: oppF.nick,
      mySwordLv: myF.swordLevel,
      oppSellReward: Math.round(oppSw.sell * 1.5),
      startedAt: Date.now()
    };
    saveUserData(curUser).catch(() => {});
  }

  // 상단 철권식 HUD 세팅
  document.getElementById("v12-p1-name").textContent = f1.nick;
  document.getElementById("v12-p1-lv").textContent = `+${f1.swordLevel}`;
  document.getElementById("v12-p1-sub").textContent = `${f1.swInfo.elEmoji} ${f1.swInfo.name}`;
  document.getElementById("v12-p2-name").textContent = f2.nick;
  document.getElementById("v12-p2-lv").textContent = `+${f2.swordLevel}`;
  document.getElementById("v12-p2-sub").textContent = `${f2.swInfo.elEmoji} ${f2.swInfo.name}`;
  document.getElementById("v12-p1-hp").style.width = "100%";
  document.getElementById("v12-p1-trail").style.width = "100%";
  document.getElementById("v12-p2-hp").style.width = "100%";
  document.getElementById("v12-p2-trail").style.width = "100%";
  const timerBox = document.getElementById("v12-timer-box");
  timerBox.classList.remove("urgent");
  document.getElementById("v12-timer-tag").textContent = mode === "real" ? "🔥진검" : mode === "friendly" ? "🤝친선" : "🤖AI";

  // === 5-4-3-2-1 카운트다운 VS 대면 오버레이 세팅 ===
  const vsIntro = document.getElementById("v12-vs-intro");
  const vsStake = document.getElementById("v12-vs-stake");
  const vsCards = document.getElementById("v12-vs-cards");
  const cdNumEl = document.getElementById("v12-cd-num");

  const oppPrizeAi = AI_REWARD_TABLE[Math.max(1, Math.min(30, oppF.swordLevel))] || 1;
  const oppPrizeReal = Math.round(oppF.swInfo.sell * 1.5);
  vsStake.className = mode === "real" ? "v12-vs-stake real" : "v12-vs-stake";
  vsStake.textContent = mode === "real"
    ? `🩸 생사결 진검승부 · 승리 +${oppPrizeReal.toLocaleString()}G / 패배 0강`
    : mode === "friendly"
      ? `🤝 친선 단판 승부 (30초)`
      : `💰 승리 상금 +${oppPrizeAi.toLocaleString()} G`;

  const cardHtml = (f, isOpp) => `
    <div class="v12-vs-card ${isOpp ? "opp" : ""}">
      <div class="v12-vs-nick">${esc(f.nick)}</div>
      <div class="v12-vs-lv">+${f.swordLevel}</div>
      <div class="v12-vs-sw" style="color:${f.swInfo.col};">${f.swInfo.elEmoji} ${esc(f.swInfo.name)}</div>
      <div class="v12-vs-tr">${f.swInfo.familyName} · ${f.trait.tag}</div>
    </div>
  `;
  vsCards.innerHTML = `${cardHtml(myF, false)}<div class="v12-vs-mid">VS</div>${cardHtml(oppF, true)}`;
  vsIntro.classList.remove("hidden");

  const canvas = document.getElementById("v12-battle-canvas");
  const ctx = canvas.getContext("2d");
  const resizeCanvas = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(320, Math.floor(canvas.clientWidth * dpr));
    canvas.height = Math.max(220, Math.floor(canvas.clientHeight * dpr));
  };
  resizeCanvas();

  let phase = "intro"; // intro (5..1) -> fight -> koSlow -> ended
  let introLeft = INTRO_SECONDS;
  let lastIntroSec = INTRO_SECONDS + 1;
  let timeLeft = MATCH_DURATION;
  let lastUrgentSec = 11;
  let matchEnded = false;
  let hitstopT = 0;
  let slowMoT = 0;
  let flashT = 0;
  let flashCol = "#ffffff";
  let shakeMag = 0;
  let koBannerT = 0;
  let koSlash = null;
  let camZoom = 1.0;
  let camX = ARENA_W / 2;

  const popups = [];
  const sparks = [];
  const dusts = [];
  const rings = [];

  const addPop = (x, y, text, col = "#fef08a", big = false) => popups.push({ x, y, text, col, big, t: big ? 1.05 : 0.78 });
  const addSparks = (x, y, col, cnt = 14, speed = 220) => {
    for (let i = 0; i < cnt; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.9);
      sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 50, col, t: 0.28 + Math.random() * 0.28, sz: 2.5 + Math.random() * 3 });
    }
  };
  const addDust = (x, y, vx = 0, cnt = 5) => {
    for (let i = 0; i < cnt; i++) {
      dusts.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y - Math.random() * 4,
        vx: vx + (Math.random() - 0.5) * 60,
        vy: -15 - Math.random() * 35,
        r: 4 + Math.random() * 5,
        t: 0.35 + Math.random() * 0.2
      });
    }
  };
  const addRing = (x, y, col, maxR = 68) => rings.push({ x, y, col, r: 8, maxR, t: 0.28 });

  // 실시간 PvP RTDB 연결
  let remoteTarget = { x: oppF.x, y: oppF.y, vx: 0, vy: 0, dir: oppF.dir, state: "idle", stateT: 0, hp: 100, stun: 0 };
  let lastEvSeq = 0;

  const sendRealtimeEvent = (ev) => {
    if (mode === "ai" || !mId) return;
    const myKey = safeKey(curUser.nickname);
    update(ref(rtdb, `duel_rooms/${mId}/events`), {
      seq: Date.now() + Math.floor(Math.random() * 1000),
      from: myKey,
      ...ev
    }).catch(() => {});
  };

  if (mode !== "ai" && mId) {
    const myKey = safeKey(curUser.nickname);
    const oppKey = safeKey(oppF.nick);
    myRoomRef = ref(rtdb, `duel_rooms/${mId}/players/${myKey}`);
    const oppRoomRef = ref(rtdb, `duel_rooms/${mId}/players/${oppKey}`);
    const evRef = ref(rtdb, `duel_rooms/${mId}/events`);
    const rootRef = ref(rtdb, `duel_rooms/${mId}`);

    set(myRoomRef, { x: myF.x, y: myF.y, vx: 0, vy: 0, dir: myF.dir, state: "idle", hp: 100, stun: 0, disconnected: false, t: Date.now() }).catch(() => {});
    onDisconnect(myRoomRef).update({ disconnected: true, leftAt: Date.now() }).catch(() => {});

    roomUnsubs.push(onValue(oppRoomRef, (snap) => {
      const d = snap.val();
      if (!d) return;
      if (d.disconnected && !matchEnded) {
        triggerMatchEnd(myF.nick, "상대 이탈 몰수승");
        return;
      }
      remoteTarget = { ...remoteTarget, ...d };
      if (d.state && d.state !== oppF.state) {
        oppF.state = d.state;
        oppF.stateT = 0;
      }
      oppF.dir = d.dir || oppF.dir;
    }));

    roomUnsubs.push(onValue(evRef, (snap) => {
      const ev = snap.val();
      if (!ev || ev.seq === lastEvSeq || ev.from === myKey) return;
      lastEvSeq = ev.seq;
      if (ev.type === "hit") {
        myF.hp = Math.max(0, myF.hp - (ev.dmg || 0));
        myF.hurt = 0.28;
        hitstopT = ev.crit ? 0.09 : 0.045;
        shakeMag = ev.crit ? 14 : 8;
        flashT = 0.1; flashCol = ev.crit ? "#facc15" : "#ef4444";
        playDuelSfx(ev.crit ? "crit" : "hit");
        addPop(myF.x, myF.y - 86, ev.crit ? `CRIT -${Math.round(ev.dmg)}` : `-${Math.round(ev.dmg)}`, ev.crit ? "#fde047" : "#fb7185", !!ev.crit);
        addSparks(myF.x, myF.y - 42, "#fb7185", ev.crit ? 24 : 14);
        if (ev.el === "fire") myF.burnT = 2.6;
        if (ev.el === "ice") myF.slowT = 2.4;
        if (ev.el === "poison") { myF.poisonStacks = Math.min(4, myF.poisonStacks + 1); myF.poisonT = 3.2; }
        if (myF.hp <= 0 && !matchEnded) {
          update(rootRef, { winner: oppF.nick, reason: "K.O." }).catch(() => {});
          triggerKoFinish(oppF, myF, "K.O.");
        }
      } else if (ev.type === "parried") {
        myF.stun = 1.15;
        myF.state = "idle";
        myF.vx = -myF.dir * 260;
        hitstopT = 0.11;
        shakeMag = 12;
        flashT = 0.14; flashCol = "#38bdf8";
        playDuelSfx("parry");
        addRing((myF.x + oppF.x) / 2, myF.y - 44, "#38bdf8", 76);
        addPop(myF.x, myF.y - 92, "⚡ 패링당함!", "#38bdf8", true);
        addSparks((myF.x + oppF.x) / 2, myF.y - 44, "#38bdf8", 24, 280);
      } else if (ev.type === "ko") {
        if (!matchEnded) triggerMatchEnd(ev.winner, ev.reason || "K.O.");
      }
    }));

    roomUnsubs.push(onValue(rootRef, (snap) => {
      const r = snap.val();
      if (r && r.winner && !matchEnded) {
        triggerMatchEnd(r.winner, r.reason || "종료");
      }
    }));
  }

  // 액션 발동 (이동/점프와 완전 분리!)
  function tryTriggerAction(f, act) {
    if (f.stun > 0 || f.state === "parryMiss") return false;
    const isLightning = f.swInfo.element === "thunder";
    const cdMul = f.trait.cdM * (isLightning ? 0.84 : 1.0) * (f.slowT > 0 ? 1.25 : 1.0);

    if (act === "thrust" && f.cdThrust <= 0 && (f.state === "idle" || f.state === "fake")) {
      f.state = "thrust";
      f.stateT = 0;
      f.thrustHitDone = false;
      f.cdThrust = 0.72 * cdMul;
      f.vx += f.dir * 195;
      addDust(f.x - f.dir * 12, FLOOR_Y, -f.dir * 80, 6);
      playDuelSfx("thrust");
      return true;
    }
    if (act === "parry" && f.cdParry <= 0 && f.state === "idle") {
      f.state = "parry";
      f.stateT = 0;
      f.cdParry = 1.16 * cdMul;
      playDuelSfx("guard");
      return true;
    }
    if (act === "fake" && f.cdFake <= 0 && f.state === "idle") {
      f.state = "fake";
      f.stateT = 0;
      f.cdFake = 0.52 * cdMul;
      f.vx += f.dir * 68;
      playDuelSfx("fake");
      return true;
    }
    return false;
  }

  // 고수 AI (간격 재기 · 반응 패링 · 페이크 심리전)
  const aiMem = { thinkT: 0.22, moveDir: 0, reactParryCd: 0 };
  function updateAI(dt) {
    const ai = oppF, pl = myF;
    aiMem.thinkT -= dt;
    aiMem.reactParryCd = Math.max(0, aiMem.reactParryCd - dt);
    if (ai.stun > 0 || ai.state === "parryMiss") return;

    const dist = Math.abs(pl.x - ai.x);
    const idealDist = 96 * ai.trait.reach;
    const toPlayer = pl.x >= ai.x ? 1 : -1;

    // 선딜/페이크 감지 반응 패링 (페이크에도 46% 낚임!)
    if (aiMem.reactParryCd <= 0 && dist < 142 * pl.trait.reach && ai.cdParry <= 0 && ai.state === "idle") {
      if (pl.state === "thrust" && pl.stateT < 0.085 && Math.random() < 0.48) {
        tryTriggerAction(ai, "parry");
        aiMem.reactParryCd = 0.68;
        return;
      }
      if (pl.state === "fake" && pl.stateT < 0.11 && Math.random() < 0.46) {
        tryTriggerAction(ai, "parry");
        aiMem.reactParryCd = 0.85;
        return;
      }
    }

    if ((pl.stun > 0 || pl.state === "parryMiss") && ai.cdThrust <= 0) {
      if (dist <= 124 * ai.trait.reach) tryTriggerAction(ai, "thrust");
      else aiMem.moveDir = toPlayer;
      return;
    }

    if (aiMem.thinkT <= 0) {
      aiMem.thinkT = 0.13 + Math.random() * 0.15;
      if (dist > idealDist + 24) aiMem.moveDir = toPlayer;
      else if (dist < idealDist - 26) aiMem.moveDir = Math.random() < 0.65 ? -toPlayer : 0;
      else aiMem.moveDir = Math.random() < 0.35 ? toPlayer : Math.random() < 0.5 ? -toPlayer : 0;

      if (ai.y >= FLOOR_Y - 1 && Math.random() < 0.08) {
        ai.vy = -500;
        addDust(ai.x, FLOOR_Y, 0, 4);
      }

      if (dist <= 122 * ai.trait.reach && ai.state === "idle") {
        const roll = Math.random();
        if (roll < 0.48 && ai.cdThrust <= 0) tryTriggerAction(ai, "thrust");
        else if (roll < 0.72 && ai.cdFake <= 0) tryTriggerAction(ai, "fake");
      }
    }

    const spd = 220 * ai.trait.spdM * (ai.slowT > 0 ? 0.68 : 1.0);
    ai.vx += (aiMem.moveDir * spd - ai.vx) * Math.min(1, dt * 13);
  }

  function checkAttackCollision(att, def, isMyAttack) {
    if (att.state !== "thrust" || att.thrustHitDone) return;
    if (att.stateT < 0.075 || att.stateT > 0.22) return;

    const reach = 114 * att.trait.reach + Math.min(att.swordLevel, 30) * 0.75;
    const dx = (def.x - att.x) * att.dir;
    const dy = Math.abs(def.y - att.y);
    if (dx < -12 || dx > reach || dy > 82) return;

    att.thrustHitDone = true;

    const parryWin = 0.30 + def.trait.parryBonus;
    if (def.state === "parry" && def.stateT <= parryWin) {
      // 퍼펙트 패링!! 히트스톱 + 깡!! + 청백 플래시 + 충격파 링
      att.stun = 1.15;
      att.state = "idle";
      att.vx = -att.dir * 270;
      def.state = "idle";
      def.cdThrust = Math.min(def.cdThrust, 0.04);
      hitstopT = 0.11;
      shakeMag = 13;
      flashT = 0.14;
      flashCol = "#38bdf8";
      playDuelSfx("parry");
      const mx = (att.x + def.x) / 2, my = att.y - 44;
      addRing(mx, my, "#38bdf8", 78);
      addRing(mx, my, "#ffffff", 46);
      addPop(def.x, def.y - 96, "🛡️ PARRY!", "#38bdf8", true);
      addPop(att.x, att.y - 78, "⚡ STUN!", "#fde047", false);
      addSparks(mx, my, "#38bdf8", 24, 290);
      addSparks(mx, my, "#ffffff", 10, 220);
      if (mode !== "ai" && !isMyAttack) sendRealtimeEvent({ type: "parried" });
      return;
    }

    const isCrit = def.stun > 0 || def.state === "parryMiss";
    const dmg = calcHitDamagePct(att, def, isCrit);
    def.hp = Math.max(0, def.hp - dmg);
    def.hurt = 0.28;
    def.stun = 0;
    def.vx = att.dir * (isCrit ? 290 : 185);
    hitstopT = isCrit ? 0.095 : 0.048;
    shakeMag = isCrit ? 15 : 8;
    flashT = isCrit ? 0.12 : 0.06;
    flashCol = isCrit ? "#fde047" : "#fb7185";
    playDuelSfx(isCrit ? "crit" : "hit");

    const el = att.swInfo.element;
    if (el === "fire") def.burnT = 2.6;
    if (el === "ice") def.slowT = 2.4;
    if (el === "poison") { def.poisonStacks = Math.min(4, def.poisonStacks + 1); def.poisonT = 3.2; }
    if (el === "water") {
      const heal = dmg * 0.22;
      att.hp = Math.min(100, att.hp + heal);
      addPop(att.x, att.y - 84, `+${Math.round(heal)}💧`, "#38bdf8", false);
    }

    addPop(def.x, def.y - 88, isCrit ? `💥 -${Math.round(dmg)}` : `-${Math.round(dmg)}`, isCrit ? "#fde047" : "#fb7185", isCrit);
    addSparks(def.x, def.y - 42, att.swInfo.glow || "#fb7185", isCrit ? 26 : 14, isCrit ? 290 : 210);
    if (isCrit) addRing(def.x, def.y - 42, "#fde047", 64);

    if (mode !== "ai" && isMyAttack) sendRealtimeEvent({ type: "hit", dmg, crit: isCrit, el });

    if (def.hp <= 0 && !matchEnded) {
      if (mode !== "ai" && isMyAttack) {
        update(ref(rtdb, `duel_rooms/${mId}`), { winner: att.nick, reason: "K.O." }).catch(() => {});
        sendRealtimeEvent({ type: "ko", winner: att.nick, reason: "K.O." });
      }
      triggerKoFinish(att, def, "K.O.");
    }
  }

  function updateFighterState(f, dt) {
    f.cdThrust = Math.max(0, f.cdThrust - dt);
    f.cdParry = Math.max(0, f.cdParry - dt);
    f.cdFake = Math.max(0, f.cdFake - dt);
    f.hurt = Math.max(0, f.hurt - dt);
    f.stun = Math.max(0, f.stun - dt);
    f.slowT = Math.max(0, f.slowT - dt);
    f.landT = Math.max(0, f.landT - dt);

    if (f.burnT > 0) { f.burnT -= dt; f.hp = Math.max(1, f.hp - 2.6 * dt); }
    if (f.poisonT > 0) { f.poisonT -= dt; f.hp = Math.max(1, f.hp - (1.4 * f.poisonStacks) * dt); }

    // 런지 중 잔상 기록
    if (f.state === "thrust" && f.stateT >= 0.075 && f.stateT <= 0.21) {
      if (!f.afterimages.length || Math.abs(f.x - f.afterimages[f.afterimages.length - 1].x) > 10) {
        f.afterimages.push({ x: f.x, y: f.y, dir: f.dir, state: f.state, stateT: f.stateT, avatar: f.avatar, swordLevel: f.swordLevel, sword: f.sword, alpha: 0.45 });
      }
    }
    for (let i = f.afterimages.length - 1; i >= 0; i--) {
      f.afterimages[i].alpha -= dt * 2.4;
      if (f.afterimages[i].alpha <= 0) f.afterimages.splice(i, 1);
    }

    if (f.state !== "idle") {
      f.stateT += dt;
      if (f.state === "thrust" && f.stateT >= 0.32) f.state = "idle";
      else if (f.state === "fake" && f.stateT >= 0.22) f.state = "idle";
      else if (f.state === "parry") {
        const parryWin = 0.30 + f.trait.parryBonus;
        if (f.stateT >= parryWin) {
          f.state = "parryMiss";
          f.stateT = 0;
          addPop(f.x, f.y - 84, "빈틈!", "#fca5a5", false);
        }
      } else if (f.state === "parryMiss" && f.stateT >= 0.62) {
        f.state = "idle";
      }
    }

    f.vy += GRAVITY * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    const isAir = f.y < FLOOR_Y - 1;
    if (f.y >= FLOOR_Y) {
      f.y = FLOOR_Y;
      f.vy = 0;
      if (f.wasAir) {
        f.landT = 0.12;
        addDust(f.x, FLOOR_Y, 0, 6);
      }
    }
    f.wasAir = isAir;
    f.x = Math.max(46, Math.min(ARENA_W - 46, f.x));
    if (Math.abs(f.vx) > 25 && !isAir) {
      f.walk += dt * 16;
      if (Math.random() < dt * 14) addDust(f.x, FLOOR_Y, -f.vx * 0.2, 1);
    }
  }

  function triggerKoFinish(att, def, reason) {
    if (matchEnded) return;
    phase = "koSlow";
    slowMoT = 0.75;
    koBannerT = 1.2;
    shakeMag = 20;
    flashT = 0.2;
    flashCol = "#ffffff";
    koSlash = { x: def.x, y: def.y - 44, col: att.swInfo.glow || "#f43f5e", t: 0.75 };
    playDuelSfx("ko");
    addSparks(def.x, def.y - 44, "#fde047", 36, 360);
    addRing(def.x, def.y - 44, "#ef4444", 120);
    triggerMatchEnd(att.nick, reason, 820);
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
        const oppLv = Math.max(1, Math.min(30, oppF.swordLevel || 1));
        const prize = AI_REWARD_TABLE[oppLv] || 1;
        const upset = oppLv > myF.swordLevel;
        curUser.gold += prize;
        bs.wins++; bs.streak++; bs.bestStreak = Math.max(bs.bestStreak || 0, bs.streak);
        bs.rating = (bs.rating || 1000) + (upset ? 28 : 14);
        desc = `<b>${esc(oppF.nick)} (+${oppLv})</b> 격파 · ${reasonTxt}<br>` +
          `<b style="color:#fde047;font-size:20px;">+${prize.toLocaleString()} G</b>` +
          (upset ? `<br><b style="color:#fb7185;">🔥 하극상 잭팟!</b>` : "");
        if (upset) {
          sendGlobalChat("", `🔥 [콜로세움 하극상] ${curUser.nickname}(+${myF.swordLevel}) → ${oppF.nick}(+${oppLv}) 격파 (+${prize.toLocaleString()}G)`, true);
        }
      } else {
        bs.losses++; bs.streak = 0;
        bs.rating = Math.max(600, (bs.rating || 1000) - 10);
        desc = `<b>${esc(oppF.nick)} (+${oppF.swordLevel})</b>에게 패배 · ${reasonTxt}`;
      }
    } else if (mode === "real") {
      const oppSw = getSwordInfo(oppF.swordLevel, oppF.sword);
      const mySw = getSwordInfo(myF.swordLevel, myF.sword);
      if (iWon) {
        const prize = Math.round(oppSw.sell * 1.5);
        curUser.gold += prize;
        bs.wins++; bs.realWins = (bs.realWins || 0) + 1; bs.streak++;
        bs.bestStreak = Math.max(bs.bestStreak || 0, bs.streak);
        bs.rating = (bs.rating || 1000) + 40;
        title = "🔥 진검승부 승리!";
        desc = `<b>${esc(oppF.nick)} (+${oppSw.lv})</b> 처단<br><b style="color:#fde047;font-size:20px;">+${prize.toLocaleString()} G (1.5배)</b>`;
        sendGlobalChat("", `🚨⚔️ [진검승부] ${curUser.nickname}(+${mySw.lv}) 승! ${oppF.nick}(+${oppSw.lv}) 0강 리셋 · +${prize.toLocaleString()}G`, true);
      } else {
        const lostLv = curUser.swordLevel || 0;
        curUser.swordLevel = 0;
        curUser.sword = rollNewSword();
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
      const canAgain = mode === "ai" && (curUser.swordLevel || 0) >= 1 && getAiUsedToday() < AI_DAILY_LIMIT;
      againBtn.classList.toggle("hidden", !canAgain);
      againBtn.onclick = () => {
        document.getElementById("v12-bat-result").classList.add("hidden");
        startAiMatchmaking();
      };
      document.getElementById("v12-res-ok").onclick = () => {
        document.getElementById("v12-bat-result").classList.add("hidden");
        document.getElementById("v12-arena-wrap").classList.add("hidden");
        document.getElementById("v12-bat-lobby").classList.remove("hidden");
        setMyActivity("콜로세움 로비");
        renderLobby();
      };
      document.getElementById("v12-bat-result").classList.remove("hidden");
    }, delayMs);
  }

  // === 60FPS 메인 루프 ===
  let lastT = performance.now();
  const loop = (now) => {
    if (!inMatch) return;
    matchRaf = requestAnimationFrame(loop);
    const rawDt = Math.min(0.04, (now - lastT) / 1000);
    lastT = now;
    const sec = now / 1000;

    if (flashT > 0) flashT = Math.max(0, flashT - rawDt);
    if (shakeMag > 0) shakeMag = Math.max(0, shakeMag - rawDt * 55);
    if (koBannerT > 0) koBannerT = Math.max(0, koBannerT - rawDt);
    if (koSlash) { koSlash.t -= rawDt; if (koSlash.t <= 0) koSlash = null; }

    // 1) 5-4-3-2-1 카운트다운 인트로 페이즈
    if (phase === "intro") {
      introLeft -= rawDt;
      const curSec = Math.ceil(introLeft);
      if (curSec !== lastIntroSec && curSec >= 1) {
        lastIntroSec = curSec;
        cdNumEl.className = "v12-cd-num";
        cdNumEl.textContent = String(curSec);
        void cdNumEl.offsetWidth; // 팝 애니메이션 재트리거
        playDuelSfx("heartbeat");
        shakeMag = curSec <= 2 ? 4 : 2;
      }
      if (introLeft <= 0) {
        phase = "fight";
        cdNumEl.className = "v12-cd-num fight";
        cdNumEl.textContent = "FIGHT!";
        playDuelSfx("gong");
        shakeMag = 10;
        flashT = 0.14; flashCol = "#fef08a";
        resetInputs();
        setTimeout(() => vsIntro.classList.add("hidden"), 420);
      }
    } else {
      // 히트스톱 & KO 슬로우모션 시간 배율
      let dt = rawDt;
      if (hitstopT > 0) {
        hitstopT -= rawDt;
        dt = 0;
      } else if (slowMoT > 0) {
        slowMoT -= rawDt;
        dt = rawDt * 0.22;
      }

      if (!matchEnded && dt > 0) {
        timeLeft = Math.max(0, timeLeft - dt);
        const ceilT = Math.ceil(timeLeft);
        if (ceilT <= 10 && ceilT >= 1 && ceilT !== lastUrgentSec) {
          lastUrgentSec = ceilT;
          timerBox.classList.add("urgent");
          playDuelSfx("heartbeat");
        }

        // 이동/점프 + 액션 완전 병렬 입력 처리
        const moveDir = (inputState.right ? 1 : 0) - (inputState.left ? 1 : 0);
        const mySpd = 242 * myF.trait.spdM * (myF.slowT > 0 ? 0.68 : 1.0);
        if (myF.stun <= 0 && myF.state !== "parryMiss") {
          const ctrlFactor = myF.state === "idle" ? 15 : 6.5;
          myF.vx += (moveDir * mySpd - myF.vx) * Math.min(1, dt * ctrlFactor);
          if (inputState.jumpQueued && myF.y >= FLOOR_Y - 1) {
            myF.vy = -525;
            addDust(myF.x, FLOOR_Y, 0, 5);
          }
          if (inputState.thrustQueued) tryTriggerAction(myF, "thrust");
          if (inputState.parryQueued) tryTriggerAction(myF, "parry");
          if (inputState.fakeQueued) tryTriggerAction(myF, "fake");
        } else {
          myF.vx *= Math.pow(0.05, dt);
        }
        inputState.jumpQueued = false;
        inputState.thrustQueued = false;
        inputState.parryQueued = false;
        inputState.fakeQueued = false;

        myF.dir = oppF.x >= myF.x ? 1 : -1;
        oppF.dir = myF.x >= oppF.x ? 1 : -1;

        if (mode === "ai") {
          updateAI(dt);
          updateFighterState(myF, dt);
          updateFighterState(oppF, dt);
          checkAttackCollision(myF, oppF, true);
          checkAttackCollision(oppF, myF, false);
        } else {
          updateFighterState(myF, dt);
          const a = 1 - Math.exp(-18 * dt);
          oppF.x += ((remoteTarget.x ?? oppF.x) - oppF.x) * a;
          oppF.y += ((remoteTarget.y ?? oppF.y) - oppF.y) * a;
          oppF.stun = remoteTarget.stun || 0;
          if (oppF.state !== "idle") oppF.stateT += dt;
          checkAttackCollision(myF, oppF, true);

          if (now - lastSyncAt >= 50 && myRoomRef) {
            lastSyncAt = now;
            const t0 = performance.now();
            update(myRoomRef, {
              x: +myF.x.toFixed(1), y: +myF.y.toFixed(1), vx: +myF.vx.toFixed(1),
              dir: myF.dir, state: myF.state, hp: +myF.hp.toFixed(1), stun: +myF.stun.toFixed(2), t: Date.now()
            }).then(() => { pingMs = Math.round(performance.now() - t0); }).catch(() => {});
          }
        }

        if (timeLeft <= 0 && !matchEnded) {
          const w = f1.hp >= f2.hp ? f1.nick : f2.nick;
          if (mode !== "ai" && isHost) {
            update(ref(rtdb, `duel_rooms/${mId}`), { winner: w, reason: "판정승" }).catch(() => {});
          }
          triggerMatchEnd(w, `판정 (${Math.round(f1.hp)}% vs ${Math.round(f2.hp)}%)`, 500);
        }
      } else if (dt > 0) {
        updateFighterState(f1, dt);
        updateFighterState(f2, dt);
      }
    }

    // HUD & 딜레이 트레일 HP바 갱신
    const p1Pct = `${Math.max(0, Math.min(100, f1.hp))}%`;
    const p2Pct = `${Math.max(0, Math.min(100, f2.hp))}%`;
    document.getElementById("v12-p1-hp").style.width = p1Pct;
    document.getElementById("v12-p1-trail").style.width = p1Pct;
    document.getElementById("v12-p2-hp").style.width = p2Pct;
    document.getElementById("v12-p2-trail").style.width = p2Pct;
    document.getElementById("v12-timer-num").textContent = String(Math.ceil(timeLeft));
    if (mode !== "ai" && pingMs > 0) document.getElementById("v12-timer-tag").textContent = `${pingMs}ms`;

    const syncCd = (id, val) => {
      const el = document.getElementById(id);
      if (val > 0.05) { el.classList.remove("hidden"); el.textContent = val.toFixed(1); }
      else el.classList.add("hidden");
    };
    syncCd("cd-thrust", myF.cdThrust);
    syncCd("cd-parry", myF.cdParry);
    syncCd("cd-fake", myF.cdFake);

    // === 다이나믹 카메라 (가까울수록 줌인 → 숨 막히는 긴장감!) ===
    const dist = Math.abs(f1.x - f2.x);
    const targetZoom = phase === "koSlow" ? 1.24 : Math.max(1.0, Math.min(1.18, 1.24 - dist / 950));
    const targetCamX = Math.max(ARENA_W * 0.36, Math.min(ARENA_W * 0.64, (f1.x + f2.x) / 2));
    camZoom += (targetZoom - camZoom) * Math.min(1, rawDt * 7);
    camX += (targetCamX - camX) * Math.min(1, rawDt * 8);

    // === 콜로세움 2D 렌더링 ===
    const cw = canvas.width, ch = canvas.height;
    const baseSc = Math.min(cw / ARENA_W, ch / ARENA_H);
    const sc = baseSc * camZoom;

    ctx.clearRect(0, 0, cw, ch);
    ctx.save();
    ctx.translate(cw / 2, ch * 0.56);
    if (shakeMag > 0.2) ctx.translate((Math.random() - 0.5) * shakeMag * 2, (Math.random() - 0.5) * shakeMag * 1.4);
    ctx.scale(sc, sc);
    ctx.translate(-camX, -ARENA_H * 0.56);

    // 콜로세움 석양/혈월 하늘
    const sky = ctx.createLinearGradient(0, -40, 0, FLOOR_Y);
    sky.addColorStop(0, mode === "real" ? "#1c040b" : "#0b1120");
    sky.addColorStop(0.6, mode === "real" ? "#581122" : "#1e293b");
    sky.addColorStop(1, mode === "real" ? "#7c2d12" : "#451a03");
    ctx.fillStyle = sky;
    ctx.fillRect(-120, -60, ARENA_W + 240, ARENA_H + 140);

    // 거대한 달 / 태양 실루엣
    ctx.save();
    ctx.fillStyle = mode === "real" ? "rgba(239, 68, 68, 0.22)" : "rgba(251, 191, 36, 0.16)";
    ctx.beginPath(); ctx.arc(ARENA_W / 2, 115, 76, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 콜로세움 아치 기둥 & 관중석 실루엣
    ctx.fillStyle = "rgba(9, 13, 24, 0.72)";
    ctx.fillRect(-120, 126, ARENA_W + 240, 122);
    for (let i = -1; i < 9; i++) {
      const ax = 34 + i * 68;
      ctx.fillStyle = mode === "real" ? "#6b121c" : "#273449";
      ctx.beginPath();
      ctx.arc(ax, 176, 22, Math.PI, 0);
      ctx.lineTo(ax + 22, 248); ctx.lineTo(ax - 22, 248);
      ctx.closePath(); ctx.fill();
    }
    // 흔들리는 횃불
    [68, ARENA_W - 68].forEach((tx) => {
      const fl = 9 + Math.sin(sec * 20 + tx) * 3;
      const g = ctx.createRadialGradient(tx, 146, 2, tx, 146, 36);
      g.addColorStop(0, "rgba(251, 146, 60, 0.5)");
      g.addColorStop(1, "rgba(251, 146, 60, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(tx, 146, 36, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f97316";
      ctx.beginPath(); ctx.arc(tx, 146, fl, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath(); ctx.arc(tx, 146, fl * 0.45, 0, Math.PI * 2); ctx.fill();
    });

    // 모래 바닥 + 경기장 경계선
    const sand = ctx.createLinearGradient(0, FLOOR_Y, 0, ARENA_H + 80);
    sand.addColorStop(0, "#92400e");
    sand.addColorStop(0.4, "#57280a");
    sand.addColorStop(1, "#1c0f06");
    ctx.fillStyle = sand;
    ctx.fillRect(-120, FLOOR_Y, ARENA_W + 240, 140);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-120, FLOOR_Y); ctx.lineTo(ARENA_W + 120, FLOOR_Y); ctx.stroke();

    ctx.strokeStyle = "rgba(255,255,255,0.24)";
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(ARENA_W / 2, FLOOR_Y); ctx.lineTo(ARENA_W / 2, ARENA_H + 40); ctx.stroke();
    ctx.setLineDash([]);

    // 모래 먼지
    for (let i = dusts.length - 1; i >= 0; i--) {
      const d = dusts[i];
      d.t -= rawDt; d.x += d.vx * rawDt; d.y += d.vy * rawDt; d.r += rawDt * 12;
      if (d.t <= 0) { dusts.splice(i, 1); continue; }
      ctx.fillStyle = `rgba(217, 169, 110, ${Math.min(0.45, d.t)})`;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
    }

    // 런지 잔상 먼저 렌더
    f1.afterimages.forEach((g) => drawFighter2D(ctx, g, sec, g.alpha));
    f2.afterimages.forEach((g) => drawFighter2D(ctx, g, sec, g.alpha));

    // 두 검사 렌더링
    drawFighter2D(ctx, f1, sec, 1);
    drawFighter2D(ctx, f2, sec, 1);

    // 충격파 링
    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.t -= rawDt;
      if (rg.t <= 0) { rings.splice(i, 1); continue; }
      const p = 1 - rg.t / 0.28;
      ctx.save();
      ctx.strokeStyle = rg.col;
      ctx.lineWidth = Math.max(1, 5 * (1 - p));
      ctx.globalAlpha = 1 - p;
      ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r + (rg.maxR - rg.r) * p, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // KO 일도양단 참격선
    if (koSlash) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, koSlash.t * 2);
      ctx.strokeStyle = koSlash.col;
      ctx.lineWidth = 14;
      ctx.shadowColor = "#fff"; ctx.shadowBlur = 20;
      ctx.beginPath(); ctx.moveTo(koSlash.x - 160, koSlash.y + 85); ctx.lineTo(koSlash.x + 160, koSlash.y - 85); ctx.stroke();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(koSlash.x - 160, koSlash.y + 85); ctx.lineTo(koSlash.x + 160, koSlash.y - 85); ctx.stroke();
      ctx.restore();
    }

    // 스파크 파티클 (속도선 형태)
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.t -= rawDt; s.x += s.vx * rawDt; s.y += s.vy * rawDt; s.vy += 480 * rawDt;
      if (s.t <= 0) { sparks.splice(i, 1); continue; }
      ctx.save();
      ctx.strokeStyle = s.col;
      ctx.lineWidth = s.sz;
      ctx.lineCap = "round";
      ctx.globalAlpha = Math.min(1, s.t * 2.6);
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03); ctx.stroke();
      ctx.restore();
    }

    // 데미지/상태 팝업
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i];
      p.t -= rawDt; p.y -= 42 * rawDt;
      if (p.t <= 0) { popups.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.t * 2.2);
      ctx.font = p.big ? "900 20px sans-serif" : "900 15px sans-serif";
      ctx.textAlign = "center";
      ctx.strokeStyle = "#000"; ctx.lineWidth = 4;
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.col;
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }

    ctx.restore(); // 월드 좌표 끝

    // 스크린 효과: 10초 이하 붉은 심장박동 비네팅
    if (phase === "fight" && timeLeft <= 10 && !matchEnded) {
      const pulse = 0.22 + Math.abs(Math.sin(sec * 6.5)) * 0.25;
      const vg = ctx.createRadialGradient(cw / 2, ch / 2, cw * 0.22, cw / 2, ch / 2, cw * 0.65);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, `rgba(220, 38, 38, ${pulse})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, cw, ch);
    }

    // 스크린 플래시 (패링/치명타/KO)
    if (flashT > 0) {
      ctx.fillStyle = flashCol;
      ctx.globalAlpha = Math.min(0.45, flashT * 3);
      ctx.fillRect(0, 0, cw, ch);
      ctx.globalAlpha = 1;
    }

    // K.O.! 대형 스탬프
    if (koBannerT > 0) {
      ctx.save();
      ctx.font = `900 italic ${Math.round(cw * 0.16)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.strokeStyle = "#000"; ctx.lineWidth = 10;
      ctx.strokeText("K.O.!", cw / 2, ch * 0.42);
      ctx.fillStyle = "#fde047";
      ctx.fillText("K.O.!", cw / 2, ch * 0.42);
      ctx.restore();
    }
  };
  matchRaf = requestAnimationFrame(loop);
}
