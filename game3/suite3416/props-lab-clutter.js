import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

export function buildPropsLayers(scene, tex, registerInteractable, colliders, callbacks) {
  const labGroup = new THREE.Group();
  labGroup.name = "PROPS_LAB";
  scene.add(labGroup);

  const clutterGroup = new THREE.Group();
  clutterGroup.name = "PROPS_CLUTTER";
  scene.add(clutterGroup);

  const matteBlackMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.48, metalness: 0.22, envMapIntensity: 0.45 });
  const anodizedSilverMat = new THREE.MeshStandardMaterial({ color: 0xd2dae4, roughness: 0.24, metalness: 0.84, envMapIntensity: 1.05 });
  const whiteArmorMat = new THREE.MeshStandardMaterial({ color: 0xe8ecf0, roughness: 0.30, metalness: 0.14, envMapIntensity: 0.6 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x2a303a, roughness: 0.38, metalness: 0.62, envMapIntensity: 0.75 });
  const whitePlasticMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.34, metalness: 0.04, envMapIntensity: 0.35 });
  const cardboardMat = new THREE.MeshStandardMaterial({ color: 0x9c764e, roughness: 0.88 });
  const crateMat = new THREE.MeshStandardMaterial({ map: tex.crateWoodMap, roughness: 0.84, envMapIntensity: 0.25 });
  const yellowWarnMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.40 });
  const redSafetyMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38, metalness: 0.08 });
  const greenStripMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.35, roughness: 0.4 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf4, roughness: 0.16, metalness: 0.92, envMapIntensity: 1.15 });

  function addBox(w, h, d, mat, x, y, z, parent, cast = true, recv = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  // =========================================================================
  // [LAB 1] v6 고퀄 리모델링 Rainbow Robotics RB-Y1 휴머노이드 (실사 1000014518 · 1000014526 1:1 재현!)
  // =========================================================================
  const rby1 = new THREE.Group();
  rby1.position.set(3.26, 0, 4.62);
  rby1.rotation.y = -Math.PI * 0.68;
  labGroup.add(rby1);

  const rbyShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.06, 1.12),
    new THREE.MeshBasicMaterial({ map: tex.contactShadowMap, transparent: true, depthWrite: false, opacity: 0.80 })
  );
  rbyShadow.rotation.x = -Math.PI / 2;
  rbyShadow.position.y = 0.005;
  rby1.add(rbyShadow);

  const brushedAluMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe8, roughness: 0.20, metalness: 0.88, envMapIntensity: 1.18 });
  const carbonBlkMat = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.42, metalness: 0.28, envMapIntensity: 0.55 });
  const pearlWhiteMat = new THREE.MeshStandardMaterial({ color: 0xeef1f5, roughness: 0.24, metalness: 0.10, envMapIntensity: 0.72 });
  const rubberWheelMat = new THREE.MeshStandardMaterial({ color: 0x111215, roughness: 0.88, metalness: 0.04 });

  // 1) 실측 63×68cm 3단 챔퍼 모바일 베이스 + 고무 바퀴 4개 + 전면/측면 범퍼 + 빨간 반사판
  addBox(0.62, 0.14, 0.66, carbonBlkMat, 0, 0.11, 0, rby1);
  addBox(0.58, 0.045, 0.62, darkMetalMat, 0, 0.20, 0, rby1);
  addBox(0.64, 0.032, 0.68, carbonBlkMat, 0, 0.055, 0, rby1); // 하부 범퍼 스커트
  // 4개 구동 휠 & 캐스터
  [[-0.25, 0.22], [0.25, 0.22], [-0.24, -0.24], [0.24, -0.24]].forEach(([wx, wz]) => {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.036, 36), rubberWheelMat);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(wx, 0.052, wz);
    rby1.add(wh);
  });
  // 전면 RB-Y1 로고 플레이트 & 빨간 안전 반사판
  const logoPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 0.078),
    new THREE.MeshStandardMaterial({ map: tex.rbyLogoMap, roughness: 0.32, metalness: 0.18 })
  );
  logoPlate.position.set(0, 0.118, 0.332);
  rby1.add(logoPlate);
  addBox(0.054, 0.064, 0.022, redSafetyMat, -0.275, 0.10, 0.328, rby1, false, false);
  addBox(0.054, 0.064, 0.022, redSafetyMat, 0.275, 0.10, 0.328, rby1, false, false);

  // 전면 좌측 E-Stop 비상정지 박스 & 후면 좌측 실버 전원부/멀티탭
  const estopBox = new THREE.Group();
  estopBox.position.set(-0.21, 0.27, 0.22);
  rby1.add(estopBox);
  addBox(0.125, 0.08, 0.105, darkMetalMat, 0, 0, 0, estopBox);
  addBox(0.058, 0.012, 0.058, yellowWarnMat, -0.02, 0.045, 0, estopBox, false, false);
  const estopBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.018, 0.024, 32), redSafetyMat);
  estopBtn.position.set(-0.02, 0.062, 0);
  estopBox.add(estopBtn);

  addBox(0.18, 0.115, 0.35, brushedAluMat, -0.20, 0.28, -0.10, rby1);
  addBox(0.072, 0.030, 0.20, whitePlasticMat, -0.20, 0.355, -0.08, rby1);

  // 2) ★ 비스듬히 기울어진 다관절 척추 컬럼 + 대형 실버 원통 하모닉 액추에이터 허리 관절 (사진 1000014526!) ★
  // 베이스 마운트 원통 요크
  const hipBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.09, 48), darkMetalMat);
  hipBase.position.set(0, 0.26, -0.06);
  rby1.add(hipBase);

  // 하부 경사 척추 (뒤에서 앞으로 32° 숙임!)
  const spineLowerG = new THREE.Group();
  spineLowerG.position.set(0, 0.30, -0.06);
  spineLowerG.rotation.x = 0.46;
  rby1.add(spineLowerG);
  // 양측 트윈 알루미늄 레일 + 중앙 블랙 척추 코어
  addBox(0.16, 0.38, 0.15, carbonBlkMat, 0, 0.18, 0, spineLowerG);
  addBox(0.032, 0.36, 0.17, pearlWhiteMat, -0.095, 0.18, 0, spineLowerG);
  addBox(0.032, 0.36, 0.17, pearlWhiteMat, 0.095, 0.18, 0, spineLowerG);

  // 대형 은색 원통 허리 액추에이터 드럼 + 블랙 볼트 플랜지 링
  const waistDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.27, 48), brushedAluMat);
  waistDrum.rotation.z = Math.PI / 2;
  waistDrum.position.set(0, 0.38, 0);
  waistDrum.castShadow = true;
  spineLowerG.add(waistDrum);
  [-0.138, 0.138].forEach((ox) => {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.016, 40), carbonBlkMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.set(ox, 0.38, 0);
    spineLowerG.add(cap);
  });

  // 상부 경사 척추 → 흉부 연결 (살짝 다시 세워지는 Z-실루엣!)
  const spineUpperG = new THREE.Group();
  spineUpperG.position.set(0, 0.38, 0);
  spineUpperG.rotation.x = -0.34;
  spineLowerG.add(spineUpperG);
  addBox(0.19, 0.26, 0.17, carbonBlkMat, 0, 0.13, 0, spineUpperG);
  addBox(0.21, 0.22, 0.13, pearlWhiteMat, 0, 0.13, 0.03, spineUpperG);

  // 3) ★ 날렵한 슬로프형 흉부 섀시 (흰색/실버 아머 커버 + 블랙 코어 + 상단 실사 포트 패널!) ★
  const chestG = new THREE.Group();
  chestG.position.set(0, 0.34, 0.03);
  chestG.rotation.x = 0.06;
  spineUpperG.add(chestG);

  // 블랙 내부 메인 프레임 + 좌/우 흰색 곡면 아머 쉘 + 전면 슬로프 브레스트플레이트
  addBox(0.32, 0.25, 0.24, carbonBlkMat, 0, 0, 0, chestG);
  addBox(0.055, 0.23, 0.26, pearlWhiteMat, -0.175, 0.01, -0.01, chestG);
  addBox(0.055, 0.23, 0.26, pearlWhiteMat, 0.175, 0.01, -0.01, chestG);
  const chestSlope = addBox(0.28, 0.22, 0.07, brushedAluMat, 0, -0.01, 0.125, chestG);
  chestSlope.rotation.x = -0.20;
  // 전면 중앙 블랙 방열 그릴 3줄
  for (let g = 0; g < 3; g++) {
    addBox(0.18, 0.016, 0.012, carbonBlkMat, 0, -0.05 + g * 0.042, 0.16, chestG, false, false);
  }
  // 상단 경사 알루미늄 데크 + 실사 RB-Y1 포트 패널
  addBox(0.36, 0.028, 0.25, brushedAluMat, 0, 0.138, -0.01, chestG);
  const panelPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.29, 0.018, 0.22),
    new THREE.MeshStandardMaterial({ map: tex.rby1PanelMap, roughness: 0.34, metalness: 0.26 })
  );
  panelPlate.position.set(0, 0.158, -0.02);
  chestG.add(panelPlate);
  addBox(0.052, 0.026, 0.10, carbonBlkMat, -0.102, 0.174, -0.02, chestG);
  addBox(0.125, 0.018, 0.018, greenStripMat, 0.05, 0.174, -0.08, chestG, false, false);

  // 4) 컴팩트 2축 헤드 짐벌 & ZED-M 스테레오 카메라 헤드 + 상단 초록 센서 바
  const headG = new THREE.Group();
  headG.position.set(0, 0.175, 0.09);
  chestG.add(headG);
  const neckPan = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.065, 36), brushedAluMat);
  neckPan.position.y = 0.032;
  headG.add(neckPan);
  const neckTilt = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.08, 36), carbonBlkMat);
  neckTilt.rotation.z = Math.PI / 2;
  neckTilt.position.set(0, 0.082, 0.01);
  headG.add(neckTilt);
  // 헤드 본체 (흰색/실버 슬림 하우징)
  addBox(0.155, 0.072, 0.095, pearlWhiteMat, 0, 0.132, 0.025, headG);
  addBox(0.145, 0.052, 0.022, carbonBlkMat, 0, 0.132, 0.068, headG); // 전면 바이저
  // 상단 블랙 마운트 + 시그니처 초록색 띠 바
  addBox(0.175, 0.022, 0.032, carbonBlkMat, 0, 0.180, 0.038, headG);
  addBox(0.165, 0.010, 0.034, greenStripMat, 0, 0.194, 0.038, headG, false, false);

  const lensMat = new THREE.MeshStandardMaterial({ color: 0x060a10, roughness: 0.06, metalness: 0.92, envMapIntensity: 1.4 });
  const rbyStatusLedMat = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x2dd4bf, emissiveIntensity: 1.6 });
  [-0.042, 0.042].forEach((lx) => {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.014, 32), brushedAluMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(lx, 0.132, 0.078);
    headG.add(bezel);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.016, 32), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(lx, 0.132, 0.080);
    headG.add(lens);
  });
  addBox(0.038, 0.009, 0.012, rbyStatusLedMat, 0, 0.158, 0.076, headG, false, false);

  // 5) ★ 실사 1000014518 근접샷 1:1 재현: 은색 원통 하모닉 액추에이터 마디 + 흰/검 링크 + 흑/적 배선 + 5지 핸드! ★
  function addJointDrum(parent, radius, length, axis = "x", pos = [0, 0, 0]) {
    const jg = new THREE.Group();
    jg.position.set(...pos);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 44), brushedAluMat);
    const ring1 = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.004, radius + 0.004, 0.012, 44), carbonBlkMat);
    const ring2 = ring1.clone();
    ring1.position.y = length * 0.44;
    ring2.position.y = -length * 0.44;
    if (axis === "x") jg.rotation.z = Math.PI / 2;
    else if (axis === "z") jg.rotation.x = Math.PI / 2;
    drum.castShadow = true;
    jg.add(drum, ring1, ring2);
    parent.add(jg);
    return jg;
  }

  function buildArticulatedArm(side) {
    // J1+J2 어깨 롤 & 피치 원통 액추에이터 2단 마디
    const shRoot = new THREE.Group();
    shRoot.position.set(side * 0.215, 0.045, 0.01);
    chestG.add(shRoot);

    addJointDrum(shRoot, 0.056, 0.095, "x", [side * 0.02, 0, 0]);
    const shPitchG = new THREE.Group();
    shPitchG.position.set(side * 0.075, -0.01, 0.01);
    shPitchG.rotation.set(-0.42, side * 0.12, side * 0.20);
    shRoot.add(shPitchG);
    addJointDrum(shPitchG, 0.052, 0.088, "z", [0, 0, 0]);

    // 상완 링크 (블랙 카본 프레임 + 흰색 사이드 커버 + J3 롤 링)
    const upLink = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.26, 36), carbonBlkMat);
    upLink.position.set(0, -0.145, 0);
    upLink.castShadow = true;
    shPitchG.add(upLink);
    addBox(0.054, 0.16, 0.072, pearlWhiteMat, side * 0.012, -0.125, 0, shPitchG);
    addJointDrum(shPitchG, 0.046, 0.045, "y", [0, -0.23, 0]);

    // J4 팔꿈치 원통 액추에이터 (은색 드럼 + 노란 주의 스티커 — 사진 1000014518 핵심 디테일!)
    const elbowG = new THREE.Group();
    elbowG.position.set(0, -0.295, 0);
    elbowG.rotation.set(-1.18, 0, -side * 0.16);
    shPitchG.add(elbowG);
    addJointDrum(elbowG, 0.046, 0.096, "x", [0, 0, 0]);
    addBox(0.024, 0.024, 0.008, yellowWarnMat, side * 0.050, 0.008, 0.032, elbowG, false, false);

    // 전완 링크 (은색 테이퍼 튜브 + 흰색 상단 커버 + J5 전완 롤 마디)
    const foreTube = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.040, 0.24, 36), brushedAluMat);
    foreTube.position.set(0, -0.14, 0);
    foreTube.castShadow = true;
    elbowG.add(foreTube);
    addBox(0.050, 0.15, 0.060, pearlWhiteMat, 0, -0.12, 0.014, elbowG);
    addJointDrum(elbowG, 0.038, 0.040, "y", [0, -0.24, 0]);

    // J6+J7 손목 액추에이터 모듈 (검정 소형 서보 블록 + 크롬 플랜지 + 손목 카메라)
    const wristG = new THREE.Group();
    wristG.position.set(0, -0.285, 0);
    wristG.rotation.set(0.28, side * 0.15, 0);
    elbowG.add(wristG);
    addJointDrum(wristG, 0.034, 0.068, "x", [0, 0, 0]);
    addBox(0.058, 0.058, 0.068, carbonBlkMat, 0, -0.042, 0, wristG);
    // 손목 소형 카메라 모듈
    addBox(0.024, 0.020, 0.018, brushedAluMat, 0, -0.025, 0.038, wristG, false, false);

    // 5지 관절형 매트 블랙 로보틱 핸드 (손바닥 + 2마디 꺾인 4손가락 + 대향 엄지 — 사진 1000014518!)
    const handG = new THREE.Group();
    handG.position.set(0, -0.095, 0);
    wristG.add(handG);
    addBox(0.072, 0.082, 0.028, carbonBlkMat, 0, -0.02, 0, handG);
    for (let f = 0; f < 4; f++) {
      const fx = -0.026 + f * 0.0175;
      const fLen = f === 1 || f === 2 ? 0.044 : 0.038;
      const prox = addBox(0.012, fLen, 0.014, carbonBlkMat, fx, -0.078, 0.004, handG);
      prox.rotation.x = 0.24;
      const dist = addBox(0.010, fLen * 0.78, 0.012, carbonBlkMat, fx, -0.114, 0.016, handG);
      dist.rotation.x = 0.52;
    }
    const thumbG = new THREE.Group();
    thumbG.position.set(-side * 0.042, -0.032, 0.012);
    thumbG.rotation.set(0.32, 0, -side * 0.68);
    handG.add(thumbG);
    addBox(0.014, 0.036, 0.014, carbonBlkMat, 0, -0.018, 0, thumbG);
    const thumbTip = addBox(0.012, 0.030, 0.012, carbonBlkMat, 0, -0.046, 0.008, thumbG);
    thumbTip.rotation.x = 0.42;

    // 외장 흑/적 트윈 배선 루프 (어깨 → 팔꿈치 → 손목)
    const blkLoop = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.04, 0.02, -0.03),
      new THREE.Vector3(side * 0.06, -0.14, -0.05),
      new THREE.Vector3(side * 0.055, -0.29, -0.04),
      new THREE.Vector3(side * 0.045, -0.34, 0.14),
      new THREE.Vector3(side * 0.032, -0.36, 0.26)
    ]);
    const redLoop = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.048, 0.01, -0.025),
      new THREE.Vector3(side * 0.068, -0.145, -0.045),
      new THREE.Vector3(side * 0.062, -0.295, -0.035),
      new THREE.Vector3(side * 0.052, -0.345, 0.14),
      new THREE.Vector3(side * 0.038, -0.365, 0.25)
    ]);
    shPitchG.add(new THREE.Mesh(new THREE.TubeGeometry(blkLoop, 24, 0.007, 12, false), carbonBlkMat));
    shPitchG.add(new THREE.Mesh(new THREE.TubeGeometry(redLoop, 24, 0.0042, 12, false), redSafetyMat));
  }
  buildArticulatedArm(-1);
  buildArticulatedArm(+1);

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
  const aprilMat = new THREE.MeshStandardMaterial({ map: tex.aprilTagSheetMap, roughness: 0.80, metalness: 0.0 });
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
  deskTag.position.set(3.86, 0.773, 2.12);
  deskTag.receiveShadow = true;
  labGroup.add(deskTag);

  // =========================================================================
  // [LAB 2] 깔끔한 우분투 모니터 ① (동서 블랙 데스크 위) · 모니터 ② · 노트북 · VR · 흰/검 PC
  // =========================================================================
  function buildMonitor(x, y, z, rotY, screenTex, parent = labGroup) {
    const mg = new THREE.Group();
    mg.position.set(x, y, z);
    mg.rotation.y = rotY;
    parent.add(mg);
    addBox(0.22, 0.014, 0.16, matteBlackMat, 0, 0.007, 0, mg);
    addBox(0.032, 0.23, 0.024, matteBlackMat, 0, 0.125, -0.04, mg);
    addBox(0.60, 0.35, 0.024, matteBlackMat, 0, 0.30, 0, mg);
    const scr = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.315),
      new THREE.MeshStandardMaterial({
        map: screenTex,
        emissiveMap: screenTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.62,
        roughness: 0.20
      })
    );
    scr.position.set(0, 0.30, 0.014);
    mg.add(scr);
    return mg;
  }

  // 모니터 ①: 남북 블랙 데스크 북쪽 끝(x=0.84, z=3.26), 동쪽 사무용 의자 방향으로 배치!
  const mon1 = buildMonitor(0.84, 0.765, 3.26, Math.PI * 0.50, tex.monitorUbuntuMap);
  registerInteractable(mon1, {
    id: "monitor_ubuntu",
    getPrompt: () => "우분투 ROS2 모니터 ① 로그 확인",
    onInteract: () => ({
      sfx: "beep",
      toast: "💻 [ROS2] /rby1/joint_states 500Hz · AprilTag 7.5cm 캘리브레이션 완료 · SW 홈캠 스트림 연결"
    })
  });

  // 모니터 ②: 긴 작업 테이블 중앙
  buildMonitor(2.70, 0.77, 1.94, Math.PI, tex.monitorCodeMap);
  addBox(0.36, 0.004, 0.25, new THREE.MeshStandardMaterial({ color: 0x7b8c7c, roughness: 0.82 }), 2.26, 0.773, 1.84, labGroup, false, true);
  addBox(0.40, 0.015, 0.13, matteBlackMat, 2.74, 0.78, 1.58, labGroup);
  addBox(0.055, 0.020, 0.095, matteBlackMat, 2.44, 0.782, 1.58, labGroup);

  const lapG = new THREE.Group();
  lapG.position.set(3.48, 0.774, 1.76);
  lapG.rotation.y = 0.25;
  labGroup.add(lapG);
  addBox(0.33, 0.013, 0.22, whitePlasticMat, 0, 0.006, 0, lapG);
  const lapLid = addBox(0.33, 0.21, 0.01, whitePlasticMat, 0, 0.11, -0.105, lapG);
  lapLid.rotation.x = -0.22;

  const vrG = new THREE.Group();
  vrG.position.set(3.16, 0.825, 2.12);
  vrG.rotation.y = -0.4;
  labGroup.add(vrG);
  addBox(0.165, 0.09, 0.095, whitePlasticMat, 0, 0, 0, vrG);
  addBox(0.145, 0.072, 0.028, matteBlackMat, 0, 0, -0.052, vrG);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.013, 14, 36, Math.PI), whitePlasticMat);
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

  // 흰색 PC 본체 (파란 RGB) + 검정 PC 본체
  const wPcG = new THREE.Group();
  wPcG.position.set(1.46, 0, 1.98);
  labGroup.add(wPcG);
  addBox(0.23, 0.46, 0.43, whitePlasticMat, 0, 0.23, 0, wPcG);
  const blueRgbMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x2563eb,
    emissiveIntensity: 1.4,
    transparent: true,
    opacity: 0.78
  });
  addBox(0.012, 0.34, 0.30, blueRgbMat, 0.118, 0.24, 0, wPcG, false, false);
  addBox(0.22, 0.45, 0.44, matteBlackMat, 1.86, 0.225, 1.94, labGroup);

  // =========================================================================
  // [LAB 3] v3 실측 교정 운송 크레이트(0.72×1.08×0.92) · 쿼터니언 정상 삼각대 3대 · SW 홈캠 · 소화기 · 스위치
  // =========================================================================
  // 크레이트: 통창 ① 기둥 쪽(남단) 1/3에만 밀착 배치! 창문 65%+ 개방 & 동선 시원하게 확보!
  addBox(0.72, 1.08, 0.92, crateMat, 0.42, 0.54, 2.48, labGroup);
  colliders.push({ minX: 0.05, maxX: 0.80, minZ: 2.00, maxZ: 2.96 });

  // v3 쿼터니언 기반 수학적 완벽 삼각대 빌더 (X자 역전 꼬임 100% 제거!)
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
      const len = vec.length();
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, len, 20), matteBlackMat);
      leg.position.copy(foot).addScaledVector(vec, 0.5);
      leg.quaternion.setFromUnitVectors(UP_VEC, vec.clone().normalize());
      leg.castShadow = true;
      tg.add(leg);
    }
    // 중앙 넥 칼라 & 수직 기둥 & 스테레오 카메라 바
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.045, 28), darkMetalMat);
    collar.position.y = apexY;
    tg.add(collar);
    const colH = h - apexY;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, colH, 24), matteBlackMat);
    col.position.y = apexY + colH / 2;
    tg.add(col);
    addBox(0.14, 0.032, 0.036, matteBlackMat, 0, h, 0, tg);
  }
  buildTripod(0.40, 0.86, 1.04);
  buildTripod(0.40, 1.40, 0.96);
  buildTripod(5.16, 2.82, 1.38);

  // 남서쪽 램프 상단 흰색 홈캠 (CCTV)
  const camG = new THREE.Group();
  camG.position.set(0.30, 1.94, 7.34);
  camG.rotation.y = Math.PI * 0.25;
  labGroup.add(camG);
  const camPole = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.42, 20), chromeMat);
  camPole.position.set(-0.04, -0.18, 0.04);
  camG.add(camPole);
  const camSphere = new THREE.Mesh(new THREE.SphereGeometry(0.045, 32, 24), whitePlasticMat);
  camG.add(camSphere);
  const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.02, 28), matteBlackMat);
  camLens.rotation.x = Math.PI / 2;
  camLens.position.z = 0.038;
  camG.add(camLens);
  const camRecLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.007, 16, 14),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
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

  // 크롬 소화기 2대
  [3.78, 4.04].forEach((fz) => {
    const fg = new THREE.Group();
    fg.position.set(5.32, 0, fz);
    labGroup.add(fg);
    addBox(0.18, 0.04, 0.18, whitePlasticMat, 0, 0.02, 0, fg);
    addBox(0.02, 0.06, 0.12, redSafetyMat, -0.092, 0.04, 0, fg, false, false);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.36, 44), chromeMat);
    tank.position.y = 0.22;
    tank.castShadow = true;
    fg.add(tank);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 28), matteBlackMat);
    neck.position.y = 0.43;
    fg.add(neck);
  });

  // 온도조절기 & 메인룸 입구 2구 스위치
  addBox(0.022, 0.13, 0.085, whitePlasticMat, 5.49, 1.35, 3.54, labGroup, false, false);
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
  const tapeMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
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
  // [CLUTTER] v3 자연형 생활 짐 (접힌 퀼팅 패딩 · 구조적 백팩 · 카펫 밀착 얇은 곡선 케이블)
  // =========================================================================
  // 1. 벤치 위 열린 택배 박스
  const openBoxG = new THREE.Group();
  openBoxG.position.set(2.54, 0.41, 7.74);
  openBoxG.rotation.y = 0.22;
  clutterGroup.add(openBoxG);
  addBox(0.44, 0.22, 0.32, cardboardMat, 0, 0.11, 0, openBoxG);
  const flapL = addBox(0.44, 0.010, 0.15, cardboardMat, 0, 0.26, -0.21, openBoxG);
  flapL.rotation.x = 0.65;
  const flapR = addBox(0.44, 0.010, 0.15, cardboardMat, 0, 0.26, 0.21, openBoxG);
  flapR.rotation.x = -0.65;

  const pufferGreyMat = new THREE.MeshStandardMaterial({ color: 0xa9a49c, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.18 });
  const jacketBlackMat = new THREE.MeshStandardMaterial({ color: 0x1c1e24, roughness: 0.86, metalness: 0.0, envMapIntensity: 0.18 });
  const clothBeigeMat = new THREE.MeshStandardMaterial({ color: 0xc8beaf, roughness: 0.90, metalness: 0.0, envMapIntensity: 0.18 });

  // 자연스러운 접힌 퀼팅 패딩 빌더 (대왕 찐빵 구 대신 4단 퀼팅 주름 + 소매 접힘!)
  function addFoldedPuffer(x, y, z, rotY, mat, scale = 1.0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    g.scale.setScalar(scale);
    clutterGroup.add(g);
    // 4개의 가로 퀼팅 배플 튜브가 나란히 겹친 패딩 실루엣
    for (let i = 0; i < 4; i++) {
      const baffle = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.26, 12, 28), mat);
      baffle.rotation.z = Math.PI / 2;
      baffle.scale.set(0.85, 1.0, 1.15);
      baffle.position.set(0, 0.042 + (i % 2) * 0.008, -0.14 + i * 0.095);
      baffle.castShadow = true;
      baffle.receiveShadow = true;
      g.add(baffle);
    }
    // 접힌 팔 소매가 대각선으로 걸쳐진 디테일
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.24, 12, 28), mat);
    sleeve.rotation.set(0.15, 0.45, Math.PI / 2 - 0.12);
    sleeve.position.set(0.05, 0.095, 0.04);
    sleeve.castShadow = true;
    g.add(sleeve);
  }

  // 구조적인 백팩 빌더 (검은 볼링공 대신 메인 바디 + 전면 포켓 + 상단 손잡이!)
  function addBackpack(x, y, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    clutterGroup.add(g);
    addBox(0.24, 0.34, 0.16, jacketBlackMat, 0, 0.17, 0, g);
    addBox(0.20, 0.18, 0.06, matteBlackMat, 0, 0.11, 0.10, g);
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.24, 36), jacketBlackMat);
    topCap.rotation.z = Math.PI / 2;
    topCap.position.set(0, 0.34, 0);
    g.add(topCap);
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.007, 12, 28, Math.PI), matteBlackMat);
    loop.position.set(0, 0.42, 0);
    g.add(loop);
  }

  addFoldedPuffer(0.64, 0.435, 5.52, 0.18, pufferGreyMat, 1.08);   // 브라운 소파 위 퀼팅 패딩
  addBackpack(0.64, 0.435, 5.04, 0.55);                            // 브라운 소파 북쪽 백팩
  addFoldedPuffer(4.92, 0.47, 7.22, -0.35, jacketBlackMat, 0.92);  // 크림 소파 ① 위 검정 점퍼
  addFoldedPuffer(2.76, 0.49, 0.62, 0.05, jacketBlackMat, 0.85);   // 북쪽 의자 2 위 검정 점퍼
  addFoldedPuffer(5.82, 0.88, 1.56, 0.12, jacketBlackMat, 0.85);   // 하부장 위 검정 겉옷
  addFoldedPuffer(1.52, 0.46, 6.46, 0.42, clothBeigeMat, 0.78);    // 검정 사각탁자 위 접힌 베이지 외투

  const bin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.135, 0.12, 0.29, 48),
    new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.64 })
  );
  bin.position.set(4.95, 0.145, 3.22);
  bin.castShadow = true;
  clutterGroup.add(bin);

  const waterMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.65, roughness: 0.14, envMapIntensity: 0.9 });
  const capBlueMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 });
  const addBottle = (x, y, z) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.19, 32), waterMat);
    b.position.set(x, y + 0.095, z);
    clutterGroup.add(b);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.022, 24), capBlueMat);
    cap.position.set(x, y + 0.20, z);
    clutterGroup.add(cap);
  };
  addBottle(2.56, 0.52, 6.46);
  addBottle(2.78, 0.52, 6.62);
  addBottle(0.98, 0.765, 3.88); // 블랙 데스크 위
  addBottle(3.68, 0.77, 2.20);  // 긴 작업 테이블 위

  const tp = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.105, 36), whitePlasticMat);
  tp.position.set(2.67, 0.572, 6.55);
  clutterGroup.add(tp);

  const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.19, 40), matteBlackMat);
  kettle.position.set(1.36, 0.555, 6.80);
  kettle.castShadow = true;
  clutterGroup.add(kettle);
  addBox(0.26, 0.32, 0.15, cardboardMat, 1.12, 0.16, 7.64, clutterGroup);

  // 카펫 바닥에 밀착(y=0.005)된 멀티탭 & 자연스러운 얇은 곡선 케이블 (radius 0.0042!)
  addBox(0.07, 0.024, 0.24, whitePlasticMat, 0.62, 0.012, 4.52, clutterGroup, false, true);
  addBox(0.065, 0.024, 0.26, matteBlackMat, 2.22, 0.012, 2.66, clutterGroup, false, true);

  const floorCables = [
    [[1.46, 0.005, 2.20], [1.72, 0.005, 2.48], [2.04, 0.005, 2.58], [2.22, 0.008, 2.66]],
    [[2.22, 0.008, 2.66], [2.10, 0.005, 2.86], [1.62, 0.005, 3.05], [1.22, 0.005, 3.18]],
    [[0.62, 0.008, 4.52], [0.95, 0.005, 4.58], [1.18, 0.005, 4.44], [1.24, 0.005, 4.18]]
  ];
  floorCables.forEach((pts, idx) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 28, 0.0042, 12, false),
      idx === 2 ? whitePlasticMat : matteBlackMat
    );
    clutterGroup.add(mesh);
  });

  return {
    labGroup,
    clutterGroup,
    rby1Head: headG,
    rbyStatusLedMat,
    camRecLed
  };
}
