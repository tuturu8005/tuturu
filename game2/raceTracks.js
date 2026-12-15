import * as THREE from 'three';
import {
  toonGradientMap,
  createToonMat,
  addOutlinedMesh,
  createCheckeredTexture
} from './models.js';

export const ROAD_HALF = 22;
export const CURB_OUTER = 25;
export const WALL_OUTER = 29;
export const TRACK_SAMPLES = 400;

export const TRACK_LIST = [
  {
    id: 'village_fingers',
    name: '🏘️ 빌리지 손가락 GP',
    shortName: '빌리지 손가락',
    tag: '5연속 꼬불꼬불 헤어핀 · 스카이 나무다리 & 숲 점프 지름길',
    skyColor: 0x60a5fa,
    fogColor: 0xbae6fd,
    sunColor: 0xfffbeb,
    ambientIntensity: 0.82,
    groundColor: '#65a30d',
    roadColor: '#3b485c',
    curbA: '#ef4444',
    curbB: '#ffffff',
    wallA: '#facc15',
    wallB: '#ef4444',
    wallC: '#f8fafc',
    archColor: '#ef4444',
    theme: 'village',
    controlPts: [
      [-140,  0,  320], [  80,  0,  320], [ 245,  0,  320],
      [ 335,  2,  290], [ 370,  6,  205], [ 360, 10,   20], [ 360, 12, -135],
      [ 335, 12, -200], [ 287, 12, -222], [ 240, 12, -200],
      [ 215, 10, -135], [ 215,  5,   65],
      [ 190,  2,  130], [ 142,  2,  152], [  95,  2,  130],
      [  70,  5,   65], [  70, 10, -135],
      [  45, 12, -200], [  -2, 12, -222], [ -50, 12, -200],
      [ -75, 10, -135], [ -75,  5,   65],
      [-100,  2,  130], [-147,  2,  152], [-195,  2,  130],
      [-220,  6,   60], [-220, 10, -135],
      [-265, 12, -215], [-355, 10, -210], [-405,  6, -120],
      [-355,  3,   15], [-410,  1,  150], [-345,  0,  275], [-250,  0,  320]
    ],
    boostPads: [
      { sampleIdx: 134, lateral:  0 },
      { sampleIdx: 234, lateral:  0 },
      { sampleIdx: 316, lateral: -5 },
      { sampleIdx: 386, lateral:  0 }
    ],
    itemBoxIndices: [78, 178, 280, 354],
    shortcuts: [
      {
        id: 'vil_sc1',
        name: '스카이 나무다리',
        type: 'bridge',
        entryIdx: 111,
        entrySide: -1,
        exitIdx: 210,
        exitSide: 1,
        halfWidth: 5.4,
        deckColor: '#b45309',
        trimColor: '#fde047',
        hazardText: '다리 추락!'
      },
      {
        id: 'vil_sc2',
        name: '숲속 절벽 점프',
        type: 'jump',
        entryIdx: 33,
        entrySide: -1,
        exitIdx: 75,
        exitSide: -1,
        halfWidth: 6.0,
        jumpArc: 15,
        minSpeedRatio: 0.56,
        deckColor: '#d97706',
        trimColor: '#38bdf8',
        hazardText: '점프 실패!'
      }
    ]
  },
  {
    id: 'volcano_canyon',
    name: '🌋 화산 용암 협곡 GP',
    shortName: '화산 용암 협곡',
    tag: '용암 호수 위 고저차 질주 · 용암 대점프 & 흑요석 좁은 다리',
    skyColor: 0x7c2d12,
    fogColor: 0x9a3412,
    sunColor: 0xfdba74,
    ambientIntensity: 0.78,
    groundColor: '#ea580c',
    roadColor: '#292524',
    curbA: '#f97316',
    curbB: '#fde047',
    wallA: '#f97316',
    wallB: '#1c1917',
    wallC: '#fde047',
    archColor: '#ea580c',
    theme: 'volcano',
    controlPts: [
      [-150,  0,  350], [  80,  0,  350], [ 260,  2,  345],
      [ 380,  8,  295], [ 455, 16,  185], [ 450, 24,   40],
      [ 360, 28,  -45], [ 320, 28, -130], [ 410, 26, -230],
      [ 420, 24, -330], [ 320, 20, -400], [ 170, 16, -370],
      [  95, 14, -270], [  75, 12, -165], [  15, 10, -100],
      [ -70, 10, -100], [-135, 12, -170], [-155, 16, -280],
      [-240, 20, -370], [-370, 22, -360], [-455, 18, -255],
      [-455, 13, -110], [-355,  8,   10], [-445,  4,  150],
      [-415,  1,  280], [-300,  0,  345]
    ],
    boostPads: [
      { sampleIdx:  48, lateral:  0 },
      { sampleIdx: 170, lateral: -6 },
      { sampleIdx: 270, lateral:  0 },
      { sampleIdx: 382, lateral:  0 }
    ],
    itemBoxIndices: [82, 192, 290, 360],
    shortcuts: [
      {
        id: 'vol_sc1',
        name: '용암 협곡 대점프',
        type: 'jump',
        entryIdx: 111,
        entrySide: -1,
        exitIdx: 213,
        exitSide: -1,
        halfWidth: 6.2,
        jumpArc: 22,
        minSpeedRatio: 0.56,
        deckColor: '#44403c',
        trimColor: '#fb923c',
        hazardText: '용암 추락!'
      },
      {
        id: 'vol_sc2',
        name: '흑요석 외나무다리',
        type: 'bridge',
        entryIdx: 314,
        entrySide: 1,
        exitIdx: 350,
        exitSide: 1,
        halfWidth: 5.4,
        deckColor: '#292524',
        trimColor: '#facc15',
        hazardText: '용암 추락!'
      }
    ]
  },
  {
    id: 'neon_city',
    name: '🌃 네온 시티 하이웨이 GP',
    shortName: '네온 시티 하이웨이',
    tag: '한밤 초고속 네온 고가도로 · 스카이 점프 & 레이저 브릿지',
    skyColor: 0x070b1e,
    fogColor: 0x0f172a,
    sunColor: 0xbae6fd,
    ambientIntensity: 0.72,
    groundColor: '#090d1f',
    roadColor: '#1e293b',
    curbA: '#06b6d4',
    curbB: '#ec4899',
    wallA: '#06b6d4',
    wallB: '#ec4899',
    wallC: '#0f172a',
    archColor: '#ec4899',
    theme: 'neon',
    controlPts: [
      [-150,  0,  340], [  90,  0,  340], [ 285,  2,  340],
      [ 410,  8,  285], [ 465, 18,  160], [ 445, 26,   10],
      [ 345, 28,  -80], [ 325, 26, -175], [ 405, 24, -270],
      [ 365, 20, -375], [ 225, 18, -405], [  20, 16, -400],
      [-190, 14, -395], [-360, 12, -355], [-455, 10, -245],
      [-440,  8, -125], [-340,  6,  -75], [-225,  4,  -45],
      [-195,  3,   45], [-270,  2,  110], [-395,  2,  145],
      [-445,  1,  235], [-375,  0,  320], [-265,  0,  340]
    ],
    boostPads: [
      { sampleIdx:  42, lateral:  0 },
      { sampleIdx: 205, lateral:  0 },
      { sampleIdx: 306, lateral: -5 },
      { sampleIdx: 384, lateral:  0 }
    ],
    itemBoxIndices: [86, 224, 318, 366],
    shortcuts: [
      {
        id: 'neo_sc1',
        name: '스카이 타워 점프',
        type: 'jump',
        entryIdx: 129,
        entrySide: -1,
        exitIdx: 189,
        exitSide: -1,
        halfWidth: 6.2,
        jumpArc: 19,
        minSpeedRatio: 0.56,
        deckColor: '#0e7490',
        trimColor: '#22d3ee',
        hazardText: '고가 추락!'
      },
      {
        id: 'neo_sc2',
        name: '사이버 레이저 다리',
        type: 'bridge',
        entryIdx: 279,
        entrySide: 1,
        exitIdx: 351,
        exitSide: 1,
        halfWidth: 5.4,
        deckColor: '#701a75',
        trimColor: '#f472b6',
        hazardText: '고가 추락!'
      }
    ]
  }
];

