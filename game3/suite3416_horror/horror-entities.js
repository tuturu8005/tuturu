import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

// ★ 메챠카멜레온 변신 소품 10종 (3416호·34층 복도 실존 오브젝트 기반 — 작을수록 빠르지만 HP 적음!) ★
export const PROP_CATALOG = [
  { id: "extinguisher", name: "소화기",      emoji: "🧯", hp: 65,  speed: 1.12, eyeH: 0.52, camDist: 1.45, radius: 0.14 },
  { id: "orange_crate", name: "주황 바구니", emoji: "🧺", hp: 90,  speed: 1.00, eyeH: 0.48, camDist: 1.60, radius: 0.24 },
  { id: "barstool",     name: "흰색 바스툴", emoji: "🪑", hp: 100, speed: 0.96, eyeH: 0.84, camDist: 1.85, radius: 0.24 },
  { id: "trash_bin",    name: "검정 휴지통", emoji: "🗑️", hp: 70,  speed: 1.10, eyeH: 0.44, camDist: 1.45, radius: 0.16 },
  { id: "suitcase",     name: "블랙 캐리어", emoji: "🧳", hp: 120, speed: 0.90, eyeH: 0.72, camDist: 1.80, radius: 0.26 },
  { id: "amber_lamp",   name: "홀 앰버램프", emoji: "🪔", hp: 75,  speed: 1.08, eyeH: 0.56, camDist: 1.50, radius: 0.16 },
  { id: "water_pack",   name: "생수 6병팩",  emoji: "💧", hp: 50,  speed: 1.20, eyeH: 0.36, camDist: 1.35, radius: 0.14 },
  { id: "vr_rig",       name: "VR 헤드셋",   emoji: "🥽", hp: 45,  speed: 1.22, eyeH: 0.34, camDist: 1.30, radius: 0.12 },
  { id: "cardboard",    name: "택배 박스",   emoji: "📦", hp: 95,  speed: 0.98, eyeH: 0.46, camDist: 1.55, radius: 0.22 },
  { id: "velvet_chair", name: "벨벳 의자",   emoji: "🛋️", hp: 130, speed: 0.88, eyeH: 0.86, camDist: 1.95, radius: 0.28 }
];

export function getPropInfo(propId) {
  return PROP_CATALOG.find((p) => p.id === propId) || PROP_CATALOG[0];
}

