import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { createSmoothRoundedBox } from "./furniture-core.js";
import { createRealMirror } from "./mirror-reflector.js";
import { createVirtualPointLight } from "./light-pool.js";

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
  ctx.fillStyle = "#484540";
  ctx.font = "600 84px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(roomNum), 128, 100);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createMeterTiledBox(w, h, d, scaleU = 0.72, scaleV = 0.42) {
  const geom = new THREE.BoxGeometry(w, h, d);
  const pos = geom.attributes.position;
  const norm = geom.attributes.normal;
  const uv = geom.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    if (nx > 0.5) {
      uv.setXY(i, (pz + d * 0.5) * scaleU, (py + h * 0.5) * scaleV);
    } else if (ny > 0.5) {
      uv.setXY(i, (px + w * 0.5) * scaleU, (pz + d * 0.5) * scaleU);
    } else {
      uv.setXY(i, (px + w * 0.5) * scaleU, (py + h * 0.5) * scaleV);
    }
  }
  uv.needsUpdate = true;
  return geom;
}

export function buildZone6Corridor(scene, tex, shell, registerInteractable, colliders) {
  const z6Group = new THREE.Group();
  z6Group.name = "ZONE6_CORRIDOR_HALL";
  scene.add(z6Group);

  const H = 2.75;
  const H_SOFFIT = 2.66;
  const H_COFF = 2.88;
  const H_HALL_COFF = 3.12; // ★ 그랜드 엘리베이터 홀 높은 우물천장(3.12m — 사진 1000014562·4563 개방감!) ★
  const DOOR_H = 2.28;

  // ★ v13 완벽 합의 좌표:
  //   1) 복도 나오자마자 왼쪽(북쪽 Z < 5.0): v10 그대로 완벽 원복! (Z_CORR_N = -8.60, 폭 1.70m, 3414/3413 알코브 1쌍!)
  //   2) 복도 나오자마자 오른쪽(남쪽 Z > 5.0): v11 호평 레이아웃 그대로 유지! (넓은 전환구간 X_E_WIDE=11.05 + Z_CORR_S=+46.0 대장정 복도!)
  //   3) 그랜드 대리석 엘리베이터 홀: 사진 실측 스케일 8.00m(깊이) × 7.20m(폭) × 3.12m(우물천장)!
  const X_W_ALC  = 8.40;   // 알코브 서벽 (X >= 8.40 엄수 -> ZONE 3·4·5 침범 0%)
  const X_W_COR  = 8.64;   // 일반 복도 서벽
  const X_E_COR  = 10.34;  // 일반 복도 동벽 (복도 폭 1.70m)
  const X_E_ALC  = 10.58;  // 알코브 동벽
  const X_E_WIDE = 11.05;  // 홀 남측 넓은 전환 교차구간 동벽 (사진 1000014561 오른쪽 — v11 호평 구간!)
  const X_HALL_E = 18.34;  // ★ 그랜드 엘리베이터 홀 동쪽 거울/벤치 끝벽 (깊이 8.00m!) ★

  const Z_CORR_N    = -8.60;  // ★ 왼쪽(북쪽) v10 그대로 원복! ★
  const Z_ALC_N     =  3.10;  // 3416/3415 알코브 북단
  const Z_ALC_S     =  5.66;  // 3416 알코브 남단
  const Z_ALC3415_S =  6.26;  // 3415 알코브 남단
  const Z_HALL_N    = 10.40;  // ★ 그랜드 엘리베이터 홀 북벽 (북측 엘리베이터 2기!) ★
  const Z_HALL_S    = 17.60;  // ★ 그랜드 엘리베이터 홀 남벽 (남측 엘리베이터 2기! 폭 7.20m!) ★
  const Z_WIDE_S    = 20.60;  // 홀 남측 넓은 전환구간 끝 (앰버 램프 콘솔 + 하우스 전화기 구간!)
  const Z_CORR_S    = 46.00;  // ★ 오른쪽(남쪽) v11 쭉 뻗은 복도 유지! ★

  const { darkTrimMat, chromeMat } = shell.sharedMats;

  const makeUnitMat = (srcTex, props) => {
    const t = srcTex.clone();
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 1);
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: t, ...props });
  };

  const corrWallMat = makeUnitMat(tex.corridorWallMap, {
    roughness: 0.85, metalness: 0.0, envMapIntensity: 0.28,
    emissive: 0x3b2c1d, emissiveIntensity: 0.38
  });
  const zebrawoodMat = makeUnitMat(tex.zebrawoodHallMap, {
    roughness: 0.34, metalness: 0.08, envMapIntensity: 0.62,
    emissive: 0x1a1008, emissiveIntensity: 0.25
  });
  const creamStoneMat = makeUnitMat(tex.hallMarbleMap, {
    color: 0xf4eee2, roughness: 0.28, metalness: 0.04, envMapIntensity: 0.58,
    emissive: 0x2e261c, emissiveIntensity: 0.28
  });

  const corrCarpTex = tex.corridorCarpetMap.clone();
  corrCarpTex.wrapS = corrCarpTex.wrapT = THREE.RepeatWrapping;
  corrCarpTex.repeat.set(1.8, 24.0);
  corrCarpTex.needsUpdate = true;
  const corrCarpetMat = new THREE.MeshStandardMaterial({
    map: corrCarpTex, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.16,
    emissive: 0x241d17, emissiveIntensity: 0.34
  });

  const corrRugMat = new THREE.MeshStandardMaterial({
    map: tex.corridorRugMap, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.16,
    emissive: 0x1f1914, emissiveIntensity: 0.30
  });
  const hallMarbleTex = tex.hallMarbleMap.clone();
  hallMarbleTex.wrapS = hallMarbleTex.wrapT = THREE.RepeatWrapping;
  hallMarbleTex.repeat.set(4.5, 4.0);
  hallMarbleTex.needsUpdate = true;
  const hallMarbleMat = new THREE.MeshPhysicalMaterial({
    map: hallMarbleTex, roughness: 0.12, metalness: 0.04, clearcoat: 0.92, clearcoatRoughness: 0.08, envMapIntensity: 1.15,
    emissive: 0x2c241b, emissiveIntensity: 0.24
  });
  const hallRugMat = new THREE.MeshStandardMaterial({
    map: tex.hallRugMap, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.16,
    emissive: 0x1c1712, emissiveIntensity: 0.26
  });
  const elevDoorMat = new THREE.MeshStandardMaterial({ map: tex.elevatorDoorMap, roughness: 0.24, metalness: 0.84, envMapIntensity: 1.24 });
  const doorExtMat = new THREE.MeshStandardMaterial({
    map: tex.door3416ExtMap, roughness: 0.38, metalness: 0.10, envMapIntensity: 0.48,
    emissive: 0x140d09, emissiveIntensity: 0.22
  });
  const blackMarbleMat = new THREE.MeshStandardMaterial({ map: tex.blackMarbleMap, roughness: 0.14, metalness: 0.10, envMapIntensity: 0.88 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x1e1410, roughness: 0.38, metalness: 0.08 });
  const ceilMat = new THREE.MeshStandardMaterial({
    color: 0xf2ece2, roughness: 0.88, envMapIntensity: 0.2,
    emissive: 0x382d20, emissiveIntensity: 0.34
  });
  const coveGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe8ba });
  const burgundyShadeMat = new THREE.MeshStandardMaterial({
    color: 0x521d38, emissive: 0xc84c6c, emissiveIntensity: 0.92, roughness: 0.65, side: THREE.DoubleSide
  });
  const amberLampMat = new THREE.MeshBasicMaterial({ color: 0xffb838 });
  const cyanExitMat = new THREE.MeshBasicMaterial({ color: 0x4de6ff });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af6a, roughness: 0.24, metalness: 0.88, envMapIntensity: 1.15 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xaab2bc, roughness: 0.28, metalness: 0.82, envMapIntensity: 1.05 });
  const beigeBenchMat = new THREE.MeshStandardMaterial({ color: 0xd9ceba, roughness: 0.80, envMapIntensity: 0.22 });
  const redFireMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x450a0a, emissiveIntensity: 0.35, roughness: 0.32 });
  const blackBezelMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.35, metalness: 0.4 });
  const bellPlateMat = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.35 });
  const bellLedMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa });

  const sharedDoorPlane = new THREE.PlaneGeometry(0.98, DOOR_H);
  const sharedRugPlane = new THREE.PlaneGeometry(1.14, 2.25);
  const sharedShadeGeom = new THREE.CylinderGeometry(0.074, 0.114, 0.24, 24, 1, true);
  const sharedBellLedGeom = new THREE.SphereGeometry(0.011, 12, 10);
  const sharedPlaqueFrame = new THREE.BoxGeometry(0.026, 0.20, 0.24);
  const sharedPlaqueFace = new THREE.PlaneGeometry(0.20, 0.16);
  const sharedBellPlate = new THREE.BoxGeometry(0.020, 0.11, 0.11);

  function addBox(w, h, d, mat, x, y, z, parent = z6Group, cast = false, recv = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  function addTiledWall(w, h, d, mat, x, y, z, su = 0.72, sv = 0.42, parent = z6Group) {
    const m = new THREE.Mesh(createMeterTiledBox(w, h, d, su, sv), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function addRounded(w, h, d, r, mat, x, y, z, parent = z6Group, cast = false, recv = true) {
    const m = new THREE.Mesh(createSmoothRoundedBox(w, h, d, r, 2, 4), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  // =========================================================================
  // 1. 복도 바닥 · 동양 패턴 러너 러그 · 우물천장 & 선형 간접등
  //    (북쪽 Z=-8.60..+10.40은 v10 깔끔한 2.22m 바닥 / 남쪽 전환구간은 X_E_WIDE까지 덮음!)
  // =========================================================================
  // 북측 + 중앙 복도 바닥/천장 (Z = -8.60 .. +17.60, X = 8.38 .. 10.60 -> v10 그대로!)
  const northLen = Z_HALL_S - Z_CORR_N;
  const northMidZ = (Z_HALL_S + Z_CORR_N) / 2;
  const cFloorN = new THREE.Mesh(new THREE.PlaneGeometry(2.24, northLen), corrCarpetMat);
  cFloorN.rotation.x = -Math.PI / 2;
  cFloorN.position.set(9.49, 0.002, northMidZ);
  cFloorN.receiveShadow = true;
  z6Group.add(cFloorN);

  const cCeilN = new THREE.Mesh(new THREE.PlaneGeometry(2.26, northLen), ceilMat);
  cCeilN.rotation.x = Math.PI / 2;
  cCeilN.position.set(9.49, H_COFF, northMidZ);
  z6Group.add(cCeilN);

  // 남측 전환구간 + 남쪽 대장정 복도 바닥/천장 (Z = +17.60 .. +46.00, X = 8.38 .. 11.10)
  const southLen = Z_CORR_S - Z_HALL_S;
  const southMidZ = (Z_CORR_S + Z_HALL_S) / 2;
  const cFloorS = new THREE.Mesh(new THREE.PlaneGeometry(2.74, southLen), corrCarpetMat);
  cFloorS.rotation.x = -Math.PI / 2;
  cFloorS.position.set(9.74, 0.002, southMidZ);
  cFloorS.receiveShadow = true;
  z6Group.add(cFloorS);

  const cCeilS = new THREE.Mesh(new THREE.PlaneGeometry(2.76, southLen), ceilMat);
  cCeilS.rotation.x = Math.PI / 2;
  cCeilS.position.set(9.74, H_COFF, southMidZ);
  z6Group.add(cCeilS);

  // 동양 물결·꽃 패턴 러너 러그 (북쪽 v10 그대로 2장 + 3416 앞 + 홀 앞 + 남쪽 대장정 5장!)
  [-5.2, -0.6, 4.90, 8.40, 14.00, 19.00, 23.6, 29.8, 36.0, 42.2].forEach((rz) => {
    const rug = new THREE.Mesh(sharedRugPlane, corrRugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(rz >= 17.6 && rz <= 20.4 ? 9.68 : 9.49, 0.006, rz);
    z6Group.add(rug);
  });

  // 복도 양측 하강 몰딩 & 밝은 선형 간접등 슬롯 (서측 소핏 X=8.36..8.72로 3416 문 상단 단차 100% 밀폐!)
  const addCorridorCoveSegment = (z1, z2, eastOpen = false) => {
    const len = z2 - z1, zc = (z1 + z2) / 2;
    addBox(0.38, H_COFF - H_SOFFIT, len, ceilMat, 8.54, H_SOFFIT + 0.11, zc, z6Group, false, false);
    addBox(0.025, 0.036, len, coveGlowMat, 8.74, H_SOFFIT + 0.08, zc, z6Group, false, false);
    if (!eastOpen) {
      addBox(0.32, H_COFF - H_SOFFIT, len, ceilMat, 10.42, H_SOFFIT + 0.11, zc, z6Group, false, false);
      addBox(0.025, 0.036, len, coveGlowMat, 10.25, H_SOFFIT + 0.08, zc, z6Group, false, false);
    }
  };
  addCorridorCoveSegment(Z_CORR_N, Z_HALL_N, false);
  addCorridorCoveSegment(Z_HALL_N, Z_WIDE_S, true);
  addCorridorCoveSegment(Z_WIDE_S, Z_CORR_S, false);

  // 구역별 가로 천장 보 (우물천장 베이 리듬)
  [-3.8, -0.8, 3.10, 6.26, Z_HALL_N, Z_HALL_S, Z_WIDE_S, 25.4, 31.8, 38.2, 43.8].forEach((bz) => {
    addBox(1.86, H_COFF - H_SOFFIT, 0.24, ceilMat, 9.49, H_SOFFIT + 0.11, bz, z6Group, false, false);
  });

  // 홀 앞 복도 천장: 사진 1000014561 그대로 2×2 검정 사각 스포트라이트 4구 + 홀 입구 백라이트 헤더 빔!
  const spotBulbMat = new THREE.MeshBasicMaterial({ color: 0xfff5dc });
  [[9.15, 12.6], [9.85, 12.6], [9.15, 15.4], [9.85, 15.4]].forEach(([sx, sz]) => {
    addBox(0.14, 0.02, 0.14, blackBezelMat, sx, H_COFF - 0.008, sz, z6Group, false, false);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.014, 20), spotBulbMat);
    b.position.set(sx, H_COFF - 0.014, sz);
    z6Group.add(b);
  });
  addBox(0.18, 0.22, Z_HALL_S - Z_HALL_N, ceilMat, X_E_COR, H_SOFFIT + 0.11, (Z_HALL_N + Z_HALL_S) / 2, z6Group, false, false);
  addBox(0.06, 0.03, Z_HALL_S - Z_HALL_N - 0.2, coveGlowMat, X_E_COR + 0.08, H_SOFFIT + 0.02, (Z_HALL_N + Z_HALL_S) / 2, z6Group, false, false);

  // =========================================================================
  // 2. 양측 복도 벽면 (왼쪽/북쪽 = v10 원복 Z=-8.60 | 오른쪽/남쪽 = v11 호평 구간 Z=+46.0!)
  // =========================================================================
  function buildRoomPlaqueSet(roomNum, wallX, zPos, faceDirX, interactive = false) {
    const g = new THREE.Group();
    g.position.set(wallX, 0, zPos);
    z6Group.add(g);

    const frame = new THREE.Mesh(sharedPlaqueFrame, darkTrimMat);
    frame.position.set(faceDirX * 0.014, 1.54, 0);
    g.add(frame);

    const pFace = new THREE.Mesh(sharedPlaqueFace, new THREE.MeshStandardMaterial({ map: makeRoomPlaqueTex(roomNum), roughness: 0.4, emissive: 0x26221b, emissiveIntensity: 0.3 }));
    pFace.rotation.y = faceDirX > 0 ? Math.PI / 2 : -Math.PI / 2;
    pFace.position.set(faceDirX * 0.029, 1.54, 0);
    g.add(pFace);

    addBox(0.11, 0.022, 0.022, chromeMat, faceDirX * 0.055, 1.72, 0, g, false, false);
    addBox(0.022, 0.10, 0.022, chromeMat, faceDirX * 0.11, 1.76, 0, g, false, false);
    const shade = new THREE.Mesh(sharedShadeGeom, burgundyShadeMat);
    shade.position.set(faceDirX * 0.11, 1.92, 0);
    g.add(shade);

    const bellPlate = new THREE.Mesh(sharedBellPlate, bellPlateMat);
    bellPlate.position.set(faceDirX * 0.012, 1.24, 0);
    g.add(bellPlate);
    const bellLed = new THREE.Mesh(sharedBellLedGeom, bellLedMat);
    bellLed.position.set(faceDirX * 0.024, 1.225, 0);
    g.add(bellLed);

    if (interactive) {
      registerInteractable(bellPlate, {
        id: `doorbell_${roomNum}`,
        getPrompt: () => `${roomNum}호 파란 LED 초인종 누르기`,
        onInteract: () => ({
          sfx: "chime",
          toast: roomNum === 3416
            ? "🔔 [3416호 초인종] 띵-동 ♪ (파란 LED가 깜빡입니다.)"
            : `🔔 [${roomNum}호 초인종] 띵-동 ♪ (안에서 아무 응답이 없습니다.)`
        })
      });
    }
  }

  function buildLockedGuestDoor(roomNum, wallX, zCenter, faceDirX, plaqueOffsetZ, interactive = false) {
    const face = new THREE.Mesh(sharedDoorPlane, doorExtMat);
    face.rotation.y = faceDirX > 0 ? Math.PI / 2 : -Math.PI / 2;
    face.position.set(wallX + faceDirX * 0.032, DOOR_H / 2, zCenter);
    z6Group.add(face);
    addBox(0.05, DOOR_H, 0.055, darkTrimMat, wallX + faceDirX * 0.02, DOOR_H / 2, zCenter - 0.51);
    addBox(0.05, DOOR_H, 0.055, darkTrimMat, wallX + faceDirX * 0.02, DOOR_H / 2, zCenter + 0.51);
    addBox(0.05, 0.055, 1.08, darkTrimMat, wallX + faceDirX * 0.02, DOOR_H + 0.02, zCenter);
    buildRoomPlaqueSet(roomNum, wallX + faceDirX * 0.02, zCenter + plaqueOffsetZ, faceDirX, interactive);
    if (interactive) {
      registerInteractable(face, {
        id: `door_${roomNum}`,
        getPrompt: () => `${roomNum}호 출입문 확인`,
        onInteract: () => ({ sfx: "click", toast: `🚪 [${roomNum}호] 굳게 잠겨 있습니다.` })
      });
    }
  }

  function buildCorridorWallRun(side, segments) {
    const isW = side === "west";
    const xCor = isW ? X_W_COR : X_E_COR;
    const xAlc = isW ? X_W_ALC : X_E_ALC;
    const dir = isW ? +1 : -1;

    segments.forEach((seg) => {
      const len = seg.z2 - seg.z1;
      const zc = (seg.z1 + seg.z2) / 2;
      if (seg.type === "flat") {
        const xWall = seg.xOverride !== undefined ? seg.xOverride : xCor;
        addTiledWall(0.08, H, len, corrWallMat, xWall - dir * 0.04, H / 2, zc);
        addBox(0.02, 0.10, len, darkTrimMat, xWall + dir * 0.01, 0.05, zc);
      } else if (seg.type === "alcove") {
        addTiledWall(0.24, H, 0.06, corrWallMat, (xAlc + xCor) / 2, H / 2, seg.z1);
        addTiledWall(0.24, H, 0.06, corrWallMat, (xAlc + xCor) / 2, H / 2, seg.z2);
        addTiledWall(0.04, H, len + 0.02, corrWallMat, xAlc + (isW ? 0.01 : 0.04), H / 2, zc);
        addBox(0.02, 0.10, len, darkTrimMat, xAlc + (isW ? 0.035 : -0.01), 0.05, zc);
        buildLockedGuestDoor(seg.room, xAlc + (isW ? 0.02 : -0.02), zc + (isW ? 0.18 : -0.18), dir, isW ? -0.78 : +0.78, seg.interactive);
      }
    });
  }

  // [서벽: 왼쪽(북쪽)은 v10 원복(Z=-8.60, 3414 1개), 오른쪽(남쪽)은 v11 유지(Z=+46.0, 3418~3424 4개)!]
  buildCorridorWallRun("west", [
    { type: "flat",   z1: Z_CORR_N, z2: -3.4 },
    { type: "alcove", z1: -3.4,     z2: -1.0,  room: 3414 },
    { type: "flat",   z1: -1.0,     z2: Z_ALC_N },
    // (3416 알코브 Z_ALC_N=3.10 .. Z_ALC_S=5.66 별도 정밀 배치)
    { type: "flat",   z1: Z_ALC_S,  z2: 22.4 },
    { type: "alcove", z1: 22.4,     z2: 25.0,  room: 3418, interactive: true },
    { type: "flat",   z1: 25.0,     z2: 29.2 },
    { type: "alcove", z1: 29.2,     z2: 31.8,  room: 3420 },
    { type: "flat",   z1: 31.8,     z2: 36.0 },
    { type: "alcove", z1: 36.0,     z2: 38.6,  room: 3422 },
    { type: "flat",   z1: 38.6,     z2: 42.2 },
    { type: "alcove", z1: 42.2,     z2: 44.8,  room: 3424 },
    { type: "flat",   z1: 44.8,     z2: Z_CORR_S }
  ]);

  // ★ 3416호 알코브 (Z = 3.10..5.66, X >= 8.40 엄수!) ★
  addTiledWall(0.24, H, 0.06, corrWallMat, (X_W_ALC + X_W_COR) / 2, H / 2, Z_ALC_N);
  addTiledWall(0.24, H, 0.06, corrWallMat, (X_W_ALC + X_W_COR) / 2, H / 2, Z_ALC_S);
  addTiledWall(0.04, H, 1.40, corrWallMat, X_W_ALC + 0.01, H / 2, 3.80);
  addTiledWall(0.04, H, 0.16, corrWallMat, X_W_ALC + 0.01, H / 2, 5.58);
  addTiledWall(0.04, H - DOOR_H, 1.02, corrWallMat, X_W_ALC + 0.01, DOOR_H + (H - DOOR_H) / 2, 5.00);
  addBox(0.02, 0.10, 1.40, darkTrimMat, X_W_ALC + 0.035, 0.05, 3.80);
  addBox(0.02, 0.10, 0.16, darkTrimMat, X_W_ALC + 0.035, 0.05, 5.58);
  addBox(0.05, DOOR_H, 0.06, darkTrimMat, X_W_ALC + 0.02, DOOR_H / 2, 4.48);
  addBox(0.05, DOOR_H, 0.06, darkTrimMat, X_W_ALC + 0.02, DOOR_H / 2, 5.52);
  addBox(0.05, 0.06, 1.10, darkTrimMat, X_W_ALC + 0.02, DOOR_H + 0.02, 5.00);
  buildRoomPlaqueSet(3416, X_W_ALC + 0.03, 4.20, +1, true);

  // [동벽: 왼쪽(북쪽)은 v10 원복(3413 1개), 오른쪽(남쪽)은 v11 넓은 전환구간 X_E_WIDE + 대장정 복도 유지!]
  buildCorridorWallRun("east", [
    { type: "flat",   z1: Z_CORR_N,    z2: -3.4 },
    { type: "alcove", z1: -3.4,        z2: -1.0,  room: 3413 },
    { type: "flat",   z1: -1.0,        z2: Z_ALC_N },
    { type: "alcove", z1: Z_ALC_N,     z2: Z_ALC3415_S, room: 3415, interactive: true },
    { type: "flat",   z1: Z_ALC3415_S, z2: Z_HALL_N },
    // (그랜드 엘리베이터 홀 개구부 Z_HALL_N=10.40 .. Z_HALL_S=17.60 개방!)
    // ★ 사진 1000014561 오른쪽: 홀 남단 바로 뒤 넓은 전환구간 (X_E_WIDE = 11.05, Z = 17.60..20.60)! ★
    { type: "flat",   z1: Z_HALL_S,    z2: Z_WIDE_S, xOverride: X_E_WIDE },
    { type: "flat",   z1: Z_WIDE_S,    z2: 22.4 },
    { type: "alcove", z1: 22.4,        z2: 25.0,  room: 3417, interactive: true },
    { type: "flat",   z1: 25.0,        z2: 29.2 },
    { type: "alcove", z1: 29.2,        z2: 31.8,  room: 3419 },
    { type: "flat",   z1: 31.8,        z2: 36.0 },
    { type: "alcove", z1: 36.0,        z2: 38.6,  room: 3421 },
    { type: "flat",   z1: 38.6,        z2: 42.2 },
    { type: "alcove", z1: 42.2,        z2: 44.8,  room: 3423 },
    { type: "flat",   z1: 44.8,        z2: Z_CORR_S }
  ]);
  // 넓은 전환구간(X_E_WIDE=11.05) ↔ 남쪽 일반 복도(X_E_COR=10.34) 꺾임 벽 + 벽면 점검 패널
  addTiledWall(X_E_WIDE - X_E_COR + 0.08, H, 0.08, corrWallMat, (X_E_COR + X_E_WIDE) / 2, H / 2, Z_WIDE_S);
  addBox(0.03, 0.65, 0.85, new THREE.MeshStandardMaterial({ color: 0xcfc4b0, roughness: 0.6 }), X_E_WIDE - 0.015, 1.55, 19.3, z6Group, false, false);

  // 북/남 양끝 비상구 마감벽 + 빛나는 청록 비상 유도등 (북쪽 끝벽 X=8.59..10.39 -> ZONE 5 변기부스 24cm 이격!)
  addTiledWall(1.80, H, 0.12, corrWallMat, 9.49, H / 2, Z_CORR_N - 0.06);
  addTiledWall(1.80, H, 0.12, corrWallMat, 9.49, H / 2, Z_CORR_S + 0.06);
  addBox(0.36, 0.15, 0.04, cyanExitMat, 9.49, 2.38, Z_CORR_N + 0.04, z6Group, false, false);
  addBox(0.36, 0.15, 0.04, cyanExitMat, 9.49, 2.38, Z_CORR_S - 0.04, z6Group, false, false);
  addBox(0.96, 2.18, 0.05, darkWoodMat, 9.49, 1.09, Z_CORR_N + 0.03);
  addBox(0.96, 2.18, 0.05, darkWoodMat, 9.49, 1.09, Z_CORR_S - 0.03);

  [1.40, 27.0, 40.0].forEach((ez) => {
    addBox(0.022, 0.22, 0.14, cyanExitMat, X_E_COR - 0.012, 0.36, ez, z6Group, false, false);
  });
  [10.15, 26.2, 39.6].forEach((cz) => {
    addBox(0.04, 0.16, 0.28, cyanExitMat, X_E_COR - 0.02, 2.36, cz, z6Group, false, false);
  });
  // 남측 동벽 (Z = 8.65) 빨간 발신기 & 매립 소화전 함
  const fireAlarm = addBox(0.04, 0.14, 0.11, redFireMat, X_E_COR - 0.02, 1.72, 8.65);
  addBox(0.02, 0.12, 0.09, blackBezelMat, X_E_COR - 0.01, 0.78, 8.65, z6Group, false, false);
  addBox(0.035, 0.56, 0.34, steelMat, X_E_COR - 0.015, 0.36, 8.65, z6Group, false, false);
  addBox(0.042, 0.44, 0.24, darkWoodMat, X_E_COR - 0.018, 0.36, 8.65, z6Group, false, false);
  registerInteractable(fireAlarm, {
    id: "corridor_fire_alarm",
    getPrompt: () => "34층 복도 화재경보기 & 소화전 함 확인",
    onInteract: () => ({ sfx: "beep", toast: "🧯 [34층 소화전 & 발신기] 정상 대기 중 (유리 덮개가 닫혀 있습니다)." })
  });

  // =========================================================================
  // 3. ★ 그랜드 대리석 엘리베이터 홀 (깊이 8.00m × 폭 7.20m × 우물천장 3.12m — 사진 1000014561~4563 실측 비례!) ★
  //    X = 10.34 .. 18.34 (8.00m), Z = 10.40 .. 17.60 (7.20m)
  // =========================================================================
  const hallW = X_HALL_E - X_E_COR; // 8.00m
  const hallD = Z_HALL_S - Z_HALL_N; // 7.20m
  const hallMidX = (X_HALL_E + X_E_COR) / 2; // 14.34
  const hallMidZ = (Z_HALL_S + Z_HALL_N) / 2; // 14.00

  // 광택 크림 대리석 바닥 + 대형 브라운 플로럴 러그 (4.40m × 3.70m — 사방 1.8m 시원한 대리석 보행로!)
  const hFloor = new THREE.Mesh(new THREE.PlaneGeometry(hallW + 0.12, hallD + 0.12), hallMarbleMat);
  hFloor.rotation.x = -Math.PI / 2;
  hFloor.position.set(hallMidX, 0.002, hallMidZ);
  hFloor.receiveShadow = true;
  z6Group.add(hFloor);

  const hRug = new THREE.Mesh(new THREE.PlaneGeometry(4.40, 3.70), hallRugMat);
  hRug.rotation.x = -Math.PI / 2;
  hRug.position.set(14.55, 0.006, hallMidZ);
  z6Group.add(hRug);

  // ★ 3.12m 높은 그랜드 우물 천장 + 4면 하강 소핏(2.75m) + 연속 간접등 + 8구 매입 스포트라이트! ★
  const hCeil = new THREE.Mesh(new THREE.PlaneGeometry(hallW + 0.16, hallD + 0.16), ceilMat);
  hCeil.rotation.x = Math.PI / 2;
  hCeil.position.set(hallMidX, H_HALL_COFF, hallMidZ);
  z6Group.add(hCeil);
  const soffDrop = H_HALL_COFF - H; // 0.37m
  addBox(hallW, soffDrop, 0.55, ceilMat, hallMidX, H + soffDrop / 2, Z_HALL_N + 0.275, z6Group, false, false);
  addBox(hallW, soffDrop, 0.55, ceilMat, hallMidX, H + soffDrop / 2, Z_HALL_S - 0.275, z6Group, false, false);
  addBox(0.55, soffDrop, hallD, ceilMat, X_HALL_E - 0.275, H + soffDrop / 2, hallMidZ, z6Group, false, false);
  addBox(0.55, soffDrop, hallD, ceilMat, X_E_COR + 0.275, H + soffDrop / 2, hallMidZ, z6Group, false, false);
  // 4면 우물 간접등 띠
  addBox(hallW - 1.15, 0.04, 0.04, coveGlowMat, hallMidX, H + 0.08, Z_HALL_N + 0.56, z6Group, false, false);
  addBox(hallW - 1.15, 0.04, 0.04, coveGlowMat, hallMidX, H + 0.08, Z_HALL_S - 0.56, z6Group, false, false);
  addBox(0.04, 0.04, hallD - 1.15, coveGlowMat, X_HALL_E - 0.56, H + 0.08, hallMidZ, z6Group, false, false);
  addBox(0.04, 0.04, hallD - 1.15, coveGlowMat, X_E_COR + 0.56, H + 0.08, hallMidZ, z6Group, false, false);

  const hallDownMat = new THREE.MeshBasicMaterial({ color: 0xfff5dc });
  [12.0, 13.7, 15.4, 16.9].forEach((hx) => {
    [12.25, 15.75].forEach((hz) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.015, 24), hallDownMat);
      b.position.set(hx, H_HALL_COFF - 0.008, hz);
      z6Group.add(b);
    });
  });

  // 호박색(앰버) 직사각 테이블 램프 빌더 (사진 1000014561~4563!)
  function buildAmberLamp(x, y, z, tall = 0.46) {
    const lg = new THREE.Group();
    lg.position.set(x, y, z);
    z6Group.add(lg);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.036, 0.12, 24), chromeMat);
    stem.position.y = 0.06;
    lg.add(stem);
    addRounded(0.18, tall, 0.18, 0.012, amberLampMat, 0, 0.12 + tall / 2, 0, lg, false, false);
  }

  // ★ 홀 입구 북측 & 남측 대형 2×3 크림 스톤 기둥 (1.46m 폭: X=10.34..11.80 — 홀 개구부 완전 개방, 콘솔 간섭 0%!) ★
  addTiledWall(1.30, H, 0.18, creamStoneMat, 11.08, H / 2, Z_HALL_N + 0.09, 0.78, 0.72);
  addTiledWall(0.14, H, 0.24, zebrawoodMat, 10.41, H / 2, Z_HALL_N + 0.10, 0.9, 0.5);
  addTiledWall(0.14, H, 0.24, zebrawoodMat, 11.75, H / 2, Z_HALL_N + 0.10, 0.9, 0.5);

  addTiledWall(1.30, H, 0.18, creamStoneMat, 11.08, H / 2, Z_HALL_S - 0.09, 0.78, 0.72);
  addTiledWall(0.14, H, 0.24, zebrawoodMat, 10.41, H / 2, Z_HALL_S - 0.10, 0.9, 0.5);
  addTiledWall(0.14, H, 0.24, zebrawoodMat, 11.75, H / 2, Z_HALL_S - 0.10, 0.9, 0.5);

  // ★ 사진 1000014561 오른쪽: 홀 남단 바깥 넓은 전환구간(X_E_WIDE=11.05, Z=17.60..19.00)에 깔끔하게 배치된 제브라우 코너 + 앰버 램프 콘솔 + 하우스 전화기! ★
  addTiledWall(0.72, H, 0.14, zebrawoodMat, 10.70, H / 2, Z_HALL_S + 0.07, 0.85, 0.5);
  addTiledWall(0.08, H, 1.35, zebrawoodMat, X_E_WIDE + 0.02, H / 2, 18.28, 0.85, 0.5);
  addBox(0.025, 0.44, 0.46, steelMat, X_E_WIDE - 0.03, 1.48, 18.55, z6Group, false, false);
  addBox(0.46, 0.82, 1.12, darkWoodMat, X_E_WIDE - 0.26, 0.41, 18.25, z6Group, false, true);
  addBox(0.50, 0.035, 1.16, creamStoneMat, X_E_WIDE - 0.26, 0.835, 18.25, z6Group, false, true);
  buildAmberLamp(X_E_WIDE - 0.26, 0.855, 17.88, 0.42);
  const hallPhone = addBox(0.18, 0.06, 0.22, darkWoodMat, X_E_WIDE - 0.26, 0.88, 18.35);
  registerInteractable(hallPhone, {
    id: "hall_house_phone",
    getPrompt: () => "34층 엘리베이터 홀 하우스 전화기 수화기 들기",
    onInteract: () => ({ sfx: "beep", toast: "☎️ [34층 홀 전화기] 프론트 데스크 연결 시도 중... 뚜— 뚜— (응답이 없습니다)" })
  });
  colliders.push({ minX: X_E_WIDE - 0.52, maxX: X_E_WIDE + 0.05, minZ: Z_HALL_S, maxZ: 18.88 });

  // =========================================================================
  // 4. ★ 4기 엘리베이터 (북측 2기 Z=10.40 / 남측 2기 Z=17.60 — 넓은 1.42m 중앙 제브라우 피어 + 0.26m 블랙 대리석 프레임!) ★
  // =========================================================================
  const elevatorDoors = [];
  let elevCalled = false;

  function buildElevatorBank(wallZ, faceDirZ, bankId) {
    // 뒷벽 제브라우 & 동측 크림 스톤 코너 (X = 16.58 .. 18.34)
    addTiledWall(hallW, H, 0.14, zebrawoodMat, hallMidX, H / 2, wallZ - faceDirZ * 0.09, 0.85, 0.5);
    addTiledWall(1.08, H, 0.18, creamStoneMat, 17.80, H / 2, wallZ, 0.80, 0.72);
    addTiledWall(0.68, H, 0.22, zebrawoodMat, 16.92, H / 2, wallZ, 0.85, 0.5);

    // 2기 엘리베이터 (X = 12.64 & X = 15.74, 각 문폭 1.16m + 좌우 0.26m 블랙 마퀴나 대리석 포탈 -> 중앙 피어 1.42m!)
    [12.64, 15.74].forEach((ex, idx) => {
      const ew = 1.16, eh = 2.26;
      addBox(0.26, eh + 0.22, 0.28, blackMarbleMat, ex - ew / 2 - 0.13, (eh + 0.22) / 2, wallZ + faceDirZ * 0.04);
      addBox(0.26, eh + 0.22, 0.28, blackMarbleMat, ex + ew / 2 + 0.13, (eh + 0.22) / 2, wallZ + faceDirZ * 0.04);
      addBox(ew + 0.52, 0.22, 0.28, blackMarbleMat, ex, eh + 0.11, wallZ + faceDirZ * 0.04);

      if (bankId === "north" && idx === 0) {
        const cabDepth = 1.30;
        const cabZ = wallZ - faceDirZ * (cabDepth / 2 + 0.08);
        const cabWallMat = new THREE.MeshStandardMaterial({ color: 0x4b3626, roughness: 0.42, metalness: 0.15, emissive: 0x261a10, emissiveIntensity: 0.35 });
        addBox(ew, 0.04, cabDepth, hallMarbleMat, ex, 0.02, cabZ, z6Group, false, true);
        addBox(ew, 0.04, cabDepth, ceilMat, ex, eh - 0.02, cabZ, z6Group, false, false);
        addBox(ew, eh, 0.05, cabWallMat, ex, eh / 2, wallZ - faceDirZ * (cabDepth + 0.07), z6Group, false, true);
        addBox(0.05, eh, cabDepth, cabWallMat, ex - ew / 2 + 0.02, eh / 2, cabZ, z6Group, false, true);
        addBox(0.05, eh, cabDepth, cabWallMat, ex + ew / 2 - 0.02, eh / 2, cabZ, z6Group, false, true);
        addBox(0.70, 0.02, 0.65, coveGlowMat, ex, eh - 0.05, cabZ, z6Group, false, false);
        addBox(0.03, 0.38, 0.14, brassMat, ex + ew / 2 - 0.05, 1.15, wallZ - faceDirZ * 0.38, z6Group, false, false);
      }

      const leafW = ew / 2;
      const lGeom = new THREE.PlaneGeometry(leafW, eh);
      const rGeom = new THREE.PlaneGeometry(leafW, eh);
      lGeom.attributes.uv.setXY(1, 0.5, 1); lGeom.attributes.uv.setXY(3, 0.5, 0);
      rGeom.attributes.uv.setXY(0, 0.5, 1); rGeom.attributes.uv.setXY(2, 0.5, 0);
      const lMesh = new THREE.Mesh(lGeom, elevDoorMat);
      const rMesh = new THREE.Mesh(rGeom, elevDoorMat);
      const rotY = faceDirZ > 0 ? 0 : Math.PI;
      lMesh.rotation.y = rotY; rMesh.rotation.y = rotY;
      lMesh.position.set(ex - leafW / 2, eh / 2, wallZ - faceDirZ * 0.04);
      rMesh.position.set(ex + leafW / 2, eh / 2, wallZ - faceDirZ * 0.04);
      z6Group.add(lMesh, rMesh);

      elevatorDoors.push({ id: `${bankId}_${idx}`, lMesh, rMesh, ex, leafW, open: 0, target: 0 });
    });

    // ★ 중앙 1.42m 넓은 제브라우 피어 (X = 14.19 — 사진 1000014562 실측 비례!) ★
    const midPierX = 14.19;
    addTiledWall(1.42, H, 0.22, zebrawoodMat, midPierX, H / 2, wallZ + faceDirZ * 0.03, 0.85, 0.5);
    addBox(0.42, 0.32, 0.12, new THREE.MeshBasicMaterial({ color: 0xffe8b4 }), midPierX, 1.98, wallZ + faceDirZ * 0.16, z6Group, false, false);
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.026, 24), brassMat);
    crest.rotation.x = Math.PI / 2;
    crest.position.set(midPierX, 2.30, wallZ + faceDirZ * 0.14);
    z6Group.add(crest);
    [midPierX - 0.44, midPierX + 0.44].forEach((lx) => {
      [1.86, 2.16].forEach((ly) => {
        const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.024, 20), steelMat);
        lan.rotation.x = Math.PI / 2;
        lan.position.set(lx, ly, wallZ + faceDirZ * 0.14);
        z6Group.add(lan);
      });
    });
    addBox(0.64, 0.008, 0.34, beigeBenchMat, midPierX, 0.005, wallZ + faceDirZ * 0.50, z6Group, false, true);

    const callBtn = addBox(0.13, 0.30, 0.030, brassMat, midPierX, 1.22, wallZ + faceDirZ * 0.15);
    const callLed = new THREE.Mesh(new THREE.CircleGeometry(0.018, 20), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
    callLed.rotation.y = faceDirZ > 0 ? 0 : Math.PI;
    callLed.position.set(midPierX, 1.18, wallZ + faceDirZ * 0.168);
    z6Group.add(callLed);

    registerInteractable(callBtn, {
      id: `elev_call_${bankId}`,
      getPrompt: () => elevCalled ? "34층 엘리베이터 문 닫기" : "34층 엘리베이터 호출 버튼 누르기 (▼ 1F 로비)",
      onInteract: () => {
        elevCalled = !elevCalled;
        if (elevatorDoors[0]) elevatorDoors[0].target = elevCalled ? 0.88 : 0.0;
        return {
          sfx: "chime",
          toast: elevCalled
            ? "🛗 [34층 엘리베이터 도착] 띵— ♪ 북측 1번 엘리베이터 문이 열리며 내부가 보입니다!"
            : "🛗 1번 엘리베이터 문이 닫힙니다."
        };
      }
    });
  }

  buildElevatorBank(Z_HALL_N, +1, "north");
  buildElevatorBank(Z_HALL_S, -1, "south");

  // ★ 동쪽 끝벽 (X = 18.34): 4.80m 대형 실시간 거울 + 3.20m 긴 베이지 벤치 + 조각 협탁 & 앰버 램프 2개! ★
  addTiledWall(0.14, H, hallD + 0.2, corrWallMat, X_HALL_E + 0.07, H / 2, hallMidZ);
  addBox(0.02, 0.10, hallD, darkTrimMat, X_HALL_E - 0.01, 0.05, hallMidZ);
  addBox(0.048, 1.24, 5.02, darkTrimMat, X_HALL_E - 0.02, 1.90, hallMidZ);
  const hMir = createRealMirror(4.80, 1.06, { color: 0xe0e6ec, textureWidth: 256, textureHeight: 256, zone: "zone6", maxDist: 11.5 });
  hMir.rotation.y = -Math.PI / 2;
  hMir.position.set(X_HALL_E - 0.048, 1.90, hallMidZ);
  z6Group.add(hMir);

  // 긴 베이지 쿠션 벤치 (3.20m!)
  addRounded(0.58, 0.12, 3.20, 0.032, beigeBenchMat, 17.94, 0.44, hallMidZ);
  addRounded(0.56, 0.16, 0.16, 0.034, beigeBenchMat, 17.94, 0.56, hallMidZ - 1.54);
  addRounded(0.56, 0.16, 0.16, 0.034, beigeBenchMat, 17.94, 0.56, hallMidZ + 1.54);
  addBox(0.48, 0.38, 3.00, darkWoodMat, 17.94, 0.19, hallMidZ);
  [hallMidZ - 2.02, hallMidZ + 2.02].forEach((lz) => {
    addTiledWall(0.46, 0.60, 0.46, zebrawoodMat, 17.96, 0.30, lz, 1.2, 0.9);
    buildAmberLamp(17.96, 0.60, lz, 0.46);
  });
  colliders.push({ minX: 17.52, maxX: X_HALL_E + 0.2, minZ: Z_HALL_N, maxZ: Z_HALL_S });

  // =========================================================================
  // 5. 경량 가상 조명 등록 (고정 6슬롯 GPU 풀!)
  // =========================================================================
  const zone6Lights = [];
  const lightSpecs = [
    [9.49, 2.45,  -4.5, 0xffcf84, 1.25, 10.5], // 북쪽 복도 (v10 구간)
    [9.49, 2.45,   4.9, 0xffcf84, 1.45, 10.0], // 3416 / 3415 앞
    [9.49, 2.45,   9.0, 0xffcf84, 1.20,  9.5],
    [9.49, 2.45,  14.0, 0xffd592, 1.35, 10.5], // 홀 입구 2×2 스팟
    [14.3, 2.75,  14.0, 0xffe2b0, 1.95, 13.5], // 그랜드 엘리베이터 홀 메인
    [17.3, 1.30,  14.0, 0xffa638, 1.25,  8.5], // 동쪽 앰버 램프 2구 따뜻한 반사
    [9.70, 2.45,  19.0, 0xffcf84, 1.30, 10.0], // 홀 남측 넓은 전환구간
    [9.49, 2.45,  25.0, 0xffcf84, 1.25, 10.5],
    [9.49, 2.45,  32.0, 0xffcf84, 1.25, 10.5],
    [9.49, 2.45,  39.0, 0xffcf84, 1.25, 10.5],
    [9.49, 2.45,  44.5, 0xffcf84, 1.20, 10.0]
  ];
  lightSpecs.forEach(([x, y, z, col, inten, dist]) => {
    const vl = createVirtualPointLight(col, inten, dist, 1.35);
    vl.position.set(x, y, z);
    zone6Lights.push(vl);
  });

  // =========================================================================
  // 6. 외벽 충돌체 (모든 서벽 X >= 8.40 엄수!)
  // =========================================================================
  colliders.push(
    { minX: 8.40, maxX: X_W_COR + 0.04, minZ: Z_CORR_N - 0.3, maxZ: Z_ALC_N + 0.04 },
    { minX: 8.40, maxX: X_W_COR + 0.04, minZ: Z_ALC_S - 0.04, maxZ: Z_CORR_S + 0.3 },
    { minX: X_E_COR - 0.04, maxX: X_E_ALC + 0.4, minZ: Z_CORR_N - 0.3, maxZ: Z_ALC_N + 0.04 },
    { minX: X_E_ALC - 0.04, maxX: X_E_ALC + 0.4, minZ: Z_ALC_N, maxZ: Z_ALC3415_S },
    { minX: X_E_COR - 0.04, maxX: X_E_ALC + 0.4, minZ: Z_ALC3415_S - 0.04, maxZ: Z_HALL_N + 0.22 },
    { minX: X_E_WIDE - 0.04, maxX: X_E_WIDE + 0.4, minZ: Z_HALL_S - 0.10, maxZ: Z_WIDE_S + 0.08 },
    { minX: X_E_COR - 0.04, maxX: X_E_WIDE + 0.4, minZ: Z_WIDE_S - 0.04, maxZ: Z_CORR_S + 0.3 },
    { minX: 8.40, maxX: 10.70, minZ: Z_CORR_N - 0.3, maxZ: Z_CORR_N + 0.14 },
    { minX: 8.40, maxX: 10.70, minZ: Z_CORR_S - 0.14, maxZ: Z_CORR_S + 0.3 },
    { minX: X_E_COR, maxX: X_HALL_E + 0.3, minZ: Z_HALL_N - 0.3, maxZ: Z_HALL_N + 0.24 },
    { minX: X_E_COR, maxX: X_HALL_E + 0.3, minZ: Z_HALL_S - 0.24, maxZ: Z_HALL_S + 0.20 }
  );

  return { z6Group, elevatorDoors, zone6Lights };
}
