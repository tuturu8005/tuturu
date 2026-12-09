import * as THREE from 'three';
import {
  ref, set, update, remove, push, onValue, off, onDisconnect, get, runTransaction
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";
import { db, getServerNow, saveQuizResult } from './firebase.js';
import { renderAvatarSVG } from './avatar2d.js';
import { pickRandomQuestion, getInitialsHint, normalizeAnswer, loadExternalQuestions, getQuestionCount } from './quizData.js';

export function createQuizController(deps) {
  const { renderer, getNickname, getProfile, onProfileUpdated, onExitToLobby } = deps;

  // =========================================================
  // 1. DOM 요소 바인딩
  // =========================================================
  const elBrowser = document.getElementById('quiz-browser-layer');
  const elWaiting = document.getElementById('quiz-waiting-layer');
  const elStage   = document.getElementById('quiz-stage-layer');
  const elResult  = document.getElementById('quiz-result-layer');

  const roomListEl   = document.getElementById('quiz-room-list');
  const waitTitleEl  = document.getElementById('wait-room-title');
  const waitInfoEl   = document.getElementById('wait-room-info');
  const waitSlotsEl  = document.getElementById('wait-slots');
  const btnWaitStart = document.getElementById('btn-wait-start');
  const btnWaitReady = document.getElementById('btn-wait-ready');

  const hudOverlay   = document.getElementById('sgb-hud-overlay');
  const bubbleLayer  = document.getElementById('sgb-bubble-layer');
  const cdOverlay    = document.getElementById('sgb-countdown-overlay');
  const cdWhoEl      = document.getElementById('sgb-cd-who');
  const cdNumEl      = document.getElementById('sgb-cd-num');

  const roundPill    = document.getElementById('sgb-round-pill');
  const scorePill    = document.getElementById('sgb-score-pill');
  const btnSfx       = document.getElementById('sgb-btn-sfx');
  const btnStageLeave = document.getElementById('sgb-btn-leave');

  const qCatEl       = document.getElementById('sgb-q-cat');
  const qHintEl      = document.getElementById('sgb-q-hint');
  const qTimerMini   = document.getElementById('sgb-q-timer');
  const qTextEl      = document.getElementById('sgb-q-text');

  const chatLog      = document.getElementById('sgb-chat-log');
  const unifiedBar   = document.getElementById('sgb-unified-bar');
  const mainInput    = document.getElementById('sgb-main-input');
  const btnSend      = document.getElementById('sgb-btn-send');
  const btnBuzzer    = document.getElementById('sgb-btn-buzzer');

  const resultListEl = document.getElementById('q-result-list');
  const resultCoinEl = document.getElementById('q-result-coins');

  // =========================================================
  // 2. Web Audio API 합성 효과음 엔진 (외부 파일 0개)
  // =========================================================
  let sfxOn = true;
  let audioCtx = null;

  function unlockAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }
  window.addEventListener('pointerdown', unlockAudio, { passive: true });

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
    fanfare() {
      tone(523.25, 0.12, 'triangle', 0.14, 0.0);
      tone(659.25, 0.12, 'triangle', 0.14, 0.1);
      tone(783.99, 0.25, 'triangle', 0.16, 0.2);
    },
    buzzerSiren() {
      tone(140, 0.09, 'square', 0.2, 0.0);
      tone(780, 0.13, 'triangle', 0.18, 0.04);
      tone(1080, 0.14, 'triangle', 0.18, 0.16);
      tone(780, 0.13, 'triangle', 0.15, 0.29);
      tone(1080, 0.16, 'triangle', 0.15, 0.41);
    },
    typeClick() {
      tone(950 + Math.random() * 240, 0.03, 'square', 0.045, 0);
    },
    tick(isZero) {
      tone(isZero ? 920 : 540, isZero ? 0.24 : 0.1, 'sine', 0.16, 0);
    },
    flipWhoosh() {
      if (!sfxOn) return;
      const ctx = unlockAudio();
      if (!ctx) return;
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, t0);
      osc.frequency.exponentialRampToValueAtTime(680, t0 + 0.18);
      gain.gain.setValueAtTime(0.12, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.2);
    },
    correct() {
      tone(523.25, 0.16, 'triangle', 0.2, 0.0);
      tone(659.25, 0.16, 'triangle', 0.2, 0.11);
      tone(783.99, 0.22, 'triangle', 0.22, 0.22);
      tone(1046.5, 0.45, 'triangle', 0.24, 0.33);
    },
    wrong() {
      tone(165, 0.22, 'sawtooth', 0.18, 0.0);
      tone(128, 0.46, 'sawtooth', 0.2, 0.16);
    }
  };

  function drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // =========================================================
  // 3. 스타 골든벨 3D 스튜디오 씬 (4×2 계단식 + LED + 버저 + 보드)
  // =========================================================
  const sgbScene = new THREE.Scene();
  sgbScene.background = new THREE.Color(0x070b1e);
  sgbScene.fog = new THREE.Fog(0x070b1e, 65, 165);

  const sgbCamera = new THREE.PerspectiveCamera(48, (window.innerWidth || 1) / (window.innerHeight || 1), 0.5, 300);

  const toonGradData = new Uint8Array([120, 120, 120, 255, 202, 202, 202, 255, 255, 255, 255, 255]);
  const toonGradMap = new THREE.DataTexture(toonGradData, 3, 1, THREE.RGBAFormat);
  toonGradMap.minFilter = THREE.NearestFilter;
  toonGradMap.magFilter = THREE.NearestFilter;
  toonGradMap.generateMipmaps = false;
  toonGradMap.needsUpdate = true;

  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x111827, side: THREE.BackSide });

  function toonMat(color, extra = {}) {
    return new THREE.MeshToonMaterial({ color, gradientMap: toonGradMap, ...extra });
  }

  function addOutlined(parent, geo, mat, outline = 0.14, shadow = true) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    if (outline > 0) {
      geo.computeBoundingBox();
      const sz = new THREE.Vector3();
      geo.boundingBox.getSize(sz);
      const ol = new THREE.Mesh(geo, outlineMat);
      ol.scale.set(
        sz.x > 0.01 ? (sz.x + outline * 2) / sz.x : 1.07,
        sz.y > 0.01 ? (sz.y + outline * 2) / sz.y : 1.07,
        sz.z > 0.01 ? (sz.z + outline * 2) / sz.z : 1.07
      );
      mesh.add(ol);
    }
    parent.add(mesh);
    return mesh;
  }

  // 스튜디오 조명
  sgbScene.add(new THREE.AmbientLight(0xdbeafe, 0.78));
  const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.05);
  keyLight.position.set(18, 45, 30);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -28;
  keyLight.shadow.camera.right = 28;
  keyLight.shadow.camera.top = 28;
  keyLight.shadow.camera.bottom = -22;
  sgbScene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
  rimLight.position.set(-22, 24, -18);
  sgbScene.add(rimLight);

  // 무대 바닥 & 2층 계단식 라이저
  const stageFloor = new THREE.Mesh(new THREE.BoxGeometry(64, 1.5, 42), toonMat('#1e293b'));
  stageFloor.position.set(0, -0.75, 2);
  stageFloor.receiveShadow = true;
  sgbScene.add(stageFloor);

  const frontGoldTrim = new THREE.Mesh(new THREE.BoxGeometry(40, 0.45, 0.9), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  frontGoldTrim.position.set(0, 0.05, 13.5);
  sgbScene.add(frontGoldTrim);

  const riser = addOutlined(sgbScene, new THREE.BoxGeometry(38, 5.4, 11.5), toonMat('#1e3a8a'), 0.16);
  riser.position.set(0, 2.7, -3.8);
  const riserNeon = new THREE.Mesh(new THREE.BoxGeometry(38.4, 0.45, 0.5), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  riserNeon.position.set(0, 5.2, 2.05);
  sgbScene.add(riserNeon);

  // 배경 네온 아치
  [0x38bdf8, 0xfacc15].forEach((col, i) => {
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(23 - i * 2.5, 0.28, 8, 48, Math.PI),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45 })
    );
    arch.position.set(0, 1, -13.5 + i * 1.2);
    sgbScene.add(arch);
  });

  // 뒤 대형 인터랙티브 LED 전광판 (1024x320)
  const ledCanvas = document.createElement('canvas');
  ledCanvas.width = 1024;
  ledCanvas.height = 320;
  const ledCtx = ledCanvas.getContext('2d');
  const ledTex = new THREE.CanvasTexture(ledCanvas);
  ledTex.colorSpace = THREE.SRGBColorSpace;

  const ledFrame = addOutlined(sgbScene, new THREE.BoxGeometry(33.2, 10.6, 1.1), toonMat('#0f172a'), 0.2);
  ledFrame.position.set(0, 18.2, -11.8);
  const ledMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(31.8, 9.5),
    new THREE.MeshBasicMaterial({ map: ledTex })
  );
  ledMesh.position.set(0, 0, 0.6);
  ledFrame.add(ledMesh);

  let lastLedSig = '';
  function updateRearLED(mode, data = {}, pulse = 0) {
    const bucket = (mode === 'typing' || mode === 'correct' || mode === 'wrong') ? Math.floor(pulse * 6) : 0;
    const sig = mode + '|' + JSON.stringify(data) + '|' + bucket;
    if (sig === lastLedSig) return;
    lastLedSig = sig;

    const ctx = ledCtx;
    const W = 1024, H = 320;
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    if (mode === 'correct') {
      grad.addColorStop(0, pulse % 0.5 < 0.25 ? '#065f46' : '#15803d');
      grad.addColorStop(1, '#022c22');
    } else if (mode === 'wrong') {
      grad.addColorStop(0, pulse % 0.4 < 0.2 ? '#991b1b' : '#dc2626');
      grad.addColorStop(1, '#450a0a');
    } else if (mode === 'typing') {
      grad.addColorStop(0, '#451a03');
      grad.addColorStop(1, '#1e1b4b');
    } else {
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(1, '#1e3a8a');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let y = 12; y < H; y += 16) ctx.fillRect(0, y, W, 2);

    const borderCol = mode === 'correct' ? '#4ade80'
      : mode === 'wrong' ? '#f87171'
      : mode === 'typing' ? (pulse % 0.5 < 0.25 ? '#facc15' : '#f97316')
      : '#38bdf8';
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, W - 14, H - 14);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (mode === 'preview') {
      ctx.fillStyle = '#38bdf8';
      ctx.font = '900 44px "Malgun Gothic", sans-serif';
      ctx.fillText(`★ 제 ${data.num}문제 · [${data.cat}] ★`, W / 2, 108);
      ctx.fillStyle = '#fde047';
      ctx.font = '900 76px "Malgun Gothic", sans-serif';
      ctx.fillText('준비하세요!', W / 2, 212);
    } else if (mode === 'open') {
      ctx.fillStyle = '#93c5fd';
      ctx.font = '900 34px "Malgun Gothic", sans-serif';
      ctx.fillText(`제 ${data.num}문제  |  [${data.cat}]`, W / 2, 66);

      ctx.fillStyle = data.timer <= 6 ? '#f87171' : '#fde047';
      ctx.font = '900 102px sans-serif';
      ctx.fillText(`⏱ ${data.timer.toFixed(1)}초`, W / 2, 165);

      ctx.fillStyle = '#38bdf8';
      ctx.font = '900 40px "Malgun Gothic", sans-serif';
      ctx.fillText(data.hint || '🔔 정답 버튼을 먼저 누르세요!', W / 2, 260);
    } else if (mode === 'typing') {
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 50px "Malgun Gothic", sans-serif';
      ctx.fillText(`🔥 ${data.nick} 도전!`, W / 2, 92);

      ctx.fillStyle = data.cd === 0 ? '#fb7185' : '#ffffff';
      ctx.font = '900 128px sans-serif';
      ctx.fillText(String(data.cd), W / 2, 220);
    } else if (mode === 'correct') {
      ctx.fillStyle = '#86efac';
      ctx.font = '900 84px "Malgun Gothic", sans-serif';
      ctx.fillText('⭕ 정답!', W / 2, 118);
      ctx.fillStyle = '#fde047';
      ctx.font = '900 52px "Malgun Gothic", sans-serif';
      ctx.fillText(`${data.nick}  "${data.ans}"  (+100점)`, W / 2, 228);
    } else if (mode === 'wrong') {
      ctx.fillStyle = '#fecaca';
      ctx.font = '900 94px "Malgun Gothic", sans-serif';
      ctx.fillText('❌ 땡!', W / 2, 125);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 44px "Malgun Gothic", sans-serif';
      ctx.fillText(`${data.nick} 오답 — 다시 도전하세요!`, W / 2, 232);
    } else if (mode === 'timeout') {
      ctx.fillStyle = '#fbbf24';
      ctx.font = '900 72px "Malgun Gothic", sans-serif';
      ctx.fillText('⏰ 시간 종료!', W / 2, 116);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 54px "Malgun Gothic", sans-serif';
      ctx.fillText(`정답: ${data.ans}`, W / 2, 225);
    }
    ledTex.needsUpdate = true;
  }

  // 스포트라이트 콘
  const spotMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const spotCone = new THREE.Mesh(new THREE.ConeGeometry(6.2, 28, 24, 1, true), spotMat);
  spotCone.position.set(0, 14, 0);
  sgbScene.add(spotCone);

  // 귀여운 3D 동물 아바타 빌더
  function shapeGeo(isRound, w, h, d) {
    if (isRound) {
      const g = new THREE.SphereGeometry(0.5, 14, 12);
      g.scale(w, h, d);
      return g;
    }
    return new THREE.BoxGeometry(w, h, d);
  }

  function buildAvatar({ style = 'round', species = 'bear', color = '#ef4444' } = {}) {
    const isRound = style === 'round';
    const root = new THREE.Group();
    const mainM = toonMat(color);
    const creamM = toonMat('#fff7ed');
    const pinkM = toonMat('#fda4af');
    const darkM = toonMat('#18181b');
    const whiteM = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const beakM = toonMat('#fb923c');
    const spikeM = toonMat('#facc15');
    const spoutM = toonMat('#38bdf8');
    const ol = 0.12;

    const body = new THREE.Group();
    body.position.y = 2.6;
    root.add(body);
    addOutlined(body, shapeGeo(isRound, 3.4, 3.0, 2.9), mainM, ol);
    const belly = addOutlined(body, shapeGeo(isRound, 2.0, 1.9, 0.8), creamM, 0);
    belly.position.set(0, -0.1, 1.2);

    const head = new THREE.Group();
    head.position.y = 5.8;
    root.add(head);

    const hw = species === 'whale' ? 5.2 : 4.7;
    const hh = species === 'whale' ? 4.0 : 4.3;
    const hd = species === 'dino' ? 4.6 : 4.4;
    addOutlined(head, shapeGeo(isRound, hw, hh, hd), mainM, ol * 1.1);

    const eyeZ = hd * 0.46;
    const eyeX = species === 'whale' ? 1.6 : 1.1;
    const eyeGeo = isRound ? new THREE.SphereGeometry(0.42, 10, 10) : new THREE.BoxGeometry(0.68, 0.82, 0.36);

    [-1, 1].forEach(s => {
      const eye = new THREE.Mesh(eyeGeo, darkM);
      eye.position.set(s * eyeX, 0.15, eyeZ);
      head.add(eye);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), whiteM);
      glint.position.set(s * eyeX + 0.13, 0.3, eyeZ + (isRound ? 0.34 : 0.19));
      head.add(glint);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), pinkM);
      cheek.scale.set(1.2, 0.65, 0.4);
      cheek.position.set(s * (eyeX + 0.52), -0.52, eyeZ - 0.1);
      head.add(cheek);
    });

    if (species === 'bear') {
      [-1, 1].forEach(s => {
        const ear = addOutlined(head, shapeGeo(isRound, 1.55, 1.55, 0.95), mainM, ol * 0.8);
        ear.position.set(s * 1.85, 1.85, 0);
      });
      const muz = addOutlined(head, shapeGeo(isRound, 1.7, 1.15, 1.05), creamM, 0.06);
      muz.position.set(0, -0.55, hd * 0.47);
      const nose = new THREE.Mesh(shapeGeo(isRound, 0.65, 0.42, 0.42), darkM);
      nose.position.set(0, -0.25, hd * 0.47 + 0.46);
      head.add(nose);
    } else if (species === 'rabbit') {
      [-1, 1].forEach(s => {
        const ear = addOutlined(head, shapeGeo(isRound, 1.1, 2.8, 0.8), mainM, ol * 0.8);
        ear.position.set(s * 1.15, 3.0, -0.15);
        ear.rotation.z = -s * 0.14;
      });
      const nose = new THREE.Mesh(shapeGeo(isRound, 0.52, 0.36, 0.36), pinkM);
      nose.position.set(0, -0.45, hd * 0.51);
      head.add(nose);
    } else if (species === 'cat') {
      [-1, 1].forEach(s => {
        const earGeo = isRound ? new THREE.ConeGeometry(0.95, 1.75, 10) : new THREE.BoxGeometry(1.15, 1.55, 0.9);
        const ear = addOutlined(head, earGeo, mainM, ol * 0.8);
        ear.position.set(s * 1.6, 2.3, 0.05);
        ear.rotation.z = -s * 0.25;
      });
      const nose = new THREE.Mesh(shapeGeo(isRound, 0.48, 0.34, 0.34), pinkM);
      nose.position.set(0, -0.45, hd * 0.51);
      head.add(nose);
    } else if (species === 'dino') {
      const snout = addOutlined(head, shapeGeo(isRound, 2.8, 1.55, 2.2), mainM, ol * 0.85);
      snout.position.set(0, -0.55, hd * 0.46);
      for (let i = 0; i < 3; i++) {
        const sp = addOutlined(head, new THREE.ConeGeometry(0.52, 1.15, 6), spikeM, ol * 0.6);
        sp.position.set(0, 2.3 - i * 0.42, 0.5 - i * 1.2);
      }
    } else if (species === 'whale') {
      const jaw = addOutlined(head, shapeGeo(isRound, 4.9, 1.35, 4.1), creamM, 0.06);
      jaw.position.set(0, -1.3, 0.15);
      const spout = addOutlined(head, shapeGeo(isRound, 0.52, 1.3, 0.52), spoutM, 0.06);
      spout.position.set(0, 2.5, 0);
    } else if (species === 'bird') {
      const beak = addOutlined(head, new THREE.ConeGeometry(0.78, 1.55, 10), beakM, ol * 0.7);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, -0.35, hd * 0.54);
    }

    function makeArm(x) {
      const pivot = new THREE.Group();
      pivot.position.set(x, 3.5, 0.15);
      const m = addOutlined(pivot, shapeGeo(isRound, 1.15, 2.2, 1.15), mainM, ol * 0.75);
      m.position.y = -0.95;
      root.add(pivot);
      return pivot;
    }
    const armL = makeArm(-2.05);
    const armR = makeArm(2.05);

    root.userData = { body, head, armL, armR };
    return root;
  }

  // 슬림 화이트보드 (책상 위 거꾸로 필기 -> 제출 시 번쩍 정방향 공개)
  function buildSlimWhiteboard() {
    const group = new THREE.Group();
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 300;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;

    const frame = addOutlined(group, new THREE.BoxGeometry(4.6, 2.75, 0.18), toonMat('#f8fafc'), 0.08);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(4.25, 2.45),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    face.position.z = 0.11;
    frame.add(face);

    let lastSig = '__init__';
    function draw(text = '', stamp = null) {
      const sig = `${text}|${stamp || ''}`;
      if (sig === lastSig) return;
      lastSig = sig;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 512, 300);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, 502, 290);

      const display = text && text.length > 0 ? text : '';
      if (display) {
        ctx.fillStyle = '#0f172a';
        const sz = display.length > 9 ? 62 : (display.length > 5 ? 82 : 108);
        ctx.font = `900 ${sz}px "Malgun Gothic", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(display.slice(0, 15), 256, 154);
      }

      if (stamp === 'correct' || stamp === 'wrong') {
        ctx.save();
        ctx.translate(256, 150);
        ctx.rotate(-0.14);
        ctx.fillStyle = stamp === 'correct' ? 'rgba(16, 185, 129, 0.22)' : 'rgba(239, 68, 68, 0.22)';
        ctx.strokeStyle = stamp === 'correct' ? '#059669' : '#dc2626';
        ctx.lineWidth = 12;
        drawRoundRect(ctx, -175, -58, 350, 116, 20);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = stamp === 'correct' ? '#047857' : '#dc2626';
        ctx.font = '900 66px "Malgun Gothic", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(stamp === 'correct' ? '⭕ 정답!' : '❌ 땡!', 0, 4);
        ctx.restore();
      }
      tex.needsUpdate = true;
    }

    draw('');
    return { group, draw };
  }

  // 책상 + 빨간 돔 버저 + 1등 사이렌 링 + 앞면 네임플레이트
  function buildDeskUnit() {
    const desk = new THREE.Group();

    const body = addOutlined(desk, new THREE.BoxGeometry(6.8, 2.9, 3.2), toonMat('#1e293b'), 0.12);
    body.position.y = 1.45;

    const top = addOutlined(desk, new THREE.BoxGeometry(7.2, 0.42, 3.6), toonMat('#334155'), 0.08);
    top.position.y = 3.05;

    const buzzerGroup = new THREE.Group();
    buzzerGroup.position.set(2.45, 3.26, 0.35);
    desk.add(buzzerGroup);

    const bBase = addOutlined(buzzerGroup, new THREE.CylinderGeometry(0.68, 0.78, 0.22, 16), toonMat('#0f172a'), 0.05);
    bBase.position.y = 0.11;

    const domeMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x000000,
      roughness: 0.25,
      metalness: 0.15
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), domeMat);
    dome.position.y = 0.2;
    buzzerGroup.add(dome);

    const haloMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0, side: THREE.DoubleSide });
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.15, 24), haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.35;
    buzzerGroup.add(halo);

    const pCanvas = document.createElement('canvas');
    pCanvas.width = 256; pCanvas.height = 96;
    const pCtx = pCanvas.getContext('2d');
    const pTex = new THREE.CanvasTexture(pCanvas);
    pTex.colorSpace = THREE.SRGBColorSpace;

    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 2.05),
      new THREE.MeshBasicMaterial({ map: pTex })
    );
    plate.position.set(0, 1.48, 1.63);
    desk.add(plate);

    let lastPlateSig = '';
    function updatePlate(nick, score, state = 'idle', isUser = false, isEmpty = false) {
      const sig = `${nick}|${score}|${state}|${isUser}|${isEmpty}`;
      if (sig === lastPlateSig) return;
      lastPlateSig = sig;

      if (isEmpty) {
        pCtx.fillStyle = '#0f172a';
        pCtx.fillRect(0, 0, 256, 96);
        pCtx.strokeStyle = '#334155';
        pCtx.lineWidth = 6;
        pCtx.strokeRect(3, 3, 250, 90);
        pCtx.fillStyle = '#475569';
        pCtx.font = '800 28px "Malgun Gothic", sans-serif';
        pCtx.textAlign = 'center';
        pCtx.textBaseline = 'middle';
        pCtx.fillText('빈 자리', 128, 48);
        pTex.needsUpdate = true;
        return;
      }
      const bg = state === 'active' ? '#0284c7' : state === 'correct' ? '#15803d' : state === 'wrong' ? '#b91c1c' : (isUser ? '#172554' : '#0f172a');
      const bd = state === 'active' ? '#fef08a' : state === 'correct' ? '#86efac' : state === 'wrong' ? '#fca5a5' : (isUser ? '#facc15' : '#38bdf8');
      pCtx.fillStyle = bg;
      pCtx.fillRect(0, 0, 256, 96);
      pCtx.strokeStyle = bd;
      pCtx.lineWidth = 8;
      pCtx.strokeRect(4, 4, 248, 88);

      pCtx.fillStyle = isUser ? '#fde047' : '#ffffff';
      pCtx.font = '900 28px "Malgun Gothic", sans-serif';
      pCtx.textAlign = 'center';
      pCtx.textBaseline = 'middle';
      pCtx.fillText(String(nick).slice(0, 8), 128, 34);

      pCtx.fillStyle = '#93c5fd';
      pCtx.font = '900 26px sans-serif';
      pCtx.fillText(`${score}점`, 128, 69);
      pTex.needsUpdate = true;
    }

    return { desk, dome, domeMat, halo, haloMat, updatePlate };
  }

  // 8자리 계단식 고정 좌표 (앞줄 4 + 뒷줄 4)
  const SEAT_POSITIONS = [
    { x: -12.6, y: 0,   z: 7.5 },
    { x: -4.2,  y: 0,   z: 7.5 },
    { x: 4.2,   y: 0,   z: 7.5 },
    { x: 12.6,  y: 0,   z: 7.5 },
    { x: -12.6, y: 5.4, z: -3.8 },
    { x: -4.2,  y: 5.4, z: -3.8 },
    { x: 4.2,   y: 5.4, z: -3.8 },
    { x: 12.6,  y: 5.4, z: -3.8 }
  ];

  const seats = SEAT_POSITIONS.map((pos, idx) => {
    const root = new THREE.Group();
    root.position.set(pos.x, pos.y, pos.z);
    sgbScene.add(root);

    const deskUnit = buildDeskUnit();
    deskUnit.desk.position.set(0, 0, 1.9);
    root.add(deskUnit.desk);

    const wb = buildSlimWhiteboard();
    wb.group.position.set(-0.4, 3.35, 1.85);
    wb.group.rotation.set(-Math.PI / 2 + 0.24, 0, Math.PI);
    root.add(wb.group);

    deskUnit.updatePlate('', 0, 'idle', false, true);

    return {
      idx,
      ...pos,
      root,
      deskUnit,
      wb,
      nick: null,
      avatar: null,
      avatarSig: '',
      animState: 'idle',
      slamTimer: 0,
      sirenActive: false,
      boardLift: 0
    };
  });

  // 3D 컨페티
  const confetti = [];
  const confettiGeo = new THREE.BoxGeometry(0.55, 0.55, 0.12);
  const confettiCols = [0xfacc15, 0x38bdf8, 0x4ade80, 0xf472b6, 0xffffff];
  function spawnConfetti(x, y, z) {
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(confettiGeo, new THREE.MeshBasicMaterial({ color: confettiCols[i % confettiCols.length] }));
      m.position.set(x + (Math.random() - 0.5) * 4, y + 8, z + (Math.random() - 0.5) * 2);
      sgbScene.add(m);
      confetti.push({
        m,
        vx: (Math.random() - 0.5) * 12,
        vy: 8 + Math.random() * 12,
        vz: (Math.random() - 0.5) * 9,
        life: 2.2
      });
    }
  }

  // =========================================================
  // 4. 동적 카메라 프레이밍 (0×0 NaN 방어 + 세로/가로 8자리 풀뷰 + 키보드 보정)
  // =========================================================
  const camTargetPos = new THREE.Vector3(0, 14, 42);
  const camTargetLook = new THREE.Vector3(0, 7, 1);
  const camCurrentLook = new THREE.Vector3(0, 7, 1);
  let camShake = 0;
  let isKbOpen = false;
  let activeChallengerSeatIdx = null;

  let baseFullWidth = window.innerWidth || 1;
  let baseFullHeight = window.innerHeight || 1;
  let canvasCoveredByKb = false;

  function updateCameraTargets() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (!w || !h) return;
    const aspect = Math.max(0.35, w / h);
    const isPortrait = aspect < 0.85;

    sgbCamera.aspect = aspect;
    const vFovDeg = isPortrait ? 52 : 42;
    sgbCamera.fov = vFovDeg;
    sgbCamera.updateProjectionMatrix();

    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(vFovDeg / 2));
    const tanHalfH = tanHalfV * aspect;

    // Android(resizes-content)는 캔버스 자체가 키보드 위로 축소되므로 과도한 상향 이동 금지
    // iOS(resizes-visual)처럼 키보드가 캔버스 하단을 덮는 경우에만 시선 보정
    if (activeChallengerSeatIdx === null) {
      const halfWidth = 18.2;
      const neededDist = halfWidth / tanHalfH;
      const camZ = 7.5 + Math.max(20, neededDist);
      const camY = isPortrait ? (canvasCoveredByKb ? 16.0 : 15.2) : 14.5;
      const lookY = isPortrait ? (canvasCoveredByKb ? 2.8 : 7.0) : 8.0;

      camTargetPos.set(0, camY, camZ);
      camTargetLook.set(0, lookY, 0.5);
    } else {
      const s = seats[activeChallengerSeatIdx];
      if (!s) return;
      const distZ = isPortrait ? (isKbOpen ? 12.2 : 11.8) : 10.6;
      const camY = s.y + (canvasCoveredByKb ? 7.6 : 7.0);
      const lookY = s.y + (canvasCoveredByKb ? 3.2 : (isKbOpen ? 4.8 : 5.4));
      camTargetPos.set(s.x, camY, s.z + distZ);
      camTargetLook.set(s.x, lookY, s.z + 0.9);
    }
  }

  function syncVisualViewport() {
    const winW = window.innerWidth || 1;
    const winH = window.innerHeight || 1;
    const vv = window.visualViewport;
    const visH = vv ? Math.round(vv.height) : winH;
    const visTop = vv ? Math.round(vv.offsetTop) : 0;

    if (Math.abs(winW - baseFullWidth) > 40) {
      baseFullWidth = winW;
      baseFullHeight = Math.max(winH, visH);
    } else if (document.activeElement !== mainInput) {
      baseFullHeight = Math.max(baseFullHeight, winH, visH);
    }

    const shrunk = visH < baseFullHeight * 0.82;
    isKbOpen = shrunk;
    canvasCoveredByKb = shrunk && (winH - visH > 60);

    if (activeView === 'playing') {
      document.body.classList.toggle('sgb-kb-open', shrunk);
      // 이중 밀림 원천 차단: bottom을 따로 밀지 않고 실제 가시 영역(top, height)에만 정확히 고정
      hudOverlay.style.top = `${visTop}px`;
      hudOverlay.style.height = `${visH}px`;
      hudOverlay.style.bottom = 'auto';
      updateCameraTargets();
    }
  }

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncVisualViewport);
    window.visualViewport.addEventListener('scroll', syncVisualViewport);
  }

  // =========================================================
  // 5. 멀티플레이 방/게임 상태 변수
  // =========================================================
  let activeView = 'none'; // 'none' | 'browser' | 'waiting' | 'playing' | 'result'
  let roomsRef = null;
  let currentRoomId = null;
  let roomRef = null;
  let roomData = null;
  let hostTimerId = null;

  let rewardedMatchKey = '';
  let userCooldown = 0;
  let seenChatIds = new Set();
  let seenNearMissKeys = new Set();
  let lastPhaseKey = '';
  let lastJudgeStampKey = '';
  let lastObservedLiveText = '';
  let lastCdInt = -1;
  let localSubmittedBuzzKey = '';
  let liveSyncTimer = null;
  let pendingLiveText = null;

  const activeBubbles = [];

  function showBubble(seatIdx, text, isNearMiss = false) {
    if (seatIdx === null || seatIdx === undefined || !seats[seatIdx]) return;
    const prev = activeBubbles.find(b => b.seatIdx === seatIdx);
    if (prev) {
      prev.el.remove();
      activeBubbles.splice(activeBubbles.indexOf(prev), 1);
    }
    const el = document.createElement('div');
    el.className = 'sgb-avatar-bubble' + (isNearMiss ? ' nearmiss' : '');
    el.textContent = text;
    bubbleLayer.appendChild(el);
    activeBubbles.push({ seatIdx, el, expireAt: performance.now() + (isNearMiss ? 1600 : 2800) });
  }

  function clearAllBubbles() {
    while (activeBubbles.length > 0) {
      activeBubbles.pop().el.remove();
    }
  }

  function addChatLine(nick, text, isMe = false, isSys = false) {
    const div = document.createElement('div');
    div.className = 'sgb-chat-line' + (isSys ? ' sys' : '');
    if (isSys) {
      div.textContent = text;
    } else {
      const sp = document.createElement('span');
      sp.className = 'c-nick' + (isMe ? ' me' : '');
      sp.textContent = nick;
      div.appendChild(sp);
      div.appendChild(document.createTextNode(text));
    }
    chatLog.appendChild(div);
    while (chatLog.children.length > 12) chatLog.firstChild.remove();
    chatLog.scrollTop = chatLog.scrollHeight;
  }

  function setAnswerInputMode(on) {
    const wasOn = unifiedBar.classList.contains('answer-mode');
    unifiedBar.classList.toggle('answer-mode', on);
    if (on && !wasOn) {
      mainInput.value = '';
      mainInput.maxLength = 15;
      mainInput.placeholder = '4초 안에 정답 입력! (최대 15자)';
      btnSend.textContent = '정답 제출';
      setTimeout(() => mainInput.focus(), 30);
    } else if (!on && wasOn) {
      mainInput.value = '';
      mainInput.maxLength = 40;
      mainInput.placeholder = '채팅을 입력하세요...';
      btnSend.textContent = '전송';
      mainInput.blur();
    }
  }

  function getSeatIndexByNick(nick) {
    if (!nick || !roomData?.game?.seatMap) return null;
    const idx = roomData.game.seatMap[nick];
    return typeof idx === 'number' && idx >= 0 && idx < 8 ? idx : null;
  }

  function syncStudioSeats() {
    const players = roomData?.players || {};
    const g = roomData?.game || {};
    const seatMap = g.seatMap || {};
    const myNick = getNickname();

    // seatIdx -> nick 역매핑
    const occupied = new Array(8).fill(null);
    Object.entries(seatMap).forEach(([pNick, sIdx]) => {
      if (players[pNick] && typeof sIdx === 'number' && sIdx >= 0 && sIdx < 8) {
        occupied[sIdx] = pNick;
      }
    });

    seats.forEach((s, idx) => {
      const pNick = occupied[idx];
      if (!pNick) {
        if (s.avatar) {
          s.root.remove(s.avatar);
          s.avatar = null;
        }
        s.nick = null;
        s.avatarSig = '';
        s.animState = 'idle';
        s.sirenActive = false;
        s.boardLift = 0;
        s.wb.draw('');
        s.deskUnit.updatePlate('', 0, 'idle', false, true);
        return;
      }

      const p = players[pNick];
      const av = p.avatar || { style: 'round', species: 'bear', color: '#ef4444' };
      const sig = `${av.style}|${av.species}|${av.color}`;
      s.nick = pNick;

      if (!s.avatar || s.avatarSig !== sig) {
        if (s.avatar) s.root.remove(s.avatar);
        s.avatar = buildAvatar(av);
        s.avatar.position.set(0, 0, -0.55);
        s.root.add(s.avatar);
        s.avatarSig = sig;
      }

      let plateState = 'idle';
      if (g.challenger === pNick) {
        if (g.phase === 'typing') plateState = 'active';
        else if (g.phase === 'judging' && getServerNow() >= (g.judgeStampAt || 0)) {
          plateState = g.judgeResult === 'correct' ? 'correct' : 'wrong';
        }
      }
      s.deskUnit.updatePlate(pNick, p.score || 0, plateState, pNick === myNick, false);
    });
  }

  function updateBuzzerBtn() {
    const g = roomData?.game;
    if (!g || g.phase !== 'open') {
      const canNearMiss = g && g.phase === 'typing' && g.challenger !== getNickname() && (getServerNow() - (g.buzzAt || 0)) <= 650;
      btnBuzzer.disabled = !canNearMiss;
      btnBuzzer.textContent = g?.challenger
        ? `🔒 ${g.challenger}`
        : '⏳ 대기';
    } else if (userCooldown > 0) {
      btnBuzzer.disabled = true;
      btnBuzzer.textContent = `쿨타임 ${Math.ceil(userCooldown)}s`;
    } else {
      btnBuzzer.disabled = false;
      btnBuzzer.textContent = '🔔 정답!';
    }
  }

  // =========================================================
  // 6. 방 목록 브라우저 & 대기방 (최대 8인)
  // =========================================================
  function showQuizView(view) {
    activeView = view;
    [elBrowser, elWaiting, elStage, elResult].forEach(el => el.classList.remove('active'));
    if (view === 'browser') elBrowser.classList.add('active');
    if (view === 'waiting') elWaiting.classList.add('active');
    if (view === 'playing') {
      elStage.classList.add('active');
      syncVisualViewport();
    } else {
      document.body.classList.remove('sgb-kb-open');
      hudOverlay.style.top = '0px';
      hudOverlay.style.height = '';
      hudOverlay.style.bottom = '0px';
      isKbOpen = false;
      canvasCoveredByKb = false;
      cdOverlay.classList.remove('show');
      setAnswerInputMode(false);
    }
    if (view === 'result') elResult.classList.add('active');
  }

  function openBrowser() {
    showQuizView('browser');
    loadExternalQuestions(true).then(cnt => {
      const lbl = document.querySelector('.room-list-label');
      if (lbl) lbl.textContent = `열려 있는 상식 퀴즈 방 (최대 8명 · 보유 문제 ${cnt.toLocaleString()}개)`;
    });
    if (roomsRef) off(roomsRef);
    roomsRef = ref(db, 'game2/quizRooms');
    onValue(roomsRef, snap => renderRoomList(snap.val() || {}));
  }

  function renderRoomList(rooms) {
    roomListEl.innerHTML = '';
    const entries = Object.entries(rooms).filter(([, r]) => r && r.meta && r.players && Object.keys(r.players).length > 0);
    if (entries.length === 0) {
      roomListEl.innerHTML = `<div class="empty-room-msg">열려 있는 상식 퀴즈 방이 없습니다.<br>직접 방을 만들어 혼자 또는 친구들과 바로 시작해보세요!</div>`;
      return;
    }

    entries.forEach(([id, r]) => {
      const pCount = Object.keys(r.players || {}).length;
      const maxP = r.meta.maxPlayers || 8;
      const isPlaying = r.meta.status === 'playing';
      const card = document.createElement('div');
      card.className = 'room-card';
      card.innerHTML = `
        <div class="room-card-info">
          <div class="room-card-title">${escapeHtml(r.meta.title || '상식 퀴즈 스튜디오')}</div>
          <div class="room-card-sub">방장: ${escapeHtml(r.meta.host)} · ${r.meta.totalRounds || 5}문제 · ${pCount}/${maxP}명</div>
        </div>
        <button class="room-join-btn ${isPlaying || pCount >= maxP ? 'disabled' : ''}" ${isPlaying || pCount >= maxP ? 'disabled' : ''}>
          ${isPlaying ? '진행 중' : (pCount >= maxP ? '만원' : '참가')}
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
    const titleInput = document.getElementById('input-room-title').value.trim();
    const rounds = Number(document.getElementById('select-room-rounds').value) || 5;
    const roomId = 'r_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

    const payload = {
      meta: {
        title: titleInput || `${nick}의 상식 퀴즈 스튜디오`,
        host: nick,
        status: 'waiting',
        maxPlayers: 8,
        totalRounds: rounds,
        matchId: Date.now(),
        createdAt: getServerNow()
      },
      players: {
        [nick]: {
          avatar: profile.avatar || { style: 'round', species: 'bear', color: '#ef4444' },
          ready: true,
          score: 0,
          correct: 0,
          joinedAt: getServerNow()
        }
      }
    };
    await set(ref(db, `game2/quizRooms/${roomId}`), payload);
    await enterRoom(roomId);
  }

  async function joinRoom(roomId) {
    const nick = getNickname();
    const profile = getProfile();
    const snap = await get(ref(db, `game2/quizRooms/${roomId}`));
    if (!snap.exists()) return;
    const r = snap.val();
    if (r.meta?.status === 'playing' || Object.keys(r.players || {}).length >= (r.meta?.maxPlayers || 8)) return;

    await set(ref(db, `game2/quizRooms/${roomId}/players/${nick}`), {
      avatar: profile.avatar || { style: 'round', species: 'bear', color: '#3b82f6' },
      ready: false,
      score: 0,
      correct: 0,
      joinedAt: getServerNow()
    });
    await enterRoom(roomId);
  }

  async function enterRoom(roomId) {
    if (roomsRef) { off(roomsRef); roomsRef = null; }
    currentRoomId = roomId;
    roomRef = ref(db, `game2/quizRooms/${roomId}`);
    seenChatIds.clear();
    seenNearMissKeys.clear();
    clearAllBubbles();
    chatLog.innerHTML = '';
    userCooldown = 0;
    lastPhaseKey = '';
    lastJudgeStampKey = '';
    lastObservedLiveText = '';
    localSubmittedBuzzKey = '';
    activeChallengerSeatIdx = null;

    const nick = getNickname();
    onDisconnect(ref(db, `game2/quizRooms/${roomId}/players/${nick}`)).remove();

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
    if (currentRoomId) {
      const rId = currentRoomId;
      const players = roomData?.players || {};
      const others = Object.keys(players).filter(k => k !== nick);

      if (others.length === 0) {
        await remove(ref(db, `game2/quizRooms/${rId}`)).catch(() => {});
      } else {
        await remove(ref(db, `game2/quizRooms/${rId}/players/${nick}`)).catch(() => {});
        if (roomData?.meta?.host === nick) {
          await update(ref(db, `game2/quizRooms/${rId}/meta`), { host: others[0] }).catch(() => {});
          await update(ref(db, `game2/quizRooms/${rId}/players/${others[0]}`), { ready: true }).catch(() => {});
        }
      }
    }
    cleanupRoomLocally();
    if (goLobby) {
      showQuizView('none');
      onExitToLobby();
    } else {
      openBrowser();
    }
  }

  function cleanupRoomLocally() {
    if (roomRef) { off(roomRef); roomRef = null; }
    if (roomsRef) { off(roomsRef); roomsRef = null; }
    if (hostTimerId) { clearInterval(hostTimerId); hostTimerId = null; }
    if (liveSyncTimer) { clearTimeout(liveSyncTimer); liveSyncTimer = null; }
    currentRoomId = null;
    roomData = null;
    activeChallengerSeatIdx = null;
    clearAllBubbles();
  }

  // =========================================================
  // 7. 방 스냅샷 동기화 처리
  // =========================================================
  function handleRoomSnapshot() {
    const nick = getNickname();
    const meta = roomData.meta || {};
    const players = roomData.players || {};
    const playerNames = Object.keys(players);

    if (playerNames.length > 0 && !players[meta.host] && playerNames[0] === nick) {
      update(ref(db, `game2/quizRooms/${currentRoomId}/meta`), { host: nick });
      update(ref(db, `game2/quizRooms/${currentRoomId}/players/${nick}`), { ready: true });
    }

    // 채팅 동기화 (말풍선 + 로그)
    const chat = roomData.chat || {};
    Object.entries(chat).forEach(([cid, msg]) => {
      if (seenChatIds.has(cid)) return;
      seenChatIds.add(cid);
      if (msg.isSys) {
        addChatLine('', msg.text, false, true);
      } else {
        addChatLine(msg.nick, msg.text, msg.nick === nick, false);
        const sIdx = getSeatIndexByNick(msg.nick);
        if (sIdx !== null && activeView === 'playing') {
          showBubble(sIdx, msg.text, false);
        }
      }
    });

    if (meta.status === 'waiting') {
      if (hostTimerId) { clearInterval(hostTimerId); hostTimerId = null; }
      showQuizView('waiting');
      renderWaitingRoom();
    } else if (meta.status === 'playing') {
      showQuizView('playing');
      syncPlayingState();
      ensureHostLoop();
    } else if (meta.status === 'finished') {
      if (hostTimerId) { clearInterval(hostTimerId); hostTimerId = null; }
      showQuizView('result');
      renderResultScreen();
    }
  }

  function renderWaitingRoom() {
    const nick = getNickname();
    const meta = roomData.meta;
    const players = roomData.players || {};
    const isHost = meta.host === nick;
    const entries = Object.entries(players);
    const maxP = meta.maxPlayers || 8;

    waitTitleEl.textContent = meta.title;
    waitInfoEl.textContent = `${meta.totalRounds}문제 · ${entries.length}/${maxP}명`;

    waitSlotsEl.innerHTML = '';
    for (let i = 0; i < maxP; i++) {
      const slot = document.createElement('div');
      if (entries[i]) {
        const [pNick, p] = entries[i];
        const pIsHost = pNick === meta.host;
        slot.className = 'wait-slot filled' + (p.ready || pIsHost ? ' ready' : '');
        slot.innerHTML = `
          <div class="wait-badge ${pIsHost ? 'host' : (p.ready ? 'ok' : 'wait')}">
            ${pIsHost ? '👑 방장' : (p.ready ? 'READY' : '대기중')}
          </div>
          <div class="wait-avatar-box">${renderAvatarSVG(p.avatar, p.ready || pIsHost ? 'happy' : 'idle')}</div>
          <div class="wait-nick">${escapeHtml(pNick)}</div>
        `;
      } else {
        slot.className = 'wait-slot empty';
        slot.innerHTML = `<span class="empty-plus">빈 자리</span>`;
      }
      waitSlotsEl.appendChild(slot);
    }

    const othersAllReady = entries.every(([pNick, p]) => pNick === meta.host || p.ready);
    if (isHost) {
      btnWaitStart.style.display = 'block';
      btnWaitReady.style.display = 'none';
      btnWaitStart.disabled = !othersAllReady;
      btnWaitStart.textContent = entries.length === 1
        ? '혼자 시작하기!'
        : (othersAllReady ? '모두 준비 완료! 스튜디오 입장' : '다른 유저 READY 대기 중...');
    } else {
      btnWaitStart.style.display = 'none';
      btnWaitReady.style.display = 'block';
      const myReady = !!players[nick]?.ready;
      btnWaitReady.textContent = myReady ? '준비 취소' : '준비 완료 (READY)';
      btnWaitReady.classList.toggle('is-ready', myReady);
    }
  }

  // =========================================================
  // 8. 방장 게임 진행 엔진 (올랜덤 착석 + 예고/오픈/도전/판정)
  // =========================================================
  function assignRandomSeats(players) {
    const indices = [0, 1, 2, 3, 4, 5, 6, 7];
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    const seatMap = {};
    Object.keys(players || {}).forEach((pNick, i) => {
      if (i < 8) seatMap[pNick] = indices[i];
    });
    return seatMap;
  }

  function buildRoundPayload(roundIndex, usedIds, seatMap) {
    const q = pickRandomQuestion(usedIds);
    return {
      roundIndex,
      usedIds: [...usedIds, q.id],
      question: q,
      seatMap,
      phase: 'preview',
      phaseEndAt: getServerNow() + 2000,
      openRemainingMs: 25000,
      challenger: '',
      buzzAt: 0,
      liveText: '',
      submittedText: '',
      judgeResult: '',
      judgeStampAt: 0,
      scoreApplied: false,
      nearMiss: {}
    };
  }

  async function startMatch() {
    if (!roomData || roomData.meta.host !== getNickname()) return;
    await loadExternalQuestions();
    const players = roomData.players || {};
    const seatMap = assignRandomSeats(players);
    const updates = {};
    Object.keys(players).forEach(p => {
      updates[`players/${p}/score`] = 0;
      updates[`players/${p}/correct`] = 0;
    });
    updates['meta/status'] = 'playing';
    updates['meta/matchId'] = Date.now();
    updates['chat'] = null;
    updates['game'] = buildRoundPayload(1, [], seatMap);
    await update(roomRef, updates);
  }

  function ensureHostLoop() {
    if (hostTimerId) return;
    hostTimerId = setInterval(async () => {
      if (!roomData || !currentRoomId || roomData.meta.status !== 'playing') return;
      if (roomData.meta.host !== getNickname()) return;

      const g = roomData.game;
      if (!g) return;
      const now = getServerNow();

      // 1) 예고 (2초) -> 문제 오픈 (25초)
      if (g.phase === 'preview' && now >= g.phaseEndAt) {
        await update(ref(db, `game2/quizRooms/${currentRoomId}/game`), {
          phase: 'open',
          phaseEndAt: now + 25000,
          openRemainingMs: 25000
        });
        await push(ref(db, `game2/quizRooms/${currentRoomId}/chat`), {
          isSys: true,
          text: `📢 제 ${g.roundIndex}문제 [${g.question.cat}] 출제!`,
          ts: now
        });
        return;
      }

      // 2) 문제 진행 중 시간 종료
      if (g.phase === 'open' && now >= g.phaseEndAt) {
        await update(ref(db, `game2/quizRooms/${currentRoomId}/game`), {
          phase: 'round_end',
          judgeResult: 'timeout',
          phaseEndAt: now + 2400
        });
        await push(ref(db, `game2/quizRooms/${currentRoomId}/chat`), {
          isSys: true,
          text: `⏰ 시간 종료! 정답은 [${g.question.ans}]였습니다.`,
          ts: now
        });
        return;
      }

      // 3) 도전 중 4초 초과 안전 폴백 (도전자 이탈 대비 +450ms 여유)
      if (g.phase === 'typing' && now >= g.phaseEndAt + 450) {
        await commitAnswerToFirebase(g.liveText || '', g.challenger);
        return;
      }

      // 4) 판정 도장 시점 도달 시 점수 1회 정산 & 채팅 공지
      if (g.phase === 'judging' && !g.scoreApplied && now >= (g.judgeStampAt || 0)) {
        const updates = { 'game/scoreApplied': true };
        const chal = g.challenger;
        if (g.judgeResult === 'correct' && chal && roomData.players?.[chal]) {
          const curP = roomData.players[chal];
          updates[`players/${chal}/score`] = (curP.score || 0) + 100;
          updates[`players/${chal}/correct`] = (curP.correct || 0) + 1;
        }
        await update(roomRef, updates);
        await push(ref(db, `game2/quizRooms/${currentRoomId}/chat`), {
          isSys: true,
          text: g.judgeResult === 'correct'
            ? `🎉 ${chal} 정답! "${g.question.ans}" (+100점)`
            : `💥 ${chal} 땡! ("${g.submittedText || '...'}")`,
          ts: now
        });
        return;
      }

      // 5) 판정 연출 종료 -> 정답이면 다음 문제/종료, 오답이면 남은 시간으로 복귀
      if (g.phase === 'judging' && now >= g.phaseEndAt) {
        if (g.judgeResult === 'correct') {
          await advanceOrFinishRound(g);
        } else {
          const resumeMs = Math.max(1500, g.openRemainingMs || 10000);
          await update(ref(db, `game2/quizRooms/${currentRoomId}/game`), {
            phase: 'open',
            phaseEndAt: now + resumeMs,
            challenger: '',
            buzzAt: 0,
            liveText: '',
            submittedText: '',
            judgeResult: '',
            judgeStampAt: 0,
            scoreApplied: false,
            nearMiss: {}
          });
        }
        return;
      }

      // 6) 시간 종료 후 다음 문제/종료
      if (g.phase === 'round_end' && now >= g.phaseEndAt) {
        await advanceOrFinishRound(g);
      }
    }, 180);
  }

  async function advanceOrFinishRound(g) {
    const total = roomData.meta.totalRounds || 5;
    if (g.roundIndex >= total) {
      await update(ref(db, `game2/quizRooms/${currentRoomId}/meta`), { status: 'finished' });
    } else {
      const nextGame = buildRoundPayload(g.roundIndex + 1, g.usedIds || [], g.seatMap || {});
      await update(roomRef, { game: nextGame });
    }
  }

  // =========================================================
  // 9. 클라이언트 상태 동기화 (애니메이션/사운드/화이트보드/카메라)
  // =========================================================
  function syncPlayingState() {
    const g = roomData?.game;
    if (!g) return;
    const nick = getNickname();
    const myPlayer = roomData.players?.[nick];

    syncStudioSeats();

    // 상단 배지
    const total = roomData.meta?.totalRounds || 5;
    roundPill.textContent = `제 ${g.roundIndex}/${total}문제`;
    scorePill.textContent = `🏆 ${myPlayer?.score || 0}점`;
    qCatEl.textContent = g.question?.cat || '상식';

    const phaseKey = `${g.roundIndex}|${g.phase}|${g.challenger || ''}|${g.buzzAt || 0}`;
    const phaseChanged = phaseKey !== lastPhaseKey;

    if (phaseChanged) {
      lastPhaseKey = phaseKey;

      if (g.phase === 'preview') {
        userCooldown = 0;
        activeChallengerSeatIdx = null;
        cdOverlay.classList.remove('show');
        setAnswerInputMode(false);
        seats.forEach(s => {
          s.animState = 'idle';
          s.sirenActive = false;
          s.boardLift = 0;
          s.wb.draw('');
        });
        qHintEl.textContent = '준비하세요!';
        qTextEl.textContent = `📢 제 ${g.roundIndex}문제 [${g.question.cat}] — 잠시 후 문제가 공개됩니다!`;
        qTimerMini.textContent = '⏱ 25.0s';
        qTimerMini.className = 'sgb-q-timer';
        updateRearLED('preview', { num: g.roundIndex, cat: g.question.cat });
        SFX.fanfare();
      } else if (g.phase === 'open') {
        // 직전에 내가 틀렸다면 3초 쿨타임 부여
        if (activeChallengerSeatIdx !== null && seats[activeChallengerSeatIdx]?.nick === nick) {
          userCooldown = 3.0;
        }
        activeChallengerSeatIdx = null;
        cdOverlay.classList.remove('show');
        setAnswerInputMode(false);
        spotMat.opacity = 0;
        seats.forEach(s => {
          s.animState = 'idle';
          s.sirenActive = false;
          s.boardLift = 0;
          s.wb.draw('');
        });
        qTextEl.textContent = g.question.q;
      } else if (g.phase === 'typing') {
        SFX.buzzerSiren();
        lastCdInt = -1;
        lastObservedLiveText = '';
        const cIdx = getSeatIndexByNick(g.challenger);
        activeChallengerSeatIdx = cIdx;

        seats.forEach(s => {
          s.sirenActive = (s.idx === cIdx);
          if (s.idx === cIdx) {
            s.animState = 'slam';
            s.slamTimer = 0.25;
            s.boardLift = 0;
            s.wb.draw('');
          }
        });

        if (cIdx !== null) {
          const cs = seats[cIdx];
          spotCone.position.set(cs.x, cs.y + 14, cs.z);
          spotMat.color.setHex(0xfef08a);
          spotMat.opacity = 0.22;
        }

        cdWhoEl.textContent = `${g.challenger} 작성 중!`;
        cdOverlay.classList.add('show');
        setAnswerInputMode(g.challenger === nick);
      } else if (g.phase === 'judging') {
        cdOverlay.classList.remove('show');
        setAnswerInputMode(false);
        const cIdx = getSeatIndexByNick(g.challenger);
        activeChallengerSeatIdx = cIdx;
        if (cIdx !== null) {
          seats[cIdx].wb.draw(g.submittedText || '...', null);
          seats[cIdx].animState = 'raising';
        }
        SFX.flipWhoosh();
      } else if (g.phase === 'round_end') {
        activeChallengerSeatIdx = null;
        cdOverlay.classList.remove('show');
        setAnswerInputMode(false);
        spotMat.opacity = 0;
        if (g.judgeResult === 'timeout') {
          SFX.wrong();
          updateRearLED('timeout', { ans: g.question.ans });
        }
      }

      updateCameraTargets();
    }

    // 간발의 차(nearMiss) 동기화 -> 모든 화면에서 늦게 누른 아바타 버저 타격 + "아 까비!"
    if (g.phase === 'typing' && g.nearMiss) {
      Object.entries(g.nearMiss).forEach(([nmNick, ts]) => {
        const key = `${g.roundIndex}|${g.buzzAt}|${nmNick}|${ts}`;
        if (seenNearMissKeys.has(key)) return;
        seenNearMissKeys.add(key);
        const nmIdx = getSeatIndexByNick(nmNick);
        if (nmIdx !== null && nmNick !== g.challenger) {
          seats[nmIdx].animState = 'slam';
          seats[nmIdx].slamTimer = 0.35;
          showBubble(nmIdx, '아 까비!', true);
        }
      });
    }

    // 타인 도전 시 실시간 거꾸로 화이트보드 글자 동기화
    if (g.phase === 'typing' && g.challenger && g.challenger !== nick) {
      const live = g.liveText || '';
      if (live !== lastObservedLiveText) {
        lastObservedLiveText = live;
        const cIdx = getSeatIndexByNick(g.challenger);
        if (cIdx !== null) {
          seats[cIdx].wb.draw(live, null);
          if (live.length > 0) SFX.typeClick();
        }
      }
    }

    updateBuzzerBtn();
  }

  // =========================================================
  // 10. 유저 인터랙션 (버저 선점 · 실시간 한글 필기 · 제출 · 채팅)
  // =========================================================
  async function triggerMyBuzz() {
    if (!currentRoomId || !roomData?.game) return;
    const nick = getNickname();
    const g = roomData.game;
    const now = getServerNow();

    // 이미 누가 눌렀는데 0.65초 이내 간발의 차면 "아 까비!" 연출만 기록
    if (g.phase === 'typing') {
      if (g.challenger !== nick && (now - (g.buzzAt || 0)) <= 650) {
        await set(ref(db, `game2/quizRooms/${currentRoomId}/game/nearMiss/${nick}`), now).catch(() => {});
      }
      return;
    }

    if (g.phase !== 'open' || userCooldown > 0) return;

    const gameRef = ref(db, `game2/quizRooms/${currentRoomId}/game`);
    let won = false;
    let shouldNearMiss = false;

    await runTransaction(gameRef, cur => {
      if (!cur) return cur;
      const srvNow = getServerNow();
      if (cur.phase !== 'open') {
        if (cur.phase === 'typing' && cur.challenger !== nick && (srvNow - (cur.buzzAt || 0)) <= 650) {
          shouldNearMiss = true;
        }
        return undefined; // 트랜잭션 취소
      }
      won = true;
      const remMs = Math.max(1000, (cur.phaseEndAt || srvNow) - srvNow);
      cur.phase = 'typing';
      cur.challenger = nick;
      cur.buzzAt = srvNow;
      cur.openRemainingMs = remMs;
      cur.phaseEndAt = srvNow + 4000;
      cur.liveText = '';
      cur.submittedText = '';
      cur.judgeResult = '';
      cur.judgeStampAt = 0;
      cur.scoreApplied = false;
      cur.nearMiss = {};
      return cur;
    }).catch(() => {});

    if (!won && shouldNearMiss) {
      await set(ref(db, `game2/quizRooms/${currentRoomId}/game/nearMiss/${nick}`), getServerNow()).catch(() => {});
    }
  }

  function syncMyLiveWhiteboard() {
    const g = roomData?.game;
    const nick = getNickname();
    if (!g || g.phase !== 'typing' || g.challenger !== nick) return;

    const txt = mainInput.value.slice(0, 15);
    const myIdx = getSeatIndexByNick(nick);
    if (myIdx !== null) {
      seats[myIdx].wb.draw(txt, null);
      SFX.typeClick();
    }

    // 45ms 스로틀 + 최종값 플러시로 실시간 자모 동기화
    pendingLiveText = txt;
    if (!liveSyncTimer) {
      const flush = () => {
        liveSyncTimer = null;
        if (pendingLiveText === null || !currentRoomId || roomData?.game?.phase !== 'typing') return;
        const toSend = pendingLiveText;
        pendingLiveText = null;
        set(ref(db, `game2/quizRooms/${currentRoomId}/game/liveText`), toSend).catch(() => {});
      };
      flush();
      liveSyncTimer = setTimeout(flush, 45);
    }
  }

  async function commitAnswerToFirebase(rawText, expectedChallenger) {
    if (!currentRoomId || !roomData?.game) return;
    const g = roomData.game;
    const buzzKey = `${g.roundIndex}|${g.buzzAt}`;
    if (expectedChallenger === getNickname() && localSubmittedBuzzKey === buzzKey) return;
    if (expectedChallenger === getNickname()) localSubmittedBuzzKey = buzzKey;

    const text = String(rawText || '').trim().slice(0, 15);
    const aliases = (g.question?.aliases || [g.question?.ans]).map(normalizeAnswer);
    const isCorrect = aliases.includes(normalizeAnswer(text));

    const gameRef = ref(db, `game2/quizRooms/${currentRoomId}/game`);
    await runTransaction(gameRef, cur => {
      if (!cur || cur.phase !== 'typing') return undefined;
      if (expectedChallenger && cur.challenger !== expectedChallenger) return undefined;
      const srvNow = getServerNow();
      cur.phase = 'judging';
      cur.submittedText = text;
      cur.liveText = text;
      cur.judgeResult = isCorrect ? 'correct' : 'wrong';
      cur.judgeStampAt = srvNow + 700;
      cur.phaseEndAt = srvNow + (isCorrect ? 3300 : 2200);
      cur.scoreApplied = false;
      return cur;
    }).catch(() => {});
  }

  async function handleMainSubmit() {
    const g = roomData?.game;
    const nick = getNickname();
    if (g && g.phase === 'typing' && g.challenger === nick) {
      await commitAnswerToFirebase(mainInput.value, nick);
      return;
    }

    const txt = mainInput.value.trim().slice(0, 40);
    if (!txt || !currentRoomId) return;
    mainInput.value = '';
    await push(ref(db, `game2/quizRooms/${currentRoomId}/chat`), {
      nick,
      text: txt,
      isSys: false,
      ts: getServerNow()
    });
  }

  mainInput.addEventListener('input', syncMyLiveWhiteboard);
  mainInput.addEventListener('focus', () => setTimeout(syncVisualViewport, 120));
  mainInput.addEventListener('blur', () => setTimeout(syncVisualViewport, 150));
  mainInput.addEventListener('compositionupdate', syncMyLiveWhiteboard);
  btnSend.addEventListener('click', handleMainSubmit);
  mainInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleMainSubmit();
    }
  });
  btnBuzzer.addEventListener('click', triggerMyBuzz);

  btnSfx.addEventListener('click', () => {
    sfxOn = !sfxOn;
    btnSfx.textContent = sfxOn ? '🔊 소리' : '🔇 음소거';
    btnSfx.classList.toggle('active', sfxOn);
  });

  // =========================================================
  // 11. 매 프레임 60fps 렌더 & 애니메이션 틱 (main.js에서 호출)
  // =========================================================
  function tick(dt, timeSec) {
    if (activeView !== 'playing' || !roomData?.game) return;
    const g = roomData.game;
    const nowSrv = getServerNow();
    const nowPerf = performance.now();
    const nick = getNickname();

    // 쿨타임 감소
    if (userCooldown > 0) {
      userCooldown = Math.max(0, userCooldown - dt);
      updateBuzzerBtn();
    }

    // 1) 예고 스포트라이트 스윕
    if (g.phase === 'preview') {
      spotMat.color.setHex(0x38bdf8);
      spotMat.opacity = 0.16;
      spotCone.position.set(Math.sin(timeSec * 3.2) * 14, 14, 2);
    }

    // 2) 문제 오픈 중 타이머 & 단계별 힌트 & LED 연동
    if (g.phase === 'open') {
      const remSec = Math.max(0, (g.phaseEndAt - nowSrv) / 1000);
      const q = g.question;
      let hintStr = '힌트 대기 중...';
      if (remSec <= 8.0) {
        hintStr = `💡 초성: ${getInitialsHint(q.ans)}`;
      } else if (remSec <= 15.0) {
        hintStr = `💡 ${q.ans.length}글자`;
      }
      qHintEl.textContent = hintStr;
      qTimerMini.textContent = `⏱ ${remSec.toFixed(1)}s`;
      qTimerMini.className = 'sgb-q-timer' + (remSec <= 6 ? ' urgent' : '');
      updateRearLED('open', {
        num: g.roundIndex,
        cat: q.cat,
        timer: Number(remSec.toFixed(1)),
        hint: remSec <= 15.0 ? hintStr : ''
      });
    } else if (g.phase === 'typing' || g.phase === 'judging') {
      const pausedSec = Math.max(0, (g.openRemainingMs || 0) / 1000);
      qTimerMini.textContent = `⏸ ${pausedSec.toFixed(1)}s`;
      qTimerMini.className = 'sgb-q-timer paused';
    }

    // 3) 4초 카운트다운 (3 -> 2 -> 1 -> 0)
    if (g.phase === 'typing') {
      const remSec = Math.max(0, (g.phaseEndAt - nowSrv) / 1000);
      const cdInt = Math.min(3, Math.floor(remSec));
      if (cdInt !== lastCdInt && remSec > 0) {
        lastCdInt = cdInt;
        cdNumEl.textContent = String(cdInt);
        cdNumEl.className = 'sgb-cd-num' + (cdInt === 0 ? ' zero' : '');
        void cdNumEl.offsetWidth;
        SFX.tick(cdInt === 0);
      }
      updateRearLED('typing', { nick: g.challenger, cd: Math.max(0, cdInt) }, timeSec);

      // 도전자인 경우 0초 도달 즉시 제출
      if (remSec <= 0 && g.challenger === nick) {
        commitAnswerToFirebase(mainInput.value, nick);
      }
      updateBuzzerBtn();
    }

    // 4) 판정 도장 쾅! 연출 (제출 0.7초 후)
    if (g.phase === 'judging') {
      const stampKey = `${g.roundIndex}|${g.buzzAt}|${g.judgeResult}`;
      const cIdx = getSeatIndexByNick(g.challenger);
      if (nowSrv >= (g.judgeStampAt || 0)) {
        if (lastJudgeStampKey !== stampKey) {
          lastJudgeStampKey = stampKey;
          if (cIdx !== null) {
            const cs = seats[cIdx];
            cs.wb.draw(g.submittedText || '...', g.judgeResult);
            if (g.judgeResult === 'correct') {
              SFX.correct();
              cs.animState = 'happy';
              spotMat.color.setHex(0x4ade80);
              spawnConfetti(cs.x, cs.y, cs.z);
            } else {
              SFX.wrong();
              cs.animState = 'sad';
              cs.sirenActive = false;
              spotMat.color.setHex(0xef4444);
              camShake = 0.35;
            }
            syncStudioSeats();
          }
        }
        if (g.judgeResult === 'correct') {
          updateRearLED('correct', { nick: g.challenger, ans: g.question.ans }, timeSec);
        } else {
          updateRearLED('wrong', { nick: g.challenger }, timeSec);
        }
      }
    }

    // 5) 8개 좌석 아바타 + 버저 사이렌 + 화이트보드 애니메이션
    seats.forEach((s, i) => {
      if (s.sirenActive) {
        const flash = (Math.sin(timeSec * 22) + 1) * 0.5;
        s.deskUnit.domeMat.emissive.setHex(flash > 0.5 ? 0xff2222 : 0xfacc15);
        s.deskUnit.domeMat.emissiveIntensity = 1.4;
        s.deskUnit.haloMat.opacity = 0.75;
        s.deskUnit.halo.rotation.z += dt * 7;
        s.deskUnit.halo.scale.setScalar(0.95 + flash * 0.25);
      } else {
        s.deskUnit.domeMat.emissive.setHex(0x000000);
        s.deskUnit.haloMat.opacity = 0;
      }

      if (!s.avatar) return;
      const u = s.avatar.userData;

      if (s.animState === 'slam') {
        s.slamTimer -= dt;
        u.armR.rotation.x += (-1.35 - u.armR.rotation.x) * 0.45;
        u.armR.rotation.z += (-0.2 - u.armR.rotation.z) * 0.4;
        s.deskUnit.dome.position.y = 0.1;
        if (s.slamTimer <= 0) {
          s.deskUnit.dome.position.y = 0.2;
          s.animState = (s.idx === activeChallengerSeatIdx && g.phase === 'typing') ? 'writing' : 'idle';
        }
      } else if (s.animState === 'writing') {
        u.head.rotation.x += (0.32 - u.head.rotation.x) * 0.2;
        u.armL.rotation.x += (-0.7 - u.armL.rotation.x) * 0.2;
        u.armR.rotation.x = -0.9 + Math.sin(timeSec * 28) * 0.22;
        u.armR.rotation.z = Math.cos(timeSec * 28) * 0.18;
      } else if (s.animState === 'raising' || s.animState === 'happy') {
        u.head.rotation.x += (-0.05 - u.head.rotation.x) * 0.2;
        u.armL.rotation.x += (-2.55 - u.armL.rotation.x) * 0.22;
        u.armR.rotation.x += (-2.55 - u.armR.rotation.x) * 0.22;
        u.armR.rotation.z += (0 - u.armR.rotation.z) * 0.2;
        s.boardLift = Math.min(1, s.boardLift + dt * 5.2);
        if (s.animState === 'happy') s.avatar.position.y = Math.abs(Math.sin(timeSec * 10)) * 1.4;
      } else if (s.animState === 'sad') {
        u.head.rotation.x += (0.4 - u.head.rotation.x) * 0.18;
        u.armL.rotation.x += (-0.35 - u.armL.rotation.x) * 0.14;
        u.armR.rotation.x += (-0.35 - u.armR.rotation.x) * 0.14;
      } else {
        const breath = Math.sin(timeSec * 2.4 + i) * 0.1;
        u.body.position.y = 2.6 + breath;
        u.head.position.y = 5.8 + breath;
        u.head.rotation.x += (0 - u.head.rotation.x) * 0.15;
        u.armL.rotation.x += (-0.18 - u.armL.rotation.x) * 0.15;
        u.armR.rotation.x += (-0.18 - u.armR.rotation.x) * 0.15;
        u.armR.rotation.z += (0 - u.armR.rotation.z) * 0.15;
        s.avatar.position.y += (0 - s.avatar.position.y) * 0.18;
        s.boardLift = Math.max(0, s.boardLift - dt * 5);
      }

      const L = s.boardLift;
      s.wb.group.position.set(
        -0.4 * (1 - L),
        3.35 + L * 4.45,
        1.85 + L * 0.35
      );
      s.wb.group.rotation.set(
        (-Math.PI / 2 + 0.24) * (1 - L),
        0,
        Math.PI * (1 - L)
      );
    });

    // 6) 컨페티 업데이트
    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.life -= dt;
      c.vy -= 18 * dt;
      c.m.position.x += c.vx * dt;
      c.m.position.y += c.vy * dt;
      c.m.position.z += c.vz * dt;
      c.m.rotation.x += 5 * dt;
      c.m.rotation.y += 4 * dt;
      if (c.life <= 0) {
        sgbScene.remove(c.m);
        c.m.material.dispose();
        confetti.splice(i, 1);
      }
    }

    // 7) 카메라 부드러운 보간 + 오답 흔들림
    const lerpAmt = Math.min(1, dt * 6.5);
    sgbCamera.position.lerp(camTargetPos, lerpAmt);
    camCurrentLook.lerp(camTargetLook, lerpAmt);
    if (camShake > 0) {
      camShake = Math.max(0, camShake - dt);
      sgbCamera.position.x += (Math.random() - 0.5) * camShake * 1.8;
      sgbCamera.position.y += (Math.random() - 0.5) * camShake * 1.8;
    }
    sgbCamera.lookAt(camCurrentLook);

    // 8) 말풍선 2D 투영
    const W = window.innerWidth, H = window.innerHeight;
    for (let i = activeBubbles.length - 1; i >= 0; i--) {
      const b = activeBubbles[i];
      if (nowPerf > b.expireAt) {
        b.el.remove();
        activeBubbles.splice(i, 1);
        continue;
      }
      const s = seats[b.seatIdx];
      const p = new THREE.Vector3(s.x, s.y + 9.4, s.z);
      p.project(sgbCamera);
      if (p.z < 1 && p.z > -1) {
        b.el.style.display = 'block';
        b.el.style.left = `${(p.x * 0.5 + 0.5) * W}px`;
        b.el.style.top = `${(-p.y * 0.5 + 0.5) * H}px`;
      } else {
        b.el.style.display = 'none';
      }
    }

    renderer.render(sgbScene, sgbCamera);
  }

  // =========================================================
  // 12. 최종 결과 & 코인 정산
  // =========================================================
  async function renderResultScreen() {
    const nick = getNickname();
    const meta = roomData.meta || {};
    const players = roomData.players || {};
    const ranked = Object.entries(players).sort((a, b) => (b[1].score || 0) - (a[1].score || 0));

    resultListEl.innerHTML = '';
    ranked.forEach(([pNick, p], idx) => {
      const row = document.createElement('div');
      row.className = 'res-row' + (pNick === nick ? ' is-me' : '');
      const medal = idx === 0 ? '🥇' : (idx === 1 ? '🥈' : (idx === 2 ? '🥉' : `${idx + 1}위`));
      row.innerHTML = `
        <span class="res-rank">${medal}</span>
        <div class="res-avatar">${renderAvatarSVG(p.avatar, idx === 0 ? 'happy' : 'idle')}</div>
        <span class="res-nick">${escapeHtml(pNick)}</span>
        <span class="res-score">${p.score || 0}점 (${p.correct || 0}정답)</span>
      `;
      resultListEl.appendChild(row);
    });

    const myRank = ranked.findIndex(([n]) => n === nick);
    const myData = players[nick] || { score: 0, correct: 0 };
    const rankBonus = myRank === 0 ? 80 : (myRank === 1 ? 45 : 20);
    const earnedCoins = Math.max(30, Math.round((myData.score || 0) * 0.45) + rankBonus);
    resultCoinEl.textContent = `+${earnedCoins.toLocaleString()} 코인 획득!`;

    const matchKey = `${currentRoomId}_${meta.matchId}`;
    if (rewardedMatchKey !== matchKey) {
      rewardedMatchKey = matchKey;
      const totalRounds = meta.totalRounds || 5;
      const isWin = ranked.length > 1 ? myRank === 0 : (myData.correct || 0) >= Math.ceil(totalRounds * 0.6);
      const updated = await saveQuizResult(nick, getProfile(), {
        coins: earnedCoins,
        solved: totalRounds,
        correct: myData.correct || 0,
        isWin
      });
      onProfileUpdated(updated);
    }

    const btnAgain = document.getElementById('btn-result-again');
    btnAgain.style.display = meta.host === nick ? 'block' : 'none';
  }

  // =========================================================
  // 13. 브라우저/대기방/결과 버튼 바인딩
  // =========================================================
  document.getElementById('btn-quiz-back-lobby').addEventListener('click', () => {
    cleanupRoomLocally();
    showQuizView('none');
    onExitToLobby();
  });
  document.getElementById('btn-create-room').addEventListener('click', createRoom);
  document.getElementById('btn-wait-leave').addEventListener('click', () => leaveRoom(false));
  btnStageLeave.addEventListener('click', () => leaveRoom(false));
  document.getElementById('btn-result-lobby').addEventListener('click', () => leaveRoom(true));

  document.getElementById('btn-result-again').addEventListener('click', async () => {
    if (!roomData || roomData.meta.host !== getNickname()) return;
    await update(ref(db, `game2/quizRooms/${currentRoomId}/meta`), { status: 'waiting' });
  });

  btnWaitStart.addEventListener('click', startMatch);
  btnWaitReady.addEventListener('click', async () => {
    const nick = getNickname();
    if (!roomData || !currentRoomId) return;
    const cur = !!roomData.players?.[nick]?.ready;
    await update(ref(db, `game2/quizRooms/${currentRoomId}/players/${nick}`), { ready: !cur });
  });

  function handleResize(w, h) {
    if (!w || !h) return;
    syncVisualViewport();
    updateCameraTargets();
  }
  handleResize(window.innerWidth, window.innerHeight);

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
  }

  return {
    openBrowser,
    leaveRoom,
    tick,
    handleResize,
    isOxActive: () => false
  };
}
