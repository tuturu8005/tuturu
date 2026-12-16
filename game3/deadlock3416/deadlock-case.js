function mulberry32(seed) {
  let a = (seed >>> 0) || 3416;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SUSPECT_PROFILES = [
  {
    id: "seoyeon",
    name: "한서연",
    role: "로봇 제어 수석",
    badge: "🔵",
    colorHex: 0x3b82f6,
    pos: { x: 2.35, z: 2.45, yaw: -0.35 },
    locLabel: "메인룸 중앙 작업대 앞",
    trait: "냉철하고 논리적이지만 자기 코드 지적에는 예민함",
    personalItem: "파란색 USB 동글(LUDEC)",
    innocentSpot: "침실 통창 앞에서 서울 야경을 보며 펌웨어 문서를 검수했다",
    innocentLocShort: "침실 창가"
  },
  {
    id: "taejun",
    name: "박태준",
    role: "하드웨어 엔지니어",
    badge: "🟠",
    colorHex: 0xf97316,
    pos: { x: 1.55, z: 5.55, yaw: 1.35 },
    locLabel: "메인룸 브라운 소파 앞",
    trait: "거칠고 직설적이며 수석 연구원과 평소 자주 충돌함",
    personalItem: "절연 코팅 작업 장갑",
    innocentSpot: "메인룸 브라운 소파에 누워 잠깐 눈을 붙이고 있었다",
    innocentLocShort: "메인룸 소파"
  },
  {
    id: "yujin",
    name: "최유진",
    role: "비전·AI 연구원",
    badge: "🟣",
    colorHex: 0xa855f7,
    pos: { x: 2.55, z: -1.65, yaw: 0.45 },
    locLabel: "침실 침대 옆",
    trait: "말수가 적고 ZED-M 카메라와 홈캠 영상을 가장 잘 다룸",
    personalItem: "검은색 카메라 렌즈 캡",
    innocentSpot: "게스트 화장실 세면대에서 찬물로 세수하고 돌아왔다",
    innocentLocShort: "게스트 화장실"
  },
  {
    id: "minho",
    name: "정민호",
    role: "보안·인프라 담당",
    badge: "🟢",
    colorHex: 0x22c55e,
    pos: { x: 6.45, z: 4.75, yaw: -1.45 },
    locLabel: "현관 복도 출입문 근처",
    trait: "스위트룸 출입 로그와 전원 배선 구조를 통째로 꿰고 있음",
    personalItem: "마스터 출입 카드 스트랩",
    innocentSpot: "현관 통신 단자함 앞에서 호텔 와이파이 공유기를 재부팅했다",
    innocentLocShort: "현관 단자함"
  }
];

export const METHODS = [
  {
    id: "torque",
    name: "RB-Y1 토크 압살",
    short: "로봇 강제 가동",
    weaponClueTitle: "RB-Y1 손목 파손 & ROS2 92Nm 로그",
    weaponClueLoc: "메인룸 RB-Y1 발밑 안전구역",
    weaponPos: { x: 3.35, y: 0.22, z: 4.10 },
    propType: "torque_wrench",
    forensicHint: "피해자 흉부에 7축 로봇 그리퍼 자국과 92Nm 이상 토크 압착 흔적이 선명하다. 비상정지(E-Stop)가 의도적으로 바이패스돼 있었다.",
    vrVisual: "꺼져 있던 RB-Y1의 우측 팔이 갑자기 치켜들리며 붉은 스파크가 튄다",
    vrAudio: "서보 모터 과부하 굉음 (92Nm PEAK) + 금속 충돌음"
  },
  {
    id: "voltage",
    name: "고전압 EXT-POWER 감전",
    short: "고전압 배선 감전",
    weaponClueTitle: "절단된 고전압 피복 & 탄 자국",
    weaponClueLoc: "메인룸 블랙 데스크 아래",
    weaponPos: { x: 1.25, y: 0.14, z: 3.95 },
    propType: "burnt_cable",
    forensicHint: "RB-Y1 외부전원(EXT POWER) 배선이 날카롭게 벗겨져 있고 카펫에 전기 아크 탄 자국이 남았다. 피해자 오른손에 감전 화상이 있다.",
    vrVisual: "푸른 전기 아크 섬광이 메인룸을 1.5초간 대낮처럼 번쩍 비춘다",
    vrAudio: "지지직— 고전압 방전음 + 차단기 떨어지는 '탁!' 소리"
  },
  {
    id: "poison",
    name: "진정제 와인 독살",
    short: "와인 독극물 혼입",
    weaponClueTitle: "깨진 와인잔 & 빈 진정제 앰플",
    weaponClueLoc: "메인룸 동쪽 검은 대리석 수납장 위",
    weaponPos: { x: 5.65, y: 0.92, z: 1.55 },
    propType: "poison_glass",
    forensicHint: "동쪽 검은 대리석 하부장 위 와인잔 바닥에 미용해 백색 진정제 결정이 가라앉아 있다. 피해자는 급성 호흡억제로 쓰러졌다.",
    vrVisual: "어둠 속에서 누군가 대리석 수납장 앞 와인잔에 작은 유리병을 털어 넣는다",
    vrAudio: "유리 앰플 부러지는 '딱' 소리 + 잔이 바닥에 구르는 소리"
  },
  {
    id: "cord",
    name: "욕실 밀실 코드 교살",
    short: "블라인드 코드 교살",
    weaponClueTitle: "끊긴 커튼 코드 & 젖은 슬리퍼",
    weaponClueLoc: "메인 욕실 세면대 앞",
    weaponPos: { x: 7.30, y: 0.90, z: -1.65 },
    propType: "cut_cord",
    forensicHint: "욕실 세면대 옆에 가위로 잘린 굵은 블라인드 나일론 코드가 떨어져 있고, 피해자 목의 교살 흔적 너비와 0.1mm 오차 없이 일치한다.",
    vrVisual: "욕실 불투명 유리문 너머로 격렬한 그림자 2개가 얽혔다가 하나가 쓰러진다",
    vrAudio: "욕실 미닫이문 닫히는 소리 + 물 떨어지는 소리 사이 짧은 신음"
  }
];

export const MOTIVES = [
  {
    id: "firmware",
    name: "핵심 펌웨어(RLWRLD) 유출 은폐",
    safeDocTitle: "기밀 감사 메일 출력본 (펌웨어 유출)",
    safeDocText: (culprit) => `[대외비] 김도진 수석의 임시 저장 메일: "내일 오전 9시 본사에 ${culprit.name}의 RLWRLD 핵심 제어 펌웨어 무단 반출 증거를 제출하겠다."`,
    memoHint: "피해자가 오늘 밤 '핵심 코드 유출자'를 내일 아침 본사에 신고하겠다고 경고했다."
  },
  {
    id: "embezzle",
    name: "연구비 횡령 감사 폭로 저지",
    safeDocTitle: "가짜 부품 영수증 묶음 (3.2억 횡령)",
    safeDocText: (culprit) => `[감사 적발] 유령 거래처로 3억 2천만 원이 빠져나간 승인 서명란에 '${culprit.name}' 도장이 찍혀 있으며, 김도진이 빨간 펜으로 '형사 고발 예정'이라 적었다.`,
    memoHint: "호텔 스위트룸 장비 발주 명세서에서 3억 원대 비자금이 발견되어 피해자가 격노했다."
  },
  {
    id: "patent",
    name: "특허 단독 등재 배신 보복",
    safeDocTitle: "국제 특허 발명자 삭제 통보서",
    safeDocText: (culprit) => `[특허 출원 변경] 2년간 공동 개발한 핵심 특허에서 '${culprit.name}'의 이름이 오늘 자로 삭제되고 김도진 단독 등재로 변경된 결재 서류.`,
    memoHint: "오늘 저녁 특허 최종 발명자 명단에서 누군가의 이름이 통째로 빠졌다는 소문이 돌았다."
  },
  {
    id: "accident",
    name: "과거 실험실 안전사고 은폐 협박",
    safeDocTitle: "삭제된 2025년 실험실 사고 보고서",
    safeDocText: (culprit) => `[비공개 사고 로그] 작년 로봇 폭주 사고의 실제 책임자가 '${culprit.name}'임을 증명하는 원본 블랙박스 백업. 김도진이 이 파일로 계속 압박해 왔다.`,
    memoHint: "작년 로봇 오작동 사고의 진짜 책임자 원본 로그를 피해자가 금고에 숨겨두고 있었다."
  }
];

const CRIME_TIMES = [
  { label: "02:14", minOffset: 14, code: "0214" },
  { label: "02:28", minOffset: 28, code: "0228" },
  { label: "02:41", minOffset: 41, code: "0241" },
  { label: "02:53", minOffset: 53, code: "0253" },
  { label: "03:04", minOffset: 64, code: "0304" }
];

export function generateDeadlockCase(seed = Date.now()) {
  const rnd = mulberry32(Number(seed) || 3416);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

  const culprit = pick(SUSPECT_PROFILES);
  const method = pick(METHODS);
  const motive = pick(MOTIVES);
  const crimeTime = pick(CRIME_TIMES);

  // 동적 방탈출 퍼즐 2종 비밀번호 (단서를 찾으면 100% 논리적으로 풀림!)
  const rosPin = String(1000 + Math.floor(rnd() * 8999));
  const safePin = String(1000 + Math.floor(rnd() * 8999));

  // 각 용의자의 진술 & 알리바이 생성 (범인만 crimeTime 시각에 결정적 거짓말!)
  const otherTime = CRIME_TIMES.find((t) => t.label !== crimeTime.label) || CRIME_TIMES[0];
  const suspects = SUSPECT_PROFILES.map((sp) => {
    const isCulprit = sp.id === culprit.id;
    const alibi = isCulprit
      ? `${crimeTime.label}쯤엔 난 ${sp.innocentLocShort}에 혼자 있었어. 메인룸 쪽엔 얼씬도 안 했다고.`
      : `${crimeTime.label}에는 분명히 ${sp.innocentSpot}. 원하면 ZED-M 녹화나 타임라인 확인해 봐.`;
    return {
      ...sp,
      isCulprit,
      alibi,
      bpm: isCulprit ? 84 : 72 + Math.floor(rnd() * 8),
      corneredLevel: 0 // 0=평온, 1=동요, 2=자백 직전
    };
  });

  // 사건에 맞춰 3416호 곳곳에 자동 배치되는 3D 물증 6종!
  const clues = [
    {
      id: "clue_victim_note",
      title: "피해자 수첩 & ROS2 접속 메모",
      loc: "메인룸 흰 대형 책상 (노트북 옆)",
      pos: { x: 3.55, y: 0.96, z: 1.56 },
      color: 0x38bdf8,
      category: "escape",
      summary: `김도진 수석의 수첩 마지막 장: "데드락 해제 전 반드시 ROS2 터미널을 열어 ZED-M 녹화를 확인하라. 오늘 야근 터미널 PIN: [${rosPin}]"`,
      pinHint: `ROS2 PIN: ${rosPin}`
    },
    {
      id: "clue_weapon",
      title: method.weaponClueTitle,
      loc: method.weaponClueLoc,
      pos: method.weaponPos,
      color: 0xf43f5e,
      category: "method",
      summary: `[물증 · 살해 수법] ${method.forensicHint} 현장 바로 옆 바닥에 '${culprit.personalItem}'의 파편이 미세하게 떨어져 있다!`
    },
    {
      id: "clue_bed_memo",
      title: "침실 협탁 찢어진 메모 (금고 암호)",
      loc: "침실 침대 옆 협탁 위",
      pos: { x: 1.15, y: 0.62, z: -4.18 },
      color: 0xf59e0b,
      category: "escape",
      summary: `피해자가 급히 찢어 숨긴 쪽지: "${motive.memoHint} 증거 서류는 동쪽 검은 대리석 하부장 금고에 넣었다. 금고 비밀번호: [${safePin}]"`,
      pinHint: `금고 PIN: ${safePin}`
    },
    {
      id: "clue_foyer_log",
      title: "3416호 스마트 도어락 출입 기록",
      loc: "현관 복도 출입문 옆 벽면",
      pos: { x: 8.02, y: 1.38, z: 4.48 },
      color: 0x22c55e,
      category: "alibi",
      summary: `[출입 로그] 02:00 이후 3416호 현관문을 나간 사람은 0명. 03:16 비상 데드락이 걸릴 때까지 용의자 4명 전원 스위트룸 내부에 있었다. (외부 침입자 0%)`
    },
    {
      id: "clue_bath_item",
      title: "욕실 거울 습기 자국 & 시계 파편",
      loc: "메인 욕실 메인 세면대",
      pos: { x: 7.72, y: 0.92, z: -0.92 },
      color: 0xa855f7,
      category: "time",
      summary: `[사망 시각 단서] 깨진 피해자의 손목시계 바늘이 정확히 [${crimeTime.label}]에 멈춰 있다! 이 시각에 거짓 알리바이를 대는 자가 진범이다.`
    },
    {
      id: "clue_safe_doc",
      title: motive.safeDocTitle,
      loc: "동쪽 대리석 하부장 금고 내부",
      pos: { x: 5.55, y: 0.92, z: 1.85 },
      color: 0xfacc15,
      category: "motive",
      lockedBySafe: true,
      summary: `[결정적 동기 문서] ${motive.safeDocText(culprit)}`
    }
  ];

  // VR ZED-M 스테레오 카메라 타임라인 녹화 이벤트 (02:00 ~ 03:16, 총 76분!)
  const innocents = suspects.filter((s) => !s.isCulprit);
  const vrEvents = [
    {
      min: 5,
      time: "02:05",
      title: "야근 종료 · 동료 4명 실내 대기",
      detail: "김도진 수석이 메인룸 책상에서 작업 중. 전원 정상.",
      isCritical: false,
      waveform: 0.22
    },
    {
      min: Math.max(8, crimeTime.minOffset - 10),
      time: `02:${String(Math.max(8, crimeTime.minOffset - 10)).padStart(2, "0")}`,
      title: `${innocents[0].name} 이동 확인`,
      detail: `${innocents[0].name}이(가) ${innocents[0].innocentLocShort} 방향으로 걸어가는 모습이 찍혔다. (알리바이 일치)`,
      isCritical: false,
      waveform: 0.34
    },
    {
      min: crimeTime.minOffset,
      time: crimeTime.label,
      title: `⚠️ [결정적 순간 · ${crimeTime.label}] ${method.short} 발생!`,
      detail: `${method.vrVisual}. 카메라 구석에 '${culprit.name}'의 실루엣과 '${culprit.personalItem}'이 선명하게 스쳐 지나간다! (${culprit.name}은(는) 이때 ${culprit.innocentLocShort}에 있었다고 거짓말했다!)`,
      audioNote: method.vrAudio,
      isCritical: true,
      waveform: 1.0
    },
    {
      min: Math.min(71, crimeTime.minOffset + 8),
      time: crimeTime.minOffset + 8 >= 60 ? `03:${String(crimeTime.minOffset + 8 - 60).padStart(2, "0")}` : `02:${String(crimeTime.minOffset + 8).padStart(2, "0")}`,
      title: `${innocents[1].name} · ${innocents[2].name} 대화 녹음`,
      detail: `두 사람이 복도/침실 쪽에서 야근 마무리를 얘기하는 음성이 잡혔다. (범행과 무관)`,
      isCritical: false,
      waveform: 0.38
    },
    {
      min: 75,
      time: "03:15",
      title: "👁️ [관측자 역설 글리치]",
      detail: "전원이 꺼진 직전 1초... 어둠 속 카메라 렌즈 바로 앞에서 누군가 당신을 똑바로 쳐다보며 속삭인다: \"...네가 보고 있는 거 다 알아.\"",
      isCritical: false,
      isHorror: true,
      waveform: 0.72
    },
    {
      min: 76,
      time: "03:16",
      title: "🚨 SUITE 3416 비상 데드락 발동",
      detail: "전원 차단 및 출입문 비상 데드락 잠금. ZED-M 녹화 종료.",
      isCritical: false,
      waveform: 0.55
    }
  ].sort((a, b) => a.min - b.min);

  return {
    seed,
    caseCode: `CASE-${String(seed % 10000).padStart(4, "0")}`,
    victimName: "김도진 수석 연구원",
    culprit,
    method,
    motive,
    crimeTime,
    rosPin,
    safePin,
    suspects,
    clues,
    vrEvents
  };
}
