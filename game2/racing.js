import * as THREE from 'three';
import {
  ref, set, update, remove, push, onValue, off, onDisconnect, get
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";
import { db, getServerNow, updateUserProfile } from './firebase.js';
import { renderAvatarSVG } from './avatar2d.js';
import {
  toonGradientMap,
  createToonMat,
  addOutlinedMesh,
  createCheckeredTexture,
  buildAvatarModel,
  buildKartModel
} from './models.js';
import { KART_CATALOG, getKartById, stepKartPhysics } from './kartData.js';

const TOTAL_LAPS = 3;
const ROAD_HALF = 25;
const CURB_OUTER = 29;
const WALL_OUTER = 37;
const TRACK_SAMPLES = 300;
const RETIRE_COUNTDOWN_MS = 10000; // 1등 골인 후 10초 리타이어 카운트다운

const BOT_PROFILES = [
  { nick: '루키곰',   avatar: { style: 'round',  species: 'bear',   color: '#f59e0b' }, baseLane: -7, skill: 0.94, cornerSmart: 0.90 },
  { nick: '서킷냥이', avatar: { style: 'round',  species: 'cat',    color: '#ec4899' }, baseLane:  6, skill: 1.00, cornerSmart: 0.97 },
  { nick: '터보토끼', avatar: { style: 'blocky', species: 'rabbit', color: '#3b82f6' }, baseLane: -2, skill: 0.97, cornerSmart: 0.94 },
  { nick: '질주공룡', avatar: { style: 'blocky', species: 'dino',   color: '#10b981' }, baseLane:  8, skill: 1.02, cornerSmart: 0.98 }
];

const ITEM_META = {
  turbo:   { icon: '🚀', name: '터보',   color: '#f97316' },
  banana:  { icon: '🍌', name: '바나나', color: '#eab308' },
  missile: { icon: '🎯', name: '미사일', color: '#ef4444' },
  shield:  { icon: '🛡️', name: '쉴드',   color: '#06b6d4' },
  magnet:  { icon: '🧲', name: '자석',   color: '#a855f7' }
};

function computeRaceFov(aspect, baseFov = 54) {
  return aspect < 1 ? Math.min(72, baseFov / Math.pow(aspect, 0.36)) : baseFov;
}

export function createRaceController(deps) {
  const { renderer, getNickname, getProfile, onProfileUpdated, onExitToLobby } = deps;

  // =========================================================
  // 1. DOM 바인딩
  // =========================================================
  const elBrowser = document.getElementById('race-browser-layer');
  const elWaiting = document.getElementById('race-waiting-layer');
  const elStage   = document.getElementById('race-stage-layer');
  const elResult  = document.getElementById('race-result-layer');

  const roomListEl     = document.getElementById('race-room-list');
  const waitTitleEl    = document.getElementById('race-wait-title');
  const waitInfoEl     = document.getElementById('race-wait-info');
  const waitSlotsEl    = document.getElementById('race-wait-slots');
  const waitRuleTagEl  = document.getElementById('race-wait-rule-tag');
  const btnWaitStart   = document.getElementById('btn-race-wait-start');
  const btnWaitReady   = document.getElementById('btn-race-wait-ready');

  const lapPill        = document.getElementById('race-lap-pill');
  const rankPill       = document.getElementById('race-rank-pill');
  const timerPill      = document.getElementById('race-timer-pill');
  const modePill       = document.getElementById('race-mode-pill');
  const btnSfx         = document.getElementById('race-btn-sfx');
  const btnStageLeave  = document.getElementById('race-btn-leave');

  const lightsOverlay  = document.getElementById('race-lights-overlay');
  const lightDots      = [0, 1, 2, 3, 4].map(i => document.getElementById(`race-light-${i}`));
  const lightsTextEl   = document.getElementById('race-lights-text');
  const retireBannerEl = document.getElementById('race-retire-banner');
  const slipBadgeEl    = document.getElementById('race-slipstream-badge');
  const wrongWayEl     = document.getElementById('race-wrongway-banner');
  const toastEl        = document.getElementById('race-toast');
  const slipVignette   = document.getElementById('race-slip-vignette');

  const minimapCanvas  = document.getElementById('race-minimap');
  const minimapCtx     = minimapCanvas.getContext('2d');

  const speedKartEl    = document.getElementById('race-speed-kart');
  const speedNumEl     = document.getElementById('race-speed-num');
  const speedBarEl     = document.getElementById('race-speed-bar');

  const btnItem        = document.getElementById('race-btn-item');
  const itemIconEl     = document.getElementById('race-item-icon');
  const itemLabelEl    = document.getElementById('race-item-label');

  const resultTitleEl  = document.getElementById('race-result-title');
  const resultCoinEl   = document.getElementById('race-result-coins');
  const resultListEl   = document.getElementById('race-result-list');

  // =========================================================
  // 2. Web Audio 합성 엔진음 & 레이스 효과음
  // =========================================================
  let sfxOn = true;
  let audioCtx = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;

  function unlockAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function startEngineAudio() {
    if (!sfxOn) return;
    const ctx = unlockAudio();
    if (!ctx || engineOsc) return;
    engineOsc = ctx.createOscillator();
    engineFilter = ctx.createBiquadFilter();
    engineGain = ctx.createGain();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.setValueAtTime(65, ctx.currentTime);
    engineFilter.type = 'lowpass';
    engineFilter.frequency.setValueAtTime(240, ctx.currentTime);
    engineGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
  }

  function updateEngineAudio(speedNorm, boostActive, slipstream, isRacing) {
    if (!sfxOn || !isRacing) {
      if (engineGain && audioCtx) {
        engineGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.05);
      }
      return;
    }
    if (!engineOsc) startEngineAudio();
    if (!engineOsc || !audioCtx) return;
    const now = audioCtx.currentTime;
    const baseFreq = 62 + speedNorm * 132 + (boostActive ? 36 : 0) + slipstream * 16;
    const cutoff = 220 + speedNorm * 620 + (boostActive ? 340 : 0);
    const vol = 0.02 + speedNorm * 0.034 + (boostActive ? 0.014 : 0);
    engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
    engineFilter.frequency.setTargetAtTime(cutoff, now, 0.05);
    engineGain.gain.setTargetAtTime(vol, now, 0.06);
  }

  function stopEngineAudio() {
    if (engineOsc) {
      try { engineOsc.stop(); } catch {}
      try { engineOsc.disconnect(); } catch {}
      engineOsc = null;
      engineFilter = null;
      engineGain = null;
    }
  }

  function tone(freq, dur, type = 'sine', vol = 0.14, delay = 0) {
    if (!sfxOn) return;
    const ctx = unlockAudio();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur);
  }

  const SFX = {
    lightBeep()  { tone(440, 0.14, 'square', 0.12, 0); },
    goBeep()     { tone(880, 0.36, 'triangle', 0.2, 0); tone(1174, 0.36, 'triangle', 0.16, 0.05); },
    retireTick(urgent) { tone(urgent ? 920 : 580, urgent ? 0.16 : 0.09, 'square', urgent ? 0.15 : 0.1, 0); },
    lapBell()    { tone(660, 0.12, 'triangle', 0.16, 0); tone(990, 0.24, 'triangle', 0.18, 0.1); },
    padBoost()   { tone(480, 0.1, 'triangle', 0.16, 0); tone(760, 0.14, 'triangle', 0.18, 0.06); tone(1120, 0.2, 'sine', 0.16, 0.12); },
    itemPick()   { tone(520, 0.07, 'sine', 0.12, 0); tone(740, 0.07, 'sine', 0.12, 0.07); tone(1040, 0.15, 'triangle', 0.15, 0.14); },
    turbo()      { tone(260, 0.18, 'sawtooth', 0.14, 0); tone(520, 0.28, 'sawtooth', 0.14, 0.09); },
    shield()     { tone(480, 0.16, 'sine', 0.14, 0); tone(720, 0.24, 'sine', 0.14, 0.08); },
    missile()    { tone(720, 0.12, 'sawtooth', 0.14, 0); tone(460, 0.2, 'sawtooth', 0.12, 0.1); },
    banana()     { tone(340, 0.1, 'triangle', 0.14, 0); },
    magnet()     { tone(320, 0.14, 'sine', 0.14, 0); tone(640, 0.22, 'sine', 0.14, 0.1); },
    hit()        { tone(170, 0.22, 'sawtooth', 0.18, 0); tone(110, 0.35, 'sawtooth', 0.2, 0.14); },
    finish()     {
      tone(523.25, 0.14, 'triangle', 0.18, 0.0);
      tone(659.25, 0.14, 'triangle', 0.18, 0.11);
      tone(783.99, 0.18, 'triangle', 0.2,  0.22);
      tone(1046.5, 0.45, 'triangle', 0.22, 0.34);
    }
  };

  // =========================================================
  // 3. 3D 선셋 코스트 & 캐니언 서킷 (실제 고저차 · 네온 터널 · 해상 대교 · 캐니언 · 가속 패드)
  // =========================================================
  const raceScene = new THREE.Scene();
  raceScene.background = new THREE.Color(0x60a5fa);
  raceScene.fog = new THREE.Fog(0xbae6fd, 380, 1120);

  // near=4로 모바일 깊이 버퍼 정밀도 4배 개선 (배경 깜빡임·Z-fighting 원천 차단)
  const initAspect = (window.innerWidth || 1) / (window.innerHeight || 1);
  const raceCamera = new THREE.PerspectiveCamera(computeRaceFov(initAspect, 54), initAspect, 4, 1300);

  // 무진동 앵커 카메라 상태 변수 (카트 위치에 직결 + 각도/거리/높이만 지수 감쇠)
  let camYaw = 0;
  let camDist = 36;
  let camHeight = 22;

  raceScene.add(new THREE.AmbientLight(0xffffff, 0.8));
  const sun = new THREE.DirectionalLight(0xfff3d6, 1.0);
  sun.position.set(180, 290, 160);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -480;
  sun.shadow.camera.right = 480;
  sun.shadow.camera.top = 480;
  sun.shadow.camera.bottom = -480;
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 960;
  raceScene.add(sun);

  // 검증된 무겹침 3D 폐곡선 스플라인 컨트롤 포인트 (x, y, z)
  const CONTROL_PTS = [
    [   0,  0,  340],   // 출발선 스트레이트
    [ 220,  0,  340],   // 네온 터널 입구
    [ 390,  8,  280],   // 오르막 터널 커브
    [ 470, 22,  110],   // 해상 대교 진입
    [ 440, 26,  -90],   // 해상 현수교 최정상
    [ 330, 14, -270],   // 대교 내리막 (가속 패드!)
    [ 120,  2, -370],   // 백 스트레이트 (슬립스트림 구간)
    [-140,  0, -390],   // 캐니언 브레이킹 존 (100m/50m)
    [-370,  4, -330],   // 레드 캐니언 진입
    [-480, 12, -170],   // 레드 캐니언 헤어핀 에이펙스
    [-350,  6,  -30],   // 헤어핀 탈출 내리막
    [-210,  2,   60],   // S자 테크니컬 시케인
    [-360,  0,  195],   // 파이널 아펙스 부스트 커브
    [-240,  0,  330]    // 결승선 탈출 스트레이트
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z));

  const trackCurve = new THREE.CatmullRomCurve3(CONTROL_PTS, true, 'catmullrom', 0.5);
  const spacedPts = trackCurve.getSpacedPoints(TRACK_SAMPLES);
  const trackSamples = [];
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
    const slope = (ny - py) / Math.max(1, len); // 양수: 오르막, 음수: 내리막

    trackSamples.push({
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
      segLen
    });
    totalTrackLen += segLen;
  }

  // 각 샘플의 부호 있는 곡률(좌회전 양수 / 우회전 음수) 사전 계산 -> AI 코너링·에이펙스 판단용
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const prev = trackSamples[(i - 2 + TRACK_SAMPLES) % TRACK_SAMPLES];
    const next = trackSamples[(i + 2) % TRACK_SAMPLES];
    let da = next.angle - prev.angle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    trackSamples[i].curv = da;
  }

  let minTX = Infinity, maxTX = -Infinity, minTZ = Infinity, maxTZ = -Infinity;
  trackSamples.forEach(s => {
    if (s.x < minTX) minTX = s.x;
    if (s.x > maxTX) maxTX = s.x;
    if (s.z < minTZ) minTZ = s.z;
    if (s.z > maxTZ) maxTZ = s.z;
  });

  function createAsphaltTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 256, 256);
    // 중앙 레코드라인 타이어 마크 질감
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.fillRect(88, 0, 80, 256);
    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(8, 0, 8, 256);
    ctx.fillRect(240, 0, 8, 256);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.78)';
    ctx.fillRect(124, 18, 8, 96);
    ctx.fillRect(124, 150, 8, 88);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createCurbTexture() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 64, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createBoostPadTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 128, 256);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 120, 248);
    const cols = ['#22d3ee', '#fde047', '#f97316'];
    for (let k = 0; k < 3; k++) {
      const yBase = 48 + k * 76;
      ctx.beginPath();
      ctx.moveTo(22, yBase + 38);
      ctx.lineTo(64, yBase);
      ctx.lineTo(106, yBase + 38);
      ctx.lineTo(106, yBase + 62);
      ctx.lineTo(64, yBase + 24);
      ctx.lineTo(22, yBase + 62);
      ctx.closePath();
      ctx.fillStyle = cols[k];
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createSignTexture(text, bg = '#0f172a', fg = '#facc15', border = '#facc15') {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = border;
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, 244, 116);
    ctx.fillStyle = fg;
    ctx.font = '900 66px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 68);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // 3D 고저차 리본 메쉬 빌더 (각 샘플의 실제 y 높이 반영)
  function buildElevatedRibbon(innerOffset, outerOffset, yBias, uvRepeatPerUnit) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    const count = TRACK_SAMPLES;
    for (let i = 0; i <= count; i++) {
      const s = trackSamples[i % count];
      const vCoord = (i === count ? totalTrackLen : s.cumDist) * uvRepeatPerUnit;
      const y = s.y + yBias;
      const x1 = s.x + s.nx * innerOffset;
      const z1 = s.z + s.nz * innerOffset;
      const x2 = s.x + s.nx * outerOffset;
      const z2 = s.z + s.nz * outerOffset;

      positions.push(x1, y, z1, x2, y, z2);
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, vCoord, 1, vCoord);

      if (i < count) {
        const base = i * 2;
        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  // 고가/언덕 도로 양옆 입체 측벽 (공중에 종이처럼 떠 보이지 않게 바닥까지 막아줌)
  function buildDeckSideWall(offset) {
    const positions = [];
    const indices = [];
    const count = TRACK_SAMPLES;
    for (let i = 0; i <= count; i++) {
      const s = trackSamples[i % count];
      const wx = s.x + s.nx * offset;
      const wz = s.z + s.nz * offset;
      const topY = s.y + 0.08;
      const botY = -1.5;
      positions.push(wx, topY, wz, wx, botY, wz);
      if (i < count) {
        const base = i * 2;
        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // 트랙 위 4개 가속 패드 (스피드전/아이템전 공용)
  const BOOST_PAD_SPECS = [
    { sampleIdx: 112, lateral:  0 },  // 해상 대교 내리막 직후!
    { sampleIdx: 142, lateral: -9 },  // 백 스트레이트 좌측 라인
    { sampleIdx: 234, lateral:  8 },  // S자 시케인 인코스
    { sampleIdx: 266, lateral: -11 }  // 파이널 코너 아펙스 지름길!
  ];
  const boostPads = [];

  function buildCircuitWorld() {
    // 1) 서쪽/중앙 초원 + 동쪽 에메랄드 바다 (y 깊이 명확히 분리)
    const land = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1800), createToonMat('#65a30d'));
    land.rotation.x = -Math.PI / 2;
    land.position.set(-220, -1.2, 0);
    land.receiveShadow = true;
    raceScene.add(land);

    // 모래 해변 띠
    const beach = new THREE.Mesh(new THREE.PlaneGeometry(110, 1700), createToonMat('#fde68a'));
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(275, -0.95, 0);
    raceScene.add(beach);

    // 동쪽 바다 (해상 대교 아래로 펼쳐짐)
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(1100, 1800), createToonMat('#0284c7'));
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(840, -0.65, 0);
    raceScene.add(ocean);

    // 2) 3D 고저차 아스팔트 도로 + 양옆 연석 + 입체 고가 측벽
    const roadMesh = new THREE.Mesh(
      buildElevatedRibbon(-ROAD_HALF, ROAD_HALF, 0.0, 0.024),
      new THREE.MeshToonMaterial({ map: createAsphaltTexture(), gradientMap: toonGradientMap, side: THREE.DoubleSide })
    );
    roadMesh.receiveShadow = true;
    raceScene.add(roadMesh);

    const curbMat = new THREE.MeshToonMaterial({ map: createCurbTexture(), gradientMap: toonGradientMap, side: THREE.DoubleSide });
    const leftCurb = new THREE.Mesh(buildElevatedRibbon(-CURB_OUTER, -ROAD_HALF, 0.14, 0.055), curbMat);
    const rightCurb = new THREE.Mesh(buildElevatedRibbon(ROAD_HALF, CURB_OUTER, 0.14, 0.055), curbMat);
    raceScene.add(leftCurb, rightCurb);

    const deckSideMat = createToonMat('#475569', { side: THREE.DoubleSide });
    raceScene.add(new THREE.Mesh(buildDeckSideWall(-CURB_OUTER), deckSideMat));
    raceScene.add(new THREE.Mesh(buildDeckSideWall(CURB_OUTER), deckSideMat));

    // 3) 외곽 안전 가드레일 (고저차 y에 맞춰 정확히 배치)
    const wallMatA = createToonMat('#facc15');
    const wallMatB = createToonMat('#1e293b');
    const bridgeRailMat = createToonMat('#ef4444');
    const barGeo = new THREE.BoxGeometry(2.0, 4.6, 10.2);

    for (let i = 0; i < TRACK_SAMPLES; i += 2) {
      const s = trackSamples[i];
      const isBridge = i >= 54 && i <= 108;
      const mat = isBridge ? bridgeRailMat : ((Math.floor(i / 2) % 2 === 0) ? wallMatA : wallMatB);
      [-1, 1].forEach(side => {
        const lat = side * (isBridge ? CURB_OUTER + 1.4 : WALL_OUTER);
        const m = new THREE.Mesh(barGeo, mat);
        m.position.set(s.x + s.nx * lat, s.y + 2.3, s.z + s.nz * lat);
        m.rotation.y = s.angle;
        raceScene.add(m);
      });
    }

    // 4) 섹터 1: 출발/결승선 체커 + F1 스타팅 아치 + 관중석 + 네온 터널
    const s0 = trackSamples[0];
    const startGroup = new THREE.Group();
    startGroup.position.set(s0.x, s0.y, s0.z);
    startGroup.rotation.y = s0.angle;
    raceScene.add(startGroup);

    const checkLine = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_HALF * 2, 10),
      new THREE.MeshBasicMaterial({ map: createCheckeredTexture() })
    );
    checkLine.rotation.x = -Math.PI / 2;
    checkLine.position.y = 0.25;
    startGroup.add(checkLine);

    const archMat = createToonMat('#1e293b');
    const bannerMat = createToonMat('#ef4444');
    [-ROAD_HALF - 3, ROAD_HALF + 3].forEach(px => {
      const pillar = addOutlinedMesh(startGroup, new THREE.BoxGeometry(4.2, 30, 4.2), archMat, 0.28);
      pillar.position.set(px, 15, 0);
    });
    const crossBar = addOutlinedMesh(startGroup, new THREE.BoxGeometry(ROAD_HALF * 2 + 10, 7.2, 4.5), bannerMat, 0.3);
    crossBar.position.set(0, 29, 0);

    // 관중석
    const stand = new THREE.Group();
    stand.position.set(s0.x, 0, s0.z + 64);
    const standBase = addOutlinedMesh(stand, new THREE.BoxGeometry(124, 18, 28), createToonMat('#e2e8f0'), 0.35);
    standBase.position.y = 9;
    const standRoof = addOutlinedMesh(stand, new THREE.BoxGeometry(130, 4, 34), createToonMat('#2563eb'), 0.35);
    standRoof.position.set(0, 32, 2);
    raceScene.add(stand);

    // 네온 아치 터널 (s[24..46])
    const tunnelFrameMat = createToonMat('#1e293b');
    const neonBlueMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const neonGoldMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (let i = 24; i <= 46; i += 4) {
      const s = trackSamples[i];
      const rib = new THREE.Group();
      rib.position.set(s.x, s.y, s.z);
      rib.rotation.y = s.angle;
      const arch = new THREE.Mesh(new THREE.TorusGeometry(ROAD_HALF + 4, 2.1, 8, 24, Math.PI), tunnelFrameMat);
      rib.add(arch);
      const glow = new THREE.Mesh(
        new THREE.TorusGeometry(ROAD_HALF + 2.2, 0.55, 6, 24, Math.PI),
        i % 8 === 0 ? neonGoldMat : neonBlueMat
      );
      rib.add(glow);
      raceScene.add(rib);
    }

    // 5) 섹터 2: 해상 현수교 주탑 + 케이블 + 등대 + 요트
    const towerMat = createToonMat('#dc2626');
    const pillarMat = createToonMat('#94a3b8');
    [66, 92].forEach(tIdx => {
      const s = trackSamples[tIdx];
      const tg = new THREE.Group();
      tg.position.set(s.x, s.y, s.z);
      tg.rotation.y = s.angle;
      [-CURB_OUTER - 2, CURB_OUTER + 2].forEach(px => {
        const tower = addOutlinedMesh(tg, new THREE.BoxGeometry(4.5, 52, 4.5), towerMat, 0.25, false);
        tower.position.set(px, 24, 0);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(5.5, s.y + 4, 5.5), pillarMat);
        leg.position.set(px, -s.y * 0.5 - 1, 0);
        tg.add(leg);
      });
      const beam = addOutlinedMesh(tg, new THREE.BoxGeometry((CURB_OUTER + 2) * 2 + 5, 4.5, 4.2), towerMat, 0.25, false);
      beam.position.set(0, 44, 0);
      raceScene.add(tg);
    });

    // 해상 등대 (바다 위 랜드마크)
    const lh = new THREE.Group();
    lh.position.set(570, 0, -20);
    const lhRock = addOutlinedMesh(lh, new THREE.CylinderGeometry(20, 28, 12, 10), createToonMat('#64748b'), 0.3, false);
    lhRock.position.y = 4;
    const lhBody = addOutlinedMesh(lh, new THREE.CylinderGeometry(7, 11, 56, 12), createToonMat('#f8fafc'), 0.3, false);
    lhBody.position.y = 36;
    const lhStripe = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.8, 16, 12), createToonMat('#ef4444'));
    lhStripe.position.y = 36;
    lh.add(lhStripe);
    const lhLight = new THREE.Mesh(new THREE.SphereGeometry(6, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    lhLight.position.y = 66;
    lh.add(lhLight);
    raceScene.add(lh);

    // 귀여운 요트 2척
    [[545, 160, 0.4], [520, -210, -0.7]].forEach(([bx, bz, br]) => {
      const boat = new THREE.Group();
      boat.position.set(bx, 0, bz);
      boat.rotation.y = br;
      const hull = addOutlinedMesh(boat, new THREE.BoxGeometry(10, 4, 22), createToonMat('#f8fafc'), 0.2, false);
      hull.position.y = 1.5;
      const sail = addOutlinedMesh(boat, new THREE.ConeGeometry(8, 22, 3), createToonMat('#fb7185'), 0.2, false);
      sail.position.set(0, 14, 0);
      raceScene.add(boat);
    });

    // 6) 섹터 3: 레드 캐니언 바위 협곡 + F1 브레이킹 보드(100m/50m) + 코너 화살표 표지판
    const canyonMatA = createToonMat('#c2410c');
    const canyonMatB = createToonMat('#ea580c');
    const canyonRocks = [
      [-555, -240, 42, 68], [-560, -110, 48, 82], [-510, -340, 38, 60],
      [-410, -455, 44, 65], [-260, -465, 36, 54], [-345, -185, 32, 48],
      [-430,  20,  34, 52], [-465,  175, 40, 62]
    ];
    canyonRocks.forEach(([rx, rz, rad, h], idx) => {
      const rock = addOutlinedMesh(
        raceScene,
        new THREE.CylinderGeometry(rad * 0.65, rad, h, 7),
        idx % 2 === 0 ? canyonMatA : canyonMatB,
        0.4,
        false
      );
      rock.position.set(rx, h * 0.5 - 2, rz);
    });

    // 코너 화살표 표지판 (>>> / <<<) & F1 브레이킹 보드
    const chevronRightTex = createSignTexture('>>>', '#0f172a', '#fde047', '#ef4444');
    const chevronLeftTex  = createSignTexture('<<<', '#0f172a', '#fde047', '#ef4444');
    const board100Tex = createSignTexture('100m', '#ffffff', '#0f172a', '#ef4444');
    const board50Tex  = createSignTexture('50m',  '#ffffff', '#dc2626', '#ef4444');

    function placeTrackSign(sampleIdx, side, tex, width = 14, height = 7) {
      const s = trackSamples[sampleIdx];
      const lat = side * (WALL_OUTER + 2);
      const sg = new THREE.Group();
      sg.position.set(s.x + s.nx * lat, s.y, s.z + s.nz * lat);
      sg.rotation.y = s.angle + Math.PI; // 다가오는 드라이버 정면을 향하도록 회전
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 10, 6), createToonMat('#475569'));
      post.position.y = 5;
      sg.add(post);
      const face = new THREE.Mesh(
        new THREE.BoxGeometry(width, height, 0.8),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      face.position.y = 10;
      sg.add(face);
      raceScene.add(sg);
    }

    placeTrackSign(154, -1, board100Tex, 12, 6);
    placeTrackSign(165, -1, board50Tex,  12, 6);
    // 급코너 바깥쪽에 >>> / <<< 방향 안내
    placeTrackSign(182, -1, chevronRightTex, 16, 7);
    placeTrackSign(196, -1, chevronRightTex, 16, 7);
    placeTrackSign(228,  1, chevronLeftTex,  15, 7);
    placeTrackSign(256, -1, chevronRightTex, 16, 7);

    // 7) 4개 글로잉 가속 패드 (스피드전/아이템전 공용)
    const boostTex = createBoostPadTexture();
    const boostMat = new THREE.MeshBasicMaterial({ map: boostTex, side: THREE.DoubleSide });
    const boostGeo = new THREE.PlaneGeometry(11, 22);

    BOOST_PAD_SPECS.forEach(spec => {
      const s = trackSamples[spec.sampleIdx];
      const bx = s.x + s.nx * spec.lateral;
      const bz = s.z + s.nz * spec.lateral;
      const by = s.y + 0.24;
      const mesh = new THREE.Mesh(boostGeo, boostMat);
      mesh.position.set(bx, by, bz);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = s.angle;
      mesh.rotation.x = -Math.PI / 2 - Math.atan(s.slope);
      raceScene.add(mesh);
      boostPads.push({ mesh, x: bx, y: by, z: bz, sampleIdx: spec.sampleIdx, lateral: spec.lateral });
    });

    // 8) 트랙 바깥에 나무 & 마을 집 배치 (겹침 방지)
    function isClearOfTrack(x, z, minClear = 56) {
      if (x > 245) return false; // 해변/바다 영역 제외
      for (let i = 0; i < TRACK_SAMPLES; i += 3) {
        const s = trackSamples[i];
        if (Math.hypot(x - s.x, z - s.z) < minClear) return false;
      }
      return true;
    }

    function placeTree(x, z, sc = 1) {
      const t = new THREE.Group();
      t.position.set(x, -1.0, z);
      t.scale.setScalar(sc);
      const trunk = addOutlinedMesh(t, new THREE.CylinderGeometry(2.4, 3.4, 15, 8), createToonMat('#92400e'), 0.22, false);
      trunk.position.y = 7.5;
      const crown = addOutlinedMesh(t, new THREE.SphereGeometry(10.5, 10, 10), createToonMat('#22c55e'), 0.28, false);
      crown.position.y = 19;
      raceScene.add(t);
    }

    let seed = 7331;
    function nextRand() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }
    for (let i = 0; i < 160; i++) {
      const x = -620 + nextRand() * 860;
      const z = -520 + nextRand() * 1020;
      if (isClearOfTrack(x, z, 58) && Math.hypot(x - s0.x, z - (s0.z + 64)) > 85) {
        placeTree(x, z, 0.9 + nextRand() * 0.55);
      }
    }

    // 뭉게구름
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [[-300, 170, -420], [180, 190, -480], [480, 165, -240], [-420, 175, 220], [280, 185, 420]].forEach(([cx, cy, cz]) => {
      const cg = new THREE.Group();
      cg.position.set(cx, cy, cz);
      [0, 18, -18].forEach((ox, idx) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(idx === 0 ? 22 : 14, 10, 10), cloudMat);
        puff.position.set(ox, idx === 0 ? 4 : 0, 0);
        cg.add(puff);
      });
      raceScene.add(cg);
    });
  }

  buildCircuitWorld();

  // 트랙 위 3D 투영 (정확한 선형 보간 높이 y + 경사 slope + 노면)
  function projectToTrack(x, z, hintIdx = -1) {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIdx >= 0 && hintIdx < TRACK_SAMPLES) {
      for (let off = -26; off <= 26; off++) {
        const idx = (hintIdx + off + TRACK_SAMPLES) % TRACK_SAMPLES;
        const s = trackSamples[idx];
        const d2 = (x - s.x) * (x - s.x) + (z - s.z) * (z - s.z);
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = idx;
        }
      }
    }
    if (bestDistSq > 4800) {
      for (let i = 0; i < TRACK_SAMPLES; i++) {
        const s = trackSamples[i];
        const d2 = (x - s.x) * (x - s.x) + (z - s.z) * (z - s.z);
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = i;
        }
      }
    }

    const s = trackSamples[bestIdx];
    const nextS = trackSamples[(bestIdx + 1) % TRACK_SAMPLES];
    const prevS = trackSamples[(bestIdx - 1 + TRACK_SAMPLES) % TRACK_SAMPLES];

    const dx = x - s.x;
    const dz = z - s.z;
    const lateral = dx * s.nx + dz * s.nz;
    const along = dx * s.tx + dz * s.tz;

    // 부드러운 높이 y 선형 보간 (계단식 튀김 0%)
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

  // =========================================================
  // 4. 아이템 박스 / 바나나 / 미사일 / 자석 빔 3D 오브젝트
  // =========================================================
  const ITEM_BOX_INDICES = [42, 108, 174, 242];
  const itemBoxes = [];

  function createItemBoxTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 128, 128);
    g.addColorStop(0, '#fde047');
    g.addColorStop(0.5, '#f59e0b');
    g.addColorStop(1, '#ec4899');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 118, 118);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 84px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 64, 68);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const itemBoxMat = new THREE.MeshBasicMaterial({ map: createItemBoxTexture() });
  const itemBoxGeo = new THREE.BoxGeometry(6.2, 6.2, 6.2);

  ITEM_BOX_INDICES.forEach(sIdx => {
    const s = trackSamples[sIdx];
    [-12, 0, 12].forEach(lat => {
      const m = new THREE.Mesh(itemBoxGeo, itemBoxMat);
      const bx = s.x + s.nx * lat;
      const bz = s.z + s.nz * lat;
      const by = s.y + 5.2;
      m.position.set(bx, by, bz);
      m.visible = false;
      raceScene.add(m);
      itemBoxes.push({ mesh: m, x: bx, y: by, z: bz, respawnAt: 0 });
    });
  });

  const activeBananas = new Map();
  const activeMissiles = [];
  const raceParticles = [];
  const puffGeo = new THREE.SphereGeometry(1.1, 6, 6);

  const magnetLineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const magnetLineMat = new THREE.LineBasicMaterial({ color: 0xc084fc });
  const magnetBeam = new THREE.Line(magnetLineGeo, magnetLineMat);
  magnetBeam.visible = false;
  raceScene.add(magnetBeam);

  function buildBananaMesh() {
    const g = new THREE.Group();
    const peel = addOutlinedMesh(g, new THREE.ConeGeometry(2.6, 4.4, 8), createToonMat('#facc15'), 0.18, false);
    peel.position.y = 2.2;
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 1.2, 6), createToonMat('#713f12'));
    tip.position.y = 4.6;
    g.add(tip);
    return g;
  }

  function buildMissileMesh() {
    const g = new THREE.Group();
    const body = addOutlinedMesh(g, new THREE.CylinderGeometry(1.2, 1.2, 6.4, 10), createToonMat('#ef4444'), 0.14, false);
    body.rotation.x = Math.PI / 2;
    const nose = addOutlinedMesh(g, new THREE.ConeGeometry(1.3, 2.6, 10), createToonMat('#fde047'), 0.12, false);
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 4.4;
    g.add(nose);
    return g;
  }

  function spawnRaceParticle(x, y, z, colorHex, size = 1.0) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.72 });
    const mesh = new THREE.Mesh(puffGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(size);
    raceScene.add(mesh);
    raceParticles.push({ mesh, life: 0.8 });
  }

  function clearAllHazards() {
    activeBananas.forEach(b => raceScene.remove(b.mesh));
    activeBananas.clear();
    while (activeMissiles.length > 0) {
      raceScene.remove(activeMissiles.pop().mesh);
    }
    while (raceParticles.length > 0) {
      const p = raceParticles.pop();
      raceScene.remove(p.mesh);
      p.mesh.material.dispose();
    }
    magnetBeam.visible = false;
  }

  // =========================================================
  // 5. 레이서 3D 엔티티 관리 (컴팩트 카트 + 크고 귀여운 캐릭터!)
  // =========================================================
  const racers = new Map();

  function clearRacers() {
    racers.forEach(r => raceScene.remove(r.mesh));
    racers.clear();
  }

  function createRacerMesh(kartData, avatarCfg) {
    const mesh = buildKartModel(kartData); // 0.64x 컴팩트 카트
    const rider = buildAvatarModel(avatarCfg || { style: 'round', species: 'bear', color: '#ef4444' });
    // 캐릭터는 귀엽고 크게 유지!
    rider.scale.setScalar(0.68);
    rider.position.set(0, 2.35, -0.75);
    rider.userData.legL.rotation.x = -Math.PI / 2.1;
    rider.userData.legR.rotation.x = -Math.PI / 2.1;
    rider.userData.armL.rotation.x = -Math.PI / 1.85;
    rider.userData.armR.rotation.x = -Math.PI / 1.85;
    rider.userData.armL.rotation.z = -0.14;
    rider.userData.armR.rotation.z = 0.14;
    mesh.add(rider);

    const shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(11.5, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    );
    shieldBubble.position.set(0, 6.2, 0);
    shieldBubble.visible = false;
    mesh.add(shieldBubble);

    return { mesh, rider, shieldBubble };
  }

  function spawnGridRacers() {
    clearRacers();
    clearAllHazards();

    const g = roomData?.game;
    const gridList = g?.grid || [];

    gridList.forEach((entry, slotIdx) => {
      const kartData = getKartById(entry.kartId);
      const { mesh, rider, shieldBubble } = createRacerMesh(kartData, entry.avatar);

      // F1 2열 스태거드 스타팅 그리드
      const row = Math.floor(slotIdx / 2);
      const col = slotIdx % 2 === 0 ? -1 : 1;
      const backDist = 14 + row * 22 + (col > 0 ? 6 : 0);
      const latOffset = col * 9.0;
      const backIdx = (TRACK_SAMPLES - Math.round(backDist / (totalTrackLen / TRACK_SAMPLES)) + TRACK_SAMPLES) % TRACK_SAMPLES;
      const sp = trackSamples[backIdx];

      const sx = sp.x + sp.nx * latOffset;
      const sz = sp.z + sp.nz * latOffset;
      const sy = sp.y;

      mesh.position.set(sx, sy, sz);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = sp.angle;
      raceScene.add(mesh);

      racers.set(entry.nick, {
        nick: entry.nick,
        isBot: !!entry.isBot,
        skill: entry.skill || 0.96,
        cornerSmart: entry.cornerSmart || 0.94,
        baseLane: entry.baseLane ?? (latOffset * 0.6),
        currentLane: latOffset * 0.6,
        kartId: kartData.id,
        kartData,
        avatar: entry.avatar,
        mesh,
        rider,
        shieldBubble,
        x: sx,
        y: sy,
        z: sz,
        angle: sp.angle,
        slopePitch: 0,
        speed: 0,
        steer: 0,
        bodyRoll: 0,
        bodyPitch: 0,
        scrubIntensity: 0,
        targetX: sx,
        targetY: sy,
        targetZ: sz,
        targetAngle: sp.angle,
        sampleIdx: backIdx,
        lap: 0,
        lastT: 0.98,
        progress: -0.02 - slotIdx * 0.001,
        passedS2: false,
        passedS3: false,
        finishedAt: 0,
        slipstream: 0,
        turboTimer: 0,
        padBoostTimer: 0,
        padCooldown: 0,
        shieldTimer: 0,
        magnetTimer: 0,
        magnetTarget: null,
        spinTimer: 0,
        spinVisualAngle: 0,
        heldItem: '',
        botItemDelay: 2.0 + Math.random() * 2.0
      });
    });

    const myRacer = racers.get(getNickname());
    if (myRacer) {
      speedKartEl.textContent = myRacer.kartData.name;
      camYaw = myRacer.angle;
      camDist = 36;
      camHeight = 22;
      raceCamera.position.set(
        myRacer.x - Math.sin(camYaw) * camDist,
        myRacer.y + camHeight,
        myRacer.z - Math.cos(camYaw) * camDist
      );
      raceCamera.lookAt(
        myRacer.x + Math.sin(camYaw) * 20,
        myRacer.y + 5.5,
        myRacer.z + Math.cos(camYaw) * 20
      );
    }
  }

  // =========================================================
  // 6. 레이스 입력 컨트롤러
  // =========================================================
  const raceInput = { left: false, right: false, accel: false, brake: false };

  function resetRaceInputs() {
    raceInput.left = false;
    raceInput.right = false;
    raceInput.accel = false;
    raceInput.brake = false;
    document.querySelectorAll('#race-stage-layer .ctrl-btn.pressed').forEach(b => b.classList.remove('pressed'));
  }

  function bindRaceTouchBtn(id, keyName) {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      unlockAudio();
      btn.setPointerCapture(e.pointerId);
      btn.classList.add('pressed');
      raceInput[keyName] = true;
    });
    const rel = e => {
      e.preventDefault();
      btn.classList.remove('pressed');
      raceInput[keyName] = false;
    };
    btn.addEventListener('pointerup', rel);
    btn.addEventListener('pointercancel', rel);
  }

  bindRaceTouchBtn('race-btn-left', 'left');
  bindRaceTouchBtn('race-btn-right', 'right');
  bindRaceTouchBtn('race-btn-accel', 'accel');
  bindRaceTouchBtn('race-btn-brake', 'brake');

  window.addEventListener('keydown', e => {
    if (activeView !== 'playing') return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const k = e.key.toLowerCase();
    if (k === 'w' || k === 'arrowup') raceInput.accel = true;
    if (k === 's' || k === 'arrowdown') raceInput.brake = true;
    if (k === 'a' || k === 'arrowleft') raceInput.left = true;
    if (k === 'd' || k === 'arrowright') raceInput.right = true;
    if (k === ' ' || k === 'shift') {
      e.preventDefault();
      useMyItem();
    }
  });
  window.addEventListener('keyup', e => {
    const k = e.key.toLowerCase();
    if (k === 'w' || k === 'arrowup') raceInput.accel = false;
    if (k === 's' || k === 'arrowdown') raceInput.brake = false;
    if (k === 'a' || k === 'arrowleft') raceInput.left = false;
    if (k === 'd' || k === 'arrowright') raceInput.right = false;
  });

  btnItem.addEventListener('pointerdown', e => {
    e.preventDefault();
    unlockAudio();
    useMyItem();
  });

  // =========================================================
  // 7. 방 목록 / 대기방 / 멀티플레이 상태 관리
  // =========================================================
  let activeView = 'none';
  let roomsRef = null;
  let currentRoomId = null;
  let roomRef = null;
  let roomData = null;
  let hostLoopId = null;

  let lastRaceStartAt = 0;
  let lastCountdownLights = -1;
  let goPlayedForStart = 0;
  let lastRetireSecBeep = -1;
  let rewardedMatchKey = '';
  let lastStateSentAt = 0;
  let lastBotSentAt = 0;
  let toastHideAt = 0;
  let itemRouletteEndAt = 0;
  let itemRoulettePending = '';
  let seenHitIds = new Set();
  let particleTimer = 0;

  function showToast(msg, durMs = 1800) {
    toastEl.textContent = msg;
    toastEl.style.display = 'block';
    toastHideAt = performance.now() + durMs;
  }

  function updateItemButtonUI(itemKey, rolling = false) {
    const isItemMode = roomData?.meta?.mode === 'item';
    if (!isItemMode) {
      btnItem.style.display = 'none';
      return;
    }
    btnItem.style.display = 'flex';
    if (rolling) {
      const keys = Object.keys(ITEM_META);
      const rKey = keys[Math.floor(performance.now() / 80) % keys.length];
      itemIconEl.textContent = ITEM_META[rKey].icon;
      itemLabelEl.textContent = '...';
      btnItem.classList.remove('ready');
      return;
    }
    if (itemKey && ITEM_META[itemKey]) {
      itemIconEl.textContent = ITEM_META[itemKey].icon;
      itemLabelEl.textContent = ITEM_META[itemKey].name;
      btnItem.classList.add('ready');
    } else {
      itemIconEl.textContent = '🎁';
      itemLabelEl.textContent = '비어있음';
      btnItem.classList.remove('ready');
    }
  }

  function showRaceView(view) {
    activeView = view;
    [elBrowser, elWaiting, elStage, elResult].forEach(el => el.classList.remove('active'));
    if (view === 'browser') elBrowser.classList.add('active');
    if (view === 'waiting') elWaiting.classList.add('active');
    if (view === 'playing') {
      elStage.classList.add('active');
      handleResize(window.innerWidth, window.innerHeight);
    } else {
      stopEngineAudio();
      resetRaceInputs();
      lightsOverlay.style.display = 'none';
      retireBannerEl.style.display = 'none';
      slipBadgeEl.style.display = 'none';
      wrongWayEl.style.display = 'none';
      toastEl.style.display = 'none';
      slipVignette.style.opacity = '0';
    }
    if (view === 'result') elResult.classList.add('active');
  }

  function openBrowser() {
    showRaceView('browser');
    if (roomsRef) off(roomsRef);
    roomsRef = ref(db, 'game2/raceRooms');
    onValue(roomsRef, snap => renderRoomList(snap.val() || {}));
  }

  function renderRoomList(rooms) {
    roomListEl.innerHTML = '';
    const entries = Object.entries(rooms).filter(([, r]) => r && r.meta && r.players && Object.keys(r.players).length > 0);
    if (entries.length === 0) {
      roomListEl.innerHTML = `<div class="empty-room-msg">열려 있는 레이스 방이 없습니다.<br>방을 만들어 혼자 AI 봇과 달리거나 친구와 함께 대결해보세요!</div>`;
      return;
    }
    entries.forEach(([id, r]) => {
      const pCount = Object.keys(r.players || {}).length;
      const maxP = r.meta.maxPlayers || 6;
      const isPlaying = r.meta.status === 'playing';
      const modeText = r.meta.mode === 'item' ? '🎁 아이템전' : '🏎️ 스피드전';
      const card = document.createElement('div');
      card.className = 'room-card';
      card.innerHTML = `
        <div class="room-card-info">
          <div class="room-card-title">${escapeHtml(r.meta.title || '선셋 코스트 서킷')}</div>
          <div class="room-card-sub">${modeText} · 방장: ${escapeHtml(r.meta.host)} · 3바퀴 · ${pCount}/${maxP}명</div>
        </div>
        <button class="room-join-btn ${isPlaying || pCount >= maxP ? 'disabled' : ''}" ${isPlaying || pCount >= maxP ? 'disabled' : ''}>
          ${isPlaying ? '경기 중' : (pCount >= maxP ? '만원' : '참가')}
        </button>
      `;
      if (!isPlaying && pCount < maxP) {
        card.querySelector('.room-join-btn').addEventListener('click', () => joinRoom(id));
      }
      roomListEl.appendChild(card);
    });
  }

  async function createRoom() {
    const nick = getNickname();
    const profile = getProfile();
    const titleInput = document.getElementById('input-race-room-title').value.trim();
    const mode = document.getElementById('select-race-mode')?.value === 'item' ? 'item' : 'speed';
    const roomId = 'rc_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

    const payload = {
      meta: {
        title: titleInput || `${nick}의 선셋 코스트 GP`,
        host: nick,
        mode,
        status: 'waiting',
        maxPlayers: 6,
        laps: TOTAL_LAPS,
        matchId: Date.now(),
        createdAt: getServerNow()
      },
      players: {
        [nick]: {
          avatar: profile.avatar || { style: 'round', species: 'bear', color: '#ef4444' },
          kartId: profile.equippedKart || 'scrap_box',
          ready: true,
          joinedAt: getServerNow()
        }
      }
    };
    await set(ref(db, `game2/raceRooms/${roomId}`), payload);
    await enterRoom(roomId);
  }

  async function joinRoom(roomId) {
    const nick = getNickname();
    const profile = getProfile();
    const snap = await get(ref(db, `game2/raceRooms/${roomId}`));
    if (!snap.exists()) return;
    const r = snap.val();
    if (r.meta?.status === 'playing' || Object.keys(r.players || {}).length >= (r.meta?.maxPlayers || 6)) return;

    await set(ref(db, `game2/raceRooms/${roomId}/players/${nick}`), {
      avatar: profile.avatar || { style: 'round', species: 'bear', color: '#3b82f6' },
      kartId: profile.equippedKart || 'scrap_box',
      ready: false,
      joinedAt: getServerNow()
    });
    await enterRoom(roomId);
  }

  async function enterRoom(roomId) {
    if (roomsRef) { off(roomsRef); roomsRef = null; }
    currentRoomId = roomId;
    roomRef = ref(db, `game2/raceRooms/${roomId}`);
    lastRaceStartAt = 0;
    lastCountdownLights = -1;
    goPlayedForStart = 0;
    lastRetireSecBeep = -1;
    seenHitIds.clear();
    itemRouletteEndAt = 0;
    itemRoulettePending = '';
    clearRacers();
    clearAllHazards();

    const nick = getNickname();
    onDisconnect(ref(db, `game2/raceRooms/${roomId}/players/${nick}`)).remove();

    onValue(roomRef, snap => {
      if (!snap.exists()) {
        cleanupRoomLocally();
        openBrowser();
        return;
      }
      roomData = snap.val();
      handleRoomSnapshot();
    });
  }

  async function leaveRoom(goLobby = false) {
    const nick = getNickname();
    stopEngineAudio();
    if (currentRoomId) {
      const rId = currentRoomId;
      const players = roomData?.players || {};
      const others = Object.keys(players).filter(k => k !== nick);

      if (others.length === 0) {
        await remove(ref(db, `game2/raceRooms/${rId}`)).catch(() => {});
      } else {
        await remove(ref(db, `game2/raceRooms/${rId}/players/${nick}`)).catch(() => {});
        if (roomData?.meta?.host === nick) {
          await update(ref(db, `game2/raceRooms/${rId}/meta`), { host: others[0] }).catch(() => {});
          await update(ref(db, `game2/raceRooms/${rId}/players/${others[0]}`), { ready: true }).catch(() => {});
        }
      }
    }
    cleanupRoomLocally();
    if (goLobby) {
      showRaceView('none');
      onExitToLobby();
    } else {
      openBrowser();
    }
  }

  function cleanupRoomLocally() {
    if (roomRef) { off(roomRef); roomRef = null; }
    if (roomsRef) { off(roomsRef); roomsRef = null; }
    if (hostLoopId) { clearInterval(hostLoopId); hostLoopId = null; }
    stopEngineAudio();
    currentRoomId = null;
    roomData = null;
    clearRacers();
    clearAllHazards();
  }

  // =========================================================
  // 8. 대기방 & 스냅샷 동기화 (방장 이탈 자동 승계 포함)
  // =========================================================
  function handleRoomSnapshot() {
    const nick = getNickname();
    const meta = roomData.meta || {};
    const players = roomData.players || {};
    const names = Object.keys(players);

    if (names.length > 0 && !players[meta.host] && names[0] === nick) {
      update(ref(db, `game2/raceRooms/${currentRoomId}/meta`), { host: nick });
      update(ref(db, `game2/raceRooms/${currentRoomId}/players/${nick}`), { ready: true });
    }

    if (meta.status === 'waiting') {
      if (hostLoopId) { clearInterval(hostLoopId); hostLoopId = null; }
      clearRacers();
      clearAllHazards();
      showRaceView('waiting');
      renderWaitingRoom();
    } else if (meta.status === 'playing') {
      showRaceView('playing');
      syncPlayingSnapshot();
      ensureHostLoop();
    } else if (meta.status === 'finished') {
      if (hostLoopId) { clearInterval(hostLoopId); hostLoopId = null; }
      stopEngineAudio();
      showRaceView('result');
      renderResultScreen();
    }
  }

  function renderWaitingRoom() {
    const nick = getNickname();
    const meta = roomData.meta;
    const players = roomData.players || {};
    const isHost = meta.host === nick;
    const isItem = meta.mode === 'item';
    const entries = Object.entries(players);
    const maxP = meta.maxPlayers || 6;

    waitTitleEl.textContent = meta.title;
    waitInfoEl.textContent = `${isItem ? '🎁 아이템전' : '🏎️ 스피드전'} · 선셋 코스트 GP 3바퀴 · ${entries.length}/${maxP}명`;
    if (waitRuleTagEl) {
      waitRuleTagEl.textContent = isItem
        ? '🎁 5종 아이템 + 가속패드 + 1등 골인 후 10초 리타이어'
        : '🏎️ F1 정통 주행 + 가속패드 + 1등 골인 후 10초 리타이어';
    }

    waitSlotsEl.innerHTML = '';
    for (let i = 0; i < maxP; i++) {
      const slot = document.createElement('div');
      if (entries[i]) {
        const [pNick, p] = entries[i];
        const pIsHost = pNick === meta.host;
        const kart = getKartById(p.kartId);
        slot.className = 'wait-slot filled' + (p.ready || pIsHost ? ' ready' : '');
        slot.innerHTML = `
          <div class="wait-badge ${pIsHost ? 'host' : (p.ready ? 'ok' : 'wait')}">
            ${pIsHost ? '👑 방장' : (p.ready ? 'READY' : '대기중')}
          </div>
          <div class="wait-avatar-box">${renderAvatarSVG(p.avatar, p.ready || pIsHost ? 'happy' : 'idle')}</div>
          <div class="wait-nick">${escapeHtml(pNick)}</div>
          <div class="race-slot-kart">${escapeHtml(kart.name)}</div>
        `;
      } else {
        slot.className = 'wait-slot empty';
        slot.innerHTML = `<span class="empty-plus">${i < 4 ? '🤖 AI 자동 참가' : '빈 자리'}</span>`;
      }
      waitSlotsEl.appendChild(slot);
    }

    const othersReady = entries.every(([pNick, p]) => pNick === meta.host || p.ready);
    if (isHost) {
      btnWaitStart.style.display = 'block';
      btnWaitReady.style.display = 'none';
      btnWaitStart.disabled = !othersReady;
      const botsNeeded = Math.max(0, 4 - entries.length);
      if (entries.length === 1) {
        btnWaitStart.textContent = `혼자 시작하기! (AI 봇 ${botsNeeded}대 참가)`;
      } else if (!othersReady) {
        btnWaitStart.textContent = '다른 유저 READY 대기 중...';
      } else {
        btnWaitStart.textContent = botsNeeded > 0
          ? `레이스 시작! (+AI 봇 ${botsNeeded}대)`
          : '모두 준비 완료! 레이스 시작';
      }
    } else {
      btnWaitStart.style.display = 'none';
      btnWaitReady.style.display = 'block';
      const myReady = !!players[nick]?.ready;
      btnWaitReady.textContent = myReady ? '준비 취소' : '준비 완료 (READY)';
      btnWaitReady.classList.toggle('is-ready', myReady);
    }
  }

  async function startRaceMatch() {
    if (!roomData || roomData.meta.host !== getNickname()) return;
    const players = roomData.players || {};
    const entries = Object.entries(players);
    const now = getServerNow();

    const tierOrder = KART_CATALOG.map(k => k.id);
    const avgTier = Math.round(
      entries.reduce((acc, [, p]) => acc + Math.max(0, tierOrder.indexOf(p.kartId || 'scrap_box')), 0) / Math.max(1, entries.length)
    );

    const grid = entries.map(([pNick, p]) => ({
      nick: pNick,
      isBot: false,
      avatar: p.avatar || { style: 'round', species: 'bear', color: '#ef4444' },
      kartId: p.kartId || 'scrap_box'
    }));

    const botsToAdd = Math.max(0, 4 - grid.length);
    for (let i = 0; i < botsToAdd; i++) {
      const bp = BOT_PROFILES[i % BOT_PROFILES.length];
      const botTier = Math.max(0, Math.min(tierOrder.length - 1, avgTier + (i === 1 ? 1 : 0)));
      grid.push({
        nick: bp.nick,
        isBot: true,
        avatar: bp.avatar,
        kartId: tierOrder[botTier],
        baseLane: bp.baseLane,
        skill: bp.skill,
        cornerSmart: bp.cornerSmart
      });
    }

    const startAt = now + 3800;
    await update(roomRef, {
      'meta/status': 'playing',
      'meta/matchId': Date.now(),
      raceState: null,
      raceBananas: null,
      raceHits: null,
      game: {
        startAt,
        grid,
        firstFinishedAt: 0,
        firstFinisher: '',
        results: null
      }
    });
  }

  function syncPlayingSnapshot() {
    const g = roomData?.game;
    if (!g) return;
    const nick = getNickname();
    const isItem = roomData.meta?.mode === 'item';

    modePill.textContent = isItem ? '🎁 아이템전' : '🏎️ 스피드전';

    if (g.startAt !== lastRaceStartAt) {
      lastRaceStartAt = g.startAt;
      lastCountdownLights = -1;
      goPlayedForStart = 0;
      lastRetireSecBeep = -1;
      seenHitIds.clear();
      itemRouletteEndAt = 0;
      itemRoulettePending = '';
      spawnGridRacers();
      itemBoxes.forEach(b => {
        b.respawnAt = 0;
        b.mesh.visible = isItem;
      });
      updateItemButtonUI('', false);
    }

    const isHost = roomData.meta?.host === nick;
    const states = roomData.raceState || {};
    Object.entries(states).forEach(([pNick, st]) => {
      if (pNick === nick) return;
      const r = racers.get(pNick);
      if (!r) return;
      if (r.isBot && isHost) return;
      if (typeof st.x === 'number') r.targetX = st.x;
      if (typeof st.y === 'number') r.targetY = st.y;
      if (typeof st.z === 'number') r.targetZ = st.z;
      if (typeof st.angle === 'number') r.targetAngle = st.angle;
      if (typeof st.speed === 'number') r.speed = st.speed;
      if (typeof st.steer === 'number') r.steer = st.steer;
      if (typeof st.lap === 'number') r.lap = st.lap;
      if (typeof st.progress === 'number') r.progress = st.progress;
      if (typeof st.finishedAt === 'number' && st.finishedAt > 0) r.finishedAt = st.finishedAt;
      r.shieldTimer = st.shield ? 0.5 : 0;
      r.turboTimer = st.turbo ? 0.5 : 0;
      r.spinTimer = st.spin ? 0.5 : 0;
    });

    if (isItem) {
      const remoteBananas = roomData.raceBananas || {};
      for (const [bid, b] of activeBananas.entries()) {
        if (!remoteBananas[bid]) {
          raceScene.remove(b.mesh);
          activeBananas.delete(bid);
        }
      }
      Object.entries(remoteBananas).forEach(([bid, b]) => {
        if (activeBananas.has(bid)) return;
        const mesh = buildBananaMesh();
        const by = typeof b.y === 'number' ? b.y : projectToTrack(b.x, b.z).y;
        mesh.position.set(b.x, by, b.z);
        raceScene.add(mesh);
        activeBananas.set(bid, { mesh, x: b.x, y: by, z: b.z, owner: b.owner, createdAt: b.ts || 0 });
      });

      const hits = roomData.raceHits || {};
      Object.entries(hits).forEach(([hid, h]) => {
        if (seenHitIds.has(hid)) return;
        seenHitIds.add(hid);
        if (h.target === nick) {
          applyHitToRacer(racers.get(nick), h.from, h.kind || '미사일');
        }
      });
    }
  }

  function ensureHostLoop() {
    if (hostLoopId) return;
    hostLoopId = setInterval(async () => {
      if (!roomData || !currentRoomId || roomData.meta.status !== 'playing') return;
      if (roomData.meta.host !== getNickname()) return;
      const g = roomData.game;
      if (!g) return;
      const now = getServerNow();

      const allRacers = Array.from(racers.values());
      const activePlayersMap = roomData.players || {};
      // 현재 방에 실제로 남아있는 인간 플레이어들만 기준 (중도 이탈 유저 때문에 무한 대기 방지!)
      const humanRacers = allRacers.filter(r => !r.isBot && !!activePlayersMap[r.nick]);
      const finishedHumans = humanRacers.filter(r => r.finishedAt > 0);

      // 1등 완주자 감지 (인간·AI 중 가장 먼저 골인한 레이서)
      const finishedAll = allRacers.filter(r => r.finishedAt > 0).sort((a, b) => a.finishedAt - b.finishedAt);
      if (finishedAll.length > 0 && !g.firstFinishedAt) {
        await update(ref(db, `game2/raceRooms/${currentRoomId}/game`), {
          firstFinishedAt: now,
          firstFinisher: finishedAll[0].nick
        });
        return;
      }

      // 모든 인간 플레이어 완주 OR 1등 골인 후 10초 리타이어 만료 시 경기 종료
      const allHumansDone = humanRacers.length > 0 && finishedHumans.length >= humanRacers.length;
      const retireTimeout = g.firstFinishedAt > 0 && (now - g.firstFinishedAt >= RETIRE_COUNTDOWN_MS);
      if (allHumansDone || retireTimeout) {
        const ranked = [...allRacers].sort((a, b) => {
          if (a.finishedAt > 0 && b.finishedAt > 0) return a.finishedAt - b.finishedAt;
          if (a.finishedAt > 0) return -1;
          if (b.finishedAt > 0) return 1;
          return b.progress - a.progress;
        });
        const results = ranked.map((r, idx) => ({
          rank: idx + 1,
          nick: r.nick,
          isBot: r.isBot,
          kartId: r.kartId,
          avatar: r.avatar,
          retired: r.finishedAt <= 0,
          finishMs: r.finishedAt > 0 ? Math.max(0, r.finishedAt - g.startAt) : 0,
          progress: Number(r.progress.toFixed(3))
        }));
        await update(roomRef, {
          'meta/status': 'finished',
          'game/results': results
        });
      }
    }, 250);
  }

  // =========================================================
  // 9. 아이템 획득 / 사용 / 피격
  // =========================================================
  function pickWeightedItem(rank, totalCount) {
    const isLeading = rank === 1;
    const isTrailing = rank >= Math.max(2, totalCount - 1);
    const bag = isLeading
      ? ['banana', 'banana', 'shield', 'shield', 'turbo']
      : (isTrailing
          ? ['turbo', 'turbo', 'missile', 'missile', 'magnet', 'shield']
          : ['turbo', 'banana', 'missile', 'shield', 'magnet']);
    return bag[Math.floor(Math.random() * bag.length)];
  }

  function applyHitToRacer(r, attackerNick, kindLabel) {
    if (!r || r.finishedAt > 0) return;
    if (r.shieldTimer > 0) {
      r.shieldTimer = 0;
      if (r.nick === getNickname()) {
        SFX.shield();
        showToast(`🛡️ 쉴드로 ${attackerNick}의 ${kindLabel} 방어!`, 1800);
      }
      return;
    }
    r.spinTimer = 1.2;
    r.speed *= 0.34;
    if (r.nick === getNickname()) {
      SFX.hit();
      showToast(`💥 ${attackerNick ? attackerNick + '의 ' : ''}${kindLabel}에 맞았습니다!`, 1800);
    }
  }

  function getSortedRankList() {
    return Array.from(racers.values()).sort((a, b) => {
      if (a.finishedAt > 0 && b.finishedAt > 0) return a.finishedAt - b.finishedAt;
      if (a.finishedAt > 0) return -1;
      if (b.finishedAt > 0) return 1;
      return b.progress - a.progress;
    });
  }

  function useItemForRacer(r) {
    if (!r || !r.heldItem || r.finishedAt > 0) return;
    const isMe = r.nick === getNickname();
    const item = r.heldItem;
    r.heldItem = '';
    if (isMe) updateItemButtonUI('', false);

    if (item === 'turbo') {
      r.turboTimer = 2.2;
      if (isMe) { SFX.turbo(); showToast('🚀 터보 부스트 발동!', 1400); }
    } else if (item === 'shield') {
      r.shieldTimer = 3.6;
      if (isMe) { SFX.shield(); showToast('🛡️ 쉴드 전개! (3.6초)', 1400); }
    } else if (item === 'banana') {
      const bx = r.x - Math.sin(r.angle) * 14;
      const bz = r.z - Math.cos(r.angle) * 14;
      const by = r.y;
      if (isMe) { SFX.banana(); showToast('🍌 바나나 설치!', 1100); }
      if (currentRoomId) {
        push(ref(db, `game2/raceRooms/${currentRoomId}/raceBananas`), {
          x: Number(bx.toFixed(1)),
          y: Number(by.toFixed(1)),
          z: Number(bz.toFixed(1)),
          owner: r.nick,
          ts: getServerNow()
        }).catch(() => {});
      }
    } else if (item === 'missile') {
      const ranked = getSortedRankList();
      const myRankIdx = ranked.findIndex(x => x.nick === r.nick);
      const target = myRankIdx > 0 ? ranked[myRankIdx - 1] : ranked.find(x => x.nick !== r.nick);
      if (target) {
        const mMesh = buildMissileMesh();
        mMesh.position.set(r.x + Math.sin(r.angle) * 12, r.y + 4.5, r.z + Math.cos(r.angle) * 12);
        raceScene.add(mMesh);
        activeMissiles.push({
          mesh: mMesh,
          x: mMesh.position.x,
          y: mMesh.position.y,
          z: mMesh.position.z,
          angle: r.angle,
          owner: r.nick,
          targetNick: target.nick,
          life: 4.5
        });
        if (isMe) { SFX.missile(); showToast(`🎯 ${target.nick}에게 유도 미사일 발사!`, 1500); }
      }
    } else if (item === 'magnet') {
      const ranked = getSortedRankList();
      const myRankIdx = ranked.findIndex(x => x.nick === r.nick);
      const target = myRankIdx > 0 ? ranked[myRankIdx - 1] : null;
      r.magnetTimer = 2.8;
      r.magnetTarget = target ? target.nick : null;
      if (isMe) {
        SFX.magnet();
        showToast(target ? `🧲 ${target.nick}에게 자석 고정!` : '🧲 자기장 가속!', 1500);
      }
    }
  }

  function useMyItem() {
    if (activeView !== 'playing' || roomData?.meta?.mode !== 'item') return;
    if (itemRouletteEndAt > performance.now()) return;
    const g = roomData?.game;
    if (!g || getServerNow() < g.startAt) return;
    useItemForRacer(racers.get(getNickname()));
  }

  // =========================================================
  // 10. 스마트 F1 AI 레이서 (연속 조향 + 에이펙스 라인 + 예지 브레이킹 + 추월/회피)
  // =========================================================
  function computeBotInput(bot, myRacer, dt) {
    // 1) 전방 6~24스텝 곡률 스캔 -> 다가오는 코너 방향과 급격함 예측
    let signedCurvSum = 0;
    let maxCornerCurv = 0;
    for (let stepOff = 6; stepOff <= 24; stepOff += 2) {
      const s = trackSamples[(bot.sampleIdx + stepOff) % TRACK_SAMPLES];
      signedCurvSum += s.curv;
      const ac = Math.abs(s.curv);
      if (ac > maxCornerCurv) maxCornerCurv = ac;
    }

    // 2) 아웃-인-아웃 에이펙스 목표 차선 계산
    // curv > 0 (좌회전: -nx 쪽이 안쪽), curv < 0 (우회전: +nx 쪽이 안쪽)
    let targetLane = bot.baseLane;
    if (Math.abs(signedCurvSum) > 0.45) {
      const apexSign = signedCurvSum > 0 ? -1 : 1;
      targetLane = apexSign * (ROAD_HALF * 0.52);
    }

    // 3) 가속 패드가 전방 55유닛 이내면 패드 쪽으로 살짝 라인 유도
    for (const pad of boostPads) {
      const d = Math.hypot(pad.x - bot.x, pad.z - bot.z);
      if (d < 55) {
        const fx = Math.sin(bot.angle), fz = Math.cos(bot.angle);
        if ((pad.x - bot.x) * fx + (pad.z - bot.z) * fz > 8) {
          targetLane = pad.lateral;
          break;
        }
      }
    }

    // 4) 앞차 추월 회피 (전방 40유닛 이내 느린 차량 있으면 반대 차선으로 이동)
    const fx = Math.sin(bot.angle), fz = Math.cos(bot.angle);
    for (const other of racers.values()) {
      if (other === bot) continue;
      const dx = other.x - bot.x;
      const dz = other.z - bot.z;
      const fwd = dx * fx + dz * fz;
      if (fwd > 8 && fwd < 42) {
        const side = dx * fz - dz * fx;
        if (Math.abs(side) < 9.5) {
          targetLane = side >= 0 ? Math.max(-ROAD_HALF + 6, bot.currentLane - 10) : Math.min(ROAD_HALF - 6, bot.currentLane + 10);
          break;
        }
      }
    }

    // 5) 바나나 회피 (전방 45유닛 이내 바나나 감지 시 옆으로 피함)
    for (const b of activeBananas.values()) {
      const dx = b.x - bot.x;
      const dz = b.z - bot.z;
      const fwd = dx * fx + dz * fz;
      if (fwd > 6 && fwd < 45) {
        const side = dx * fz - dz * fx;
        if (Math.abs(side) < 8) {
          targetLane = side >= 0 ? -ROAD_HALF + 7 : ROAD_HALF - 7;
          break;
        }
      }
    }

    targetLane = Math.max(-ROAD_HALF + 5, Math.min(ROAD_HALF - 5, targetLane));
    bot.currentLane += (targetLane - bot.currentLane) * (1 - Math.exp(-3.8 * Math.min(dt, 0.05)));

    // 6) 속도 비례 전방 조준점 & 연속 아날로그 조향 (지그재그 0%!)
    const lookSteps = Math.round(7 + Math.max(0, bot.speed) * 4.2);
    const sAim = trackSamples[(bot.sampleIdx + lookSteps) % TRACK_SAMPLES];
    const tx = sAim.x + sAim.nx * bot.currentLane;
    const tz = sAim.z + sAim.nz * bot.currentLane;

    const desiredAngle = Math.atan2(tx - bot.x, tz - bot.z);
    let diff = desiredAngle - bot.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const steerAnalog = Math.max(-1, Math.min(1, diff * 1.95));

    // 7) 코너 진입 예지 브레이킹 & 부드러운 러버밴딩
    let paceMult = bot.skill;
    if (myRacer && myRacer.finishedAt === 0 && bot.finishedAt === 0) {
      const gap = bot.progress - myRacer.progress;
      if (gap > 0.16) paceMult *= 0.90;
      else if (gap < -0.18) paceMult *= 1.07;
    }

    // 곡률이 클수록 코너 진입 목표 속도 하향 (스마트 F1 브레이킹)
    const cornerLimitRatio = Math.max(0.56, 1.08 - maxCornerCurv * (1.15 - (bot.cornerSmart - 0.9) * 1.8));
    const desiredSpeed = bot.kartData.maxSpeed * Math.min(paceMult, cornerLimitRatio);

    const needBrake = bot.speed > desiredSpeed + 0.18 && Math.abs(diff) > 0.12;
    const accel = !needBrake && (bot.speed < desiredSpeed + 0.05 || bot.speed < 0.5);

    return { steerAnalog, accel, brake: needBrake };
  }

  // =========================================================
  // 11. 랩 · 가드레일 · 가속 패드 · 슬립스트림 · 미니맵
  // =========================================================
  function updateRacerTrackLogic(r, dt, nowSrv, raceStarted) {
    const proj = projectToTrack(r.x, r.z, r.sampleIdx);
    r.sampleIdx = proj.sampleIdx;

    // 3D 트랙 높이 & 경사 피치 부드럽게 추적
    r.y = proj.y;
    const forwardDot = Math.sin(r.angle) * proj.s.tx + Math.cos(r.angle) * proj.s.tz;
    const targetSlopePitch = -Math.atan(proj.slope * Math.sign(forwardDot || 1));
    r.slopePitch += (targetSlopePitch - r.slopePitch) * (1 - Math.exp(-10 * Math.min(dt, 0.05)));

    // 해상 대교 구간은 연석 바로 밖 레일에 정확히 막히도록 클램프
    const isBridge = r.sampleIdx >= 54 && r.sampleIdx <= 108;
    const wallLimit = (isBridge ? CURB_OUTER : WALL_OUTER) - 1.5;

    if (Math.abs(proj.lateral) > wallLimit) {
      const sign = Math.sign(proj.lateral) || 1;
      const clampedLat = sign * wallLimit;
      r.x = proj.s.x + proj.s.nx * clampedLat;
      r.z = proj.s.z + proj.s.nz * clampedLat;
      r.speed *= 0.80;

      let angDiff = proj.s.angle - r.angle;
      while (angDiff > Math.PI) angDiff -= Math.PI * 2;
      while (angDiff < -Math.PI) angDiff += Math.PI * 2;
      r.angle += angDiff * 0.28;
    }

    // 가속 패드 밟기 체크 (스피드전/아이템전 공용)
    if (r.padCooldown > 0) r.padCooldown = Math.max(0, r.padCooldown - dt);
    if (raceStarted && r.padCooldown <= 0 && r.finishedAt === 0) {
      for (const pad of boostPads) {
        if (Math.hypot(r.x - pad.x, r.z - pad.z) < 12.5) {
          r.padBoostTimer = 1.15;
          r.padCooldown = 1.6;
          if (r.nick === getNickname()) {
            SFX.padBoost();
            showToast('⚡ BOOST PAD!', 950);
          }
          break;
        }
      }
    }

    // 체크포인트 & 랩 카운트
    if (raceStarted && r.finishedAt === 0) {
      const t = proj.t;
      if (t > 0.35 && t < 0.65) r.passedS2 = true;
      if (t > 0.65 && t < 0.92 && r.passedS2) r.passedS3 = true;

      if (r.lastT > 0.84 && t < 0.16 && r.passedS2 && r.passedS3) {
        r.lap += 1;
        r.passedS2 = false;
        r.passedS3 = false;

        if (r.lap >= TOTAL_LAPS) {
          r.finishedAt = nowSrv;
          if (r.nick === getNickname()) {
            SFX.finish();
            showToast('🏁 완주! 체크 플래그 통과!', 2600);
          }
        } else if (r.nick === getNickname()) {
          SFX.lapBell();
          showToast(r.lap === TOTAL_LAPS - 1 ? '🔥 FINAL LAP!' : `🏁 LAP ${r.lap + 1}/${TOTAL_LAPS}`, 1600);
        }
      }
      r.lastT = t;
      const normT = (r.lap === 0 && !r.passedS2 && t > 0.8) ? (t - 1.0) : t;
      r.progress = r.lap + normT;
    }

    // F1 슬립스트림 계산
    let drafting = false;
    if (raceStarted && r.finishedAt === 0 && r.speed > 0.95 && r.spinTimer <= 0) {
      const fx = Math.sin(r.angle);
      const fz = Math.cos(r.angle);
      for (const other of racers.values()) {
        if (other === r) continue;
        const dx = other.x - r.x;
        const dz = other.z - r.z;
        const fwdDist = dx * fx + dz * fz;
        if (fwdDist > 14 && fwdDist < 85) {
          const latDist = Math.abs(dx * fz - dz * fx);
          if (latDist < 10.5) {
            drafting = true;
            break;
          }
        }
      }
    }
    if (drafting) r.slipstream = Math.min(1, r.slipstream + dt * 1.8);
    else r.slipstream = Math.max(0, r.slipstream - dt * 2.0);

    return proj;
  }

  function resolveKartToKartCollisions(myRacer) {
    const arr = Array.from(racers.values());
    const minDist = 11.8; // 컴팩트 카트(0.64x)에 맞춘 정밀 충돌 반경
    for (let i = 0; i < arr.length; i++) {
      for (let j = i + 1; j < arr.length; j++) {
        const a = arr[i];
        const b = arr[j];
        const dx = a.x - b.x;
        const dz = a.z - b.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.01 && dist < minDist) {
          const push = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const nz = dz / dist;
          if (a === myRacer || a.isBot) { a.x += nx * push; a.z += nz * push; a.speed *= 0.96; }
          if (b === myRacer || b.isBot) { b.x -= nx * push; b.z -= nz * push; b.speed *= 0.96; }
        }
      }
    }
  }

  function drawMinimap() {
    const ctx = minimapCtx;
    const W = minimapCanvas.width;
    const H = minimapCanvas.height;
    ctx.clearRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(0, 0, W, H);

    const pad = 11;
    const spanX = Math.max(1, maxTX - minTX);
    const spanZ = Math.max(1, maxTZ - minTZ);
    const scale = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanZ);
    const ox = (W - spanX * scale) * 0.5;
    const oz = (H - spanZ * scale) * 0.5;

    const toMX = x => ox + (x - minTX) * scale;
    const toMZ = z => oz + (z - minTZ) * scale;

    ctx.beginPath();
    trackSamples.forEach((s, idx) => {
      const mx = toMX(s.x);
      const mz = toMZ(s.z);
      if (idx === 0) ctx.moveTo(mx, mz);
      else ctx.lineTo(mx, mz);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.75)';
    ctx.lineWidth = 5.5;
    ctx.stroke();

    const s0 = trackSamples[0];
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(toMX(s0.x) - 3, toMZ(s0.z) - 3, 6, 6);

    const myNick = getNickname();
    racers.forEach(r => {
      const mx = toMX(r.x);
      const mz = toMZ(r.z);
      ctx.beginPath();
      ctx.arc(mx, mz, r.nick === myNick ? 4.8 : 3.4, 0, Math.PI * 2);
      ctx.fillStyle = r.nick === myNick ? '#fde047' : (r.isBot ? '#38bdf8' : '#fb7185');
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    });
  }

  // =========================================================
  // 12. 매 프레임 60fps 메인 레이스 틱
  // =========================================================
  function tick(dt, timeSec) {
    if (activeView !== 'playing' || !roomData?.game) return;
    const safeDt = Math.min(dt, 0.05);
    const g = roomData.game;
    const nowSrv = getServerNow();
    const nowPerf = performance.now();
    const nick = getNickname();
    const isHost = roomData.meta?.host === nick;
    const isItem = roomData.meta?.mode === 'item';
    const myRacer = racers.get(nick);

    if (toastEl.style.display !== 'none' && toastHideAt > 0 && nowPerf > toastHideAt) {
      toastEl.style.display = 'none';
    }

    // 1) F1 5연속 레드라이트 스타트 연출
    const untilStart = (g.startAt - nowSrv) / 1000;
    const raceStarted = untilStart <= 0;

    if (!raceStarted) {
      lightsOverlay.style.display = 'flex';
      const litCount = Math.max(0, Math.min(5, Math.floor((3.6 - untilStart) / 0.62) + 1));
      if (litCount !== lastCountdownLights) {
        lastCountdownLights = litCount;
        if (litCount > 0) SFX.lightBeep();
      }
      lightDots.forEach((el, idx) => el && el.classList.toggle('lit', idx < litCount));
      lightsTextEl.textContent = litCount >= 5 ? 'READY...' : 'ENGINE START';
      timerPill.textContent = '⏱ 00:00.0';
    } else {
      if (goPlayedForStart !== g.startAt) {
        goPlayedForStart = g.startAt;
        SFX.goBeep();
        lightDots.forEach(el => el && el.classList.remove('lit'));
        lightsTextEl.textContent = 'LIGHTS OUT! GO!';
        setTimeout(() => {
          if (goPlayedForStart === g.startAt) lightsOverlay.style.display = 'none';
        }, 700);
      }
      const elapsedSec = Math.max(0, (nowSrv - g.startAt) / 1000);
      const mins = Math.floor(elapsedSec / 60);
      const secs = (elapsedSec % 60).toFixed(1).padStart(4, '0');
      timerPill.textContent = `⏱ ${String(mins).padStart(2, '0')}:${secs}`;
    }

    // 1.5) 1등 골인 후 10초 리타이어 카운트다운 배너 표시
    if (g.firstFinishedAt > 0) {
      const remMs = Math.max(0, RETIRE_COUNTDOWN_MS - (nowSrv - g.firstFinishedAt));
      const remSecInt = Math.ceil(remMs / 1000);
      retireBannerEl.style.display = 'block';
      retireBannerEl.classList.toggle('urgent', remSecInt <= 5);

      if (myRacer && myRacer.finishedAt > 0) {
        retireBannerEl.textContent = `🏁 완주 완료! 경기 종료까지 ${remSecInt}초`;
      } else {
        const who = g.firstFinisher ? `${g.firstFinisher} ` : '';
        retireBannerEl.textContent = `⏰ ${who}1등 골인! 리타이어까지 ${remSecInt}초`;
      }

      if (remSecInt !== lastRetireSecBeep && remSecInt > 0 && remSecInt <= 10) {
        lastRetireSecBeep = remSecInt;
        if (!myRacer || myRacer.finishedAt <= 0) {
          SFX.retireTick(remSecInt <= 5);
        }
      }
    } else {
      retireBannerEl.style.display = 'none';
    }

    // 2) 아이템 룰렛 종료 처리
    if (isItem && itemRouletteEndAt > 0) {
      if (nowPerf >= itemRouletteEndAt) {
        itemRouletteEndAt = 0;
        if (myRacer) {
          myRacer.heldItem = itemRoulettePending;
          updateItemButtonUI(myRacer.heldItem, false);
        }
        itemRoulettePending = '';
      } else {
        updateItemButtonUI('', true);
      }
    }

    // 3) 레이서 물리 & AI 업데이트
    let myProj = null;
    racers.forEach(r => {
      if (r.turboTimer > 0) r.turboTimer = Math.max(0, r.turboTimer - safeDt);
      if (r.padBoostTimer > 0) r.padBoostTimer = Math.max(0, r.padBoostTimer - safeDt);
      if (r.shieldTimer > 0) r.shieldTimer = Math.max(0, r.shieldTimer - safeDt);
      if (r.magnetTimer > 0) r.magnetTimer = Math.max(0, r.magnetTimer - safeDt);
      if (r.spinTimer > 0) {
        r.spinTimer = Math.max(0, r.spinTimer - safeDt);
        r.spinVisualAngle += safeDt * 16;
      } else {
        r.spinVisualAngle = 0;
      }

      if (r === myRacer) {
        if (raceStarted) {
          const curProj = projectToTrack(r.x, r.z, r.sampleIdx);
          const inp = r.finishedAt > 0 ? computeBotInput(r, null, safeDt) : raceInput;
          stepKartPhysics(r, r.kartData, inp, safeDt, { surface: curProj.surface, slope: curProj.slope });
          myProj = updateRacerTrackLogic(r, safeDt, nowSrv, true);
        } else {
          myProj = projectToTrack(r.x, r.z, r.sampleIdx);
          r.y = myProj.y;
        }
      } else if (r.isBot && isHost) {
        if (raceStarted) {
          const curProj = projectToTrack(r.x, r.z, r.sampleIdx);
          const botInp = computeBotInput(r, myRacer, safeDt);
          stepKartPhysics(r, r.kartData, botInp, safeDt, { surface: curProj.surface, slope: curProj.slope });
          updateRacerTrackLogic(r, safeDt, nowSrv, true);

          if (isItem && r.heldItem && r.finishedAt === 0) {
            r.botItemDelay -= safeDt;
            if (r.botItemDelay <= 0) {
              useItemForRacer(r);
              r.botItemDelay = 2.2 + Math.random() * 2.2;
            }
          }
        }
      } else {
        const k = 1 - Math.exp(-12 * safeDt);
        r.x += (r.targetX - r.x) * k;
        r.y += (r.targetY - r.y) * k;
        r.z += (r.targetZ - r.z) * k;
        let dAng = r.targetAngle - r.angle;
        while (dAng > Math.PI) dAng -= Math.PI * 2;
        while (dAng < -Math.PI) dAng += Math.PI * 2;
        r.angle += dAng * k;
      }
    });

    if (raceStarted) {
      resolveKartToKartCollisions(myRacer);
    }

    // 4) 아이템 박스 / 바나나 / 미사일 처리
    if (isItem) {
      itemBoxes.forEach(box => {
        if (box.respawnAt > 0 && nowPerf >= box.respawnAt) {
          box.respawnAt = 0;
          box.mesh.visible = true;
        }
        if (!box.mesh.visible) return;
        box.mesh.rotation.y += safeDt * 2.4;
        box.mesh.position.y = box.y + Math.sin(timeSec * 3.5 + box.x) * 0.9;

        racers.forEach(r => {
          if (r !== myRacer && !(r.isBot && isHost)) return;
          if (!box.mesh.visible || r.finishedAt > 0) return;
          if (Math.hypot(r.x - box.x, r.z - box.z) < 11.5) {
            box.mesh.visible = false;
            box.respawnAt = nowPerf + 4000;
            if (!r.heldItem) {
              const ranked = getSortedRankList();
              const rankNum = ranked.findIndex(x => x.nick === r.nick) + 1;
              const picked = pickWeightedItem(rankNum, ranked.length);
              if (r === myRacer && itemRouletteEndAt === 0) {
                SFX.itemPick();
                itemRoulettePending = picked;
                itemRouletteEndAt = nowPerf + 650;
              } else if (r.isBot) {
                r.heldItem = picked;
                r.botItemDelay = 1.5 + Math.random() * 2.0;
              }
            }
          }
        });
      });

      for (const [bid, b] of activeBananas.entries()) {
        b.mesh.rotation.y += safeDt * 2;
        if (myRacer && myRacer.finishedAt === 0 && (nowSrv - b.createdAt > 700 || b.owner !== nick)) {
          if (Math.hypot(myRacer.x - b.x, myRacer.z - b.z) < 9.5) {
            applyHitToRacer(myRacer, b.owner === nick ? '' : b.owner, '바나나');
            raceScene.remove(b.mesh);
            activeBananas.delete(bid);
            if (currentRoomId) remove(ref(db, `game2/raceRooms/${currentRoomId}/raceBananas/${bid}`)).catch(() => {});
            continue;
          }
        }
        if (isHost) {
          for (const r of racers.values()) {
            if (!r.isBot || r.finishedAt > 0) continue;
            if (nowSrv - b.createdAt <= 700 && b.owner === r.nick) continue;
            if (Math.hypot(r.x - b.x, r.z - b.z) < 9.5) {
              applyHitToRacer(r, b.owner, '바나나');
              raceScene.remove(b.mesh);
              activeBananas.delete(bid);
              if (currentRoomId) remove(ref(db, `game2/raceRooms/${currentRoomId}/raceBananas/${bid}`)).catch(() => {});
              break;
            }
          }
        }
      }

      for (let i = activeMissiles.length - 1; i >= 0; i--) {
        const m = activeMissiles[i];
        m.life -= safeDt;
        const target = racers.get(m.targetNick);
        if (!target || m.life <= 0) {
          raceScene.remove(m.mesh);
          activeMissiles.splice(i, 1);
          continue;
        }
        const dx = target.x - m.x;
        const dy = (target.y + 4.5) - m.y;
        const dz = target.z - m.z;
        const dist = Math.hypot(dx, dz) || 1;
        const speed = 230 * safeDt;
        m.x += (dx / dist) * speed;
        m.y += dy * Math.min(1, safeDt * 8);
        m.z += (dz / dist) * speed;
        m.angle = Math.atan2(dx, dz);
        m.mesh.position.set(m.x, m.y, m.z);
        m.mesh.rotation.y = m.angle;

        if (dist < 11.5) {
          if (target.isBot || target === myRacer) {
            applyHitToRacer(target, m.owner, '유도 미사일');
          } else if (currentRoomId) {
            push(ref(db, `game2/raceRooms/${currentRoomId}/raceHits`), {
              target: target.nick,
              from: m.owner,
              kind: '유도 미사일',
              ts: nowSrv
            }).catch(() => {});
          }
          spawnRaceParticle(m.x, m.y + 2, m.z, '#ef4444', 2.2);
          raceScene.remove(m.mesh);
          activeMissiles.splice(i, 1);
        }
      }
    }

    // 5) 3D 카트 트랜스폼 + 배기/부스트 파티클 + 자석 빔
    particleTimer += safeDt;
    const emitPuff = particleTimer >= 0.065;
    if (emitPuff) particleTimer = 0;

    racers.forEach(r => {
      r.mesh.position.set(r.x, r.y, r.z);
      r.mesh.rotation.y = r.angle + r.spinVisualAngle;
      r.mesh.rotation.z = r.bodyRoll;
      r.mesh.rotation.x = r.bodyPitch + r.slopePitch;
      r.shieldBubble.visible = r.shieldTimer > 0;
      if (r.shieldBubble.visible) r.shieldBubble.rotation.y += safeDt * 3;

      if (r.mesh.userData?.frontWheels) {
        r.mesh.userData.frontWheels.forEach(w => { w.rotation.y = r.steer * 0.45; });
      }
      if (r.mesh.userData?.steerWheel) {
        r.mesh.userData.steerWheel.rotation.z = r.steer * 0.6;
      }
      if (r.rider?.userData?.head) {
        r.rider.userData.head.rotation.y = r.steer * 0.34;
      }

      const boostOn = r.turboTimer > 0 || r.padBoostTimer > 0;
      if (emitPuff && (boostOn || r.scrubIntensity > 0.36 || r.slipstream > 0.45)) {
        const px = r.x - Math.sin(r.angle) * 9.5 + (Math.random() - 0.5) * 1.8;
        const pz = r.z - Math.cos(r.angle) * 9.5 + (Math.random() - 0.5) * 1.8;
        const pCol = r.turboTimer > 0 ? '#f97316' : (r.padBoostTimer > 0 ? '#22d3ee' : (r.slipstream > 0.45 ? '#38bdf8' : '#cbd5e1'));
        spawnRaceParticle(px, r.y + 3.0, pz, pCol, boostOn ? 1.35 : 0.9);
      }
    });

    if (myRacer && myRacer.magnetTimer > 0 && myRacer.magnetTarget && racers.has(myRacer.magnetTarget)) {
      const tgt = racers.get(myRacer.magnetTarget);
      const posAttr = magnetBeam.geometry.attributes.position;
      posAttr.setXYZ(0, myRacer.x, myRacer.y + 6, myRacer.z);
      posAttr.setXYZ(1, tgt.x, tgt.y + 6, tgt.z);
      posAttr.needsUpdate = true;
      magnetBeam.visible = true;
    } else {
      magnetBeam.visible = false;
    }

    for (let i = raceParticles.length - 1; i >= 0; i--) {
      const p = raceParticles[i];
      p.life -= safeDt * 1.8;
      p.mesh.position.y += safeDt * 5;
      p.mesh.scale.addScalar(safeDt * 1.2);
      p.mesh.material.opacity = Math.max(0, p.life * 0.7);
      if (p.life <= 0) {
        raceScene.remove(p.mesh);
        p.mesh.material.dispose();
        raceParticles.splice(i, 1);
      }
    }

    // 6) Firebase 위치 동기화 (솔로 봇전일 때는 불필요한 쓰기 최소화, 멀티플레이어 있을 때만 실시간 65ms 동기화)
    const humanCount = Object.keys(roomData.players || {}).length;
    if (currentRoomId && myRacer && (humanCount > 1 || myRacer.finishedAt > 0) && nowPerf - lastStateSentAt >= 70) {
      lastStateSentAt = nowPerf;
      set(ref(db, `game2/raceRooms/${currentRoomId}/raceState/${nick}`), {
        x: Number(myRacer.x.toFixed(1)),
        y: Number(myRacer.y.toFixed(1)),
        z: Number(myRacer.z.toFixed(1)),
        angle: Number(myRacer.angle.toFixed(3)),
        speed: Number(myRacer.speed.toFixed(2)),
        steer: Number(myRacer.steer.toFixed(2)),
        lap: myRacer.lap,
        progress: Number(myRacer.progress.toFixed(4)),
        finishedAt: myRacer.finishedAt || 0,
        shield: myRacer.shieldTimer > 0,
        turbo: myRacer.turboTimer > 0 || myRacer.padBoostTimer > 0,
        spin: myRacer.spinTimer > 0
      }).catch(() => {});
    }
    if (currentRoomId && isHost && humanCount > 1 && nowPerf - lastBotSentAt >= 95) {
      lastBotSentAt = nowPerf;
      const botPatch = {};
      racers.forEach(r => {
        if (!r.isBot) return;
        botPatch[`raceState/${r.nick}`] = {
          x: Number(r.x.toFixed(1)),
          y: Number(r.y.toFixed(1)),
          z: Number(r.z.toFixed(1)),
          angle: Number(r.angle.toFixed(3)),
          speed: Number(r.speed.toFixed(2)),
          steer: Number(r.steer.toFixed(2)),
          lap: r.lap,
          progress: Number(r.progress.toFixed(4)),
          finishedAt: r.finishedAt || 0,
          shield: r.shieldTimer > 0,
          turbo: r.turboTimer > 0 || r.padBoostTimer > 0,
          spin: r.spinTimer > 0
        };
      });
      if (Object.keys(botPatch).length > 0) {
        update(roomRef, botPatch).catch(() => {});
      }
    }

    // 7) 내 HUD + 무진동 앵커 레이싱 카메라
    if (myRacer) {
      const ranked = getSortedRankList();
      const myRank = ranked.findIndex(r => r.nick === nick) + 1;
      const shownLap = Math.min(TOTAL_LAPS, myRacer.lap + 1);
      lapPill.textContent = `🏁 LAP ${shownLap}/${TOTAL_LAPS}`;
      rankPill.textContent = `${myRank === 1 ? '🥇' : (myRank === 2 ? '🥈' : (myRank === 3 ? '🥉' : '🏎️'))} ${myRank}/${ranked.length}위`;

      const kmh = Math.round(Math.abs(myRacer.speed) * 55);
      const maxKmh = Math.round(myRacer.kartData.maxSpeed * 55);
      speedNumEl.textContent = String(kmh).padStart(3, '0');
      speedBarEl.style.width = `${Math.min(100, (kmh / Math.max(1, maxKmh)) * 100)}%`;

      const anyBoost = myRacer.turboTimer > 0 || myRacer.padBoostTimer > 0;
      const showSlip = myRacer.slipstream > 0.25 && myRacer.finishedAt === 0;
      slipBadgeEl.style.display = showSlip ? 'block' : 'none';
      slipVignette.style.opacity = anyBoost
        ? '0.78'
        : (showSlip ? String((myRacer.slipstream * 0.6).toFixed(2)) : '0');

      if (myProj && raceStarted && myRacer.finishedAt === 0 && myRacer.speed > 0.35) {
        const dot = Math.sin(myRacer.angle) * myProj.s.tx + Math.cos(myRacer.angle) * myProj.s.tz;
        wrongWayEl.style.display = dot < -0.35 ? 'block' : 'none';
      } else {
        wrongWayEl.style.display = 'none';
      }

      const speedNorm = Math.min(1.2, Math.abs(myRacer.speed) / Math.max(0.5, myRacer.kartData.maxSpeed));
      updateEngineAudio(speedNorm, anyBoost, myRacer.slipstream, raceStarted && myRacer.finishedAt === 0);

      // FOV 부드러운 변화 (임계값 이상 변할 때만 projectionMatrix 갱신 -> 떨림 방지)
      const baseFov = computeRaceFov(raceCamera.aspect, 54);
      const targetFov = baseFov + speedNorm * 4.5 + (anyBoost ? 6.5 : 0) + myRacer.slipstream * 3.5;
      const nextFov = raceCamera.fov + (targetFov - raceCamera.fov) * (1 - Math.exp(-5 * safeDt));
      if (Math.abs(nextFov - raceCamera.fov) > 0.06) {
        raceCamera.fov = nextFov;
        raceCamera.updateProjectionMatrix();
      }

      // ★ 무진동 앵커 카메라: 카트 위치 (x, y, z)에 직접 결합하고 yaw/dist/height만 지수 감쇠!
      let dYaw = myRacer.angle - camYaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      camYaw += dYaw * (1 - Math.exp(-7.5 * safeDt));

      const targetDist = 36 + speedNorm * 5.0 + (anyBoost ? 3.5 : 0);
      camDist += (targetDist - camDist) * (1 - Math.exp(-4.5 * safeDt));

      const targetHeight = 22.5 + (anyBoost ? -1.2 : 0);
      camHeight += (targetHeight - camHeight) * (1 - Math.exp(-4.5 * safeDt));

      raceCamera.position.set(
        myRacer.x - Math.sin(camYaw) * camDist,
        myRacer.y + camHeight,
        myRacer.z - Math.cos(camYaw) * camDist
      );
      raceCamera.lookAt(
        myRacer.x + Math.sin(camYaw) * 20,
        myRacer.y + 5.5,
        myRacer.z + Math.cos(camYaw) * 20
      );
    }

    drawMinimap();
    renderer.render(raceScene, raceCamera);
  }

  // =========================================================
  // 13. 최종 결과 & 코인 보상 정산 (리타이어 명확 표시)
  // =========================================================
  function formatRaceTime(ms, retired) {
    if (retired || !ms || ms <= 0) return '<span class="res-retire-badge">RETIRE</span>';
    const sec = ms / 1000;
    const m = Math.floor(sec / 60);
    const s = (sec % 60).toFixed(2).padStart(5, '0');
    return `${String(m).padStart(2, '0')}:${s}`;
  }

  async function renderResultScreen() {
    const nick = getNickname();
    const meta = roomData.meta || {};
    const results = roomData.game?.results || [];
    const isItem = meta.mode === 'item';

    resultTitleEl.textContent = isItem ? '🎁 선셋 코스트 아이템전 결과' : '🏎️ 선셋 코스트 스피드전 결과';
    resultListEl.innerHTML = '';

    results.forEach(row => {
      const div = document.createElement('div');
      div.className = 'res-row' + (row.nick === nick ? ' is-me' : '');
      const medal = row.retired ? '💀' : (row.rank === 1 ? '🥇' : (row.rank === 2 ? '🥈' : (row.rank === 3 ? '🥉' : `${row.rank}위`)));
      const kart = getKartById(row.kartId);
      const botTag = row.isBot ? '<span class="res-bot-tag">AI</span>' : '';
      div.innerHTML = `
        <span class="res-rank">${medal}</span>
        <div class="res-avatar">${renderAvatarSVG(row.avatar, row.rank === 1 && !row.retired ? 'happy' : (row.retired ? 'sad' : 'idle'))}</div>
        <span class="res-nick">${botTag}${escapeHtml(row.nick)}<small class="res-kart-sub">${escapeHtml(kart.name)}</small></span>
        <span class="res-score">${formatRaceTime(row.finishMs, row.retired)}</span>
      `;
      resultListEl.appendChild(div);
    });

    const myEntry = results.find(r => r.nick === nick);
    const myRank = myEntry ? myEntry.rank : results.length;
    const myRetired = !!myEntry?.retired;
    const baseCoins = myRetired ? 30 : (myRank === 1 ? 250 : (myRank === 2 ? 160 : (myRank === 3 ? 100 : 60)));
    const humanCount = Object.keys(roomData.players || {}).length;
    const multiBonus = humanCount >= 2 && !myRetired ? 50 : 0;
    const earnedCoins = baseCoins + multiBonus;

    resultCoinEl.textContent = `+${earnedCoins.toLocaleString()} 코인 획득!`;

    const matchKey = `${currentRoomId}_${meta.matchId}`;
    if (rewardedMatchKey !== matchKey) {
      rewardedMatchKey = matchKey;
      const profile = getProfile();
      const nextMoney = (profile.money || 0) + earnedCoins;
      const nextWins = (profile.winCount || 0) + (myRank === 1 && !myRetired ? 1 : 0);
      await updateUserProfile(nick, { money: nextMoney, winCount: nextWins }).catch(() => {});
      onProfileUpdated({ ...profile, money: nextMoney, winCount: nextWins });
    }

    const btnAgain = document.getElementById('btn-race-result-again');
    btnAgain.style.display = meta.host === nick ? 'block' : 'none';
  }

  // =========================================================
  // 14. 브라우저/대기방/결과 버튼 바인딩
  // =========================================================
  document.getElementById('btn-race-back-lobby').addEventListener('click', () => {
    cleanupRoomLocally();
    showRaceView('none');
    onExitToLobby();
  });
  document.getElementById('btn-race-create-room').addEventListener('click', createRoom);
  document.getElementById('btn-race-wait-leave').addEventListener('click', () => leaveRoom(false));
  btnStageLeave.addEventListener('click', () => leaveRoom(false));
  document.getElementById('btn-race-result-lobby').addEventListener('click', () => leaveRoom(true));

  document.getElementById('btn-race-result-again').addEventListener('click', async () => {
    if (!roomData || roomData.meta.host !== getNickname()) return;
    await update(roomRef, {
      'meta/status': 'waiting',
      game: null,
      raceState: null,
      raceBananas: null,
      raceHits: null
    });
  });

  btnWaitStart.addEventListener('click', startRaceMatch);
  btnWaitReady.addEventListener('click', async () => {
    const nick = getNickname();
    if (!roomData || !currentRoomId) return;
    const cur = !!roomData.players?.[nick]?.ready;
    await update(ref(db, `game2/raceRooms/${currentRoomId}/players/${nick}`), { ready: !cur });
  });

  btnSfx.addEventListener('click', () => {
    sfxOn = !sfxOn;
    btnSfx.textContent = sfxOn ? '🔊 소리' : '🔇 음소거';
    btnSfx.classList.toggle('active', sfxOn);
    if (!sfxOn) stopEngineAudio();
  });

  function handleResize(w, h) {
    if (!w || !h) return;
    const aspect = Math.max(0.35, w / h);
    raceCamera.aspect = aspect;
    raceCamera.fov = computeRaceFov(aspect, 54);
    raceCamera.updateProjectionMatrix();
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
  }

  return {
    openBrowser,
    leaveRoom,
    tick,
    handleResize
  };
}
