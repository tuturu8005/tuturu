// 8대 무기 계열 × 8대 속성 (0강 랜덤 뽑기 → 30강까지 같은 계열 진화) + 극한 매운맛 밸런스
export const MAX_SWORD_LV = 30;
export const AVATAR_CHANGE_COST = 50000;

export const FAMILIES = [
  { id: "club", name: "몽둥이", tiers: [
    "나무 몽둥이", "대못 몽둥이", "쇠파이프 몽둥이", "강철 철퇴",
    "거인의 곤봉", "용뼈 몽둥이", "행성 파쇄 곤봉", "태초의 신목 몽둥이"
  ]},
  { id: "knife", name: "식칼", tiers: [
    "녹슨 부엌식칼", "주방장 식칼", "장인의 중식도", "백정의 대식칼",
    "참치 해체도", "용고기 대식칼", "차원 절단 중식도", "우주 해체 신식칼"
  ]},
  { id: "sword", name: "장검", tiers: [
    "낡은 목검", "무쇠 장검", "기사의 강철검", "룬 클레이모어",
    "용살자 대검", "태양신 엑스칼리버", "은하 심판 대검", "지구 수호 성검"
  ]},
  { id: "katana", name: "카타나", tiers: [
    "대나무 죽도", "수련용 목도", "무사의 타치", "명검 마사무네",
    "요도 무라마사", "혈월의 카타나", "시공 발도검", "태초의 신도"
  ]},
  { id: "dagger", name: "단검", tiers: [
    "주방 과도", "낚시용 나이프", "도적의 단검", "암살자의 비수",
    "그림자 송곳니", "차원 붕괴 비수", "성운의 쌍단검", "운명 절단 단검"
  ]},
  { id: "trident", name: "삼지창", tiers: [
    "낡은 갈퀴", "갯벌 작살", "어부의 삼지창", "산호초 삼지창",
    "해신의 삼지창", "심해 군주 삼지창", "성좌의 삼지창", "태초의 해신창"
  ]},
  { id: "scythe", name: "대낫", tiers: [
    "밭일용 호미", "녹슨 풀낫", "수확의 낫", "사신의 대낫",
    "혈월의 대낫", "영혼 수확자", "블랙홀 대낫", "우주 종말의 대낫"
  ]},
  { id: "saber", name: "광선검", tiers: [
    "고장난 손전등", "형광등 검", "레이저 검", "플라즈마 세이버",
    "하이퍼 광선검", "초신성 빔세이버", "은하수 광선검", "빅뱅 창세 광선검"
  ]}
];

export const ELEMENTS = [
  { id: "normal",  name: "무속성", emoji: "⚪", w: 28, atkM: 1.00, sellM: 1.00, costM: 1.00, brkD: 0,  col: "#cbd5e1", glow: "#64748b", desc: "균형잡힌 기본 속성" },
  { id: "fire",    name: "화염",   emoji: "🔥", w: 14, atkM: 1.18, sellM: 1.00, costM: 1.00, brkD: 0,  col: "#fb923c", glow: "#ef4444", desc: "공격력 +18%" },
  { id: "water",   name: "해양",   emoji: "💧", w: 14, atkM: 1.05, sellM: 1.18, costM: 1.00, brkD: 0,  col: "#38bdf8", glow: "#0284c7", desc: "판매가 +18%" },
  { id: "thunder", name: "번개",   emoji: "⚡", w: 12, atkM: 1.12, sellM: 1.05, costM: 0.92, brkD: 0,  col: "#fde047", glow: "#eab308", desc: "공격력 +12% · 비용 -8%" },
  { id: "poison",  name: "맹독",   emoji: "🌿", w: 10, atkM: 1.10, sellM: 1.12, costM: 1.00, brkD: 0,  col: "#4ade80", glow: "#16a34a", desc: "공격력 +10% · 판매 +12%" },
  { id: "ice",     name: "빙결",   emoji: "❄️", w: 10, atkM: 1.05, sellM: 1.05, costM: 1.00, brkD: -2, col: "#67e8f9", glow: "#06b6d4", desc: "파괴율 -2%p 완화" },
  { id: "dark",    name: "암흑",   emoji: "🌑", w: 8,  atkM: 1.28, sellM: 1.15, costM: 1.00, brkD: 2,  col: "#c084fc", glow: "#7e22ce", desc: "공격력 +28% · 파괴 +2%p" },
  { id: "sun",     name: "태양",   emoji: "✨", w: 4,  atkM: 1.38, sellM: 1.30, costM: 0.95, brkD: -3, col: "#fef08a", glow: "#f59e0b", desc: "희귀! 공+38%·판매+30%·파괴-3%p" }
];

