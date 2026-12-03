import { db } from "./firebase-config.js";
import { doc, setDoc, deleteDoc, updateDoc, collection, addDoc, onSnapshot, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { loginOrRegister } from "./auth-rank.js";
import { rollCatchFish, getRodUpgradeCost } from "./fish-data.js";
import { DIMENSIONS, rollChaosCatch } from "./chaos-db.js";
import { initChaosShader } from "./chaos-shader.js";
import { playSplash, playChaosAlarm } from "./chaos-audio.js";
import { executeMetaGimmick, startCosmicBoss, hitBoss, triggerAiSpeak } from "./meta-hack.js";
import { triggerShapeQuiz } from "./chaos-quiz.js";
import { SEA_WORLD, getSeaZone, renderSeaWorld } from "./scene-sea.js";
import { renderChaosWorld, spawnChaosBurst, triggerBossHitFlash } from "./scene-chaos.js";
import { runSuctionSequence, runBanishSequence } from "./fever-fx.js";

const $ = (id) => document.getElementById(id);
const bgC = $("shader-bg"), wC = $("world-canvas"), fxC = $("fx-overlay");
const ctx = wC.getContext("2d"), fxCtx = fxC.getContext("2d");

let mode = "normal", transitioning = false, isGuest = false;
let user = { nickname: "서해낚시꾼", gold: 1000, rodLevel: 1 };
let fever = 0, luckBuff = 0, joyX = 0, quizPending = false, chaosCatchStreak = 0;
let seaBasket = [], biteTimer = null, goldenTimer = null;

const player = { nick: "서해낚시꾼", x: 260, nx: 0.5, dir: 1, walkPhase: 0 };
const seaBobber = { active: false, x: 310, golden: false, sink: 0 };
const chaosState = { gold: 1000, rodLv: 1, dim: 0, chaos: 0.25, sanity: 100, bag: [] };
const chaosBobber = { active: false, biting: false, tension: 0 };
const others = new Map();

function resizeAll() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  bgC.width = window.innerWidth; bgC.height = window.innerHeight;
  [wC, fxC].forEach((c) => {
    c.width = window.innerWidth * dpr; c.height = window.innerHeight * dpr;
    c.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
  });
}
resizeAll(); window.addEventListener("resize", resizeAll); initChaosShader(bgC);

// 로그인 처리 (localStorage 자동채움 + 게스트 지원)
$("inp-nick").value = localStorage.getItem("tuturu_nick") || "";
$("btn-login").onclick = async () => {
  try {
    const res = await loginOrRegister($("inp-nick").value, $("inp-pw").value);
    user = res.user; isGuest = false;
    localStorage.setItem("tuturu_nick", user.nickname);
    startGame();
  } catch (e) { $("login-err").textContent = e.message; }
};
$("btn-guest").onclick = () => {
  isGuest = true;
  user = { nickname: "방랑자" + Math.floor(10 + Math.random() * 89), gold: 1000, rodLevel: 1 };
  startGame();
};

function startGame() {
  $("login-modal").classList.add("hidden");
  player.nick = user.nickname;
  chaosState.gold = user.gold; chaosState.rodLv = user.rodLevel || 1;
  initMultiplayer(); bindInputs(); refreshUI();
  let last = performance.now();
  (function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    tickAndRender(now / 1000, dt);
  })(last);
}

async function saveUser() {
  if (isGuest) return;
  try { await updateDoc(doc(db, "game1_users", user.nickname), { gold: user.gold, rodLevel: user.rodLevel }); } catch (_) {}
}

function logFeed(msg) { $("log-feed").textContent = msg; }

function showTicker(text, type = "common") {
  const el = $("catch-ticker");
  el.className = `catch-ticker show ${type}`;
  el.textContent = text;
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), type === "horror" || type === "legend" ? 5500 : 2600);
}

