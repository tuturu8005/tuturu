import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { createSmoothRoundedBox } from "./furniture-core.js";

// ★ v7 공통: 유기적 주름이 잡힌 접힌 패딩/겉옷/천 메쉬 빌더 (소시지 CapsuleGeometry 전면 박멸!) ★
export function createDrapedClothMesh(width, depth, thickness, mat, seed = 1) {
  const segX = 16, segZ = 14;
  const geom = new THREE.BoxGeometry(width, thickness, depth, segX, 3, segZ);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = x / (width * 0.5);   // -1 .. 1
    const nz = z / (depth * 0.5);   // -1 .. 1
    const r2 = Math.min(1.0, nx * nx * 0.72 + nz * nz * 0.72);
    // 가장자리는 자연스럽게 납작하게 둥글어지고 중앙은 봉긋하게 솟는 푹신한 천 볼륨
    const dome = Math.pow(Math.max(0, 1.0 - r2), 0.58);
    // 유기적 비대칭 천 주름(다중 사인파)
    const fold =
      Math.sin(nx * 4.2 + nz * 1.8 + seed * 1.7) * 0.18 +
      Math.cos(nz * 5.1 - nx * 2.1 + seed * 3.1) * 0.14 +
      Math.sin((nx + nz) * 6.5 + seed) * 0.06;
    const edgeWaveX = Math.sin(nz * 3.2 + seed) * width * 0.045;
    const edgeWaveZ = Math.cos(nx * 2.8 + seed * 2.1) * depth * 0.045;
    // 상면은 볼륨+주름, 하면은 바닥에 밀착되도록 유지
    const isTop = y > 0;
    const newY = isTop
      ? (thickness * 0.12 + thickness * 0.92 * dome * (1.0 + fold))
      : (-thickness * 0.5 + (1.0 - dome) * thickness * 0.14);
    pos.setXYZ(i, x + edgeWaveX * Math.abs(nx), newY, z + edgeWaveZ * Math.abs(nz));
  }
  geom.computeVertexNormals();
  const m = new THREE.Mesh(geom, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// ★ v7 공통: 속이 뚫린 두루마리 휴지 LatheGeometry ★
export function createHollowTpRollGeom(radius = 0.054, height = 0.105) {
  const pts = [
    new THREE.Vector2(0.020, 0),
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(radius, height),
    new THREE.Vector2(0.020, height),
    new THREE.Vector2(0.020, 0.002)
  ];
  const g = new THREE.LatheGeometry(pts, 40);
  g.computeVertexNormals();
  return g;
}

// ★ v7 공통: 굴곡·목·어깨·라벨이 살아있는 PET 생수병 조립기 ★
export function createWaterBottleGroup() {
  const g = new THREE.Group();
  const petMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f4ff, roughness: 0.08, metalness: 0.02, clearcoat: 1.0, clearcoatRoughness: 0.06,
    transparent: true, opacity: 0.58, envMapIntensity: 1.25
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbe8fc, roughness: 0.05, transparent: true, opacity: 0.45
  });
  const labelMat = new THREE.MeshStandardMaterial({ color: 0x1d6fd6, roughness: 0.35, metalness: 0.04 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x1e56c5, roughness: 0.32 });

  const pts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.026, 0.0),
    new THREE.Vector2(0.030, 0.012),
    new THREE.Vector2(0.030, 0.058),
    new THREE.Vector2(0.027, 0.065), // 허리 굴곡
    new THREE.Vector2(0.030, 0.074),
    new THREE.Vector2(0.030, 0.132),
    new THREE.Vector2(0.024, 0.158), // 어깨 곡선
    new THREE.Vector2(0.014, 0.174), // 병목
    new THREE.Vector2(0.014, 0.190),
    new THREE.Vector2(0.001, 0.190)
  ];
  const bodyGeom = new THREE.LatheGeometry(pts, 36);
  bodyGeom.computeVertexNormals();
  g.add(new THREE.Mesh(bodyGeom, petMat));

  // 내부 물기둥
  const wFill = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.115, 32), waterMat);
  wFill.position.y = 0.064;
  g.add(wFill);
  // 파란 라벨 띠
  const lbl = new THREE.Mesh(new THREE.CylinderGeometry(0.0306, 0.0306, 0.046, 36, 1, true), labelMat);
  lbl.position.y = 0.098;
  g.add(lbl);
  // 파란 나사 뚜껑
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.020, 32), capMat);
  cap.position.y = 0.196;
  g.add(cap);
  return g;
}

