import { playChaosAlarm, playCosmicJackpot } from "./chaos-audio.js";
import { AI_LINES } from "./chaos-db.js";

let bossHp = 0, bossMax = 0, onBossKill = null;

export function triggerAiSpeak(customText) {
  const el = document.getElementById("ai-monologue");
  el.textContent = customText || AI_LINES[Math.floor(Math.random() * AI_LINES.length)];
  el.classList.remove("hidden");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add("hidden"), 4200);
}

export function executeMetaGimmick(loot, state, refreshUi, spawnBossCb) {
  const root = document.getElementById("chaos-root");
  state.chaos = Math.min(1, state.chaos + loot.chaos * 0.45);
  state.sanity = Math.max(0, state.sanity - Math.round(loot.chaos * 18));

  if (loot.meta === "invert") {
    root.classList.add("glitch-invert");
    setTimeout(() => root.classList.remove("glitch-invert"), 3500);
    triggerAiSpeak("제미나이: 색깔 반전! 네 눈알이 버틸 수 있을까?!");
  } else if (loot.meta === "flip_world") {
    root.style.transform = "rotate(180deg)";
    triggerAiSpeak("제미나이: 중력 반전! 천장이 바다가 됐다! 4초간 버텨!");
    setTimeout(() => { root.style.transform = "rotate(0deg)"; }, 4000);
  } else if (loot.meta === "steal_ui") {
    const btn = document.getElementById("btn-cast");
    btn.style.transition = "transform 1.2s ease-in";
    btn.style.transform = "translate(-140px, 240px) rotate(720deg) scale(0.2)";
    triggerAiSpeak("제미나이: 크툴루 유어가 [차원 투척] 버튼을 바닷속으로 끌고 갔다! 3초 뒤 복구!");
    setTimeout(() => { btn.style.transform = "none"; }, 3200);
  } else if (loot.meta === "ai_rage") {
    playChaosAlarm(1.5);
    triggerAiSpeak("제미나이: 내 이성을 낚아 올렸겠다?! 강제로 화면 흔든다!!");
  } else if (loot.meta === "boss_summon") {
    playChaosAlarm(2.0);
    spawnBossCb();
  } else {
    playCosmicJackpot();
  }
  refreshUi();
}

export function startCosmicBoss(dimId, onDefeat) {
  bossMax = 100 + dimId * 150;
  bossHp = bossMax;
  onBossKill = onDefeat;
  triggerAiSpeak("⚠️ 경고! 우주 종말 보스 [아자토스 참치] 강림! 화면을 연타해 격파하라!");
}

export function hitBoss(dmg) {
  if (bossHp <= 0) return false;
  bossHp = Math.max(0, bossHp - dmg);
  if (bossHp === 0 && onBossKill) {
    playCosmicJackpot();
    triggerAiSpeak("제미나이: 말도 안 돼... 낚싯대로 우주 보스를 때려잡았어?!");
    onBossKill();
  }
  return true;
}

export function getBossState() { return { active: bossHp > 0, hp: bossHp, max: bossMax }; }
