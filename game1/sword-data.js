// 12대 무기 계열 × 8대 속성 (계열별 완전 독립 진화 컨셉) + +30강 극한 매운맛 밸런스
export const MAX_SWORD_LV = 30;
export const AVATAR_CHANGE_COST = 50000;

export const FAMILIES = [
  { id: "club", name: "몽둥이",
    tiers: ["썩은 나뭇가지", "테이프 감은 막대", "대못 박힌 몽둥이", "철조망 야구배트", "강철 철퇴", "거인의 황금곤봉", "용암 파쇄봉", "행성 붕괴 곤봉", "태초의 신목 몽둥이"],
    steps: ["갈라진 나무", "청테이프 보수", "대못 박기", "철조망 감기", "쇠파이프 용접", "철퇴 가시 장착", "황금 띠 두름", "마그마 균열", "중력장 궤도", "신목 각성"] },
  { id: "knife", name: "식칼",
    tiers: ["이 빠진 버터칼", "녹슨 부엌식칼", "주방장 식칼", "장인의 중식도", "백정의 대식칼", "참치 해체도", "미슐랭 황금식칼", "차원 절단 중식도", "우주 해체 신식칼"],
    steps: ["이 빠진 날", "숫돌 초벌 연마", "키친타월 손잡이", "미슐랭 별 각인", "웍 불쇼 코팅", "참치 해체 톱날", "황금 도마 기운", "요리왕 광휘", "차원 베기 파동", "우주 식재료 해체"] },
  { id: "sword", name: "장검",
    tiers: ["부러진 나무검", "철판 덧댄 연습검", "무쇠 장검", "기사의 강철검", "룬 클레이모어", "용살자 대검", "태양신 엑스칼리버", "은하 심판 대검", "지구 수호 성검"],
    steps: ["부러진 목검", "철판 덧대기", "기사단 문장", "고대 룬 각인", "성수 축복 광택", "용비늘 코등이", "천사의 쌍날개", "성광 마법진", "태양 십자 섬광", "지구 수호 각성"] },
  { id: "katana", name: "카타나",
    tiers: ["갈라진 대나무", "끈 감은 목도", "날 선 죽도", "무사의 타치", "명검 마사무네", "요도 무라마사", "혈월의 카타나", "시공 발도검", "태초의 신도"],
    steps: ["갈라진 대나무", "무명끈 손잡이", "벚꽃 잎 흩날림", "검신 혈흔 각인", "발도 번개 기운", "붉은 달 현현", "요기 안개 개방", "시공 절단 균열", "쌍검 환영 분신", "신도 완전 현현"] },
  { id: "dagger", name: "단검",
    tiers: ["플라스틱 빵칼", "절연테이프 과도", "낚시용 나이프", "도적의 단검", "암살자의 비수", "그림자 송곳니", "차원 붕괴 비수", "성운의 쌍단검", "운명 절단 단검"],
    steps: ["무딘 빵칼", "검정 절연테이프", "맹독 방울 코팅", "암살자 붕대", "그림자 잔상", "쌍수 분신 소환", "보라 암흑 안개", "차원 틈새 개방", "운명의 실 절단", "절대 암살 각성"] },
  { id: "trident", name: "삼지창",
    tiers: ["휜 일회용 포크", "미역 감긴 갈퀴", "갯벌 작살", "어부의 삼지창", "산호초 삼지창", "해신의 삼지창", "심해 군주 삼지창", "성좌의 삼지창", "태초의 해신창"],
    steps: ["구부러진 포크", "미역 줄기 얽힘", "따개비·산호 부착", "바다 거품 일렁임", "소용돌이 해류", "해신의 황금 왕관", "폭풍우 번개", "심해 크라켄 기운", "성좌 해일 전개", "태초의 바다 지배"] },
  { id: "scythe", name: "대낫",
    tiers: ["구부러진 호미", "짚단 묶은 풀낫", "수확의 낫", "밤까마귀 낫", "사신의 대낫", "혈월의 대낫", "영혼 수확자", "블랙홀 대낫", "우주 종말의 대낫"],
    steps: ["녹슨 밭호미", "짚단 동여매기", "까마귀 깃털", "저주 쇠사슬 감기", "도깨비불 영혼", "붉은 보름달", "사신 해골 문장", "심연 블랙홀 핵", "차원 붕괴 궤도", "우주 종말 수확"] },
  { id: "saber", name: "광선검",
    tiers: ["방전된 야광봉", "건전지 테이핑검", "형광등 검", "RGB 레이저검", "플라즈마 세이버", "하이퍼 광선검", "초신성 빔세이버", "은하수 광선검", "빅뱅 창세 광선검"],
    steps: ["방전된 야광봉", "AA 건전지 부착", "안정기 형광 발광", "3색 RGB 프리즘", "플라즈마 코일", "십자 빔 가드", "과부하 전기 스파크", "위성 에너지 링", "초신성 빔 폭주", "빅뱅 광자 각성"] },
  { id: "axe", name: "도끼",
    tiers: ["날 나간 장작도끼", "밧줄 감은 손도끼", "나무꾼 도끼", "전사의 전투도끼", "광전사 양날도끼", "용비늘 배틀액스", "뇌신의 토마호크", "은하 절단 도끼", "태초의 개벽부"],
    steps: ["이 빠진 도끼", "삼베 밧줄 보강", "강철 양날 증축", "북유럽 전사 룬", "전투 붉은 도료", "뇌신 벼락 두르기", "용암 균열 날", "발할라 황금 후광", "천지 분열 광선", "태초의 개벽"] },
  { id: "umbrella", name: "우산",
    tiers: ["찢어진 비닐우산", "청테이프 우산", "튼튼한 장우산", "강철 신사우산", "무지개 우산", "태풍의 검우산", "천둥의 신우산", "성운의 방패우산", "천공 수호 성우산"],
    steps: ["찢어진 비닐", "청테이프 땜빵", "빗방울 방수 코팅", "티타늄 우산살", "7색 무지개 아치", "태풍 회오리 기류", "피뢰침 번개 충전", "은하수 별빛 천개", "성좌 방어막 전개", "천공 절대 수호"] },
  { id: "leek", name: "대파",
    tiers: ["시든 흙대파", "물 준 시장대파", "싱싱한 국산대파", "이슬 머금은 특대파", "광합성 황금대파", "강철 섬유 대파", "용의 숨결 대파", "은하수 천년파", "세계수 창세 신파"],
    steps: ["시든 흙대파", "물뿌리개 새싹", "아침 이슬 방울", "햇살 광합성 발광", "황금 뿌리 각성", "유기농 별빛 꽃", "세계수 나뭇잎", "태양열 초록 오라", "성운 엽록체 링", "세계수 신파 강림"] },
  { id: "fish", name: "생선검",
    tiers: ["마른 멸치", "냉동 고등어", "살 오른 갈치검", "단단한 참돔검", "황금 다금바리검", "대왕 참치 대검", "심해 청새치 검", "레비아탄 대검", "우주 고래 신검"],
    steps: ["말라비틀어진 멸치", "급속 냉동 얼음결정", "은빛 비늘 광택", "파도 물보라", "황금 지느러미", "참치 뱃살 광휘", "심해 발광 기관", "용왕의 여의주", "은하수 고래 궤도", "우주 고래 강림"] }
];

