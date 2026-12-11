import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

export function buildPropsLayers(scene, tex, registerInteractable, colliders, callbacks) {
  const labGroup = new THREE.Group();
  labGroup.name = "PROPS_LAB";
  scene.add(labGroup);

  const clutterGroup = new THREE.Group();
  clutterGroup.name = "PROPS_CLUTTER";
  scene.add(clutterGroup);

  // 공용 재질
  const matteBlackMat = new THREE.MeshStandardMaterial({ color: 0x171a20, roughness: 0.45, metalness: 0.35 });
  const anodizedSilverMat = new THREE.MeshStandardMaterial({ color: 0xc8d0da, roughness: 0.28, metalness: 0.82 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x2d333d, roughness: 0.36, metalness: 0.68 });
  const whitePlasticMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.32, metalness: 0.05 });
  const cardboardMat = new THREE.MeshStandardMaterial({ color: 0x9c764e, roughness: 0.88 });
  const crateMat = new THREE.MeshStandardMaterial({ map: tex.crateWoodMap, roughness: 0.84 });
  const yellowWarnMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  const redSafetyMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.94 });

  function addBox(w, h, d, mat, x, y, z, parent) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  // =========================================================================
  // [LAB 1] 중앙 RB-Y1 휴머노이드 로봇 본체 + 상단 인터페이스 패널 + 엄빌리컬 케이블
  // =========================================================================
  const rby1 = new THREE.Group();
  rby1.position.set(3.32, 0, 4.62);
  rby1.rotation.y = -Math.PI * 0.68; // 남서향 (브라운 소파 / TV 쪽을 바라보는 실측 각도)
  labGroup.add(rby1);

  // 접지 그림자
  const rbyShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
    new THREE.MeshBasicMaterial({ map: tex.contactShadowMap, transparent: true, depthWrite: false, opacity: 0.88 })
  );
  rbyShadow.rotation.x = -Math.PI / 2;
  rbyShadow.position.y = 0.005;
  rby1.add(rbyShadow);

  // 모바일 베이스 (블랙 섀시 + 빨간 반사판 + 후면 실버 파워박스)
  addBox(0.76, 0.24, 0.72, matteBlackMat, 0, 0.14, 0, rby1);
  addBox(0.78, 0.04, 0.74, darkMetalMat, 0, 0.26, 0, rby1);
  // 바퀴 하우징 & 붉은 반사 마커
  addBox(0.06, 0.08, 0.03, redSafetyMat, -0.36, 0.10, 0.35, rby1);
  addBox(0.06, 0.08, 0.03, redSafetyMat, 0.36, 0.10, 0.35, rby1);
  // 베이스 위 실버 전원 모듈 + 화이트 멀티탭 (사진 실측 디테일)
  addBox(0.22, 0.14, 0.44, anodizedSilverMat, -0.24, 0.35, -0.10, rby1);
  addBox(0.09, 0.04, 0.26, whitePlasticMat, -0.24, 0.44, -0.08, rby1);

  // 하부 관절 기둥 (허리 리프트 & 틸트 컬럼)
  const lowerTorso = addBox(0.26, 0.56, 0.24, darkMetalMat, 0, 0.54, -0.02, rby1);
  lowerTorso.rotation.x = 0.24;
  // 허리 관절 실버 원통
  const waistCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.32, 16), anodizedSilverMat);
  waistCyl.rotation.z = Math.PI / 2;
  waistCyl.position.set(0, 0.50, -0.04);
  rby1.add(waistCyl);

  // 상체 흉부 섀시 (실버 알루미늄 + 블랙 아머)
  const chestG = new THREE.Group();
  chestG.position.set(0, 0.94, 0.06);
  chestG.rotation.x = 0.16;
  rby1.add(chestG);

  addBox(0.42, 0.36, 0.28, anodizedSilverMat, 0, 0, 0, chestG);
  addBox(0.36, 0.28, 0.30, matteBlackMat, 0, -0.02, 0.01, chestG);

  // RB-Y1 상단 인터페이스 패널 (실측 사진 판독 반영!)
  const panelPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.025, 0.26),
    new THREE.MeshStandardMaterial({ map: tex.rby1PanelMap, roughness: 0.4, metalness: 0.35 })
  );
  panelPlate.position.set(0, 0.19, -0.03);
  chestG.add(panelPlate);

  // 3D 돌출 LUDEC 허브 & 녹색 단자대
  addBox(0.06, 0.032, 0.12, matteBlackMat, -0.11, 0.21, -0.03, chestG);
  addBox(0.14, 0.024, 0.024, new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 }), 0.05, 0.21, -0.09, chestG);

  // 헤드 짐벌 & ZED-M 스테레오 카메라
  const headG = new THREE.Group();
  headG.position.set(0, 0.24, 0.08);
  chestG.add(headG);
  const neckCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.12, 14), anodizedSilverMat);
  neckCyl.position.y = 0.05;
  headG.add(neckCyl);
  const headCam = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 16), anodizedSilverMat);
  headCam.rotation.z = Math.PI / 2;
  headCam.position.set(0, 0.14, 0.02);
  headG.add(headCam);
  // ZED-M 양안 렌즈 + 상태 LED
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x090d14, roughness: 0.1, metalness: 0.9 });
  const rbyStatusLedMat = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: 0x2dd4bf,
    emissiveIntensity: 1.4
  });
  [-0.04, 0.04].forEach((lx) => {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 12), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(lx, 0.14, 0.075);
    headG.add(lens);
  });
  addBox(0.05, 0.012, 0.015, rbyStatusLedMat, 0, 0.19, 0.05, headG);

  // 양팔 7-DOF 매니퓰레이터 + 검정 5지 로봇 핸드
  function buildRobotArm(side) {
    // side: -1 (좌) / +1 (우)
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.25, 0.06, 0.02);
    chestG.add(shoulder);

    // 어깨 실버 관절
    const shCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.12, 16), anodizedSilverMat);
    shCyl.rotation.z = Math.PI / 2;
    shoulder.add(shCyl);

    // 상완
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.34, 14), matteBlackMat);
    upper.position.set(side * 0.06, -0.15, 0.06);
    upper.rotation.x = -0.35;
    upper.rotation.z = side * 0.16;
    shoulder.add(upper);

    // 팔꿈치 실버 하모닉 드라이브 + 노란 경고 삼각형
    const elbow = new THREE.Group();
    elbow.position.set(side * 0.10, -0.30, 0.14);
    shoulder.add(elbow);
    const elCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.10, 14), anodizedSilverMat);
    elCyl.rotation.z = Math.PI / 2;
    elbow.add(elCyl);
    addBox(0.025, 0.025, 0.008, yellowWarnMat, side * 0.048, 0.01, 0.03, elbow);

    // 전완 (앞으로 뻗은 포즈)
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.32, 14), anodizedSilverMat);
    fore.position.set(0, -0.06, 0.16);
    fore.rotation.x = 1.25;
    elbow.add(fore);

    // 손목 & 검정 5지 로봇 핸드
    const hand = new THREE.Group();
    hand.position.set(0, -0.12, 0.34);
    elbow.add(hand);
    addBox(0.075, 0.085, 0.095, matteBlackMat, 0, 0, 0, hand);
    for (let f = 0; f < 4; f++) {
      addBox(0.013, 0.016, 0.072, matteBlackMat, -0.028 + f * 0.018, 0.015, 0.078, hand);
    }
    const thumb = addBox(0.016, 0.016, 0.055, matteBlackMat, -side * 0.046, -0.01, 0.042, hand);
    thumb.rotation.y = -side * 0.65;
  }
  buildRobotArm(-1);
  buildRobotArm(+1);

  // RB-Y1 전체 히트박스 → 상단 패널 검사 모달 오픈
  const rbyHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.88, 1.48, 0.88),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  rbyHit.position.set(0, 0.74, 0.04);
  rby1.add(rbyHit);

  registerInteractable(rbyHit, {
    id: "rby1_panel",
    getPrompt: () => "RB-Y1 상단 버튼·포트 패널 근접 검사",
    onInteract: () => {
      if (callbacks && callbacks.openRby1Modal) callbacks.openRby1Modal();
      return { sfx: "beep" };
    }
  });
  colliders.push({ minX: 2.86, maxX: 3.78, minZ: 4.16, maxZ: 5.08 });

  // 블랙 데스크 ↔ RB-Y1 굵은 검은색 엄빌리컬 케이블
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.42, 0.68, 3.10),
    new THREE.Vector3(1.75, 0.03, 3.30),
    new THREE.Vector3(2.35, 0.025, 3.85),
    new THREE.Vector3(2.82, 0.025, 4.30),
    new THREE.Vector3(3.15, 0.34, 4.52)
  ]);
  const umbilical = new THREE.Mesh(
    new THREE.TubeGeometry(cableCurve, 28, 0.018, 8, false),
    matteBlackMat
  );
  labGroup.add(umbilical);

  // =========================================================================
  // [LAB 2] 모니터 ①(우분투) · 모니터 ② · 화이트 노트북 · VR 헤드셋 · 흰/검 PC 본체
  // =========================================================================
  function buildMonitor(x, y, z, rotY, screenTex, parent = labGroup) {
    const mg = new THREE.Group();
    mg.position.set(x, y, z);
    mg.rotation.y = rotY;
    parent.add(mg);
    addBox(0.24, 0.014, 0.18, matteBlackMat, 0, 0.007, 0, mg); // 받침대
    addBox(0.035, 0.24, 0.025, matteBlackMat, 0, 0.13, -0.04, mg); // 기둥
    addBox(0.62, 0.36, 0.026, matteBlackMat, 0, 0.31, 0, mg); // 베젤
    const scr = new THREE.Mesh(
      new THREE.PlaneGeometry(0.58, 0.325),
      new THREE.MeshStandardMaterial({
        map: screenTex,
        emissiveMap: screenTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.52,
        roughness: 0.22
      })
    );
    scr.position.set(0, 0.31, 0.015);
    mg.add(scr);
    return mg;
  }

  // 모니터 ① (블랙 데스크, 동쪽 의자 방향을 바라봄)
  const mon1 = buildMonitor(1.06, 0.77, 3.24, Math.PI * 0.5, tex.monitorUbuntuMap);
  registerInteractable(mon1, {
    id: "monitor_ubuntu",
    getPrompt: () => "우분투 ROS2 모니터 ① 로그 확인",
    onInteract: () => ({
      sfx: "beep",
      toast: "💻 [ROS2] /rby1/joint_states 500Hz 정상 · ZED-M 스테레오 대기 · SW 홈캠 스트림 연결"
    })
  });

  // 모니터 ② (긴 작업 테이블 중앙, 북쪽 의자 방향을 바라봄)
  buildMonitor(2.68, 0.78, 1.98, Math.PI, tex.monitorCodeMap);
  // 키보드 & 마우스 & 세이지그린 데스크매트 (긴 작업 테이블)
  addBox(0.36, 0.004, 0.26, new THREE.MeshStandardMaterial({ color: 0x7b8c7c, roughness: 0.8 }), 2.24, 0.784, 1.88, labGroup);
  addBox(0.42, 0.016, 0.14, matteBlackMat, 2.74, 0.79, 1.62, labGroup);
  addBox(0.06, 0.022, 0.10, matteBlackMat, 2.42, 0.792, 1.62, labGroup);

  // 화이트 노트북 (긴 작업 테이블 동쪽)
  const lapG = new THREE.Group();
  lapG.position.set(3.52, 0.785, 1.84);
  lapG.rotation.y = 0.25;
  labGroup.add(lapG);
  addBox(0.34, 0.014, 0.23, whitePlasticMat, 0, 0.007, 0, lapG);
  const lapLid = addBox(0.34, 0.22, 0.01, whitePlasticMat, 0, 0.115, -0.11, lapG);
  lapLid.rotation.x = -0.22;

  // 화이트 VR 헤드셋 (긴 작업 테이블 남동쪽, 메타 퀘스트 실루엣)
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

  // 흰색 PC 본체 (파란 내부 RGB 팬 발광!) + 검정 PC 본체 (긴 작업 테이블 서쪽 끝 바닥)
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
  addBox(0.012, 0.36, 0.32, blueRgbMat, 0.122, 0.25, 0, wPcG);
  // 검정 PC 본체 (테이블 바로 아래)
  addBox(0.23, 0.46, 0.46, matteBlackMat, 1.84, 0.23, 1.98, labGroup);

  // =========================================================================
  // [LAB 3] 대형 운송 크레이트(통창 ① 앞) · 삼각대 3개 · 남서 홈캠(CCTV) · 소화기×2 · 스위치/온도조절기 · 빨간 테이프
  // =========================================================================
  // 대형 운송 크레이트 (x=0.58, z=2.14, 폭 0.96m × 깊이 1.38m × 높이 1.38m)
  addBox(0.96, 1.38, 1.38, crateMat, 0.58, 0.69, 2.14, labGroup);
  colliders.push({ minX: 0.06, maxX: 1.12, minZ: 1.40, maxZ: 2.86 });

  // 카메라 삼각대 빌더 (북서 창가 2대 + 동쪽 하부장 앞 1대)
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
    addBox(0.14, 0.035, 0.04, matteBlackMat, 0, h, 0, tg); // 카메라 바
  }
  buildTripod(0.45, 0.68, 1.05);
  buildTripod(0.45, 1.10, 0.98);
  buildTripod(5.16, 2.82, 1.42); // 하부장 남쪽 앞 삼각대

  // 남서쪽 크리스탈 램프 상단 흰색 홈캠(CCTV) — x=0.28, z=7.46, y=1.96!
  const camG = new THREE.Group();
  camG.position.set(0.32, 1.96, 7.42);
  camG.rotation.y = Math.PI * 0.25;
  labGroup.add(camG);
  const camPole = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.42, 8), chromeMat);
  camPole.position.set(-0.04, -0.18, 0.04);
  camG.add(camPole);
  const camSphere = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 14), whitePlasticMat);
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

  // 크롬 소화기 2대 (현관 입구 북쪽 바닥, x=5.32, z=3.78 & 4.04)
  [3.78, 4.04].forEach((fz) => {
    const fg = new THREE.Group();
    fg.position.set(5.32, 0, fz);
    labGroup.add(fg);
    addBox(0.18, 0.04, 0.18, whitePlasticMat, 0, 0.02, 0, fg);
    addBox(0.02, 0.06, 0.12, redSafetyMat, -0.092, 0.04, 0, fg); // 소화기 표시
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.36, 16), chromeMat);
    tank.position.y = 0.22;
    fg.add(tank);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 10), matteBlackMat);
    neck.position.y = 0.43;
    fg.add(neck);
  });

  // 동쪽 벽 LCD 온도조절기 (x=5.49, z=3.54, y=1.35)
  addBox(0.022, 0.13, 0.085, whitePlasticMat, 5.49, 1.35, 3.54, labGroup);
  addBox(0.026, 0.045, 0.055, new THREE.MeshStandardMaterial({ color: 0x1e3a5f, emissive: 0x38bdf8, emissiveIntensity: 0.4 }), 5.488, 1.375, 3.54, labGroup);

  // 동쪽 벽 메인룸 입구 2구 스위치 (현관문에서 들어와 왼쪽 = 남쪽 벽, x=5.49, z=5.95, y=1.24)
  const swPlate = addBox(0.018, 0.13, 0.095, darkMetalMat, 5.49, 1.24, 5.95, labGroup);
  const swTopBtn = addBox(0.026, 0.048, 0.062, new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.35 }), 5.484, 1.268, 5.95, labGroup);
  const swBotBtn = addBox(0.026, 0.048, 0.062, new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.35 }), 5.484, 1.212, 5.95, labGroup);
  void swPlate;

  registerInteractable(swTopBtn, {
    id: "wall_sw_top",
    getPrompt: () => "입구 위 버튼 — 샹들리에 & 하부장 스포트라이트 토글",
    onInteract: () => {
      if (callbacks && callbacks.toggleTopLight) return callbacks.toggleTopLight();
      return { sfx: "click" };
    }
  });
  registerInteractable(swBotBtn, {
    id: "wall_sw_bottom",
    getPrompt: () => "입구 아래 버튼 — 우물천장 ①·② 메인등 토글",
    onInteract: () => {
      if (callbacks && callbacks.toggleBottomLight) return callbacks.toggleBottomLight();
      return { sfx: "click" };
    }
  });

  // 바닥 빨간 안전 테이프 (사무용 의자 옆 네모 구역 + 바스툴 옆 점선)
  const tapeMat = new THREE.MeshBasicMaterial({ color: 0xe11d48 });
  const addTape = (x, z, w, d) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), tapeMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.006, z);
    labGroup.add(m);
  };
  // 데스크 앞 사각형
  addTape(2.08, 3.45, 0.84, 0.032);
  addTape(2.08, 4.15, 0.84, 0.032);
  addTape(1.66, 3.80, 0.032, 0.72);
  addTape(2.50, 3.80, 0.032, 0.72);
  // 동쪽 바스툴 앞 마커
  addTape(4.56, 1.35, 0.38, 0.028);
  addTape(4.75, 1.90, 0.028, 1.12);
  addTape(4.56, 2.45, 0.38, 0.028);

  // =========================================================================
  // [CLUTTER] 실사 그대로 모드 전용 생활 짐 (버튼 하나로 ON/OFF 즉시 전환!)
  // =========================================================================
  // 1. 긴 베이지 벤치 위 열린 택배 박스
  const openBoxG = new THREE.Group();
  openBoxG.position.set(2.54, 0.47, 7.72);
  openBoxG.rotation.y = 0.22;
  clutterGroup.add(openBoxG);
  addBox(0.46, 0.24, 0.34, cardboardMat, 0, 0.12, 0, openBoxG);
  const flapL = addBox(0.46, 0.012, 0.16, cardboardMat, 0, 0.28, -0.22, openBoxG);
  flapL.rotation.x = 0.65;
  const flapR = addBox(0.46, 0.012, 0.16, cardboardMat, 0, 0.28, 0.22, openBoxG);
  flapR.rotation.x = -0.65;

  // 2. 패딩 & 검정 겉옷들 (브라운 소파 · 크림 1인 소파 ① · 북쪽 의자 2 · 대리석 하부장 위)
  const pufferBeigeMat = new THREE.MeshStandardMaterial({ color: 0xbcb5a8, roughness: 0.85 });
  const jacketBlackMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.82 });
  // 브라운 소파 위 푹신한 그레이 베이지 패딩 + 검정 백팩
  addBox(0.44, 0.24, 0.78, pufferBeigeMat, 0.64, 0.60, 5.45, clutterGroup);
  addBox(0.28, 0.36, 0.32, jacketBlackMat, 0.62, 0.66, 4.98, clutterGroup);
  // 크림 소파 ① 위 검정 점퍼
  addBox(0.46, 0.18, 0.52, jacketBlackMat, 4.92, 0.56, 7.22, clutterGroup);
  // 북쪽 의자 2 위 검정 패딩
  addBox(0.44, 0.24, 0.36, jacketBlackMat, 2.74, 0.68, 0.62, clutterGroup);
  // 대리석 하부장 위 검정 겉옷 & 비닐
  addBox(0.38, 0.14, 0.52, jacketBlackMat, 5.82, 0.95, 1.55, clutterGroup);
  addBox(0.32, 0.14, 0.42, new THREE.MeshStandardMaterial({ color: 0xd8dfe6, transparent: true, opacity: 0.72, roughness: 0.35 }), 5.80, 0.95, 1.05, clutterGroup);

  // 3. 갈색 가죽 원형 휴지통 (하부장 앞, x=4.95, z=3.22)
  const bin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.125, 0.30, 18),
    new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.65 })
  );
  bin.position.set(4.95, 0.15, 3.22);
  clutterGroup.add(bin);

  // 4. 생수병 · 두루마리 휴지 · 검정 탁자 위 전기포트 & 쇼핑백
  const waterMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.68, roughness: 0.15 });
  const capBlueMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 });
  const addBottle = (x, y, z) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.20, 10), waterMat);
    b.position.set(x, y + 0.10, z);
    clutterGroup.add(b);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.025, 8), capBlueMat);
    cap.position.set(x, y + 0.21, z);
    clutterGroup.add(cap);
  };
  addBottle(2.56, 0.53, 6.46); // 원형 유리탁자
  addBottle(2.78, 0.53, 6.62);
  addBottle(1.18, 0.77, 3.84); // 블랙 데스크
  addBottle(3.86, 0.78, 2.26); // 긴 작업 테이블
  // 원형 유리탁자 위 두루마리 휴지
  const tp = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.11, 14), whitePlasticMat);
  tp.position.set(2.67, 0.585, 6.55);
  clutterGroup.add(tp);
  // 검정 사각탁자 위 전기포트 & 옷가지 & 쇼핑백
  const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.20, 12), matteBlackMat);
  kettle.position.set(1.38, 0.58, 6.82);
  clutterGroup.add(kettle);
  addBox(0.32, 0.14, 0.38, pufferBeigeMat, 1.54, 0.55, 6.56, clutterGroup);
  addBox(0.28, 0.34, 0.16, cardboardMat, 1.12, 0.17, 7.64, clutterGroup); // 남서 쇼핑백

  // 5. 바닥 멀티탭 & 엉킨 전선 뭉치 (기둥 콘센트 아래 + 긴 테이블 남쪽 바닥)
  addBox(0.08, 0.03, 0.26, whitePlasticMat, 0.72, 0.015, 4.10, clutterGroup);
  addBox(0.07, 0.03, 0.28, matteBlackMat, 2.10, 0.015, 2.75, clutterGroup);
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
