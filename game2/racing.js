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
const ROAD_HALF = 22;
const CURB_OUTER = 26;
const WALL_OUTER = 36.5;
const TRACK_SAMPLES = 260;

const BOT_PROFILES = [
  { nick: '루키곰',     avatar: { style: 'round',  species: 'bear',   color: '#f59e0b' }, kartId: 'classic_red',  lane: -7, skill: 0.94 },
  { nick: '서킷냥이',   avatar: { style: 'round',  species: 'cat',    color: '#ec4899' }, kartId: 'mint_cruiser', lane:  6, skill: 0.99 },
  { nick: '터보토끼',   avatar: { style: 'blocky', species: 'rabbit', color: '#3b82f6' }, kartId: 'classic_red',  lane: -2, skill: 0.96 },
  { nick: '질주공룡',   avatar: { style: 'blocky', species: 'dino',   color: '#10b981' }, kartId: 'thunder_gold', lane:  8, skill: 1.01 }
];

const ITEM_META = {
  turbo:   { icon: '🚀', name: '터보',   color: '#f97316' },
  banana:  { icon: '🍌', name: '바나나', color: '#eab308' },
  missile: { icon: '🎯', name: '미사일', color: '#ef4444' },
  shield:  { icon: '🛡️', name: '쉴드',   color: '#06b6d4' },
  magnet:  { icon: '🧲', name: '자석',   color: '#a855f7' }
};

