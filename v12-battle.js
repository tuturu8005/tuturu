// v1.2 콜로세움 2D 사이드뷰 실시간 펜싱 엔진 (AI 1:1 유령전 & 실시간 1:1 진검승부/친선전)
import { db, rtdb } from "./firebase-config.js";
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { ref, set, update, remove, onValue, onDisconnect, get } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { USER_COLLECTION, saveUserData } from "./auth-rank.js";
import { getSwordInfo, rollNewSword } from "./sword-data.js";
import { DEFAULT_AVATAR } from "./avatar-3d.js";
import { drawFighter2D, getWeaponCombatTrait } from "./v12-weapon-2d.js";
import { safeKey, formatPresence, setMyActivity, getInboxInvites, openSendInviteModal, acceptDuelInvite, rejectDuelInvite } from "./v12-social.js";
import { sendGlobalChat } from "./global-social.js";
import { showAlert } from "./patch-notes.js";

const AI_DAILY_LIMIT = 12;
const MATCH_DURATION = 30;
const ARENA_W = 540;
const ARENA_H = 300;
const FLOOR_Y = 248;
const GRAVITY = 1580;

// 상대 검 강화별 AI 승리 상금 (1강 1G ~ 17강 125만G ~ 30강)
const AI_REWARD_TABLE = [
  0, 1, 12, 35, 75, 160, 380, 850, 1800, 3600, 7200,
  14000, 28000, 52000, 95000, 220000, 540000, 1250000, 2800000, 6000000, 15000000,
  35000000, 80000000, 180000000, 400000000, 900000000, 2000000000, 4500000000, 10000000000, 25000000000, 50000000000
];

// DB 유저 수가 적을 때 매칭 보조용 공식 콜로세움 유령 NPC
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
let lobbyTab = "ai"; // ai | pvp | inbox
let cachedUsers = [];

// 실시간 전투 루프 상태
let inMatch = false;
let matchRaf = 0;
let matchMode = "ai"; // ai | friendly | real
let matchId = null;
let isHost = true;
let roomUnsubs = [];
let myRoomRef = null;
let lastSyncAt = 0;
let pingMs = 0;

// Web Audio 검격 효과음
let sfxCtx = null;
function playDuelSfx(type) {
  try {
    if (!sfxCtx) sfxCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (sfxCtx.state === "suspended") sfxCtx.resume();
    const t = sfxCtx.currentTime;
    const o = sfxCtx.createOscillator(), g = sfxCtx.createGain();
    if (type === "thrust") {
      o.type = "sawtooth"; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.11);
      g.gain.setValueAtTime(0.11, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    } else if (type === "parry") {
      o.type = "triangle"; o.frequency.setValueAtTime(1250, t); o.frequency.exponentialRampToValueAtTime(1850, t + 0.14);
      g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    } else if (type === "hit") {
      o.type = "square"; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(65, t + 0.15);
      g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    } else if (type === "fake") {
      o.type = "sine"; o.frequency.setValueAtTime(360, t); o.frequency.exponentialRampToValueAtTime(280, t + 0.08);
      g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    } else {
      o.type = "sine"; o.frequency.setValueAtTime(660, t); o.frequency.exponentialRampToValueAtTime(990, t + 0.22);
      g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    }
    o.connect(g); g.connect(sfxCtx.destination); o.start(t); o.stop(t + 0.26);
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

// 재접속 시 미결 진검승부 이탈 페널티 자동 집행 (강제종료 꼼수 100% 차단)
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
        await showAlert(
          "💀 진검승부 이탈 패배 처리",
          `지난 [${pen.opponent}]님과의 진검승부 도중 이탈이 감지되어\n서약서에 따라 검(+${oldLv}강)이 0강으로 초기화되었습니다.`
        );
        return true;
      }
    } else {
      user.activeRealDuel = null;
      await saveUserData(user).catch(() => {});
    }
  } catch (_) {}
  return false;
}

