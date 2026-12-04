import { db } from "./firebase-config.js";
import { doc, setDoc, collection, addDoc, onSnapshot, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { loginOrRegister } from "./auth-rank.js";
import { MAX_SWORD_LV, AVATAR_CHANGE_COST, rollNewSword, getSwordInfo, getSwordTier, rollSwordEnhance } from "./sword-data.js";
import { renderSwordStage, flashSwordStage } from "./sword-art.js";
import { SPECIES_LIST, COLOR_PALETTE, HAT_LIST, DEFAULT_AVATAR, createStageViewer } from "./avatar-3d.js";
import { initKoreaMap } from "./korea-map.js";

const $ = (id) => document.getElementById(id);
const viewer = createStageViewer();

let isGuest = false, isFirstAvatar = false, socialStarted = false, tickerTimer = null;
let user = { nickname: "용사", gold: 1000, rodLevel: 1, swordLevel: 0, maxSword: 0, sword: null, avatar: null };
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
  try {
    await setDoc(doc(db, "game1_users", user.nickname), {
      gold: user.gold, rodLevel: user.rodLevel || 1,
      swordLevel: user.swordLevel || 0, maxSword: user.maxSword || 0,
      sword: user.sword, avatar: user.avatar
    }, { merge: true });
  } catch (_) {}
}

