import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

// 랜덤 오브젝트 셔플(horror-props-chaos.js)용 소품 카탈로그
export const PROP_CATALOG = [
  { id: "extinguisher", name: "소화기",      emoji: "🧯", hp: 65,  speed: 1.0, eyeH: 0.52, camDist: 1.45, radius: 0.16, topY: 0.55 },
  { id: "orange_crate", name: "주황 바구니", emoji: "🧺", hp: 90,  speed: 1.0, eyeH: 0.48, camDist: 1.60, radius: 0.26, topY: 0.31 },
  { id: "barstool",     name: "흰색 바스툴", emoji: "🪑", hp: 100, speed: 1.0, eyeH: 0.84, camDist: 1.85, radius: 0.24, topY: 0.75 },
  { id: "trash_bin",    name: "검정 휴지통", emoji: "🗑️", hp: 70,  speed: 1.0, eyeH: 0.44, camDist: 1.45, radius: 0.18, topY: 0.35 },
  { id: "suitcase",     name: "블랙 캐리어", emoji: "🧳", hp: 120, speed: 1.0, eyeH: 0.72, camDist: 1.80, radius: 0.27, topY: 0.66 },
  { id: "amber_lamp",   name: "홀 앰버램프", emoji: "🪔", hp: 75,  speed: 1.0, eyeH: 0.56, camDist: 1.50, radius: 0.18, topY: 0.57 },
  { id: "water_pack",   name: "생수 6병팩",  emoji: "💧", hp: 50,  speed: 1.0, eyeH: 0.36, camDist: 1.35, radius: 0.16, topY: 0.22 },
  { id: "vr_rig",       name: "VR 헤드셋",   emoji: "🥽", hp: 45,  speed: 1.0, eyeH: 0.34, camDist: 1.30, radius: 0.14, topY: 0.14 },
  { id: "cardboard",    name: "택배 박스",   emoji: "📦", hp: 95,  speed: 1.0, eyeH: 0.46, camDist: 1.55, radius: 0.25, topY: 0.35 },
  { id: "velvet_chair", name: "벨벳 의자",   emoji: "🛋️", hp: 130, speed: 1.0, eyeH: 0.86, camDist: 1.95, radius: 0.30, topY: 0.50 }
];

export function getPropInfo(propId) {
  return PROP_CATALOG.find((p) => p.id === propId) || PROP_CATALOG[0];
}

