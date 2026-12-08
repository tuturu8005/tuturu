import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getDatabase, ref, set, get, onValue, update, child, remove, onDisconnect
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";
import * as THREE from 'three';

// =========================================================
// 1. Firebase 초기화
// =========================================================
const firebaseConfig = {
  apiKey: "AIzaSyBuaJPiHSgszDEOruRYy_dna3HKDcr6maw",
  authDomain: "quizrace-8005.firebaseapp.com",
  databaseURL: "https://quizrace-8005-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "quizrace-8005",
  storageBucket: "quizrace-8005.firebasestorage.app"
};
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// =========================================================
// 2. DOM 요소 & 상태 관리
// =========================================================
const layers = {
  login: document.getElementById('login-container'),
  admin: document.getElementById('admin-popup'),
  intro: document.getElementById('intro-screen'),
  avatar: document.getElementById('avatar-container'),
  game: document.getElementById('game-ui'),
  exit: document.getElementById('exit-popup')
};

const btnLogin = document.getElementById('btn-login');
const errorMsg = document.getElementById('error-msg');
const btnAction = document.getElementById('btn-action');
const bgm = document.getElementById('plaza-bgm');
const speedometer = document.getElementById('speedometer');
const speedValueEl = document.getElementById('speed-value');
const speedBarEl = document.getElementById('speed-bar');
const hudPlayerCount = document.getElementById('hud-player-count');
const labelsContainer = document.getElementById('nickname-labels');

let currentScreen = 'login'; // 'login' | 'intro' | 'avatar' | 'game'
let myNickname = "";
let hasSavedAvatar = false;
let canStartGame = false;
let isPlaying = false;

let avatarConfig = {
  style: 'round',   // 'round' | 'blocky'
  species: 'bear',  // 'bear' | 'rabbit' | 'cat' | 'dino' | 'whale' | 'bird'
  color: '#ef4444'
};

let myState = {
  x: 0,
  z: 24,
  angle: 0,
  mode: 'avatar',     // 'avatar' | 'kart'
  speed: 0,
  steer: 0,
  moving: false,
  kartColor: '#ef4444',
  style: 'round',
  species: 'bear',
  color: '#ef4444'
};

const otherPlayers = {};
const labelPool = {};
let myPlayerObj = null;
let syncIntervalId = null;

// =========================================================
// 3. Three.js 렌더러 & 카툰 셰이딩 유틸리티
// =========================================================
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('webgl-container').appendChild(renderer.domElement);

// 3단계 셀 셰이딩(Toon) 그라데이션 맵
const toonGradientData = new Uint8Array([
  115, 115, 115, 255,
  195, 195, 195, 255,
  255, 255, 255, 255
]);
const toonGradientMap = new THREE.DataTexture(toonGradientData, 3, 1, THREE.RGBAFormat);
toonGradientMap.minFilter = THREE.NearestFilter;
toonGradientMap.magFilter = THREE.NearestFilter;
toonGradientMap.generateMipmaps = false;
toonGradientMap.needsUpdate = true;

const outlineMaterial = new THREE.MeshBasicMaterial({
  color: 0x16161e,
  side: THREE.BackSide
});

function createToonMat(color, extra = {}) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: toonGradientMap,
    ...extra
  });
}

// 균일 두께의 카트라이더식 검은 외곽선 자동 부착
function addOutlinedMesh(parent, geometry, material, outlineSize = 0.35, castShadow = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;

  if (outlineSize > 0) {
    geometry.computeBoundingBox();
    const size = new THREE.Vector3();
    geometry.boundingBox.getSize(size);
    const outline = new THREE.Mesh(geometry, outlineMaterial);
    const sx = size.x > 0.01 ? (size.x + outlineSize * 2) / size.x : 1.08;
    const sy = size.y > 0.01 ? (size.y + outlineSize * 2) / size.y : 1.08;
    const sz = size.z > 0.01 ? (size.z + outlineSize * 2) / size.z : 1.08;
    outline.scale.set(sx, sy, sz);
    mesh.add(outline);
  }
  parent.add(mesh);
  return mesh;
}