// 레벨별 기본 스탯 [atk, cost, ok%, brk%, sell]
const BASE = [
  [10, 100, 95, 0, 0],           [18, 150, 90, 0, 80],          [30, 220, 85, 0, 180],
  [48, 320, 80, 0, 350],         [75, 450, 75, 0, 650],         [115, 650, 70, 5, 1200],
  [170, 900, 65, 8, 2100],       [250, 1200, 60, 10, 3600],     [360, 1600, 55, 13, 6000],
  [510, 2100, 50, 16, 9800],     [740, 2800, 45, 20, 16000],    [1050, 3600, 42, 23, 25000],
  [1480, 4600, 38, 26, 39000],   [2050, 5800, 35, 28, 60000],   [2850, 7400, 32, 30, 92000],
  [4000, 9500, 28, 33, 145000],  [5600, 12000, 25, 36, 230000], [7900, 15500, 22, 38, 370000],
  [11200, 20000, 19, 40, 600000],[16000, 26000, 16, 42, 980000],
  // 20~30강: 극한의 매운맛 구간
  [25000, 35000, 12, 68, 1800000],   [38000, 48000, 10, 75, 3200000],
  [58000, 65000, 8, 82, 5600000],    [88000, 88000, 6, 86, 9500000],
  [135000, 120000, 5, 90, 16000000], [210000, 165000, 4, 93, 27000000],
  [330000, 230000, 3, 95, 45000000], [520000, 320000, 2, 97, 75000000],
  [820000, 450000, 1.5, 98.5, 130000000], [1300000, 650000, 1, 99, 250000000],
  [2500000, 0, 0, 0, 999999999]
];

export function rollNewSword() {
  const fam = FAMILIES[Math.floor(Math.random() * FAMILIES.length)];
  let r = Math.random() * 100, el = ELEMENTS[0];
  for (const e of ELEMENTS) { r -= e.w; if (r <= 0) { el = e; break; } }
  return { family: fam.id, element: el.id };
}

function tierIdx(lv) {
  if (lv <= 0) return 0;
  if (lv <= 4) return 1;
  if (lv <= 9) return 2;
  if (lv <= 14) return 3;
  if (lv <= 19) return 4;
  if (lv <= 24) return 5;
  if (lv <= 29) return 6;
  return 7;
}

export function getSwordInfo(lv = 0, meta = null) {
  const safeLv = Math.max(0, Math.min(MAX_SWORD_LV, lv || 0));
  const fam = FAMILIES.find((f) => f.id === (meta && meta.family)) || FAMILIES[0];
  const el = ELEMENTS.find((e) => e.id === (meta && meta.element)) || ELEMENTS[0];
  const [atk0, cost0, ok, brk0, sell0] = BASE[safeLv];
  const brk = brk0 === 0 ? 0 : Math.max(1, Math.min(100 - ok, +(brk0 + el.brkD).toFixed(1)));
  const keep = safeLv >= MAX_SWORD_LV ? 0 : Math.max(0, +(100 - ok - brk).toFixed(1));
  const name = fam.tiers[tierIdx(safeLv)];
  return {
    lv: safeLv, name, fullName: `[${el.emoji}${el.name}] ${name}`,
    family: fam.id, familyName: fam.name,
    element: el.id, elName: el.name, elEmoji: el.emoji, elDesc: el.desc,
    atk: Math.round(atk0 * el.atkM), cost: Math.round(cost0 * el.costM),
    ok, brk, keep, sell: Math.round(sell0 * el.sellM),
    col: el.col, glow: el.glow, shape: fam.id
  };
}