function makeBloodMetalTex() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#19181b";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 60; i++) {
    ctx.strokeStyle = i % 3 === 0 ? "rgba(92,22,18,0.45)" : "rgba(120,115,112,0.16)";
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    const x = (i * 47) % 256, y = (i * 73) % 256;
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 2 ? 1 : -1) * 32), y + 40);
    ctx.stroke();
  }
  [[64, 52, 26], [176, 94, 32], [118, 178, 28], [204, 210, 22], [44, 195, 19]].forEach(([sx, sy, sr]) => {
    const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, sr);
    g.addColorStop(0, "rgba(140, 8, 12, 0.92)");
    g.addColorStop(0.65, "rgba(85, 6, 10, 0.65)");
    g.addColorStop(1, "rgba(40, 4, 6, 0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(110, 6, 10, 0.78)";
    ctx.fillRect(sx - 2, sy, 4, sr * 1.9);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const sharedBloodTex = makeBloodMetalTex();

// =========================================================================
// 1. ★ 개무서운 공포 RB-Y1 (머리 광 후레쉬 + 말도 안되게 쭉 뻗어 "퍽!" 치는 텔레스코픽 팔!) ★
// =========================================================================
export function createHorrorRby1Model(scale = 1.0) {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const charredMat = new THREE.MeshStandardMaterial({
    map: sharedBloodTex, roughness: 0.42, metalness: 0.76, emissive: 0x1a0304, emissiveIntensity: 0.35
  });
  const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x161418, roughness: 0.36, metalness: 0.84 });
  const rustJointMat = new THREE.MeshStandardMaterial({ color: 0x3b1a16, roughness: 0.58, metalness: 0.62 });
  const pistonSteelMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.18, metalness: 0.92 });
  const bloodClawMat = new THREE.MeshStandardMaterial({
    color: 0x8f0b10, emissive: 0x6b0408, emissiveIntensity: 0.65, roughness: 0.24, metalness: 0.70
  });
  const eyeRedMat = new THREE.MeshBasicMaterial({ color: 0xff1122 });
  const headlampLensMat = new THREE.MeshBasicMaterial({ color: 0xf8fcff });
  const beamConeMat = new THREE.MeshBasicMaterial({
    color: 0xdbeeff, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false
  });
  const impactRingMat = new THREE.MeshBasicMaterial({
    color: 0xff3b3b, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false
  });

  const add = (geom, mat, x, y, z, p = root) => {
    const m = new THREE.Mesh(geom, mat);
    m.position.set(x, y, z);
    p.add(m);
    return m;
  };

  // 베이스 + 바퀴
  add(new THREE.BoxGeometry(0.60, 0.14, 0.64), charredMat, 0, 0.12, 0);
  add(new THREE.BoxGeometry(0.64, 0.04, 0.68), darkIronMat, 0, 0.05, 0);
  [-0.27, 0.27].forEach((wx) => {
    [-0.22, 0.22].forEach((wz) => {
      add(new THREE.CylinderGeometry(0.06, 0.06, 0.045, 14), darkIronMat, wx, 0.06, wz).rotation.z = Math.PI / 2;
    });
  });
  add(new THREE.BoxGeometry(0.38, 0.028, 0.02), eyeRedMat, 0, 0.15, 0.325);

  // 척추
  const spineG = new THREE.Group();
  spineG.position.set(0, 0.20, -0.04);
  root.add(spineG);
  add(new THREE.BoxGeometry(0.18, 0.56, 0.20), darkIronMat, 0, 0.26, 0.04, spineG).rotation.x = 0.24;
  add(new THREE.CylinderGeometry(0.09, 0.09, 0.24, 14), rustJointMat, 0, 0.54, 0.10, spineG).rotation.z = Math.PI / 2;
  add(new THREE.BoxGeometry(0.20, 0.44, 0.22), charredMat, 0, 0.72, 0.02, spineG).rotation.x = -0.20;

  // 흉부
  const torsoG = new THREE.Group();
  torsoG.position.set(0, 0.94, 0.02);
  spineG.add(torsoG);
  add(new THREE.BoxGeometry(0.46, 0.50, 0.28), charredMat, 0, 0.24, 0, torsoG);
  add(new THREE.BoxGeometry(0.52, 0.12, 0.24), darkIronMat, 0, 0.46, 0, torsoG);
  add(new THREE.BoxGeometry(0.22, 0.16, 0.02), eyeRedMat, 0, 0.26, 0.142, torsoG);
  [-0.06, 0, 0.06].forEach((bx) => add(new THREE.BoxGeometry(0.022, 0.22, 0.03), darkIronMat, bx, 0.26, 0.152, torsoG));

  // 머리 + 3중 적색 눈 + ★이마 초고광량 광 후레쉬 + 3D 원뿔 광선 빔!★
  const headG = new THREE.Group();
  headG.position.set(0, 0.56, 0.04);
  torsoG.add(headG);
  add(new THREE.CylinderGeometry(0.055, 0.07, 0.12, 12), rustJointMat, 0, 0.04, 0, headG);
  add(new THREE.BoxGeometry(0.26, 0.22, 0.26), charredMat, 0, 0.19, 0.02, headG);
  add(new THREE.BoxGeometry(0.24, 0.10, 0.02), darkIronMat, 0, 0.20, 0.148, headG);
  add(new THREE.SphereGeometry(0.026, 12, 10), eyeRedMat, -0.065, 0.21, 0.158, headG);
  add(new THREE.SphereGeometry(0.034, 12, 10), eyeRedMat,  0.058, 0.19, 0.158, headG);
  add(new THREE.SphereGeometry(0.016, 10, 8),  eyeRedMat,  0.005, 0.24, 0.158, headG);
  for (let t = -3; t <= 3; t++) {
    add(new THREE.BoxGeometry(0.014, 0.034, 0.02), bloodClawMat, t * 0.028, 0.11, 0.152, headG);
  }

  // ★ 머리 위 광 후레쉬 하우징 + 발광 렌즈 + 어둠을 가르는 7m 볼류메트릭 광선 원뿔! ★
  add(new THREE.BoxGeometry(0.16, 0.08, 0.14), darkIronMat, 0, 0.33, 0.11, headG);
  const lampLens = add(new THREE.CylinderGeometry(0.046, 0.046, 0.024, 16), headlampLensMat, 0, 0.33, 0.185, headG);
  lampLens.rotation.x = Math.PI / 2;
  const beamCone = add(new THREE.ConeGeometry(1.75, 7.2, 16, 1, true), beamConeMat, 0, 0.33, 3.80, headG);
  beamCone.rotation.x = -Math.PI / 2;

  // 어둠 속에서 멀리서도 보이는 광 후레쉬 + 붉은 공포 오라 라이트
  const killerGlow = new THREE.PointLight(0xeef6ff, 2.5, 11.0, 1.35);
  killerGlow.position.set(0, 0.35, 0.65);
  headG.add(killerGlow);

  // 왼팔 (일반 공포 팔)
  const leftArmG = new THREE.Group();
  leftArmG.position.set(-0.30, 0.44, 0.02);
  torsoG.add(leftArmG);
  add(new THREE.SphereGeometry(0.075, 12, 10), rustJointMat, 0, 0, 0, leftArmG);
  const lUp = add(new THREE.BoxGeometry(0.11, 0.42, 0.11), charredMat, -0.04, -0.20, 0.06, leftArmG);
  lUp.rotation.set(-0.35, 0, -0.14);
  const lForeG = new THREE.Group();
  lForeG.position.set(-0.08, -0.38, 0.16);
  leftArmG.add(lForeG);
  add(new THREE.BoxGeometry(0.09, 0.44, 0.09), darkIronMat, 0, -0.18, 0.16, lForeG).rotation.x = -0.82;
  [-0.04, 0, 0.04].forEach((cx, ci) => {
    add(new THREE.ConeGeometry(0.016, 0.22, 6), bloodClawMat, cx, -0.34, 0.36 + (ci === 1 ? 0.04 : 0), lForeG).rotation.x = Math.PI * 0.62;
  });

  // ★ 오른팔: 공격 시 말도 안 되게 앞으로 2.3m 쭉 뻗어 나가서 "퍽!" 치는 텔레스코픽 펀치 팔! ★
  const rightArmG = new THREE.Group();
  rightArmG.position.set(0.30, 0.44, 0.02);
  torsoG.add(rightArmG);
  add(new THREE.SphereGeometry(0.08, 12, 10), rustJointMat, 0, 0, 0, rightArmG);
  // 텔레스코픽 유압 피스톤 막대 (공격 시 Z축으로 미친듯이 늘어남!)
  const pistonRod = add(new THREE.CylinderGeometry(0.036, 0.044, 1.0, 12), pistonSteelMat, 0.02, -0.16, 0.50, rightArmG);
  pistonRod.rotation.x = Math.PI / 2;
  pistonRod.scale.y = 0.42;

  // 앞쪽으로 쏘아져 나가는 거대 기계 주먹 + 핏빛 갈퀴!
  const punchHandG = new THREE.Group();
  punchHandG.position.set(0.02, -0.16, 0.48);
  rightArmG.add(punchHandG);
  add(new THREE.BoxGeometry(0.14, 0.14, 0.22), charredMat, 0, 0, 0.06, punchHandG);
  add(new THREE.BoxGeometry(0.16, 0.16, 0.10), bloodClawMat, 0, 0, 0.20, punchHandG);
  [-0.055, 0, 0.055].forEach((cx, ci) => {
    add(new THREE.ConeGeometry(0.022, 0.26, 6), bloodClawMat, cx, 0, 0.34 + (ci === 1 ? 0.05 : 0), punchHandG).rotation.x = Math.PI / 2;
  });
  const impactRing = add(new THREE.RingGeometry(0.12, 0.34, 18), impactRingMat, 0, 0, 0.42, punchHandG);

  const sparkA = add(new THREE.BoxGeometry(0.014, 0.24, 0.014), eyeRedMat, -0.22, 0.42, 0.12, torsoG);
  sparkA.rotation.z = 0.65;

  root.userData.parts = {
    spineG, torsoG, headG, leftArmG, lForeG, rightArmG, pistonRod, punchHandG,
    impactRing, impactRingMat, killerGlow, sparkA
  };
  return root;
}