// =========================================================
// 4. 프로시저럴 텍스처 (광장 돌바닥, 도로, 체커, 번호판)
// =========================================================
function createCobbleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8, cols = 4;
  const tileW = 256 / cols, tileH = 256 / rows;
  const shades = ['#d6dce5', '#cbd5e1', '#e2e8f0', '#c7d0dc'];

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (tileW / 2);
    for (let c = -1; c <= cols; c++) {
      ctx.fillStyle = shades[(r * 3 + c + 4) % shades.length];
      ctx.beginPath();
      ctx.roundRect(c * tileW + offset + 3, r * tileH + 3, tileW - 6, tileH - 6, 5);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 7);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheckeredTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const sq = 32;
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#2563eb';
      ctx.fillRect(x * sq, y * sq, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlateTexture(text, bgColor = '#facc15', textColor = '#111827') {
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 56);
  ctx.fillStyle = textColor;
  ctx.font = '900 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const rearPlateTex = createPlateTexture('C A-R');
const frontNumTex = createPlateTexture('1', '#ffffff', '#111827');

// =========================================================
// 5. 3D 아바타 모델 빌더 (둥근 / 각진 x 6종 동물)
// =========================================================
function createShapeGeo(isRound, w, h, d) {
  if (isRound) {
    const geo = new THREE.SphereGeometry(0.5, 16, 14);
    geo.scale(w, h, d);
    return geo;
  }
  return new THREE.BoxGeometry(w, h, d);
}

function buildAvatarModel({ style = 'round', species = 'bear', color = '#ef4444' }) {
  const isRound = (style === 'round');
  const root = new THREE.Group();

  const mainMat = createToonMat(color);
  const creamMat = createToonMat('#fff7ed');
  const pinkMat = createToonMat('#fda4af');
  const darkMat = createToonMat('#18181b');
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const beakMat = createToonMat('#fb923c');
  const spikeMat = createToonMat('#facc15');
  const spoutMat = createToonMat('#38bdf8');
  const outline = 0.28;

  // --- 1) 몸통 (SD 통통 비율) ---
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 6.2;
  root.add(bodyGroup);

  const bodyGeo = createShapeGeo(isRound, 8.6, 7.6, 7.4);
  addOutlinedMesh(bodyGroup, bodyGeo, mainMat, outline);

  // 배 무늬
  const bellyGeo = createShapeGeo(isRound, 5.4, 5.0, 2.0);
  const belly = addOutlinedMesh(bodyGroup, bellyGeo, creamMat, 0);
  belly.position.set(0, -0.3, 3.1);

  // --- 2) 머리 (2등신 큰 머리) ---
  const headGroup = new THREE.Group();
  headGroup.position.y = 14.4;
  root.add(headGroup);

  const headW = species === 'whale' ? 14.5 : 13.0;
  const headH = species === 'whale' ? 10.6 : 11.4;
  const headD = species === 'dino' ? 12.6 : 12.0;
  const headGeo = createShapeGeo(isRound, headW, headH, headD);
  addOutlinedMesh(headGroup, headGeo, mainMat, outline * 1.15);

  // 눈 & 볼터치
  const eyeZ = headD * 0.46;
  const eyeX = species === 'whale' ? 4.4 : 2.9;
  const eyeGeo = isRound ? new THREE.SphereGeometry(1.15, 10, 10) : new THREE.BoxGeometry(1.9, 2.3, 1.0);

  [-1, 1].forEach(side => {
    const eye = new THREE.Mesh(eyeGeo, darkMat);
    eye.position.set(side * eyeX, 0.4, eyeZ);
    headGroup.add(eye);

    // 눈 반짝이
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), whiteMat);
    glint.position.set(side * eyeX + 0.35, 0.85, eyeZ + (isRound ? 0.9 : 0.45));
    headGroup.add(glint);

    // 귀여운 볼터치
    const cheek = new THREE.Mesh(
      isRound ? new THREE.SphereGeometry(0.95, 8, 8) : new THREE.BoxGeometry(1.7, 1.1, 0.5),
      pinkMat
    );
    cheek.scale.set(1.2, 0.7, 0.4);
    cheek.position.set(side * (eyeX + 1.4), -1.4, eyeZ - 0.3);
    headGroup.add(cheek);
  });

  // --- 3) 종족별 특징 파츠 (귀, 주둥이, 뿔/가시, 부리, 꼬리) ---
  if (species === 'bear') {
    [-1, 1].forEach(s => {
      const ear = addOutlinedMesh(headGroup, createShapeGeo(isRound, 4.2, 4.2, 2.6), mainMat, outline * 0.8);
      ear.position.set(s * 5.0, 4.9, 0);
      const inner = addOutlinedMesh(headGroup, createShapeGeo(isRound, 2.2, 2.2, 1.2), creamMat, 0);
      inner.position.set(s * 5.0, 4.9, 1.0);
    });
    const muzzle = addOutlinedMesh(headGroup, createShapeGeo(isRound, 4.6, 3.2, 3.0), creamMat, 0.16);
    muzzle.position.set(0, -1.5, headD * 0.47);
    const nose = new THREE.Mesh(createShapeGeo(isRound, 1.8, 1.2, 1.2), darkMat);
    nose.position.set(0, -0.7, headD * 0.47 + 1.4);
    headGroup.add(nose);

    const tail = addOutlinedMesh(bodyGroup, createShapeGeo(isRound, 2.8, 2.8, 2.8), mainMat, outline * 0.7);
    tail.position.set(0, -1.8, -4.1);
  }
  else if (species === 'rabbit') {
    [-1, 1].forEach(s => {
      const ear = addOutlinedMesh(headGroup, createShapeGeo(isRound, 2.9, 7.6, 2.2), mainMat, outline * 0.8);
      ear.position.set(s * 3.1, 8.2, -0.4);
      ear.rotation.z = -s * 0.14;
      const inner = addOutlinedMesh(headGroup, createShapeGeo(isRound, 1.4, 5.2, 1.0), pinkMat, 0);
      inner.position.set(s * 3.1, 8.0, 0.45);
      inner.rotation.z = -s * 0.14;
    });
    const nose = new THREE.Mesh(createShapeGeo(isRound, 1.4, 1.0, 1.0), pinkMat);
    nose.position.set(0, -1.2, headD * 0.52);
    headGroup.add(nose);

    const tail = addOutlinedMesh(bodyGroup, createShapeGeo(isRound, 3.4, 3.4, 3.4), creamMat, outline * 0.7);
    tail.position.set(0, -1.8, -4.3);
  }
  else if (species === 'cat') {
    [-1, 1].forEach(s => {
      const earGeo = isRound ? new THREE.ConeGeometry(2.5, 4.6, 12) : new THREE.BoxGeometry(3.2, 4.2, 2.4);
      const ear = addOutlinedMesh(headGroup, earGeo, mainMat, outline * 0.8);
      ear.position.set(s * 4.4, 6.2, 0.2);
      ear.rotation.z = -s * 0.25;
      const innerGeo = isRound ? new THREE.ConeGeometry(1.3, 2.6, 8) : new THREE.BoxGeometry(1.6, 2.2, 0.8);
      const inner = addOutlinedMesh(headGroup, innerGeo, pinkMat, 0);
      inner.position.set(s * 4.4, 5.9, 1.0);
      inner.rotation.z = -s * 0.25;

      // 수염
      [-0.5, 0.6].forEach(wy => {
        const w = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.32, 0.32), darkMat);
        w.position.set(s * 5.8, -1.2 + wy, headD * 0.43);
        w.rotation.z = s * wy * 0.22;
        headGroup.add(w);
      });
    });
    const nose = new THREE.Mesh(createShapeGeo(isRound, 1.3, 0.9, 0.9), pinkMat);
    nose.position.set(0, -1.2, headD * 0.51);
    headGroup.add(nose);

    const tail = addOutlinedMesh(bodyGroup, createShapeGeo(isRound, 1.8, 6.4, 1.8), mainMat, outline * 0.7);
    tail.position.set(0, 0.5, -4.6);
    tail.rotation.x = -0.65;
  }
  else if (species === 'dino') {
    // 악어/공룡 주둥이 + 작은 이빨
    const snout = addOutlinedMesh(headGroup, createShapeGeo(isRound, 7.6, 4.2, 6.2), mainMat, outline * 0.9);
    snout.position.set(0, -1.6, headD * 0.48);

    [-1, 1].forEach(s => {
      const nostril = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.8), darkMat);
      nostril.position.set(s * 1.8, 0.2, headD * 0.48 + 2.6);
      headGroup.add(nostril);

      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.5, 6), whiteMat);
      tooth.rotation.x = Math.PI;
      tooth.position.set(s * 2.5, -3.7, headD * 0.48 + 1.5);
      headGroup.add(tooth);
    });

    // 등/머리 돌기(가시)
    for (let i = 0; i < 3; i++) {
      const spGeo = isRound ? new THREE.ConeGeometry(1.5, 3.0, 6) : new THREE.BoxGeometry(2.2, 2.6, 2.2);
      const sp = addOutlinedMesh(headGroup, spGeo, spikeMat, outline * 0.6);
      sp.position.set(0, 6.2 - i * 1.1, 1.5 - i * 3.5);
      sp.rotation.x = -0.35 * i;
    }

    const tail = addOutlinedMesh(bodyGroup, createShapeGeo(isRound, 4.2, 3.4, 7.2), mainMat, outline * 0.8);
    tail.position.set(0, -1.8, -5.8);
    tail.rotation.x = 0.2;
  }
  else if (species === 'whale') {
    // 고래 하얀 턱/배 + 머리 위 물줄기 + 수평 꼬리지느러미
    const jaw = addOutlinedMesh(headGroup, createShapeGeo(isRound, 13.6, 3.8, 11.4), creamMat, 0.16);
    jaw.position.set(0, -3.5, 0.5);

    // 물줄기 장식
    const spoutStem = addOutlinedMesh(headGroup, createShapeGeo(isRound, 1.4, 3.4, 1.4), spoutMat, 0.16);
    spoutStem.position.set(0, 6.6, 0);
    [-1, 1].forEach(s => {
      const drop = addOutlinedMesh(headGroup, createShapeGeo(isRound, 2.8, 1.5, 1.6), spoutMat, 0.16);
      drop.position.set(s * 1.9, 8.2, 0);
      drop.rotation.z = -s * 0.45;
    });

    // 고래 꼬리지느러미
    const tailStem = addOutlinedMesh(bodyGroup, createShapeGeo(isRound, 3.0, 2.6, 5.2), mainMat, outline * 0.7);
    tailStem.position.set(0, -1.4, -5.2);
    const fluke = addOutlinedMesh(bodyGroup, createShapeGeo(isRound, 8.6, 1.4, 3.4), mainMat, outline * 0.7);
    fluke.position.set(0, -1.2, -7.4);
  }
  else if (species === 'bird') {
    // 새 부리 + 벼슬 깃털 + 짧은 꼬리
    const beakGeo = isRound ? new THREE.ConeGeometry(2.1, 4.2, 10) : new THREE.BoxGeometry(3.4, 2.2, 3.6);
    const beak = addOutlinedMesh(headGroup, beakGeo, beakMat, outline * 0.7);
    if (isRound) beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -1.0, headD * 0.56);

    // 머리 위 깃털 2개
    [-0.2, 0.25].forEach((ang, idx) => {
      const tuft = addOutlinedMesh(headGroup, createShapeGeo(isRound, 1.6, 3.8, 1.6), mainMat, outline * 0.6);
      tuft.position.set(idx === 0 ? -0.6 : 0.8, 6.8, 0.4);
      tuft.rotation.z = ang;
    });

    const tail = addOutlinedMesh(bodyGroup, createShapeGeo(isRound, 4.2, 2.0, 4.2), mainMat, outline * 0.7);
    tail.position.set(0, -1.6, -4.6);
    tail.rotation.x = 0.35;
  }

  // --- 4) 팔 (피벗 기준 회전) ---
  const armW = species === 'bird' || species === 'whale' ? 2.4 : 3.2;
  const armH = 5.4;
  const armD = species === 'bird' || species === 'whale' ? 4.2 : 3.2;

  const armLPivot = new THREE.Group();
  armLPivot.position.set(-5.3, 8.8, 0);
  const armLGeo = createShapeGeo(isRound, armW, armH, armD);
  armLGeo.translate(0, -armH * 0.45, 0);
  addOutlinedMesh(armLPivot, armLGeo, mainMat, outline * 0.8);
  // 흰 손(장갑 느낌)
  if (species !== 'bird' && species !== 'whale') {
    const handL = addOutlinedMesh(armLPivot, createShapeGeo(isRound, 3.0, 2.4, 3.0), creamMat, outline * 0.6);
    handL.position.set(0, -armH * 0.85, 0);
  }
  root.add(armLPivot);

  const armRPivot = new THREE.Group();
  armRPivot.position.set(5.3, 8.8, 0);
  const armRGeo = createShapeGeo(isRound, armW, armH, armD);
  armRGeo.translate(0, -armH * 0.45, 0);
  addOutlinedMesh(armRPivot, armRGeo, mainMat, outline * 0.8);
  if (species !== 'bird' && species !== 'whale') {
    const handR = addOutlinedMesh(armRPivot, createShapeGeo(isRound, 3.0, 2.4, 3.0), creamMat, outline * 0.6);
    handR.position.set(0, -armH * 0.85, 0);
  }
  root.add(armRPivot);

  // --- 5) 다리 (피벗 기준 회전) ---
  const legMat = species === 'bird' ? beakMat : mainMat;
  const legH = 4.4;

  const legLPivot = new THREE.Group();
  legLPivot.position.set(-2.3, 3.8, 0);
  const legLGeo = createShapeGeo(isRound, 3.3, legH, 4.0);
  legLGeo.translate(0, -legH * 0.45, 0.3);
  addOutlinedMesh(legLPivot, legLGeo, legMat, outline * 0.8);
  root.add(legLPivot);

  const legRPivot = new THREE.Group();
  legRPivot.position.set(2.3, 3.8, 0);
  const legRGeo = createShapeGeo(isRound, 3.3, legH, 4.0);
  legRGeo.translate(0, -legH * 0.45, 0.3);
  addOutlinedMesh(legRPivot, legRGeo, legMat, outline * 0.8);
  root.add(legRPivot);

  root.userData = {
    body: bodyGroup,
    head: headGroup,
    armL: armLPivot,
    armR: armRPivot,
    legL: legLPivot,
    legR: legRPivot
  };
  return root;
}