// === 동시 입력 멀티터치 컨트롤러 (이동·점프 중 찌르기/패링/페이크 100% 동시 입력 보장) ===
const inputState = {
  left: false,
  right: false,
  jumpQueued: false,
  thrustQueued: false,
  parryQueued: false,
  fakeQueued: false
};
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
        <button id="v12-bat-back" class="v12-pill">← 홈으로</button>
        <h3>⚔️ 콜로세움 펜싱장</h3>
        <span id="v12-bat-gold" class="v12-pill gold">0 G</span>
      </div>
      <div class="v12-tabs">
        <button id="v12-btab-ai" class="v12-tab on">🤖 AI 유령전</button>
        <button id="v12-btab-pvp" class="v12-tab">🔥 실시간 1:1</button>
        <button id="v12-btab-inbox" class="v12-tab">✉️ 도전장 <span id="v12-inbox-cnt"></span></button>
      </div>
      <div id="v12-bat-body" class="v12-scroll"></div>
    </div>

    <div id="v12-arena-wrap" class="hidden">
      <div class="v12-fight-hud">
        <div class="v12-hp-side left">
          <div id="v12-p1-name" class="v12-hp-name">나</div>
          <div class="v12-hp-bar-bg"><div id="v12-p1-hp" class="v12-hp-fill"></div></div>
          <div id="v12-p1-sub" class="v12-hp-sub">+0</div>
        </div>
        <div class="v12-timer-box">
          <div id="v12-timer-num" class="v12-timer-num">30</div>
          <div id="v12-timer-tag" class="v12-timer-tag">AI전</div>
        </div>
        <div class="v12-hp-side right">
          <div id="v12-p2-name" class="v12-hp-name">상대</div>
          <div class="v12-hp-bar-bg"><div id="v12-p2-hp" class="v12-hp-fill"></div></div>
          <div id="v12-p2-sub" class="v12-hp-sub">+0</div>
        </div>
      </div>

      <canvas id="v12-battle-canvas"></canvas>

      <div class="v12-controls">
        <div class="v12-ctrl-left">
          <button id="btn-f-jump" class="v12-pad-btn jump">⬆️ 점프 <small>공중 액션 가능</small></button>
          <button id="btn-f-left" class="v12-pad-btn">◀ 뒤로</button>
          <button id="btn-f-right" class="v12-pad-btn">앞으로 ▶</button>
        </div>
        <div class="v12-ctrl-right">
          <button id="btn-f-thrust" class="v12-pad-btn thrust">
            ⚔️ 찌르기
            <span id="cd-thrust" class="v12-cd-mask hidden"></span>
          </button>
          <button id="btn-f-parry" class="v12-pad-btn parry">
            🛡️ 패링<small>성공시 스턴</small>
            <span id="cd-parry" class="v12-cd-mask hidden"></span>
          </button>
          <button id="btn-f-fake" class="v12-pad-btn fake">
            🎭 페이크<small>패링 낚시</small>
            <span id="cd-fake" class="v12-cd-mask hidden"></span>
          </button>
        </div>
      </div>
    </div>

    <div id="v12-bat-result" class="v12-modal-bg hidden">
      <div class="v12-modal-box" style="text-align:center;">
        <div id="v12-res-ico" style="font-size:48px;margin-bottom:6px;">🏆</div>
        <h3 id="v12-res-title" style="margin:0 0 6px;font-size:20px;">승리!</h3>
        <div id="v12-res-desc" style="font-size:13px;color:#cbd5e1;line-height:1.55;margin-bottom:14px;"></div>
        <button id="v12-res-ok" class="v12-btn-big red">콜로세움으로 돌아가기</button>
      </div>
    </div>
  `;
  document.body.appendChild(el);

  document.getElementById("v12-bat-back").onclick = () => closeBattleHub();
  document.getElementById("v12-btab-ai").onclick = () => { lobbyTab = "ai"; renderLobby(); };
  document.getElementById("v12-btab-pvp").onclick = () => { lobbyTab = "pvp"; loadAllUsers().then(renderLobby); };
  document.getElementById("v12-btab-inbox").onclick = () => { lobbyTab = "inbox"; renderLobby(); };

  // 멀티터치 hold 버튼 바인딩 (좌/우 이동은 독립 pointerId Set으로 추적 -> 액션 버튼과 완벽 동시 입력!)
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

  // 즉시 발동 액션 버튼 (점프·찌르기·패링·페이크 — 이동 버튼 누른 채로도 100% 즉시 발동!)
  const bindTap = (id, queueKey) => {
    const btn = document.getElementById(id);
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      btn.classList.add("active");
      inputState[queueKey] = true;
      setTimeout(() => btn.classList.remove("active"), 110);
    }, { passive: false });
  };
  bindTap("btn-f-jump", "jumpQueued");
  bindTap("btn-f-thrust", "thrustQueued");
  bindTap("btn-f-parry", "parryQueued");
  bindTap("btn-f-fake", "fakeQueued");

  // 키보드 지원 (이동 중 동시 액션 포함)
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

function renderLobby() {
  if (!curUser) return;
  const sw = getSwordInfo(curUser.swordLevel || 0, curUser.sword);
  const trait = getWeaponCombatTrait(sw.family);
  const bs = curUser.battleStats || { wins: 0, losses: 0, streak: 0, rating: 1000, realWins: 0, realLosses: 0 };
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
      <div class="v12-card hot">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <b style="font-size:14px;">⚔️ 내 출전 무기</b>
          <span class="v12-pill gold">레이팅 ${bs.rating} · ${bs.wins}승 ${bs.losses}패</span>
        </div>
        <div style="font-size:15px;font-weight:900;color:${sw.col};">+${sw.lv} ${esc(sw.fullName)}</div>
        <div style="font-size:11px;color:#cbd5e1;margin-top:3px;">무기 특성: ${trait.desc} · 속성: ${sw.elEmoji} ${sw.elDesc}</div>
        ${sw.lv < 1 ? `<div style="margin-top:8px;padding:8px;border-radius:8px;background:rgba(239,68,68,0.22);font-size:12px;color:#fecaca;font-weight:800;">⚠️ 0강 무기는 참가 불가! 홈에서 +1강 이상 강화 후 도전하세요.</div>` : ""}
      </div>

      <div class="v12-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <b style="font-size:14px;">🤖 AI 1:1 유령 자동매칭</b>
          <span class="v12-pill ${left > 0 ? "blue" : "red"}">오늘 남은 횟수 ${left}/${AI_DAILY_LIMIT}</span>
        </div>
        <div style="font-size:12px;color:#94a3b8;line-height:1.5;margin-bottom:10px;">
          • 실제 유저들의 아바타·현재 검과 실시간 2D 펜싱 단판(30초)!<br>
          • 1강 친구부터 고강화 괴수까지 랜덤 매칭 — <b>상대 강화가 높을수록 상금 기하급수 폭증</b> (1강 1G ~ 15강 22만G ~ 17강 125만G)<br>
          • 1~2강 차이는 페이크·패링 컨트롤로 역전 가능, 3강 이상 차이는 극악!
        </div>
        <button id="v12-btn-start-ai" class="v12-btn-big red" ${sw.lv < 1 || left <= 0 ? "disabled" : ""}>
          ${sw.lv < 1 ? "0강 참가 불가" : left <= 0 ? "오늘 AI 도전 횟수 소진 (내일 리셋)" : "⚔️ AI 자동매칭 시작!"}
        </button>
      </div>

      <div class="v12-card">
        <b style="font-size:13px;">📖 펜싱 심리전 조작 가이드</b>
        <div style="font-size:11px;color:#94a3b8;line-height:1.6;margin-top:6px;">
          • <b>이동/점프 + 동시 액션:</b> 앞뒤 스텝·점프 체공 중에도 찌르기·패링·페이크 동시 입력 가능!<br>
          • <b>⚔️ 찌르기:</b> 빠른 직선 일격 (쿨타임 존재)<br>
          • <b>🛡️ 패링:</b> 적 찌르기 막아내면 <b>상대 1.15초 스턴</b> → 직접 찌르기 확정 크리티컬! 단, 헛패링 시 무방비 후딜!<br>
          • <b>🎭 페이크:</b> 찌르는 척 움찔해서 상대의 헛패링을 유도하는 심리전 기술!
        </div>
      </div>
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
      <div class="v12-card hot">
        <b style="font-size:13px;color:#fda4af;">🩸 실시간 1:1 진검승부 규칙</b>
        <div style="font-size:11px;color:#e2e8f0;line-height:1.5;margin-top:4px;">
          • <b>진검승부:</b> 패배/이탈 시 검 <b>0강 초기화</b> · 승자는 패자 검 판매가의 <b style="color:#fde047;">1.5배 골드</b> 획득! (양측 서약서 체크 필수)<br>
          • <b>친선전:</b> 검 손실/골드 변동 없는 순수 자존심 대결.<br>
          • 신청 걸어두고 나와서 낚시/강화 가능 · 오프라인 상대에게도 도발 편지 발송 가능!
        </div>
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
                  <span style="font-size:11px;color:#fde047;">+${uSw.lv} ${uSw.elEmoji}${uSw.familyName}</span>
                </div>
                <div class="v12-user-sub">${esc(pres.text)} · 진검보상 ${Math.round(uSw.sell * 1.5).toLocaleString()}G</div>
              </div>
              <div class="v12-row-btns">
                <button class="v12-mini-btn real" data-act="real" data-nick="${esc(u.nick)}" ${canDuel ? "" : "disabled style='opacity:0.4'"}>🔥진검</button>
                <button class="v12-mini-btn friendly" data-act="friendly" data-nick="${esc(u.nick)}" ${canDuel ? "" : "disabled style='opacity:0.4'"}>🤝친선</button>
              </div>
            </div>
          `;
        }).join("") : `<div style="text-align:center;color:#94a3b8;padding:30px 0;">아직 다른 유저가 없습니다.</div>`}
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

  // inbox 탭
  body.innerHTML = invites.length
    ? invites.map((inv) => {
        const isReal = inv.mode === "real";
        const pres = formatPresence(inv.fromNick);
        return `
          <div class="v12-card ${isReal ? "hot" : "sky"}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
              <b style="font-size:13px;">${isReal ? "🔥 진검승부" : "🤝 친선전"} · ${esc(inv.fromNick)} (+${inv.fromLv})</b>
              <span style="font-size:11px;color:${pres.online ? "#4ade80" : "#94a3b8"};">${pres.online ? "🟢 접속중" : "⚫ 오프라인"}</span>
            </div>
            <div style="font-size:12px;color:#fde047;margin:6px 0;padding:8px;background:rgba(0,0,0,0.28);border-radius:8px;">"${esc(inv.taunt)}"</div>
            <div style="display:flex;gap:6px;">
              <button class="v12-mini-btn real" style="flex:1;padding:9px;" data-inv-ok="${inv.id}">수락 (서약서 열기)</button>
              <button class="v12-mini-btn cancel" style="padding:9px 12px;" data-inv-no="${inv.id}">거절</button>
            </div>
          </div>
        `;
      }).join("")
    : `<div class="v12-card" style="text-align:center;color:#94a3b8;padding:32px 12px;">도착한 도전장이 없습니다.<br><small>실시간 1:1 탭에서 친구에게 먼저 도발 편지를 보내보세요!</small></div>`;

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

