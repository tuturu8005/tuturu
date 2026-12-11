import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

export function buildRoomShell(scene, tex, registerInteractable, colliders) {
  const shellGroup = new THREE.Group();
  shellGroup.name = "ROOM_SHELL";
  scene.add(shellGroup);

  const W = 5.50;
  const L = 8.60;
  const H = 2.75;
  const H_COFF = 2.94;

  // 공용 재질
  const carpetMat = new THREE.MeshStandardMaterial({
    map: tex.carpetMap,
    bumpMap: tex.carpetBump,
    bumpScale: 0.018,
    roughness: 0.92,
    metalness: 0.02
  });

  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.wallMap,
    color: 0xf4eadc,
    roughness: 0.86,
    metalness: 0.02
  });

  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0xf5ede2,
    roughness: 0.88,
    metalness: 0.0
  });

  const walnutMat = new THREE.MeshStandardMaterial({
    map: tex.walnutMap,
    roughness: 0.42,
    metalness: 0.06
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x261a14,
    roughness: 0.55,
    metalness: 0.08
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2ea,
    roughness: 0.22,
    metalness: 0.88
  });

  const ventMat = new THREE.MeshStandardMaterial({
    color: 0xcbd2d8,
    roughness: 0.5,
    metalness: 0.35
  });

  function addBox(w, h, d, mat, x, y, z, parent = shellGroup) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  // =========================================================================
  // 1. 바닥 (덩굴 카펫) & 걸레받이
  // =========================================================================
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, L), carpetMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(W / 2, 0, L / 2);
  shellGroup.add(floor);

  // 남벽/북벽/동벽/서벽 걸레받이 (높이 0.09m)
  addBox(W, 0.09, 0.02, darkTrimMat, W / 2, 0.045, L - 0.01);
  addBox(2.70, 0.09, 0.02, darkTrimMat, 2.70, 0.045, 0.01);
  addBox(0.35, 0.09, 0.02, darkTrimMat, 0.175, 0.045, 0.01);
  addBox(0.45, 0.09, 0.02, darkTrimMat, 5.275, 0.045, 0.01);
  addBox(0.02, 0.09, 1.40, darkTrimMat, W - 0.01, 0.045, 3.70);
  addBox(0.02, 0.09, 3.00, darkTrimMat, W - 0.01, 0.045, 7.10);
  addBox(0.02, 0.09, 0.50, darkTrimMat, W - 0.01, 0.045, 0.25);

  // =========================================================================
  // 2. 천장 & 듀얼 우물천장 ①·② (실제 단차 + 웜화이트 간접조명 띠)
  // =========================================================================
  const coffer1 = { x1: 0.72, x2: 4.88, z1: 0.62, z2: 3.84 };
  const coffer2 = { x1: 0.72, x2: 4.88, z1: 4.32, z2: 7.92 };

  // 평천장(y = 2.75) 6개 조각으로 구멍 2개 뚫기
  const addFlatCeil = (x1, x2, z1, z2) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), ceilingMat);
    m.rotation.x = Math.PI / 2;
    m.position.set((x1 + x2) / 2, H, (z1 + z2) / 2);
    shellGroup.add(m);
  };
  addFlatCeil(0, 0.72, 0, L);                 // 서쪽 띠
  addFlatCeil(4.88, W, 0, L);                 // 동쪽 띠
  addFlatCeil(0.72, 4.88, 0, 0.62);           // 북쪽 띠
  addFlatCeil(0.72, 4.88, 3.84, 4.32);        // 중앙 브릿지
  addFlatCeil(0.72, 4.88, 7.92, L);           // 남쪽 띠

  const coveEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d4,
    emissive: 0xffc978,
    emissiveIntensity: 1.55,
    roughness: 0.4
  });

  const cofferUpperMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e4,
    emissive: 0xffd18c,
    emissiveIntensity: 0.22,
    roughness: 0.85
  });

  [coffer1, coffer2].forEach((cf) => {
    const cw = cf.x2 - cf.x1;
    const cl = cf.z2 - cf.z1;
    const cx = (cf.x1 + cf.x2) / 2;
    const cz = (cf.z1 + cf.z2) / 2;
    const rise = H_COFF - H;

    // 우물 상단 천장판
    const top = new THREE.Mesh(new THREE.PlaneGeometry(cw, cl), cofferUpperMat);
    top.rotation.x = Math.PI / 2;
    top.position.set(cx, H_COFF, cz);
    shellGroup.add(top);

    // 우물 4면 수직 턱 + 간접 LED 띠
    addBox(cw, rise, 0.04, ceilingMat, cx, H + rise / 2, cf.z1);
    addBox(cw, rise, 0.04, ceilingMat, cx, H + rise / 2, cf.z2);
    addBox(0.04, rise, cl, ceilingMat, cf.x1, H + rise / 2, cz);
    addBox(0.04, rise, cl, ceilingMat, cf.x2, H + rise / 2, cz);

    // 4면 발광 간접등 스트립
    addBox(cw - 0.06, 0.045, 0.025, coveEmissiveMat, cx, H + 0.045, cf.z1 + 0.03);
    addBox(cw - 0.06, 0.045, 0.025, coveEmissiveMat, cx, H + 0.045, cf.z2 - 0.03);
    addBox(0.025, 0.045, cl - 0.06, coveEmissiveMat, cf.x1 + 0.03, H + 0.045, cz);
    addBox(0.025, 0.045, cl - 0.06, coveEmissiveMat, cf.x2 - 0.03, H + 0.045, cz);
  });

  // 동쪽 대리석 붙박이장 위 숨겨진 천장 5cm 틈빛 (침실 ROOM 스위치 연동!)
  const slitEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0xfff2d6,
    emissive: 0xffc66d,
    emissiveIntensity: 1.7,
    roughness: 0.35
  });
  // 슬릿 하우징 & 발광바 (대리석 가로 2.5m × 세로 0.05m)
  addBox(0.07, 0.015, 2.50, darkTrimMat, W - 0.06, H - 0.004, 1.75);
  addBox(0.05, 0.018, 2.46, slitEmissiveMat, W - 0.06, H - 0.008, 1.75);

  // 천장 중앙 원형 매입등 2개 (우물 ② & 브릿지)
  const downlightBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff4de,
    emissive: 0xffcf82,
    emissiveIntensity: 1.1
  });
  [[2.80, 6.12], [2.80, 4.08]].forEach(([dx, dz]) => {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.015, 16), chromeMat);
    rim.position.set(dx, dz === 4.08 ? H - 0.005 : H_COFF - 0.005, dz);
    shellGroup.add(rim);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.018, 16), downlightBulbMat);
    bulb.position.set(dx, dz === 4.08 ? H - 0.008 : H_COFF - 0.008, dz);
    shellGroup.add(bulb);
  });

  // =========================================================================
  // 3. 북쪽 우물천장 ① 중앙 — 6구 크리스탈 샹들리에 (자줏빛 갓)
  // =========================================================================
  const chandelier = new THREE.Group();
  chandelier.position.set(2.86, H_COFF, 2.22);
  shellGroup.add(chandelier);

  const plumShadeMat = new THREE.MeshStandardMaterial({
    color: 0x3b2232,
    emissive: 0x9a4e26,
    emissiveIntensity: 0.55,
    roughness: 0.72,
    side: THREE.DoubleSide
  });
  const chandBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5df,
    emissive: 0xffc86e,
    emissiveIntensity: 1.9
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    roughness: 0.08,
    metalness: 0.25,
    transparent: true,
    opacity: 0.85
  });

  // 천장 로제트 + 크롬 중심봉 + 크리스탈 구슬
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.05, 16), chromeMat);
  canopy.position.y = -0.025;
  chandelier.add(canopy);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.58, 12), chromeMat);
  stem.position.y = -0.32;
  chandelier.add(stem);

  const centerOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 1), crystalMat);
  centerOrb.position.y = -0.63;
  chandelier.add(centerOrb);

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.25;
    const armG = new THREE.Group();
    armG.rotation.y = ang;
    chandelier.add(armG);

    // 곡선 팔 근사 (하향 + 외향 크롬 튜브)
    const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 8), chromeMat);
    arm1.position.set(0.11, -0.56, 0);
    arm1.rotation.z = 1.25;
    armG.add(arm1);

    const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.20, 8), chromeMat);
    arm2.position.set(0.27, -0.49, 0);
    arm2.rotation.z = 0.42;
    armG.add(arm2);

    // 자줏빛 패브릭 갓
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.082, 0.145, 14, 1, true), plumShadeMat);
    shade.position.set(0.32, -0.37, 0);
    armG.add(shade);

    // 내부 따뜻한 전구
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), chandBulbMat);
    bulb.position.set(0.32, -0.39, 0);
    armG.add(bulb);

    // 크리스탈 드롭
    const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), crystalMat);
    drop.scale.set(0.7, 1.6, 0.7);
    drop.position.set(0.30, -0.52, 0);
    armG.add(drop);
  }

  // =========================================================================
  // 4. 남쪽 벽 (TV 아트월 벽면, z = 8.60)
  // =========================================================================
  addBox(W, H, 0.14, wallMat, W / 2, H / 2, L + 0.07);

  // =========================================================================
  // 5. 북쪽 아일랜드 가벽 (z = 0) + LOTTE/RLWRLD 배너 + 포켓 슬라이딩 도어 ①·②
  // =========================================================================
  const DOOR_H = 2.28;
  // 좌측 기둥벽 (x = 0..0.35), 중앙 아일랜드 가벽 (x = 1.35..4.05), 우측 벽 (x = 5.05..5.50)
  addBox(0.35, H, 0.18, wallMat, 0.175, H / 2, -0.09);
  addBox(2.70, H, 0.22, wallMat, 2.70, H / 2, -0.11); // 포켓 도어 수납용 두꺼운 가벽
  addBox(0.45, H, 0.18, wallMat, 5.275, H / 2, -0.09);
  // 문 ①·② 상인방 (y = 2.28..2.75)
  addBox(1.00, H - DOOR_H, 0.18, wallMat, 0.85, DOOR_H + (H - DOOR_H) / 2, -0.09);
  addBox(1.00, H - DOOR_H, 0.18, wallMat, 4.55, DOOR_H + (H - DOOR_H) / 2, -0.09);

  // 북쪽 배너 (LOTTE / RLWRLD)
  const bannerMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 0.74),
    new THREE.MeshStandardMaterial({ map: tex.bannerMap, roughness: 0.72, metalness: 0.02 })
  );
  bannerMesh.position.set(2.70, 1.80, 0.012);
  shellGroup.add(bannerMesh);

  // 포켓 도어 문틀 (월넛)
  const buildDoorFrame = (xCenter) => {
    addBox(0.06, DOOR_H, 0.20, walnutMat, xCenter - 0.50, DOOR_H / 2, -0.08);
    addBox(0.06, DOOR_H, 0.20, walnutMat, xCenter + 0.50, DOOR_H / 2, -0.08);
    addBox(1.08, 0.06, 0.20, walnutMat, xCenter, DOOR_H + 0.02, -0.08);
  };
  buildDoorFrame(0.85);
  buildDoorFrame(4.55);

  // 포켓 슬라이딩 도어 생성 (매립 손잡이 한계 ~13.5cm 엄수!)
  const pocketDoors = [];
  function createPocketDoor(id, label, xCenter, slideDir) {
    // slideDir: +1 (Door 1 -> 오른쪽 아일랜드 벽으로 열림), -1 (Door 2 -> 왼쪽 아일랜드 벽으로 열림)
    const leafW = 0.98;
    const doorG = new THREE.Group();
    doorG.position.set(xCenter, DOOR_H / 2, -0.09);
    shellGroup.add(doorG);

    const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, DOOR_H - 0.02, 0.045), walnutMat);
    doorG.add(leaf);

    // 움푹 파인 매립 손잡이 (리딩 엣지에서 7.5cm 안쪽)
    const handleX = -slideDir * (leafW / 2 - 0.075);
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.3, metalness: 0.85 });
    const hFront = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.145, 0.012), handleMat);
    hFront.position.set(handleX, -0.14, 0.024);
    doorG.add(hFront);
    const hBack = hFront.clone();
    hBack.position.z = -0.024;
    doorG.add(hBack);

    // 실물 규칙: open=0 (완전 닫힘) / open=0.5 (반닫힘, 사진 기본) / open=1.0 (매립 손잡이 보이는 ~13.5cm 한계!)
    const maxTravel = leafW - 0.135; // 0.845m 이동 → 0.135m 돌출 유지!
    const state = {
      id,
      label,
      group: doorG,
      baseX: xCenter,
      slideDir,
      maxTravel,
      openRatio: 0.50,
      targetRatio: 0.50
    };
    doorG.position.x = xCenter + slideDir * maxTravel * state.openRatio;
    pocketDoors.push(state);

    registerInteractable(leaf, {
      id,
      getPrompt: () => {
        if (state.targetRatio > 0.85) return `${label} 닫기 (현재 손잡이 한계까지 열림)`;
        if (state.targetRatio < 0.15) return `${label} 열기 (매립 손잡이 한계까지)`;
        return `${label} 끝까지 열기 (손잡이 한계 ~13.5cm)`;
      },
      onInteract: () => {
        if (state.targetRatio < 0.85) state.targetRatio = 1.0;
        else state.targetRatio = 0.0;
        return {
          sfx: "slide",
          toast: state.targetRatio > 0.5
            ? `🚪 ${label}: 매립 손잡이가 보이는 한계(~13.5cm)까지 열었습니다. (침실 ZONE 2는 다음 단계 확장)`
            : `🚪 ${label}: 완전히 닫았습니다.`
        };
      }
    });
  }
  createPocketDoor("pocket_door_1", "포켓 슬라이딩 문 ① (북서·침실)", 0.85, +1);
  createPocketDoor("pocket_door_2", "포켓 슬라이딩 문 ② (북동·침실)", 4.55, -1);

  // 북쪽 문 너머 침실(ZONE 2) 미리보기 쉘 (빈 공간 방지용 어둑한 블루아워 침실 실루엣)
  const bedPreview = new THREE.Group();
  shellGroup.add(bedPreview);
  const bedFloor = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 2.4), carpetMat);
  bedFloor.rotation.x = -Math.PI / 2;
  bedFloor.position.set(2.75, 0, -1.2);
  bedPreview.add(bedFloor);
  const dimWallMat = new THREE.MeshStandardMaterial({ color: 0x5c6678, roughness: 0.9 });
  addBox(5.5, H, 0.12, dimWallMat, 2.75, H / 2, -2.4, bedPreview);
  addBox(0.12, H, 2.4, dimWallMat, 0, H / 2, -1.2, bedPreview);
  addBox(0.12, H, 2.4, dimWallMat, 5.5, H / 2, -1.2, bedPreview);
  const bedCeil = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 2.4), dimWallMat);
  bedCeil.rotation.x = Math.PI / 2;
  bedCeil.position.set(2.75, H, -1.2);
  bedPreview.add(bedCeil);
  // 침실 안쪽 은은한 푸른 창빛
  const bedBlueLight = new THREE.PointLight(0x6fa8dc, 0.55, 4.5);
  bedBlueLight.position.set(1.2, 1.8, -1.3);
  bedPreview.add(bedBlueLight);

  // =========================================================================
  // 6. 동쪽 벽 (x = 5.50) — 대리석 붙박이 알코브 + 소화기/온도조절기 벽 + 현관 출입구
  // =========================================================================
  // 북쪽 짧은 벽 (z = 0..0.50)
  addBox(0.16, H, 0.50, wallMat, W + 0.08, H / 2, 0.25);
  // 알코브 상인방 (z = 0.50..3.00, y = 2.34..2.75)
  const ALC_H = 2.34;
  addBox(0.16, H - ALC_H, 2.50, wallMat, W + 0.08, ALC_H + (H - ALC_H) / 2, 1.75);
  // 알코브 내부 매립 박스 (x = 5.50..6.15, z = 0.50..3.00)
  addBox(0.10, ALC_H, 2.56, wallMat, W + 0.68, ALC_H / 2, 1.75); // 알코브 뒷벽
  addBox(0.68, ALC_H, 0.08, wallMat, W + 0.34, ALC_H / 2, 0.46); // 북측벽
  addBox(0.68, ALC_H, 0.08, wallMat, W + 0.34, ALC_H / 2, 3.04); // 남측벽
  addBox(0.68, 0.08, 2.56, ceilingMat, W + 0.34, ALC_H + 0.02, 1.75); // 알코브 천장

  // 알코브 월넛 프레임
  addBox(0.08, ALC_H, 0.07, walnutMat, W + 0.01, ALC_H / 2, 0.50);
  addBox(0.08, ALC_H, 0.07, walnutMat, W + 0.01, ALC_H / 2, 3.00);
  addBox(0.08, 0.07, 2.57, walnutMat, W + 0.01, ALC_H, 1.75);

  // 알코브 상단 매립 스포트라이트 2구 (입구 위 버튼 연동)
  const alcoveSpotMat = new THREE.MeshStandardMaterial({
    color: 0xfff4dd,
    emissive: 0xffc66e,
    emissiveIntensity: 1.8
  });
  [1.18, 2.32].forEach((sz) => {
    const spRim = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.014, 14), chromeMat);
    spRim.position.set(W + 0.30, ALC_H - 0.02, sz);
    shellGroup.add(spRim);
    const spBulb = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.016, 14), alcoveSpotMat);
    spBulb.position.set(W + 0.30, ALC_H - 0.024, sz);
    shellGroup.add(spBulb);
  });

  // 알코브 위 에어컨 그릴
  addBox(0.02, 0.14, 0.72, ventMat, W - 0.008, 2.52, 1.75);

  // 중간 벽 (온도조절기 + 소화기 2대, z = 3.00..4.40)
  addBox(0.16, H, 1.40, wallMat, W + 0.08, H / 2, 3.70);

  // 현관 출입구 상인방 (z = 4.40..5.60, y = 2.28..2.75) + 에어컨 그릴 + 월넛 문틀
  addBox(0.16, H - DOOR_H, 1.20, wallMat, W + 0.08, DOOR_H + (H - DOOR_H) / 2, 5.00);
  addBox(0.02, 0.14, 0.88, ventMat, W - 0.008, 2.52, 5.00);
  addBox(0.18, DOOR_H, 0.06, walnutMat, W + 0.04, DOOR_H / 2, 4.40);
  addBox(0.18, DOOR_H, 0.06, walnutMat, W + 0.04, DOOR_H / 2, 5.60);
  addBox(0.18, 0.06, 1.26, walnutMat, W + 0.04, DOOR_H + 0.02, 5.00);

  // 현관 복도(ZONE 3) 짧은 실루엣 엿보기 공간 (대리석 바닥 + 닫힌 검은 현관문)
  const foyerPeek = new THREE.Group();
  shellGroup.add(foyerPeek);
  const fFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(2.10, 1.45),
    new THREE.MeshStandardMaterial({ map: tex.foyerMarbleMap, roughness: 0.35, metalness: 0.08 })
  );
  fFloor.rotation.x = -Math.PI / 2;
  fFloor.position.set(W + 1.05, 0.002, 5.00);
  foyerPeek.add(fFloor);
  addBox(2.10, H, 0.10, wallMat, W + 1.05, H / 2, 4.28, foyerPeek);
  addBox(2.10, H, 0.10, wallMat, W + 1.05, H / 2, 5.72, foyerPeek);
  addBox(2.10, 0.08, 1.45, ceilingMat, W + 1.05, H, 5.00, foyerPeek);
  // 원경 닫힌 블랙 현관문
  const mainDoorMat = new THREE.MeshStandardMaterial({ color: 0x1d1613, roughness: 0.55, metalness: 0.12 });
  const foyerEndDoor = addBox(0.10, 2.22, 1.02, mainDoorMat, W + 2.02, 1.11, 5.00, foyerPeek);
  addBox(0.12, 0.18, 0.24, chromeMat, W + 1.98, 1.56, 5.00, foyerPeek); // 대피도 명판
  const foyerDimLight = new THREE.PointLight(0xffcf88, 0.45, 3.5);
  foyerDimLight.position.set(W + 1.0, 2.35, 5.0);
  foyerPeek.add(foyerDimLight);

  registerInteractable(foyerEndDoor, {
    id: "foyer_zone3_preview",
    getPrompt: () => "ZONE 3 현관 복도 (다음 단계 확장 예정)",
    onInteract: () => ({
      sfx: "click",
      toast: "🚪 ZONE 3 현관 복도 & 게스트 화장실은 2단계 업데이트에서 개방됩니다!"
    })
  });

  // 남동쪽 벽 (스위치 + 크림 1인 소파 ①, z = 5.60..8.60)
  addBox(0.16, H, 3.00, wallMat, W + 0.08, H / 2, 7.10);

  // =========================================================================
  // 7. 서쪽 외벽 (x = 0) — 통창 ①, 돌출 기둥 + 액자, 통창 ②, 16:56 서울 스카이라인 & 이중 전동커튼
  // =========================================================================
  const SILL_H = 0.58;
  const PELMET_Y = 2.38;

  // 서벽 솔리드 구간 (북쪽 0..0.30, 중앙 기둥 2.90..4.30, 남쪽 7.50..8.60)
  addBox(0.18, H, 0.30, wallMat, -0.09, H / 2, 0.15);
  addBox(0.18, H, 1.10, wallMat, -0.09, H / 2, 8.05);

  // 돌출 구조 기둥 (x = 0..0.62, z = 2.90..4.30)
  addBox(0.62, H, 1.40, wallMat, 0.31, H / 2, 3.60);
  addBox(0.64, 0.09, 1.42, darkTrimMat, 0.31, 0.045, 3.60);

  // 돌출 기둥 동쪽 면 정사각 액자
  const frameBack = addBox(0.03, 0.54, 0.54, darkTrimMat, 0.635, 1.62, 3.60);
  const artFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.48, 0.48),
    new THREE.MeshStandardMaterial({ map: tex.pillarArtMap, roughness: 0.5 })
  );
  artFace.rotation.y = Math.PI / 2;
  artFace.position.set(0.652, 1.62, 3.60);
  shellGroup.add(artFace);
  void frameBack;

  // 기둥 하단 콘센트 플레이트 3구
  for (let i = 0; i < 3; i++) {
    addBox(0.015, 0.09, 0.07, new THREE.MeshStandardMaterial({ color: 0xe6dfd4, roughness: 0.4 }), 0.625, 0.24, 3.84 + i * 0.14);
  }

  // 통창 ① (z=0.30..2.90) & 통창 ② (z=4.30..7.50) 프레임 + 유리 + 이중 전동 커튼
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xb7d9f0,
    roughness: 0.08,
    metalness: 0.18,
    transparent: true,
    opacity: 0.16
  });

  const beigeCurtainMat = new THREE.MeshStandardMaterial({
    map: tex.curtainBeigeMap,
    color: 0xf3e4d0,
    roughness: 0.88,
    side: THREE.DoubleSide
  });

  const sheerCurtainMat = new THREE.MeshStandardMaterial({
    map: tex.curtainSheerMap,
    color: 0xf6f9fc,
    roughness: 0.9,
    transparent: true,
    opacity: 0.66,
    side: THREE.DoubleSide
  });

  const curtainSystem = {
    blackoutOpen: 1.0,  // 0 = 완전 닫힘(중앙 미세 푸른 틈), 1 = 완전 열림
    sheerOpen: 1.0,
    blackoutTarget: 1.0,
    sheerTarget: 1.0,
    panels: []
  };

  const buildWindow = (z1, z2) => {
    const zw = z2 - z1;
    const zc = (z1 + z2) / 2;
    const winH = PELMET_Y - SILL_H;

    // 창 하단 벽 & 어두운 우드 창틀 선반
    addBox(0.18, SILL_H, zw, wallMat, -0.09, SILL_H / 2, zc);
    addBox(0.24, 0.045, zw + 0.04, darkTrimMat, -0.02, SILL_H, zc);
    // 창 상단 커튼 박스(펠멧)
    addBox(0.24, H - PELMET_Y, zw + 0.08, wallMat, 0.04, PELMET_Y + (H - PELMET_Y) / 2, zc);
    // 창 좌우 다크 알루미늄 프레임 & 유리
    addBox(0.06, winH, 0.05, darkTrimMat, -0.08, SILL_H + winH / 2, z1 + 0.025);
    addBox(0.06, winH, 0.05, darkTrimMat, -0.08, SILL_H + winH / 2, z2 - 0.025);
    addBox(0.06, 0.05, zw, darkTrimMat, -0.08, PELMET_Y - 0.02, zc);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(zw, winH), glassMat);
    pane.rotation.y = Math.PI / 2;
    pane.position.set(-0.08, SILL_H + winH / 2, zc);
    shellGroup.add(pane);

    // 이중 커튼 패널 (좌/우 각각 속커튼 + 겉커튼)
    const curtH = PELMET_Y - 0.03;
    const halfW = zw / 2;

    const makePair = (xPos, mat, isBlackout) => {
      const leftMesh = new THREE.Mesh(new THREE.BoxGeometry(0.024, curtH, halfW), mat);
      const rightMesh = new THREE.Mesh(new THREE.BoxGeometry(0.024, curtH, halfW), mat);
      leftMesh.position.set(xPos, curtH / 2 + 0.01, z1 + halfW / 2);
      rightMesh.position.set(xPos, curtH / 2 + 0.01, z2 - halfW / 2);
      shellGroup.add(leftMesh, rightMesh);
      curtainSystem.panels.push({
        isBlackout,
        z1,
        z2,
        halfW,
        leftMesh,
        rightMesh
      });
    };
    makePair(0.03, sheerCurtainMat, false);
    makePair(0.11, beigeCurtainMat, true);
  };

  buildWindow(0.30, 2.90); // 통창 ①
  buildWindow(4.30, 7.50); // 통창 ②

  // 커튼 패널 위치·스케일 갱신 함수
  function applyCurtainMeshes() {
    curtainSystem.panels.forEach((p) => {
      const open = p.isBlackout ? curtainSystem.blackoutOpen : curtainSystem.sheerOpen;
      // 열림=1 -> 양 끝단에 18% 폭으로 주름져 모임 / 닫힘=0 -> 중앙까지 꽉 닫힘 (겉커튼은 0.014m 미세 푸른 틈 유지!)
      const gap = p.isBlackout ? 0.012 : 0.002;
      const minScale = 0.16;
      const maxScale = Math.max(0.2, (p.halfW - gap) / p.halfW);
      const sc = maxScale - open * (maxScale - minScale);
      const curW = p.halfW * sc;

      p.leftMesh.scale.z = sc;
      p.leftMesh.position.z = p.z1 + curW / 2;

      p.rightMesh.scale.z = sc;
      p.rightMesh.position.z = p.z2 - curW / 2;
    });
  }
  applyCurtainMeshes();
  curtainSystem.applyCurtainMeshes = applyCurtainMeshes;

  // =========================================================================
  // 8. 창밖 2026-12-10 16:56 블루아워 서울 파노라마 스카이라인 (DOUZONE 시차 뷰)
  // =========================================================================
  const skyPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 17),
    new THREE.MeshBasicMaterial({ map: tex.seoulSkylineMap })
  );
  skyPlane.rotation.y = Math.PI / 2;
  skyPlane.position.set(-14.5, 2.2, 4.3);
  shellGroup.add(skyPlane);

  // =========================================================================
  // 9. 외벽 & 구조 기둥 충돌체 등록 (플레이어가 벽/닫힌 문 통과 방지)
  // =========================================================================
  colliders.push(
    { minX: -0.5, maxX: 0.16, minZ: -0.5, maxZ: L + 0.5 },   // 서쪽 통창벽
    { minX: 0.0,  maxX: 0.66, minZ: 2.86, maxZ: 4.34 },      // 서쪽 돌출 기둥
    { minX: W - 0.12, maxX: W + 1.0, minZ: -0.5, maxZ: L + 0.5 }, // 동쪽 벽 (현관/알코브 경계)
    { minX: -0.5, maxX: W + 0.5, minZ: L - 0.18, maxZ: L + 0.5 }, // 남쪽 TV벽
    { minX: -0.5, maxX: W + 0.5, minZ: -0.5, maxZ: 0.16 }    // 북쪽 침실 경계 (2단계 개방 전까지)
  );

  return {
    shellGroup,
    coveEmissiveMat,
    cofferUpperMat,
    slitEmissiveMat,
    downlightBulbMat,
    plumShadeMat,
    chandBulbMat,
    alcoveSpotMat,
    pocketDoors,
    curtainSystem
  };
}
