import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { loadCoreTexturesAsync, loadExtraTexturesAsync, buildIndoorEnvMap } from "../suite3416/textures.js";
import { buildRoomShell } from "../suite3416/room-shell.js";
import { buildCoreFurniture } from "../suite3416/furniture-core.js";
import { buildPropsLayers } from "../suite3416/props-lab-clutter.js";
import { buildZone2Bedroom } from "../suite3416/zone2-bedroom.js";
import { buildZone34FoyerGuest } from "../suite3416/zone34-foyer-guest.js";
import { buildZone5Bathroom } from "../suite3416/zone5-bathroom.js";
import { buildZone6Corridor } from "../suite3416/zone6-corridor.js";
import { buildZone7Lobby } from "../suite3416/zone7-lobby.js";
import { computeResponsiveFov } from "../suite3416/player-controls.js";
import { REAL_MIRRORS } from "../suite3416/mirror-reflector.js";

import { createHorrorAudio } from "./horror-audio.js?v=10";
import {
  createHorrorRby1Model,
  animateHorrorRby1,
  createSeekerFirstPersonArm,
  animateSeekerFirstPersonArm
} from "./horror-entities.js?v=10";
import {
  PAINT_SWATCHES,
  POSE_LIST,
  PAINT_SIZE,
  createPaintableChameleon,
  animateChameleonPose,
  sampleWorldColorAtCrosshair
} from "./horror-paint.js?v=10";
import { createChaosPropManager } from "./horror-props-chaos.js?v=10";
import {
  createSharedElevatorController,
  isInsideCabin34,
  isInsideCabin1F,
  isNearCall34,
  isNearCall1F
} from "./horror-elevator.js?v=10";
import { createAiSeeker, createSoloAiHiders, HIDER_SPAWNS } from "./horror-ai.js?v=10";
import { createHorrorMultiplayer } from "./horror-multiplayer.js?v=10";

const $ = (id) => document.getElementById(id);
const yieldUI = (ms = 12) =>
  new Promise((resolve) => {
    let done = false;
    const fin = () => { if (!done) { done = true; resolve(); } };
    setTimeout(fin, Math.max(ms, 22));
    if (typeof requestAnimationFrame === "function" && document.visibilityState !== "hidden") {
      requestAnimationFrame(() => setTimeout(fin, 0));
    }
  });

const audio = createHorrorAudio();

// ★ 총 실 플레이 시간 6분 = 첫 1분(60초) 숨기·기억 + 5분(300초) 사냥! ★
const HIDE_DURATION_MS = 60000;
const HUNT_DURATION_MS = 300000;
const SEEKER_SPEED     = 3.48; // 술래 이속 버프!
const HIDER_SPEED      = 2.22; // 숨는 사람 이속 너프!
const GRAVITY          = -14.8;
const JUMP_VEL         = 5.65; // 최대 점프 높이 ~1.08m (침대·소파·책상·카운터·소품 밟고 올라서기!)

// =========================================================================
// 1. 렌더러 · 씬 · 카메라 · 술래 1인칭 팔 뷰모델 · 광(光) 후레쉬
// =========================================================================
const canvas = $("horror-canvas");
const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth < 820;
// ★ v6 모바일 발열 제어: 기본 발열절전(모바일 0.82x · 36fps 캡 -> 120Hz 폰 발열 65% 절감!) ★
let thermalCoolMode = isMobile;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: isMobile ? "low-power" : "high-performance" });
function applyRendererThermalSettings() {
  const pr = thermalCoolMode ? Math.min(window.devicePixelRatio || 1, 0.82) : Math.min(window.devicePixelRatio || 1, isMobile ? 1.0 : 1.2);
  renderer.setPixelRatio(pr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}
applyRendererThermalSettings();
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.shadowMap.enabled = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x16141a);
scene.fog = new THREE.FogExp2(0x18151d, 0.011);

const camera = new THREE.PerspectiveCamera(
  computeResponsiveFov(window.innerWidth / window.innerHeight, false),
  window.innerWidth / window.innerHeight,
  0.10,
  isMobile ? 38 : 54
);
camera.rotation.order = "YXZ";
scene.add(camera);

const seekerFpArm = createSeekerFirstPersonArm();
seekerFpArm.visible = false;
camera.add(seekerFpArm);

window.addEventListener("resize", () => {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.fov = computeResponsiveFov(aspect, false);
  camera.updateProjectionMatrix();
  applyRendererThermalSettings();
});

// ★ v9 밝고 선명한 호텔 실내 조명 (발열 증가 0% · 색칠 위장/탐색 시 방 색감이 또렷하게 보임!) ★
const hemi = new THREE.HemisphereLight(0xfff4e4, 0xa89584, 1.38);
scene.add(hemi);

// 무그림자 단일 방향광 1개 (입체감/명암 선명화 · 모바일 GPU 부하 거의 0%)
const fillDirLight = new THREE.DirectionalLight(0xfff7ec, 0.62);
fillDirLight.position.set(12, 24, 10);
scene.add(fillDirLight);

const EMERGENCY_BEACONS_34F = [[9.49, 2.52, 5.00], [13.80, 2.65, 19.80]];
const EMERGENCY_BEACONS_1F  = [[116.5, 3.20, 0.0], [132.5, 3.60, 4.0]];
const emergencyRed = new THREE.PointLight(0xff3848, 0.85, 14.0, 1.6);
emergencyRed.position.set(9.49, 2.52, 5.00);
scene.add(emergencyRed);

// 메인 헤드램프 / 손전등 (숨는 사람도 환하고 쾌적 + 술래는 초고광량 광 후레쉬!)
const flashLight = new THREE.SpotLight(0xfff9f0, 3.2, 24.0, Math.PI * 0.38, 0.52, 1.0);
const flashTarget = new THREE.Object3D();
scene.add(flashLight, flashTarget);
flashLight.target = flashTarget;

const playerSelfGlow = new THREE.PointLight(0xfff0dc, 1.15, 11.0, 1.15);
scene.add(playerSelfGlow);

function applyVisionProfile(asSeeker) {
  if (asSeeker) {
    // ★ 술래 머리 광 후레쉬: 구석구석 초고광량 서치라이트 시야! ★
    flashLight.color.setHex(0xffffff);
    flashLight.intensity = 7.8;
    flashLight.distance = 42.0;
    flashLight.angle = Math.PI * 0.44;
    flashLight.penumbra = 0.42;
    flashLight.decay = 0.85;
    playerSelfGlow.color.setHex(0xf8fcff);
    playerSelfGlow.intensity = 1.95;
    playerSelfGlow.distance = 16.0;
    playerSelfGlow.decay = 1.05;
    hemi.intensity = 1.50;
    fillDirLight.intensity = 0.72;
    scene.fog.density = 0.007;
    renderer.toneMappingExposure = 1.24;
  } else {
    // ★ v9 숨는 사람: 주변 벽·가구 색상을 정확히 보고 색칠할 수 있는 쾌적한 호텔 밝기! ★
    flashLight.color.setHex(0xfff8ee);
    flashLight.intensity = 3.2;
    flashLight.distance = 24.0;
    flashLight.angle = Math.PI * 0.38;
    flashLight.penumbra = 0.52;
    flashLight.decay = 1.0;
    playerSelfGlow.color.setHex(0xffefd8);
    playerSelfGlow.intensity = 1.15;
    playerSelfGlow.distance = 11.0;
    playerSelfGlow.decay = 1.15;
    hemi.intensity = 1.38;
    fillDirLight.intensity = 0.62;
    scene.fog.density = 0.011;
    renderer.toneMappingExposure = 1.16;
  }
}

// =========================================================================
// 2. 토스트 & 플래시 헬퍼
// =========================================================================
let toastT = null;
function showToast(msg, ms = 2800) {
  const box = $("horror-toast");
  if (!box || !msg) return;
  box.textContent = msg;
  box.classList.remove("hidden");
  clearTimeout(toastT);
  toastT = setTimeout(() => box.classList.add("hidden"), ms);
}

function triggerBloodFlash(intense = false) {
  const el = $("blood-flash");
  if (!el) return;
  el.classList.remove("hidden", "intense", "hit");
  void el.offsetWidth;
  el.classList.add(intense ? "intense" : "hit");
  setTimeout(() => el.classList.remove("hit", "intense"), intense ? 680 : 360);
}

function setLoad(pct, msg) {
  const b = $("load-bar"), s = $("load-sub");
  if (b) b.style.width = `${Math.round(pct)}%`;
  if (s && msg) s.textContent = `[${Math.round(pct)}%] ${msg}`;
}

// =========================================================================
// 3. 3416호(ZONE 1~6) + 1F 로비(ZONE 7) 빌드 & 공포 정전 리라이팅
// =========================================================================
const colliders = [];
const doorsList = [];
let mapReady = false;
let zone6Ref = null;
let zone7Ref = null;
let zoneGroups = {};

const chaosProps = createChaosPropManager(scene, colliders);

// ★ v9 쾌적한 야간 호텔 톤 보정 (기존 암전 84% 삭감 제거 -> 벽지·조명·가구 색감 생생하게 보존!) ★
function applyHorrorBlackoutPass(rootGroup) {
  if (!rootGroup) return;
  rootGroup.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (!m) return;
      if (m.emissive && m.emissiveIntensity > 0.35) {
        m.emissiveIntensity = Math.min(m.emissiveIntensity * 0.72, 1.15);
      }
      if (m.isMeshBasicMaterial && m.color && !m.map) {
        const c = m.color.getHex();
        if (c !== 0x4de6ff && c !== 0xff2222 && c !== 0x38bdf8) m.color.multiplyScalar(0.86);
      }
    });
  });
}

// ★ v6 34F 구역별 스마트 컬링: 실내에선 77m 복도 OFF / 복도에선 실내 OFF / 욕실에선 메인룸 OFF (드로콜 50~65% 절감!) ★
function updateFloorVisibility(refX, refZ = 4.95) {
  const on1F = refX > 80.0;
  const inBath = !on1F && refX > 5.55 && refX < 8.40 && refZ < 3.10;
  const deepCorr = !on1F && (refX > 10.6 || refZ < -6.2 || refZ > 9.4);
  const farDoor = !on1F && (refX > 11.4 || refZ < -8.0 || refZ > 11.5);
  const canSeeCorr = !on1F && (refX >= 6.4 && refZ >= 3.2 || refX >= 8.2);

  if (zoneGroups.shell) zoneGroups.shell.visible = !on1F && !farDoor;
  if (zoneGroups.core) zoneGroups.core.visible = !on1F && !deepCorr && !inBath;
  if (zoneGroups.lab) zoneGroups.lab.visible = !on1F && !deepCorr && !inBath;
  if (zoneGroups.clutter) zoneGroups.clutter.visible = !on1F && !deepCorr && !inBath;
  if (zoneGroups.zone2) zoneGroups.zone2.visible = !on1F && !deepCorr;
  if (zoneGroups.zone34) zoneGroups.zone34.visible = !on1F && !farDoor && !inBath;
  if (zoneGroups.zone5) zoneGroups.zone5.visible = !on1F && !deepCorr;
  if (zoneGroups.zone6) zoneGroups.zone6.visible = canSeeCorr;
  if (zoneGroups.zone7) zoneGroups.zone7.visible = on1F;
  chaosProps.setFloorVisible(on1F);
}

