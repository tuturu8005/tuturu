import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

// 고세그먼트 부드러운 곡면 쿠션/가구 빌더 (v3: 저폴리곤 각진 면 완전 제거!)
function createSmoothRoundedBox(w, h, d, radius = 0.045, bevelSegs = 6, curveSegs = 8) {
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
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.54, 22), beigeBenchMat);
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
    new THREE.CylinderGeometry(0.17, 0.17, 0.56, 24),
    new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.34 })
  );
  apBody.position.y = 0.28;
  apBody.castShadow = true;
  apBody.receiveShadow = true;
  apG.add(apBody);
  const apTop = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.02, 24), blackGlossMat);
  apTop.position.y = 0.565;
  apG.add(apTop);
  const apRing = new THREE.Mesh(
    new THREE.RingGeometry(0.082, 0.118, 24),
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
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.04, 20), chromeMat);
  lampBase.position.y = 0.02;
  lampG.add(lampBase);
  const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.54, 12), chromeMat);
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
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.32, 22, 1, true), lampShadeMat);
  lampShade.position.y = 1.54;
  lampG.add(lampShade);

  // 남서 코너 콘솔 테이블 (깊은 검정)
  addBox(1.04, 0.045, 0.52, blackGlossMat, 0.64, 0.70, 8.18);
  [[0.16, 7.96], [0.16, 8.40], [1.12, 7.96], [1.12, 8.40]].forEach(([lx, lz]) => {
    addBox(0.042, 0.68, 0.042, darkWoodMat, lx, 0.34, lz);
  });
  colliders.push({ minX: 0.08, maxX: 1.20, minZ: 7.84, maxZ: 8.55 });

  // 브라운 소파 앞 검정 사각 테이블 (깊은 검정!)
  addContactShadow(1.46, 6.62, 0.72, 0.88);
  addRounded(0.56, 0.038, 0.74, 0.010, blackGlossMat, 1.46, 0.44, 6.62);
  addBox(0.52, 0.022, 0.68, glassTableMat, 1.46, 0.17, 6.62, coreGroup, false, true);
  [[1.20, 6.28], [1.20, 6.96], [1.72, 6.28], [1.72, 6.96]].forEach(([lx, lz]) => {
    addBox(0.028, 0.43, 0.028, chromeMat, lx, 0.215, lz);
  });
  colliders.push({ minX: 1.14, maxX: 1.78, minZ: 6.22, maxZ: 7.02 });

  // =========================================================================
  // 3. 부드러운 곡면 크림 1인 소파 ①·② (0.76×0.76m 교정) & 원형 유리탁자
  // =========================================================================
  function createCreamArmchair(x, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    coreGroup.add(g);
    addContactShadow(x, z, 0.96, 0.96, rotY);

    addRounded(0.76, 0.20, 0.74, 0.042, creamLeatherMat, 0, 0.24, 0, g);
    addRounded(0.56, 0.14, 0.60, 0.050, creamLeatherMat, 0, 0.40, 0.03, g);
    const back = addRounded(0.76, 0.50, 0.16, 0.055, creamLeatherMat, 0, 0.58, -0.30, g);
    back.rotation.x = -0.14;
    addRounded(0.125, 0.40, 0.70, 0.045, creamLeatherMat, -0.32, 0.41, 0.02, g);
    addRounded(0.125, 0.40, 0.70, 0.045, creamLeatherMat, 0.32, 0.41, 0.02, g);
    [[-0.31, -0.28], [0.31, -0.28], [-0.31, 0.28], [0.31, 0.28]].forEach(([lx, lz]) => {
      addBox(0.045, 0.15, 0.045, darkWoodMat, lx, 0.075, lz, g);
    });
    colliders.push({ minX: x - 0.39, maxX: x + 0.39, minZ: z - 0.39, maxZ: z + 0.39 });
  }

  createCreamArmchair(4.92, 7.22, -Math.PI * 0.46);
  createCreamArmchair(3.56, 6.20, -Math.PI * 0.66);

  const roundG = new THREE.Group();
  roundG.position.set(2.66, 0, 6.56);
  coreGroup.add(roundG);
  addContactShadow(2.66, 6.56, 0.62, 0.62);
  const rtTop = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.015, 28), glassTableMat);
  rtTop.position.y = 0.51;
  roundG.add(rtTop);
  const rtRim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.008, 8, 28), chromeMat);
  rtRim.rotation.x = Math.PI / 2;
  rtRim.position.y = 0.51;
  roundG.add(rtRim);
  const rtStem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.49, 14), chromeMat);
  rtStem.position.y = 0.245;
  rtStem.castShadow = true;
  roundG.add(rtStem);
  const rtFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.020, 22), chromeMat);
  rtFoot.position.y = 0.010;
  roundG.add(rtFoot);

  // =========================================================================
  // 4. 북쪽 작업존 — 긴 작업 테이블 · 의자 3개 · 블랙 데스크(v3 90° 동서 실측 회전!) · 사무용 의자 · 흰 바스툴
  // =========================================================================
  addContactShadow(2.90, 1.88, 2.55, 1.18);
  addBox(2.38, 0.048, 0.96, darkWoodMat, 2.90, 0.73, 1.88);
  addRounded(2.40, 0.024, 0.98, 0.008, clothIvoryMat, 2.90, 0.758, 1.88);
  addBox(0.02, 0.22, 0.98, clothIvoryMat, 1.70, 0.65, 1.88);
  addBox(0.02, 0.22, 0.98, clothIvoryMat, 4.10, 0.65, 1.88);
  [[1.80, 1.46], [1.80, 2.30], [4.00, 1.46], [4.00, 2.30]].forEach(([lx, lz]) => {
    addBox(0.052, 0.71, 0.052, chromeMat, lx, 0.355, lz);
  });
  colliders.push({ minX: 1.66, maxX: 4.14, minZ: 1.36, maxZ: 2.40 });

  [1.96, 2.76, 3.56].forEach((cx) => {
    const cg = new THREE.Group();
    cg.position.set(cx, 0, 0.66);
    coreGroup.add(cg);
    addContactShadow(cx, 0.66, 0.62, 0.60);
    addRounded(0.48, 0.085, 0.46, 0.030, velvetChairMat, 0, 0.44, 0, cg);
    addRounded(0.48, 0.42, 0.075, 0.030, velvetChairMat, 0, 0.70, -0.21, cg);
    addBox(0.038, 0.21, 0.42, darkWoodMat, -0.23, 0.55, 0, cg);
    addBox(0.038, 0.21, 0.42, darkWoodMat, 0.23, 0.55, 0, cg);
    [[-0.21, -0.19], [0.21, -0.19], [-0.21, 0.19], [0.21, 0.19]].forEach(([lx, lz]) => {
      addBox(0.036, 0.43, 0.036, darkWoodMat, lx, 0.215, lz, cg);
    });
  });
  colliders.push({ minX: 1.64, maxX: 3.88, minZ: 0.34, maxZ: 0.98 });

  // v3 실측 90° 교정 블랙 데스크: 돌출 기둥 앞에서 동쪽(방 안쪽)으로 뻗어 나오는 동서 방향 (w=1.38 × d=0.72)!
  // 위치: x=1.24 (0.55..1.93), z=3.58 (3.22..3.94) — 1000014553.jpg 실측 완벽 일치!
  addContactShadow(1.24, 3.58, 1.56, 0.88);
  addRounded(1.38, 0.055, 0.72, 0.012, blackGlossMat, 1.24, 0.735, 3.58);
  // 양끝 크롬 사각 프레임 다리 + 서쪽 서랍장
  addBox(0.045, 0.035, 0.68, chromeMat, 0.59, 0.025, 3.58);
  addBox(0.045, 0.035, 0.68, chromeMat, 1.89, 0.025, 3.58);
  [[0.59, 3.26], [0.59, 3.90], [1.89, 3.26], [1.89, 3.90]].forEach(([lx, lz]) => {
    addBox(0.042, 0.71, 0.042, chromeMat, lx, 0.355, lz);
  });
  addBox(0.38, 0.54, 0.64, darkWoodMat, 0.80, 0.33, 3.58);
  colliders.push({ minX: 0.52, maxX: 1.96, minZ: 3.18, maxZ: 3.98 });

  // 블랙 메쉬 사무용 의자 (데스크 북동쪽/작업 위치, x=1.74, z=2.92 — 모니터 바라봄)
  const offChairG = new THREE.Group();
  offChairG.position.set(1.74, 0, 2.94);
  offChairG.rotation.y = Math.PI * 0.14;
  coreGroup.add(offChairG);
  const meshBlkMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.74, metalness: 0.05, envMapIntensity: 0.25 });
  for (let i = 0; i < 5; i++) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.030, 0.30), chromeMat);
    const a = (i / 5) * Math.PI * 2;
    leg.position.set(Math.sin(a) * 0.13, 0.045, Math.cos(a) * 0.13);
    leg.rotation.y = a;
    offChairG.add(leg);
  }
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.37, 14), chromeMat);
  piston.position.y = 0.23;
  offChairG.add(piston);
  addRounded(0.48, 0.08, 0.46, 0.030, meshBlkMat, 0, 0.45, 0, offChairG);
  addRounded(0.44, 0.52, 0.06, 0.026, meshBlkMat, 0, 0.76, -0.22, offChairG);
  addRounded(0.26, 0.13, 0.05, 0.022, meshBlkMat, 0, 1.09, -0.21, offChairG);
  addRounded(0.055, 0.038, 0.26, 0.015, meshBlkMat, -0.27, 0.65, 0, offChairG);
  addRounded(0.055, 0.038, 0.26, 0.015, meshBlkMat, 0.27, 0.65, 0, offChairG);
  colliders.push({ minX: 1.46, maxX: 2.02, minZ: 2.66, maxZ: 3.16 });

  // 흰색 튤립 회전 바스툴
  const stoolG = new THREE.Group();
  stoolG.position.set(4.86, 0, 1.96);
  stoolG.rotation.y = 0.4;
  coreGroup.add(stoolG);
  const whiteGlossMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.22, metalness: 0.06, envMapIntensity: 0.65 });
  const stBase = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.20, 0.055, 22), whiteGlossMat);
  stBase.position.y = 0.028;
  stoolG.add(stBase);
  const stStem = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.029, 0.57, 16), whiteGlossMat);
  stStem.position.y = 0.33;
  stStem.castShadow = true;
  stoolG.add(stStem);
  const stRing = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.011, 8, 22), chromeMat);
  stRing.rotation.x = Math.PI / 2;
  stRing.position.y = 0.24;
  stoolG.add(stRing);
  addRounded(0.39, 0.058, 0.35, 0.024, whiteGlossMat, 0, 0.63, 0, stoolG);
  const stBack = addRounded(0.37, 0.29, 0.042, 0.018, whiteGlossMat, 0, 0.77, -0.165, stoolG);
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

  const wineGlassMat = new THREE.MeshStandardMaterial({ color: 0xe6f4ff, roughness: 0.08, metalness: 0.12, envMapIntensity: 1.0, transparent: true, opacity: 0.72 });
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

  const safeMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.36, metalness: 0.58 });
  const safeBody = addBox(0.38, 0.22, 0.46, safeMat, 0.06, 0.28, -0.77, sbG, false, true);
  addBox(0.015, 0.07, 0.11, new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x22c55e, emissiveIntensity: 0.45 }), -0.135, 0.29, -0.68, sbG, false, false);

  const fridgeInnerMat = new THREE.MeshStandardMaterial({ color: 0xe2ecf5, emissive: 0xbae6fd, emissiveIntensity: 0.25, roughness: 0.28 });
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