// =========================================================
// 6. 3D 클래식 카트라이더풍 카트 빌더
// =========================================================
function buildClassicKart(kartColor = '#ef4444') {
  const group = new THREE.Group();
  const bodyMat = createToonMat(kartColor);
  const darkMetal = createToonMat('#334155');
  const tireMat = createToonMat('#1e293b');
  const rimMat = createToonMat('#e2e8f0');
  const seatMat = createToonMat('#475569');
  const lightMat = createToonMat('#fef08a');
  const tailLightMat = createToonMat('#f97316');
  const outline = 0.3;

  // 하부 섀시 바닥판
  const chassis = addOutlinedMesh(group, new THREE.BoxGeometry(16, 2.8, 26), darkMetal, outline);
  chassis.position.set(0, 3.2, 0);

  // 메인 차체 & 양옆 사이드 포드
  const mainBody = addOutlinedMesh(group, new THREE.BoxGeometry(14.5, 4.5, 16), bodyMat, outline);
  mainBody.position.set(0, 6.0, -2.5);

  [-1, 1].forEach(s => {
    const pod = addOutlinedMesh(group, new THREE.BoxGeometry(3.8, 3.6, 13), bodyMat, outline * 0.85);
    pod.position.set(s * 8.4, 5.2, -1);
  });

  // 앞 노즈콘 (약간 기울어진 클래식 카트 앞부분)
  const nose = addOutlinedMesh(group, new THREE.BoxGeometry(11.5, 4.0, 9.5), bodyMat, outline);
  nose.position.set(0, 5.6, 9.2);
  nose.rotation.x = 0.14;

  // 앞 번호 스티커 (1)
  const numSticker = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 4.4),
    new THREE.MeshBasicMaterial({ map: frontNumTex })
  );
  numSticker.position.set(0, 7.65, 9.5);
  numSticker.rotation.x = -Math.PI / 2 + 0.14;
  group.add(numSticker);

  // 앞 범퍼 & 헤드라이트
  const frontBumper = addOutlinedMesh(group, new THREE.BoxGeometry(19.5, 2.4, 3.2), darkMetal, outline * 0.8);
  frontBumper.position.set(0, 3.3, 14.2);

  [-1, 1].forEach(s => {
    const hl = addOutlinedMesh(group, new THREE.CylinderGeometry(1.1, 1.1, 1.2, 10), lightMat, 0.18);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(s * 4.5, 6.0, 13.8);
  });

  // 시트 등받이 & 핸들
  const seatBack = addOutlinedMesh(group, new THREE.BoxGeometry(9.5, 6.5, 2.4), seatMat, outline * 0.8);
  seatBack.position.set(0, 9.5, -7.8);
  seatBack.rotation.x = -0.15;

  const steerCol = addOutlinedMesh(group, new THREE.CylinderGeometry(0.7, 0.7, 5.5, 8), darkMetal, 0.15);
  steerCol.position.set(0, 8.6, 4.5);
  steerCol.rotation.x = -0.5;

  const steerWheel = addOutlinedMesh(group, new THREE.TorusGeometry(2.4, 0.55, 8, 16), darkMetal, 0.15);
  steerWheel.position.set(0, 10.6, 3.1);
  steerWheel.rotation.x = -0.5;

  // 뒤쪽 엔진 & 듀얼 배기구 & 노란 번호판 (C A-R)
  const rearBox = addOutlinedMesh(group, new THREE.BoxGeometry(12.5, 6.0, 5.5), bodyMat, outline);
  rearBox.position.set(0, 7.2, -10.8);

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 3.4),
    new THREE.MeshBasicMaterial({ map: rearPlateTex })
  );
  plate.position.set(0, 7.2, -13.65);
  plate.rotation.y = Math.PI;
  group.add(plate);

  [-1, 1].forEach(s => {
    const pipe = addOutlinedMesh(group, new THREE.CylinderGeometry(1.15, 1.35, 4.2, 10), rimMat, 0.18);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(s * 3.8, 4.6, -14.2);

    const tl = addOutlinedMesh(group, new THREE.SphereGeometry(1.0, 8, 8), tailLightMat, 0.15);
    tl.position.set(s * 5.0, 8.2, -13.5);
  });

  // 바퀴 4개 (앞바퀴는 조향 회전 가능하도록 피벗 분리)
  const tireGeo = new THREE.CylinderGeometry(3.6, 3.6, 3.8, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(1.9, 1.9, 4.0, 10);
  rimGeo.rotateZ(Math.PI / 2);

  const frontWheelPivots = [];
  const wheelCoords = [
    [-9.8, 3.6, 8.8, true],
    [9.8, 3.6, 8.8, true],
    [-10.2, 3.9, -8.5, false],
    [10.2, 3.9, -8.5, false]
  ];

  wheelCoords.forEach(([x, y, z, isFront]) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const scale = isFront ? 1.0 : 1.1;
    pivot.scale.setScalar(scale);
    addOutlinedMesh(pivot, tireGeo, tireMat, 0.22);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    pivot.add(rim);
    group.add(pivot);
    if (isFront) frontWheelPivots.push(pivot);
  });

  group.userData = { frontWheels: frontWheelPivots, steerWheel };
  return group;
}

