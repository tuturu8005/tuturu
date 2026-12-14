import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

export function createPleatedCurtainGeometry(width, height, folds = 8, depth = 0.036) {
  const segX = folds * 4;
  const geom = new THREE.PlaneGeometry(width, height, segX, 4);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = (x / width) + 0.5;
    const v = 0.5 - (y / height);
    const amp = depth * (0.45 + 0.55 * v);
    const wave = Math.sin(u * folds * Math.PI * 2) * amp;
    pos.setZ(i, wave);
  }
  geom.computeVertexNormals();
  geom.rotateY(Math.PI / 2);
  return geom;
}

export function buildRoomShell(scene, tex, registerInteractable, colliders) {
  const shellGroup = new THREE.Group();
  shellGroup.name = "ROOM_SHELL";
  scene.add(shellGroup);

  const W = 5.50;
  const L = 8.60;
  const H = 2.75;
  const H_COFF = 2.94;

  const carpetMat = new THREE.MeshStandardMaterial({
    map: tex.carpetMap,
    bumpMap: tex.carpetBump,
    bumpScale: 0.014,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.22
  });

  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.wallMap,
    color: 0xf4ebde,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.25
  });

  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0xf6efe4,
    roughness: 0.90,
    metalness: 0.0,
    envMapIntensity: 0.2
  });

  const walnutMat = new THREE.MeshStandardMaterial({
    map: tex.walnutMap,
    roughness: 0.40,
    metalness: 0.06,
    envMapIntensity: 0.45
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x261a14,
    roughness: 0.50,
    metalness: 0.08,
    envMapIntensity: 0.35
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe6ecf3,
    roughness: 0.16,
    metalness: 0.92,
    envMapIntensity: 1.15
  });

  const ventMat = new THREE.MeshStandardMaterial({
    color: 0xcbd2d8,
    roughness: 0.48,
    metalness: 0.35
  });

  function addBox(w, h, d, mat, x, y, z, parent = shellGroup, cast = false, recv = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  // =========================================================================
  // 1. 메인룸 바닥 (실사 덩굴 카펫) & 걸레받이
  // =========================================================================
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, L), carpetMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(W / 2, 0, L / 2);
  floor.receiveShadow = true;
  shellGroup.add(floor);

  addBox(W, 0.09, 0.02, darkTrimMat, W / 2, 0.045, L - 0.01);
  addBox(2.70, 0.09, 0.02, darkTrimMat, 2.70, 0.045, 0.01);
  addBox(0.35, 0.09, 0.02, darkTrimMat, 0.175, 0.045, 0.01);
  addBox(0.45, 0.09, 0.02, darkTrimMat, 5.275, 0.045, 0.01);
  addBox(0.02, 0.09, 1.40, darkTrimMat, W - 0.01, 0.045, 3.70);
  addBox(0.02, 0.09, 3.00, darkTrimMat, W - 0.01, 0.045, 7.10);
  addBox(0.02, 0.09, 0.50, darkTrimMat, W - 0.01, 0.045, 0.25);

  // =========================================================================
  // 2. 메인룸 천장 & 듀얼 우물천장 ①·② + 대리석 위 5cm 숨겨진 틈빛 (침실 ROOM 연동!)
  // =========================================================================
  const coffer1 = { x1: 0.72, x2: 4.88, z1: 0.62, z2: 3.84 };
  const coffer2 = { x1: 0.72, x2: 4.88, z1: 4.32, z2: 7.92 };

  const addFlatCeil = (x1, x2, z1, z2) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), ceilingMat);
    m.rotation.x = Math.PI / 2;
    m.position.set((x1 + x2) / 2, H, (z1 + z2) / 2);
    shellGroup.add(m);
  };
  addFlatCeil(0, 0.72, 0, L);
  addFlatCeil(4.88, W, 0, L);
  addFlatCeil(0.72, 4.88, 0, 0.62);
  addFlatCeil(0.72, 4.88, 3.84, 4.32);
  addFlatCeil(0.72, 4.88, 7.92, L);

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

    const top = new THREE.Mesh(new THREE.PlaneGeometry(cw, cl), cofferUpperMat);
    top.rotation.x = Math.PI / 2;
    top.position.set(cx, H_COFF, cz);
    shellGroup.add(top);

    addBox(cw, rise, 0.04, ceilingMat, cx, H + rise / 2, cf.z1, shellGroup, false, false);
    addBox(cw, rise, 0.04, ceilingMat, cx, H + rise / 2, cf.z2, shellGroup, false, false);
    addBox(0.04, rise, cl, ceilingMat, cf.x1, H + rise / 2, cz, shellGroup, false, false);
    addBox(0.04, rise, cl, ceilingMat, cf.x2, H + rise / 2, cz, shellGroup, false, false);

    addBox(cw - 0.06, 0.045, 0.025, coveEmissiveMat, cx, H + 0.045, cf.z1 + 0.03, shellGroup, false, false);
    addBox(cw - 0.06, 0.045, 0.025, coveEmissiveMat, cx, H + 0.045, cf.z2 - 0.03, shellGroup, false, false);
    addBox(0.025, 0.045, cl - 0.06, coveEmissiveMat, cf.x1 + 0.03, H + 0.045, cz, shellGroup, false, false);
    addBox(0.025, 0.045, cl - 0.06, coveEmissiveMat, cf.x2 - 0.03, H + 0.045, cz, shellGroup, false, false);
  });

  const slitEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0xfff2d6,
    emissive: 0xffc66d,
    emissiveIntensity: 1.7,
    roughness: 0.35
  });
  addBox(0.07, 0.015, 2.50, darkTrimMat, W - 0.06, H - 0.004, 1.75, shellGroup, false, false);
  addBox(0.05, 0.018, 2.46, slitEmissiveMat, W - 0.06, H - 0.008, 1.75, shellGroup, false, false);

  const downlightBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff4de,
    emissive: 0xffcf82,
    emissiveIntensity: 1.15
  });
  [[2.80, 6.12], [2.80, 4.08]].forEach(([dx, dz]) => {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.015, 18), chromeMat);
    rim.position.set(dx, dz === 4.08 ? H - 0.005 : H_COFF - 0.005, dz);
    shellGroup.add(rim);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.018, 18), downlightBulbMat);
    bulb.position.set(dx, dz === 4.08 ? H - 0.008 : H_COFF - 0.008, dz);
    shellGroup.add(bulb);
  });

  // =========================================================================
  // 3. 정밀 곡선 팔 6구 크리스탈 샹들리에 (자줏빛 갓)
  // =========================================================================
  const chandelier = new THREE.Group();
  chandelier.position.set(2.86, H_COFF, 2.22);
  shellGroup.add(chandelier);

  const plumShadeMat = new THREE.MeshStandardMaterial({
    color: 0x3b2232,
    emissive: 0x9a4e26,
    emissiveIntensity: 0.55,
    roughness: 0.70,
    side: THREE.DoubleSide
  });
  const chandBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5df,
    emissive: 0xffc86e,
    emissiveIntensity: 1.95
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xf8fbff,
    roughness: 0.08,
    metalness: 0.22,
    envMapIntensity: 1.3,
    transparent: true,
    opacity: 0.88
  });

  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.062, 0.055, 18), chromeMat);
  canopy.position.y = -0.025;
  chandelier.add(canopy);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.018, 0.58, 14), chromeMat);
  stem.position.y = -0.32;
  chandelier.add(stem);
  const hubCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.036, 0.075, 16), chromeMat);
  hubCollar.position.y = -0.56;
  chandelier.add(hubCollar);
  const centerOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 2), crystalMat);
  centerOrb.position.y = -0.64;
  chandelier.add(centerOrb);

  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.03, -0.56, 0),
    new THREE.Vector3(0.14, -0.62, 0),
    new THREE.Vector3(0.28, -0.54, 0),
    new THREE.Vector3(0.32, -0.42, 0)
  ]);
  const armGeom = new THREE.TubeGeometry(armCurve, 16, 0.0075, 8, false);

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.25;
    const armG = new THREE.Group();
    armG.rotation.y = ang;
    chandelier.add(armG);

    armG.add(new THREE.Mesh(armGeom, chromeMat));
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.018, 0.014, 14), crystalMat);
    saucer.position.set(0.32, -0.43, 0);
    armG.add(saucer);

    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.086, 0.15, 18, 1, true), plumShadeMat);
    shade.position.set(0.32, -0.35, 0);
    armG.add(shade);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 12), chandBulbMat);
    bulb.position.set(0.32, -0.37, 0);
    armG.add(bulb);

    const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 1), crystalMat);
    drop.scale.set(0.65, 1.75, 0.65);
    drop.position.set(0.32, -0.49, 0);
    armG.add(drop);
  }

  // =========================================================================
  // 4. 남쪽 벽 & 북쪽 아일랜드 가벽 + 포켓 슬라이딩 도어 ①·② (v4: 실제 통과 가능!)
  // =========================================================================
  addBox(W, H, 0.14, wallMat, W / 2, H / 2, L + 0.07);

  const DOOR_H = 2.28;
  // 북쪽 아일랜드 가벽 (Z: -0.22 .. 0.00)
  addBox(0.35, H, 0.22, wallMat, 0.175, H / 2, -0.11);
  addBox(2.70, H, 0.22, wallMat, 2.70, H / 2, -0.11);
  addBox(0.45, H, 0.22, wallMat, 5.275, H / 2, -0.11);
  addBox(1.00, H - DOOR_H, 0.22, wallMat, 0.85, DOOR_H + (H - DOOR_H) / 2, -0.11);
  addBox(1.00, H - DOOR_H, 0.22, wallMat, 4.55, DOOR_H + (H - DOOR_H) / 2, -0.11);

  // 메인룸 쪽 LOTTE / RLWRLD 배너
  const bannerMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.38, 0.76),
    new THREE.MeshStandardMaterial({ map: tex.bannerMap, roughness: 0.76, metalness: 0.0 })
  );
  bannerMesh.position.set(2.70, 1.80, 0.006);
  bannerMesh.receiveShadow = true;
  shellGroup.add(bannerMesh);

  const buildDoorFrame = (xCenter) => {
    addBox(0.055, DOOR_H, 0.24, walnutMat, xCenter - 0.50, DOOR_H / 2, -0.11);
    addBox(0.055, DOOR_H, 0.24, walnutMat, xCenter + 0.50, DOOR_H / 2, -0.11);
    addBox(1.08, 0.055, 0.24, walnutMat, xCenter, DOOR_H + 0.02, -0.11);
  };
  buildDoorFrame(0.85);
  buildDoorFrame(4.55);

  // v4: 동적 충돌체가 연동되는 포켓 슬라이딩 문 ①·② (열면 침실로 직접 통과!)
  const pocketDoors = [];
  function createPocketDoor(id, label, xCenter, slideDir) {
    const leafW = 0.96;
    const doorG = new THREE.Group();
    doorG.position.set(xCenter, DOOR_H / 2, -0.11);
    shellGroup.add(doorG);

    const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, DOOR_H - 0.02, 0.045), walnutMat);
    leaf.receiveShadow = true;
    doorG.add(leaf);

    const handleX = -slideDir * (leafW / 2 - 0.075);
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.26, metalness: 0.85 });
    const hFront = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.145, 0.012), handleMat);
    hFront.position.set(handleX, -0.14, 0.024);
    doorG.add(hFront);
    const hBack = hFront.clone();
    hBack.position.z = -0.024;
    doorG.add(hBack);

    const maxTravel = leafW - 0.135; // 매립 손잡이 ~13.5cm 돌출 엄수!
    // 동적 충돌 박스: 문이 움직일 때마다 minX/maxX가 실시간으로 갱신됨
    const colBox = { minX: 0, maxX: 0, minZ: -0.18, maxZ: -0.04, disabled: false };
    colliders.push(colBox);

    const state = {
      id,
      label,
      group: doorG,
      baseX: xCenter,
      leafW,
      slideDir,
      maxTravel,
      openRatio: 0.88, // 초기 입장 시 침실이 자연스럽게 보이고 바로 통과 가능한 개방 상태 (손잡이 한계 인근)
      targetRatio: 0.88,
      colBox,
      syncCollider() {
        const curX = this.baseX + this.slideDir * this.maxTravel * this.openRatio;
        this.group.position.x = curX;
        // 벽 안으로 들어간 문짝 부분을 잘라내고 실제 통로(xCenter±0.48) 안에 남아있는 문짝만 충돌체로 유지!
        const openLeft = this.baseX - 0.48;
        const openRight = this.baseX + 0.48;
        const leafL = Math.max(openLeft, curX - this.leafW / 2);
        const leafR = Math.min(openRight, curX + this.leafW / 2);
        // 손잡이 한계(openRatio >= 0.72)까지 열렸으면 플레이어가 편하게 통과하도록 충돌 살짝 여유 부여
        if (this.openRatio >= 0.72 || leafR - leafL < 0.18) {
          this.colBox.disabled = true;
        } else {
          this.colBox.disabled = false;
          this.colBox.minX = leafL;
          this.colBox.maxX = leafR;
        }
      }
    };
    state.syncCollider();
    pocketDoors.push(state);

    registerInteractable(leaf, {
      id,
      getPrompt: () => {
        if (state.targetRatio > 0.75) return `${label} 닫기`;
        return `${label} 열기 (매립 손잡이 한계까지)`;
      },
      onInteract: () => {
        state.targetRatio = state.targetRatio > 0.75 ? 0.0 : 1.0;
        return {
          sfx: "slide",
          toast: state.targetRatio > 0.5
            ? `🚪 ${label}: 매립 손잡이 한계(~13.5cm)까지 개방! 침실로 통과할 수 있습니다.`
            : `🚪 ${label}: 닫았습니다.`
        };
      }
    });
  }
  createPocketDoor("pocket_door_1", "포켓 슬라이딩 문 ① (북서·침실)", 0.85, +1);
  createPocketDoor("pocket_door_2", "포켓 슬라이딩 문 ② (북동·침실)", 4.55, -1);

  // =========================================================================
  // 5. 동쪽 벽 — 대리석 알코브 + 현관 복도(ZONE 3) 엿보기 (침실 DOOR 스위치 거울등 연동!)
  // =========================================================================
  addBox(0.16, H, 0.50, wallMat, W + 0.08, H / 2, 0.25);
  const ALC_H = 2.34;
  addBox(0.16, H - ALC_H, 2.50, wallMat, W + 0.08, ALC_H + (H - ALC_H) / 2, 1.75);
  addBox(0.10, ALC_H, 2.56, wallMat, W + 0.68, ALC_H / 2, 1.75);
  addBox(0.68, ALC_H, 0.08, wallMat, W + 0.34, ALC_H / 2, 0.46);
  addBox(0.68, ALC_H, 0.08, wallMat, W + 0.34, ALC_H / 2, 3.04);
  addBox(0.68, 0.08, 2.56, ceilingMat, W + 0.34, ALC_H + 0.02, 1.75);
  addBox(0.08, ALC_H, 0.07, walnutMat, W + 0.01, ALC_H / 2, 0.50);
  addBox(0.08, ALC_H, 0.07, walnutMat, W + 0.01, ALC_H / 2, 3.00);
  addBox(0.08, 0.07, 2.57, walnutMat, W + 0.01, ALC_H, 1.75);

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

  addBox(0.02, 0.14, 0.72, ventMat, W - 0.008, 2.52, 1.75, shellGroup, false, false);
  addBox(0.16, H, 1.40, wallMat, W + 0.08, H / 2, 3.70);

  addBox(0.16, H - DOOR_H, 1.20, wallMat, W + 0.08, DOOR_H + (H - DOOR_H) / 2, 5.00);
  addBox(0.02, 0.14, 0.88, ventMat, W - 0.008, 2.52, 5.00, shellGroup, false, false);
  addBox(0.18, DOOR_H, 0.06, walnutMat, W + 0.04, DOOR_H / 2, 4.40);
  addBox(0.18, DOOR_H, 0.06, walnutMat, W + 0.04, DOOR_H / 2, 5.60);
  addBox(0.18, 0.06, 1.26, walnutMat, W + 0.04, DOOR_H + 0.02, 5.00);

  const foyerPeek = new THREE.Group();
  shellGroup.add(foyerPeek);
  const fFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(2.10, 1.45),
    new THREE.MeshStandardMaterial({ map: tex.foyerMarbleMap, roughness: 0.28, metalness: 0.08, envMapIntensity: 0.55 })
  );
  fFloor.rotation.x = -Math.PI / 2;
  fFloor.position.set(W + 1.05, 0.002, 5.00);
  fFloor.receiveShadow = true;
  foyerPeek.add(fFloor);
  addBox(2.10, H, 0.10, wallMat, W + 1.05, H / 2, 4.28, foyerPeek, false, false);
  addBox(2.10, H, 0.10, wallMat, W + 1.05, H / 2, 5.72, foyerPeek, false, false);
  addBox(2.10, 0.08, 1.45, ceilingMat, W + 1.05, H, 5.00, foyerPeek, false, false);
  const foyerEndDoor = addBox(0.10, 2.22, 1.02, new THREE.MeshStandardMaterial({ color: 0x1d1613, roughness: 0.5, metalness: 0.10 }), W + 2.02, 1.11, 5.00, foyerPeek, false, false);
  addBox(0.12, 0.18, 0.24, chromeMat, W + 1.98, 1.56, 5.00, foyerPeek, false, false);

  // 현관 남벽 벽거울 최상단 DOOR 라이트 (침실 전화기 DOOR 버튼 연동 — 평소 소등!)
  const foyerDoorLightMat = new THREE.MeshStandardMaterial({
    color: 0xffeec4,
    emissive: 0xffc668,
    emissiveIntensity: 0.0
  });
  addBox(0.95, 0.04, 0.04, foyerDoorLightMat, W + 1.05, 2.15, 5.65, foyerPeek, false, false);
  const foyerMirrorLight = new THREE.PointLight(0xffcb78, 0.0, 4.2);
  foyerMirrorLight.position.set(W + 1.05, 2.05, 5.45);
  foyerPeek.add(foyerMirrorLight);

  const foyerDimLight = new THREE.PointLight(0xffcf88, 0.45, 3.6);
  foyerDimLight.position.set(W + 1.0, 2.35, 5.0);
  foyerPeek.add(foyerDimLight);

  registerInteractable(foyerEndDoor, {
    id: "foyer_zone3_preview",
    getPrompt: () => "ZONE 3 현관 복도 (다음 단계 확장 예정)",
    onInteract: () => ({
      sfx: "click",
      toast: "🚪 ZONE 3 현관 복도 & 게스트 화장실은 다음 단계 업데이트에서 개방됩니다!"
    })
  });

  addBox(0.16, H, 3.00, wallMat, W + 0.08, H / 2, 7.10);

  // =========================================================================
  // 6. 서쪽 외벽 (통창 ①·② + 돌출 기둥·실사 액자 + 3D 주름 이중 커튼)
  // =========================================================================
  const SILL_H = 0.66;
  const PELMET_Y = 2.38;

  addBox(0.18, H, 0.32, wallMat, -0.09, H / 2, 0.16, shellGroup, false, true);
  addBox(0.18, H, 1.15, wallMat, -0.09, H / 2, 8.025, shellGroup, false, true);

  addBox(0.46, H, 1.20, wallMat, 0.23, H / 2, 3.60, shellGroup, false, true);
  addBox(0.48, 0.09, 1.22, darkTrimMat, 0.23, 0.045, 3.60, shellGroup, false, true);

  addBox(0.028, 0.44, 0.44, darkTrimMat, 0.474, 1.60, 3.60, shellGroup, false, true);
  const artFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.38, 0.38),
    new THREE.MeshStandardMaterial({ map: tex.pillarArtMap, roughness: 0.45, metalness: 0.02 })
  );
  artFace.rotation.y = Math.PI / 2;
  artFace.position.set(0.490, 1.60, 3.60);
  shellGroup.add(artFace);

  for (let i = 0; i < 3; i++) {
    addBox(0.014, 0.085, 0.065, new THREE.MeshStandardMaterial({ color: 0xe6dfd4, roughness: 0.4 }), 0.465, 0.24, 3.82 + i * 0.13, shellGroup, false, false);
  }

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xc2def4,
    roughness: 0.08,
    metalness: 0.18,
    envMapIntensity: 0.85,
    transparent: true,
    opacity: 0.11
  });

  const reflectOverlayMat = new THREE.MeshBasicMaterial({
    map: tex.windowReflectMap,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const blackoutTexMain = tex.curtainBeigeMap.clone();
  blackoutTexMain.needsUpdate = true;
  const sheerTexMain = tex.curtainSheerMap.clone();
  sheerTexMain.needsUpdate = true;

  const blackoutTexBed = tex.curtainBeigeMap.clone();
  blackoutTexBed.needsUpdate = true;
  const sheerTexBed = tex.curtainSheerMap.clone();
  sheerTexBed.needsUpdate = true;

  const makeCurtainMat = (mapTex, isBlackout) => new THREE.MeshStandardMaterial({
    map: mapTex,
    color: isBlackout ? 0xf5e8d6 : 0xf8fbff,
    roughness: isBlackout ? 0.88 : 0.92,
    metalness: 0.0,
    envMapIntensity: isBlackout ? 0.22 : 0.15,
    transparent: !isBlackout,
    opacity: isBlackout ? 1.0 : 0.52,
    side: THREE.DoubleSide
  });

  const beigeCurtainMainMat = makeCurtainMat(blackoutTexMain, true);
  const sheerCurtainMainMat = makeCurtainMat(sheerTexMain, false);
  const beigeCurtainBedMat = makeCurtainMat(blackoutTexBed, true);
  const sheerCurtainBedMat = makeCurtainMat(sheerTexBed, false);

  // v4: 메인룸(CH 1·2) + 침실(CH 3·4) 통합 이중 커튼 시스템!
  const curtainSystem = {
    mainBlackoutOpen: 1.0,
    mainSheerOpen: 1.0,
    mainBlackoutTarget: 1.0,
    mainSheerTarget: 1.0,
    bedBlackoutOpen: 1.0,
    bedSheerOpen: 1.0,
    bedBlackoutTarget: 1.0,
    bedSheerTarget: 1.0,
    panels: [],
    registerWindowCurtains(zone, z1, z2, parentGroup = shellGroup) {
      const zw = z2 - z1;
      const curtH = PELMET_Y - 0.03;
      const halfW = zw / 2;
      const pleatedGeom = createPleatedCurtainGeometry(halfW, curtH, 7, 0.034);
      const sheerGeom = createPleatedCurtainGeometry(halfW, curtH, 6, 0.018);

      const bMat = zone === "bed" ? beigeCurtainBedMat : beigeCurtainMainMat;
      const sMat = zone === "bed" ? sheerCurtainBedMat : sheerCurtainMainMat;

      const makePair = (xPos, geom, mat, isBlackout) => {
        const leftMesh = new THREE.Mesh(geom, mat);
        const rightMesh = new THREE.Mesh(geom, mat);
        leftMesh.receiveShadow = true;
        rightMesh.receiveShadow = true;
        leftMesh.position.set(xPos, curtH / 2 + 0.01, z1 + halfW / 2);
        rightMesh.position.set(xPos, curtH / 2 + 0.01, z2 - halfW / 2);
        parentGroup.add(leftMesh, rightMesh);
        curtainSystem.panels.push({ zone, isBlackout, z1, z2, halfW, leftMesh, rightMesh });
      };
      makePair(0.02, sheerGeom, sMat, false);
      makePair(0.11, pleatedGeom, bMat, true);
    }
  };

  const buildWindow = (z1, z2) => {
    const zw = z2 - z1;
    const zc = (z1 + z2) / 2;
    const winH = PELMET_Y - SILL_H;

    addBox(0.18, SILL_H, zw, wallMat, -0.09, SILL_H / 2, zc, shellGroup, false, true);
    addBox(0.24, 0.045, zw + 0.04, darkTrimMat, -0.02, SILL_H, zc, shellGroup, false, true);
    addBox(0.24, H - PELMET_Y, zw + 0.08, wallMat, 0.04, PELMET_Y + (H - PELMET_Y) / 2, zc, shellGroup, false, true);
    addBox(0.06, winH, 0.05, darkTrimMat, -0.08, SILL_H + winH / 2, z1 + 0.025, shellGroup, false, false);
    addBox(0.06, winH, 0.05, darkTrimMat, -0.08, SILL_H + winH / 2, z2 - 0.025, shellGroup, false, false);
    addBox(0.06, 0.05, zw, darkTrimMat, -0.08, PELMET_Y - 0.02, zc, shellGroup, false, false);

    const pane = new THREE.Mesh(new THREE.PlaneGeometry(zw, winH), glassMat);
    pane.rotation.y = Math.PI / 2;
    pane.position.set(-0.08, SILL_H + winH / 2, zc);
    shellGroup.add(pane);

    const refl = new THREE.Mesh(new THREE.PlaneGeometry(zw, winH), reflectOverlayMat);
    refl.rotation.y = Math.PI / 2;
    refl.position.set(-0.072, SILL_H + winH / 2, zc);
    shellGroup.add(refl);

    curtainSystem.registerWindowCurtains("main", z1, z2, shellGroup);
  };

  buildWindow(0.32, 3.00);
  buildWindow(4.20, 7.45);

  function applyCurtainMeshes() {
    const mBo = 0.99 - curtainSystem.mainBlackoutOpen * (0.99 - 0.22);
    const mSh = 1.0 - curtainSystem.mainSheerOpen * (1.0 - 0.19);
    blackoutTexMain.repeat.set(Math.max(0.45, 1.55 * mBo), 1);
    sheerTexMain.repeat.set(Math.max(0.65, 3.0 * mSh), 1);

    const bBo = 0.99 - curtainSystem.bedBlackoutOpen * (0.99 - 0.22);
    const bSh = 1.0 - curtainSystem.bedSheerOpen * (1.0 - 0.19);
    blackoutTexBed.repeat.set(Math.max(0.45, 1.55 * bBo), 1);
    sheerTexBed.repeat.set(Math.max(0.65, 3.0 * bSh), 1);

    curtainSystem.panels.forEach((p) => {
      const open = p.zone === "bed"
        ? (p.isBlackout ? curtainSystem.bedBlackoutOpen : curtainSystem.bedSheerOpen)
        : (p.isBlackout ? curtainSystem.mainBlackoutOpen : curtainSystem.mainSheerOpen);
      const gap = p.isBlackout ? 0.013 : 0.002;
      const minScale = p.isBlackout ? 0.22 : 0.19;
      const maxScale = Math.max(0.24, (p.halfW - gap) / p.halfW);
      const sc = maxScale - open * (maxScale - minScale);
      const curW = p.halfW * sc;
      const waveAmpScale = 0.65 + 0.55 * sc;

      p.leftMesh.scale.set(waveAmpScale, 1, sc);
      p.leftMesh.position.z = p.z1 + curW / 2;

      p.rightMesh.scale.set(waveAmpScale, 1, sc);
      p.rightMesh.position.z = p.z2 - curW / 2;
    });
  }
  applyCurtainMeshes();
  curtainSystem.applyCurtainMeshes = applyCurtainMeshes;

  // =========================================================================
  // 7. v4 확장 곡면 원통형 16:56 DOUZONE 서울 파노라마 (통창 ①·②·③ 전체 커버!)
  // =========================================================================
  const cylR = 11.2;
  const cylH = 16.5;
  const thetaStart = THREE.MathUtils.degToRad(182);
  const thetaLen = THREE.MathUtils.degToRad(176);
  const skyGeom = new THREE.CylinderGeometry(cylR, cylR, cylH, 56, 1, true, thetaStart, thetaLen);
  const skyUv = skyGeom.attributes.uv;
  for (let i = 0; i < skyUv.count; i++) {
    skyUv.setX(i, 1.0 - skyUv.getX(i));
  }
  skyUv.needsUpdate = true;

  const skyCyl = new THREE.Mesh(
    skyGeom,
    new THREE.MeshBasicMaterial({ map: tex.seoulSkylineMap, side: THREE.BackSide })
  );
  skyCyl.position.set(3.2, 2.0, 1.80);
  shellGroup.add(skyCyl);

  // 메인룸 외벽 & 분할된 북쪽 아일랜드 가벽 충돌체 (포켓 문 ①·② 통로는 동적 충돌체로 제어!)
  colliders.push(
    { minX: -0.5, maxX: 0.16, minZ: -0.2, maxZ: L + 0.5 },      // 서벽 (메인룸)
    { minX: 0.0,  maxX: 0.50, minZ: 2.96, maxZ: 4.24 },         // 서쪽 돌출 기둥
    { minX: W - 0.12, maxX: W + 0.64, minZ: -0.2, maxZ: L + 0.5 }, // 동벽 (메인룸 · ZONE 5 샤워부스 서벽 뒤 마감)
    { minX: -0.5, maxX: W + 0.5, minZ: L - 0.18, maxZ: L + 0.5 }, // 남벽
    // 분할된 북쪽 아일랜드 가벽 (문 ① x=0.38..1.32, 문 ② x=4.08..5.02 개방!)
    { minX: -0.5, maxX: 0.36, minZ: -0.22, maxZ: 0.06 },
    { minX: 1.34, maxX: 4.06, minZ: -0.22, maxZ: 0.06 },
    { minX: 5.04, maxX: W + 0.5, minZ: -0.22, maxZ: 0.06 }
  );

  return {
    shellGroup,
    sharedMats: { carpetMat, wallMat, ceilingMat, walnutMat, darkTrimMat, chromeMat, ventMat, glassMat },
    coveEmissiveMat,
    cofferUpperMat,
    slitEmissiveMat,
    downlightBulbMat,
    plumShadeMat,
    chandBulbMat,
    alcoveSpotMat,
    reflectOverlayMat,
    foyerDoorLightMat,
    foyerMirrorLight,
    pocketDoors,
    curtainSystem
  };
}
