// 12대 무기 계열 × 8대 속성 + +30강 v1.2.4 밸런스 (파괴율 직관화 · 초중반 판매가 상향 · 8대 속성 리밸런싱)
export const MAX_SWORD_LV = 30;
export const AVATAR_CHANGE_COST = 100000;

export const FAMILIES = [
  { id: "club",     name: "몽둥이", tiers: ["썩은 나뭇가지", "테이프 감은 막대", "대못 박힌 몽둥이", "쇠파이프 몽둥이", "강철 철퇴", "거인의 곤봉", "용뼈 파쇄봉", "행성 붕괴 곤봉", "태초의 신목 몽둥이"] },
  { id: "knife",    name: "식칼",   tiers: ["이 빠진 버터나이프", "녹슨 부엌식칼", "주방장 식칼", "장인의 중식도", "백정의 대식칼", "참치 해체도", "용고기 대식칼", "차원 절단 중식도", "우주 해체 신식칼"] },
  { id: "sword",    name: "장검",   tiers: ["부러진 나무검", "무딘 연습검", "무쇠 장검", "기사의 강철검", "룬 클레이모어", "용살자 대검", "태양신 엑스칼리버", "은하 심판 대검", "지구 수호 성검"] },
  { id: "katana",   name: "카타나", tiers: ["갈라진 대나무", "수련용 목도", "날 선 죽도", "무사의 타치", "명검 마사무네", "요도 무라마사", "혈월의 카타나", "시공 발도검", "태초의 신도"] },
  { id: "dagger",   name: "단검",   tiers: ["플라스틱 빵칼", "낡은 과도", "낚시용 나이프", "도적의 단검", "암살자의 비수", "그림자 송곳니", "차원 붕괴 비수", "성운의 쌍단검", "운명 절단 단검"] },
  { id: "trident",  name: "삼지창", tiers: ["휜 일회용 포크", "녹슨 밭갈퀴", "갯벌 작살", "어부의 삼지창", "산호초 삼지창", "해신의 삼지창", "심해 군주 삼지창", "성좌의 삼지창", "태초의 해신창"] },
  { id: "scythe",   name: "대낫",   tiers: ["구부러진 호미", "녹슨 풀낫", "수확의 낫", "밤까마귀 낫", "사신의 대낫", "혈월의 대낫", "영혼 수확자", "블랙홀 대낫", "우주 종말의 대낫"] },
  { id: "saber",    name: "광선검", tiers: ["방전된 야광봉", "깜빡이는 손전등", "형광등 검", "레이저 검", "플라즈마 세이버", "하이퍼 광선검", "초신성 빔세이버", "은하수 광선검", "빅뱅 창세 광선검"] },
  { id: "axe",      name: "도끼",   tiers: ["날 나간 장작도끼", "녹슨 손도끼", "나무꾼 도끼", "전사의 전투도끼", "광전사 양날도끼", "용비늘 배틀액스", "뇌신의 토마호크", "은하 절단 도끼", "태초의 개벽부"] },
  { id: "umbrella", name: "우산",   tiers: ["찢어진 비닐우산", "살 휜 편의점우산", "튼튼한 장우산", "강철 신사우산", "폭풍 방어 우산", "태풍의 검우산", "천둥의 신우산", "성운의 방패우산", "천공 수호 성우산"] },
  { id: "leek",     name: "대파",   tiers: ["시든 흙대파", "마트 할인 대파", "싱싱한 국산대파", "황금빛 특대파", "강철 섬유 대파", "용의 숨결 대파", "태양광 합성 대파", "은하수 천년파", "세계수 창세 신파"] },
  { id: "fish",     name: "생선검", tiers: ["말라비틀어진 멸치", "냉동 고등어", "살 오른 갈치검", "단단한 참돔검", "황금 다금바리검", "대왕 참치 대검", "심해 청새치 검", "레비아탄 대검", "우주 고래 신검"] }
];

