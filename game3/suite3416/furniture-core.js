import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

// 고세그먼트 부드러운 곡면 쿠션/가구 빌더 (v3: 저폴리곤 각진 면 완전 제거!)
export function createSmoothRoundedBox(w, h, d, radius = 0.045, bevelSegs = 2, curveSegs = 4) {
  const r = Math.min(radius, w * 0.42, h * 0.42, d * 0.42);
  const shape = new THREE.Shape();
  const hw = w / 2 - r;
  const hh = h / 2 - r;
  shape.moveTo(-hw, -h / 2);
  shape.lineTo(hw, -h / 2);
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -hh);
  shape.lineTo(w / 2, hh);
  shape.quadraticCurveTo(w / 2, h / 2, hw, h / 2);
  shape.lineTo(-hw, h / 2);
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, hh);
  shape.lineTo(-w / 2, -hh);
  shape.quadraticCurveTo(-w / 2, -h / 2, -hw, -h / 2);

  const depthInner = Math.max(0.005, d - r * 2);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: depthInner,
    bevelEnabled: true,
    bevelSegments: bevelSegs,
    steps: 1,
    bevelSize: r,
    bevelThickness: r,
    curveSegments: curveSegs
  });
  geom.center();
  geom.computeVertexNormals();
  return geom;
}

