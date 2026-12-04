import { db } from "./firebase-config.js";
import { collection, addDoc, getDocs, onSnapshot, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { USER_COLLECTION, loginOrRegister, saveUserData } from "./auth-rank.js";
import { MAX_SWORD_LV, AVATAR_CHANGE_COST, rollNewSword, getSwordInfo, getSwordTier, rollSwordEnhance } from "./sword-data.js";
import { renderSwordStage, flashSwordStage } from "./sword-art.js";
import { SPECIES_LIST, COLOR_PALETTE, HAT_LIST, DEFAULT_AVATAR, createStageViewer } from "./avatar-3d.js";
import { initKoreaMap } from "./korea-map.js";
import { enterWestSea } from "./sea-controller.js";

const $ = (id) => document.getElementById(id);
const viewer = createStageViewer();

let isGuest = false, isFirstAvatar = false, socialStarted = false, tickerTimer = null, rankTab = "max";
let user = { nickname: "용사", gold: 1500, rodLevel: 1, swordLevel: 0, maxSword: 0, sword: null, avatar: null };
let draftAvatar = { ...DEFAULT_AVATAR };

const actx = new (window.AudioContext || window.webkitAudioContext)();
function beep(freq, dur, type = "triangle") {
  try {
    if (actx.state === "suspended") actx.resume();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.13, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
    o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + dur);
  } catch (_) {}
}

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $(id).classList.add("active");
  if (id === "screen-avatar") viewer.mountTo($("avatar-stage"));
}

async function saveUser() {
  if (isGuest) return;
  try { await saveUserData(user); } catch (_) {}
}

// 1. 로그인
$("inp-nick").value = localStorage.getItem("tuturu_nick_v2") || "";
$("btn-login").onclick = async () => {
  $("login-err").textContent = "";
  try {
    const res = await loginOrRegister($("inp-nick").value, $("inp-pw").value);
    isGuest = false;
    user = { swordLevel: 0, maxSword: 0, rodLevel: 1, sword: null, ...res.user };
    if (!user.sword) user.sword = rollNewSword();
    localStorage.setItem("tuturu_nick_v2", user.nickname);
    onLoggedIn();
  } catch (e) { $("login-err").textContent = e.message; }
};
$("btn-guest").onclick = () => {
  isGuest = true;
  user = { nickname: "용사" + Math.floor(10 + Math.random() * 89), gold: 5000, rodLevel: 1, swordLevel: 0, maxSword: 0, sword: rollNewSword(), avatar: null };
  onLoggedIn();
};

function onLoggedIn() {
  startHomeSocial();
  if (!user.avatar) { draftAvatar = { ...DEFAULT_AVATAR }; openAvatarEditor(true); }
  else openHome();
}

// 2. 아바타 설정 (최초 무료 / 재변경 50,000 G)
function buildAvatarUI() {
  $("species-grid").innerHTML = SPECIES_LIST.map((s) => `<button class="sp-btn" data-id="${s.id}"><span>${s.emoji}</span>${s.name}</button>`).join("");
  $("color-row").innerHTML = COLOR_PALETTE.map((c) => `<button class="col-dot" data-col="${c}" style="background:${c}"></button>`).join("");
  $("hat-row").innerHTML = HAT_LIST.map((h) => `<button class="hat-chip" data-hat="${h.id}">${h.emoji} ${h.name}</button>`).join("");

  $("species-grid").onclick = (e) => {
    const b = e.target.closest(".sp-btn"); if (!b) return;
    const sp = SPECIES_LIST.find((s) => s.id === b.dataset.id);
    draftAvatar.species = sp.id; draftAvatar.color = sp.def; syncAvatarUI();
  };
  $("color-row").onclick = (e) => { const b = e.target.closest(".col-dot"); if (b) { draftAvatar.color = b.dataset.col; syncAvatarUI(); } };
  $("hat-row").onclick = (e) => { const b = e.target.closest(".hat-chip"); if (b) { draftAvatar.hat = b.dataset.hat; syncAvatarUI(); } };
}