async function loadHorrorMap() {
  const noopReg = () => {};
  setLoad(6, "3416호 핵심 텍스처 로딩 중...");
  await yieldUI();
  if (!isMobile) { try { scene.environment = buildIndoorEnvMap(renderer); } catch (_) {} }
  const tex = await loadCoreTexturesAsync(renderer, (r) => setLoad(8 + r * 22, "핵심 텍스처 디코딩 중..."));

  const tagClimbableSlice = (startIdx, endIdx, fn) => {
    for (let i = startIdx; i < endIdx; i++) {
      const b = colliders[i];
      if (!b) continue;
      const h = fn(b);
      if (h && h > 0.1 && h < 2.2) {
        b.maxY = h;
        b.climbable = true;
      }
    }
  };

  setLoad(32, "ZONE 1 메인룸 구축 중...");
  await yieldUI();
  const shell = buildRoomShell(scene, tex, noopReg, colliders);
  // ★ v6 핵심 수정: 메인룸 동쪽 검은 대리석 4열 수납장(X=5.53..6.13, Z=0.53..2.97, Y=0.88m) 앞을 막던 통짜 벽 충돌체 분할! ★
  for (let i = colliders.length - 1; i >= 0; i--) {
    const b = colliders[i];
    if (b.minX > 5.2 && b.maxX > 6.0 && b.minZ < 0.0 && b.maxZ > 4.2 && b.maxZ < 4.6) {
      colliders.splice(i, 1);
      colliders.push(
        { minX: 5.42, maxX: 6.18, minZ: -0.20, maxZ: 0.50, solidWall: true }, // 알코브 북측 벽
        { minX: 5.42, maxX: 6.18, minZ: 3.00,  maxZ: 4.38, solidWall: true }, // 알코브 남측 벽
        { minX: 6.10, maxX: 6.26, minZ: 0.45,  maxZ: 3.05, solidWall: true }, // 대리석 수납장 뒷벽
        { minX: 5.50, maxX: 6.10, minZ: 0.52,  maxZ: 2.98, maxY: 0.88, climbable: true } // ★ 밟고 올라설 수 있는 동쪽 대리석 수납장! ★
      );
      break;
    }
  }

  const cCore0 = colliders.length;
  const core = buildCoreFurniture(scene, tex, noopReg, colliders);
  // ★ ZONE 1 메인룸 가구 정확한 실측 상판 높이 태그! ★
  tagClimbableSlice(cCore0, colliders.length, (b) => {
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    if (cz > 7.2 && cx > 1.4) return 0.50;         // 남측 TV 대리석 거실장
    if (cx < 1.15 && cz > 4.6) return 0.50;        // 서측 브라운 3인 소파
    if (cx < 0.8 && cz > 7.6) return 0.62;         // 남서 램프 테이블
    if (cx > 1.05 && cx < 1.9 && cz > 6.0) return 0.45; // 검정 사각 테이블
    if (cz > 0.9 && cz < 2.2 && cx > 1.7) return 0.93;  // 북측 흰 대형 책상
    if (cz < 0.7 && cx > 1.6) return 0.48;         // 북벽 벨벳 의자 3개
    if (cx < 1.35 && cz > 2.8 && cz < 4.6) return 0.76; // 서측 블랙 데스크
    if (cx > 1.35 && cx < 2.05 && cz > 3.3 && cz < 4.1) return 0.48; // 사무용 의자
    return 0.52;                                    // 크림 1인 소파 ①·②
  });
  // ★ v6 통과현상 수정: 누락됐던 흰 튤립 바스툴 · 원형 유리탁자 충돌체(+밟기 가능!) 추가! ★
  colliders.push(
    { minX: 4.65, maxX: 5.07, minZ: 1.75, maxZ: 2.17, maxY: 0.66, climbable: true }, // 흰 튤립 바스툴
    { minX: 2.38, maxX: 2.94, minZ: 6.28, maxZ: 6.84, maxY: 0.52, climbable: true }  // 원형 유리탁자
  );

  const cProps0 = colliders.length;
  const props = buildPropsLayers(scene, tex, noopReg, colliders, {});
  props.labGroup.children.forEach((ch) => {
    if (Math.abs(ch.position.x - 3.26) < 0.2 && Math.abs(ch.position.z - 4.62) < 0.2) ch.visible = false;
  });
  for (let i = colliders.length - 1; i >= cProps0; i--) {
    const b = colliders[i];
    if (b.minX > 2.7 && b.maxX < 3.9 && b.minZ > 4.0 && b.maxZ < 5.3) colliders.splice(i, 1);
    else { b.maxY = 1.32; b.climbable = true; } // 대형 목재 운송 크레이트(실높이 1.32m! 통과 차단 + 데스크에서 점프 가능!)
  }
  // ★ v6 통과현상 수정: 메인룸 휴지통 & 삼각대 3대 충돌체 추가! ★
  colliders.push(
    { minX: 4.78, maxX: 5.12, minZ: 3.05, maxZ: 3.39, maxY: 0.36, climbable: true }, // 메인룸 휴지통
    { minX: 0.14, maxX: 0.44, minZ: 0.72, maxZ: 1.00, maxY: 1.04, climbable: true }, // 삼각대 1
    { minX: 0.14, maxX: 0.44, minZ: 1.24, maxZ: 1.52, maxY: 0.96, climbable: true }, // 삼각대 2
    { minX: 5.02, maxX: 5.30, minZ: 2.68, maxZ: 2.96, maxY: 1.38, climbable: true }  // 삼각대 3
  );
  [shell.shellGroup, core.coreGroup, props.labGroup, props.clutterGroup].forEach(applyHorrorBlackoutPass);

  setLoad(46, "확장 텍스처(34F 복도 + 1F 로비) 디코딩 중...");
  await yieldUI();
  await loadExtraTexturesAsync(renderer, tex, (r) => setLoad(46 + r * 18, "확장 텍스처 디코딩 중..."));

  setLoad(66, "ZONE 2~5 침실 · 현관 · 욕실 구축 중...");
  await yieldUI();
  const cZ2 = colliders.length;
  const zone2 = buildZone2Bedroom(scene, tex, shell, noopReg, colliders, {});
  // 침실 킹 침대(0.58m), 협탁(0.56m), 벤치(0.46m), 책상(0.76m) 밟고 점프 가능 (외벽 제외!)
  tagClimbableSlice(cZ2, colliders.length, (b) => {
    if (b.minX < 0.05 || b.maxX > 5.42 || b.minZ < -4.55) return 0; // 외벽/기둥 제외
    const w = b.maxX - b.minX, d = b.maxZ - b.minZ;
    if (w > 1.8 && d > 1.8) return 0.58; // 킹 베드
    if (b.minZ > -1.2) return 0.46;      // 침대 앞 벤치/오토만
    return 0.64;                         // 협탁·사이드 의자
  });

  const zone34 = buildZone34FoyerGuest(scene, tex, shell, noopReg, colliders, {});
  const cZ5 = colliders.length;
  const zone5 = buildZone5Bathroom(scene, tex, shell, noopReg, colliders);
  // 욕실 카트·세면대·욕조 데크 밟고 점프 가능 (외벽·부스벽 제외!)
  tagClimbableSlice(cZ5, colliders.length, (b) => {
    if (b.maxX > 8.28 && (b.maxZ - b.minZ) > 3.0) return 0; // 동쪽 외벽 제외
    if (b.minZ < -4.4 && (b.maxX - b.minX) > 2.0) return 0; // 북쪽 외벽 제외
    if (b.maxZ > 2.9 && (b.maxX - b.minX) > 2.0) return 0;  // 남쪽 외벽 제외
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    if (cz > 1.9 && cz < 2.95) return 0.56; // 욕조 데크
    if (cx > 5.5 && cx < 7.7 && cz > -2.2 && cz < 0.1) return 0.78; // 트롤리·화장대
    return 0;
  });
  [zone2.bedGroup, zone34.z34Group, zone5.bathGroup].forEach(applyHorrorBlackoutPass);

  setLoad(78, "ZONE 6 34층 복도 & 엘베홀 구축 중...");
  await yieldUI();
  const cZ6 = colliders.length;
  zone6Ref = buildZone6Corridor(scene, tex, shell, noopReg, colliders, {});
  // ★ v5 3418 맞은편 뚫림 완전 봉쇄: 외벽(폭>=3.0m)은 절대 밟기 태그 금지, 분리수거함·선반만 정밀 지정! ★
  tagClimbableSlice(cZ6, colliders.length, (b) => {
    const w = b.maxX - b.minX, d = b.maxZ - b.minZ;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    if (cx > 17.3 && cx < 18.4 && cz > 17.8 && cz < 21.8 && w < 1.2) return 0.50; // 엘베홀 벤치
    if (w < 2.6 && d < 0.90 && b.minX > 11.0 && b.maxX < 13.5 && ((b.minZ >= 9.05 && b.maxZ <= 9.95) || (b.minZ >= 12.85 && b.maxZ <= 13.75))) return 0.88; // 분리수거함·선반만!
    return 0;
  });
  // ★ v5 3418 맞은편 화물·비상 엘베실 4면 완전 밀폐 외벽 보강 충돌체 (점프·파묻히기 시에도 절대 못 뚫음!) ★
  colliders.push(
    { minX: 10.50, maxX: 15.65, minZ: 8.65,  maxZ: 9.16,  solidWall: true }, // 북쪽 외벽
    { minX: 10.50, maxX: 15.65, minZ: 13.64, maxZ: 14.15, solidWall: true }, // 남쪽 외벽
    { minX: 15.04, maxX: 15.80, minZ: 8.90,  maxZ: 13.90, solidWall: true }, // 동쪽 엘베벽
    { minX: 10.50, maxX: 10.74, minZ: 8.90,  maxZ: 10.76, solidWall: true }, // 서쪽 문 북측벽
    { minX: 10.50, maxX: 10.74, minZ: 11.86, maxZ: 13.90, solidWall: true }  // 서쪽 문 남측벽
  );
  applyHorrorBlackoutPass(zone6Ref.z6Group);

  setLoad(88, "ZONE 7 1F 엘베홀 & 그랜드 로비 구축 중...");
  await yieldUI();
  const cZ7 = colliders.length;
  zone7Ref = buildZone7Lobby(scene, tex, shell, noopReg, colliders, {});
  // 1F 로비 프론트 데스크(1.10m)·컨시어지(1.08m)·라운지 소파(0.46m)·와인쇼케이스(1.00m)·러기지카트(0.24m) 밟고 점프 가능!
  tagClimbableSlice(cZ7, colliders.length, (b) => {
    const w = b.maxX - b.minX, d = b.maxZ - b.minZ;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    if (w > 12 || d > 25) return 0; // 외벽 제외
    if (cx > 122.2 && cx < 127.6 && cz > 30.5 && cz < 44.0) return 0.48; // 라운지 소파/테이블
    if (cx > 122.2 && cx < 125.5 && ((cz > 6.4 && cz < 15.3) || (cz > 18.0 && cz < 25.6))) return 1.08; // 프론트/컨시어지 데스크
    if (cx > 122.2 && cx < 127.0 && cz > -17.3 && cz < -7.7) return 1.00; // 와인 쇼케이스
    if (w < 1.3 && d < 1.3 && cx > 138.2 && cx < 140.2 && cz > 15.5 && cz < 22.0) return 0.24; // 황금 러기지 카트 바닥판
    return 0;
  });
  applyHorrorBlackoutPass(zone7Ref.z7Group);
  zone7Ref.z7Group.visible = false;

  REAL_MIRRORS.forEach((m) => { m.userData.mirrorActive = false; });

  const registerDoor = (doorObj, wx, wz, label) => {
    if (!doorObj) return;
    if (doorObj.maxAngle !== undefined) {
      doorObj.target = doorObj.maxAngle;
      doorObj.angle = doorObj.maxAngle;
      if (doorObj.pivot) doorObj.pivot.rotation.y = doorObj.angle;
      if (doorObj.colBox) doorObj.colBox.disabled = true;
    } else if (doorObj.targetRatio !== undefined) {
      doorObj.targetRatio = 1.0;
      doorObj.openRatio = 1.0;
      if (doorObj.syncCollider) doorObj.syncCollider();
    }
    doorsList.push({ obj: doorObj, x: wx, z: wz, label });
  };
  if (zone34.mainEntryDoor) registerDoor(zone34.mainEntryDoor, 8.35, 5.00, "3416호 현관문");
  if (zone34.latticeDoor) registerDoor(zone34.latticeDoor, 6.25, 5.75, "게스트 화장실 문");
  if (zone2.bathDoors) zone2.bathDoors.forEach((bd, idx) => registerDoor(bd, 5.52, idx === 0 ? -2.12 : -1.05, "욕실 유리문"));
  if (zone6Ref.serviceDoors) zone6Ref.serviceDoors.forEach((sd) => registerDoor(sd, 10.58, 11.30, "3418 화물실 문"));

  chaosProps.registerClutterGroups([
    props.clutterGroup, zone2.bedClutterGroup, zone34.z34ClutterGroup, zone5.bathClutterGroup, zone6Ref.z6ClutterGroup
  ]);
  chaosProps.shuffleRound(Date.now(), true);

  zoneGroups = {
    shell: shell.shellGroup, core: core.coreGroup, lab: props.labGroup, clutter: props.clutterGroup,
    zone2: zone2.bedGroup, zone34: zone34.z34Group, zone5: zone5.bathGroup,
    zone6: zone6Ref.z6Group, zone7: zone7Ref.z7Group
  };

  updateFloorVisibility(4.55, 4.95);
  mapReady = true;
  setLoad(100, "✅ 준비 완료!");
  setTimeout(() => {
    $("loading-screen").classList.add("hidden");
    $("lobby-overlay").classList.remove("hidden");
  }, 220);
}

// =========================================================================
// 4. 게임 상태 · 흰 사람 페인트 · 관전 · RGB 카오스
// =========================================================================
const game = {
  mode: "none",         // "solo_hider" | "solo_seeker" | "multi"
  phase: "LOBBY",       // "LOBBY" | "HIDE" | "HUNT" | "END"
  phaseEndsAt: 0,
  roundSeed: 0,
  multiPlayedRound: 0,
  huntStartedLocalMs: 0,
  phaseTransLockUntil: 0,
  myRole: "hider",      // "hider" | "seeker" | "spectator"
  alive: true,
  hp: 100,
  maxHp: 100,
  pose: "stand",        // 13종 포즈
  bodyScale: 1.0,       // ★ v5 숨는 사람 크기 (0.35x ~ 1.45x)
  bodyYaw: 0,
  locked: false,
  airLocked: false,     // ★ v5 공중/점프 상태에서도 고정 유지!
  joinedAt: Date.now(),
  attackCd: 0,
  scanCd: 0,
  stunUntil: 0,
  rebootUntil: 0,
  nextAutoPingAt: 0,
  myAttackSeq: 0,
  myAtkStartMs: 0,
  camPunchShake: 0,
  rgbChaosEpoch: 0,     // 0 = 정상 / 1..10 = 마지막 30초 3초마다 랜덤 RGB 변이!
  paintOpen: false,
  brushColor: "#8b6b4a",
  brushSize: 12,
  paintDirty: false,
  lastPaintPushAt: 0,
  spectate: { active: false, targetId: null, seekerPov1p: true }
};

const player = {
  x: 4.55,
  y: 0,
  z: 4.95,
  vx: 0,
  vy: 0,
  vz: 0,
  yaw: Math.PI * 0.44,
  pitch: -0.04,
  bob: 0,
  walkPhase: 0,
  moving: false,
  grounded: true,
  lastGroundAt: 0,
  jumpBufUntil: 0
};

// ★ 내 올 흰색 칠할 수 있는 3D 사람 모델 (3인칭에서 실시간 칠해지는 게 바로 보임!) ★
const myChameleon = createPaintableChameleon("me");
myChameleon.visible = false;
scene.add(myChameleon);

function broadcastMyPaint(force = false) {
  drawPaintPadPreview();
  if (game.mode !== "multi") return;
  const now = performance.now();
  if (!force && now - game.lastPaintPushAt < 260) {
    game.paintDirty = true;
    return;
  }
  game.paintDirty = false;
  game.lastPaintPushAt = now;
  mp.sendMyPaint(myChameleon.userData.exportPaintDataUrl());
}

function resetMyPaintToWhite() {
  myChameleon.userData.fillSolid("#ffffff", game.rgbChaosEpoch);
  broadcastMyPaint(true);
}

// 원격 멀티 플레이어 3D 메시 풀
const remoteMeshes = new Map();
function ensureRemoteMesh(id, p) {
  let rec = remoteMeshes.get(id);
  const wantType = p.role === "seeker" ? "seeker" : "hider";
  if (rec && rec.type === wantType) return rec;
  if (rec) scene.remove(rec.mesh);

  const mesh = wantType === "seeker" ? createHorrorRby1Model(1.06) : createPaintableChameleon(id);
  if (wantType === "hider" && mesh.userData.applyPaintDataUrl) {
    mesh.userData.applyPaintDataUrl(mp.getPaint(id), game.rgbChaosEpoch);
  }
  scene.add(mesh);
  rec = { type: wantType, mesh };
  remoteMeshes.set(id, rec);
  return rec;
}
function clearRemoteMeshes() {
  remoteMeshes.forEach((r) => scene.remove(r.mesh));
  remoteMeshes.clear();
  clearAllNameLabels();
}

const aiSeeker = createAiSeeker(scene);
const aiHiders = createSoloAiHiders(scene);

// ★ v10 숨은 사람 위치 기준 좌/우 스테레오 패닝 계산 (눈에 보이는 파동 0% — 오직 입체 소리로만 슬쩍 힌트!) ★
function computeStereoPanTo(srcX, srcZ) {
  const dx = srcX - camera.position.x;
  const dz = srcZ - camera.position.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.2) return 0;
  const rightX = Math.cos(camera.rotation.y);
  const rightZ = -Math.sin(camera.rotation.y);
  return Math.max(-0.92, Math.min(0.92, (dx * rightX + dz * rightZ) / d));
}

// ★ v5 술래 넓은 파동 범위 3D 시각화 (확산되는 반투명 3D 돔 + 바닥 경계 파동 링 — 숨은 사람 윤곽 노출 0%!) ★
const sonarPulses = [];
function spawnSeekerSonarPulse(x, z, maxRadius = 13.0, detected = false) {
  const col = detected ? 0xff2b3a : 0x38bdf8;
  const g = new THREE.Group();
  g.position.set(x, 0.08, z);

  // 1) 넓게 퍼져나가는 3D 반구형 파동 돔
  const domeMat = new THREE.MeshBasicMaterial({
    color: col, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.0, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), domeMat);
  g.add(dome);

  // 2) 바닥을 훑고 지나가는 선명한 확산 파동 링
  const waveMat = new THREE.MeshBasicMaterial({
    color: col, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false
  });
  const waveRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 48), waveMat);
  waveRing.rotation.x = -Math.PI / 2;
  g.add(waveRing);

  // 3) 최대 파동 반경(13m) 외곽 경계 표시 링 (어디까지 스캔됐는지 한눈에 확인!)
  const boundMat = new THREE.MeshBasicMaterial({
    color: col, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false
  });
  const boundRing = new THREE.Mesh(new THREE.RingGeometry(maxRadius - 0.18, maxRadius, 56), boundMat);
  boundRing.rotation.x = -Math.PI / 2;
  boundRing.position.y = 0.03;
  g.add(boundRing);

  scene.add(g);
  sonarPulses.push({ group: g, dome, domeMat, waveRing, waveMat, boundRing, boundMat, maxRadius, t: 0, dur: 2.3 });
}

