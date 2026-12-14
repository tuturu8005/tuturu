import { createVirtualPointLight } from "./light-pool.js";
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { createSmoothRoundedBox } from "./furniture-core.js";
import { createRealMirror } from "./mirror-reflector.js";
import { createWaterBottleGroup, createHollowTpRollGeom, createDrapedClothMesh } from "./props-lab-clutter.js";
import { createConcaveBasin, createFrostedGlassMaterial, createMarbleCounterWithOvalHole, createMarbleDeckWithRoundedHole, createSculptedToilet } from "./zone34-foyer-guest.js";

export function buildZone5Bathroom(scene, tex, shell, registerInteractable, colliders) {
  const bathGroup = new THREE.Group();
  bathGroup.name = "ZONE5_BATHROOM";
  scene.add(bathGroup);

  const bathClutterGroup = new THREE.Group();
  bathClutterGroup.name = "ZONE5_CLUTTER";
  bathGroup.add(bathClutterGroup);

  const H = 2.75;
  const X_W_VAN = 5.56;  // 중앙 세면대 구역 서쪽 면 (침실 동벽 5.50 바로 뒤)
  const X_W_TOI = 6.14;  // 북쪽 변기 부스 서쪽 면 (침실 옷장 뒤 구조 꺾임!)
  const X_W_SHW = 6.20;  // 남쪽 습식 샤워·욕조 부스 서쪽 면 (메인룸 대리석 하부장 알코브 뒤!)
  const X_E = 8.35;      // 스위트 동쪽 외벽
  const Z_N = -4.60;     // 북쪽 끝 (침실 북벽 일직선)
  const Z_TOI = -2.95;   // 북쪽 변기 부스 유리 파티션 경계
  const Z_SHW = 0.05;    // 남쪽 샤워·욕조 부스 유리 파티션 경계
  const Z_S = 3.00;      // 남쪽 끝 (메인룸 알코브 남단 일직선)

  const { chromeMat } = shell.sharedMats;

  // 실사 추출 고급 브라운 대리석 욕실 벽 타일 & 베이지-브라운 바닥 대리석 타일
  const wallTileMat = new THREE.MeshStandardMaterial({
    map: tex.bathWallMarbleMap,
    roughness: 0.28,
    metalness: 0.08,
    envMapIntensity: 0.55
  });
  const wallTileNarrowTex = tex.bathWallMarbleMap.clone();
  wallTileNarrowTex.repeat.set(1.2, 1.4);
  wallTileNarrowTex.needsUpdate = true;
  const wallTileNarrowMat = new THREE.MeshStandardMaterial({
    map: wallTileNarrowTex,
    roughness: 0.28,
    metalness: 0.08,
    envMapIntensity: 0.55
  });

  const floorTileMat = new THREE.MeshStandardMaterial({
    map: tex.bathFloorMarbleMap,
    roughness: 0.24,
    metalness: 0.08,
    envMapIntensity: 0.60
  });

  const ceilMat = new THREE.MeshStandardMaterial({ color: 0xf4f0ea, roughness: 0.85, metalness: 0.0, envMapIntensity: 0.2 });
  const blackMarbleMat = new THREE.MeshStandardMaterial({ map: tex.blackMarbleMap, roughness: 0.16, metalness: 0.10, envMapIntensity: 0.72 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x1e1511, roughness: 0.42, metalness: 0.05, envMapIntensity: 0.35 });
  const blackFrameMat = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.32, metalness: 0.14, envMapIntensity: 0.38 });
  const whitePorcelainMat = new THREE.MeshStandardMaterial({ color: 0xf7f8fa, roughness: 0.16, metalness: 0.05, envMapIntensity: 0.75 });
  const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xbac7d4, roughness: 0.06, metalness: 0.88, envMapIntensity: 1.25 });
  const frostedPartMat = createFrostedGlassMaterial(tex, 0.89, 0xe8efec);
  const glassEdgeMat = new THREE.MeshStandardMaterial({ color: 0x7cb0ac, roughness: 0.14, metalness: 0.12 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd0d6dc, roughness: 0.22, metalness: 0.86, envMapIntensity: 1.05 });
  const orangeCrateMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 });
  const yellowCrateMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.52 });
  const whiteTowelMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.92 });
  const greyFabricMat = new THREE.MeshStandardMaterial({ color: 0xa3a7ad, roughness: 0.88 });
  const paperBagMat = new THREE.MeshStandardMaterial({ color: 0x9c7b58, roughness: 0.88 });
  const redAlertMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.4, roughness: 0.35 });

  function addBox(w, h, d, mat, x, y, z, parent = bathGroup, cast = false, recv = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  function addRounded(w, h, d, r, mat, x, y, z, parent = bathGroup, cast = true, recv = true) {
    const m = new THREE.Mesh(createSmoothRoundedBox(w, h, d, r), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  // =========================================================================
  // 1. ZONE 5 바닥 · 천장 · 외벽 뼈대 (전 구역 실사 브라운/베이지 대리석 타일)
  // =========================================================================
  const totalLen = Z_S - Z_N; // 7.60m
  const totalMidZ = (Z_S + Z_N) / 2; // -0.80

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(X_E - X_W_VAN + 0.12, totalLen), floorTileMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((X_E + X_W_VAN) / 2, 0.002, totalMidZ);
  floor.receiveShadow = true;
  bathGroup.add(floor);

  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(X_E - X_W_VAN + 0.12, totalLen), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set((X_E + X_W_VAN) / 2, H, totalMidZ);
  bathGroup.add(ceil);

  // 동쪽 외벽 전체 (X = 8.35, Z: -4.60 .. +3.00)
  addBox(0.04, H, totalLen, wallTileMat, X_E + 0.02, H / 2, totalMidZ);
  // 북쪽 외벽 (Z = -4.60, 변기 부스 북벽)
  addBox(X_E - X_W_TOI + 0.1, H, 0.12, wallTileNarrowMat, (X_E + X_W_TOI) / 2, H / 2, Z_N - 0.06);
  // 남쪽 외벽 (Z = +3.00, 욕조 남벽)
  addBox(X_E - X_W_SHW + 0.1, H, 0.12, wallTileNarrowMat, (X_E + X_W_SHW) / 2, H / 2, Z_S + 0.06);

  // 서쪽 내벽 (구조 꺾임 완벽 반영!)
  // 1) 북쪽 변기 부스 서벽 (X = 6.14, 침실 옷장 뒤) + 북서쪽 구조 꺾임 기둥 (사진 550·551!)
  addBox(0.10, H, Z_TOI - Z_N, wallTileNarrowMat, X_W_TOI - 0.05, H / 2, (Z_N + Z_TOI) / 2);
  addBox(0.28, H, 0.42, wallTileNarrowMat, X_W_TOI + 0.14, H / 2, Z_N + 0.21); // 사진 550 북서 기둥 꺾임!
  // 2) 중앙 세면대 서벽 — 욕실 양문 북단(Z: -2.95..-2.55) & 남단(Z: -0.90..+0.05) 타일 마감
  addBox(0.08, H, 0.42, wallTileNarrowMat, X_W_VAN + 0.04, H / 2, -2.75);
  addBox(0.08, H, 0.96, wallTileNarrowMat, X_W_VAN + 0.04, H / 2, -0.42);
  // 3) 남쪽 습식 샤워·욕조 부스 서벽 (X = 6.20, 메인룸 알코브 뒤) + 연결 단차 벽 (Z = 0.05, X: 5.56..6.20)
  addBox(0.10, H, Z_S - Z_SHW, wallTileMat, X_W_SHW - 0.05, H / 2, (Z_SHW + Z_S) / 2);
  addBox(X_W_SHW - X_W_VAN + 0.06, H, 0.10, wallTileNarrowMat, (X_W_VAN + X_W_SHW) / 2, H / 2, Z_SHW - 0.02);
  // 변기 부스 서벽 연결 단차 (Z = -2.95, X: 5.56..6.14)
  addBox(X_W_TOI - X_W_VAN + 0.06, H, 0.10, wallTileNarrowMat, (X_W_VAN + X_W_TOI) / 2, H / 2, Z_TOI + 0.02);

  // 천장 원형 매입등 + 원형 스피커 (사진 543·545·549!)
  const vanityBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff4dd, emissive: 0xffca75, emissiveIntensity: 1.75 });
  const showerBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff4dd, emissive: 0xffca75, emissiveIntensity: 1.75 });
  const addCeilLight = (x, z, mat) => {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.012, 36), chromeMat);
    rim.position.set(x, H - 0.005, z);
    bathGroup.add(rim);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.015, 36), mat);
    b.position.set(x, H - 0.008, z);
    bathGroup.add(b);
  };
  // 중앙 세면대 & 입구 위 2구 매입등 + 변기 부스 매입등
  [[5.95, -1.85], [5.95, -1.60], [7.25, -2.35], [7.25, -1.25], [7.25, -0.35], [7.30, -3.75]].forEach(([x, z]) => addCeilLight(x, z, vanityBulbMat));
  // 남쪽 샤워·욕조 부스 매입등
  [[7.30, 1.05], [7.30, 2.35]].forEach(([x, z]) => addCeilLight(x, z, showerBulbMat));
  // 천장 원형 스피커 2개
  [[6.85, -1.72], [6.95, -0.45]].forEach(([sx, sz]) => {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 48), new THREE.MeshStandardMaterial({ color: 0xd6d3ce, roughness: 0.6 }));
    sp.position.set(sx, H - 0.006, sz);
    bathGroup.add(sp);
  });

  // =========================================================================
  // 2. 중앙 세면대·드레싱 존 (사진 543·544·545·549 1:1 재현!)
  // =========================================================================
  // ★ v7 진짜 타원형 구멍이 뚫린 1피스 블랙 대리석 세면대 카운터 (네 귀퉁이 빈틈 0%!) ★
  const z5Slab = createMarbleCounterWithOvalHole(0.62, 2.16, 0.050, -0.01, -0.42, 0.178, 0.228, blackMarbleMat);
  z5Slab.position.set(8.03, 0.815, -1.84);
  bathGroup.add(z5Slab);
  // 하부 전면 에이프런 & 하단 조명 오픈 선반
  addBox(0.04, 0.15, 2.12, darkWoodMat, 7.76, 0.74, -1.84, bathGroup, false, true);
  addBox(0.54, 0.035, 2.10, darkWoodMat, 8.04, 0.22, -1.84, bathGroup, false, true);
  const shelfGlowMat = new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffc66d, emissiveIntensity: 1.15 });
  addBox(0.025, 0.022, 2.02, shelfGlowMat, 8.31, 0.34, -1.84, bathGroup, false, false);
  addBox(0.58, 0.82, 0.04, darkWoodMat, 8.04, 0.41, -2.90);
  addBox(0.58, 0.82, 0.04, darkWoodMat, 8.04, 0.41, -0.78);

  const sinkBasin = createConcaveBasin(0.185, 0.235, 0.16, whitePorcelainMat);
  sinkBasin.position.set(8.02, 0.822, -2.26);
  bathGroup.add(sinkBasin);
  const sinkDrain = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.008, 32), chromeMat);
  sinkDrain.position.set(8.02, 0.665, -2.26);
  bathGroup.add(sinkDrain);
  // 크롬 수전 + 좌우 밸브
  addBox(0.032, 0.12, 0.032, chromeMat, 8.22, 0.92, -2.26);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.15, 28), chromeMat);
  spout.rotation.z = Math.PI / 2.4;
  spout.position.set(8.16, 0.97, -2.26);
  bathGroup.add(spout);
  [-0.10, 0.10].forEach((dz) => {
    const hnd = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.06, 28), chromeMat);
    hnd.position.set(8.22, 0.895, -2.26 + dz);
    bathGroup.add(hnd);
  });

  // 대형 블랙 프레임 가로 거울 + ★북쪽 끝 세로 내장 LED 바★ (사진 544!)
  const mainMirG = new THREE.Group();
  mainMirG.position.set(8.31, 1.66, -1.84);
  bathGroup.add(mainMirG);
  addBox(0.045, 1.14, 2.08, blackFrameMat, 0, 0, 0, mainMirG, false, true);
  const mainGlass = createRealMirror(1.94, 1.00, { color: 0xe2e8ee, textureWidth: 320, textureHeight: 320, zone: "zone5", maxDist: 15.0 });
  mainGlass.rotation.y = -Math.PI / 2;
  mainGlass.position.set(-0.025, 0, 0);
  mainMirG.add(mainGlass);
  const mirrorLedMat = new THREE.MeshStandardMaterial({ color: 0xfff8e7, emissive: 0xffe4ad, emissiveIntensity: 2.0 });
  addBox(0.012, 0.78, 0.095, mirrorLedMat, -0.028, 0, -0.78, mainMirG, false, false);

  // 남쪽 보조 화장대 데스크 (Z: -0.75 .. +0.02, 높이 0.74m) + 보조 세로 블랙 프레임 거울 + 검은 키보드 (사진 544·545!)
  addBox(0.58, 0.045, 0.76, blackMarbleMat, 8.05, 0.74, -0.37, bathGroup, true, true);
  addBox(0.54, 0.72, 0.04, darkWoodMat, 8.05, 0.36, -0.01);
  // 보조 세로 거울
  const subMirG = new THREE.Group();
  subMirG.position.set(8.31, 1.64, -0.37);
  bathGroup.add(subMirG);
  addBox(0.045, 1.10, 0.72, blackFrameMat, 0, 0, 0, subMirG, false, true);
  const subGlass = createRealMirror(0.58, 0.96, { color: 0xe2e8ee, textureWidth: 320, textureHeight: 320, zone: "zone5", maxDist: 15.0 });
  subGlass.rotation.y = -Math.PI / 2;
  subGlass.position.set(-0.025, 0, 0);
  subMirG.add(subGlass);
  // 보조 화장대 위 검은 키보드 ([LAB] 포인트!)
  addBox(0.14, 0.018, 0.40, blackFrameMat, 7.98, 0.775, -0.44, bathGroup, true, true);

  // ★ 스텐 3단 롤링 카트 + 주황색 플라스틱 박스 + 회색 천 덮개 ★ (사진 543·544·545·549!)
  // 위치: X=7.22, Z=-1.68 (서쪽 통로 X=5.80..6.85 시원하게 1m 확보!)
  const cartG = new THREE.Group();
  cartG.position.set(7.24, 0, -1.68);
  bathGroup.add(cartG);
  // 3단 선반 + 4개 기둥 + 핸들 + 바퀴
  [0.14, 0.44, 0.74].forEach((sy) => addBox(0.44, 0.024, 0.66, steelMat, 0, sy, 0, cartG, true, true));
  [[-0.20, -0.31], [0.20, -0.31], [-0.20, 0.31], [0.20, 0.31]].forEach(([px, pz]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.84, 24), steelMat);
    p.position.set(px, 0.44, pz);
    cartG.add(p);
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.022, 28), blackFrameMat);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(px, 0.032, pz);
    cartG.add(wh);
  });
  // 상단 주황색 플라스틱 박스 + 회색 천 덮개
  const oCrate = addBox(0.38, 0.22, 0.52, orangeCrateMat, 0, 0.86, 0, cartG, true, true);
  const greyCloth = createDrapedClothMesh(0.46, 0.50, 0.09, greyFabricMat, 14.2);
  greyCloth.position.set(0.02, 1.00, 0.03);
  greyCloth.rotation.z = -0.10;
  cartG.add(greyCloth);

  registerInteractable(oCrate, {
    id: "bath_orange_crate",
    getPrompt: () => "스텐 3단 카트 위 주황색 박스 조사",
    onInteract: () => ({
      sfx: "click",
      toast: "📦 스텐 카트 주황 박스: 로봇 예비 부품과 회색 완충재가 덮여 있습니다. (단서 슬롯)"
    })
  });
  colliders.push({ minX: 6.96, maxX: 7.52, minZ: -2.06, maxZ: -1.30 });

  // 서벽 북쪽: 흰색 호텔 목욕 가운 걸이 + 세로 종이 박스 (사진 544 거울 반사!)
  const robeG = new THREE.Group();
  robeG.position.set(5.65, 1.38, -2.74);
  bathGroup.add(robeG);
  const robeHook = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.05, 24), chromeMat);
  robeHook.rotation.z = Math.PI / 2;
  robeHook.position.set(-0.02, 0.36, 0);
  robeG.add(robeHook);
  addRounded(0.09, 0.78, 0.22, 0.035, whiteTowelMat, 0.03, -0.02, 0, robeG);
  addBox(0.24, 0.44, 0.26, paperBagMat, 5.74, 0.22, -2.74, bathClutterGroup, true, true);

  // 서벽 남쪽: 이동식 테이블 + 베이지 천 + 쇼핑백 + ★노란 플라스틱 박스★ (사진 545·546!)
  const yCartG = new THREE.Group();
  yCartG.position.set(5.86, 0, -0.44);
  bathGroup.add(yCartG);
  addBox(0.46, 0.03, 0.62, whiteTowelMat, 0, 0.56, 0, yCartG, true, true);
  [[-0.20, -0.28], [0.20, -0.28], [-0.20, 0.28], [0.20, 0.28]].forEach(([px, pz]) => {
    addBox(0.028, 0.54, 0.028, blackFrameMat, px, 0.27, pz, yCartG, true, true);
  });
  addBox(0.36, 0.24, 0.44, paperBagMat, 0, 0.70, 0, yCartG, true, true);
  const yCrate = addBox(0.38, 0.19, 0.54, yellowCrateMat, 0.02, 0.91, 0, yCartG, true, true);
  addBox(0.34, 0.015, 0.48, whitePorcelainMat, 0.02, 0.89, 0, yCartG, false, false);
  colliders.push({ minX: 5.56, maxX: 6.16, minZ: -0.82, maxZ: -0.04 });

  // 중앙 세면대 [CLUTTER] (실사/깔끔 버튼으로 일괄 토글!)
  // 와인잔 철제 트레이, 원형 확대경, 어메니티 병, 생수병 4개, 흰 케이블박스, 검정 케이블 뭉치, 휴지롤 스택
  addBox(0.22, 0.10, 0.42, steelMat, 8.00, 0.91, -2.66, bathClutterGroup, false, true);
  const magMirror = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.014, 40), chromeMat);
  magMirror.rotation.z = Math.PI / 2.3;
  magMirror.position.set(8.22, 0.99, -2.74);
  bathClutterGroup.add(magMirror);
  for (let i = 0; i < 4; i++) {
    const b = createWaterBottleGroup();
    b.scale.setScalar(0.84);
    b.position.set(8.14, 0.865, -1.78 + i * 0.072);
    bathClutterGroup.add(b);
  }
  addRounded(0.18, 0.11, 0.28, 0.028, whiteTowelMat, 7.92, 0.92, -1.66, bathClutterGroup);
  addBox(0.30, 0.14, 0.34, blackFrameMat, 8.06, 0.94, -1.04, bathClutterGroup);
  // 변기 부스 입구 옆 쌓인 속 뚫린 휴지 2개 (사진 550!)
  const z5TpGeom = createHollowTpRollGeom(0.054, 0.105);
  [0.0, 0.108].forEach((hy) => {
    const tp = new THREE.Mesh(z5TpGeom, whiteTowelMat);
    tp.position.set(7.88, 0.868 + hy, -2.84);
    bathClutterGroup.add(tp);
  });
  // 바닥 종이 쇼핑백 2개 (사진 545·546·549!)
  addBox(0.28, 0.32, 0.18, paperBagMat, 6.45, 0.16, -0.25, bathClutterGroup, true, true);
  addBox(0.24, 0.28, 0.20, paperBagMat, 7.45, 0.14, -1.10, bathClutterGroup, true, true);

  // =========================================================================
  // 3. 남쪽 습식 샤워·욕조 부스 (Z: +0.05 .. +3.00, X: 6.20 .. 8.35 — 사진 545~549!)
  // =========================================================================
  // 반투명 유리 파티션 (동측 X: 7.12 .. 8.35, Z = +0.05) + 목재 하부 프레임 비침 디테일
  addBox(X_E - 7.12, H - 0.06, 0.020, frostedPartMat, (X_E + 7.12) / 2, H / 2, Z_SHW, bathGroup, false, false);
  addBox(0.010, H - 0.06, 0.024, glassEdgeMat, 7.12, H / 2, Z_SHW, bathGroup, false, false);
  // 남쪽 부스 여닫이 유리문 (X: 6.22 .. 7.12, 서쪽 경첩, 안쪽으로 열림 + 동적 충돌체!)
  const showerDoorCol = { minX: 6.20, maxX: 7.14, minZ: Z_SHW - 0.08, maxZ: Z_SHW + 0.08, disabled: true };
  colliders.push(showerDoorCol);
  const shPv = new THREE.Group();
  shPv.position.set(6.23, (H - 0.16) / 2, Z_SHW);
  bathGroup.add(shPv);
  const shW = 0.86;
  const shGlass = new THREE.Mesh(new THREE.BoxGeometry(shW, H - 0.18, 0.018), frostedPartMat);
  shGlass.position.x = shW / 2;
  shPv.add(shGlass);
  const shHnd = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.22, 0.085), chromeMat);
  shHnd.position.set(shW - 0.09, -0.18, 0);
  shPv.add(shHnd);
  addBox(0.008, H - 0.18, 0.020, glassEdgeMat, shW, 0, 0, shPv, false, false);
  addBox(0.05, 0.08, 0.04, chromeMat, 0.03, 0.85, 0, shPv, false, false);
  addBox(0.05, 0.08, 0.04, chromeMat, 0.03, -0.85, 0, shPv, false, false);

  const showerDoorInit = -1.35; // 초기 약간 열려 있어 욕조 & 모니터가 눈에 들어오도록!
  shPv.rotation.y = showerDoorInit;
  const showerDoor = {
    pivot: shPv,
    angle: showerDoorInit,
    target: showerDoorInit,
    maxAngle: -1.42, // 부스 안쪽(+Z)으로 활짝 열림!
    colBox: showerDoorCol
  };
  registerInteractable(shPv, {
    id: "bath_shower_door",
    getPrompt: () => Math.abs(showerDoor.target) > 0.2 ? "샤워·욕조 부스 유리문 닫기" : "샤워·욕조 부스 유리문 열기",
    onInteract: () => {
      showerDoor.target = Math.abs(showerDoor.target) > 0.2 ? 0 : showerDoor.maxAngle;
      return { sfx: "click", toast: Math.abs(showerDoor.target) > 0.2 ? "🛁 습식 샤워·욕조 부스 개방" : "🚪 샤워 부스 유리문을 닫았습니다." };
    }
  });

  // ★ v7 매끄러운 1피스 둥근 모서리 곡면 아크릴 빌트인 욕조 (모서리 틈 0% · 진짜 42cm 깊이!) ★
  const tubW = X_E - X_W_SHW - 0.04; // 2.11m
  const tubMidX = (X_E + X_W_SHW) / 2; // 7.275
  const tubH = 0.56;
  const tubInnerMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8f9fb, roughness: 0.10, metalness: 0.03, clearcoat: 0.95, clearcoatRoughness: 0.06, envMapIntensity: 0.95, side: THREE.DoubleSide
  });
  // 1) 전면 브라운 대리석 에이프런 벽 (앞판 + 내부 바닥 아래 차단)
  addBox(tubW, 0.54, 0.10, wallTileNarrowMat, tubMidX, 0.27, 2.07, bathGroup, false, true);
  // 2) 둥근 사각 구멍이 뚫린 1피스 블랙 대리석 림 데크 (모서리 이음새 0%!)
  const tubDeck = createMarbleDeckWithRoundedHole(tubW, 0.96, 0.044, 0.02, 0.0, 1.66, 0.68, 0.13, blackMarbleMat);
  tubDeck.position.set(tubMidX, tubH - 0.022, 2.50);
  bathGroup.add(tubDeck);
  // 3) 일체형 둥근 모서리 아크릴 욕조 내벽 튜브 (Shape + hole Extrude로 사면 둥근 모서리 완벽 밀폐!)
  const makeRoundedRectShape = (w, d, r) => {
    const s = new THREE.Shape();
    const hw = w / 2, hd = d / 2;
    s.moveTo(-hw + r, -hd); s.lineTo(hw - r, -hd); s.quadraticCurveTo(hw, -hd, hw, -hd + r);
    s.lineTo(hw, hd - r); s.quadraticCurveTo(hw, hd, hw - r, hd);
    s.lineTo(-hw + r, hd); s.quadraticCurveTo(-hw, hd, -hw, hd - r);
    s.lineTo(-hw, -hd + r); s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
    return s;
  };
  const makeRoundedRectHole = (w, d, r) => {
    const p = new THREE.Path();
    const hw = w / 2, hd = d / 2;
    p.moveTo(-hw + r, -hd); p.lineTo(hw - r, -hd); p.quadraticCurveTo(hw, -hd, hw, -hd + r);
    p.lineTo(hw, hd - r); p.quadraticCurveTo(hw, hd, hw - r, hd);
    p.lineTo(-hw + r, hd); p.quadraticCurveTo(-hw, hd, -hw, hd - r);
    p.lineTo(-hw, -hd + r); p.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
    return p;
  };
  const holeCx = tubMidX + 0.02;
  // 상단 흰색 아크릴 립 테두리 (1피스!)
  const lipShape = makeRoundedRectShape(1.72, 0.74, 0.15);
  lipShape.holes.push(makeRoundedRectHole(1.62, 0.64, 0.12));
  const lipGeom = new THREE.ExtrudeGeometry(lipShape, { depth: 0.022, bevelEnabled: true, bevelSegments: 4, bevelSize: 0.008, bevelThickness: 0.006, curveSegments: 32 });
  lipGeom.rotateX(-Math.PI / 2);
  lipGeom.computeVertexNormals();
  const lipMesh = new THREE.Mesh(lipGeom, tubInnerMat);
  lipMesh.position.set(holeCx, tubH + 0.012, 2.50);
  bathGroup.add(lipMesh);
  // 42cm 깊이 일체형 둥근 내벽 쉘 (틈 0%!)
  const wallShellShape = makeRoundedRectShape(1.66, 0.68, 0.13);
  wallShellShape.holes.push(makeRoundedRectHole(1.60, 0.62, 0.11));
  const wallShellGeom = new THREE.ExtrudeGeometry(wallShellShape, { depth: 0.43, bevelEnabled: false, curveSegments: 32 });
  wallShellGeom.rotateX(-Math.PI / 2);
  wallShellGeom.computeVertexNormals();
  const wallShellMesh = new THREE.Mesh(wallShellGeom, tubInnerMat);
  wallShellMesh.position.set(holeCx, 0.14, 2.50);
  bathGroup.add(wallShellMesh);
  // 매끈한 둥근 바닥판 (y=0.14)
  const floorTubGeom = new THREE.ExtrudeGeometry(makeRoundedRectShape(1.64, 0.66, 0.12), { depth: 0.03, bevelEnabled: false, curveSegments: 32 });
  floorTubGeom.rotateX(-Math.PI / 2);
  const floorTubMesh = new THREE.Mesh(floorTubGeom, tubInnerMat);
  floorTubMesh.position.set(holeCx, 0.12, 2.50);
  bathGroup.add(floorTubMesh);
  // 바닥 크롬 배수구 + 동쪽 오버플로우 캡 + 데크 크롬 욕조 수전·밸브 (48세그먼트!)
  const holeR = holeCx + 0.81;
  const tubDrain = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.010, 36), chromeMat);
  tubDrain.position.set(holeR - 0.22, 0.155, 2.50);
  bathGroup.add(tubDrain);
  const tubOverflow = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.014, 32), chromeMat);
  tubOverflow.rotation.z = Math.PI / 2;
  tubOverflow.position.set(holeR - 0.01, 0.44, 2.50);
  bathGroup.add(tubOverflow);
  const tubSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.18, 28), chromeMat);
  tubSpout.rotation.z = Math.PI / 2.2;
  tubSpout.position.set(holeR + 0.03, tubH + 0.08, 2.50);
  bathGroup.add(tubSpout);
  [-0.08, 0.08].forEach((dz) => {
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.065, 32), chromeMat);
    v.position.set(holeR + 0.10, tubH + 0.05, 2.18 + dz);
    bathGroup.add(v);
  });
  // 욕조 전면 가장자리에 걸친 흰색 발매트
  addRounded(0.46, 0.034, 0.22, 0.014, whiteTowelMat, tubMidX - 0.16, tubH + 0.044, 2.09, bathGroup);
  addRounded(0.46, 0.34, 0.030, 0.012, whiteTowelMat, tubMidX - 0.16, 0.42, 2.00, bathGroup);
  // 욕조 서쪽 림 위 검은 삼각대 묶음 (사진 547!)
  for (let t = 0; t < 3; t++) {
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 24), blackFrameMat);
    tr.rotation.x = Math.PI / 2;
    tr.position.set(X_W_SHW + 0.12 + t * 0.045, 0.60, 2.50);
    bathGroup.add(tr);
  }
  colliders.push({ minX: X_W_SHW, maxX: X_E, minZ: 1.96, maxZ: Z_S + 0.1 });

  // 동쪽 샤워 벽: 크롬 샤워봉 · 핸드샤워기 · 매립 벽 선반 · ★검은 대리석 턱 + 기괴한 컴퓨터 모니터★ (사진 547·548!)
  const sBar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.15, 28), chromeMat);
  sBar.position.set(X_E - 0.05, 1.62, 0.96);
  bathGroup.add(sBar);
  const sHead = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.022, 0.16, 32), chromeMat);
  sHead.rotation.z = 0.55;
  sHead.position.set(X_E - 0.10, 1.96, 0.96);
  bathGroup.add(sHead);
  addBox(0.06, 0.55, 0.48, wallTileNarrowMat, X_E - 0.02, 1.48, 1.62, bathGroup, false, true); // 매립 니치

  // 하단 블랙 대리석 턱 (X: 7.98..8.34, Y: 0..0.28, Z: 0.28..1.72) + ★샤워부스 검은 컴퓨터 모니터★
  addBox(0.36, 0.28, 1.44, blackMarbleMat, 8.16, 0.14, 1.00, bathGroup, true, true);
  // 바닥 사각 배수구 (사진 548!)
  addBox(0.14, 0.008, 0.14, chromeMat, 7.82, 0.006, 0.42, bathGroup, false, false);

  const bMonG = new THREE.Group();
  bMonG.position.set(8.14, 0.28, 0.96);
  bMonG.rotation.y = Math.PI * 0.5; // 사진 547·548대로 검은 뒷판이 서쪽(부스 안쪽)을 향하고 화면이 동벽을 향함!
  bathGroup.add(bMonG);
  addBox(0.24, 0.016, 0.18, blackFrameMat, 0, 0.008, 0, bMonG, true, true);
  addBox(0.036, 0.24, 0.028, blackFrameMat, 0, 0.13, -0.04, bMonG, true, true);
  const bMonBody = addBox(0.64, 0.37, 0.028, blackFrameMat, 0, 0.31, 0, bMonG, true, true);
  // 바닥으로 늘어진 검은 전원 케이블 코일
  const mCable = new THREE.CatmullRomCurve3([
    new THREE.Vector3(8.12, 0.44, 0.88),
    new THREE.Vector3(8.05, 0.29, 0.72),
    new THREE.Vector3(7.92, 0.008, 0.58),
    new THREE.Vector3(7.76, 0.008, 0.70),
    new THREE.Vector3(7.90, 0.008, 0.82)
  ]);
  bathGroup.add(new THREE.Mesh(new THREE.TubeGeometry(mCable, 28, 0.005, 12, false), blackFrameMat));

  registerInteractable(bMonBody, {
    id: "bath_shower_monitor",
    getPrompt: () => "샤워부스 대리석 턱 위 컴퓨터 모니터 조사",
    onInteract: () => ({
      sfx: "beep",
      toast: "🖥️ [단서 슬롯: 욕실 모니터] 왜 습식 샤워기 바로 아래에 27인치 모니터가 놓여 있을까? 전원선만 말려 있다..."
    })
  });
  colliders.push({ minX: 7.90, maxX: X_E + 0.1, minZ: 0.24, maxZ: 1.76 });

  // 서쪽 벽: 크롬 수건걸이 + 상단 접힌 흰 수건 선반 (사진 547!)
  addBox(0.08, 0.02, 0.65, chromeMat, X_W_SHW + 0.05, 0.92, 1.35, bathGroup, false, false);
  addBox(0.22, 0.025, 0.58, chromeMat, X_W_SHW + 0.12, 2.02, 1.80, bathGroup, false, false);
  addRounded(0.18, 0.10, 0.36, 0.03, whiteTowelMat, X_W_SHW + 0.12, 2.09, 1.80, bathGroup);

  // =========================================================================
  // 4. 북쪽 메인 변기 부스 (Z: -4.60 .. -2.95, X: 6.14 .. 8.35 — 사진 550·551·552!)
  // =========================================================================
  // 반투명 유리 파티션 (동측 X: 7.12 .. 8.35, Z = -2.95)
  addBox(X_E - 7.12, H - 0.06, 0.020, frostedPartMat, (X_E + 7.12) / 2, H / 2, Z_TOI, bathGroup, false, false);
  addBox(0.010, H - 0.06, 0.024, glassEdgeMat, 7.12, H / 2, Z_TOI, bathGroup, false, false);
  // 북쪽 변기 부스 여닫이 유리문 (X: 6.18 .. 7.12, 서쪽 경첩, 바깥쪽/안쪽 개방 + 동적 충돌체!)
  const toiletDoorCol = { minX: 6.14, maxX: 7.14, minZ: Z_TOI - 0.08, maxZ: Z_TOI + 0.08, disabled: true };
  colliders.push(toiletDoorCol);
  const toPv = new THREE.Group();
  toPv.position.set(6.18, (H - 0.16) / 2, Z_TOI);
  bathGroup.add(toPv);
  const toW = 0.90;
  const toGlass = new THREE.Mesh(new THREE.BoxGeometry(toW, H - 0.18, 0.018), frostedPartMat);
  toGlass.position.x = toW / 2;
  toPv.add(toGlass);
  const toHnd = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.08, 24), chromeMat);
  toHnd.rotation.x = Math.PI / 2;
  toHnd.position.set(toW - 0.10, -0.18, 0);
  toPv.add(toHnd);
  addBox(0.008, H - 0.18, 0.020, glassEdgeMat, toW, 0, 0, toPv, false, false);
  addBox(0.05, 0.08, 0.04, chromeMat, 0.03, 0.85, 0, toPv, false, false);
  addBox(0.05, 0.08, 0.04, chromeMat, 0.03, -0.85, 0, toPv, false, false);

  const toiletDoorInit = 1.25; // 초기 반쯤 열려 변기 부스가 보이도록!
  toPv.rotation.y = toiletDoorInit;
  const toiletDoor = {
    pivot: toPv,
    angle: toiletDoorInit,
    target: toiletDoorInit,
    maxAngle: 1.42, // 안쪽(-Z)으로 개방!
    colBox: toiletDoorCol
  };
  registerInteractable(toPv, {
    id: "bath_toilet_door",
    getPrompt: () => Math.abs(toiletDoor.target) > 0.2 ? "메인 변기 부스 유리문 닫기" : "메인 변기 부스 유리문 열기",
    onInteract: () => {
      toiletDoor.target = Math.abs(toiletDoor.target) > 0.2 ? 0 : toiletDoor.maxAngle;
      return { sfx: "click", toast: Math.abs(toiletDoor.target) > 0.2 ? "🚽 북쪽 메인 변기 부스 개방" : "🚪 변기 부스 유리문을 닫았습니다." };
    }
  });

  // ★ v7 실사형 스마트 비데 도기 변기 (동벽 등진 서향 -X, 사진 551대로 뚜껑 닫힘!) ★
  const toiG = createSculptedToilet(whitePorcelainMat, chromeMat, false);
  toiG.position.set(7.94, 0, -3.78);
  toiG.rotation.y = -Math.PI / 2; // 로컬 +Z(앞)가 서쪽(-X)을 향하도록!
  bathGroup.add(toiG);
  // 좌측 소형 흰 페달 휴지통 & 우측 소형 검은 원통 휴지통
  const wBin = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.17, 36), whitePorcelainMat);
  wBin.position.set(8.10, 0.085, -4.34);
  bathGroup.add(wBin);
  const z5BinPts = [
    new THREE.Vector2(0.001, 0), new THREE.Vector2(0.092, 0), new THREE.Vector2(0.110, 0.25),
    new THREE.Vector2(0.102, 0.25), new THREE.Vector2(0.086, 0.012), new THREE.Vector2(0.001, 0.012)
  ];
  const bBin = new THREE.Mesh(new THREE.LatheGeometry(z5BinPts, 44), blackFrameMat);
  bBin.position.set(7.98, 0.002, -3.22);
  bathGroup.add(bBin);
  colliders.push({ minX: 7.50, maxX: X_E + 0.1, minZ: -4.12, maxZ: -3.44 });

  // 북벽: 욕실 전화기 · 은색 비데 리모컨 · 빨간 비상벨 · 2구 크롬 휴지걸이 (사진 551!)
  const tWallG = new THREE.Group();
  tWallG.position.set(7.35, 0.92, Z_N + 0.04);
  bathGroup.add(tWallG);
  // 베이지 벽걸이 전화기
  addBox(0.085, 0.22, 0.05, new THREE.MeshStandardMaterial({ color: 0xd8cfc2, roughness: 0.45 }), -0.22, 0.04, 0, tWallG);
  // 은색 비데 리모컨 패널
  addBox(0.18, 0.11, 0.025, steelMat, -0.04, 0.06, 0, tWallG);
  // 빨간 비상벨 버튼
  const emerBtn = addBox(0.075, 0.085, 0.028, steelMat, 0.12, 0.06, 0, tWallG);
  const emerRed = addBox(0.036, 0.026, 0.032, redAlertMat, 0.12, 0.06, 0.008, tWallG, false, false);
  // 2구 크롬 휴지걸이
  [-0.08, 0.09].forEach((tx) => {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.10, 32), whiteTowelMat);
    r.rotation.z = Math.PI / 2;
    r.position.set(tx, -0.08, 0.04);
    tWallG.add(r);
  });

  const bathEmerMeta = {
    id: "bath_emergency_bell",
    getPrompt: () => "변기 부스 전화기 · 빨간 비상벨 조사",
    onInteract: () => ({
      sfx: "beep",
      toast: "🚨 [비상벨 & 욕실 전화기] 통화 연결음 없음 — 누군가 외부 회선(ZONE 3 배선함)을 차단한 듯합니다."
    })
  };
  registerInteractable(emerBtn, bathEmerMeta);
  registerInteractable(emerRed, bathEmerMeta);

  // ★ 천장 사각 점검구(점검 해치) & 환풍기 ★ (사진 552! 단서/침입 슬롯!)
  const hatchMesh = addBox(0.62, 0.018, 0.62, ceilMat, 7.28, H - 0.01, -3.88, bathGroup, false, false);
  // 점검구 검은 경계 테두리 & 은색 열쇠구멍
  addBox(0.64, 0.012, 0.012, blackFrameMat, 7.28, H - 0.014, -4.19, bathGroup, false, false);
  addBox(0.64, 0.012, 0.012, blackFrameMat, 7.28, H - 0.014, -3.57, bathGroup, false, false);
  addBox(0.012, 0.012, 0.64, blackFrameMat, 6.97, H - 0.014, -3.88, bathGroup, false, false);
  addBox(0.012, 0.012, 0.64, blackFrameMat, 7.59, H - 0.014, -3.88, bathGroup, false, false);
  const latch = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 24), chromeMat);
  latch.position.set(7.28, H - 0.018, -3.62);
  bathGroup.add(latch);
  // 환풍기 그릴
  addBox(0.24, 0.016, 0.24, new THREE.MeshStandardMaterial({ color: 0xe5e0d8, roughness: 0.6 }), 7.28, H - 0.01, -3.38, bathGroup, false, false);

  registerInteractable(hatchMesh, {
    id: "bath_ceiling_hatch",
    getPrompt: () => "변기 부스 천장 사각 점검구 조사",
    onInteract: () => ({
      sfx: "click",
      toast: "🔍 [천장 점검구] 잠금 래치가 살짝 돌아가 있습니다... 위쪽 천장 배관 공간으로 무언가 지나간 흔적! (단서 슬롯)"
    })
  });

  // =========================================================================
  // 5. ZONE 5 전용 웜화이트 조명 회로 (침실 동벽 2구 스위치 연동!)
  // =========================================================================
  const vanityLight = createVirtualPointLight(0xffcf84, 1.55, 6.5, 1.35);
  vanityLight.position.set(7.05, 2.42, -1.55);

  const toiletLight = createVirtualPointLight(0xffcf84, 1.15, 4.5, 1.4);
  toiletLight.position.set(7.25, 2.42, -3.80);

  const showerLight = createVirtualPointLight(0xffcf84, 1.45, 6.0, 1.35);
  showerLight.position.set(7.25, 2.42, 1.55);

  // =========================================================================
  // 6. ZONE 5 외벽 & 파티션 고정 충돌체 (문 통로는 동적 충돌체로 제어!)
  // =========================================================================
  colliders.push(
    { minX: X_E - 0.08, maxX: X_E + 0.5, minZ: Z_N - 0.3, maxZ: Z_S + 0.3 },        // 동쪽 외벽
    { minX: X_W_TOI - 0.3, maxX: X_E + 0.3, minZ: Z_N - 0.3, maxZ: Z_N + 0.10 },    // 북쪽 외벽
    { minX: X_W_SHW - 0.3, maxX: X_E + 0.3, minZ: Z_S - 0.10, maxZ: Z_S + 0.3 },    // 남쪽 외벽
    { minX: X_W_TOI - 0.25, maxX: X_W_TOI + 0.06, minZ: Z_N, maxZ: Z_TOI },         // 북쪽 변기 부스 서벽
    { minX: X_W_TOI, maxX: X_W_TOI + 0.30, minZ: Z_N, maxZ: Z_N + 0.44 },           // 북서 기둥 꺾임
    { minX: X_W_SHW - 0.25, maxX: X_W_SHW + 0.06, minZ: Z_SHW, maxZ: Z_S },         // 남쪽 샤워 부스 서벽
    { minX: 7.66, maxX: X_E + 0.1, minZ: -2.95, maxZ: 0.04 },                       // 동벽 세면대 & 화장대
    { minX: 7.12, maxX: X_E + 0.1, minZ: Z_TOI - 0.06, maxZ: Z_TOI + 0.06 },        // 북쪽 변기 유리 파티션
    { minX: 7.12, maxX: X_E + 0.1, minZ: Z_SHW - 0.06, maxZ: Z_SHW + 0.06 }         // 남쪽 샤워 유리 파티션
  );

  return {
    bathGroup,
    bathClutterGroup,
    vanityBulbMat,
    showerBulbMat,
    mirrorLedMat,
    shelfGlowMat,
    showerDoor,
    toiletDoor,
    lights: { vanityLight, toiletLight, showerLight }
  };
}