// 아바타 + 카트 통합 플레이어 엔티티
function createPlayerEntity(cfg, kartColor = '#ef4444') {
  const container = new THREE.Group();

  const avatar = buildAvatarModel(cfg);
  container.add(avatar);

  const kart = buildClassicKart(kartColor);
  // 카트라이더처럼 아바타가 운전석에 쏙 들어가 앉아 머리와 핸들 잡은 두 손이 훤히 보이는 구도
  const rider = buildAvatarModel(cfg);
  rider.scale.setScalar(0.95);
  rider.position.set(0, 5.2, -2.6);
  rider.userData.legL.rotation.x = -Math.PI / 2.1;
  rider.userData.legR.rotation.x = -Math.PI / 2.1;
  rider.userData.armL.rotation.x = -Math.PI / 2.2;
  rider.userData.armR.rotation.x = -Math.PI / 2.2;
  rider.userData.armL.rotation.z = -0.18;
  rider.userData.armR.rotation.z = 0.18;
  kart.add(rider);

  kart.visible = false;
  container.add(kart);

  container.userData = {
    avatar,
    kart,
    rider,
    limbs: avatar.userData,
    cfgKey: `${cfg.style}_${cfg.species}_${cfg.color}_${kartColor}`
  };
  return container;
}

// =========================================================
// 7. 스튜디오 씬 (아바타 생성 전용 - 독립 카메라)
// =========================================================
const studioScene = new THREE.Scene();
studioScene.background = new THREE.Color(0x60a5fa);

const studioCamera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 300);
studioCamera.position.set(8, 15, 36);
studioCamera.lookAt(5, 10, 0); // 오른쪽 패널 공간을 고려해 캐릭터를 살짝 왼쪽에 배치

const studioAmb = new THREE.AmbientLight(0xffffff, 0.78);
studioScene.add(studioAmb);
const studioDir = new THREE.DirectionalLight(0xfffbeb, 0.95);
studioDir.position.set(18, 35, 28);
studioDir.castShadow = true;
studioScene.add(studioDir);

// 회전 단상(턴테이블)
const pedestalGroup = new THREE.Group();
studioScene.add(pedestalGroup);
const pedBase = addOutlinedMesh(
  pedestalGroup,
  new THREE.CylinderGeometry(11, 12.5, 3, 24),
  createToonMat('#fde047'),
  0.3
);
pedBase.position.y = -1.5;
const pedTop = new THREE.Mesh(
  new THREE.CylinderGeometry(9.6, 9.6, 0.4, 24),
  createToonMat('#ffffff')
);
pedTop.position.y = 0.1;
pedTop.receiveShadow = true;
pedestalGroup.add(pedTop);

let previewAvatar = null;
let previewRotY = 0.25;

function rebuildPreviewAvatar() {
  if (previewAvatar) studioScene.remove(previewAvatar);
  previewAvatar = buildAvatarModel(avatarConfig);
  previewAvatar.rotation.y = previewRotY;
  studioScene.add(previewAvatar);
}

// =========================================================
// 8. 광장 씬 (카트라이더 마이룸 마당 + 외곽 미니 트랙)
// =========================================================
const plazaScene = new THREE.Scene();
plazaScene.background = new THREE.Color(0x7dd3fc);
plazaScene.fog = new THREE.Fog(0xbae6fd, 260, 620);

const plazaCamera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 1, 900);
plazaCamera.position.set(0, 42, 76);

const plazaAmb = new THREE.AmbientLight(0xffffff, 0.72);
plazaScene.add(plazaAmb);

const plazaSun = new THREE.DirectionalLight(0xfffbeb, 0.95);
plazaSun.position.set(120, 200, 110);
plazaSun.castShadow = true;
plazaSun.shadow.mapSize.width = 2048;
plazaSun.shadow.mapSize.height = 2048;
plazaSun.shadow.camera.left = -220;
plazaSun.shadow.camera.right = 220;
plazaSun.shadow.camera.top = 220;
plazaSun.shadow.camera.bottom = -220;
plazaSun.shadow.camera.near = 20;
plazaSun.shadow.camera.far = 550;
plazaScene.add(plazaSun);

// 광장 공용 주차 카트 목록 (근처 가면 탑승 가능)
const parkedKarts = [
  { x: -34, z: -18, angle: 0.45, color: '#ef4444' },
  { x: -12, z: -24, angle: 0.25, color: '#2563eb' },
  { x: 34, z: -18, angle: -0.45, color: '#f59e0b' }
];

