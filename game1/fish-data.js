// 서해안 제철 & 물때별 어종 데이터베이스

const COMMON_FISH = [
  { name: "서해 망둥어", price: 45, grade: "일반", emoji: "🐟" },
  { name: "바지락 한 줌", price: 35, grade: "일반", emoji: "🐚" },
  { name: "작은 숭어", price: 60, grade: "일반", emoji: "🐠" },
  { name: "갯벌 칠게", price: 40, grade: "일반", emoji: "🦀" }
];

const SEASON_TIDE_FISH = {
  "봄_밀물": [
    { name: "알찬 봄 주꾸미", price: 180, grade: "고급", emoji: "🐙" },
    { name: "서해 참숭어", price: 150, grade: "고급", emoji: "🐟" },
    { name: "전설의 황금 알배기 꽃게", price: 950, grade: "전설", emoji: "👑🦀" }
  ],
  "봄_썰물": [
    { name: "갯벌 산낙지", price: 210, grade: "고급", emoji: "🐙" },
    { name: "동죽 조개 무더기", price: 140, grade: "고급", emoji: "🦪" },
    { name: "고대 용왕의 진주조개", price: 1100, grade: "전설", emoji: "✨🦪" }
  ],
  "여름_밀물": [
    { name: "은빛 대물 농어", price: 240, grade: "고급", emoji: "🦈" },
    { name: "서해 참민어", price: 280, grade: "고급", emoji: "🐡" },
    { name: "폭풍을 부르는 대왕 민어", price: 1300, grade: "전설", emoji: "⚡🐟" }
  ],
  "여름_썰물": [
    { name: "돌틈 참소라", price: 170, grade: "고급", emoji: "🐚" },
    { name: "갯바위 돌돔", price: 260, grade: "고급", emoji: "🐠" },
    { name: "심해에서 떠밀려온 녹슨 성검 파편", price: 1200, grade: "전설", emoji: "🗡️✨" }
  ],
  "가을_밀물": [
    { name: "집 나간 며느리 전어", price: 190, grade: "고급", emoji: "🐟" },
    { name: "살 오른 가을 수꽃게", price: 250, grade: "고급", emoji: "🦀" },
    { name: "달빛을 머금은 황금 대하", price: 1150, grade: "전설", emoji: "🦐👑" }
  ],
  "가을_썰물": [
    { name: "통통한 가을 낙지", price: 220, grade: "고급", emoji: "🐙" },
    { name: "자연산 대하", price: 200, grade: "고급", emoji: "🦐" },
    { name: "서해 수호신의 비늘", price: 1400, grade: "전설", emoji: "🐉✨" }
  ],
  "겨울_밀물": [
    { name: "겨울 대방어 새끼", price: 230, grade: "고급", emoji: "🐟" },
    { name: "씨알 굵은 겨울 우럭", price: 210, grade: "고급", emoji: "🐠" },
    { name: "한파를 뚫은 백금 대우럭", price: 1250, grade: "전설", emoji: "❄️👑" }
  ],
  "겨울_썰물": [
    { name: "갯바위 감성돔", price: 290, grade: "고급", emoji: "🐟" },
    { name: "겨울 해삼", price: 180, grade: "고급", emoji: "🥒" },
    { name: "빙하기의 얼어붙은 보물상자", price: 1350, grade: "전설", emoji: "💎📦" }
  ]
};

export function rollCatchFish(season, isHighTide, rodLevel, isGoldenHit) {
  const key = `${season}_${isHighTide ? "밀물" : "썰물"}`;
  const specialPool = SEASON_TIDE_FISH[key] || SEASON_TIDE_FISH["겨울_밀물"];

  // 낚싯대 레벨과 황금 입질 여부에 따른 확률 보정
  const bonus = rodLevel * 0.02 + (isGoldenHit ? 0.35 : 0);
  const rand = Math.random();

  let pool = COMMON_FISH;
  if (rand < 0.04 + bonus * 0.25) {
    pool = specialPool.filter((f) => f.grade === "전설");
  } else if (rand < 0.25 + bonus) {
    pool = specialPool.filter((f) => f.grade === "고급");
  }

  const picked = pool[Math.floor(Math.random() * pool.length)];
  const sizeCm = Math.floor(15 + Math.random() * 45 + (picked.grade === "전설" ? 40 : 0));
  const finalPrice = Math.round(picked.price * (1 + (rodLevel - 1) * 0.15) * (isGoldenHit ? 1.5 : 1));

  return {
    id: Date.now() + Math.random(),
    name: picked.name,
    grade: picked.grade,
    emoji: picked.emoji,
    sizeCm,
    price: finalPrice
  };
}

export function getRodUpgradeCost(rodLevel) {
  return Math.floor(300 * Math.pow(1.6, rodLevel - 1));
}