// 멀티플레이 동기화 (다른 유저의 피버 흡입 상태까지 실시간 공유)
function initMultiplayer() {
  const myRef = doc(db, "west_sea_presence", user.nickname);
  const push = () => setDoc(myRef, { nickname: user.nickname, x: Math.round(player.x), dir: player.dir, fever: mode === "chaos" || transitioning, lastSeen: Date.now() }).catch(() => {});
  push(); setInterval(push, 1500);
  window.addEventListener("beforeunload", () => deleteDoc(myRef).catch(() => {}));

  onSnapshot(collection(db, "west_sea_presence"), (snap) => {
    const now = Date.now(), alive = new Set();
    snap.forEach((d) => {
      const v = d.data();
      if (now - (v.lastSeen || 0) > 45000) return;
      alive.add(v.nickname);
      if (v.nickname === user.nickname) return;
      const p = others.get(v.nickname) || { x: v.x || 260, tx: v.x || 260, dir: 1, fever: false };
      p.tx = v.x || 260; p.dir = v.dir || 1; p.fever = !!v.fever;
      others.set(v.nickname, p);
    });
    for (const k of others.keys()) if (!alive.has(k)) others.delete(k);
    $("online-count").textContent = Math.max(1, alive.size);
  });

  let lastFeed = null;
  onSnapshot(query(collection(db, "west_sea_feed"), orderBy("createdAt", "desc"), limit(1)), (snap) => {
    snap.forEach((d) => {
      if (d.id === lastFeed) return; lastFeed = d.id;
      const it = d.data();
      if (Date.now() - (it.createdAt || 0) > 10000) return;
      if (it.type === "fever") showTicker(`⚠️ [${it.nickname}]이(가) 혼돈의 심연에 삼켜졌습니다!`, "horror");
      else showTicker(`${it.emoji} [${it.nickname}] ${it.fishName} (${it.sizeCm}cm)`, it.grade === "전설" ? "legend" : it.grade === "고급" ? "rare" : "common");
    });
  });

  onSnapshot(query(collection(db, "west_sea_chat"), orderBy("createdAt", "desc"), limit(1)), (snap) => {
    snap.forEach((d) => { const m = d.data(); if (Date.now() - (m.createdAt || 0) < 12000) logFeed(`💬 ${m.nickname}: ${m.text}`); });
  });
}

// 모드 전환: 일반 -> 혼돈 피버 (복합형 발동)
function triggerChaosFever(isAmbush = false) {
  if (mode === "chaos" || transitioning) return;
  transitioning = true;
  clearTimeout(biteTimer); clearTimeout(goldenTimer);
  seaBobber.active = false; seaBobber.golden = false;
  addDoc(collection(db, "west_sea_feed"), { type: "fever", nickname: user.nickname, createdAt: Date.now() }).catch(() => {});
  setDoc(doc(db, "west_sea_presence", user.nickname), { nickname: user.nickname, x: Math.round(player.x), dir: player.dir, fever: true, lastSeen: Date.now() }).catch(() => {});

  runSuctionSequence(isAmbush, () => {
    mode = "chaos"; transitioning = false; fever = 100; quizPending = false; chaosCatchStreak = 0;
    chaosState.gold = user.gold; chaosState.rodLv = user.rodLevel; chaosState.sanity = 100; chaosState.chaos = 0.35;
    document.body.className = "mode-chaos";
    $("sanity-bar").classList.remove("hidden"); $("btn-alchemy").classList.remove("hidden"); $("fever-wrap").classList.add("hidden");
    $("btn-cast").className = "act-btn primary"; $("btn-cast").textContent = "🎣 차원 투척";
    triggerAiSpeak("👁️ 관측자: 혼돈의 피버에 온 걸 환영한다. 단 한 번이라도 시험에 틀리면 끝이다!");
    refreshUI();
  });
}

// 원스트라이크 즉시 종료: 퀴즈 1회 오답 시 즉시 서해로 추방
function exitChaosFever() {
  if (mode !== "chaos" || transitioning) return;
  transitioning = true;
  chaosBobber.active = false; chaosBobber.biting = false;
  $("tension-box").classList.add("hidden");
  user.gold = chaosState.gold; user.rodLevel = chaosState.rodLv; saveUser();

  runBanishSequence(() => {
    mode = "normal"; transitioning = false; fever = 0; quizPending = false;
    document.body.className = "mode-normal";
    $("sanity-bar").classList.add("hidden"); $("btn-alchemy").classList.add("hidden"); $("fever-wrap").classList.remove("hidden");
    $("btn-cast").className = "act-btn primary"; $("btn-cast").textContent = "🎣 찌 던지기";
    logFeed("🌊 잔잔한 서해로 돌아왔습니다. (혼돈에서 번 골드는 유지됩니다!)");
    refreshUI();
  });
}

