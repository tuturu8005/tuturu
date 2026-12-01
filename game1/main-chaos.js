import { initChaosShader } from "./chaos-shader.js";
import { playSplash, playChaosAlarm } from "./chaos-audio.js";
import { DIMENSIONS, rollChaosCatch } from "./chaos-db.js";
import { executeMetaGimmick, startCosmicBoss, hitBoss, triggerAiSpeak } from "./meta-hack.js";
import { renderChaosScene, spawnExplosion } from "./chaos-world.js";
import { initChaosNetwork } from "./chaos-net.js";
import { triggerShapeQuiz, updateAndDrawQuizShapes } from "./chaos-quiz.js";

const nick = prompt("차원 균열에 입장할 닉네임을 입력하세요:", "혼돈의낚시꾼") || "무명용사";
const state = { gold: 1000, rodLv: 1, dim: 0, chaos: 0.15, sanity: 100, bag: [] };
const player = { nick: nick.slice(0, 10), nx: 0.5, dir: 1 };
const bobber = { active: false, biting: false, depth: 0, tension: 0 };
const others = new Map();
let joyX = 0;

const bgCanvas = document.getElementById("shader-bg");
const wCanvas = document.getElementById("world-canvas");
const fxCanvas = document.getElementById("fx-overlay");
const ctx = wCanvas.getContext("2d"), fxCtx = fxCanvas.getContext("2d");

function resizeAll() {
  [bgCanvas, wCanvas, fxCanvas].forEach((c) => { c.width = window.innerWidth; c.height = window.innerHeight; });
}
resizeAll(); window.addEventListener("resize", resizeAll);
initChaosShader(bgCanvas);

function refreshUi() {
  document.getElementById("gold-pill").textContent = `${state.gold.toLocaleString()} G`;
  document.getElementById("sanity-bar").textContent = `이성(SAN): ${state.sanity}%`;
  document.getElementById("dimension-badge").textContent = `차원: ${DIMENSIONS[state.dim].name}`;
  document.getElementById("btn-upgrade").textContent = `⚡ 강화 Lv.${state.rodLv} (${state.rodLv * 400}G)`;
  const grid = document.getElementById("inventory-grid");
  grid.innerHTML = state.bag.map((it, idx) => `<div class="inv-card" onclick="window._sell(${idx})"><b>${it.icon}</b><span>${it.name.slice(0,6)}</span><b style="color:#fde047">+${it.finalVal}G</b></div>`).join("");
}

window._sell = (idx) => {
  const it = state.bag.splice(idx, 1)[0];
  if (!it) return;
  state.gold += it.finalVal;
  logFeed(`💰 [${it.name}] 판매 완료! +${it.finalVal} G`);
  refreshUi();
};

function logFeed(msg) { document.getElementById("log-feed").textContent = msg; }

// 조이스틱
const jBase = document.getElementById("joystick-base"), jStick = document.getElementById("joystick-stick");
jBase.addEventListener("pointermove", (e) => {
  if (e.buttons === 0 && e.pointerType === "mouse") return;
  const r = jBase.getBoundingClientRect(), dx = Math.max(-32, Math.min(32, e.clientX - (r.left + 44)));
  jStick.style.transform = `translate(${dx}px, 0)`; joyX = dx / 32;
});
const resetJoy = () => { jStick.style.transform = "translate(0,0)"; joyX = 0; };
jBase.addEventListener("pointerup", resetJoy); jBase.addEventListener("pointercancel", resetJoy);