export function getSwordTier(lv) {
  if (lv >= 25) return { code: "t5", label: "우주 신화", ms: 30000 };
  if (lv >= 20) return { code: "t4", label: "극한 전설", ms: 18000 };
  if (lv >= 15) return { code: "t3", label: "영웅",     ms: 10000 };
  if (lv >= 10) return { code: "t2", label: "희귀",     ms: 5500 };
  return { code: "t1", label: "일반", ms: 2500 };
}

export function rollSwordEnhance(lv, meta = null) {
  const cur = getSwordInfo(lv, meta);
  if (cur.lv >= MAX_SWORD_LV) return { result: "max", nextLv: MAX_SWORD_LV };
  const r = Math.random() * 100;
  if (r < cur.ok) return { result: "success", nextLv: cur.lv + 1 };
  if (r < cur.ok + cur.brk) return { result: "break", nextLv: 0, bonus: Math.round(cur.sell * 0.12) };
  return { result: "keep", nextLv: cur.lv };
}

// 아바타 등 뒤 장착용 3D 검 메시 (속성 색 + 강화 스케일 반영)
export function buildSwordMesh(THREE, lv = 0, meta = null) {
  const info = getSwordInfo(lv, meta);
  const g = new THREE.Group();
  const len = 0.6 + Math.min(lv, 30) * 0.032;
  const wid = (info.shape === "club" || info.shape === "knife" ? 0.11 : 0.075) + Math.min(lv, 25) * 0.004;
  const colHex = parseInt(info.col.slice(1), 16);
  const glowHex = parseInt(info.glow.slice(1), 16);

  const hilt = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.22, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x451a03, flatShading: true })
  );
  hilt.position.y = -0.11; g.add(hilt);

  const bladeMat = new THREE.MeshStandardMaterial({
    color: colHex, emissive: glowHex,
    emissiveIntensity: lv >= 25 ? 0.9 : lv >= 20 ? 0.65 : lv >= 10 ? 0.35 : 0.12,
    metalness: info.shape === "club" ? 0.15 : 0.55, roughness: 0.28, flatShading: true
  });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(wid, len, 0.04), bladeMat);
  blade.position.y = len / 2 + 0.02; g.add(blade);

  if (lv >= 10) {
    const aura = new THREE.Mesh(
      new THREE.BoxGeometry(wid * 1.65, len + 0.14, 0.08),
      new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: lv >= 20 ? 0.34 : 0.18 })
    );
    aura.position.y = len / 2 + 0.05; g.add(aura);
  }
  return g;
}

// 서해안(태안 36.78°N, 126.14°E) 실제 천문 일출/일몰 계산기
export function getSunInfo(date = new Date()) {
  const lat = 36.78, lon = 126.14, tz = 9;
  const N = Math.floor((date - new Date(date.getFullYear(), 0, 0)) / 86400000);
  const g = (2 * Math.PI / 365) * (N - 1);
  const eot = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const latR = lat * Math.PI / 180;
  const cosH = Math.cos(90.833 * Math.PI / 180) / (Math.cos(latR) * Math.cos(decl)) - Math.tan(latR) * Math.tan(decl);
  const haDeg = Math.acos(Math.max(-1, Math.min(1, cosH))) * 180 / Math.PI;
  const noon = 720 - 4 * lon - eot + tz * 60;
  const riseMin = noon - 4 * haDeg, setMin = noon + 4 * haDeg;
  const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.round(m % 60)).padStart(2, "0")}`;
  const nowMin = date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
  const curHa = ((nowMin - noon) / 4) * Math.PI / 180;
  const elevDeg = Math.asin(Math.sin(latR) * Math.sin(decl) + Math.cos(latR) * Math.cos(decl) * Math.cos(curHa)) * 180 / Math.PI;
  const nextJan1 = new Date(date.getMonth() === 0 && date.getDate() === 1 ? date.getFullYear() : date.getFullYear() + 1, 0, 1);
  const dday = Math.ceil((nextJan1 - new Date(date.getFullYear(), date.getMonth(), date.getDate())) / 86400000);
  return { sunrise: fmt(riseMin), sunset: fmt(setMin), riseMin, setMin, elevDeg, dday };
}