// 퀴즈 콜백 래퍼 (chaos-quiz.js 수정 없이 오답 시 즉시 피버 종료 감지)
function onQuizComplete() {
  user.gold = chaosState.gold; saveUser(); refreshUI();
  if (!quizPending) return;
  quizPending = false;
  const mono = $("ai-monologue").textContent || "";
  if (mono.includes("오답(")) setTimeout(exitChaosFever, 900);
}

// 입력 바인딩
function bindInputs() {
  const jBase = $("joystick-base"), jStick = $("joystick-stick");
  let drag = false;
  const moveJoy = (cx) => {
    const r = jBase.getBoundingClientRect(), dx = Math.max(-30, Math.min(30, cx - (r.left + r.width / 2)));
    jStick.style.transform = `translate(${dx}px, 0)`; joyX = dx / 30;
  };
  jBase.addEventListener("pointerdown", (e) => { drag = true; jBase.setPointerCapture(e.pointerId); moveJoy(e.clientX); });
  jBase.addEventListener("pointermove", (e) => { if (drag) moveJoy(e.clientX); });
  const endJoy = () => { drag = false; jStick.style.transform = "translate(0,0)"; joyX = 0; };
  jBase.addEventListener("pointerup", endJoy); jBase.addEventListener("pointercancel", endJoy);

  $("btn-test-fever").onclick = () => triggerChaosFever(false);
  $("btn-cast").onclick = () => (mode === "normal" ? handleSeaCast() : handleChaosCast());
  $("btn-sub").onclick = async () => {
    const cost = mode === "normal" ? getRodUpgradeCost(user.rodLevel) : chaosState.rodLv * 400;
    const curGold = mode === "normal" ? user.gold : chaosState.gold;
    if (curGold < cost) return logFeed(`골드 부족! (${cost.toLocaleString()} G 필요)`);
    user.gold = curGold - cost; user.rodLevel++;
    chaosState.gold = user.gold; chaosState.rodLv = user.rodLevel;
    await saveUser(); logFeed(`⚡ 낚싯대 Lv.${user.rodLevel} 강화 완료!`); refreshUI();
  };
  $("btn-alchemy").onclick = () => {
    const next = DIMENSIONS[chaosState.dim + 1];
    if (!next) return triggerAiSpeak("관측자: 이미 사건의 지평선에 도달했다!");
    if (chaosState.gold < next.reqGold) return logFeed(`차원 도약에 ${next.reqGold.toLocaleString()}G 필요!`);
    chaosState.gold -= next.reqGold; chaosState.dim++; user.gold = chaosState.gold; saveUser();
    triggerAiSpeak(`🌌 [${next.name}] 차원 개방!`); refreshUI();
  };
  wC.addEventListener("pointerdown", (e) => {
    if (mode === "chaos" && hitBoss(14 + chaosState.rodLv * 6)) {
      triggerBossHitFlash(); spawnChaosBurst(e.clientX, e.clientY, "#f43f5e", 18);
    }
  });
  const sendChat = () => {
    const t = $("chat-input").value.trim(); if (!t) return; $("chat-input").value = "";
    addDoc(collection(db, "west_sea_chat"), { nickname: user.nickname, text: t.slice(0, 40), createdAt: Date.now() }).catch(() => {});
  };
  $("btn-chat").onclick = sendChat;
  $("chat-input").onkeydown = (e) => { if (e.key === "Enter") sendChat(); };
}

function handleSeaCast() {
  if (transitioning) return;
  if (seaBobber.golden) { clearTimeout(goldenTimer); seaBobber.golden = false; return completeSeaCatch(true); }
  if (seaBobber.active) {
    seaBobber.active = false; clearTimeout(biteTimer);
    $("btn-cast").textContent = "🎣 찌 던지기"; logFeed("낚싯대를 거두었습니다."); return;
  }
  playSplash(); seaBobber.active = true; seaBobber.sink = 0; seaBobber.x = player.x + player.dir * 54;
  $("btn-cast").textContent = "⏸ 거두기"; logFeed("서해 바다에 찌를 던졌습니다...");
  scheduleSeaBite();
}