function computeRaceFov(aspect, baseFov = 54) {
  return aspect < 1 ? Math.min(74, baseFov / Math.pow(aspect, 0.38)) : baseFov;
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
    engineGain.gain.setValueAtTime(0.001, ctx.currentTime);
    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
  }

  function updateEngineAudio(speedNorm, turboActive, slipstream, isRacing) {
    if (!sfxOn || !isRacing) {
      if (engineGain && audioCtx) {
        engineGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.05);
      }
      return;
    }
    if (!engineOsc) startEngineAudio();
    if (!engineOsc || !audioCtx) return;
    const now = audioCtx.currentTime;
    const baseFreq = 62 + speedNorm * 135 + (turboActive ? 38 : 0) + slipstream * 18;
    const cutoff = 220 + speedNorm * 620 + (turboActive ? 350 : 0);
    const vol = 0.022 + speedNorm * 0.036 + (turboActive ? 0.015 : 0);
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
    lightBeep() { tone(440, 0.14, 'square', 0.12, 0); },
    goBeep()    { tone(880, 0.36, 'triangle', 0.2, 0); tone(1174, 0.36, 'triangle', 0.16, 0.05); },
    lapBell()   { tone(660, 0.12, 'triangle', 0.16, 0); tone(990, 0.24, 'triangle', 0.18, 0.1); },
    itemPick()  { tone(520, 0.07, 'sine', 0.12, 0); tone(740, 0.07, 'sine', 0.12, 0.07); tone(1040, 0.15, 'triangle', 0.15, 0.14); },
    turbo()     { tone(260, 0.18, 'sawtooth', 0.14, 0); tone(520, 0.28, 'sawtooth', 0.14, 0.09); },
    shield()    { tone(480, 0.16, 'sine', 0.14, 0); tone(720, 0.24, 'sine', 0.14, 0.08); },
    missile()   { tone(720, 0.12, 'sawtooth', 0.14, 0); tone(460, 0.2, 'sawtooth', 0.12, 0.1); },
    banana()    { tone(340, 0.1, 'triangle', 0.14, 0); },
    magnet()    { tone(320, 0.14, 'sine', 0.14, 0); tone(640, 0.22, 'sine', 0.14, 0.1); },
    hit()       { tone(170, 0.22, 'sawtooth', 0.18, 0); tone(110, 0.35, 'sawtooth', 0.2, 0.14); },
    finish()    {
      tone(523.25, 0.14, 'triangle', 0.18, 0.0);
      tone(659.25, 0.14, 'triangle', 0.18, 0.11);
      tone(783.99, 0.18, 'triangle', 0.2,  0.22);
      tone(1046.5, 0.45, 'triangle', 0.22, 0.34);
    }
  };

  // =========================================================
  // 3. 3D 빌리지 서킷 씬 & 스플라인 트랙 구축
  // =========================================================
  const raceScene = new THREE.Scene();
  raceScene.background = new THREE.Color(0x7dd3fc);
  raceScene.fog = new THREE.Fog(0xbae6fd, 320, 960);

  const initAspect = (window.innerWidth || 1) / (window.innerHeight || 1);
  const raceCamera = new THREE.PerspectiveCamera(computeRaceFov(initAspect, 54), initAspect, 1, 1400);
  const camCurrentLook = new THREE.Vector3();

  raceScene.add(new THREE.AmbientLight(0xffffff, 0.78));
  const sun = new THREE.DirectionalLight(0xfffbeb, 0.95);
  sun.position.set(160, 260, 140);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -450;
  sun.shadow.camera.right = 450;
  sun.shadow.camera.top = 450;
  sun.shadow.camera.bottom = -450;
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 900;
  raceScene.add(sun);

  // 검증된 무겹침 폐곡선 빌리지 서킷 컨트롤 포인트
  const CONTROL_PTS = [
    [0, 320],
    [210, 320],
    [360, 260],
    [410, 90],
    [310, -40],
    [390, -210],
    [240, -340],
    [-40, -350],
    [-290, -320],
    [-420, -180],
    [-300, -40],
    [-190, 60],
    [-340, 185],
    [-230, 315]
  ].map(([x, z]) => new THREE.Vector3(x, 0, z));

  const trackCurve = new THREE.CatmullRomCurve3(CONTROL_PTS, true, 'catmullrom', 0.5);
  const spacedPts = trackCurve.getSpacedPoints(TRACK_SAMPLES);
  const trackSamples = [];
  let totalTrackLen = 0;

  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const cur = spacedPts[i];
    const next = spacedPts[(i + 1) % TRACK_SAMPLES];
    const prev = spacedPts[(i - 1 + TRACK_SAMPLES) % TRACK_SAMPLES];
    const segLen = Math.hypot(next.x - cur.x, next.z - cur.z);
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    const tx = dx / len;
    const tz = dz / len;
    // 오른쪽 법선 (tx, tz) -> (-tz, tx)는 왼손/오른손 좌표 확인:
    // forward=(1,0)일 때 right=(0,1) => nx = -tz, nz = tx
    const nx = -tz;
    const nz = tx;
    trackSamples.push({
      idx: i,
      x: cur.x,
      z: cur.z,
      tx,
      tz,
      nx,
      nz,
      angle: Math.atan2(tx, tz),
      cumDist: totalTrackLen,
      segLen
    });
    totalTrackLen += segLen;
  }

  // 트랙 바운딩 박스 (미니맵 투영용)
  let minTX = Infinity, maxTX = -Infinity, minTZ = Infinity, maxTZ = -Infinity;
  trackSamples.forEach(s => {
    if (s.x < minTX) minTX = s.x;
    if (s.x > maxTX) maxTX = s.x;
    if (s.z < minTZ) minTZ = s.z;
    if (s.z > maxTZ) maxTZ = s.z;
  });

  // 아스팔트 텍스처
  function createAsphaltTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 256, 256);
    // 미세한 노면 질감
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
    // 좌우 흰색 실선
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(8, 0, 8, 256);
    ctx.fillRect(240, 0, 8, 256);
    // 중앙 점선
    ctx.fillStyle = 'rgba(250, 204, 21, 0.72)';
    ctx.fillRect(124, 18, 8, 100);
    ctx.fillRect(124, 148, 8, 90);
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

  function buildRibbonGeometry(innerOffset, outerOffset, yHeight, uvRepeatPerUnit) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    const count = TRACK_SAMPLES;
    for (let i = 0; i <= count; i++) {
      const s = trackSamples[i % count];
      const vCoord = (i === count ? totalTrackLen : s.cumDist) * uvRepeatPerUnit;
      const x1 = s.x + s.nx * innerOffset;
      const z1 = s.z + s.nz * innerOffset;
      const x2 = s.x + s.nx * outerOffset;
      const z2 = s.z + s.nz * outerOffset;

      positions.push(x1, yHeight, z1, x2, yHeight, z2);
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

  function buildCircuitWorld() {
    // 넓은 초원 바닥
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), createToonMat('#65a30d'));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.35;
    ground.receiveShadow = true;
    raceScene.add(ground);

    // 아스팔트 도로
    const roadMesh = new THREE.Mesh(
      buildRibbonGeometry(-ROAD_HALF, ROAD_HALF, 0.02, 0.025),
      new THREE.MeshToonMaterial({ map: createAsphaltTexture(), gradientMap: toonGradientMap, side: THREE.DoubleSide })
    );
    roadMesh.receiveShadow = true;
    raceScene.add(roadMesh);

    // 좌우 빨간/하얀 F1 연석
    const curbTex = createCurbTexture();
    const curbMat = new THREE.MeshToonMaterial({ map: curbTex, gradientMap: toonGradientMap, side: THREE.DoubleSide });
    const leftCurb = new THREE.Mesh(buildRibbonGeometry(-CURB_OUTER, -ROAD_HALF, 0.08, 0.055), curbMat);
    const rightCurb = new THREE.Mesh(buildRibbonGeometry(ROAD_HALF, CURB_OUTER, 0.08, 0.055), curbMat);
    leftCurb.receiveShadow = true;
    rightCurb.receiveShadow = true;
    raceScene.add(leftCurb, rightCurb);

    // 외곽 안전 가드레일 (노랑/검정 교차 기둥)
    const wallMatA = createToonMat('#facc15');
    const wallMatB = createToonMat('#1e293b');
    const barGeo = new THREE.BoxGeometry(2.2, 5.2, 11.5);
    for (let i = 0; i < TRACK_SAMPLES; i += 2) {
      const s = trackSamples[i];
      const mat = (Math.floor(i / 2) % 2 === 0) ? wallMatA : wallMatB;
      [-1, 1].forEach(side => {
        const m = new THREE.Mesh(barGeo, mat);
        m.position.set(s.x + s.nx * (side * WALL_OUTER), 2.6, s.z + s.nz * (side * WALL_OUTER));
        m.rotation.y = s.angle;
        raceScene.add(m);
      });
    }

    // 출발/결승선 체커 라인 + F1 스타팅 아치
    const s0 = trackSamples[0];
    const startGroup = new THREE.Group();
    startGroup.position.set(s0.x, 0, s0.z);
    startGroup.rotation.y = s0.angle;
    raceScene.add(startGroup);

    const checkLine = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_HALF * 2, 10),
      new THREE.MeshBasicMaterial({ map: createCheckeredTexture() })
    );
    checkLine.rotation.x = -Math.PI / 2;
    checkLine.position.y = 0.14;
    startGroup.add(checkLine);

    const archMat = createToonMat('#1e293b');
    const bannerMat = createToonMat('#ef4444');
    [-ROAD_HALF - 3, ROAD_HALF + 3].forEach(px => {
      const pillar = addOutlinedMesh(startGroup, new THREE.BoxGeometry(4.5, 32, 4.5), archMat, 0.3);
      pillar.position.set(px, 16, 0);
    });
    const crossBar = addOutlinedMesh(startGroup, new THREE.BoxGeometry(ROAD_HALF * 2 + 11, 7.5, 5), bannerMat, 0.35);
    crossBar.position.set(0, 31, 0);

    // 관중석 (출발선 바깥쪽)
    const stand = new THREE.Group();
    stand.position.set(s0.x, 0, s0.z + 62);
    const standBase = addOutlinedMesh(stand, new THREE.BoxGeometry(110, 18, 28), createToonMat('#e2e8f0'), 0.4);
    standBase.position.y = 9;
    const standRoof = addOutlinedMesh(stand, new THREE.BoxGeometry(116, 4, 34), createToonMat('#2563eb'), 0.4);
    standRoof.position.set(0, 32, 2);
    raceScene.add(stand);

    // 트랙 바깥에 겹치지 않게 마을 집 & 나무 배치
    function isFarFromTrack(x, z, minClear = 54) {
      for (let i = 0; i < TRACK_SAMPLES; i += 3) {
        const s = trackSamples[i];
        if (Math.hypot(x - s.x, z - s.z) < minClear) return false;
      }
      return true;
    }

    function placeTree(x, z, sc = 1) {
      const t = new THREE.Group();
      t.position.set(x, 0, z);
      t.scale.setScalar(sc);
      const trunk = addOutlinedMesh(t, new THREE.CylinderGeometry(2.6, 3.6, 16, 8), createToonMat('#92400e'), 0.25, false);
      trunk.position.y = 8;
      const crown = addOutlinedMesh(t, new THREE.SphereGeometry(11, 10, 10), createToonMat('#22c55e'), 0.3, false);
      crown.position.y = 20;
      raceScene.add(t);
    }

    function placeHouse(x, z, rotY, roofCol) {
      const h = new THREE.Group();
      h.position.set(x, 0, z);
      h.rotation.y = rotY;
      const wall = addOutlinedMesh(h, new THREE.BoxGeometry(44, 24, 30), createToonMat('#fef3c7'), 0.4, false);
      wall.position.y = 12;
      const roof = addOutlinedMesh(h, new THREE.ConeGeometry(34, 18, 4), createToonMat(roofCol), 0.4, false);
      roof.position.y = 33;
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.15, 1, 0.8);
      raceScene.add(h);
    }

    const houseCandidates = [
      [0, 10, 0, '#ea580c'], [110, 110, -0.5, '#ef4444'], [-90, -140, 0.4, '#3b82f6'],
      [150, -160, 0.8, '#f59e0b'], [-520, 40, 1.2, '#ea580c'], [520, -40, -1.2, '#ec4899'],
      [140, 440, 3.1, '#10b981'], [-160, -460, 0.1, '#ef4444']
    ];
    houseCandidates.forEach(([x, z, r, c]) => {
      if (isFarFromTrack(x, z, 68)) placeHouse(x, z, r, c);
    });

    // 결정론적 의사난수로 나무 65그루 배치
    let seed = 4219;
    function nextRand() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }
    for (let i = 0; i < 160; i++) {
      const x = (nextRand() - 0.5) * 1180;
      const z = (nextRand() - 0.5) * 980;
      if (isFarFromTrack(x, z, 54) && Math.hypot(x - s0.x, z - (s0.z + 62)) > 75) {
        placeTree(x, z, 0.9 + nextRand() * 0.6);
      }
    }

    // 뭉게구름
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [[-300, 160, -420], [180, 180, -480], [440, 155, -240], [-420, 165, 220], [260, 175, 420]].forEach(([cx, cy, cz]) => {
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

  // 트랙 위 좌표 투영 (노면·진행도·역주행·가드레일 계산)
  function projectToTrack(x, z, hintIdx = -1) {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIdx >= 0 && hintIdx < TRACK_SAMPLES) {
      for (let off = -24; off <= 24; off++) {
        const idx = (hintIdx + off + TRACK_SAMPLES) % TRACK_SAMPLES;
        const s = trackSamples[idx];
        const d2 = (x - s.x) * (x - s.x) + (z - s.z) * (z - s.z);
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = idx;
        }
      }
    }
    // 힌트 근처에서 너무 멀면 전체 탐색
    if (bestDistSq > 4500) {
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
    const dx = x - s.x;
    const dz = z - s.z;
    const lateral = dx * s.nx + dz * s.nz;
    const along = dx * s.tx + dz * s.tz;
    const rawDist = (s.cumDist + along + totalTrackLen) % totalTrackLen;
    const t = rawDist / totalTrackLen;

    const absLat = Math.abs(lateral);
    const surface = absLat <= ROAD_HALF - 0.5 ? 'asphalt' : (absLat <= CURB_OUTER ? 'curb' : 'grass');

    return { sampleIdx: bestIdx, s, lateral, t, surface };
  }

  // =========================================================
  // 4. 아이템 박스 / 바나나 / 미사일 / 자석 빔 3D 오브젝트
  // =========================================================
  const ITEM_BOX_INDICES = [34, 96, 158, 214];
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
  const itemBoxGeo = new THREE.BoxGeometry(6.8, 6.8, 6.8);

  ITEM_BOX_INDICES.forEach(sIdx => {
    const s = trackSamples[sIdx];
    [-11, 0, 11].forEach(lat => {
      const m = new THREE.Mesh(itemBoxGeo, itemBoxMat);
      const bx = s.x + s.nx * lat;
      const bz = s.z + s.nz * lat;
      m.position.set(bx, 6.2, bz);
      m.visible = false;
      raceScene.add(m);
      itemBoxes.push({ mesh: m, x: bx, z: bz, respawnAt: 0 });
    });
  });

  // 바나나 / 미사일 / 파티클 저장소
  const activeBananas = new Map(); // id -> { mesh, x, z, owner, createdAt }
  const activeMissiles = [];       // { mesh, x, z, angle, owner, targetNick, life }
  const raceParticles = [];
  const puffGeo = new THREE.SphereGeometry(1.3, 6, 6);

  // 자석 빔 라인
  const magnetLineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const magnetLineMat = new THREE.LineBasicMaterial({ color: 0xc084fc });
  const magnetBeam = new THREE.Line(magnetLineGeo, magnetLineMat);
  magnetBeam.visible = false;
  raceScene.add(magnetBeam);

  function buildBananaMesh() {
    const g = new THREE.Group();
    const peel = addOutlinedMesh(g, new THREE.ConeGeometry(3.2, 5.2, 8), createToonMat('#facc15'), 0.2, false);
    peel.position.y = 2.6;
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 1.4, 6), createToonMat('#713f12'));
    tip.position.y = 5.4;
    g.add(tip);
    return g;
  }

  function buildMissileMesh() {
    const g = new THREE.Group();
    const body = addOutlinedMesh(g, new THREE.CylinderGeometry(1.4, 1.4, 7.2, 10), createToonMat('#ef4444'), 0.16, false);
    body.rotation.x = Math.PI / 2;
    const nose = addOutlinedMesh(g, new THREE.ConeGeometry(1.5, 3.0, 10), createToonMat('#fde047'), 0.14, false);
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 5.0;
    g.add(nose);
    return g;
  }

  function spawnRaceParticle(x, y, z, colorHex, size = 1.0) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.72 });
    const mesh = new THREE.Mesh(puffGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(size);
    raceScene.add(mesh);
    raceParticles.push({ mesh, life: 0.85 });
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
  // 5. 레이서 3D 엔티티 관리 (본인 + 멀티플레이어 + AI 봇)
  // =========================================================
  const racers = new Map(); // nick -> racer object

  function clearRacers() {
    racers.forEach(r => raceScene.remove(r.mesh));
    racers.clear();
  }

  function createRacerMesh(kartData, avatarCfg) {
    const mesh = buildKartModel(kartData);
    const rider = buildAvatarModel(avatarCfg || { style: 'round', species: 'bear', color: '#ef4444' });
    rider.scale.setScalar(0.66);
    rider.position.set(0, 3.8, -1.3);
    rider.userData.legL.rotation.x = -Math.PI / 2.1;
    rider.userData.legR.rotation.x = -Math.PI / 2.1;
    rider.userData.armL.rotation.x = -Math.PI / 1.85;
    rider.userData.armR.rotation.x = -Math.PI / 1.85;
    rider.userData.armL.rotation.z = -0.14;
    rider.userData.armR.rotation.z = 0.14;
    mesh.add(rider);

    // 쉴드 버블 (기본 숨김)
    const shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(15.5, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28, wireframe: false, side: THREE.DoubleSide })
    );
    shieldBubble.position.set(0, 8, 0);
    shieldBubble.visible = false;
    mesh.add(shieldBubble);

    return { mesh, rider, shieldBubble };
  }

  function spawnGridRacers() {
    clearRacers();
    clearAllHazards();

    const g = roomData?.game;
    const players = roomData?.players || {};
    const gridList = g?.grid || [];
    const s0 = trackSamples[0];

    gridList.forEach((entry, slotIdx) => {
      const kartData = getKartById(entry.kartId);
      const { mesh, rider, shieldBubble } = createRacerMesh(kartData, entry.avatar);

      // F1 2열 스태거드 스타팅 그리드 (출발선 뒤쪽)
      const row = Math.floor(slotIdx / 2);
      const col = slotIdx % 2 === 0 ? -1 : 1;
      const backDist = 18 + row * 28 + (col > 0 ? 7 : 0);
      const latOffset = col * 9.5;
      const backIdx = (TRACK_SAMPLES - Math.round(backDist / (totalTrackLen / TRACK_SAMPLES)) + TRACK_SAMPLES) % TRACK_SAMPLES;
      const sp = trackSamples[backIdx];

      const sx = sp.x + sp.nx * latOffset;
      const sz = sp.z + sp.nz * latOffset;

      mesh.position.set(sx, 0, sz);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = sp.angle;
      raceScene.add(mesh);

      racers.set(entry.nick, {
        nick: entry.nick,
        isBot: !!entry.isBot,
        skill: entry.skill || 0.96,
        lane: entry.lane || latOffset * 0.6,
        kartId: kartData.id,
        kartData,
        avatar: entry.avatar,
        mesh,
        rider,
        shieldBubble,
        x: sx,
        z: sz,
        angle: sp.angle,
        speed: 0,
        steer: 0,
        bodyRoll: 0,
        bodyPitch: 0,
        scrubIntensity: 0,
        targetX: sx,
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
        shieldTimer: 0,
        magnetTimer: 0,
        magnetTarget: null,
        spinTimer: 0,
        spinVisualAngle: 0,
        heldItem: '',
        botItemDelay: 2.5 + Math.random() * 2
      });
    });

    const myRacer = racers.get(getNickname());
    if (myRacer) {
      speedKartEl.textContent = myRacer.kartData.name;
      raceCamera.position.set(
        myRacer.x - Math.sin(myRacer.angle) * 58,
        36,
        myRacer.z - Math.cos(myRacer.angle) * 58
      );
      camCurrentLook.set(myRacer.x, 8, myRacer.z);
      raceCamera.lookAt(camCurrentLook);
    }
  }

  // =========================================================
  // 6. 레이스 입력 컨트롤러 (◀ ▶ / 브레이크 · 악셀 + 아이템)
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
  let activeView = 'none'; // 'none' | 'browser' | 'waiting' | 'playing' | 'result'
  let roomsRef = null;
  let currentRoomId = null;
  let roomRef = null;
  let roomData = null;
  let hostLoopId = null;

  let lastRaceStartAt = 0;
  let lastCountdownLights = -1;
  let goPlayedForStart = 0;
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
          <div class="room-card-title">${escapeHtml(r.meta.title || '빌리지 서킷 레이스')}</div>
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
        title: titleInput || `${nick}의 빌리지 서킷`,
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
    waitInfoEl.textContent = `${isItem ? '🎁 아이템전' : '🏎️ 스피드전'} · 빌리지 서킷 3바퀴 · ${entries.length}/${maxP}명`;
    if (waitRuleTagEl) {
      waitRuleTagEl.textContent = isItem
        ? '🎁 터보·바나나·미사일·쉴드·자석 + 슬립스트림'
        : '🏎️ F1 정통 주행 (브레이킹 · 코너 감속 · 슬립스트림)';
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

    // 사람 유저들의 평균 카트 티어에 맞춰 AI 봇 카트 배정 (재밌는 접전 유도)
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
      const botTier = Math.max(0, Math.min(tierOrder.length - 1, avgTier + (i === 1 ? 1 : (i === 0 ? 0 : -1))));
      grid.push({
        nick: bp.nick,
        isBot: true,
        avatar: bp.avatar,
        kartId: tierOrder[botTier],
        lane: bp.lane,
        skill: bp.skill
      });
    }

    const startAt = now + 3800; // F1 5연속 레드라이트 카운트다운 3.8초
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

    // 멀티플레이어 상태 동기화 (나와 내가 돌리는 봇 제외)
    const isHost = roomData.meta?.host === nick;
    const states = roomData.raceState || {};
    Object.entries(states).forEach(([pNick, st]) => {
      if (pNick === nick) return;
      const r = racers.get(pNick);
      if (!r) return;
      if (r.isBot && isHost) return; // 호스트가 직접 시뮬레이션 중인 봇
      if (typeof st.x === 'number') r.targetX = st.x;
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

    // 바나나 동기화 (아이템전)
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
        mesh.position.set(b.x, 0, b.z);
        raceScene.add(mesh);
        activeBananas.set(bid, { mesh, x: b.x, z: b.z, owner: b.owner, createdAt: b.ts || 0 });
      });

      // 미사일 피격 이벤트 동기화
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
      const humanRacers = allRacers.filter(r => !r.isBot);
      const finishedHumans = humanRacers.filter(r => r.finishedAt > 0);
      const anyFinished = allRacers.some(r => r.finishedAt > 0);

      if (anyFinished && !g.firstFinishedAt) {
        await update(ref(db, `game2/raceRooms/${currentRoomId}/game`), { firstFinishedAt: now });
        return;
      }

      // 모든 인간 플레이어가 완주하거나, 1등 완주 후 15초 경과 시 경기 종료
      const allHumansDone = humanRacers.length > 0 && finishedHumans.length >= humanRacers.length;
      const retireTimeout = g.firstFinishedAt > 0 && (now - g.firstFinishedAt >= 15000);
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
          finishMs: r.finishedAt > 0 ? Math.max(0, r.finishedAt - g.startAt) : 0,
          progress: Number(r.progress.toFixed(3))
        }));
        await update(roomRef, {
          'meta/status': 'finished',
          'game/results': results
        });
      }
    }, 350);
  }

  // =========================================================
  // 9. 아이템 획득 / 사용 / 피격 처리
  // =========================================================
  function pickWeightedItem(rank, totalCount) {
    // 1등은 방어·견제 위주, 하위권은 역전 아이템 확률 상승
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
    r.spinTimer = 1.25;
    r.speed *= 0.32;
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
      const bx = r.x - Math.sin(r.angle) * 18;
      const bz = r.z - Math.cos(r.angle) * 18;
      if (isMe) { SFX.banana(); showToast('🍌 바나나 설치!', 1100); }
      if (currentRoomId) {
        push(ref(db, `game2/raceRooms/${currentRoomId}/raceBananas`), {
          x: Number(bx.toFixed(1)),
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
        mMesh.position.set(r.x + Math.sin(r.angle) * 16, 5.5, r.z + Math.cos(r.angle) * 16);
        raceScene.add(mMesh);
        activeMissiles.push({
          mesh: mMesh,
          x: mMesh.position.x,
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
  // 10. AI 봇 주행 로직 (코너 예지 브레이킹 + 공용 F1 물리)
  // =========================================================
  function computeBotInput(bot, myRacer) {
    const lookAheadIdx = (bot.sampleIdx + 10) % TRACK_SAMPLES;
    const farAheadIdx = (bot.sampleIdx + 20) % TRACK_SAMPLES;
    const sNear = trackSamples[lookAheadIdx];
    const sFar = trackSamples[farAheadIdx];

    // 목표 지점 (차선 오프셋 포함)
    const tx = sNear.x + sNear.nx * bot.lane;
    const tz = sNear.z + sNear.nz * bot.lane;
    const desiredAngle = Math.atan2(tx - bot.x, tz - bot.z);

    let diff = desiredAngle - bot.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    // 전방 코너 굴곡도 측정 -> 급코너 진입 전 실제 브레이킹!
    let bend = sFar.angle - trackSamples[bot.sampleIdx].angle;
    while (bend > Math.PI) bend -= Math.PI * 2;
    while (bend < -Math.PI) bend += Math.PI * 2;
    const absBend = Math.abs(bend);

    const left = diff > 0.09;
    const right = diff < -0.09;

    // 가벼운 러버밴딩 (유저와 너무 벌어지지 않게 긴장감 유지)
    let paceCap = bot.skill;
    if (myRacer && myRacer.finishedAt === 0) {
      const gap = bot.progress - myRacer.progress;
      if (gap > 0.14) paceCap *= 0.89;
      else if (gap < -0.14) paceCap *= 1.07;
    }

    const speedRatio = bot.speed / Math.max(0.5, bot.kartData.maxSpeed);
    const needBrake = (absBend > 0.65 && speedRatio > 0.72) || (Math.abs(diff) > 0.85 && speedRatio > 0.65);
    const accel = !needBrake && speedRatio < paceCap;

    return { left, right, accel, brake: needBrake };
  }

  // =========================================================
  // 11. 공용 랩·가드레일·슬립스트림·미니맵 업데이트
  // =========================================================
  function updateRacerTrackLogic(r, dt, nowSrv, raceStarted) {
    const proj = projectToTrack(r.x, r.z, r.sampleIdx);
    r.sampleIdx = proj.sampleIdx;

    // 가드레일 충돌 & 반사
    if (Math.abs(proj.lateral) > WALL_OUTER - 1.5) {
      const sign = Math.sign(proj.lateral) || 1;
      const clampedLat = sign * (WALL_OUTER - 1.5);
      r.x = proj.s.x + proj.s.nx * clampedLat;
      r.z = proj.s.z + proj.s.nz * clampedLat;
      r.speed *= 0.76;

      // 벽에 꽂히지 않게 트랙 정방향으로 부드럽게 유도
      let angDiff = proj.s.angle - r.angle;
      while (angDiff > Math.PI) angDiff -= Math.PI * 2;
      while (angDiff < -Math.PI) angDiff += Math.PI * 2;
      r.angle += angDiff * 0.25;
    }

    // 체크포인트 & 랩 카운트 (지름길/역주행 방지)
    if (raceStarted && r.finishedAt === 0) {
      const t = proj.t;
      if (t > 0.42 && t < 0.68) r.passedS2 = true;
      if (t > 0.68 && t < 0.92 && r.passedS2) r.passedS3 = true;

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
      // 출발 전 그리드 뒤쪽(t > 0.85, lap === 0, passedS2 === false)은 음수 진행도로 처리
      const normT = (r.lap === 0 && !r.passedS2 && t > 0.8) ? (t - 1.0) : t;
      r.progress = r.lap + normT;
    }

    // F1 슬립스트림 계산 (앞차 뒤 16~90유닛 직선 추종 시 자동 가속)
    let drafting = false;
    if (raceStarted && r.finishedAt === 0 && r.speed > 0.95 && r.spinTimer <= 0) {
      const fx = Math.sin(r.angle);
      const fz = Math.cos(r.angle);
      for (const other of racers.values()) {
        if (other === r) continue;
        const dx = other.x - r.x;
        const dz = other.z - r.z;
        const fwdDist = dx * fx + dz * fz;
        if (fwdDist > 16 && fwdDist < 90) {
          const latDist = Math.abs(dx * fz - dz * fx);
          if (latDist < 12) {
            drafting = true;
            break;
          }
        }
      }
    }
    if (drafting) {
      r.slipstream = Math.min(1, r.slipstream + dt * 1.7);
    } else {
      r.slipstream = Math.max(0, r.slipstream - dt * 1.9);
    }

    return proj;
  }

  function resolveKartToKartCollisions(myRacer) {
    const arr = Array.from(racers.values());
    for (let i = 0; i < arr.length; i++) {
      for (let j = i + 1; j < arr.length; j++) {
        const a = arr[i];
        const b = arr[j];
        const dx = a.x - b.x;
        const dz = a.z - b.z;
        const dist = Math.hypot(dx, dz);
        const minDist = 17.5;
        if (dist > 0.01 && dist < minDist) {
          const push = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const nz = dz / dist;
          if (a === myRacer || a.isBot) { a.x += nx * push; a.z += nz * push; a.speed *= 0.95; }
          if (b === myRacer || b.isBot) { b.x -= nx * push; b.z -= nz * push; b.speed *= 0.95; }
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

    const pad = 12;
    const spanX = Math.max(1, maxTX - minTX);
    const spanZ = Math.max(1, maxTZ - minTZ);
    const scale = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanZ);
    const ox = (W - spanX * scale) * 0.5;
    const oz = (H - spanZ * scale) * 0.5;

    const toMX = x => ox + (x - minTX) * scale;
    const toMZ = z => oz + (z - minTZ) * scale;

    // 서킷 외곽선
    ctx.beginPath();
    trackSamples.forEach((s, idx) => {
      const mx = toMX(s.x);
      const mz = toMZ(s.z);
      if (idx === 0) ctx.moveTo(mx, mz);
      else ctx.lineTo(mx, mz);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.lineWidth = 6;
    ctx.stroke();

    // 출발선 표시
    const s0 = trackSamples[0];
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(toMX(s0.x) - 3, toMZ(s0.z) - 3, 6, 6);

    // 레이서 점 표시
    const myNick = getNickname();
    racers.forEach(r => {
      const mx = toMX(r.x);
      const mz = toMZ(r.z);
      ctx.beginPath();
      ctx.arc(mx, mz, r.nick === myNick ? 5 : 3.6, 0, Math.PI * 2);
      ctx.fillStyle = r.nick === myNick ? '#fde047' : (r.isBot ? '#38bdf8' : '#fb7185');
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });
  }

  // =========================================================
  // 12. 매 프레임 60fps 메인 레이스 틱 (main.js에서 호출)
  // =========================================================
  function tick(dt, timeSec) {
    if (activeView !== 'playing' || !roomData?.game) return;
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
      // 3.8초 -> 0.5초 간격으로 1..5번 빨간불 점등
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

    // 3) 각 레이서 물리 & 상태 업데이트
    let myProj = null;
    racers.forEach(r => {
      if (r.turboTimer > 0) r.turboTimer = Math.max(0, r.turboTimer - dt);
      if (r.shieldTimer > 0) r.shieldTimer = Math.max(0, r.shieldTimer - dt);
      if (r.magnetTimer > 0) r.magnetTimer = Math.max(0, r.magnetTimer - dt);
      if (r.spinTimer > 0) {
        r.spinTimer = Math.max(0, r.spinTimer - dt);
        r.spinVisualAngle += dt * 16;
      } else {
        r.spinVisualAngle = 0;
      }

      if (r === myRacer) {
        if (raceStarted) {
          const curProj = projectToTrack(r.x, r.z, r.sampleIdx);
          const inp = r.finishedAt > 0
            ? computeBotInput(r, null) // 완주 후에는 크루징 오토주행
            : raceInput;
          stepKartPhysics(r, r.kartData, inp, dt, { surface: curProj.surface });
          myProj = updateRacerTrackLogic(r, dt, nowSrv, true);
        } else {
          myProj = projectToTrack(r.x, r.z, r.sampleIdx);
        }
      } else if (r.isBot && isHost) {
        if (raceStarted) {
          const curProj = projectToTrack(r.x, r.z, r.sampleIdx);
          const botInp = computeBotInput(r, myRacer);
          stepKartPhysics(r, r.kartData, botInp, dt, { surface: curProj.surface });
          updateRacerTrackLogic(r, dt, nowSrv, true);

          if (isItem && r.heldItem && r.finishedAt === 0) {
            r.botItemDelay -= dt;
            if (r.botItemDelay <= 0) {
              useItemForRacer(r);
              r.botItemDelay = 2.5 + Math.random() * 2.5;
            }
          }
        }
      } else {
        // 원격 멀티플레이어 / 클라이언트가 보는 호스트 봇 부드러운 보간
        const k = Math.min(1, dt * 11);
        r.x += (r.targetX - r.x) * k;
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

    // 4) 아이템 박스 회전 & 획득 / 바나나 충돌 / 유도 미사일 추적
    if (isItem) {
      itemBoxes.forEach(box => {
        if (box.respawnAt > 0 && nowPerf >= box.respawnAt) {
          box.respawnAt = 0;
          box.mesh.visible = true;
        }
        if (!box.mesh.visible) return;
        box.mesh.rotation.y += dt * 2.4;
        box.mesh.position.y = 6.2 + Math.sin(timeSec * 3.5 + box.x) * 1.1;

        racers.forEach(r => {
          if (r !== myRacer && !(r.isBot && isHost)) return;
          if (!box.mesh.visible || r.finishedAt > 0) return;
          if (Math.hypot(r.x - box.x, r.z - box.z) < 12.5) {
            box.mesh.visible = false;
            box.respawnAt = nowPerf + 4000;
            if (!r.heldItem) {
              const ranked = getSortedRankList();
              const rankNum = ranked.findIndex(x => x.nick === r.nick) + 1;
              const picked = pickWeightedItem(rankNum, ranked.length);
              if (r === myRacer && itemRouletteEndAt === 0) {
                SFX.itemPick();
                itemRoulettePending = picked;
                itemRouletteEndAt = nowPerf + 680;
              } else if (r.isBot) {
                r.heldItem = picked;
                r.botItemDelay = 1.6 + Math.random() * 2.2;
              }
            }
          }
        });
      });

      // 바나나 충돌 체크
      for (const [bid, b] of activeBananas.entries()) {
        b.mesh.rotation.y += dt * 2;
        if (myRacer && myRacer.finishedAt === 0 && (nowSrv - b.createdAt > 700 || b.owner !== nick)) {
          if (Math.hypot(myRacer.x - b.x, myRacer.z - b.z) < 11.5) {
            applyHitToRacer(myRacer, b.owner === nick ? '' : b.owner, '바나나');
            raceScene.remove(b.mesh);
            activeBananas.delete(bid);
            if (currentRoomId) {
              remove(ref(db, `game2/raceRooms/${currentRoomId}/raceBananas/${bid}`)).catch(() => {});
            }
            continue;
          }
        }
        if (isHost) {
          for (const r of racers.values()) {
            if (!r.isBot || r.finishedAt > 0) continue;
            if (nowSrv - b.createdAt <= 700 && b.owner === r.nick) continue;
            if (Math.hypot(r.x - b.x, r.z - b.z) < 11.5) {
              applyHitToRacer(r, b.owner, '바나나');
              raceScene.remove(b.mesh);
              activeBananas.delete(bid);
              if (currentRoomId) {
                remove(ref(db, `game2/raceRooms/${currentRoomId}/raceBananas/${bid}`)).catch(() => {});
              }
              break;
            }
          }
        }
      }

      // 유도 미사일 이동 & 피격
      for (let i = activeMissiles.length - 1; i >= 0; i--) {
        const m = activeMissiles[i];
        m.life -= dt;
        const target = racers.get(m.targetNick);
        if (!target || m.life <= 0) {
          raceScene.remove(m.mesh);
          activeMissiles.splice(i, 1);
          continue;
        }
        const dx = target.x - m.x;
        const dz = target.z - m.z;
        const dist = Math.hypot(dx, dz) || 1;
        const speed = 225 * dt;
        m.x += (dx / dist) * speed;
        m.z += (dz / dist) * speed;
        m.angle = Math.atan2(dx, dz);
        m.mesh.position.set(m.x, 5.5, m.z);
        m.mesh.rotation.y = m.angle;

        if (dist < 13.5) {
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
          spawnRaceParticle(m.x, 7, m.z, '#ef4444', 2.4);
          raceScene.remove(m.mesh);
          activeMissiles.splice(i, 1);
        }
      }
    }

    // 5) 3D 카트 모델 트랜스폼 + 배기구/터보 파티클 + 자석 빔
    particleTimer += dt;
    const emitPuff = particleTimer >= 0.065;
    if (emitPuff) particleTimer = 0;

    racers.forEach(r => {
      r.mesh.position.set(r.x, 0, r.z);
      r.mesh.rotation.y = r.angle + r.spinVisualAngle;
      r.mesh.rotation.z = r.bodyRoll;
      r.mesh.rotation.x = r.bodyPitch;
      r.shieldBubble.visible = r.shieldTimer > 0;
      if (r.shieldBubble.visible) {
        r.shieldBubble.rotation.y += dt * 3;
      }

      if (r.mesh.userData?.frontWheels) {
        r.mesh.userData.frontWheels.forEach(w => { w.rotation.y = r.steer * 0.45; });
      }
      if (r.mesh.userData?.steerWheel) {
        r.mesh.userData.steerWheel.rotation.z = r.steer * 0.6;
      }
      if (r.rider?.userData?.head) {
        r.rider.userData.head.rotation.y = r.steer * 0.34;
      }

      if (emitPuff && (r.turboTimer > 0 || r.scrubIntensity > 0.36 || r.slipstream > 0.45)) {
        const px = r.x - Math.sin(r.angle) * 14 + (Math.random() - 0.5) * 2.5;
        const pz = r.z - Math.cos(r.angle) * 14 + (Math.random() - 0.5) * 2.5;
        const pCol = r.turboTimer > 0 ? '#f97316' : (r.slipstream > 0.45 ? '#38bdf8' : '#cbd5e1');
        spawnRaceParticle(px, 4.2, pz, pCol, r.turboTimer > 0 ? 1.5 : 1.0);
      }
    });

    // 내 자석 빔 시각화
    if (myRacer && myRacer.magnetTimer > 0 && myRacer.magnetTarget && racers.has(myRacer.magnetTarget)) {
      const tgt = racers.get(myRacer.magnetTarget);
      const posAttr = magnetBeam.geometry.attributes.position;
      posAttr.setXYZ(0, myRacer.x, 8, myRacer.z);
      posAttr.setXYZ(1, tgt.x, 8, tgt.z);
      posAttr.needsUpdate = true;
      magnetBeam.visible = true;
    } else {
      magnetBeam.visible = false;
    }

    // 파티클 갱신
    for (let i = raceParticles.length - 1; i >= 0; i--) {
      const p = raceParticles[i];
      p.life -= dt * 1.8;
      p.mesh.position.y += dt * 6;
      p.mesh.scale.addScalar(dt * 1.4);
      p.mesh.material.opacity = Math.max(0, p.life * 0.7);
      if (p.life <= 0) {
        raceScene.remove(p.mesh);
        p.mesh.material.dispose();
        raceParticles.splice(i, 1);
      }
    }

    // 6) Firebase 위치 동기화 (본인 65ms + 호스트 AI 봇 95ms)
    if (currentRoomId && myRacer && nowPerf - lastStateSentAt >= 65) {
      lastStateSentAt = nowPerf;
      set(ref(db, `game2/raceRooms/${currentRoomId}/raceState/${nick}`), {
        x: Number(myRacer.x.toFixed(1)),
        z: Number(myRacer.z.toFixed(1)),
        angle: Number(myRacer.angle.toFixed(3)),
        speed: Number(myRacer.speed.toFixed(2)),
        steer: Number(myRacer.steer.toFixed(2)),
        lap: myRacer.lap,
        progress: Number(myRacer.progress.toFixed(4)),
        finishedAt: myRacer.finishedAt || 0,
        shield: myRacer.shieldTimer > 0,
        turbo: myRacer.turboTimer > 0,
        spin: myRacer.spinTimer > 0
      }).catch(() => {});
    }
    if (currentRoomId && isHost && Object.keys(roomData.players || {}).length > 1 && nowPerf - lastBotSentAt >= 95) {
      lastBotSentAt = nowPerf;
      const botPatch = {};
      racers.forEach(r => {
        if (!r.isBot) return;
        botPatch[`raceState/${r.nick}`] = {
          x: Number(r.x.toFixed(1)),
          z: Number(r.z.toFixed(1)),
          angle: Number(r.angle.toFixed(3)),
          speed: Number(r.speed.toFixed(2)),
          steer: Number(r.steer.toFixed(2)),
          lap: r.lap,
          progress: Number(r.progress.toFixed(4)),
          finishedAt: r.finishedAt || 0,
          shield: r.shieldTimer > 0,
          turbo: r.turboTimer > 0,
          spin: r.spinTimer > 0
        };
      });
      if (Object.keys(botPatch).length > 0) {
        update(roomRef, botPatch).catch(() => {});
      }
    }

    // 7) 내 HUD (순위 · 랩 · 속도계 · 역주행 · 슬립스트림 · 엔진음 · 카메라 FOV)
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

      // 슬립스트림 UI
      const showSlip = myRacer.slipstream > 0.25 && myRacer.finishedAt === 0;
      slipBadgeEl.style.display = showSlip ? 'block' : 'none';
      slipVignette.style.opacity = myRacer.turboTimer > 0
        ? '0.85'
        : (showSlip ? String((myRacer.slipstream * 0.65).toFixed(2)) : '0');

      // 역주행 경고
      if (myProj && raceStarted && myRacer.finishedAt === 0 && myRacer.speed > 0.35) {
        const dot = Math.sin(myRacer.angle) * myProj.s.tx + Math.cos(myRacer.angle) * myProj.s.tz;
        wrongWayEl.style.display = dot < -0.35 ? 'block' : 'none';
      } else {
        wrongWayEl.style.display = 'none';
      }

      // 엔진 사운드 & F1 동적 시야각(FOV)
      const speedNorm = Math.min(1.2, Math.abs(myRacer.speed) / Math.max(0.5, myRacer.kartData.maxSpeed));
      updateEngineAudio(speedNorm, myRacer.turboTimer > 0, myRacer.slipstream, raceStarted && myRacer.finishedAt === 0);

      const baseFov = computeRaceFov(raceCamera.aspect, 54);
      const targetFov = baseFov + speedNorm * 6 + (myRacer.turboTimer > 0 ? 9 : 0) + myRacer.slipstream * 5;
      raceCamera.fov += (targetFov - raceCamera.fov) * Math.min(1, dt * 6);
      raceCamera.updateProjectionMatrix();

      // F1 후방 레이싱 추적 카메라
      const backDist = 50 + Math.abs(myRacer.speed) * 3.2;
      const camX = myRacer.x - Math.sin(myRacer.angle) * backDist;
      const camY = 33 + (myRacer.turboTimer > 0 ? -2 : 0);
      const camZ = myRacer.z - Math.cos(myRacer.angle) * backDist;
      const lookX = myRacer.x + Math.sin(myRacer.angle) * 24;
      const lookY = 8;
      const lookZ = myRacer.z + Math.cos(myRacer.angle) * 24;

      const camLerp = Math.min(1, dt * 8.5);
      raceCamera.position.x += (camX - raceCamera.position.x) * camLerp;
      raceCamera.position.y += (camY - raceCamera.position.y) * camLerp;
      raceCamera.position.z += (camZ - raceCamera.position.z) * camLerp;
      camCurrentLook.lerp(new THREE.Vector3(lookX, lookY, lookZ), Math.min(1, dt * 11));
      raceCamera.lookAt(camCurrentLook);
    }

    drawMinimap();
    renderer.render(raceScene, raceCamera);
  }

  // =========================================================
  // 13. 최종 결과 & 코인 보상 정산
  // =========================================================
  function formatRaceTime(ms) {
    if (!ms || ms <= 0) return '리타이어';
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

    resultTitleEl.textContent = isItem ? '🎁 아이템전 레이스 결과' : '🏎️ 스피드전 레이스 결과';
    resultListEl.innerHTML = '';

    results.forEach(row => {
      const div = document.createElement('div');
      div.className = 'res-row' + (row.nick === nick ? ' is-me' : '');
      const medal = row.rank === 1 ? '🥇' : (row.rank === 2 ? '🥈' : (row.rank === 3 ? '🥉' : `${row.rank}위`));
      const kart = getKartById(row.kartId);
      const botTag = row.isBot ? '<span class="res-bot-tag">AI</span>' : '';
      div.innerHTML = `
        <span class="res-rank">${medal}</span>
        <div class="res-avatar">${renderAvatarSVG(row.avatar, row.rank === 1 ? 'happy' : 'idle')}</div>
        <span class="res-nick">${botTag}${escapeHtml(row.nick)}<small class="res-kart-sub">${escapeHtml(kart.name)}</small></span>
        <span class="res-score">${formatRaceTime(row.finishMs)}</span>
      `;
      resultListEl.appendChild(div);
    });

    const myEntry = results.find(r => r.nick === nick);
    const myRank = myEntry ? myEntry.rank : results.length;
    const baseCoins = myRank === 1 ? 250 : (myRank === 2 ? 160 : (myRank === 3 ? 100 : 60));
    const humanCount = Object.keys(roomData.players || {}).length;
    const multiBonus = humanCount >= 2 ? 50 : 0;
    const earnedCoins = baseCoins + multiBonus;

    resultCoinEl.textContent = `+${earnedCoins.toLocaleString()} 코인 획득!`;

    const matchKey = `${currentRoomId}_${meta.matchId}`;
    if (rewardedMatchKey !== matchKey) {
      rewardedMatchKey = matchKey;
      const profile = getProfile();
      const nextMoney = (profile.money || 0) + earnedCoins;
      const nextWins = (profile.winCount || 0) + (myRank === 1 ? 1 : 0);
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