// 텔레스코픽 펀치 진행도 계산 (0..1): 0~0.14 모으기 -> 0.14~0.34 쭉 뻗어 "퍽!" -> 0.34~0.52 임팩트 유지 -> 0.52~1.0 복귀
function computePunchExtend(prog) {
  if (prog <= 0 || prog >= 1) return { ext: 0, impact: 0 };
  if (prog < 0.14) {
    return { ext: -(prog / 0.14) * 0.22, impact: 0 };
  }
  if (prog < 0.34) {
    const k = (prog - 0.14) / 0.20;
    const easeOut = 1 - Math.pow(1 - k, 3);
    return { ext: -0.22 + easeOut * 2.52, impact: k > 0.72 ? (k - 0.72) / 0.28 : 0 };
  }
  if (prog < 0.52) {
    return { ext: 2.30, impact: 1.0 - (prog - 0.34) / 0.18 };
  }
  const k = (prog - 0.52) / 0.48;
  return { ext: 2.30 * (1 - k * k), impact: 0 };
}

export function animateHorrorRby1(model, elapsed, movingSpeed = 0, attackProg = 0) {
  const p = model.userData.parts;
  if (!p) return;

  const glitch = Math.sin(elapsed * 19.3) * Math.sin(elapsed * 7.1) > 0.78 ? (Math.sin(elapsed * 73.0) * 0.38) : 0;
  p.headG.rotation.z = 0.22 * Math.sin(elapsed * 1.4) + glitch;
  p.headG.rotation.y = Math.sin(elapsed * 2.2) * 0.20 + glitch * 0.5;

  const stride = Math.min(1.6, movingSpeed * 0.42);
  p.torsoG.rotation.z = Math.sin(elapsed * 8.0) * 0.055 * stride;
  p.torsoG.position.y = 0.94 + Math.abs(Math.sin(elapsed * 8.0)) * 0.032 * stride;
  p.leftArmG.rotation.x = -0.35 + Math.sin(elapsed * 8.0) * 0.32 * stride;

  // ★ 말도 안 되게 쭉 뻗어 나가는 오른팔 텔레스코픽 "퍽!" 모션! ★
  const { ext, impact } = computePunchExtend(attackProg);
  const handZ = 0.48 + ext;
  p.punchHandG.position.set(0.02, -0.14 + (ext > 0.5 ? 0.16 : 0), handZ);
  p.punchHandG.rotation.z = ext > 0.5 ? Math.sin(elapsed * 45) * 0.25 : 0;
  const rodLen = Math.max(0.28, handZ);
  p.pistonRod.scale.y = rodLen;
  p.pistonRod.position.set(0.02, -0.14 + (ext > 0.5 ? 0.08 : 0), rodLen * 0.5);

  // "퍽!" 타격 충격파 링 폭발!
  p.impactRingMat.opacity = impact * 0.92;
  p.impactRing.scale.setScalar(0.8 + (1 - impact) * 2.2);

  p.sparkA.visible = Math.sin(elapsed * 29.0) * Math.cos(elapsed * 13.7) > 0.72;
  p.killerGlow.intensity = impact > 0.2 ? 4.2 : 2.5;
}

