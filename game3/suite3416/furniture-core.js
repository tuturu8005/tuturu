import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

export function buildCoreFurniture(scene, tex, registerInteractable, colliders) {
  const coreGroup = new THREE.Group();
  coreGroup.name = "FURNITURE_CORE";
  scene.add(coreGroup);

  // 공용 가구 재질
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x221915, roughness: 0.45, metalness: 0.08 });
  const walnutMat = new THREE.MeshStandardMaterial({ map: tex.walnutMap, roughness: 0.42, metalness: 0.06 });
  const blackGlossMat = new THREE.MeshStandardMaterial({ color: 0x151518, roughness: 0.18, metalness: 0.25 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdce3ec, roughness: 0.18, metalness: 0.92 });
  const blackMarbleMat = new THREE.MeshStandardMaterial({ map: tex.blackMarbleMap, roughness: 0.20, metalness: 0.12 });
  const brownSofaMat = new THREE.MeshStandardMaterial({ color: 0x5d5046, roughness: 0.90 });
  const creamLeatherMat = new THREE.MeshStandardMaterial({ color: 0xd6cbb8, roughness: 0.65 });
  const beigeBenchMat = new THREE.MeshStandardMaterial({ color: 0x9b8d75, roughness: 0.85 });
  const velvetChairMat = new THREE.MeshStandardMaterial({ color: 0xd8cdb8, roughness: 0.82 });
  const clothIvoryMat = new THREE.MeshStandardMaterial({ color: 0xe2dcd2, roughness: 0.88 });
  const silverArtMat = new THREE.MeshStandardMaterial({
    map: tex.silverArtMap,
    bumpMap: tex.silverArtBump,
    bumpScale: 0.015,
    roughness: 0.42,
    metalness: 0.35
  });
  const glassTableMat = new THREE.MeshStandardMaterial({
    color: 0xd8ecf5,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.46
  });
  const shadowMat = new THREE.MeshBasicMaterial({
    map: tex.contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.82
  });

  function addBox(w, h, d, mat, x, y, z, parent = coreGroup) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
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
  // 1. 남쪽 3분할 은빛 TV 아트월 + 대형 65" TV + 긴 베이지 벤치 + 공기청정기
  // =========================================================================
  const artG = new THREE.Group();
  artG.position.set(2.70, 1.32, 8.53);
  coreGroup.add(artG);

  // 짙은 에스프레소 외곽 프레임 (폭 2.94m × 높이 2.48m)
  addBox(2.96, 2.52, 0.07, darkWoodMat, 0, 0, 0, artG);
  // 3분할 은빛 패널 (좌/중상/중하/우)
  addBox(0.62, 2.34, 0.08, silverArtMat, -1.07, 0, 0.01, artG);
  addBox(1.36, 0.88, 0.08, silverArtMat, 0, 0.72, 0.01, artG);
  addBox(1.36, 0.38, 0.08, silverArtMat, 0, -0.98, 0.01, artG);
  addBox(0.62, 2.34, 0.08, silverArtMat, 1.07, 0, 0.01, artG);

  // 대형 65" TV (클릭 시 대기화면 ↔ SW 홈캠 CCTV 화면 전환!)
  const tvFrame = addBox(1.46, 0.84, 0.055, blackGlossMat, 0, -0.18, 0.07, artG);
  const tvScreenMat = new THREE.MeshStandardMaterial({
    map: tex.tvStandbyMap,
    emissive: 0x000000,
    emissiveMap: tex.tvCctvMap,
    emissiveIntensity: 0.0,
    roughness: 0.14,
    metalness: 0.25
  });
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.40, 0.78), tvScreenMat);
  tvScreen.rotation.y = Math.PI;
  tvScreen.position.set(0, -0.18, 0.041); // 방 안쪽(-Z)을 향하도록
  // artG가 z=8.53이므로 -Z 방향이 방 안쪽!
  tvFrame.position.z = -0.055;
  tvScreen.position.z = -0.084;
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

  // TV 아래 낮은 블랙 AV 선반
  addBox(1.38, 0.28, 0.34, blackGlossMat, 2.70, 0.14, 8.32);

  // 긴 베이지 벤치 (TV 앞, x=1.65..3.85, z=7.78)
  const benchG = new THREE.Group();
  benchG.position.set(2.74, 0, 7.76);
  coreGroup.add(benchG);
  addContactShadow(2.74, 7.76, 2.45, 0.92);
  addBox(2.04, 0.18, 0.58, beigeBenchMat, 0, 0.38, 0, benchG); // 좌판
  // 양쪽 말린 팔걸이
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.58, 12), beigeBenchMat);
  armL.rotation.x = Math.PI / 2;
  armL.position.set(-1.05, 0.50, 0);
  benchG.add(armL);
  const armR = armL.clone();
  armR.position.x = 1.05;
  benchG.add(armR);
  // 다리 4개
  [[-0.95, -0.22], [-0.95, 0.22], [0.95, -0.22], [0.95, 0.22]].forEach(([lx, lz]) => {
    addBox(0.055, 0.30, 0.055, darkWoodMat, lx, 0.15, lz, benchG);
  });
  colliders.push({ minX: 1.56, maxX: 3.92, minZ: 7.42, maxZ: 8.55 });

  // 공기청정기 (벤치 동쪽 끝, x=4.14, z=7.96)
  const apG = new THREE.Group();
  apG.position.set(4.16, 0, 7.98);
  coreGroup.add(apG);
  const apBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.175, 0.175, 0.58, 20),
    new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.35 })
  );
  apBody.position.y = 0.29;
  apG.add(apBody);
  const apTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.02, 20),
    new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.4 })
  );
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
  // 2. 남서쪽 코너 — 브라운 3인용 소파 · 검정 사각탁자 · 코너 테이블 · 크리스탈 플로어 램프
  // =========================================================================
  // 브라운 3인용 소파 (통창 ② 앞, x=0.56, z=5.95)
  const sofaG = new THREE.Group();
  sofaG.position.set(0.58, 0, 5.98);
  coreGroup.add(sofaG);
  addContactShadow(0.58, 5.98, 1.18, 2.55);
  addBox(0.88, 0.26, 2.34, brownSofaMat, 0, 0.23, 0, sofaG);      // 하단 프레임
  addBox(0.24, 0.72, 2.34, brownSofaMat, -0.34, 0.46, 0, sofaG);  // 등받이
  addBox(0.88, 0.56, 0.18, brownSofaMat, 0, 0.34, -1.08, sofaG);  // 북 팔걸이
  addBox(0.88, 0.56, 0.18, brownSofaMat, 0, 0.34, 1.08, sofaG);   // 남 팔걸이
  // 3분할 시트 & 등쿠션
  for (let i = -1; i <= 1; i++) {
    addBox(0.68, 0.14, 0.64, brownSofaMat, 0.08, 0.42, i * 0.66, sofaG);
    addBox(0.18, 0.36, 0.63, brownSofaMat, -0.18, 0.62, i * 0.66, sofaG);
  }
  colliders.push({ minX: 0.05, maxX: 1.08, minZ: 4.74, maxZ: 7.22 });

  // 남서 크리스탈 플로어 램프 (소파 남쪽 옆, x=0.28, z=7.46)
  const lampG = new THREE.Group();
  lampG.position.set(0.28, 0, 7.46);
  coreGroup.add(lampG);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 16), chromeMat);
  lampBase.position.y = 0.02;
  lampG.add(lampBase);
  const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.56, 12), chromeMat);
  lampPole.position.y = 0.80;
  lampG.add(lampPole);
  // 크리스탈 유리 블록 6단
  const glassBlockMat = new THREE.MeshStandardMaterial({
    color: 0xeef5fc,
    roughness: 0.1,
    metalness: 0.15,
    transparent: true,
    opacity: 0.72
  });
  for (let b = 0; b < 6; b++) {
    const blk = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.11, 0.10), glassBlockMat);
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
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.34, 18, 1, true), lampShadeMat);
  lampShade.position.y = 1.56;
  lampG.add(lampShade);

  // 남서 코너 콘솔 테이블 (x=0.66, z=8.18)
  addBox(1.06, 0.05, 0.54, darkWoodMat, 0.66, 0.70, 8.18);
  [[0.18, 7.96], [0.18, 8.40], [1.14, 7.96], [1.14, 8.40]].forEach(([lx, lz]) => {
    addBox(0.045, 0.68, 0.045, darkWoodMat, lx, 0.34, lz);
  });
  colliders.push({ minX: 0.08, maxX: 1.24, minZ: 7.82, maxZ: 8.55 });

  // 브라운 소파 앞 검정 사각 테이블 (x=1.48, z=6.68)
  addContactShadow(1.48, 6.68, 0.75, 0.92);
  addBox(0.58, 0.04, 0.78, blackGlossMat, 1.48, 0.46, 6.68);
  addBox(0.54, 0.03, 0.72, glassTableMat, 1.48, 0.18, 6.68);
  [[1.22, 6.32], [1.22, 7.04], [1.74, 6.32], [1.74, 7.04]].forEach(([lx, lz]) => {
    addBox(0.032, 0.45, 0.032, chromeMat, lx, 0.225, lz);
  });
  colliders.push({ minX: 1.15, maxX: 1.82, minZ: 6.26, maxZ: 7.10 });

  // =========================================================================
  // 3. 크림 1인 소파 ①·② & 원형 유리탁자
  // =========================================================================
  function createCreamArmchair(x, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    coreGroup.add(g);
    addContactShadow(x, z, 1.08, 1.08, rotY);

    addBox(0.84, 0.24, 0.80, creamLeatherMat, 0, 0.26, 0, g);      // 하단
    addBox(0.62, 0.14, 0.66, creamLeatherMat, 0, 0.44, 0.04, g);   // 시트 쿠션
    const back = addBox(0.84, 0.56, 0.18, creamLeatherMat, 0, 0.62, -0.32, g);
    back.rotation.x = -0.14;
    addBox(0.13, 0.44, 0.76, creamLeatherMat, -0.36, 0.44, 0.02, g);
    addBox(0.13, 0.44, 0.76, creamLeatherMat, 0.36, 0.44, 0.02, g);
    [[-0.35, -0.32], [0.35, -0.32], [-0.35, 0.32], [0.35, 0.32]].forEach(([lx, lz]) => {
      addBox(0.055, 0.16, 0.055, darkWoodMat, lx, 0.08, lz, g);
    });
    colliders.push({ minX: x - 0.44, maxX: x + 0.44, minZ: z - 0.44, maxZ: z + 0.44 });
  }

  createCreamArmchair(4.92, 7.22, -Math.PI * 0.46); // 크림 1인 소파 ① (남동 코너)
  createCreamArmchair(3.54, 6.18, -Math.PI * 0.66); // 크림 1인 소파 ② (중앙)

  // 원형 유리탁자 (x=2.66, z=6.55)
  const roundG = new THREE.Group();
  roundG.position.set(2.66, 0, 6.55);
  coreGroup.add(roundG);
  addContactShadow(2.66, 6.55, 0.66, 0.66);
  const rtTop = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.018, 24), glassTableMat);
  rtTop.position.y = 0.52;
  roundG.add(rtTop);
  const rtStem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.50, 12), chromeMat);
  rtStem.position.y = 0.25;
  roundG.add(rtStem);
  const rtFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.20, 0.025, 20), chromeMat);
  rtFoot.position.y = 0.012;
  roundG.add(rtFoot);

  // =========================================================================
  // 4. 북쪽 작업존 — 긴 작업 테이블 + 크림 식탁의자 3개 + 블랙 데스크 + 사무용 의자 + 흰 바스툴
  // =========================================================================
  // 긴 작업 테이블 (아이보리 테이블보, x=2.88, z=1.92, 폭 2.42m × 깊이 1.00m)
  addContactShadow(2.88, 1.92, 2.65, 1.25);
  addBox(2.42, 0.05, 1.00, darkWoodMat, 2.88, 0.74, 1.92);
  // 아이보리 러너/테이블보 (양옆으로 살짝 늘어짐)
  addBox(2.44, 0.025, 1.02, clothIvoryMat, 2.88, 0.768, 1.92);
  addBox(0.02, 0.24, 1.02, clothIvoryMat, 1.66, 0.65, 1.92);
  addBox(0.02, 0.24, 1.02, clothIvoryMat, 4.10, 0.65, 1.92);
  // 크롬 사각 다리
  [[1.76, 1.48], [1.76, 2.36], [4.00, 1.48], [4.00, 2.36]].forEach(([lx, lz]) => {
    addBox(0.055, 0.72, 0.055, chromeMat, lx, 0.36, lz);
  });
  colliders.push({ minX: 1.62, maxX: 4.14, minZ: 1.38, maxZ: 2.46 });

  // 크림 식탁의자 3개 (배너 벽 아래, z=0.68)
  [1.94, 2.74, 3.54].forEach((cx) => {
    const cg = new THREE.Group();
    cg.position.set(cx, 0, 0.68);
    coreGroup.add(cg);
    addContactShadow(cx, 0.68, 0.66, 0.64);
    addBox(0.50, 0.08, 0.48, velvetChairMat, 0, 0.45, 0, cg);
    addBox(0.50, 0.44, 0.07, velvetChairMat, 0, 0.72, -0.22, cg);
    addBox(0.04, 0.22, 0.44, darkWoodMat, -0.24, 0.56, 0, cg);
    addBox(0.04, 0.22, 0.44, darkWoodMat, 0.24, 0.56, 0, cg);
    [[-0.22, -0.20], [0.22, -0.20], [-0.22, 0.20], [0.22, 0.20]].forEach(([lx, lz]) => {
      addBox(0.04, 0.44, 0.04, darkWoodMat, lx, 0.22, lz, cg);
    });
  });
  colliders.push({ minX: 1.62, maxX: 3.86, minZ: 0.36, maxZ: 1.00 });

  // 기둥 앞 블랙 글로시 데스크 (남북 방향, x=1.09, z=3.52, 폭 0.78m × 길이 1.48m)
  addContactShadow(1.09, 3.52, 0.98, 1.68);
  addBox(0.78, 0.06, 1.48, blackGlossMat, 1.09, 0.74, 3.52);
  // 측면 크롬 프레임 다리 + 하단 서랍장
  addBox(0.74, 0.04, 0.05, chromeMat, 1.09, 0.03, 2.82);
  addBox(0.74, 0.04, 0.05, chromeMat, 1.09, 0.03, 4.22);
  [[0.73, 2.82], [1.45, 2.82], [0.73, 4.22], [1.45, 4.22]].forEach(([lx, lz]) => {
    addBox(0.045, 0.72, 0.045, chromeMat, lx, 0.36, lz);
  });
  addBox(0.68, 0.56, 0.36, darkWoodMat, 1.08, 0.34, 4.02);
  colliders.push({ minX: 0.66, maxX: 1.52, minZ: 2.75, maxZ: 4.30 });

  // 블랙 메쉬 사무용 의자 (데스크 동쪽, x=1.92, z=3.52)
  const offChairG = new THREE.Group();
  offChairG.position.set(1.92, 0, 3.52);
  offChairG.rotation.y = -Math.PI * 0.55;
  coreGroup.add(offChairG);
  const meshBlkMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.72 });
  // 5발 스타 베이스
  for (let i = 0; i < 5; i++) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.32), chromeMat);
    const a = (i / 5) * Math.PI * 2;
    leg.position.set(Math.sin(a) * 0.14, 0.05, Math.cos(a) * 0.14);
    leg.rotation.y = a;
    offChairG.add(leg);
  }
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.38, 12), chromeMat);
  piston.position.y = 0.24;
  offChairG.add(piston);
  addBox(0.50, 0.08, 0.48, meshBlkMat, 0, 0.46, 0, offChairG);
  addBox(0.46, 0.54, 0.06, meshBlkMat, 0, 0.78, -0.23, offChairG);
  addBox(0.28, 0.14, 0.05, meshBlkMat, 0, 1.12, -0.22, offChairG); // 헤드레스트
  addBox(0.06, 0.04, 0.28, meshBlkMat, -0.28, 0.66, 0, offChairG);
  addBox(0.06, 0.04, 0.28, meshBlkMat, 0.28, 0.66, 0, offChairG);
  colliders.push({ minX: 1.62, maxX: 2.22, minZ: 3.22, maxZ: 3.82 });

  // 흰색 튤립 회전 바스툴 (동쪽 하부장 앞, x=4.86, z=1.96)
  const stoolG = new THREE.Group();
  stoolG.position.set(4.86, 0, 1.96);
  stoolG.rotation.y = 0.4;
  coreGroup.add(stoolG);
  const whiteGlossMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.24, metalness: 0.08 });
  const stBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.21, 0.06, 20), whiteGlossMat);
  stBase.position.y = 0.03;
  stoolG.add(stBase);
  const stStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.58, 14), whiteGlossMat);
  stStem.position.y = 0.34;
  stoolG.add(stStem);
  const stRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.012, 8, 20), whiteGlossMat);
  stRing.rotation.x = Math.PI / 2;
  stRing.position.y = 0.24;
  stoolG.add(stRing);
  addBox(0.40, 0.05, 0.36, whiteGlossMat, 0, 0.64, 0, stoolG);
  const stBack = addBox(0.38, 0.30, 0.04, whiteGlossMat, 0, 0.78, -0.17, stoolG);
  stBack.rotation.x = -0.18;

  // =========================================================================
  // 5. 동쪽 대리석 붙박이 하부장 + 실제 개폐 내부 수납 (와인잔·스낵·금고·냉장고·서랍)
  // =========================================================================
  // 위치: x = 5.54..6.12, z = 0.54..2.96, 높이 0.88m
  // 방에서 동쪽을 바라볼 때: 좌측 = 북쪽(z=0.54), 우측 = 남쪽(z=2.96)
  const sbG = new THREE.Group();
  sbG.position.set(5.83, 0, 1.75);
  coreGroup.add(sbG);

  // 검은 대리석 상판 (두께 0.04m)
  addBox(0.60, 0.04, 2.44, blackMarbleMat, 0, 0.86, 0, sbG);
  // 하부장 본체 뒷판·바닥·측판·칸막이 (내부가 보이도록 오목하게 구성)
  addBox(0.04, 0.84, 2.42, darkWoodMat, 0.27, 0.42, 0, sbG);  // 뒷판
  addBox(0.56, 0.05, 2.42, darkWoodMat, 0, 0.025, 0, sbG);    // 바닥판
  addBox(0.56, 0.84, 0.04, darkWoodMat, 0, 0.42, -1.19, sbG); // 좌측(북) 판
  addBox(0.56, 0.84, 0.04, darkWoodMat, 0, 0.42, 1.19, sbG);  // 우측(남) 판
  // 내부 구획 칸막이 2개: 좌측칸(z=-1.18..-0.36), 중앙 냉장고칸(z=-0.36..0.52), 우측 서랍칸(z=0.52..1.18)
  addBox(0.54, 0.82, 0.03, darkWoodMat, 0.01, 0.42, -0.36, sbG);
  addBox(0.54, 0.82, 0.03, darkWoodMat, 0.01, 0.42, 0.52, sbG);

  // [좌측 칸 내부] 위: 와인잔 랙 / 중간: 스낵 칸 / 아래에서 두번째: 디지털 객실 금고!
  const shelfMat = new THREE.MeshStandardMaterial({ color: 0x382a22, roughness: 0.6 });
  addBox(0.50, 0.02, 0.78, shelfMat, 0.02, 0.62, -0.77, sbG); // 와인잔 칸 바닥
  addBox(0.50, 0.02, 0.78, shelfMat, 0.02, 0.44, -0.77, sbG); // 스낵 칸 바닥
  addBox(0.50, 0.02, 0.78, shelfMat, 0.02, 0.16, -0.77, sbG); // 금고 받침 선반

  // 와인잔 4개 (유리)
  const wineGlassMat = new THREE.MeshStandardMaterial({ color: 0xe6f4ff, roughness: 0.08, transparent: true, opacity: 0.7 });
  for (let w = 0; w < 4; w++) {
    const wg = new THREE.Group();
    wg.position.set(0.02, 0.64, -1.04 + w * 0.18);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.02, 0.08, 10), wineGlassMat);
    cup.position.y = 0.11;
    const stemW = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.07, 8), wineGlassMat);
    stemW.position.y = 0.04;
    const baseW = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.006, 10), wineGlassMat);
    wg.add(cup, stemW, baseW);
    sbG.add(wg);
  }
  // 스낵 팩들
  addBox(0.14, 0.10, 0.18, new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6 }), 0.02, 0.50, -0.95, sbG);
  addBox(0.14, 0.09, 0.18, new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 }), 0.02, 0.495, -0.72, sbG);
  addBox(0.14, 0.11, 0.16, new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.6 }), 0.02, 0.505, -0.52, sbG);

  // 디지털 객실 금고 (좌측 하단에서 두번째 칸, y=0.17..0.41)
  const safeMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.38, metalness: 0.65 });
  const safeBody = addBox(0.38, 0.22, 0.46, safeMat, 0.06, 0.28, -0.77, sbG);
  addBox(0.015, 0.07, 0.11, new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x22c55e, emissiveIntensity: 0.4 }), -0.135, 0.29, -0.68, sbG);

  // [중앙 큰 문 내부] 빌트인 미니 냉장고!
  const fridgeInnerMat = new THREE.MeshStandardMaterial({ color: 0xe2ecf5, emissive: 0xbae6fd, emissiveIntensity: 0.25, roughness: 0.3 });
  addBox(0.46, 0.70, 0.78, fridgeInnerMat, 0.02, 0.42, 0.08, sbG);
  // 냉장고 내부 음료 병들
  for (let b = 0; b < 4; b++) {
    const bot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.18, 10),
      new THREE.MeshStandardMaterial({ color: b % 2 === 0 ? 0x38bdf8 : 0x22c55e, roughness: 0.25 })
    );
    bot.position.set(-0.04, 0.20, -0.18 + b * 0.16);
    sbG.add(bot);
  }

  // 개폐 가능한 하부장 도어 3종 (좌측 와인·금고문 / 중앙 냉장고문 / 우측 다단 서랍)
  const cabinetDoors = [];
  function addCabinetDoor(id, label, hingeZ, doorW, openSign, descOpen) {
    const pivot = new THREE.Group();
    pivot.position.set(-0.275, 0.42, hingeZ);
    sbG.add(pivot);

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.78, doorW), darkWoodMat);
    mesh.position.z = (openSign > 0 ? 1 : -1) * (doorW / 2);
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

  // 우측 다단 서랍장 (3단 서랍, 클릭 시 살짝 슬라이드 오픈!)
  const drawerGroup = new THREE.Group();
  drawerGroup.position.set(-0.275, 0, 0.85);
  sbG.add(drawerGroup);
  let drawerOpen = false;
  const drawerState = { group: drawerGroup, x: -0.275, targetX: -0.275 };
  for (let d = 0; d < 3; d++) {
    const df = addBox(0.028, 0.23, 0.62, darkWoodMat, 0, 0.16 + d * 0.26, 0, drawerGroup);
    addBox(0.02, 0.018, 0.14, chromeMat, -0.02, 0.18 + d * 0.26, 0, drawerGroup);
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

  // 객실 금고 직접 클릭 상호작용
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