// v1.2.4 8대 속성 리밸런싱 (무속성=무결점 올라운더 · 타 속성 장단점 뚜렷화 · 암흑 리스크 보상 강화)
export const ELEMENTS = [
  { id: "normal",  name: "무속성", emoji: "⚪", w: 26, atkM: 1.00, sellM: 1.00, costM: 1.00, brkD: 0,  col: "#cbd5e1", glow: "#64748b", desc: "단점 없는 표준 올라운더" },
  { id: "fire",    name: "화염",   emoji: "🔥", w: 14, atkM: 1.22, sellM: 0.88, costM: 1.00, brkD: 0,  col: "#fb923c", glow: "#ef4444", desc: "공격+22% · 판매-12%" },
  { id: "water",   name: "해양",   emoji: "💧", w: 14, atkM: 0.90, sellM: 1.16, costM: 1.10, brkD: 0,  col: "#38bdf8", glow: "#0284c7", desc: "판매+16% · 비용+10%·공-10%" },
  { id: "thunder", name: "번개",   emoji: "⚡", w: 12, atkM: 0.95, sellM: 0.88, costM: 0.88, brkD: 0,  col: "#fde047", glow: "#eab308", desc: "비용-12% · 판매-12%·공-5%" },
  { id: "poison",  name: "맹독",   emoji: "🌿", w: 10, atkM: 1.10, sellM: 1.08, costM: 1.12, brkD: 0,  col: "#4ade80", glow: "#16a34a", desc: "공+10%·판매+8% · 비용+12%" },
  { id: "ice",     name: "빙결",   emoji: "❄️", w: 10, atkM: 0.90, sellM: 0.82, costM: 1.00, brkD: -2, col: "#67e8f9", glow: "#06b6d4", desc: "파괴-2%p · 판매-18%·공-10%" },
  { id: "dark",    name: "암흑",   emoji: "🌑", w: 9,  atkM: 1.38, sellM: 1.28, costM: 1.00, brkD: 2,  col: "#c084fc", glow: "#7e22ce", desc: "공+38%·판매+28% · 파괴+2%p" },
  { id: "sun",     name: "태양",   emoji: "✨", w: 5,  atkM: 1.30, sellM: 1.20, costM: 1.20, brkD: -3, col: "#fef08a", glow: "#f59e0b", desc: "희귀! 공+30%·판매+20%·파괴-3%p · 비용+20%" }
];

// 매 강화(0~30)마다 추가되는 시각 진화 라벨
export const LV_UPGRADE_TAG = [
  "볼품없는 폐품", "임시 테이프 보수", "녹 제거 완료", "날끝 연마", "손잡이 가죽 마감",
  "보석 박힘·오라 발현", "금속 광택 코팅", "날개 가드 장착", "1차 룬 각인", "날 톱니 가공",
  "황금 손잡이·외곽 기운", "이중 룬 각인", "코어 수정 장착", "속성 불꽃 일렁임", "부유 수정 2개",
  "영웅 날개 개방", "에너지 혈맥 관통", "부유 수정 4개", "상단 문장 각인", "광휘 후광 개방",
  "전설 마법진 전개", "이중 회전 마법진", "쌍둥이 호위검 소환", "성광 십자 섬광", "고압 번개 방전",
  "우주 쌍고리 전개", "심연 블랙홀 핵", "삼중 신성 후광", "8갈래 태양 광선", "태초의 왕관 강림",
  "지구 수호 완전 각성"
];