export function getTrackDef(trackId) {
  return TRACK_LIST.find(t => t.id === trackId) || TRACK_LIST[0];
}

export function pickRandomTrackId() {
  return TRACK_LIST[Math.floor(Math.random() * TRACK_LIST.length)].id;
}

// =========================================================
// 공용 텍스처 빌더
// =========================================================
function createAsphaltTexture(roadHex, isNeon) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = roadHex;
  ctx.fillRect(0, 0, 256, 256);

  // 중앙 레코드라인 타이어 마크
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(82, 0, 92, 256);

  // 고주파 아스팔트 노이즈 (100km/h 속도감 핵심!)
  for (let i = 0; i < 620; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 5);
  }
  // 좌우 실선
  ctx.fillStyle = isNeon ? '#38bdf8' : '#ffffff';
  ctx.fillRect(8, 0, 9, 256);
  ctx.fillRect(239, 0, 9, 256);
  // 중앙 고속 점선 (촘촘하게 3단 -> 광학 흐름 1.5배 강화!)
  ctx.fillStyle = isNeon ? '#f472b6' : 'rgba(250, 204, 21, 0.9)';
  ctx.fillRect(124, 12, 8, 54);
  ctx.fillRect(124, 98, 8, 54);
  ctx.fillRect(124, 184, 8, 54);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCurbTexture(colA, colB) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = colA;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = colB;
  ctx.fillRect(0, 64, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 정방향(아래쪽 = 주행 전방) 부스트 패드 텍스처
function createBoostPadTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 128, 256);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(4, 0, 8, 256);
  ctx.fillRect(116, 0, 8, 256);

  const cols = ['#22d3ee', '#fde047', '#f97316'];
  for (let k = 0; k < 3; k++) {
    const yTop = 18 + k * 82;
    ctx.beginPath();
    ctx.moveTo(22, yTop);
    ctx.lineTo(64, yTop + 42);
    ctx.lineTo(106, yTop);
    ctx.lineTo(106, yTop + 24);
    ctx.lineTo(64, yTop + 66);
    ctx.lineTo(22, yTop + 24);
    ctx.closePath();
    ctx.fillStyle = cols[k];
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createShortcutDeckTexture(baseHex, trimHex) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 256);
  // 판자/유리 가로 줄무늬 (고속 속도감)
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = 0; y < 256; y += 32) ctx.fillRect(0, y, 128, 5);
  // 좌우 위험 경계선 (떨어지지 않게 강조!)
  ctx.fillStyle = trimHex;
  ctx.fillRect(0, 0, 11, 256);
  ctx.fillRect(117, 0, 11, 256);
  // 중앙 전방 화살표 (아래쪽 = 전방)
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  for (let k = 0; k < 2; k++) {
    const yt = 34 + k * 124;
    ctx.beginPath();
    ctx.moveTo(38, yt);
    ctx.lineTo(64, yt + 34);
    ctx.lineTo(90, yt);
    ctx.lineTo(90, yt + 18);
    ctx.lineTo(64, yt + 52);
    ctx.lineTo(38, yt + 18);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignTexture(text, bg = '#0f172a', fg = '#fde047', border = '#ef4444', fontSize = 68) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = border;
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = fg;
  ctx.font = `900 ${fontSize}px "Malgun Gothic", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBuildingWindowTexture(accentHex) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 128, 256);
  for (let y = 12; y < 248; y += 22) {
    for (let x = 10; x < 118; x += 22) {
      const lit = ((x * 7 + y * 13) % 5) !== 0;
      ctx.fillStyle = lit ? accentHex : '#1e293b';
      ctx.fillRect(x, y, 14, 12);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// =========================================================
// 메인 트랙 인스턴스 빌더 (지오메트리 · 지름길 · 레코드라인 · 3D 씬 구축)
// =========================================================
export function buildRaceTrackWorld(trackId) {
  const def = getTrackDef(trackId);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(def.skyColor);
  scene.fog = new THREE.Fog(def.fogColor, 400, 1260);

  scene.add(new THREE.AmbientLight(0xffffff, def.ambientIntensity));
  const sun = new THREE.DirectionalLight(def.sunColor, 1.0);
  sun.position.set(170, 310, 180);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -520;
  sun.shadow.camera.right = 520;
  sun.shadow.camera.top = 520;
  sun.shadow.camera.bottom = -520;
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 1000;
  scene.add(sun);

  // 1) 3D 스플라인 샘플링
  const curve = new THREE.CatmullRomCurve3(
    def.controlPts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    true,
    'catmullrom',
    0.5
  );
  const spacedPts = curve.getSpacedPoints(TRACK_SAMPLES);
  const samples = [];
  let totalTrackLen = 0;

  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const cur = spacedPts[i];
    const next = spacedPts[(i + 1) % TRACK_SAMPLES];
    const prev = spacedPts[(i - 1 + TRACK_SAMPLES) % TRACK_SAMPLES];
    const cy = Math.max(0, cur.y);
    const ny = Math.max(0, next.y);
    const py = Math.max(0, prev.y);

    const segLen = Math.hypot(next.x - cur.x, next.z - cur.z);
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    const tx = dx / len;
    const tz = dz / len;
    const nx = -tz;
    const nz = tx;
    const slope = (ny - py) / Math.max(1, len);

    samples.push({
      idx: i,
      x: cur.x,
      y: cy,
      z: cur.z,
      tx,
      tz,
      nx,
      nz,
      slope,
      angle: Math.atan2(tx, tz),
      cumDist: totalTrackLen,
      segLen,
      curv: 0,
      optLane: 0,
      targetSpeedRatio: 1.05
    });
    totalTrackLen += segLen;
  }

  // 곡률 · 최적 Out-In-Out 레코드라인 · 역방향 브레이킹 엔벨로프 계산
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const prev = samples[(i - 2 + TRACK_SAMPLES) % TRACK_SAMPLES];
    const next = samples[(i + 2) % TRACK_SAMPLES];
    let da = next.angle - prev.angle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    samples[i].curv = da / Math.max(1, 4 * samples[i].segLen);
  }

  let optLaneArr = samples.map(s => Math.max(-14.5, Math.min(14.5, -s.curv * 920)));
  for (let pass = 0; pass < 14; pass++) {
    optLaneArr = optLaneArr.map((_, i) =>
      0.25 * optLaneArr[(i - 1 + TRACK_SAMPLES) % TRACK_SAMPLES] +
      0.50 * optLaneArr[i] +
      0.25 * optLaneArr[(i + 1) % TRACK_SAMPLES]
    );
  }
  for (let i = 0; i < TRACK_SAMPLES; i++) samples[i].optLane = optLaneArr[i];

  const optPts = samples.map(s => ({ x: s.x + s.nx * s.optLane, z: s.z + s.nz * s.optLane }));
  const vLimit = new Array(TRACK_SAMPLES).fill(1.05);
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const p0 = optPts[(i - 2 + TRACK_SAMPLES) % TRACK_SAMPLES];
    const p1 = optPts[i];
    const p2 = optPts[(i + 2) % TRACK_SAMPLES];
    const v1x = p1.x - p0.x, v1z = p1.z - p0.z;
    const v2x = p2.x - p1.x, v2z = p2.z - p1.z;
    const l1 = Math.hypot(v1x, v1z) || 1;
    const l2 = Math.hypot(v2x, v2z) || 1;
    const dot = Math.max(-1, Math.min(1, (v1x * v2x + v1z * v2z) / (l1 * l2)));
    const cOpt = Math.acos(dot) / Math.max(1, 0.5 * (l1 + l2));
    if (cOpt > 0.002) {
      vLimit[i] = Math.max(0.62, Math.min(1.05, 0.0165 / cOpt));
    }
  }
  for (let pass = 0; pass < 2; pass++) {
    for (let i = TRACK_SAMPLES - 1; i >= 0; i--) {
      const nxt = vLimit[(i + 1) % TRACK_SAMPLES];
      vLimit[i] = Math.min(vLimit[i], Math.sqrt(nxt * nxt + 0.055));
    }
  }
  for (let i = 0; i < TRACK_SAMPLES; i++) samples[i].targetSpeedRatio = vLimit[i];

  // 바운딩 박스
  let minTX = Infinity, maxTX = -Infinity, minTZ = Infinity, maxTZ = -Infinity;
  samples.forEach(s => {
    if (s.x < minTX) minTX = s.x;
    if (s.x > maxTX) maxTX = s.x;
    if (s.z < minTZ) minTZ = s.z;
    if (s.z > maxTZ) maxTZ = s.z;
  });

  // 2) 지름길 기하 정보 및 벽 개구부(wallGap) 계산
  const shortcuts = (def.shortcuts || []).map(sc => {
    const s1 = samples[sc.entryIdx];
    const s2 = samples[sc.exitIdx];
    const x1 = s1.x + s1.nx * sc.entrySide * (ROAD_HALF + 1);
    const z1 = s1.z + s1.nz * sc.entrySide * (ROAD_HALF + 1);
    const y1 = s1.y;
    const x2 = s2.x + s2.nx * sc.exitSide * (ROAD_HALF + 1);
    const z2 = s2.z + s2.nz * sc.exitSide * (ROAD_HALF + 1);
    const y2 = s2.y;
    const length = Math.hypot(x2 - x1, z2 - z1) || 1;
    const dx = (x2 - x1) / length;
    const dz = (z2 - z1) / length;
    const nx = -dz;
    const nz = dx;
    const angle = Math.atan2(dx, dz);
    return {
      ...sc,
      x1, y1, z1,
      x2, y2, z2,
      length,
      dx, dz,
      nx, nz,
      angle
    };
  });

  // 특정 샘플의 좌/우 외곽 벽이 지름길 입출구로 열려 있는지 확인
  function isWallOpen(sampleIdx, side) {
    for (const sc of shortcuts) {
      let dEntry = Math.abs(sampleIdx - sc.entryIdx);
      dEntry = Math.min(dEntry, TRACK_SAMPLES - dEntry);
      if (dEntry <= 4 && side === sc.entrySide) return true;

      let dExit = Math.abs(sampleIdx - sc.exitIdx);
      dExit = Math.min(dExit, TRACK_SAMPLES - dExit);
      if (dExit <= 4 && side === sc.exitSide) return true;
    }
    return false;
  }

  // 3) 3D 도로 · 연석 · 측벽 · 외곽 가드레일 구축
  function buildElevatedRibbon(innerOffset, outerOffset, yBias, uvRepeat) {
    const positions = [], normals = [], uvs = [], indices = [];
    for (let i = 0; i <= TRACK_SAMPLES; i++) {
      const s = samples[i % TRACK_SAMPLES];
      const vCoord = (i === TRACK_SAMPLES ? totalTrackLen : s.cumDist) * uvRepeat;
      const y = s.y + yBias;
      positions.push(
        s.x + s.nx * innerOffset, y, s.z + s.nz * innerOffset,
        s.x + s.nx * outerOffset, y, s.z + s.nz * outerOffset
      );
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, vCoord, 1, vCoord);
      if (i < TRACK_SAMPLES) {
        const b = i * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  function buildDeckSideWall(offset) {
    const positions = [], indices = [];
    for (let i = 0; i <= TRACK_SAMPLES; i++) {
      const s = samples[i % TRACK_SAMPLES];
      const wx = s.x + s.nx * offset;
      const wz = s.z + s.nz * offset;
      positions.push(wx, s.y + 0.1, wz, wx, -1.8, wz);
      if (i < TRACK_SAMPLES) {
        const b = i * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // 바닥 (화산=용암 호수, 네온=심야 도시 바닥, 빌리지=초원)
  const groundMat = def.theme === 'volcano'
    ? new THREE.MeshBasicMaterial({ color: 0xea580c })
    : createToonMat(def.groundColor);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2200, 2200), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.5;
  ground.receiveShadow = true;
  scene.add(ground);

  // 화산 맵 전용 글로잉 용암 줄기 패턴
  if (def.theme === 'volcano') {
    const lavaGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.45 });
    for (let k = -600; k <= 600; k += 180) {
      const streak = new THREE.Mesh(new THREE.PlaneGeometry(36, 1800), lavaGlowMat);
      streak.rotation.x = -Math.PI / 2;
      streak.position.set(k, -1.35, 0);
      scene.add(streak);
    }
  }

  // 도로 (uvRepeat = 0.042 로 고주파 속도감 극대화!)
  const roadMesh = new THREE.Mesh(
    buildElevatedRibbon(-ROAD_HALF, ROAD_HALF, 0.0, 0.042),
    new THREE.MeshToonMaterial({ map: createAsphaltTexture(def.roadColor, def.theme === 'neon'), gradientMap: toonGradientMap, side: THREE.DoubleSide })
  );
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  const curbMat = new THREE.MeshToonMaterial({ map: createCurbTexture(def.curbA, def.curbB), gradientMap: toonGradientMap, side: THREE.DoubleSide });
  scene.add(new THREE.Mesh(buildElevatedRibbon(-CURB_OUTER, -ROAD_HALF, 0.14, 0.075), curbMat));
  scene.add(new THREE.Mesh(buildElevatedRibbon(ROAD_HALF, CURB_OUTER, 0.14, 0.075), curbMat));

  const sideMat = createToonMat(def.theme === 'neon' ? '#1e293b' : (def.theme === 'volcano' ? '#292524' : '#475569'), { side: THREE.DoubleSide });
  scene.add(new THREE.Mesh(buildDeckSideWall(-CURB_OUTER), sideMat));
  scene.add(new THREE.Mesh(buildDeckSideWall(CURB_OUTER), sideMat));

  // 외곽 안전 벽 (지름길 입출구는 깔끔하게 뚫어둠!)
  const wallMatA = def.theme === 'neon' ? new THREE.MeshBasicMaterial({ color: def.wallA }) : createToonMat(def.wallA);
  const wallMatB = def.theme === 'neon' ? new THREE.MeshBasicMaterial({ color: def.wallB }) : createToonMat(def.wallB);
  const wallMatC = createToonMat(def.wallC);
  const barGeo = new THREE.BoxGeometry(2.4, 4.4, 9.6);

  // 속도감 증폭용 외곽 스피드 기둥 (6샘플마다 촘촘히 지나감 -> 말초 시야 속도감 폭발!)
  const poleGeo = new THREE.CylinderGeometry(0.42, 0.48, 12.5, 6);
  const poleMat = createToonMat(def.theme === 'neon' ? '#334155' : '#475569');
  const lampGeo = new THREE.SphereGeometry(1.15, 8, 8);
  const lampMat = new THREE.MeshBasicMaterial({
    color: def.theme === 'neon' ? 0x22d3ee : (def.theme === 'volcano' ? 0xfb923c : 0xfef08a)
  });

  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const s = samples[i];
    const isTight = Math.abs(s.curv) > 0.008;
    const mat = isTight
      ? (i % 2 === 0 ? wallMatB : wallMatC)
      : (i % 2 === 0 ? wallMatA : wallMatC);

    [-1, 1].forEach(side => {
      if (isWallOpen(i, side)) return; // 지름길 입출구 개방!
      const lat = side * (WALL_OUTER + 0.6);
      const m = new THREE.Mesh(barGeo, mat);
      m.position.set(s.x + s.nx * lat, s.y + 2.2, s.z + s.nz * lat);
      m.rotation.y = s.angle;
      scene.add(m);

      // 6샘플마다 가로등/스피드 기둥 배치 (지나갈 때 속도감 확 살아남!)
      if (i % 6 === 0 && (i % 12 === 0 ? side === 1 : side === -1)) {
        const pLat = side * (WALL_OUTER + 3.4);
        const px = s.x + s.nx * pLat;
        const pz = s.z + s.nz * pLat;
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(px, s.y + 6.2, pz);
        scene.add(pole);
        const lamp = new THREE.Mesh(lampGeo, lampMat);
        lamp.position.set(px, s.y + 12.8, pz);
        scene.add(lamp);
      }
    });
  }

  // 4) 출발선 체커 & F1 스타팅 아치
  const s0 = samples[0];
  const startGroup = new THREE.Group();
  startGroup.position.set(s0.x, s0.y, s0.z);
  startGroup.rotation.y = s0.angle;
  scene.add(startGroup);

  const checkLine = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_HALF * 2, 10),
    new THREE.MeshBasicMaterial({ map: createCheckeredTexture() })
  );
  checkLine.rotation.x = -Math.PI / 2;
  checkLine.position.y = 0.26;
  startGroup.add(checkLine);

  [-ROAD_HALF - 4, ROAD_HALF + 4].forEach(px => {
    const pillar = addOutlinedMesh(startGroup, new THREE.BoxGeometry(4.0, 28, 4.0), createToonMat('#1e293b'), 0.25);
    pillar.position.set(px, 14, 0);
  });
  const crossBar = addOutlinedMesh(startGroup, new THREE.BoxGeometry(ROAD_HALF * 2 + 12, 6.8, 4.2), createToonMat(def.archColor), 0.28);
  crossBar.position.set(0, 27, 0);

  // 5) 코너 화살표 표지판 (곡률 큰 커브 바깥쪽 자동 배치!)
  const chevRightTex = createSignTexture('>>>', '#0f172a', '#fde047', '#ef4444');
  const chevLeftTex  = createSignTexture('<<<', '#0f172a', '#fde047', '#ef4444');
  for (let i = 10; i < TRACK_SAMPLES - 6; i += 7) {
    const s = samples[i];
    if (Math.abs(s.curv) < 0.009) continue;
    const isLeft = s.curv > 0;
    const outSide = isLeft ? 1 : -1;
    if (isWallOpen(i, outSide)) continue;
    const lat = outSide * (WALL_OUTER + 3.4);
    const sg = new THREE.Group();
    sg.position.set(s.x + s.nx * lat, s.y, s.z + s.nz * lat);
    sg.rotation.y = s.angle + Math.PI;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 9, 6), createToonMat('#334155'));
    post.position.y = 4.5;
    sg.add(post);
    const face = new THREE.Mesh(
      new THREE.BoxGeometry(12.5, 6.0, 0.8),
      new THREE.MeshBasicMaterial({ map: isLeft ? chevLeftTex : chevRightTex })
    );
    face.position.y = 9.0;
    sg.add(face);
    scene.add(sg);
  }

  // 6) 하이리스크 하이리턴 지름길 3D 메쉬 & 게이트 아치 구축!
  const shortcutGateTexJump   = createSignTexture('⚡ 점프 지름길', '#0f172a', '#38bdf8', '#fde047', 34);
  const shortcutGateTexBridge = createSignTexture('⚠️ 좁은 지름길', '#0f172a', '#fde047', '#ef4444', 34);
  const animatedTextures = [];

  shortcuts.forEach(sc => {
    const scTex = createShortcutDeckTexture(sc.deckColor, sc.trimColor);
    scTex.repeat.set(1, Math.max(1, Math.round(sc.length / 26)));
    animatedTextures.push(scTex);

    // 입구 눈에 띄는 네온 게이트 아치 + 바닥 유도 화살표
    const gate = new THREE.Group();
    gate.position.set(sc.x1, sc.y1, sc.z1);
    gate.rotation.y = sc.angle;
    const gMat = new THREE.MeshBasicMaterial({ color: sc.trimColor });
    [-sc.halfWidth - 1.2, sc.halfWidth + 1.2].forEach(gx => {
      const gp = new THREE.Mesh(new THREE.BoxGeometry(1.5, 14, 1.5), gMat);
      gp.position.set(gx, 7, 0);
      gate.add(gp);
    });
    const gSign = new THREE.Mesh(
      new THREE.BoxGeometry(sc.halfWidth * 2 + 4.5, 4.6, 1.0),
      new THREE.MeshBasicMaterial({ map: sc.type === 'jump' ? shortcutGateTexJump : shortcutGateTexBridge })
    );
    gSign.position.set(0, 15.2, 0);
    gate.add(gSign);
    scene.add(gate);

    if (sc.type === 'bridge') {
      // 가드레일 없는 좁은 스카이 다리 (살짝 아치형)
      const segs = 24;
      const pos = [], nrm = [], uv = [], idx = [];
      for (let k = 0; k <= segs; k++) {
        const u = k / segs;
        const cx = sc.x1 + (sc.x2 - sc.x1) * u;
        const cz = sc.z1 + (sc.z2 - sc.z1) * u;
        const cy = sc.y1 + (sc.y2 - sc.y1) * u + Math.sin(u * Math.PI) * 2.4 + 0.16;
        pos.push(
          cx - sc.nx * sc.halfWidth, cy, cz - sc.nz * sc.halfWidth,
          cx + sc.nx * sc.halfWidth, cy, cz + sc.nz * sc.halfWidth
        );
        nrm.push(0, 1, 0, 0, 1, 0);
        // v=1 at start, v=0 at end so canvas-down arrows point FORWARD!
        uv.push(0, 1 - u, 1, 1 - u);
        if (k < segs) {
          const b = k * 2;
          idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }
      const bGeo = new THREE.BufferGeometry();
      bGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      bGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      bGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      bGeo.setIndex(idx);
      const bMesh = new THREE.Mesh(bGeo, new THREE.MeshBasicMaterial({ map: scTex, side: THREE.DoubleSide }));
      scene.add(bMesh);
    } else {
      // 점프대(앞 22%) + 공중 네온 가이드 링 + 착지 데크(뒤 26%)
      const rampLen = sc.length * 0.24;
      const rampMesh = new THREE.Mesh(
        new THREE.BoxGeometry(sc.halfWidth * 2, 1.4, rampLen),
        new THREE.MeshBasicMaterial({ map: scTex })
      );
      rampMesh.position.set(
        sc.x1 + sc.dx * (rampLen * 0.5),
        sc.y1 + 2.6,
        sc.z1 + sc.dz * (rampLen * 0.5)
      );
      rampMesh.rotation.order = 'YXZ';
      rampMesh.rotation.y = sc.angle;
      rampMesh.rotation.x = -0.22; // 위쪽 발사 경사!
      scene.add(rampMesh);

      // 착지 데크
      const landLen = sc.length * 0.28;
      const landStart = sc.length - landLen;
      const landMesh = new THREE.Mesh(
        new THREE.BoxGeometry(sc.halfWidth * 2.2, 1.4, landLen),
        new THREE.MeshBasicMaterial({ map: scTex })
      );
      landMesh.position.set(
        sc.x1 + sc.dx * (landStart + landLen * 0.5),
        sc.y2 - 0.5,
        sc.z1 + sc.dz * (landStart + landLen * 0.5)
      );
      landMesh.rotation.y = sc.angle;
      scene.add(landMesh);

      // 공중 점프 궤적 가이드 링 2개!
      [0.42, 0.62].forEach(u => {
        const rx = sc.x1 + (sc.x2 - sc.x1) * u;
        const rz = sc.z1 + (sc.z2 - sc.z1) * u;
        const ry = sc.y1 + (sc.y2 - sc.y1) * u + Math.sin(u * Math.PI) * (sc.jumpArc || 16) + 4.5;
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(sc.halfWidth + 2.8, 0.55, 8, 24),
          new THREE.MeshBasicMaterial({ color: sc.trimColor })
        );
        ring.position.set(rx, ry, rz);
        ring.rotation.y = sc.angle;
        scene.add(ring);
      });
    }
  });

  // 7) 4개 정방향 가속 패드
  const sharedBoostTex = createBoostPadTexture();
  animatedTextures.push(sharedBoostTex);
  const boostMat = new THREE.MeshBasicMaterial({ map: sharedBoostTex, side: THREE.DoubleSide });
  const boostGeo = new THREE.PlaneGeometry(11, 24);
  const boostPads = [];

  (def.boostPads || []).forEach(spec => {
    const s = samples[spec.sampleIdx];
    const bx = s.x + s.nx * spec.lateral;
    const bz = s.z + s.nz * spec.lateral;
    const by = s.y + 0.26;
    const mesh = new THREE.Mesh(boostGeo, boostMat);
    mesh.position.set(bx, by, bz);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = s.angle;
    mesh.rotation.x = -Math.PI / 2 - Math.atan(s.slope);
    scene.add(mesh);
    boostPads.push({ mesh, x: bx, y: by, z: bz, sampleIdx: spec.sampleIdx, lateral: spec.lateral });
  });

  // 8) 아이템 박스 3D 배치
  const itemBoxGeo = new THREE.BoxGeometry(5.6, 5.6, 5.6);
  const ibCanvas = document.createElement('canvas');
  ibCanvas.width = 128; ibCanvas.height = 128;
  const ibCtx = ibCanvas.getContext('2d');
  const ibGrad = ibCtx.createLinearGradient(0, 0, 128, 128);
  ibGrad.addColorStop(0, '#fde047');
  ibGrad.addColorStop(0.5, '#f59e0b');
  ibGrad.addColorStop(1, '#ec4899');
  ibCtx.fillStyle = ibGrad;
  ibCtx.fillRect(0, 0, 128, 128);
  ibCtx.strokeStyle = '#ffffff';
  ibCtx.lineWidth = 10;
  ibCtx.strokeRect(5, 5, 118, 118);
  ibCtx.fillStyle = '#ffffff';
  ibCtx.font = '900 84px sans-serif';
  ibCtx.textAlign = 'center';
  ibCtx.textBaseline = 'middle';
  ibCtx.fillText('?', 64, 68);
  const ibTex = new THREE.CanvasTexture(ibCanvas);
  ibTex.colorSpace = THREE.SRGBColorSpace;
  const itemBoxMat = new THREE.MeshBasicMaterial({ map: ibTex });

  const itemBoxes = [];
  (def.itemBoxIndices || []).forEach(sIdx => {
    const s = samples[sIdx];
    [-11, 0, 11].forEach(lat => {
      const m = new THREE.Mesh(itemBoxGeo, itemBoxMat);
      const bx = s.x + s.nx * lat;
      const bz = s.z + s.nz * lat;
      const by = s.y + 4.8;
      m.position.set(bx, by, bz);
      m.visible = false;
      scene.add(m);
      itemBoxes.push({ mesh: m, x: bx, y: by, z: bz, respawnAt: 0 });
    });
  });

  // 9) 테마별 배경 랜드마크 (트랙 & 지름길과 절대 겹치지 않게 검증!)
  function isClearForProp(x, z, minTrack = 44, minSc = 26) {
    for (let i = 0; i < TRACK_SAMPLES; i += 2) {
      if (Math.hypot(x - samples[i].x, z - samples[i].z) < minTrack) return false;
    }
    for (const sc of shortcuts) {
      const t = Math.max(0, Math.min(1, ((x - sc.x1) * sc.dx + (z - sc.z1) * sc.dz) / sc.length));
      const px = sc.x1 + sc.dx * t * sc.length;
      const pz = sc.z1 + sc.dz * t * sc.length;
      if (Math.hypot(x - px, z - pz) < minSc) return false;
    }
    return true;
  }

  let seed = def.id.length * 1931 + 427;
  function nextRand() {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  }

  let windmillHub = null;

  if (def.theme === 'village') {
    // 빌리지 관중석 + 풍차 + 알록달록 집 + 나무
    const stand = new THREE.Group();
    stand.position.set(-20, -1, 385);
    const sb = addOutlinedMesh(stand, new THREE.BoxGeometry(150, 18, 28), createToonMat('#e2e8f0'), 0.35, false);
    sb.position.y = 9;
    const sr = addOutlinedMesh(stand, new THREE.BoxGeometry(156, 4, 34), createToonMat('#2563eb'), 0.35, false);
    sr.position.set(0, 32, 2);
    scene.add(stand);

    const tower = new THREE.Group();
    tower.position.set(0, -1, -330);
    const tb = addOutlinedMesh(tower, new THREE.CylinderGeometry(14, 19, 68, 8), createToonMat('#fef3c7'), 0.35, false);
    tb.position.y = 34;
    const tr = addOutlinedMesh(tower, new THREE.ConeGeometry(20, 22, 8), createToonMat('#dc2626'), 0.35, false);
    tr.position.y = 78;
    windmillHub = new THREE.Group();
    windmillHub.position.set(0, 56, 17);
    const bm = createToonMat('#facc15');
    for (let k = 0; k < 4; k++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(4.5, 28, 1.2), bm);
      b.position.set(Math.sin(k * Math.PI / 2) * 14, Math.cos(k * Math.PI / 2) * 14, 0);
      b.rotation.z = -k * Math.PI / 2;
      windmillHub.add(b);
    }
    tower.add(windmillHub);
    scene.add(tower);

    const roofs = ['#ef4444', '#2563eb', '#f59e0b', '#ea580c', '#ec4899', '#10b981'];
    const houseSpots = [
      [287, -30], [142, -55], [-2, -30], [-147, -55], [-295, -55],
      [460, 30], [460, -160], [-495, -40], [-480, 180], [150, -320], [-150, -320]
    ];
    houseSpots.forEach(([hx, hz], idx) => {
      if (!isClearForProp(hx, hz, 44, 28)) return;
      const h = new THREE.Group();
      h.position.set(hx, -1.0, hz);
      h.rotation.y = (idx % 4) * 0.4;
      const w = addOutlinedMesh(h, new THREE.BoxGeometry(28, 18, 22), createToonMat('#fef3c7'), 0.3, false);
      w.position.y = 9;
      const rf = addOutlinedMesh(h, new THREE.ConeGeometry(23, 14, 4), createToonMat(roofs[idx % roofs.length]), 0.3, false);
      rf.position.y = 25; rf.rotation.y = Math.PI / 4;
      scene.add(h);
    });

    for (let i = 0; i < 180; i++) {
      const x = -580 + nextRand() * 1160;
      const z = -420 + nextRand() * 880;
      if (isClearForProp(x, z, 44, 26) && Math.hypot(x + 20, z - 385) > 95) {
        const t = new THREE.Group();
        t.position.set(x, -1.0, z);
        t.scale.setScalar(0.85 + nextRand() * 0.5);
        const trk = addOutlinedMesh(t, new THREE.CylinderGeometry(2.0, 2.8, 13, 8), createToonMat('#92400e'), 0.18, false);
        trk.position.y = 6.5;
        const cr = addOutlinedMesh(t, new THREE.SphereGeometry(9.0, 10, 10), createToonMat('#22c55e'), 0.24, false);
        cr.position.y = 16.5;
        scene.add(t);
      }
    }
  } else if (def.theme === 'volcano') {
    // 거대 중앙 화산 + 용암 바위 기둥 + 빛나는 마그마 크리스탈!
    const peak = new THREE.Group();
    peak.position.set(0, -1, -550);
    const cone = addOutlinedMesh(peak, new THREE.ConeGeometry(165, 220, 9), createToonMat('#44403c'), 0.5, false);
    cone.position.y = 100;
    const caldera = new THREE.Mesh(new THREE.CylinderGeometry(42, 48, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    caldera.position.y = 204;
    peak.add(caldera);
    scene.add(peak);

    const rockA = createToonMat('#57534e');
    const rockB = createToonMat('#7c2d12');
    const crystalMat = new THREE.MeshBasicMaterial({ color: 0xfb923c });
    for (let i = 0; i < 95; i++) {
      const x = -640 + nextRand() * 1280;
      const z = -500 + nextRand() * 980;
      if (!isClearForProp(x, z, 46, 28)) continue;
      const rad = 14 + nextRand() * 24;
      const h = 28 + nextRand() * 68;
      const rock = addOutlinedMesh(scene, new THREE.CylinderGeometry(rad * 0.55, rad, h, 7), i % 2 === 0 ? rockA : rockB, 0.35, false);
      rock.position.set(x, h * 0.5 - 2, z);
      if (i % 4 === 0) {
        const crys = new THREE.Mesh(new THREE.OctahedronGeometry(7 + nextRand() * 5), crystalMat);
        crys.position.set(x, h + 4, z);
        scene.add(crys);
      }
    }
  } else if (def.theme === 'neon') {
    // 심야 사이버 고층 빌딩 숲 + 네온 아치 터널 + 공중 링!
    const winMats = ['#38bdf8', '#f472b6', '#fde047', '#a855f7'].map(c =>
      new THREE.MeshBasicMaterial({ map: createBuildingWindowTexture(c) })
    );
    const roofNeonMats = [0x22d3ee, 0xec4899, 0xfacc15, 0xa855f7].map(c =>
      new THREE.MeshBasicMaterial({ color: c })
    );

    for (let i = 0; i < 110; i++) {
      const x = -650 + nextRand() * 1300;
      const z = -540 + nextRand() * 1020;
      if (!isClearForProp(x, z, 48, 30)) continue;
      const w = 22 + nextRand() * 26;
      const d = 22 + nextRand() * 26;
      const h = 45 + nextRand() * 135;
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), winMats[i % winMats.length]);
      bldg.position.set(x, h * 0.5 - 2, z);
      scene.add(bldg);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 1.5, 2.5, d + 1.5), roofNeonMats[i % roofNeonMats.length]);
      trim.position.set(x, h - 1, z);
      scene.add(trim);
    }

    // 북쪽 초고속 직선(s[180..240]) 네온 스피드 아치 터널!
    for (let i = 180; i <= 240; i += 10) {
      const s = samples[i];
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(ROAD_HALF + 5, 1.0, 8, 24, Math.PI),
        roofNeonMats[(i / 10) % roofNeonMats.length]
      );
      arch.position.set(s.x, s.y, s.z);
      arch.rotation.y = s.angle;
      scene.add(arch);
    }
  }

  // 트랙 위 3D 투영 헬퍼
  function projectToTrack(x, z, hintIdx = -1) {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIdx >= 0 && hintIdx < TRACK_SAMPLES) {
      for (let off = -22; off <= 22; off++) {
        const idx = (hintIdx + off + TRACK_SAMPLES) % TRACK_SAMPLES;
        const s = samples[idx];
        const d2 = (x - s.x) * (x - s.x) + (z - s.z) * (z - s.z);
        if (d2 < bestDistSq) { bestDistSq = d2; bestIdx = idx; }
      }
    }
    if (bestDistSq > 4800) {
      for (let i = 0; i < TRACK_SAMPLES; i++) {
        const s = samples[i];
        const d2 = (x - s.x) * (x - s.x) + (z - s.z) * (z - s.z);
        if (d2 < bestDistSq) { bestDistSq = d2; bestIdx = i; }
      }
    }

    const s = samples[bestIdx];
    const nextS = samples[(bestIdx + 1) % TRACK_SAMPLES];
    const prevS = samples[(bestIdx - 1 + TRACK_SAMPLES) % TRACK_SAMPLES];
    const dx = x - s.x;
    const dz = z - s.z;
    const lateral = dx * s.nx + dz * s.nz;
    const along = dx * s.tx + dz * s.tz;

    let elevY = s.y;
    if (along >= 0) {
      const frac = Math.min(1, along / Math.max(0.1, s.segLen));
      elevY = s.y + (nextS.y - s.y) * frac;
    } else {
      const frac = Math.min(1, (-along) / Math.max(0.1, prevS.segLen));
      elevY = s.y + (prevS.y - s.y) * frac;
    }

    const rawDist = (s.cumDist + along + totalTrackLen) % totalTrackLen;
    const t = rawDist / totalTrackLen;
    const absLat = Math.abs(lateral);
    const surface = absLat <= ROAD_HALF - 0.5 ? 'asphalt' : (absLat <= CURB_OUTER ? 'curb' : 'grass');

    return { sampleIdx: bestIdx, s, lateral, y: elevY, slope: s.slope, t, surface };
  }

  return {
    def,
    scene,
    samples,
    totalTrackLen,
    bounds: { minTX, maxTX, minTZ, maxTZ },
    shortcuts,
    boostPads,
    itemBoxes,
    animatedTextures,
    windmillHub,
    isWallOpen,
    projectToTrack
  };
}
