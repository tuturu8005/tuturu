function mulberry32(seed) {
  let a = (seed >>> 0) || 3416;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWith(arr, rnd) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const SURNAMES = ["김", "이", "박", "최", "정", "강", "조", "윤", "장", "임", "한", "오", "서", "신", "권", "황"];
const GIVEN_NAMES = [
  "서연", "태준", "유진", "민호", "도현", "지훈", "수빈", "예린", "하준", "채원",
  "건우", "시우", "다은", "현우", "소연", "준혁", "나연", "성민", "지아", "재원"
];
const ROLES = ["보안 엔지니어", "전력 기사", "로봇 제어", "시설 관리", "네트워크 팀", "VIP 요원", "시스템 관리", "현장 스태프"];
const SUIT_COLORS = [
  { badge: "🔵", hex: 0x3b82f6 }, { badge: "🟠", hex: 0xf97316 },
  { badge: "🟣", hex: 0xa855f7 }, { badge: "🟢", hex: 0x22c55e },
  { badge: "🟡", hex: 0xeab308 }, { badge: "🩵", hex: 0x06b6d4 }
];

export const MAP_SCOPES = {
  SUITE_ONLY: {
    id: "SUITE_ONLY",
    name: "3416호 밀실 탈출",
    short: "3416 밀실",
    desc: "3416호 현관문이 봉쇄됐다! 퓨즈 2개 → 배전반 → 분할암호 금고 카드키 → 미션 4개 완료 후 현관문으로 탈출!",
    exitLabel: "🚪 3416호 현관 탈출 게이트 (카드키 스와이프!)",
    exitPos: { x: 8.12, z: 5.00, floor: 34 },
    allowCorridor: false,
    allowLobby: false
  },
  FLOOR_34: {
    id: "FLOOR_34",
    name: "34층 복도 · 3418 화물실 대탈출",
    short: "34F 복도+화물실",
    desc: "34층 전역이 봉쇄됐다! 스위트룸·77m 복도·3418 화물실에 흩어진 퓨즈와 암호를 모아 34F 엘베홀로 탈출!",
    exitLabel: "🚪 34F 엘리베이터 홀 비상 탈출 게이트!",
    exitPos: { x: 14.18, z: 16.55, floor: 34 },
    allowCorridor: true,
    allowLobby: false
  },
  FULL_HOTEL: {
    id: "FULL_HOTEL",
    name: "호텔 전층 대탈출 (34F ↔ 엘베 ↔ 1F 로비)",
    short: "34F+엘베+1F로비",
    desc: "34층과 1층 그랜드 로비 전체가 봉쇄됐다! 실시간 엘리베이터로 오가며 방탈출 장치를 풀고 1F 정문으로 탈출!",
    exitLabel: "🚪 1F 그랜드 로비 정문 탈출 게이트!",
    exitPos: { x: 138.20, z: 0.00, floor: 1 },
    allowCorridor: true,
    allowLobby: true
  }
};

const AI_SPOTS_SUITE = [
  { x: 2.25, z: 2.55, yaw: -0.35, floor: 34, locLabel: "메인룸 작업대" },
  { x: 1.55, z: 5.50, yaw: 1.35,  floor: 34, locLabel: "메인룸 소파" },
  { x: 2.45, z: -1.65, yaw: 0.45, floor: 34, locLabel: "침실" },
  { x: 6.55, z: 4.95, yaw: -1.50, floor: 34, locLabel: "현관 복도" },
  { x: 6.75, z: -1.45, yaw: 1.20, floor: 34, locLabel: "메인 욕실" }
];
const AI_SPOTS_CORR = [
  { x: 9.48, z: 1.20,  yaw: 0.0,   floor: 34, locLabel: "34층 북측 복도" },
  { x: 12.60, z: 11.40, yaw: -1.55, floor: 34, locLabel: "3418 화물실" },
  { x: 14.20, z: 19.60, yaw: -2.20, floor: 34, locLabel: "34F 엘베홀" }
];
const AI_SPOTS_LOBBY = [
  { x: 111.50, z: 0.40,  yaw: 1.55,  floor: 1, locLabel: "1F 엘베홀" },
  { x: 132.50, z: 3.20,  yaw: -2.20, floor: 1, locLabel: "1F 그랜드 로비" },
  { x: 132.80, z: 24.50, yaw: 3.10,  floor: 1, locLabel: "1F 남측 라운지" }
];

// 퓨즈 2개 + 분할 암호 메모 2개 배치 후보 (항상 보행 통로 쪽으로 노출!)
const ITEM_SPOTS_SUITE = [
  { x: 1.25, y: 0.62, z: -3.70, floor: 34, loc: "3416 침실 협탁 앞" },
  { x: 7.15, y: 0.12, z: -0.95, floor: 34, loc: "3416 메인 욕실 세면대 앞" },
  { x: 2.85, y: 0.12, z: 6.10,  floor: 34, loc: "3416 메인룸 유리탁자 앞" },
  { x: 6.25, y: 0.12, z: 6.25,  floor: 34, loc: "3416 게스트 화장실 입구" },
  { x: 1.32, y: 0.12, z: 3.85,  floor: 34, loc: "3416 블랙 데스크 옆" },
  { x: 3.70, y: 0.94, z: 2.08,  floor: 34, loc: "3416 메인룸 흰 책상 앞" }
];
const ITEM_SPOTS_CORR = [
  { x: 9.48, y: 0.12, z: -6.50,  floor: 34, loc: "34층 북측 복도" },
  { x: 12.10, y: 0.12, z: 10.45, floor: 34, loc: "3418 화물실 바닥" },
  { x: 15.80, y: 0.12, z: 19.80, floor: 34, loc: "34F 엘베홀 중앙" },
  { x: 9.48, y: 0.12, z: 14.50,  floor: 34, loc: "34층 남측 복도" }
];
const ITEM_SPOTS_LOBBY = [
  { x: 108.50, y: 0.12, z: -0.60, floor: 1, loc: "1F 엘베홀 폭포 앞" },
  { x: 129.00, y: 0.12, z: -11.50, floor: 1, loc: "1F 와인 쇼케이스 앞" },
  { x: 133.50, y: 0.12, z: 13.50, floor: 1, loc: "1F 프론트 데스크 앞" },
  { x: 133.20, y: 0.12, z: 34.50, floor: 1, loc: "1F 남측 라운지 앞" }
];

const VENTS_SUITE = [
  { id: "vent_main", label: "3416 메인룸 벤트", x: 1.50, z: 2.35, floor: 34 },
  { id: "vent_bed",  label: "3416 침실 벤트",   x: 1.80, z: -2.40, floor: 34 },
  { id: "vent_bath", label: "3416 욕실 벤트",   x: 6.75, z: -0.60, floor: 34 }
];
const VENTS_CORR = [
  { id: "vent_freight", label: "3418 화물실 벤트", x: 13.40, z: 10.60, floor: 34 },
  { id: "vent_hall34",  label: "34F 엘베홀 벤트",  x: 15.80, z: 21.40, floor: 34 }
];
const VENTS_LOBBY = [
  { id: "vent_hall1f",  label: "1F 엘베홀 벤트",   x: 106.50, z: 1.80, floor: 1 },
  { id: "vent_lobby1f", label: "1F 로비 남측 벤트", x: 135.20, z: 22.00, floor: 1 }
];

const TASK_SPOTS_SUITE = [
  { id: "t_mem_desk",   kind: "memory",   title: "보안 패턴 매트릭스",  loc: "블랙 데스크 앞",      x: 1.38, y: 0.90, z: 3.45,  floor: 34 },
  { id: "t_wire_tv",    kind: "wires",    title: "TV 보안선 재연결",    loc: "메인룸 TV 앞",        x: 2.75, y: 0.72, z: 7.15,  floor: 34 },
  { id: "t_scan_bath",  kind: "scan",     title: "욕실 생체 센서 인증", loc: "메인 욕실 거울 앞",   x: 7.15, y: 1.05, z: -1.65, floor: 34 },
  { id: "t_tune_bed",   kind: "tune",     title: "침실 비상 통신 조율", loc: "침실 통창 앞",        x: 1.60, y: 0.90, z: -1.10, floor: 34 }
];
const TASK_SPOTS_CORR = [
  { id: "t_seq_freight", kind: "sequence", title: "3418 화물실 전력부팅", loc: "3418 화물실",         x: 12.80, y: 1.00, z: 12.10, floor: 34 },
  { id: "t_tune_corr",   kind: "tune",     title: "34F 복도 중계기 조율", loc: "34층 북측 복도",      x: 9.48,  y: 1.15, z: -12.0, floor: 34 },
  { id: "t_mem_hall34",  kind: "memory",   title: "34F 엘베홀 패턴인증",  loc: "34F 엘베홀",          x: 16.40, y: 1.05, z: 18.80, floor: 34 }
];
const TASK_SPOTS_LOBBY = [
  { id: "t_wire_1f", kind: "wires",    title: "1F 프론트 주전력선",  loc: "1F 프론트 데스크", x: 126.20, y: 1.12, z: 11.20, floor: 1 },
  { id: "t_seq_1f",  kind: "sequence", title: "1F 정문 서버 동기화", loc: "1F 그랜드 로비",   x: 135.80, y: 1.05, z: -2.50, floor: 1 }
];

export function generateParadoxEscapeMatch(seed = Date.now(), forcedScope = "RANDOM", aiCount = 4) {
  const rnd = mulberry32(Number(seed) || 3416);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

  const scopeKeys = ["SUITE_ONLY", "FLOOR_34", "FULL_HOTEL"];
  const scope = MAP_SCOPES[MAP_SCOPES[forcedScope] ? forcedScope : pick(scopeKeys)];

  const used = new Set();
  const makeName = () => {
    for (let i = 0; i < 40; i++) {
      const n = pick(SURNAMES) + pick(GIVEN_NAMES);
      if (!used.has(n)) { used.add(n); return n; }
    }
    return `크루${Math.floor(rnd() * 99)}`;
  };

  // 동적 4자리 금고 암호를 앞 2자리 / 뒤 2자리로 분할! (진정한 협동 방탈출!)
  const pinA = String(10 + Math.floor(rnd() * 89));
  const pinB = String(10 + Math.floor(rnd() * 89));
  const safePin = `${pinA}${pinB}`;

  // AI 크루원/임포스터 생성
  let aiPool = [...AI_SPOTS_SUITE];
  if (scope.allowCorridor) aiPool = [...AI_SPOTS_SUITE.slice(0, 3), ...AI_SPOTS_CORR];
  if (scope.allowLobby) aiPool = [...AI_SPOTS_SUITE.slice(0, 2), ...AI_SPOTS_CORR.slice(0, 2), ...AI_SPOTS_LOBBY];
  const aiSpots = shuffleWith(aiPool, rnd);
  const aiRoles = shuffleWith(ROLES, rnd);
  const aiCols = shuffleWith(SUIT_COLORS, rnd);

  const count = Math.max(0, Math.min(4, Number(aiCount) || 0));
  const impIdx = count > 0 ? Math.floor(rnd() * count) : -1;
  const suspects = [];
  for (let i = 0; i < count; i++) {
    const sp = aiSpots[i % aiSpots.length];
    suspects.push({
      id: `ai_${i}`,
      name: makeName(),
      role: aiRoles[i % aiRoles.length],
      badge: aiCols[i % aiCols.length].badge,
      colorHex: aiCols[i % aiCols.length].hex,
      pos: { x: sp.x, z: sp.z, yaw: sp.yaw, floor: sp.floor },
      locLabel: sp.locLabel,
      innocentLocShort: sp.locLabel,
      alibi: `방금 ${sp.locLabel} 쪽에서 퓨즈랑 암호 찾고 있었어!`,
      isCulprit: i === impIdx,
      bpm: i === impIdx ? 86 : 74,
      alive: true,
      ejected: false
    });
  }

  // ★ 5개 핵심 방탈출 3D 오브젝트 (퓨즈 A · 퓨즈 B · 암호 앞 2자리 · 암호 뒤 2자리 · 금고 속 마스터 카드키!) ★
  let itemPool = [...ITEM_SPOTS_SUITE];
  if (scope.allowCorridor) itemPool = [...ITEM_SPOTS_SUITE.slice(0, 3), ...ITEM_SPOTS_CORR];
  if (scope.allowLobby) itemPool = [...ITEM_SPOTS_SUITE.slice(0, 2), ...ITEM_SPOTS_CORR.slice(0, 2), ...ITEM_SPOTS_LOBBY];
  const pickedSpots = shuffleWith(itemPool, rnd);

  const escapeItems = [
    {
      id: "fuse_a",
      kind: "fuse",
      title: "🔋 에너지 퓨즈 A",
      loc: pickedSpots[0].loc,
      pos: pickedSpots[0],
      color: 0xf59e0b
    },
    {
      id: "fuse_b",
      kind: "fuse",
      title: "🔋 에너지 퓨즈 B",
      loc: pickedSpots[1].loc,
      pos: pickedSpots[1],
      color: 0xfb923c
    },
    {
      id: "pin_part1",
      kind: "note",
      title: `🔑 암호 조각 ① [${pinA}__]`,
      shortTitle: "금고 암호 앞 2자리",
      loc: pickedSpots[2].loc,
      pos: pickedSpots[2],
      color: 0xfacc15
    },
    {
      id: "pin_part2",
      kind: "note",
      title: `🔑 암호 조각 ② [__${pinB}]`,
      shortTitle: "금고 암호 뒤 2자리",
      loc: pickedSpots[3].loc,
      pos: pickedSpots[3],
      color: 0x38bdf8
    },
    {
      id: "master_card",
      kind: "card",
      title: "💳 마스터 탈출 카드키",
      shortTitle: "마스터 탈출 카드키",
      loc: "3416 동쪽 대리석 금고 내부",
      pos: { x: 5.38, y: 0.92, z: 1.75, floor: 34 },
      color: 0x22c55e,
      lockedBySafe: true
    }
  ];

  // 보안 해제 미니게임 4종
  let taskPool = [...TASK_SPOTS_SUITE];
  if (scope.allowCorridor) taskPool = [...TASK_SPOTS_SUITE.slice(0, 2), ...TASK_SPOTS_CORR];
  if (scope.allowLobby) taskPool = [...TASK_SPOTS_SUITE.slice(0, 2), ...TASK_SPOTS_CORR.slice(0, 1), ...TASK_SPOTS_LOBBY];
  const tasks = shuffleWith(taskPool, rnd).slice(0, 4).map((t) => ({ ...t, done: false }));

  // 벤트 네트워크
  const vents = [...VENTS_SUITE];
  if (scope.allowCorridor) vents.push(...VENTS_CORR);
  if (scope.allowLobby) vents.push(...VENTS_LOBBY);

  return {
    seed,
    matchCode: `PX-${String(seed % 10000).padStart(4, "0")}`,
    scope,
    pinA,
    pinB,
    safePin,
    suspects,
    culprit: impIdx >= 0 ? suspects[impIdx] : null,
    escapeItems,
    tasks,
    vents
  };
}