function buildMyRoomPlaza() {
  // 1) 넓은 잔디 대지
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900),
    createToonMat('#65a30d')
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.4;
  grass.receiveShadow = true;
  plazaScene.add(grass);

  // 2) 외곽 아스팔트 미니 트랙 (광장 바깥 사각 루프)
  const trackOuter = new THREE.Mesh(
    new THREE.PlaneGeometry(340, 260),
    createToonMat('#475569')
  );
  trackOuter.rotation.x = -Math.PI / 2;
  trackOuter.position.set(0, -0.2, 20);
  trackOuter.receiveShadow = true;
  plazaScene.add(trackOuter);

  // 트랙 안쪽 잔디 섬
  const innerLawn = new THREE.Mesh(
    new THREE.PlaneGeometry(230, 160),
    createToonMat('#84cc16')
  );
  innerLawn.rotation.x = -Math.PI / 2;
  innerLawn.position.set(0, -0.05, 16);
  innerLawn.receiveShadow = true;
  plazaScene.add(innerLawn);

  // 3) 마이룸 돌바닥 마당 (보도블록)
  const courtyard = new THREE.Mesh(
    new THREE.PlaneGeometry(170, 120),
    new THREE.MeshToonMaterial({ map: createCobbleTexture(), gradientMap: toonGradientMap })
  );
  courtyard.rotation.x = -Math.PI / 2;
  courtyard.position.set(0, 0.05, 12);
  courtyard.receiveShadow = true;
  plazaScene.add(courtyard);

  // 체커 스타트/피니시 라인 (남쪽 직선 트랙)
  const startLine = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 48),
    new THREE.MeshBasicMaterial({ map: createCheckeredTexture() })
  );
  startLine.rotation.x = -Math.PI / 2;
  startLine.position.set(0, -0.1, 125);
  plazaScene.add(startLine);

  // 4) 뒤편 마이룸 하우스 (카트라이더 마이룸 스타일)
  const house = new THREE.Group();
  house.position.set(0, 0, -82);

  const wall = addOutlinedMesh(house, new THREE.BoxGeometry(96, 44, 42), createToonMat('#fef3c7'), 0.5);
  wall.position.y = 22;

  // 붉은 벽돌 느낌 지붕
  const roof = addOutlinedMesh(house, new THREE.ConeGeometry(72, 28, 4), createToonMat('#ea580c'), 0.55);
  roof.position.y = 56;
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.1, 1, 0.65);

  // 나무 현관문
  const door = addOutlinedMesh(house, new THREE.BoxGeometry(18, 26, 3), createToonMat('#92400e'), 0.35);
  door.position.set(0, 13, 21);

  // 현관 처마
  const awning = addOutlinedMesh(house, new THREE.BoxGeometry(28, 3, 12), createToonMat('#b45309'), 0.3);
  awning.position.set(0, 28, 25);

  // 창문 2개 (따뜻한 불빛)
  [-28, 28].forEach(wx => {
    const frame = addOutlinedMesh(house, new THREE.BoxGeometry(16, 16, 2.5), createToonMat('#78350f'), 0.3);
    frame.position.set(wx, 24, 21);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(12, 12, 3), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    glass.position.set(wx, 24, 21.2);
    house.add(glass);
  });

  // 집 앞 화분
  [-15, 15].forEach(px => {
    const pot = addOutlinedMesh(house, new THREE.CylinderGeometry(3.2, 2.4, 4.5, 10), createToonMat('#c2410c'), 0.2);
    pot.position.set(px, 2.25, 25);
    const bush = addOutlinedMesh(house, new THREE.SphereGeometry(3.4, 10, 10), createToonMat('#22c55e'), 0.2);
    bush.position.set(px, 6.2, 25);
  });
  plazaScene.add(house);

  // 5) 하얀 울타리 & 튤립 화단 (마당 좌우)
  const fenceMat = createToonMat('#f8fafc');
  const flowerColors = ['#ef4444', '#facc15', '#fb923c', '#f472b6'];

  [-88, 88].forEach(fx => {
    for (let z = -42; z <= 58; z += 14) {
      const post = addOutlinedMesh(plazaScene, new THREE.BoxGeometry(2.4, 9, 2.4), fenceMat, 0.2);
      post.position.set(fx, 4.5, z);
    }
    const rail = addOutlinedMesh(plazaScene, new THREE.BoxGeometry(1.6, 2.2, 108), fenceMat, 0.2);
    rail.position.set(fx, 6.2, 8);

    // 울타리 바깥쪽 화단 꽃들
    const flowerX = fx > 0 ? fx + 8 : fx - 8;
    for (let z = -38; z <= 54; z += 9) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 3.2, 6), createToonMat('#16a34a'));
      stem.position.set(flowerX, 1.6, z);
      plazaScene.add(stem);

      const bud = addOutlinedMesh(
        plazaScene,
        new THREE.SphereGeometry(2.0, 8, 8),
        createToonMat(flowerColors[Math.abs(z) % flowerColors.length]),
        0.16,
        false
      );
      bud.position.set(flowerX, 3.8, z);
    }
  });

  // 6) 카툰풍 나무 배치
  function placeTree(x, z, scale = 1) {
    const t = new THREE.Group();
    t.position.set(x, 0, z);
    t.scale.setScalar(scale);
    const trunk = addOutlinedMesh(t, new THREE.CylinderGeometry(2.6, 3.6, 16, 10), createToonMat('#92400e'), 0.28);
    trunk.position.y = 8;
    const crown1 = addOutlinedMesh(t, new THREE.SphereGeometry(11, 12, 12), createToonMat('#22c55e'), 0.35);
    crown1.position.y = 20;
    const crown2 = addOutlinedMesh(t, new THREE.SphereGeometry(8.5, 10, 10), createToonMat('#4ade80'), 0.3);
    crown2.position.set(4, 26, 2);
    plazaScene.add(t);
  }

  [
    [-76, -68, 1.2], [-96, -45, 1.0], [76, -68, 1.25], [96, -42, 1.0],
    [-112, 48, 1.15], [112, 48, 1.15], [-195, -90, 1.4], [195, -90, 1.4],
    [-195, 90, 1.3], [195, 90, 1.3]
  ].forEach(([x, z, s]) => placeTree(x, z, s));

  // 7) 트랙 외곽 경고 가드레일 (노랑/검정 쉐브론 감성)
  for (let i = -160; i <= 160; i += 24) {
    const bMat = createToonMat((Math.abs(i / 24) % 2 === 0) ? '#facc15' : '#1e293b');
    const barSouth = addOutlinedMesh(plazaScene, new THREE.BoxGeometry(22, 6, 4), bMat, 0.25);
    barSouth.position.set(i, 3, 152);
  }

  // 8) 하늘 뭉게구름
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [[-120, 110, -180], [40, 125, -210], [160, 105, -160], [-40, 115, 190]].forEach(([cx, cy, cz]) => {
    const c = new THREE.Group();
    c.position.set(cx, cy, cz);
    [0, 12, -12].forEach((ox, idx) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(idx === 0 ? 15 : 10, 10, 10), cloudMat);
      puff.position.set(ox, idx === 0 ? 3 : 0, 0);
      c.add(puff);
    });
    plazaScene.add(c);
  });

  // 9) 공용 주차 카트 배치
  parkedKarts.forEach(pk => {
    const k = buildClassicKart(pk.color);
    k.position.set(pk.x, 0, pk.z);
    k.rotation.y = pk.angle;
    plazaScene.add(k);
  });
}

buildMyRoomPlaza();

// 배기구 연기 파티클 풀
const exhaustParticles = [];
const puffGeo = new THREE.SphereGeometry(1.4, 6, 6);
const puffMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 });

function spawnExhaustPuff(x, z, angle) {
  const mesh = new THREE.Mesh(puffGeo, puffMat.clone());
  const bx = x - Math.sin(angle) * 14 + (Math.random() - 0.5) * 3;
  const bz = z - Math.cos(angle) * 14 + (Math.random() - 0.5) * 3;
  mesh.position.set(bx, 4.2, bz);
  plazaScene.add(mesh);
  exhaustParticles.push({ mesh, life: 1.0 });
}

// =========================================================
// 9. 화면 전환 & 전체화면 / 뒤로가기 방어
// =========================================================
function switchLayer(name) {
  Object.values(layers).forEach(el => el.classList.remove('active'));
  if (layers[name]) layers[name].classList.add('active');
}

function forceFullscreen() {
  try {
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    if (screen.orientation && screen.orientation.lock) {
      screen.orientation.lock('landscape').catch(() => {});
    }
  } catch (e) {}
}

function showExitPopup() {
  if (currentScreen === 'game' || currentScreen === 'avatar') {
    layers.exit.classList.add('active');
  }
}

document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && (currentScreen === 'game' || currentScreen === 'avatar')) {
    showExitPopup();
  }
});

history.pushState(null, null, location.href);
window.addEventListener('popstate', () => {
  history.pushState(null, null, location.href);
  showExitPopup();
});

document.getElementById('btn-exit-yes').addEventListener('click', () => {
  if (myNickname) remove(ref(db, `game2/players/${myNickname}`)).catch(() => {});
  window.location.href = '../index.html';
});

document.getElementById('btn-exit-no').addEventListener('click', () => {
  layers.exit.classList.remove('active');
  forceFullscreen();
});

