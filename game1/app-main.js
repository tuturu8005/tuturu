import { db } from "./firebase-config.js";
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { USER_COLLECTION, loginOrRegister, saveUserData } from "./auth-rank.js";
import { MAX_SWORD_LV, AVATAR_CHANGE_COST, rollNewSword, getSwordInfo, rollSwordEnhance } from "./sword-data.js";
import { renderSwordStage, flashSwordStage } from "./sword-art.js";
import { SPECIES_LIST, COLOR_PALETTE, HAT_LIST, DEFAULT_AVATAR, createStageViewer } from "./avatar-3d.js";
import { initKoreaMap } from "./korea-map.js";
import { enterWestSea } from "./sea-controller.js";
import { startGlobalSocial, sendGlobalChat, broadcastSwordEvent } from "./global-social.js";

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const viewer = createStageViewer();

let isGuest = false, isFirstAvatar = false, rankTab = "max", busy = false;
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

function setBusy(on) {
  busy = on;
  $("btn-enhance").disabled = on;
  $("btn-sell-sword").disabled = on;
  $("btn-open-map").disabled = on;
}

function showFxOverlay(show, icon = "🔨", text = "", pct = 0) {
  const ov = $("sword-fx-ov");
  if (!show) { ov.classList.add("hidden"); return; }
  ov.classList.remove("hidden");
  $("sword-fx-icon").textContent = icon;
  $("sword-fx-text").textContent = text;
  $("sword-fx-bar").style.width = `${pct}%`;
}

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $(id).classList.add("active");
  if (id === "screen-avatar") viewer.mountTo($("avatar-stage"));
}

async function saveUser() { if (!isGuest) try { await saveUserData(user); } catch (_) {} }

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
  startGlobalSocial();
  if (!user.avatar) { draftAvatar = { ...DEFAULT_AVATAR }; openAvatarEditor(true); }
  else openHome();
}

// 2. 아바타 설정 (최초 무료 / 재변경 50,000 G)
function buildAvatarUI() {
  $("species-grid").innerHTML = SPECIES_LIST.map((s) => `<button class="sp-btn" data-id="${s.id}"><span>${s.emoji}</span>${s.name}</button>`).join("");
  $("color-row").innerHTML = COLOR_PALETTE.map((c) => `<button class="col-dot" data-col="${c}" style="background:${c}"></button>`).join("");
  $("hat-row").innerHTML = HAT_LIST.map((h) => `<button class="hat-chip" data-hat="${h.id}">${h.emoji} ${h.name}</button>`).join("");
  $("species-grid").onclick = (e) => { const b = e.target.closest(".sp-btn"); if (!b) return; const sp = SPECIES_LIST.find((s) => s.id === b.dataset.id); draftAvatar.species = sp.id; draftAvatar.color = sp.def; syncAvatarUI(); };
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
  isFirstAvatar = isFirst; $("avatar-err").textContent = "";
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
  $("btn-sell-sword").innerHTML = sw.lv === 0 ? `🔄 0G 판매<small>새 검 뽑기</small>` : `💰 검 판매<small>${sw.sell.toLocaleString()} G</small>`;
}

// ⚒️ 강화 모션 + 딜레이 (3~4연타 망치질)
$("btn-enhance").onclick = async () => {
  if (busy) return;
  const sw = getSwordInfo(user.swordLevel, user.sword);
  if (sw.lv >= MAX_SWORD_LV) return setLog("👑 이미 우주 최강 +30강 신검입니다!", "ok");
  if (user.gold < sw.cost) { beep(180, 0.15, "sawtooth"); return setLog(`💸 골드 부족! (${sw.cost.toLocaleString()}G 필요) → 낚시터로!`, "fail"); }

  setBusy(true);
  user.gold -= sw.cost;
  refreshHomeUI();

  const stage = $("sword-stage");
  const highTension = sw.lv >= 15;
  const beats = highTension ? 4 : 3;
  stage.classList.add("fx-forging");
  setLog(highTension ? "🔥 운명의 망치질 중... 제발!!" : "⚒️ 깡! 깡! 검을 두드리는 중...");

  for (let i = 1; i <= beats; i++) {
    showFxOverlay(true, "🔨", highTension ? `심장 쫄깃 강화 중... (${i}/${beats})` : `망치질 중... (${i}/${beats})`, (i / beats) * 100);
    beep(280 + i * 95, 0.09, "square");
    if (navigator.vibrate) navigator.vibrate(25);
    await wait(330);
  }

  stage.classList.remove("fx-forging");
  showFxOverlay(false);

  const prevLv = user.swordLevel, prevFull = sw.fullName;
  const res = rollSwordEnhance(prevLv, user.sword);
  user.swordLevel = res.nextLv;

  if (res.result === "success") {
    const next = getSwordInfo(user.swordLevel, user.sword);
    user.maxSword = Math.max(user.maxSword || 0, user.swordLevel);
    beep(523, 0.11); setTimeout(() => beep(user.swordLevel >= 20 ? 1046 : 784, 0.24), 90);
    renderSwordStage(stage, user.swordLevel, user.sword);
    stage.classList.remove("fx-pop"); void stage.offsetWidth; stage.classList.add("fx-pop");
    flashSwordStage(stage, "ok");
    setLog(`✨ +${next.lv}강 성공! [${next.visualTag}]`, "ok");
    broadcastSwordEvent(user.nickname, "ok", next.lv, next.fullName);
  } else if (res.result === "break") {
    user.gold += res.bonus;
    beep(130, 0.42, "sawtooth");
    if (navigator.vibrate) navigator.vibrate([120, 40, 200]);
    stage.classList.remove("fx-break"); void stage.offsetWidth; stage.classList.add("fx-break");
    setLog(`💥 콰직!! [+${prevLv} ${prevFull}] 산산조각... (+${res.bonus.toLocaleString()}G)`, "fail");
    broadcastSwordEvent(user.nickname, "break", prevLv, prevFull);
    await wait(550);
    user.sword = rollNewSword();
    const fresh = getSwordInfo(0, user.sword);
    renderSwordStage(stage, 0, user.sword);
    stage.classList.add("fx-pop");
    setLog(`💥 파괴 후 새 0강 [${fresh.fullName}] 지급!`, "fail");
  } else {
    beep(240, 0.14, "sine");
    flashSwordStage(stage, "fail");
    setLog(`😅 강화 실패... 천만다행으로 +${user.swordLevel}강 유지!`);
  }

  refreshHomeUI();
  await saveUser();
  setBusy(false);
};

