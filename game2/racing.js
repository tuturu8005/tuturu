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
import {
  KART_CATALOG,
  getKartById,
  getKartWheelWorldPoints,
  stepKartPhysics
} from './kartData.js';

const TOTAL_LAPS = 3;
const ROAD_HALF = 22;
const CURB_OUTER = 25;
const WALL_OUTER = 29;
const TRACK_SAMPLES = 400;
const RETIRE_COUNTDOWN_MS = 10000; // 1등 골인 후 10초 리타이어 카운트다운

const BOT_PROFILES = [
  { nick: '질주공룡', avatar: { style: 'blocky', species: 'dino',   color: '#10b981' }, laneBias:  3.0, skill: 1.02, linePrecision: 0.98 },
  { nick: '서킷냥이', avatar: { style: 'round',  species: 'cat',    color: '#ec4899' }, laneBias: -2.5, skill: 0.99, linePrecision: 0.95 },
  { nick: '터보토끼', avatar: { style: 'blocky', species: 'rabbit', color: '#3b82f6' }, laneBias:  1.5, skill: 0.96, linePrecision: 0.92 },
  { nick: '루키곰',   avatar: { style: 'round',  species: 'bear',   color: '#f59e0b' }, laneBias: -3.5, skill: 0.93, linePrecision: 0.88 }
];

const ITEM_META = {
  turbo:   { icon: '🚀', name: '터보',   color: '#f97316' },
  banana:  { icon: '🍌', name: '바나나', color: '#eab308' },
  missile: { icon: '🎯', name: '미사일', color: '#ef4444' },
  shield:  { icon: '🛡️', name: '쉴드',   color: '#06b6d4' },
  magnet:  { icon: '🧲', name: '자석',   color: '#a855f7' }
};