// =========================================================
// 10. 관리자 설정 팝업
// =========================================================
document.getElementById('btn-admin-open').addEventListener('click', () => {
  layers.admin.classList.add('active');
  document.getElementById('admin-msg').textContent = '';
});
document.getElementById('btn-admin-close').addEventListener('click', () => {
  layers.admin.classList.remove('active');
});
document.getElementById('btn-admin-delete').addEventListener('click', async () => {
  const pw = document.getElementById('admin-pw').value;
  const target = document.getElementById('admin-target').value.trim();
  const msg = document.getElementById('admin-msg');
  const btn = document.getElementById('btn-admin-delete');

  if (pw !== 'tuturu') {
    msg.style.color = '#ef4444';
    msg.textContent = '관리자 코드가 일치하지 않습니다.';
    return;
  }
  if (!target) {
    msg.style.color = '#ef4444';
    msg.textContent = '삭제할 닉네임 또는 ALL을 입력해주세요.';
    return;
  }

  btn.disabled = true;
  btn.textContent = '삭제 중...';
  try {
    if (target === 'ALL') {
      await remove(ref(db, 'users'));
      await remove(ref(db, 'game2'));
      msg.style.color = '#10b981';
      msg.textContent = '전체 DB 초기화 완료!';
    } else {
      await remove(ref(db, `users/${target}`));
      await remove(ref(db, `game2/players/${target}`));
      msg.style.color = '#10b981';
      msg.textContent = `[${target}] 유저 데이터 삭제 완료!`;
    }
  } catch (e) {
    msg.style.color = '#ef4444';
    msg.textContent = '삭제 실패: ' + e.message;
  }
  btn.disabled = false;
  btn.textContent = '데이터 삭제 실행';
});

// =========================================================
// 11. 로그인 -> 인트로(고정) -> 아바타 생성 / 광장 진입
// =========================================================
btnLogin.addEventListener('click', async () => {
  const nickname = document.getElementById('nickname').value.trim();
  const password = document.getElementById('password').value.trim();

  if (nickname.length < 2 || password.length < 4) {
    errorMsg.textContent = '닉네임 2자, 비밀번호 4자 이상 입력해주세요.';
    return;
  }

  errorMsg.textContent = '접속 중...';
  btnLogin.disabled = true;
  forceFullscreen();

  try {
    const snap = await get(child(ref(db), `users/${nickname}`));
    const userData = snap.val();

    if (snap.exists() && userData.password !== password) {
      errorMsg.textContent = '비밀번호가 틀렸습니다.';
      btnLogin.disabled = false;
      return;
    }

    if (!snap.exists()) {
      await set(ref(db, `users/${nickname}`), { password, money: 0, winCount: 0 });
    }

    myNickname = nickname;
    if (userData && userData.avatar && userData.avatar.species) {
      hasSavedAvatar = true;
      avatarConfig = {
        style: userData.avatar.style || 'round',
        species: userData.avatar.species || 'bear',
        color: userData.avatar.color || '#ef4444'
      };
    } else {
      hasSavedAvatar = false;
    }

    startIntro();
  } catch (err) {
    errorMsg.textContent = '서버 접속 실패';
    btnLogin.disabled = false;
  }
});

function startIntro() {
  currentScreen = 'intro';
  switchLayer('intro');
  canStartGame = false;

  const pub = document.getElementById('intro-publisher');
  const game = document.getElementById('intro-game');
  const loader = document.getElementById('loading-indicator');
  const touchText = document.getElementById('touch-to-start');

  pub.style.display = 'flex';
  game.style.display = 'none';
  loader.style.display = 'flex';
  touchText.style.display = 'none';

  setTimeout(() => pub.classList.add('fade-in'), 100);

  setTimeout(() => {
    pub.classList.remove('fade-in');
    setTimeout(() => {
      pub.style.display = 'none';
      game.style.display = 'flex';
      setTimeout(() => game.classList.add('fade-in'), 50);
    }, 800);
  }, 2000);

  setTimeout(() => {
    loader.style.display = 'none';
    touchText.style.display = 'block';
    canStartGame = true;
  }, 4800);
}

function proceedAfterIntro() {
  if (!canStartGame) return;
  canStartGame = false;

  // BGM은 화면 터치 시(아바타 생성창 진입 시점부터) 재생
  bgm.volume = 0.5;
  bgm.play().catch(() => {});

  if (!hasSavedAvatar) {
    openAvatarCreator();
  } else {
    enterPlaza();
  }
}

layers.intro.addEventListener('pointerdown', proceedAfterIntro);

// =========================================================
// 12. 아바타 생성창 로직 (3D 회전 프리뷰)
// =========================================================
function openAvatarCreator() {
  currentScreen = 'avatar';
  switchLayer('avatar');
  rebuildPreviewAvatar();
}

document.querySelectorAll('.style-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.style-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    avatarConfig.style = btn.dataset.style;
    rebuildPreviewAvatar();
  });
});

document.querySelectorAll('.species-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.species-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    avatarConfig.species = btn.dataset.species;
    rebuildPreviewAvatar();
  });
});

document.querySelectorAll('.color-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    avatarConfig.color = btn.dataset.color;
    rebuildPreviewAvatar();
  });
});

// 캔버스 드래그로 아바타 360도 회전
let dragActive = false, dragLastX = 0;
renderer.domElement.addEventListener('pointerdown', e => {
  if (currentScreen === 'avatar') {
    dragActive = true;
    dragLastX = e.clientX;
  }
});
window.addEventListener('pointermove', e => {
  if (dragActive && currentScreen === 'avatar' && previewAvatar) {
    previewRotY += (e.clientX - dragLastX) * 0.015;
    previewAvatar.rotation.y = previewRotY;
    dragLastX = e.clientX;
  }
});
window.addEventListener('pointerup', () => { dragActive = false; });

document.getElementById('btn-create-avatar').addEventListener('click', async () => {
  const btn = document.getElementById('btn-create-avatar');
  btn.disabled = true;
  btn.textContent = '저장 중...';
  try {
    await update(ref(db, `users/${myNickname}`), { avatar: avatarConfig });
    hasSavedAvatar = true;
    enterPlaza();
  } catch (e) {
    btn.disabled = false;
    btn.textContent = '이 아바타로 광장 입장!';
  }
});

// =========================================================
// 13. 광장 진입 & 조작계 (PC 키보드 + 모바일 멀티터치)
// =========================================================
function enterPlaza() {
  currentScreen = 'game';
  switchLayer('game');

  myState.style = avatarConfig.style;
  myState.species = avatarConfig.species;
  myState.color = avatarConfig.color;
  myState.x = (Math.random() - 0.5) * 30;
  myState.z = 26 + (Math.random() - 0.5) * 14;
  myState.angle = 0;
  myState.mode = 'avatar';
  myState.speed = 0;

  if (myPlayerObj) plazaScene.remove(myPlayerObj);
  myPlayerObj = createPlayerEntity(avatarConfig, myState.kartColor);
  plazaScene.add(myPlayerObj);

  // 초기 카메라 위치 세팅
  plazaCamera.position.set(myState.x, 38, myState.z + 52);
  plazaCamera.lookAt(myState.x, 10, myState.z);

  isPlaying = true;

  // Firebase 멀티플레이 연동 + 접속 종료 시 자동 정리
  const myPlayerRef = ref(db, `game2/players/${myNickname}`);
  onDisconnect(myPlayerRef).remove();
  set(myPlayerRef, myState);

  onValue(ref(db, 'game2/players'), snap => {
    syncOtherPlayers(snap.val());
  });

  if (syncIntervalId) clearInterval(syncIntervalId);
  syncIntervalId = setInterval(() => {
    if (isPlaying) update(myPlayerRef, myState);
  }, 55);
}

// 키보드 상태 (PC)
const keys = { up: false, down: false, left: false, right: false, accel: false, brake: false };

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (currentScreen === 'intro' && canStartGame && (k === ' ' || k === 'enter')) {
    e.preventDefault();
    proceedAfterIntro();
    return;
  }
  if (currentScreen !== 'game') return;

  if (k === 'w' || k === 'arrowup') { keys.up = true; keys.accel = true; }
  if (k === 's' || k === 'arrowdown') { keys.down = true; keys.brake = true; }
  if (k === 'a' || k === 'arrowleft') keys.left = true;
  if (k === 'd' || k === 'arrowright') keys.right = true;
  if (k === ' ' && btnAction.style.display !== 'none') {
    e.preventDefault();
    toggleKart();
  }
});