// =========================================================================
// 5. ★ 3D 머리 위 실시간 닉네임 라벨 프로젝션 (`#name-labels`) ★
// =========================================================================
const nameLabelMap = new Map();
const _camSpaceVec = new THREE.Vector3();

function clearAllNameLabels() {
  nameLabelMap.forEach((el) => el.remove());
  nameLabelMap.clear();
}

// ★ v8 무제한 거리 3D 이름표 투영: camera.far(38m/54m) 밖의 먼 복도·1F 끝(75m+) 팀원도 벽 너머로 선명하게 표시! ★
function showNameLabel(key, wx, wy, wz, text, cls = "") {
  const wrap = $("name-labels");
  if (!wrap) return;
  let el = nameLabelMap.get(key);
  if (!el) {
    el = document.createElement("div");
    el.className = "name-tag";
    wrap.appendChild(el);
    nameLabelMap.set(key, el);
  }
  _camSpaceVec.set(wx, wy, wz).applyMatrix4(camera.matrixWorldInverse);
  // 카메라 뒤쪽(z >= -0.15)이면 미표시, 앞쪽이면 거리가 100m여도 정확히 투영!
  if (_camSpaceVec.z >= -0.15) {
    el.style.display = "none";
    return;
  }
  const depth = -_camSpaceVec.z;
  const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  const ndcY = _camSpaceVec.y / (depth * tanHalfFov);
  const ndcX = _camSpaceVec.x / (depth * tanHalfFov * camera.aspect);
  const sx = (ndcX * 0.5 + 0.5) * window.innerWidth;
  const sy = (-ndcY * 0.5 + 0.5) * window.innerHeight;
  if (sx < -90 || sx > window.innerWidth + 90 || sy < -40 || sy > window.innerHeight + 40) {
    el.style.display = "none";
    return;
  }
  el.style.display = "block";
  el.style.left = `${sx}px`;
  el.style.top = `${sy}px`;
  el.className = `name-tag ${cls}`;
  el.textContent = text;
}

function hideUnusedLabels(activeKeys) {
  nameLabelMap.forEach((el, k) => {
    if (!activeKeys.has(k)) el.style.display = "none";
  });
}

// =========================================================================
// 6. ★ 실시간 관전 시스템 (생존자끼리 숨은 모습 구경 + 사망 시 술래뷰까지 완전 관전!) ★
// =========================================================================
// ★ v7 숨은 상태에서도 심심하지 않게 술래(RB-Y1) 실시간 시야 + 생존자 팀원 관전 전부 허용! ★
function getSpectateTargets() {
  const seekers = [];
  const hiders = [];

  if (game.mode === "multi") {
    mp.getPlayers().forEach((p, id) => {
      if (id === mp.getMyId()) return;
      if (p.role === "seeker") {
        seekers.push({ id, nick: `${p.nick || "RB-Y1"} (술래)`, role: "seeker", src: "multi", p });
      } else if (p.role === "hider" && p.alive !== false) {
        hiders.push({ id, nick: p.nick || "생존자", role: "hider", src: "multi", p });
      }
    });
  } else if (game.mode === "solo_hider") {
    if (aiSeeker.active) {
      seekers.push({ id: "__ai_seeker__", nick: "AI RB-Y1 (술래)", role: "seeker", src: "ai_seeker" });
    }
  } else if (game.mode === "solo_seeker") {
    aiHiders.bots.forEach((b) => {
      if (b.alive) hiders.push({ id: b.id, nick: b.nick, role: "hider", src: "ai_hider", bot: b });
    });
  }
  // 술래 시야를 맨 앞으로 배치해 숨은 상태에서 버튼 한 번에 바로 술래 시점 진입!
  return [...seekers, ...hiders];
}

function setSpectateMode(on, preferredId = null) {
  const targets = getSpectateTargets();
  if (on && targets.length === 0) {
    if (game.mode === "solo_hider" && game.phase === "HIDE") {
      showToast("⏳ 1분 준비 후 술래가 등장하면 술래 시야를 볼 수 있습니다! (⏭️ 바로 사냥 가능)", 2600);
    } else if (game.alive) {
      showToast("관전할 술래나 팀원이 없습니다.", 1800);
    }
    return;
  }
  game.spectate.active = !!on;
  if (on) {
    const found = preferredId && targets.find((t) => t.id === preferredId);
    game.spectate.targetId = found ? found.id : targets[0].id;
    closePaintDrawer();
  } else {
    game.spectate.targetId = null;
    updateFloorVisibility(player.x, player.z);
    applyVisionProfile(game.myRole === "seeker");
  }
  syncSpectateBar();
}

function cycleSpectateTarget(dir = 1) {
  const targets = getSpectateTargets();
  if (!targets.length) {
    if (game.alive) setSpectateMode(false);
    return;
  }
  const idx = targets.findIndex((t) => t.id === game.spectate.targetId);
  const next = targets[(idx + dir + targets.length) % targets.length];
  game.spectate.active = true;
  game.spectate.targetId = next.id;
  syncSpectateBar();
}

function syncSpectateBar() {
  const bar = $("spectate-bar");
  const lbl = $("spec-target-label");
  const povBtn = $("btn-spec-pov");
  const exitBtn = $("btn-spec-exit");
  const hiderBtn = $("btn-hider-spectate");
  if (!bar) return;

  if (!game.spectate.active) {
    bar.classList.add("hidden");
    if (hiderBtn) hiderBtn.textContent = "👁️ 술래시야";
    return;
  }
  const targets = getSpectateTargets();
  let cur = targets.find((t) => t.id === game.spectate.targetId);
  if (!cur && targets.length > 0) {
    cur = targets[0];
    game.spectate.targetId = cur.id;
  }
  bar.classList.remove("hidden");
  const isSeekerTgt = !!(cur && cur.role === "seeker");
  if (lbl) {
    lbl.textContent = cur
      ? `👁️ ${cur.nick}${isSeekerTgt ? (game.spectate.seekerPov1p ? " [1인칭 시야]" : " [3인칭]") : " [생존자]"}`
      : "👁️ 관전 대상 없음";
  }
  if (povBtn) {
    povBtn.classList.toggle("hidden", !isSeekerTgt);
    povBtn.textContent = game.spectate.seekerPov1p ? "🎥 3인칭" : "🎥 1인칭";
  }
  if (exitBtn) exitBtn.classList.toggle("hidden", !game.alive);
  if (hiderBtn) hiderBtn.textContent = "🔙 내 몸으로";
}

// =========================================================================
// 7. 실시간 공유 엘리베이터 + 싱가포르 RTDB 멀티 연동
// =========================================================================
let sharedElev = null;

const mp = createHorrorMultiplayer({
  onPlayersChanged(playersMap, hostId) {
    renderMultiLobbyPlayers(playersMap, hostId);
    remoteMeshes.forEach((r, id) => {
      if (!playersMap.has(id)) {
        scene.remove(r.mesh);
        remoteMeshes.delete(id);
      }
    });
    if (game.spectate.active) syncSpectateBar();
    updateHud();
  },
  onPaintChanged(id, dataUrl) {
    if (id === mp.getMyId()) return;
    const rec = remoteMeshes.get(id);
    if (rec && rec.type === "hider" && rec.mesh.userData.applyPaintDataUrl) {
      rec.mesh.userData.applyPaintDataUrl(dataUrl, game.rgbChaosEpoch);
    }
  },
  onElevatorChanged(elevData) {
    if (game.mode === "multi" && sharedElev) sharedElev.applyRemoteState(elevData);
  },
  onStateChanged(st) {
    if (game.mode !== "multi") return;
    const nextPhase = st.phase || "LOBBY";
    const nextRound = Number(st.round || 0);
    const sNow = mp.serverNow();

    // ★ v8 핵심 버그 수정: 방에 처음 들어왔을 때 RTDB에 남아있던 이전 판의 만료 상태(END 또는 시간 지난 HIDE/HUNT) 무시 & 자동 초기화! ★
    const isStaleEnd = nextPhase === "END" && (game.multiPlayedRound === 0 || game.multiPlayedRound !== nextRound);
    const isStaleExpired = (nextPhase === "HIDE" || nextPhase === "HUNT")
      && (game.multiPlayedRound === 0 || game.multiPlayedRound !== nextRound)
      && (!st.phaseEndsAt || st.phaseEndsAt < sNow - 4000);

    if (isStaleEnd || isStaleExpired) {
      game.phase = "LOBBY";
      game.phaseEndsAt = 0;
      setSpectateMode(false);
      $("result-overlay").classList.add("hidden");
      $("lobby-overlay").classList.remove("hidden");
      if (mp.isHost() || mp.getPlayers().size <= 1) {
        mp.setRoomState({ phase: "LOBBY", winner: "", seekerId: "", phaseEndsAt: 0 });
      }
      updateHud();
      return;
    }

    const prevPhase = game.phase;
    const isNewRoundStart = nextPhase === "HIDE" && (prevPhase !== "HIDE" || nextRound !== game.multiPlayedRound);
    game.phase = nextPhase;
    game.phaseEndsAt = Number(st.phaseEndsAt || 0);

    if (st.roundSeed && st.roundSeed !== game.roundSeed) {
      game.roundSeed = st.roundSeed;
      chaosProps.shuffleRound(st.roundSeed, true);
    }

    if (game.phase === "LOBBY") {
      setSpectateMode(false);
      $("lobby-overlay").classList.remove("hidden");
      $("result-overlay").classList.add("hidden");
      updateHud();
      return;
    }

    if (isNewRoundStart) {
      game.multiPlayedRound = nextRound || (game.multiPlayedRound + 1);
      game.phaseTransLockUntil = performance.now() + 2500;
      game.rgbChaosEpoch = 0;
      $("lobby-overlay").classList.add("hidden");
      $("result-overlay").classList.add("hidden");
      const isSeeker = st.seekerId === mp.getMyId();
      startRoleSetup(isSeeker ? "seeker" : "hider");
      pushMyMultiPacket(true); // ★ 역할/생존 상태 즉시 RTDB 동기화 -> 조기 종료 버그 차단!
      showToast(isSeeker
        ? "🧠 [1분 기억 타임] 숨는 사람 없는 방을 자유롭게 돌아다니며 오브젝트를 기억하세요!"
        : "🎨 [1분 숨기 타임] 다 같이 메인룸에서 출발! 흰 몸을 칠해 숨으세요!", 5200);
      updateHud();
    } else if (prevPhase !== game.phase) {
      $("lobby-overlay").classList.add("hidden");
      $("result-overlay").classList.add("hidden");

      if (game.phase === "HUNT") {
        // 중도 관전/정상 진입 시에도 HIDE를 못 거쳤으면 역할 보정
        if (game.multiPlayedRound !== nextRound) {
          game.multiPlayedRound = nextRound;
          const isSeeker = st.seekerId === mp.getMyId();
          startRoleSetup(isSeeker ? "seeker" : "hider");
          pushMyMultiPacket(true);
        }
        game.huntStartedLocalMs = performance.now();
        game.phaseTransLockUntil = performance.now() + 2500;
        audio.play("spot");
        showToast("🚨 5분 사냥 개시! 술래의 머리 광 후레쉬가 켜졌습니다!", 4400);
        game.nextAutoPingAt = performance.now() + 38000;
      } else if (game.phase === "END") {
        setSpectateMode(false);
        showEndResult(
          st.winner === "seeker" ? "🤖 술래 승리!" : "🦎 생존자 승리!",
          st.winner === "seeker" ? "모든 카멜레온이 포획되었습니다." : "5분 사냥을 버텨내며 생존자가 승리했습니다!"
        );
      }
      updateHud();
    }
  },
  onHitReceived(ev) {
    if (!game.alive || game.myRole !== "hider") return;
    applyDamageToMe(ev.dmg || 50, ev.fromNick || "RB-Y1");
  },
  onPingReceived(ev) {
    if (game.phase !== "HUNT") return;
    const refX = camera.position.x;
    if ((refX > 80) !== ((ev.x || 0) > 80)) return;
    const d = Math.hypot((ev.x || 0) - camera.position.x, (ev.z || 0) - camera.position.z);
    // ★ v10 눈에 보이는 파동/거리숫자 완전 제거 — 순수 좌우 입체 소리로만 슬쩍 들림! ★
    if (d <= 21.0) {
      const pan = computeStereoPanTo(ev.x || 0, ev.z || 0);
      audio.playSpatialHiderHint(pan, d);
    }
  },
  onPingMs(ms) {
    const el = $("hud-ping");
    if (el) el.textContent = `${ms}ms`;
  }
});

sharedElev = createSharedElevatorController({
  getZone6: () => zone6Ref,
  getZone7: () => zone7Ref,
  getNow: () => (game.mode === "multi" ? mp.serverNow() : Date.now()),
  isAuthority: () => (game.mode !== "multi" || mp.isHost()),
  publishState: (st) => { if (game.mode === "multi") mp.setElevatorState(st); },
  onFloorArrivedForRider: (newFloor, nx, nz) => {
    player.x = nx; player.y = 0; player.vy = 0; player.z = nz;
    player.yaw = (player.yaw + Math.PI) % (Math.PI * 2);
    if (!game.spectate.active) updateFloorVisibility(player.x, player.z);
    if (game.mode === "solo_seeker") aiHiders.syncVisibility(newFloor === 1, game.phase === "HIDE");
    audio.play("door");
    pushMyMultiPacket(true);
    showToast(newFloor === 1 ? "🛗 1F 로비 도착!" : "🛗 34F 도착!", 2800);
  },
  onToast: (m) => showToast(m, 2400),
  audio
});

function renderMultiLobbyPlayers(playersMap, hostId) {
  const list = $("multi-player-list");
  const startBtn = $("btn-multi-start");
  const waitTxt = $("multi-wait-note");
  if (!list) return;
  const arr = Array.from(playersMap.values());
  list.innerHTML = arr.map((p) => {
    const isMe = p.id === mp.getMyId();
    const isHost = p.id === hostId;
    return `<div class="mp-chip ${isMe ? "me" : ""}">${isHost ? "👑 " : ""}${p.nick || "생존자"}${isMe ? " (나)" : ""}</div>`;
  }).join("") || `<div class="mp-empty">접속 대기 중...</div>`;

  const amHost = mp.isHost();
  if (startBtn) {
    startBtn.classList.toggle("hidden", !amHost);
    startBtn.disabled = arr.length < 2;
    startBtn.textContent = arr.length >= 2 ? `🔥 게임 시작 (${arr.length}명 · 6분)` : `⏳ 최소 2명 필요 (현재 ${arr.length}명)`;
  }
  if (waitTxt) {
    waitTxt.textContent = amHost
      ? "방장입니다. 1분 숨기/기억 + 5분 찾기(총 6분)로 진행됩니다."
      : "방장이 게임을 시작할 때까지 대기 중입니다...";
  }
}

