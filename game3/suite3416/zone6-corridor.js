import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { createSmoothRoundedBox } from "./furniture-core.js";

function makeRoomPlaqueTex(roomNum) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#e7e2d8";
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = "#5c5349";
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 236, 172);
  ctx.fillStyle = "#4c4a45";
  ctx.font = "600 84px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(roomNum), 128, 100);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildZone6Corridor(scene, tex, shell, registerInteractable, colliders) {
  const z6Group = new THREE.Group();
  z6Group.name = "ZONE6_CORRIDOR_HALL";
  scene.add(z6Group);

  const H = 2.75;
  const H_COFF = 2.90;
  const DOOR_H = 2.28;

  // 좌표계 (3416 현관문 X = 8.35, Z = 5.00 에서 동쪽 +X로 직결!)
  const X_W_ALCOVE = 8.37; // 3416 출입구 서벽
  const X_W_CORR   = 8.62; // 일반 복도 서벽 (3416 알코브 밖에서 살짝 돌출)
  const X_E_CORR   = 10.32; // 일반 복도 동벽 (3415 알코브 밖에서 살짝 돌출)
  const X_E_ALCOVE = 10.56; // 3415 출입구 동벽
  const X_HALL_E   = 16.20; // 대리석 엘리베이터 홀 동쪽 벤치/거울 끝벽

  const Z_CORR_N = -3.60;  // 북쪽 복도 끝
  const Z_ALC_N  = 3.45;   // 3416/3415 알코브 북단
  const Z_ALC_S  = 6.35;   // 3416/3415 알코브 남단
  const Z_HALL_N = 11.20;  // 엘리베이터 홀 북벽 (북측 엘리베이터 2기!)
  const Z_HALL_S = 16.40;  // 엘리베이터 홀 남벽 (남측 엘리베이터 2기!)
  const Z_CORR_S = 20.60;  // 남쪽 복도 끝

  const { darkTrimMat, chromeMat } = shell.sharedMats;

  const corrWallMat = new THREE.MeshStandardMaterial({
    map: tex.corridorWallMap, roughness: 0.86, metalness: 0.0, envMapIntensity: 0.25
  });
  const corrWallShortTex = tex.corridorWallMap.clone();
  corrWallShortTex.repeat.set(0.7, 1.0);
  corrWallShortTex.needsUpdate = true;
  const corrWallShortMat = new THREE.MeshStandardMaterial({
    map: corrWallShortTex, roughness: 0.86, metalness: 0.0, envMapIntensity: 0.25
  });

  const corrCarpetMat = new THREE.MeshStandardMaterial({
    map: tex.corridorCarpetMap, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.18
  });
  const corrRugMat = new THREE.MeshStandardMaterial({
    map: tex.corridorRugMap, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.18
  });
  const hallMarbleMat = new THREE.MeshPhysicalMaterial({
    map: tex.hallMarbleMap, roughness: 0.14, metalness: 0.04, clearcoat: 0.85, clearcoatRoughness: 0.10, envMapIntensity: 1.05
  });
  const hallRugMat = new THREE.MeshStandardMaterial({
    map: tex.hallRugMap, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.16
  });
  const elevDoorMat = new THREE.MeshStandardMaterial({
    map: tex.elevatorDoorMap, roughness: 0.26, metalness: 0.82, envMapIntensity: 1.20
  });
  const blackMarbleMat = new THREE.MeshStandardMaterial({
    map: tex.blackMarbleMap, roughness: 0.14, metalness: 0.10, envMapIntensity: 0.82
  });
  const stripedWoodMat = new THREE.MeshStandardMaterial({
    color: 0x3b2214, map: tex.walnutMap, roughness: 0.34, metalness: 0.08, envMapIntensity: 0.55
  });
  const creamStoneMat = new THREE.MeshStandardMaterial({
    map: tex.hallMarbleMap, color: 0xf4ede0, roughness: 0.30, metalness: 0.04, envMapIntensity: 0.55
  });
  const darkDoorMat = new THREE.MeshStandardMaterial({ color: 0x1b120e, roughness: 0.38, metalness: 0.08 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x5c2f16, roughness: 0.38 });
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0xf2ebe0, roughness: 0.88, envMapIntensity: 0.2 });
  const coveGlowMat = new THREE.MeshStandardMaterial({ color: 0xfff3d8, emissive: 0xffcf80, emissiveIntensity: 1.65 });
  const burgundyShadeMat = new THREE.MeshStandardMaterial({
    color: 0x4a1d32, emissive: 0xb04862, emissiveIntensity: 0.72, roughness: 0.65, side: THREE.DoubleSide
  });
  const amberLampMat = new THREE.MeshStandardMaterial({
    color: 0xffd268, emissive: 0xff981a, emissiveIntensity: 2.2, roughness: 0.35
  });
  const cyanExitMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9, emissive: 0x06b6d4, emissiveIntensity: 2.0, roughness: 0.2
  });
  const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xbac7d4, roughness: 0.05, metalness: 0.90, envMapIntensity: 1.30 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af6a, roughness: 0.26, metalness: 0.88, envMapIntensity: 1.1 });
  const beigeBenchMat = new THREE.MeshStandardMaterial({ color: 0xd8cdb8, roughness: 0.80, envMapIntensity: 0.22 });
  const redFireMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.12 });

  function addBox(w, h, d, mat, x, y, z, parent = z6Group, cast = false, recv = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  function addRounded(w, h, d, r, mat, x, y, z, parent = z6Group, cast = true, recv = true) {
    const m = new THREE.Mesh(createSmoothRoundedBox(w, h, d, r, 6, 8), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  // =========================================================================
  // 1. 34층 호텔 복도 바닥 · 러너 러그 · 우물 천장 · 양측 간접등 (Z = -3.60 .. +20.60)
  // =========================================================================
  const corrLen = Z_CORR_S - Z_CORR_N;
  const corrMidZ = (Z_CORR_S + Z_CORR_N) / 2;

  // 복도 바닥 카펫 (알코브 포함 전체 X = 8.35..10.58)
  const cFloor = new THREE.Mesh(new THREE.PlaneGeometry(2.26, corrLen), corrCarpetMat);
  cFloor.rotation.x = -Math.PI / 2;
  cFloor.position.set(9.47, 0.002, corrMidZ);
  cFloor.receiveShadow = true;
  z6Group.add(cFloor);

  // 화려한 동양 물결·꽃 패턴 러너 러그 4장 (사진 1000014558·4559·4561!)
  [0.2, 4.90, 9.10, 14.0, 18.2].forEach((rz) => {
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 2.30), corrRugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(9.47, 0.006, rz);
    rug.receiveShadow = true;
    z6Group.add(rug);
  });

  // 복도 천장 & 양측 우물 간접등 라인
  const cCeil = new THREE.Mesh(new THREE.PlaneGeometry(2.30, corrLen), ceilMat);
  cCeil.rotation.x = Math.PI / 2;
  cCeil.position.set(9.47, H_COFF, corrMidZ);
  z6Group.add(cCeil);
  // 양측 하강 몰딩(드롭) + 따뜻한 간접등 띠
  addBox(0.32, 0.16, corrLen, ceilMat, 8.53, H + 0.07, corrMidZ, z6Group, false, false);
  addBox(0.32, 0.16, corrLen, ceilMat, 10.42, H + 0.07, corrMidZ, z6Group, false, false);
  addBox(0.03, 0.04, corrLen, coveGlowMat, 8.70, H + 0.10, corrMidZ, z6Group, false, false);
  addBox(0.03, 0.04, corrLen, coveGlowMat, 10.25, H + 0.10, corrMidZ, z6Group, false, false);

  // 복도 서벽 (X = 8.62 일반구간, Z=3.45..6.35만 X=8.37로 3416 알코브 오목!)
  // 1) 북측 서벽 (Z: -3.60 .. +3.45)
  addBox(0.12, H, Z_ALC_N - Z_CORR_N, corrWallMat, X_W_CORR - 0.06, H / 2, (Z_CORR_N + Z_ALC_N) / 2);
  addBox(0.02, 0.10, Z_ALC_N - Z_CORR_N, darkTrimMat, X_W_CORR + 0.01, 0.05, (Z_CORR_N + Z_ALC_N) / 2);
  // 2) 3416 알코브 북/남 꺾임 벽
  addBox(X_W_CORR - X_W_ALCOVE, H, 0.08, corrWallShortMat, (X_W_ALCOVE + X_W_CORR) / 2, H / 2, Z_ALC_N);
  addBox(X_W_CORR - X_W_ALCOVE, H, 0.08, corrWallShortMat, (X_W_ALCOVE + X_W_CORR) / 2, H / 2, Z_ALC_S);
  // 3) 3416 현관문 주변 벽 (Z: 3.45..4.50 및 5.50..6.35 + 상단 인방)
  addBox(0.08, H, 1.06, corrWallShortMat, X_W_ALCOVE - 0.02, H / 2, 3.975);
  addBox(0.08, H, 0.86, corrWallShortMat, X_W_ALCOVE - 0.02, H / 2, 5.925);
  addBox(0.08, H - DOOR_H, 1.02, corrWallShortMat, X_W_ALCOVE - 0.02, DOOR_H + (H - DOOR_H) / 2, 5.00);
  addBox(0.02, 0.10, 1.06, darkTrimMat, X_W_ALCOVE + 0.03, 0.05, 3.975);
  addBox(0.02, 0.10, 0.86, darkTrimMat, X_W_ALCOVE + 0.03, 0.05, 5.925);
  // 4) 남측 서벽 (Z: 6.35 .. +20.60)
  addBox(0.12, H, Z_CORR_S - Z_ALC_S, corrWallMat, X_W_CORR - 0.06, H / 2, (Z_ALC_S + Z_CORR_S) / 2);
  addBox(0.02, 0.10, Z_CORR_S - Z_ALC_S, darkTrimMat, X_W_CORR + 0.01, 0.05, (Z_ALC_S + Z_CORR_S) / 2);

  // 복도 동벽 (Z=-3.60..3.45 일반, 3.45..6.35 3415 알코브, 6.35..11.20 일반, 11.20..16.40 ★엘리베이터 홀 개방★, 16.40..20.60 일반!)
  addBox(0.12, H, Z_ALC_N - Z_CORR_N, corrWallMat, X_E_CORR + 0.06, H / 2, (Z_CORR_N + Z_ALC_N) / 2);
  addBox(0.02, 0.10, Z_ALC_N - Z_CORR_N, darkTrimMat, X_E_CORR - 0.01, 0.05, (Z_CORR_N + Z_ALC_N) / 2);
  addBox(X_E_ALCOVE - X_E_CORR, H, 0.08, corrWallShortMat, (X_E_CORR + X_E_ALCOVE) / 2, H / 2, Z_ALC_N);
  addBox(X_E_ALCOVE - X_E_CORR, H, 0.08, corrWallShortMat, (X_E_CORR + X_E_ALCOVE) / 2, H / 2, Z_ALC_S);
  addBox(0.12, H, Z_ALC_S - Z_ALC_N, corrWallShortMat, X_E_ALCOVE + 0.06, H / 2, (Z_ALC_N + Z_ALC_S) / 2);
  addBox(0.02, 0.10, Z_ALC_S - Z_ALC_N, darkTrimMat, X_E_ALCOVE - 0.01, 0.05, (Z_ALC_N + Z_ALC_S) / 2);
  addBox(0.12, H, Z_HALL_N - Z_ALC_S, corrWallMat, X_E_CORR + 0.06, H / 2, (Z_ALC_S + Z_HALL_N) / 2);
  addBox(0.02, 0.10, Z_HALL_N - Z_ALC_S, darkTrimMat, X_E_CORR - 0.01, 0.05, (Z_ALC_S + Z_HALL_N) / 2);
  addBox(0.12, H, Z_CORR_S - Z_HALL_S, corrWallMat, X_E_CORR + 0.06, H / 2, (Z_HALL_S + Z_CORR_S) / 2);
  addBox(0.02, 0.10, Z_CORR_S - Z_HALL_S, darkTrimMat, X_E_CORR - 0.01, 0.05, (Z_HALL_S + Z_CORR_S) / 2);

  // 복도 양끝 마감벽 (북/남) + 원경 비상 유도등
  addBox(2.40, H, 0.14, corrWallShortMat, 9.47, H / 2, Z_CORR_N - 0.07);
  addBox(2.40, H, 0.14, corrWallShortMat, 9.47, H / 2, Z_CORR_S + 0.07);
  addBox(0.32, 0.14, 0.04, cyanExitMat, 9.47, 2.38, Z_CORR_N + 0.04, z6Group, false, false);
  addBox(0.32, 0.14, 0.04, cyanExitMat, 9.47, 2.38, Z_CORR_S - 0.04, z6Group, false, false);

  // =========================================================================
  // 2. ★ 3416호 & 맞은편 3415호 호실 명판 · 버건디 벽부등 · 파란 LED 초인종 ★ (사진 1000014556~4559!)
  // =========================================================================
  function buildRoomPlaqueSet(roomNum, wallX, zPos, faceDirX) {
    const g = new THREE.Group();
    g.position.set(wallX, 0, zPos);
    z6Group.add(g);

    // 액자형 호실 명판 (3416 / 3415)
    addBox(0.026, 0.20, 0.24, darkTrimMat, faceDirX * 0.014, 1.54, 0, g, false, false);
    const pFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.20, 0.16),
      new THREE.MeshStandardMaterial({ map: makeRoomPlaqueTex(roomNum), roughness: 0.4 })
    );
    pFace.rotation.y = faceDirX > 0 ? Math.PI / 2 : -Math.PI / 2;
    pFace.position.set(faceDirX * 0.029, 1.54, 0);
    g.add(pFace);

    // 크롬 L자 암 + 자줏빛(버건디) 갓 벽부등!
    addBox(0.11, 0.024, 0.024, chromeMat, faceDirX * 0.055, 1.72, 0, g, false, false);
    addBox(0.024, 0.10, 0.024, chromeMat, faceDirX * 0.11, 1.76, 0, g, false, false);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.115, 0.24, 36, 1, true), burgundyShadeMat);
    shade.position.set(faceDirX * 0.11, 1.92, 0);
    g.add(shade);

    // 사각 회색 초인종 + ★파란 LED 점등 버튼★
    const bellPlate = addBox(0.022, 0.11, 0.11, new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.35 }), faceDirX * 0.012, 1.24, 0, g, false, false);
    const bellLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.012, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0x60a5fa })
    );
    bellLed.position.set(faceDirX * 0.025, 1.225, 0);
    g.add(bellLed);

    registerInteractable(bellPlate, {
      id: `doorbell_${roomNum}`,
      getPrompt: () => `${roomNum}호 파란 LED 초인종 누르기`,
      onInteract: () => ({
        sfx: "chime",
        toast: roomNum === 3416
          ? "🔔 [3416호 초인종] 띵-동 ♪ (파란 LED가 깜빡입니다. 방 안에는 아무도 대답하지 않습니다...)"
          : "🔔 [3415호 초인종] 띵-동 ♪ (맞은편 3415호에서는 인기척이 들리지 않습니다.)"
      })
    });
  }

  // 3416호 명판·버건디 벽부등·파란 LED 초인종 (현관문 북쪽 Z = 4.18)
  buildRoomPlaqueSet(3416, X_W_ALCOVE + 0.02, 4.18, +1);

  // 맞은편 3415호 다크우드 문 + 명판·버건디 벽부등·초인종 (동벽 X = 10.56, Z = 5.00)
  const door3415 = addBox(0.05, DOOR_H, 0.98, darkDoorMat, X_E_ALCOVE - 0.01, DOOR_H / 2, 5.00);
  [0.84, 0.36, -0.18, -0.68].forEach((sy) => {
    addBox(0.008, 0.036, 0.96, stripeMat, X_E_ALCOVE - 0.038, DOOR_H / 2 + sy, 5.00, z6Group, false, false);
  });
  addBox(0.06, DOOR_H, 0.055, darkTrimMat, X_E_ALCOVE - 0.01, DOOR_H / 2, 4.49);
  addBox(0.06, DOOR_H, 0.055, darkTrimMat, X_E_ALCOVE - 0.01, DOOR_H / 2, 5.51);
  addBox(0.06, 0.055, 1.08, darkTrimMat, X_E_ALCOVE - 0.01, DOOR_H + 0.02, 5.00);
  registerInteractable(door3415, {
    id: "door_3415",
    getPrompt: () => "맞은편 3415호 출입문 확인",
    onInteract: () => ({ sfx: "click", toast: "🚪 [3415호] 굳게 잠겨 있습니다." })
  });
  buildRoomPlaqueSet(3415, X_E_ALCOVE - 0.02, 4.18, -1);

  // 복도 벽면 디테일: 북쪽 동벽 하단 청록 비상유도등(사진 1000014558) + 남쪽 동벽 빨간 화재경보기·소화전(사진 1000014559·4560!)
  addBox(0.025, 0.22, 0.14, cyanExitMat, X_E_CORR - 0.012, 0.42, 1.85, z6Group, false, false);
  // 빨간 화재경보기 + 소화전 함 (동벽 X = 10.32, Z = 8.40)
  const fireAlarm = addBox(0.04, 0.15, 0.12, redFireMat, X_E_CORR - 0.02, 1.56, 8.40);
  addBox(0.04, 0.62, 0.38, new THREE.MeshStandardMaterial({ color: 0x737373, roughness: 0.4, metalness: 0.6 }), X_E_CORR - 0.015, 0.42, 8.40, z6Group, false, false);
  registerInteractable(fireAlarm, {
    id: "corridor_fire_alarm",
    getPrompt: () => "34층 복도 화재경보기 & 소화전 확인",
    onInteract: () => ({ sfx: "beep", toast: "🧯 [34층 소화전 & 발신기] 정상 대기 중 (유리 덮개가 닫혀 있습니다)." })
  });

  // =========================================================================
  // 3. ★ 그랜드 대리석 엘리베이터 홀 (X: 10.32..16.20, Z: 11.20..16.40 — 사진 1000014561~4563!) ★
  // =========================================================================
  const hallW = X_HALL_E - X_E_CORR; // 5.88m
  const hallD = Z_HALL_S - Z_HALL_N; // 5.20m
  const hallMidX = (X_HALL_E + X_E_CORR) / 2; // 13.26
  const hallMidZ = (Z_HALL_S + Z_HALL_N) / 2; // 13.80

  // 광택 크림 대리석 바닥 + 중앙 대형 브라운 플로럴 러그 + 우물 천장 매입등 6구
  const hFloor = new THREE.Mesh(new THREE.PlaneGeometry(hallW + 0.1, hallD + 0.1), hallMarbleMat);
  hFloor.rotation.x = -Math.PI / 2;
  hFloor.position.set(hallMidX, 0.002, hallMidZ);
  hFloor.receiveShadow = true;
  z6Group.add(hFloor);

  const hRug = new THREE.Mesh(new THREE.PlaneGeometry(3.25, 2.75), hallRugMat);
  hRug.rotation.x = -Math.PI / 2;
  hRug.position.set(13.45, 0.006, hallMidZ);
  hRug.receiveShadow = true;
  z6Group.add(hRug);

  const hCeil = new THREE.Mesh(new THREE.PlaneGeometry(hallW + 0.1, hallD + 0.1), ceilMat);
  hCeil.rotation.x = Math.PI / 2;
  hCeil.position.set(hallMidX, H_COFF, hallMidZ);
  z6Group.add(hCeil);
  // 천장 둘레 간접등 + 매입 스포트라이트 6구
  addBox(hallW - 0.4, 0.04, 0.04, coveGlowMat, hallMidX, H + 0.08, Z_HALL_N + 0.25, z6Group, false, false);
  addBox(hallW - 0.4, 0.04, 0.04, coveGlowMat, hallMidX, H + 0.08, Z_HALL_S - 0.25, z6Group, false, false);
  const hallDownMat = new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xffd68e, emissiveIntensity: 1.9 });
  [12.0, 13.8, 15.2].forEach((hx) => {
    [12.6, 15.0].forEach((hz) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.015, 32), hallDownMat);
      b.position.set(hx, H_COFF - 0.008, hz);
      z6Group.add(b);
    });
  });

  // 홀 입구 좌/우 크림 대리석 스톤 & 스트라이프 우드 필러 (사진 1000014561·4563!)
  addBox(1.10, H, 0.26, creamStoneMat, 10.90, H / 2, Z_HALL_N + 0.12);
  addBox(1.10, H, 0.26, creamStoneMat, 10.90, H / 2, Z_HALL_S - 0.12);
  addBox(0.16, H, 0.30, stripedWoodMat, 10.38, H / 2, Z_HALL_N + 0.12);
  addBox(0.16, H, 0.30, stripedWoodMat, 10.38, H / 2, Z_HALL_S - 0.12);

  // ★ 입구 남서 콘솔 + 빛나는 호박색(앰버) 직사각 테이블 램프 + 객실 직통 전화기 ★ (사진 1000014561!)
  function buildAmberLamp(x, y, z) {
    const lg = new THREE.Group();
    lg.position.set(x, y, z);
    z6Group.add(lg);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.044, 0.12, 32), chromeMat);
    stem.position.y = 0.06;
    lg.add(stem);
    addRounded(0.16, 0.36, 0.16, 0.012, amberLampMat, 0, 0.30, 0, lg, false, false);
  }

  // 남서 홀 입구 콘솔 (X=10.55, Z=15.65 — 사진 1000014561!)
  addBox(0.46, 0.84, 1.06, darkDoorMat, 10.62, 0.42, 15.62, z6Group, true, true);
  addBox(0.50, 0.035, 1.10, creamStoneMat, 10.62, 0.855, 15.62, z6Group, false, true);
  buildAmberLamp(10.62, 0.875, 15.96);
  const hallPhone = addBox(0.18, 0.06, 0.22, darkDoorMat, 10.62, 0.90, 15.56);
  registerInteractable(hallPhone, {
    id: "hall_house_phone",
    getPrompt: () => "34층 엘리베이터 홀 하우스 전화기 수화기 들기",
    onInteract: () => ({
      sfx: "beep",
      toast: "☎️ [34층 홀 전화기] 프론트 데스크 연결 시도 중... 뚜— 뚜— (응답이 없습니다)"
    })
  });
  colliders.push({ minX: 10.32, maxX: 10.92, minZ: 15.05, maxZ: 16.35 });

  // ★ 4기 엘리베이터 (북측 2기 Z=11.20 / 남측 2기 Z=16.40) — 실사 웨이브 메탈 도어 + 블랙 대리석 프레임 + 호출 버튼! ★
  const elevatorDoors = [];
  let elevCalled = false;

  function buildElevatorBank(wallZ, faceDirZ, bankId) {
    // 전체 벽면 (스트라이프 다크우드 + 동/서 코너 크림 스톤)
    addBox(hallW, H, 0.14, stripedWoodMat, hallMidX, H / 2, wallZ - faceDirZ * 0.07);
    addBox(0.95, H, 0.18, creamStoneMat, 15.68, H / 2, wallZ);

    // 2기 엘리베이터 (X = 12.15 & X = 14.35, 각 폭 1.16m, 높이 2.18m)
    [12.15, 14.35].forEach((ex, idx) => {
      const ew = 1.14, eh = 2.18;
      // 블랙 마퀴나 대리석 엘리베이터 외곽 프레임
      addBox(0.16, eh + 0.18, 0.18, blackMarbleMat, ex - ew / 2 - 0.08, (eh + 0.18) / 2, wallZ);
      addBox(0.16, eh + 0.18, 0.18, blackMarbleMat, ex + ew / 2 + 0.08, (eh + 0.18) / 2, wallZ);
      addBox(ew + 0.32, 0.18, 0.18, blackMarbleMat, ex, eh + 0.09, wallZ);
      // 어두운 엘리베이터 내부 캐빈 (문이 열리면 따뜻한 내부 보임!)
      addBox(ew, eh, 0.90, new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.5 }), ex, eh / 2, wallZ - faceDirZ * 0.52, z6Group, false, false);
      // 양쪽 슬라이딩 실사 웨이브 스테인리스 도어 2짝
      const leafW = ew / 2;
      const lMesh = new THREE.Mesh(new THREE.PlaneGeometry(leafW, eh), elevDoorMat);
      const rMesh = new THREE.Mesh(new THREE.PlaneGeometry(leafW, eh), elevDoorMat);
      // 좌/우 UV 반분할
      lMesh.geometry.attributes.uv.setXY(1, 0.5, 1); lMesh.geometry.attributes.uv.setXY(3, 0.5, 0);
      rMesh.geometry.attributes.uv.setXY(0, 0.5, 1); rMesh.geometry.attributes.uv.setXY(2, 0.5, 0);
      const rotY = faceDirZ > 0 ? 0 : Math.PI;
      lMesh.rotation.y = rotY; rMesh.rotation.y = rotY;
      lMesh.position.set(ex - leafW / 2, eh / 2, wallZ + faceDirZ * 0.04);
      rMesh.position.set(ex + leafW / 2, eh / 2, wallZ + faceDirZ * 0.04);
      z6Group.add(lMesh, rMesh);

      elevatorDoors.push({
        id: `${bankId}_${idx}`,
        lMesh, rMesh,
        baseLx: ex - leafW / 2,
        baseRx: ex + leafW / 2,
        open: 0,
        target: 0
      });
    });

    // 중앙 우드 기둥(X = 13.25): 따뜻한 사각 벽부등 + 황동 호출 버튼 패널 + 원형 층 표시등! (사진 1000014562·4563!)
    addBox(0.32, 0.24, 0.12, new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffc86e, emissiveIntensity: 1.55 }), 13.25, 1.88, wallZ + faceDirZ * 0.08, z6Group, false, false);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.03, 32), brassMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(13.25, 2.18, wallZ + faceDirZ * 0.06);
    z6Group.add(dial);

    const callBtn = addBox(0.11, 0.26, 0.03, brassMat, 13.25, 1.18, wallZ + faceDirZ * 0.08);
    const callLed = new THREE.Mesh(new THREE.CircleGeometry(0.018, 24), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
    callLed.rotation.y = faceDirZ > 0 ? 0 : Math.PI;
    callLed.position.set(13.25, 1.14, wallZ + faceDirZ * 0.098);
    z6Group.add(callLed);

    registerInteractable(callBtn, {
      id: `elev_call_${bankId}`,
      getPrompt: () => elevCalled ? "34층 엘리베이터 문 닫기" : "34층 엘리베이터 호출 버튼 누르기 (▼ 1F 로비)",
      onInteract: () => {
        elevCalled = !elevCalled;
        // 북측 1번 엘리베이터 문이 스르르 열림/닫힘!
        if (elevatorDoors[0]) elevatorDoors[0].target = elevCalled ? 0.44 : 0.0;
        return {
          sfx: "chime",
          toast: elevCalled
            ? "🛗 [34층 엘리베이터 도착] 띵— ♪ 1번 엘리베이터 문이 열립니다! (본편 탈출 엔딩 지점)"
            : "🛗 1번 엘리베이터 문이 닫힙니다."
        };
      }
    });
  }

  buildElevatorBank(Z_HALL_N, +1, "north");
  buildElevatorBank(Z_HALL_S, -1, "south");

  // ★ 동쪽 끝벽 (X = 16.20): 대형 가로 거울 + 긴 베이지 벤치 + 양옆 호박색(앰버) 테이블 램프 2개 ★ (사진 1000014561~4563!)
  addBox(0.14, H, hallD + 0.2, corrWallMat, X_HALL_E + 0.07, H / 2, hallMidZ);
  addBox(0.02, 0.10, hallD, darkTrimMat, X_HALL_E - 0.01, 0.05, hallMidZ);
  // 대형 블랙 프레임 가로 거울
  addBox(0.045, 1.04, 3.65, darkTrimMat, X_HALL_E - 0.02, 1.82, hallMidZ);
  const hMir = new THREE.Mesh(new THREE.PlaneGeometry(3.48, 0.88), mirrorMat);
  hMir.rotation.y = -Math.PI / 2;
  hMir.position.set(X_HALL_E - 0.045, 1.82, hallMidZ);
  z6Group.add(hMir);

  // 긴 베이지 쿠션 벤치 (X = 15.86, Z = 12.60..15.00)
  addRounded(0.50, 0.12, 2.32, 0.032, beigeBenchMat, 15.86, 0.44, hallMidZ);
  addRounded(0.48, 0.16, 0.14, 0.032, beigeBenchMat, 15.86, 0.56, hallMidZ - 1.12);
  addRounded(0.48, 0.16, 0.14, 0.032, beigeBenchMat, 15.86, 0.56, hallMidZ + 1.12);
  addBox(0.42, 0.38, 2.14, darkTrimMat, 15.86, 0.19, hallMidZ);
  // 양옆 우드 협탁 2개 + 빛나는 호박색 램프 2개!
  [hallMidZ - 1.48, hallMidZ + 1.48].forEach((lz) => {
    addBox(0.40, 0.56, 0.40, stripedWoodMat, 15.88, 0.28, lz, z6Group, true, true);
    buildAmberLamp(15.88, 0.56, lz);
  });
  colliders.push({ minX: 15.52, maxX: X_HALL_E + 0.2, minZ: Z_HALL_N, maxZ: Z_HALL_S });

  // =========================================================================
  // 4. ZONE 6 전용 2800K 호텔 복도 & 홀 웜화이트 조명
  // =========================================================================
  const corrLights = [
    [9.47, 2.45, 1.0,  0xffcf84, 1.10, 7.5],
    [9.47, 2.45, 5.0,  0xffcf84, 1.40, 7.5], // 3416 / 3415 앞
    [9.47, 2.45, 9.2,  0xffcf84, 1.10, 7.5],
    [9.47, 2.45, 14.0, 0xffcf84, 1.20, 7.5],
    [9.47, 2.45, 18.2, 0xffcf84, 0.95, 7.0],
    [13.4, 2.48, 13.8, 0xffe0aa, 1.75, 10.5], // 대리석 엘리베이터 홀 메인
    [15.6, 1.25, 13.8, 0xffa73b, 0.95, 5.5],  // 동쪽 앰버 램프 2구 따뜻한 반사
    [10.8, 1.35, 15.8, 0xffa73b, 0.70, 4.2]   // 입구 콘솔 앰버 램프
  ];
  corrLights.forEach(([x, y, z, col, inten, dist]) => {
    const pl = new THREE.PointLight(col, inten, dist, 1.35);
    pl.position.set(x, y, z);
    z6Group.add(pl);
  });

  // =========================================================================
  // 5. ZONE 6 외벽 충돌체 (3416 출입구 X=8.35, Z=4.50..5.50 및 홀 입구 X=10.32, Z=11.20..16.40 개방!)
  // =========================================================================
  colliders.push(
    { minX: 8.10, maxX: X_W_CORR + 0.04, minZ: Z_CORR_N - 0.3, maxZ: Z_ALC_N + 0.04 }, // 북측 복도 서벽
    { minX: 8.10, maxX: X_W_CORR + 0.04, minZ: Z_ALC_S - 0.04, maxZ: Z_CORR_S + 0.3 }, // 남측 복도 서벽
    { minX: X_E_CORR - 0.04, maxX: X_E_ALCOVE + 0.4, minZ: Z_CORR_N - 0.3, maxZ: Z_ALC_N + 0.04 }, // 북측 동벽
    { minX: X_E_ALCOVE - 0.04, maxX: X_E_ALCOVE + 0.4, minZ: Z_ALC_N, maxZ: Z_ALC_S },             // 3415 알코브 동벽
    { minX: X_E_CORR - 0.04, maxX: X_E_ALCOVE + 0.4, minZ: Z_ALC_S - 0.04, maxZ: Z_HALL_N + 0.20 },// 남측 동벽 (홀 북단까지)
    { minX: X_E_CORR - 0.04, maxX: X_E_ALCOVE + 0.4, minZ: Z_HALL_S - 0.20, maxZ: Z_CORR_S + 0.3 },// 홀 남단 이후 동벽
    { minX: 8.20, maxX: 10.80, minZ: Z_CORR_N - 0.3, maxZ: Z_CORR_N + 0.12 },                      // 북쪽 끝벽
    { minX: 8.20, maxX: 10.80, minZ: Z_CORR_S - 0.12, maxZ: Z_CORR_S + 0.3 },                      // 남쪽 끝벽
    { minX: X_E_CORR, maxX: X_HALL_E + 0.3, minZ: Z_HALL_N - 0.3, maxZ: Z_HALL_N + 0.16 },         // 엘리베이터 홀 북벽
    { minX: X_E_CORR, maxX: X_HALL_E + 0.3, minZ: Z_HALL_S - 0.16, maxZ: Z_HALL_S + 0.3 }          // 엘리베이터 홀 남벽
  );

  return {
    z6Group,
    elevatorDoors
  };
}