function syncAvatarUI() {
  document.querySelectorAll(".sp-btn").forEach((b) => b.classList.toggle("on", b.dataset.id === draftAvatar.species));
  document.querySelectorAll(".col-dot").forEach((b) => b.classList.toggle("on", b.dataset.col === draftAvatar.color));
  document.querySelectorAll(".hat-chip").forEach((b) => b.classList.toggle("on", b.dataset.hat === draftAvatar.hat));
  viewer.setAvatar(draftAvatar, user.swordLevel || 0);
}

function openAvatarEditor(isFirst) {
  isFirstAvatar = isFirst;
  $("avatar-err").textContent = "";
  $("avatar-gold").textContent = `${user.gold.toLocaleString()} G`;
  $("btn-cancel-avatar").classList.toggle("hidden", isFirst);
  $("btn-save-avatar").textContent = isFirst ? "이 아바타로 시작하기 (최초 무료)" : `아바타 변경하기 (${AVATAR_CHANGE_COST.toLocaleString()} G)`;
  showScreen("screen-avatar"); syncAvatarUI();
}

$("btn-save-avatar").onclick = async () => {
  if (!isFirstAvatar) {
    if (user.gold < AVATAR_CHANGE_COST) { beep(180, 0.15, "sawtooth"); $("avatar-err").textContent = `골드 부족! (${AVATAR_CHANGE_COST.toLocaleString()}G 필요)`; return; }
    if (!confirm(`${AVATAR_CHANGE_COST.toLocaleString()}G를 사용해 아바타를 변경할까요?`)) return;
    user.gold -= AVATAR_CHANGE_COST;
  }
  user.avatar = { ...draftAvatar }; await saveUser(); openHome();
};
$("btn-cancel-avatar").onclick = () => openHome();

// 3. 검 키우기 홈
function openHome() {
  if (!user.sword) user.sword = rollNewSword();
  showScreen("screen-home");
  renderSwordStage($("sword-stage"), user.swordLevel || 0, user.sword);
  refreshHomeUI();
}

function setLog(msg, cls = "") { const el = $("enhance-log"); el.className = `log-bar ${cls}`; el.textContent = msg; }

function refreshHomeUI() {
  const sw = getSwordInfo(user.swordLevel, user.sword);
  $("home-nick").textContent = user.nickname;
  $("home-gold").textContent = `${user.gold.toLocaleString()} G`;
  $("map-gold").textContent = `${user.gold.toLocaleString()} G`;
  $("sword-badge").textContent = `+${sw.lv} ${sw.fullName}`;
  $("sword-sub").textContent = `${sw.familyName} 계열 · ${sw.elEmoji} ${sw.elName} (${sw.elDesc})`;
  $("sword-stats").textContent = sw.lv >= MAX_SWORD_LV
    ? `공격력 ${sw.atk.toLocaleString()} · 최강 +30강! (최고 +${user.maxSword})`
    : `공격력 ${sw.atk.toLocaleString()} · 성공 ${sw.ok}% · 유지 ${sw.keep}% · 파괴 ${sw.brk}%`;
  $("enh-cost").textContent = sw.lv >= MAX_SWORD_LV ? "MAX" : `${sw.cost.toLocaleString()} G`;
  $("btn-sell-sword").innerHTML = sw.lv === 0
    ? `🔄 0G 판매<small>새 검 뽑기</small>`
    : `💰 검 판매<small>${sw.sell.toLocaleString()} G</small>`;
}

function broadcastSword(type, lv, fullName) {
  addDoc(collection(db, "sword_feed"), { nickname: user.nickname, type, lv, name: fullName, createdAt: Date.now() }).catch(() => {});
}

