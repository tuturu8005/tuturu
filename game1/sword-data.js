// +0강 ~ +20강 검 키우기 데이터 + 3D 검 메시 + 서해안 실시간 일출/일몰 계산기
export const SWORDS = [
  { lv: 0,  name: "나무 몽둥이",      atk: 10,   cost: 100,   ok: 95, brk: 0,  sell: 0,      col: 0x92400e, glow: 0 },
  { lv: 1,  name: "녹슨 단검",        atk: 18,   cost: 150,   ok: 90, brk: 0,  sell: 80,     col: 0x78716c, glow: 0 },
  { lv: 2,  name: "무쇠 낚시칼",      atk: 30,   cost: 220,   ok: 85, brk: 0,  sell: 180,    col: 0x94a3b8, glow: 0 },
  { lv: 3,  name: "단련된 철검",      atk: 48,   cost: 320,   ok: 80, brk: 0,  sell: 350,    col: 0xcbd5e1, glow: 0 },
  { lv: 4,  name: "갯바위 사브르",    atk: 75,   cost: 450,   ok: 75, brk: 0,  sell: 650,    col: 0xe2e8f0, glow: 0 },
  { lv: 5,  name: "은빛 강철검",      atk: 115,  cost: 650,   ok: 70, brk: 5,  sell: 1200,   col: 0xf1f5f9, glow: 0x38bdf8 },
  { lv: 6,  name: "밀물의 청검",      atk: 170,  cost: 900,   ok: 65, brk: 8,  sell: 2100,   col: 0x38bdf8, glow: 0x0ea5e9 },
  { lv: 7,  name: "산호초 레이피어",  atk: 250,  cost: 1200,  ok: 60, brk: 10, sell: 3600,   col: 0x2dd4bf, glow: 0x14b8a6 },
  { lv: 8,  name: "노을빛 대검",      atk: 360,  cost: 1600,  ok: 55, brk: 13, sell: 6000,   col: 0xfb923c, glow: 0xf97316 },
  { lv: 9,  name: "홍염의 클레이모어",atk: 510,  cost: 2100,  ok: 50, brk: 16, sell: 9800,   col: 0xf43f5e, glow: 0xe11d48 },
  { lv: 10, name: "서해 수호자 검",   atk: 740,  cost: 2800,  ok: 45, brk: 20, sell: 16000,  col: 0x60a5fa, glow: 0x2563eb },
  { lv: 11, name: "심해 번개검",      atk: 1050, cost: 3600,  ok: 42, brk: 23, sell: 25000,  col: 0xfacc15, glow: 0xeab308 },
  { lv: 12, name: "자수정 성검",      atk: 1480, cost: 4600,  ok: 38, brk: 26, sell: 39000,  col: 0xc084fc, glow: 0x9333ea },
  { lv: 13, name: "별빛 유성검",      atk: 2050, cost: 5800,  ok: 35, brk: 28, sell: 60000,  col: 0x818cf8, glow: 0x4f46e5 },
  { lv: 14, name: "여명의 창천검",    atk: 2850, cost: 7400,  ok: 32, brk: 30, sell: 92000,  col: 0x67e8f9, glow: 0x06b6d4 },
  { lv: 15, name: "일출의 황금 대검", atk: 4000, cost: 9500,  ok: 28, brk: 33, sell: 145000, col: 0xfde047, glow: 0xf59e0b },
  { lv: 16, name: "태양신 엑스칼리버",atk: 5600, cost: 12000, ok: 25, brk: 36, sell: 230000, col: 0xfdba74, glow: 0xea580c },
  { lv: 17, name: "은하수 진공검",    atk: 7900, cost: 15500, ok: 22, brk: 38, sell: 370000, col: 0xe879f9, glow: 0xc026d3 },
  { lv: 18, name: "차원 절단기",      atk: 11200,cost: 20000, ok: 19, brk: 40, sell: 600000, col: 0xfb7185, glow: 0xbe123c },
  { lv: 19, name: "신화 용사의 검",   atk: 16000,cost: 26000, ok: 16, brk: 42, sell: 980000, col: 0x5eead4, glow: 0x0d9488 },
  { lv: 20, name: "지구 수호 성검",   atk: 25000,cost: 0,     ok: 0,  brk: 0,  sell: 2000000,col: 0xffffff, glow: 0xfde047 }
];

