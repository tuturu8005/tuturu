import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

export function buildPropsLayers(scene, tex, registerInteractable, colliders, callbacks) {
  const labGroup = new THREE.Group();
  labGroup.name = "PROPS_LAB";
  scene.add(labGroup);

  const clutterGroup = new THREE.Group();
  clutterGroup.name = "PROPS_CLUTTER";
  scene.add(clutterGroup);

  const matteBlackMat = new THREE.MeshStandardMaterial({ color: 0x171a20, roughness: 0.42, metalness: 0.38, envMapIntensity: 0.9 });
  const anodizedSilverMat = new THREE.MeshStandardMaterial({ color: 0xd0d8e2, roughness: 0.22, metalness: 0.88, envMapIntensity: 1.35 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x2a303a, roughness: 0.34, metalness: 0.72, envMapIntensity: 1.1 });
  const whitePlasticMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.30, metalness: 0.06 });
  const cardboardMat = new THREE.MeshStandardMaterial({ color: 0x9c764e, roughness: 0.88 });
  const crateMat = new THREE.MeshStandardMaterial({ map: tex.crateWoodMap, roughness: 0.82 });
  const yellowWarnMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 });
  const redSafetyMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.1 });
  const greenStripMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.35, roughness: 0.4 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf4, roughness: 0.14, metalness: 0.94, envMapIntensity: 1.4 });

  function addBox(w, h, d, mat, x, y, z, parent, cast = true, recv = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  // =========================================================================
  // [LAB 1] 7.5cm AprilTag 실측 보정 RB-Y1 휴머노이드
  // - 베이스 폭 0.66m × 깊이 0.64m (A4 21cm 3배 남짓 실측 비율 교정!)
  // - 전면 하단 RB-Y1 로고, 좌측 E-Stop 비상정지/컨트롤 박스, 헤드 초록 띠 카메라 바, 팔 외곽 흑/적 배선
  // =========================================================================
  const rby1 = new THREE.Group();
  rby1.position.set(3.32, 0, 4.62);
  rby1.rotation.y = -Math.PI * 0.68;
  labGroup.add(rby1);

  const rbyShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 1.05),
    new THREE.MeshBasicMaterial({ map: tex.contactShadowMap, transparent: true, depthWrite: false, opacity: 0.82 })
  );
  rbyShadow.rotation.x = -Math.PI / 2;
  rbyShadow.position.y = 0.005;
  rby1.add(rbyShadow);

  // 컴팩트 66cm × 64cm 모바일 베이스
  addBox(0.66, 0.22, 0.64, matteBlackMat, 0, 0.13, 0, rby1);
  addBox(0.68, 0.036, 0.66, darkMetalMat, 0, 0.25, 0, rby1);
  // 전면 하단 RB-Y1 로고 플레이트
  const logoPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.09),
    new THREE.MeshStandardMaterial({ map: tex.rbyLogoMap, roughness: 0.35, metalness: 0.2 })
  );
  logoPlate.position.set(0, 0.13, 0.323);
  rby1.add(logoPlate);

  // 바퀴 범퍼 빨간 반사 마커
  addBox(0.055, 0.075, 0.025, redSafetyMat, -0.30, 0.10, 0.318, rby1, false, false);
  addBox(0.055, 0.075, 0.025, redSafetyMat, 0.30, 0.10, 0.318, rby1, false, false);

  // 베이스 전면 좌측 E-Stop 비상정지 & 컨트롤 박스 (영상 실측 디테일!)
  const estopBox = new THREE.Group();
  estopBox.position.set(-0.22, 0.31, 0.21);
  rby1.add(estopBox);
  addBox(0.14, 0.09, 0.12, darkMetalMat, 0, 0, 0, estopBox);
  addBox(0.065, 0.014, 0.065, yellowWarnMat, -0.02, 0.052, 0, estopBox, false, false);
  const estopBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.028, 14), redSafetyMat);
  estopBtn.position.set(-0.02, 0.072, 0);
  estopBox.add(estopBtn);

  // 베이스 후면 좌측 실버 전원 박스 + 화이트 멀티탭
  addBox(0.20, 0.13, 0.38, anodizedSilverMat, -0.21, 0.33, -0.10, rby1);
  addBox(0.08, 0.036, 0.22, whitePlasticMat, -0.21, 0.415, -0.08, rby1);

  // 허리 리프트 컬럼 & 실버 관절
  const lowerTorso = addBox(0.25, 0.56, 0.23, darkMetalMat, 0, 0.53, -0.02, rby1);
  lowerTorso.rotation.x = 0.22;
  const waistCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.30, 18), anodizedSilverMat);
  waistCyl.rotation.z = Math.PI / 2;
  waistCyl.position.set(0, 0.49, -0.03);
  waistCyl.castShadow = true;
  rby1.add(waistCyl);

  // 상체 흉부 섀시
  const chestG = new THREE.Group();
  chestG.position.set(0, 0.94, 0.06);
  chestG.rotation.x = 0.15;
  rby1.add(chestG);

  addBox(0.42, 0.36, 0.28, anodizedSilverMat, 0, 0, 0, chestG);
  addBox(0.36, 0.28, 0.30, matteBlackMat, 0, -0.02, 0.01, chestG);

  // 실사 촬영 RB-Y1 상단 인터페이스 패널!
  const panelPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.024, 0.26),
    new THREE.MeshStandardMaterial({ map: tex.rby1PanelMap, roughness: 0.36, metalness: 0.32 })
  );
  panelPlate.position.set(0, 0.19, -0.03);
  chestG.add(panelPlate);
  addBox(0.058, 0.032, 0.12, matteBlackMat, -0.11, 0.21, -0.03, chestG);
  addBox(0.14, 0.022, 0.022, greenStripMat, 0.05, 0.21, -0.09, chestG, false, false);

  // 헤드 짐벌 & ZED-M + 상단 초록색 띠 카메라 바 (영상 실측 디테일!)
  const headG = new THREE.Group();
  headG.position.set(0, 0.24, 0.08);
  chestG.add(headG);
  const neckCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.12, 16), anodizedSilverMat);
  neckCyl.position.y = 0.05;
  headG.add(neckCyl);
  const headCam = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.145, 18), anodizedSilverMat);
  headCam.rotation.z = Math.PI / 2;
  headCam.position.set(0, 0.14, 0.02);
  headCam.castShadow = true;
  headG.add(headCam);
  // 헤드 상단 초록색 캘리브레이션 띠 카메라 바
  addBox(0.19, 0.026, 0.036, matteBlackMat, 0, 0.205, 0.04, headG);
  addBox(0.175, 0.012, 0.038, greenStripMat, 0, 0.222, 0.04, headG, false, false);

  const lensMat = new THREE.MeshStandardMaterial({ color: 0x090d14, roughness: 0.08, metalness: 0.92 });
  const rbyStatusLedMat = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: 0x2dd4bf,
    emissiveIntensity: 1.5
  });
  [-0.042, 0.042].forEach((lx) => {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 12), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(lx, 0.14, 0.078);
    headG.add(lens);
  });
  addBox(0.045, 0.012, 0.014, rbyStatusLedMat, 0, 0.18, 0.068, headG, false, false);

  // 묵직한 7-DOF 양팔 + 팔 외곽 흑/적 배선 + 5지 로봇 핸드 (7.5cm 실측 비율 강화!)
  function buildRobotArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.255, 0.06, 0.02);
    chestG.add(shoulder);

    const shCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.125, 18), anodizedSilverMat);
    shCyl.rotation.z = Math.PI / 2;
    shCyl.castShadow = true;
    shoulder.add(shCyl);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.37, 16), matteBlackMat);
    upper.position.set(side * 0.065, -0.16, 0.06);
    upper.rotation.x = -0.36;
    upper.rotation.z = side * 0.16;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(side * 0.11, -0.32, 0.15);
    shoulder.add(elbow);
    const elCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.11, 16), anodizedSilverMat);
    elCyl.rotation.z = Math.PI / 2;
    elCyl.castShadow = true;
    elbow.add(elCyl);
    addBox(0.028, 0.028, 0.008, yellowWarnMat, side * 0.052, 0.01, 0.032, elbow, false, false);

    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.046, 0.36, 16), anodizedSilverMat);
    fore.position.set(0, -0.065, 0.18);
    fore.rotation.x = 1.25;
    fore.castShadow = true;
    elbow.add(fore);

    // 팔 바깥쪽을 따라 내려가는 검정·빨강 외부 배선 하네스 (영상 실측 디테일!)
    const blkHarness = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.05, 0.02, -0.02),
      new THREE.Vector3(side * 0.115, -0.16, 0.06),
      new THREE.Vector3(side * 0.16, -0.31, 0.16),
      new THREE.Vector3(side * 0.145, -0.38, 0.35)
    ]);
    const redHarness = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.06, 0.01, -0.01),
      new THREE.Vector3(side * 0.125, -0.165, 0.07),
      new THREE.Vector3(side * 0.17, -0.32, 0.17),
      new THREE.Vector3(side * 0.152, -0.39, 0.34)
    ]);
    shoulder.add(new THREE.Mesh(new THREE.TubeGeometry(blkHarness, 16, 0.009, 6, false), matteBlackMat));
    shoulder.add(new THREE.Mesh(new THREE.TubeGeometry(redHarness, 16, 0.0055, 6, false), redSafetyMat));

    // 5지 로봇 핸드
    const hand = new THREE.Group();
    hand.position.set(0, -0.135, 0.38);
    elbow.add(hand);
    addBox(0.082, 0.092, 0.105, matteBlackMat, 0, 0, 0, hand);
    for (let f = 0; f < 4; f++) {
      addBox(0.014, 0.017, 0.082, matteBlackMat, -0.030 + f * 0.020, 0.016, 0.086, hand);
    }
    const thumb = addBox(0.017, 0.017, 0.062, matteBlackMat, -side * 0.050, -0.012, 0.046, hand);
    thumb.rotation.y = -side * 0.65;
  }
  buildRobotArm(-1);
  buildRobotArm(+1);

  const rbyHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 1.50, 0.84),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  rbyHit.position.set(0, 0.75, 0.04);
  rby1.add(rbyHit);

  registerInteractable(rbyHit, {
    id: "rby1_panel",
    getPrompt: () => "RB-Y1 상단 버튼·포트 패널 근접 검사",
    onInteract: () => {
      if (callbacks && callbacks.openRby1Modal) callbacks.openRby1Modal();
      return { sfx: "beep" };
    }
  });
  colliders.push({ minX: 2.92, maxX: 3.72, minZ: 4.22, maxZ: 5.02 });

  // 블랙 데스크 ↔ RB-Y1 엄빌리컬 케이블
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.42, 0.68, 3.10),
    new THREE.Vector3(1.75, 0.03, 3.30),
    new THREE.Vector3(2.35, 0.025, 3.85),
    new THREE.Vector3(2.82, 0.025, 4.30),
    new THREE.Vector3(3.15, 0.34, 4.52)
  ]);
  labGroup.add(new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 28, 0.018, 8, false), matteBlackMat));

  // =========================================================================
  // [LAB 1.5] 7.5cm × 7.5cm AprilTag 2×3 A4 실측 시트 (정확히 0.210m × 0.297m!)
  // =========================================================================
  const aprilMat = new THREE.MeshStandardMaterial({ map: tex.aprilTagSheetMap, roughness: 0.78, metalness: 0.02 });
  // 1) RB-Y1 베이스 바로 정면 카펫 위
  const floorTag = new THREE.Mesh(new THREE.PlaneGeometry(0.210, 0.297), aprilMat);
  floorTag.rotation.x = -Math.PI / 2;
  floorTag.rotation.z = -Math.PI * 0.68;
  floorTag.position.set(2.74, 0.007, 4.98);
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

  // 2) 긴 작업 테이블 모서리 위 AprilTag A4 시트
  const deskTag = new THREE.Mesh(new THREE.PlaneGeometry(0.210, 0.297), aprilMat);
  deskTag.rotation.x = -Math.PI / 2;
  deskTag.rotation.z = 0.08;
  deskTag.position.set(3.86, 0.784, 2.18);
  deskTag.receiveShadow = true;
  labGroup.add(deskTag);

  // =========================================================================
  // [LAB 2] 실사 우분투 모니터 ① · 모니터 ② · 화이트 노트북 · VR · 흰/검 PC
  // =========================================================================
  function buildMonitor(x, y, z, rotY, screenTex, parent = labGroup) {
    const mg = new THREE.Group();
    mg.position.set(x, y, z);
    mg.rotation.y = rotY;
    parent.add(mg);
    addBox(0.24, 0.014, 0.18, matteBlackMat, 0, 0.007, 0, mg);
    addBox(0.035, 0.24, 0.025, matteBlackMat, 0, 0.13, -0.04, mg);
    addBox(0.62, 0.36, 0.026, matteBlackMat, 0, 0.31, 0, mg);
    const scr = new THREE.Mesh(
      new THREE.PlaneGeometry(0.58, 0.325),
      new THREE.MeshStandardMaterial({
        map: screenTex,
        emissiveMap: screenTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.58,
        roughness: 0.18
      })
    );
    scr.position.set(0, 0.31, 0.015);
    mg.add(scr);
    return mg;
  }

  const mon1 = buildMonitor(1.06, 0.77, 3.24, Math.PI * 0.5, tex.monitorUbuntuMap);
  registerInteractable(mon1, {
    id: "monitor_ubuntu",
    getPrompt: () => "우분투 ROS2 모니터 ① 로그 확인",
    onInteract: () => ({
      sfx: "beep",
      toast: "💻 [ROS2] /rby1/joint_states 500Hz · AprilTag 7.5cm 캘리브레이션 완료 · SW 홈캠 스트림 연결"
    })
  });

  buildMonitor(2.68, 0.78, 1.98, Math.PI, tex.monitorCodeMap);
  addBox(0.36, 0.004, 0.26, new THREE.MeshStandardMaterial({ color: 0x7b8c7c, roughness: 0.8 }), 2.24, 0.784, 1.88, labGroup, false, true);
  addBox(0.42, 0.016, 0.14, matteBlackMat, 2.74, 0.79, 1.62, labGroup);
  addBox(0.06, 0.022, 0.10, matteBlackMat, 2.42, 0.792, 1.62, labGroup);

  const lapG = new THREE.Group();
  lapG.position.set(3.48, 0.785, 1.80);
  lapG.rotation.y = 0.25;
  labGroup.add(lapG);
  addBox(0.34, 0.014, 0.23, whitePlasticMat, 0, 0.007, 0, lapG);
  const lapLid = addBox(0.34, 0.22, 0.01, whitePlasticMat, 0, 0.115, -0.11, lapG);
  lapLid.rotation.x = -0.22;

  const vrG = new THREE.Group();
  vrG.position.set(3.16, 0.84, 2.16);
  vrG.rotation.y = -0.4;
  labGroup.add(vrG);
  addBox(0.17, 0.095, 0.10, whitePlasticMat, 0, 0, 0, vrG);
  addBox(0.15, 0.075, 0.03, matteBlackMat, 0, 0, -0.055, vrG);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.014, 8, 16, Math.PI), whitePlasticMat);
  strap.rotation.x = Math.PI / 2;
  strap.position.set(0, 0, -0.07);
  vrG.add(strap);

  registerInteractable(vrG, {
    id: "vr_headset",
    getPrompt: () => "VR 헤드셋 조사 (본편 타임라인 리와인드 장비)",
    onInteract: () => ({
      sfx: "beep",
      toast: "🥽 VR 헤드셋: 본편 머더미스터리에서 RB-Y1 ZED-M 녹화본을 되감는 핵심 장비입니다!"
    })
  });

  const wPcG = new THREE.Group();
  wPcG.position.set(1.42, 0, 2.02);
  labGroup.add(wPcG);
  addBox(0.24, 0.48, 0.44, whitePlasticMat, 0, 0.24, 0, wPcG);
  const blueRgbMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x2563eb,
    emissiveIntensity: 1.5,
    transparent: true,
    opacity: 0.78
  });
  addBox(0.012, 0.36, 0.32, blueRgbMat, 0.122, 0.25, 0, wPcG, false, false);
  addBox(0.23, 0.46, 0.46, matteBlackMat, 1.84, 0.23, 1.98, labGroup);

  // =========================================================================
  // [LAB 3] 대형 운송 크레이트 · 삼각대 3대 · SW 홈캠 · 소화기×2 · 스위치/온도조절기 · 바닥 빨간 테이프
  // =========================================================================
  addBox(0.96, 1.38, 1.38, crateMat, 0.58, 0.69, 2.14, labGroup);
  colliders.push({ minX: 0.06, maxX: 1.12, minZ: 1.40, maxZ: 2.86 });

  function buildTripod(x, z, h = 1.15) {
    const tg = new THREE.Group();
    tg.position.set(x, 0, z);
    labGroup.add(tg);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, h * 0.72, 6), matteBlackMat);
      leg.position.set(Math.sin(a) * 0.16, h * 0.32, Math.cos(a) * 0.16);
      leg.rotation.z = -Math.sin(a) * 0.38;
      leg.rotation.x = Math.cos(a) * 0.38;
      tg.add(leg);
    }
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, h * 0.45, 8), matteBlackMat);
    col.position.y = h * 0.80;
    tg.add(col);
    addBox(0.14, 0.035, 0.04, matteBlackMat, 0, h, 0, tg);
  }
  buildTripod(0.45, 0.68, 1.05);
  buildTripod(0.45, 1.10, 0.98);
  buildTripod(5.16, 2.82, 1.42);

  // 남서쪽 램프 상단 흰색 홈캠 (CCTV)
  const camG = new THREE.Group();
  camG.position.set(0.32, 1.96, 7.42);
  camG.rotation.y = Math.PI * 0.25;
  labGroup.add(camG);
  const camPole = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.42, 8), chromeMat);
  camPole.position.set(-0.04, -0.18, 0.04);
  camG.add(camPole);
  const camSphere = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 16), whitePlasticMat);
  camG.add(camSphere);
  const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 12), matteBlackMat);
  camLens.rotation.x = Math.PI / 2;
  camLens.position.z = 0.04;
  camG.add(camLens);
  const camRecLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.008, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  camRecLed.position.set(0.022, 0.022, 0.044);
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
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.36, 18), chromeMat);
    tank.position.y = 0.22;
    tank.castShadow = true;
    fg.add(tank);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 10), matteBlackMat);
    neck.position.y = 0.43;
    fg.add(neck);
  });

  // 온도조절기 & 메인룸 입구 2구 스위치
  addBox(0.022, 0.13, 0.085, whitePlasticMat, 5.49, 1.35, 3.54, labGroup, false, false);
  addBox(0.026, 0.045, 0.055, new THREE.MeshStandardMaterial({ color: 0x1e3a5f, emissive: 0x38bdf8, emissiveIntensity: 0.45 }), 5.488, 1.375, 3.54, labGroup, false, false);

  addBox(0.018, 0.13, 0.095, darkMetalMat, 5.49, 1.24, 5.95, labGroup, false, false);
  const swTopBtn = addBox(0.026, 0.048, 0.062, new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.35 }), 5.484, 1.268, 5.95, labGroup, false, false);
  const swBotBtn = addBox(0.026, 0.048, 0.062, new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.35 }), 5.484, 1.212, 5.95, labGroup, false, false);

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
  const tapeMat = new THREE.MeshBasicMaterial({ color: 0xe11d48 });
  const addTape = (x, z, w, d) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), tapeMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.006, z);
    labGroup.add(m);
  };
  addTape(2.08, 3.45, 0.84, 0.030);
  addTape(2.08, 4.15, 0.84, 0.030);
  addTape(1.66, 3.80, 0.030, 0.72);
  addTape(2.50, 3.80, 0.030, 0.72);
  addTape(4.56, 1.35, 0.38, 0.026);
  addTape(4.75, 1.90, 0.026, 1.12);
  addTape(4.56, 2.45, 0.38, 0.026);

  // =========================================================================
  // [CLUTTER] 실사 그대로 모드 전용 생활 짐 (상단 버튼으로 ON/OFF)
  // =========================================================================
  const openBoxG = new THREE.Group();
  openBoxG.position.set(2.54, 0.47, 7.72);
  openBoxG.rotation.y = 0.22;
  clutterGroup.add(openBoxG);
  addBox(0.46, 0.24, 0.34, cardboardMat, 0, 0.12, 0, openBoxG);
  const flapL = addBox(0.46, 0.012, 0.16, cardboardMat, 0, 0.28, -0.22, openBoxG);
  flapL.rotation.x = 0.65;
  const flapR = addBox(0.46, 0.012, 0.16, cardboardMat, 0, 0.28, 0.22, openBoxG);
  flapR.rotation.x = -0.65;

  const pufferBeigeMat = new THREE.MeshStandardMaterial({ color: 0xbcb5a8, roughness: 0.86 });
  const jacketBlackMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.82 });
  // 푹신한 타원형 패딩/겉옷 표현
  const addSoftGarment = (rx, ry, rz, mat, x, y, z, rotY = 0) => {
    const g = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), mat);
    g.scale.set(rx, ry, rz);
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    g.castShadow = true;
    g.receiveShadow = true;
    clutterGroup.add(g);
  };
  addSoftGarment(0.24, 0.14, 0.40, pufferBeigeMat, 0.64, 0.58, 5.45, 0.12);
  addSoftGarment(0.16, 0.20, 0.18, jacketBlackMat, 0.62, 0.65, 4.98, -0.2);
  addSoftGarment(0.24, 0.11, 0.26, jacketBlackMat, 4.92, 0.56, 7.22, 0.3);
  addSoftGarment(0.22, 0.13, 0.19, jacketBlackMat, 2.74, 0.67, 0.62, 0.0);
  addSoftGarment(0.20, 0.08, 0.26, jacketBlackMat, 5.82, 0.94, 1.55, 0.15);
  addSoftGarment(0.17, 0.08, 0.21, new THREE.MeshStandardMaterial({ color: 0xdce4ec, transparent: true, opacity: 0.72, roughness: 0.32 }), 5.80, 0.94, 1.05, -0.1);

  const bin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.125, 0.30, 20),
    new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.62 })
  );
  bin.position.set(4.95, 0.15, 3.22);
  bin.castShadow = true;
  clutterGroup.add(bin);

  const waterMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.68, roughness: 0.12, envMapIntensity: 1.2 });
  const capBlueMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 });
  const addBottle = (x, y, z) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.20, 12), waterMat);
    b.position.set(x, y + 0.10, z);
    clutterGroup.add(b);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.024, 8), capBlueMat);
    cap.position.set(x, y + 0.21, z);
    clutterGroup.add(cap);
  };
  addBottle(2.56, 0.53, 6.46);
  addBottle(2.78, 0.53, 6.62);
  addBottle(1.18, 0.77, 3.84);
  addBottle(3.68, 0.78, 2.26);

  const tp = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.11, 16), whitePlasticMat);
  tp.position.set(2.67, 0.585, 6.55);
  clutterGroup.add(tp);

  const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.20, 14), matteBlackMat);
  kettle.position.set(1.38, 0.58, 6.82);
  kettle.castShadow = true;
  clutterGroup.add(kettle);
  addSoftGarment(0.18, 0.09, 0.20, pufferBeigeMat, 1.54, 0.54, 6.56, 0.2);
  addBox(0.28, 0.34, 0.16, cardboardMat, 1.12, 0.17, 7.64, clutterGroup);

  addBox(0.08, 0.03, 0.26, whitePlasticMat, 0.72, 0.015, 4.10, clutterGroup, false, true);
  addBox(0.07, 0.03, 0.28, matteBlackMat, 2.10, 0.015, 2.75, clutterGroup, false, true);
  for (let w = 0; w < 4; w++) {
    const cCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.65 + w * 0.12, 0.015, 2.55),
      new THREE.Vector3(2.05 + Math.sin(w * 2) * 0.28, 0.015, 2.95 + w * 0.08),
      new THREE.Vector3(1.38, 0.015, 3.35 + w * 0.18)
    ]);
    clutterGroup.add(new THREE.Mesh(new THREE.TubeGeometry(cCurve, 14, 0.006, 5, false), w % 2 === 0 ? matteBlackMat : whitePlasticMat));
  }

  return {
    labGroup,
    clutterGroup,
    rby1Head: headG,
    rbyStatusLedMat,
    camRecLed
  };
}