// =========================================================================
// 8. 역할 초기화 · 데미지 · 사망 시 술래뷰 포함 완전 관전 전환
// =========================================================================
function startRoleSetup(role) {
  game.myRole = role;
  game.alive = role !== "spectator";
  game.locked = false;
  game.airLocked = false;
  game.pose = "stand";
  game.bodyScale = 1.0;
  game.attackCd = 0;
  game.scanCd = 0;
  game.stunUntil = 0;
  game.rebootUntil = 0;
  game.spectate.active = false;
  game.spectate.targetId = null;

  // ★ v9 스폰 낑김 0% 나선형 안전 좌표 보정기 (충돌체·미끼 오브젝트와 0.00m도 안 겹치는 좌표 자동 확정!) ★
  const findSafeSpawn = (bx, bz, isHider) => {
    const checkR = isHider ? 0.24 : 0.28;
    if (!collidesAt(bx, bz, checkR, 0, false)) return { x: bx, z: bz };
    for (let rad = 0.25; rad <= 1.8; rad += 0.25) {
      for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2;
        const tx = bx + Math.cos(ang) * rad;
        const tz = bz + Math.sin(ang) * rad;
        if (!collidesAt(tx, tz, checkR, 0, false)) return { x: tx, z: tz };
      }
    }
    return { x: bx, z: bz };
  };

  if (role === "seeker") {
    game.hp = 100; game.maxHp = 100;
    myChameleon.visible = false;
    seekerFpArm.visible = true;
    const safeS = findSafeSpawn(4.55, 4.95, false);
    player.x = safeS.x; player.y = 0; player.vy = 0; player.z = safeS.z; player.yaw = Math.PI * 0.44; player.pitch = -0.04;
    player.grounded = true;
    updateFloorVisibility(player.x, player.z);
    applyVisionProfile(true);
    closePaintDrawer();
  } else if (role === "hider") {
    // ★ v9 숨는 사람 전원 3416호 메인룸 중앙 안전 구역(3.05, 3.70) 시작 + 낑김 자동 방지! ★
    let ox = 0, oz = 0;
    if (game.mode === "multi") {
      const st = mp.getState();
      const hiderIds = Array.from(mp.getPlayers().keys())
        .filter((id) => id !== st.seekerId)
        .sort();
      const myIdx = Math.max(0, hiderIds.indexOf(mp.getMyId()));
      if (hiderIds.length > 1) {
        const ang = (myIdx / hiderIds.length) * Math.PI * 2;
        ox = Math.cos(ang) * 0.34;
        oz = Math.sin(ang) * 0.34;
      }
    }
    const safeH = findSafeSpawn(3.05 + ox, 3.70 + oz, true);
    player.x = safeH.x;
    player.y = 0;
    player.vy = 0;
    player.z = safeH.z;
    player.yaw = Math.PI * 0.05;
    player.pitch = -0.05;
    player.grounded = true;
    game.bodyYaw = player.yaw + Math.PI;
    game.hp = 100; game.maxHp = 100;
    myChameleon.visible = true;
    myChameleon.scale.setScalar(1.0);
    seekerFpArm.visible = false;
    resetMyPaintToWhite();
    updateFloorVisibility(player.x, player.z);
    applyVisionProfile(false);
  }

  const isSeeker = role === "seeker";
  $("hider-actions").classList.toggle("hidden", isSeeker || !game.alive);
  $("seeker-actions").classList.toggle("hidden", !isSeeker);
  $("pose-dock").classList.toggle("hidden", isSeeker || !game.alive);
  $("size-bar").classList.toggle("hidden", isSeeker || !game.alive);
  syncPoseUI();
  syncSizeUI();
  syncSpectateBar();
  updateHud();
}

function applyDamageToMe(dmg, attackerName) {
  if (game.spectate.active && game.alive) setSpectateMode(false); // 관전 중 피격 시 즉시 내 몸 복귀!
  game.hp = Math.max(0, game.hp - dmg);
  audio.play(game.hp <= 0 ? "jumpscare" : "attack");
  triggerBloodFlash(game.hp <= 0);
  updateHud();

  if (game.hp <= 0) {
    game.alive = false;
    game.myRole = "spectator";
    myChameleon.visible = false;
    closePaintDrawer();
    $("hider-actions").classList.add("hidden");
    $("pose-dock").classList.add("hidden");
    $("size-bar").classList.add("hidden");

    if (game.mode === "solo_hider") {
      // 솔로에서도 죽으면 술래(AI RB-Y1) 관전 뷰로 전환 가능 + 결과 카드
      showToast("💀 포획됨! 술래 시점 관전 중 (상단 메뉴 또는 결과창에서 재도전)", 4000);
      setSpectateMode(true, "__ai_seeker__");
      setTimeout(() => {
        if (game.mode === "solo_hider" && !game.alive) {
          game.phase = "END";
          showEndResult("💀 포획되었습니다", "공포 RB-Y1의 뻗어 나온 손에 잡혔습니다.");
        }
      }, 4200);
    } else if (game.mode === "multi") {
      pushMyMultiPacket(true);
      showToast(`💀 ${attackerName}에게 포획됨! 이제 생존자·술래 뷰까지 자유롭게 관전하세요!`, 4800);
      setSpectateMode(true);
    }
  } else {
    showToast(`💥 퍽! 피격 (-${dmg} HP · 남은 ${game.hp}/${game.maxHp})`, 1800);
  }
}

function showEndResult(title, desc) {
  $("res-title").textContent = title;
  $("res-desc").textContent = desc;
  $("result-overlay").classList.remove("hidden");
  if (document.pointerLockElement) document.exitPointerLock();
}

function updateHud() {
  const flTag = player.x > 80 ? "1F" : "34F";
  let roleTag = "대기 중";
  if (game.myRole === "seeker") roleTag = `🤖 술래 RB-Y1 [${flTag}]`;
  else if (game.myRole === "spectator" || !game.alive) roleTag = "👻 사망 · 관전 중";
  else roleTag = `🦎 ${game.bodyScale.toFixed(2)}x${game.locked ? (game.airLocked ? " 🔒공중" : " 🔒고정") : ""} [${flTag}]`;
  $("hud-role").textContent = roleTag;
  $("hud-hp").textContent = `HP ${Math.max(0, Math.round(game.hp))}/${game.maxHp}`;
  $("hud-hp").classList.toggle("danger", game.hp <= 35);

  let aliveCount = 0;
  if (game.mode === "solo_hider") aliveCount = game.alive ? 1 : 0;
  else if (game.mode === "solo_seeker") aliveCount = aiHiders.bots.filter((b) => b.alive).length;
  else if (game.mode === "multi") {
    mp.getPlayers().forEach((p) => { if (p.role === "hider" && p.alive !== false) aliveCount++; });
  }
  $("hud-alive").textContent = `생존 ${aliveCount}명`;

  const lockBtn = $("btn-lock-prop");
  if (lockBtn) {
    lockBtn.classList.toggle("on", game.locked);
    lockBtn.textContent = game.locked ? "🔓 이동잠금 해제" : "🔒 자리 고정";
  }
}

// =========================================================================
// 9. 솔로 & 멀티 시작 (6분 = 1분 숨기/기억 + 5분 사냥!)
// =========================================================================
function startSoloHider() {
  audio.startAmbientDrone();
  mp.leaveRoom(); clearRemoteMeshes(); aiHiders.clear();
  game.mode = "solo_hider";
  game.phase = "HIDE";
  game.rgbChaosEpoch = 0;
  game.phaseEndsAt = Date.now() + HIDE_DURATION_MS;
  game.roundSeed = Date.now() ^ Math.floor(Math.random() * 999999);
  chaosProps.shuffleRound(game.roundSeed, true);
  $("lobby-overlay").classList.add("hidden");
  $("result-overlay").classList.add("hidden");
  startRoleSetup("hider");
  aiSeeker.despawn();
  showToast("🎨 [1분 숨기] 흰 몸에 주변 색을 칠해 위장하세요! (1분 후 5분 사냥 시작)", 4600);
}

function startSoloSeeker() {
  audio.startAmbientDrone();
  mp.leaveRoom(); clearRemoteMeshes(); aiSeeker.despawn();
  game.mode = "solo_seeker";
  game.phase = "HIDE"; // ★ 술래도 첫 1분간 숨는 사람 없는 방을 돌아다니며 기억! ★
  game.rgbChaosEpoch = 0;
  game.phaseEndsAt = Date.now() + HIDE_DURATION_MS;
  game.roundSeed = Date.now() ^ Math.floor(Math.random() * 999999);
  chaosProps.shuffleRound(game.roundSeed, true);
  $("lobby-overlay").classList.add("hidden");
  $("result-overlay").classList.add("hidden");
  aiHiders.spawn(5);
  startRoleSetup("seeker");
  aiHiders.syncVisibility(false, true); // 1분 기억 중에는 숨는 사람 전부 비표시!
  showToast("🧠 [1분 기억 타임] 숨는 사람 없는 방을 돌아다니며 배치를 기억하세요! (1분 후 5분 사냥)", 5000);
}

function joinMultiLobby() {
  audio.startAmbientDrone();
  aiSeeker.despawn(); aiHiders.clear();
  const nick = ($("inp-nick").value || "생존자").trim();
  const code = ($("inp-room").value || "3416").trim();
  localStorage.setItem("suite3416_horror_nick", nick);
  game.mode = "multi";
  game.phase = "LOBBY";
  game.phaseEndsAt = 0;
  game.multiPlayedRound = 0;
  game.myRole = "hider";
  game.alive = true;
  game.hp = 100;
  game.spectate.active = false;
  game.joinedAt = Date.now();
  $("result-overlay").classList.add("hidden");
  const info = mp.joinRoom(code, nick);
  $("multi-room-code-badge").textContent = `방 코드: ${info.roomCode}`;
  $("multi-lobby-panel").classList.remove("hidden");
  pushMyMultiPacket(true);
  showToast(`🌐 [${info.roomCode}] 방 접속 완료!`, 2400);
}

function startMultiRoundAsHost() {
  if (!mp.isHost()) return;
  const arr = Array.from(mp.getPlayers().values());
  if (arr.length < 2) return showToast("최소 2명이 접속해야 시작할 수 있습니다!");
  const chosenSeeker = arr[Math.floor(Math.random() * arr.length)].id;
  const newSeed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
  const nextRound = Math.max(Number(mp.getState().round || 0), game.multiPlayedRound || 0) + 1;
  game.phaseTransLockUntil = performance.now() + 2500;
  mp.setElevatorState({ floor: 34, targetFloor: 34, phase: "IDLE", doorOpenUntil: 0, closeStartAt: 0, moveStartAt: 0, pendingFloor: 0, seq: Date.now() % 100000 });
  mp.setRoomState({
    phase: "HIDE",
    hostId: mp.getMyId(),
    seekerId: chosenSeeker,
    roundSeed: newSeed,
    phaseEndsAt: mp.serverNow() + HIDE_DURATION_MS,
    winner: "",
    round: nextRound
  });
}

function pushMyMultiPacket(force = false) {
  if (game.mode !== "multi") return;
  mp.sendMyState({
    joinedAt: game.joinedAt,
    x: player.x,
    y: player.y,
    z: player.z,
    vx: player.vx,
    vz: player.vz,
    yaw: game.myRole === "hider" ? game.bodyYaw : player.yaw,
    pitch: player.pitch,
    role: game.myRole,
    pose: game.pose,
    scale: game.bodyScale,
    locked: game.locked,
    alive: game.alive,
    hp: game.hp,
    attackSeq: game.myAttackSeq
  }, force);
}

// =========================================================================
// 10. ★ 술래 텔레스코픽 펀치("퍽!") · 적외선 스캔 · 핑 · 엘베/문 조작 ★
// =========================================================================
function doSeekerAttack() {
  const now = performance.now();
  if (game.myRole !== "seeker") return;
  if (game.phase === "HIDE") return showToast("🧠 1분 기억 타임 중에는 공격할 수 없습니다!", 1500);
  if (game.phase !== "HUNT" || game.attackCd > 0) return;
  if (now < game.rebootUntil) return showToast("⚠️ 재부팅 중! 공격 불가", 1000);
  if (now < game.stunUntil) return showToast("⚡ 과열 경직 중!", 900);

  game.attackCd = 1.35;
  game.myAttackSeq++;
  game.myAtkStartMs = now;
  game.camPunchShake = 1.0;
  audio.play("attack"); // "쉭— 퍽!"
  pushMyMultiPacket(true);

  const fwdX = -Math.sin(player.yaw);
  const fwdZ = -Math.cos(player.yaw);
  const myFloor = player.x > 80 ? 1 : 34;
  let hitAny = false;

  // 말도 안 되게 쭉 뻗어 나가는 팔 사거리(2.65m) 정밀 전방 판정!
  if (game.mode === "solo_seeker") {
    aiHiders.bots.forEach((b) => {
      if (!b.alive || b.floor !== myFloor) return;
      const dx = b.x - player.x, dz = b.z - player.z;
      const dist = Math.hypot(dx, dz);
      const dot = dist > 0.01 ? (dx * fwdX + dz * fwdZ) / dist : 1;
      if (dist < 2.65 && dot > 0.65) {
        hitAny = true;
        b.hp -= 55;
        triggerBloodFlash(false);
        if (b.hp <= 0) {
          b.alive = false; b.mesh.visible = false;
          audio.play("jumpscare");
          const left = aiHiders.bots.filter((x) => x.alive).length;
          showToast(`💥 퍽! [${b.nick}] 포획! (남은 생존자 ${left}명)`, 2600);
          if (left === 0) {
            game.phase = "END";
            showEndResult("🤖 술래 승리!", "모든 카멜레온을 찾아냈습니다!");
          }
        } else {
          showToast(`💥 퍽! [${b.nick}] 명중! (HP ${b.hp})`, 1600);
        }
      }
    });
  } else if (game.mode === "multi") {
    mp.getPlayers().forEach((p, id) => {
      if (id === mp.getMyId() || p.role !== "hider" || p.alive === false) return;
      const px = p.curX ?? p.x, pz = p.curZ ?? p.z;
      if ((px > 80 ? 1 : 34) !== myFloor) return;
      const dx = px - player.x, dz = pz - player.z;
      const dist = Math.hypot(dx, dz);
      const dot = dist > 0.01 ? (dx * fwdX + dz * fwdZ) / dist : 1;
      if (dist < 2.65 && dot > 0.65) {
        hitAny = true;
        mp.sendEvent({ type: "hit", targetId: id, dmg: 50 });
        triggerBloodFlash(false);
        showToast(`💥 퍽! [${p.nick}] 명중! (-50 HP)`, 1800);
      }
    });
  }

  if (!hitAny) {
    game.hp = Math.max(0, game.hp - 15);
    game.stunUntil = now + 1700;
    triggerBloodFlash(false);
    if (game.hp <= 0) {
      game.rebootUntil = now + 4000;
      game.hp = 60;
      audio.play("jumpscare");
      showToast("💥 [과열!] 무리한 헛스윙으로 4초간 강제 재부팅됩니다!", 3600);
    } else {
      showToast("❌ 헛스윙! (-15 HP · 1.7초 경직)", 1600);
    }
  }
  updateHud();
}