// 1. 로그인 (입력 공백 자동 제거)
$("inp-nick").value = localStorage.getItem("tuturu_nick") || "";
$("btn-login").onclick = async () => {
  try {
    const nick = $("inp-nick").value.trim();
    const pw = $("inp-pw").value.trim();
    const res = await loginOrRegister(nick, pw);
    isGuest = false;
    user = { swordLevel: 0, maxSword: 0, rodLevel: 1, sword: null, ...res.user };
    if (!user.sword) user.sword = rollNewSword();
    localStorage.setItem("tuturu_nick", user.nickname);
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

// 2. 아바타 설정 (최초 무료 / 재변경 50,000 G — 상단 닉네임 눌러 진입)
function buildAvatarUI() {
  $("species-grid").innerHTML = SPECIES_LIST.map((s) =>
    `<button class="sp-btn" data-id="${s.id}"><span>${s.emoji}</span>${s.name}</button>`
  ).join("");
  $("color-row").innerHTML = COLOR_PALETTE.map((c) =>
    `<button class="col-dot" data-col="${c}" style="background:${c}"></button>`
  ).join("");
  $("hat-row").innerHTML = HAT_LIST.map((h) =>
    `<button class="hat-chip" data-hat="${h.id}">${h.emoji} ${h.name}</button>`
  ).join("");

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
  $("btn-save-avatar").textContent = isFirst
    ? "이 아바타로 시작하기 (최초 무료)"
    : `아바타 변경하기 (${AVATAR_CHANGE_COST.toLocaleString()} G)`;
  showScreen("screen-avatar");
  syncAvatarUI();
}

$("btn-save-avatar").onclick = async () => {
  if (!isFirstAvatar) {
    if (user.gold < AVATAR_CHANGE_COST) {
      beep(180, 0.15, "sawtooth");
      $("avatar-err").textContent = `골드 부족! 변경에 ${AVATAR_CHANGE_COST.toLocaleString()}G 필요`;
      return;
    }
    if (!confirm(`${AVATAR_CHANGE_COST.toLocaleString()}G를 사용해 아바타를 변경할까요?`)) return;
    user.gold -= AVATAR_CHANGE_COST;
  }
  user.avatar = { ...draftAvatar };
  await saveUser();
  openHome();
};
$("btn-cancel-avatar").onclick = () => openHome();

// 3. 검 키우기 홈
function openHome() {
  if (!user.sword) user.sword = rollNewSword();
  showScreen("screen-home");
  renderSwordStage($("sword-stage"), user.swordLevel || 0, user.sword);
  refreshHomeUI();
}

function setLog(msg, cls = "") {
  const el = $("enhance-log");
  el.className = `log-bar ${cls}`; el.textContent = msg;
}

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
    ? `🔄 0G 판매<small>새 검 랜덤뽑기</small>`
    : `💰 검 판매<small>${sw.sell.toLocaleString()} G</small>`;
}

function broadcastSword(type, lv, fullName) {
  addDoc(collection(db, "sword_feed"), {
    nickname: user.nickname, type, lv, name: fullName, createdAt: Date.now()
  }).catch(() => {});
}

$("btn-enhance").onclick = async () => {
  const sw = getSwordInfo(user.swordLevel, user.sword);
  if (sw.lv >= MAX_SWORD_LV) return setLog("👑 이미 우주 최강 +30강 신검입니다!", "ok");
  if (user.gold < sw.cost) {
    beep(180, 0.15, "sawtooth");
    return setLog(`💸 골드 부족! (${sw.cost.toLocaleString()}G 필요) → 아래 낚시터로!`, "fail");
  }
  user.gold -= sw.cost;
  const prevLv = user.swordLevel, prevFull = sw.fullName;
  const res = rollSwordEnhance(prevLv, user.sword);
  user.swordLevel = res.nextLv;

  if (res.result === "success") {
    const next = getSwordInfo(user.swordLevel, user.sword);
    user.maxSword = Math.max(user.maxSword || 0, user.swordLevel);
    beep(523, 0.11); setTimeout(() => beep(user.swordLevel >= 20 ? 1046 : 784, 0.22), 85);
    flashSwordStage($("sword-stage"), "ok");
    setLog(`✨ 강화 성공! [+${next.lv} ${next.fullName}]`, "ok");
    broadcastSword("ok", next.lv, next.fullName);
  } else if (res.result === "break") {
    user.gold += res.bonus;
    user.sword = rollNewSword();
    const fresh = getSwordInfo(0, user.sword);
    beep(135, 0.38, "sawtooth");
    flashSwordStage($("sword-stage"), "fail");
    setLog(`💥 [+${prevLv} ${prevFull}] 파괴 (+${res.bonus.toLocaleString()}G) → 새 0강: ${fresh.fullName}`, "fail");
    if (prevLv >= 12) broadcastSword("break", prevLv, prevFull);
  } else {
    beep(250, 0.12, "sine");
    setLog(`😅 강화 실패... 다행히 +${user.swordLevel}강 유지!`);
  }
  renderSwordStage($("sword-stage"), user.swordLevel, user.sword);
  refreshHomeUI();
  await saveUser();
};

// 0강은 0G 즉시 판매 후 새 랜덤 계열·속성 뽑기 / 1강 이상은 골드 판매 후 새 뽑기
$("btn-sell-sword").onclick = async () => {
  const sw = getSwordInfo(user.swordLevel, user.sword);
  if (sw.lv > 0 && !confirm(`[+${sw.lv} ${sw.fullName}]을(를) ${sw.sell.toLocaleString()}G에 판매하고 새 0강 검을 뽑을까요?`)) return;
  user.gold += sw.sell;
  user.swordLevel = 0;
  user.sword = rollNewSword();
  const fresh = getSwordInfo(0, user.sword);
  beep(sw.lv === 0 ? 440 : 660, 0.14);
  setLog(sw.lv === 0
    ? `🎲 0G 처분! 새 무기 [${fresh.fullName}] 획득! (${fresh.elDesc})`
    : `💰 +${sw.sell.toLocaleString()}G 판매! 새 무기 [${fresh.fullName}] 획득!`, fresh.element === "sun" ? "ok" : "");
  renderSwordStage($("sword-stage"), 0, user.sword);
  refreshHomeUI();
  await saveUser();
};

// 4. 실시간 강화 전광판 + 홈 채팅
function showSwordTicker(item) {
  const el = $("sword-ticker");
  clearTimeout(tickerTimer);
  if (item.type === "break") {
    el.className = "sword-ticker brk";
    el.textContent = `💥 [${item.nickname}] +${item.lv} ${item.name} 파괴!`;
    tickerTimer = setTimeout(() => { el.className = "sword-ticker"; }, 4500);
    return;
  }
  const tier = getSwordTier(item.lv);
  const icon = item.lv >= 25 ? "🌌" : item.lv >= 20 ? "🔥" : item.lv >= 15 ? "👑" : "⚒️";
  el.className = `sword-ticker ${tier.code}`;
  el.textContent = `${icon} [${item.nickname}] +${item.lv} ${item.name} 강화 성공!`;
  tickerTimer = setTimeout(() => {
    el.className = "sword-ticker";
    el.textContent = "📢 누군가 전설의 검을 띄우면 여기에 표시됩니다";
  }, tier.ms);
}

function startHomeSocial() {
  if (socialStarted) return;
  socialStarted = true;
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

buildAvatarUI();
initKoreaMap(() => {
  alert("🌊 1단계 준비 완료!\n다음 2단계(3D 로우폴리 서해안 해돋이 낚시터)를 연결하면 바로 방파제로 입장됩니다!");
});
