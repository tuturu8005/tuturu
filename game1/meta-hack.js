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
    triggerAiSpeak("관측자: 시야 반전! 네 시각 신경이 버틸 수 있을까?!");
  } else if (loot.meta === "flip_world") {
    root.style.transform = "rotate(180deg)";
    triggerAiSpeak("관측자: 중력 역전! 하늘이 심연이 되었다! 4초간 버텨라!");
    setTimeout(() => { root.style.transform = "rotate(0deg)"; }, 4000);
  } else if (loot.meta === "steal_ui") {
    const btn = document.getElementById("btn-cast");
    btn.style.transition = "transform 1.2s ease-in";
    btn.style.transform = "translate(-140px, 240px) rotate(720deg) scale(0.2)";
    triggerAiSpeak("관측자: UI 포식어가 [차원 투척] 버튼을 심연으로 끌고 갔다! 3초 뒤 복구!");
    setTimeout(() => { btn.style.transform = "none"; }, 3200);
  } else if (loot.meta === "ai_rage") {
    playChaosAlarm(1.5);
    triggerAiSpeak("관측자: 내 이성을 낚아 올렸겠다?! 차원을 진동시킨다!!");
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
  triggerAiSpeak("⚠️ 경고! 차원 종말 보스 [아자토스 참치] 강림! 화면을 연타해 격파하라!");
}

export function hitBoss(dmg) {
  if (bossHp <= 0) return false;
  bossHp = Math.max(0, bossHp - dmg);
  if (bossHp === 0 && onBossKill) {
    playCosmicJackpot();
    triggerAiSpeak("관측자: 말도 안 돼... 낚싯대 하나로 심연의 화신을 격파하다니?!");
    onBossKill();
  }
  return true;
}

export function getBossState() { return { active: bossHp > 0, hp: bossHp, max: bossMax }; }
