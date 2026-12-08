import { db, rtdb } from "./firebase-config.js";
import { ref, set, remove, onDisconnect, onValue, onChildAdded, onChildChanged, onChildRemoved, runTransaction } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { collection, addDoc, onSnapshot, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { saveUserData } from "./auth-rank.js";
import { getSeaEnvironment } from "./environment.js";
import { rollCatchFish } from "./fish-data.js";
import { DEFAULT_AVATAR } from "./avatar-3d.js";
import { createSea3D, PIER_BOUNDS, getSeaZone } from "./sea-3d.js";
import { sendGlobalChat, showSeaNotice } from "./global-social.js";
import { runSuctionSequence, runBanishSequence, rollAbyssLoot, openChaosQuiz } from "./chaos-fever.js";
import { playSeaSfx, startSeaBgm, stopSeaBgm } from "./sound-engine.js";
import { showConfirm, showAlert } from "./patch-notes.js";

const $ = (id) => document.getElementById(id);
const BASE_BAG_CAP = 50, MAX_BAG_CAP = 100;
const BAG_UPGRADE_COSTS = [300000, 600000, 1200000, 2500000, 5000000, 9000000, 15000000, 25000000, 40000000, 60000000];
const CAST_MS = 600, YANK_MS = 950;
const CHAOS_IDLE_LIMIT = 7.0, CHAOS_BITE_LIMIT = 6.5;

let sea3d = null, active = false, rafId = 0, initialized = false;
let curUser = null, onExitCb = null, lastZoneId = "";
let curRegion = "west"; // "west" | "east"
let biteTimer = null, goldenTimer = null, recastTimer = null, splashTimer = null, quizTimer = null, chatClearTimer = null;
let myRef = null, groupFeverRef = null, unsubList = [], lastSendAt = 0, pingMs = 0, timeOffset = 0;

let chaosMode = false, transitioning = false, personalFever = 0, lastWaveId = null;
let chaosStreak = 0, chaosQuizRound = 0, quizOpen = false;
let chaosIdleSec = 0, chaosBiteSec = 0;
const chaosState = { biting: false, tension: 0 };

const joy = { x: 0, y: 0 }, keys = {};
const me = { nick: "", x: -8.5, z: 0.5, rot: Math.PI, walk: 0, swordLv: 0, chat: "", anim: "", animStart: 0, animDur: 600, animT: 0, catchCol: 0x38bdf8, sucking: false, suckStart: 0, suckT: 0 };
const bobber = { active: false, x: -8.5, golden: false, biting: false };
const remotes = new Map();

const roomPrefix = () => (curRegion === "east" ? "rooms/east_sea" : "rooms/west_sea");
const feedColName = () => (curRegion === "east" ? "east_sea_feed" : "west_sea_feed");
const chaosTitle = () => (curRegion === "east" ? "❄️ 백야의 빙해구" : "👁️ 혼돈 심연");
const seaLabel = () => (curRegion === "east" ? "동해안" : "서해안");

function getBasket() { if (!curUser) return []; if (!Array.isArray(curUser.basket)) curUser.basket = []; return curUser.basket; }
function getBagCap() { return Math.max(BASE_BAG_CAP, Math.min(MAX_BAG_CAP, (curUser && curUser.bagCap) || BASE_BAG_CAP)); }
function getBagCost(cap) { return cap >= MAX_BAG_CAP ? 0 : (BAG_UPGRADE_COSTS[Math.floor((cap - BASE_BAG_CAP) / 5)] || 60000000); }
function logSea(msg) { const el = $("sea-log"); if (el) el.textContent = msg; }
function clearFishTimers() { clearTimeout(biteTimer); clearTimeout(goldenTimer); clearTimeout(recastTimer); clearTimeout(splashTimer); clearTimeout(quizTimer); }

function recordFishCodex(item) {
  if (!curUser || !item || !item.name) return;
  if (!curUser.fishCodex) curUser.fishCodex = {};
  const prev = curUser.fishCodex[item.name] || { count: 0, maxCm: 0, emoji: item.emoji, grade: item.grade };
  const sz = Number(item.sizeCm || 0);
  curUser.fishCodex[item.name] = {
    count: (prev.count || 0) + 1,
    maxCm: Math.max(prev.maxCm || 0, sz),
    emoji: item.emoji || prev.emoji || "🐟",
    grade: item.grade || prev.grade || "일반"
  };
  if (sz > ((curUser.bigFish && curUser.bigFish.sizeCm) || 0)) {
    curUser.bigFish = { name: item.name, emoji: item.emoji || "🐟", sizeCm: sz, grade: item.grade || "일반" };
  }
}

function startAnim(type, dur, catchCol = 0x38bdf8) {
  me.anim = type; me.animStart = performance.now(); me.animDur = dur; me.animT = 0; me.catchCol = catchCol;
  sendPacket(0, 0, true);
}

function getChaosMembers() {
  const list = [];
  if (chaosMode && curUser) list.push(curUser.nickname);
  remotes.forEach((p) => { if (p.fever) list.push(p.n); });
  return list;
}

function updateZonePill() {
  const z = getSeaZone(me.x, curRegion), env = getSeaEnvironment();
  const envEl = $("sea-env");
  if (!envEl) return;
  if (chaosMode) {
    envEl.textContent = curRegion === "east" ? "❄️ 백야의 빙해구" : "👁️ 혼돈 심연 낚시터";
  } else {
    envEl.textContent = curRegion === "east" ? `${z.icon} ${z.name} · 동해` : `${z.icon} ${z.name} · ${env.tideName}`;
  }
}

function setChaosWarn(text = "") {
  const el = $("sea-chaos-warn");
  if (!el) return;
  if (!text) { el.classList.add("hidden"); return; }
  el.textContent = text;
  el.classList.remove("hidden");
}

function refreshSeaUI() {
  if (!curUser) return;
  const basket = getBasket(), cap = getBagCap(), bagCost = getBagCost(cap);
  const chaosUsers = getChaosMembers();
  const sameCount = chaosMode ? chaosUsers.length : (remotes.size + 1 - chaosUsers.length);

  $("sea-gold").textContent = `${curUser.gold.toLocaleString()} G`;
  $("btn-sea-bag").innerHTML = cap >= MAX_BAG_CAP
    ? `🎒 어망 ${basket.length}/${cap}<small>MAX 확장 완료</small>`
    : `🎒 어망 ${basket.length}/${cap}<small>+5 확장 ${bagCost.toLocaleString()}G</small>`;
  updateZonePill();

  const pingTxt = pingMs > 0 ? ` (${pingMs}ms)` : "";
  $("sea-online").textContent = chaosMode
    ? `${curRegion === "east" ? "❄️ 빙해구" : "👁️ 심연"} ${sameCount}명${pingTxt}`
    : `${seaLabel()} ${sameCount}명${pingTxt}`;

  const whoEl = $("sea-chaos-who");
  if (whoEl) {
    if (chaosUsers.length > 0) {
      const preview = chaosUsers.slice(0, 5).join(", ") + (chaosUsers.length > 5 ? ` 외 ${chaosUsers.length - 5}명` : "");
      whoEl.textContent = `${chaosTitle()} 접속중 (${chaosUsers.length}명): ${preview}`;
      whoEl.classList.remove("hidden");
    } else {
      whoEl.classList.add("hidden");
    }
  }

  const box = $("sea-basket");
  if (!basket.length) {
    box.innerHTML = `<span style="font-size:11px;color:#94a3b8;padding:0 6px;">${chaosMode ? `${chaosTitle()} 전리품이 여기 쌓입니다` : `어망 (0/${cap}) · 구역마다 특산과 장단점이 다릅니다!`}</span>`;
    syncSeaChatFoldUI();
    return;
  }
  const total = basket.reduce((s, f) => s + (f.price || 0), 0);
  box.innerHTML = `<button id="btn-sell-all" class="sell-all-btn">💰 전체판매 (${basket.length}/${cap}) +${total.toLocaleString()}G</button>` +
    basket.map((f, i) => `<button class="fish-chip ${f.grade === "전설" || f.grade === "심연" || f.grade === "빙해" ? "legend" : f.grade === "고급" ? "rare" : ""}" data-idx="${i}">
      <span>${f.emoji} ${f.name}</span><b>+${(f.price || 0).toLocaleString()}G</b></button>`).join("");

  $("btn-sell-all").onclick = async () => {
    curUser.gold += total; curUser.basket = [];
    logSea(`💰 어망 일괄 판매 완료! +${total.toLocaleString()}G 획득!`);
    refreshSeaUI(); await saveUserData(curUser).catch(() => {});
  };
  box.querySelectorAll(".fish-chip").forEach((btn) => {
    btn.onclick = async () => {
      const f = getBasket().splice(Number(btn.dataset.idx), 1)[0]; if (!f) return;
      curUser.gold += (f.price || 0);
      logSea(`💰 ${f.emoji} ${f.name} 판매 (+${(f.price || 0).toLocaleString()}G)`);
      refreshSeaUI(); await saveUserData(curUser).catch(() => {});
    };
  });
  syncSeaChatFoldUI();
}

function addGroupFever(amount) {
  if (!groupFeverRef || amount <= 0) return;
  runTransaction(groupFeverRef, (cur) => {
    const d = cur || { val: 0, waveId: 0 };
    const next = +(Number(d.val || 0) + amount).toFixed(3);
    if (next >= 100) return { val: 0, waveId: Date.now() };
    return { val: next, waveId: d.waveId || 0 };
  }).catch(() => {});
}

function sendPacket(vx, vz, force = false) {
  if (!myRef || !curUser) return;
  const now = performance.now();
  if (!force && now - lastSendAt < 50) return;
  lastSendAt = now;
  const pkt = {
    n: curUser.nickname, x: +me.x.toFixed(2), z: +me.z.toFixed(2),
    vx: +vx.toFixed(2), vz: +vz.toFixed(2), r: +me.rot.toFixed(2),
    cast: bobber.active ? 1 : 0, fever: chaosMode ? 1 : 0, suck: me.sucking ? 1 : 0,
    an: me.anim || "", ant: me.anim ? me.animStart : 0,
    lv: curUser.swordLevel || 0, sw: curUser.sword || null,
    av: curUser.avatar || DEFAULT_AVATAR, chat: me.chat || "", t: Date.now() + timeOffset
  };
  const t0 = performance.now();
  set(myRef, pkt).then(() => { if (!pingMs) { pingMs = Math.round(performance.now() - t0); refreshSeaUI(); } }).catch(() => {});
}

function connectMultiplayer() {
  remotes.clear(); lastWaveId = null;
  const safeKey = String(curUser.nickname).replace(/[.#$\[\]\/]/g, "_");
  const pref = roomPrefix();
  const roomRef = ref(rtdb, `${pref}/players`);
  myRef = ref(rtdb, `${pref}/players/${safeKey}`);
  groupFeverRef = ref(rtdb, `${pref}/groupFever`);

  unsubList.push(onValue(ref(rtdb, ".info/serverTimeOffset"), (s) => { timeOffset = s.val() || 0; }));
  unsubList.push(onValue(ref(rtdb, ".info/connected"), (s) => {
    if (s.val() === true) { onDisconnect(myRef).remove().catch(() => {}); sendPacket(0, 0, true); }
  }));

  unsubList.push(onValue(groupFeverRef, (snap) => {
    const d = snap.val() || { val: 0, waveId: 0 };
    if (lastWaveId === null) lastWaveId = d.waveId || 0;
    else if (d.waveId && d.waveId !== lastWaveId) {
      lastWaveId = d.waveId;
      if (active && !chaosMode && !transitioning) {
        showSeaNotice(
          curRegion === "east" ? "❄️ 동해 해구가 일제히 얼어붙습니다... 전원 백야의 빙해구로!" : "🌌 서해안 바다가 일제히 갈라집니다... 전원 심연으로!",
          "brk", 5500
        );
        triggerChaosFever(true, true);
      }
    }
  }));

  const upsert = (snap) => {
    const k = snap.key; if (!k || k === safeKey) return;
    const d = snap.val(); if (!d) return;
    const prev = remotes.get(k);
    const animChanged = d.an && (!prev || prev.ant !== d.ant);
    if (!prev) {
      remotes.set(k, { n: d.n || k, x: d.x || 0, z: d.z || 0, rx: d.x || 0, rz: d.z || 0, vx: d.vx || 0, vz: d.vz || 0, rot: d.r || 0, cast: !!d.cast, fever: !!d.fever, suck: !!d.suck, suckT: 0, anim: d.an || "", ant: d.ant || 0, animT: 0, lv: d.lv || 0, sw: d.sw, av: d.av, chat: d.chat || "", walk: 0, t: d.t || Date.now() });
    } else {
      const wasSuck = !!prev.suck;
      Object.assign(prev, { rx: d.x || 0, rz: d.z || 0, vx: d.vx || 0, vz: d.vz || 0, rot: d.r || 0, cast: !!d.cast, fever: !!d.fever, suck: !!d.suck, lv: d.lv || 0, sw: d.sw, av: d.av, chat: d.chat || "", t: d.t || Date.now() });
      if (!wasSuck && prev.suck) prev.suckT = 0;
      if (!prev.suck) prev.suckT = 0;
      if (animChanged) { prev.anim = d.an; prev.ant = d.ant; prev.animT = 0; }
    }
    refreshSeaUI();
  };
  unsubList.push(onChildAdded(roomRef, upsert));
  unsubList.push(onChildChanged(roomRef, upsert));
  unsubList.push(onChildRemoved(roomRef, (s) => { remotes.delete(s.key); refreshSeaUI(); }));

  let lastFeedId = null;
  unsubList.push(onSnapshot(query(collection(db, feedColName()), orderBy("createdAt", "desc"), limit(1)), (snap) => {
    snap.forEach((d) => {
      if (d.id === lastFeedId) return; lastFeedId = d.id;
      const it = d.data();
      if (Date.now() - (it.createdAt || 0) > 9000) return;
      if (it.type === "fever") {
        showSeaNotice(
          curRegion === "east" ? `❄️ [${it.nickname}]이(가) 백야의 빙해구로 빨려 들어갔습니다!` : `⚠️ [${it.nickname}]이(가) 심연 아래로 끌려 내려갔습니다!`,
          "brk", 4500
        );
      } else if (it.fishName) {
        showSeaNotice(`${it.emoji} [${it.nickname}] ${it.fishName} (${it.sizeCm}cm)`, it.grade === "전설" ? "t3" : "t2", 3000);
      }
    });
  }));
}

function triggerChaosFever(isAmbush = false, isGroupWave = false) {
  if (chaosMode || transitioning || !active) return;
  transitioning = true; clearFishTimers();
  bobber.active = false; bobber.golden = false; bobber.biting = false; me.anim = ""; me.sucking = false; me.suckT = 0;
  me.sucking = true; me.suckStart = performance.now(); me.suckT = 0;
  sendPacket(0, 0, true);
  if (!isGroupWave) {
    personalFever = 0;
    addDoc(collection(db, feedColName()), { type: "fever", nickname: curUser.nickname, createdAt: Date.now() }).catch(() => {});
  }

  runSuctionSequence(isAmbush, () => {
    me.sucking = false; me.suckT = 0;
    chaosMode = true; transitioning = false; chaosStreak = 0; chaosQuizRound = 0; quizOpen = false;
    chaosIdleSec = 0; chaosBiteSec = 0; chaosState.biting = false; chaosState.tension = 0;
    sea3d.setChaosMode(true);
    startSeaBgm("chaos", curRegion);
    setChaosWarn("");
    $("btn-sea-cast").className = "btn chaos-btn cast-btn";
    $("btn-sea-cast").textContent = curRegion === "east" ? "❄️ 빙해 투척" : "🌀 차원 투척";
    logSea(
      curRegion === "east"
        ? "❄️ 백야의 빙해구 진입! 피지컬 시험 통과 시 대박 골드 (방치·실패 시 귀환)"
        : (isGroupWave ? "🌌 단체 심연 공명! 꾸물대거나 시험 틀리면 즉시 추방!" : "👁️ 심연 진입! 골드 대박 기회 — 꾸물대면 추방!")
    );
    sendPacket(0, 0, true); refreshSeaUI();
  }, curRegion);
}

function exitChaosFever(reason) {
  if (!chaosMode || transitioning) return;
  transitioning = true; clearFishTimers();
  bobber.active = false; bobber.biting = false; chaosState.biting = false; quizOpen = false; me.anim = "";
  chaosIdleSec = 0; chaosBiteSec = 0; setChaosWarn("");
  $("sea-tension-box").classList.add("hidden");

  runBanishSequence(() => {
    chaosMode = false; transitioning = false;
    sea3d.setChaosMode(false);
    if (active) startSeaBgm("normal", curRegion);
    $("btn-sea-cast").className = "btn sea cast-btn";
    $("btn-sea-cast").textContent = "🎣 찌 던지기";
    logSea(`🌊 현실 ${seaLabel()}으로 복귀했습니다! (전리품·골드 모두 유지)`);
    sendPacket(0, 0, true); refreshSeaUI();
  }, reason, curRegion);
}

function throwSeaLine(isRecast = false) {
  if (!active || chaosMode) return;
  const basket = getBasket(), cap = getBagCap();
  if (basket.length >= cap) {
    bobber.active = false;
    $("btn-sea-cast").className = "btn sea cast-btn"; $("btn-sea-cast").textContent = "🎣 찌 던지기";
    logSea(`🎒 어망 가득 참 (${basket.length}/${cap})! 판매하거나 +5 확장 후 다시 던지세요.`);
    sendPacket(0, 0, true); return;
  }
  if (me.z > -1.5) me.z = -3.2;
  me.rot = Math.PI;
  bobber.active = true; bobber.x = me.x; bobber.golden = false; bobber.biting = false;
  $("btn-sea-cast").className = "btn sea cast-btn"; $("btn-sea-cast").textContent = "⏸ 거두기";
  playSeaSfx("cast"); startAnim("cast", CAST_MS);
  splashTimer = setTimeout(() => { if (active && bobber.active) { sea3d.triggerSplash(bobber.x); playSeaSfx("splash"); } }, 460);
  const z = getSeaZone(me.x, curRegion);
  logSea(isRecast ? `🎣 휙! [${z.name}] 바다로 다시 찌를 던졌습니다!` : `🌊 휙! [${z.name}]에서 찌를 던졌습니다!`);
  scheduleBite();
}

function handleCast() {
  if (transitioning || quizOpen) return;
  if (chaosMode) return handleChaosCast();
  if (bobber.golden) { clearTimeout(goldenTimer); bobber.golden = false; return completeCatch(true); }
  if (bobber.active) {
    clearFishTimers(); bobber.active = false; bobber.biting = false; me.anim = "";
    $("btn-sea-cast").className = "btn sea cast-btn"; $("btn-sea-cast").textContent = "🎣 찌 던지기";
    logSea("낚싯대를 거두었습니다."); sendPacket(0, 0, true); return;
  }
  throwSeaLine(false);
}

function scheduleBite() {
  const z = getSeaZone(me.x, curRegion);
  const wait = Math.max(2400, (5100 + Math.random() * 2000) * z.waitMult);
  biteTimer = setTimeout(() => {
    if (!active || !bobber.active || chaosMode) return;
    if (Math.random() < (personalFever >= 50 ? 0.022 : 0.008)) return triggerChaosFever(true, false);
    if (Math.random() < z.goldenP) {
      bobber.golden = true; bobber.biting = true;
      $("btn-sea-cast").className = "btn cast-btn golden"; $("btn-sea-cast").textContent = "⚡ 지금 낚아채기!";
      logSea("✨ 황금 입질! 지금 버튼을 누르세요!");
      goldenTimer = setTimeout(() => { if (bobber.golden) { bobber.golden = false; completeCatch(false); } }, 3400);
    } else completeCatch(false);
  }, wait);
}

function completeCatch(isGolden) {
  const env = getSeaEnvironment(), zone = getSeaZone(me.x, curRegion), cap = getBagCap(), basket = getBasket();
  const fish = rollCatchFish(env.season, env.isHighTide, 1, isGolden, zone.id, curRegion);
  const catchCol = fish.grade === "전설" ? 0xfde047 : fish.grade === "고급" ? 0x38bdf8 : 0x94a3b8;
  bobber.biting = false;

  sea3d.triggerSplash(bobber.x); playSeaSfx("catch"); startAnim("yank", YANK_MS, catchCol);
  if (basket.length < cap) basket.unshift(fish);
  recordFishCodex(fish);
  saveUserData(curUser).catch(() => {});

  const baseGain = fish.grade === "전설" ? 10 : (fish.grade === "고급" || isGolden) ? 3.0 : 1.25;
  const gain = baseGain * (zone.feverMult || 1.0);
  personalFever = Math.min(100, personalFever + gain);
  addGroupFever(gain / 3);

  $("btn-sea-cast").className = "btn sea cast-btn"; $("btn-sea-cast").textContent = "⏸ 거두기";
  logSea(`🎣 낚아챘다! ${fish.emoji} ${fish.name} (${fish.sizeCm}cm · +${fish.price.toLocaleString()}G)`);
  addDoc(collection(db, feedColName()), { nickname: curUser.nickname, fishName: fish.name, grade: fish.grade, emoji: fish.emoji, sizeCm: fish.sizeCm, createdAt: Date.now() }).catch(() => {});
  refreshSeaUI();

  if (personalFever >= 100) { recastTimer = setTimeout(() => triggerChaosFever(false, false), YANK_MS + 100); return; }
  if (basket.length >= cap) {
    recastTimer = setTimeout(() => {
      bobber.active = false;
      $("btn-sea-cast").className = "btn sea cast-btn"; $("btn-sea-cast").textContent = "🎣 찌 던지기";
      logSea(`🎒 어망 가득 참 (${basket.length}/${cap})! 자동 낚시 정지 — 판매 또는 +5 확장`);
      sendPacket(0, 0, true);
    }, YANK_MS + 80);
    return;
  }
  if (bobber.active) {
    recastTimer = setTimeout(() => { if (active && bobber.active && !chaosMode) throwSeaLine(true); }, YANK_MS + 220);
  }
}

function handleChaosCast() {
  const isEast = curRegion === "east";
  if (!bobber.active) {
    if (me.z > -1.5) me.z = -3.2;
    me.rot = Math.PI;
    chaosIdleSec = 0; chaosBiteSec = 0; setChaosWarn("");
    bobber.active = true; bobber.x = me.x; bobber.biting = false; chaosState.biting = false; chaosState.tension = 22;
    $("btn-sea-cast").textContent = isEast ? "❄️ 끌어올리기!" : "🔥 당기기!";
    playSeaSfx("cast"); startAnim("cast", CAST_MS);
    splashTimer = setTimeout(() => { if (active && bobber.active) sea3d.triggerSplash(bobber.x); }, 450);
    logSea(isEast ? "❄️ 빙해구의 균열로 찌를 던졌습니다..." : "🌀 심연의 균열로 찌를 던졌습니다...");
    biteTimer = setTimeout(() => {
      if (!active || !chaosMode || !bobber.active) return;
      chaosState.biting = true; bobber.biting = true; chaosBiteSec = 0;
      $("sea-tension-box").classList.remove("hidden");
      logSea(isEast ? "❄️ 빙해 괴어 입질! 얼기 전에 연타하세요!" : "⚡ 심연의 입질! 버튼을 미친 듯이 연타하세요!");
    }, 850 + Math.random() * 850);
  } else if (chaosState.biting) {
    chaosState.tension += 28;
    if (chaosState.tension >= 100) {
      bobber.active = false; bobber.biting = false; chaosState.biting = false;
      chaosIdleSec = 0; chaosBiteSec = 0; setChaosWarn("");
      $("sea-tension-box").classList.add("hidden");
      $("btn-sea-cast").textContent = isEast ? "❄️ 빙해 투척" : "🌀 차원 투척";
      const loot = rollAbyssLoot(curRegion);
      sea3d.triggerSplash(bobber.x); playSeaSfx("catch"); startAnim("yank", YANK_MS, isEast ? 0x38bdf8 : 0xe879f9);
      const item = { emoji: loot.icon, name: loot.name, price: loot.val, grade: isEast ? "빙해" : "심연", sizeCm: loot.sizeCm };
      recordFishCodex(item);
      const basket = getBasket();
      if (basket.length < getBagCap()) {
        basket.unshift(item);
        logSea(`${isEast ? "❄️ 빙해 포획" : "🌀 심연 포획"}! ${loot.icon} [${loot.name}] ${loot.sizeCm}cm (+${loot.val.toLocaleString()}G)`);
      } else {
        curUser.gold += loot.val;
        logSea(`${isEast ? "❄️" : "🌀"} 어망 가득 참 → [${loot.name}] 즉시 정산 (+${loot.val.toLocaleString()}G)`);
      }
      saveUserData(curUser).catch(() => {});
      chaosStreak++; refreshSeaUI();

      if (chaosStreak >= 2 || Math.random() < 0.48) {
        chaosStreak = 0; quizOpen = true;
        quizTimer = setTimeout(() => {
          if (!active || !chaosMode) return;
          openChaosQuiz(async (bonus) => {
            quizOpen = false; chaosIdleSec = 0; chaosQuizRound++;
            curUser.gold += bonus;
            logSea(`${isEast ? "❄️ 빙결 시험 통과" : "👁️ 관측자 시험 통과"}! 보너스 +${bonus.toLocaleString()}G (${chaosQuizRound}연승)`);
            refreshSeaUI(); await saveUserData(curUser).catch(() => {});
          }, () => {
            quizOpen = false;
            exitChaosFever(isEast ? "🧊 빙결 시험 실패 — 동해안으로 귀환!" : "💀 심연 시험 탈락 — 현실 서해안으로 추방!");
          }, chaosQuizRound, curRegion);
        }, YANK_MS + 60);
      }
    }
  } else {
    bobber.active = false;
    $("btn-sea-cast").textContent = isEast ? "❄️ 빙해 투척" : "🌀 차원 투척";
  }
}

let seaChatFolded = localStorage.getItem("game1_sea_chat_folded") === "1";

function syncSeaChatFoldUI() {
  const scr = $("screen-sea");
  const btn = $("btn-sea-chat-toggle");
  const chatLog = $("sea-chat-log");
  const joyEl = $("sea-joy-base");
  const dockEl = scr ? scr.querySelector(".sea-act-dock") : null;
  const bottomEl = scr ? scr.querySelector(".sea-bottom") : null;
  if (!scr) return;

  scr.classList.toggle("chat-folded", seaChatFolded);
  if (btn) btn.textContent = seaChatFolded ? "💬 채팅 열기 ▴" : "💬 접기 ▾";

  if (seaChatFolded && btn) btn.style.top = "";

  // 열림(5줄 확장)·접힘 모두 하단 실제 높이에 맞춰 조이스틱/찌 버튼 위치 자동 맞춤
  requestAnimationFrame(() => {
    const bh = bottomEl ? bottomEl.offsetHeight : (seaChatFolded ? 86 : 225);
    const offset = `${Math.max(84, bh + 10)}px`;
    if (joyEl) joyEl.style.bottom = offset;
    if (dockEl) dockEl.style.bottom = offset;
    if (!seaChatFolded && btn && chatLog) {
      btn.style.top = `${chatLog.offsetTop + 4}px`;
    }
    if (sea3d) sea3d.resize();
  });

  if (!seaChatFolded && chatLog) {
    setTimeout(() => { chatLog.scrollTop = chatLog.scrollHeight; }, 35);
  }
}

function mountSeaChatToggle() {
  if ($("btn-sea-chat-toggle")) {
    syncSeaChatFoldUI();
    return;
  }
  const chatLog = $("sea-chat-log");
  if (!chatLog || !chatLog.parentElement) return;
  const host = chatLog.parentElement;
  if (getComputedStyle(host).position === "static") host.style.position = "relative";

  const btn = document.createElement("button");
  btn.id = "btn-sea-chat-toggle";
  btn.type = "button";
  btn.className = "sea-chat-toggle-btn";
  btn.textContent = "💬 접기 ▾";
  host.insertBefore(btn, chatLog);

  btn.onclick = () => {
    seaChatFolded = !seaChatFolded;
    try { localStorage.setItem("game1_sea_chat_folded", seaChatFolded ? "1" : "0"); } catch (_) {}
    syncSeaChatFoldUI();
  };
  window.addEventListener("resize", () => { if (active) syncSeaChatFoldUI(); });
  syncSeaChatFoldUI();
}

function bindSeaControls() {
  if (initialized) return;
  initialized = true;
  const jb = $("sea-joy-base"), js = $("sea-joy-stick");
  let drag = false;
  const moveJ = (cx, cy) => {
    const r = jb.getBoundingClientRect();
    let dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy), max = 28;
    if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
    js.style.transform = `translate(${dx}px, ${dy}px)`; joy.x = dx / max; joy.y = dy / max;
  };
  jb.addEventListener("pointerdown", (e) => { drag = true; jb.setPointerCapture(e.pointerId); moveJ(e.clientX, e.clientY); });
  jb.addEventListener("pointermove", (e) => { if (drag) moveJ(e.clientX, e.clientY); });
  const endJ = () => { drag = false; js.style.transform = "translate(0,0)"; joy.x = 0; joy.y = 0; sendPacket(0, 0, true); };
  jb.addEventListener("pointerup", endJ); jb.addEventListener("pointercancel", endJ);

  window.addEventListener("keydown", (e) => { if (active && document.activeElement.tagName !== "INPUT") keys[e.key.toLowerCase()] = true; });
  window.addEventListener("keyup", (e) => { keys[e.key.toLowerCase()] = false; });

  $("btn-sea-cast").onclick = handleCast;
  if ($("sea-chaos-who")) {
    $("sea-chaos-who").onclick = () => {
      const list = getChaosMembers();
      if (list.length) showAlert(`${chaosTitle()} 접속자 (${list.length}명)`, list.join(", "));
    };
  }
  if ($("btn-sea-rod")) $("btn-sea-rod").classList.add("hidden");

  $("btn-sea-bag").onclick = async () => {
    const cap = getBagCap(), cost = getBagCost(cap);
    if (cap >= MAX_BAG_CAP) return logSea(`🎒 어망이 이미 최대 크기(${MAX_BAG_CAP}칸)입니다!`);
    if (curUser.gold < cost) return logSea(`💸 골드 부족! 어망 +5 확장에 ${cost.toLocaleString()}G 필요`);
    const ok = await showConfirm("🎒 어망 확장", `어망을 ${cap}칸 → ${cap + 5}칸으로 확장할까요?\n비용: ${cost.toLocaleString()} G`, "확장하기", "취소");
    if (!ok) return;
    curUser.gold -= cost; curUser.bagCap = cap + 5;
    playSeaSfx("catch"); logSea(`🎒 어망 확장 완료! 최대 ${curUser.bagCap}칸!`);
    refreshSeaUI(); await saveUserData(curUser).catch(() => {});
  };

  const sendChat = () => {
    const t = $("sea-chat-inp").value.trim(); if (!t) return;
    $("sea-chat-inp").value = ""; me.chat = t.slice(0, 36);
    clearTimeout(chatClearTimer);
    chatClearTimer = setTimeout(() => { me.chat = ""; sendPacket(0, 0, true); }, 6500);
    sendPacket(0, 0, true); sendGlobalChat(curUser.nickname, me.chat);
  };
  $("btn-sea-chat").onclick = sendChat;
  $("sea-chat-inp").onkeydown = (e) => { if (e.key === "Enter") sendChat(); };
  $("btn-sea-back").onclick = () => { leaveSea(); if (onExitCb) onExitCb(); };
}

export function enterSea(user, onExit, region = "west") {
  leaveSea();
  curRegion = region === "east" ? "east" : "west";
  curUser = user;
  curUser.bagCap = Math.max(BASE_BAG_CAP, Math.min(MAX_BAG_CAP, curUser.bagCap || BASE_BAG_CAP));
  if (!Array.isArray(curUser.basket)) curUser.basket = [];
  onExitCb = onExit; active = true; pingMs = 0; chaosMode = false; transitioning = false; quizOpen = false;
  chaosIdleSec = 0; chaosBiteSec = 0; chaosQuizRound = 0;
  bobber.active = false; bobber.golden = false; bobber.biting = false;
  me.nick = user.nickname; me.swordLv = user.swordLevel || 0; me.anim = ""; me.chat = ""; me.sucking = false; me.suckT = 0;
  me.x = curRegion === "east" ? (Math.random() - 0.5) * 3 : -8.5 + (Math.random() - 0.5) * 3;
  me.z = 0.6; me.rot = Math.PI;
  lastZoneId = getSeaZone(me.x, curRegion).id;

  if (!sea3d) sea3d = createSea3D($("sea-canvas-wrap"), $("sea-labels"));
  sea3d.clearLabels();
  sea3d.setSeaRegion(curRegion);
  sea3d.setChaosMode(false);
  sea3d.setMyVisual(user.avatar || DEFAULT_AVATAR, user.swordLevel || 0, user.sword || null);
  sea3d.resize();
  startSeaBgm("normal", curRegion);
  setChaosWarn("");
  $("btn-sea-cast").className = "btn sea cast-btn"; $("btn-sea-cast").textContent = "🎣 찌 던지기";
  $("sea-tension-box").classList.add("hidden");
  bindSeaControls(); mountSeaChatToggle(); connectMultiplayer(); refreshSeaUI();
  const z0 = getSeaZone(me.x, curRegion);
  logSea(`${z0.icon} [${z0.name}] ${z0.desc}`);

  let last = performance.now();
  const loop = (now) => {
    if (!active) return;
    rafId = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (me.anim) { me.animT = (now - me.animStart) / me.animDur; if (me.animT >= 1) { me.anim = ""; me.animT = 0; } }
    if (me.sucking) { me.suckT = Math.min(1, (now - me.suckStart) / 1850); }

    if (chaosMode && !transitioning && !quizOpen) {
      if (chaosState.biting) {
        chaosState.tension = Math.max(0, chaosState.tension - 24 * dt);
        $("sea-tension-fill").style.width = `${Math.min(100, chaosState.tension)}%`;
        chaosBiteSec += dt;
        const left = Math.max(0, CHAOS_BITE_LIMIT - chaosBiteSec);
        if (left <= 3.5) setChaosWarn(`⚠️ 연타 지연! ${left.toFixed(1)}초 후 강제 귀환`);
        if (chaosBiteSec >= CHAOS_BITE_LIMIT) {
          exitChaosFever(curRegion === "east" ? "🧊 낚싯줄이 얼어붙어 동해안으로 귀환!" : "💀 심연 입질 방치 — 현실로 추방!");
        }
      } else if (!bobber.active) {
        chaosIdleSec += dt;
        const left = Math.max(0, CHAOS_IDLE_LIMIT - chaosIdleSec);
        if (left <= 4.0) setChaosWarn(`⚠️ 미투척 경고! ${left.toFixed(1)}초 안에 찌를 던지세요`);
        if (chaosIdleSec >= CHAOS_IDLE_LIMIT) {
          exitChaosFever(curRegion === "east" ? "🧊 한기에 잠겨 동해안으로 귀환!" : "💀 심연 방치 — 현실로 추방!");
        }
      }
    }

    const kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
    const ky = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
    const jMag = Math.hypot(joy.x, joy.y);
    const moveThresh = bobber.active ? 0.38 : 0.12;
    const ix = jMag > moveThresh ? joy.x : kx;
    const iy = jMag > moveThresh ? joy.y : ky;
    const zone = getSeaZone(me.x, curRegion), spd = 4.4 * zone.speed, vx = ix * spd, vz = iy * spd;

    if (Math.hypot(vx, vz) > 0.14 && !quizOpen && !me.sucking) {
      if (bobber.active && !chaosMode) {
        clearFishTimers(); bobber.active = false; bobber.biting = false; me.anim = "";
        $("btn-sea-cast").className = "btn sea cast-btn"; $("btn-sea-cast").textContent = "🎣 찌 던지기";
      }
      me.x = Math.max(PIER_BOUNDS.minX, Math.min(PIER_BOUNDS.maxX, me.x + vx * dt));
      me.z = Math.max(PIER_BOUNDS.minZ, Math.min(PIER_BOUNDS.maxZ, me.z + vz * dt));
      me.rot = Math.atan2(vx, vz); me.walk += dt * (zone.id === "mud" ? 8 : 13);
      sendPacket(vx, vz);

      const nextZone = getSeaZone(me.x, curRegion);
      if (nextZone.id !== lastZoneId) {
        lastZoneId = nextZone.id; updateZonePill();
        logSea(`${nextZone.icon} [${nextZone.name}] ${nextZone.desc}`);
      }
    } else me.walk = 0;

    const alpha = 1 - Math.exp(-16 * dt), sNow = Date.now() + timeOffset;
    remotes.forEach((p) => {
      const age = Math.max(0, Math.min(0.2, (sNow - p.t) / 1000));
      const tx = p.rx + p.vx * age, tz = p.rz + p.vz * age;
      p.x += (tx - p.x) * alpha; p.z += (tz - p.z) * alpha;
      p.walk = Math.hypot(p.vx, p.vz) > 0.2 || Math.hypot(tx - p.x, tz - p.z) > 0.06 ? (p.walk || 0) + dt * 12 : 0;
      if (p.anim) { p.animT = (p.animT || 0) + dt / (p.anim === "yank" ? 0.95 : 0.6); if (p.animT >= 1) { p.anim = ""; p.animT = 0; } }
      if (p.suck) { p.suckT = Math.min(1, (p.suckT || 0) + dt / 1.85); }
    });
    sea3d.render(now / 1000, dt, me, bobber, remotes);
  };
  rafId = requestAnimationFrame(loop);
}

export function leaveSea() {
  active = false; chaosMode = false; transitioning = false; quizOpen = false;
  cancelAnimationFrame(rafId); clearFishTimers(); stopSeaBgm();
  bobber.active = false; bobber.golden = false; bobber.biting = false; me.anim = "";
  if ($("chaos-quiz-modal")) $("chaos-quiz-modal").classList.add("hidden");
  if ($("suction-overlay")) $("suction-overlay").classList.add("hidden");
  setChaosWarn("");
  unsubList.forEach((u) => { try { u(); } catch (_) {} }); unsubList = [];
  if (myRef) { remove(myRef).catch(() => {}); myRef = null; }
  remotes.clear();
  if ($("sea-labels")) $("sea-labels").innerHTML = "";
}

// 기존 import 하위호환
export const enterWestSea = (user, onExit) => enterSea(user, onExit, "west");
export const leaveWestSea = leaveSea;
