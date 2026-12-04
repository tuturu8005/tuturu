// +0강 ~ +30강 검 키우기 데이터 (+20~30강 극한의 매운맛) + 3D 검 빌더 + 일출/일몰
export const MAX_SWORD_LV = 30;
export const AVATAR_CHANGE_COST = 50000;

export const SWORDS = [
  { lv: 0,  name: "나무 몽둥이",        atk: 10,      cost: 100,    ok: 95,  brk: 0,    sell: 0,         col: "#92400e", glow: "",        shape: "club" },
  { lv: 1,  name: "부엌 식칼",          atk: 18,      cost: 150,    ok: 90,  brk: 0,    sell: 80,        col: "#cbd5e1", glow: "",        shape: "knife" },
  { lv: 2,  name: "사시미 회칼",        atk: 30,      cost: 220,    ok: 85,  brk: 0,    sell: 180,       col: "#e2e8f0", glow: "",        shape: "sashimi" },
  { lv: 3,  name: "무쇠 단검",          atk: 48,      cost: 320,    ok: 80,  brk: 0,    sell: 350,       col: "#94a3b8", glow: "",        shape: "dagger" },
  { lv: 4,  name: "단련된 철검",        atk: 75,      cost: 450,    ok: 75,  brk: 0,    sell: 650,       col: "#cbd5e1", glow: "",        shape: "straight" },
  { lv: 5,  name: "은빛 레이피어",      atk: 115,     cost: 650,    ok: 70,  brk: 5,    sell: 1200,      col: "#f8fafc", glow: "#38bdf8", shape: "rapier" },
  { lv: 6,  name: "갯바위 시미터",      atk: 170,     cost: 900,    ok: 65,  brk: 8,    sell: 2100,      col: "#38bdf8", glow: "#0ea5e9", shape: "scimitar" },
  { lv: 7,  name: "밀물의 청룡도",      atk: 250,     cost: 1200,   ok: 60,  brk: 10,   sell: 3600,      col: "#2dd4bf", glow: "#14b8a6", shape: "dao" },
  { lv: 8,  name: "산호초 삼지창",      atk: 360,     cost: 1600,   ok: 55,  brk: 13,   sell: 6000,      col: "#06b6d4", glow: "#22d3ee", shape: "trident" },
  { lv: 9,  name: "서해 해적 사브르",   atk: 510,     cost: 2100,   ok: 50,  brk: 16,   sell: 9800,      col: "#fbbf24", glow: "#f59e0b", shape: "scimitar" },
  { lv: 10, name: "노을빛 대검",        atk: 740,     cost: 2800,   ok: 45,  brk: 20,   sell: 16000,     col: "#fb923c", glow: "#f97316", shape: "broad" },
  { lv: 11, name: "홍염의 클레이모어",  atk: 1050,    cost: 3600,   ok: 42,  brk: 23,   sell: 25000,     col: "#f43f5e", glow: "#e11d48", shape: "flame" },
  { lv: 12, name: "심해 뇌전검",        atk: 1480,    cost: 4600,   ok: 38,  brk: 26,   sell: 39000,     col: "#facc15", glow: "#eab308", shape: "lightning" },
  { lv: 13, name: "빙하 수정검",        atk: 2050,    cost: 5800,   ok: 35,  brk: 28,   sell: 60000,     col: "#67e8f9", glow: "#06b6d4", shape: "crystal" },
  { lv: 14, name: "자수정 룬블레이드",  atk: 2850,    cost: 7400,   ok: 32,  brk: 30,   sell: 92000,     col: "#c084fc", glow: "#9333ea", shape: "rune" },
  { lv: 15, name: "황금 광선검",        atk: 4000,    cost: 9500,   ok: 28,  brk: 33,   sell: 145000,    col: "#fde047", glow: "#facc15", shape: "saber" },
  { lv: 16, name: "여명의 진홍 카타나", atk: 5600,    cost: 12000,  ok: 25,  brk: 36,   sell: 230000,    col: "#fb7185", glow: "#e11d48", shape: "katana" },
  { lv: 17, name: "용비늘 대검",        atk: 7900,    cost: 15500,  ok: 22,  brk: 38,   sell: 370000,    col: "#34d399", glow: "#059669", shape: "dragon" },
  { lv: 18, name: "혈월의 대낫",        atk: 11200,   cost: 20000,  ok: 19,  brk: 40,   sell: 600000,    col: "#e11d48", glow: "#9f1239", shape: "scythe" },
  { lv: 19, name: "일출의 엑스칼리버",  atk: 16000,   cost: 26000,  ok: 16,  brk: 42,   sell: 980000,    col: "#fef08a", glow: "#f59e0b", shape: "holy" },
  // ── 20강 ~ 30강: 극한의 매운맛 구간 ──
  { lv: 20, name: "태양신 헬리오스 검", atk: 25000,   cost: 35000,  ok: 12,  brk: 68,   sell: 1800000,   col: "#fdba74", glow: "#ea580c", shape: "solar" },
  { lv: 21, name: "은하수 성운검",      atk: 38000,   cost: 48000,  ok: 10,  brk: 75,   sell: 3200000,   col: "#818cf8", glow: "#4f46e5", shape: "nebula" },
  { lv: 22, name: "차원 균열검",        atk: 58000,   cost: 65000,  ok: 8,   brk: 82,   sell: 5600000,   col: "#e879f9", glow: "#a21caf", shape: "rift" },
  { lv: 23, name: "시공 절단기",        atk: 88000,   cost: 88000,  ok: 6,   brk: 86,   sell: 9500000,   col: "#38bdf8", glow: "#1d4ed8", shape: "saber" },
  { lv: 24, name: "심연의 크툴루 대검", atk: 135000,  cost: 120000, ok: 5,   brk: 90,   sell: 16000000,  col: "#f43f5e", glow: "#881337", shape: "dragon" },
  { lv: 25, name: "초신성 붕괴검",      atk: 210000,  cost: 165000, ok: 4,   brk: 93,   sell: 27000000,  col: "#fb923c", glow: "#dc2626", shape: "flame" },
  { lv: 26, name: "블랙홀 사상지평검",  atk: 330000,  cost: 230000, ok: 3,   brk: 95,   sell: 45000000,  col: "#a855f7", glow: "#581c87", shape: "void" },
  { lv: 27, name: "신화 창조의 성검",   atk: 520000,  cost: 320000, ok: 2,   brk: 97,   sell: 75000000,  col: "#5eead4", glow: "#0d9488", shape: "holy" },
  { lv: 28, name: "은하계 심판자",      atk: 820000,  cost: 450000, ok: 1.5, brk: 98.5, sell: 130000000, col: "#fde047", glow: "#ca8a04", shape: "solar" },
  { lv: 29, name: "태초의 창세검",      atk: 1300000, cost: 650000, ok: 1,   brk: 99,   sell: 250000000, col: "#f0abfc", glow: "#c026d3", shape: "genesis" },
  { lv: 30, name: "지구 수호 신검",     atk: 2500000, cost: 0,      ok: 0,   brk: 0,    sell: 999999999, col: "#ffffff", glow: "#fde047", shape: "genesis" }
];