function scheduleSeaBite() {
  const wait = Math.max(4000, 7500 - user.rodLevel * 280 + Math.random() * 2500);
  biteTimer = setTimeout(() => {
    if (!seaBobber.active || mode !== "normal") return;
    // 복합형: 낮은 확률로 예고 없이 심연 돌발 납치!
    if (Math.random() < (fever >= 25 ? 0.14 : 0.05)) return triggerChaosFever(true);
    if (Math.random() < 0.35) {
      seaBobber.golden = true; $("btn-cast").className = "act-btn primary golden"; $("btn-cast").textContent = "⚡ 지금 낚아채기!";
      logFeed("✨ 황금 입질! 지금 버튼을 누르세요!");
      goldenTimer = setTimeout(() => { seaBobber.golden = false; completeSeaCatch(false); }, 3500);
    } else completeSeaCatch(false);
  }, wait);
}

function completeSeaCatch(isGolden) {
  const zone = getSeaZone(player.x);
  const rod = user.rodLevel + (luckBuff > 0 ? 1 : 0) + (zone.name === "바위치기 갯바위" ? 1 : 0);
  if (luckBuff > 0) luckBuff--;
  const fish = rollCatchFish("봄", true, rod, isGolden);
  if (seaBasket.length >= 5) seaBasket.shift();
  seaBasket.unshift(fish);
  fever = Math.min(100, fever + (fish.grade === "전설" ? 100 : fish.grade === "고급" || isGolden ? 38 : 25));
  $("btn-cast").className = "act-btn primary"; $("btn-cast").textContent = "⏸ 거두기";
  logFeed(`${fish.emoji} ${fish.name} (${fish.sizeCm}cm) 낚음! (피버 ${fever}%)`);
  addDoc(collection(db, "west_sea_feed"), { nickname: user.nickname, fishName: fish.name, grade: fish.grade, emoji: fish.emoji, sizeCm: fish.sizeCm, createdAt: Date.now() }).catch(() => {});
  refreshUI();
  if (fever >= 100) return setTimeout(() => triggerChaosFever(false), 650);
  if (seaBobber.active) setTimeout(scheduleSeaBite, 1100);
}

function handleChaosCast() {
  if (transitioning || quizPending) return;
  if (!chaosBobber.active) {
    playSplash(); chaosBobber.active = true; chaosBobber.biting = false; chaosBobber.tension = 18;
    $("btn-cast").textContent = "🔥 당기기!"; logFeed("차원의 균열로 번개 찌를 투척했습니다...");
    setTimeout(() => {
      if (!chaosBobber.active || mode !== "chaos") return;
      chaosBobber.biting = true; playChaosAlarm(1.1); $("tension-box").classList.remove("hidden");
      logFeed("⚡ 심연의 입질! 버튼 연타!");
    }, 900 + Math.random() * 900);
  } else if (chaosBobber.biting) {
    chaosBobber.tension += 28 + chaosState.rodLv * 4;
    spawnChaosBurst(window.innerWidth * player.nx, window.innerHeight * 0.5, "#fde047", 14);
    if (chaosBobber.tension >= 100) {
      chaosBobber.active = false; chaosBobber.biting = false; $("tension-box").classList.add("hidden");
      $("btn-cast").textContent = "🎣 차원 투척";
      const loot = rollChaosCatch(chaosState.rodLv, chaosState.dim);
      chaosState.bag.unshift(loot); chaosCatchStreak++;
      logFeed(`🌀 [${loot.name}] 포획! (+${loot.finalVal}G)`);
      spawnChaosBurst(window.innerWidth * 0.5, window.innerHeight * 0.42, "#e879f9", 36);
      executeMetaGimmick(loot, chaosState, () => { user.gold = chaosState.gold; saveUser(); refreshUI(); }, () => {
        startCosmicBoss(chaosState.dim, () => { chaosState.gold += 3000; user.gold = chaosState.gold; saveUser(); refreshUI(); });
      });
      if (chaosCatchStreak >= 2 || Math.random() < 0.48) {
        chaosCatchStreak = 0; quizPending = true;
        setTimeout(() => { if (mode === "chaos") triggerShapeQuiz(chaosState, onQuizComplete); }, 950);
      }
    }
  } else { chaosBobber.active = false; $("btn-cast").textContent = "🎣 차원 투척"; }
}