export function buildCoreFurniture(scene, tex, registerInteractable, colliders) {
  const coreGroup = new THREE.Group();
  coreGroup.name = "FURNITURE_CORE";
  scene.add(coreGroup);

  // v3: 파란 반사 변색을 완전히 잡은 짙은 블랙/우드/패브릭 PBR 재질
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x221814, roughness: 0.44, metalness: 0.05, envMapIntensity: 0.35 });
  const blackGlossMat = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.28, metalness: 0.06, envMapIntensity: 0.36 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf4, roughness: 0.16, metalness: 0.92, envMapIntensity: 1.15 });
  const blackMarbleMat = new THREE.MeshStandardMaterial({ map: tex.blackMarbleMap, roughness: 0.18, metalness: 0.08, envMapIntensity: 0.65 });
  const brownSofaMat = new THREE.MeshStandardMaterial({ color: 0x5c4f45, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.22 });
  const creamLeatherMat = new THREE.MeshStandardMaterial({ color: 0xd9ceba, roughness: 0.68, metalness: 0.0, envMapIntensity: 0.28 });
  const beigeBenchMat = new THREE.MeshStandardMaterial({ color: 0xa09178, roughness: 0.86, metalness: 0.0, envMapIntensity: 0.22 });
  const velvetChairMat = new THREE.MeshStandardMaterial({ color: 0xdcd1bc, roughness: 0.85, metalness: 0.0, envMapIntensity: 0.22 });
  const clothIvoryMat = new THREE.MeshStandardMaterial({ color: 0xe4ddd2, roughness: 0.90, metalness: 0.0, envMapIntensity: 0.20 });

  const silverArtMat = new THREE.MeshStandardMaterial({
    map: tex.silverArtMap,
    bumpMap: tex.silverArtBump,
    bumpScale: 0.015,
    color: 0xf4eee4,
    roughness: 0.36,
    metalness: 0.38,
    envMapIntensity: 0.95
  });

  const glassTableMat = new THREE.MeshStandardMaterial({
    color: 0xdcebf4,
    roughness: 0.08,
    metalness: 0.12,
    envMapIntensity: 0.95,
    transparent: true,
    opacity: 0.40
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    map: tex.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.68
  });

  function addBox(w, h, d, mat, x, y, z, parent = coreGroup, cast = true, recv = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  function addRounded(w, h, d, r, mat, x, y, z, parent = coreGroup, cast = true, recv = true) {
    const m = new THREE.Mesh(createSmoothRoundedBox(w, h, d, r), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  function addContactShadow(x, z, w, d, rotY = 0) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, d), shadowMat);
    s.rotation.x = -Math.PI / 2;
    s.rotation.z = -rotY;
    s.position.set(x, 0.004, z);
    coreGroup.add(s);
  }

  // =========================================================================
  // 1. 남쪽 3분할 은빛 TV 아트월 (v3 버그 수정: 은빛 패널 4장 방 안쪽 -Z로 정상 돌출!)
  // =========================================================================
  const artG = new THREE.Group();
  artG.position.set(2.70, 1.32, 8.53);
  coreGroup.add(artG);

  // 짙은 에스프레소 외곽 프레임 (깊이 0.05m: z=-0.025..+0.025)
  addBox(2.96, 2.52, 0.05, darkWoodMat, 0, 0, 0, artG, false, true);
  // 3분할 은빛 아트월 패널 4장 (방 안쪽 -Z 면으로 돌출: z=-0.032, 앞면=-0.044!)
  addBox(0.62, 2.34, 0.024, silverArtMat, -1.07, 0, -0.032, artG, false, true);
  addBox(1.36, 0.88, 0.024, silverArtMat, 0, 0.72, -0.032, artG, false, true);
  addBox(1.36, 0.38, 0.024, silverArtMat, 0, -0.98, -0.032, artG, false, true);
  addBox(0.62, 2.34, 0.024, silverArtMat, 1.07, 0, -0.032, artG, false, true);

  // 대형 65" TV (은빛 패널보다 방 안쪽 -Z로 배치)
  addBox(1.46, 0.84, 0.044, blackGlossMat, 0, -0.18, -0.068, artG, true, true);
  const tvScreenMat = new THREE.MeshStandardMaterial({
    map: tex.tvStandbyMap,
    emissive: 0x000000,
    emissiveMap: tex.tvCctvMap,
    emissiveIntensity: 0.0,
    roughness: 0.14,
    metalness: 0.15,
    envMapIntensity: 0.65
  });
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.40, 0.78), tvScreenMat);
  tvScreen.rotation.y = Math.PI;
  tvScreen.position.set(0, -0.18, -0.092);
  artG.add(tvScreen);

  let tvCctvOn = false;
  registerInteractable(tvScreen, {
    id: "main_tv",
    getPrompt: () => tvCctvOn ? "TV 대기모드로 끄기" : "TV 켜기 (남서 홈캠 CCTV 피드 확인)",
    onInteract: () => {
      tvCctvOn = !tvCctvOn;
      tvScreenMat.map = tvCctvOn ? tex.tvCctvMap : tex.tvStandbyMap;
      tvScreenMat.emissive.setHex(tvCctvOn ? 0x6ee7b7 : 0x000000);
      tvScreenMat.emissiveIntensity = tvCctvOn ? 0.65 : 0.0;
      tvScreenMat.needsUpdate = true;
      return {
        sfx: "beep",
        toast: tvCctvOn
          ? "📺 TV ON: 남서쪽 램프 상단 홈캠(CAM-01) 실시간 피드가 연결되었습니다."
          : "📺 TV 대기 모드로 전환했습니다."
      };
    }
  });

  addBox(1.38, 0.26, 0.32, blackGlossMat, 2.70, 0.13, 8.32);

  // 긴 베이지 벤치 (v3 실측 교정: 낮고 슬림한 좌판 상단 0.41m)
  const benchG = new THREE.Group();
  benchG.position.set(2.74, 0, 7.78);
  coreGroup.add(benchG);
  addContactShadow(2.74, 7.78, 2.38, 0.86);
  addRounded(2.00, 0.16, 0.54, 0.048, beigeBenchMat, 0, 0.33, 0, benchG);
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.54, 48), beigeBenchMat);
  armL.rotation.x = Math.PI / 2;
  armL.position.set(-1.02, 0.43, 0);
  armL.castShadow = true;
  benchG.add(armL);
  const armR = armL.clone();
  armR.position.x = 1.02;
  benchG.add(armR);
  [[-0.92, -0.20], [-0.92, 0.20], [0.92, -0.20], [0.92, 0.20]].forEach(([lx, lz]) => {
    addBox(0.05, 0.26, 0.05, darkWoodMat, lx, 0.13, lz, benchG);
  });
  colliders.push({ minX: 1.60, maxX: 3.88, minZ: 7.46, maxZ: 8.55 });

  // 공기청정기
  const apG = new THREE.Group();
  apG.position.set(4.16, 0, 7.98);
  coreGroup.add(apG);
  const apBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.17, 0.56, 56),
    new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.34 })
  );
  apBody.position.y = 0.28;
  apBody.castShadow = true;
  apBody.receiveShadow = true;
  apG.add(apBody);
  const apTop = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.02, 56), blackGlossMat);
  apTop.position.y = 0.565;
  apG.add(apTop);
  const apRing = new THREE.Mesh(
    new THREE.RingGeometry(0.082, 0.118, 48),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
  );
  apRing.rotation.x = -Math.PI / 2;
  apRing.position.y = 0.578;
  apG.add(apRing);

  // =========================================================================
  // 2. 남서쪽 코너 — 브라운 3인용 소파 (v3 교정: 길이 2.12m, 등받이 0.72m로 창틀 0.66m와 완벽 정렬!)
  // =========================================================================
  const sofaG = new THREE.Group();
  sofaG.position.set(0.56, 0, 5.95);
  coreGroup.add(sofaG);
  addContactShadow(0.56, 5.95, 1.12, 2.32);
  addRounded(0.84, 0.22, 2.12, 0.036, brownSofaMat, 0, 0.19, 0, sofaG);
  addRounded(0.20, 0.58, 2.12, 0.048, brownSofaMat, -0.33, 0.42, 0, sofaG);
  addRounded(0.84, 0.50, 0.17, 0.045, brownSofaMat, 0, 0.30, -0.98, sofaG);
  addRounded(0.84, 0.50, 0.17, 0.045, brownSofaMat, 0, 0.30, 0.98, sofaG);
  for (let i = -1; i <= 1; i++) {
    addRounded(0.66, 0.135, 0.59, 0.048, brownSofaMat, 0.08, 0.37, i * 0.60, sofaG);
    const bc = addRounded(0.17, 0.32, 0.58, 0.055, brownSofaMat, -0.17, 0.56, i * 0.60, sofaG);
    bc.rotation.z = 0.12;
  }
  colliders.push({ minX: 0.05, maxX: 1.04, minZ: 4.82, maxZ: 7.08 });

  // 남서 크리스탈 플로어 램프
  const lampG = new THREE.Group();
  lampG.position.set(0.26, 0, 7.36);
  coreGroup.add(lampG);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.04, 48), chromeMat);
  lampBase.position.y = 0.02;
  lampG.add(lampBase);
  const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.54, 28), chromeMat);
  lampPole.position.y = 0.79;
  lampG.add(lampPole);
  const glassBlockMat = new THREE.MeshStandardMaterial({
    color: 0xf2f7fc,
    roughness: 0.10,
    metalness: 0.15,
    envMapIntensity: 1.1,
    transparent: true,
    opacity: 0.76
  });
  for (let b = 0; b < 6; b++) {
    const blk = new THREE.Mesh(createSmoothRoundedBox(0.095, 0.105, 0.095, 0.014, 3, 4), glassBlockMat);
    blk.position.y = 0.24 + b * 0.17;
    blk.rotation.y = b * 0.35;
    lampG.add(blk);
  }
  const lampShadeMat = new THREE.MeshStandardMaterial({
    color: 0xfaf4e6,
    emissive: 0xffc875,
    emissiveIntensity: 0.95,
    roughness: 0.78,
    side: THREE.DoubleSide
  });
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.32, 48, 1, true), lampShadeMat);
  lampShade.position.y = 1.54;
  lampG.add(lampShade);

  // v10 실측 축소 남서 코너 사이드 테이블 (0.56 × 0.48 × 0.56m)
  addBox(0.56, 0.036, 0.48, blackGlossMat, 0.42, 0.56, 8.20);
  [[0.18, 8.00], [0.18, 8.40], [0.66, 8.00], [0.66, 8.40]].forEach(([lx, lz]) => {
    addBox(0.032, 0.545, 0.032, darkWoodMat, lx, 0.2725, lz);
  });
  colliders.push({ minX: 0.12, maxX: 0.72, minZ: 7.92, maxZ: 8.52 });

  // 브라운 소파 앞 검정 사각 테이블 (깊은 검정!)
  addContactShadow(1.46, 6.62, 0.72, 0.88);
  addRounded(0.56, 0.038, 0.74, 0.010, blackGlossMat, 1.46, 0.44, 6.62);
  addBox(0.52, 0.022, 0.68, glassTableMat, 1.46, 0.17, 6.62, coreGroup, false, true);
  [[1.20, 6.28], [1.20, 6.96], [1.72, 6.28], [1.72, 6.96]].forEach(([lx, lz]) => {
    addBox(0.028, 0.43, 0.028, chromeMat, lx, 0.215, lz);
  });
  colliders.push({ minX: 1.14, maxX: 1.78, minZ: 6.22, maxZ: 7.02 });

  // =========================================================================
  // 3. v10 슬림 테일러드 크림 1인 소파 ①·② (0.68×0.68m · 얇은 6.8cm 팔걸이 & 8.5cm 등받이!) & 원형 유리탁자
  // =========================================================================
  function createCreamArmchair(x, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    coreGroup.add(g);
    addContactShadow(x, z, 0.84, 0.84, rotY);

    // 슬림 하부 프레임 + 날렵한 좌판 쿠션
    addRounded(0.66, 0.13, 0.66, 0.022, creamLeatherMat, 0, 0.225, 0, g);
    addRounded(0.54, 0.105, 0.58, 0.026, creamLeatherMat, 0, 0.34, 0.03, g);
    // 얇고 각 잡힌 리클라인 등받이 (두께 8.5cm!)
    const back = addRounded(0.66, 0.46, 0.085, 0.022, creamLeatherMat, 0, 0.56, -0.285, g);
    back.rotation.x = -0.15;
    // 얇은 사이드 팔걸이 패널 (두께 6.8cm!)
    addRounded(0.068, 0.34, 0.64, 0.018, creamLeatherMat, -0.305, 0.39, 0.01, g);
    addRounded(0.068, 0.34, 0.64, 0.018, creamLeatherMat,  0.305, 0.39, 0.01, g);
    // 슬림 다크우드 4개 다리
    [[-0.28, -0.26], [0.28, -0.26], [-0.28, 0.26], [0.28, 0.26]].forEach(([lx, lz]) => {
      addBox(0.036, 0.16, 0.036, darkWoodMat, lx, 0.08, lz, g);
    });
    colliders.push({ minX: x - 0.35, maxX: x + 0.35, minZ: z - 0.35, maxZ: z + 0.35 });
  }

  createCreamArmchair(4.92, 7.22, -Math.PI * 0.46);
  createCreamArmchair(3.56, 6.20, -Math.PI * 0.66);

  const roundG = new THREE.Group();
  roundG.position.set(2.66, 0, 6.56);
  coreGroup.add(roundG);
  addContactShadow(2.66, 6.56, 0.62, 0.62);
  const rtTop = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.015, 56), glassTableMat);
  rtTop.position.y = 0.51;
  roundG.add(rtTop);
  const rtRim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.008, 16, 56), chromeMat);
  rtRim.rotation.x = Math.PI / 2;
  rtRim.position.y = 0.51;
  roundG.add(rtRim);
  const rtStem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.49, 32), chromeMat);
  rtStem.position.y = 0.245;
  rtStem.castShadow = true;
  roundG.add(rtStem);
  const rtFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.020, 48), chromeMat);
  rtFoot.position.y = 0.010;
  roundG.add(rtFoot);

  // =========================================================================
  // 4. 북쪽 작업존 — v16 실사 비례(1000014539): 흰 큰 책상 북벽 밀착(Z=1.56) + 뒤 의자 3개(Z=0.34) 사이 0.52m 보행 통로 유지!
  // =========================================================================
  addContactShadow(3.04, 1.56, 2.50, 1.08);
  addBox(2.34, 0.048, 0.90, darkWoodMat, 3.04, 0.892, 1.56);
  addRounded(2.36, 0.024, 0.92, 0.008, clothIvoryMat, 3.04, 0.918, 1.56); // 상판 최상면 = 0.930m!
  addBox(0.02, 0.24, 0.92, clothIvoryMat, 1.86, 0.80, 1.56);
  addBox(0.02, 0.24, 0.92, clothIvoryMat, 4.22, 0.80, 1.56);
  addBox(2.36, 0.14, 0.02, clothIvoryMat, 3.04, 0.85, 1.10);
  addBox(2.36, 0.14, 0.02, clothIvoryMat, 3.04, 0.85, 2.02);
  [[1.96, 1.18], [1.96, 1.94], [4.12, 1.18], [4.12, 1.94]].forEach(([lx, lz]) => {
    addBox(0.052, 0.87, 0.052, chromeMat, lx, 0.435, lz);
  });
  colliders.push({ minX: 1.84, maxX: 4.24, minZ: 1.10, maxZ: 2.02 });

  // 북벽 완전 밀착 벨벳 의자 3개 (Z = 0.34, maxZ=0.58 -> 앞 흰 책상 minZ=1.10과 사이 0.52m 보행 가능!)
  [2.06, 2.86, 3.66].forEach((cx) => {
    const cg = new THREE.Group();
    cg.position.set(cx, 0, 0.34);
    coreGroup.add(cg);
    addContactShadow(cx, 0.34, 0.58, 0.52);
    addRounded(0.48, 0.085, 0.44, 0.030, velvetChairMat, 0, 0.44, 0, cg);
    addRounded(0.48, 0.42, 0.075, 0.030, velvetChairMat, 0, 0.70, -0.20, cg);
    addBox(0.038, 0.21, 0.40, darkWoodMat, -0.23, 0.55, 0, cg);
    addBox(0.038, 0.21, 0.40, darkWoodMat, 0.23, 0.55, 0, cg);
    [[-0.21, -0.18], [0.21, -0.18], [-0.21, 0.18], [0.21, 0.18]].forEach(([lx, lz]) => {
      addBox(0.036, 0.43, 0.036, darkWoodMat, lx, 0.215, lz, cg);
    });
  });
  colliders.push({ minX: 1.74, maxX: 3.98, minZ: 0.10, maxZ: 0.58 });

  // v4 실측 원복 블랙 데스크: 돌출 기둥(x=0..0.46)에 나란히 남북 방향 밀착 (w=0.74 × d=1.42)!
  // 위치: x=0.88 (0.51..1.25), z=3.70 (2.99..4.41) — 남단 서랍장 · 북단 우분투 모니터 · 동쪽 사무용 의자!
  addContactShadow(0.88, 3.70, 0.90, 1.60);
  addRounded(0.74, 0.055, 1.42, 0.012, blackGlossMat, 0.88, 0.735, 3.70);
  addBox(0.70, 0.035, 0.045, chromeMat, 0.88, 0.025, 3.03);
  addBox(0.70, 0.035, 0.045, chromeMat, 0.88, 0.025, 4.37);
  [[0.55, 3.03], [1.21, 3.03], [0.55, 4.37], [1.21, 4.37]].forEach(([lx, lz]) => {
    addBox(0.042, 0.71, 0.042, chromeMat, lx, 0.355, lz);
  });
  // v10: 검은 책상 아래 없던 통 박스 완전 제거 (깔끔한 개방 하부!)
  colliders.push({ minX: 0.50, maxX: 1.26, minZ: 2.97, maxZ: 4.43 });

  // 블랙 메쉬 사무용 의자 (데스크 동쪽 앞, x=1.68, z=3.54 — 서쪽 데스크/모니터 바라봄)
  const offChairG = new THREE.Group();
  offChairG.position.set(1.68, 0, 3.68);
  offChairG.rotation.y = -Math.PI * 0.55;
  coreGroup.add(offChairG);
  const meshBlkMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.74, metalness: 0.05, envMapIntensity: 0.25 });
  for (let i = 0; i < 5; i++) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.030, 0.30), chromeMat);
    const a = (i / 5) * Math.PI * 2;
    leg.position.set(Math.sin(a) * 0.13, 0.045, Math.cos(a) * 0.13);
    leg.rotation.y = a;
    offChairG.add(leg);
  }
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.37, 32), chromeMat);
  piston.position.y = 0.23;
  offChairG.add(piston);
  addRounded(0.48, 0.08, 0.46, 0.030, meshBlkMat, 0, 0.45, 0, offChairG);
  addRounded(0.44, 0.52, 0.06, 0.026, meshBlkMat, 0, 0.76, -0.22, offChairG);
  addRounded(0.26, 0.13, 0.05, 0.022, meshBlkMat, 0, 1.09, -0.21, offChairG);
  addRounded(0.055, 0.038, 0.26, 0.015, meshBlkMat, -0.27, 0.65, 0, offChairG);
  addRounded(0.055, 0.038, 0.26, 0.015, meshBlkMat, 0.27, 0.65, 0, offChairG);
  colliders.push({ minX: 1.42, maxX: 1.94, minZ: 3.42, maxZ: 3.94 });

  // 흰색 튤립 회전 바스툴
  const stoolG = new THREE.Group();
  stoolG.position.set(4.86, 0, 1.96);
  stoolG.rotation.y = 0.4;
  coreGroup.add(stoolG);
  const whiteGlossMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.22, metalness: 0.06, envMapIntensity: 0.65 });
  const stBase = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.20, 0.055, 48), whiteGlossMat);
  stBase.position.y = 0.028;
  stoolG.add(stBase);
  const stStem = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.029, 0.57, 36), whiteGlossMat);
  stStem.position.y = 0.33;
  stStem.castShadow = true;
  stoolG.add(stStem);
  const stRing = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.011, 16, 48), chromeMat);
  stRing.rotation.x = Math.PI / 2;
  stRing.position.y = 0.24;
  stoolG.add(stRing);
  addRounded(0.39, 0.058, 0.35, 0.024, whiteGlossMat, 0, 0.63, 0, stoolG);
  const stBack = addRounded(0.37, 0.29, 0.042, 0.018, whiteGlossMat, 0, 0.77, -0.165, stoolG);
  stBack.rotation.x = -0.18;