export function getSwordInfo(lv) {
  return SWORDS[Math.max(0, Math.min(SWORDS.length - 1, lv || 0))];
}

export function rollSwordEnhance(lv) {
  const cur = getSwordInfo(lv);
  if (cur.lv >= 20) return { result: "max", nextLv: 20 };
  const r = Math.random() * 100;
  if (r < cur.ok) return { result: "success", nextLv: cur.lv + 1 };
  if (r < cur.ok + cur.brk) return { result: "break", nextLv: 0, bonus: Math.round(cur.sell * 0.15) };
  return { result: "keep", nextLv: cur.lv };
}

// 로우폴리 3D 검 메시 (아바타 등 뒤 & 낚시터 공용)
export function buildSwordMesh(THREE, lv = 0) {
  const info = getSwordInfo(lv);
  const g = new THREE.Group();
  const len = 0.62 + Math.min(lv, 20) * 0.038;
  const wid = 0.075 + Math.min(lv, 15) * 0.005;

  const hilt = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.22, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x451a03, flatShading: true })
  );
  hilt.position.y = -0.11;
  g.add(hilt);

  if (lv >= 1) {
    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.24 + Math.min(lv, 12) * 0.014, 0.065, 0.08),
      new THREE.MeshStandardMaterial({ color: lv >= 10 ? 0xfacc15 : 0x64748b, metalness: 0.5, roughness: 0.35 })
    );
    g.add(guard);
  }

  const bladeMat = new THREE.MeshStandardMaterial({
    color: info.col,
    emissive: info.glow || 0x000000,
    emissiveIntensity: lv >= 15 ? 0.65 : lv >= 10 ? 0.42 : lv >= 5 ? 0.22 : 0,
    metalness: lv >= 2 ? 0.55 : 0.05,
    roughness: lv >= 2 ? 0.25 : 0.85,
    flatShading: true
  });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(wid, len, 0.036), bladeMat);
  blade.position.y = len / 2 + 0.02;
  g.add(blade);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(wid * 0.68, 0.14, 4), bladeMat);
  tip.rotation.y = Math.PI / 4;
  tip.position.y = len + 0.09;
  g.add(tip);

  if (lv >= 10) {
    const aura = new THREE.Mesh(
      new THREE.BoxGeometry(wid * 1.55, len + 0.14, 0.07),
      new THREE.MeshBasicMaterial({ color: info.glow, transparent: true, opacity: lv >= 15 ? 0.28 : 0.16 })
    );
    aura.position.y = len / 2 + 0.05;
    g.add(aura);
  }
  return g;
}

// 서해안(충남 태안 36.78°N, 126.14°E) 실제 천문 일출/일몰 & 태양 고도 계산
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
  const riseMin = noon - 4 * haDeg;
  const setMin = noon + 4 * haDeg;

  const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.round(m % 60)).padStart(2, "0")}`;
  const nowMin = date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
  const curHa = ((nowMin - noon) / 4) * Math.PI / 180;
  const elevDeg = Math.asin(Math.sin(latR) * Math.sin(decl) + Math.cos(latR) * Math.cos(decl) * Math.cos(curHa)) * 180 / Math.PI;

  const nextJan1 = new Date(date.getMonth() === 0 && date.getDate() === 1 ? date.getFullYear() : date.getFullYear() + 1, 0, 1);
  const dday = Math.ceil((nextJan1 - new Date(date.getFullYear(), date.getMonth(), date.getDate())) / 86400000);
  return { sunrise: fmt(riseMin), sunset: fmt(setMin), riseMin, setMin, elevDeg, dday };
}
