import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { createSmoothRoundedBox } from "./furniture-core.js";
import { createRealMirror } from "./mirror-reflector.js";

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

// ★ v9 미터 단위 정확 UV 박스 생성기 (벽 길이가 0.3m든 14m든 벽지/목재 무늬가 절대 늘어나지 않음!) ★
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

  // ★ 모든 서측 좌표 X >= 8.39 엄수 (ZONE 3·4·5 동벽 X=8.35..8.39 침범 원천 차단!) ★
  const X_W_ALC = 8.40;    // 3416 출입구 알코브 서벽 내면 (벽두께 0.02 -> 8.39..8.41)
  const X_W_COR = 8.64;    // 일반 복도 서벽 내면
  const X_E_COR = 10.34;   // 일반 복도 동벽 내면 (복도 폭 1.70m — 사진 실측 비율!)
  const X_E_ALC = 10.58;   // 3415 출입구 알코브 동벽 내면
  const X_HALL_E = 16.36;  // 그랜드 대리석 엘리베이터 홀 동쪽 거울/벤치 끝벽

  const Z_CORR_N = -8.60;  // 북쪽 복도 끝 (추가 객실 알코브 3414/3413 포함!)
  const Z_ALC_N  = 3.10;   // 3416/3415 알코브 북단 (넓은 명판 벽 — 사진 1000014557!)
  const Z_ALC_S  = 5.66;   // 3416 알코브 남단 (문 바로 옆에서 꺾임 — 사진 1000014557!)
  const Z_ALC3415_S = 6.26;// 3415 알코브 남단 (3415 명판이 남쪽에 위치 — 사진 1000014558!)
  const Z_HALL_N = 10.80;  // 엘리베이터 홀 북벽 (북측 엘리베이터 2기!)
  const Z_HALL_S = 16.50;  // 엘리베이터 홀 남벽 (남측 엘리베이터 2기!)
  const Z_CORR_S = 21.40;  // 남쪽 복도 끝 (추가 객실 알코브 3418/3417 포함!)

  const { darkTrimMat, chromeMat } = shell.sharedMats;

  // 미터 타일링용 1x1 repeat 벽지/제브라우/스톤 재질
  const makeUnitMat = (srcTex, props) => {
    const t = srcTex.clone();
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 1);
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: t, ...props });
  };

  const corrWallMat = makeUnitMat(tex.corridorWallMap, { roughness: 0.85, metalness: 0.0, envMapIntensity: 0.26 });
  const zebrawoodMat = makeUnitMat(tex.zebrawoodHallMap, { roughness: 0.34, metalness: 0.08, envMapIntensity: 0.62 });
  const creamStoneMat = makeUnitMat(tex.hallMarbleMap, { color: 0xf4eee2, roughness: 0.28, metalness: 0.04, envMapIntensity: 0.58 });

  const corrCarpTex = tex.corridorCarpetMap.clone();
  corrCarpTex.wrapS = corrCarpTex.wrapT = THREE.RepeatWrapping;
  corrCarpTex.repeat.set(1.8, 12.5);
  corrCarpTex.needsUpdate = true;
  const corrCarpetMat = new THREE.MeshStandardMaterial({ map: corrCarpTex, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.16 });

  const corrRugMat = new THREE.MeshStandardMaterial({ map: tex.corridorRugMap, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.16 });
  const hallMarbleMat = new THREE.MeshPhysicalMaterial({
    map: tex.hallMarbleMap, roughness: 0.12, metalness: 0.04, clearcoat: 0.92, clearcoatRoughness: 0.08, envMapIntensity: 1.15
  });
  const hallRugMat = new THREE.MeshStandardMaterial({ map: tex.hallRugMap, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.16 });
  const elevDoorMat = new THREE.MeshStandardMaterial({ map: tex.elevatorDoorMap, roughness: 0.24, metalness: 0.84, envMapIntensity: 1.25 });
  const doorExtMat = new THREE.MeshStandardMaterial({ map: tex.door3416ExtMap, roughness: 0.38, metalness: 0.10, envMapIntensity: 0.48 });
  const blackMarbleMat = new THREE.MeshStandardMaterial({ map: tex.blackMarbleMap, roughness: 0.14, metalness: 0.10, envMapIntensity: 0.85 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x1e1410, roughness: 0.38, metalness: 0.08 });
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0xf2ece2, roughness: 0.88, envMapIntensity: 0.2 });
  const coveGlowMat = new THREE.MeshStandardMaterial({ color: 0xfff5dc, emissive: 0xffd288, emissiveIntensity: 1.85 });
  const burgundyShadeMat = new THREE.MeshStandardMaterial({
    color: 0x521d38, emissive: 0xb84664, emissiveIntensity: 0.78, roughness: 0.65, side: THREE.DoubleSide
  });
  const amberLampMat = new THREE.MeshStandardMaterial({
    color: 0xffd268, emissive: 0xff9414, emissiveIntensity: 2.35, roughness: 0.32
  });
  const cyanExitMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9, emissive: 0x06b6d4, emissiveIntensity: 2.1, roughness: 0.2
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af6a, roughness: 0.24, metalness: 0.88, envMapIntensity: 1.15 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xaab2bc, roughness: 0.28, metalness: 0.82, envMapIntensity: 1.05 });
  const beigeBenchMat = new THREE.MeshStandardMaterial({ color: 0xd9ceba, roughness: 0.80, envMapIntensity: 0.22 });
  const redFireMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.12 });
  const blackBezelMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.35, metalness: 0.4 });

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

  function addRounded(w, h, d, r, mat, x, y, z, parent = z6Group, cast = true, recv = true) {
    const m = new THREE.Mesh(createSmoothRoundedBox(w, h, d, r, 6, 8), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    parent.add(m);
    return m;
  }

  // =========================================================================
  // 1. 34층 호텔 복도 바닥 · 러너 러그 · 구역별 우물천장 & 선형 간접등
  // =========================================================================
  const corrLen = Z_CORR_S - Z_CORR_N; // 30.0m
  const corrMidZ = (Z_CORR_S + Z_CORR_N) / 2;

  const cFloor = new THREE.Mesh(new THREE.PlaneGeometry(2.22, corrLen), corrCarpetMat);
  cFloor.rotation.x = -Math.PI / 2;
  cFloor.position.set(9.49, 0.002, corrMidZ);
  cFloor.receiveShadow = true;
  z6Group.add(cFloor);

  // 동양 물결·꽃 패턴 러너 러그 6장 (사진 1000014558·4559·4561 배치 그대로!)
  [-5.2, -0.6, 4.90, 8.60, 13.65, 18.6].forEach((rz) => {
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 2.25), corrRugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(9.49, 0.006, rz);
    rug.receiveShadow = true;
    z6Group.add(rug);
  });

  // 복도 최상단 천장
  const cCeil = new THREE.Mesh(new THREE.PlaneGeometry(2.24, corrLen), ceilMat);
  cCeil.rotation.x = Math.PI / 2;
  cCeil.position.set(9.49, H_COFF, corrMidZ);
  z6Group.add(cCeil);

  // 복도 양측 하강 몰딩(드롭 소핏) + 밝은 선형 간접등 슬롯 — ★엘리베이터 홀 개구부(Z=10.80..16.50) 동쪽은 말끔히 비움!★
  const addCorridorCoveSegment = (z1, z2, eastOpen = false) => {
    const len = z2 - z1, zc = (z1 + z2) / 2;
    // 서측 드롭 소핏 & 간접등
    addBox(0.32, H_COFF - H_SOFFIT, len, ceilMat, 8.56, H_SOFFIT + (H_COFF - H_SOFFIT) / 2, zc, z6Group, false, false);
    addBox(0.025, 0.036, len, coveGlowMat, 8.73, H_SOFFIT + 0.08, zc, z6Group, false, false);
    if (!eastOpen) {
      // 동측 드롭 소핏 & 간접등
      addBox(0.32, H_COFF - H_SOFFIT, len, ceilMat, 10.42, H_SOFFIT + (H_COFF - H_SOFFIT) / 2, zc, z6Group, false, false);
      addBox(0.025, 0.036, len, coveGlowMat, 10.25, H_SOFFIT + 0.08, zc, z6Group, false, false);
    }
  };
  addCorridorCoveSegment(Z_CORR_N, Z_HALL_N, false);
  addCorridorCoveSegment(Z_HALL_N, Z_HALL_S, true);  // 홀 개구부 동측 소핏 없음!
  addCorridorCoveSegment(Z_HALL_S, Z_CORR_S, false);

  // 구역별 가로 천장 보(우물천장 베이 구획 — 사진 1000014558·4559!)
  [-3.8, -0.8, 3.10, 6.26, 10.80, 16.50, 17.8].forEach((bz) => {
    addBox(1.80, H_COFF - H_SOFFIT, 0.24, ceilMat, 9.49, H_SOFFIT + (H_COFF - H_SOFFIT) / 2, bz, z6Group, false, false);
  });

  // ★ 홀 앞 복도 천장: 사진 1000014561 그대로 2×2 검정 사각 매입 스포트라이트 4구 + 홀 입구 백라이트 실버 헤더 빔! ★
  const spotBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffdf9e, emissiveIntensity: 2.2 });
  [[9.15, 12.6], [9.85, 12.6], [9.15, 14.7], [9.85, 14.7]].forEach(([sx, sz]) => {
    addBox(0.14, 0.02, 0.14, blackBezelMat, sx, H_COFF - 0.008, sz, z6Group, false, false);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.014, 28), spotBulbMat);
    b.position.set(sx, H_COFF - 0.014, sz);
    z6Group.add(b);
  });
  // 홀 개구부 상단 백라이트 브러시드 메탈 헤더 빔 (Z: 10.80..16.50, X = 10.34)
  addBox(0.18, 0.22, Z_HALL_S - Z_HALL_N, ceilMat, X_E_COR, H_SOFFIT + 0.11, (Z_HALL_N + Z_HALL_S) / 2, z6Group, false, false);
  addBox(0.06, 0.03, Z_HALL_S - Z_HALL_N - 0.2, coveGlowMat, X_E_COR + 0.08, H_SOFFIT + 0.02, (Z_HALL_N + Z_HALL_S) / 2, z6Group, false, false);

  // =========================================================================
  // 2. 복도 서벽 & 동벽 — 미터 단위 타일링 + 반복 객실 알코브 (3414/3413 · 3416/3415 · 3418/3417)
  //    ★ STRICT: 서쪽 최외곽 >= 8.39 (ZONE 3·4·5 침범 0%!) ★
  // =========================================================================
  // [서벽]
  // 1) 북쪽 구간 (Z_CORR_N .. Z_ALC_N) — 3414 알코브(Z = -3.4..-1.0) 포함
  addTiledWall(0.08, H, -3.4 - Z_CORR_N, corrWallMat, X_W_COR - 0.04, H / 2, (Z_CORR_N - 3.4) / 2);
  addBox(0.02, 0.10, -3.4 - Z_CORR_N, darkTrimMat, X_W_COR + 0.01, 0.05, (Z_CORR_N - 3.4) / 2);
  // 3414 알코브 (X_W_ALC = 8.40, Z = -3.4..-1.0)
  addTiledWall(0.24, H, 0.06, corrWallMat, (X_W_ALC + X_W_COR) / 2, H / 2, -3.40);
  addTiledWall(0.24, H, 0.06, corrWallMat, (X_W_ALC + X_W_COR) / 2, H / 2, -1.00);
  addTiledWall(0.04, H, 2.42, corrWallMat, X_W_ALC + 0.01, H / 2, -2.20);
  addBox(0.02, 0.10, 2.40, darkTrimMat, X_W_ALC + 0.035, 0.05, -2.20);
  // 3414 ~ 3416 사이 돌출 벽 (Z = -1.0 .. +3.10)
  addTiledWall(0.08, H, Z_ALC_N - (-1.0), corrWallMat, X_W_COR - 0.04, H / 2, (-1.0 + Z_ALC_N) / 2);
  addBox(0.02, 0.10, Z_ALC_N - (-1.0), darkTrimMat, X_W_COR + 0.01, 0.05, (-1.0 + Z_ALC_N) / 2);

  // 2) ★ 3416호 알코브 (Z = 3.10 .. 5.66 — 남쪽은 문 바로 옆에서 꺾이고 북쪽이 넓은 실사 비율! 사진 1000014557!) ★
  addTiledWall(0.24, H, 0.06, corrWallMat, (X_W_ALC + X_W_COR) / 2, H / 2, Z_ALC_N);
  addTiledWall(0.24, H, 0.06, corrWallMat, (X_W_ALC + X_W_COR) / 2, H / 2, Z_ALC_S);
  // 3416 출입구(Z = 4.50..5.50) 북측 넓은 명판 벽(3.10..4.50) · 남측 좁은 벽(5.50..5.66) · 상단 인방 (X = 8.40..8.43 -> ZONE 3/4 X=8.35 침범 0%!)
  addTiledWall(0.04, H, 1.40, corrWallMat, X_W_ALC + 0.01, H / 2, 3.80);
  addTiledWall(0.04, H, 0.16, corrWallMat, X_W_ALC + 0.01, H / 2, 5.58);
  addTiledWall(0.04, H - DOOR_H, 1.02, corrWallMat, X_W_ALC + 0.01, DOOR_H + (H - DOOR_H) / 2, 5.00);
  addBox(0.02, 0.10, 1.40, darkTrimMat, X_W_ALC + 0.035, 0.05, 3.80);
  addBox(0.02, 0.10, 0.16, darkTrimMat, X_W_ALC + 0.035, 0.05, 5.58);
  // 3416 외부 다크우드 문틀 (사진 1000014556·4557!)
  addBox(0.05, DOOR_H, 0.06, darkTrimMat, X_W_ALC + 0.02, DOOR_H / 2, 4.48);
  addBox(0.05, DOOR_H, 0.06, darkTrimMat, X_W_ALC + 0.02, DOOR_H / 2, 5.52);
  addBox(0.05, 0.06, 1.10, darkTrimMat, X_W_ALC + 0.02, DOOR_H + 0.02, 5.00);

  // 3) 남쪽 구간 (Z_ALC_S = 5.66 .. Z_CORR_S = 21.40) — 3418 알코브(Z = 17.8..20.2) 포함
  addTiledWall(0.08, H, 17.8 - Z_ALC_S, corrWallMat, X_W_COR - 0.04, H / 2, (Z_ALC_S + 17.8) / 2);
  addBox(0.02, 0.10, 17.8 - Z_ALC_S, darkTrimMat, X_W_COR + 0.01, 0.05, (Z_ALC_S + 17.8) / 2);
  addTiledWall(0.24, H, 0.06, corrWallMat, (X_W_ALC + X_W_COR) / 2, H / 2, 17.80);
  addTiledWall(0.24, H, 0.06, corrWallMat, (X_W_ALC + X_W_COR) / 2, H / 2, 20.20);
  addTiledWall(0.04, H, 2.42, corrWallMat, X_W_ALC + 0.01, H / 2, 19.00);
  addBox(0.02, 0.10, 2.40, darkTrimMat, X_W_ALC + 0.035, 0.05, 19.00);
  addTiledWall(0.08, H, Z_CORR_S - 20.2, corrWallMat, X_W_COR - 0.04, H / 2, (20.2 + Z_CORR_S) / 2);
  addBox(0.02, 0.10, Z_CORR_S - 20.2, darkTrimMat, X_W_COR + 0.01, 0.05, (20.2 + Z_CORR_S) / 2);

  // [동벽]
  // 1) 북쪽 구간 (3413 알코브 Z=-3.4..-1.0)
  addTiledWall(0.08, H, -3.4 - Z_CORR_N, corrWallMat, X_E_COR + 0.04, H / 2, (Z_CORR_N - 3.4) / 2);
  addBox(0.02, 0.10, -3.4 - Z_CORR_N, darkTrimMat, X_E_COR - 0.01, 0.05, (Z_CORR_N - 3.4) / 2);
  addTiledWall(0.24, H, 0.06, corrWallMat, (X_E_COR + X_E_ALC) / 2, H / 2, -3.40);
  addTiledWall(0.24, H, 0.06, corrWallMat, (X_E_COR + X_E_ALC) / 2, H / 2, -1.00);
  addTiledWall(0.08, H, 2.42, corrWallMat, X_E_ALC + 0.04, H / 2, -2.20);
  addBox(0.02, 0.10, 2.40, darkTrimMat, X_E_ALC - 0.01, 0.05, -2.20);
  addTiledWall(0.08, H, Z_ALC_N - (-1.0), corrWallMat, X_E_COR + 0.04, H / 2, (-1.0 + Z_ALC_N) / 2);
  addBox(0.02, 0.10, Z_ALC_N - (-1.0), darkTrimMat, X_E_COR - 0.01, 0.05, (-1.0 + Z_ALC_N) / 2);

  // 2) 맞은편 3415 알코브 (Z = 3.10 .. 6.26)
  addTiledWall(0.24, H, 0.06, corrWallMat, (X_E_COR + X_E_ALC) / 2, H / 2, Z_ALC_N);
  addTiledWall(0.24, H, 0.06, corrWallMat, (X_E_COR + X_E_ALC) / 2, H / 2, Z_ALC3415_S);
  addTiledWall(0.08, H, Z_ALC3415_S - Z_ALC_N, corrWallMat, X_E_ALC + 0.04, H / 2, (Z_ALC_N + Z_ALC3415_S) / 2);
  addBox(0.02, 0.10, Z_ALC3415_S - Z_ALC_N, darkTrimMat, X_E_ALC - 0.01, 0.05, (Z_ALC_N + Z_ALC3415_S) / 2);

  // 3) 3415 ~ 엘리베이터 홀 북단 사이 (Z = 6.26 .. 10.80 — 소화전 & 화재경보기 위치!)
  addTiledWall(0.08, H, Z_HALL_N - Z_ALC3415_S, corrWallMat, X_E_COR + 0.04, H / 2, (Z_ALC3415_S + Z_HALL_N) / 2);
  addBox(0.02, 0.10, Z_HALL_N - Z_ALC3415_S, darkTrimMat, X_E_COR - 0.01, 0.05, (Z_ALC3415_S + Z_HALL_N) / 2);

  // 4) 엘리베이터 홀 남단 이후 (Z = 16.50 .. 21.40 — 3417 알코브 포함)
  addTiledWall(0.08, H, 17.8 - Z_HALL_S, corrWallMat, X_E_COR + 0.04, H / 2, (Z_HALL_S + 17.8) / 2);
  addBox(0.02, 0.10, 17.8 - Z_HALL_S, darkTrimMat, X_E_COR - 0.01, 0.05, (Z_HALL_S + 17.8) / 2);
  addTiledWall(0.24, H, 0.06, corrWallMat, (X_E_COR + X_E_ALC) / 2, H / 2, 17.80);
  addTiledWall(0.24, H, 0.06, corrWallMat, (X_E_COR + X_E_ALC) / 2, H / 2, 20.20);
  addTiledWall(0.08, H, 2.42, corrWallMat, X_E_ALC + 0.04, H / 2, 19.00);
  addBox(0.02, 0.10, 2.40, darkTrimMat, X_E_ALC - 0.01, 0.05, 19.00);
  addTiledWall(0.08, H, Z_CORR_S - 20.2, corrWallMat, X_E_COR + 0.04, H / 2, (20.2 + Z_CORR_S) / 2);
  addBox(0.02, 0.10, Z_CORR_S - 20.2, darkTrimMat, X_E_COR - 0.01, 0.05, (20.2 + Z_CORR_S) / 2);

  // ★ 복도 북/남 끝 마감벽 (폭 1.80m, X = 8.59..10.39 -> ZONE 5 변기 부스 X=8.35와 24cm 이격, 침범 0%!) ★
  addTiledWall(1.80, H, 0.10, corrWallMat, 9.49, H / 2, Z_CORR_N - 0.05);
  addTiledWall(1.80, H, 0.10, corrWallMat, 9.49, H / 2, Z_CORR_S + 0.05);
  addBox(0.32, 0.14, 0.04, cyanExitMat, 9.49, 2.38, Z_CORR_N + 0.03, z6Group, false, false);
  addBox(0.32, 0.14, 0.04, cyanExitMat, 9.49, 2.38, Z_CORR_S - 0.03, z6Group, false, false);
  // 비상구 더미 도어 (원경 리얼리티!)
  addBox(0.92, 2.15, 0.04, darkWoodMat, 9.49, 1.075, Z_CORR_N + 0.02);
  addBox(0.92, 2.15, 0.04, darkWoodMat, 9.49, 1.075, Z_CORR_S - 0.02);

  // =========================================================================
  // 3. ★ 호실 명판 · 버건디 벽부등 · 파란 LED 초인종 · 실사 객실문 (3416 / 3415 / 3414 / 3413 / 3418 / 3417) ★
  // =========================================================================
  function buildRoomPlaqueSet(roomNum, wallX, zPos, faceDirX, interactive = true) {
    const g = new THREE.Group();
    g.position.set(wallX, 0, zPos);
    z6Group.add(g);

    addBox(0.026, 0.20, 0.24, darkTrimMat, faceDirX * 0.014, 1.54, 0, g, false, false);
    const pFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.20, 0.16),
      new THREE.MeshStandardMaterial({ map: makeRoomPlaqueTex(roomNum), roughness: 0.4 })
    );
    pFace.rotation.y = faceDirX > 0 ? Math.PI / 2 : -Math.PI / 2;
    pFace.position.set(faceDirX * 0.029, 1.54, 0);
    g.add(pFace);

    addBox(0.11, 0.022, 0.022, chromeMat, faceDirX * 0.055, 1.72, 0, g, false, false);
    addBox(0.022, 0.10, 0.022, chromeMat, faceDirX * 0.11, 1.76, 0, g, false, false);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.114, 0.24, 36, 1, true), burgundyShadeMat);
    shade.position.set(faceDirX * 0.11, 1.92, 0);
    g.add(shade);

    const bellPlate = addBox(0.020, 0.11, 0.11, new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.35 }), faceDirX * 0.012, 1.24, 0, g, false, false);
    const bellLed = new THREE.Mesh(new THREE.SphereGeometry(0.011, 20, 16), new THREE.MeshBasicMaterial({ color: 0x60a5fa }));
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

  function buildLockedGuestDoor(roomNum, wallX, zCenter, faceDirX, plaqueOffsetZ) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.98, DOOR_H), doorExtMat);
    face.rotation.y = faceDirX > 0 ? Math.PI / 2 : -Math.PI / 2;
    face.position.set(wallX + faceDirX * 0.032, DOOR_H / 2, zCenter);
    z6Group.add(face);
    addBox(0.05, DOOR_H, 0.055, darkTrimMat, wallX + faceDirX * 0.02, DOOR_H / 2, zCenter - 0.51);
    addBox(0.05, DOOR_H, 0.055, darkTrimMat, wallX + faceDirX * 0.02, DOOR_H / 2, zCenter + 0.51);
    addBox(0.05, 0.055, 1.08, darkTrimMat, wallX + faceDirX * 0.02, DOOR_H + 0.02, zCenter);
    buildRoomPlaqueSet(roomNum, wallX + faceDirX * 0.02, zCenter + plaqueOffsetZ, faceDirX, roomNum === 3415);
    if (roomNum === 3415) {
      registerInteractable(face, {
        id: "door_3415",
        getPrompt: () => "맞은편 3415호 출입문 확인",
        onInteract: () => ({ sfx: "click", toast: "🚪 [3415호] 굳게 잠겨 있습니다." })
      });
    }
  }

  // 3416호 명판·버건디 벽부등·파란 LED 초인종 (문 북쪽 Z = 4.20!)
  buildRoomPlaqueSet(3416, X_W_ALC + 0.03, 4.20, +1, true);
  // 3415호 (동벽 X=10.58, Z=5.00, 명판 남쪽 Z=5.80 — 사진 1000014558!)
  buildLockedGuestDoor(3415, X_E_ALC - 0.02, 5.00, -1, +0.80);
  // 반복 객실 알코브 (3414/3413 북쪽, 3418/3417 남쪽 — 호텔 복도 원경 리얼리티!)
  buildLockedGuestDoor(3414, X_W_ALC + 0.02, -2.05, +1, -0.78);
  buildLockedGuestDoor(3413, X_E_ALC - 0.02, -2.05, -1, +0.78);
  buildLockedGuestDoor(3418, X_W_ALC + 0.02, 19.15, +1, -0.78);
  buildLockedGuestDoor(3417, X_E_ALC - 0.02, 19.15, -1, +0.78);

  // 복도 벽면 안전 설비 (사진 1000014558·4559·4560!)
  addBox(0.022, 0.22, 0.14, cyanExitMat, X_E_COR - 0.012, 0.36, 1.40, z6Group, false, false); // 북측 동벽 하단 청록 비상유도등
  // 남측 동벽 (Z = 8.95): 상단 빨간 발신기 경광등 + 하단 검정 표시판 + 매립 스텐 소화전 함!
  const fireAlarm = addBox(0.04, 0.14, 0.11, redFireMat, X_E_COR - 0.02, 1.72, 8.95);
  addBox(0.02, 0.12, 0.09, blackBezelMat, X_E_COR - 0.01, 0.78, 8.95, z6Group, false, false);
  addBox(0.035, 0.56, 0.34, steelMat, X_E_COR - 0.015, 0.36, 8.95, z6Group, false, false);
  addBox(0.042, 0.44, 0.24, darkWoodMat, X_E_COR - 0.018, 0.36, 8.95, z6Group, false, false);
  // 복도 중앙 천장 청록 유도등 (사진 1000014559!)
  addBox(0.04, 0.18, 0.30, cyanExitMat, X_E_COR - 0.02, 2.34, 10.55, z6Group, false, false);
  registerInteractable(fireAlarm, {
    id: "corridor_fire_alarm",
    getPrompt: () => "34층 복도 화재경보기 & 소화전 함 확인",
    onInteract: () => ({ sfx: "beep", toast: "🧯 [34층 소화전 & 발신기] 정상 대기 중 (유리 덮개가 닫혀 있습니다)." })
  });

  // =========================================================================
  // 4. ★ 그랜드 대리석 엘리베이터 홀 (X: 10.34..16.36, Z: 10.80..16.50 — 사진 1000014561~4563!) ★
  // =========================================================================
  const hallW = X_HALL_E - X_E_COR; // 6.02m
  const hallD = Z_HALL_S - Z_HALL_N; // 5.70m
  const hallMidX = (X_HALL_E + X_E_COR) / 2; // 13.35
  const hallMidZ = (Z_HALL_S + Z_HALL_N) / 2; // 13.65

  // 광택 크림 대리석 바닥 + 대형 브라운 플로럴 러그
  const hFloor = new THREE.Mesh(new THREE.PlaneGeometry(hallW + 0.08, hallD + 0.08), hallMarbleMat);
  hFloor.rotation.x = -Math.PI / 2;
  hFloor.position.set(hallMidX, 0.002, hallMidZ);
  hFloor.receiveShadow = true;
  z6Group.add(hFloor);

  const hRug = new THREE.Mesh(new THREE.PlaneGeometry(3.35, 2.85), hallRugMat);
  hRug.rotation.x = -Math.PI / 2;
  hRug.position.set(13.55, 0.006, hallMidZ);
  hRug.receiveShadow = true;
  z6Group.add(hRug);

  // 홀 우물 천장 + 둘레 간접등 + 원형 매입 스포트라이트 6구 + 스피커
  const hCeil = new THREE.Mesh(new THREE.PlaneGeometry(hallW + 0.1, hallD + 0.1), ceilMat);
  hCeil.rotation.x = Math.PI / 2;
  hCeil.position.set(hallMidX, H_COFF, hallMidZ);
  z6Group.add(hCeil);
  // 둘레 하강 소핏 & 간접등
  addBox(hallW, H_COFF - H_SOFFIT, 0.36, ceilMat, hallMidX, H_SOFFIT + 0.11, Z_HALL_N + 0.18, z6Group, false, false);
  addBox(hallW, H_COFF - H_SOFFIT, 0.36, ceilMat, hallMidX, H_SOFFIT + 0.11, Z_HALL_S - 0.18, z6Group, false, false);
  addBox(0.36, H_COFF - H_SOFFIT, hallD, ceilMat, X_HALL_E - 0.18, H_SOFFIT + 0.11, hallMidZ, z6Group, false, false);
  addBox(hallW - 0.5, 0.035, 0.03, coveGlowMat, hallMidX, H_SOFFIT + 0.06, Z_HALL_N + 0.37, z6Group, false, false);
  addBox(hallW - 0.5, 0.035, 0.03, coveGlowMat, hallMidX, H_SOFFIT + 0.06, Z_HALL_S - 0.37, z6Group, false, false);

  const hallDownMat = new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffd996, emissiveIntensity: 2.0 });
  [12.1, 13.7, 15.1].forEach((hx) => {
    [12.45, 14.85].forEach((hz) => {
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.012, 32), chromeMat);
      rim.position.set(hx, H_COFF - 0.005, hz);
      z6Group.add(rim);
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.050, 0.015, 32), hallDownMat);
      b.position.set(hx, H_COFF - 0.009, hz);
      z6Group.add(b);
    });
  });

  // 호박색(앰버) 직사각 테이블 램프 빌더 (사진 1000014561~4563!)
  function buildAmberLamp(x, y, z) {
    const lg = new THREE.Group();
    lg.position.set(x, y, z);
    z6Group.add(lg);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.03, 32), brassMat);
    base.position.y = 0.015;
    lg.add(base);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.030, 0.10, 32), chromeMat);
    stem.position.y = 0.07;
    lg.add(stem);
    addRounded(0.16, 0.38, 0.16, 0.010, amberLampMat, 0, 0.31, 0, lg, false, false);
  }

  // ★ 홀 입구 북측 & 남측 기둥(크림 스톤 2×3 패널 + 제브라우 테두리) + 양쪽 콘솔 테이블! (사진 1000014560·4561·4563!) ★
  // 북측 입구 기둥 (X: 10.34..11.44, Z = 10.80) + 북측 복도쪽 다크 콘솔
  addTiledWall(1.06, H, 0.18, creamStoneMat, 10.90, H / 2, Z_HALL_N + 0.09, 0.9, 0.72);
  addTiledWall(0.12, H, 0.24, zebrawoodMat, 10.40, H / 2, Z_HALL_N + 0.10, 0.9, 0.5);
  addTiledWall(0.10, H, 0.24, zebrawoodMat, 11.45, H / 2, Z_HALL_N + 0.10, 0.9, 0.5);
  addBox(0.92, 0.80, 0.42, darkWoodMat, 10.88, 0.40, Z_HALL_N + 0.38, z6Group, true, true);
  addBox(0.96, 0.035, 0.46, creamStoneMat, 10.88, 0.815, Z_HALL_N + 0.38, z6Group, false, true);
  colliders.push({ minX: 10.36, maxX: 11.38, minZ: Z_HALL_N, maxZ: Z_HALL_N + 0.64 });

  // 남측 입구 기둥 (X: 10.34..11.44, Z = 16.50) + 제브라우 배경 + 남쪽 콘솔 + 앰버 램프 + 하우스 전화기! (사진 1000014561!)
  addTiledWall(1.06, H, 0.18, creamStoneMat, 10.90, H / 2, Z_HALL_S - 0.09, 0.9, 0.72);
  addTiledWall(0.12, H, 0.24, zebrawoodMat, 10.40, H / 2, Z_HALL_S - 0.10, 0.9, 0.5);
  addTiledWall(0.10, H, 0.24, zebrawoodMat, 11.45, H / 2, Z_HALL_S - 0.10, 0.9, 0.5);
  // 사진 1000014561: 남측 홀 입구 바깥 코너에 붙은 제브라우 판넬 + 다크 콘솔 + 앰버 램프 + 전화기!
  addTiledWall(0.08, H, 1.24, zebrawoodMat, X_E_COR + 0.04, H / 2, 17.12, 0.85, 0.5);
  addBox(0.42, 0.82, 1.06, darkWoodMat, 10.58, 0.41, 15.84, z6Group, true, true);
  addBox(0.46, 0.035, 1.10, creamStoneMat, 10.58, 0.835, 15.84, z6Group, false, true);
  buildAmberLamp(10.58, 0.855, 16.16);
  const hallPhone = addBox(0.18, 0.06, 0.22, darkWoodMat, 10.58, 0.88, 15.72);
  registerInteractable(hallPhone, {
    id: "hall_house_phone",
    getPrompt: () => "34층 엘리베이터 홀 하우스 전화기 수화기 들기",
    onInteract: () => ({
      sfx: "beep",
      toast: "☎️ [34층 홀 전화기] 프론트 데스크 연결 시도 중... 뚜— 뚜— (응답이 없습니다)"
    })
  });
  colliders.push({ minX: 10.34, maxX: 10.86, minZ: 15.26, maxZ: Z_HALL_S });

  // =========================================================================
  // 5. ★ 4기 엘리베이터 (북측 2기 Z=10.80 / 남측 2기 Z=16.50) — 제브라우 + 블랙 대리석 + 포켓 마스킹 도어 + 내부 캐빈! ★
  // =========================================================================
  const elevatorDoors = [];
  let elevCalled = false;

  function buildElevatorBank(wallZ, faceDirZ, bankId) {
    // 뒷벽 제브라우 & 동측 크림 스톤 코너 패널 (사진 1000014562·4563!)
    addTiledWall(hallW, H, 0.14, zebrawoodMat, hallMidX, H / 2, wallZ - faceDirZ * 0.09, 0.85, 0.5);
    addTiledWall(0.95, H, 0.16, creamStoneMat, 15.86, H / 2, wallZ, 0.9, 0.7);
    addTiledWall(0.55, H, 0.18, zebrawoodMat, 15.12, H / 2, wallZ, 0.85, 0.5);

    // 2기 엘리베이터 (X = 12.20 & X = 14.30, 각 폭 1.14m, 높이 2.18m)
    [12.20, 14.30].forEach((ex, idx) => {
      const ew = 1.14, eh = 2.18;
      // 블랙 마퀴나 대리석 외곽 프레임 (두께 0.22m로 돌출시켜 슬라이딩 문이 뒤쪽 포켓에 깔끔하게 숨음!)
      addBox(0.18, eh + 0.18, 0.22, blackMarbleMat, ex - ew / 2 - 0.09, (eh + 0.18) / 2, wallZ + faceDirZ * 0.02);
      addBox(0.18, eh + 0.18, 0.22, blackMarbleMat, ex + ew / 2 + 0.09, (eh + 0.18) / 2, wallZ + faceDirZ * 0.02);
      addBox(ew + 0.36, 0.18, 0.22, blackMarbleMat, ex, eh + 0.09, wallZ + faceDirZ * 0.02);

      // ★ 엘리베이터 내부 캐빈 (문 열렸을 때 보이는 실제 고급 호텔 내부: 우드 벽·대리석 바닥·천장등·층수 버튼!) ★
      const cabDepth = 1.10;
      const cabZ = wallZ - faceDirZ * (cabDepth / 2 + 0.06);
      const cabWallMat = new THREE.MeshStandardMaterial({ color: 0x4b3626, roughness: 0.42, metalness: 0.15 });
      addBox(ew, 0.04, cabDepth, hallMarbleMat, ex, 0.02, cabZ, z6Group, false, true);
      addBox(ew, 0.04, cabDepth, ceilMat, ex, eh - 0.02, cabZ, z6Group, false, false);
      addBox(ew, eh, 0.05, cabWallMat, ex, eh / 2, wallZ - faceDirZ * (cabDepth + 0.05), z6Group, false, true);
      addBox(0.05, eh, cabDepth, cabWallMat, ex - ew / 2 + 0.02, eh / 2, cabZ, z6Group, false, true);
      addBox(0.05, eh, cabDepth, cabWallMat, ex + ew / 2 - 0.02, eh / 2, cabZ, z6Group, false, true);
      addBox(0.65, 0.02, 0.55, coveGlowMat, ex, eh - 0.05, cabZ, z6Group, false, false);
      // 내부 황동 층수 버튼 패널
      addBox(0.03, 0.38, 0.14, brassMat, ex + ew / 2 - 0.05, 1.15, wallZ - faceDirZ * 0.35, z6Group, false, false);

      // ★ 포켓 마스킹 슬라이딩 에칭 스테인리스 도어 (열릴 때 scale.x가 줄어들어 프레임 밖으로 절대 안 튀어나옴!) ★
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

      elevatorDoors.push({
        id: `${bankId}_${idx}`,
        lMesh, rMesh,
        ex, leafW,
        open: 0, // 0 = 닫힘, 0.90 = 90% 포켓 안으로 개방!
        target: 0
      });
    });

    // 중앙 제브라우 기둥(X = 13.25): 따뜻한 사각 프로스트 벽부등 + 원형 방향등 4개 + 원형 층 표시등 + 황동 호출 버튼 + 바닥 매트!
    addTiledWall(0.66, H, 0.18, zebrawoodMat, 13.25, H / 2, wallZ + faceDirZ * 0.02, 0.9, 0.5);
    addBox(0.30, 0.24, 0.10, new THREE.MeshStandardMaterial({ color: 0xfff3d4, emissive: 0xffcd78, emissiveIntensity: 1.7 }), 13.25, 1.92, wallZ + faceDirZ * 0.13, z6Group, false, false);
    // 원형 층수 크레스트 + 좌우 원형 방향 표시등 (사진 1000014562·4563!)
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.026, 32), brassMat);
    crest.rotation.x = Math.PI / 2;
    crest.position.set(13.25, 2.22, wallZ + faceDirZ * 0.11);
    z6Group.add(crest);
    [12.97, 13.53].forEach((lx) => {
      [1.82, 2.08].forEach((ly) => {
        const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.040, 0.024, 28), steelMat);
        lan.rotation.x = Math.PI / 2;
        lan.position.set(lx, ly, wallZ + faceDirZ * 0.11);
        z6Group.add(lan);
      });
    });
    // 바닥 소형 사각 점검 매트
    addBox(0.46, 0.008, 0.26, beigeBenchMat, 13.25, 0.005, wallZ + faceDirZ * 0.42, z6Group, false, true);

    const callBtn = addBox(0.11, 0.26, 0.028, brassMat, 13.25, 1.18, wallZ + faceDirZ * 0.12);
    const callLed = new THREE.Mesh(new THREE.CircleGeometry(0.016, 24), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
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

  // =========================================================================
  // 6. ★ 동쪽 끝벽 (X = 16.36): 실시간 반사 거울(Reflector) + 긴 베이지 벤치 + 조각 협탁 2개 & 앰버 램프 2개! ★
  // =========================================================================
  addTiledWall(0.14, H, hallD + 0.2, corrWallMat, X_HALL_E + 0.07, H / 2, hallMidZ);
  addBox(0.02, 0.10, hallD, darkTrimMat, X_HALL_E - 0.01, 0.05, hallMidZ);

  // 대형 다크우드 프레임 + ★실시간 반사 거울(Reflector)★
  addBox(0.045, 1.08, 3.80, darkTrimMat, X_HALL_E - 0.02, 1.84, hallMidZ);
  const hMir = createRealMirror(3.62, 0.92, { color: 0xe0e6ec, textureWidth: 512, textureHeight: 256, zone: "zone6", maxDist: 9.5 });
  hMir.rotation.y = -Math.PI / 2;
  hMir.position.set(X_HALL_E - 0.046, 1.84, hallMidZ);
  z6Group.add(hMir);

  // 긴 베이지 쿠션 벤치 (낮은 곡면 사이드 팔걸이 + 다크 리세스 베이스 — 사진 1000014562!)
  addRounded(0.50, 0.11, 2.34, 0.032, beigeBenchMat, 16.02, 0.44, hallMidZ);
  addRounded(0.48, 0.16, 0.14, 0.034, beigeBenchMat, 16.02, 0.56, hallMidZ - 1.13);
  addRounded(0.48, 0.16, 0.14, 0.034, beigeBenchMat, 16.02, 0.56, hallMidZ + 1.13);
  addBox(0.42, 0.38, 2.16, darkWoodMat, 16.02, 0.19, hallMidZ);

  // 양옆 조각 원목 협탁 2개 + 빛나는 호박색 램프 2개!
  [hallMidZ - 1.50, hallMidZ + 1.50].forEach((lz) => {
    addTiledWall(0.38, 0.56, 0.38, zebrawoodMat, 16.04, 0.28, lz, 1.2, 0.9);
    buildAmberLamp(16.04, 0.56, lz);
  });
  colliders.push({ minX: 15.66, maxX: X_HALL_E + 0.2, minZ: Z_HALL_N, maxZ: Z_HALL_S });

  // =========================================================================
  // 7. ZONE 6 전용 조명 (구역별 동적 컬링 지원 — 평소 메인룸에 있을 땐 OFF로 GPU 렉 0%!)
  // =========================================================================
  const zone6Lights = [];
  const lightSpecs = [
    [9.49, 2.45, -2.0, 0xffcf84, 1.15, 8.5], // 북쪽 복도
    [9.49, 2.45,  4.9, 0xffcf84, 1.45, 8.5], // 3416 / 3415 앞
    [9.49, 2.45,  9.4, 0xffcf84, 1.15, 8.0], // 소화전 ~ 홀 앞
    [9.49, 2.45, 14.0, 0xffd592, 1.30, 8.5], // 홀 입구 복도 2×2 스팟
    [9.49, 2.45, 18.8, 0xffcf84, 1.00, 7.5], // 남쪽 복도
    [13.4, 2.48, 13.65, 0xffe2b0, 1.85, 11.5], // 엘리베이터 홀 메인
    [15.6, 1.20, 13.65, 0xffa638, 1.05, 6.2]   // 동쪽 앰버 램프 2구 따뜻한 반사
  ];
  lightSpecs.forEach(([x, y, z, col, inten, dist]) => {
    const pl = new THREE.PointLight(col, inten, dist, 1.35);
    pl.position.set(x, y, z);
    pl.userData.baseIntensity = inten;
    z6Group.add(pl);
    zone6Lights.push(pl);
  });

  // =========================================================================
  // 8. ZONE 6 외벽 충돌체 (모든 서벽 X >= 8.39 엄수 -> ZONE 3·4·5 동선 간섭 0%!)
  // =========================================================================
  colliders.push(
    { minX: 8.40, maxX: X_W_COR + 0.04, minZ: Z_CORR_N - 0.3, maxZ: Z_ALC_N + 0.04 },  // 북측 서벽
    { minX: 8.40, maxX: X_W_COR + 0.04, minZ: Z_ALC_S - 0.04, maxZ: Z_CORR_S + 0.3 },  // 남측 서벽
    { minX: X_E_COR - 0.04, maxX: X_E_ALC + 0.4, minZ: Z_CORR_N - 0.3, maxZ: Z_ALC_N + 0.04 },
    { minX: X_E_ALC - 0.04, maxX: X_E_ALC + 0.4, minZ: Z_ALC_N, maxZ: Z_ALC3415_S },
    { minX: X_E_COR - 0.04, maxX: X_E_ALC + 0.4, minZ: Z_ALC3415_S - 0.04, maxZ: Z_HALL_N + 0.20 },
    { minX: X_E_COR - 0.04, maxX: X_E_ALC + 0.4, minZ: Z_HALL_S - 0.20, maxZ: Z_CORR_S + 0.3 },
    { minX: 8.40, maxX: 10.70, minZ: Z_CORR_N - 0.3, maxZ: Z_CORR_N + 0.14 },
    { minX: 8.40, maxX: 10.70, minZ: Z_CORR_S - 0.14, maxZ: Z_CORR_S + 0.3 },
    { minX: X_E_COR, maxX: X_HALL_E + 0.3, minZ: Z_HALL_N - 0.3, maxZ: Z_HALL_N + 0.20 },
    { minX: X_E_COR, maxX: X_HALL_E + 0.3, minZ: Z_HALL_S - 0.20, maxZ: Z_HALL_S + 0.3 }
  );

  return {
    z6Group,
    elevatorDoors,
    zone6Lights
  };
}