$("btn-enhance").onclick = async () => {
  const sw = getSwordInfo(user.swordLevel, user.sword);
  if (sw.lv >= MAX_SWORD_LV) return setLog("👑 이미 우주 최강 +30강 신검입니다!", "ok");
  if (user.gold < sw.cost) { beep(180, 0.15, "sawtooth"); return setLog(`💸 골드 부족! (${sw.cost.toLocaleString()}G 필요) → 낚시터로!`, "fail"); }
  user.gold -= sw.cost;
  const prevLv = user.swordLevel, prevFull = sw.fullName;
  const res = rollSwordEnhance(prevLv, user.sword);
  user.swordLevel = res.nextLv;

  if (res.result === "success") {
    const next = getSwordInfo(user.swordLevel, user.sword);
    user.maxSword = Math.max(user.maxSword || 0, user.swordLevel);
    beep(523, 0.11); setTimeout(() => beep(user.swordLevel >= 20 ? 1046 : 784, 0.22), 85);
    flashSwordStage($("sword-stage"), "ok");
    setLog(`✨ +${next.lv}강 성공! [${next.visualTag}]`, "ok");
    broadcastSword("ok", next.lv, next.fullName);
  } else if (res.result === "break") {
    user.gold += res.bonus;
    user.sword = rollNewSword();
    const fresh = getSwordInfo(0, user.sword);
    beep(135, 0.38, "sawtooth"); flashSwordStage($("sword-stage"), "fail");
    setLog(`💥 [+${prevLv} ${prevFull}] 파괴 (+${res.bonus.toLocaleString()}G) → 새 0강: ${fresh.fullName}`, "fail");
    if (prevLv >= 12) broadcastSword("break", prevLv, prevFull);
  } else {
    beep(250, 0.12, "sine");
    setLog(`😅 강화 실패... 다행히 +${user.swordLevel}강 유지!`);
  }
  renderSwordStage($("sword-stage"), user.swordLevel, user.sword);
  refreshHomeUI(); await saveUser();
};

$("btn-sell-sword").onclick = async () => {
  const sw = getSwordInfo(user.swordLevel, user.sword);
  if (sw.lv > 0 && !confirm(`[+${sw.lv} ${sw.fullName}]을(를) ${sw.sell.toLocaleString()}G에 판매하고 새 0강 무기를 뽑을까요?`)) return;
  user.gold += sw.sell; user.swordLevel = 0; user.sword = rollNewSword();
  const fresh = getSwordInfo(0, user.sword);
  beep(sw.lv === 0 ? 440 : 660, 0.14);
  setLog(sw.lv === 0 ? `🎲 0G 처분! 새 무기 [${fresh.fullName}] (${fresh.elDesc})` : `💰 +${sw.sell.toLocaleString()}G 판매! 새 무기 [${fresh.fullName}]`, fresh.element === "sun" ? "ok" : "");
  renderSwordStage($("sword-stage"), 0, user.sword);
  refreshHomeUI(); await saveUser();
};

