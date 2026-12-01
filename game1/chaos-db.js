export const DIMENSIONS = [
  { id: 0, name: "01. 서해안 균열", minLv: 1, reqGold: 0, sky: "#0284c7" },
  { id: 1, name: "02. 크툴루 심해구", minLv: 3, reqGold: 1500, sky: "#311042" },
  { id: 2, name: "03. 성층권 유성바다", minLv: 6, reqGold: 5000, sky: "#7c2d12" },
  { id: 3, name: "04. 사건의 지평선", minLv: 10, reqGold: 15000, sky: "#090014" }
];

export const CHAOS_LOOT = [
  { name: "돌연변이 삼눈 고등어", icon: "🐟", val: 180, chaos: 0.1, meta: "none" },
  { name: "용사가 버린 엑스칼리버", icon: "🗡️", val: 650, chaos: 0.3, meta: "shake" },
  { name: "길 잃은 쿠팡 로켓택배", icon: "📦", val: 420, chaos: 0.25, meta: "invert" },
  { name: "UI 포식어 (버튼 강탈)", icon: "👾", val: 1200, chaos: 0.7, meta: "steal_ui" },
  { name: "제미나이의 잃어버린 이성", icon: "🧠", val: 2500, chaos: 0.85, meta: "ai_rage" },
  { name: "중력 반전 고래", icon: "🐋", val: 3800, chaos: 0.9, meta: "flip_world" },
  { name: "미니 블랙홀 (우주 붕괴)", icon: "🕳️", val: 7777, chaos: 1.0, meta: "boss_summon" },
  { name: "지구 내핵 마그마 참치", icon: "🌋", val: 5200, chaos: 0.95, meta: "boss_summon" }
];

export const AI_LINES = [
  "제미나이: 야, 낚싯대로 블랙홀을 낚으면 어떡해! 서버 녹는다고!!",
  "제미나이: 방금 네 골드 창을 물고기가 물어갔다. 꼴좋다 ㅋㅋ",
  "제미나이: 이성(SAN) 수치 떨어지는 거 안 보여? 우주가 찢어지고 있어!",
  "제미나이: 경고한다. 한 번만 더 대물 낚으면 심해 보스가 네 폰 화면 뚫고 나온다.",
  "제미나이: 아니 이걸 진짜 낚네? 너 대체 정체가 뭐야..."
];

export function rollChaosCatch(rodLv, dimId) {
  const pool = CHAOS_LOOT.filter((_, i) => i <= Math.min(CHAOS_LOOT.length - 1, dimId * 2 + rodLv));
  const pick = pool[Math.floor(Math.random() * pool.length)];
  const mult = 1 + dimId * 0.6 + rodLv * 0.15;
  return { ...pick, finalVal: Math.round(pick.val * mult) };
}
