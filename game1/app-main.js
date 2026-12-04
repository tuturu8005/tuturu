import { db } from "./firebase-config.js";
import { doc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { loginOrRegister } from "./auth-rank.js";
import { getSwordInfo, rollSwordEnhance } from "./sword-data.js";
import { SPECIES_LIST, COLOR_PALETTE, HAT_LIST, DEFAULT_AVATAR, createStageViewer } from "./avatar-3d.js";
import { initKoreaMap } from "./korea-map.js";

const $ = (id) => document.getElementById(id);
const viewer = createStageViewer();

let isGuest = false;
let user = { nickname: "용사", gold: 1000, rodLevel: 1, swordLevel: 0, maxSword: 0, avatar: null };
let draftAvatar = { ...DEFAULT_AVATAR };

// 간단한 강화 효과음 (외부 파일 불필요)
const actx = new (window.AudioContext || window.webkitAudioContext)();
function beep(freq, dur, type = "triangle") {
  try {
    if (actx.state === "suspended") actx.resume();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.14, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
    o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + dur);
  } catch (_) {}
}

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $(id).classList.add("active");
  if (id === "screen-avatar") viewer.mountTo($("avatar-stage"));
  if (id === "screen-home") viewer.mountTo($("home-stage"));
}

async function saveUser() {
  if (isGuest) return;
  try {
    await setDoc(doc(db, "game1_users", user.nickname), {
      gold: user.gold, rodLevel: user.rodLevel || 1,
      swordLevel: user.swordLevel || 0, maxSword: user.maxSword || 0,
      avatar: user.avatar
    }, { merge: true });
  } catch (_) {}
}

// 1. 로그인
$("inp-nick").value = localStorage.getItem("tuturu_nick") || "";
$("btn-login").onclick = async () => {
  try {
    const res = await loginOrRegister($("inp-nick").value, $("inp-pw").value);
    isGuest = false;
    user = { swordLevel: 0, maxSword: 0, rodLevel: 1, ...res.user };
    localStorage.setItem("tuturu_nick", user.nickname);
    onLoggedIn();
  } catch (e) { $("login-err").textContent = e.message; }
};

$("btn-guest").onclick = () => {
  isGuest = true;
  user = { nickname: "용사" + Math.floor(10 + Math.random() * 89), gold: 1500, rodLevel: 1, swordLevel: 0, maxSword: 0, avatar: null };
  onLoggedIn();
};

function onLoggedIn() {
  if (!user.avatar) {
    draftAvatar = { ...DEFAULT_AVATAR };
    openAvatarEditor(true);
  } else {
    openHome();
  }
}

// 2. 아바타 커스터마이저 UI 빌드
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
    const btn = e.target.closest(".sp-btn"); if (!btn) return;
    const sp = SPECIES_LIST.find((s) => s.id === btn.dataset.id);
    draftAvatar.species = sp.id; draftAvatar.color = sp.def;
    syncAvatarUI();
  };
  $("color-row").onclick = (e) => {
    const btn = e.target.closest(".col-dot"); if (!btn) return;
    draftAvatar.color = btn.dataset.col; syncAvatarUI();
  };
  $("hat-row").onclick = (e) => {
    const btn = e.target.closest(".hat-chip"); if (!btn) return;
    draftAvatar.hat = btn.dataset.hat; syncAvatarUI();
  };
}

function syncAvatarUI() {
  document.querySelectorAll(".sp-btn").forEach((b) => b.classList.toggle("on", b.dataset.id === draftAvatar.species));
  document.querySelectorAll(".col-dot").forEach((b) => b.classList.toggle("on", b.dataset.col === draftAvatar.color));
  document.querySelectorAll(".hat-chip").forEach((b) => b.classList.toggle("on", b.dataset.hat === draftAvatar.hat));
  viewer.setAvatar(draftAvatar, user.swordLevel || 0);
}

function openAvatarEditor(isFirst) {
  $("btn-cancel-avatar").classList.toggle("hidden", isFirst);
  $("btn-save-avatar").textContent = isFirst ? "이 아바타로 시작하기" : "아바타 저장하기";
  showScreen("screen-avatar");
  syncAvatarUI();
}

$("btn-save-avatar").onclick = async () => {
  user.avatar = { ...draftAvatar };
  await saveUser();
  openHome();
};
$("btn-cancel-avatar").onclick = () => openHome();