// 4. 🏆 검 강화 유저 랭킹 모달
async function loadRanking() {
  const box = $("rank-list");
  box.innerHTML = `<div style="text-align:center;padding:18px;color:#94a3b8;">랭킹 불러오는 중...</div>`;
  try {
    const snap = await getDocs(collection(db, USER_COLLECTION));
    const list = [];
    snap.forEach((d) => list.push({ nickname: d.id, ...d.data() }));
    const key = rankTab === "max" ? "maxSword" : "swordLevel";
    list.sort((a, b) => (b[key] || 0) - (a[key] || 0) || (b.gold || 0) - (a.gold || 0));
    const top = list.slice(0, 30);
    if (!top.length) { box.innerHTML = `<div style="text-align:center;padding:18px;color:#94a3b8;">아직 등록된 용사가 없습니다.</div>`; return; }
    box.innerHTML = top.map((u, idx) => {
      const sp = SPECIES_LIST.find((s) => s.id === (u.avatar && u.avatar.species));
      const sw = getSwordInfo(u.swordLevel || 0, u.sword);
      const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}`;
      return `<div class="rank-row ${u.nickname === user.nickname ? "me" : ""}">
        <div class="rank-num">${medal}</div>
        <div class="rank-info">
          <div class="rank-name">${sp ? sp.emoji : "🧑"} ${u.nickname} <small style="color:#94a3b8">(${(u.gold || 0).toLocaleString()}G)</small></div>
          <div class="rank-sword">현재 +${sw.lv} ${sw.fullName} · 최고 +${u.maxSword || 0}</div>
        </div>
        <div class="rank-lv">+${u[key] || 0}</div>
      </div>`;
    }).join("");
  } catch (e) {
    box.innerHTML = `<div style="text-align:center;padding:18px;color:#fb7185;">랭킹 로드 실패</div>`;
  }
}

$("btn-open-rank").onclick = () => { $("rank-modal").classList.remove("hidden"); loadRanking(); };
$("btn-close-rank").onclick = () => $("rank-modal").classList.add("hidden");
$("tab-rank-max").onclick = () => { rankTab = "max"; $("tab-rank-max").classList.add("on"); $("tab-rank-cur").classList.remove("on"); loadRanking(); };
$("tab-rank-cur").onclick = () => { rankTab = "cur"; $("tab-rank-cur").classList.add("on"); $("tab-rank-max").classList.remove("on"); loadRanking(); };

// 5. 강화 전광판 + 홈/낚시터 공용 실시간 채팅
function showSwordTicker(item) {
  const el = $("sword-ticker"); clearTimeout(tickerTimer);
  if (item.type === "break") {
    el.className = "sword-ticker brk"; el.textContent = `💥 [${item.nickname}] +${item.lv} ${item.name} 파괴!`;
    tickerTimer = setTimeout(() => { el.className = "sword-ticker"; }, 4500); return;
  }
  const tier = getSwordTier(item.lv);
  const icon = item.lv >= 25 ? "🌌" : item.lv >= 20 ? "🔥" : item.lv >= 15 ? "👑" : "⚒️";
  el.className = `sword-ticker ${tier.code}`; el.textContent = `${icon} [${item.nickname}] +${item.lv} ${item.name} 강화 성공!`;
  tickerTimer = setTimeout(() => { el.className = "sword-ticker"; el.textContent = "📢 누군가 전설의 검을 띄우면 여기에 표시됩니다"; }, tier.ms);
}

function startHomeSocial() {
  if (socialStarted) return; socialStarted = true;
  let lastFeedId = null;
  onSnapshot(query(collection(db, "sword_feed"), orderBy("createdAt", "desc"), limit(1)), (snap) => {
    snap.forEach((d) => {
      if (d.id === lastFeedId) return; lastFeedId = d.id;
      const it = d.data();
      if (Date.now() - (it.createdAt || 0) < 15000) showSwordTicker(it);
    });
  });
  onSnapshot(query(collection(db, "west_sea_chat"), orderBy("createdAt", "desc"), limit(18)), (snap) => {
    const rows = []; snap.forEach((d) => rows.push(d.data())); rows.reverse();
    const box = $("home-chat-log");
    box.innerHTML = rows.map((m) => `<div class="chat-line"><b>${m.nickname}</b>${String(m.text || "").replace(/</g, "&lt;")}</div>`).join("");
    box.scrollTop = box.scrollHeight;
  });
  const sendChat = () => {
    const t = $("home-chat-inp").value.trim(); if (!t) return;
    $("home-chat-inp").value = "";
    addDoc(collection(db, "west_sea_chat"), { nickname: user.nickname, text: t.slice(0, 45), createdAt: Date.now() }).catch(() => {});
  };
  $("btn-home-chat").onclick = sendChat;
  $("home-chat-inp").onkeydown = (e) => { if (e.key === "Enter") sendChat(); };
}

$("btn-open-avatar").onclick = () => { draftAvatar = { ...(user.avatar || DEFAULT_AVATAR) }; openAvatarEditor(false); };
$("btn-open-map").onclick = () => { refreshHomeUI(); showScreen("screen-map"); };
$("btn-map-back").onclick = () => openHome();

// 초기화 & 2단계 3D 서해안 방파제 연결
buildAvatarUI();
initKoreaMap(() => {
  showScreen("screen-sea");
  enterWestSea(user, isGuest, () => openHome());
});
