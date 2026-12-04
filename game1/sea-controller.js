import { db, rtdb } from "./firebase-config.js";
import { ref, set, remove, onDisconnect, onValue, onChildAdded, onChildChanged, onChildRemoved, runTransaction } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { collection, addDoc, onSnapshot, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { saveUserData } from "./auth-rank.js";
import { getSeaEnvironment } from "./environment.js";
import { rollCatchFish, getRodUpgradeCost } from "./fish-data.js";
import { DEFAULT_AVATAR } from "./avatar-3d.js";
import { createSea3D, PIER_BOUNDS, getSeaZone } from "./sea-3d.js";
import { sendGlobalChat, showSeaNotice } from "./global-social.js";
import { runSuctionSequence, runBanishSequence, rollAbyssLoot, openChaosQuiz } from "./chaos-fever.js";

const $ = (id) => document.getElementById(id);

const MAX_BAG_CAP = 50;
const BAG_UPGRADE_COSTS = [50000, 120000, 250000, 500000, 1000000, 2000000, 3500000, 5500000, 8000000];
const CAST_MS = 600, YANK_MS = 950;

let sea3d = null, active = false, rafId = 0, initialized = false;
let curUser = null, onExitCb = null, lastZoneId = "";
let basket = [], biteTimer = null, goldenTimer = null, recastTimer = null, splashTimer = null, chatClearTimer = null;
let myRef = null, groupFeverRef = null, unsubList = [], lastSendAt = 0, pingMs = 0, timeOffset = 0;

// A안(히든 개인 게이지) + B안(1/4 속도 공용 단체 게이지)
let chaosMode = false, transitioning = false, personalFever = 0, groupFeverVal = 0, lastWaveId = null;
let chaosStreak = 0, quizOpen = false;
const chaosState = { biting: false, tension: 0 };

const joy = { x: 0, y: 0 }, keys = {};
const me = { nick: "", x: -8.5, z: 0.5, rot: Math.PI, walk: 0, swordLv: 0, chat: "", anim: "", animStart: 0, animDur: 600, animT: 0, catchCol: 0x38bdf8 };
const bobber = { active: false, x: -8.5, golden: false, biting: false };
const remotes = new Map();

let sfxCtx = null;
function playSeaSfx(type) {
  try {
    if (!sfxCtx) sfxCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (sfxCtx.state === "suspended") sfxCtx.resume();
    const t = sfxCtx.currentTime, o = sfxCtx.createOscillator(), g = sfxCtx.createGain();
    o.type = type === "splash" ? "sine" : "triangle";
    o.frequency.setValueAtTime(type === "cast" ? 220 : type === "splash" ? 340 : 440, t);
    o.frequency.exponentialRampToValueAtTime(type === "cast" ? 520 : type === "splash" ? 110 : 880, t + 0.15);
    g.gain.setValueAtTime(0.1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    o.connect(g); g.connect(sfxCtx.destination); o.start(t); o.stop(t + 0.18);
  } catch (_) {}
}

function getBagCap() { return Math.max(5, Math.min(MAX_BAG_CAP, (curUser && curUser.bagCap) || 5)); }
function getBagCost(cap) { return cap >= MAX_BAG_CAP ? 0 : (BAG_UPGRADE_COSTS[Math.floor((cap - 5) / 5)] || 8000000); }
function logSea(msg) { $("sea-log").textContent = msg; }
function clearFishTimers() { clearTimeout(biteTimer); clearTimeout(goldenTimer); clearTimeout(recastTimer); clearTimeout(splashTimer); }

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
  const z = getSeaZone(me.x), env = getSeaEnvironment();
  $("sea-env").textContent = chaosMode ? "👁️ 혼돈 심연 낚시터" : `${z.icon} ${z.name} · ${env.tideName}`;
}

function refreshSeaUI() {
  if (!curUser) return;
  const cap = getBagCap(), bagCost = getBagCost(cap);
  const chaosUsers = getChaosMembers();
  const sameCount = chaosMode ? chaosUsers.length : (remotes.size + 1 - chaosUsers.length);

  $("sea-gold").textContent = `${curUser.gold.toLocaleString()} G`;
  const rCost = getRodUpgradeCost(curUser.rodLevel || 1);
  $("btn-sea-rod").textContent = `⚡ 낚싯대 Lv.${curUser.rodLevel || 1} (${rCost.toLocaleString()}G)`;
  $("btn-sea-bag").innerHTML = cap >= MAX_BAG_CAP
    ? `🎒 어망 ${basket.length}/${cap}<small>MAX 확장 완료</small>`
    : `🎒 어망 ${basket.length}/${cap}<small>+5 확장 ${bagCost.toLocaleString()}G</small>`;
  updateZonePill();

  const pingTxt = pingMs > 0 ? ` (${pingMs}ms)` : "";
  $("sea-online").textContent = chaosMode ? `👁️ 심연 ${sameCount}명${pingTxt}` : `접속 ${sameCount}명${pingTxt}`;
  $("sea-fever-label").textContent = chaosMode ? "🔥 CHAOS FEVER!" : `🌀 공용 심연 ${groupFeverVal.toFixed(1)}%`;
  $("sea-fever-fill").style.width = `${chaosMode ? 100 : Math.min(100, groupFeverVal)}%`;

  // 심연 내부 실시간 명단 (바깥에서도, 안에서도 누가 있는지 실시간 확인)
  const whoEl = $("sea-chaos-who");
  if (chaosUsers.length > 0) {
    const preview = chaosUsers.slice(0, 5).join(", ") + (chaosUsers.length > 5 ? ` 외 ${chaosUsers.length - 5}명` : "");
    whoEl.textContent = `👁️ 혼돈 접속중 (${chaosUsers.length}명): ${preview}`;
    whoEl.classList.remove("hidden");
  } else {
    whoEl.classList.add("hidden");
  }

  const box = $("sea-basket");
  if (!basket.length) {
    box.innerHTML = `<span style="font-size:11px;color:#94a3b8;padding:0 6px;">${chaosMode ? "심연 전리품이 여기 쌓입니다" : `어망 (0/${cap}) · 바다 쪽에서 찌를 던져보세요!`}</span>`;
    return;
  }
  const total = basket.reduce((s, f) => s + f.price, 0);
  box.innerHTML = `<button id="btn-sell-all" class="sell-all-btn">💰 전체판매 (${basket.length}/${cap}) +${total.toLocaleString()}G</button>` +
    basket.map((f, i) => `<button class="fish-chip ${f.grade === "전설" ? "legend" : f.grade === "고급" ? "rare" : ""}" data-idx="${i}">
      <span>${f.emoji} ${f.name}</span><b>+${f.price.toLocaleString()}G</b></button>`).join("");

  $("btn-sell-all").onclick = async () => {
    curUser.gold += total; basket = [];
    logSea(`💰 어망 일괄 판매 완료! +${total.toLocaleString()}G 획득!`);
    refreshSeaUI(); await saveUserData(curUser).catch(() => {});
  };
  box.querySelectorAll(".fish-chip").forEach((btn) => {
    btn.onclick = async () => {
      const f = basket.splice(Number(btn.dataset.idx), 1)[0]; if (!f) return;
      curUser.gold += f.price;
      logSea(`💰 ${f.emoji} ${f.name} 판매 (+${f.price.toLocaleString()}G)`);
      refreshSeaUI(); await saveUserData(curUser).catch(() => {});
    };
  });
}

function addGroupFever(amount) {
  if (!groupFeverRef || amount <= 0) return;
  runTransaction(groupFeverRef, (cur) => {
    const d = cur || { val: 0, waveId: 0 };
    const next = +(Number(d.val || 0) + amount).toFixed(2);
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
    cast: bobber.active ? 1 : 0, fever: chaosMode ? 1 : 0,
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
  const roomRef = ref(rtdb, "rooms/west_sea/players");
  myRef = ref(rtdb, `rooms/west_sea/players/${safeKey}`);
  groupFeverRef = ref(rtdb, "rooms/west_sea/groupFever");

  unsubList.push(onValue(ref(rtdb, ".info/serverTimeOffset"), (s) => { timeOffset = s.val() || 0; }));
  unsubList.push(onValue(ref(rtdb, ".info/connected"), (s) => {
    if (s.val() === true) { onDisconnect(myRef).remove().catch(() => {}); sendPacket(0, 0, true); }
  }));

  // B안 공용 심연 게이지 실시간 구독 (100% 도달 시 서해안 일반 유저 전원 동시 혼돈 진입)
  unsubList.push(onValue(groupFeverRef, (snap) => {
    const d = snap.val() || { val: 0, waveId: 0 };
    groupFeverVal = Number(d.val || 0);
    if (lastWaveId === null) lastWaveId = d.waveId || 0;
    else if (d.waveId && d.waveId !== lastWaveId) {
      lastWaveId = d.waveId;
      if (active && !chaosMode && !transitioning) {
        showSeaNotice("🌌 공용 심연 100%! 서해안 전원 혼돈으로 끌려 들어갑니다!", "brk", 5500);
        triggerChaosFever(true, true);
      }
    }
    refreshSeaUI();
  }));

  const upsert = (snap) => {
    const k = snap.key; if (!k || k === safeKey) return;
    const d = snap.val(); if (!d) return;
    const prev = remotes.get(k);
    const animChanged = d.an && (!prev || prev.ant !== d.ant);
    if (!prev) {
      remotes.set(k, { n: d.n || k, x: d.x || 0, z: d.z || 0, rx: d.x || 0, rz: d.z || 0, vx: d.vx || 0, vz: d.vz || 0, rot: d.r || 0, cast: !!d.cast, fever: !!d.fever, anim: d.an || "", ant: d.ant || 0, animT: 0, lv: d.lv || 0, sw: d.sw, av: d.av, chat: d.chat || "", walk: 0, t: d.t || Date.now() });
    } else {
      Object.assign(prev, { rx: d.x || 0, rz: d.z || 0, vx: d.vx || 0, vz: d.vz || 0, rot: d.r || 0, cast: !!d.cast, fever: !!d.fever, lv: d.lv || 0, sw: d.sw, av: d.av, chat: d.chat || "", t: d.t || Date.now() });
      if (animChanged) { prev.anim = d.an; prev.ant = d.ant; prev.animT = 0; }
    }
    refreshSeaUI();
  };
  unsubList.push(onChildAdded(roomRef, upsert));
  unsubList.push(onChildChanged(roomRef, upsert));
  unsubList.push(onChildRemoved(roomRef, (s) => { remotes.delete(s.key); refreshSeaUI(); }));

  let lastFeedId = null;
  unsubList.push(onSnapshot(query(collection(db, "west_sea_feed"), orderBy("createdAt", "desc"), limit(1)), (snap) => {
    snap.forEach((d) => {
      if (d.id === lastFeedId) return; lastFeedId = d.id;
      const it = d.data();
      if (Date.now() - (it.createdAt || 0) > 9000) return;
      if (it.type === "fever") showSeaNotice(`⚠️ [${it.nickname}]이(가) 심연 아래로 끌려 내려갔습니다!`, "brk", 4500);
      else if (it.fishName) showSeaNotice(`${it.emoji} [${it.nickname}] ${it.fishName} (${it.sizeCm}cm)`, it.grade === "전설" ? "t3" : "t2", 3000);
    });
  }));
}

function triggerChaosFever(isAmbush = false, isGroupWave = false) {
  if (chaosMode || transitioning || !active) return;
  transitioning = true; clearFishTimers();
  bobber.active = false; bobber.golden = false; bobber.biting = false; me.anim = "";
  if (!isGroupWave) {
    personalFever = 0;
    addDoc(collection(db, "west_sea_feed"), { type: "fever", nickname: curUser.nickname, createdAt: Date.now() }).catch(() => {});
  }

  runSuctionSequence(isAmbush, () => {
    chaosMode = true; transitioning = false; chaosStreak = 0; quizOpen = false;
    chaosState.biting = false; chaosState.tension = 0;
    sea3d.setChaosMode(true);
    $("btn-sea-cast").className = "btn chaos-btn cast-btn"; $("btn-sea-cast").textContent = "🌀 차원 투척";
    logSea(isGroupWave ? "🌌 단체 심연 공명 발동! 혼돈에 들어온 동료들과 함께 버티세요!" : "👁️ 관측자: 심연에 온 걸 환영한다. 시험에서 틀리면 즉시 추방!");
    sendPacket(0, 0, true); refreshSeaUI();
  });
}

function exitChaosFever() {
  if (!chaosMode || transitioning) return;
  transitioning = true; clearFishTimers();
  bobber.active = false; bobber.biting = false; chaosState.biting = false; quizOpen = false; me.anim = "";
  $("sea-tension-box").classList.add("hidden");

  runBanishSequence(() => {
    chaosMode = false; transitioning = false;
    sea3d.setChaosMode(false);
    $("btn-sea-cast").className = "btn sea cast-btn"; $("btn-sea-cast").textContent = "🎣 찌 던지기";
    logSea("🌊 현실 서해안으로 복귀했습니다! (심연 전리품·골드 모두 유지)");
    sendPacket(0, 0, true); refreshSeaUI();
  });
}

function throwSeaLine(isRecast = false) {
  if (!active || chaosMode) return;
  if (basket.length >= getBagCap()) {
    bobber.active = false;
    $("btn-sea-cast").className = "btn sea cast-btn"; $("btn-sea-cast").textContent = "🎣 찌 던지기";
    logSea(`🎒 어망 가득 참 (${basket.length}/${getBagCap()})! 판매하거나 +5 확장 후 다시 던지세요.`);
    sendPacket(0, 0, true); return;
  }
  if (me.z > -1.5) me.z = -3.2;
  me.rot = Math.PI;
  bobber.active = true; bobber.x = me.x; bobber.golden = false; bobber.biting = false;
  $("btn-sea-cast").className = "btn sea cast-btn"; $("btn-sea-cast").textContent = "⏸ 거두기";
  playSeaSfx("cast"); startAnim("cast", CAST_MS);
  splashTimer = setTimeout(() => { if (active && bobber.active) { sea3d.triggerSplash(bobber.x); playSeaSfx("splash"); } }, 460);
  logSea(isRecast ? `🎣 휙! [${getSeaZone(me.x).name}] 바다로 다시 찌를 던졌습니다!` : `🌊 휙! [${getSeaZone(me.x).name}]에서 찌를 던졌습니다!`);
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
  const wait = Math.max(3200, 6600 - (curUser.rodLevel || 1) * 260 + Math.random() * 2100);
  biteTimer = setTimeout(() => {
    if (!active || !bobber.active || chaosMode) return;
    if (Math.random() < (personalFever >= 50 ? 0.04 : 0.015)) return triggerChaosFever(true, false);
    if (Math.random() < 0.38) {
      bobber.golden = true; bobber.biting = true;
      $("btn-sea-cast").className = "btn cast-btn golden"; $("btn-sea-cast").textContent = "⚡ 지금 낚아채기!";
      logSea("✨ 황금 입질! 지금 버튼을 누르세요!");
      goldenTimer = setTimeout(() => { if (bobber.golden) { bobber.golden = false; completeCatch(false); } }, 3400);
    } else completeCatch(false);
  }, wait);
}

function completeCatch(isGolden) {
  const env = getSeaEnvironment(), zone = getSeaZone(me.x), cap = getBagCap();
  const fish = rollCatchFish(env.season, env.isHighTide, (curUser.rodLevel || 1) + zone.rodBonus, isGolden);
  const catchCol = fish.grade === "전설" ? 0xfde047 : fish.grade === "고급" ? 0x38bdf8 : 0x94a3b8;
  bobber.biting = false;

  sea3d.triggerSplash(bobber.x); playSeaSfx("catch"); startAnim("yank", YANK_MS, catchCol);
  if (basket.length < cap) basket.unshift(fish);

  // A안(히든 개인): 일반 +2 / 고급·황금 +5 / 전설 +15  |  B안(공용): 정확히 1/4 가산
  const gain = fish.grade === "전설" ? 15 : (fish.grade === "고급" || isGolden) ? 5 : 2;
  personalFever = Math.min(100, personalFever + gain);
  addGroupFever(gain / 4);

  $("btn-sea-cast").className = "btn sea cast-btn"; $("btn-sea-cast").textContent = "⏸ 거두기";
  logSea(`🎣 낚아챘다! ${fish.emoji} ${fish.name} (${fish.sizeCm}cm · +${fish.price.toLocaleString()}G)`);
  addDoc(collection(db, "west_sea_feed"), { nickname: curUser.nickname, fishName: fish.name, grade: fish.grade, emoji: fish.emoji, sizeCm: fish.sizeCm, createdAt: Date.now() }).catch(() => {});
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
  if (!bobber.active) {
    if (me.z > -1.5) me.z = -3.2;
    me.rot = Math.PI;
    bobber.active = true; bobber.x = me.x; bobber.biting = false; chaosState.biting = false; chaosState.tension = 20;
    $("btn-sea-cast").textContent = "🔥 당기기!";
    playSeaSfx("cast"); startAnim("cast", CAST_MS);
    splashTimer = setTimeout(() => { if (active && bobber.active) sea3d.triggerSplash(bobber.x); }, 450);
    logSea("🌀 심연의 균열로 찌를 던졌습니다...");
    biteTimer = setTimeout(() => {
      if (!active || !chaosMode || !bobber.active) return;
      chaosState.biting = true; bobber.biting = true; $("sea-tension-box").classList.remove("hidden");
      logSea("⚡ 심연의 입질! 버튼을 미친 듯이 연타하세요!");
    }, 850 + Math.random() * 850);
  } else if (chaosState.biting) {
    chaosState.tension += 26 + (curUser.rodLevel || 1) * 3;
    if (chaosState.tension >= 100) {
      bobber.active = false; bobber.biting = false; chaosState.biting = false;
      $("sea-tension-box").classList.add("hidden"); $("btn-sea-cast").textContent = "🌀 차원 투척";
      const loot = rollAbyssLoot(curUser.rodLevel || 1);
      sea3d.triggerSplash(bobber.x); playSeaSfx("catch"); startAnim("yank", YANK_MS, 0xe879f9);
      if (basket.length < getBagCap()) {
        basket.unshift({ emoji: loot.icon, name: loot.name, price: loot.val, grade: "전설" });
        logSea(`🌀 심연 포획! ${loot.icon} [${loot.name}] (+${loot.val.toLocaleString()}G)`);
      } else {
        curUser.gold += loot.val;
        logSea(`🌀 어망 가득 참 → [${loot.name}] 즉시 정산 (+${loot.val.toLocaleString()}G)`);
        saveUserData(curUser).catch(() => {});
      }
      chaosStreak++; refreshSeaUI();
      if (chaosStreak >= 2 || Math.random() < 0.45) {
        chaosStreak = 0; quizOpen = true;
        setTimeout(() => {
          if (!active || !chaosMode) return;
          openChaosQuiz(async (bonus) => {
            quizOpen = false; curUser.gold += bonus;
            logSea(`👁️ 관측자 시험 통과! 보너스 +${bonus.toLocaleString()}G`);
            refreshSeaUI(); await saveUserData(curUser).catch(() => {});
          }, () => { quizOpen = false; exitChaosFever(); });
        }, YANK_MS + 50);
      }
    }
  } else { bobber.active = false; $("btn-sea-cast").textContent = "🌀 차원 투척"; }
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
  $("btn-sea-fever").onclick = () => triggerChaosFever(false, false);
  $("sea-chaos-who").onclick = () => {
    const list = getChaosMembers();
    if (list.length) alert(`👁️ 현재 혼돈 심연 접속자 (${list.length}명)\n\n${list.join(", ")}`);
  };
  $("btn-sea-rod").onclick = async () => {
    const cost = getRodUpgradeCost(curUser.rodLevel || 1);
    if (curUser.gold < cost) return logSea(`💸 골드 부족! 낚싯대 강화에 ${cost.toLocaleString()}G 필요`);
    curUser.gold -= cost; curUser.rodLevel = (curUser.rodLevel || 1) + 1;
    logSea(`⚡ 낚싯대 Lv.${curUser.rodLevel} 강화 성공!`);
    refreshSeaUI(); await saveUserData(curUser).catch(() => {});
  };
  $("btn-sea-bag").onclick = async () => {
    const cap = getBagCap(), cost = getBagCost(cap);
    if (cap >= MAX_BAG_CAP) return logSea("🎒 어망이 이미 최대 크기(50칸)입니다!");
    if (curUser.gold < cost) return logSea(`💸 골드 부족! 어망 +5 확장에 ${cost.toLocaleString()}G 필요`);
    if (!confirm(`어망을 ${cap}칸 → ${cap + 5}칸으로 확장할까요?\n비용: ${cost.toLocaleString()} G`)) return;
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
  $("btn-sea-back").onclick = () => { leaveWestSea(); if (onExitCb) onExitCb(); };
}

export function enterWestSea(user, onExit) {
  curUser = user; curUser.bagCap = Math.max(5, Math.min(MAX_BAG_CAP, curUser.bagCap || 5));
  onExitCb = onExit; active = true; pingMs = 0; chaosMode = false; transitioning = false; quizOpen = false;
  bobber.active = false; bobber.golden = false; bobber.biting = false;
  me.nick = user.nickname; me.swordLv = user.swordLevel || 0; me.anim = ""; me.chat = "";
  me.x = -8.5 + (Math.random() - 0.5) * 3; me.z = 0.6; me.rot = Math.PI;
  lastZoneId = getSeaZone(me.x).id;

  if (!sea3d) sea3d = createSea3D($("sea-canvas-wrap"), $("sea-labels"));
  sea3d.setChaosMode(false);
  sea3d.setMyVisual(user.avatar || DEFAULT_AVATAR, user.swordLevel || 0, user.sword || null);
  sea3d.resize();
  $("btn-sea-cast").className = "btn sea cast-btn"; $("btn-sea-cast").textContent = "🎣 찌 던지기";
  $("sea-tension-box").classList.add("hidden");
  bindSeaControls(); connectMultiplayer(); refreshSeaUI();

  let last = performance.now();
  const loop = (now) => {
    if (!active) return;
    rafId = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (me.anim) { me.animT = (now - me.animStart) / me.animDur; if (me.animT >= 1) { me.anim = ""; me.animT = 0; } }
    if (chaosMode && chaosState.biting) {
      chaosState.tension = Math.max(0, chaosState.tension - 24 * dt);
      $("sea-tension-fill").style.width = `${Math.min(100, chaosState.tension)}%`;
    }
    const kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
    const ky = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
    const ix = Math.abs(joy.x) > 0.08 ? joy.x : kx, iy = Math.abs(joy.y) > 0.08 ? joy.y : ky;
    const zone = getSeaZone(me.x), spd = 4.4 * zone.speed, vx = ix * spd, vz = iy * spd;

    if (Math.hypot(vx, vz) > 0.12 && !quizOpen) {
      if (bobber.active && !chaosMode) {
        clearFishTimers(); bobber.active = false; bobber.biting = false; me.anim = "";
        $("btn-sea-cast").className = "btn sea cast-btn"; $("btn-sea-cast").textContent = "🎣 찌 던지기";
      }
      me.x = Math.max(PIER_BOUNDS.minX, Math.min(PIER_BOUNDS.maxX, me.x + vx * dt));
      me.z = Math.max(PIER_BOUNDS.minZ, Math.min(PIER_BOUNDS.maxZ, me.z + vz * dt));
      me.rot = Math.atan2(vx, vz); me.walk += dt * (zone.id === "mud" ? 8 : 13);
      sendPacket(vx, vz);

      const nextZone = getSeaZone(me.x);
      if (nextZone.id !== lastZoneId) {
        lastZoneId = nextZone.id; updateZonePill();
        if (nextZone.id === "mud") logSea("🦀 서해 갯벌 진입! 질퍽해서 발걸음이 살짝 느려집니다.");
        else if (nextZone.id === "rock") logSea("🪨 바위치기 갯바위 진입! 희귀 어종 확률 +1 보너스!");
        else logSea("⚓ 부둣가 선착장에 도착했습니다.");
      }
    } else me.walk = 0;

    const alpha = 1 - Math.exp(-16 * dt), sNow = Date.now() + timeOffset;
    remotes.forEach((p) => {
      const age = Math.max(0, Math.min(0.2, (sNow - p.t) / 1000));
      const tx = p.rx + p.vx * age, tz = p.rz + p.vz * age;
      p.x += (tx - p.x) * alpha; p.z += (tz - p.z) * alpha;
      p.walk = Math.hypot(p.vx, p.vz) > 0.2 || Math.hypot(tx - p.x, tz - p.z) > 0.06 ? (p.walk || 0) + dt * 12 : 0;
      if (p.anim) { p.animT = (p.animT || 0) + dt / (p.anim === "yank" ? 0.95 : 0.6); if (p.animT >= 1) { p.anim = ""; p.animT = 0; } }
    });
    sea3d.render(now / 1000, dt, me, bobber, remotes);
  };
  rafId = requestAnimationFrame(loop);
}

export function leaveWestSea() {
  active = false; chaosMode = false; transitioning = false; quizOpen = false;
  cancelAnimationFrame(rafId); clearFishTimers();
  bobber.active = false; bobber.golden = false; bobber.biting = false; me.anim = "";
  $("chaos-quiz-modal").classList.add("hidden"); $("suction-overlay").classList.add("hidden");
  unsubList.forEach((u) => { try { u(); } catch (_) {} }); unsubList = [];
  if (myRef) { remove(myRef).catch(() => {}); myRef = null; }
  remotes.clear(); $("sea-labels").innerHTML = "";
}
