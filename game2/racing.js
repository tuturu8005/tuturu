import * as THREE from 'three';
import {
  ref, set, update, remove, push, onValue, off, onDisconnect, get
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";
import { db, getServerNow, updateUserProfile } from './firebase.js';
import { renderAvatarSVG } from './avatar2d.js';
import {
  createToonMat,
  addOutlinedMesh,
  buildAvatarModel,
  buildKartModel
} from './models.js';
import {
  KART_CATALOG,
  SPEED_TO_KMH,
  getKartById,
  getKartWheelWorldPoints,
  stepKartPhysics
} from './kartData.js';
import {
  ROAD_HALF,
  WALL_OUTER,
  TRACK_SAMPLES,
  TRACK_LIST,
  getTrackDef,
  pickRandomTrackId,
  buildRaceTrackWorld
} from './raceTracks.js';

const TOTAL_LAPS = 3;
const RETIRE_COUNTDOWN_MS = 10000;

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
  return aspect < 0.9
    ? Math.min(78, 65 / Math.pow(Math.max(0.4, aspect), 0.28))
    : 60;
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
  const waitTrackTagEl = document.getElementById('race-wait-track-tag');
  const waitRuleTagEl  = document.getElementById('race-wait-rule-tag');
  const btnWaitStart   = document.getElementById('btn-race-wait-start');
  const btnWaitReady   = document.getElementById('btn-race-wait-ready');

  const lapPill        = document.getElementById('race-lap-pill');
  const rankPill       = document.getElementById('race-rank-pill');
  const timerPill      = document.getElementById('race-timer-pill');
  const modePill       = document.getElementById('race-mode-pill');
  const btnSfx         = document.getElementById('race-btn-sfx');
  const btnStageLeave  = document.getElementById('race-btn-leave');

  const speedLinesCanvas = document.getElementById('race-speedlines');
  const speedLinesCtx    = speedLinesCanvas.getContext('2d');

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
  // 2. Web Audio 듀얼 엔진음 + 고속 바람소리(Wind Rush) + 타격/점프 효과음
  // =========================================================
  let sfxOn = true;
  let audioCtx = null;
  let engineOsc = null;
  let engineSubOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let windNode = null;
  let windFilter = null;
  let windGain = null;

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

    // 1) 듀얼 레이어 F1 엔진 신스
    engineOsc = ctx.createOscillator();
    engineSubOsc = ctx.createOscillator();
    engineFilter = ctx.createBiquadFilter();
    engineGain = ctx.createGain();
    engineOsc.type = 'sawtooth';
    engineSubOsc.type = 'triangle';
    engineOsc.frequency.setValueAtTime(68, ctx.currentTime);
    engineSubOsc.frequency.setValueAtTime(136, ctx.currentTime);
    engineFilter.type = 'lowpass';
    engineFilter.frequency.setValueAtTime(260, ctx.currentTime);
    engineGain.gain.setValueAtTime(0.0001, ctx.currentTime);

    engineOsc.connect(engineFilter);
    engineSubOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    engineSubOsc.start();

    // 2) 100km/h+ 고속 바람소리(화이트 노이즈 밴드패스)
    const bufSize = ctx.sampleRate * 1.5;
    const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    windNode = ctx.createBufferSource();
    windNode.buffer = noiseBuf;
    windNode.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(520, ctx.currentTime);
    windFilter.Q.setValueAtTime(0.9, ctx.currentTime);
    windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    windNode.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    windNode.start();
  }

  function updateEngineAudio(kmh, speedNorm, boostActive, slipstream, isRacing) {
    if (!sfxOn || !isRacing) {
      if (engineGain && audioCtx) engineGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.05);
      if (windGain && audioCtx) windGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.05);
      return;
    }
    if (!engineOsc) startEngineAudio();
    if (!engineOsc || !audioCtx) return;
    const now = audioCtx.currentTime;
    const baseFreq = 64 + speedNorm * 142 + (boostActive ? 42 : 0) + slipstream * 20;
    const cutoff = 240 + speedNorm * 680 + (boostActive ? 380 : 0);
    const vol = 0.017 + speedNorm * 0.030 + (boostActive ? 0.014 : 0);
    engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
    engineSubOsc.frequency.setTargetAtTime(baseFreq * 2.01, now, 0.05);
    engineFilter.frequency.setTargetAtTime(cutoff, now, 0.05);
    engineGain.gain.setTargetAtTime(vol, now, 0.06);

    // 75 km/h 이상부터 바람 가르는 소리(Wind Rush)가 웅장하게 올라옴!
    if (windGain && windFilter) {
      const windLevel = Math.max(0, Math.min(1, (kmh - 70) / 85)) + (boostActive ? 0.35 : 0);
      windFilter.frequency.setTargetAtTime(420 + windLevel * 760, now, 0.08);
      windGain.gain.setTargetAtTime(Math.min(0.055, windLevel * 0.036), now, 0.08);
    }
  }

  function stopEngineAudio() {
    [engineOsc, engineSubOsc, windNode].forEach(n => {
      if (n) {
        try { n.stop(); } catch {}
        try { n.disconnect(); } catch {}
      }
    });
    engineOsc = null;
    engineSubOsc = null;
    engineFilter = null;
    engineGain = null;
    windNode = null;
    windFilter = null;
    windGain = null;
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
    thump(strength = 1.0, kind = 'wall') {
      if (!sfxOn) return;
      const ctx = unlockAudio();
      if (!ctx) return;
      const t0 = ctx.currentTime;
      const s = Math.max(0.45, Math.min(1.6, strength));
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'kart' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(kind === 'kart' ? (155 + s * 35) : (125 + s * 25), t0);
      osc.frequency.exponentialRampToValueAtTime(38, t0 + 0.14);
      gain.gain.setValueAtTime(Math.min(0.32, 0.16 * s), t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.17);
      if (kind === 'kart') tone(280 + s * 60, 0.06, 'square', Math.min(0.12, 0.06 * s), 0);
    },
    jumpWhoosh() {
      if (!sfxOn) return;
      const ctx = unlockAudio();
      if (!ctx) return;
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, t0);
      osc.frequency.exponentialRampToValueAtTime(860, t0 + 0.35);
      gain.gain.setValueAtTime(0.16, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.42);
    },
    fallSplash() {
      tone(420, 0.16, 'sine', 0.16, 0.0);
      tone(240, 0.22, 'sawtooth', 0.16, 0.14);
      tone(95,  0.34, 'sawtooth', 0.2,  0.32);
    },
    lightBeep()  { tone(440, 0.14, 'square', 0.12, 0); },
    goBeep()     { tone(880, 0.36, 'triangle', 0.2, 0); tone(1174, 0.36, 'triangle', 0.16, 0.05); },
    retireTick(urgent) { tone(urgent ? 920 : 580, urgent ? 0.16 : 0.09, 'square', urgent ? 0.15 : 0.1, 0); },
    lapBell()    { tone(660, 0.12, 'triangle', 0.16, 0); tone(990, 0.24, 'triangle', 0.18, 0.1); },
    padBoost()   { tone(480, 0.1, 'triangle', 0.16, 0); tone(760, 0.14, 'triangle', 0.18, 0.06); tone(1120, 0.2, 'sine', 0.16, 0.12); },
    shortcutWin(){ tone(587, 0.1, 'triangle', 0.16, 0); tone(880, 0.12, 'triangle', 0.18, 0.08); tone(1318, 0.25, 'triangle', 0.2, 0.16); },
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
  // 3. 멀티 트랙 씬 캐시 & 카메라
  // =========================================================
  const trackCache = new Map();
  let curTrack = null;

  function ensureTrackLoaded(trackId) {
    const id = getTrackDef(trackId).id;
    if (curTrack && curTrack.def.id === id) return curTrack;
    clearRacers();
    clearAllHazards();
    let world = trackCache.get(id);
    if (!world) {
      world = buildRaceTrackWorld(id);
      trackCache.set(id, world);
    }
    curTrack = world;
    // 자석 빔을 현재 씬에 연결
    curTrack.scene.add(magnetBeam);
    return curTrack;
  }

  const initAspect = (window.innerWidth || 1) / (window.innerHeight || 1);
  const raceCamera = new THREE.PerspectiveCamera(computeRaceFov(initAspect), initAspect, 4, 1450);

  let camYaw = 0;
  let camDist = 31;
  let camHeight = 18.5;
  let camHitThump = 0;
  let camHitDirX = 0;
  let camHitDirZ = 0;

  // 2D 라디얼 스피드라인 (100+ km/h 속도감 핵심!)
  const speedStreaks = Array.from({ length: 28 }, (_, i) => ({
    angle: (i / 28) * Math.PI * 2 + Math.random() * 0.18,
    phase: Math.random(),
    speed: 1.4 + Math.random() * 1.4,
    width: 1.4 + Math.random() * 1.8
  }));

  function drawSpeedLines(kmh, boostActive, slipstream, dt) {
    const W = speedLinesCanvas.width;
    const H = speedLinesCanvas.height;
    const ctx = speedLinesCtx;
    ctx.clearRect(0, 0, W, H);

    // 80 km/h부터 서서히 나타나고 110+ / 부스트 시 강력하게 뻗어나감
    const raw = Math.max(0, (kmh - 78) / 72) + (boostActive ? 0.55 : 0) + slipstream * 0.42;
    const intensity = Math.min(1, raw);
    if (intensity <= 0.03) return;

    const cx = W * 0.5;
    const cy = H * 0.46;
    const maxR = Math.hypot(cx, cy);

    ctx.save();
    speedStreaks.forEach((st, idx) => {
      st.phase = (st.phase + dt * st.speed * (1.2 + intensity * 1.8)) % 1;
      const innerR = maxR * (0.46 - intensity * 0.10 + st.phase * 0.18);
      const outerR = innerR + maxR * (0.18 + intensity * 0.24);
      const cosA = Math.cos(st.angle);
      const sinA = Math.sin(st.angle);

      const alpha = Math.sin(st.phase * Math.PI) * intensity * (boostActive ? 0.72 : 0.48);
      ctx.strokeStyle = boostActive
        ? (idx % 2 === 0 ? `rgba(56, 189, 248, ${alpha.toFixed(2)})` : `rgba(253, 224, 71, ${alpha.toFixed(2)})`)
        : (slipstream > 0.25 ? `rgba(125, 211, 252, ${alpha.toFixed(2)})` : `rgba(255, 255, 255, ${alpha.toFixed(2)})`);
      ctx.lineWidth = st.width * (0.8 + intensity * 0.6);
      ctx.beginPath();
      ctx.moveTo(cx + cosA * innerR, cy + sinA * innerR);
      ctx.lineTo(cx + cosA * outerR, cy + sinA * outerR);
      ctx.stroke();
    });
    ctx.restore();
  }

  // =========================================================
  // 4. 바나나 / 미사일 / 스파크 & 파티클
  // =========================================================
  const activeBananas = new Map();
  const activeMissiles = [];
  const raceParticles = [];
  const puffGeo = new THREE.SphereGeometry(0.95, 6, 6);

  const magnetLineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const magnetLineMat = new THREE.LineBasicMaterial({ color: 0xc084fc });
  const magnetBeam = new THREE.Line(magnetLineGeo, magnetLineMat);
  magnetBeam.visible = false;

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
    if (!curTrack) return;
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
    const mesh = new THREE.Mesh(puffGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(size);
    curTrack.scene.add(mesh);
    raceParticles.push({ scene: curTrack.scene, mesh, vx, vy, vz, life, maxLife: life });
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
    activeBananas.forEach(b => b.scene && b.scene.remove(b.mesh));
    activeBananas.clear();
    while (activeMissiles.length > 0) {
      const m = activeMissiles.pop();
      if (m.scene) m.scene.remove(m.mesh);
    }
    while (raceParticles.length > 0) {
      const p = raceParticles.pop();
      if (p.scene) p.scene.remove(p.mesh);
      p.mesh.material.dispose();
    }
    magnetBeam.visible = false;
  }

  // =========================================================
  // 5. 레이서 3D 엔티티 관리 (0.50x 초컴팩트 카트 + 귀여운 캐릭터)
  // =========================================================
  const racers = new Map();

  function clearRacers() {
    racers.forEach(r => r.scene && r.scene.remove(r.mesh));
    racers.clear();
  }

  function createRacerMesh(kartData, avatarCfg) {
    const mesh = buildKartModel(kartData);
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
    if (!curTrack) return;
    clearRacers();
    clearAllHazards();

    const g = roomData?.game;
    const gridList = g?.grid || [];
    const { samples, totalTrackLen, scene } = curTrack;

    gridList.forEach((entry, slotIdx) => {
      const kartData = getKartById(entry.kartId);
      const { mesh, rider, shieldBubble } = createRacerMesh(kartData, entry.avatar);

      const row = Math.floor(slotIdx / 2);
      const col = slotIdx % 2 === 0 ? -1 : 1;
      const backDist = 12 + row * 19 + (col > 0 ? 5 : 0);
      const latOffset = col * 8.0;
      const backIdx = (TRACK_SAMPLES - Math.round(backDist / (totalTrackLen / TRACK_SAMPLES)) + TRACK_SAMPLES) % TRACK_SAMPLES;
      const sp = samples[backIdx];

      const sx = sp.x + sp.nx * latOffset;
      const sz = sp.z + sp.nz * latOffset;
      const sy = sp.y;

      mesh.position.set(sx, sy, sz);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = sp.angle;
      scene.add(mesh);

      racers.set(entry.nick, {
        nick: entry.nick,
        scene,
        isBot: !!entry.isBot,
        skill: entry.skill || 0.97,
        linePrecision: entry.linePrecision || 0.94,
        laneBias: entry.laneBias ?? 0,
        avoidOffset: 0,
        stuckTimer: 0,
        recoverTimer: 0,
        aiShortcutId: null,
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
        activeShortcut: null,
        airborne: false,
        jumpFailed: false,
        fallTimer: 0,
        fallVy: 0,
        respawnIdx: backIdx,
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
      camDist = isPortrait ? 40 : 31;
      camHeight = isPortrait ? 28 : 18.5;
      camHitThump = 0;
      raceCamera.position.set(
        myRacer.x - Math.sin(camYaw) * camDist,
        myRacer.y + camHeight,
        myRacer.z - Math.cos(camYaw) * camDist
      );
      raceCamera.lookAt(
        myRacer.x + Math.sin(camYaw) * (isPortrait ? 42 : 40),
        myRacer.y + (isPortrait ? 2.5 : 4.2),
        myRacer.z + Math.cos(camYaw) * (isPortrait ? 42 : 40)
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
  // 7. 방 목록 / 대기방 / 멀티플레이 상태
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
      speedLinesCtx.clearRect(0, 0, speedLinesCanvas.width, speedLinesCanvas.height);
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
      roomListEl.innerHTML = `<div class="empty-room-msg">열려 있는 레이스 방이 없습니다.<br>3개 서킷 중 원하는 맵을 골라 혼자 프로 AI와 달리거나 친구와 대결해보세요!</div>`;
      return;
    }
    entries.forEach(([id, r]) => {
      const pCount = Object.keys(r.players || {}).length;
      const maxP = r.meta.maxPlayers || 6;
      const isPlaying = r.meta.status === 'playing';
      const modeText = r.meta.mode === 'item' ? '🎁 아이템전' : '🏎️ 스피드전';
      const trackLabel = r.meta.trackId === 'random' ? '🎲 랜덤 트랙' : getTrackDef(r.meta.trackId).name;
      const card = document.createElement('div');
      card.className = 'room-card';
      card.innerHTML = `
        <div class="room-card-info">
          <div class="room-card-title">${escapeHtml(r.meta.title || '그랑프리 레이스')}</div>
          <div class="room-card-sub">${modeText} · ${trackLabel} · 방장: ${escapeHtml(r.meta.host)} · ${pCount}/${maxP}명</div>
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
    const trackId = document.getElementById('select-race-track')?.value || 'village_fingers';
    const trackShort = trackId === 'random' ? '랜덤 서킷' : getTrackDef(trackId).shortName;
    const roomId = 'rc_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

    const payload = {
      meta: {
        title: titleInput || `${nick}의 ${trackShort} GP`,
        host: nick,
        mode,
        trackId,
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
    const trackInfo = meta.trackId === 'random'
      ? { name: '🎲 랜덤 서킷', tag: '빌리지 · 화산 용암 · 네온 시티 중 무작위 추첨!' }
      : getTrackDef(meta.trackId);

    waitTitleEl.textContent = meta.title;
    waitInfoEl.textContent = `${isItem ? '🎁 아이템전' : '🏎️ 스피드전'} · ${trackInfo.name} · 3바퀴 · ${entries.length}/${maxP}명`;
    if (waitTrackTagEl) waitTrackTagEl.textContent = `${trackInfo.name} (3바퀴)`;
    if (waitRuleTagEl) waitRuleTagEl.textContent = `⚡ ${trackInfo.tag}`;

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

    const resolvedTrackId = roomData.meta.trackId === 'random'
      ? pickRandomTrackId()
      : getTrackDef(roomData.meta.trackId).id;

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
        trackId: resolvedTrackId,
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
    const trackId = g.trackId || roomData.meta?.trackId || 'village_fingers';

    ensureTrackLoaded(trackId);
    modePill.textContent = `${curTrack.def.shortName} · ${isItem ? '🎁 아이템' : '🏎️ 스피드'}`;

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
      curTrack.itemBoxes.forEach(b => {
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

    if (isItem && curTrack) {
      const remoteBananas = roomData.raceBananas || {};
      for (const [bid, b] of activeBananas.entries()) {
        if (!remoteBananas[bid]) {
          b.scene.remove(b.mesh);
          activeBananas.delete(bid);
        }
      }
      Object.entries(remoteBananas).forEach(([bid, b]) => {
        if (activeBananas.has(bid)) return;
        const mesh = buildBananaMesh();
        const by = typeof b.y === 'number' ? b.y : curTrack.projectToTrack(b.x, b.z).y;
        mesh.position.set(b.x, by, b.z);
        curTrack.scene.add(mesh);
        activeBananas.set(bid, { scene: curTrack.scene, mesh, x: b.x, y: by, z: b.z, owner: b.owner, createdAt: b.ts || 0 });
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
  // 9. 아이템 / 피격 / 카메라 쿵 임펄스
  // =========================================================
  function triggerCameraThump(nx, nz, power = 1.0) {
    const len = Math.hypot(nx, nz) || 1;
    camHitDirX = nx / len;
    camHitDirZ = nz / len;
    camHitThump = Math.min(2.2, Math.max(camHitThump, power * 1.25));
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
    if (!r || r.finishedAt > 0 || r.fallTimer > 0) return;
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
      triggerCameraThump(Math.cos(r.angle), -Math.sin(r.angle), 1.4);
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
    if (!r || !r.heldItem || r.finishedAt > 0 || r.fallTimer > 0 || !curTrack) return;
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
        curTrack.scene.add(mMesh);
        activeMissiles.push({
          scene: curTrack.scene,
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
  // 10. 프로 고도화 AI (최적 레코드라인 + 브레이킹 + 지름길 판단 + 회피/복구)
  // =========================================================
  function computeBotInput(bot, myRacer, dt) {
    if (!curTrack || bot.fallTimer > 0) return { steerAnalog: 0, accel: false, brake: false };
    const { samples, boostPads, shortcuts } = curTrack;

    // 이미 지름길 주행 중이면 지름길 중심선 정밀 추종!
    if (bot.activeShortcut) {
      const sc = bot.activeShortcut;
      const along = (bot.x - sc.x1) * sc.dx + (bot.z - sc.z1) * sc.dz;
      const targetAlong = Math.min(sc.length + 12, along + 28);
      const tx = sc.x1 + sc.dx * targetAlong;
      const tz = sc.z1 + sc.dz * targetAlong;
      const desAng = Math.atan2(tx - bot.x, tz - bot.z);
      let diff = desAng - bot.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      return {
        steerAnalog: Math.max(-1, Math.min(1, diff * 2.5)),
        accel: true,
        brake: false
      };
    }

    const sCur = samples[bot.sampleIdx];
    const latCur = (bot.x - sCur.x) * sCur.nx + (bot.z - sCur.z) * sCur.nz;

    // 자가 복구 체크
    const headingDot = Math.sin(bot.angle) * sCur.tx + Math.cos(bot.angle) * sCur.tz;
    if (bot.speed < 0.28 && bot.spinTimer <= 0) {
      bot.stuckTimer += dt;
      if (bot.stuckTimer > 0.72) {
        bot.recoverTimer = 0.5;
        bot.stuckTimer = 0;
      }
    } else {
      bot.stuckTimer = Math.max(0, bot.stuckTimer - dt * 2);
    }

    if (bot.recoverTimer > 0) {
      bot.recoverTimer = Math.max(0, bot.recoverTimer - dt);
      return { steerAnalog: latCur > 0 ? 1 : -1, accel: false, brake: true };
    }
    if (headingDot < 0.15) {
      let dBack = sCur.angle - bot.angle;
      while (dBack > Math.PI) dBack -= Math.PI * 2;
      while (dBack < -Math.PI) dBack += Math.PI * 2;
      return { steerAnalog: dBack >= 0 ? 1 : -1, accel: true, brake: false };
    }

    // 에이스 AI(뒤처졌을 때) 가끔 하이리스크 지름길 진입 시도!
    if (myRacer && bot.skill >= 0.99 && bot.progress < myRacer.progress - 0.04) {
      for (const sc of shortcuts) {
        const distToEntry = (sc.entryIdx - bot.sampleIdx + TRACK_SAMPLES) % TRACK_SAMPLES;
        if (distToEntry >= 1 && distToEntry <= 10) {
          const tx = sc.x1 + sc.dx * 16;
          const tz = sc.z1 + sc.dz * 16;
          const desAng = Math.atan2(tx - bot.x, tz - bot.z);
          let diff = desAng - bot.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          return { steerAnalog: Math.max(-1, Math.min(1, diff * 2.2)), accel: true, brake: false };
        }
      }
    }

    let desiredAvoid = bot.laneBias * (1 - bot.linePrecision * 0.6);
    const fx = Math.sin(bot.angle), fz = Math.cos(bot.angle);
    const isStraight = Math.abs(sCur.curv) < 0.0035;

    for (const pad of boostPads) {
      const dx = pad.x - bot.x, dz = pad.z - bot.z;
      const fwd = dx * fx + dz * fz;
      if (fwd > 6 && fwd < 68 && Math.hypot(dx, dz) < 72) {
        desiredAvoid = pad.lateral - sCur.optLane;
        break;
      }
    }

    for (const other of racers.values()) {
      if (other === bot || other.fallTimer > 0) continue;
      const dx = other.x - bot.x, dz = other.z - bot.z;
      const fwd = dx * fx + dz * fz;
      if (fwd > 5 && fwd < 75) {
        const otherLat = (other.x - sCur.x) * sCur.nx + (other.z - sCur.z) * sCur.nz;
        if (isStraight && fwd > 28 && fwd < 75 && Math.abs(otherLat - latCur) < 12) {
          desiredAvoid = otherLat - sCur.optLane;
          break;
        } else if (fwd <= 30 && Math.abs(otherLat - latCur) < 9.5) {
          const passLane = otherLat > 0 ? Math.max(-ROAD_HALF + 6, otherLat - 12) : Math.min(ROAD_HALF - 6, otherLat + 12);
          desiredAvoid = passLane - sCur.optLane;
          break;
        }
      }
    }

    for (const b of activeBananas.values()) {
      const dx = b.x - bot.x, dz = b.z - bot.z;
      const fwd = dx * fx + dz * fz;
      if (fwd > 4 && fwd < 50) {
        const bLat = (b.x - sCur.x) * sCur.nx + (b.z - sCur.z) * sCur.nz;
        if (Math.abs(bLat - latCur) < 7.5) {
          desiredAvoid = (bLat > 0 ? -ROAD_HALF + 7 : ROAD_HALF - 7) - sCur.optLane;
          break;
        }
      }
    }

    bot.avoidOffset += (desiredAvoid - bot.avoidOffset) * (1 - Math.exp(-5.0 * dt));

    const sLook = samples[(bot.sampleIdx + 3) % TRACK_SAMPLES];
    const targetLane = Math.max(-ROAD_HALF + 5.5, Math.min(ROAD_HALF - 5.5, sLook.optLane * bot.linePrecision + bot.avoidOffset));

    let headErr = sLook.angle - bot.angle;
    while (headErr > Math.PI) headErr -= Math.PI * 2;
    while (headErr < -Math.PI) headErr += Math.PI * 2;

    const ctErr = latCur - targetLane;
    const ctAngle = Math.atan2(ctErr * 0.068, 1.0);
    const ff = (sLook.curv * bot.speed) / Math.max(0.015, bot.kartData.turnRate);

    const steerAnalog = Math.max(-1, Math.min(1, headErr * 2.15 + ctAngle * 1.38 + ff * 0.65));

    let paceMult = bot.skill;
    if (myRacer && myRacer.finishedAt === 0 && bot.finishedAt === 0) {
      const gap = bot.progress - myRacer.progress;
      if (gap > 0.14) paceMult *= 0.93;
      else if (gap < -0.14) paceMult *= 1.06;
    }

    const sSpd = samples[(bot.sampleIdx + 3) % TRACK_SAMPLES];
    const desiredSpeed = bot.kartData.maxSpeed * Math.min(paceMult, sSpd.targetSpeedRatio * (0.96 + bot.linePrecision * 0.06));
    const needBrake = bot.speed > desiredSpeed + 0.12;
    return { steerAnalog, accel: !needBrake, brake: needBrake };
  }

  // =========================================================
  // 11. 하이리스크 지름길 진입/점프/추락 리스폰 + 4바퀴 벽 충돌 + 몸싸움
  // =========================================================
  function triggerShortcutFall(r, sc) {
    r.fallTimer = 1.25;
    r.fallVy = 3.0;
    r.respawnIdx = sc.entryIdx;
    r.activeShortcut = null;
    r.airborne = false;
    r.jumpFailed = false;
    r.speed *= 0.35;
    r.knockVx = 0;
    r.knockVz = 0;
    spawnImpactSparks(r.x, r.y + 1, r.z, false);
    if (r.nick === getNickname()) {
      SFX.fallSplash();
      triggerCameraThump(0, 1, 1.5);
      showToast(`💥 ${sc.hazardText || '지름길 추락!'} 코스로 복귀 중...`, 1450);
    }
  }

  function updateShortcutAndTrack(r, dt, nowSrv, raceStarted) {
    if (!curTrack) return null;
    const { samples, shortcuts, boostPads, isWallOpen, projectToTrack } = curTrack;

    if (r.wallHitCd > 0) r.wallHitCd = Math.max(0, r.wallHitCd - dt);
    if (r.bumpCd > 0) r.bumpCd = Math.max(0, r.bumpCd - dt);
    if (r.padCooldown > 0) r.padCooldown = Math.max(0, r.padCooldown - dt);

    // 0) 지름길 추락 & 드론 리스폰 진행 중
    if (r.fallTimer > 0) {
      r.fallTimer = Math.max(0, r.fallTimer - dt);
      r.fallVy -= 48 * dt;
      r.y += r.fallVy * dt;
      r.spinVisualAngle += dt * 11;
      if (r.fallTimer <= 0) {
        // 안전하게 지름길 직전 메인 트랙 중앙으로 복귀!
        const sp = samples[r.respawnIdx % TRACK_SAMPLES];
        r.x = sp.x;
        r.y = sp.y;
        r.z = sp.z;
        r.angle = sp.angle;
        r.speed = r.kartData.maxSpeed * 0.42;
        r.sampleIdx = sp.idx;
        r.spinVisualAngle = 0;
        r.knockVx = 0;
        r.knockVz = 0;
        r.airborne = false;
      }
      return null;
    }

    // 1) 지름길 진입 체크 (현재 메인 트랙 주행 중일 때)
    if (!r.activeShortcut && raceStarted && r.finishedAt === 0) {
      for (const sc of shortcuts) {
        const along = (r.x - sc.x1) * sc.dx + (r.z - sc.z1) * sc.dz;
        const lat = (r.x - sc.x1) * sc.nx + (r.z - sc.z1) * sc.nz;
        const alignDot = Math.sin(r.angle) * sc.dx + Math.cos(r.angle) * sc.dz;
        if (along >= -2 && along <= 26 && Math.abs(lat) <= sc.halfWidth + 2.8 && alignDot > 0.35) {
          r.activeShortcut = sc;
          r.jumpFailed = false;
          if (sc.type === 'jump') {
            const minSpd = r.kartData.maxSpeed * (sc.minSpeedRatio || 0.56);
            if (r.speed < minSpd) {
              r.jumpFailed = true; // 속도 부족! 점프 실패 예약
            } else {
              r.airborne = true;
              r.speed = Math.max(r.speed, r.kartData.maxSpeed * 1.06);
              if (r.nick === getNickname()) {
                SFX.jumpWhoosh();
                showToast(`🚀 ${sc.name} 점프!`, 1100);
              }
            }
          } else if (r.nick === getNickname()) {
            showToast(`⚠️ ${sc.name} 진입! 떨어지지 마세요!`, 1100);
          }
          break;
        }
      }
    }

    // 2) 지름길 주행 물리 (좁은 외나무다리 / 공중 점프 아크 / 추락 판정)
    if (r.activeShortcut) {
      const sc = r.activeShortcut;
      const along = (r.x - sc.x1) * sc.dx + (r.z - sc.z1) * sc.dz;
      const lat = (r.x - sc.x1) * sc.nx + (r.z - sc.z1) * sc.nz;
      const u = along / sc.length;

      // 뒤로 빠져나간 경우 취소
      if (along < -8) {
        r.activeShortcut = null;
        r.airborne = false;
        r.jumpFailed = false;
      } else if (along >= sc.length - 4) {
        // ★ 지름길 완주 성공! 하이리턴 보너스!
        r.activeShortcut = null;
        r.airborne = false;
        r.jumpFailed = false;
        r.sampleIdx = sc.exitIdx;
        r.padBoostTimer = Math.max(r.padBoostTimer, 1.25);

        // 지름길로 건너뛴 체크포인트 구간 보정 (랩 카운트 절대 누락 방지!)
        const tEntry = sc.entryIdx / TRACK_SAMPLES;
        const tExit = sc.exitIdx / TRACK_SAMPLES;
        if (tEntry <= 0.65 && tExit >= 0.35) r.passedS2 = true;
        if (r.passedS2 && tExit >= 0.65) r.passedS3 = true;
        r.lastT = tExit;
        r.progress = r.lap + tExit;

        if (r.nick === getNickname()) {
          SFX.shortcutWin();
          showToast(`⚡ ${sc.name} 돌파! +부스트!`, 1400);
        }
        return projectToTrack(r.x, r.z, sc.exitIdx);
      } else {
        // 지름길 내부 진행 중
        if (sc.type === 'bridge') {
          r.airborne = false;
          r.y = sc.y1 + (sc.y2 - sc.y1) * u + Math.sin(u * Math.PI) * 2.4;
          r.slopePitch = 0;
          // ★ 하이리스크: 가드레일 없음! 좁은 폭 벗어나면 즉시 추락!
          if (u > 0.05 && u < 0.94 && Math.abs(lat) > sc.halfWidth + 1.4) {
            triggerShortcutFall(r, sc);
            return null;
          }
        } else {
          // 점프대 숏컷
          if (r.jumpFailed && u > 0.24) {
            // 속도 부족으로 점프 실패 추락!
            triggerShortcutFall(r, sc);
            return null;
          }
          if (u > 0.08 && u < 0.92 && Math.abs(lat) > sc.halfWidth + 2.4) {
            // 점프 각도 삐끗해 옆으로 벗어남!
            triggerShortcutFall(r, sc);
            return null;
          }
          r.airborne = u > 0.18 && u < 0.80;
          const arc = Math.sin(Math.max(0, Math.min(1, u)) * Math.PI) * (sc.jumpArc || 16);
          r.y = sc.y1 + (sc.y2 - sc.y1) * u + arc;
          r.slopePitch = -Math.cos(Math.max(0, Math.min(1, u)) * Math.PI) * 0.22;
        }

        // 지름길 진행 중에도 순위 progress가 부드럽게 앞서가도록 보간
        const tInterp = (sc.entryIdx + (sc.exitIdx - sc.entryIdx) * Math.max(0, Math.min(1, u))) / TRACK_SAMPLES;
        r.progress = r.lap + tInterp;
        return null;
      }
    }

    // 3) 메인 트랙 투영 & 높이/경사 추적
    const proj = projectToTrack(r.x, r.z, r.sampleIdx);
    r.sampleIdx = proj.sampleIdx;
    r.y = proj.y;
    r.airborne = false;

    const forwardDot = Math.sin(r.angle) * proj.s.tx + Math.cos(r.angle) * proj.s.tz;
    const targetSlopePitch = -Math.atan(proj.slope * Math.sign(forwardDot || 1));
    r.slopePitch += (targetSlopePitch - r.slopePitch) * (1 - Math.exp(-10 * Math.min(dt, 0.05)));

    // ★ 4바퀴 정밀 외곽 벽 충돌 (지름길 입출구가 열려있는 쪽은 통과 허용!)
    const wallLimit = WALL_OUTER - 1.1;
    const wheels = getKartWheelWorldPoints(r.x, r.z, r.angle);
    let maxPen = 0;
    let worstWheel = null;
    let wallSign = 0;

    for (const w of wheels) {
      const wLat = (w.x - proj.s.x) * proj.s.nx + (w.z - proj.s.z) * proj.s.nz;
      const side = wLat >= 0 ? 1 : -1;
      if (isWallOpen(proj.sampleIdx, side)) continue; // 지름길 게이트 개방!
      const pen = Math.abs(wLat) - wallLimit;
      if (pen > maxPen) {
        maxPen = pen;
        worstWheel = w;
        wallSign = side;
      }
    }

    if (maxPen > 0 && worstWheel) {
      const inX = -wallSign * proj.s.nx;
      const inZ = -wallSign * proj.s.nz;
      r.x += inX * (maxPen + 0.15);
      r.z += inZ * (maxPen + 0.15);

      const vx = Math.sin(r.angle) * r.speed + r.knockVx;
      const vz = Math.cos(r.angle) * r.speed + r.knockVz;
      const impactVn = Math.max(0, -(vx * inX + vz * inZ));

      if (r.wallHitCd <= 0) {
        r.wallHitCd = 0.16;
        const bounce = Math.max(0.75, Math.min(2.6, impactVn * 0.90 + 0.58));
        r.knockVx = inX * bounce;
        r.knockVz = inZ * bounce;
        r.hitRoll = wallSign * Math.min(0.28, 0.14 + impactVn * 0.10);

        const steerKick = worstWheel.isFront ? 0.24 : 0.12;
        let angDiff = proj.s.angle - r.angle;
        while (angDiff > Math.PI) angDiff -= Math.PI * 2;
        while (angDiff < -Math.PI) angDiff += Math.PI * 2;
        r.angle += angDiff * steerKick;

        r.speed *= Math.max(0.60, 0.90 - impactVn * 0.11);
        spawnImpactSparks(worstWheel.x, r.y + 1.6, worstWheel.z, false);

        if (r.nick === getNickname()) {
          SFX.thump(0.7 + impactVn * 0.55, 'wall');
          triggerCameraThump(inX, inZ, 0.6 + impactVn * 0.48);
        }
      } else {
        r.speed *= 0.94;
      }
    }

    // 4) 가속 패드 체크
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

    // 5) 체크포인트 & 랩 카운트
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

    // 6) F1 슬립스트림
    let drafting = false;
    if (raceStarted && r.finishedAt === 0 && r.speed > 1.25 && r.spinTimer <= 0) {
      const fx = Math.sin(r.angle), fz = Math.cos(r.angle);
      for (const other of racers.values()) {
        if (other === r || other.fallTimer > 0) continue;
        const dx = other.x - r.x, dz = other.z - r.z;
        const fwdDist = dx * fx + dz * fz;
        if (fwdDist > 12 && fwdDist < 88) {
          const latDist = Math.abs(dx * fz - dz * fx);
          if (latDist < 10.0) { drafting = true; break; }
        }
      }
    }
    if (drafting) r.slipstream = Math.min(1, r.slipstream + dt * 1.8);
    else r.slipstream = Math.max(0, r.slipstream - dt * 2.0);

    return proj;
  }

  function resolveKartToKartCollisions(myRacer, nowSrv) {
    const arr = Array.from(racers.values());
    const minDist = 11.4;
    const nick = getNickname();

    for (let i = 0; i < arr.length; i++) {
      for (let j = i + 1; j < arr.length; j++) {
        const a = arr[i];
        const b = arr[j];
        if (a.fallTimer > 0 || b.fallTimer > 0 || Math.abs(a.y - b.y) > 8) continue;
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

            const baseImpulse = Math.max(0.95, Math.min(2.8, relVn * 0.90 + 0.85));
            const impA = baseImpulse * shareA * 2.0;
            const impB = baseImpulse * shareB * 2.0;

            if (a === myRacer || a.isBot) {
              a.knockVx += nx * impA;
              a.knockVz += nz * impA;
              a.hitRoll = (nx >= 0 ? 1 : -1) * Math.min(0.28, 0.14 + impA * 0.09);
              a.speed *= 0.91;
              a.bumpCd = 0.18;
            }
            if (b === myRacer || b.isBot) {
              b.knockVx -= nx * impB;
              b.knockVz -= nz * impB;
              b.hitRoll = (nx >= 0 ? -1 : 1) * Math.min(0.28, 0.14 + impB * 0.09);
              b.speed *= 0.91;
              b.bumpCd = 0.18;
            }

            spawnImpactSparks((a.x + b.x) * 0.5, (a.y + b.y) * 0.5 + 2.4, (a.z + b.z) * 0.5, true);

            if (a === myRacer || b === myRacer) {
              SFX.thump(baseImpulse * 0.85, 'kart');
              const sign = a === myRacer ? 1 : -1;
              triggerCameraThump(nx * sign, nz * sign, baseImpulse * 0.72);

              const other = a === myRacer ? b : a;
              if (!other.isBot && currentRoomId) {
                push(ref(db, `game2/raceRooms/${currentRoomId}/raceBumps`), {
                  from: nick,
                  target: other.nick,
                  kx: Number((-nx * sign * impB).toFixed(2)),
                  kz: Number((-nz * sign * impB).toFixed(2)),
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
    if (!curTrack) return;
    const { samples, shortcuts, bounds } = curTrack;
    const ctx = minimapCtx;
    const W = minimapCanvas.width;
    const H = minimapCanvas.height;
    ctx.clearRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(0, 0, W, H);

    const pad = 10;
    const spanX = Math.max(1, bounds.maxTX - bounds.minTX);
    const spanZ = Math.max(1, bounds.maxTZ - bounds.minTZ);
    const scale = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanZ);
    const ox = (W - spanX * scale) * 0.5;
    const oz = (H - spanZ * scale) * 0.5;

    const toMX = x => ox + (x - bounds.minTX) * scale;
    const toMZ = z => oz + (z - bounds.minTZ) * scale;

    // 메인 서킷
    ctx.beginPath();
    samples.forEach((s, idx) => {
      const mx = toMX(s.x), mz = toMZ(s.z);
      if (idx === 0) ctx.moveTo(mx, mz);
      else ctx.lineTo(mx, mz);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.78)';
    ctx.lineWidth = 4.2;
    ctx.stroke();

    // 하이리스크 지름길 (노랑/시안 점선으로 미니맵에 표시!)
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 2.6;
    shortcuts.forEach(sc => {
      ctx.strokeStyle = sc.type === 'jump' ? '#38bdf8' : '#fde047';
      ctx.beginPath();
      ctx.moveTo(toMX(sc.x1), toMZ(sc.z1));
      ctx.lineTo(toMX(sc.x2), toMZ(sc.z2));
      ctx.stroke();
    });
    ctx.restore();

    const s0 = samples[0];
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(toMX(s0.x) - 3, toMZ(s0.z) - 3, 6, 6);

    const myNick = getNickname();
    racers.forEach(r => {
      const mx = toMX(r.x), mz = toMZ(r.z);
      ctx.beginPath();
      ctx.arc(mx, mz, r.nick === myNick ? 4.4 : 3.0, 0, Math.PI * 2);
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
    if (activeView !== 'playing' || !roomData?.game || !curTrack) return;
    const safeDt = Math.min(dt, 0.05);
    const g = roomData.game;
    const nowSrv = getServerNow();
    const nowPerf = performance.now();
    const nick = getNickname();
    const isHost = roomData.meta?.host === nick;
    const isItem = roomData.meta?.mode === 'item';
    const myRacer = racers.get(nick);

    // 정방향 부스트패드 & 지름길 데크 텍스처 스크롤 + 빌리지 풍차 회전
    curTrack.animatedTextures.forEach(tex => {
      tex.offset.y = (tex.offset.y + safeDt * 2.1) % 1;
    });
    if (curTrack.windmillHub) {
      curTrack.windmillHub.rotation.z -= safeDt * 0.9;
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

    // 1.5) 1등 골인 후 10초 리타이어 배너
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
        if (!myRacer || myRacer.finishedAt <= 0) SFX.retireTick(remSecInt <= 5);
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

    // 3) 레이서 물리 & 고도화 AI & 지름길 업데이트
    let myProj = null;
    racers.forEach(r => {
      if (r.turboTimer > 0) r.turboTimer = Math.max(0, r.turboTimer - safeDt);
      if (r.padBoostTimer > 0) r.padBoostTimer = Math.max(0, r.padBoostTimer - safeDt);
      if (r.shieldTimer > 0) r.shieldTimer = Math.max(0, r.shieldTimer - safeDt);
      if (r.magnetTimer > 0) r.magnetTimer = Math.max(0, r.magnetTimer - safeDt);
      if (r.spinTimer > 0) {
        r.spinTimer = Math.max(0, r.spinTimer - safeDt);
        r.spinVisualAngle += safeDt * 16;
      } else if (r.fallTimer <= 0) {
        r.spinVisualAngle = 0;
      }

      if (r === myRacer) {
        if (raceStarted) {
          if (r.fallTimer <= 0) {
            const surface = r.activeShortcut ? 'asphalt' : curTrack.projectToTrack(r.x, r.z, r.sampleIdx).surface;
            const slope = r.activeShortcut ? 0 : curTrack.samples[r.sampleIdx].slope;
            const inp = r.finishedAt > 0 ? computeBotInput(r, null, safeDt) : raceInput;
            stepKartPhysics(r, r.kartData, inp, safeDt, { surface, slope, airborne: r.airborne });
          }
          myProj = updateShortcutAndTrack(r, safeDt, nowSrv, true);
        } else {
          myProj = curTrack.projectToTrack(r.x, r.z, r.sampleIdx);
          r.y = myProj.y;
        }
      } else if (r.isBot && isHost) {
        if (raceStarted) {
          if (r.fallTimer <= 0) {
            const surface = r.activeShortcut ? 'asphalt' : curTrack.projectToTrack(r.x, r.z, r.sampleIdx).surface;
            const slope = r.activeShortcut ? 0 : curTrack.samples[r.sampleIdx].slope;
            const botInp = computeBotInput(r, myRacer, safeDt);
            stepKartPhysics(r, r.kartData, botInp, safeDt, { surface, slope, airborne: r.airborne });
          }
          updateShortcutAndTrack(r, safeDt, nowSrv, true);

          if (isItem && r.heldItem && r.finishedAt === 0 && r.fallTimer <= 0) {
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
      curTrack.itemBoxes.forEach(box => {
        if (box.respawnAt > 0 && nowPerf >= box.respawnAt) {
          box.respawnAt = 0;
          box.mesh.visible = true;
        }
        if (!box.mesh.visible) return;
        box.mesh.rotation.y += safeDt * 2.4;
        box.mesh.position.y = box.y + Math.sin(timeSec * 3.5 + box.x) * 0.85;

        racers.forEach(r => {
          if (r !== myRacer && !(r.isBot && isHost)) return;
          if (!box.mesh.visible || r.finishedAt > 0 || r.fallTimer > 0) return;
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
        if (myRacer && myRacer.finishedAt === 0 && myRacer.fallTimer <= 0 && (nowSrv - b.createdAt > 700 || b.owner !== nick)) {
          if (Math.hypot(myRacer.x - b.x, myRacer.z - b.z) < 8.5) {
            applyHitToRacer(myRacer, b.owner === nick ? '' : b.owner, '바나나');
            b.scene.remove(b.mesh);
            activeBananas.delete(bid);
            if (currentRoomId) remove(ref(db, `game2/raceRooms/${currentRoomId}/raceBananas/${bid}`)).catch(() => {});
            continue;
          }
        }
        if (isHost) {
          for (const r of racers.values()) {
            if (!r.isBot || r.finishedAt > 0 || r.fallTimer > 0) continue;
            if (nowSrv - b.createdAt <= 700 && b.owner === r.nick) continue;
            if (Math.hypot(r.x - b.x, r.z - b.z) < 8.5) {
              applyHitToRacer(r, b.owner, '바나나');
              b.scene.remove(b.mesh);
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
          m.scene.remove(m.mesh);
          activeMissiles.splice(i, 1);
          continue;
        }
        const dx = target.x - m.x;
        const dy = (target.y + 4.0) - m.y;
        const dz = target.z - m.z;
        const dist = Math.hypot(dx, dz) || 1;
        const speed = 290 * safeDt;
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
          m.scene.remove(m.mesh);
          activeMissiles.splice(i, 1);
        }
      }
    }

    // 5) 3D 카트 트랜스폼 + 파티클 + 자석 빔
    particleTimer += safeDt;
    const emitPuff = particleTimer >= 0.055;
    if (emitPuff) particleTimer = 0;

    racers.forEach(r => {
      r.mesh.position.set(r.x, r.y, r.z);
      r.mesh.rotation.y = r.angle + r.spinVisualAngle;
      r.mesh.rotation.z = r.bodyRoll + (r.fallTimer > 0 ? r.spinVisualAngle * 0.5 : 0);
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
      if (emitPuff && r.fallTimer <= 0 && (boostOn || r.scrubIntensity > 0.36 || r.slipstream > 0.45 || r.airborne)) {
        const px = r.x - Math.sin(r.angle) * 7.6 + (Math.random() - 0.5) * 1.4;
        const pz = r.z - Math.cos(r.angle) * 7.6 + (Math.random() - 0.5) * 1.4;
        const pCol = r.turboTimer > 0 ? '#f97316' : (r.padBoostTimer > 0 || r.airborne ? '#22d3ee' : (r.slipstream > 0.45 ? '#38bdf8' : '#cbd5e1'));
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
        p.scene.remove(p.mesh);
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

    // 7) 내 HUD + 100km/h+ 스피드라인 + 저중심 고속 무진동 앵커 카메라
    if (myRacer) {
      const ranked = getSortedRankList();
      const myRank = ranked.findIndex(r => r.nick === nick) + 1;
      const shownLap = Math.min(TOTAL_LAPS, myRacer.lap + 1);
      lapPill.textContent = `🏁 LAP ${shownLap}/${TOTAL_LAPS}`;
      rankPill.textContent = `${myRank === 1 ? '🥇' : (myRank === 2 ? '🥈' : (myRank === 3 ? '🥉' : '🏎️'))} ${myRank}/${ranked.length}위`;

      const kmh = Math.round(Math.abs(myRacer.speed) * SPEED_TO_KMH);
      const maxKmh = Math.round(myRacer.kartData.maxSpeed * SPEED_TO_KMH);
      speedNumEl.textContent = String(kmh).padStart(3, '0');
      speedBarEl.style.width = `${Math.min(100, (kmh / Math.max(1, maxKmh)) * 100)}%`;

      const anyBoost = myRacer.turboTimer > 0 || myRacer.padBoostTimer > 0 || myRacer.airborne;
      const showSlip = myRacer.slipstream > 0.25 && myRacer.finishedAt === 0;
      slipBadgeEl.style.display = showSlip ? 'block' : 'none';
      slipVignette.style.opacity = anyBoost
        ? '0.82'
        : (showSlip ? String((myRacer.slipstream * 0.62).toFixed(2)) : '0');

      // 2D 라디얼 스피드라인 렌더링!
      drawSpeedLines(raceStarted && myRacer.fallTimer <= 0 ? kmh : 0, anyBoost, myRacer.slipstream, safeDt);

      if (myProj && !myRacer.activeShortcut && raceStarted && myRacer.finishedAt === 0 && myRacer.fallTimer <= 0 && myRacer.speed > 0.45) {
        const dot = Math.sin(myRacer.angle) * myProj.s.tx + Math.cos(myRacer.angle) * myProj.s.tz;
        wrongWayEl.style.display = dot < -0.35 ? 'block' : 'none';
      } else {
        wrongWayEl.style.display = 'none';
      }

      const speedNorm = Math.min(1.3, Math.abs(myRacer.speed) / Math.max(0.5, myRacer.kartData.maxSpeed));
      updateEngineAudio(kmh, speedNorm, anyBoost, myRacer.slipstream, raceStarted && myRacer.finishedAt === 0 && myRacer.fallTimer <= 0);

      // 강력한 동적 FOV 서지 (100km/h+ 속도감 극대화!)
      const isPortrait = raceCamera.aspect < 0.9;
      const baseFov = computeRaceFov(raceCamera.aspect);
      const targetFov = baseFov + speedNorm * 8.0 + (anyBoost ? 9.5 : 0) + myRacer.slipstream * 4.5;
      const nextFov = raceCamera.fov + (targetFov - raceCamera.fov) * (1 - Math.exp(-5.5 * safeDt));
      if (Math.abs(nextFov - raceCamera.fov) > 0.08) {
        raceCamera.fov = nextFov;
        raceCamera.updateProjectionMatrix();
      }

      // ★ 저중심 고속 무진동 앵커 카메라 (노면이 눈앞으로 확 빨려들어오면서 전방 코너도 훤히 보임!)
      let dYaw = myRacer.angle - camYaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      camYaw += dYaw * (1 - Math.exp(-8.2 * safeDt));

      const targetDist = (isPortrait ? 40 : 31) + speedNorm * 4.2 + (anyBoost ? 4.0 : 0);
      camDist += (targetDist - camDist) * (1 - Math.exp(-5.0 * safeDt));

      const targetHeight = (isPortrait ? 28 : 18.5) + (anyBoost ? -1.4 : 0);
      camHeight += (targetHeight - camHeight) * (1 - Math.exp(-5.0 * safeDt));

      camHitThump *= Math.exp(-16 * safeDt);
      if (camHitThump < 0.01) camHitThump = 0;

      const lookAhead = isPortrait ? 42 : 40;
      const lookY = isPortrait ? 2.5 : 4.2;
      const anchorY = myRacer.fallTimer > 0 ? Math.max(-2, myRacer.y) : myRacer.y;

      raceCamera.position.set(
        myRacer.x - Math.sin(camYaw) * camDist + camHitDirX * camHitThump,
        anchorY + camHeight + camHitThump * 0.45,
        myRacer.z - Math.cos(camYaw) * camDist + camHitDirZ * camHitThump
      );
      raceCamera.lookAt(
        myRacer.x + Math.sin(camYaw) * lookAhead,
        anchorY + lookY,
        myRacer.z + Math.cos(camYaw) * lookAhead
      );
    }

    drawMinimap();
    renderer.render(curTrack.scene, raceCamera);
  }

  // =========================================================
  // 13. 최종 결과 & 코인 정산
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
    const trackDef = getTrackDef(roomData.game?.trackId || meta.trackId);

    resultTitleEl.textContent = `${trackDef.name} ${isItem ? '아이템전' : '스피드전'} 결과`;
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
    speedLinesCanvas.width = w;
    speedLinesCanvas.height = h;
  }
  handleResize(window.innerWidth || 1, window.innerHeight || 1);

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