export const ELEMENTS = [
  { id: "normal",  name: "무속성", emoji: "⚪", w: 26, atkM: 1.00, sellM: 1.00, costM: 1.00, brkD: 0,  col: "#cbd5e1", glow: "#64748b", desc: "기본 속성" },
  { id: "fire",    name: "화염",   emoji: "🔥", w: 14, atkM: 1.18, sellM: 1.00, costM: 1.00, brkD: 0,  col: "#fb923c", glow: "#ef4444", desc: "공격력 +18%" },
  { id: "water",   name: "해양",   emoji: "💧", w: 14, atkM: 1.05, sellM: 1.18, costM: 1.00, brkD: 0,  col: "#38bdf8", glow: "#0284c7", desc: "판매가 +18%" },
  { id: "thunder", name: "번개",   emoji: "⚡", w: 12, atkM: 1.12, sellM: 1.05, costM: 0.92, brkD: 0,  col: "#fde047", glow: "#eab308", desc: "공+12% · 비용-8%" },
  { id: "poison",  name: "맹독",   emoji: "🌿", w: 10, atkM: 1.10, sellM: 1.12, costM: 1.00, brkD: 0,  col: "#4ade80", glow: "#16a34a", desc: "공+10% · 판매+12%" },
  { id: "ice",     name: "빙결",   emoji: "❄️", w: 10, atkM: 1.05, sellM: 1.05, costM: 1.00, brkD: -2, col: "#67e8f9", glow: "#06b6d4", desc: "파괴율 -2%p 완화" },
  { id: "dark",    name: "암흑",   emoji: "🌑", w: 9,  atkM: 1.28, sellM: 1.15, costM: 1.00, brkD: 2,  col: "#c084fc", glow: "#7e22ce", desc: "공+28% · 파괴+2%p" },
  { id: "sun",     name: "태양",   emoji: "✨", w: 5,  atkM: 1.38, sellM: 1.30, costM: 0.95, brkD: -3, col: "#fef08a", glow: "#f59e0b", desc: "희귀! 공+38%·판매+30%·파괴-3%p" }
];

const BASE = [
  [10, 100, 95, 0, 0],           [18, 150, 90, 0, 80],          [30, 220, 85, 0, 180],
  [48, 320, 80, 0, 350],         [75, 450, 75, 0, 650],         [115, 650, 70, 5, 1200],
  [170, 900, 65, 8, 2100],       [250, 1200, 60, 10, 3600],     [360, 1600, 55, 13, 6000],
  [510, 2100, 50, 16, 9800],     [740, 2800, 45, 20, 16000],    [1050, 3600, 42, 23, 25000],
  [1480, 4600, 38, 26, 39000],   [2050, 5800, 35, 28, 60000],   [2850, 7400, 32, 30, 92000],
  [4000, 9500, 28, 33, 145000],  [5600, 12000, 25, 36, 230000], [7900, 15500, 22, 38, 370000],
  [11200, 20000, 19, 40, 600000],[16000, 26000, 16, 42, 980000],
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
  const stepIdx = safeLv === 0 ? 0 : Math.min(9, Math.ceil(safeLv / 3));
  const subStep = safeLv === 0 ? "" : ` (${["초기", "강화", "극대화"][(safeLv - 1) % 3]})`;
  const name = fam.tiers[tierIdx(safeLv)];
  return {
    lv: safeLv, name, fullName: `[${el.emoji}${el.name}] ${name}`,
    visualTag: fam.steps[stepIdx] + subStep,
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

// 3D 아바타 등 뒤 장착용 로우폴리 무기 (속성 색 + 강화 스케일)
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

  const bladeMat = new THREE.MeshStandardMaterial({
    color: lv === 0 ? 0x6b7280 : colHex, emissive: lv >= 4 ? glowHex : 0x000000,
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

// 서해안(태안 36.78°N, 126.14°E) 실제 천문 일출/일몰 & 태양 고도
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