// =========================================================================
// 1. ★ 개무서운 공포 개조 RB-Y1 술래 3D 모델 (피 얼룩 · 꺾인 목 · 3중 적색 광학눈 · 갈퀴 클로 · 아크 스파크!) ★
// =========================================================================
function makeBloodMetalTex() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#19181b";
  ctx.fillRect(0, 0, 256, 256);
  // 긁힌 금속·녹 흔적
  for (let i = 0; i < 60; i++) {
    ctx.strokeStyle = i % 3 === 0 ? "rgba(92,22,18,0.45)" : "rgba(120,115,112,0.16)";
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    const x = (i * 47) % 256, y = (i * 73) % 256;
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 2 ? 1 : -1) * 32), y + 40);
    ctx.stroke();
  }
  // 핏자국 스플래터 & 흘러내린 핏줄기
  const stains = [[64, 52, 26], [176, 94, 32], [118, 178, 28], [204, 210, 22], [44, 195, 19]];
  stains.forEach(([sx, sy, sr]) => {
    const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, sr);
    g.addColorStop(0, "rgba(140, 8, 12, 0.92)");
    g.addColorStop(0.65, "rgba(85, 6, 10, 0.65)");
    g.addColorStop(1, "rgba(40, 4, 6, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
    // 아래로 흐른 핏줄기
    ctx.fillStyle = "rgba(110, 6, 10, 0.78)";
    ctx.fillRect(sx - 2, sy, 4, sr * 1.9);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const sharedBloodTex = makeBloodMetalTex();

export function createHorrorRby1Model(scale = 1.0) {
  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const charredMat = new THREE.MeshStandardMaterial({
    map: sharedBloodTex, roughness: 0.42, metalness: 0.76, emissive: 0x1a0304, emissiveIntensity: 0.35
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x161418, roughness: 0.36, metalness: 0.84
  });
  const rustJointMat = new THREE.MeshStandardMaterial({
    color: 0x3b1a16, roughness: 0.58, metalness: 0.62
  });
  const bloodClawMat = new THREE.MeshStandardMaterial({
    color: 0x7f0b0f, emissive: 0x5c0406, emissiveIntensity: 0.55, roughness: 0.26, metalness: 0.70
  });
  const eyeRedMat = new THREE.MeshBasicMaterial({ color: 0xff1122 });
  const arcCyanMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });

  const add = (geom, mat, x, y, z, p = root) => {
    const m = new THREE.Mesh(geom, mat);
    m.position.set(x, y, z);
    p.add(m);
    return m;
  };

  // 1) 오염된 이동식 바퀴 베이스 (실제 RB-Y1 실루엣!)
  add(new THREE.BoxGeometry(0.60, 0.14, 0.64), charredMat, 0, 0.12, 0);
  add(new THREE.BoxGeometry(0.64, 0.04, 0.68), darkIronMat, 0, 0.05, 0);
  [-0.27, 0.27].forEach((wx) => {
    [-0.22, 0.22].forEach((wz) => {
      const wh = add(new THREE.CylinderGeometry(0.06, 0.06, 0.045, 14), darkIronMat, wx, 0.06, wz);
      wh.rotation.z = Math.PI / 2;
    });
  });
  // 베이스 앞쪽 붉은 경고 LED 슬릿
  add(new THREE.BoxGeometry(0.38, 0.028, 0.02), eyeRedMat, 0, 0.15, 0.325);

  // 2) 기괴하게 앞으로 구부러진 단일 척추 페데스탈 (역관절 느낌!)
  const spineG = new THREE.Group();
  spineG.position.set(0, 0.20, -0.04);
  root.add(spineG);
  const shin = add(new THREE.BoxGeometry(0.18, 0.56, 0.20), darkIronMat, 0, 0.26, 0.04, spineG);
  shin.rotation.x = 0.24;
  add(new THREE.CylinderGeometry(0.09, 0.09, 0.24, 14), rustJointMat, 0, 0.54, 0.10, spineG).rotation.z = Math.PI / 2;
  const thigh = add(new THREE.BoxGeometry(0.20, 0.44, 0.22), charredMat, 0, 0.72, 0.02, spineG);
  thigh.rotation.x = -0.20;

  // 3) 피 튀긴 상체 흉부 + 깨진 적색 코어 패널
  const torsoG = new THREE.Group();
  torsoG.position.set(0, 0.94, 0.02);
  spineG.add(torsoG);
  add(new THREE.BoxGeometry(0.46, 0.50, 0.28), charredMat, 0, 0.24, 0, torsoG);
  add(new THREE.BoxGeometry(0.52, 0.12, 0.24), darkIronMat, 0, 0.46, 0, torsoG);
  // 흉부 깨진 적색 경고 코어 + 갈비뼈 철제 바
  add(new THREE.BoxGeometry(0.22, 0.16, 0.02), eyeRedMat, 0, 0.26, 0.142, torsoG);
  [-0.06, 0, 0.06].forEach((bx) => {
    add(new THREE.BoxGeometry(0.022, 0.22, 0.03), darkIronMat, bx, 0.26, 0.152, torsoG);
  });

  // 4) 기괴하게 꺾인 머리 + 3중 적색 광학 센서 눈 + 전방 붉은 섬광 포인트라이트!
  const headG = new THREE.Group();
  headG.position.set(0, 0.56, 0.04);
  torsoG.add(headG);
  add(new THREE.CylinderGeometry(0.055, 0.07, 0.12, 12), rustJointMat, 0, 0.04, 0, headG);
  const skull = add(new THREE.BoxGeometry(0.26, 0.22, 0.26), charredMat, 0, 0.19, 0.02, headG);
  // 깨진 검은 바이저 + 기괴한 비대칭 붉은 눈 3개!
  add(new THREE.BoxGeometry(0.24, 0.10, 0.02), darkIronMat, 0, 0.20, 0.148, headG);
  const eyeL = add(new THREE.SphereGeometry(0.026, 12, 10), eyeRedMat, -0.065, 0.21, 0.158, headG);
  const eyeR = add(new THREE.SphereGeometry(0.034, 12, 10), eyeRedMat,  0.058, 0.19, 0.158, headG);
  const eyeC = add(new THREE.SphereGeometry(0.016, 10, 8),  eyeRedMat,  0.005, 0.24, 0.158, headG);
  // 턱쪽 찢어진 기계 톱니 입
  for (let t = -3; t <= 3; t++) {
    add(new THREE.BoxGeometry(0.014, 0.034, 0.02), bloodClawMat, t * 0.028, 0.11, 0.152, headG);
  }
  // 공포 RB-Y1 자체 붉은 공포 오라 라이트 (어둠 속에서 빨간 불빛이 복도를 훑고 다가오는 공포 연출!)
  const killerGlow = new THREE.PointLight(0xff1424, 2.2, 8.5, 1.5);
  killerGlow.position.set(0, 0.20, 0.42);
  headG.add(killerGlow);

  // 5) 길고 날카로운 7축 쌍팔 + 피 묻은 3발 기계 갈퀴 클로!
  function buildKillerArm(side) {
    const armG = new THREE.Group();
    armG.position.set(side * 0.30, 0.44, 0.02);
    torsoG.add(armG);
    add(new THREE.SphereGeometry(0.075, 12, 10), rustJointMat, 0, 0, 0, armG);
    const upper = add(new THREE.BoxGeometry(0.11, 0.42, 0.11), charredMat, side * 0.04, -0.20, 0.06, armG);
    upper.rotation.x = -0.35;
    upper.rotation.z = side * 0.14;
    const foreG = new THREE.Group();
    foreG.position.set(side * 0.08, -0.38, 0.16);
    armG.add(foreG);
    add(new THREE.SphereGeometry(0.06, 10, 8), rustJointMat, 0, 0, 0, foreG);
    const fore = add(new THREE.BoxGeometry(0.09, 0.44, 0.09), darkIronMat, 0, -0.18, 0.16, foreG);
    fore.rotation.x = -0.82;
    // 날카로운 3발 핏빛 클로!
    [-0.042, 0, 0.042].forEach((cx, ci) => {
      const claw = add(new THREE.ConeGeometry(0.016, 0.22, 6), bloodClawMat, cx, -0.34, 0.36 + (ci === 1 ? 0.04 : 0), foreG);
      claw.rotation.x = Math.PI * 0.62;
    });
    return { armG, foreG };
  }
  const leftArm = buildKillerArm(-1);
  const rightArm = buildKillerArm(1);

  // 6) 지직거리는 전기 아크 스파크(간헐 점멸!)
  const sparkA = add(new THREE.BoxGeometry(0.014, 0.24, 0.014), arcCyanMat, -0.22, 0.42, 0.12, torsoG);
  const sparkB = add(new THREE.BoxGeometry(0.22, 0.014, 0.014), arcCyanMat,  0.18, 0.12, 0.16, torsoG);
  sparkA.rotation.z = 0.65;
  sparkB.rotation.z = -0.45;

  root.userData.parts = { spineG, torsoG, headG, leftArm, rightArm, killerGlow, sparkA, sparkB, eyes: [eyeL, eyeR, eyeC] };
  root.userData.lungeT = 0;

  return root;
}