// === AI 매칭 풀 선정 (저강 30% + 내 근처 ±2강 45% + 고강 25%, 0강 제외) ===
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

  // 일일 도전 횟수 차감 저장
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

// 서약서 완료 후 실시간 PvP 진입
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

// === 전투 스탯 계산 (1~2강 차이 컨트롤 가능 / 3강↑ 극악) ===
function buildFighter(info, side) {
  const sw = getSwordInfo(info.lv || 1, info.sword);
  const tr = getWeaponCombatTrait(sw.family);
  return {
    nick: info.nick,
    side, // 0: left(host), 1: right(guest)
    swordLevel: sw.lv,
    sword: info.sword || null,
    swInfo: sw,
    trait: tr,
    avatar: info.avatar || DEFAULT_AVATAR,
    x: side === 0 ? 140 : ARENA_W - 140,
    y: FLOOR_Y,
    vx: 0,
    vy: 0,
    dir: side === 0 ? 1 : -1,
    hp: 100,
    maxHp: 100,
    walk: 0,
    state: "idle", // idle | thrust | parry | parryMiss | fake
    stateT: 0,
    thrustHitDone: false,
    cdThrust: 0,
    cdParry: 0,
    cdFake: 0,
    stun: 0,
    hurt: 0,
    burnT: 0,
    poisonStacks: 0,
    poisonT: 0,
    slowT: 0
  };
}

// 1~2강 차이는 비비기 가능, 3강 이상부터 기하급수 격차
function calcHitDamagePct(att, def, isCritStun = false) {
  const diff = (att.swordLevel || 1) - (def.swordLevel || 1);
  // 기본 21% × 1.32^diff -> diff=0:21%, +1:27.7%, +2:36.6%, +3:48.3%, -1:15.9%, -2:12%, -3:9.1%
  let dmg = 21 * Math.pow(1.32, Math.max(-8, Math.min(8, diff)));
  dmg *= att.trait.dmgM;
  // 속성 공격력 보정
  const el = att.swInfo.element;
  if (el === "fire") dmg *= 1.08;
  if (el === "dark") dmg *= (Math.random() < 0.34 ? 1.48 : 1.12);
  if (el === "sun") dmg *= 1.20;
  if (isCritStun) dmg *= 1.38;
  return Math.max(2.2, Math.min(96, dmg));
}