// ★ v5 술래 파동 스캔: 반경 13m 넓은 3D 파동 범위 시각화 + 범위 안 감지 여부만 알림 (숨은 사람 윤곽/위치 절대 비노출!) ★
function doSeekerScan() {
  const now = performance.now();
  if (game.myRole !== "seeker") return;
  if (game.phase === "HIDE") return showToast("🧠 1분 기억 타임 중에는 파동을 쓸 수 없습니다!", 1500);
  if (game.phase !== "HUNT" || game.scanCd > 0 || now < game.rebootUntil) return;

  const PULSE_RADIUS = 13.0;
  game.scanCd = 16.0;
  audio.play("scan");

  const myFloor = player.x > 80 ? 1 : 34;
  let detectedCount = 0;

  if (game.mode === "solo_seeker") {
    detectedCount = aiHiders.checkScanCount(player.x, player.z, myFloor, PULSE_RADIUS);
  } else if (game.mode === "multi") {
    mp.getPlayers().forEach((p, id) => {
      if (id === mp.getMyId() || p.role !== "hider" || p.alive === false) return;
      const px = p.curX ?? p.x, pz = p.curZ ?? p.z;
      if ((px > 80 ? 1 : 34) !== myFloor) return;
      if (Math.hypot(px - player.x, pz - player.z) <= PULSE_RADIUS) detectedCount++;
    });
  }

  spawnSeekerSonarPulse(player.x, player.z, PULSE_RADIUS, detectedCount > 0);
  if (detectedCount > 0) {
    setTimeout(() => audio.play("ping"), 260);
    showToast(`🔴 [파동 감지!] 반경 ${PULSE_RADIUS}m 파동 범위 안에 숨은 사람 ${detectedCount}명 감지됨!`, 3200);
  } else {
    showToast(`⚫ [파동 결과] 반경 ${PULSE_RADIUS}m 파동 범위 안에 숨은 사람 없음`, 2400);
  }
}

function doHiderPing(manual = false) {
  if (game.myRole !== "hider" || !game.alive) return;
  // ★ v10 시각 파동 완전 제거 — 소리만 슬쩍 새어 나감! ★
  audio.playSpatialHiderHint(0, 4.5);
  if (game.mode === "solo_hider") aiSeeker.alertPing(player.x, player.z);
  else if (game.mode === "multi") mp.sendEvent({ type: "ping", x: player.x, z: player.z });
  showToast(manual ? "🔊 도발 소리를 냈습니다!" : "🔊 미세한 소리가 새어 나갔습니다...", 1700);
}

function handleInteractAction() {
  if (game.spectate.active) return;
  const on1F = player.x > 80;
  if (!on1F && isInsideCabin34(player.x, player.z)) return sharedElev.requestFloorInside(1);
  if (on1F && isInsideCabin1F(player.x, player.z)) return sharedElev.requestFloorInside(34);
  if (!on1F && isNearCall34(player.x, player.z)) return sharedElev.requestCallFromHall(34);
  if (on1F && isNearCall1F(player.x, player.z)) return sharedElev.requestCallFromHall(1);

  let best = null, bestD = 2.6;
  doorsList.forEach((d) => {
    const dist = Math.hypot(d.x - player.x, d.z - player.z);
    if (dist < bestD) { bestD = dist; best = d; }
  });
  if (!best) return showToast("주변에 조작할 문이나 엘베가 없습니다.", 1200);
  const o = best.obj;
  audio.play("door");
  if (o.maxAngle !== undefined) {
    const isOpen = Math.abs(o.target) > 0.2;
    o.target = isOpen ? 0 : o.maxAngle;
    showToast(`🚪 ${best.label} ${isOpen ? "닫음" : "열림"}`, 1200);
  } else if (o.targetRatio !== undefined) {
    const isOpen = o.targetRatio > 0.5;
    o.targetRatio = isOpen ? 0 : 1;
    showToast(`🚪 ${best.label} ${isOpen ? "닫음" : "열림"}`, 1200);
  }
}

// =========================================================================
// 11. ★ 실시간 바디 페인트 패드 UI (흰 사람 실루엣에 드래그해서 실시간 3D 색칠!) ★
// =========================================================================
const paintPad = $("paint-pad");
let padDrawing = false;
let lastPadNX = null;
let lastPadNY = null;
let lastPaintSfxAt = 0;

function drawPaintPadPreview() {
  if (!paintPad) return;
  const ctx = paintPad.getContext("2d");
  const W = paintPad.width, H = paintPad.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#0e0a0c";
  ctx.fillRect(0, 0, W, H);

  const bodyCanvas = myChameleon.userData.paintCanvas;
  const S = PAINT_SIZE;
  const parts = [
    [42 / 128, 4 / 128, 44 / 128, 32 / 128],   // 머리
    [36 / 128, 38 / 128, 56 / 128, 46 / 128],  // 몸통
    [8 / 128,  38 / 128, 26 / 128, 48 / 128],  // 왼팔
    [94 / 128, 38 / 128, 26 / 128, 48 / 128],  // 오른팔
    [36 / 128, 86 / 128, 26 / 128, 40 / 128],  // 왼다리
    [66 / 128, 86 / 128, 26 / 128, 40 / 128]   // 오른다리
  ];
  parts.forEach(([u, v, uw, vh]) => {
    ctx.drawImage(bodyCanvas, u * S, v * S, uw * S, vh * S, u * W, v * H, uw * W, vh * H);
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(u * W, v * H, uw * W, vh * H);
  });
}

// ★ v6 무한 베이크드 연속 브러시: 처음 칠한 색이 절대 사라지거나 리셋되지 않음! ★
function paintAtPadClient(clientX, clientY, isStart = false) {
  if (!paintPad || game.myRole !== "hider" || !game.alive) return;
  const r = paintPad.getBoundingClientRect();
  const nx = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
  const ny = Math.max(0, Math.min(1, (clientY - r.top) / r.height));
  const x0 = (isStart || lastPadNX === null) ? nx : lastPadNX;
  const y0 = (isStart || lastPadNY === null) ? ny : lastPadNY;
  lastPadNX = nx;
  lastPadNY = ny;

  myChameleon.userData.drawBrushLine(x0, y0, nx, ny, game.brushSize / 128, game.brushColor, game.rgbChaosEpoch);
  const now = performance.now();
  if (now - lastPaintSfxAt > 120) { lastPaintSfxAt = now; audio.play("paint"); }
  broadcastMyPaint(false);
}

function openPaintDrawer() {
  if (game.myRole !== "hider" || !game.alive) return;
  game.paintOpen = true;
  $("paint-drawer").classList.remove("hidden");
  drawPaintPadPreview();
}
function closePaintDrawer() {
  game.paintOpen = false;
  $("paint-drawer").classList.add("hidden");
}

function buildPaintUI() {
  const swBox = $("paint-swatches");
  if (swBox) {
    swBox.innerHTML = PAINT_SWATCHES.map((hex) =>
      `<button class="swatch-btn" data-hex="${hex}" style="background:${hex}" title="${hex}"></button>`
    ).join("");
    swBox.querySelectorAll(".swatch-btn").forEach((b) => {
      b.onclick = () => selectBrushColor(b.dataset.hex);
    });
  }
  const colInp = $("paint-color-input");
  if (colInp) {
    colInp.value = game.brushColor;
    colInp.oninput = () => selectBrushColor(colInp.value);
  }
  if (paintPad) {
    paintPad.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      padDrawing = true;
      paintPad.setPointerCapture(e.pointerId);
      paintAtPadClient(e.clientX, e.clientY, true);
    });
    paintPad.addEventListener("pointermove", (e) => {
      if (padDrawing) { e.stopPropagation(); paintAtPadClient(e.clientX, e.clientY); }
    });
    const endPad = () => { if (padDrawing) { padDrawing = false; lastPadNX = null; lastPadNY = null; broadcastMyPaint(true); } };
    paintPad.addEventListener("pointerup", endPad);
    paintPad.addEventListener("pointercancel", endPad);
  }

  $("btn-paint-fill").onclick = () => {
    if (game.myRole !== "hider" || !game.alive) return;
    myChameleon.userData.fillSolid(game.brushColor, game.rgbChaosEpoch);
    audio.play("paint");
    broadcastMyPaint(true);
    showToast("🪣 온몸 전체 칠하기 완료!", 1200);
  };
  $("btn-paint-clear").onclick = () => {
    if (game.myRole !== "hider" || !game.alive) return;
    resetMyPaintToWhite();
    audio.play("click");
    showToast("⬜ 올 흰색으로 초기화했습니다.", 1200);
  };
  $("btn-paint-eyedrop").onclick = () => {
    if (game.myRole !== "hider" || !game.alive) return;
    const sampled = sampleWorldColorAtCrosshair(scene, camera, [myChameleon]);
    selectBrushColor(sampled);
    audio.play("paint");
    showToast(`💧 주변 색 흡수: ${sampled}`, 1500);
  };
  $("btn-paint-close").onclick = closePaintDrawer;

  document.querySelectorAll(".bsize-btn").forEach((b) => {
    b.onclick = () => {
      game.brushSize = Number(b.dataset.sz) || 12;
      document.querySelectorAll(".bsize-btn").forEach((x) => x.classList.toggle("on", x === b));
    };
  });

  // 포즈 독 생성 (서기 / 웅크림 / 앉기 / 눕기)
  const poseDock = $("pose-dock");
  if (poseDock) {
    poseDock.innerHTML = POSE_LIST.map((p) =>
      `<button class="pose-btn" data-pose="${p.id}">${p.label}</button>`
    ).join("");
    poseDock.querySelectorAll(".pose-btn").forEach((b) => {
      bindInstantBtn(b, () => {
        if (game.myRole !== "hider" || !game.alive) return;
        game.pose = b.dataset.pose;
        audio.play("click");
        syncPoseUI();
        pushMyMultiPacket(true);
      });
    });
  }
  selectBrushColor(game.brushColor);
}

function selectBrushColor(hex) {
  game.brushColor = hex;
  const ci = $("paint-color-input");
  if (ci) ci.value = hex;
  const prev = $("cur-color-dot");
  if (prev) prev.style.background = hex;
  document.querySelectorAll(".swatch-btn").forEach((b) => b.classList.toggle("on", b.dataset.hex.toLowerCase() === hex.toLowerCase()));
}

function syncPoseUI() {
  document.querySelectorAll(".pose-btn").forEach((b) => b.classList.toggle("on", b.dataset.pose === game.pose));
}

// =========================================================================
// 12. 입력 컨트롤 & UI 바인딩
// =========================================================================
const keys = {};
const joy = { x: 0, y: 0 };

// ★ v5 3D 높이 인식 + 메챠카멜 스타일 벽/오브젝트 살짝 파묻히기 충돌 판정! ★
//   - 숨는 사람(forHider=true): 벽에는 코어 반경(0.065~0.10m)만 막아 어깨·팔·등이 벽에 살짝(8~12cm) 파묻히게 허용 (벽 관통 0%!)
//   - 가구·미끼 오브젝트는 더 부드럽게(0.035~0.055m) 살짝 겹쳐 틈새 은신 가능!
function collidesAt(nx, nz, radius = 0.21, footY = 0, forHider = false) {
  const wallR = forHider ? Math.max(0.075, Math.min(0.125, 0.105 * game.bodyScale)) : radius;
  const objR  = forHider ? Math.max(0.105, Math.min(0.165, 0.140 * game.bodyScale)) : radius;

  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (b.disabled) continue;
    const topH = b.maxY !== undefined ? b.maxY : 4.5;
    if (footY + 0.18 >= topH) continue;
    const useR = (b.climbable && !b.solidWall) ? objR : wallR;
    const cx = Math.max(b.minX, Math.min(nx, b.maxX));
    const cz = Math.max(b.minZ, Math.min(nz, b.maxZ));
    const dx = nx - cx, dz = nz - cz;
    if (dx * dx + dz * dz < useR * useR) return true;
  }
  const decoys = chaosProps.getDecoys();
  const fl = nx > 80 ? 1 : 34;
  const decoyR = forHider ? Math.max(0.095, Math.min(0.15, 0.125 * game.bodyScale)) : Math.max(0.18, radius * 0.85);
  for (let i = 0; i < decoys.length; i++) {
    const d = decoys[i];
    if (d.floor !== fl) continue;
    if (footY + 0.18 >= d.topY) continue;
    const cx = Math.max(d.minX, Math.min(nx, d.maxX));
    const cz = Math.max(d.minZ, Math.min(nz, d.maxZ));
    const dx = nx - cx, dz = nz - cz;
    if (dx * dx + dz * dz < decoyR * decoyR) return true;
  }
  return false;
}

// ★ v5 밟고 설 수 있는 모든 가구·오브젝트·미끼 소품의 최고 지지 높이 계산! ★
function getSupportHeightAt(px, pz, curFootY, radius = 0.18) {
  let bestY = 0.0;
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (b.disabled || !b.climbable || b.solidWall) continue;
    if (b.maxY > curFootY + 0.30) continue;
    if (px >= b.minX - radius && px <= b.maxX + radius && pz >= b.minZ - radius && pz <= b.maxZ + radius) {
      if (b.maxY > bestY) bestY = b.maxY;
    }
  }
  const decoys = chaosProps.getDecoys();
  const fl = px > 80 ? 1 : 34;
  for (let i = 0; i < decoys.length; i++) {
    const d = decoys[i];
    if (d.floor !== fl) continue;
    if (d.topY > curFootY + 0.30) continue;
    if (px >= d.minX - radius && px <= d.maxX + radius && pz >= d.minZ - radius && pz <= d.maxZ + radius) {
      if (d.topY > bestY) bestY = d.topY;
    }
  }
  return bestY;
}

function setBodyScale(val) {
  if (game.myRole !== "hider" || !game.alive) return;
  game.bodyScale = Math.max(0.35, Math.min(1.45, Math.round(Number(val) * 20) / 20));
  myChameleon.scale.setScalar(game.bodyScale);
  syncSizeUI();
  updateHud();
  pushMyMultiPacket(true);
}

function syncSizeUI() {
  const lbl = $("size-val-lbl");
  if (lbl) lbl.textContent = `${game.bodyScale.toFixed(2)}x`;
  const sl = $("size-slider");
  if (sl) sl.value = String(game.bodyScale);
}

// ★ v5 자리 고정 토글: 공중(점프 중)에서 눌러도 그 높이(y)에 딱 고정! ★
function toggleHiderLock() {
  if (game.myRole !== "hider" || !game.alive) return;
  if (!game.locked) {
    game.locked = true;
    const sup = getSupportHeightAt(player.x, player.z, player.y, 0.16);
    if (!player.grounded || player.y > sup + 0.03) {
      game.airLocked = true;
      player.vy = 0;
      showToast("🔒 공중 자리 고정! (고정 해제 전까지 떨어지지 않음)", 1500);
    } else {
      game.airLocked = false;
    }
  } else {
    game.locked = false;
    game.airLocked = false;
  }
  audio.play("click");
  updateHud();
  pushMyMultiPacket(true);
}