export function buildPropsLayers(scene, tex, registerInteractable, colliders, callbacks) {
  const labGroup = new THREE.Group();
  labGroup.name = "PROPS_LAB";
  scene.add(labGroup);

  const clutterGroup = new THREE.Group();
  clutterGroup.name = "PROPS_CLUTTER";
  scene.add(clutterGroup);

  const matteBlackMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.46, metalness: 0.22, envMapIntensity: 0.45 });
  const anodizedSilverMat = new THREE.MeshStandardMaterial({ color: 0xd6dde6, roughness: 0.20, metalness: 0.88, envMapIntensity: 1.18 });
  const pearlWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf0f3f7, roughness: 0.22, metalness: 0.08, envMapIntensity: 0.72 });
  const carbonBlkMat = new THREE.MeshStandardMaterial({ color: 0x13161b, roughness: 0.40, metalness: 0.28, envMapIntensity: 0.52 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x2a303a, roughness: 0.36, metalness: 0.64, envMapIntensity: 0.78 });
  const whitePlasticMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.32, metalness: 0.04, envMapIntensity: 0.35 });
  const cardboardMat = new THREE.MeshStandardMaterial({ color: 0x9c764e, roughness: 0.88 });
  const crateMat = new THREE.MeshStandardMaterial({ map: tex.crateWoodMap, roughness: 0.84, envMapIntensity: 0.25 });
  const yellowWarnMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 });
  const redSafetyMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.34, metalness: 0.08 });
  const greenStripMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.42, roughness: 0.35 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf4, roughness: 0.14, metalness: 0.94, envMapIntensity: 1.25 });
  const rubberWheelMat = new THREE.MeshStandardMaterial({ color: 0x101215, roughness: 0.88, metalness: 0.04 });

  function addBox(w, h, d, mat, x, y, z, parent, cast = true, recv = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  function addSmoothShell(w, h, d, r, mat, x, y, z, parent, cast = true, recv = true) {
    const m = new THREE.Mesh(createSmoothRoundedBox(w, h, d, r, 2, 4), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  // =========================================================================
  // [LAB 1] ★ v13 실사 1:1 매트블랙 & 브러시드실버 리서치 에디션 RB-Y1 휴머노이드 ★
  //         (실사 1000014518 근접 팔 · 1000014526 측면 Z-척추 · 1000014539 전체 실루엣 완벽 재현 — 흰 뚱보 갑옷 전면 제거!)
  // =========================================================================
  const rby1 = new THREE.Group();
  rby1.position.set(3.26, 0, 4.62);
  rby1.rotation.y = -Math.PI * 0.68;
  labGroup.add(rby1);

  const rbyShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.10, 1.16),
    new THREE.MeshBasicMaterial({ map: tex.contactShadowMap, transparent: true, depthWrite: false, opacity: 0.82, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  );
  rbyShadow.rotation.x = -Math.PI / 2;
  rbyShadow.position.y = 0.005;
  rby1.add(rbyShadow);

  const machinedAluMat = new THREE.MeshStandardMaterial({ color: 0xcfd6df, roughness: 0.19, metalness: 0.90, envMapIntensity: 1.25 });
  const gunmetalMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.34, metalness: 0.72, envMapIntensity: 0.85 });
  const stealthBlkMat = new THREE.MeshStandardMaterial({ color: 0x12151a, roughness: 0.44, metalness: 0.24, envMapIntensity: 0.48 });
  const matteRubberMat = new THREE.MeshStandardMaterial({ color: 0x0d0f12, roughness: 0.86, metalness: 0.04 });

  // 1) 매트블랙 3단 챔퍼 모바일 베이스 (63×68cm — 오목 LiDAR 슬릿 · 40각 구동 바퀴 · 은색 허브 · 빨간 반사판 · E-Stop · 후면 파워)
  addSmoothShell(0.62, 0.135, 0.66, 0.024, stealthBlkMat, 0, 0.115, 0, rby1);
  addSmoothShell(0.57, 0.036, 0.61, 0.012, gunmetalMat, 0, 0.198, -0.005, rby1);
  addSmoothShell(0.64, 0.032, 0.68, 0.012, stealthBlkMat, 0, 0.055, 0, rby1);
  // 전면/측면 오목 LiDAR 광학 밴드
  addBox(0.32, 0.030, 0.014, new THREE.MeshStandardMaterial({ color: 0x040609, roughness: 0.06, metalness: 0.7 }), 0, 0.155, 0.326, rby1, false, false);
  // 4개 구동 휠 & 캐스터
  [[-0.255, 0.21], [0.255, 0.21], [-0.24, -0.23], [0.24, -0.23]].forEach(([wx, wz]) => {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.038, 40), matteRubberMat);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(wx, 0.054, wz);
    rby1.add(wh);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.042, 32), machinedAluMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(wx, 0.054, wz);
    rby1.add(hub);
  });
  const logoPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 0.076),
    new THREE.MeshStandardMaterial({ map: tex.rbyLogoMap, roughness: 0.30, metalness: 0.18 })
  );
  logoPlate.position.set(0, 0.105, 0.333);
  rby1.add(logoPlate);
  addSmoothShell(0.054, 0.058, 0.016, 0.005, redSafetyMat, -0.265, 0.105, 0.326, rby1, false, false);
  addSmoothShell(0.054, 0.058, 0.016, 0.005, redSafetyMat,  0.265, 0.105, 0.326, rby1, false, false);

  // 전면 좌측 E-Stop 비상정지 박스 & 후면 좌측 브러시드 알루미늄 파워 서플라이
  const estopBox = new THREE.Group();
  estopBox.position.set(-0.20, 0.255, 0.21);
  rby1.add(estopBox);
  addSmoothShell(0.125, 0.072, 0.105, 0.010, gunmetalMat, 0, 0, 0, estopBox);
  addBox(0.056, 0.010, 0.056, yellowWarnMat, -0.02, 0.040, 0, estopBox, false, false);
  const estopBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.024, 36), redSafetyMat);
  estopBtn.position.set(-0.02, 0.057, 0);
  estopBox.add(estopBtn);
  addSmoothShell(0.175, 0.115, 0.34, 0.014, machinedAluMat, -0.195, 0.275, -0.10, rby1);
  addSmoothShell(0.068, 0.026, 0.19, 0.006, whitePlasticMat, -0.195, 0.346, -0.08, rby1);

  // ★ 공통 브러시드실버 하모닉 액추에이터 드럼 빌더 (실사 1000014518: 은색 원통 + 검정 플랜지 링 + 중앙 건메탈 캡!) ★
  function addHarmonicDrum(parent, radius, length, axis = "x", pos = [0, 0, 0]) {
    const jg = new THREE.Group();
    jg.position.set(...pos);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 44), machinedAluMat);
    const ring1 = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.004, radius + 0.004, 0.012, 44), stealthBlkMat);
    const ring2 = ring1.clone();
    ring1.position.y = length * 0.42;
    ring2.position.y = -length * 0.42;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, length + 0.008, 36), gunmetalMat);
    if (axis === "x") jg.rotation.z = Math.PI / 2;
    else if (axis === "z") jg.rotation.x = Math.PI / 2;
    drum.castShadow = true;
    jg.add(drum, ring1, ring2, cap);
    parent.add(jg);
    return jg;
  }

  // 2) ★ 실사 1000014526 노출형 Z-키네마틱 단일 다리/척추 (발목 드럼 -> 전방 35° 경사 정강이 트윈 스트럿 -> 대형 은색 무릎 드럼 -> 역각 허벅지 스트럿 -> 허리 드럼!) ★
  const ankleMount = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.06, 44), gunmetalMat);
  ankleMount.position.set(0, 0.245, -0.08);
  rby1.add(ankleMount);
  addHarmonicDrum(rby1, 0.072, 0.22, "x", [0, 0.295, -0.08]);

  // 하부 정강이(Shin) — 앞쪽으로 34° 숙인 트윈 알루미늄/블랙 스트럿!
  const shinG = new THREE.Group();
  shinG.position.set(0, 0.295, -0.08);
  shinG.rotation.x = 0.56;
  rby1.add(shinG);
  addSmoothShell(0.125, 0.36, 0.11, 0.018, stealthBlkMat, 0, 0.18, 0, shinG);
  addSmoothShell(0.026, 0.34, 0.085, 0.008, machinedAluMat, -0.074, 0.18, 0, shinG);
  addSmoothShell(0.026, 0.34, 0.085, 0.008, machinedAluMat,  0.074, 0.18, 0, shinG);

  // 무릎(Knee) 대형 브러시드실버 하모닉 드럼!
  const kneeG = new THREE.Group();
  kneeG.position.set(0, 0.365, 0);
  kneeG.rotation.x = -0.82; // 뒤로 꺾여 올라가는 RB-Y1 시그니처 Z-자세!
  shinG.add(kneeG);
  addHarmonicDrum(kneeG, 0.086, 0.24, "x", [0, 0, 0]);

  // 상부 허벅지(Thigh) 트윈 스트럿 + 중앙 케이블 덕트
  addSmoothShell(0.145, 0.32, 0.12, 0.018, stealthBlkMat, 0, 0.165, 0, kneeG);
  addSmoothShell(0.026, 0.30, 0.095, 0.008, gunmetalMat, -0.082, 0.165, 0, kneeG);
  addSmoothShell(0.026, 0.30, 0.095, 0.008, gunmetalMat,  0.082, 0.165, 0, kneeG);

  // 허리(Waist) 대형 은색 하모닉 드럼 + 요(Yaw) 터렛
  const waistG = new THREE.Group();
  waistG.position.set(0, 0.33, 0);
  waistG.rotation.x = 0.36; // 상체는 살짝 앞으로 숙인 작업 자세!
  kneeG.add(waistG);
  addHarmonicDrum(waistG, 0.082, 0.25, "x", [0, 0, 0]);
  const waistYaw = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.084, 0.085, 44), machinedAluMat);
  waistYaw.position.set(0, 0.082, 0);
  waistG.add(waistYaw);

  // 3) ★ 컴팩트 매트블랙 T형 상체 섀시 (흰 갑옷 0% · 정밀 가공 실버 브래킷 · 상단 실사 포트 패널!) ★
  const chestG = new THREE.Group();
  chestG.position.set(0, 0.215, 0.02);
  waistG.add(chestG);

  // 슬림 매트블랙 흉부 메인 코어 + 좌/우 깎인 실버 숄더 브래킷
  addSmoothShell(0.32, 0.195, 0.21, 0.022, stealthBlkMat, 0, 0, 0, chestG);
  addSmoothShell(0.36, 0.125, 0.17, 0.016, gunmetalMat, 0, 0.025, 0, chestG);
  // 전면 CNC 가공 실버 중앙 리브 & 방열 핀 4줄
  addSmoothShell(0.16, 0.15, 0.024, 0.008, machinedAluMat, 0, -0.005, 0.105, chestG);
  for (let g = 0; g < 4; g++) {
    addBox(0.12, 0.009, 0.012, stealthBlkMat, 0, -0.05 + g * 0.032, 0.118, chestG, false, false);
  }
  // 상단 브러시드 알루미늄 데크 + 실사 RB-Y1 포트/버튼 패널 (LUDEC USB 허브 · 녹색 터미널 · 메탈 버튼 4개!)
  addSmoothShell(0.34, 0.024, 0.22, 0.008, machinedAluMat, 0, 0.108, -0.005, chestG);
  const panelPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.285, 0.014, 0.205),
    new THREE.MeshStandardMaterial({ map: tex.rby1PanelMap, roughness: 0.30, metalness: 0.24 })
  );
  panelPlate.position.set(0, 0.124, -0.008);
  chestG.add(panelPlate);
  addSmoothShell(0.050, 0.024, 0.095, 0.005, stealthBlkMat, -0.100, 0.138, -0.008, chestG);
  addBox(0.125, 0.014, 0.014, greenStripMat, 0.05, 0.138, -0.068, chestG, false, false);

  // 4) 슬림 2축 목 짐벌 & 컴팩트 매트블랙 ZED-M 스테레오 카메라 헤드 + 상단 초록 센서 바
  const headG = new THREE.Group();
  headG.position.set(0, 0.145, 0.075);
  chestG.add(headG);
  const neckPan = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.038, 0.062, 36), machinedAluMat);
  neckPan.position.y = 0.031;
  headG.add(neckPan);
  const neckTilt = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.072, 36), stealthBlkMat);
  neckTilt.rotation.z = Math.PI / 2;
  neckTilt.position.set(0, 0.076, 0.008);
  headG.add(neckTilt);

  // 매트블랙 ZED-M 헤드 하우징 (실버 측면 캡!)
  addSmoothShell(0.148, 0.062, 0.088, 0.016, stealthBlkMat, 0, 0.122, 0.022, headG);
  addSmoothShell(0.158, 0.044, 0.064, 0.012, gunmetalMat, 0, 0.122, 0.022, headG);
  addSmoothShell(0.164, 0.018, 0.028, 0.006, stealthBlkMat, 0, 0.164, 0.034, headG);
  addBox(0.156, 0.009, 0.030, greenStripMat, 0, 0.176, 0.034, headG, false, false);

  const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x05080d, roughness: 0.04, metalness: 0.92, clearcoat: 1.0, envMapIntensity: 1.5 });
  const rbyStatusLedMat = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x2dd4bf, emissiveIntensity: 1.6 });
  [-0.040, 0.040].forEach((lx) => {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.014, 32), machinedAluMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(lx, 0.122, 0.068);
    headG.add(bezel);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.016, 32), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(lx, 0.122, 0.070);
    headG.add(lens);
  });
  addBox(0.034, 0.007, 0.010, rbyStatusLedMat, 0, 0.144, 0.066, headG, false, false);

  // 5) ★ 실사 1000014518 좌하단 근접샷 1:1 재현: 교차 매트블랙 & 브러시드실버 7-DOF 산업용 양팔 + 오프셋 브래킷 + 노출 배선 + 5지 핸드! ★
  function buildIndustrialArm(side) {
    // J1 어깨 롤 (가슴 측면에 붙은 검정 하우징 + 은색 드럼)
    const shRoot = new THREE.Group();
    shRoot.position.set(side * 0.205, 0.032, 0.005);
    chestG.add(shRoot);
    addHarmonicDrum(shRoot, 0.056, 0.095, "x", [side * 0.02, 0, 0]);

    // J2 어깨 피치 (실버 원통 + 매트블랙 상완 하우징)
    const shPitchG = new THREE.Group();
    shPitchG.position.set(side * 0.078, -0.012, 0.012);
    shPitchG.rotation.set(-0.46, side * 0.14, side * 0.22);
    shRoot.add(shPitchG);
    addHarmonicDrum(shPitchG, 0.052, 0.090, "z", [0, 0, 0]);

    // 상완 링크: 매트블랙 몰드 하우징 + 브러시드실버 J3 롤 원통 (사진 1000014518 흑→은 리듬!)
    const upBlk = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.16, 40), stealthBlkMat);
    upBlk.position.set(0, -0.105, 0);
    upBlk.castShadow = true;
    shPitchG.add(upBlk);
    addSmoothShell(0.088, 0.11, 0.094, 0.018, stealthBlkMat, 0, -0.095, 0, shPitchG);
    addHarmonicDrum(shPitchG, 0.047, 0.082, "y", [0, -0.225, 0]);

    // J4 팔꿈치: 브러시드실버 오프셋 L-브래킷 + 은색 하모닉 드럼 + 검정 고무 링 (사진 1000014518 그대로!)
    const elbowG = new THREE.Group();
    elbowG.position.set(0, -0.30, 0);
    elbowG.rotation.set(-1.16, 0, -side * 0.16);
    shPitchG.add(elbowG);
    addHarmonicDrum(elbowG, 0.048, 0.098, "x", [0, 0, 0]);
    // 사진 1000014518 팔꿈치 옆 은색 CNC 오프셋 브래킷!
    addSmoothShell(0.022, 0.095, 0.062, 0.008, machinedAluMat, side * 0.058, -0.035, 0.012, elbowG);
    addBox(0.022, 0.022, 0.006, yellowWarnMat, side * 0.070, -0.010, 0.022, elbowG, false, false);

    // 전완(Forearm): 사진 1000014518 핵심 디테일 — 브러시드실버 테이퍼 원통 + 중간 블랙 링!
    const foreAlu = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.044, 0.18, 40), machinedAluMat);
    foreAlu.position.set(0, -0.125, 0);
    foreAlu.castShadow = true;
    elbowG.add(foreAlu);
    const foreRing = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.040, 0.018, 40), stealthBlkMat);
    foreRing.position.set(0, -0.155, 0);
    elbowG.add(foreRing);
    addHarmonicDrum(elbowG, 0.038, 0.046, "y", [0, -0.235, 0]);

    // J6+J7 손목(Wrist): 매트블랙 서보 블록 + 은색 클램프 링 + 손목 카메라 (사진 1000014518!)
    const wristG = new THREE.Group();
    wristG.position.set(0, -0.285, 0);
    wristG.rotation.set(0.26, side * 0.16, 0);
    elbowG.add(wristG);
    addHarmonicDrum(wristG, 0.034, 0.068, "x", [0, 0, 0]);
    addSmoothShell(0.060, 0.072, 0.068, 0.014, stealthBlkMat, 0, -0.048, 0, wristG);
    addSmoothShell(0.024, 0.020, 0.018, 0.005, machinedAluMat, 0, -0.028, 0.038, wristG, false, false);

    // 사진 1000014518 노출형 손목 곡선 배선 루프 2줄!
    const wristWire = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.024, 0.03, -0.025),
      new THREE.Vector3(side * 0.048, -0.015, -0.048),
      new THREE.Vector3(side * 0.038, -0.075, -0.030),
      new THREE.Vector3(side * 0.018, -0.095, -0.005)
    ]);
    wristG.add(new THREE.Mesh(new THREE.TubeGeometry(wristWire, 20, 0.006, 10, false), matteRubberMat));

    // 슬림 매트블랙 5지 관절형 덱스터러스 핸드 (사진 1000014518 그대로 자연스럽게 벌린 손가락 실루엣!)
    const handG = new THREE.Group();
    handG.position.set(0, -0.105, 0);
    wristG.add(handG);
    addSmoothShell(0.068, 0.076, 0.022, 0.009, stealthBlkMat, 0, -0.016, 0, handG);
    const knuckleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.066, 20), machinedAluMat);
    knuckleBar.rotation.z = Math.PI / 2;
    knuckleBar.position.set(0, -0.054, 0);
    handG.add(knuckleBar);
    for (let f = 0; f < 4; f++) {
      const fx = -0.025 + f * 0.0165;
      const spreadZ = (f - 1.5) * 0.06;
      const fLen = f === 1 || f === 2 ? 0.046 : 0.039;
      const fg = new THREE.Group();
      fg.position.set(fx, -0.055, 0);
      fg.rotation.z = spreadZ;
      handG.add(fg);
      const prox = addSmoothShell(0.0115, fLen, 0.012, 0.004, stealthBlkMat, 0, -fLen * 0.5, 0.004, fg);
      prox.rotation.x = 0.22;
      const dist = addSmoothShell(0.0095, fLen * 0.78, 0.010, 0.004, stealthBlkMat, 0, -fLen - 0.014, 0.015, fg);
      dist.rotation.x = 0.50;
    }
    // 대향 엄지 (사진 1000014518처럼 안쪽 아래로 살짝 벌려진 자연스러운 포즈!)
    const thumbG = new THREE.Group();
    thumbG.position.set(-side * 0.038, -0.028, 0.010);
    thumbG.rotation.set(0.30, 0, -side * 0.76);
    handG.add(thumbG);
    addSmoothShell(0.0125, 0.038, 0.0125, 0.004, stealthBlkMat, 0, -0.019, 0, thumbG);
    const thumbTip = addSmoothShell(0.0105, 0.032, 0.0105, 0.004, stealthBlkMat, 0, -0.048, 0.008, thumbG);
    thumbTip.rotation.x = 0.42;

    // 상완~팔꿈치~전완 외장 흑/적 배선 루프
    const blkLoop = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.04, 0.02, -0.03),
      new THREE.Vector3(side * 0.062, -0.14, -0.052),
      new THREE.Vector3(side * 0.058, -0.29, -0.042),
      new THREE.Vector3(side * 0.045, -0.34, 0.14),
      new THREE.Vector3(side * 0.032, -0.36, 0.26)
    ]);
    const redLoop = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.048, 0.01, -0.025),
      new THREE.Vector3(side * 0.070, -0.145, -0.045),
      new THREE.Vector3(side * 0.064, -0.295, -0.035),
      new THREE.Vector3(side * 0.052, -0.345, 0.14),
      new THREE.Vector3(side * 0.038, -0.365, 0.25)
    ]);
    shPitchG.add(new THREE.Mesh(new THREE.TubeGeometry(blkLoop, 26, 0.0068, 10, false), matteRubberMat));
    shPitchG.add(new THREE.Mesh(new THREE.TubeGeometry(redLoop, 26, 0.0038, 10, false), redSafetyMat));
  }
  buildIndustrialArm(-1);
  buildIndustrialArm(+1);

  const rbyHit = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.42, 0.86), new THREE.MeshBasicMaterial({ visible: false }));
  rbyHit.position.set(0, 0.71, 0.04);
  rby1.add(rbyHit);

  registerInteractable(rbyHit, {
    id: "rby1_panel",
    getPrompt: () => "RB-Y1 상단 버튼·포트 패널 근접 검사",
    onInteract: () => {
      if (callbacks && callbacks.openRby1Modal) callbacks.openRby1Modal();
      return { sfx: "beep" };
    }
  });
  colliders.push({ minX: 2.88, maxX: 3.66, minZ: 4.22, maxZ: 5.02 });

  // 블랙 데스크 ↔ RB-Y1 바닥 밀착 엄빌리컬 케이블
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.22, 0.68, 3.32),
    new THREE.Vector3(1.52, 0.014, 3.45),
    new THREE.Vector3(2.25, 0.012, 3.92),
    new THREE.Vector3(2.84, 0.014, 4.38),
    new THREE.Vector3(3.10, 0.30, 4.54)
  ]);
  labGroup.add(new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 36, 0.013, 14, false), matteBlackMat));

  // =========================================================================
  // [LAB 1.5] 7.5cm × 7.5cm AprilTag 2×3 A4 실측 시트 (0.210m × 0.297m)
  // =========================================================================
  const aprilMat = new THREE.MeshStandardMaterial({ map: tex.aprilTagSheetMap, roughness: 0.80, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const floorTag = new THREE.Mesh(new THREE.PlaneGeometry(0.210, 0.297), aprilMat);
  floorTag.rotation.x = -Math.PI / 2;
  floorTag.rotation.z = -Math.PI * 0.68;
  floorTag.position.set(2.68, 0.006, 4.98);
  floorTag.receiveShadow = true;
  labGroup.add(floorTag);

  registerInteractable(floorTag, {
    id: "apriltag_floor",
    getPrompt: () => "바닥 7.5cm AprilTag 캘리브레이션 시트 확인",
    onInteract: () => ({
      sfx: "click",
      toast: "📏 AprilTag 36h11 (태그 1칸 = 7.5×7.5cm · A4 21×29.7cm): 이 시트 기준으로 RB-Y1과 카펫 비율을 교정했습니다."
    })
  });

  const deskTag = new THREE.Mesh(new THREE.PlaneGeometry(0.210, 0.297), aprilMat);
  deskTag.rotation.x = -Math.PI / 2;
  deskTag.rotation.z = 0.08;
  deskTag.position.set(4.00, 0.935, 1.80);
  deskTag.receiveShadow = true;
  labGroup.add(deskTag);

  // =========================================================================
  // [LAB 2] 모니터 ①·② · 노트북 · VR · 흰/검 PC 본체
  // =========================================================================
  function buildMonitor(x, y, z, rotY, screenTex, parent = labGroup) {
    const mg = new THREE.Group();
    mg.position.set(x, y, z);
    mg.rotation.y = rotY;
    parent.add(mg);
    addSmoothShell(0.22, 0.014, 0.16, 0.005, matteBlackMat, 0, 0.007, 0, mg);
    addBox(0.032, 0.23, 0.024, matteBlackMat, 0, 0.125, -0.04, mg);
    addSmoothShell(0.60, 0.35, 0.024, 0.006, matteBlackMat, 0, 0.30, 0, mg);
    const scr = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.315),
      new THREE.MeshStandardMaterial({
        map: screenTex,
        emissiveMap: screenTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.62,
        roughness: 0.18
      })
    );
    scr.position.set(0, 0.30, 0.014);
    mg.add(scr);
    return mg;
  }

  const mon1 = buildMonitor(0.84, 0.765, 3.26, Math.PI * 0.50, tex.monitorUbuntuMap);
  registerInteractable(mon1, {
    id: "monitor_ubuntu",
    getPrompt: () => "우분투 ROS2 모니터 ① 로그 확인",
    onInteract: () => ({
      sfx: "beep",
      toast: "💻 [ROS2] /rby1/joint_states 500Hz · AprilTag 7.5cm 캘리브레이션 완료 · SW 홈캠 스트림 연결"
    })
  });

  buildMonitor(2.84, 0.93, 1.62, Math.PI, tex.monitorCodeMap);
  addBox(0.36, 0.004, 0.25, new THREE.MeshStandardMaterial({ color: 0x7b8c7c, roughness: 0.82 }), 2.40, 0.933, 1.52, labGroup, false, true);
  addSmoothShell(0.40, 0.015, 0.13, 0.004, matteBlackMat, 2.88, 0.938, 1.28, labGroup);
  addSmoothShell(0.056, 0.022, 0.098, 0.010, matteBlackMat, 2.58, 0.941, 1.28, labGroup);

  const lapG = new THREE.Group();
  lapG.position.set(3.62, 0.932, 1.44);
  lapG.rotation.y = 0.25;
  labGroup.add(lapG);
  addSmoothShell(0.33, 0.012, 0.22, 0.004, whitePlasticMat, 0, 0.006, 0, lapG);
  const lapLid = addSmoothShell(0.33, 0.21, 0.010, 0.004, whitePlasticMat, 0, 0.11, -0.105, lapG);
  lapLid.rotation.x = -0.22;

  const vrG = new THREE.Group();
  vrG.position.set(3.30, 0.980, 1.80);
  vrG.rotation.y = -0.4;
  labGroup.add(vrG);
  addSmoothShell(0.165, 0.090, 0.095, 0.022, pearlWhiteMat, 0, 0, 0, vrG);
  addSmoothShell(0.145, 0.072, 0.028, 0.010, matteBlackMat, 0, 0, -0.052, vrG);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.012, 16, 40, Math.PI), pearlWhiteMat);
  strap.rotation.x = Math.PI / 2;
  strap.position.set(0, 0, -0.068);
  vrG.add(strap);

  registerInteractable(vrG, {
    id: "vr_headset",
    getPrompt: () => "VR 헤드셋 조사 (본편 타임라인 리와인드 장비)",
    onInteract: () => ({
      sfx: "beep",
      toast: "🥽 VR 헤드셋: 본편 머더미스터리에서 RB-Y1 ZED-M 녹화본을 되감는 핵심 장비입니다!"
    })
  });

  // ★ v10 방재과 지시 실사 반영: 데스크탑 PC 2대 아래 바퀴 달린 카트 + 상단 얇은 철판 받침! ★
  const pcCartG = new THREE.Group();
  pcCartG.position.set(2.26, 0, 1.56);
  labGroup.add(pcCartG);
  const thinSteelMat = new THREE.MeshStandardMaterial({ color: 0xbec7d1, roughness: 0.26, metalness: 0.86, envMapIntensity: 1.15 });
  // 카트 하부 프레임(y=0.056..0.082) + 바퀴 4개(y=0..0.054) + 얇은 방염 철판(두께 6mm, y=0.085)!
  addSmoothShell(0.78, 0.026, 0.50, 0.006, darkMetalMat, 0, 0.068, 0, pcCartG);
  const steelPlate = addBox(0.82, 0.006, 0.54, thinSteelMat, 0, 0.084, 0, pcCartG, true, true);
  [[-0.33, -0.19], [0.33, -0.19], [-0.33, 0.19], [0.33, 0.19]].forEach(([wx, wz]) => {
    addBox(0.032, 0.024, 0.032, chromeMat, wx, 0.044, wz, pcCartG, false, false);
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.018, 28), rubberWheelMat);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(wx, 0.024, wz);
    pcCartG.add(wh);
  });
  registerInteractable(steelPlate, {
    id: "pc_fire_cart",
    getPrompt: () => "데스크탑 하단 바퀴 카트 & 얇은 철판 확인",
    onInteract: () => ({
      sfx: "click",
      toast: "🛡️ [방재과 안전 조치] 카펫 위 PC 과열 방지용으로 바퀴 카트 위에 얇은 철판을 깔고 본체 2대를 올렸습니다."
    })
  });
  // v15: PC 카트는 0.93m 흰 큰 책상 하부 안쪽(X=1.84..2.68)에 깔끔히 수납되어 통로 간섭 0%!

  // 철판(y=0.087) 위에 올라간 흰색 PC & 검정 PC 본체!
  const wPcG = new THREE.Group();
  wPcG.position.set(2.06, 0.087, 1.56);
  labGroup.add(wPcG);
  addSmoothShell(0.23, 0.46, 0.43, 0.010, pearlWhiteMat, 0, 0.23, 0, wPcG);
  const blueRgbMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 1.4, transparent: true, opacity: 0.78
  });
  addBox(0.012, 0.34, 0.30, blueRgbMat, 0.118, 0.24, 0, wPcG, false, false);
  addSmoothShell(0.22, 0.45, 0.44, 0.010, matteBlackMat, 2.46, 0.087 + 0.225, 1.56, labGroup);

  // =========================================================================
  // [LAB 3] 운송 크레이트 · 삼각대 3대 · SW 홈캠 · ★v7 LatheGeometry 크롬 소화기 2대(밸브+압력계+고무호스!)★
  // =========================================================================
  // ★ v10 원복 대형 로봇 운송 크레이트 (0.86 × 1.34 × 1.12m + 보강 목재 프레임 & 금속 코너 브래킷!) ★
  const crateG = new THREE.Group();
  crateG.position.set(0.42, 0, 2.18);
  labGroup.add(crateG);
  const cW = 0.76, cH = 1.32, cD = 1.04;
  const battenMat = new THREE.MeshStandardMaterial({ color: 0x8f6b47, roughness: 0.86 });
  addBox(cW, cH, cD, crateMat, 0, cH / 2, 0, crateG);
  // 하단 지게차 팔레트 스키드 3줄 + 외곽 보강 목재 프레임
  [-0.36, 0, 0.36].forEach((bx) => addBox(0.09, 0.06, cD + 0.02, battenMat, bx, 0.03, 0, crateG));
  [0.10, cH / 2, cH - 0.04].forEach((by) => {
    addBox(cW + 0.025, 0.055, cD + 0.025, battenMat, 0, by, 0, crateG, false, true);
  });
  [[-cW/2, -cD/2], [cW/2, -cD/2], [-cW/2, cD/2], [cW/2, cD/2]].forEach(([cx, cz]) => {
    addBox(0.055, cH + 0.01, 0.055, battenMat, cx, cH / 2, cz, crateG, false, true);
    addBox(0.066, 0.066, 0.066, darkMetalMat, cx, cH - 0.02, cz, crateG, false, false);
  });
  colliders.push({ minX: 0.02, maxX: 0.82, minZ: 1.64, maxZ: 2.72 });

  const UP_VEC = new THREE.Vector3(0, 1, 0);
  function buildTripod(x, z, h = 1.08) {
    const tg = new THREE.Group();
    tg.position.set(x, 0, z);
    labGroup.add(tg);
    const apexY = h * 0.64;
    const spread = 0.22;
    const apex = new THREE.Vector3(0, apexY, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.3;
      const foot = new THREE.Vector3(Math.sin(a) * spread, 0, Math.cos(a) * spread);
      const vec = new THREE.Vector3().subVectors(apex, foot);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, vec.length(), 20), matteBlackMat);
      leg.position.copy(foot).addScaledVector(vec, 0.5);
      leg.quaternion.setFromUnitVectors(UP_VEC, vec.clone().normalize());
      leg.castShadow = true;
      tg.add(leg);
    }
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.045, 32), darkMetalMat);
    collar.position.y = apexY;
    tg.add(collar);
    const colH = h - apexY;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, colH, 24), matteBlackMat);
    col.position.y = apexY + colH / 2;
    tg.add(col);
    addSmoothShell(0.14, 0.032, 0.036, 0.008, matteBlackMat, 0, h, 0, tg);
  }
  buildTripod(0.28, 0.86, 1.04);
  buildTripod(0.28, 1.38, 0.96);
  buildTripod(5.16, 2.82, 1.38);

  // 남서쪽 램프 상단 흰색 홈캠 (CCTV)
  const camG = new THREE.Group();
  camG.position.set(0.30, 1.94, 7.34);
  camG.rotation.y = Math.PI * 0.25;
  labGroup.add(camG);
  const camPole = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.42, 24), chromeMat);
  camPole.position.set(-0.04, -0.18, 0.04);
  camG.add(camPole);
  const camSphere = new THREE.Mesh(new THREE.SphereGeometry(0.045, 36, 28), pearlWhiteMat);
  camG.add(camSphere);
  const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.02, 32), matteBlackMat);
  camLens.rotation.x = Math.PI / 2;
  camLens.position.z = 0.038;
  camG.add(camLens);
  const camRecLed = new THREE.Mesh(new THREE.SphereGeometry(0.007, 16, 14), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  camRecLed.position.set(0.020, 0.020, 0.042);
  camG.add(camRecLed);

  registerInteractable(camSphere, {
    id: "sw_homecam",
    getPrompt: () => "남서쪽 흰색 홈캠 (CCTV) 확인",
    onInteract: () => ({
      sfx: "beep",
      toast: "📹 홈캠 [CAM-01]: 녹화 중 (빨간 LED 점멸) · 남쪽 TV를 켜면 이 카메라 피드를 볼 수 있습니다!"
    })
  });

  // ★ v7 정밀 돔형 크롬 소화기 2대 (LatheGeometry 48각 압력용기 + 밸브 레버 + 노즐 고무호스!) ★
  const extPts = [
    new THREE.Vector2(0.001, 0.0), new THREE.Vector2(0.062, 0.0), new THREE.Vector2(0.064, 0.015),
    new THREE.Vector2(0.064, 0.30), new THREE.Vector2(0.056, 0.335), new THREE.Vector2(0.036, 0.362),
    new THREE.Vector2(0.018, 0.372), new THREE.Vector2(0.018, 0.405), new THREE.Vector2(0.001, 0.405)
  ];
  const extGeom = new THREE.LatheGeometry(extPts, 48);
  extGeom.computeVertexNormals();

  [3.78, 4.04].forEach((fz) => {
    const fg = new THREE.Group();
    fg.position.set(5.32, 0, fz);
    labGroup.add(fg);
    addSmoothShell(0.18, 0.042, 0.18, 0.008, whitePlasticMat, 0, 0.021, 0, fg);
    addBox(0.014, 0.055, 0.11, redSafetyMat, -0.090, 0.04, 0, fg, false, false);
    const tank = new THREE.Mesh(extGeom, chromeMat);
    tank.position.y = 0.042;
    tank.castShadow = true;
    fg.add(tank);
    // 밸브 헤드 & 압착 레버 2개 + 검은 고무 분사 호스
    addBox(0.036, 0.036, 0.036, darkMetalMat, 0, 0.455, 0, fg);
    const levTop = addBox(0.095, 0.012, 0.018, matteBlackMat, 0.045, 0.482, 0, fg);
    levTop.rotation.z = 0.25;
    addBox(0.085, 0.012, 0.018, matteBlackMat, 0.040, 0.452, 0, fg);
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.018, 0.455, 0),
      new THREE.Vector3(-0.072, 0.41, 0.03),
      new THREE.Vector3(-0.080, 0.24, 0.04),
      new THREE.Vector3(-0.068, 0.12, 0.02)
    ]);
    fg.add(new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 24, 0.008, 12, false), matteBlackMat));
  });

  // 온도조절기 & 메인룸 입구 2구 스위치
  addSmoothShell(0.022, 0.13, 0.085, 0.006, whitePlasticMat, 5.49, 1.35, 3.54, labGroup, false, false);
  addBox(0.026, 0.045, 0.055, new THREE.MeshStandardMaterial({ color: 0x1e3a5f, emissive: 0x38bdf8, emissiveIntensity: 0.45 }), 5.488, 1.375, 3.54, labGroup, false, false);

  addBox(0.018, 0.13, 0.095, darkMetalMat, 5.49, 1.24, 5.95, labGroup, false, false);
  const swTopBtn = addBox(0.026, 0.048, 0.062, new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.38 }), 5.484, 1.268, 5.95, labGroup, false, false);
  const swBotBtn = addBox(0.026, 0.048, 0.062, new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.38 }), 5.484, 1.212, 5.95, labGroup, false, false);

  registerInteractable(swTopBtn, {
    id: "wall_sw_top",
    getPrompt: () => "입구 위 버튼 — 샹들리에 & 하부장 스포트라이트 토글",
    onInteract: () => (callbacks && callbacks.toggleTopLight ? callbacks.toggleTopLight() : { sfx: "click" })
  });
  registerInteractable(swBotBtn, {
    id: "wall_sw_bottom",
    getPrompt: () => "입구 아래 버튼 — 우물천장 ①·② 메인등 토글",
    onInteract: () => (callbacks && callbacks.toggleBottomLight ? callbacks.toggleBottomLight() : { sfx: "click" })
  });

  // 바닥 빨간 안전 테이프
  const tapeMat = new THREE.MeshBasicMaterial({ color: 0xdc2626, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const addTape = (x, z, w, d) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), tapeMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.005, z);
    labGroup.add(m);
  };
  addTape(2.26, 3.30, 0.78, 0.028);
  addTape(2.26, 4.00, 0.78, 0.028);
  addTape(1.87, 3.65, 0.028, 0.72);
  addTape(2.65, 3.65, 0.028, 0.72);
  addTape(4.56, 1.35, 0.38, 0.025);
  addTape(4.75, 1.90, 0.025, 1.12);
  addTape(4.56, 2.45, 0.38, 0.025);

  // =========================================================================
  // [CLUTTER] ★ v7 Part 2 전면 조형 재제작 생활 소품 (소시지 캡슐 0개 · 원기둥 퉁치기 0개!) ★
  // =========================================================================
  // 1. 벤치 위 열린 택배 박스 (속이 빈 4면 + 바닥 + 45° 열린 날개 2장!)
  const openBoxG = new THREE.Group();
  openBoxG.position.set(2.54, 0.41, 7.74);
  openBoxG.rotation.y = 0.22;
  clutterGroup.add(openBoxG);
  addBox(0.44, 0.012, 0.32, cardboardMat, 0, 0.006, 0, openBoxG);
  addBox(0.44, 0.22, 0.012, cardboardMat, 0, 0.11, -0.154, openBoxG);
  addBox(0.44, 0.22, 0.012, cardboardMat, 0, 0.11,  0.154, openBoxG);
  addBox(0.012, 0.22, 0.32, cardboardMat, -0.214, 0.11, 0, openBoxG);
  addBox(0.012, 0.22, 0.32, cardboardMat,  0.214, 0.11, 0, openBoxG);
  const flapL = addBox(0.44, 0.010, 0.15, cardboardMat, 0, 0.255, -0.21, openBoxG);
  flapL.rotation.x = 0.65;
  const flapR = addBox(0.44, 0.010, 0.15, cardboardMat, 0, 0.255,  0.21, openBoxG);
  flapR.rotation.x = -0.65;

  // 2. 유기적 주름이 잡힌 패딩/겉옷 (소시지 CapsuleGeometry 완전 삭제!)
  const pufferGreyMat = new THREE.MeshStandardMaterial({ color: 0xa9a49c, roughness: 0.90, metalness: 0.0, envMapIntensity: 0.16 });
  const jacketBlackMat = new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.16 });
  const clothBeigeMat = new THREE.MeshStandardMaterial({ color: 0xc8beaf, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.16 });

  function placeDrapedJacket(x, y, z, rotY, w, d, h, mat, seed) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const base = createDrapedClothMesh(w, d, h, mat, seed);
    base.position.y = h * 0.5;
    const topFold = createDrapedClothMesh(w * 0.68, d * 0.62, h * 0.62, mat, seed + 4.3);
    topFold.position.set(w * 0.06, h * 0.92, -d * 0.05);
    topFold.rotation.y = 0.38;
    g.add(base, topFold);
    clutterGroup.add(g);
  }

  placeDrapedJacket(0.64, 0.435, 5.52,  0.18, 0.46, 0.42, 0.12, pufferGreyMat, 1.1);  // 브라운 소파 위 패딩
  placeDrapedJacket(4.92, 0.398, 7.22, -0.35, 0.38, 0.34, 0.088, jacketBlackMat, 2.7); // 크림 소파 ① 위 점퍼
  placeDrapedJacket(2.86, 0.485, 0.34,  0.05, 0.38, 0.32, 0.085, jacketBlackMat, 3.9); // 북쪽 의자 2 위 점퍼
  placeDrapedJacket(5.82, 0.880, 1.56,  0.12, 0.38, 0.34, 0.085, jacketBlackMat, 5.2); // 하부장 위 검정 옷
  placeDrapedJacket(1.52, 0.458, 6.46,  0.42, 0.34, 0.30, 0.075, clothBeigeMat, 6.4);  // 검정 사각탁자 위 외투

  // 3. 부드러운 라운드 백팩 (곡면 바디 + 전면 지퍼 포켓 + 상단 루프)
  const bpG = new THREE.Group();
  bpG.position.set(0.64, 0.435, 5.04);
  bpG.rotation.y = 0.55;
  clutterGroup.add(bpG);
  addSmoothShell(0.25, 0.36, 0.16, 0.042, jacketBlackMat, 0, 0.18, 0, bpG);
  addSmoothShell(0.21, 0.19, 0.06, 0.022, matteBlackMat, 0, 0.115, 0.095, bpG);
  const bpLoop = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.007, 14, 32, Math.PI), matteBlackMat);
  bpLoop.position.set(0, 0.365, 0);
  bpG.add(bpLoop);

  // 4. ★ 속이 비어 있는 48각 브라운 가죽 휴지통 (LatheGeometry!) ★
  const binPts = [
    new THREE.Vector2(0.001, 0.0), new THREE.Vector2(0.118, 0.0), new THREE.Vector2(0.135, 0.29),
    new THREE.Vector2(0.126, 0.29), new THREE.Vector2(0.110, 0.015), new THREE.Vector2(0.001, 0.015)
  ];
  const binGeom = new THREE.LatheGeometry(binPts, 48);
  binGeom.computeVertexNormals();
  const bin = new THREE.Mesh(binGeom, new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.62 }));
  bin.position.set(4.95, 0.002, 3.22);
  bin.castShadow = true;
  clutterGroup.add(bin);

  // 5. ★ 굴곡·어깨·라벨 있는 PET 생수병 4개 ★
  [[2.56, 0.518, 6.46], [2.78, 0.518, 6.62], [0.98, 0.763, 3.88], [3.82, 0.930, 1.86]].forEach(([bx, by, bz]) => {
    const bot = createWaterBottleGroup();
    bot.position.set(bx, by, bz);
    clutterGroup.add(bot);
  });

  // 6. ★ 가운데 종이심이 뚫린 두루마리 휴지 ★
  const tp = new THREE.Mesh(createHollowTpRollGeom(0.054, 0.105), whitePlasticMat);
  tp.position.set(2.67, 0.518, 6.55);
  clutterGroup.add(tp);

  // 7. ★ 진짜 전기포트 조형 (LatheGeometry 본체 + 받침대 + 뚜껑 + 주둥이 + 손잡이!) ★
  const ketG = new THREE.Group();
  ketG.position.set(1.36, 0.460, 6.80);
  ketG.rotation.y = 0.65;
  clutterGroup.add(ketG);
  const ketBase = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.086, 0.018, 40), matteBlackMat);
  ketBase.position.y = 0.009;
  ketG.add(ketBase);
  const ketPts = [
    new THREE.Vector2(0.001, 0.018), new THREE.Vector2(0.076, 0.018), new THREE.Vector2(0.078, 0.032),
    new THREE.Vector2(0.072, 0.145), new THREE.Vector2(0.062, 0.195), new THREE.Vector2(0.058, 0.205),
    new THREE.Vector2(0.001, 0.205)
  ];
  const ketBody = new THREE.Mesh(new THREE.LatheGeometry(ketPts, 44), matteBlackMat);
  ketBody.castShadow = true;
  ketG.add(ketBody);
  const ketRing = new THREE.Mesh(new THREE.TorusGeometry(0.060, 0.005, 12, 36), chromeMat);
  ketRing.rotation.x = Math.PI / 2;
  ketRing.position.y = 0.198;
  ketG.add(ketRing);
  // 주둥이 & C자 손잡이
  const spout = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.052, 24), matteBlackMat);
  spout.rotation.z = -1.15;
  spout.position.set(0.075, 0.172, 0);
  ketG.add(spout);
  const hCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.064, 0.180, 0),
    new THREE.Vector3(-0.118, 0.155, 0),
    new THREE.Vector3(-0.120, 0.078, 0),
    new THREE.Vector3(-0.075, 0.042, 0)
  ]);
  ketG.add(new THREE.Mesh(new THREE.TubeGeometry(hCurve, 24, 0.009, 14, false), matteBlackMat));

  // 쇼핑백 + 카펫 밀착 멀티탭 & 얇은 곡선 케이블
  addBox(0.26, 0.32, 0.15, cardboardMat, 1.12, 0.16, 7.64, clutterGroup);
  addSmoothShell(0.07, 0.024, 0.24, 0.006, whitePlasticMat, 0.62, 0.012, 4.52, clutterGroup, false, true);
  addSmoothShell(0.065, 0.024, 0.26, 0.006, matteBlackMat, 2.22, 0.012, 2.66, clutterGroup, false, true);

  const floorCables = [
    [[1.46, 0.005, 2.20], [1.72, 0.005, 2.48], [2.04, 0.005, 2.58], [2.22, 0.008, 2.66]],
    [[2.22, 0.008, 2.66], [2.10, 0.005, 2.86], [1.62, 0.005, 3.05], [1.22, 0.005, 3.18]],
    [[0.62, 0.008, 4.52], [0.95, 0.005, 4.58], [1.18, 0.005, 4.44], [1.24, 0.005, 4.18]]
  ];
  floorCables.forEach((pts, idx) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    clutterGroup.add(new THREE.Mesh(
      new THREE.TubeGeometry(curve, 32, 0.0042, 12, false),
      idx === 2 ? whitePlasticMat : matteBlackMat
    ));
  });

  return {
    labGroup,
    clutterGroup,
    rby1Head: headG,
    rbyStatusLedMat,
    camRecLed
  };
}