export function animateHorrorRby1(model, elapsed, movingSpeed = 0, isAttacking = false) {
  const p = model.userData.parts;
  if (!p) return;

  // 불규칙하고 소름 돋는 서보 글리치 목 꺾임!
  const glitch = Math.sin(elapsed * 19.3) * Math.sin(elapsed * 7.1) > 0.76 ? (Math.sin(elapsed * 73.0) * 0.42) : 0;
  p.headG.rotation.z = 0.28 * Math.sin(elapsed * 1.4) + glitch;
  p.headG.rotation.y = Math.sin(elapsed * 2.2) * 0.24 + glitch * 0.6;

  // 이동 시 음산한 좌우 뒤뚱거림 + 팔 휘두름
  const stride = Math.min(1.5, movingSpeed * 0.45);
  p.torsoG.rotation.z = Math.sin(elapsed * 7.5) * 0.06 * stride;
  p.torsoG.position.y = 0.94 + Math.abs(Math.sin(elapsed * 7.5)) * 0.035 * stride;

  // 공격 돌진 시 양팔 클로 치켜들고 내리찍기!
  const atk = isAttacking ? 1.0 : 0.0;
  p.leftArm.armG.rotation.x = -0.35 + Math.sin(elapsed * 7.5) * 0.35 * stride - atk * 1.05;
  p.rightArm.armG.rotation.x = -0.35 - Math.sin(elapsed * 7.5) * 0.35 * stride - atk * 1.05;
  p.leftArm.foreG.rotation.x = -0.15 + Math.sin(elapsed * 11.0) * 0.12 - atk * 0.45;
  p.rightArm.foreG.rotation.x = -0.15 - Math.sin(elapsed * 11.0) * 0.12 - atk * 0.45;

  // 스파크 & 붉은 오라 불규칙 깜빡임
  const flicker = Math.sin(elapsed * 29.0) * Math.cos(elapsed * 13.7);
  p.sparkA.visible = flicker > 0.72;
  p.sparkB.visible = flicker < -0.74;
  p.killerGlow.intensity = isAttacking ? 3.8 : (flicker > 0.8 ? 3.1 : 1.9 + Math.sin(elapsed * 5.0) * 0.35);
}

