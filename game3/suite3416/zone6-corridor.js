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
  const DOOR_H = 2.28;

  // ★ 모든 서측 좌표 X >= 8.40 엄수 (ZONE 3·4·5 동벽 X=8.35..8.39 침범 원천 차단!) ★
  const X_W_ALC  = 8.40;   // 알코브 서벽
  const X_W_COR  = 8.64;   // 일반 복도 서벽
  const X_E_COR  = 10.34;  // 일반 복도 동벽 (폭 1.70m)
  const X_E_WIDE = 10.92;  // 엘리베이터 홀 남측 넓은 전환 교차구간 동벽 (사진 1000014561 오른쪽!)
  const X_E_ALC  = 10.58;  // 알코브 동벽
  const X_HALL_E = 16.36;  // 엘리베이터 홀 동쪽 벤치/거울 끝벽

  // ★ 총 76m 그랜드 34층 호텔 복도 (북쪽 35m: Z=-30.0 / 남쪽 엘베 지나서 29.5m: Z=+46.0!) ★
  const Z_CORR_N = -30.0;
  const Z_ALC_N  = 3.10;
  const Z_ALC_S  = 5.66;
  const Z_ALC3415_S = 6.26;
  const Z_HALL_N = 10.80;
  const Z_HALL_S = 16.50;
  const Z_WIDE_S = 19.60;  // 홀 남측 넓은 전환구간 끝 (사진 1000014561 오른쪽 벽!)
  const Z_CORR_S = 46.0;

  const { darkTrimMat, chromeMat } = shell.sharedMats;

  const makeUnitMat = (srcTex, props) => {
    const t = srcTex.clone();
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 1);
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: t, ...props });
  };

  // 멀리 40m 끝까지도 따뜻한 호텔 복도 분위기가 살도록 은은한 웜 앰비언트(emissive) 부여!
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
  corrCarpTex.repeat.set(2.0, 32.0);
  corrCarpTex.needsUpdate = true;
  const corrCarpetMat = new THREE.MeshStandardMaterial({
    map: corrCarpTex, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.16,
    emissive: 0x241d17, emissiveIntensity: 0.34
  });

  const corrRugMat = new THREE.MeshStandardMaterial({
    map: tex.corridorRugMap, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.16,
    emissive: 0x1f1914, emissiveIntensity: 0.30
  });
  const hallMarbleMat = new THREE.MeshPhysicalMaterial({
    map: tex.hallMarbleMap, roughness: 0.14, metalness: 0.04, clearcoat: 0.88, clearcoatRoughness: 0.09, envMapIntensity: 1.10,
    emissive: 0x2c241b, emissiveIntensity: 0.24
  });
  const hallRugMat = new THREE.MeshStandardMaterial({
    map: tex.hallRugMap, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.16,
    emissive: 0x1c1712, emissiveIntensity: 0.26
  });
  const elevDoorMat = new THREE.MeshStandardMaterial({ map: tex.elevatorDoorMap, roughness: 0.24, metalness: 0.84, envMapIntensity: 1.22 });
  const doorExtMat = new THREE.MeshStandardMaterial({
    map: tex.door3416ExtMap, roughness: 0.38, metalness: 0.10, envMapIntensity: 0.48,
    emissive: 0x140d09, emissiveIntensity: 0.22
  });
  const blackMarbleMat = new THREE.MeshStandardMaterial({ map: tex.blackMarbleMap, roughness: 0.14, metalness: 0.10, envMapIntensity: 0.85 });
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

  // 반복 파츠용 공유 지오메트리 (드로우콜 & 메모리 최소화!)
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
  // 1. 76m 34층 호텔 복도 바닥 · 동양 패턴 러너 러그 13장 · 우물천장 & 연속 간접등
  // =========================================================================
  const corrLen = Z_CORR_S - Z_CORR_N; // 76.0m!
  const corrMidZ = (Z_CORR_S + Z_CORR_N) / 2;

  const cFloor = new THREE.Mesh(new THREE.PlaneGeometry(2.60, corrLen), corrCarpetMat);
  cFloor.rotation.x = -Math.PI / 2;
  cFloor.position.set(9.66, 0.002, corrMidZ);
  cFloor.receiveShadow = true;
  z6Group.add(cFloor);

  // 전 복도 76m 구간에 걸친 동양 물결·꽃 패턴 러너 러그 13장!
  const rugZs = [-25.5, -19.2, -13.0, -6.8, -0.6, 4.90, 8.60, 13.65, 17.85, 22.8, 29.0, 35.2, 41.4];
  rugZs.forEach((rz) => {
    const rug = new THREE.Mesh(sharedRugPlane, corrRugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(rz >= 16.5 && rz <= 19.2 ? 9.66 : 9.49, 0.006, rz);
    z6Group.add(rug);
  });

  // 복도 천장
  const cCeil = new THREE.Mesh(new THREE.PlaneGeometry(2.62, corrLen), ceilMat);
  cCeil.rotation.x = Math.PI / 2;
  cCeil.position.set(9.66, H_COFF, corrMidZ);
  z6Group.add(cCeil);

  // 복도 양측 하강 몰딩 & 밝은 선형 간접등 슬롯 (홀 개구부 Z=10.80..19.60 동쪽은 트임!)
  const addCorridorCoveSegment = (z1, z2, eastOpen = false) => {
    const len = z2 - z1, zc = (z1 + z2) / 2;
    addBox(0.32, H_COFF - H_SOFFIT, len, ceilMat, 8.56, H_SOFFIT + 0.11, zc, z6Group, false, false);
    addBox(0.025, 0.036, len, coveGlowMat, 8.73, H_SOFFIT + 0.08, zc, z6Group, false, false);
    if (!eastOpen) {
      addBox(0.32, H_COFF - H_SOFFIT, len, ceilMat, 10.42, H_SOFFIT + 0.11, zc, z6Group, false, false);
      addBox(0.025, 0.036, len, coveGlowMat, 10.25, H_SOFFIT + 0.08, zc, z6Group, false, false);
    }
  };
  addCorridorCoveSegment(Z_CORR_N, Z_HALL_N, false);
  addCorridorCoveSegment(Z_HALL_N, Z_WIDE_S, true);
  addCorridorCoveSegment(Z_WIDE_S, Z_CORR_S, false);

  // 구역별 가로 천장 보 (우물천장 베이 리듬 — 사진 1000014558·4559·4561!)
  [-26.5, -20.5, -14.5, -8.5, -3.4, -0.8, 3.10, 6.26, 10.80, 16.50, 19.60, 24.4, 30.8, 37.2, 43.2].forEach((bz) => {
    addBox(1.90, H_COFF - H_SOFFIT, 0.24, ceilMat, 9.49, H_SOFFIT + 0.11, bz, z6Group, false, false);
  });

  // 홀 앞 복도 천장: 사진 1000014561 2×2 검정 사각 스포트라이트 4구 + 홀 입구 백라이트 헤더 빔!
  const spotBulbMat = new THREE.MeshBasicMaterial({ color: 0xfff5dc });
  [[9.15, 12.6], [9.85, 12.6], [9.15, 14.7], [9.85, 14.7]].forEach(([sx, sz]) => {
    addBox(0.14, 0.02, 0.14, blackBezelMat, sx, H_COFF - 0.008, sz, z6Group, false, false);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.014, 20), spotBulbMat);
    b.position.set(sx, H_COFF - 0.014, sz);
    z6Group.add(b);
  });
  addBox(0.18, 0.22, Z_HALL_S - Z_HALL_N, ceilMat, X_E_COR, H_SOFFIT + 0.11, (Z_HALL_N + Z_HALL_S) / 2, z6Group, false, false);
  addBox(0.06, 0.03, Z_HALL_S - Z_HALL_N - 0.2, coveGlowMat, X_E_COR + 0.08, H_SOFFIT + 0.02, (Z_HALL_N + Z_HALL_S) / 2, z6Group, false, false);

  // =========================================================================
  // 2. 반복 객실 알코브 생성기 + 76m 양측 복도 벽면 (북쪽 4쌍 + 3416/3415 + 넓은 홀 전환구간 + 남쪽 4쌍!)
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

  // 북쪽 4쌍(3408/07 ~ 3414/13) & 남쪽 4쌍(3418/17 ~ 3424/23) 반복 알코브 구간 헬퍼!
  function buildCorridorWallRun(side, segments) {
    // side: "west" (X_W_COR=8.64, X_W_ALC=8.40) or "east" (X_E_COR=10.34, X_E_ALC=10.58)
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
        // 양쪽 꺾임 벽 + 안쪽 오목 알코브 벽 + 객실문 + 명판/벽부등/초인종!
        addTiledWall(0.24, H, 0.06, corrWallMat, (xAlc + xCor) / 2, H / 2, seg.z1);
        addTiledWall(0.24, H, 0.06, corrWallMat, (xAlc + xCor) / 2, H / 2, seg.z2);
        addTiledWall(0.04, H, len + 0.02, corrWallMat, xAlc + (isW ? 0.01 : 0.04), H / 2, zc);
        addBox(0.02, 0.10, len, darkTrimMat, xAlc + (isW ? 0.035 : -0.01), 0.05, zc);
        buildLockedGuestDoor(seg.room, xAlc + (isW ? 0.02 : -0.02), zc + (isW ? 0.18 : -0.18), dir, isW ? -0.78 : +0.78, seg.interactive);
      }
    });
  }

  // [서벽 전체: Z = -30.0 .. +46.0 (3416호 알코브 제외 구간)]
  buildCorridorWallRun("west", [
    { type: "flat",   z1: Z_CORR_N, z2: -24.8 },
    { type: "alcove", z1: -24.8,    z2: -22.2, room: 3408 },
    { type: "flat",   z1: -22.2,    z2: -17.8 },
    { type: "alcove", z1: -17.8,    z2: -15.2, room: 3410 },
    { type: "flat",   z1: -15.2,    z2: -10.8 },
    { type: "alcove", z1: -10.8,    z2: -8.2,  room: 3412 },
    { type: "flat",   z1: -8.2,     z2: -3.4 },
    { type: "alcove", z1: -3.4,     z2: -0.8,  room: 3414 },
    { type: "flat",   z1: -0.8,     z2: Z_ALC_N },
    // (3416 알코브 Z_ALC_N=3.10 .. Z_ALC_S=5.66 별도 정밀 배치)
    { type: "flat",   z1: Z_ALC_S,  z2: 21.4 },
    { type: "alcove", z1: 21.4,     z2: 24.0,  room: 3418, interactive: true },
    { type: "flat",   z1: 24.0,     z2: 28.4 },
    { type: "alcove", z1: 28.4,     z2: 31.0,  room: 3420 },
    { type: "flat",   z1: 31.0,     z2: 35.4 },
    { type: "alcove", z1: 35.4,     z2: 38.0,  room: 3422 },
    { type: "flat",   z1: 38.0,     z2: 41.8 },
    { type: "alcove", z1: 41.8,     z2: 44.4,  room: 3424 },
    { type: "flat",   z1: 44.4,     z2: Z_CORR_S }
  ]);

  // ★ 3416호 알코브 (Z = 3.10..5.66 — 문 남쪽 바로 옆 꺾임 + 북쪽 넓은 명판 벽, X >= 8.40 엄수!) ★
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

  // [동벽 전체: Z = -30.0 .. +46.0 (홀 개구부 Z=10.80..16.50 제외 + 남측 넓은 전환구간 Z=16.50..19.60 포함!)]
  buildCorridorWallRun("east", [
    { type: "flat",   z1: Z_CORR_N,    z2: -24.8 },
    { type: "alcove", z1: -24.8,       z2: -22.2, room: 3407 },
    { type: "flat",   z1: -22.2,       z2: -17.8 },
    { type: "alcove", z1: -17.8,       z2: -15.2, room: 3409 },
    { type: "flat",   z1: -15.2,       z2: -10.8 },
    { type: "alcove", z1: -10.8,       z2: -8.2,  room: 3411 },
    { type: "flat",   z1: -8.2,        z2: -3.4 },
    { type: "alcove", z1: -3.4,        z2: -0.8,  room: 3413 },
    { type: "flat",   z1: -0.8,        z2: Z_ALC_N },
    { type: "alcove", z1: Z_ALC_N,     z2: Z_ALC3415_S, room: 3415, interactive: true },
    { type: "flat",   z1: Z_ALC3415_S, z2: Z_HALL_N },
    // (엘리베이터 홀 개구부 Z_HALL_N=10.80 .. Z_HALL_S=16.50 개방!)
    // ★ 사진 1000014561 오른쪽: 홀 남단 바로 뒤 넓은 전환구간 (X_E_WIDE = 10.92, Z = 16.50..19.60)! ★
    { type: "flat",   z1: Z_HALL_S,    z2: Z_WIDE_S, xOverride: X_E_WIDE },
    // ★ 넓은 전환구간 이후 길게 뻗는 남쪽 호텔 복도 (Z = 19.60 .. +46.0, 26.4m!) ★
    { type: "flat",   z1: Z_WIDE_S,    z2: 21.4 },
    { type: "alcove", z1: 21.4,        z2: 24.0,  room: 3417, interactive: true },
    { type: "flat",   z1: 24.0,        z2: 28.4 },
    { type: "alcove", z1: 28.4,        z2: 31.0,  room: 3419 },
    { type: "flat",   z1: 31.0,        z2: 35.4 },
    { type: "alcove", z1: 35.4,        z2: 38.0,  room: 3421 },
    { type: "flat",   z1: 38.0,        z2: 41.8 },
    { type: "alcove", z1: 41.8,        z2: 44.4,  room: 3423 },
    { type: "flat",   z1: 44.4,        z2: Z_CORR_S }
  ]);
  // 넓은 전환구간(X=10.92) ↔ 남쪽 일반 복도(X=10.34) 꺾임 벽 + 사진 1000014561 오른쪽 벽 점검 패널!
  addTiledWall(X_E_WIDE - X_E_COR + 0.08, H, 0.08, corrWallMat, (X_E_COR + X_E_WIDE) / 2, H / 2, Z_WIDE_S);
  addBox(0.03, 0.65, 0.85, new THREE.MeshStandardMaterial({ color: 0xcfc4b0, roughness: 0.6 }), X_E_WIDE - 0.015, 1.55, 18.2, z6Group, false, false);

  // 북/남 76m 양끝 비상구 마감벽 + 빛나는 청록 비상 유도등 (사진 1000014558·4559·4561 원경!)
  addTiledWall(1.90, H, 0.12, corrWallMat, 9.49, H / 2, Z_CORR_N - 0.06);
  addTiledWall(1.90, H, 0.12, corrWallMat, 9.49, H / 2, Z_CORR_S + 0.06);
  addBox(0.36, 0.15, 0.04, cyanExitMat, 9.49, 2.38, Z_CORR_N + 0.04, z6Group, false, false);
  addBox(0.36, 0.15, 0.04, cyanExitMat, 9.49, 2.38, Z_CORR_S - 0.04, z6Group, false, false);
  addBox(0.96, 2.18, 0.05, darkWoodMat, 9.49, 1.09, Z_CORR_N + 0.03);
  addBox(0.96, 2.18, 0.05, darkWoodMat, 9.49, 1.09, Z_CORR_S - 0.03);

  // 복도 전역 비상 유도등 & 소화전 (원경에서도 깊이감을 주는 청록/빨강 포인트!)
  [-13.5, 1.40, 26.2, 39.6].forEach((ez) => {
    addBox(0.022, 0.22, 0.14, cyanExitMat, X_E_COR - 0.012, 0.36, ez, z6Group, false, false);
  });
  [-12.0, 10.55, 25.2, 39.2].forEach((cz) => {
    addBox(0.04, 0.16, 0.28, cyanExitMat, X_E_COR - 0.02, 2.36, cz, z6Group, false, false);
  });
  // 남측 동벽 (Z = 8.95) 빨간 발신기 & 매립 소화전 함 (사진 1000014559·4560!)
  const fireAlarm = addBox(0.04, 0.14, 0.11, redFireMat, X_E_COR - 0.02, 1.72, 8.95);
  addBox(0.02, 0.12, 0.09, blackBezelMat, X_E_COR - 0.01, 0.78, 8.95, z6Group, false, false);
  addBox(0.035, 0.56, 0.34, steelMat, X_E_COR - 0.015, 0.36, 8.95, z6Group, false, false);
  addBox(0.042, 0.44, 0.24, darkWoodMat, X_E_COR - 0.018, 0.36, 8.95, z6Group, false, false);
  registerInteractable(fireAlarm, {
    id: "corridor_fire_alarm",
    getPrompt: () => "34층 복도 화재경보기 & 소화전 함 확인",
    onInteract: () => ({ sfx: "beep", toast: "🧯 [34층 소화전 & 발신기] 정상 대기 중 (유리 덮개가 닫혀 있습니다)." })
  });

  // =========================================================================
  // 3. 그랜드 대리석 엘리베이터 홀 (X: 10.34..16.36, Z: 10.80..16.50 — 사진 1000014561~4563!)
  // =========================================================================
  const hallW = X_HALL_E - X_E_COR;
  const hallD = Z_HALL_S - Z_HALL_N;
  const hallMidX = (X_HALL_E + X_E_COR) / 2;
  const hallMidZ = (Z_HALL_S + Z_HALL_N) / 2;

  const hFloor = new THREE.Mesh(new THREE.PlaneGeometry(hallW + 0.08, hallD + 0.08), hallMarbleMat);
  hFloor.rotation.x = -Math.PI / 2;
  hFloor.position.set(hallMidX, 0.002, hallMidZ);
  hFloor.receiveShadow = true;
  z6Group.add(hFloor);

  const hRug = new THREE.Mesh(new THREE.PlaneGeometry(3.35, 2.85), hallRugMat);
  hRug.rotation.x = -Math.PI / 2;
  hRug.position.set(13.55, 0.006, hallMidZ);
  z6Group.add(hRug);

  const hCeil = new THREE.Mesh(new THREE.PlaneGeometry(hallW + 0.1, hallD + 0.1), ceilMat);
  hCeil.rotation.x = Math.PI / 2;
  hCeil.position.set(hallMidX, H_COFF, hallMidZ);
  z6Group.add(hCeil);
  addBox(hallW, H_COFF - H_SOFFIT, 0.36, ceilMat, hallMidX, H_SOFFIT + 0.11, Z_HALL_N + 0.18, z6Group, false, false);
  addBox(hallW, H_COFF - H_SOFFIT, 0.36, ceilMat, hallMidX, H_SOFFIT + 0.11, Z_HALL_S - 0.18, z6Group, false, false);
  addBox(0.36, H_COFF - H_SOFFIT, hallD, ceilMat, X_HALL_E - 0.18, H_SOFFIT + 0.11, hallMidZ, z6Group, false, false);
  addBox(hallW - 0.5, 0.035, 0.03, coveGlowMat, hallMidX, H_SOFFIT + 0.06, Z_HALL_N + 0.37, z6Group, false, false);
  addBox(hallW - 0.5, 0.035, 0.03, coveGlowMat, hallMidX, H_SOFFIT + 0.06, Z_HALL_S - 0.37, z6Group, false, false);

  const hallDownMat = new THREE.MeshBasicMaterial({ color: 0xfff5dc });
  [12.1, 13.7, 15.1].forEach((hx) => {
    [12.45, 14.85].forEach((hz) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.014, 24), hallDownMat);
      b.position.set(hx, H_COFF - 0.008, hz);
      z6Group.add(b);
    });
  });

  function buildAmberLamp(x, y, z) {
    const lg = new THREE.Group();
    lg.position.set(x, y, z);
    z6Group.add(lg);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.034, 0.11, 24), chromeMat);
    stem.position.y = 0.055;
    lg.add(stem);
    addRounded(0.16, 0.38, 0.16, 0.010, amberLampMat, 0, 0.30, 0, lg, false, false);
  }

  // 북측 입구 크림 스톤 2×3 기둥 + 북측 콘솔
  addTiledWall(1.06, H, 0.18, creamStoneMat, 10.90, H / 2, Z_HALL_N + 0.09, 0.9, 0.72);
  addTiledWall(0.12, H, 0.24, zebrawoodMat, 10.40, H / 2, Z_HALL_N + 0.10, 0.9, 0.5);
  addTiledWall(0.10, H, 0.24, zebrawoodMat, 11.45, H / 2, Z_HALL_N + 0.10, 0.9, 0.5);
  addBox(0.92, 0.80, 0.42, darkWoodMat, 10.88, 0.40, Z_HALL_N + 0.38, z6Group, false, true);
  addBox(0.96, 0.035, 0.46, creamStoneMat, 10.88, 0.815, Z_HALL_N + 0.38, z6Group, false, true);
  colliders.push({ minX: 10.36, maxX: 11.38, minZ: Z_HALL_N, maxZ: Z_HALL_N + 0.64 });

  // 남측 입구 크림 스톤 기둥 + 제브라우 코너 + 남측 콘솔 + 앰버 램프 + 하우스 전화기 (사진 1000014561!)
  addTiledWall(1.06, H, 0.18, creamStoneMat, 10.90, H / 2, Z_HALL_S - 0.09, 0.9, 0.72);
  addTiledWall(0.12, H, 0.24, zebrawoodMat, 10.40, H / 2, Z_HALL_S - 0.10, 0.9, 0.5);
  addTiledWall(0.10, H, 0.24, zebrawoodMat, 11.45, H / 2, Z_HALL_S - 0.10, 0.9, 0.5);
  addTiledWall(0.60, H, 0.12, zebrawoodMat, 10.64, H / 2, Z_HALL_S + 0.06, 0.85, 0.5);
  addBox(0.42, 0.82, 1.06, darkWoodMat, 10.64, 0.41, 17.16, z6Group, false, true);
  addBox(0.46, 0.035, 1.10, creamStoneMat, 10.64, 0.835, 17.16, z6Group, false, true);
  buildAmberLamp(10.64, 0.855, 16.82);
  const hallPhone = addBox(0.18, 0.06, 0.22, darkWoodMat, 10.64, 0.88, 17.24);
  registerInteractable(hallPhone, {
    id: "hall_house_phone",
    getPrompt: () => "34층 엘리베이터 홀 하우스 전화기 수화기 들기",
    onInteract: () => ({ sfx: "beep", toast: "☎️ [34층 홀 전화기] 프론트 데스크 연결 시도 중... 뚜— 뚜— (응답이 없습니다)" })
  });
  colliders.push({ minX: 10.40, maxX: 10.92, minZ: 16.58, maxZ: 17.74 });

  // 4기 엘리베이터 (북측 2기 Z=10.80 / 남측 2기 Z=16.50 — 포켓 마스킹 도어 + 내부 캐빈!)
  const elevatorDoors = [];
  let elevCalled = false;

  function buildElevatorBank(wallZ, faceDirZ, bankId) {
    addTiledWall(hallW, H, 0.14, zebrawoodMat, hallMidX, H / 2, wallZ - faceDirZ * 0.09, 0.85, 0.5);
    addTiledWall(0.95, H, 0.16, creamStoneMat, 15.86, H / 2, wallZ, 0.9, 0.7);
    addTiledWall(0.55, H, 0.18, zebrawoodMat, 15.12, H / 2, wallZ, 0.85, 0.5);

    [12.20, 14.30].forEach((ex, idx) => {
      const ew = 1.14, eh = 2.18;
      addBox(0.18, eh + 0.18, 0.22, blackMarbleMat, ex - ew / 2 - 0.09, (eh + 0.18) / 2, wallZ + faceDirZ * 0.02);
      addBox(0.18, eh + 0.18, 0.22, blackMarbleMat, ex + ew / 2 + 0.09, (eh + 0.18) / 2, wallZ + faceDirZ * 0.02);
      addBox(ew + 0.36, 0.18, 0.22, blackMarbleMat, ex, eh + 0.09, wallZ + faceDirZ * 0.02);

      // 엘리베이터 내부 캐빈 (1번 열릴 때 보이는 실제 내부!)
      if (bankId === "north" && idx === 0) {
        const cabDepth = 1.10;
        const cabZ = wallZ - faceDirZ * (cabDepth / 2 + 0.06);
        const cabWallMat = new THREE.MeshStandardMaterial({ color: 0x4b3626, roughness: 0.42, metalness: 0.15, emissive: 0x261a10, emissiveIntensity: 0.35 });
        addBox(ew, 0.04, cabDepth, hallMarbleMat, ex, 0.02, cabZ, z6Group, false, true);
        addBox(ew, 0.04, cabDepth, ceilMat, ex, eh - 0.02, cabZ, z6Group, false, false);
        addBox(ew, eh, 0.05, cabWallMat, ex, eh / 2, wallZ - faceDirZ * (cabDepth + 0.05), z6Group, false, true);
        addBox(0.05, eh, cabDepth, cabWallMat, ex - ew / 2 + 0.02, eh / 2, cabZ, z6Group, false, true);
        addBox(0.05, eh, cabDepth, cabWallMat, ex + ew / 2 - 0.02, eh / 2, cabZ, z6Group, false, true);
        addBox(0.65, 0.02, 0.55, coveGlowMat, ex, eh - 0.05, cabZ, z6Group, false, false);
        addBox(0.03, 0.38, 0.14, brassMat, ex + ew / 2 - 0.05, 1.15, wallZ - faceDirZ * 0.35, z6Group, false, false);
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
      lMesh.position.set(ex - leafW / 2, eh / 2, wallZ - faceDirZ * 0.02);
      rMesh.position.set(ex + leafW / 2, eh / 2, wallZ - faceDirZ * 0.02);
      z6Group.add(lMesh, rMesh);

      elevatorDoors.push({ id: `${bankId}_${idx}`, lMesh, rMesh, ex, leafW, open: 0, target: 0 });
    });

    addTiledWall(0.66, H, 0.18, zebrawoodMat, 13.25, H / 2, wallZ + faceDirZ * 0.02, 0.9, 0.5);
    addBox(0.30, 0.24, 0.10, new THREE.MeshBasicMaterial({ color: 0xffe8b4 }), 13.25, 1.92, wallZ + faceDirZ * 0.13, z6Group, false, false);
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.026, 24), brassMat);
    crest.rotation.x = Math.PI / 2;
    crest.position.set(13.25, 2.22, wallZ + faceDirZ * 0.11);
    z6Group.add(crest);
    [12.97, 13.53].forEach((lx) => {
      [1.82, 2.08].forEach((ly) => {
        const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.040, 0.024, 20), steelMat);
        lan.rotation.x = Math.PI / 2;
        lan.position.set(lx, ly, wallZ + faceDirZ * 0.11);
        z6Group.add(lan);
      });
    });
    addBox(0.46, 0.008, 0.26, beigeBenchMat, 13.25, 0.005, wallZ + faceDirZ * 0.42, z6Group, false, true);

    const callBtn = addBox(0.11, 0.26, 0.028, brassMat, 13.25, 1.18, wallZ + faceDirZ * 0.12);
    const callLed = new THREE.Mesh(new THREE.CircleGeometry(0.016, 20), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
    callLed.rotation.y = faceDirZ > 0 ? 0 : Math.PI;
    callLed.position.set(13.25, 1.14, wallZ + faceDirZ * 0.138);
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

  // 동쪽 끝벽: 실시간 반사 거울(256px) + 긴 베이지 벤치 + 조각 협탁 & 앰버 램프 2개
  addTiledWall(0.14, H, hallD + 0.2, corrWallMat, X_HALL_E + 0.07, H / 2, hallMidZ);
  addBox(0.02, 0.10, hallD, darkTrimMat, X_HALL_E - 0.01, 0.05, hallMidZ);
  addBox(0.045, 1.08, 3.80, darkTrimMat, X_HALL_E - 0.02, 1.84, hallMidZ);
  const hMir = createRealMirror(3.62, 0.92, { color: 0xe0e6ec, textureWidth: 256, textureHeight: 256, zone: "zone6", maxDist: 9.5 });
  hMir.rotation.y = -Math.PI / 2;
  hMir.position.set(X_HALL_E - 0.046, 1.84, hallMidZ);
  z6Group.add(hMir);

  addRounded(0.50, 0.11, 2.34, 0.032, beigeBenchMat, 16.02, 0.44, hallMidZ);
  addRounded(0.48, 0.16, 0.14, 0.034, beigeBenchMat, 16.02, 0.56, hallMidZ - 1.13);
  addRounded(0.48, 0.16, 0.14, 0.034, beigeBenchMat, 16.02, 0.56, hallMidZ + 1.13);
  addBox(0.42, 0.38, 2.16, darkWoodMat, 16.02, 0.19, hallMidZ);
  [hallMidZ - 1.50, hallMidZ + 1.50].forEach((lz) => {
    addTiledWall(0.38, 0.56, 0.38, zebrawoodMat, 16.04, 0.28, lz, 1.2, 0.9);
    buildAmberLamp(16.04, 0.56, lz);
  });
  colliders.push({ minX: 15.66, maxX: X_HALL_E + 0.2, minZ: Z_HALL_N, maxZ: Z_HALL_S });

  // =========================================================================
  // 4. ★ 76m 전 구간 경량 가상 조명 등록 (고정 6슬롯 GPU 풀로 렉 0% & 끝까지 따뜻하게 점등!) ★
  // =========================================================================
  const zone6Lights = [];
  const lightSpecs = [
    [9.49, 2.45, -24.0, 0xffcf84, 1.25, 10.5],
    [9.49, 2.45, -16.5, 0xffcf84, 1.25, 10.5],
    [9.49, 2.45,  -9.0, 0xffcf84, 1.25, 10.5],
    [9.49, 2.45,  -2.0, 0xffcf84, 1.25, 10.5],
    [9.49, 2.45,   4.9, 0xffcf84, 1.45, 10.0], // 3416 / 3415 앞
    [9.49, 2.45,   9.4, 0xffcf84, 1.20,  9.5],
    [9.49, 2.45,  14.0, 0xffd592, 1.35, 10.0], // 홀 입구 2×2 스팟
    [13.4, 2.48,  13.65, 0xffe2b0, 1.85, 12.0], // 엘리베이터 홀 메인
    [15.6, 1.25,  13.65, 0xffa638, 1.10,  7.0], // 동쪽 앰버 램프
    [9.65, 2.45,  18.2, 0xffcf84, 1.30, 10.0], // 홀 남측 넓은 전환구간
    [9.49, 2.45,  24.0, 0xffcf84, 1.25, 10.5],
    [9.49, 2.45,  31.0, 0xffcf84, 1.25, 10.5],
    [9.49, 2.45,  38.0, 0xffcf84, 1.25, 10.5],
    [9.49, 2.45,  44.0, 0xffcf84, 1.20, 10.0]
  ];
  lightSpecs.forEach(([x, y, z, col, inten, dist]) => {
    const vl = createVirtualPointLight(col, inten, dist, 1.35);
    vl.position.set(x, y, z);
    zone6Lights.push(vl);
  });

  // =========================================================================
  // 5. 76m 복도 & 홀 외벽 충돌체 (모든 서벽 X >= 8.40 엄수!)
  // =========================================================================
  colliders.push(
    { minX: 8.40, maxX: X_W_COR + 0.04, minZ: Z_CORR_N - 0.3, maxZ: Z_ALC_N + 0.04 },
    { minX: 8.40, maxX: X_W_COR + 0.04, minZ: Z_ALC_S - 0.04, maxZ: Z_CORR_S + 0.3 },
    { minX: X_E_COR - 0.04, maxX: X_E_ALC + 0.4, minZ: Z_CORR_N - 0.3, maxZ: Z_ALC_N + 0.04 },
    { minX: X_E_ALC - 0.04, maxX: X_E_ALC + 0.4, minZ: Z_ALC_N, maxZ: Z_ALC3415_S },
    { minX: X_E_COR - 0.04, maxX: X_E_ALC + 0.4, minZ: Z_ALC3415_S - 0.04, maxZ: Z_HALL_N + 0.20 },
    { minX: X_E_WIDE - 0.04, maxX: X_E_WIDE + 0.4, minZ: Z_HALL_S - 0.10, maxZ: Z_WIDE_S + 0.08 },
    { minX: X_E_COR - 0.04, maxX: X_E_WIDE + 0.4, minZ: Z_WIDE_S - 0.04, maxZ: Z_CORR_S + 0.3 },
    { minX: 8.40, maxX: 10.70, minZ: Z_CORR_N - 0.3, maxZ: Z_CORR_N + 0.14 },
    { minX: 8.40, maxX: 10.70, minZ: Z_CORR_S - 0.14, maxZ: Z_CORR_S + 0.3 },
    { minX: X_E_COR, maxX: X_HALL_E + 0.3, minZ: Z_HALL_N - 0.3, maxZ: Z_HALL_N + 0.20 },
    { minX: X_E_COR, maxX: X_HALL_E + 0.3, minZ: Z_HALL_S - 0.20, maxZ: Z_HALL_S + 0.20 }
  );

  return { z6Group, elevatorDoors, zone6Lights };
}