window.addEventListener('keyup', e => {
  const k = e.key.toLowerCase();
  if (k === 'w' || k === 'arrowup') { keys.up = false; keys.accel = false; }
  if (k === 's' || k === 'arrowdown') { keys.down = false; keys.brake = false; }
  if (k === 'a' || k === 'arrowleft') keys.left = false;
  if (k === 'd' || k === 'arrowright') keys.right = false;
});

// 모바일 조이스틱 (멀티터치 pointerId 분리 추적)
let joyPointerId = null, joyX = 0, joyY = 0;
const joyZone = document.getElementById('joystick-zone');
const joyKnob = document.getElementById('joystick-knob');

joyZone.addEventListener('pointerdown', e => {
  e.preventDefault();
  joyPointerId = e.pointerId;
  joyZone.setPointerCapture(e.pointerId);
  updateJoy(e);
});
joyZone.addEventListener('pointermove', e => {
  if (e.pointerId === joyPointerId) updateJoy(e);
});
function resetJoy(e) {
  if (e.pointerId === joyPointerId) {
    joyPointerId = null;
    joyX = 0; joyY = 0;
    joyKnob.style.transform = 'translate(-50%, -50%)';
  }
}
joyZone.addEventListener('pointerup', resetJoy);
joyZone.addEventListener('pointercancel', resetJoy);

function updateJoy(e) {
  const rect = joyZone.getBoundingClientRect();
  let dx = e.clientX - rect.left - rect.width / 2;
  let dy = e.clientY - rect.top - rect.height / 2;
  const dist = Math.hypot(dx, dy);
  const maxDist = rect.width / 2 - 12;
  if (dist > maxDist) {
    dx = (dx / dist) * maxDist;
    dy = (dy / dist) * maxDist;
  }
  joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  joyX = dx / maxDist;
  joyY = dy / maxDist;
}

// 모바일 카트 버튼 (멀티터치 완벽 지원)
function bindTouchBtn(id, keyName) {
  const btn = document.getElementById(id);
  btn.addEventListener('pointerdown', e => {
    e.preventDefault();
    btn.setPointerCapture(e.pointerId);
    btn.classList.add('pressed');
    keys[keyName] = true;
  });
  const release = e => {
    e.preventDefault();
    btn.classList.remove('pressed');
    keys[keyName] = false;
  };
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
}
bindTouchBtn('btn-left', 'left');
bindTouchBtn('btn-right', 'right');
bindTouchBtn('btn-accel', 'accel');
bindTouchBtn('btn-brake', 'brake');

// 카트 타기 / 내리기
let nearKartColor = '#ef4444';
btnAction.addEventListener('pointerdown', e => {
  e.preventDefault();
  toggleKart();
});

function toggleKart() {
  if (myState.mode === 'avatar') {
    myState.mode = 'kart';
    myState.speed = 0;
    myState.kartColor = nearKartColor;

    // 선택한 공용 카트 색상으로 내 카트 모델 교체
    plazaScene.remove(myPlayerObj);
    myPlayerObj = createPlayerEntity(avatarConfig, myState.kartColor);
    plazaScene.add(myPlayerObj);

    joyZone.style.display = 'none';
    document.getElementById('kart-controls-left').style.display = 'flex';
    document.getElementById('kart-controls-right').style.display = 'flex';
    speedometer.style.display = 'block';
    btnAction.textContent = '내리기';
    btnAction.style.display = 'block';
  } else {
    myState.mode = 'avatar';
    myState.speed = 0;
    myState.x += Math.cos(myState.angle) * 14;
    myState.z -= Math.sin(myState.angle) * 14;

    joyZone.style.display = 'block';
    document.getElementById('kart-controls-left').style.display = 'none';
    document.getElementById('kart-controls-right').style.display = 'none';
    speedometer.style.display = 'none';
    btnAction.textContent = '타기';
    btnAction.style.display = 'none';
  }
}

// =========================================================
// 14. 멀티플레이어 동기화 & 닉네임 태그
// =========================================================
function syncOtherPlayers(playersData) {
  const data = playersData || {};
  const count = Object.keys(data).length;
  hudPlayerCount.textContent = `${Math.max(1, count)}명 접속`;

  Object.keys(data).forEach(nick => {
    if (nick === myNickname) return;
    const p = data[nick];
    const cfg = {
      style: p.style || 'round',
      species: p.species || 'bear',
      color: p.color || '#3b82f6'
    };
    const kColor = p.kartColor || '#ef4444';
    const key = `${cfg.style}_${cfg.species}_${cfg.color}_${kColor}`;

    if (!otherPlayers[nick] || otherPlayers[nick].userData.cfgKey !== key) {
      if (otherPlayers[nick]) plazaScene.remove(otherPlayers[nick]);
      otherPlayers[nick] = createPlayerEntity(cfg, kColor);
      otherPlayers[nick].position.set(p.x || 0, 0, p.z || 0);
      plazaScene.add(otherPlayers[nick]);
    }
    otherPlayers[nick].userData.target = p;
  });

  // 나간 유저 정리
  Object.keys(otherPlayers).forEach(nick => {
    if (!data[nick]) {
      plazaScene.remove(otherPlayers[nick]);
      delete otherPlayers[nick];
      if (labelPool[nick]) {
        labelPool[nick].remove();
        delete labelPool[nick];
      }
    }
  });
}

function animateLimbs(limbs, isMoving, timeSec, speedFactor = 1) {
  if (isMoving) {
    const t = timeSec * 12 * speedFactor;
    limbs.armL.rotation.x = Math.sin(t) * 0.75;
    limbs.armR.rotation.x = -Math.sin(t) * 0.75;
    limbs.legL.rotation.x = -Math.sin(t) * 0.8;
    limbs.legR.rotation.x = Math.sin(t) * 0.8;
    limbs.body.position.y = 6.2 + Math.abs(Math.sin(t)) * 1.1;
    limbs.head.position.y = 14.4 + Math.abs(Math.sin(t)) * 1.1;
    limbs.head.rotation.z = Math.sin(t) * 0.08;
  } else {
    // 대기 시 살짝 숨 쉬는 모션
    const breath = Math.sin(timeSec * 3.2) * 0.35;
    limbs.armL.rotation.x *= 0.82;
    limbs.armR.rotation.x *= 0.82;
    limbs.legL.rotation.x *= 0.82;
    limbs.legR.rotation.x *= 0.82;
    limbs.body.position.y = 6.2 + breath;
    limbs.head.position.y = 14.4 + breath;
    limbs.head.rotation.z *= 0.82;
  }
}

function updateNameTags() {
  const all = {};
  if (myPlayerObj) all[myNickname] = myPlayerObj;
  Object.assign(all, otherPlayers);

  Object.keys(all).forEach(nick => {
    const obj = all[nick];
    if (!labelPool[nick]) {
      const el = document.createElement('div');
      el.className = 'name-label' + (nick === myNickname ? ' is-me' : '');
      el.textContent = nick;
      labelsContainer.appendChild(el);
      labelPool[nick] = el;
    }

    const pos = obj.position.clone();
    pos.y += 24;
    pos.project(plazaCamera);

    const el = labelPool[nick];
    if (pos.z < 1 && pos.z > -1) {
      const x = (pos.x * 0.5 + 0.5) * window.innerWidth;
      const y = (-pos.y * 0.5 + 0.5) * window.innerHeight;
      el.style.display = 'block';
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
    } else {
      el.style.display = 'none';
    }
  });
}