// 레벨별 기본 스탯 [atk, cost, ok%, brk%, sell]
// v1.2.4: 1~10강 파괴 1~10%, 11~19강 10.5~14.5%, 20~29강 17~17.5% 유지 · 초중반 판매가 대폭 상향
const BASE = [
  [10,      100,    95,   0,    0],
  [18,      200,    90,   1,    80],
  [30,      300,    85,   2,    240],
  [48,      450,    80,   3,    520],
  [75,      620,    75,   4,    950],
  [115,     900,    57.5, 5,    1650],
  [170,     1250,   49,   6,    2900],
  [250,     1650,   41.5, 7,    5200],
  [360,     2200,   34.5, 8,    9000],
  [510,     2900,   28.5, 9,    15500],
  [740,     3900,   23.5, 10,   27000],
  [1050,    5000,   20.5, 10.5, 48000],
  [1480,    6400,   18,   11,   88000],
  [2050,    8000,   16,   11.5, 160000],
  [2850,    10200,  14,   12,   300000],
  [4000,    13000,  11.5, 12.5, 580000],
  [5600,    16500,  10,   13,   1150000],
  [7900,    21500,  8.5,  13.5, 2400000],
  [11200,   27500,  7,    14,   5200000],
  [16000,   36000,  6,    14.5, 13000000],
  [25000,   48000,  3.5,  17,   38000000],
  [38000,   66000,  3,    17,   180000000],
  [58000,   90000,  2.5,  17.5, 900000000],
  [88000,   122000, 2,    17.5, 4500000000],
  [135000,  165000, 1.6,  17.5, 22000000000],
  [210000,  228000, 1.3,  17.5, 100000000000],
  [330000,  318000, 1,    17.5, 450000000000],
  [520000,  440000, 0.8,  17.5, 2000000000000],
  [820000,  620000, 0.6,  17.5, 9000000000000],
  [1300000, 900000, 0.5,  17.5, 40000000000000],
  [2500000, 0,      0,    0,    99999999999999]
];

export function rollNewSword() {
  const fam = FAMILIES[Math.floor(Math.random() * FAMILIES.length)];
  let r = Math.random() * 100, el = ELEMENTS[0];
  for (const e of ELEMENTS) { r -= e.w; if (r <= 0) { el = e; break; } }
  return { family: fam.id, element: el.id };
}

function tierIdx(lv) {
  if (lv === 0) return 0;
  if (lv <= 2) return 1;
  if (lv <= 5) return 2;
  if (lv <= 9) return 3;
  if (lv <= 14) return 4;
  if (lv <= 19) return 5;
  if (lv <= 24) return 6;
  if (lv <= 29) return 7;
  return 8;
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
    visualTag: LV_UPGRADE_TAG[safeLv] || "",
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

// 3D 아바타 장착용 로우폴리 검
export function buildSwordMesh(THREE, lv = 0, meta = null) {
  const info = getSwordInfo(lv, meta);
  const g = new THREE.Group();
  const len = 0.52 + Math.min(lv, 30) * 0.036;
  const wid = (["club", "knife", "axe", "fish"].includes(info.shape) ? 0.12 : 0.075) + Math.min(lv, 25) * 0.004;
  const colHex = parseInt(info.col.slice(1), 16), glowHex = parseInt(info.glow.slice(1), 16);

  const hilt = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.22, 0.06),
    new THREE.MeshStandardMaterial({ color: lv >= 10 ? 0xfacc15 : 0x451a03, flatShading: true })
  );
  hilt.position.y = -0.11; g.add(hilt);

  if (lv >= 1) {
    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.22 + Math.min(lv, 15) * 0.01, 0.055, 0.075),
      new THREE.MeshStandardMaterial({ color: lv >= 10 ? 0xfacc15 : 0x64748b, metalness: 0.5, roughness: 0.35, flatShading: true })
    );
    g.add(guard);
  }

  const bladeMat = new THREE.MeshStandardMaterial({
    color: lv === 0 ? 0x6b7280 : colHex, emissive: lv >= 5 ? glowHex : 0x000000,
    emissiveIntensity: lv >= 25 ? 0.95 : lv >= 20 ? 0.7 : lv >= 10 ? 0.38 : 0.18,
    metalness: lv >= 3 ? 0.55 : 0.05, roughness: lv >= 3 ? 0.25 : 0.9, flatShading: true
  });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(wid, len, 0.042), bladeMat);
  blade.position.y = len / 2 + 0.02; g.add(blade);

  if (lv >= 10) {
    const aura = new THREE.Mesh(
      new THREE.BoxGeometry(wid * 1.65, len + 0.16, 0.08),
      new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: lv >= 20 ? 0.36 : 0.18 })
    );
    aura.position.y = len / 2 + 0.05; g.add(aura);
  }
  return g;
}

// 서해안(태안) / 동해안(정동진) 실제 천문 일출/일몰 계산기
export function getSunInfo(date = new Date(), region = "west") {
  const isEast = region === "east";
  const lat = isEast ? 37.69 : 36.78;
  const lon = isEast ? 129.04 : 126.14;
  const tz = 9;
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