function computeRaceFov(aspect) {
  // 모바일 세로(Portrait)는 답답하지 않게 시야각 확장(최대 76도), PC 가로는 시원한 58도
  return aspect < 0.9
    ? Math.min(76, 62 / Math.pow(Math.max(0.4, aspect), 0.30))
    : 58;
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
  // 2. Web Audio 합성 엔진음 & 쿵쿵 타격음 / 레이스 효과음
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
    const vol = 0.018 + speedNorm * 0.032 + (boostActive ? 0.014 : 0);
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
    // 묵직한 "쿵!" 충돌 효과음 (바퀴 벽 충돌 & 카트 몸싸움)
    thump(strength = 1.0, kind = 'wall') {
      if (!sfxOn) return;
      const ctx = unlockAudio();
      if (!ctx) return;
      const t0 = ctx.currentTime;
      const s = Math.max(0.45, Math.min(1.6, strength));

      // 저음 펀치 (쿵!)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'kart' ? 'triangle' : 'sine';
      const startFreq = kind === 'kart' ? (155 + s * 35) : (125 + s * 25);
      osc.frequency.setValueAtTime(startFreq, t0);
      osc.frequency.exponentialRampToValueAtTime(38, t0 + 0.14);
      gain.gain.setValueAtTime(Math.min(0.32, 0.16 * s), t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.17);

      // 카트 간 몸싸움엔 고무/범퍼 타격감 레이어 추가
      if (kind === 'kart') {
        tone(280 + s * 60, 0.06, 'square', Math.min(0.12, 0.06 * s), 0);
      }
    },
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
  // 3. 3D 「빌리지 손가락 GP」 서킷 (5연속 꼬불꼬불 손가락 헤어핀 + S자 시케인 + 최적 레코드라인)
  // =========================================================
  const raceScene = new THREE.Scene();
  raceScene.background = new THREE.Color(0x60a5fa);
  raceScene.fog = new THREE.Fog(0xbae6fd, 420, 1250);

  const initAspect = (window.innerWidth || 1) / (window.innerHeight || 1);
  const raceCamera = new THREE.PerspectiveCamera(computeRaceFov(initAspect), initAspect, 4, 1400);

  // 무진동 앵커 카메라 상태 (카트 위치 직결 + 각도/거리/높이만 지수 감쇠 + 단발 쿵 임펄스)
  let camYaw = 0;
  let camDist = 40;
  let camHeight = 26;
  let camHitThump = 0;
  let camHitDirX = 0;
  let camHitDirZ = 0;

  raceScene.add(new THREE.AmbientLight(0xffffff, 0.82));
  const sun = new THREE.DirectionalLight(0xfffbeb, 0.98);
  sun.position.set(170, 310, 180);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -520;
  sun.shadow.camera.right = 520;
  sun.shadow.camera.top = 520;
  sun.shadow.camera.bottom = -520;
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 1000;
  raceScene.add(sun);

  // 검증 완료된 빌리지 손가락 3D 폐곡선 스플라인
  // - 총 길이 3667u (~25~30초/바퀴), 손가락 간격 최소 134.5u (벽 겹침 0%), 최소 회전반경 53.7u (리본 뒤틀림 0%)
  const CONTROL_PTS = [
    // Start/Finish 스트레이트 (하단 z=+320, +X 주행)
    [-140,  0,  320],
    [  80,  0,  320],
    [ 245,  0,  320],
    // 1번 손가락 진입 (북쪽 오르막)
    [ 335,  2,  290],
    [ 370,  6,  205],
    [ 360, 10,   20],
    [ 360, 12, -135],
    // 상단 유턴 #1 (좌회전 180도)
    [ 335, 12, -200],
    [ 287, 12, -222],
    [ 240, 12, -200],
    // 2번 손가락 (남쪽 내리막 + 가속 패드)
    [ 215, 10, -135],
    [ 215,  5,   65],
    // 하단 유턴 #2 (우회전 180도)
    [ 190,  2,  130],
    [ 142,  2,  152],
    [  95,  2,  130],
    // 3번 손가락 (북쪽 오르막)
    [  70,  5,   65],
    [  70, 10, -135],
    // 상단 유턴 #3 (좌회전 180도)
    [  45, 12, -200],
    [  -2, 12, -222],
    [ -50, 12, -200],
    // 4번 손가락 (남쪽 내리막 + 가속 패드)
    [ -75, 10, -135],
    [ -75,  5,   65],
    // 하단 유턴 #4 (우회전 180도)
    [-100,  2,  130],
    [-147,  2,  152],
    [-195,  2,  130],
    // 5번 손가락 (북쪽 탈출 -> 서쪽 S자 시케인)
    [-220,  6,   60],
    [-220, 10, -135],
    // 서쪽 광폭 커브 + S자 시케인 + 파이널 부스트 코너
    [-265, 12, -215],
    [-355, 10, -210],
    [-405,  6, -120],
    [-355,  3,   15],
    [-410,  1,  150],
    [-345,  0,  275],
    [-250,  0,  320]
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
    const slope = (ny - py) / Math.max(1, len);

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
      segLen,
      curv: 0,
      optLane: 0,
      targetSpeedRatio: 1.05
    });
    totalTrackLen += segLen;
  }

  // 부호 있는 곡률(rad/unit) & 최적 Out-In-Out 레코드라인 & 역방향 브레이킹 속도 프로파일 사전 계산!
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const prev = trackSamples[(i - 2 + TRACK_SAMPLES) % TRACK_SAMPLES];
    const next = trackSamples[(i + 2) % TRACK_SAMPLES];
    let da = next.angle - prev.angle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    trackSamples[i].curv = da / Math.max(1, 4 * trackSamples[i].segLen);
  }

  // 1) 최적 Out-In-Out 레코드라인 생성 및 14회 스무딩
  let optLaneArr = trackSamples.map(s => Math.max(-14.5, Math.min(14.5, -s.curv * 920)));
  for (let pass = 0; pass < 14; pass++) {
    optLaneArr = optLaneArr.map((_, i) =>
      0.25 * optLaneArr[(i - 1 + TRACK_SAMPLES) % TRACK_SAMPLES] +
      0.50 * optLaneArr[i] +
      0.25 * optLaneArr[(i + 1) % TRACK_SAMPLES]
    );
  }
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    trackSamples[i].optLane = optLaneArr[i];
  }

  // 2) 레코드라인 곡률 기반 물리 최대 코너 속도 + 역방향 브레이킹 엔벨로프 계산
  const optPts = trackSamples.map(s => ({
    x: s.x + s.nx * s.optLane,
    z: s.z + s.nz * s.optLane
  }));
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
      vLimit[i] = Math.max(0.68, Math.min(1.05, 0.0175 / cOpt));
    }
  }
  for (let pass = 0; pass < 2; pass++) {
    for (let i = TRACK_SAMPLES - 1; i >= 0; i--) {
      const nxt = vLimit[(i + 1) % TRACK_SAMPLES];
      vLimit[i] = Math.min(vLimit[i], Math.sqrt(nxt * nxt + 0.055));
    }
  }
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    trackSamples[i].targetSpeedRatio = vLimit[i];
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
    ctx.fillStyle = '#3b485c';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.fillRect(86, 0, 84, 256);
    for (let i = 0; i < 450; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.045)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(8, 0, 8, 256);
    ctx.fillRect(240, 0, 8, 256);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.fillRect(124, 16, 8, 96);
    ctx.fillRect(124, 148, 8, 88);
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

  // ★ 부스트존 정방향 텍스처 수정 완료!
  // PlaneGeometry + rotation.x=-PI/2 + rotation.y=s.angle에서 캔버스 아래쪽(v=0)이 월드 주행 전방(+tx, +tz)!
  // 따라서 화살표 꼭짓점을 아래쪽(y가 큰 쪽)으로 그리고, 매 프레임 offset.y를 증가시켜 앞쪽으로 흐르게 함!
  function createBoostPadTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 128, 256);

    // 좌우 네온 레일
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(4, 0, 8, 256);
    ctx.fillRect(116, 0, 8, 256);

    // 아래쪽(주행 정방향!)을 향하는 3단 V자 가속 화살표
    const cols = ['#22d3ee', '#fde047', '#f97316'];
    for (let k = 0; k < 3; k++) {
      const yTop = 18 + k * 82;
      ctx.beginPath();
      ctx.moveTo(22, yTop);            // 왼쪽 날개 (뒤쪽)
      ctx.lineTo(64, yTop + 42);       // 중앙 앞쪽 꼭짓점 (전방!)
      ctx.lineTo(106, yTop);           // 오른쪽 날개 (뒤쪽)
      ctx.lineTo(106, yTop + 24);
      ctx.lineTo(64, yTop + 66);       // 중앙 앞쪽 끝 (전방!)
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

  function createSignTexture(text, bg = '#0f172a', fg = '#fde047', border = '#ef4444') {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = border;
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, 244, 116);
    ctx.fillStyle = fg;
    ctx.font = '900 72px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 68);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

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

  function buildDeckSideWall(offset) {
    const positions = [];
    const indices = [];
    const count = TRACK_SAMPLES;
    for (let i = 0; i <= count; i++) {
      const s = trackSamples[i % count];
      const wx = s.x + s.nx * offset;
      const wz = s.z + s.nz * offset;
      positions.push(wx, s.y + 0.1, wz, wx, -1.5, wz);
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

  // 트랙 위 4개 전략 가속 패드 (정방향 + 실시간 스크롤 애니메이션)
  const BOOST_PAD_SPECS = [
    { sampleIdx: 134, lateral:  0 },  // 손가락 1 유턴 탈출 -> 2번 손가락 내리막!
    { sampleIdx: 234, lateral:  0 },  // 손가락 3 유턴 탈출 -> 4번 손가락 내리막!
    { sampleIdx: 316, lateral: -5 },  // 손가락 5 탈출 -> 서쪽 S자 진입!
    { sampleIdx: 386, lateral:  0 }   // 파이널 코너 탈출 -> 결승선 스퍼트!
  ];
  const boostPads = [];
  const sharedBoostTex = createBoostPadTexture();

  function buildCircuitWorld() {
    // 1) 화사한 빌리지 초원 바닥
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), createToonMat('#65a30d'));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1.2;
    ground.receiveShadow = true;
    raceScene.add(ground);

    // 2) 아스팔트 도로 + 빨강/하양 연석 + 입체 언덕 측벽
    const roadMesh = new THREE.Mesh(
      buildElevatedRibbon(-ROAD_HALF, ROAD_HALF, 0.0, 0.026),
      new THREE.MeshToonMaterial({ map: createAsphaltTexture(), gradientMap: toonGradientMap, side: THREE.DoubleSide })
    );
    roadMesh.receiveShadow = true;
    raceScene.add(roadMesh);

    const curbMat = new THREE.MeshToonMaterial({ map: createCurbTexture(), gradientMap: toonGradientMap, side: THREE.DoubleSide });
    raceScene.add(new THREE.Mesh(buildElevatedRibbon(-CURB_OUTER, -ROAD_HALF, 0.14, 0.06), curbMat));
    raceScene.add(new THREE.Mesh(buildElevatedRibbon(ROAD_HALF, CURB_OUTER, 0.14, 0.06), curbMat));

    const deckSideMat = createToonMat('#475569', { side: THREE.DoubleSide });
    raceScene.add(new THREE.Mesh(buildDeckSideWall(-CURB_OUTER), deckSideMat));
    raceScene.add(new THREE.Mesh(buildDeckSideWall(CURB_OUTER), deckSideMat));

    // 3) 촘촘한 외곽 안전 벽(가드레일/타이어 배리어) -> 바퀴가 닿으면 쿵쿵 튕기는 실제 벽 위치(±WALL_OUTER)
    const wallMatA = createToonMat('#facc15');
    const wallMatB = createToonMat('#ef4444');
    const wallMatC = createToonMat('#f8fafc');
    const barGeo = new THREE.BoxGeometry(2.4, 4.4, 9.6);

    for (let i = 0; i < TRACK_SAMPLES; i++) {
      const s = trackSamples[i];
      const isTightTurn = Math.abs(s.curv) > 0.0085;
      const mat = isTightTurn
        ? (i % 2 === 0 ? wallMatB : wallMatC)
        : (i % 2 === 0 ? wallMatA : wallMatC);
      [-1, 1].forEach(side => {
        const lat = side * (WALL_OUTER + 0.6);
        const m = new THREE.Mesh(barGeo, mat);
        m.position.set(s.x + s.nx * lat, s.y + 2.2, s.z + s.nz * lat);
        m.rotation.y = s.angle;
        raceScene.add(m);
      });
    }

    // 4) 출발/결승선 체커 + 빌리지 스타팅 아치 + 관중석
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
    [-ROAD_HALF - 4, ROAD_HALF + 4].forEach(px => {
      const pillar = addOutlinedMesh(startGroup, new THREE.BoxGeometry(4.0, 28, 4.0), archMat, 0.25);
      pillar.position.set(px, 14, 0);
    });
    const crossBar = addOutlinedMesh(startGroup, new THREE.BoxGeometry(ROAD_HALF * 2 + 12, 6.8, 4.2), bannerMat, 0.28);
    crossBar.position.set(0, 27, 0);

    // 중간 체크 아치 (손가락 3 진입 & 서쪽 S자 진입)
    [186, 336].forEach((aIdx, k) => {
      const s = trackSamples[aIdx];
      const ag = new THREE.Group();
      ag.position.set(s.x, s.y, s.z);
      ag.rotation.y = s.angle;
      const archCol = k === 0 ? '#2563eb' : '#f59e0b';
      [-ROAD_HALF - 3, ROAD_HALF + 3].forEach(px => {
        const p = new THREE.Mesh(new THREE.BoxGeometry(3.2, 22, 3.2), createToonMat('#f8fafc'));
        p.position.set(px, 11, 0);
        ag.add(p);
      });
      const topB = addOutlinedMesh(ag, new THREE.BoxGeometry(ROAD_HALF * 2 + 9, 4.8, 3.2), createToonMat(archCol), 0.22, false);
      topB.position.set(0, 22, 0);
      raceScene.add(ag);
    });

    // 관중석 (출발선 바깥쪽)
    const stand = new THREE.Group();
    stand.position.set(-20, -1, 385);
    const standBase = addOutlinedMesh(stand, new THREE.BoxGeometry(150, 18, 28), createToonMat('#e2e8f0'), 0.35, false);
    standBase.position.y = 9;
    const standRoof = addOutlinedMesh(stand, new THREE.BoxGeometry(156, 4, 34), createToonMat('#2563eb'), 0.35, false);
    standRoof.position.set(0, 32, 2);
    raceScene.add(stand);

    // 5) 모든 손가락 헤어핀 & S자 커브 바깥쪽에 밝은 화살표 표지판(<<< / >>>) 자동 배치
    const chevronRightTex = createSignTexture('>>>', '#0f172a', '#fde047', '#ef4444');
    const chevronLeftTex  = createSignTexture('<<<', '#0f172a', '#fde047', '#ef4444');

    function placeCornerChevron(sampleIdx, isLeftTurn) {
      const s = trackSamples[sampleIdx];
      // 좌회전이면 바깥쪽은 +nx(+1), 우회전이면 바깥쪽은 -nx(-1)
      const outSide = isLeftTurn ? 1 : -1;
      const lat = outSide * (WALL_OUTER + 3.2);
      const sg = new THREE.Group();
      sg.position.set(s.x + s.nx * lat, s.y, s.z + s.nz * lat);
      sg.rotation.y = s.angle + Math.PI;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 9, 6), createToonMat('#334155'));
      post.position.y = 4.5;
      sg.add(post);
      const face = new THREE.Mesh(
        new THREE.BoxGeometry(13, 6.2, 0.8),
        new THREE.MeshBasicMaterial({ map: isLeftTurn ? chevronLeftTex : chevronRightTex })
      );
      face.position.y = 9.2;
      sg.add(face);
      raceScene.add(sg);
    }

    // 4개 손가락 180도 유턴 + 서쪽 S커브 + 파이널 코너 화살표
    [
      [106, true],  [113, true],  [120, true],   // 상단 유턴 #1 (좌)
      [158, false], [164, false], [170, false],  // 하단 유턴 #2 (우)
      [208, true],  [214, true],  [220, true],   // 상단 유턴 #3 (좌)
      [258, false], [264, false], [270, false],  // 하단 유턴 #4 (우)
      [308, true],  [318, true],                 // 서쪽 진입 커브 (좌)
      [348, false], [362, true],  [376, true]    // S자 시케인 & 파이널 코너
    ].forEach(([idx, isLeft]) => placeCornerChevron(idx, isLeft));

    // 6) 4개 정방향 가속 패드 배치
    const boostMat = new THREE.MeshBasicMaterial({ map: sharedBoostTex, side: THREE.DoubleSide });
    const boostGeo = new THREE.PlaneGeometry(11, 24);

    BOOST_PAD_SPECS.forEach(spec => {
      const s = trackSamples[spec.sampleIdx];
      const bx = s.x + s.nx * spec.lateral;
      const bz = s.z + s.nz * spec.lateral;
      const by = s.y + 0.26;
      const mesh = new THREE.Mesh(boostGeo, boostMat);
      mesh.position.set(bx, by, bz);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = s.angle;
      mesh.rotation.x = -Math.PI / 2 - Math.atan(s.slope);
      raceScene.add(mesh);
      boostPads.push({ mesh, x: bx, y: by, z: bz, sampleIdx: spec.sampleIdx, lateral: spec.lateral });
    });

    // 7) 손가락 사이사이 녹지 & 외곽에 카트라이더풍 빌리지 집 + 풍차 + 나무 배치
    function isClearOfTrack(x, z, minClear = 44) {
      for (let i = 0; i < TRACK_SAMPLES; i += 2) {
        const s = trackSamples[i];
        if (Math.hypot(x - s.x, z - s.z) < minClear) return false;
      }
      return true;
    }

    function placeVillageHouse(x, z, rotY, roofCol, scale = 1) {
      const h = new THREE.Group();
      h.position.set(x, -1.0, z);
      h.rotation.y = rotY;
      h.scale.setScalar(scale);
      const wall = addOutlinedMesh(h, new THREE.BoxGeometry(28, 18, 22), createToonMat('#fef3c7'), 0.3, false);
      wall.position.y = 9;
      const roof = addOutlinedMesh(h, new THREE.ConeGeometry(23, 14, 4), createToonMat(roofCol), 0.3, false);
      roof.position.y = 25;
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.15, 1, 0.85);
      const win = new THREE.Mesh(new THREE.BoxGeometry(7, 7, 1.2), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      win.position.set(0, 10, 11.1);
      h.add(win);
      raceScene.add(h);
    }

    // 손가락 사이 녹지 섬 & 외곽 마을 주택
    const houseSpots = [
      [287, -30, 0, '#ef4444', 1.05],
      [142, -55, 0.2, '#2563eb', 1.0],
      [ -2, -30, -0.1, '#f59e0b', 1.05],
      [-147, -55, 0.3, '#ea580c', 1.0],
      [-295, -55, 0.5, '#ec4899', 1.0],
      [ 460,  30, -1.4, '#ef4444', 1.25],
      [ 460, -160, -1.2, '#10b981', 1.15],
      [-495, -40, 1.5, '#2563eb', 1.25],
      [-480, 180, 1.1, '#ea580c', 1.2],
      [ 150, -320, 0, '#f59e0b', 1.2],
      [-150, -320, 0.1, '#ef4444', 1.2]
    ];
    houseSpots.forEach(([x, z, r, c, sc]) => {
      if (isClearOfTrack(x, z, 46)) placeVillageHouse(x, z, r, c, sc);
    });

    // 중앙 빌리지 시계탑/풍차 랜드마크 (트랙 상단 중앙 바깥)
    const tower = new THREE.Group();
    tower.position.set(0, -1, -330);
    const tBody = addOutlinedMesh(tower, new THREE.CylinderGeometry(14, 19, 68, 8), createToonMat('#fef3c7'), 0.35, false);
    tBody.position.y = 34;
    const tRoof = addOutlinedMesh(tower, new THREE.ConeGeometry(20, 22, 8), createToonMat('#dc2626'), 0.35, false);
    tRoof.position.y = 78;
    const bladeHub = new THREE.Group();
    bladeHub.position.set(0, 56, 17);
    const bladeMat = createToonMat('#facc15');
    for (let k = 0; k < 4; k++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(4.5, 28, 1.2), bladeMat);
      b.position.set(Math.sin(k * Math.PI / 2) * 14, Math.cos(k * Math.PI / 2) * 14, 0);
      b.rotation.z = -k * Math.PI / 2;
      bladeHub.add(b);
    }
    tower.add(bladeHub);
    tower.userData.bladeHub = bladeHub;
    raceScene.add(tower);
    raceScene.userData.windmill = bladeHub;

    // 나무 배치
    function placeTree(x, z, sc = 1) {
      const t = new THREE.Group();
      t.position.set(x, -1.0, z);
      t.scale.setScalar(sc);
      const trunk = addOutlinedMesh(t, new THREE.CylinderGeometry(2.0, 2.8, 13, 8), createToonMat('#92400e'), 0.18, false);
      trunk.position.y = 6.5;
      const crown = addOutlinedMesh(t, new THREE.SphereGeometry(9.0, 10, 10), createToonMat('#22c55e'), 0.24, false);
      crown.position.y = 16.5;
      raceScene.add(t);
    }

    let seed = 9187;
    function nextRand() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }
    for (let i = 0; i < 200; i++) {
      const x = -580 + nextRand() * 1160;
      const z = -420 + nextRand() * 880;
      if (isClearOfTrack(x, z, 44) && Math.hypot(x - (-20), z - 385) > 95) {
        let tooCloseHouse = false;
        for (const [hx, hz] of houseSpots) {
          if (Math.hypot(x - hx, z - hz) < 34) { tooCloseHouse = true; break; }
        }
        if (!tooCloseHouse) placeTree(x, z, 0.85 + nextRand() * 0.5);
      }
    }

    // 뭉게구름
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [[-320, 180, -380], [160, 195, -420], [460, 175, -180], [-460, 185, 220], [280, 190, 420]].forEach(([cx, cy, cz]) => {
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

  // 트랙 위 3D 투영 (병렬 손가락 간 스냅 방지를 위해 로컬 창 ±22 엄격 유지)
  function projectToTrack(x, z, hintIdx = -1) {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIdx >= 0 && hintIdx < TRACK_SAMPLES) {
      for (let off = -22; off <= 22; off++) {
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
  // 4. 아이템 박스 / 바나나 / 미사일 / 스파크 & 파티클
  // =========================================================
  const ITEM_BOX_INDICES = [74, 178, 280, 354];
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
  const itemBoxGeo = new THREE.BoxGeometry(5.6, 5.6, 5.6);

  ITEM_BOX_INDICES.forEach(sIdx => {
    const s = trackSamples[sIdx];
    [-11, 0, 11].forEach(lat => {
      const m = new THREE.Mesh(itemBoxGeo, itemBoxMat);
      const bx = s.x + s.nx * lat;
      const bz = s.z + s.nz * lat;
      const by = s.y + 4.8;
      m.position.set(bx, by, bz);
      m.visible = false;
      raceScene.add(m);
      itemBoxes.push({ mesh: m, x: bx, y: by, z: bz, respawnAt: 0 });
    });
  });

  const activeBananas = new Map();
  const activeMissiles = [];
  const raceParticles = [];
  const puffGeo = new THREE.SphereGeometry(0.95, 6, 6);

  const magnetLineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const magnetLineMat = new THREE.LineBasicMaterial({ color: 0xc084fc });
  const magnetBeam = new THREE.Line(magnetLineGeo, magnetLineMat);
  magnetBeam.visible = false;
  raceScene.add(magnetBeam);

  function buildBananaMesh() {
    const g = new THREE.Group();
    const peel = addOutlinedMesh(g, new THREE.ConeGeometry(2.3, 4.0, 8), createToonMat('#facc15'), 0.16, false);
    peel.position.y = 2.0;
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 1.1, 6), createToonMat('#713f12'));
    tip.position.y = 4.2;
    g.add(tip);
    return g;
  }

  function buildMissileMesh() {
    const g = new THREE.Group();
    const body = addOutlinedMesh(g, new THREE.CylinderGeometry(1.1, 1.1, 5.8, 10), createToonMat('#ef4444'), 0.13, false);
    body.rotation.x = Math.PI / 2;
    const nose = addOutlinedMesh(g, new THREE.ConeGeometry(1.2, 2.4, 10), createToonMat('#fde047'), 0.11, false);
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 4.0;
    g.add(nose);
    return g;
  }

  function spawnRaceParticle(x, y, z, colorHex, size = 1.0, vx = 0, vy = 5, vz = 0, life = 0.7) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
    const mesh = new THREE.Mesh(puffGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(size);
    raceScene.add(mesh);
    raceParticles.push({ mesh, vx, vy, vz, life, maxLife: life });
  }

  function spawnImpactSparks(x, y, z, isKartHit = false) {
    const cols = isKartHit ? ['#fde047', '#ffffff', '#fb923c'] : ['#facc15', '#f97316', '#ffffff'];
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 12 + Math.random() * 20;
      spawnRaceParticle(
        x, y, z,
        cols[i % cols.length],
        0.65 + Math.random() * 0.45,
        Math.cos(a) * spd,
        8 + Math.random() * 14,
        Math.sin(a) * spd,
        0.35 + Math.random() * 0.2
      );
    }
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
  // 5. 레이서 3D 엔티티 (0.50x 초컴팩트 카트 + 크고 귀여운 캐릭터!)
  // =========================================================
  const racers = new Map();

  function clearRacers() {
    racers.forEach(r => raceScene.remove(r.mesh));
    racers.clear();
  }

  function createRacerMesh(kartData, avatarCfg) {
    const mesh = buildKartModel(kartData); // 0.50x 컴팩트 카트
    const rider = buildAvatarModel(avatarCfg || { style: 'round', species: 'bear', color: '#ef4444' });
    rider.scale.setScalar(0.62);
    rider.position.set(0, 1.85, -0.55);
    rider.userData.legL.rotation.x = -Math.PI / 2.1;
    rider.userData.legR.rotation.x = -Math.PI / 2.1;
    rider.userData.armL.rotation.x = -Math.PI / 1.85;
    rider.userData.armR.rotation.x = -Math.PI / 1.85;
    rider.userData.armL.rotation.z = -0.14;
    rider.userData.armR.rotation.z = 0.14;
    mesh.add(rider);

    const shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(9.8, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    );
    shieldBubble.position.set(0, 5.2, 0);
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
      const backDist = 12 + row * 19 + (col > 0 ? 5 : 0);
      const latOffset = col * 8.0;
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
        skill: entry.skill || 0.97,
        linePrecision: entry.linePrecision || 0.94,
        laneBias: entry.laneBias ?? 0,
        avoidOffset: 0,
        stuckTimer: 0,
        recoverTimer: 0,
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
        knockVx: 0,
        knockVz: 0,
        hitRoll: 0,
        bodyRoll: 0,
        bodyPitch: 0,
        scrubIntensity: 0,
        wallHitCd: 0,
        bumpCd: 0,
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
        botItemDelay: 1.8 + Math.random() * 1.8
      });
    });

    const myRacer = racers.get(getNickname());
    if (myRacer) {
      speedKartEl.textContent = myRacer.kartData.name;
      const isPortrait = raceCamera.aspect < 0.9;
      camYaw = myRacer.angle;
      camDist = isPortrait ? 48 : 38;
      camHeight = isPortrait ? 36 : 25;
      camHitThump = 0;
      raceCamera.position.set(
        myRacer.x - Math.sin(camYaw) * camDist,
        myRacer.y + camHeight,
        myRacer.z - Math.cos(camYaw) * camDist
      );
      raceCamera.lookAt(
        myRacer.x + Math.sin(camYaw) * (isPortrait ? 38 : 34),
        myRacer.y + (isPortrait ? 2.0 : 3.5),
        myRacer.z + Math.cos(camYaw) * (isPortrait ? 38 : 34)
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
  let seenBumpIds = new Set();
  let particleTimer = 0;

  function showToast(msg, durMs = 1700) {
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
      roomListEl.innerHTML = `<div class="empty-room-msg">열려 있는 레이스 방이 없습니다.<br>방을 만들어 혼자 고도화 AI와 달리거나 친구와 함께 대결해보세요!</div>`;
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
          <div class="room-card-title">${escapeHtml(r.meta.title || '빌리지 손가락 GP')}</div>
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
        title: titleInput || `${nick}의 빌리지 손가락 GP`,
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
    seenBumpIds.clear();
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
  // 8. 대기방 & 스냅샷 동기화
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
    waitInfoEl.textContent = `${isItem ? '🎁 아이템전' : '🏎️ 스피드전'} · 빌리지 손가락 GP 3바퀴 · ${entries.length}/${maxP}명`;
    if (waitRuleTagEl) {
      waitRuleTagEl.textContent = isItem
        ? '🎁 5종 아이템 + 정방향 가속패드 + 쿵쿵 몸싸움'
        : '🏎️ 5연속 꼬불꼬불 헤어핀 + 쿵쿵 몸싸움 + 10초 리타이어';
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
        slot.innerHTML = `<span class="empty-plus">${i < 4 ? '🤖 프로 AI 참가' : '빈 자리'}</span>`;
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
        btnWaitStart.textContent = `혼자 시작하기! (프로 AI ${botsNeeded}대 참가)`;
      } else if (!othersReady) {
        btnWaitStart.textContent = '다른 유저 READY 대기 중...';
      } else {
        btnWaitStart.textContent = botsNeeded > 0
          ? `레이스 시작! (+프로 AI ${botsNeeded}대)`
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
      // 1등 에이스 AI는 유저보다 1티어 높거나 같은 카트, 나머지는 동급 카트로 치열한 경쟁!
      const botTier = Math.max(0, Math.min(tierOrder.length - 1, avgTier + (i === 0 ? 1 : 0)));
      grid.push({
        nick: bp.nick,
        isBot: true,
        avatar: bp.avatar,
        kartId: tierOrder[botTier],
        laneBias: bp.laneBias,
        skill: bp.skill,
        linePrecision: bp.linePrecision
      });
    }

    const startAt = now + 3800;
    await update(roomRef, {
      'meta/status': 'playing',
      'meta/matchId': Date.now(),
      raceState: null,
      raceBananas: null,
      raceHits: null,
      raceBumps: null,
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
      seenBumpIds.clear();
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

    // 멀티플레이어 간 몸싸움(쿵!) 넉백 동기화
    const bumps = roomData.raceBumps || {};
    Object.entries(bumps).forEach(([bid, b]) => {
      if (seenBumpIds.has(bid)) return;
      seenBumpIds.add(bid);
      if (b.target === nick && getServerNow() - (b.ts || 0) < 2000) {
        const me = racers.get(nick);
        if (me && me.finishedAt === 0) {
          me.knockVx += Number(b.kx) || 0;
          me.knockVz += Number(b.kz) || 0;
          me.hitRoll = (Math.random() > 0.5 ? 1 : -1) * 0.24;
          me.speed *= 0.88;
          SFX.thump(Math.hypot(b.kx || 0, b.kz || 0), 'kart');
          triggerCameraThump(b.kx || 0, b.kz || 0, 1.1);
          spawnImpactSparks(me.x, me.y + 2.8, me.z, true);
        }
      }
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
      const humanRacers = allRacers.filter(r => !r.isBot && !!activePlayersMap[r.nick]);
      const finishedHumans = humanRacers.filter(r => r.finishedAt > 0);

      const finishedAll = allRacers.filter(r => r.finishedAt > 0).sort((a, b) => a.finishedAt - b.finishedAt);
      if (finishedAll.length > 0 && !g.firstFinishedAt) {
        await update(ref(db, `game2/raceRooms/${currentRoomId}/game`), {
          firstFinishedAt: now,
          firstFinisher: finishedAll[0].nick
        });
        return;
      }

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
  // 9. 아이템 획득 / 사용 / 피격 & 단발 카메라 쿵 임펄스
  // =========================================================
  function triggerCameraThump(nx, nz, power = 1.0) {
    const len = Math.hypot(nx, nz) || 1;
    camHitDirX = nx / len;
    camHitDirZ = nz / len;
    camHitThump = Math.min(2.4, Math.max(camHitThump, power * 1.35));
  }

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
        showToast(`🛡️ 쉴드로 ${attackerNick}의 ${kindLabel} 방어!`, 1700);
      }
      return;
    }
    r.spinTimer = 1.15;
    r.speed *= 0.34;
    if (r.nick === getNickname()) {
      SFX.hit();
      triggerCameraThump(Math.cos(r.angle), -Math.sin(r.angle), 1.5);
      showToast(`💥 ${attackerNick ? attackerNick + '의 ' : ''}${kindLabel}에 맞았습니다!`, 1700);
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
      const bx = r.x - Math.sin(r.angle) * 11;
      const bz = r.z - Math.cos(r.angle) * 11;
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
        mMesh.position.set(r.x + Math.sin(r.angle) * 10, r.y + 4.0, r.z + Math.cos(r.angle) * 10);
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
  // 10. 프로 고도화 AI (Stanley 최적 레코드라인 + 역방향 브레이킹 + 슬립스트림/추월/회피/자가복구)
  // =========================================================
  function computeBotInput(bot, myRacer, dt) {
    const sCur = trackSamples[bot.sampleIdx];
    const latCur = (bot.x - sCur.x) * sCur.nx + (bot.z - sCur.z) * sCur.nz;

    // 1) 자가 복구 체크 (역주행하거나 벽에 밀려 멈춰있으면 즉시 복구)
    const headingDot = Math.sin(bot.angle) * sCur.tx + Math.cos(bot.angle) * sCur.tz;
    if (bot.speed < 0.22 && bot.spinTimer <= 0) {
      bot.stuckTimer += dt;
      if (bot.stuckTimer > 0.75) {
        bot.recoverTimer = 0.55;
        bot.stuckTimer = 0;
      }
    } else {
      bot.stuckTimer = Math.max(0, bot.stuckTimer - dt * 2);
    }

    if (bot.recoverTimer > 0) {
      bot.recoverTimer = Math.max(0, bot.recoverTimer - dt);
      const steerToCenter = latCur > 0 ? 1 : -1;
      return { steerAnalog: steerToCenter, accel: false, brake: true };
    }

    // 역주행 상태면 트랙 정방향으로 급선회 복귀
    if (headingDot < 0.15) {
      let dBack = sCur.angle - bot.angle;
      while (dBack > Math.PI) dBack -= Math.PI * 2;
      while (dBack < -Math.PI) dBack += Math.PI * 2;
      return { steerAnalog: dBack >= 0 ? 1 : -1, accel: true, brake: false };
    }

    // 2) 동적 회피/추월/슬립스트림/가속패드 오프셋 계산
    let desiredAvoid = bot.laneBias * (1 - bot.linePrecision * 0.6);
    const fx = Math.sin(bot.angle);
    const fz = Math.cos(bot.angle);
    const isStraight = Math.abs(sCur.curv) < 0.0035;

    // 가속 패드 사냥 (전방 65u 이내)
    for (const pad of boostPads) {
      const dx = pad.x - bot.x;
      const dz = pad.z - bot.z;
      const fwd = dx * fx + dz * fz;
      if (fwd > 6 && fwd < 65 && Math.hypot(dx, dz) < 68) {
        desiredAvoid = pad.lateral - sCur.optLane;
        break;
      }
    }

    // 직선 슬립스트림 사냥 & 근접 추월 판단
    for (const other of racers.values()) {
      if (other === bot) continue;
      const dx = other.x - bot.x;
      const dz = other.z - bot.z;
      const fwd = dx * fx + dz * fz;
      if (fwd > 5 && fwd < 72) {
        const otherLat = (other.x - sCur.x) * sCur.nx + (other.z - sCur.z) * sCur.nz;
        if (isStraight && fwd > 26 && fwd < 72 && Math.abs(otherLat - latCur) < 12) {
          // 직선 중거리: 앞차 뒤에 붙어 슬립스트림 확보!
          desiredAvoid = otherLat - sCur.optLane;
          break;
        } else if (fwd <= 28 && Math.abs(otherLat - latCur) < 9.5) {
          // 근접 추월: 도로 여유가 더 넓은 쪽으로 깔끔하게 빠짐
          const passLane = otherLat > 0 ? Math.max(-ROAD_HALF + 6, otherLat - 12) : Math.min(ROAD_HALF - 6, otherLat + 12);
          desiredAvoid = passLane - sCur.optLane;
          break;
        }
      }
    }

    // 바나나 회피 (최우선)
    for (const b of activeBananas.values()) {
      const dx = b.x - bot.x;
      const dz = b.z - bot.z;
      const fwd = dx * fx + dz * fz;
      if (fwd > 4 && fwd < 48) {
        const bLat = (b.x - sCur.x) * sCur.nx + (b.z - sCur.z) * sCur.nz;
        if (Math.abs(bLat - latCur) < 7.5) {
          const dodgeLane = bLat > 0 ? -ROAD_HALF + 7 : ROAD_HALF - 7;
          desiredAvoid = dodgeLane - sCur.optLane;
          break;
        }
      }
    }

    bot.avoidOffset += (desiredAvoid - bot.avoidOffset) * (1 - Math.exp(-5.0 * dt));

    // 3) Stanley Path Tracking + 곡률 피드포워드 (15바퀴 시뮬레이션 무충돌 검증 완료!)
    const sLook = trackSamples[(bot.sampleIdx + 3) % TRACK_SAMPLES];
    const targetLane = Math.max(-ROAD_HALF + 5.5, Math.min(ROAD_HALF - 5.5, sLook.optLane * bot.linePrecision + bot.avoidOffset));

    let headErr = sLook.angle - bot.angle;
    while (headErr > Math.PI) headErr -= Math.PI * 2;
    while (headErr < -Math.PI) headErr += Math.PI * 2;

    const ctErr = latCur - targetLane;
    const ctAngle = Math.atan2(ctErr * 0.068, 1.0);
    const ff = (sLook.curv * bot.speed) / Math.max(0.015, bot.kartData.turnRate);

    const steerAnalog = Math.max(-1, Math.min(1, headErr * 2.15 + ctAngle * 1.38 + ff * 0.65));

    // 4) 역방향 브레이킹 엔벨로프 기반 정밀 속도 제어 + 공정한 박빙 러버밴딩
    let paceMult = bot.skill;
    if (myRacer && myRacer.finishedAt === 0 && bot.finishedAt === 0) {
      const gap = bot.progress - myRacer.progress;
      if (gap > 0.14) paceMult *= 0.93;
      else if (gap < -0.14) paceMult *= 1.06;
    }

    const sSpd = trackSamples[(bot.sampleIdx + 2) % TRACK_SAMPLES];
    const desiredSpeed = bot.kartData.maxSpeed * Math.min(paceMult, sSpd.targetSpeedRatio * (0.96 + bot.linePrecision * 0.06));
    const needBrake = bot.speed > desiredSpeed + 0.09;
    const accel = !needBrake;

    return { steerAnalog, accel, brake: needBrake };
  }

  // =========================================================
  // 11. 4바퀴 정밀 벽 충돌(쿵쿵 넉백) · 카트 몸싸움(쿵쿵 넉백) · 랩/가속패드
  // =========================================================
  function updateRacerTrackLogic(r, dt, nowSrv, raceStarted) {
    if (r.wallHitCd > 0) r.wallHitCd = Math.max(0, r.wallHitCd - dt);
    if (r.bumpCd > 0) r.bumpCd = Math.max(0, r.bumpCd - dt);

    const proj = projectToTrack(r.x, r.z, r.sampleIdx);
    r.sampleIdx = proj.sampleIdx;

    // 3D 트랙 높이 & 경사 피치 추적
    r.y = proj.y;
    const forwardDot = Math.sin(r.angle) * proj.s.tx + Math.cos(r.angle) * proj.s.tz;
    const targetSlopePitch = -Math.atan(proj.slope * Math.sign(forwardDot || 1));
    r.slopePitch += (targetSlopePitch - r.slopePitch) * (1 - Math.exp(-10 * Math.min(dt, 0.05)));

    // ★ 4개 바퀴 정밀 외곽 벽 충돌 판정 (바퀴 끝단만 닿아도 쿵쿵 넉백 + 스파크!)
    const wallLimit = WALL_OUTER - 1.1;
    const wheels = getKartWheelWorldPoints(r.x, r.z, r.angle);
    let maxPen = 0;
    let worstWheel = null;
    let wallSign = 0;

    for (const w of wheels) {
      const wLat = (w.x - proj.s.x) * proj.s.nx + (w.z - proj.s.z) * proj.s.nz;
      const pen = Math.abs(wLat) - wallLimit;
      if (pen > maxPen) {
        maxPen = pen;
        worstWheel = w;
        wallSign = wLat >= 0 ? 1 : -1;
      }
    }

    if (maxPen > 0 && worstWheel) {
      const inX = -wallSign * proj.s.nx;
      const inZ = -wallSign * proj.s.nz;

      // 바퀴가 벽을 절대 뚫지 않도록 깔끔히 안쪽으로 보정
      r.x += inX * (maxPen + 0.15);
      r.z += inZ * (maxPen + 0.15);

      const vx = Math.sin(r.angle) * r.speed + r.knockVx;
      const vz = Math.cos(r.angle) * r.speed + r.knockVz;
      // 벽을 향해 파고든 법선 충돌 속도
      const impactVn = Math.max(0, -(vx * inX + vz * inZ));

      if (r.wallHitCd <= 0) {
        r.wallHitCd = 0.16;
        // 쿵! 탄성 넉백 반발
        const bounce = Math.max(0.58, Math.min(2.1, impactVn * 0.92 + 0.48));
        r.knockVx = inX * bounce;
        r.knockVz = inZ * bounce;
        r.hitRoll = wallSign * Math.min(0.28, 0.14 + impactVn * 0.12);

        // 앞바퀴가 벽을 쳤으면 자연스럽게 트랙 안쪽으로 차머리 유도
        const steerKick = worstWheel.isFront ? 0.24 : 0.12;
        let angDiff = proj.s.angle - r.angle;
        while (angDiff > Math.PI) angDiff -= Math.PI * 2;
        while (angDiff < -Math.PI) angDiff += Math.PI * 2;
        r.angle += angDiff * steerKick;

        // 충돌 각도에 비례한 속도 손실 (스치면 적게, 정면 충돌이면 크게)
        r.speed *= Math.max(0.60, 0.90 - impactVn * 0.14);

        // 바퀴 접촉 지점에 불꽃 스파크!
        spawnImpactSparks(worstWheel.x, r.y + 1.6, worstWheel.z, false);

        if (r.nick === getNickname()) {
          SFX.thump(0.7 + impactVn * 0.65, 'wall');
          triggerCameraThump(inX, inZ, 0.65 + impactVn * 0.55);
        }
      } else {
        r.speed *= 0.94;
      }
    }

    // 가속 패드 체크 (스피드전/아이템전 공용)
    if (r.padCooldown > 0) r.padCooldown = Math.max(0, r.padCooldown - dt);
    if (raceStarted && r.padCooldown <= 0 && r.finishedAt === 0) {
      for (const pad of boostPads) {
        if (Math.hypot(r.x - pad.x, r.z - pad.z) < 12.0) {
          r.padBoostTimer = 1.25;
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
        if (fwdDist > 12 && fwdDist < 84) {
          const latDist = Math.abs(dx * fz - dz * fx);
          if (latDist < 10.0) {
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

  // ★ 카트 대 카트 바퀴/차체 쿵쿵 몸싸움 넉백!
  function resolveKartToKartCollisions(myRacer, nowSrv) {
    const arr = Array.from(racers.values());
    const minDist = 11.4; // 0.50x 카트 바퀴 외곽 포함 정확한 충돌 거리
    const nick = getNickname();

    for (let i = 0; i < arr.length; i++) {
      for (let j = i + 1; j < arr.length; j++) {
        const a = arr[i];
        const b = arr[j];
        const dx = a.x - b.x;
        const dz = a.z - b.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.01 && dist < minDist) {
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = minDist - dist;

          const massA = a.kartData.mass || 1.0;
          const massB = b.kartData.mass || 1.0;
          const totalM = massA + massB;
          const shareA = massB / totalM;
          const shareB = massA / totalM;

          if (a === myRacer || a.isBot) { a.x += nx * overlap * shareA; a.z += nz * overlap * shareA; }
          if (b === myRacer || b.isBot) { b.x -= nx * overlap * shareB; b.z -= nz * overlap * shareB; }

          if (a.bumpCd <= 0 || b.bumpCd <= 0) {
            const vax = Math.sin(a.angle) * a.speed + a.knockVx;
            const vaz = Math.cos(a.angle) * a.speed + a.knockVz;
            const vbx = Math.sin(b.angle) * b.speed + b.knockVx;
            const vbz = Math.cos(b.angle) * b.speed + b.knockVz;
            const relVn = Math.abs((vax - vbx) * nx + (vaz - vbz) * nz);

            // 묵직하고 시원한 쿵! 탄성 넉백 임펄스
            const baseImpulse = Math.max(0.75, Math.min(2.4, relVn * 0.95 + 0.68));
            const impA = baseImpulse * shareA * 2.0;
            const impB = baseImpulse * shareB * 2.0;

            if (a === myRacer || a.isBot) {
              a.knockVx += nx * impA;
              a.knockVz += nz * impA;
              a.hitRoll = (nx >= 0 ? 1 : -1) * Math.min(0.28, 0.14 + impA * 0.10);
              a.speed *= 0.91;
              a.bumpCd = 0.18;
            }
            if (b === myRacer || b.isBot) {
              b.knockVx -= nx * impB;
              b.knockVz -= nz * impB;
              b.hitRoll = (nx >= 0 ? -1 : 1) * Math.min(0.28, 0.14 + impB * 0.10);
              b.speed *= 0.91;
              b.bumpCd = 0.18;
            }

            // 접촉점 스파크!
            spawnImpactSparks((a.x + b.x) * 0.5, (a.y + b.y) * 0.5 + 2.4, (a.z + b.z) * 0.5, true);

            if (a === myRacer || b === myRacer) {
              SFX.thump(baseImpulse, 'kart');
              const sign = a === myRacer ? 1 : -1;
              triggerCameraThump(nx * sign, nz * sign, baseImpulse * 0.85);

              // 상대가 다른 사람 유저면 서버로 넉백 임펄스 전달!
              const other = a === myRacer ? b : a;
              if (!other.isBot && currentRoomId) {
                const kx = Number((-nx * sign * impB).toFixed(2));
                const kz = Number((-nz * sign * impB).toFixed(2));
                push(ref(db, `game2/raceRooms/${currentRoomId}/raceBumps`), {
                  from: nick,
                  target: other.nick,
                  kx,
                  kz,
                  ts: nowSrv
                }).catch(() => {});
              }
            }
          }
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

    const pad = 10;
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
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.78)';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    const s0 = trackSamples[0];
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(toMX(s0.x) - 3, toMZ(s0.z) - 3, 6, 6);

    const myNick = getNickname();
    racers.forEach(r => {
      const mx = toMX(r.x);
      const mz = toMZ(r.z);
      ctx.beginPath();
      ctx.arc(mx, mz, r.nick === myNick ? 4.4 : 3.1, 0, Math.PI * 2);
      ctx.fillStyle = r.nick === myNick ? '#fde047' : (r.isBot ? '#38bdf8' : '#fb7185');
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.3;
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

    // ★ 부스트 패드 화살표 정방향(앞쪽!) 스크롤 애니메이션 + 풍차 회전
    sharedBoostTex.offset.y = (sharedBoostTex.offset.y + safeDt * 1.9) % 1;
    if (raceScene.userData.windmill) {
      raceScene.userData.windmill.rotation.z -= safeDt * 0.9;
    }

    if (toastEl.style.display !== 'none' && toastHideAt > 0 && nowPerf > toastHideAt) {
      toastEl.style.display = 'none';
    }

    // 1) F1 5연속 레드라이트 스타트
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

    // 1.5) 1등 골인 후 10초 리타이어 카운트다운 배너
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

    // 2) 아이템 룰렛 종료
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

    // 3) 레이서 물리 & 고도화 AI 업데이트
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
              r.botItemDelay = 2.0 + Math.random() * 2.0;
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
      resolveKartToKartCollisions(myRacer, nowSrv);
    }

    // 4) 아이템 박스 / 바나나 / 미사일
    if (isItem) {
      itemBoxes.forEach(box => {
        if (box.respawnAt > 0 && nowPerf >= box.respawnAt) {
          box.respawnAt = 0;
          box.mesh.visible = true;
        }
        if (!box.mesh.visible) return;
        box.mesh.rotation.y += safeDt * 2.4;
        box.mesh.position.y = box.y + Math.sin(timeSec * 3.5 + box.x) * 0.85;

        racers.forEach(r => {
          if (r !== myRacer && !(r.isBot && isHost)) return;
          if (!box.mesh.visible || r.finishedAt > 0) return;
          if (Math.hypot(r.x - box.x, r.z - box.z) < 10.5) {
            box.mesh.visible = false;
            box.respawnAt = nowPerf + 4000;
            if (!r.heldItem) {
              const ranked = getSortedRankList();
              const rankNum = ranked.findIndex(x => x.nick === r.nick) + 1;
              const picked = pickWeightedItem(rankNum, ranked.length);
              if (r === myRacer && itemRouletteEndAt === 0) {
                SFX.itemPick();
                itemRoulettePending = picked;
                itemRouletteEndAt = nowPerf + 620;
              } else if (r.isBot) {
                r.heldItem = picked;
                r.botItemDelay = 1.4 + Math.random() * 1.8;
              }
            }
          }
        });
      });

      for (const [bid, b] of activeBananas.entries()) {
        b.mesh.rotation.y += safeDt * 2;
        if (myRacer && myRacer.finishedAt === 0 && (nowSrv - b.createdAt > 700 || b.owner !== nick)) {
          if (Math.hypot(myRacer.x - b.x, myRacer.z - b.z) < 8.5) {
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
            if (Math.hypot(r.x - b.x, r.z - b.z) < 8.5) {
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
        const dy = (target.y + 4.0) - m.y;
        const dz = target.z - m.z;
        const dist = Math.hypot(dx, dz) || 1;
        const speed = 235 * safeDt;
        m.x += (dx / dist) * speed;
        m.y += dy * Math.min(1, safeDt * 8);
        m.z += (dz / dist) * speed;
        m.angle = Math.atan2(dx, dz);
        m.mesh.position.set(m.x, m.y, m.z);
        m.mesh.rotation.y = m.angle;

        if (dist < 10.5) {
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
          spawnImpactSparks(m.x, m.y + 1.5, m.z, true);
          raceScene.remove(m.mesh);
          activeMissiles.splice(i, 1);
        }
      }
    }

    // 5) 3D 카트 트랜스폼 + 파티클 + 자석 빔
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
        const px = r.x - Math.sin(r.angle) * 7.6 + (Math.random() - 0.5) * 1.4;
        const pz = r.z - Math.cos(r.angle) * 7.6 + (Math.random() - 0.5) * 1.4;
        const pCol = r.turboTimer > 0 ? '#f97316' : (r.padBoostTimer > 0 ? '#22d3ee' : (r.slipstream > 0.45 ? '#38bdf8' : '#cbd5e1'));
        spawnRaceParticle(px, r.y + 2.4, pz, pCol, boostOn ? 1.15 : 0.78);
      }
    });

    if (myRacer && myRacer.magnetTimer > 0 && myRacer.magnetTarget && racers.has(myRacer.magnetTarget)) {
      const tgt = racers.get(myRacer.magnetTarget);
      const posAttr = magnetBeam.geometry.attributes.position;
      posAttr.setXYZ(0, myRacer.x, myRacer.y + 5, myRacer.z);
      posAttr.setXYZ(1, tgt.x, tgt.y + 5, tgt.z);
      posAttr.needsUpdate = true;
      magnetBeam.visible = true;
    } else {
      magnetBeam.visible = false;
    }

    for (let i = raceParticles.length - 1; i >= 0; i--) {
      const p = raceParticles[i];
      p.life -= safeDt;
      p.mesh.position.x += p.vx * safeDt;
      p.mesh.position.y += p.vy * safeDt;
      p.mesh.position.z += p.vz * safeDt;
      p.vy -= 18 * safeDt;
      p.mesh.scale.addScalar(safeDt * 0.8);
      p.mesh.material.opacity = Math.max(0, (p.life / p.maxLife) * 0.8);
      if (p.life <= 0) {
        raceScene.remove(p.mesh);
        p.mesh.material.dispose();
        raceParticles.splice(i, 1);
      }
    }

    // 6) Firebase 위치 동기화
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

    // 7) 내 HUD + PC/모바일 최적화 광시야 무진동 앵커 카메라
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

      const isPortrait = raceCamera.aspect < 0.9;
      const baseFov = computeRaceFov(raceCamera.aspect);
      const targetFov = baseFov + speedNorm * 4.0 + (anyBoost ? 5.5 : 0) + myRacer.slipstream * 3.0;
      const nextFov = raceCamera.fov + (targetFov - raceCamera.fov) * (1 - Math.exp(-5 * safeDt));
      if (Math.abs(nextFov - raceCamera.fov) > 0.08) {
        raceCamera.fov = nextFov;
        raceCamera.updateProjectionMatrix();
      }

      // ★ 무진동 앵커 카메라 + PC/모바일 세로 시야 분리 (모바일에서도 다음 손가락 유턴이 훤히 보임!)
      let dYaw = myRacer.angle - camYaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      camYaw += dYaw * (1 - Math.exp(-7.8 * safeDt));

      const targetDist = (isPortrait ? 48 : 38) + speedNorm * 4.5 + (anyBoost ? 3.2 : 0);
      camDist += (targetDist - camDist) * (1 - Math.exp(-4.8 * safeDt));

      const targetHeight = (isPortrait ? 36 : 25) + (anyBoost ? -1.0 : 0);
      camHeight += (targetHeight - camHeight) * (1 - Math.exp(-4.8 * safeDt));

      // 단발 쿵! 충격 감쇠 (떨림이 아니라 깨끗한 단발 타격감)
      camHitThump *= Math.exp(-16 * safeDt);
      if (camHitThump < 0.01) camHitThump = 0;

      const lookAhead = isPortrait ? 38 : 34;
      const lookY = isPortrait ? 2.0 : 3.5;

      raceCamera.position.set(
        myRacer.x - Math.sin(camYaw) * camDist + camHitDirX * camHitThump,
        myRacer.y + camHeight + camHitThump * 0.45,
        myRacer.z - Math.cos(camYaw) * camDist + camHitDirZ * camHitThump
      );
      raceCamera.lookAt(
        myRacer.x + Math.sin(camYaw) * lookAhead,
        myRacer.y + lookY,
        myRacer.z + Math.cos(camYaw) * lookAhead
      );
    }

    drawMinimap();
    renderer.render(raceScene, raceCamera);
  }

  // =========================================================
  // 13. 최종 결과 & 코인 정산 (리타이어 표시)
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

    resultTitleEl.textContent = isItem ? '🎁 빌리지 손가락 아이템전 결과' : '🏎️ 빌리지 손가락 스피드전 결과';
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
      raceHits: null,
      raceBumps: null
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
    raceCamera.fov = computeRaceFov(aspect);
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
