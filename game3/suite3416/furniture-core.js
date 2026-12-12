import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

// 모서리가 둥근 부드러운 곡면 쿠션/가구 지오메트리 빌더 (레고 박스 느낌 제거!)
function createRoundedBox(w, h, d, radius = 0.04, smoothness = 3) {
  const r = Math.min(radius, w * 0.45, h * 0.45, d * 0.45);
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
    bevelSegments: smoothness,
    steps: 1,
    bevelSize: r,
    bevelThickness: r,
    curveSegments: smoothness + 1
  });
  geom.center();
  return geom;
}

export function buildCoreFurniture(scene, tex, registerInteractable, colliders) {
  const coreGroup = new THREE.Group();
  coreGroup.name = "FURNITURE_CORE";
  scene.add(coreGroup);

  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x221915, roughness: 0.40, metalness: 0.10, envMapIntensity: 0.8 });
  const blackGlossMat = new THREE.MeshStandardMaterial({ color: 0x141519, roughness: 0.14, metalness: 0.30, envMapIntensity: 1.35 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf4, roughness: 0.14, metalness: 0.94, envMapIntensity: 1.45 });
  const blackMarbleMat = new THREE.MeshStandardMaterial({ map: tex.blackMarbleMap, roughness: 0.16, metalness: 0.16, envMapIntensity: 1.25 });
  const brownSofaMat = new THREE.MeshStandardMaterial({ color: 0x62544a, roughness: 0.90 });
  const creamLeatherMat = new THREE.MeshStandardMaterial({ color: 0xd8cdb9, roughness: 0.62 });
  const beigeBenchMat = new THREE.MeshStandardMaterial({ color: 0xa09279, roughness: 0.84 });
  const velvetChairMat = new THREE.MeshStandardMaterial({ color: 0xdcd1bc, roughness: 0.82 });
  const clothIvoryMat = new THREE.MeshStandardMaterial({ color: 0xe5dfd5, roughness: 0.88 });

  // 실사 추출 3분할 은빛 아트월 + 범프 + 메탈릭 반사
  const silverArtMat = new THREE.MeshStandardMaterial({
    map: tex.silverArtMap,
    bumpMap: tex.silverArtBump,
    bumpScale: 0.018,
    roughness: 0.34,
    metalness: 0.42,
    envMapIntensity: 1.15
  });

  const glassTableMat = new THREE.MeshStandardMaterial({
    color: 0xdcf0fa,
    roughness: 0.06,
    metalness: 0.18,
    envMapIntensity: 1.5,
    transparent: true,
    opacity: 0.42
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    map: tex.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.72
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
    const m = new THREE.Mesh(createRoundedBox(w, h, d, r, 3), mat);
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
  // 1. 남쪽 3분할 은빛 TV 아트월 + 대형 65" TV + 곡면 베이지 벤치 + 공기청정기
  // =========================================================================
  const artG = new THREE.Group();
  artG.position.set(2.70, 1.32, 8.53);
  coreGroup.add(artG);

  addBox(2.96, 2.52, 0.07, darkWoodMat, 0, 0, 0, artG, false, true);
  addBox(0.62, 2.34, 0.08, silverArtMat, -1.07, 0, 0.01, artG, false, true);
  addBox(1.36, 0.88, 0.08, silverArtMat, 0, 0.72, 0.01, artG, false, true);
  addBox(1.36, 0.38, 0.08, silverArtMat, 0, -0.98, 0.01, artG, false, true);
  addBox(0.62, 2.34, 0.08, silverArtMat, 1.07, 0, 0.01, artG, false, true);

  const tvFrame = addBox(1.46, 0.84, 0.055, blackGlossMat, 0, -0.18, -0.055, artG, true, true);
  void tvFrame;
  const tvScreenMat = new THREE.MeshStandardMaterial({
    map: tex.tvStandbyMap,
    emissive: 0x000000,
    emissiveMap: tex.tvCctvMap,
    emissiveIntensity: 0.0,
    roughness: 0.10,
    metalness: 0.32,
    envMapIntensity: 1.4
  });
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.40, 0.78), tvScreenMat);
  tvScreen.rotation.y = Math.PI;
  tvScreen.position.set(0, -0.18, -0.084);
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

  addBox(1.38, 0.28, 0.34, blackGlossMat, 2.70, 0.14, 8.32);

  // 긴 베이지 벤치 (곡면 쿠션 + 말린 팔걸이)
  const benchG = new THREE.Group();
  benchG.position.set(2.74, 0, 7.76);
  coreGroup.add(benchG);
  addContactShadow(2.74, 7.76, 2.45, 0.92);
  addRounded(2.04, 0.19, 0.58, 0.055, beigeBenchMat, 0, 0.38, 0, benchG);
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.58, 16), beigeBenchMat);
  armL.rotation.x = Math.PI / 2;
  armL.position.set(-1.05, 0.50, 0);
  armL.castShadow = true;
  benchG.add(armL);
  const armR = armL.clone();
  armR.position.x = 1.05;
  benchG.add(armR);
  [[-0.95, -0.22], [-0.95, 0.22], [0.95, -0.22], [0.95, 0.22]].forEach(([lx, lz]) => {
    addBox(0.055, 0.30, 0.055, darkWoodMat, lx, 0.15, lz, benchG);
  });
  colliders.push({ minX: 1.56, maxX: 3.92, minZ: 7.42, maxZ: 8.55 });

  // 공기청정기
  const apG = new THREE.Group();
  apG.position.set(4.16, 0, 7.98);
  coreGroup.add(apG);
  const apBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.175, 0.175, 0.58, 22),
    new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.32 })
  );
  apBody.position.y = 0.29;
  apBody.castShadow = true;
  apBody.receiveShadow = true;
  apG.add(apBody);
  const apTop = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 22), blackGlossMat);
  apTop.position.y = 0.585;
  apG.add(apTop);
  const apRing = new THREE.Mesh(
    new THREE.RingGeometry(0.085, 0.125, 24),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
  );
  apRing.rotation.x = -Math.PI / 2;
  apRing.position.y = 0.598;
  apG.add(apRing);

  // =========================================================================
  // 2. 남서쪽 코너 — 곡면 브라운 3인용 소파 · 크리스탈 램프 · 검정 사각탁자 · 코너 테이블
  // =========================================================================
  const sofaG = new THREE.Group();
  sofaG.position.set(0.58, 0, 5.98);
  coreGroup.add(sofaG);
  addContactShadow(0.58, 5.98, 1.18, 2.55);
  addRounded(0.88, 0.24, 2.34, 0.04, brownSofaMat, 0, 0.22, 0, sofaG);
  addRounded(0.24, 0.72, 2.34, 0.06, brownSofaMat, -0.34, 0.46, 0, sofaG);
  addRounded(0.88, 0.56, 0.19, 0.055, brownSofaMat, 0, 0.34, -1.08, sofaG);
  addRounded(0.88, 0.56, 0.19, 0.055, brownSofaMat, 0, 0.34, 1.08, sofaG);
  for (let i = -1; i <= 1; i++) {
    addRounded(0.70, 0.15, 0.65, 0.055, brownSofaMat, 0.08, 0.41, i * 0.66, sofaG);
    const bc = addRounded(0.19, 0.38, 0.64, 0.065, brownSofaMat, -0.17, 0.63, i * 0.66, sofaG);
    bc.rotation.z = 0.12;
  }
  colliders.push({ minX: 0.05, maxX: 1.08, minZ: 4.74, maxZ: 7.22 });

  // 남서 크리스탈 플로어 램프
  const lampG = new THREE.Group();
  lampG.position.set(0.28, 0, 7.46);
  coreGroup.add(lampG);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 18), chromeMat);
  lampBase.position.y = 0.02;
  lampG.add(lampBase);
  const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.56, 12), chromeMat);
  lampPole.position.y = 0.80;
  lampG.add(lampPole);
  const glassBlockMat = new THREE.MeshStandardMaterial({
    color: 0xf2f7fc,
    roughness: 0.08,
    metalness: 0.2,
    envMapIntensity: 1.5,
    transparent: true,
    opacity: 0.76
  });
  for (let b = 0; b < 6; b++) {
    const blk = new THREE.Mesh(createRoundedBox(0.10, 0.11, 0.10, 0.015, 2), glassBlockMat);
    blk.position.y = 0.25 + b * 0.17;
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
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.34, 20, 1, true), lampShadeMat);
  lampShade.position.y = 1.56;
  lampG.add(lampShade);

  // 남서 코너 콘솔 테이블
  addBox(1.06, 0.05, 0.54, darkWoodMat, 0.66, 0.70, 8.18);
  [[0.18, 7.96], [0.18, 8.40], [1.14, 7.96], [1.14, 8.40]].forEach(([lx, lz]) => {
    addBox(0.045, 0.68, 0.045, darkWoodMat, lx, 0.34, lz);
  });
  colliders.push({ minX: 0.08, maxX: 1.24, minZ: 7.82, maxZ: 8.55 });

  // 브라운 소파 앞 검정 사각 테이블
  addContactShadow(1.48, 6.68, 0.75, 0.92);
  addRounded(0.58, 0.04, 0.78, 0.012, blackGlossMat, 1.48, 0.46, 6.68);
  addBox(0.54, 0.025, 0.72, glassTableMat, 1.48, 0.18, 6.68, coreGroup, false, true);
  [[1.22, 6.32], [1.22, 7.04], [1.74, 6.32], [1.74, 7.04]].forEach(([lx, lz]) => {
    addBox(0.030, 0.45, 0.030, chromeMat, lx, 0.225, lz);
  });
  colliders.push({ minX: 1.15, maxX: 1.82, minZ: 6.26, maxZ: 7.10 });

  // =========================================================================
  // 3. 곡면 크림 1인 소파 ①·② & 원형 유리탁자
  // =========================================================================
  function createCreamArmchair(x, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    coreGroup.add(g);
    addContactShadow(x, z, 1.06, 1.06, rotY);

    addRounded(0.84, 0.22, 0.80, 0.045, creamLeatherMat, 0, 0.25, 0, g);
    addRounded(0.62, 0.15, 0.66, 0.055, creamLeatherMat, 0, 0.43, 0.04, g);
    const back = addRounded(0.84, 0.56, 0.19, 0.065, creamLeatherMat, 0, 0.62, -0.32, g);
    back.rotation.x = -0.14;
    addRounded(0.14, 0.44, 0.76, 0.05, creamLeatherMat, -0.36, 0.44, 0.02, g);
    addRounded(0.14, 0.44, 0.76, 0.05, creamLeatherMat, 0.36, 0.44, 0.02, g);
    [[-0.34, -0.31], [0.34, -0.31], [-0.34, 0.31], [0.34, 0.31]].forEach(([lx, lz]) => {
      addBox(0.05, 0.16, 0.05, darkWoodMat, lx, 0.08, lz, g);
    });
    colliders.push({ minX: x - 0.43, maxX: x + 0.43, minZ: z - 0.43, maxZ: z + 0.43 });
  }

  createCreamArmchair(4.92, 7.22, -Math.PI * 0.46);
  createCreamArmchair(3.56, 6.20, -Math.PI * 0.66);

  const roundG = new THREE.Group();
  roundG.position.set(2.66, 0, 6.56);
  coreGroup.add(roundG);
  addContactShadow(2.66, 6.56, 0.66, 0.66);
  const rtTop = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.016, 28), glassTableMat);
  rtTop.position.y = 0.52;
  roundG.add(rtTop);
  const rtRim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.008, 8, 28), chromeMat);
  rtRim.rotation.x = Math.PI / 2;
  rtRim.position.y = 0.52;
  roundG.add(rtRim);
  const rtStem = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.030, 0.50, 14), chromeMat);
  rtStem.position.y = 0.25;
  rtStem.castShadow = true;
  roundG.add(rtStem);
  const rtFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.20, 0.022, 22), chromeMat);
  rtFoot.position.y = 0.011;
  roundG.add(rtFoot);

  // =========================================================================
  // 4. 북쪽 작업존 — 긴 작업 테이블 · 곡면 식탁의자 3개 · 블랙 데스크 · 사무용 의자 · 흰 바스툴
  // =========================================================================
  addContactShadow(2.88, 1.92, 2.65, 1.25);
  addBox(2.42, 0.05, 1.00, darkWoodMat, 2.88, 0.74, 1.92);
  addRounded(2.44, 0.026, 1.02, 0.008, clothIvoryMat, 2.88, 0.768, 1.92);
  addBox(0.02, 0.24, 1.02, clothIvoryMat, 1.66, 0.65, 1.92);
  addBox(0.02, 0.24, 1.02, clothIvoryMat, 4.10, 0.65, 1.92);
  [[1.76, 1.48], [1.76, 2.36], [4.00, 1.48], [4.00, 2.36]].forEach(([lx, lz]) => {
    addBox(0.055, 0.72, 0.055, chromeMat, lx, 0.36, lz);
  });
  colliders.push({ minX: 1.62, maxX: 4.14, minZ: 1.38, maxZ: 2.46 });

  [1.94, 2.74, 3.54].forEach((cx) => {
    const cg = new THREE.Group();
    cg.position.set(cx, 0, 0.68);
    coreGroup.add(cg);
    addContactShadow(cx, 0.68, 0.64, 0.62);
    addRounded(0.50, 0.09, 0.48, 0.032, velvetChairMat, 0, 0.45, 0, cg);
    addRounded(0.50, 0.44, 0.08, 0.032, velvetChairMat, 0, 0.72, -0.22, cg);
    addBox(0.04, 0.22, 0.44, darkWoodMat, -0.24, 0.56, 0, cg);
    addBox(0.04, 0.22, 0.44, darkWoodMat, 0.24, 0.56, 0, cg);
    [[-0.22, -0.20], [0.22, -0.20], [-0.22, 0.20], [0.22, 0.20]].forEach(([lx, lz]) => {
      addBox(0.038, 0.44, 0.038, darkWoodMat, lx, 0.22, lz, cg);
    });
  });
  colliders.push({ minX: 1.62, maxX: 3.86, minZ: 0.36, maxZ: 1.00 });

  // 기둥 앞 블랙 글로시 데스크
  addContactShadow(1.09, 3.52, 0.98, 1.68);
  addRounded(0.78, 0.06, 1.48, 0.014, blackGlossMat, 1.09, 0.74, 3.52);
  addBox(0.74, 0.04, 0.05, chromeMat, 1.09, 0.03, 2.82);
  addBox(0.74, 0.04, 0.05, chromeMat, 1.09, 0.03, 4.22);
  [[0.73, 2.82], [1.45, 2.82], [0.73, 4.22], [1.45, 4.22]].forEach(([lx, lz]) => {
    addBox(0.045, 0.72, 0.045, chromeMat, lx, 0.36, lz);
  });
  addBox(0.68, 0.56, 0.36, darkWoodMat, 1.08, 0.34, 4.02);
  colliders.push({ minX: 0.66, maxX: 1.52, minZ: 2.75, maxZ: 4.30 });

  // 사무용 의자 (곡면 시트/등받이)
  const offChairG = new THREE.Group();
  offChairG.position.set(1.92, 0, 3.52);
  offChairG.rotation.y = -Math.PI * 0.55;
  coreGroup.add(offChairG);
  const meshBlkMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.70 });
  for (let i = 0; i < 5; i++) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.032, 0.32), chromeMat);
    const a = (i / 5) * Math.PI * 2;
    leg.position.set(Math.sin(a) * 0.14, 0.05, Math.cos(a) * 0.14);
    leg.rotation.y = a;
    offChairG.add(leg);
  }
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.38, 14), chromeMat);
  piston.position.y = 0.24;
  offChairG.add(piston);
  addRounded(0.50, 0.085, 0.48, 0.032, meshBlkMat, 0, 0.46, 0, offChairG);
  addRounded(0.46, 0.54, 0.065, 0.028, meshBlkMat, 0, 0.78, -0.23, offChairG);
  addRounded(0.28, 0.14, 0.055, 0.024, meshBlkMat, 0, 1.12, -0.22, offChairG);
  addRounded(0.06, 0.04, 0.28, 0.016, meshBlkMat, -0.28, 0.66, 0, offChairG);
  addRounded(0.06, 0.04, 0.28, 0.016, meshBlkMat, 0.28, 0.66, 0, offChairG);
  colliders.push({ minX: 1.62, maxX: 2.22, minZ: 3.22, maxZ: 3.82 });

  // 흰색 튤립 회전 바스툴
  const stoolG = new THREE.Group();
  stoolG.position.set(4.86, 0, 1.96);
  stoolG.rotation.y = 0.4;
  coreGroup.add(stoolG);
  const whiteGlossMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.20, metalness: 0.08, envMapIntensity: 1.0 });
  const stBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.21, 0.06, 22), whiteGlossMat);
  stBase.position.y = 0.03;
  stoolG.add(stBase);
  const stStem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.030, 0.58, 16), whiteGlossMat);
  stStem.position.y = 0.34;
  stStem.castShadow = true;
  stoolG.add(stStem);
  const stRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.012, 8, 22), chromeMat);
  stRing.rotation.x = Math.PI / 2;
  stRing.position.y = 0.24;
  stoolG.add(stRing);
  addRounded(0.40, 0.06, 0.36, 0.025, whiteGlossMat, 0, 0.64, 0, stoolG);
  const stBack = addRounded(0.38, 0.30, 0.045, 0.02, whiteGlossMat, 0, 0.78, -0.17, stoolG);
  stBack.rotation.x = -0.18;

  // =========================================================================
  // 5. 동쪽 대리석 붙박이 하부장 + 실제 개폐 내부 수납 (와인잔·스낵·금고·냉장고·서랍)
  // =========================================================================
  const sbG = new THREE.Group();
  sbG.position.set(5.83, 0, 1.75);
  coreGroup.add(sbG);

  addBox(0.60, 0.04, 2.44, blackMarbleMat, 0, 0.86, 0, sbG, true, true);
  addBox(0.04, 0.84, 2.42, darkWoodMat, 0.27, 0.42, 0, sbG, false, true);
  addBox(0.56, 0.05, 2.42, darkWoodMat, 0, 0.025, 0, sbG, false, true);
  addBox(0.56, 0.84, 0.04, darkWoodMat, 0, 0.42, -1.19, sbG, false, true);
  addBox(0.56, 0.84, 0.04, darkWoodMat, 0, 0.42, 1.19, sbG, false, true);
  addBox(0.54, 0.82, 0.03, darkWoodMat, 0.01, 0.42, -0.36, sbG, false, true);
  addBox(0.54, 0.82, 0.03, darkWoodMat, 0.01, 0.42, 0.52, sbG, false, true);

  const shelfMat = new THREE.MeshStandardMaterial({ color: 0x382a22, roughness: 0.6 });
  addBox(0.50, 0.02, 0.78, shelfMat, 0.02, 0.62, -0.77, sbG, false, true);
  addBox(0.50, 0.02, 0.78, shelfMat, 0.02, 0.44, -0.77, sbG, false, true);
  addBox(0.50, 0.02, 0.78, shelfMat, 0.02, 0.16, -0.77, sbG, false, true);

  const wineGlassMat = new THREE.MeshStandardMaterial({ color: 0xe6f4ff, roughness: 0.06, metalness: 0.15, envMapIntensity: 1.4, transparent: true, opacity: 0.72 });
  for (let w = 0; w < 4; w++) {
    const wg = new THREE.Group();
    wg.position.set(0.02, 0.64, -1.04 + w * 0.18);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.02, 0.08, 12), wineGlassMat);
    cup.position.y = 0.11;
    const stemW = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.07, 8), wineGlassMat);
    stemW.position.y = 0.04;
    const baseW = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.006, 12), wineGlassMat);
    wg.add(cup, stemW, baseW);
    sbG.add(wg);
  }

  addBox(0.14, 0.10, 0.18, new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6 }), 0.02, 0.50, -0.95, sbG, false, false);
  addBox(0.14, 0.09, 0.18, new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 }), 0.02, 0.495, -0.72, sbG, false, false);
  addBox(0.14, 0.11, 0.16, new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.6 }), 0.02, 0.505, -0.52, sbG, false, false);

  const safeMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.34, metalness: 0.68 });
  const safeBody = addBox(0.38, 0.22, 0.46, safeMat, 0.06, 0.28, -0.77, sbG, false, true);
  addBox(0.015, 0.07, 0.11, new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x22c55e, emissiveIntensity: 0.45 }), -0.135, 0.29, -0.68, sbG, false, false);

  const fridgeInnerMat = new THREE.MeshStandardMaterial({ color: 0xe2ecf5, emissive: 0xbae6fd, emissiveIntensity: 0.28, roughness: 0.25 });
  addBox(0.46, 0.70, 0.78, fridgeInnerMat, 0.02, 0.42, 0.08, sbG, false, false);
  for (let b = 0; b < 4; b++) {
    const bot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.18, 10),
      new THREE.MeshStandardMaterial({ color: b % 2 === 0 ? 0x38bdf8 : 0x22c55e, roughness: 0.25 })
    );
    bot.position.set(-0.04, 0.20, -0.18 + b * 0.16);
    sbG.add(bot);
  }

  const cabinetDoors = [];
  function addCabinetDoor(id, label, hingeZ, doorW, openSign, descOpen) {
    const pivot = new THREE.Group();
    pivot.position.set(-0.275, 0.42, hingeZ);
    sbG.add(pivot);

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.78, doorW), darkWoodMat);
    mesh.position.z = (openSign > 0 ? 1 : -1) * (doorW / 2);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    pivot.add(mesh);

    const knob = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.016), chromeMat);
    knob.position.set(-0.02, 0.10, (openSign > 0 ? 1 : -1) * (doorW - 0.07));
    pivot.add(knob);

    const st = { id, pivot, openAngle: 0, targetAngle: 0, maxAngle: openSign * 1.48 };
    cabinetDoors.push(st);

    registerInteractable(mesh, {
      id,
      getPrompt: () => st.targetAngle !== 0 ? `${label} 닫기` : `${label} 열기`,
      onInteract: () => {
        st.targetAngle = st.targetAngle === 0 ? st.maxAngle : 0;
        return { sfx: "click", toast: st.targetAngle !== 0 ? descOpen : `🗄️ ${label}을(를) 닫았습니다.` };
      }
    });
  }

  addCabinetDoor(
    "sb_left_door",
    "하부장 좌측 문 (와인·스낵·금고)",
    -1.17,
    0.79,
    +1,
    "🔐 하부장 좌측 개방: 상단 와인잔 랙 · 중간 스낵 · 하단 디지털 객실 금고 확인!"
  );
  addCabinetDoor(
    "sb_fridge_door",
    "하부장 중앙 큰 문 (미니 냉장고)",
    0.50,
    0.84,
    -1,
    "🧊 하부장 중앙 개방: 빌트인 미니 냉장고가 시원하게 돌아가고 있습니다."
  );

  const drawerGroup = new THREE.Group();
  drawerGroup.position.set(-0.275, 0, 0.85);
  sbG.add(drawerGroup);
  let drawerOpen = false;
  const drawerState = { group: drawerGroup, x: -0.275, targetX: -0.275 };
  for (let d = 0; d < 3; d++) {
    const df = addBox(0.028, 0.23, 0.62, darkWoodMat, 0, 0.16 + d * 0.26, 0, drawerGroup);
    addBox(0.02, 0.018, 0.14, chromeMat, -0.02, 0.18 + d * 0.26, 0, drawerGroup, false, false);
    registerInteractable(df, {
      id: `sb_drawer_${d}`,
      getPrompt: () => drawerOpen ? "하부장 우측 서랍장 닫기" : "하부장 우측 서랍장 열기",
      onInteract: () => {
        drawerOpen = !drawerOpen;
        drawerState.targetX = drawerOpen ? -0.54 : -0.275;
        return {
          sfx: "slide",
          toast: drawerOpen ? "🗂️ 하부장 우측 서랍장 개방 (추후 단서 스폰 슬롯)" : "🗂️ 서랍장을 닫았습니다."
        };
      }
    });
  }

  registerInteractable(safeBody, {
    id: "hotel_safe",
    getPrompt: () => "객실 디지털 금고 조사",
    onInteract: () => ({
      sfx: "beep",
      toast: "🔐 객실 금고 [LOCKED]: 4자리 비밀번호 입력 대기 (본편 방탈출 핵심 단서 슬롯)"
    })
  });

  return {
    coreGroup,
    lampShadeMat,
    cabinetDoors,
    drawerState
  };
}