// 투척 & 챔질 (포획 시 35% 확률로 돌발 도형 퀴즈쇼 개막!)
document.getElementById("btn-cast").addEventListener("click", () => {
  if (!bobber.active) {
    playSplash();
    bobber.active = true; bobber.biting = false; bobber.depth = 30; bobber.tension = 20;
    document.getElementById("btn-cast").textContent = "🔥 당기기!";
    logFeed("차원의 심연으로 찌를 던졌습니다...");
    setTimeout(() => {
      if (!bobber.active) return;
      bobber.biting = true;
      playChaosAlarm(1.1);
      document.getElementById("tension-box").classList.remove("hidden");
      logFeed("⚡ 미친 입질!! 버튼 연타로 끌어올려라!");
    }, 1100 + Math.random() * 1200);
  } else if (bobber.biting) {
    bobber.tension += 28 + state.rodLv * 4;
    spawnExplosion(window.innerWidth * player.nx, window.innerHeight * 0.5, "#fde047", 14);
    if (bobber.tension >= 100) {
      bobber.active = false; bobber.biting = false;
      document.getElementById("tension-box").classList.add("hidden");
      document.getElementById("btn-cast").textContent = "🎣 차원 투척";
      const loot = rollChaosCatch(state.rodLv, state.dim);
      state.bag.unshift(loot);
      logFeed(`🎉 [${loot.name}] 포획! (가치 ${loot.finalVal}G)`);
      spawnExplosion(window.innerWidth * 0.5, window.innerHeight * 0.4, "#e879f9", 45);
      executeMetaGimmick(loot, state, refreshUi, () => {
        startCosmicBoss(state.dim, () => { state.gold += 3000; refreshUi(); });
      });
      if (Math.random() < 0.35) setTimeout(() => triggerShapeQuiz(state, refreshUi), 900);
    }
  } else {
    bobber.active = false;
    document.getElementById("btn-cast").textContent = "🎣 차원 투척";
    logFeed("찌를 회수했습니다.");
  }
});

// 보스 터치 공격
wCanvas.addEventListener("pointerdown", (e) => {
  if (hitBoss(12 + state.rodLv * 6)) spawnExplosion(e.clientX, e.clientY, "#f43f5e", 18);
});

// 연금술 (차원 도약)
document.getElementById("btn-alchemy").addEventListener("click", () => {
  const next = DIMENSIONS[state.dim + 1];
  if (!next) return triggerAiSpeak("제미나이: 이미 우주의 끝[사건의 지평선]에 도달했다!");
  if (state.gold < next.reqGold) return logFeed(`다음 차원 개방에 ${next.reqGold.toLocaleString()} G 필요!`);
  state.gold -= next.reqGold; state.dim++; state.sanity = 100;
  triggerAiSpeak(`🌌 차원 붕괴 성공! [${next.name}] 해역이 열렸다!`);
  refreshUi();
});

// 강화
document.getElementById("btn-upgrade").addEventListener("click", () => {
  const cost = state.rodLv * 400;
  if (state.gold < cost) return logFeed("골드가 부족합니다!");
  state.gold -= cost; state.rodLv++;
  logFeed(`⚡ 차원 낚싯대 Lv.${state.rodLv} 돌파!`);
  refreshUi();
});

// 이성(SAN) 배지 클릭 시 즉시 도형 퀴즈쇼 강제 테스트 가능
document.getElementById("sanity-bar").addEventListener("click", () => triggerShapeQuiz(state, refreshUi));

const sendChat = initChaosNetwork(player, others, (m) => logFeed(`💬 ${m.nick}: ${m.text}`));
document.getElementById("btn-chat").addEventListener("click", () => {
  const inp = document.getElementById("chat-input");
  sendChat(inp.value); inp.value = "";
});

refreshUi();
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (Math.abs(joyX) > 0.08) {
    player.nx = Math.max(0.12, Math.min(0.88, player.nx + joyX * 0.45 * dt));
    player.dir = joyX >= 0 ? 1 : -1;
  }
  if (bobber.biting) {
    bobber.tension = Math.max(0, bobber.tension - 24 * dt);
    document.getElementById("tension-fill").style.width = `${Math.min(100, bobber.tension)}%`;
  }
  state.chaos = Math.max(0.15, state.chaos - 0.015 * dt);
  renderChaosScene(ctx, fxCtx, wCanvas.width, wCanvas.height, now / 1000, state, player, bobber, others);
  updateAndDrawQuizShapes(fxCtx, dt);
}
requestAnimationFrame(loop);