// =========================================================================
  // 5. v7 실측 4열 동쪽 검은 대리석 붙박이 하부장 (1열: 1:1:1:1 개별 서랍[와인·스낵·금고·하단] / 2열: 우측 경첩 바깥 개방 냉장고 + 루버 통풍구 / 3열·4열: 1:1:2 개별 서랍!)
  // =========================================================================
  const sbG = new THREE.Group();
  sbG.position.set(5.83, 0, 1.75);
  coreGroup.add(sbG);

  const sbBodyMat = new THREE.MeshStandardMaterial({ color: 0x211915, roughness: 0.44, metalness: 0.05, envMapIntensity: 0.35 });
  const sbInnerMat = new THREE.MeshStandardMaterial({ color: 0x3a2c24, roughness: 0.62, metalness: 0.02 });
  const sbBrassMat = new THREE.MeshStandardMaterial({ color: 0xc9a96e, roughness: 0.28, metalness: 0.85, envMapIntensity: 1.0 });

  // 블랙 마퀴나 대리석 상판 + 뒷면 대리석 턱(백스플래시) + 본체 외곽 박스 + 3개 내부 수직 칸막이 (정확히 4열!)
  addBox(0.60, 0.04, 2.44, blackMarbleMat, 0, 0.86, 0, sbG, true, true);
  addBox(0.024, 0.08, 2.44, blackMarbleMat, 0.288, 0.92, 0, sbG, false, true);
  addBox(0.04, 0.84, 2.42, sbBodyMat, 0.27, 0.42, 0, sbG, false, true);   // 뒷판
  addBox(0.56, 0.045, 2.42, sbBodyMat, 0, 0.0225, 0, sbG, false, true); // 바닥판
  addBox(0.56, 0.84, 0.036, sbBodyMat, 0, 0.42, -1.19, sbG, false, true); // 북단 측판
  addBox(0.56, 0.84, 0.036, sbBodyMat, 0, 0.42,  1.19, sbG, false, true); // 남단 측판
  // 4열 수직 칸막이 3개 (각 열 폭 0.58m: Col1 -1.17..-0.60, Col2 -0.58..-0.01, Col3 +0.01..+0.58, Col4 +0.60..+1.17)
  [-0.59, 0.00, 0.59].forEach((pz) => {
    addBox(0.54, 0.82, 0.026, sbBodyMat, 0.01, 0.42, pz, sbG, false, true);
  });

  // 공통 개별 슬라이드 서랍 빌더 (실제 3D 서랍 상자 4면 + 바닥 + 전면판 + 손잡이 — 한 칸씩 독립 개폐!)
  const drawerStates = [];
  function createIndividualDrawer(id, label, zCenter, widthZ, yBottom, heightY, toastOpen, populateFn = null) {
    const dg = new THREE.Group();
    const closedX = -0.275;
    dg.position.set(closedX, yBottom + heightY / 2, zCenter);
    sbG.add(dg);

    // 전면판 + 금속 바 손잡이
    const front = addBox(0.026, heightY - 0.008, widthZ - 0.008, sbBodyMat, 0, 0, 0, dg, true, true);
    const frontHandle = addBox(0.016, 0.014, Math.min(0.14, widthZ * 0.30), sbBrassMat, -0.020, 0, 0, dg, false, false);

    // 실제 속이 빈 3D 서랍 박스 (바닥·좌우 측판·뒷판)
    const boxD = 0.46;
    const innerH = Math.max(0.075, heightY - 0.045);
    const innerW = widthZ - 0.05;
    addBox(boxD, 0.016, innerW, sbInnerMat, boxD / 2 + 0.01, -heightY / 2 + 0.02, 0, dg, false, true);
    addBox(boxD, innerH, 0.016, sbInnerMat, boxD / 2 + 0.01, -heightY / 2 + 0.02 + innerH / 2, -innerW / 2 + 0.008, dg, false, true);
    addBox(boxD, innerH, 0.016, sbInnerMat, boxD / 2 + 0.01, -heightY / 2 + 0.02 + innerH / 2,  innerW / 2 - 0.008, dg, false, true);
    addBox(0.016, innerH, innerW, sbInnerMat, boxD + 0.005, -heightY / 2 + 0.02 + innerH / 2, 0, dg, false, true);

    if (populateFn) populateFn(dg, -heightY / 2 + 0.032, innerW);

    const st = { id, group: dg, x: closedX, targetX: closedX, isOpen: false };
    drawerStates.push(st);

    const drawerMeta = {
      id,
      getPrompt: () => st.isOpen ? `${label} 닫기` : `${label} 당겨 열기`,
      onInteract: () => {
        st.isOpen = !st.isOpen;
        st.targetX = st.isOpen ? closedX - 0.36 : closedX;
        return { sfx: "slide", toast: st.isOpen ? toastOpen : `🗂️ ${label}을(를) 닫았습니다.` };
      }
    };
    registerInteractable(front, drawerMeta);
    registerInteractable(frontHandle, drawerMeta);
    return { dg, st };
  }

  // 높이 4등분 기준 (유효 높이 Y: 0.045 .. 0.835 = 0.79m -> 1단 = 0.1975m)
  const Y0 = 0.045;
  const U = 0.1975;

  // -------------------------------------------------------------------------
  // [1열 (가장 좌측/북쪽, z = -0.885)] 1 : 1 : 1 : 1 개별 서랍 4단 (와인잔 / 스낵 / 객실 금고 / 하단 수납)
  // -------------------------------------------------------------------------
  const wineGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0f8ff, roughness: 0.06, metalness: 0.05, clearcoat: 1.0, transparent: true, opacity: 0.65, envMapIntensity: 1.2
  });
  const winePts = [
    new THREE.Vector2(0.026, 0.0), new THREE.Vector2(0.026, 0.004), new THREE.Vector2(0.004, 0.008),
    new THREE.Vector2(0.004, 0.065), new THREE.Vector2(0.026, 0.088), new THREE.Vector2(0.032, 0.125),
    new THREE.Vector2(0.027, 0.145)
  ];
  const wineGeom = new THREE.LatheGeometry(winePts, 32);

  // 1열-1단 (맨 위): 와인잔 랙 서랍
  createIndividualDrawer(
    "sb_c1_wine", "1열 상단 서랍 (와인잔 랙)", -0.885, 0.56, Y0 + 3 * U, U,
    "🍷 1열 상단 개방: 크리스탈 와인잔 4개가 정렬된 와인잔 랙 서랍입니다.",
    (dg, floorY) => {
      for (let w = 0; w < 4; w++) {
        const g = new THREE.Mesh(wineGeom, wineGlassMat);
        g.position.set(0.14 + (w % 2) * 0.16, floorY, -0.11 + Math.floor(w / 2) * 0.22);
        dg.add(g);
      }
    }
  );

  // 1열-2단 (위에서 두 번째): 스낵 칸 서랍
  createIndividualDrawer(
    "sb_c1_snack", "1열 2단 서랍 (미니바 스낵)", -0.885, 0.56, Y0 + 2 * U, U,
    "🍫 1열 2단 개방: 호텔 미니바 스낵·티백·캡슐이 들어있는 서랍입니다.",
    (dg, floorY) => {
      addBox(0.14, 0.075, 0.14, new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 }), 0.16, floorY + 0.038, -0.14, dg, false, false);
      addBox(0.14, 0.070, 0.14, new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 }), 0.18, floorY + 0.035,  0.02, dg, false, false);
      addBox(0.14, 0.080, 0.13, new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.55 }), 0.16, floorY + 0.040,  0.17, dg, false, false);
    }
  );

  // 1열-3단 (맨 아래에서 두 번째): ★디지털 객실 금고 서랍★
  const safeMat = new THREE.MeshStandardMaterial({ color: 0x242830, roughness: 0.34, metalness: 0.62 });
  createIndividualDrawer(
    "sb_c1_safe", "1열 3단 서랍 (객실 디지털 금고)", -0.885, 0.56, Y0 + 1 * U, U,
    "🔐 1열 3단 개방: 매립형 디지털 객실 금고 발견! (금고 본체를 눌러 조사 가능)",
    (dg, floorY) => {
      const safeBody = addBox(0.34, 0.135, 0.42, safeMat, 0.22, floorY + 0.068, 0, dg, false, true);
      addBox(0.08, 0.012, 0.13, new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x22c55e, emissiveIntensity: 0.6 }), 0.12, floorY + 0.138, 0.06, dg, false, false);
      registerInteractable(safeBody, {
        id: "hotel_safe",
        getPrompt: () => "객실 디지털 금고 조사 [LOCKED]",
        onInteract: () => ({
          sfx: "beep",
          toast: "🔐 객실 금고 [LOCKED]: 4자리 비밀번호 입력 대기 (본편 방탈출 핵심 단서 슬롯)"
        })
      });
    }
  );

  // 1열-4단 (맨 아래): 하단 수납 서랍
  createIndividualDrawer(
    "sb_c1_bottom", "1열 하단 서랍", -0.885, 0.56, Y0, U,
    "🗂️ 1열 하단 서랍을 열었습니다. (여분 단서 스폰 슬롯)"
  );

  // -------------------------------------------------------------------------
  // [2열 (좌에서 두 번째, z = -0.295)] 빌트인 미니 냉장고 — ★경첩 오른쪽(남쪽) · 바깥(-X) 개방 + 상/하 루버 통풍구!★
  // -------------------------------------------------------------------------
  const fridgeInnerMat = new THREE.MeshStandardMaterial({ color: 0xe6eff8, emissive: 0xbae6fd, emissiveIntensity: 0.28, roughness: 0.26 });
  addBox(0.46, 0.72, 0.54, fridgeInnerMat, 0.02, 0.44, -0.295, sbG, false, false);
  // 냉장고 내부 선반 + 매끈한 LatheGeometry 음료 병 3개
  addBox(0.42, 0.014, 0.50, glassTableMat, 0.02, 0.46, -0.295, sbG, false, false);
  const fBotPts = [
    new THREE.Vector2(0.001, 0), new THREE.Vector2(0.028, 0), new THREE.Vector2(0.029, 0.11),
    new THREE.Vector2(0.016, 0.15), new THREE.Vector2(0.013, 0.185), new THREE.Vector2(0.001, 0.185)
  ];
  const fBotGeom = new THREE.LatheGeometry(fBotPts, 32);
  for (let b = 0; b < 3; b++) {
    const bot = new THREE.Mesh(
      fBotGeom,
      new THREE.MeshStandardMaterial({ color: b === 1 ? 0x22c55e : 0x38bdf8, roughness: 0.18, metalness: 0.05 })
    );
    bot.position.set(-0.04, 0.12, -0.44 + b * 0.145);
    sbG.add(bot);
  }

  // ★ 냉장고 문: 경첩 오른쪽(남쪽 z = -0.015), 문짝은 왼쪽(-Z)으로 0.56m 뻗음 -> +Y 회전(+1.52 rad) 시 방 바깥(-X)으로 완벽 개방! ★
  const cabinetDoors = [];
  const fridgePivot = new THREE.Group();
  fridgePivot.position.set(-0.275, Y0 + 2 * U, -0.015);
  sbG.add(fridgePivot);
  const fDoorW = 0.56;
  const fridgeDoorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.028, 4 * U - 0.008, fDoorW), sbBodyMat);
  fridgeDoorMesh.position.z = -fDoorW / 2;
  fridgeDoorMesh.castShadow = true;
  fridgeDoorMesh.receiveShadow = true;
  fridgePivot.add(fridgeDoorMesh);
  // 실사 사진(1000014518) 상/하 가로 통풍구 루버 슬롯 디테일!
  const louverMat = new THREE.MeshStandardMaterial({ color: 0x0d0a09, roughness: 0.85 });
  [0.32, 0.28, -0.28, -0.32].forEach((ly) => {
    addBox(0.032, 0.016, fDoorW - 0.10, louverMat, -0.002, ly, -fDoorW / 2, fridgePivot, false, false);
  });
  // 좌측(북쪽) 손잡이
  addBox(0.018, 0.12, 0.016, sbBrassMat, -0.022, 0.06, -(fDoorW - 0.05), fridgePivot, false, false);

  const fridgeState = { id: "sb_fridge_door", pivot: fridgePivot, openAngle: 0, targetAngle: 0, maxAngle: +1.52 };
  cabinetDoors.push(fridgeState);
  registerInteractable(fridgePivot, {
    id: "sb_fridge_door",
    getPrompt: () => fridgeState.targetAngle !== 0 ? "2열 빌트인 미니 냉장고 닫기" : "2열 빌트인 미니 냉장고 열기 (우측 경첩·바깥 개방)",
    onInteract: () => {
      fridgeState.targetAngle = fridgeState.targetAngle === 0 ? fridgeState.maxAngle : 0;
      return {
        sfx: "click",
        toast: fridgeState.targetAngle !== 0
          ? "🧊 2열 미니 냉장고 개방: 시원한 냉기와 함께 내부 음료가 보입니다."
          : "🧊 미니 냉장고 문을 닫았습니다."
      };
    }
  });

  // -------------------------------------------------------------------------
  // [3열 (z = +0.295) & 4열 (가장 우측/남쪽, z = +0.885)] 각각 위부터 1 : 1 : 2 비율 개별 서랍 3단!
  // -------------------------------------------------------------------------
  [
    { col: 3, zc: +0.295 },
    { col: 4, zc: +0.885 }
  ].forEach(({ col, zc }) => {
    // 상단 (1/4)
    createIndividualDrawer(
      `sb_c${col}_top`, `${col}열 상단 서랍 (1칸)`, zc, 0.56, Y0 + 3 * U, U,
      `🗂️ ${col}열 상단 서랍 개방 (단서 스폰 슬롯)`
    );
    // 중단 (1/4)
    createIndividualDrawer(
      `sb_c${col}_mid`, `${col}열 중단 서랍 (1칸)`, zc, 0.56, Y0 + 2 * U, U,
      `🗂️ ${col}열 중단 서랍 개방 (단서 스폰 슬롯)`
    );
    // 하단 대형 (2/4 — 높이 2배!)
    createIndividualDrawer(
      `sb_c${col}_deep`, `${col}열 하단 대형 서랍 (2칸)`, zc, 0.56, Y0, 2 * U,
      `🗂️ ${col}열 하단 대형 서랍 개방 (대형 수납 단서 슬롯)`
    );
  });

  return {
    coreGroup,
    lampShadeMat,
    cabinetDoors,
    drawerStates
  };
}
