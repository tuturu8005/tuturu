// 서해안 일반 어종 + 갯벌 특산 어종 + 3구역 밸런스 + 도감 데이터
export const SEA_FISH = [
  { name: "망둥어",       emoji: "🐟", grade: "일반", minCm: 12, maxCm: 28,  base: 140,  zone: "all" },
  { name: "작은 숭어",    emoji: "🐟", grade: "일반", minCm: 22, maxCm: 48,  base: 190,  zone: "all" },
  { name: "서해 우럭",    emoji: "🐠", grade: "일반", minCm: 20, maxCm: 44,  base: 240,  zone: "all" },
  { name: "백조기",       emoji: "🐟", grade: "일반", minCm: 18, maxCm: 36,  base: 220,  zone: "all" },
  { name: "서해 광어",    emoji: "🐡", grade: "고급", minCm: 35, maxCm: 75,  base: 560,  zone: "all" },
  { name: "참돔",         emoji: "🐠", grade: "고급", minCm: 32, maxCm: 68,  base: 680,  zone: "all" },
  { name: "대왕 농어",    emoji: "🐟", grade: "고급", minCm: 45, maxCm: 92,  base: 760,  zone: "all" },
  { name: "갑오징어",     emoji: "🦑", grade: "고급", minCm: 20, maxCm: 42,  base: 640,  zone: "all" },
  { name: "서해 민어",    emoji: "🐋", grade: "전설", minCm: 65, maxCm: 125, base: 2200, zone: "all" },
  { name: "황금 다금바리",emoji: "👑", grade: "전설", minCm: 55, maxCm: 115, base: 3400, zone: "all" },
  { name: "태안 대왕 참치",emoji: "🦈", grade: "전설", minCm: 90, maxCm: 185, base: 4600, zone: "all" }
];

export const MUD_FISH = [
  { name: "갯벌 바지락",  emoji: "🐚", grade: "일반", minCm: 6,  maxCm: 14,  base: 210,  zone: "mud" },
  { name: "서해 알쭈꾸미",emoji: "🐙", grade: "일반", minCm: 12, maxCm: 26,  base: 310,  zone: "mud" },
  { name: "서해 꽃게",    emoji: "🦀", grade: "고급", minCm: 16, maxCm: 32,  base: 720,  zone: "mud" },
  { name: "뻘 낙지",      emoji: "🐙", grade: "고급", minCm: 32, maxCm: 72,  base: 860,  zone: "mud" },
  { name: "황금 왕꽃게",  emoji: "🦀", grade: "전설", minCm: 28, maxCm: 54,  base: 3600, zone: "mud" }
];

export const ALL_FISH_LIST = [...SEA_FISH, ...MUD_FISH];

export function getRodUpgradeCost(lv = 1) {
  return Math.round(300 * Math.pow(1.6, Math.max(0, (lv || 1) - 1)));
}

export function rollCatchFish(season, isHighTide, rodLv = 1, isGolden = false, zoneId = "pier") {
  const effRod = (rodLv || 1) + (zoneId === "rock" ? 1 : 0);
  const tideBonus = isHighTide ? 0.03 : 0;
  const goldBonus = isGolden ? 0.16 : 0;
  const legendP = Math.min(0.28, 0.035 + effRod * 0.011 + tideBonus + (isGolden ? 0.07 : 0));
  const rareP = Math.min(0.55, 0.24 + effRod * 0.016 + tideBonus + goldBonus);

  const r = Math.random();
  const grade = r < legendP ? "전설" : r < legendP + rareP ? "고급" : "일반";

  // 갯벌 구역에서는 48% 확률로 갯벌 특산 어종 등장
  const useMudPool = zoneId === "mud" && Math.random() < 0.48;
  const src = useMudPool ? MUD_FISH : SEA_FISH;
  const cands = src.filter((f) => f.grade === grade);
  const pick = (cands.length ? cands : src)[Math.floor(Math.random() * (cands.length || src.length))];

  // 크기 계산 (갯바위 +15% 대어 보너스)
  const ratio = Math.pow(Math.random(), isGolden ? 0.72 : 1.05);
  let sizeCm = pick.minCm + (pick.maxCm - pick.minCm) * ratio;
  if (zoneId === "rock") sizeCm *= 1.15;
  sizeCm = Math.round(sizeCm * 10) / 10;

  // 가격 계산 (갯벌 +15% 판매가 보너스)
  const sizeMult = 0.85 + (sizeCm / pick.maxCm) * 0.45;
  const rodMult = 1 + (effRod - 1) * 0.16;
  const mudMult = zoneId === "mud" ? 1.15 : 1.0;
  const goldMult = isGolden ? 1.35 : 1.0;
  const price = Math.round(pick.base * sizeMult * rodMult * mudMult * goldMult);

  return { name: pick.name, emoji: pick.emoji, grade: pick.grade, sizeCm, price, zone: pick.zone };
}