// =========================================================================
// 2. ★ 술래 1인칭 시점 전용 뷰모델 오른팔 (카메라에 부착 -> 공격 시 화면 앞 2.8m까지 쭉 뻗어 "퍽!") ★
// =========================================================================
export function createSeekerFirstPersonArm() {
  const g = new THREE.Group();
  const charredMat = new THREE.MeshStandardMaterial({
    map: sharedBloodTex, roughness: 0.38, metalness: 0.78, emissive: 0x260507, emissiveIntensity: 0.45
  });
  const pistonMat = new THREE.MeshStandardMaterial({
    color: 0xdbe4ee, roughness: 0.16, metalness: 0.94, emissive: 0x334155, emissiveIntensity: 0.35
  });
  const clawMat = new THREE.MeshStandardMaterial({
    color: 0xa30d12, emissive: 0x7f080c, emissiveIntensity: 0.75, roughness: 0.22, metalness: 0.70
  });
  const burstMat = new THREE.MeshBasicMaterial({
    color: 0xff3b3b, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false
  });

  // 길게 늘어나는 유압 피스톤 실린더 (로컬 -Z 방향이 화면 앞!)
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 1.0, 12), pistonMat);
  rod.rotation.x = Math.PI / 2;
  g.add(rod);

  // 거대 기계 주먹 + 3발 핏빛 갈퀴
  const handG = new THREE.Group();
  g.add(handG);
  const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.15, 0.24), charredMat);
  cuff.position.set(0, 0, 0.06);
  handG.add(cuff);
  const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.17, 0.12), clawMat);
  knuckle.position.set(0, 0, -0.09);
  handG.add(knuckle);
  [-0.065, 0, 0.065].forEach((cx, ci) => {
    const cl = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.28, 6), clawMat);
    cl.rotation.x = -Math.PI / 2;
    cl.position.set(cx, 0, -0.26 - (ci === 1 ? 0.05 : 0));
    handG.add(cl);
  });

  // "퍽!" 타격 충격파
  const burst = new THREE.Mesh(new THREE.RingGeometry(0.10, 0.32, 18), burstMat);
  burst.position.set(0, 0, -0.36);
  handG.add(burst);

  g.userData = { rod, handG, burst, burstMat };
  return g;
}