// ★ v5 점프: 자리 고정 상태에서도 고정이 안 풀린 채로 제자리 점프 가능! ★
function requestJump() {
  if (game.phase !== "HIDE" && game.phase !== "HUNT") return;
  if (!game.alive || game.spectate.active) return;
  if (game.airLocked) {
    // 공중 고정 중 점프 누르면 고정은 유지한 채 공중에서 한 번 더 도약 가능!
    game.airLocked = false;
    player.grounded = true;
  }
  player.jumpBufUntil = performance.now() + 145;
}

function doQuickEyedrop() {
  if (game.myRole !== "hider" || !game.alive) return;
  const sampled = sampleWorldColorAtCrosshair(scene, camera, [myChameleon]);
  selectBrushColor(sampled);
  myChameleon.userData.fillSolid(sampled, game.rgbChaosEpoch);
  audio.play("paint");
  broadcastMyPaint(true);
  showToast(`💧 주변색(${sampled}) 즉시 위장!`, 1400);
}

// ★ 모바일 멀티터치 동시 입력 헬퍼: 조이스틱/드래그 중에도 버튼 탭 즉시 반응(click 지연/씹힘 0%)! ★
function bindInstantBtn(el, handler) {
  if (!el) return;
  let lastFire = 0;
  const run = (e) => {
    if (e) {
      e.stopPropagation();
      if (e.type === "pointerdown") e.preventDefault();
    }
    const now = performance.now();
    if (now - lastFire < 85) return;
    lastFire = now;
    handler(e);
  };
  el.addEventListener("pointerdown", run, { passive: false });
  el.addEventListener("click", run);
}

// ★ v4 PC 풀 동시 입력: 이동(WASD) + 점프(Space) + 시점 + 모든 상호작용(E/1~7/P/G/F/Q/R/T/Tab/클릭) 동시 작동! ★
window.addEventListener("keydown", (e) => {
  if (document.activeElement && document.activeElement.tagName === "INPUT") return;
  keys[e.code] = true;
  if (game.phase !== "HIDE" && game.phase !== "HUNT") return;
  if (e.code === "Space") {
    e.preventDefault();
    requestJump();
    return;
  }
  if (e.repeat) return; // 이동·점프 외 단발 상호작용은 키 반복 방지하되 동시 입력 100% 허용!
  if (e.code === "KeyE") handleInteractAction();
  if (e.code === "KeyC") sharedElev.requestForceClose();
  if (e.code === "KeyO") sharedElev.requestForceOpen();
  if (e.code === "KeyP" && game.myRole === "hider" && game.alive) {
    game.paintOpen ? closePaintDrawer() : openPaintDrawer();
  }
  if (e.code === "KeyG" && game.myRole === "hider" && game.alive) doQuickEyedrop();
  if (e.code === "KeyF" && game.myRole === "hider" && game.alive) toggleHiderLock();
  if (e.code === "KeyX" && game.myRole === "hider" && game.alive) {
    const ci = POSE_LIST.findIndex((p) => p.id === game.pose);
    game.pose = POSE_LIST[(ci + 1) % POSE_LIST.length].id;
    audio.play("click"); syncPoseUI(); pushMyMultiPacket(true);
  }
  if ((e.code === "Minus" || e.code === "BracketLeft") && game.myRole === "hider" && game.alive) setBodyScale(game.bodyScale - 0.1);
  if ((e.code === "Equal" || e.code === "BracketRight") && game.myRole === "hider" && game.alive) setBodyScale(game.bodyScale + 0.1);
  if (e.code === "KeyQ" && game.myRole === "hider" && game.alive) {
    game.bodyYaw += Math.PI / 4; pushMyMultiPacket(true);
  }
  if (e.code === "KeyT" && game.myRole === "hider" && game.alive) doHiderPing(true);
  if (e.code === "KeyV" && game.myRole === "seeker") doSeekerAttack();
  if (e.code === "KeyR") doSeekerScan();
  if (e.code === "Tab") {
    e.preventDefault();
    if (game.myRole === "hider" && game.alive) {
      game.spectate.active ? setSpectateMode(false) : setSpectateMode(true);
    } else if (!game.alive) {
      cycleSpectateTarget(1);
    }
  }
  // 숫자 1~7로 이동/점프 중에도 즉시 7종 포즈 전환!
  if (game.myRole === "hider" && game.alive && e.code.startsWith("Digit")) {
    const idx = Number(e.code.replace("Digit", "")) - 1;
    if (POSE_LIST[idx]) {
      game.pose = POSE_LIST[idx].id;
      audio.play("click");
      syncPoseUI();
      pushMyMultiPacket(true);
    }
  }
});
window.addEventListener("keyup", (e) => { keys[e.code] = false; });

let lookId = null, lastLX = 0, lastLY = 0, downTime = 0, movedDist = 0;
canvas.addEventListener("pointerdown", (e) => {
  if (e.target !== canvas) return;
  if (game.phase !== "HIDE" && game.phase !== "HUNT") return;
  audio.startAmbientDrone();
  lookId = e.pointerId; lastLX = e.clientX; lastLY = e.clientY;
  downTime = performance.now(); movedDist = 0;
});
window.addEventListener("pointermove", (e) => {
  if (document.pointerLockElement === canvas) {
    player.yaw -= e.movementX * 0.0024;
    player.pitch = Math.max(-1.15, Math.min(1.15, player.pitch - e.movementY * 0.0022));
    return;
  }
  if (e.pointerId !== lookId) return;
  const dx = e.clientX - lastLX, dy = e.clientY - lastLY;
  lastLX = e.clientX; lastLY = e.clientY;
  movedDist += Math.hypot(dx, dy);
  player.yaw -= dx * 0.0046;
  player.pitch = Math.max(-1.15, Math.min(1.15, player.pitch - dy * 0.0042));
});
window.addEventListener("pointerup", (e) => {
  if (e.pointerId !== lookId) return;
  lookId = null;
  // ★ v5 일반 화면 클릭 시 술래 공격 금지 -> 전용 공격 버튼(👊 뻗어 치기!) 또는 V키로만 공격! ★
});

const joyBase = $("joy-base"), joyKnob = $("joy-knob");
let joyId = null;
if (joyBase && joyKnob) {
  const updJoy = (cx, cy) => {
    const r = joyBase.getBoundingClientRect();
    let dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
    const maxR = r.width * 0.36;
    const d = Math.hypot(dx, dy);
    if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    joy.x = dx / maxR; joy.y = dy / maxR;
  };
  joyBase.addEventListener("pointerdown", (e) => { e.stopPropagation(); joyId = e.pointerId; joyBase.setPointerCapture(e.pointerId); updJoy(e.clientX, e.clientY); });
  joyBase.addEventListener("pointermove", (e) => { if (e.pointerId === joyId) updJoy(e.clientX, e.clientY); });
  const endJ = (e) => { if (e.pointerId === joyId) { joyId = null; joyKnob.style.transform = "translate(0,0)"; joy.x = 0; joy.y = 0; } };
  joyBase.addEventListener("pointerup", endJ);
  joyBase.addEventListener("pointercancel", endJ);
}

function bindUI() {
  $("inp-nick").value = localStorage.getItem("suite3416_horror_nick") || "";
  $("btn-solo-hider").onclick = startSoloHider;
  $("btn-solo-seeker").onclick = startSoloSeeker;
  $("btn-multi-join").onclick = joinMultiLobby;
  $("btn-multi-start").onclick = startMultiRoundAsHost;
  $("btn-multi-leave").onclick = () => {
    mp.leaveRoom(); clearRemoteMeshes(); game.mode = "none";
    $("multi-lobby-panel").classList.add("hidden");
  };

  bindInstantBtn($("btn-jump"), requestJump);
  bindInstantBtn($("btn-open-paint"), () => (game.paintOpen ? closePaintDrawer() : openPaintDrawer()));
  bindInstantBtn($("btn-quick-eyedrop"), doQuickEyedrop);
  bindInstantBtn($("btn-lock-prop"), toggleHiderLock);
  bindInstantBtn($("btn-size-down"), () => setBodyScale(game.bodyScale - 0.10));
  bindInstantBtn($("btn-size-up"), () => setBodyScale(game.bodyScale + 0.10));
  const szSl = $("size-slider");
  if (szSl) szSl.addEventListener("input", () => setBodyScale(szSl.value));
  document.querySelectorAll(".sz-preset").forEach((b) => {
    bindInstantBtn(b, () => setBodyScale(Number(b.dataset.sc)));
  });
  bindInstantBtn($("btn-hider-spectate"), () => {
    if (game.myRole !== "hider" || !game.alive) return;
    game.spectate.active ? setSpectateMode(false) : setSpectateMode(true);
  });
  bindInstantBtn($("btn-spec-prev"), () => cycleSpectateTarget(-1));
  bindInstantBtn($("btn-spec-next"), () => cycleSpectateTarget(1));
  bindInstantBtn($("btn-spec-pov"), () => {
    game.spectate.seekerPov1p = !game.spectate.seekerPov1p;
    audio.play("click");
    syncSpectateBar();
  });
  bindInstantBtn($("btn-spec-exit"), () => { if (game.alive) setSpectateMode(false); });

  bindInstantBtn($("btn-door-toggle"), handleInteractAction);
  bindInstantBtn($("btn-seeker-attack"), doSeekerAttack);
  bindInstantBtn($("btn-seeker-scan"), doSeekerScan);
  bindInstantBtn($("btn-skip-mem"), () => {
    if ((game.mode === "solo_seeker" || game.mode === "solo_hider") && game.phase === "HIDE") {
      game.phaseEndsAt = Date.now();
    }
  });

  bindInstantBtn($("btn-elev-go"), () => sharedElev.requestFloorInside(player.x > 80 ? 34 : 1));
  bindInstantBtn($("btn-elev-close"), () => sharedElev.requestForceClose());
  bindInstantBtn($("btn-elev-open"), () => sharedElev.requestForceOpen());

  const syncThermalBtn = () => {
    const tb = $("btn-thermal");
    if (!tb) return;
    tb.textContent = thermalCoolMode ? "❄️절전" : "⚡60fps";
    tb.classList.toggle("cool-on", thermalCoolMode);
  };
  syncThermalBtn();
  $("btn-thermal").onclick = () => {
    thermalCoolMode = !thermalCoolMode;
    applyRendererThermalSettings();
    syncThermalBtn();
    showToast(thermalCoolMode ? "❄️ [발열 절전 ON] 36fps · 저발열 해상도 (폰 쿨링)" : "⚡ [고프레임 모드] 60fps · 표준 해상도", 2200);
  };
  $("btn-mute").onclick = () => {
    const next = !audio.isMuted(); audio.setMuted(next);
    $("btn-mute").textContent = next ? "🔇" : "🔊";
  };
  $("btn-open-menu").onclick = () => $("lobby-overlay").classList.remove("hidden");
  $("btn-res-retry").onclick = () => {
    $("result-overlay").classList.add("hidden");
    if (game.mode === "solo_hider") startSoloHider();
    else if (game.mode === "solo_seeker") startSoloSeeker();
    else if (game.mode === "multi" && mp.isHost()) startMultiRoundAsHost();
    else $("lobby-overlay").classList.remove("hidden");
  };
  $("btn-res-lobby").onclick = () => {
    $("result-overlay").classList.add("hidden");
    $("lobby-overlay").classList.remove("hidden");
    if (game.mode === "multi" && mp.isHost()) {
      mp.setRoomState({ phase: "LOBBY", winner: "", seekerId: "", phaseEndsAt: 0 });
    }
  };
}

// =========================================================================
// 13. 메인 60fps 게임 루프
// =========================================================================
const clock = new THREE.Clock();
let tick = 0;
let lastFrameRenderMs = 0;
let lastTimerTxt = "";
let lastElevTxt = "";
let lastDoorTxt = "";

