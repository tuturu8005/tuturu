// 서해안(일반+갯벌 16종) & 동해안(일반+방파제+모래해변 18종) 어종 데이터 및 포획 밸런스
export const SEA_FISH = [
  { name: "망둥어",        emoji: "🐟", grade: "일반", minCm: 12, maxCm: 28,  base: 85,   zone: "all" },
  { name: "작은 숭어",     emoji: "🐟", grade: "일반", minCm: 22, maxCm: 48,  base: 110,  zone: "all" },
  { name: "백조기",        emoji: "🐟", grade: "일반", minCm: 18, maxCm: 36,  base: 125,  zone: "all" },
  { name: "서해 우럭",     emoji: "🐠", grade: "일반", minCm: 20, maxCm: 44,  base: 140,  zone: "all" },
  { name: "서해 광어",     emoji: "🐡", grade: "고급", minCm: 35, maxCm: 75,  base: 340,  zone: "all" },
  { name: "갑오징어",      emoji: "🦑", grade: "고급", minCm: 20, maxCm: 42,  base: 390,  zone: "all" },
  { name: "참돔",          emoji: "🐠", grade: "고급", minCm: 32, maxCm: 68,  base: 420,  zone: "all" },
  { name: "대왕 농어",     emoji: "🐟", grade: "고급", minCm: 45, maxCm: 92,  base: 480,  zone: "all" },
  { name: "서해 민어",     emoji: "🐋", grade: "전설", minCm: 65, maxCm: 125, base: 1400, zone: "all" },
  { name: "황금 다금바리", emoji: "👑", grade: "전설", minCm: 55, maxCm: 115, base: 2100, zone: "all" },
  { name: "태안 대왕 참치",emoji: "🦈", grade: "전설", minCm: 90, maxCm: 185, base: 2800, zone: "all" }
];

export const MUD_FISH = [
  { name: "갯벌 바지락",   emoji: "🐚", grade: "일반", minCm: 6,  maxCm: 14,  base: 120,  zone: "mud" },
  { name: "서해 알쭈꾸미", emoji: "🐙", grade: "일반", minCm: 12, maxCm: 26,  base: 175,  zone: "mud" },
  { name: "서해 꽃게",     emoji: "🦀", grade: "고급", minCm: 16, maxCm: 32,  base: 450,  zone: "mud" },
  { name: "뻘 낙지",       emoji: "🐙", grade: "고급", minCm: 32, maxCm: 72,  base: 540,  zone: "mud" },
  { name: "황금 왕꽃게",   emoji: "🦀", grade: "전설", minCm: 28, maxCm: 54,  base: 2300, zone: "mud" }
];

// 동해안 신규 어종 18종 (일반 6 · 고급 7 · 전설 5)
export const EAST_SEA_FISH = [
  { name: "동해 가자미",   emoji: "🐟", grade: "일반", minCm: 18, maxCm: 38,  base: 95,   zone: "east" },
  { name: "동해 꽁치",     emoji: "🐟", grade: "일반", minCm: 24, maxCm: 40,  base: 110,  zone: "east" },
  { name: "학꽁치",        emoji: "🐟", grade: "일반", minCm: 22, maxCm: 42,  base: 120,  zone: "east" },
  { name: "임연수어",      emoji: "🐠", grade: "일반", minCm: 26, maxCm: 48,  base: 145,  zone: "east" },
  { name: "도루묵",        emoji: "🐟", grade: "일반", minCm: 15, maxCm: 29,  base: 130,  zone: "east" },
  { name: "피문어",        emoji: "🐙", grade: "고급", minCm: 40, maxCm: 95,  base: 430,  zone: "east" },
  { name: "동해 쥐치",     emoji: "🐡", grade: "고급", minCm: 20, maxCm: 38,  base: 360,  zone: "east" },
  { name: "알방어",        emoji: "🐠", grade: "고급", minCm: 42, maxCm: 78,  base: 490,  zone: "east" },
  { name: "동해 대방어",   emoji: "🐋", grade: "전설", minCm: 75, maxCm: 135, base: 1650, zone: "east" },
  { name: "대왕문어",      emoji: "🐙", grade: "전설", minCm: 90, maxCm: 195, base: 2150, zone: "east" },
  { name: "심해 산갈치",   emoji: "🐉", grade: "전설", minCm: 160,maxCm: 380, base: 2650, zone: "east" },
  { name: "태평양 청새치", emoji: "🦈", grade: "전설", minCm: 140,maxCm: 310, base: 2950, zone: "east" }
];