// === 아레나 실행 본체 ===
function launchArena({ mode, matchId: mId, isHost: hostFlag, p1, p2 }) {
  stopMatchCleanup();
  inMatch = true;
  matchMode = mode;
  matchId = mId;
  isHost = hostFlag;
  setMyActivity(mode === "real" ? "🔥 진검승부 중" : mode === "friendly" ? "🤝 친선전 중" : "🤖 콜로세움 AI전");

  document.getElementById("v12-bat-lobby").classList.add("hidden");
  document.getElementById("v12-bat-result").classList.add("hidden");
  document.getElementById("v12-arena-wrap").classList.remove("hidden");

  const f1 = buildFighter(p1, 0);
  const f2 = buildFighter(p2, 1);
  const myF = isHost ? f1 : f2;
  const oppF = isHost ? f2 : f1;

  // 진검승부 입장 시 즉시 Firestore에 이탈 방지 락 저장!
  if (mode === "real" && matchId && curUser) {
    const oppSw = getSwordInfo(oppF.swordLevel, oppF.sword);
    curUser.activeRealDuel = {
      matchId,
      opponent: oppF.nick,
      mySwordLv: myF.swordLevel,
      oppSellReward: Math.round(oppSw.sell * 1.5),
      startedAt: Date.now()
    };
    saveUserData(curUser).catch(() => {});
  }

  // HUD 초기화
  document.getElementById("v12-p1-name").textContent = `${f1.nick}${isHost ? " (나)" : ""}`;
  document.getElementById("v12-p1-sub").textContent = `+${f1.swordLevel} ${f1.swInfo.elEmoji}${f1.swInfo.familyName}`;
  document.getElementById("v12-p2-name").textContent = `${f2.nick}${!isHost ? " (나)" : ""}`;
  document.getElementById("v12-p2-sub").textContent = `+${f2.swordLevel} ${f2.swInfo.elEmoji}${f2.swInfo.familyName}`;
  document.getElementById("v12-timer-tag").textContent = mode === "real" ? "🔥진검" : mode === "friendly" ? "🤝친선" : "🤖AI";

  const canvas = document.getElementById("v12-battle-canvas");
  const ctx = canvas.getContext("2d");
  const resizeCanvas = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(320, Math.floor(canvas.clientWidth * dpr));
    canvas.height = Math.max(220, Math.floor(canvas.clientHeight * dpr));
  };
  resizeCanvas();

  let timeLeft = MATCH_DURATION;
  let matchEnded = false;
  let bannerTxt = "FIGHT!";
  let bannerTimer = 1.1;
  let shakeT = 0;
  const popups = [];
  const sparks = [];
  const addPop = (x, y, text, col = "#fef08a") => popups.push({ x, y, text, col, t: 0.85 });
  const addSparks = (x, y, col, cnt = 12) => {
    for (let i = 0; i < cnt; i++) {
      const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 190;
      sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, col, t: 0.35 + Math.random() * 0.25 });
    }
  };

  // === 실시간 PvP RTDB 방 연결 ===
  let remoteTarget = { x: oppF.x, y: oppF.y, vx: 0, vy: 0, dir: oppF.dir, state: "idle", stateT: 0, hp: 100, stun: 0 };
  let lastEvSeq = 0;

  const sendRealtimeEvent = (ev) => {
    if (mode === "ai" || !matchId) return;
    const myKey = safeKey(curUser.nickname);
    update(ref(rtdb, `duel_rooms/${matchId}/events`), {
      seq: Date.now() + Math.floor(Math.random() * 1000),
      from: myKey,
      ...ev
    }).catch(() => {});
  };

  if (mode !== "ai" && matchId) {
    const myKey = safeKey(curUser.nickname);
    const oppKey = safeKey(oppF.nick);
    myRoomRef = ref(rtdb, `duel_rooms/${matchId}/players/${myKey}`);
    const oppRoomRef = ref(rtdb, `duel_rooms/${matchId}/players/${oppKey}`);
    const evRef = ref(rtdb, `duel_rooms/${matchId}/events`);
    const rootRef = ref(rtdb, `duel_rooms/${matchId}`);

    set(myRoomRef, { x: myF.x, y: myF.y, vx: 0, vy: 0, dir: myF.dir, state: "idle", hp: 100, stun: 0, disconnected: false, t: Date.now() }).catch(() => {});
    onDisconnect(myRoomRef).update({ disconnected: true, leftAt: Date.now() }).catch(() => {});

    roomUnsubs.push(onValue(oppRoomRef, (snap) => {
      const d = snap.val();
      if (!d) return;
      if (d.disconnected && !matchEnded) {
        finishMatch(myF.nick, "상대가 경기 도중 이탈하여 몰수승 처리되었습니다!");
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
        // 내가 피격됨
        myF.hp = Math.max(0, myF.hp - (ev.dmg || 0));
        myF.hurt = 0.28;
        shakeT = 0.22;
        playDuelSfx("hit");
        addPop(myF.x, myF.y - 84, ev.crit ? `CRIT -${Math.round(ev.dmg)}` : `-${Math.round(ev.dmg)}`, ev.crit ? "#facc15" : "#fb7185");
        addSparks(myF.x, myF.y - 42, "#fb7185", 14);
        if (ev.el === "fire") myF.burnT = 2.6;
        if (ev.el === "ice") myF.slowT = 2.4;
        if (ev.el === "poison") { myF.poisonStacks = Math.min(4, myF.poisonStacks + 1); myF.poisonT = 3.2; }
        if (myF.hp <= 0 && !matchEnded) {
          update(rootRef, { winner: oppF.nick, reason: "KO 승리!" }).catch(() => {});
          finishMatch(oppF.nick, "KO 패배!");
        }
      } else if (ev.type === "parried") {
        // 내 찌르기가 상대 패링에 막힘 -> 내가 스턴!
        myF.stun = 1.15;
        myF.state = "idle";
        myF.vx = -myF.dir * 240;
        shakeT = 0.2;
        playDuelSfx("parry");
        addPop(myF.x, myF.y - 90, "⚡ 패링당함! 스턴!", "#38bdf8");
        addSparks((myF.x + oppF.x) / 2, myF.y - 44, "#38bdf8", 18);
      } else if (ev.type === "ko") {
        if (!matchEnded) finishMatch(ev.winner, ev.reason || "KO 승부!");
      }
    }));

    roomUnsubs.push(onValue(rootRef, (snap) => {
      const r = snap.val();
      if (r && r.winner && !matchEnded) {
        finishMatch(r.winner, r.reason || "경기 종료");
      }
    }));
  }

  // === 액션 발동 함수 (이동/점프 상태와 완전 독립!) ===
  function tryTriggerAction(f, act) {
    if (f.stun > 0 || f.state === "parryMiss") return false;
    const isLightning = f.swInfo.element === "thunder";
    const cdMul = f.trait.cdM * (isLightning ? 0.84 : 1.0) * (f.slowT > 0 ? 1.25 : 1.0);

    if (act === "thrust" && f.cdThrust <= 0 && (f.state === "idle" || f.state === "fake")) {
      f.state = "thrust";
      f.stateT = 0;
      f.thrustHitDone = false;
      f.cdThrust = 0.72 * cdMul;
      // 찌르기 약간의 전진 런지 (공중에서도 자연스럽게 전진!)
      f.vx += f.dir * 135;
      playDuelSfx("thrust");
      return true;
    }
    if (act === "parry" && f.cdParry <= 0 && f.state === "idle") {
      f.state = "parry";
      f.stateT = 0;
      f.cdParry = 1.18 * cdMul;
      playDuelSfx("fake");
      return true;
    }
    if (act === "fake" && f.cdFake <= 0 && f.state === "idle") {
      f.state = "fake";
      f.stateT = 0;
      f.cdFake = 0.55 * cdMul;
      f.vx += f.dir * 55;
      playDuelSfx("fake");
      addPop(f.x, f.y - 82, "🎭 페이크!", "#c084fc");
      return true;
    }
    return false;
  }

  // === 고수 AI 두뇌 (동강화 기준 빡센 간격 조절 · 반응 패링 · 페이크 낚시 · 페이크에 속기도 함) ===
  const aiMem = { thinkT: 0.25, moveDir: 0, reactParryCd: 0 };
  function updateAI(dt) {
    const ai = oppF, pl = myF;
    aiMem.thinkT -= dt;
    aiMem.reactParryCd = Math.max(0, aiMem.reactParryCd - dt);
    if (ai.stun > 0 || ai.state === "parryMiss") return;

    const dist = Math.abs(pl.x - ai.x);
    const idealDist = 92 * ai.trait.reach;
    const toPlayer = pl.x >= ai.x ? 1 : -1;

    // 1) 플레이어 찌르기/페이크 감지 -> 빡센 반응 패링 (페이크에도 42% 확률로 낚여서 헛패링!)
    if (aiMem.reactParryCd <= 0 && dist < 135 * pl.trait.reach && ai.cdParry <= 0 && ai.state === "idle") {
      if (pl.state === "thrust" && pl.stateT < 0.09 && Math.random() < 0.46) {
        tryTriggerAction(ai, "parry");
        aiMem.reactParryCd = 0.7;
        return;
      }
      if (pl.state === "fake" && pl.stateT < 0.12 && Math.random() < 0.44) {
        // 유저의 페이크에 낚임! -> 헛패링 후딜 노출!
        tryTriggerAction(ai, "parry");
        aiMem.reactParryCd = 0.9;
        return;
      }
    }

    // 2) 플레이어 스턴 또는 헛패링 후딜 포착 -> 즉시 돌진 찌르기 확정타!
    if ((pl.stun > 0 || pl.state === "parryMiss") && ai.cdThrust <= 0) {
      if (dist <= 118 * ai.trait.reach) {
        tryTriggerAction(ai, "thrust");
      } else {
        aiMem.moveDir = toPlayer;
      }
      return;
    }

    // 3) 주기적 간격 재기 & 심리전
    if (aiMem.thinkT <= 0) {
      aiMem.thinkT = 0.14 + Math.random() * 0.16;
      if (dist > idealDist + 24) {
        aiMem.moveDir = toPlayer;
      } else if (dist < idealDist - 28) {
        aiMem.moveDir = Math.random() < 0.65 ? -toPlayer : 0;
      } else {
        aiMem.moveDir = Math.random() < 0.35 ? toPlayer : Math.random() < 0.5 ? -toPlayer : 0;
      }
      // 가끔 점프 스텝
      if (ai.y >= FLOOR_Y - 1 && Math.random() < 0.09) ai.vy = -480;

      // 공격/페이크 선택
      if (dist <= 118 * ai.trait.reach && ai.state === "idle") {
        const roll = Math.random();
        if (roll < 0.48 && ai.cdThrust <= 0) tryTriggerAction(ai, "thrust");
        else if (roll < 0.70 && ai.cdFake <= 0) tryTriggerAction(ai, "fake");
      }
    }

    const spd = 215 * ai.trait.spdM * (ai.slowT > 0 ? 0.68 : 1.0);
    ai.vx += (aiMem.moveDir * spd - ai.vx) * Math.min(1, dt * 12);
  }

  // === 공격 판정 처리 (찌르기 vs 패링 / 스턴 / 적중) ===
  function checkAttackCollision(att, def, isMyAttack) {
    if (att.state !== "thrust" || att.thrustHitDone) return;
    if (att.stateT < 0.06 || att.stateT > 0.22) return;

    const reach = 108 * att.trait.reach + Math.min(att.swordLevel, 30) * 0.7;
    const dx = (def.x - att.x) * att.dir;
    const dy = Math.abs(def.y - att.y);
    if (dx < -10 || dx > reach || dy > 78) return;

    att.thrustHitDone = true;

    // 상대가 패링 중인지 체크!
    const parryWin = 0.30 + def.trait.parryBonus;
    if (def.state === "parry" && def.stateT <= parryWin) {
      // 패링 성공!! -> 공격자 1.15초 스턴! 방어자는 즉시 찌르기 가능!
      att.stun = 1.15;
      att.state = "idle";
      att.vx = -att.dir * 250;
      def.state = "idle";
      def.cdThrust = Math.min(def.cdThrust, 0.05);
      shakeT = 0.22;
      playDuelSfx("parry");
      addPop(def.x, def.y - 92, "🛡️ PERFECT PARRY!", "#38bdf8");
      addPop(att.x, att.y - 78, "⚡ 경직! (확정타 기회)", "#fde047");
      addSparks((att.x + def.x) / 2, att.y - 44, "#38bdf8", 22);
      if (mode !== "ai" && !isMyAttack) {
        // 내가 패링 성공해서 상대를 스턴시킴
        sendRealtimeEvent({ type: "parried" });
      }
      return;
    }

    // 적중! (상대가 스턴이거나 헛패링 후딜 중이면 확정 크리티컬!)
    const isCrit = def.stun > 0 || def.state === "parryMiss";
    const dmg = calcHitDamagePct(att, def, isCrit);
    def.hp = Math.max(0, def.hp - dmg);
    def.hurt = 0.26;
    def.stun = 0;
    def.vx = att.dir * (isCrit ? 260 : 170);
    shakeT = isCrit ? 0.28 : 0.16;
    playDuelSfx("hit");

    // 8대 속성 특수 효과 발동
    const el = att.swInfo.element;
    if (el === "fire") def.burnT = 2.6;
    if (el === "ice") def.slowT = 2.4;
    if (el === "poison") { def.poisonStacks = Math.min(4, def.poisonStacks + 1); def.poisonT = 3.2; }
    if (el === "water") { att.hp = Math.min(100, att.hp + dmg * 0.22); addPop(att.x, att.y - 84, `+${Math.round(dmg * 0.22)}💧`, "#38bdf8"); }

    addPop(def.x, def.y - 86, isCrit ? `💥 확정타 -${Math.round(dmg)}` : `-${Math.round(dmg)}`, isCrit ? "#facc15" : "#fb7185");
    addSparks(def.x, def.y - 42, att.swInfo.glow || "#fb7185", isCrit ? 22 : 12);

    if (mode !== "ai" && isMyAttack) {
      sendRealtimeEvent({ type: "hit", dmg, crit: isCrit, el });
    }

    if (def.hp <= 0 && !matchEnded) {
      if (mode !== "ai" && isMyAttack) {
        update(ref(rtdb, `duel_rooms/${matchId}`), { winner: att.nick, reason: "KO 승리!" }).catch(() => {});
        sendRealtimeEvent({ type: "ko", winner: att.nick, reason: "KO 승리!" });
      }
      finishMatch(att.nick, "KO 승리!");
    }
  }

  function updateFighterState(f, dt) {
    f.cdThrust = Math.max(0, f.cdThrust - dt);
    f.cdParry = Math.max(0, f.cdParry - dt);
    f.cdFake = Math.max(0, f.cdFake - dt);
    f.hurt = Math.max(0, f.hurt - dt);
    f.stun = Math.max(0, f.stun - dt);
    f.slowT = Math.max(0, f.slowT - dt);

    // 화염 화상 & 맹독 도트
    if (f.burnT > 0) { f.burnT -= dt; f.hp = Math.max(1, f.hp - 2.6 * dt); }
    if (f.poisonT > 0) { f.poisonT -= dt; f.hp = Math.max(1, f.hp - (1.4 * f.poisonStacks) * dt); }

    if (f.state !== "idle") {
      f.stateT += dt;
      if (f.state === "thrust" && f.stateT >= 0.28) f.state = "idle";
      else if (f.state === "fake" && f.stateT >= 0.22) f.state = "idle";
      else if (f.state === "parry") {
        const parryWin = 0.30 + f.trait.parryBonus;
        if (f.stateT >= parryWin) {
          // 헛패링 페널티 -> 0.62초 무방비 후딜!
          f.state = "parryMiss";
          f.stateT = 0;
          addPop(f.x, f.y - 82, "💦 헛패링 빈틈!", "#94a3b8");
        }
      } else if (f.state === "parryMiss" && f.stateT >= 0.62) {
        f.state = "idle";
      }
    }

    // 물리 이동 & 점프 중력 (액션 상태와 무관하게 계속 작동!)
    f.vy += GRAVITY * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.y >= FLOOR_Y) { f.y = FLOOR_Y; f.vy = 0; }
    f.x = Math.max(44, Math.min(ARENA_W - 44, f.x));
    if (Math.abs(f.vx) > 25 && f.y >= FLOOR_Y - 1) f.walk += dt * 15;
  }

  // === 승패 정산 ===
  async function finishMatch(winnerNick, reasonTxt) {
    if (matchEnded) return;
    matchEnded = true;
    const iWon = winnerNick === curUser.nickname;
    playDuelSfx(iWon ? "win" : "hit");

    const bs = curUser.battleStats || { wins: 0, losses: 0, streak: 0, bestStreak: 0, rating: 1000, realWins: 0, realLosses: 0 };
    curUser.battleStats = bs;
    curUser.activeRealDuel = null; // 정상 종료 시 이탈 락 해제

    let title = iWon ? "🏆 콜로세움 승리!" : "💀 콜로세움 패배...";
    let desc = `${reasonTxt}<br>`;

    if (mode === "ai") {
      if (iWon) {
        const oppLv = Math.max(1, Math.min(30, oppF.swordLevel || 1));
        const prize = AI_REWARD_TABLE[oppLv] || 1;
        const upset = oppLv > myF.swordLevel;
        curUser.gold += prize;
        bs.wins++; bs.streak++; bs.bestStreak = Math.max(bs.bestStreak || 0, bs.streak);
        bs.rating = (bs.rating || 1000) + (upset ? 28 : 14);
        desc += `상대 <b>[${esc(oppF.nick)} +${oppLv}강]</b> 격파!<br>` +
          `<b style="color:#fde047;font-size:17px;">💰 +${prize.toLocaleString()} G 획득!</b>`;
        if (upset) {
          desc += `<br><b style="color:#fb7185;">🔥 하극상 잭팟 달성!! (+${myF.swordLevel}강 → +${oppLv}강 격파)</b>`;
          sendGlobalChat("", `🔥 [콜로세움 하극상] ${curUser.nickname}(+${myF.swordLevel}강)이(가) AI ${oppF.nick}(+${oppLv}강)을 꺾고 ${prize.toLocaleString()}G 잭팟!`, true);
        } else if (oppLv === 1) {
          desc += `<br><small style="color:#94a3b8;">"야 ${esc(oppF.nick)}, 1강이 뭐냐 강화 좀 해라 😂"</small>`;
        }
      } else {
        bs.losses++; bs.streak = 0;
        bs.rating = Math.max(600, (bs.rating || 1000) - 10);
        desc += `AI <b>[${esc(oppF.nick)} +${oppF.swordLevel}강]</b>에게 패배했습니다.<br><small>AI전은 검이 파괴되지 않습니다. 페이크로 패링을 낚아보세요!</small>`;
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
        title = "🚨🔥 생사결 진검승부 승리!!";
        desc += `<b>[${esc(oppF.nick)}]</b>의 +${oppSw.lv}강 검을 분쇄했습니다!<br>` +
          `<b style="color:#fde047;font-size:18px;">💰 상대 검 판매가 1.5배: +${prize.toLocaleString()} G!</b>`;
        sendGlobalChat("", `🚨⚔️ [진검승부] ${curUser.nickname}(+${mySw.lv})이(가) ${oppF.nick}(+${oppSw.lv})을 처단! 0강 리셋 & +${prize.toLocaleString()}G 획득!`, true);
      } else {
        const lostLv = curUser.swordLevel || 0;
        curUser.swordLevel = 0;
        curUser.sword = rollNewSword();
        bs.losses++; bs.realLosses = (bs.realLosses || 0) + 1; bs.streak = 0;
        bs.rating = Math.max(600, (bs.rating || 1000) - 30);
        title = "💀 진검승부 패배... 검 0강 초기화";
        desc += `<b>[${esc(oppF.nick)}]</b>에게 패배하여 <b>+${lostLv}강 검이 0강으로 초기화</b>되었습니다.<br>` +
          `<small>서약은 지켜졌습니다... 다시 낚시터로...</small>`;
      }
    } else {
      // 친선전
      if (iWon) { bs.wins++; desc += `🤝 친선전 승리! (골드/검 변동 없음)`; }
      else { bs.losses++; desc += `🤝 친선전 패배! (골드/검 변동 없음)`; }
    }

    await saveUserData(curUser).catch(() => {});
    if (onUserMutatedCb) onUserMutatedCb();

    setTimeout(() => {
      stopMatchCleanup();
      document.getElementById("v12-res-ico").textContent = iWon ? "🏆" : "💀";
      document.getElementById("v12-res-title").textContent = title;
      document.getElementById("v12-res-desc").innerHTML = desc;
      document.getElementById("v12-bat-result").classList.remove("hidden");
      document.getElementById("v12-res-ok").onclick = () => {
        document.getElementById("v12-bat-result").classList.add("hidden");
        document.getElementById("v12-arena-wrap").classList.add("hidden");
        document.getElementById("v12-bat-lobby").classList.remove("hidden");
        setMyActivity("콜로세움 로비");
        renderLobby();
      };
    }, 650);
  }

  // === 60FPS 메인 루프 ===
  let lastT = performance.now();
  const loop = (now) => {
    if (!inMatch) return;
    matchRaf = requestAnimationFrame(loop);
    const dt = Math.min(0.04, (now - lastT) / 1000);
    lastT = now;
    const sec = now / 1000;

    if (!matchEnded) {
      timeLeft = Math.max(0, timeLeft - dt);
      if (bannerTimer > 0) bannerTimer -= dt;
      if (shakeT > 0) shakeT -= dt;

      // 내 캐릭터: 이동(좌/우) & 점프와 액션(찌르기/패링/페이크) 완전 병렬 처리!
      const moveDir = (inputState.right ? 1 : 0) - (inputState.left ? 1 : 0);
      const mySpd = 235 * myF.trait.spdM * (myF.slowT > 0 ? 0.68 : 1.0);
      if (myF.stun <= 0 && myF.state !== "parryMiss") {
        // 이동 입력 즉시 반영 (찌르기/패링/페이크 중에도 관성+미세이동 허용)
        const ctrlFactor = myF.state === "idle" ? 14 : 6;
        myF.vx += (moveDir * mySpd - myF.vx) * Math.min(1, dt * ctrlFactor);
        // 점프 (바닥일 때)
        if (inputState.jumpQueued && myF.y >= FLOOR_Y - 1) {
          myF.vy = -510;
        }
        // 액션 입력 (이동/점프 중 100% 동시 처리!)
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

      // 상대방 방향 항상 서로 마주보기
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
        // 실시간 상대 보간
        const a = 1 - Math.exp(-18 * dt);
        oppF.x += ((remoteTarget.x ?? oppF.x) - oppF.x) * a;
        oppF.y += ((remoteTarget.y ?? oppF.y) - oppF.y) * a;
        oppF.stun = remoteTarget.stun || 0;
        if (oppF.state !== "idle") oppF.stateT += dt;
        // 내 찌르기만 권위 판정(지연 없는 손맛!)
        checkAttackCollision(myF, oppF, true);

        // 50ms마다 내 상태 RTDB 송신
        if (now - lastSyncAt >= 50 && myRoomRef) {
          lastSyncAt = now;
          const t0 = performance.now();
          update(myRoomRef, {
            x: +myF.x.toFixed(1),
            y: +myF.y.toFixed(1),
            vx: +myF.vx.toFixed(1),
            dir: myF.dir,
            state: myF.state,
            hp: +myF.hp.toFixed(1),
            stun: +myF.stun.toFixed(2),
            t: Date.now()
          }).then(() => { pingMs = Math.round(performance.now() - t0); }).catch(() => {});
        }
      }

      // 30초 시간 초과 -> 남은 HP 우세 승!
      if (timeLeft <= 0 && !matchEnded) {
        const w = f1.hp >= f2.hp ? f1.nick : f2.nick;
        if (mode !== "ai" && isHost) {
          update(ref(rtdb, `duel_rooms/${matchId}`), { winner: w, reason: "⏱️ 30초 판정승 (HP 우세)" }).catch(() => {});
        }
        finishMatch(w, `⏱️ 30초 시간 종료! HP 판정 (${Math.round(f1.hp)}% vs ${Math.round(f2.hp)}%)`);
      }
    }

    // HUD & 쿨타임 마스크 갱신
    document.getElementById("v12-p1-hp").style.width = `${Math.max(0, Math.min(100, f1.hp))}%`;
    document.getElementById("v12-p2-hp").style.width = `${Math.max(0, Math.min(100, f2.hp))}%`;
    document.getElementById("v12-timer-num").textContent = String(Math.ceil(timeLeft));
    if (mode !== "ai" && pingMs > 0) {
      document.getElementById("v12-timer-tag").textContent = `${pingMs}ms`;
    }

    const syncCd = (id, val) => {
      const el = document.getElementById(id);
      if (val > 0.05) { el.classList.remove("hidden"); el.textContent = val.toFixed(1); }
      else el.classList.add("hidden");
    };
    syncCd("cd-thrust", myF.cdThrust);
    syncCd("cd-parry", myF.cdParry);
    syncCd("cd-fake", myF.cdFake);

    // === 콜로세움 2D 캔버스 렌더링 ===
    const cw = canvas.width, ch = canvas.height;
    const scaleX = cw / ARENA_W, scaleY = ch / ARENA_H;
    const sc = Math.min(scaleX, scaleY);
    const ox = (cw - ARENA_W * sc) / 2, oy = (ch - ARENA_H * sc) / 2;

    ctx.clearRect(0, 0, cw, ch);
    ctx.save();
    if (shakeT > 0) ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 8);
    ctx.translate(ox, oy);
    ctx.scale(sc, sc);

    // 콜로세움 석양 배경
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    sky.addColorStop(0, mode === "real" ? "#2a0814" : "#111827");
    sky.addColorStop(0.65, mode === "real" ? "#5c1424" : "#1e293b");
    sky.addColorStop(1, "#451a03");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);

    // 콜로세움 원형 아치 기둥 실루엣
    ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
    ctx.fillRect(0, 128, ARENA_W, 120);
    for (let i = 0; i < 8; i++) {
      const ax = 34 + i * 68;
      ctx.fillStyle = mode === "real" ? "#7f1d1d" : "#334155";
      ctx.beginPath();
      ctx.arc(ax, 178, 22, Math.PI, 0);
      ctx.lineTo(ax + 22, 248);
      ctx.lineTo(ax - 22, 248);
      ctx.closePath();
      ctx.fill();
    }
    // 횃불 2개
    [68, ARENA_W - 68].forEach((tx) => {
      const fl = 8 + Math.sin(sec * 18 + tx) * 3;
      ctx.fillStyle = "#f97316";
      ctx.beginPath(); ctx.arc(tx, 148, fl, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath(); ctx.arc(tx, 148, fl * 0.45, 0, Math.PI * 2); ctx.fill();
    });

    // 콜로세움 모래 경기장 바닥
    const sand = ctx.createLinearGradient(0, FLOOR_Y, 0, ARENA_H);
    sand.addColorStop(0, "#a16207");
    sand.addColorStop(1, "#451a03");
    ctx.fillStyle = sand;
    ctx.fillRect(0, FLOOR_Y, ARENA_W, ARENA_H - FLOOR_Y);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, FLOOR_Y); ctx.lineTo(ARENA_W, FLOOR_Y); ctx.stroke();

    // 중앙 펜싱 라인
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(ARENA_W / 2, FLOOR_Y); ctx.lineTo(ARENA_W / 2, ARENA_H); ctx.stroke();
    ctx.setLineDash([]);

    // 두 검사 렌더링
    drawFighter2D(ctx, f1, sec);
    drawFighter2D(ctx, f2, sec);

    // 스파크 파티클
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.t -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 420 * dt;
      if (s.t <= 0) { sparks.splice(i, 1); continue; }
      ctx.fillStyle = s.col;
      ctx.globalAlpha = Math.min(1, s.t * 2.5);
      ctx.fillRect(s.x - 2.5, s.y - 2.5, 5, 5);
    }
    ctx.globalAlpha = 1;

    // 데미지/상태 팝업 텍스트
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i];
      p.t -= dt; p.y -= 38 * dt;
      if (p.t <= 0) { popups.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, p.t * 2);
      ctx.font = "900 15px sans-serif";
      ctx.textAlign = "center";
      ctx.strokeStyle = "#000"; ctx.lineWidth = 3;
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.col;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;

    // 시작 배너
    if (bannerTimer > 0) {
      ctx.font = "900 44px sans-serif";
      ctx.textAlign = "center";
      ctx.strokeStyle = "#000"; ctx.lineWidth = 6;
      ctx.strokeText(bannerTxt, ARENA_W / 2, 130);
      ctx.fillStyle = "#fde047";
      ctx.fillText(bannerTxt, ARENA_W / 2, 130);
    }

    ctx.restore();
  };
  matchRaf = requestAnimationFrame(loop);
}
