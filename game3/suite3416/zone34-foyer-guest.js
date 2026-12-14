import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { createSmoothRoundedBox } from "./furniture-core.js";

// 공통 오목 세면대 볼 빌더 (LatheGeometry — 진짜 깊게 파인 언더마운트 타원 세면볼!)
export function createConcaveBasin(rx, rz, depth, mat) {
  const pts = [
    new THREE.Vector2(0.001, -depth),
    new THREE.Vector2(0.45, -depth),
    new THREE.Vector2(0.76, -depth * 0.78),
    new THREE.Vector2(0.93, -depth * 0.36),
    new THREE.Vector2(1.00, 0.0),
    new THREE.Vector2(1.04, 0.004)
  ];
  const geom = new THREE.LatheGeometry(pts, 28);
  geom.scale(rx, 1, rz);
  geom.computeVertexNormals();
  const matDouble = mat.clone();
  matDouble.side = THREE.DoubleSide;
  return new THREE.Mesh(geom, matDouble);
}

// 공통 실사 반투명 에칭 강화유리 재질 (뽀얀 밀키 사틴 + 매끈한 광택 반사!)
export function createFrostedGlassMaterial(opacity = 0.80, tint = 0xe8efee) {
  return new THREE.MeshPhysicalMaterial({
    color: tint,
    roughness: 0.34,
    metalness: 0.04,
    clearcoat: 0.82,
    clearcoatRoughness: 0.14,
    reflectivity: 0.85,
    envMapIntensity: 1.15,
    transparent: true,
    opacity,
    side: THREE.DoubleSide
  });
}