export function getSwordInfo(lv) {
  return SWORDS[Math.max(0, Math.min(MAX_SWORD_LV, lv || 0))];
}

export function getSwordTier(lv) {
  if (lv >= 25) return { code: "t5", label: "우주 신화", ms: 30000 };
  if (lv >= 20) return { code: "t4", label: "극한 전설", ms: 18000 };
  if (lv >= 15) return { code: "t3", label: "영웅",     ms: 10000 };
  if (lv >= 10) return { code: "t2", label: "희귀",     ms: 5500 };
  return { code: "t1", label: "일반", ms: 2500 };
}

export function rollSwordEnhance(lv) {
  const cur = getSwordInfo(lv);
  if (cur.lv >= MAX_SWORD_LV) return { result: "max", nextLv: MAX_SWORD_LV };
  const r = Math.random() * 100;
  if (r < cur.ok) return { result: "success", nextLv: cur.lv + 1 };
  if (r < cur.ok + cur.brk) return { result: "break", nextLv: 0, bonus: Math.round(cur.sell * 0.12) };
  return { result: "keep", nextLv: cur.lv };
}

// 3D 아바타 등 뒤 장착용 로우폴리 검 (30강 스케일 & 오라 지원)
export function buildSwordMesh(THREE, lv = 0) {
  const info = getSwordInfo(lv);
  const g = new THREE.Group();
  const len = 0.6 + Math.min(lv, 30) * 0.032;
  const wid = 0.075 + Math.min(lv, 25) * 0.004;
  const colHex = parseInt(info.col.slice(1), 16);
  const glowHex = info.glow ? parseInt(info.glow.slice(1), 16) : 0;

  const hilt = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.22, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x451a03, flatShading: true })
  );
  hilt.position.y = -0.11; g.add(hilt);

  if (lv >= 1) {
    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.24 + Math.min(lv, 20) * 0.012, 0.065, 0.08),
      new THREE.MeshStandardMaterial({ color: lv >= 15 ? 0xfacc15 : 0x64748b, metalness: 0.55, roughness: 0.3 })
    );
    g.add(guard);
  }

  const bladeMat = new THREE.MeshStandardMaterial({
    color: colHex, emissive: glowHex,
    emissiveIntensity: lv >= 25 ? 0.9 : lv >= 20 ? 0.7 : lv >= 10 ? 0.4 : lv >= 5 ? 0.2 : 0,
    metalness: lv >= 2 ? 0.6 : 0.05, roughness: lv >= 2 ? 0.22 : 0.85, flatShading: true
  });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(wid, len, 0.036), bladeMat);
  blade.position.y = len / 2 + 0.02; g.add(blade);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(wid * 0.68, 0.15, 4), bladeMat);
  tip.rotation.y = Math.PI / 4; tip.position.y = len + 0.09; g.add(tip);

  if (lv >= 10) {
    const aura = new THREE.Mesh(
      new THREE.BoxGeometry(wid * 1.65, len + 0.16, 0.075),
      new THREE.MeshBasicMaterial({ color: glowHex || colHex, transparent: true, opacity: lv >= 20 ? 0.34 : 0.18 })
    );
    aura.position.y = len / 2 + 0.05; g.add(aura);
  }
  return g;
}

// 서해안(충남 태안 36.78°N, 126.14°E) 실제 일출/일몰 계산기
export function getSunInfo(date = new Date()) {
  const lat = 36.78, lon = 126.14, tz = 9;
  const start = new Date(date.getFullYear(), 0, 0);
  const N = Math.floor((date - start) / 86400000);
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