// =========================================================
// 15. 메인 통합 렌더링 루프 (항상 실행 -> 아바타창/광장 모두 정상 출력)
// =========================================================
const camLookTarget = new THREE.Vector3();
let frameTick = 0;

function mainLoop(nowMs) {
  const timeSec = nowMs * 0.001;
  frameTick++;

  // [A] 아바타 생성창 렌더링
  if (currentScreen === 'avatar') {
    if (previewAvatar) {
      animateLimbs(previewAvatar.userData, false, timeSec);
    }
    renderer.render(studioScene, studioCamera);
    return;
  }

  // [B] 광장 게임 렌더링
  if (currentScreen === 'game' && isPlaying && myPlayerObj) {
    if (myState.mode === 'avatar') {
      let mx = 0, mz = 0;
      if (keys.left) mx -= 1;
      if (keys.right) mx += 1;
      if (keys.up) mz -= 1;
      if (keys.down) mz += 1;
      if (mx === 0 && mz === 0 && joyPointerId !== null) {
        mx = joyX;
        mz = joyY;
      }

      const mag = Math.hypot(mx, mz);
      if (mag > 0.08) {
        const nx = mx / Math.max(1, mag);
        const nz = mz / Math.max(1, mag);
        myState.x += nx * 1.15;
        myState.z += nz * 1.15;
        myState.angle = Math.atan2(nx, nz);
        myState.moving = true;
      } else {
        myState.moving = false;
      }

      // 공용 카트 근처 판정
      let closestDist = Infinity;
      parkedKarts.forEach(pk => {
        const d = Math.hypot(myState.x - pk.x, myState.z - pk.z);
        if (d < closestDist) {
          closestDist = d;
          nearKartColor = pk.color;
        }
      });
      btnAction.style.display = closestDist < 26 ? 'block' : 'none';

    } else if (myState.mode === 'kart') {
      const steerInput = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
      myState.steer += (steerInput - myState.steer) * 0.22;

      if (keys.accel) myState.speed += 0.14;
      else if (keys.brake) myState.speed -= 0.18;

      // 마찰력 & 최대 속도 제한
      myState.speed *= 0.968;
      if (myState.speed > 3.8) myState.speed = 3.8;
      if (myState.speed < -1.4) myState.speed = -1.4;

      // 속도가 있을 때 더 자연스럽게 회전 (정지 상태에서도 미세 조향 허용)
      const turnPower = 0.032 + Math.min(Math.abs(myState.speed) / 3.8, 1) * 0.025;
      const reverseFlip = myState.speed < -0.15 ? -1 : 1;
      myState.angle += myState.steer * turnPower * reverseFlip;

      myState.x += Math.sin(myState.angle) * myState.speed;
      myState.z += Math.cos(myState.angle) * myState.speed;
      myState.moving = Math.abs(myState.speed) > 0.08;

      // 배기구 연기 연출
      if (keys.accel && frameTick % 4 === 0) {
        spawnExhaustPuff(myState.x, myState.z, myState.angle);
      }

      // 속도계 UI 갱신 (카트라이더 km/h 감성)
      const kmh = Math.round(Math.abs(myState.speed) * 58);
      speedValueEl.textContent = String(kmh).padStart(3, '0');
      speedBarEl.style.width = `${Math.min(100, (kmh / 220) * 100)}%`;
      btnAction.style.display = 'block';
    }

    // 맵 경계 제한 (집 건물 충돌 방지 + 트랙 외곽 제한)
    myState.x = Math.max(-162, Math.min(162, myState.x));
    myState.z = Math.max(-55, Math.min(142, myState.z));

    // 내 3D 모델 동기화
    myPlayerObj.position.set(myState.x, 0, myState.z);
    myPlayerObj.rotation.y = myState.angle;
    myPlayerObj.userData.avatar.visible = (myState.mode === 'avatar');
    myPlayerObj.userData.kart.visible = (myState.mode === 'kart');

    if (myState.mode === 'avatar') {
      animateLimbs(myPlayerObj.userData.limbs, myState.moving, timeSec);
    } else {
      // 카트 앞바퀴, 핸들, 탑승자 머리 조향 연출
      myPlayerObj.userData.kart.userData.frontWheels.forEach(w => {
        w.rotation.y = myState.steer * 0.45;
      });
      myPlayerObj.userData.kart.userData.steerWheel.rotation.z = myState.steer * 0.6;
      myPlayerObj.userData.rider.userData.head.rotation.y = myState.steer * 0.32;
    }

    // 다른 유저 부드러운 보간 & 애니메이션
    Object.values(otherPlayers).forEach(obj => {
      const t = obj.userData.target;
      if (!t) return;
      obj.position.x += (t.x - obj.position.x) * 0.18;
      obj.position.z += (t.z - obj.position.z) * 0.18;

      // 각도 최단 경로 보간
      let diff = t.angle - obj.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      obj.rotation.y += diff * 0.2;

      obj.userData.avatar.visible = (t.mode === 'avatar');
      obj.userData.kart.visible = (t.mode === 'kart');
      if (t.mode === 'avatar') {
        animateLimbs(obj.userData.limbs, t.moving, timeSec);
      }
    });

    // 배기구 파티클 업데이트
    for (let i = exhaustParticles.length - 1; i >= 0; i--) {
      const p = exhaustParticles[i];
      p.life -= 0.035;
      p.mesh.position.y += 0.18;
      p.mesh.scale.addScalar(0.05);
      p.mesh.material.opacity = Math.max(0, p.life * 0.65);
      if (p.life <= 0) {
        plazaScene.remove(p.mesh);
        p.mesh.material.dispose();
        exhaustParticles.splice(i, 1);
      }
    }

    // 카메라 모드 전환 (걷기: 마이룸 3인칭 원근 / 탑승: 카트라이더 후방 추적)
    let targetCamX, targetCamY, targetCamZ, lookX, lookY, lookZ;
    if (myState.mode === 'avatar') {
      targetCamX = myState.x;
      targetCamY = 38;
      targetCamZ = myState.z + 52;
      lookX = myState.x;
      lookY = 10;
      lookZ = myState.z - 6;
    } else {
      const backDist = 38 + Math.abs(myState.speed) * 2.5;
      targetCamX = myState.x - Math.sin(myState.angle) * backDist;
      targetCamY = 19;
      targetCamZ = myState.z - Math.cos(myState.angle) * backDist;
      lookX = myState.x + Math.sin(myState.angle) * 18;
      lookY = 9;
      lookZ = myState.z + Math.cos(myState.angle) * 18;
    }

    plazaCamera.position.x += (targetCamX - plazaCamera.position.x) * 0.1;
    plazaCamera.position.y += (targetCamY - plazaCamera.position.y) * 0.1;
    plazaCamera.position.z += (targetCamZ - plazaCamera.position.z) * 0.1;
    camLookTarget.lerp(new THREE.Vector3(lookX, lookY, lookZ), 0.14);
    plazaCamera.lookAt(camLookTarget);

    updateNameTags();
    renderer.render(plazaScene, plazaCamera);
  }
}

renderer.setAnimationLoop(mainLoop);

// 화면 크기 / 가로모드 회전 대응
function handleResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  studioCamera.aspect = w / h;
  studioCamera.updateProjectionMatrix();
  plazaCamera.aspect = w / h;
  plazaCamera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
window.addEventListener('resize', handleResize);
window.addEventListener('orientationchange', () => setTimeout(handleResize, 200));