// 동해 테트라포드 방파제 특산 (4종)
export const EAST_PIER_FISH = [
  { name: "동해 산오징어", emoji: "🦑", grade: "고급", minCm: 22, maxCm: 46,  base: 420,  zone: "east_pier" },
  { name: "영덕 대게",     emoji: "🦀", grade: "고급", minCm: 24, maxCm: 45,  base: 560,  zone: "east_pier" },
  { name: "붉은 홍게",     emoji: "🦀", grade: "고급", minCm: 20, maxCm: 39,  base: 460,  zone: "east_pier" },
  { name: "황금 왕대게",   emoji: "👑", grade: "전설", minCm: 36, maxCm: 68,  base: 2450, zone: "east_pier" }
];

// 동해 에메랄드 모래해변 특산 (2종)
export const EAST_BEACH_FISH = [
  { name: "백사장 보리멸", emoji: "🐟", grade: "일반", minCm: 14, maxCm: 30,  base: 135,  zone: "east_beach" },
  { name: "동해 바다송어", emoji: "🐠", grade: "고급", minCm: 34, maxCm: 66,  base: 440,  zone: "east_beach" }
];

export const ALL_EAST_FISH = [...EAST_SEA_FISH, ...EAST_PIER_FISH, ...EAST_BEACH_FISH];
export const ALL_FISH_LIST = [...SEA_FISH, ...MUD_FISH, ...ALL_EAST_FISH];

export function getRodUpgradeCost(lv = 1) {
  return Math.round(300 * Math.pow(1.6, Math.max(0, (lv || 1) - 1)));
}

export function rollCatchFish(season, isHighTide, rodLv = 1, isGolden = false, zoneId = "pier", region = "west") {
  const isCliffOrRock = zoneId === "rock" || zoneId === "east_cliff";
  const tideBonus = isHighTide ? 0.01 : 0;
  const legendP = Math.min(0.14, (isCliffOrRock ? 0.043 : 0.025) + tideBonus + (isGolden ? 0.02 : 0));
  const rareP = Math.min(0.40, (isCliffOrRock ? 0.22 : 0.17) + tideBonus + (isGolden ? 0.09 : 0));

  const r = Math.random();
  const grade = r < legendP ? "전설" : r < legendP + rareP ? "고급" : "일반";

  let src = SEA_FISH;
  if (region === "east") {
    if (zoneId === "east_pier" && Math.random() < 0.48) {
      const pierMatches = EAST_PIER_FISH.filter((f) => f.grade === grade);
      src = pierMatches.length ? EAST_PIER_FISH : EAST_SEA_FISH;
    } else if (zoneId === "east_beach" && Math.random() < 0.36) {
      const beachMatches = EAST_BEACH_FISH.filter((f) => f.grade === grade);
      src = beachMatches.length ? EAST_BEACH_FISH : EAST_SEA_FISH;
    } else {
      src = EAST_SEA_FISH;
    }
  } else {
    const useMudPool = zoneId === "mud" && Math.random() < 0.48;
    src = useMudPool ? MUD_FISH : SEA_FISH;
  }

  const cands = src.filter((f) => f.grade === grade);
  const pick = (cands.length ? cands : src)[Math.floor(Math.random() * (cands.length || src.length))];

  const ratio = Math.pow(Math.random(), isGolden ? 0.72 : 1.05);
  let sizeCm = pick.minCm + (pick.maxCm - pick.minCm) * ratio;
  if (zoneId === "rock") sizeCm *= 1.15;
  else if (zoneId === "east_cliff") sizeCm *= 1.18;
  sizeCm = Math.round(sizeCm * 10) / 10;

  const sizeMult = 0.85 + (sizeCm / pick.maxCm) * 0.40;
  const zonePriceMult = (zoneId === "mud" || zoneId === "east_pier") ? 1.15 : 1.0;
  const goldMult = isGolden ? 1.28 : 1.0;
  const price = Math.round(pick.base * sizeMult * zonePriceMult * goldMult);

  return { name: pick.name, emoji: pick.emoji, grade: pick.grade, sizeCm, price, zone: pick.zone, region };
}