function animate() {
  requestAnimationFrame(animate);
  if (!mapReady) return;
  const nowMs = performance.now();
  // ★ v6 발열 제어 1: 로비 오버레이가 가리고 있을 때는 3D GPU 렌더 일시 정지 (대기 중 발열 0%)! ★
  if (game.phase === "LOBBY" && !$("lobby-overlay").classList.contains("hidden")) {
    clock.getDelta();
    return;
  }
  // ★ v6 발열 제어 2: 발열 절전 모드 시 36fps(27ms) 캡 -> 120Hz 폰 GPU 과열 방지! ★
  if (thermalCoolMode && nowMs - lastFrameRenderMs < 27) return;
  lastFrameRenderMs = nowMs;

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  tick++;
  if (game.paintDirty && nowMs - game.lastPaintPushAt >= 260) broadcastMyPaint(true);

  const on1F = player.x > 80.0;

  // 1) 문 애니메이션
  doorsList.forEach(({ obj }) => {
    if (obj.maxAngle !== undefined) {
      const diff = obj.target - obj.angle;
      if (Math.abs(diff) > 0.005) {
        obj.angle += diff * Math.min(1, dt * 6.5);
        if (obj.pivot) obj.pivot.rotation.y = obj.angle;
      }
      if (obj.colBox) obj.colBox.disabled = Math.abs(obj.angle) > 0.72;
    } else if (obj.targetRatio !== undefined) {
      const diff = obj.targetRatio - obj.openRatio;
      if (Math.abs(diff) > 0.005) {
        obj.openRatio += diff * Math.min(1, dt * 6.5);
        if (obj.syncCollider) obj.syncCollider();
      }
    }
  });

  // 2) 공용 엘리베이터
  const elevInfo = sharedElev.update(dt, player.x, player.z, on1F);
  const elevStatusEl = $("elev-status-text");
  const elevCabCtrl = $("elev-cabin-controls");
  const doorBtn = $("btn-door-toggle");
  if (elevStatusEl) {
    const st = elevInfo.state;
    const nextElev = st.phase === "MOVING"
      ? `🛗 공용 엘베 ${elevInfo.dirArrow}${elevInfo.dispFloor}F`
      : (st.phase === "DOOR_OPEN" ? `🛗 공용 엘베 ${st.floor}F 열림` : `🛗 공용 엘베 ${st.floor}F`);
    if (nextElev !== lastElevTxt) { lastElevTxt = nextElev; elevStatusEl.textContent = nextElev; }
  }
  if (elevCabCtrl) {
    elevCabCtrl.classList.toggle("hidden", !elevInfo.inCabin || game.spectate.active);
    if (elevInfo.inCabin) $("btn-elev-go").textContent = on1F ? "▲ 34F" : "▼ 1F";
  }
  if (doorBtn) {
    const nextDoor = elevInfo.inCabin
      ? (on1F ? "🛗 34F [E]" : "🛗 1F [E]")
      : (((!on1F && isNearCall34(player.x, player.z)) || (on1F && isNearCall1F(player.x, player.z))) ? "🛗 호출 [E]" : "🚪 문 [E]");
    if (nextDoor !== lastDoorTxt) { lastDoorTxt = nextDoor; doorBtn.textContent = nextDoor; }
  }

  // 3) 6분 타이머 (1분 숨기/기억 + 5분 사냥) & ★마지막 30초 칠한 RGB 랜덤 폭주!★
  const inRound = game.phase === "HIDE" || game.phase === "HUNT";
  const memBanner = $("memorize-banner");
  if (inRound) {
    const nowEpoch = game.mode === "multi" ? mp.serverNow() : Date.now();
    const leftSec = Math.max(0, Math.ceil((game.phaseEndsAt - nowEpoch) / 1000));
    const mm = String(Math.floor(leftSec / 60)).padStart(2, "0");
    const ss = String(leftSec % 60).padStart(2, "0");
    const nextTmr = game.phase === "HIDE" ? `준비 ${mm}:${ss}` : `${mm}:${ss}`;
    if (nextTmr !== lastTimerTxt) { lastTimerTxt = nextTmr; $("hud-timer").textContent = nextTmr; }
    $("hud-timer").classList.toggle("rgb-panic", game.phase === "HUNT" && leftSec <= 30);

    // 1분 기억/숨기 배너 표시
    if (memBanner) {
      const showMem = game.phase === "HIDE";
      memBanner.classList.toggle("hidden", !showMem);
      if (showMem) {
        $("mem-banner-text").textContent = game.myRole === "seeker"
          ? `🧠 기억 타임 (${leftSec}초) — 숨는 사람 없는 방을 돌아다니며 기억하세요`
          : `🎨 숨기 타임 (${leftSec}초) — 흰 몸을 칠해 숨으세요`;
        $("btn-skip-mem").classList.toggle("hidden", game.mode === "multi");
      }
    }

    // ★ 마지막 30초: 칠해진 페인트의 RGB값 3초마다 랜덤으로 변조! ★
    if (game.phase === "HUNT" && leftSec <= 30 && leftSec > 0) {
      const nextChaos = Math.floor((30 - leftSec) / 3) + 1;
      if (nextChaos !== game.rgbChaosEpoch) {
        const isFirst = game.rgbChaosEpoch === 0;
        game.rgbChaosEpoch = nextChaos;
        if (myChameleon.userData.refreshChaos) myChameleon.userData.refreshChaos(nextChaos);
        if (game.paintOpen) drawPaintPadPreview();
        remoteMeshes.forEach((rec) => {
          if (rec.type === "hider" && rec.mesh.userData.refreshChaos) rec.mesh.userData.refreshChaos(nextChaos);
        });
        aiHiders.refreshChaos(nextChaos);
        if (isFirst) {
          audio.play("rgb_chaos");
          showToast("🌈 [마지막 30초!] 칠해둔 위장 페인트 RGB가 랜덤으로 폭주합니다!", 4600);
        }
      }
    } else if (game.rgbChaosEpoch !== 0 && game.phase !== "HUNT") {
      game.rgbChaosEpoch = 0;
    }

    if (leftSec <= 0) {
      if (game.mode === "solo_hider") {
        if (game.phase === "HIDE") {
          game.phase = "HUNT";
          game.phaseEndsAt = Date.now() + HUNT_DURATION_MS;
          aiSeeker.spawn(4.55, 4.95);
          audio.play("spot");
          showToast("🚨 5분 사냥 시작! 숨은 뒤 [👁️ 술래시야]로 RB-Y1의 눈을 실시간 구경할 수 있습니다!", 4800);
          game.nextAutoPingAt = nowMs + 38000;
        } else if (game.phase === "HUNT") {
          game.phase = "END";
          aiSeeker.despawn();
          showEndResult("🎉 생존 성공!", "5분 동안 끝까지 살아남았습니다!");
        }
      } else if (game.mode === "solo_seeker") {
        if (game.phase === "HIDE") {
          game.phase = "HUNT";
          game.phaseEndsAt = Date.now() + HUNT_DURATION_MS;
          aiHiders.syncVisibility(player.x > 80, false); // 숨은 카멜레온들 등장!
          audio.play("spot");
          game.nextAutoPingAt = nowMs + 18000;
          showToast("🚨 5분 사냥 개시! 기억해 둔 방에서 숨은 카멜레온 5명을 찾으세요!", 4500);
        } else if (game.phase === "HUNT") {
          game.phase = "END";
          showEndResult("⏱️ 시간 초과 — 생존자 승리", `아직 ${aiHiders.bots.filter((b) => b.alive).length}명이 살아남았습니다.`);
        }
      } else if (game.mode === "multi" && mp.isHost() && game.phaseEndsAt > 1000000000000 && nowMs > game.phaseTransLockUntil) {
        game.phaseTransLockUntil = nowMs + 2500;
        if (game.phase === "HIDE") mp.setRoomState({ phase: "HUNT", phaseEndsAt: mp.serverNow() + HUNT_DURATION_MS });
        else if (game.phase === "HUNT") mp.setRoomState({ phase: "END", winner: "hider", phaseEndsAt: 0 });
      }
    }

    // ★ v8 조기 종료 원천 차단: 사냥 시작 후 3.5초 유예 + seekerId 제외 생존 인원 정확 집계! ★
    if (game.mode === "multi" && game.phase === "HUNT" && mp.isHost() && tick % 15 === 0 && nowMs - game.huntStartedLocalMs > 3500 && nowMs > game.phaseTransLockUntil) {
      const curSt = mp.getState();
      let aliveHiders = 0;
      mp.getPlayers().forEach((p, pid) => {
        if (pid === curSt.seekerId) return;
        if (p.role !== "spectator" && p.alive !== false) aliveHiders++;
      });
      if (aliveHiders === 0 && mp.getPlayers().size >= 2) {
        game.phaseTransLockUntil = nowMs + 2500;
        mp.setRoomState({ phase: "END", winner: "seeker", phaseEndsAt: 0 });
      }
    }

    if (game.phase === "HUNT" && game.myRole === "hider" && game.alive && nowMs >= game.nextAutoPingAt && game.nextAutoPingAt > 0) {
      game.nextAutoPingAt = nowMs + 38000;
      doHiderPing(false);
    }
    // ★ v10 솔로 술래 모드에서도 숨은 AI가 26초마다 시각 파동 없이 순수 입체 소리만 슬쩍 흘림! ★
    if (game.mode === "solo_seeker" && game.phase === "HUNT" && nowMs >= game.nextAutoPingAt && game.nextAutoPingAt > 0) {
      game.nextAutoPingAt = nowMs + 26000;
      const myFl = player.x > 80 ? 1 : 34;
      const cands = aiHiders.bots.filter((b) => b.alive && b.floor === myFl);
      if (cands.length > 0) {
        const pickB = cands[Math.floor(Math.random() * cands.length)];
        const d = Math.hypot(pickB.x - camera.position.x, pickB.z - camera.position.z);
        if (d <= 22.0) audio.playSpatialHiderHint(computeStereoPanTo(pickB.x, pickB.z), d);
      }
    }
  } else {
    $("hud-timer").textContent = "대기실";
    if (memBanner) memBanner.classList.add("hidden");
  }

  // 과열 재부팅 오버레이
  const rebooting = nowMs < game.rebootUntil;
  const rbOv = $("reboot-overlay");
  if (rbOv) {
    rbOv.classList.toggle("hidden", !rebooting);
    if (rebooting) $("reboot-sec").textContent = `서보 과열 재부팅... ${((game.rebootUntil - nowMs) / 1000).toFixed(1)}s`;
  }

  // 4) 쿨타임 & 이동 (술래 이속 버프 3.48 / 숨는 사람 이속 너프 2.22!)
  game.attackCd = Math.max(0, game.attackCd - dt);
  game.scanCd = Math.max(0, game.scanCd - dt);
  const scanBtn = $("btn-seeker-scan");
  if (scanBtn) scanBtn.textContent = game.scanCd > 0 ? `📡 파동 ${Math.ceil(game.scanCd)}s` : "📡 파동 스캔 [R]";

  const stunned = nowMs < game.stunUntil;
  const canMove = inRound && game.alive && !rebooting && !game.spectate.active && !(game.myRole === "hider" && game.locked);
  let mvX = 0, mvZ = 0;
  if (canMove) {
    let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    let r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    if (Math.hypot(joy.x, joy.y) > 0.08) { r = joy.x; f = -joy.y; }
    const mag = Math.hypot(f, r);
    if (mag > 0.05) {
      f /= Math.max(1, mag); r /= Math.max(1, mag);
      let baseSpd = game.myRole === "seeker" ? SEEKER_SPEED : HIDER_SPEED;
      if (game.myRole === "hider" && game.pose !== "stand") baseSpd *= 0.72;
      if (stunned) baseSpd *= 0.35;
      const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
      mvX = (-sin * f + cos * r) * baseSpd;
      mvZ = (-cos * f - sin * r) * baseSpd;
      const isHiderNow = game.myRole === "hider";
      const rad = isHiderNow ? 0.10 : 0.22;
      const nx = player.x + mvX * dt;
      const nz = player.z + mvZ * dt;
      // 숨는 사람은 벽·오브젝트에 살짝 파묻히며 이동 가능 (벽 관통 0%)
      if (!collidesAt(nx, player.z, rad, player.y, isHiderNow)) player.x = nx; else mvX = 0;
      if (!collidesAt(player.x, nz, rad, player.y, isHiderNow)) player.z = nz; else mvZ = 0;
      if (player.grounded) {
        player.bob += dt * 9.0;
        player.walkPhase += dt * 10.5;
      }
      if (isHiderNow) game.bodyYaw = player.yaw + Math.PI;
    }
  }
  player.vx = mvX; player.vz = mvZ;
  player.moving = Math.hypot(mvX, mvZ) > 0.14 || (!player.grounded && !game.airLocked);

  // ★ v5 3D 점프 + 오브젝트 밟고 올라서기 + 공중 고정(airLocked) 수직 물리! ★
  if (inRound && game.alive && !rebooting && !game.spectate.active) {
    if (game.myRole === "hider" && game.airLocked) {
      player.vy = 0;
      player.grounded = false;
    } else {
      const supportY = getSupportHeightAt(player.x, player.z, player.y, 0.22);
      const canCoyote = player.grounded || (nowMs - player.lastGroundAt < 110);
      if (nowMs <= player.jumpBufUntil && canCoyote) {
        player.vy = JUMP_VEL;
        player.grounded = false;
        player.jumpBufUntil = 0;
        audio.play("click");
        pushMyMultiPacket(true);
      }
      player.vy += GRAVITY * dt;
      player.y += player.vy * dt;
      const maxCeilY = (player.x > 80 ? 3.55 : 2.38) - (game.myRole === "seeker" ? 0.55 : 0.35 * game.bodyScale);
      if (player.y > maxCeilY) {
        player.y = maxCeilY;
        if (player.vy > 0) player.vy = 0;
      }
      if (player.y <= supportY) {
        player.y = supportY;
        player.vy = 0;
        player.grounded = true;
        player.lastGroundAt = nowMs;
      } else {
        player.grounded = false;
      }
    }
  } else {
    player.vy = 0;
  }

  // 내 3D 흰 사람 모델 위치(x, y, z)·크기(bodyScale)·포즈 갱신!
  if (game.myRole === "hider" && game.alive) {
    myChameleon.visible = true;
    myChameleon.scale.setScalar(game.bodyScale);
    myChameleon.position.set(player.x, player.y, player.z);
    myChameleon.rotation.y = game.bodyYaw;
    animateChameleonPose(myChameleon, game.pose, player.walkPhase, player.moving && player.grounded);
  } else {
    myChameleon.visible = false;
  }

  // 5) AI 공포 RB-Y1 업데이트
  let nearestKillerDist = 999;
  if (game.mode === "solo_hider" && aiSeeker.active) {
    aiSeeker.update(dt, elapsed, {
      x: player.x, z: player.z, alive: game.alive, moving: player.moving, locked: game.locked,
      hasPaint: myChameleon.userData.hasPaint(), chaosEpoch: game.rgbChaosEpoch
    }, sharedElev, {
      onSpotted: () => { audio.play("spot"); showToast("🚨 발각! RB-Y1이 광 후레쉬를 비추며 돌진합니다!", 2200); },
      onAttackHit: (dmg) => applyDamageToMe(dmg, "RB-Y1"),
      onAiChangedFloor: (fl) => showToast(`🚨 RB-Y1이 엘베를 타고 ${fl}F에 도착했습니다!`, 3200)
    });
    if ((aiSeeker.floor === 1) === on1F) nearestKillerDist = Math.hypot(aiSeeker.x - player.x, aiSeeker.z - player.z);
  }

  // 6) 멀티 원격 플레이어 동기화 (실시간 페인트 + 포즈 + 텔레스코픽 공격 모션 + 1분 기억 중 숨는 사람 숨김!)
  if (game.mode === "multi") {
    pushMyMultiPacket(false);
    const alpha = 1 - Math.exp(-15 * dt);
    const sNow = mp.serverNow();
    mp.getPlayers().forEach((p, id) => {
      if (id === mp.getMyId()) return;
      if (p.role === "spectator" || p.alive === false) {
        const rec = remoteMeshes.get(id);
        if (rec) rec.mesh.visible = false;
        return;
      }
      const rec = ensureRemoteMesh(id, p);
      const age = Math.max(0, Math.min(0.25, (sNow - (p.t || sNow)) / 1000));
      const tx = (p.x || 0) + (p.vx || 0) * age;
      const tz = (p.z || 0) + (p.vz || 0) * age;
      const ty = p.y || 0;
      if (Math.abs(tx - (p.curX ?? tx)) > 20) { p.curX = tx; p.curY = ty; p.curZ = tz; }
      else { p.curX = (p.curX ?? tx) + (tx - (p.curX ?? tx)) * alpha; p.curY = (p.curY ?? ty) + (ty - (p.curY ?? ty)) * alpha; p.curZ = (p.curZ ?? tz) + (tz - (p.curZ ?? tz)) * alpha; }

      const spd = Math.hypot(p.vx || 0, p.vz || 0);
      if (spd > 0.15 && (p.curY || 0) < 0.05) p.walkPhase = (p.walkPhase || 0) + dt * 10.5;
      rec.mesh.position.set(p.curX, p.curY || 0, p.curZ);
      rec.mesh.rotation.y = p.yaw || 0;

      if (p.role === "seeker") {
        const atkProg = p.atkStartMs > 0 ? Math.max(0, Math.min(1, (nowMs - p.atkStartMs) / 650)) : 0;
        animateHorrorRby1(rec.mesh, elapsed, spd, atkProg < 1 ? atkProg : 0);
        if (game.myRole === "hider" && (p.curX > 80) === on1F) {
          nearestKillerDist = Math.min(nearestKillerDist, Math.hypot(p.curX - player.x, p.curZ - player.z));
        }
      } else {
        // ★ v6 페인트는 전용 RTDB 채널(onPaintChanged)로 즉시 반영 (매 프레임 비교 비용 0%) ★
        rec.mesh.scale.setScalar(Math.max(0.35, Math.min(1.45, Number(p.scale || 1.0))));
        animateChameleonPose(rec.mesh, p.pose || "stand", p.walkPhase || 0, spd > 0.15);
      }
    });
  }

  // 7) 카메라 위치 결정 (내 시점 OR 관전 시점 — 술래 시점 관전 포함!)
  let camFloor1F = on1F;
  let viewingAsSeeker = game.myRole === "seeker";
  let specTargetObj = null;

  if (game.spectate.active) {
    const targets = getSpectateTargets();
    specTargetObj = targets.find((t) => t.id === game.spectate.targetId) || targets[0] || null;
    if (specTargetObj) {
      game.spectate.targetId = specTargetObj.id;
      let tx = 4.5, ty = 0, tz = 4.9, tyaw = 0, tpitch = -0.05;
      if (specTargetObj.src === "multi") {
        tx = specTargetObj.p.curX ?? specTargetObj.p.x ?? 4.5;
        ty = specTargetObj.p.curY ?? specTargetObj.p.y ?? 0;
        tz = specTargetObj.p.curZ ?? specTargetObj.p.z ?? 4.9;
        tyaw = specTargetObj.p.yaw || 0;
        tpitch = specTargetObj.p.pitch || -0.05;
      } else if (specTargetObj.src === "ai_seeker") {
        tx = aiSeeker.x; tz = aiSeeker.z; tyaw = aiSeeker.yaw + Math.PI;
      } else if (specTargetObj.src === "ai_hider") {
        tx = specTargetObj.bot.x; tz = specTargetObj.bot.z; tyaw = specTargetObj.bot.yaw;
      }
      camFloor1F = tx > 80;
      viewingAsSeeker = specTargetObj.role === "seeker";
      updateFloorVisibility(tx, tz);
      applyVisionProfile(viewingAsSeeker);

      if (viewingAsSeeker) {
        // ★ v7 술래 실시간 시야 관전: 1인칭(술래 눈 그대로 + 광 후레쉬 + 뻗는 팔!) / 3인칭 전환 지원 ★
        if (game.spectate.seekerPov1p) {
          camera.position.set(tx, Math.min(tx > 80 ? 3.85 : 2.54, ty + 1.66), tz);
          camera.rotation.set(tpitch, tyaw, 0, "YXZ");
          seekerFpArm.visible = true;
          const specAtkStart = specTargetObj.src === "ai_seeker" ? aiSeeker.atkStartMs : (specTargetObj.p ? (specTargetObj.p.atkStartMs || 0) : 0);
          const specSpd = specTargetObj.src === "ai_seeker" ? 2.5 : (specTargetObj.p ? Math.hypot(specTargetObj.p.vx || 0, specTargetObj.p.vz || 0) : 0);
          const specAtkProg = specAtkStart > 0 ? Math.max(0, Math.min(1, (nowMs - specAtkStart) / 650)) : 0;
          animateSeekerFirstPersonArm(seekerFpArm, elapsed, specSpd > 0.15, specAtkProg < 1 ? specAtkProg : 0);
        } else {
          let sDist = 1.55;
          const backX = Math.sin(tyaw), backZ = Math.cos(tyaw);
          while (sDist > 0.45 && collidesAt(tx + backX * sDist, tz + backZ * sDist, 0.15, ty + 0.9, false)) sDist -= 0.14;
          camera.position.set(tx + backX * sDist, Math.min(tx > 80 ? 3.85 : 2.52, ty + 1.86), tz + backZ * sDist);
          camera.rotation.set(tpitch - 0.08, tyaw, 0, "YXZ");
          seekerFpArm.visible = false;
        }
      } else {
        // 숨은 사람 관전 뷰: 마우스/터치로 주위를 둘러보며 어떻게 칠하고 숨었는지 구경!
        let dist = 1.95;
        const bx = Math.sin(player.yaw) * Math.cos(player.pitch);
        const bz = Math.cos(player.yaw) * Math.cos(player.pitch);
        while (dist > 0.55 && collidesAt(tx + bx * dist, tz + bz * dist, 0.14)) dist -= 0.15;
        camera.position.set(tx + bx * dist, Math.max(0.45, Math.min(tx > 80 ? 3.85 : 2.52, ty + 1.32 - Math.sin(player.pitch) * dist)), tz + bz * dist);
        camera.rotation.set(player.pitch, player.yaw, 0, "YXZ");
        seekerFpArm.visible = false;
      }
    }
  } else {
    // 내 시점
    updateFloorVisibility(player.x, player.z);
    applyVisionProfile(game.myRole === "seeker");
    const rideVib = elevInfo.inCabin && elevInfo.isMoving ? Math.sin(elapsed * 42.0) * 0.003 : 0;
    const shake = game.camPunchShake > 0 ? (Math.sin(elapsed * 65) * 0.035 * game.camPunchShake) : 0;
    game.camPunchShake = Math.max(0, game.camPunchShake - dt * 3.8);

    if (game.myRole === "hider" && game.alive) {
      seekerFpArm.visible = false;
      const poseInfo = POSE_LIST.find((x) => x.id === game.pose) || POSE_LIST[0];
      const sc = game.bodyScale;
      let dist = (game.paintOpen ? 1.45 : 1.85) * (0.58 + sc * 0.42);
      const backX = Math.sin(player.yaw) * Math.cos(player.pitch);
      const backZ = Math.cos(player.yaw) * Math.cos(player.pitch);
      while (dist > 0.42 && collidesAt(player.x + backX * dist, player.z + backZ * dist, 0.14, player.y + 0.6 * sc, false)) dist -= 0.14;
      const ceilCap = player.x > 80 ? 3.85 : 2.52;
      const camY = Math.max(0.24, Math.min(ceilCap, player.y + poseInfo.eyeH * sc + 0.14 - Math.sin(player.pitch) * dist)) + rideVib;
      camera.position.set(player.x + backX * dist, camY, player.z + backZ * dist);
      camera.rotation.set(player.pitch, player.yaw, 0, "YXZ");
    } else {
      // ★ 술래 1인칭 시점 + 쭉 뻗어 나가는 텔레스코픽 팔 뷰모델! ★
      seekerFpArm.visible = game.myRole === "seeker";
      const myAtkProg = game.myAtkStartMs > 0 ? Math.max(0, Math.min(1, (nowMs - game.myAtkStartMs) / 650)) : 0;
      animateSeekerFirstPersonArm(seekerFpArm, elapsed, player.moving, myAtkProg < 1 ? myAtkProg : 0);
      camera.position.set(player.x + shake, Math.min(player.x > 80 ? 3.85 : 2.54, player.y + 1.66) + Math.sin(player.bob) * 0.022 + rideVib, player.z);
      camera.rotation.set(player.pitch + shake * 0.4, player.yaw, 0, "YXZ");
    }
  }

  // ★ 중요: 원격 플레이어 가시성 (1분 기억 타임 중 술래 화면에서는 숨는 사람 100% 숨김!) ★
  // ★ v7 관전 중 층 동기화: 내 숨은 몸은 관전 카메라가 같은 층일 때만 표시 -> 술래 눈앞에 숨어있는 내 몸이 그대로 보임! ★
  if (game.myRole === "hider" && game.alive) {
    myChameleon.visible = (player.x > 80) === camFloor1F;
  }
  const hidingSpectatedSeeker1p = !!(game.spectate.active && viewingAsSeeker && game.spectate.seekerPov1p && specTargetObj);
  if (game.mode === "solo_hider" && aiSeeker.active) {
    aiSeeker.model.visible = ((aiSeeker.floor === 1) === camFloor1F) && !(hidingSpectatedSeeker1p && specTargetObj.src === "ai_seeker");
  }

  const hideHidersFromSeeker = game.phase === "HIDE" && game.myRole === "seeker" && !game.spectate.active;
  const activeLabels = new Set();

  if (game.mode === "multi") {
    mp.getPlayers().forEach((p, id) => {
      if (id === mp.getMyId()) return;
      const rec = remoteMeshes.get(id);
      if (!rec) return;
      const px = p.curX ?? p.x ?? 0, pz = p.curZ ?? p.z ?? 0;
      const sameFl = (px > 80) === camFloor1F;
      const isHiddenHider = hideHidersFromSeeker && p.role === "hider";
      const isDead = p.role === "spectator" || p.alive === false;
      const hideSpecSelf = hidingSpectatedSeeker1p && specTargetObj.id === id;
      rec.mesh.visible = sameFl && !isHiddenHider && !isDead && !hideSpecSelf;

      // ★ v8 닉네임 규칙: 술래 시점에서는 숨은 사람 닉네임 절대 비표시! 숨는 사람끼리·관전자는 거리 무제한(+다른 층 포함) 상시 표시! ★
      const viewerCanSeeHiders = game.myRole !== "seeker" || game.spectate.active;
      if (p.role === "seeker") {
        if (rec.mesh.visible) {
          const distCam = Math.hypot(px - camera.position.x, pz - camera.position.z);
          if (distCam < 28) {
            showNameLabel(id, px, (p.curY || 0) + 2.02, pz, `🤖 ${p.nick}`, "seeker");
            activeLabels.add(id);
          }
        }
      } else if (!isDead && !isHiddenHider && viewerCanSeeHiders) {
        if (sameFl) {
          const distCam = Math.hypot(px - camera.position.x, pz - camera.position.z);
          const pSc = Math.max(0.35, Math.min(1.45, Number(p.scale || 1.0)));
          const baseH = (p.pose === "lie" || p.pose === "prone" || p.pose === "side_lie" ? 0.58 : (p.pose === "ball" || p.pose === "split" ? 0.85 : 1.72)) * pSc + 0.16;
          const headY = (p.curY || 0) + baseH;
          const distTxt = distCam >= 6 ? ` · ${Math.round(distCam)}m` : "";
          showNameLabel(id, px, headY, pz, `🦎 ${p.nick}${distTxt}`, distCam >= 14 ? "hider far" : "hider");
          activeLabels.add(id);
        } else {
          // 다른 층(34F↔1F)에 있는 팀원은 엘리베이터 홀 방향에 층 표시 이름표 띄우기!
          const otherFl = px > 80 ? "1F" : "34F";
          const ex = camFloor1F ? 115.65 : 12.64;
          const ez = camFloor1F ? 3.80 : 15.80;
          showNameLabel(id, ex, 2.15, ez, `🦎 ${p.nick} [${otherFl}]`, "hider far");
          activeLabels.add(id);
        }
      }
    });
  } else if (game.mode === "solo_seeker") {
    aiHiders.syncVisibility(camFloor1F, hideHidersFromSeeker);
    aiHiders.bots.forEach((b) => {
      if (!b.mesh.visible) return;
      // 솔로 술래에서도 관전 중일 때만 AI 닉네임 표시, 술래 플레이 중엔 절대 비표시!
      if (game.spectate.active) {
        showNameLabel(b.id, b.x, b.pose === "lie" ? 0.6 : 1.55, b.z, `🦎 ${b.nick}`, "hider");
        activeLabels.add(b.id);
      }
    });
  }
  if (game.mode === "solo_hider" && aiSeeker.active && aiSeeker.model.visible) {
    showNameLabel("__ai_s__", aiSeeker.x, 2.02, aiSeeker.z, "🤖 RB-Y1", "seeker");
    activeLabels.add("__ai_s__");
  }
  hideUnusedLabels(activeLabels);

  // 손전등 / 광 후레쉬 방향 동기화
  flashLight.position.copy(camera.position);
  const lookDir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
  flashTarget.position.copy(camera.position).addScaledVector(lookDir, 8.0);
  playerSelfGlow.position.set(camera.position.x, 1.3, camera.position.z);

  // ★ v6 단일 동적 비상등 (가장 가까운 비상등 위치로 스냅 -> GPU 라이트 1개만 연산!) ★
  const beacons = camFloor1F ? EMERGENCY_BEACONS_1F : EMERGENCY_BEACONS_34F;
  const b0 = beacons[0], b1 = beacons[1];
  const d0 = Math.hypot(camera.position.x - b0[0], camera.position.z - b0[2]);
  const d1 = Math.hypot(camera.position.x - b1[0], camera.position.z - b1[2]);
  const nearB = d0 <= d1 ? b0 : b1;
  emergencyRed.position.set(nearB[0], nearB[1], nearB[2]);
  const flick = Math.sin(elapsed * 23.0) * Math.cos(elapsed * 9.7);
  emergencyRed.intensity = flick > 0.78 ? 0.28 : 1.45 + Math.sin(elapsed * 2.6) * 0.35;
  if (camFloor1F && zone7Ref && zone7Ref.revWings && Array.isArray(zone7Ref.revWings)) {
    zone7Ref.revWings.forEach((rw) => { rw.rotation.y += dt * 0.25; });
  }

  // 심장박동 비네트
  const vig = $("heartbeat-vignette");
  if (game.myRole === "hider" && game.alive && game.phase === "HUNT" && nearestKillerDist < 14.0) {
    audio.updateProximityHeartbeat(nowMs, nearestKillerDist);
    const danger = Math.max(0, Math.min(1, 1 - (nearestKillerDist - 2.0) / 12.0));
    if (vig) vig.style.opacity = String((0.15 + danger * 0.72) * (0.75 + 0.25 * Math.sin(elapsed * (5 + danger * 9))));
  } else if (vig) {
    vig.style.opacity = "0";
  }

  // ★ v10 숨은 사람 시각 파동(pingWaves) 완전 제거 — 순수 입체 소리로만 힌트! ★

  // ★ v5 술래 넓은 파동 범위 3D 돔 + 바닥 링 애니메이션 ★
  for (let i = sonarPulses.length - 1; i >= 0; i--) {
    const sp = sonarPulses[i];
    sp.t += dt / sp.dur;
    const ease = 1 - Math.pow(1 - Math.min(1, sp.t * 1.45), 2);
    const curR = Math.max(0.25, ease * sp.maxRadius);
    sp.dome.scale.set(curR, Math.min(3.2, curR * 0.42), curR);
    sp.waveRing.scale.setScalar(curR);
    const fade = sp.t < 0.7 ? 1.0 : Math.max(0, (1.0 - sp.t) / 0.3);
    sp.domeMat.opacity = 0.16 * fade * (1 - sp.t * 0.55);
    sp.waveMat.opacity = 0.90 * fade;
    sp.boundMat.opacity = 0.50 * fade;
    if (sp.t >= 1) {
      scene.remove(sp.group);
      sp.dome.geometry.dispose(); sp.domeMat.dispose();
      sp.waveRing.geometry.dispose(); sp.waveMat.dispose();
      sp.boundRing.geometry.dispose(); sp.boundMat.dispose();
      sonarPulses.splice(i, 1);
    }
  }

  renderer.render(scene, camera);
}

window.__MC_BOOT_OK__ = true;
try {
  setLoad(3, "UI 및 물리 엔진 초기화 중...");
  buildPaintUI();
  bindUI();
  animate();
  loadHorrorMap().catch((err) => {
    console.error("[MECHA CHAMELEON BOOT ERROR]", err);
    setLoad(100, `❌ 로딩 오류: ${err && err.message ? err.message : err}`);
  });
} catch (initErr) {
  console.error("[MECHA CHAMELEON INIT ERROR]", initErr);
  setLoad(100, `❌ 초기화 오류: ${initErr && initErr.message ? initErr.message : initErr}`);
}