// =========================================================================
// 2. ★ 메챠카멜레온 변신 소품 3D 모델 팩토리 (10종 전부 3416호 실존 소품 실루엣!) ★
// =========================================================================
export function createPropModel(propId) {
  const g = new THREE.Group();
  const add = (geom, mat, x, y, z, p = g) => {
    const m = new THREE.Mesh(geom, mat);
    m.position.set(x, y, z);
    p.add(m);
    return m;
  };

  const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.34, metalness: 0.25 });
  const blkMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.42, metalness: 0.35 });
  const whtMat = new THREE.MeshStandardMaterial({ color: 0xe7e2da, roughness: 0.45, metalness: 0.08 });
  const orgMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.56 });
  const boxMat = new THREE.MeshStandardMaterial({ color: 0xa67c52, roughness: 0.86 });
  const ambMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.55, roughness: 0.4 });
  const chrMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.86 });
  const nvyMat = new THREE.MeshStandardMaterial({ color: 0x1e2948, roughness: 0.78 });
  const watMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.14, metalness: 0.1, transparent: true, opacity: 0.78 });

  if (propId === "extinguisher") {
    add(new THREE.CylinderGeometry(0.082, 0.082, 0.42, 16), redMat, 0, 0.21, 0);
    add(new THREE.SphereGeometry(0.082, 14, 10), redMat, 0, 0.42, 0);
    add(new THREE.CylinderGeometry(0.022, 0.026, 0.09, 10), blkMat, 0, 0.51, 0);
    add(new THREE.BoxGeometry(0.11, 0.022, 0.024), blkMat, 0.05, 0.54, 0);
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 8), blkMat, -0.09, 0.36, 0);
  } else if (propId === "orange_crate") {
    add(new THREE.BoxGeometry(0.46, 0.28, 0.34), orgMat, 0, 0.14, 0);
    add(new THREE.BoxGeometry(0.42, 0.06, 0.30), blkMat, 0, 0.27, 0);
    add(new THREE.BoxGeometry(0.48, 0.035, 0.36), orgMat, 0, 0.29, 0);
  } else if (propId === "barstool") {
    add(new THREE.CylinderGeometry(0.20, 0.20, 0.05, 18), whtMat, 0, 0.72, 0);
    add(new THREE.CylinderGeometry(0.024, 0.024, 0.70, 12), chrMat, 0, 0.35, 0);
    add(new THREE.CylinderGeometry(0.18, 0.19, 0.025, 18), chrMat, 0, 0.014, 0);
    add(new THREE.TorusGeometry(0.12, 0.012, 8, 18), chrMat, 0, 0.26, 0).rotation.x = Math.PI / 2;
  } else if (propId === "trash_bin") {
    add(new THREE.CylinderGeometry(0.15, 0.12, 0.34, 18), blkMat, 0, 0.17, 0);
    add(new THREE.TorusGeometry(0.15, 0.012, 8, 18), chrMat, 0, 0.34, 0).rotation.x = Math.PI / 2;
  } else if (propId === "suitcase") {
    add(new THREE.BoxGeometry(0.44, 0.62, 0.26), blkMat, 0, 0.35, 0);
    [-0.14, 0.14].forEach((x) => add(new THREE.BoxGeometry(0.02, 0.56, 0.27), chrMat, x, 0.35, 0));
    [-0.07, 0.07].forEach((x) => add(new THREE.CylinderGeometry(0.010, 0.010, 0.24, 8), chrMat, x, 0.76, -0.06));
    add(new THREE.BoxGeometry(0.16, 0.026, 0.03), blkMat, 0, 0.88, -0.06);
  } else if (propId === "amber_lamp") {
    add(new THREE.CylinderGeometry(0.08, 0.10, 0.04, 14), blkMat, 0, 0.02, 0);
    add(new THREE.CylinderGeometry(0.024, 0.032, 0.16, 12), chrMat, 0, 0.11, 0);
    add(new THREE.BoxGeometry(0.19, 0.42, 0.19), ambMat, 0, 0.40, 0);
  } else if (propId === "water_pack") {
    for (let ix = -1; ix <= 1; ix++) {
      for (let iz = -0.5; iz <= 0.5; iz += 1) {
        add(new THREE.CylinderGeometry(0.032, 0.032, 0.20, 10), watMat, ix * 0.072, 0.10, iz * 0.075);
        add(new THREE.CylinderGeometry(0.014, 0.014, 0.024, 8), whtMat, ix * 0.072, 0.21, iz * 0.075);
      }
    }
  } else if (propId === "vr_rig") {
    add(new THREE.BoxGeometry(0.19, 0.10, 0.11), whtMat, 0, 0.06, 0);
    add(new THREE.BoxGeometry(0.17, 0.08, 0.02), blkMat, 0, 0.06, 0.055);
    add(new THREE.TorusGeometry(0.095, 0.014, 8, 16), blkMat, 0, 0.06, -0.06).rotation.x = Math.PI / 2;
  } else if (propId === "cardboard") {
    add(new THREE.BoxGeometry(0.44, 0.34, 0.36), boxMat, 0, 0.17, 0);
    add(new THREE.BoxGeometry(0.445, 0.03, 0.05), whtMat, 0, 0.33, 0);
  } else {
    // velvet_chair
    add(new THREE.BoxGeometry(0.54, 0.10, 0.52), nvyMat, 0, 0.44, 0);
    add(new THREE.BoxGeometry(0.54, 0.44, 0.10), nvyMat, 0, 0.68, -0.22);
    [[-0.22, -0.20], [0.22, -0.20], [-0.22, 0.20], [0.22, 0.20]].forEach(([lx, lz]) => {
      add(new THREE.CylinderGeometry(0.02, 0.016, 0.42, 8), blkMat, lx, 0.21, lz);
    });
  }

  // 스캔 발각 시 붉은 글리치 와이어프레임 윤곽 오버레이!
  const box = new THREE.Box3().setFromObject(g);
  const sz = new THREE.Vector3();
  const ctr = new THREE.Vector3();
  box.getSize(sz);
  box.getCenter(ctr);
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

// 3D 생존자 인간 아바타 (대기실 / 변신 전)
export function createSurvivorAvatar() {
  const g = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6c4a8, roughness: 0.65 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.8 });
  const add = (geom, mat, x, y, z) => {
    const m = new THREE.Mesh(geom, mat); m.position.set(x, y, z); g.add(m); return m;
  };
  add(new THREE.BoxGeometry(0.16, 0.72, 0.16), darkMat, -0.10, 0.36, 0);
  add(new THREE.BoxGeometry(0.16, 0.72, 0.16), darkMat,  0.10, 0.36, 0);
  add(new THREE.BoxGeometry(0.42, 0.58, 0.24), coatMat, 0, 1.00, 0);
  add(new THREE.SphereGeometry(0.13, 14, 12), skinMat, 0, 1.44, 0);
  return g;
}