export function buildZone34FoyerGuest(scene, tex, shell, registerInteractable, colliders, callbacks) {
  const z34Group = new THREE.Group();
  z34Group.name = "ZONE34_FOYER_GUEST";
  scene.add(z34Group);

  const z34ClutterGroup = new THREE.Group();
  z34ClutterGroup.name = "ZONE34_CLUTTER";
  z34Group.add(z34ClutterGroup);

  const H = 2.75;
  const DOOR_H = 2.28;
  // 좌표 정의 (메인룸 동쪽 출입구 X=5.50, Z=4.40..5.60와 완벽 직결!)
  const X_W = 5.56;     // 메인룸 동벽 뒤편
  const X_E = 8.35;     // 스위트 동쪽 외벽 (3416 현관문 위치)
  const Z_N = 4.25;     // 현관 북벽 (현관장 위치)
  const Z_DIV = 5.75;   // 현관 남벽 / 게스트 화장실 북벽 (격자 미닫이문 & 벽거울 위치)
  const Z_S = 7.35;     // 게스트 화장실 남벽 (세면대 & 비데 변기 등진 벽)
  const X_TOI_DIV = 6.86; // 게스트 화장실 세면대(서) ↔ 유리 변기부스(동) 경계

  const { wallMat, ceilingMat, walnutMat, darkTrimMat, chromeMat } = shell.sharedMats;

  const foyerFloorMat = new THREE.MeshStandardMaterial({
    map: tex.foyerMarbleMap,
    roughness: 0.24,
    metalness: 0.08,
    envMapIntensity: 0.62
  });
  const guestWallMat = new THREE.MeshStandardMaterial({
    map: tex.bathWallMarbleMap,
    roughness: 0.28,
    metalness: 0.08,
    envMapIntensity: 0.55
  });
  const guestFloorMat = new THREE.MeshStandardMaterial({
    map: tex.bathFloorMarbleMap,
    roughness: 0.24,
    metalness: 0.08,
    envMapIntensity: 0.60
  });
  const blackMarbleMat = new THREE.MeshStandardMaterial({
    map: tex.blackMarbleMap,
    roughness: 0.16,
    metalness: 0.10,
    envMapIntensity: 0.72
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x1e1511, roughness: 0.42, metalness: 0.05, envMapIntensity: 0.35 });
  const blackGlossMat = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.26, metalness: 0.06, envMapIntensity: 0.42 });
  const silverFrameMat = new THREE.MeshStandardMaterial({ color: 0x8e887e, roughness: 0.36, metalness: 0.55, envMapIntensity: 0.9 });
  const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xbac7d4, roughness: 0.06, metalness: 0.88, envMapIntensity: 1.25 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ae, roughness: 0.34, metalness: 0.76, envMapIntensity: 0.95 });
  const whitePorcelainMat = new THREE.MeshStandardMaterial({ color: 0xf7f8fa, roughness: 0.16, metalness: 0.05, envMapIntensity: 0.75 });
  const whiteTowelMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.92 });
  const glassEdgeMat = new THREE.MeshStandardMaterial({ color: 0x7cb0ac, roughness: 0.15, metalness: 0.12 });
  const frostedMat = createFrostedGlassMaterial(0.80, 0xe8efee);
  const latticeGlassMat = createFrostedGlassMaterial(0.84, 0xf0f2ee);
  const redAlertMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.4 });

  function addBox(w, h, d, mat, x, y, z, parent = z34Group, cast = false, recv = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  function addRounded(w, h, d, r, mat, x, y, z, parent = z34Group, cast = true, recv = true) {
    const m = new THREE.Mesh(createSmoothRoundedBox(w, h, d, r), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  // =========================================================================
  // [ZONE 3] 현관 복도 (X: 5.56..8.35, Z: 4.25..5.75 — 사진 1000014519·4520·4525·4526!)
  // =========================================================================
  const fW = X_E - X_W; // 2.79m
  const fD = Z_DIV - Z_N; // 1.50m
  const fMidX = (X_E + X_W) / 2;
  const fMidZ = (Z_DIV + Z_N) / 2;

  // 바닥(베이지 대리석) & 천장 + 천장 사각 점검구 & 매입등 2구
  const fFloor = new THREE.Mesh(new THREE.PlaneGeometry(fW + 0.12, fD + 0.04), foyerFloorMat);
  fFloor.rotation.x = -Math.PI / 2;
  fFloor.position.set(fMidX, 0.002, fMidZ);
  fFloor.receiveShadow = true;
  z34Group.add(fFloor);

  const fCeil = new THREE.Mesh(new THREE.PlaneGeometry(fW + 0.12, fD + 0.04), ceilingMat);
  fCeil.rotation.x = Math.PI / 2;
  fCeil.position.set(fMidX, H, fMidZ);
  z34Group.add(fCeil);

  // 현관 천장 점검구 테두리 & 매입등
  addBox(0.56, 0.01, 0.56, new THREE.MeshStandardMaterial({ color: 0xdad2c4, roughness: 0.7 }), 6.90, H - 0.008, 4.98, z34Group, false, false);
  const foyerBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff4dd, emissive: 0xffcb78, emissiveIntensity: 1.5 });
  [6.35, 7.65].forEach((lx) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.014, 14), foyerBulbMat);
    b.position.set(lx, H - 0.008, 5.00);
    z34Group.add(b);
  });

  // 서벽 마감 (메인룸 출입구 좌우 짧은 벽 + 게스트 화장실 1구 스위치!)
  addBox(0.08, H, 0.16, wallMat, X_W + 0.02, H / 2, 4.33);
  addBox(0.08, H, 0.16, wallMat, X_W + 0.02, H / 2, 5.67);
  // ★ 현관 → 게스트 화장실 1구 회색 스위치 (사진 1000014520·4526!) ★
  addBox(0.016, 0.095, 0.082, new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4 }), X_W + 0.065, 1.24, 5.66, z34Group, false, false);
  const guestSwBtn = addBox(0.024, 0.064, 0.056, new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35 }), X_W + 0.070, 1.24, 5.66, z34Group, false, false);
  registerInteractable(guestSwBtn, {
    id: "guest_bath_switch",
    getPrompt: () => "게스트 화장실(ZONE 4) 조명 스위치 토글",
    onInteract: () => (callbacks && callbacks.toggleGuestLight ? callbacks.toggleGuestLight() : { sfx: "click" })
  });

  // 동쪽 외벽 & ★3416호 실사 블랙 가로 스트라이프 현관문★ (X = 8.35, Z = 4.50..5.50 — 사진 1000014519·4525!)
  addBox(0.12, H, 0.25, wallMat, X_E + 0.06, H / 2, 4.375);
  addBox(0.12, H, 0.25, wallMat, X_E + 0.06, H / 2, 5.625);
  addBox(0.12, H - DOOR_H, 1.00, wallMat, X_E + 0.06, DOOR_H + (H - DOOR_H) / 2, 5.00);
  addBox(0.08, DOOR_H, 0.05, darkTrimMat, X_E - 0.02, DOOR_H / 2, 4.49);
  addBox(0.08, DOOR_H, 0.05, darkTrimMat, X_E - 0.02, DOOR_H / 2, 5.51);
  addBox(0.08, 0.05, 1.08, darkTrimMat, X_E - 0.02, DOOR_H + 0.02, 5.00);

  // 실사 현관문 (대피도 · 외시경 · 안전걸쇠 · 레버 손잡이 · DND 걸이!)
  const entryDoorMat = new THREE.MeshStandardMaterial({ map: tex.entryDoorMap, roughness: 0.42, metalness: 0.08, envMapIntensity: 0.42 });
  const entryDoor = new THREE.Mesh(new THREE.BoxGeometry(0.05, DOOR_H - 0.02, 0.98), entryDoorMat);
  entryDoor.position.set(X_E - 0.01, DOOR_H / 2, 5.00);
  z34Group.add(entryDoor);
  // 크롬 레버 핸들 + 안전걸쇠 + 우측 카드키 홀더
  addBox(0.06, 0.02, 0.13, chromeMat, X_E - 0.05, 1.02, 5.38, z34Group, false, false);
  addBox(0.04, 0.03, 0.09, chromeMat, X_E - 0.04, 1.24, 5.44, z34Group, false, false);
  addBox(0.022, 0.14, 0.085, whitePorcelainMat, 8.20, 1.28, 5.73, z34Group, false, false); // 카드키 슬롯

  registerInteractable(entryDoor, {
    id: "main_entry_door",
    getPrompt: () => "3416호 현관문 & 외시경 확인 (ZONE 6 복도)",
    onInteract: () => ({
      sfx: "click",
      toast: "🚪 [3416호 현관문] 이중 안전걸쇠가 걸려 있습니다. 외시경 너머로 34층 호텔 복도(ZONE 6 · 다음 단계)가 보입니다."
    })
  });

  // 북벽 (Z = 4.25): 서쪽 평벽(5.56..6.65) + ★양문 붙박이 현관장(6.65..8.15)★ (사진 1000014519·4525!)
  addBox(1.10, H, 0.12, wallMat, 6.11, H / 2, Z_N - 0.06);
  addBox(0.22, H, 0.12, wallMat, 8.26, H / 2, Z_N - 0.06);
  const FCL_H = 2.26;
  addBox(1.50, H - FCL_H, 0.12, wallMat, 7.40, FCL_H + (H - FCL_H) / 2, Z_N - 0.06);
  addBox(1.10, 0.09, 0.02, darkTrimMat, 6.11, 0.045, Z_N + 0.01);

  // ★ 현관장 내부 (상단 2.5 : 하단 7.5 분할 + 우측 하단 대형 철제 통신·배선함 도어 — 단서 슬롯 핵심!) ★
  addBox(1.52, FCL_H, 0.08, darkWoodMat, 7.40, FCL_H / 2, Z_N - 0.62, z34Group, false, true);
  addBox(0.06, FCL_H, 0.62, darkWoodMat, 6.65, FCL_H / 2, Z_N - 0.31, z34Group, false, true);
  addBox(0.06, FCL_H, 0.62, darkWoodMat, 8.15, FCL_H / 2, Z_N - 0.31, z34Group, false, true);
  addBox(1.50, 0.04, 0.58, darkWoodMat, 7.40, 1.70, Z_N - 0.31, z34Group, false, true); // 2.5 : 7.5 선반 분할!
  const fcRail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.40, 10), chromeMat);
  fcRail.rotation.z = Math.PI / 2;
  fcRail.position.set(7.40, 1.56, Z_N - 0.30);
  z34Group.add(fcRail);

  // ★ 우측 하단 대형 철제 통신·배선함 도어 (SLOT_FOYER_TELECOM!) ★
  const telecomPivot = new THREE.Group();
  telecomPivot.position.set(8.05, 0.72, Z_N - 0.55);
  z34Group.add(telecomPivot);
  // 내부 통신 배선 보드 (문 열면 보이는 녹색/파란 라우터 & LAN 케이블들!)
  addBox(0.46, 0.80, 0.04, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 }), 7.80, 0.72, Z_N - 0.58, z34Group, false, false);
  addBox(0.32, 0.14, 0.05, new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x22c55e, emissiveIntensity: 0.6 }), 7.80, 0.90, Z_N - 0.55, z34Group, false, false);
  addBox(0.32, 0.16, 0.05, new THREE.MeshStandardMaterial({ color: 0x1e3a5f, emissive: 0x38bdf8, emissiveIntensity: 0.5 }), 7.80, 0.66, Z_N - 0.55, z34Group, false, false);
  const telecomDoorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.84, 0.022), steelMat);
  telecomDoorMesh.position.set(-0.25, 0, 0);
  telecomPivot.add(telecomDoorMesh);
  const telecomLock = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.03, 10), chromeMat);
  telecomLock.rotation.x = Math.PI / 2;
  telecomLock.position.set(-0.44, 0, 0.015);
  telecomPivot.add(telecomLock);

  const telecomDoor = { pivot: telecomPivot, angle: 0, target: 0, maxAngle: -1.35 };
  registerInteractable(telecomDoorMesh, {
    id: "foyer_telecom_box",
    getPrompt: () => telecomDoor.target !== 0 ? "현관장 철제 통신·배선함 닫기" : "현관장 우하단 대형 철제 통신·배선함 열기",
    onInteract: () => {
      telecomDoor.target = telecomDoor.target === 0 ? telecomDoor.maxAngle : 0;
      return {
        sfx: "beep",
        toast: telecomDoor.target !== 0
          ? "🔌 [단서 슬롯: 통신·배선함 개방] 3416호 객실 네트워크·CCTV·욕실 비상전화 회선 단자대가 여기 모여 있습니다!"
          : "🔌 철제 통신·배선함을 닫았습니다."
      };
    }
  });

  // 현관장 월넛 양문 (실제 개폐 가능!)
  const foyerClosetDoors = [];
  [
    { id: "foyer_closet_l", hingeX: 6.68, sign: +1, label: "현관장 좌측 문" },
    { id: "foyer_closet_r", hingeX: 8.12, sign: -1, label: "현관장 우측 문 (내부 통신·배선함)" }
  ].forEach(({ id, hingeX, sign, label }) => {
    const pv = new THREE.Group();
    pv.position.set(hingeX, FCL_H / 2, Z_N + 0.01);
    z34Group.add(pv);
    const dw = 0.71;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(dw, FCL_H - 0.04, 0.036), walnutMat);
    leaf.position.x = sign * (dw / 2);
    leaf.castShadow = true;
    pv.add(leaf);
    const hnd = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.14, 0.022), chromeMat);
    hnd.position.set(sign * (dw - 0.05), -0.05, 0.024);
    pv.add(hnd);

    const st = { pivot: pv, angle: 0, target: 0, maxAngle: -sign * 1.45 };
    foyerClosetDoors.push(st);
    registerInteractable(leaf, {
      id,
      getPrompt: () => st.target !== 0 ? `${label} 닫기` : `${label} 열기`,
      onInteract: () => {
        st.target = st.target === 0 ? st.maxAngle : 0;
        return {
          sfx: "click",
          toast: st.target !== 0
            ? (sign < 0 ? "🗄️ 현관장 우측 개방: 안쪽 하단에 대형 철제 통신·배선함이 보입니다!" : "🗄️ 현관장 좌측 개방 (상단 2.5 : 하단 7.5 분할)")
            : "🗄️ 현관장 문을 닫았습니다."
        };
      }
    });
  });

  // 남벽 (Z = 5.75): 서측 게스트 화장실 격자 포켓 미닫이문 (X: 5.78..6.76) + 동측 은빛 프레임 벽거울 & 세로 배너 & 블랙 콘솔 (X: 6.80..8.18)!
  addBox(0.24, H, 0.14, wallMat, 5.66, H / 2, Z_DIV);
  addBox(1.59, H, 0.14, wallMat, 7.56, H / 2, Z_DIV);
  addBox(1.00, H - DOOR_H, 0.14, wallMat, 6.27, DOOR_H + (H - DOOR_H) / 2, Z_DIV);
  // 격자문 월넛 문틀
  addBox(0.05, DOOR_H, 0.18, walnutMat, 5.78, DOOR_H / 2, Z_DIV);
  addBox(0.05, DOOR_H, 0.18, walnutMat, 6.76, DOOR_H / 2, Z_DIV);
  addBox(1.04, 0.05, 0.18, walnutMat, 6.27, DOOR_H + 0.02, Z_DIV);

  // ★ 은빛 프레임 대형 벽거울 + 상단 DOOR 라이트(침실 전화기 연동!) + 세로 LOTTE×RLWRLD 배너 + 블랙 콘솔 ★ (사진 1000014519·4520·4525!)
  const fMirG = new THREE.Group();
  fMirG.position.set(7.44, 1.48, Z_DIV - 0.085);
  z34Group.add(fMirG);
  addBox(1.22, 1.72, 0.035, silverFrameMat, 0, 0, 0, fMirG, false, true);
  const fMirGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.52), mirrorMat);
  fMirGlass.rotation.y = Math.PI;
  fMirGlass.position.z = -0.020;
  fMirG.add(fMirGlass);

  // ★ 침실 전화기 DOOR 버튼 연동: 벽거울 최상단 노란 라이트 (평소 OFF, 켜면 세로 배너 뒤로 노란 빛 투과!) ★
  const foyerDoorLightMat = new THREE.MeshStandardMaterial({
    color: 0xffeec4,
    emissive: 0xffc668,
    emissiveIntensity: 0.0
  });
  addBox(0.96, 0.036, 0.032, foyerDoorLightMat, 0, 0.72, -0.024, fMirG, false, false);
  const foyerMirrorLight = new THREE.PointLight(0xffcb78, 0.0, 4.4);
  foyerMirrorLight.position.set(7.44, 2.18, Z_DIV - 0.24);
  z34Group.add(foyerMirrorLight);

  // 세로 LOTTE × RLWRLD 현수막 (벽거울 앞을 반투명하게 덮고 내려와 콘솔 위로 걸침!)
  const vertBanMat = new THREE.MeshStandardMaterial({
    map: tex.foyerBannerVertMap,
    roughness: 0.78,
    metalness: 0.0,
    transparent: true,
    opacity: 0.94,
    side: THREE.DoubleSide
  });
  const vertBanMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.42), vertBanMat);
  vertBanMesh.rotation.y = Math.PI;
  vertBanMesh.position.set(7.44, 1.46, Z_DIV - 0.14);
  z34Group.add(vertBanMesh);

  // 블랙 콘솔 테이블 (X: 6.95..7.95, Z: 5.36..5.70, 높이 0.76m — 사진 1000014519·4525!)
  addBox(0.98, 0.04, 0.34, blackGlossMat, 7.45, 0.76, 5.52, z34Group, true, true);
  [[7.02, 5.40], [7.88, 5.40], [7.02, 5.64], [7.88, 5.64]].forEach(([lx, lz]) => {
    addBox(0.038, 0.74, 0.038, darkWoodMat, lx, 0.37, lz, z34Group, true, true);
  });
  colliders.push({ minX: 6.92, maxX: 7.98, minZ: 5.30, maxZ: 5.76 });

  // 현관 실사 [CLUTTER]: 콘솔 위 두루마리 휴지 2개, 아래 흰/검 운동화, 북서 바닥 우산 2개 & 노란 가방!
  [0.055, 0.165].forEach((hy) => {
    const tp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.105, 14), whiteTowelMat);
    tp.position.set(7.72, 0.78 + hy, 5.50);
    z34ClutterGroup.add(tp);
  });
  [-0.08, 0.08].forEach((dx) => {
    addRounded(0.11, 0.09, 0.26, 0.025, new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.7 }), 7.42 + dx, 0.045, 5.50, z34ClutterGroup);
  });
  // 북서 벽 기대어 놓은 검은 우산 2개 & 노란 쇼핑백 (사진 1000014524·4525·4526!)
  [0, 0.06].forEach((ox, i) => {
    const umb = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.78, 10), blackGlossMat);
    umb.rotation.z = -0.14 - i * 0.05;
    umb.position.set(5.78 + ox, 0.39, 4.35);
    z34ClutterGroup.add(umb);
  });
  addBox(0.24, 0.22, 0.18, new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.7 }), 5.95, 0.11, 4.38, z34ClutterGroup, true, true);

  // =========================================================================
  // ★ 반투명 8단 격자 포켓 미닫이문 (ZONE 3 ↔ ZONE 4, 매립 손잡이 ~13.5cm 한계 엄수!) ★
  // =========================================================================
  const latLeafW = 0.96;
  const latticeDoorG = new THREE.Group();
  latticeDoorG.position.set(6.27, DOOR_H / 2, Z_DIV);
  z34Group.add(latticeDoorG);

  // 좌우 세로 프레임 + 9개 가로 살대 + 중앙 반투명 유리 (사진 1000014519·4520·4524!)
  const latLeft = addBox(0.11, DOOR_H - 0.02, 0.044, walnutMat, -latLeafW / 2 + 0.055, 0, 0, latticeDoorG, false, true);
  addBox(0.11, DOOR_H - 0.02, 0.044, walnutMat, latLeafW / 2 - 0.055, 0, 0, latticeDoorG, false, true);
  for (let r = 0; r <= 8; r++) {
    const ry = -DOOR_H / 2 + 0.06 + r * ((DOOR_H - 0.12) / 8);
    addBox(latLeafW - 0.18, r === 0 || r === 8 ? 0.08 : 0.028, 0.044, walnutMat, 0, ry, 0, latticeDoorG, false, true);
  }
  const latGlass = new THREE.Mesh(new THREE.BoxGeometry(latLeafW - 0.20, DOOR_H - 0.14, 0.016), latticeGlassMat);
  latticeDoorG.add(latGlass);
  // 움푹 파인 매립 손잡이 (서쪽 끝단 — 동쪽으로 밀어 열 때 서쪽 문틀 밖으로 ~13.5cm 돌출!)
  const hMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.26, metalness: 0.85 });
  addBox(0.034, 0.14, 0.052, hMat, -latLeafW / 2 + 0.065, -0.14, 0, latticeDoorG, false, false);

  const latticeMaxTravel = latLeafW - 0.135; // 매립 손잡이 ~13.5cm 한계!
  const latticeColBox = { minX: 5.78, maxX: 6.76, minZ: Z_DIV - 0.08, maxZ: Z_DIV + 0.08, disabled: true };
  colliders.push(latticeColBox);

  const latticeDoor = {
    group: latticeDoorG,
    baseX: 6.27,
    leafW: latLeafW,
    maxTravel: latticeMaxTravel,
    openRatio: 0.85, // 초기 개방 상태로 게스트 화장실이 자연스럽게 보임
    targetRatio: 0.85,
    colBox: latticeColBox,
    syncCollider() {
      const curX = this.baseX + this.maxTravel * this.openRatio; // 동쪽(+X) 벽 속으로 슬라이드!
      this.group.position.x = curX;
      if (this.openRatio >= 0.72) {
        this.colBox.disabled = true;
      } else {
        this.colBox.disabled = false;
        this.colBox.minX = Math.max(5.78, curX - this.leafW / 2);
        this.colBox.maxX = Math.min(6.76, curX + this.leafW / 2);
      }
    }
  };
  latticeDoor.syncCollider();

  registerInteractable(latticeDoorG, {
    id: "guest_lattice_door",
    getPrompt: () => latticeDoor.targetRatio > 0.75 ? "격자 포켓 미닫이문 닫기" : "격자 포켓 미닫이문 열기 (손잡이 한계까지)",
    onInteract: () => {
      latticeDoor.targetRatio = latticeDoor.targetRatio > 0.75 ? 0.0 : 1.0;
      return {
        sfx: "slide",
        toast: latticeDoor.targetRatio > 0.5
          ? "🚪 격자 미닫이문: 매립 손잡이 한계(~13.5cm)까지 개방! 게스트 화장실로 들어갈 수 있습니다."
          : "🚪 격자 미닫이문을 닫았습니다."
      };
    }
  });

  // =========================================================================
  // [ZONE 4] 게스트 화장실 (X: 5.56..8.35, Z: 5.75..7.35 — 사진 1000014520~4524!)
  // =========================================================================
  const gD = Z_S - Z_DIV; // 1.60m
  const gMidZ = (Z_S + Z_DIV) / 2; // 6.55

  const gFloor = new THREE.Mesh(new THREE.PlaneGeometry(fW + 0.12, gD + 0.04), guestFloorMat);
  gFloor.rotation.x = -Math.PI / 2;
  gFloor.position.set(fMidX, 0.002, gMidZ);
  gFloor.receiveShadow = true;
  z34Group.add(gFloor);

  const gCeil = new THREE.Mesh(new THREE.PlaneGeometry(fW + 0.12, gD + 0.04), ceilingMat);
  gCeil.rotation.x = Math.PI / 2;
  gCeil.position.set(fMidX, H, gMidZ);
  z34Group.add(gCeil);

  // 브라운 대리석 외벽 (서벽·남벽·동벽 + 북벽 내부 마감)
  addBox(0.08, H, gD, guestWallMat, X_W + 0.02, H / 2, gMidZ);
  addBox(fW + 0.1, H, 0.10, guestWallMat, fMidX, H / 2, Z_S + 0.05);
  addBox(0.10, H, gD, guestWallMat, X_E + 0.05, H / 2, gMidZ);
  addBox(1.58, H, 0.04, guestWallMat, 7.56, H / 2, Z_DIV + 0.08);

  // 천장 매입등 2구 (세면대 구역 + 변기 부스)
  const guestBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff4dd, emissive: 0xffcb78, emissiveIntensity: 1.7 });
  [[6.22, 6.45], [7.62, 6.55]].forEach(([gx, gz]) => {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.012, 14), chromeMat);
    rim.position.set(gx, H - 0.005, gz);
    z34Group.add(rim);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.015, 14), guestBulbMat);
    b.position.set(gx, H - 0.008, gz);
    z34Group.add(b);
  });

  // 남벽 블랙 대리석 세면대 (X: 5.62..6.80, Z: 6.76..7.34 — 오목하게 파인 타원 볼! 사진 1000014520·4523!)
  // 4면 대리석 상판 테두리 (중앙 타원 세면볼 X=6.22, Z=7.04 주변이 진짜로 뚫려 있음!)
  const gVanY = 0.84;
  addBox(1.18, 0.045, 0.14, blackMarbleMat, 6.21, gVanY, 7.27, z34Group, false, true); // 뒷턱
  addBox(1.18, 0.045, 0.11, blackMarbleMat, 6.21, gVanY, 6.82, z34Group, false, true); // 앞턱
  addBox(0.38, 0.045, 0.34, blackMarbleMat, 5.81, gVanY, 7.04, z34Group, false, true); // 좌측
  addBox(0.38, 0.045, 0.34, blackMarbleMat, 6.61, gVanY, 7.04, z34Group, false, true); // 우측
  // 오목한 언더마운트 타원 세면볼 (진짜 깊이 16cm!)
  const gSink = createConcaveBasin(0.24, 0.175, 0.16, whitePorcelainMat);
  gSink.position.set(6.21, gVanY - 0.012, 7.04);
  z34Group.add(gSink);
  const gDrain = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.01, 12), chromeMat);
  gDrain.position.set(6.21, gVanY - 0.168, 7.04);
  z34Group.add(gDrain);
  // 크롬 수전 & 하부 월넛 캐비닛
  addBox(0.03, 0.12, 0.03, chromeMat, 6.21, gVanY + 0.07, 7.24);
  const gSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.13, 10), chromeMat);
  gSpout.rotation.x = Math.PI / 2.4;
  gSpout.position.set(6.21, gVanY + 0.12, 7.18);
  z34Group.add(gSpout);
  addBox(1.12, 0.78, 0.50, walnutMat, 6.21, 0.40, 7.08, z34Group, false, true);
  // 세면대 앞 전면 프레임리스 대형 거울 (남벽 Z = 7.31)
  const gMir = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.38), mirrorMat);
  gMir.rotation.y = Math.PI;
  gMir.position.set(6.21, 1.62, 7.31);
  z34Group.add(gMir);
  // 우측 바닥 검은 원형 휴지통 + 카운터 위 휴지·어메니티 ([CLUTTER])
  const gBin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.26, 16), blackGlossMat);
  gBin.position.set(6.74, 0.13, 6.66);
  z34Group.add(gBin);
  [0.055, 0.165].forEach((hy) => {
    const tp = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.10, 14), whiteTowelMat);
    tp.position.set(6.66, gVanY + 0.02 + hy, 6.96);
    z34ClutterGroup.add(tp);
  });
  addRounded(0.24, 0.05, 0.18, 0.02, whiteTowelMat, 5.82, gVanY + 0.045, 7.04, z34ClutterGroup);
  colliders.push({ minX: 5.56, maxX: 6.84, minZ: 6.72, maxZ: Z_S + 0.1 });

  // ★ 동측 게스트 변기 부스 반투명 에칭 유리 파티션 + 여닫이문 (X = 6.86 — 사진 1000014521!) ★
  // 남쪽 고정 유리 파티션 (Z: 6.62..7.35) + 청록 강화유리 절단면 테두리
  addBox(0.018, H - 0.06, 0.73, frostedMat, X_TOI_DIV, H / 2, 6.985, z34Group, false, false);
  addBox(0.022, H - 0.06, 0.010, glassEdgeMat, X_TOI_DIV, H / 2, 6.62, z34Group, false, false);

  // 북쪽 반투명 유리 여닫이문 (Z: 5.82..6.60, 북측 경첩, 서쪽/동쪽 개폐 + 스테인리스 곡선 손잡이!)
  const gDoorCol = { minX: X_TOI_DIV - 0.08, maxX: X_TOI_DIV + 0.08, minZ: 5.80, maxZ: 6.62, disabled: true };
  colliders.push(gDoorCol);
  const gPv = new THREE.Group();
  gPv.position.set(X_TOI_DIV, (H - 0.14) / 2, 5.83);
  z34Group.add(gPv);
  const gdw = 0.77;
  const gDoorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.016, H - 0.16, gdw), frostedMat);
  gDoorGlass.position.z = gdw / 2;
  gPv.add(gDoorGlass);
  // 강화유리 청록 절단면 테두리 + 상/하 크롬 경첩 + ㄷ자 스테인리스 수건/문손잡이
  addBox(0.018, H - 0.16, 0.008, glassEdgeMat, 0, 0, gdw, gPv, false, false);
  addBox(0.04, 0.08, 0.05, chromeMat, 0, 0.85, 0.03, gPv, false, false);
  addBox(0.04, 0.08, 0.05, chromeMat, 0, -0.85, 0.03, gPv, false, false);
  addBox(0.07, 0.02, 0.36, chromeMat, -0.045, -0.18, gdw * 0.52, gPv, false, false);

  const gDoorInit = -1.22; // 초기 살짝 열려 변기 부스 내부가 보임
  gPv.rotation.y = gDoorInit;
  const guestToiletDoor = {
    pivot: gPv,
    angle: gDoorInit,
    target: gDoorInit,
    maxAngle: -1.38,
    colBox: gDoorCol
  };
  registerInteractable(gDoorGlass, {
    id: "guest_toilet_glass_door",
    getPrompt: () => Math.abs(guestToiletDoor.target) > 0.2 ? "게스트 변기 부스 유리문 닫기" : "게스트 변기 부스 유리문 열기",
    onInteract: () => {
      guestToiletDoor.target = Math.abs(guestToiletDoor.target) > 0.2 ? 0 : guestToiletDoor.maxAngle;
      return { sfx: "click", toast: Math.abs(guestToiletDoor.target) > 0.2 ? "🚽 게스트 변기 부스 개방" : "🚪 게스트 변기 부스 유리문을 닫았습니다." };
    }
  });

  // ★ 남벽 등진 북향 스마트 비데 변기 (X=7.62, Z=6.92) + 동벽 전화기·비데 리모컨·빨간 비상벨·2구 휴지걸이 (사진 1000014521·4522!) ★
  const gToi = new THREE.Group();
  gToi.position.set(7.62, 0, 6.92);
  z34Group.add(gToi);
  addRounded(0.42, 0.38, 0.68, 0.09, whitePorcelainMat, 0, 0.20, 0, gToi);
  addRounded(0.40, 0.18, 0.22, 0.04, whitePorcelainMat, 0, 0.42, 0.24, gToi);
  addRounded(0.39, 0.04, 0.50, 0.02, whitePorcelainMat, 0, 0.41, -0.04, gToi);
  const gMiniBin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 12), whitePorcelainMat);
  gMiniBin.position.set(8.14, 0.08, 7.12);
  z34Group.add(gMiniBin);
  colliders.push({ minX: 7.32, maxX: 7.92, minZ: 6.52, maxZ: Z_S + 0.1 });

  // 동벽 (X = 8.31): 전화기 · 비데 리모컨 · 빨간 비상벨 · 2구 휴지걸이
  const gwCtrl = new THREE.Group();
  gwCtrl.position.set(X_E - 0.04, 0.92, 6.62);
  z34Group.add(gwCtrl);
  addBox(0.05, 0.22, 0.085, new THREE.MeshStandardMaterial({ color: 0xd8cfc2, roughness: 0.45 }), 0, 0.04, -0.22, gwCtrl);
  addBox(0.025, 0.11, 0.18, steelMat, 0, 0.06, -0.04, gwCtrl);
  const gEmer = addBox(0.028, 0.085, 0.075, steelMat, 0, 0.06, 0.12, gwCtrl);
  addBox(0.032, 0.026, 0.036, redAlertMat, -0.008, 0.06, 0.12, gwCtrl, false, false);
  [-0.08, 0.09].forEach((tz) => {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.10, 12), whiteTowelMat);
    r.rotation.x = Math.PI / 2;
    r.position.set(-0.04, -0.08, tz);
    gwCtrl.add(r);
  });
  registerInteractable(gEmer, {
    id: "guest_emergency_bell",
    getPrompt: () => "게스트 화장실 전화기 · 빨간 비상벨 확인",
    onInteract: () => ({ sfx: "beep", toast: "🚨 [게스트 화장실 비상벨] 프론트 응답 없음 — 현관장 철제 통신·배선함을 확인해 보세요!" })
  });

  // =========================================================================
  // ZONE 3 & ZONE 4 전용 웜화이트 조명
  // =========================================================================
  const foyerHallLight = new THREE.PointLight(0xffcf84, 1.25, 5.2, 1.4);
  foyerHallLight.position.set(6.95, 2.42, 5.00);
  z34Group.add(foyerHallLight);

  const guestVanityLight = new THREE.PointLight(0xffcf84, 1.35, 4.8, 1.4);
  guestVanityLight.position.set(6.22, 2.42, 6.45);
  z34Group.add(guestVanityLight);

  const guestToiletLight = new THREE.PointLight(0xffcf84, 1.15, 4.2, 1.4);
  guestToiletLight.position.set(7.62, 2.42, 6.55);
  z34Group.add(guestToiletLight);

  // =========================================================================
  // ZONE 3 & ZONE 4 외벽·파티션 충돌체 (동적 통과 문 제외!)
  // =========================================================================
  colliders.push(
    { minX: X_E - 0.10, maxX: X_E + 0.5, minZ: Z_N - 0.3, maxZ: Z_S + 0.3 },        // 스위트 동쪽 외벽
    { minX: X_W - 0.1,  maxX: X_E + 0.3, minZ: Z_N - 0.3, maxZ: Z_N + 0.08 },       // 현관 북벽 (현관장)
    { minX: X_W - 0.1,  maxX: X_E + 0.3, minZ: Z_S - 0.08, maxZ: Z_S + 0.3 },       // 게스트 화장실 남벽
    { minX: X_W - 0.12, maxX: X_W + 0.08, minZ: Z_DIV, maxZ: Z_S + 0.1 },           // 게스트 화장실 서벽
    { minX: 6.78, maxX: X_E + 0.1, minZ: Z_DIV - 0.08, maxZ: Z_DIV + 0.08 },        // 현관 남벽 (거울·콘솔 뒤)
    { minX: X_TOI_DIV - 0.06, maxX: X_TOI_DIV + 0.06, minZ: 6.62, maxZ: Z_S + 0.1 } // 게스트 변기 유리 파티션
  );

  return {
    z34Group,
    z34ClutterGroup,
    foyerDoorLightMat,
    foyerMirrorLight,
    guestBulbMat,
    latticeDoor,
    foyerClosetDoors,
    telecomDoor,
    guestToiletDoor,
    lights: { foyerHallLight, guestVanityLight, guestToiletLight }
  };
}