function refreshUI() {
  const g = mode === "normal" ? user.gold : chaosState.gold;
  $("gold-pill").textContent = `${g.toLocaleString()} G`;
  $("fever-label").textContent = `FEVER ${fever}%`;
  $("fever-fill").style.width = `${fever}%`;
  $("zone-badge").textContent = mode === "normal" ? `📍 ${getSeaZone(player.x).name}` : `🌀 ${DIMENSIONS[chaosState.dim].name}`;
  $("sanity-bar").textContent = `이성: ${chaosState.sanity}%`;
  const cost = mode === "normal" ? getRodUpgradeCost(user.rodLevel) : chaosState.rodLv * 400;
  $("btn-sub").textContent = `⚡ 강화 Lv.${user.rodLevel} (${cost.toLocaleString()}G)`;

  const grid = $("inventory-grid");
  if (mode === "normal") {
    if (!seaBasket.length) { grid.innerHTML = `<div class="empty-slot">어망이 비었습니다. 찌를 던져보세요!</div>`; return; }
    grid.innerHTML = seaBasket.map((f, i) => `
      <div class="inv-card ${f.grade === "전설" ? "legend" : f.grade === "고급" ? "rare" : ""}">
        <div><b>${f.emoji} ${f.name.slice(0, 6)}</b></div><div>${f.sizeCm}cm</div>
        <div class="inv-btns">
          <button class="mini-btn sell" onclick="window._actSea('sell',${i})">+${f.price}G</button>
          <button class="mini-btn rel" onclick="window._actSea('rel',${i})">방생</button>
        </div>
      </div>`).join("");
  } else {
    if (!chaosState.bag.length) { grid.innerHTML = `<div class="empty-slot">심연의 전리품이 여기에 모입니다 (터치 판매)</div>`; return; }
    grid.innerHTML = chaosState.bag.map((it, i) => `
      <div class="inv-card rare" onclick="window._actChaos(${i})">
        <b>${it.icon}</b><span>${it.name.slice(0, 6)}</span><b style="color:#fde047">+${it.finalVal}G</b>
      </div>`).join("");
  }
}

window._actSea = (type, i) => {
  const f = seaBasket.splice(i, 1)[0]; if (!f) return;
  if (type === "sell") { user.gold += f.price; saveUser(); logFeed(`💰 ${f.name} 판매 +${f.price}G`); }
  else { luckBuff = Math.min(3, luckBuff + 1); fever = Math.min(100, fever + 10); logFeed(`🌊 방생! 행운+${luckBuff}, 피버+10%`); }
  refreshUI();
};
window._actChaos = (i) => {
  const it = chaosState.bag.splice(i, 1)[0]; if (!it) return;
  chaosState.gold += it.finalVal; user.gold = chaosState.gold; saveUser();
  logFeed(`💰 [${it.name}] 차원 판매 +${it.finalVal}G`); refreshUI();
};

function tickAndRender(t, dt) {
  const vw = window.innerWidth, vh = window.innerHeight;
  if (mode === "normal") {
    if (Math.abs(joyX) > 0.08) {
      player.x = Math.max(60, Math.min(SEA_WORLD.width - 60, player.x + joyX * 210 * dt));
      player.dir = joyX >= 0 ? 1 : -1; player.walkPhase += dt * 11;
      $("zone-badge").textContent = `📍 ${getSeaZone(player.x).name}`;
    } else player.walkPhase = 0;
    const env = renderSeaWorld(ctx, vw, vh, t, dt, player, seaBobber, others);
    $("env-pill").textContent = `${env.season}·${env.timeLabel}·${env.tideName}`;
  } else {
    if (Math.abs(joyX) > 0.08) { player.nx = Math.max(0.12, Math.min(0.88, player.nx + joyX * 0.48 * dt)); player.dir = joyX >= 0 ? 1 : -1; }
    if (chaosBobber.biting) {
      chaosBobber.tension = Math.max(0, chaosBobber.tension - 24 * dt);
      $("tension-fill").style.width = `${Math.min(100, chaosBobber.tension)}%`;
    }
    chaosState.chaos = Math.max(0.25, chaosState.chaos - 0.015 * dt);
    renderChaosWorld(ctx, fxCtx, vw, vh, t, dt, chaosState, player, chaosBobber);
  }
}