// 💰 판매 & 🔄 0강 교체 모션 + 딜레이
$("btn-sell-sword").onclick = async () => {
  if (busy) return;
  const sw = getSwordInfo(user.swordLevel, user.sword);
  const isReroll = sw.lv === 0;
  if (!isReroll && !confirm(`[+${sw.lv} ${sw.fullName}]을(를) ${sw.sell.toLocaleString()}G에 판매하고 새 0강 무기를 뽑을까요?`)) return;

  setBusy(true);
  const stage = $("sword-stage");
  stage.classList.remove("fx-pop", "fx-selling", "fx-reroll"); void stage.offsetWidth;

  if (isReroll) {
    stage.classList.add("fx-reroll");
    setLog("🎲 0강 무기 처분 중... 새 계열·속성 감정!");
    for (let i = 1; i <= 3; i++) {
      showFxOverlay(true, "🎲", "새 0강 무기 뽑는 중...", i * 33);
      beep(340 + i * 70, 0.06, "sine");
      await wait(210);
    }
  } else {
    stage.classList.add("fx-selling");
    setLog(`💰 [+${sw.lv} ${sw.fullName}] 판매 정산 중...`);
    for (let i = 1; i <= 3; i++) {
      showFxOverlay(true, "💰", `+${sw.sell.toLocaleString()} G 정산 중...`, i * 33);
      beep(580 + i * 110, 0.08, "triangle");
      await wait(240);
    }
  }

  showFxOverlay(false);
  stage.classList.remove("fx-selling", "fx-reroll");
  user.gold += sw.sell;
  user.swordLevel = 0;
  user.sword = rollNewSword();
  const fresh = getSwordInfo(0, user.sword);

  renderSwordStage(stage, 0, user.sword);
  stage.classList.add("fx-pop");
  if (fresh.element === "sun") { beep(784, 0.12); setTimeout(() => beep(1046, 0.25), 100); flashSwordStage(stage, "ok"); }

  setLog(isReroll
    ? `🎲 새 무기 [${fresh.fullName}] 획득! (${fresh.elDesc})`
    : `💰 +${sw.sell.toLocaleString()}G 획득! 새 무기 [${fresh.fullName}]`, fresh.element === "sun" ? "ok" : "");
  refreshHomeUI();
  await saveUser();
  setBusy(false);
};

// 4. 🏆 랭킹
async function loadRanking() {
  const box = $("rank-list");
  box.innerHTML = `<div style="text-align:center;padding:18px;color:#94a3b8;">랭킹 불러오는 중...</div>`;
  try {
    const snap = await getDocs(collection(db, USER_COLLECTION));
    const list = []; snap.forEach((d) => list.push({ nickname: d.id, ...d.data() }));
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
        <div class="rank-info"><div class="rank-name">${sp ? sp.emoji : "🧑"} ${u.nickname} <small style="color:#94a3b8">(${(u.gold || 0).toLocaleString()}G)</small></div>
        <div class="rank-sword">현재 +${sw.lv} ${sw.fullName} · 최고 +${u.maxSword || 0}</div></div>
        <div class="rank-lv">+${u[key] || 0}</div></div>`;
    }).join("");
  } catch (_) { box.innerHTML = `<div style="text-align:center;padding:18px;color:#fb7185;">랭킹 로드 실패</div>`; }
}

$("btn-open-rank").onclick = () => { $("rank-modal").classList.remove("hidden"); loadRanking(); };
$("btn-close-rank").onclick = () => $("rank-modal").classList.add("hidden");
$("tab-rank-max").onclick = () => { rankTab = "max"; $("tab-rank-max").classList.add("on"); $("tab-rank-cur").classList.remove("on"); loadRanking(); };
$("tab-rank-cur").onclick = () => { rankTab = "cur"; $("tab-rank-cur").classList.add("on"); $("tab-rank-max").classList.remove("on"); loadRanking(); };

// 홈 채팅 전송 (단일 전체 채팅 서버)
const sendHomeChat = () => {
  const t = $("home-chat-inp").value.trim(); if (!t) return;
  $("home-chat-inp").value = "";
  sendGlobalChat(user.nickname, t);
};
$("btn-home-chat").onclick = sendHomeChat;
$("home-chat-inp").onkeydown = (e) => { if (e.key === "Enter") sendHomeChat(); };

$("btn-open-avatar").onclick = () => { if (!busy) { draftAvatar = { ...(user.avatar || DEFAULT_AVATAR) }; openAvatarEditor(false); } };
$("btn-open-map").onclick = () => { if (!busy) { refreshHomeUI(); showScreen("screen-map"); } };
$("btn-map-back").onclick = () => openHome();

buildAvatarUI();
initKoreaMap(() => {
  showScreen("screen-sea");
  enterWestSea(user, isGuest, () => openHome());
});