export function animateSeekerFirstPersonArm(armG, elapsed, isMoving, attackProg = 0) {
  const u = armG.userData;
  if (!u) return;
  const { ext, impact } = computePunchExtend(attackProg);
  const swayX = Math.sin(elapsed * (isMoving ? 9 : 2.2)) * (isMoving ? 0.028 : 0.008);
  const swayY = Math.abs(Math.cos(elapsed * (isMoving ? 9 : 2.2))) * (isMoving ? 0.022 : 0.006);

  // 기본 위치: 화면 우하단(0.36, -0.28, -0.52) -> 공격 시 중앙 앞으로 -2.75m까지 미친듯이 쭉 뻗음!
  const aimPull = Math.max(0, Math.min(1, ext / 1.4));
  const hx = 0.36 - aimPull * 0.26 + swayX;
  const hy = -0.28 + aimPull * 0.18 - swayY;
  const hz = -0.52 - ext * 1.05;

  u.handG.position.set(hx, hy, hz);
  u.handG.rotation.set(0, aimPull * 0.18, -0.18 + aimPull * 0.42);

  // 피스톤 막대가 우하단 어깨(0.42, -0.38, 0.10)에서 주먹까지 실시간으로 길게 연결!
  const startV = new THREE.Vector3(0.42, -0.38, 0.10);
  const endV = u.handG.position;
  const len = startV.distanceTo(endV);
  u.rod.position.copy(startV).lerp(endV, 0.5);
  u.rod.scale.set(1, len, 1);
  u.rod.lookAt(endV);
  u.rod.rotateX(Math.PI / 2);

  u.burstMat.opacity = impact * 0.95;
  u.burst.scale.setScalar(0.9 + (1 - impact) * 2.5);
}

