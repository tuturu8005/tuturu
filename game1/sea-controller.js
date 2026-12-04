import { db, rtdb } from "./firebase-config.js";
import { ref, set, remove, onDisconnect, onValue, onChildAdded, onChildChanged, onChildRemoved } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { collection, addDoc, onSnapshot, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { saveUserData } from "./auth-rank.js";
import { getSeaEnvironment } from "./environment.js";
import { rollCatchFish, getRodUpgradeCost } from "./fish-data.js";
import { DEFAULT_AVATAR } from "./avatar-3d.js";
import { createSea3D, PIER_BOUNDS, getSeaZone } from "./sea-3d.js";
import { sendGlobalChat, showSeaNotice } from "./global-social.js";
import { runSuctionSequence, runBanishSequence, rollAbyssLoot, openChaosQuiz } from "./chaos-fever.js";

const $ = (id) => document.getElementById(id);

let sea3d = null, active = false, rafId = 0, initialized = false;
let curUser = null, onExitCb = null, lastZoneId = "";
let basket = [], biteTimer = null, goldenTimer = null, chatClearTimer = null;
let myRef = null, unsubList = [], lastSendAt = 0, pingMs = 0, timeOffset = 0;

let chaosMode = false, transitioning = false, fever = 0, chaosStreak = 0, quizOpen = false;
const chaosState = { biting: false, tension: 0 };

const joy = { x: 0, y: 0 }, keys = {};
const me = { nick: "", x: -8.5, z: 0.5, rot: Math.PI, walk: 0, swordLv: 0, chat: "" };
const bobber = { active: false, x: -8.5, golden: false };
const remotes = new Map();

function logSea(msg) { $("sea-log").textContent = msg; }

function updateZonePill() {
  const z = getSeaZone(me.x), env = getSeaEnvironment();
  $("sea-env").textContent = chaosMode
    ? "👁️ 혼돈 심연 피버"
    : `${z.icon} ${z.name} · ${env.tideName}`;
}

function refreshSeaUI() {
  if (!curUser) return;
  $("sea-gold").textContent = `${curUser.gold.toLocaleString()} G`;
  const rCost = getRodUpgradeCost(curUser.rodLevel || 1);
  $("btn-sea-rod").textContent = `⚡ 낚싯대 Lv.${curUser.rodLevel || 1} (${rCost.toLocaleString()}G)`;
  updateZonePill();
  $("sea-online").textContent = pingMs > 0 ? `접속 ${remotes.size + 1}명 (${pingMs}ms)` : `접속 ${remotes.size + 1}명`;
  $("sea-fever-label").textContent = chaosMode ? "🔥 CHAOS FEVER!" : `FEVER ${fever}%`;
  $("sea-fever-fill").style.width = `${chaosMode ? 100 : fever}%`;

  const box = $("sea-basket");
  if (!basket.length) {
    box.innerHTML = `<span style="font-size:11px;color:#94a3b8;padding:0 6px;">${chaosMode ? "심연 전리품이 여기 쌓입니다 (터치 판매)" : "어망이 비었습니다. 바다 쪽으로 가서 찌를 던져보세요!"}</span>`;
    return;
  }
  const total = basket.reduce((s, f) => s + f.price, 0);
  box.innerHTML = `<button id="btn-sell-all" class="sell-all-btn">💰 전체판매 +${total.toLocaleString()}G</button>` +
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

function sendPacket(vx, vz, force = false) {
  if (!myRef || !curUser) return;
  const now = performance.now();
  if (!force && now - lastSendAt < 50) return;
  lastSendAt = now;
  const pkt = {
    n: curUser.nickname, x: +me.x.toFixed(2), z: +me.z.toFixed(2),
    vx: +vx.toFixed(2), vz: +vz.toFixed(2), r: +me.rot.toFixed(2),
    cast: bobber.active ? 1 : 0, fever: chaosMode ? 1 : 0,
    lv: curUser.swordLevel || 0, sw: curUser.sword || null,
    av: curUser.avatar || DEFAULT_AVATAR, chat: me.chat || "", t: Date.now() + timeOffset
  };
  const t0 = performance.now();
  set(myRef, pkt).then(() => { if (!pingMs) { pingMs = Math.round(performance.now() - t0); refreshSeaUI(); } }).catch(() => {});
}

function connectMultiplayer() {
  remotes.clear();
  const safeKey = String(curUser.nickname).replace(/[.#$\[\]\/]/g, "_");
  const roomRef = ref(rtdb, "rooms/west_sea/players");
  myRef = ref(rtdb, `rooms/west_sea/players/${safeKey}`);

  unsubList.push(onValue(ref(rtdb, ".info/serverTimeOffset"), (s) => { timeOffset = s.val() || 0; }));
  unsubList.push(onValue(ref(rtdb, ".info/connected"), (s) => {
    if (s.val() === true) { onDisconnect(myRef).remove().catch(() => {}); sendPacket(0, 0, true); }
  }));

  const upsert = (snap) => {
    const k = snap.key; if (!k || k === safeKey) return;
    const d = snap.val(); if (!d) return;
    const prev = remotes.get(k);
    if (!prev) {
      remotes.set(k, { n: d.n || k, x: d.x || 0, z: d.z || 0, rx: d.x || 0, rz: d.z || 0, vx: d.vx || 0, vz: d.vz || 0, rot: d.r || 0, cast: !!d.cast, fever: !!d.fever, lv: d.lv || 0, sw: d.sw, av: d.av, chat: d.chat || "", walk: 0, t: d.t || Date.now() });
    } else {
      Object.assign(prev, { rx: d.x || 0, rz: d.z || 0, vx: d.vx || 0, vz: d.vz || 0, rot: d.r || 0, cast: !!d.cast, fever: !!d.fever, lv: d.lv || 0, sw: d.sw, av: d.av, chat: d.chat || "", t: d.t || Date.now() });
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

function triggerChaosFever(isAmbush = false) {
  if (chaosMode || transitioning || !active) return;
  transitioning = true;
  clearTimeout(biteTimer); clearTimeout(goldenTimer);
  bobber.active = false; bobber.golden = false;
  addDoc(collection(db, "west_sea_feed"), { type: "fever", nickname: curUser.nickname, createdAt: Date.now() }).catch(() => {});

  runSuctionSequence(isAmbush, () => {
    chaosMode = true; transitioning = false; fever = 100; chaosStreak = 0; quizOpen = false;
    chaosState.biting = false; chaosState.tension = 0;
    sea3d.setChaosMode(true);
    $("btn-sea-cast").className = "btn chaos-btn cast-btn"; $("btn-sea-cast").textContent = "🌀 차원 투척";
    logSea("👁️ 관측자: 심연에 온 걸 환영한다. 시험에서 틀리면 즉시 추방!");
    sendPacket(0, 0, true); refreshSeaUI();
  });
}

function exitChaosFever() {
  if (!chaosMode || transitioning) return;
  transitioning = true;
  bobber.active = false; chaosState.biting = false; quizOpen = false;
  $("sea-tension-box").classList.add("hidden");

  runBanishSequence(() => {
    chaosMode = false; transitioning = false; fever = 0;
    sea3d.setChaosMode(false);
    $("btn-sea-cast").className = "btn sea cast-btn"; $("btn-sea-cast").textContent = "🎣 찌 던지기";
    logSea("🌊 현실 서해안으로 복귀했습니다! (심연에서 번 골드는 모두 유지)");
    sendPacket(0, 0, true); refreshSeaUI();
  });
}

function handleCast() {
  if (transitioning || quizOpen) return;
  if (chaosMode) return handleChaosCast();
  if (bobber.golden) { clearTimeout(goldenTimer); bobber.golden = false; return completeCatch(true); }
  if (bobber.active) {
    bobber.active = false; clearTimeout(biteTimer);
    $("btn-sea-cast").className = "btn sea cast-btn"; $("btn-sea-cast").textContent = "🎣 찌 던지기";
    logSea("낚싯대를 거두었습니다."); sendPacket(0, 0, true); return;
  }
  if (me.z > -1.5) me.z = -3.2;
  me.rot = Math.PI;
  bobber.active = true; bobber.x = me.x; bobber.golden = false;
  $("btn-sea-cast").textContent = "⏸ 거두기";
  logSea(`🌊 [${getSeaZone(me.x).name}]에서 바다로 찌를 던졌습니다!`);
  sendPacket(0, 0, true); scheduleBite();
}

function scheduleBite() {
  const wait = Math.max(3200, 6800 - (curUser.rodLevel || 1) * 260 + Math.random() * 2200);
  biteTimer = setTimeout(() => {
    if (!active || !bobber.active || chaosMode) return;
    if (Math.random() < (fever >= 25 ? 0.14 : 0.05)) return triggerChaosFever(true);
    if (Math.random() < 0.38) {
      bobber.golden = true;
      $("btn-sea-cast").className = "btn cast-btn golden"; $("btn-sea-cast").textContent = "⚡ 지금 낚아채기!";
      logSea("✨ 황금 입질! 지금 버튼을 누르세요!");
      goldenTimer = setTimeout(() => { if (bobber.golden) { bobber.golden = false; completeCatch(false); } }, 3400);
    } else completeCatch(false);
  }, wait);
}

function completeCatch(isGolden) {
  const env = getSeaEnvironment(), zone = getSeaZone(me.x);
  const fish = rollCatchFish(env.season, env.isHighTide, (curUser.rodLevel || 1) + zone.rodBonus, isGolden);
  if (basket.length >= 6) basket.shift();
  basket.unshift(fish);
  fever = Math.min(100, fever + (fish.grade === "전설" ? 100 : fish.grade === "고급" || isGolden ? 38 : 25));
  $("btn-sea-cast").className = "btn sea cast-btn"; $("btn-sea-cast").textContent = "⏸ 거두기";
  logSea(`${fish.emoji} ${fish.name} (${fish.sizeCm}cm · ${fish.price.toLocaleString()}G) 낚음!`);
  addDoc(collection(db, "west_sea_feed"), { nickname: curUser.nickname, fishName: fish.name, grade: fish.grade, emoji: fish.emoji, sizeCm: fish.sizeCm, createdAt: Date.now() }).catch(() => {});
  refreshSeaUI();
  if (fever >= 100) return setTimeout(() => triggerChaosFever(false), 600);
  if (bobber.active) setTimeout(scheduleBite, 1100);
}

function handleChaosCast() {
  if (!bobber.active) {
    if (me.z > -1.5) me.z = -3.2;
    me.rot = Math.PI;
    bobber.active = true; bobber.x = me.x; chaosState.biting = false; chaosState.tension = 20;
    $("btn-sea-cast").textContent = "🔥 당기기!";
    logSea("🌀 심연의 균열로 찌를 던졌습니다...");
    biteTimer = setTimeout(() => {
      if (!active || !chaosMode || !bobber.active) return;
      chaosState.biting = true; $("sea-tension-box").classList.remove("hidden");
      logSea("⚡ 심연의 입질! 버튼을 미친 듯이 연타하세요!");
    }, 850 + Math.random() * 850);
  } else if (chaosState.biting) {
    chaosState.tension += 26 + (curUser.rodLevel || 1) * 3;
    if (chaosState.tension >= 100) {
      bobber.active = false; chaosState.biting = false;
      $("sea-tension-box").classList.add("hidden"); $("btn-sea-cast").textContent = "🌀 차원 투척";
      const loot = rollAbyssLoot(curUser.rodLevel || 1);
      if (basket.length >= 6) basket.shift();
      basket.unshift({ emoji: loot.icon, name: loot.name, price: loot.val, grade: "전설" });
      chaosStreak++;
      logSea(`🌀 심연 포획! ${loot.icon} [${loot.name}] (+${loot.val.toLocaleString()}G)`);
      refreshSeaUI();
      if (chaosStreak >= 2 || Math.random() < 0.45) {
        chaosStreak = 0; quizOpen = true;
        setTimeout(() => {
          if (!active || !chaosMode) return;
          openChaosQuiz(async (bonus) => {
            quizOpen = false; curUser.gold += bonus;
            logSea(`👁️ 관측자 시험 통과! 보너스 +${bonus.toLocaleString()}G (심연 유지)`);
            refreshSeaUI(); await saveUserData(curUser).catch(() => {});
          }, () => { quizOpen = false; exitChaosFever(); });
        }, 700);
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
  $("btn-sea-fever").onclick = () => triggerChaosFever(false);
  $("btn-sea-rod").onclick = async () => {
    const cost = getRodUpgradeCost(curUser.rodLevel || 1);
    if (curUser.gold < cost) return logSea(`💸 골드 부족! 낚싯대 강화에 ${cost.toLocaleString()}G 필요`);
    curUser.gold -= cost; curUser.rodLevel = (curUser.rodLevel || 1) + 1;
    logSea(`⚡ 낚싯대 Lv.${curUser.rodLevel} 강화 성공!`);
    refreshSeaUI(); await saveUserData(curUser).catch(() => {});
  };
  const sendChat = () => {
    const t = $("sea-chat-inp").value.trim(); if (!t) return;
    $("sea-chat-inp").value = "";
    me.chat = t.slice(0, 36);
    clearTimeout(chatClearTimer);
    chatClearTimer = setTimeout(() => { me.chat = ""; sendPacket(0, 0, true); }, 6500);
    sendPacket(0, 0, true);
    sendGlobalChat(curUser.nickname, me.chat);
  };
  $("btn-sea-chat").onclick = sendChat;
  $("sea-chat-inp").onkeydown = (e) => { if (e.key === "Enter") sendChat(); };
  $("btn-sea-back").onclick = () => { leaveWestSea(); if (onExitCb) onExitCb(); };
}

export function enterWestSea(user, onExit) {
  curUser = user; onExitCb = onExit;
  active = true; pingMs = 0; chaosMode = false; transitioning = false; quizOpen = false;
  bobber.active = false; bobber.golden = false;
  me.nick = user.nickname; me.swordLv = user.swordLevel || 0;
  me.x = -8.5 + (Math.random() - 0.5) * 3; me.z = 0.6; me.rot = Math.PI; me.chat = "";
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
    if (chaosMode && chaosState.biting) {
      chaosState.tension = Math.max(0, chaosState.tension - 24 * dt);
      $("sea-tension-fill").style.width = `${Math.min(100, chaosState.tension)}%`;
    }
    const kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
    const ky = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
    const ix = Math.abs(joy.x) > 0.08 ? joy.x : kx, iy = Math.abs(joy.y) > 0.08 ? joy.y : ky;
    const zone = getSeaZone(me.x);
    const spd = 4.4 * zone.speed;
    const vx = ix * spd, vz = iy * spd;

    if (Math.hypot(vx, vz) > 0.12 && !quizOpen) {
      if (bobber.active && !chaosMode) { bobber.active = false; clearTimeout(biteTimer); clearTimeout(goldenTimer); $("btn-sea-cast").className = "btn sea cast-btn"; $("btn-sea-cast").textContent = "🎣 찌 던지기"; }
      me.x = Math.max(PIER_BOUNDS.minX, Math.min(PIER_BOUNDS.maxX, me.x + vx * dt));
      me.z = Math.max(PIER_BOUNDS.minZ, Math.min(PIER_BOUNDS.maxZ, me.z + vz * dt));
      me.rot = Math.atan2(vx, vz); me.walk += dt * (zone.id === "mud" ? 8 : 13);
      sendPacket(vx, vz);

      const nextZone = getSeaZone(me.x);
      if (nextZone.id !== lastZoneId) {
        lastZoneId = nextZone.id;
        updateZonePill();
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
    });
    sea3d.render(now / 1000, dt, me, bobber, remotes);
  };
  rafId = requestAnimationFrame(loop);
}

export function leaveWestSea() {
  active = false; chaosMode = false; transitioning = false; quizOpen = false;
  cancelAnimationFrame(rafId); clearTimeout(biteTimer); clearTimeout(goldenTimer);
  bobber.active = false; bobber.golden = false;
  $("chaos-quiz-modal").classList.add("hidden");
  $("suction-overlay").classList.add("hidden");
  unsubList.forEach((u) => { try { u(); } catch (_) {} }); unsubList = [];
  if (myRef) { remove(myRef).catch(() => {}); myRef = null; }
  remotes.clear(); $("sea-labels").innerHTML = "";
}