// 3. 검 키우기 홈
function openHome() {
  showScreen("screen-home");
  viewer.setAvatar(user.avatar || DEFAULT_AVATAR, user.swordLevel || 0);
  refreshHomeUI();
}

function setLog(msg, cls = "") {
  const el = $("enhance-log");
  el.className = `log-bar ${cls}`;
  el.textContent = msg;
}

function refreshHomeUI() {
  const sw = getSwordInfo(user.swordLevel);
  $("home-nick").textContent = user.nickname;
  $("home-gold").textContent = `${user.gold.toLocaleString()} G`;
  $("map-gold").textContent = `${user.gold.toLocaleString()} G`;
  $("sword-badge").textContent = `+${sw.lv} ${sw.name}`;
  $("sword-stats").textContent = sw.lv >= 20
    ? `공격력 ${sw.atk.toLocaleString()} · 최고 강화 달성! (최고기록 +${user.maxSword})`
    : `공격력 ${sw.atk.toLocaleString()} · 성공 ${sw.ok}% · 파괴 ${sw.brk}%`;
  $("enh-cost").textContent = sw.lv >= 20 ? "MAX" : `${sw.cost.toLocaleString()} G`;
  $("sell-val").textContent = `${sw.sell.toLocaleString()} G`;
}

$("btn-enhance").onclick = async () => {
  const sw = getSwordInfo(user.swordLevel);
  if (sw.lv >= 20) return setLog("👑 이미 최강 [지구 수호 성검]입니다!", "ok");
  if (user.gold < sw.cost) {
    beep(180, 0.15, "sawtooth");
    return setLog(`💸 골드 부족! (${sw.cost.toLocaleString()}G 필요) → 낚시터에서 벌어오세요!`, "fail");
  }
  user.gold -= sw.cost;
  const res = rollSwordEnhance(user.swordLevel);
  user.swordLevel = res.nextLv;
  if (res.result === "success") {
    user.maxSword = Math.max(user.maxSword || 0, user.swordLevel);
    beep(523, 0.12); setTimeout(() => beep(784, 0.2), 90);
    viewer.triggerFx("ok");
    setLog(`✨ 강화 성공! [+${user.swordLevel} ${getSwordInfo(user.swordLevel).name}] 달성!`, "ok");
  } else if (res.result === "break") {
    user.gold += res.bonus;
    beep(140, 0.35, "sawtooth");
    viewer.triggerFx("fail");
    setLog(`💥 콰직! 검이 파괴되어 +0강으로 초기화... (고철값 +${res.bonus.toLocaleString()}G)`, "fail");
  } else {
    beep(260, 0.12, "sine");
    setLog(`😅 강화 실패... 다행히 +${user.swordLevel}강이 유지되었습니다.`);
  }
  viewer.setAvatar(user.avatar, user.swordLevel);
  refreshHomeUI();
  await saveUser();
};

$("btn-sell-sword").onclick = async () => {
  const sw = getSwordInfo(user.swordLevel);
  if (sw.sell <= 0) return setLog("나무 몽둥이는 팔 수 없습니다! 최소 +1강부터 판매 가능");
  if (!confirm(`[+${sw.lv} ${sw.name}]을(를) ${sw.sell.toLocaleString()}G에 판매하고 +0강으로 돌아갈까요?`)) return;
  user.gold += sw.sell;
  user.swordLevel = 0;
  beep(660, 0.18);
  setLog(`💰 검 판매 완료! +${sw.sell.toLocaleString()}G 획득!`, "ok");
  viewer.setAvatar(user.avatar, 0);
  refreshHomeUI();
  await saveUser();
};

$("btn-open-avatar").onclick = () => { draftAvatar = { ...(user.avatar || DEFAULT_AVATAR) }; openAvatarEditor(false); };
$("btn-open-map").onclick = () => { refreshHomeUI(); showScreen("screen-map"); };
$("btn-map-back").onclick = () => openHome();

// 초기화 & 대한민국 지도 연결 (2단계 3D 낚시터 진입 훅)
buildAvatarUI();
initKoreaMap(() => {
  alert("🌊 1단계 연결 확인 완료!\n다음 2단계(3D 로우폴리 서해안 해돋이 낚시터)를 올리면 바로 이 방파제로 입장됩니다!");
});