// =========================================================================
// 3. 랜덤 셔플 미끼 소품 3D 모델 (horror-props-chaos.js용)
// =========================================================================
export function createPropModel(propId) {
  const g = new THREE.Group();
  const add = (geom, mat, x, y, z, p = g) => {
    const m = new THREE.Mesh(geom, mat); m.position.set(x, y, z); p.add(m); return m;
  };
  const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.34, metalness: 0.25 });
  const blkMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.42, metalness: 0.35 });
  const whtMat = new THREE.MeshStandardMaterial({ color: 0xe7e2da, roughness: 0.45, metalness: 0.08 });
  const orgMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.56 });
  const boxMat = new THREE.MeshStandardMaterial({ color: 0xa67c52, roughness: 0.86 });
  const ambMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.35, roughness: 0.4 });
  const chrMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.86 });
  const nvyMat = new THREE.MeshStandardMaterial({ color: 0x1e2948, roughness: 0.78 });
  const watMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.14, metalness: 0.1, transparent: true, opacity: 0.78 });

  if (propId === "extinguisher") {
    add(new THREE.CylinderGeometry(0.082, 0.082, 0.42, 16), redMat, 0, 0.21, 0);
    add(new THREE.SphereGeometry(0.082, 14, 10), redMat, 0, 0.42, 0);
    add(new THREE.CylinderGeometry(0.022, 0.026, 0.09, 10), blkMat, 0, 0.51, 0);
    add(new THREE.BoxGeometry(0.11, 0.022, 0.024), blkMat, 0.05, 0.54, 0);
  } else if (propId === "orange_crate") {
    add(new THREE.BoxGeometry(0.46, 0.28, 0.34), orgMat, 0, 0.14, 0);
    add(new THREE.BoxGeometry(0.42, 0.06, 0.30), blkMat, 0, 0.27, 0);
  } else if (propId === "barstool") {
    add(new THREE.CylinderGeometry(0.20, 0.20, 0.05, 16), whtMat, 0, 0.72, 0);
    add(new THREE.CylinderGeometry(0.024, 0.024, 0.70, 12), chrMat, 0, 0.35, 0);
    add(new THREE.CylinderGeometry(0.18, 0.19, 0.025, 16), chrMat, 0, 0.014, 0);
  } else if (propId === "trash_bin") {
    add(new THREE.CylinderGeometry(0.15, 0.12, 0.34, 16), blkMat, 0, 0.17, 0);
  } else if (propId === "suitcase") {
    add(new THREE.BoxGeometry(0.44, 0.62, 0.26), blkMat, 0, 0.35, 0);
    [-0.07, 0.07].forEach((x) => add(new THREE.CylinderGeometry(0.010, 0.010, 0.24, 8), chrMat, x, 0.76, -0.06));
  } else if (propId === "amber_lamp") {
    add(new THREE.CylinderGeometry(0.08, 0.10, 0.04, 14), blkMat, 0, 0.02, 0);
    add(new THREE.BoxGeometry(0.19, 0.42, 0.19), ambMat, 0, 0.36, 0);
  } else if (propId === "water_pack") {
    for (let ix = -1; ix <= 1; ix++) {
      for (let iz = -0.5; iz <= 0.5; iz += 1) {
        add(new THREE.CylinderGeometry(0.032, 0.032, 0.20, 10), watMat, ix * 0.072, 0.10, iz * 0.075);
      }
    }
  } else if (propId === "vr_rig") {
    add(new THREE.BoxGeometry(0.19, 0.10, 0.11), whtMat, 0, 0.06, 0);
    add(new THREE.BoxGeometry(0.17, 0.08, 0.02), blkMat, 0, 0.06, 0.055);
  } else if (propId === "cardboard") {
    add(new THREE.BoxGeometry(0.44, 0.34, 0.36), boxMat, 0, 0.17, 0);
  } else {
    add(new THREE.BoxGeometry(0.54, 0.10, 0.52), nvyMat, 0, 0.44, 0);
    add(new THREE.BoxGeometry(0.54, 0.44, 0.10), nvyMat, 0, 0.68, -0.22);
    [[-0.22, -0.20], [0.22, -0.20], [-0.22, 0.20], [0.22, 0.20]].forEach(([lx, lz]) => {
      add(new THREE.CylinderGeometry(0.02, 0.016, 0.42, 8), blkMat, lx, 0.21, lz);
    });
  }

  const box = new THREE.Box3().setFromObject(g);
  const sz = new THREE.Vector3(), ctr = new THREE.Vector3();
  box.getSize(sz); box.getCenter(ctr);
  const scanWire = new THREE.Mesh(
    new THREE.BoxGeometry(sz.x + 0.08, sz.y + 0.08, sz.z + 0.08),
    new THREE.MeshBasicMaterial({ color: 0xff2233, wireframe: true, transparent: true, opacity: 0.92 })
  );
  scanWire.position.copy(ctr);
  scanWire.visible = false;
  g.add(scanWire);
  g.userData.scanWire = scanWire;
  return g;
}
