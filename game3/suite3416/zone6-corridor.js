import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { createSmoothRoundedBox } from "./furniture-core.js";
import { createRealMirror } from "./mirror-reflector.js";
import { buildLotteElevatorCabin } from "./zone7-lobby.js";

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

function makeSignTex(topText, subText, bg = "#1e293b", fg = "#f8fafc", accent = "#dc2626") {
  const c = document.createElement("canvas");
  c.width = 384;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 384, 128);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 384, 14);
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 376, 120);
  ctx.fillStyle = fg;
  ctx.font = "700 32px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(topText, 192, 56);
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "600 19px monospace";
  ctx.fillText(subText, 192, 96);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeDirSignTex() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#e8e3d9";
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = "#4a433b";
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = "#3b352f";
  ctx.font = "700 32px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("◀ 3409–3418     |     3420–3426 ▶", 256, 66);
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

function createWorldTiledFloorGeom(x1, x2, z1, z2, tileW = 1.95, tileD = 2.35, flipCeil = false) {
  const geom = new THREE.PlaneGeometry(x2 - x1, z2 - z1);
  geom.rotateX(flipCeil ? Math.PI / 2 : -Math.PI / 2);
  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + cx) / tileW, (pos.getZ(i) + cz) / tileD);
  }
  uv.needsUpdate = true;
  return geom;
}

function makeUtilityTileTex() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#b8bcc2";
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "#8a9099";
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 124);
  ctx.strokeRect(130, 2, 124, 124);
  ctx.strokeRect(2, 130, 124, 124);
  ctx.strokeRect(130, 130, 124, 124);
  let seed = 91827;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rnd() > 0.5 ? "rgba(70,75,85,0.22)" : "rgba(240,244,248,0.24)";
    ctx.fillRect(rnd() * 256, rnd() * 256, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildZone6Corridor(scene, tex, shell, registerInteractable, colliders, callbacks = {}) {
  const z6Group = new THREE.Group();
  z6Group.name = "ZONE6_CORRIDOR_HALL";
  scene.add(z6Group);

  const z6ClutterGroup = new THREE.Group();
  z6ClutterGroup.name = "ZONE6_CLUTTER";
  z6Group.add(z6ClutterGroup);

  const H = 2.75;
  const H_SOFFIT = 2.66;
  const H_COFF = 2.88;
  const H_HALL_COFF = 3.12;
  const DOOR_H = 2.28;

  // ★ v18 17장 실사 사진 1:1 통합 좌표 (총 77m: Z = -24.40 .. +52.60) ★
  //   - 넓은 베이(X=8.40..10.58, 러그 1장) ↔ 좁은 연결 통로(X=8.64..10.34, 양측 밝은 간접등, 러그 없음) 완벽 교차!
  const X_W_ALC  = 8.40;
  const X_W_COR  = 8.64;
  const X_E_COR  = 10.34;
  const X_E_ALC  = 10.58;
  const X_E_WIDE = 11.05;
  const X_STAIR_E = 13.00; // 3418 맞은편 직원·비상계단실 동벽
  const X_SVC_E  = 15.20;  // 남측 끝 화물·비상 엘베 & 쓰레기 수거실 동벽
  const X_HALL_E = 18.34;  // 중앙 그랜드 대리석 엘리베이터 홀 동쪽 거울/벤치 끝벽

  const Z_CORR_N    = -24.40; // 북측 막다른 끝벽 (사진 1000014822: 화물엘베 없음! 환기그릴 + 비상계단문 + 3409호!)
  const Z_ALC_N     =   3.10; // 기준 베이 (3416 / 3415)
  const Z_ALC_S     =   5.66;
  const Z_ALC3415_S =   6.26;
  const Z_SB1_N     =   9.80; // 남측 베이 1 (사진 1000014824: 서벽 3418호 / 동벽 직원용 큰 비상문 + 청록 유도등!)
  const Z_SB1_S     =  13.00;
  const Z_HALL_N    =  16.20; // 중앙 그랜드 엘리베이터 홀 북벽 (사진 1000014825 / 14561~14563!)
  const Z_HALL_S    =  23.40; // 중앙 그랜드 엘리베이터 홀 남벽 (폭 7.20m)
  const Z_CONS_END  =  24.80; // 남측 제브라우 콘솔 벽 끝
  const Z_WIDE_S    =  26.20; // 넓은 전환구간 끝
  const Z_SVC_S1    =  47.20; // 남측 끝 서비스·화물·비상 엘베 & 쓰레기 수거실 북벽 (폭 4.40m)
  const Z_SVC_S2    =  51.60; // 남측 끝 서비스·화물·비상 엘베 & 쓰레기 수거실 남벽 (끝벽과 1.0m 거리!)
  const Z_CORR_S    =  52.60; // 남측 끝벽

  const { darkTrimMat, chromeMat } = shell.sharedMats;

  const WARM_LIT = 0xffe4be;
  const makeAlwaysOnUnitMat = (srcTex, emissiveInt, props) => {
    const t = srcTex.clone();
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 1);
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      map: t, emissive: WARM_LIT, emissiveMap: t, emissiveIntensity: emissiveInt, ...props
    });
  };

  const corrWallMat = makeAlwaysOnUnitMat(tex.corridorWallMap, 0.72, { roughness: 0.85, metalness: 0.0, envMapIntensity: 0.30 });
  const zebrawoodMat = makeAlwaysOnUnitMat(tex.zebrawoodHallMap, 0.56, { roughness: 0.34, metalness: 0.08, envMapIntensity: 0.65 });
  const creamStoneMat = makeAlwaysOnUnitMat(tex.hallMarbleMap, 0.70, { color: 0xf6efe2, roughness: 0.28, metalness: 0.04, envMapIntensity: 0.60 });

  const corrCarpUnitTex = tex.corridorCarpetMap.clone();
  corrCarpUnitTex.wrapS = corrCarpUnitTex.wrapT = THREE.RepeatWrapping;
  corrCarpUnitTex.repeat.set(1, 1);
  corrCarpUnitTex.needsUpdate = true;
  const corrCarpetMat = new THREE.MeshStandardMaterial({
    map: corrCarpUnitTex, emissive: WARM_LIT, emissiveMap: corrCarpUnitTex, emissiveIntensity: 0.64,
    roughness: 0.94, metalness: 0.0, envMapIntensity: 0.16
  });

  const corrRugMat = new THREE.MeshStandardMaterial({
    map: tex.corridorRugMap, emissive: WARM_LIT, emissiveMap: tex.corridorRugMap, emissiveIntensity: 0.58,
    roughness: 0.92, metalness: 0.0, envMapIntensity: 0.16,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  });

  const hallMarbleTex = tex.hallMarbleMap.clone();
  hallMarbleTex.wrapS = hallMarbleTex.wrapT = THREE.RepeatWrapping;
  hallMarbleTex.repeat.set(1, 1);
  hallMarbleTex.needsUpdate = true;
  const hallMarbleMat = new THREE.MeshPhysicalMaterial({
    map: hallMarbleTex, emissive: 0xffebd0, emissiveMap: hallMarbleTex, emissiveIntensity: 0.72,
    roughness: 0.12, metalness: 0.04, clearcoat: 0.92, clearcoatRoughness: 0.08, envMapIntensity: 1.15
  });

  const hallRugMat = new THREE.MeshStandardMaterial({
    map: tex.hallRugMap, emissive: WARM_LIT, emissiveMap: tex.hallRugMap, emissiveIntensity: 0.56,
    roughness: 0.92, metalness: 0.0, envMapIntensity: 0.16,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  });

  const elevDoorMat = new THREE.MeshStandardMaterial({
    map: tex.elevatorDoorMap, emissive: 0xffe8c8, emissiveMap: tex.elevatorDoorMap, emissiveIntensity: 0.48,
    roughness: 0.24, metalness: 0.80, envMapIntensity: 1.25
  });
  const doorExtMat = new THREE.MeshStandardMaterial({
    map: tex.door3416ExtMap, emissive: 0xffe0b8, emissiveMap: tex.door3416ExtMap, emissiveIntensity: 0.58,
    roughness: 0.38, metalness: 0.10, envMapIntensity: 0.48
  });
  const blackMarbleMat = new THREE.MeshStandardMaterial({
    map: tex.blackMarbleMap, emissive: 0xffe4bc, emissiveMap: tex.blackMarbleMap, emissiveIntensity: 0.36,
    roughness: 0.14, metalness: 0.10, envMapIntensity: 0.88
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x241812, emissive: 0x2a1c12, emissiveIntensity: 0.35, roughness: 0.38, metalness: 0.08
  });
  const seamLineMat = new THREE.MeshStandardMaterial({ color: 0x5c4630, roughness: 0.85 });
  const ceilMat = new THREE.MeshStandardMaterial({
    color: 0xf4ede2, emissive: 0xffe2b8, emissiveIntensity: 0.56, roughness: 0.88, envMapIntensity: 0.2
  });
  const coveGlowMat = new THREE.MeshBasicMaterial({ color: 0xffebc2 });
  const burgundyShadeMat = new THREE.MeshStandardMaterial({
    color: 0x561f3a, emissive: 0xd04e6f, emissiveIntensity: 0.98, roughness: 0.65, side: THREE.DoubleSide
  });
  const amberLampMat = new THREE.MeshBasicMaterial({ color: 0xffb838 });
  const cyanExitMat = new THREE.MeshBasicMaterial({ color: 0x4de6ff });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4af6a, emissive: 0x8a6a30, emissiveIntensity: 0.38, roughness: 0.24, metalness: 0.88, envMapIntensity: 1.15
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xaab2bc, emissive: 0x525862, emissiveIntensity: 0.38, roughness: 0.26, metalness: 0.84, envMapIntensity: 1.10
  });
  const whiteGrilleMat = new THREE.MeshStandardMaterial({
    color: 0xf1f3f5, emissive: 0xd4d0c8, emissiveIntensity: 0.45, roughness: 0.55
  });
  const beigeBenchMat = new THREE.MeshStandardMaterial({
    color: 0xd9ceba, emissive: 0x9c8668, emissiveIntensity: 0.45, roughness: 0.80, envMapIntensity: 0.22
  });
  const redFireMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.55, roughness: 0.32
  });
  const blackBezelMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.35, metalness: 0.4 });
  const bellPlateMat = new THREE.MeshStandardMaterial({ color: 0x5c5c66, emissive: 0x26262c, emissiveIntensity: 0.4, roughness: 0.35 });
  const bellLedMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa });

  // 유틸리티(화물 엘베실 · 비상계단실) 5000K 형광등 재질
  const utilTileTex = makeUtilityTileTex();
  const utilFloorMat = new THREE.MeshStandardMaterial({
    map: utilTileTex, emissive: 0xeef6ff, emissiveMap: utilTileTex, emissiveIntensity: 0.62,
    roughness: 0.48, metalness: 0.06, envMapIntensity: 0.45
  });
  const utilWallMat = new THREE.MeshStandardMaterial({
    color: 0xd8dce2, emissive: 0xc2ccd8, emissiveIntensity: 0.54, roughness: 0.78, metalness: 0.02
  });
  const utilCeilMat = new THREE.MeshStandardMaterial({
    color: 0xe5e9ef, emissive: 0xd5dfec, emissiveIntensity: 0.52, roughness: 0.85
  });
  const utilFluorMat = new THREE.MeshBasicMaterial({ color: 0xf4fbff });
  const svcDoorMat = new THREE.MeshStandardMaterial({
    color: 0xbda788, emissive: 0x7a664b, emissiveIntensity: 0.44, roughness: 0.55, metalness: 0.08
  });
  const freightDoorMat = new THREE.MeshStandardMaterial({
    color: 0x9ca6b2, emissive: 0x586270, emissiveIntensity: 0.42, roughness: 0.30, metalness: 0.85, envMapIntensity: 1.15
  });
  const rubberBumperMat = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.85, metalness: 0.05 });
  const trashBagMat = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.38, metalness: 0.12 });
  const binGreyMat = new THREE.MeshStandardMaterial({ color: 0x64748b, emissive: 0x334155, emissiveIntensity: 0.38, roughness: 0.52 });
  const binBlueMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1e3a8a, emissiveIntensity: 0.40, roughness: 0.48 });
  const binGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, emissive: 0x14532d, emissiveIntensity: 0.40, roughness: 0.48 });
  const boxBrownMat = new THREE.MeshStandardMaterial({ color: 0xa67c52, emissive: 0x5c4228, emissiveIntensity: 0.35, roughness: 0.86 });

  const sharedDoorPlane = new THREE.PlaneGeometry(0.98, DOOR_H);
  const sharedRugPlane = new THREE.PlaneGeometry(1.14, 2.25);
  const sharedShadeGeom = new THREE.CylinderGeometry(0.074, 0.114, 0.24, 24, 1, true);
  const sharedBellLedGeom = new THREE.SphereGeometry(0.011, 12, 10);
  const sharedPlaqueFrame = new THREE.BoxGeometry(0.026, 0.20, 0.24);
  const sharedPlaqueFace = new THREE.PlaneGeometry(0.20, 0.16);
  const sharedBellPlate = new THREE.BoxGeometry(0.020, 0.11, 0.11);

  const staffSignMat = new THREE.MeshBasicMaterial({ map: makeSignTex("STAFF ONLY", "SERVICE / FREIGHT", "#1e293b", "#f8fafc", "#eab308") });
  const freightSignMat = new THREE.MeshBasicMaterial({ map: makeSignTex("화물용 엘리베이터", "FREIGHT ELEVATOR", "#1e293b", "#ffffff", "#dc2626") });
  const emgElevSignMat = new THREE.MeshBasicMaterial({ map: makeSignTex("비상·직원용 엘베", "SERVICE / EMERGENCY", "#1e293b", "#ffffff", "#0284c7") });
  const dirSignMat = new THREE.MeshBasicMaterial({ map: makeDirSignTex() });

  const makeTriGeom = (up = true) => {
    const s = new THREE.Shape();
    if (up) {
      s.moveTo(0, 0.019); s.lineTo(-0.017, -0.013); s.lineTo(0.017, -0.013); s.closePath();
    } else {
      s.moveTo(0, -0.019); s.lineTo(0.017, 0.013); s.lineTo(-0.017, 0.013); s.closePath();
    }
    return new THREE.ShapeGeometry(s);
  };
  const upTriGeom = makeTriGeom(true);
  const downTriGeom = makeTriGeom(false);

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

  // ★ 공통: 벽지 일체형 숨은 서비스 점검문 (사진 1000014819·4820·4821·4825·4826!) ★
  function addHiddenServicePanel(wallX, zCenter, faceDirX, width = 0.88, height = 2.18) {
    const g = new THREE.Group();
    g.position.set(wallX + faceDirX * 0.012, height / 2, zCenter);
    z6Group.add(g);
    // 얇은 3면 문틈 라인(상·좌·우) + 작은 원형 열쇠구멍
    addBox(0.008, 0.012, width, seamLineMat, 0, height / 2, 0, g, false, false);
    addBox(0.008, height, 0.012, seamLineMat, 0, 0, -width / 2, g, false, false);
    addBox(0.008, height, 0.012, seamLineMat, 0, 0,  width / 2, g, false, false);
    const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.012, 16), steelMat);
    lock.rotation.z = Math.PI / 2;
    lock.position.set(faceDirX * 0.006, -0.08, width * 0.36);
    g.add(lock);
  }

  // ★ 공통: 대형 흰색 가로 환기 그릴 (사진 1000014822 북측 끝 & 사진 1000014826 남측 베이 2!) ★
  function addVentGrille(x, y, z, w, h, d, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    z6Group.add(g);
    addBox(w, h, d, whiteGrilleMat, 0, 0, 0, g, false, false);
    addBox(w - 0.08, h - 0.08, d + 0.006, new THREE.MeshStandardMaterial({ color: 0x3b3f45, roughness: 0.9 }), 0, 0, 0.003, g, false, false);
    const bars = Math.max(6, Math.floor((w - 0.12) / 0.045));
    for (let i = 0; i < bars; i++) {
      const bx = -(w - 0.12) / 2 + (i + 0.5) * ((w - 0.12) / bars);
      addBox(0.012, h - 0.08, d + 0.012, whiteGrilleMat, bx, 0, 0.004, g, false, false);
    }
  }

  // =========================================================================
  // 1. ★ v18 7분할 완전 비겹침 월드-UV 복도 바닥·천장 (Z-파이팅 0.000mm & 카펫 균일!) ★
  // =========================================================================
  const addTiledSlab = (x1, x2, z1, z2, y, mat, tileW, tileD, flipCeil = false) => {
    const geom = createWorldTiledFloorGeom(x1, x2, z1, z2, tileW, tileD, flipCeil);
    const m = new THREE.Mesh(geom, mat);
    m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    if (!flipCeil) m.receiveShadow = true;
    z6Group.add(m);
    return m;
  };

  // 동측 개구부(3418 맞은편 비상계단실, 중앙 엘베홀, 남측 화물엘베실) 경계 X=10.34 / 10.58 정확 맞대기!
  const corrSlices = [
    [8.37, 10.60,   Z_CORR_N, Z_SB1_N],  // 북쪽 끝(-24.40) ~ 남측 베이 1 북단(9.80)
    [8.37, X_E_ALC, Z_SB1_N,  Z_SB1_S],  // 남측 베이 1 (3418호 / 맞은편 비상계단문 X=10.58에서 맞대기!)
    [8.37, 10.60,   Z_SB1_S,  Z_HALL_N], // 좁은 통로 S2 (소화전 베이)
    [8.37, X_E_COR, Z_HALL_N, Z_HALL_S], // 중앙 그랜드 엘리베이터 홀 앞 (X=10.34에서 대리석과 맞대기!)
    [8.37, 11.10,   Z_HALL_S, Z_WIDE_S], // 홀 남측 넓은 전환구간
    [8.37, 10.60,   Z_WIDE_S, Z_SVC_S1], // 남측 객실 윙 (베이 2~4)
    [8.37, X_E_COR, Z_SVC_S1, Z_CORR_S]  // 남측 끝 화물·서비스실 앞 (X=10.34에서 서비스 타일과 맞대기!)
  ];
  corrSlices.forEach(([x1, x2, z1, z2]) => {
    addTiledSlab(x1, x2, z1, z2, 0.002, corrCarpetMat, 1.95, 2.35, false);
    addTiledSlab(x1, x2, z1, z2, H_COFF, ceilMat, 2.0, 2.0, true);
  });

  // 카펫 ↔ 중앙 엘리베이터 홀 대리석 경계 3D 황동 메탈 트랜지션 바
  addBox(0.036, 0.006, Z_HALL_S - Z_HALL_N, brassMat, X_E_COR, 0.005, (Z_HALL_N + Z_HALL_S) / 2, z6Group, false, true);

  // ★ v18 실사 100% 일치 러너 러그 배치: 넓은 베이마다 정확히 1장, 좁은 통로 0장, 북쪽 끝 0장! ★
  //   북쪽 베이 4(-17.1), 북쪽 베이 3(-9.7), 북쪽 베이 2(-2.4), 기준 3416(4.9),
  //   남쪽 베이 1(11.4), 엘베홀 앞(19.6), 남측 전환(25.0), 남쪽 베이 2(27.9), 베이 3(35.0), 베이 4(42.2), 남쪽 끝 서비스 앞(49.4)
  const rugZs = [-17.10, -9.70, -2.40, 4.90, 11.40, 19.60, 25.00, 27.90, 35.00, 42.20, 49.40];
  rugZs.forEach((rz) => {
    const rug = new THREE.Mesh(sharedRugPlane, corrRugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(rz >= Z_HALL_S && rz <= Z_WIDE_S ? 9.68 : 9.49, 0.010, rz);
    z6Group.add(rug);
  });

  // 복도 양측 하강 몰딩 & 밝은 선형 간접등 슬롯 (홀 개구부 동쪽만 비움)
  const addCorridorCoveSegment = (z1, z2, eastOpen = false) => {
    const len = z2 - z1, zc = (z1 + z2) / 2;
    addBox(0.37, H_COFF - H_SOFFIT, len, ceilMat, 8.545, H_SOFFIT + 0.11, zc, z6Group, false, false);
    addBox(0.024, 0.036, len, coveGlowMat, 8.742, H_SOFFIT + 0.08, zc, z6Group, false, false);
    if (!eastOpen) {
      addBox(0.32, H_COFF - H_SOFFIT, len, ceilMat, 10.42, H_SOFFIT + 0.11, zc, z6Group, false, false);
      addBox(0.024, 0.036, len, coveGlowMat, 10.248, H_SOFFIT + 0.08, zc, z6Group, false, false);
    }
  };
  addCorridorCoveSegment(Z_CORR_N, Z_HALL_N, false);
  addCorridorCoveSegment(Z_HALL_N, Z_WIDE_S, true);
  addCorridorCoveSegment(Z_WIDE_S, Z_CORR_S, false);

  // 구역별 가로 천장 보 (각 베이 경계선 — 양측 소핏 사이 정확 끼움 -> 겹침 0.000mm!)
  [-22.2, -18.8, -15.4, -11.6, -7.8, -4.0, -0.8, 3.10, 6.26, Z_SB1_N, Z_SB1_S, Z_HALL_N, Z_HALL_S, Z_WIDE_S, 29.6, 33.2, 36.8, 40.4, 44.0, Z_SVC_S1].forEach((bz) => {
    addBox(1.50, H_COFF - H_SOFFIT, 0.24, ceilMat, 9.49, H_SOFFIT + 0.11, bz, z6Group, false, false);
  });

  // 홀 앞 복도 천장: 사진 1000014825 그대로 2×2 검정 사각 스포트라이트 4구 + 홀 입구 백라이트 헤더 빔 + 검정 돔 CCTV!
  const spotBulbMat = new THREE.MeshBasicMaterial({ color: 0xfff5dc });
  [[9.15, 18.4], [9.85, 18.4], [9.15, 21.2], [9.85, 21.2]].forEach(([sx, sz]) => {
    addBox(0.14, 0.02, 0.14, blackBezelMat, sx, H_COFF - 0.012, sz, z6Group, false, false);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.014, 20), spotBulbMat);
    b.position.set(sx, H_COFF - 0.020, sz);
    z6Group.add(b);
  });
  addBox(0.10, 0.22, Z_HALL_S - Z_HALL_N, ceilMat, X_E_COR - 0.05, H_SOFFIT + 0.11, (Z_HALL_N + Z_HALL_S) / 2, z6Group, false, false);
  addBox(0.05, 0.03, Z_HALL_S - Z_HALL_N - 0.2, coveGlowMat, X_E_COR - 0.04, H_SOFFIT - 0.015, (Z_HALL_N + Z_HALL_S) / 2, z6Group, false, false);

  // ★ 사진 1000014825 오른쪽(서벽): 천장 돔 CCTV + 가로 호실 안내판 + 숨은 점검문 + 하단 청록 비상유도등! ★
  const cctvBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.035, 24), ceilMat);
  cctvBase.position.set(8.88, H_COFF - 0.018, 21.65);
  z6Group.add(cctvBase);
  const cctvDome = new THREE.Mesh(new THREE.SphereGeometry(0.055, 24, 16), blackBezelMat);
  cctvDome.position.set(8.88, H_COFF - 0.048, 21.65);
  z6Group.add(cctvDome);
  registerInteractable(cctvDome, {
    id: "corridor_hall_cctv",
    getPrompt: () => "34층 엘리베이터 홀 앞 돔 CCTV 확인",
    onInteract: () => ({ sfx: "beep", toast: "📹 [34층 복도 CCTV] 엘리베이터 홀 출입자를 실시간 녹화 중입니다." })
  });
  const dirSign = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.17), dirSignMat);
  dirSign.rotation.y = Math.PI / 2;
  dirSign.position.set(X_W_COR + 0.016, 1.56, 20.30);
  z6Group.add(dirSign);
  addHiddenServicePanel(X_W_COR, 21.45, +1, 0.90, 2.18);
  addBox(0.022, 0.22, 0.14, cyanExitMat, X_W_COR + 0.014, 0.36, 21.75, z6Group, false, false);

  // =========================================================================
  // 2. 객실문 · 명판 · 벽면 빌더 (사진 1000014818~14826 1:1 재현!)
  // =========================================================================
  function buildRoomPlaqueSet(roomNum, wallX, zPos, faceDirX, interactive = false) {
    const g = new THREE.Group();
    g.position.set(wallX, 0, zPos);
    z6Group.add(g);

    const frame = new THREE.Mesh(sharedPlaqueFrame, darkTrimMat);
    frame.position.set(faceDirX * 0.014, 1.54, 0);
    g.add(frame);

    const pTex = makeRoomPlaqueTex(roomNum);
    const pFace = new THREE.Mesh(sharedPlaqueFace, new THREE.MeshStandardMaterial({
      map: pTex, emissive: WARM_LIT, emissiveMap: pTex, emissiveIntensity: 0.65, roughness: 0.4
    }));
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
      const bellMeta = {
        id: `doorbell_${roomNum}`,
        getPrompt: () => `${roomNum}호 파란 LED 초인종 누르기`,
        onInteract: () => ({
          sfx: "chime",
          toast: roomNum === 3416
            ? "🔔 [3416호 초인종] 띵-동 ♪ (파란 LED가 깜빡입니다.)"
            : `🔔 [${roomNum}호 초인종] 띵-동 ♪ (안에서 아무 응답이 없습니다.)`
        })
      };
      registerInteractable(bellPlate, bellMeta);
      registerInteractable(bellLed, bellMeta);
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

  // 유연한 복도 벽 세그먼트 생성기 (flat / empty_bay / alcove_custom)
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
        addBox(0.02, 0.10, len, darkTrimMat, xWall + dir * 0.012, 0.052, zc);
      } else if (seg.type === "bay") {
        // 양쪽 꺾임 벽 (skipN / skipS로 끝벽이나 개구부와 매끄럽게 연결)
        if (!seg.skipN) addTiledWall(0.24, H, 0.06, corrWallMat, (xAlc + xCor) / 2, H / 2, seg.z1);
        if (!seg.skipS) addTiledWall(0.24, H, 0.06, corrWallMat, (xAlc + xCor) / 2, H / 2, seg.z2);
        if (!seg.noBackWall) {
          addTiledWall(0.04, H, len + 0.02, corrWallMat, xAlc + (isW ? 0.01 : 0.04), H / 2, zc);
          addBox(0.02, 0.10, len, darkTrimMat, xAlc + (isW ? 0.036 : -0.012), 0.052, zc);
        }
        if (seg.doors) {
          seg.doors.forEach((d) => {
            buildLockedGuestDoor(d.room, xAlc + (isW ? 0.02 : -0.02), d.z, dir, d.plaqueOff, d.interactive);
          });
        }
        if (seg.hiddenZ !== undefined) {
          addHiddenServicePanel(xAlc + (isW ? 0.03 : 0.01), seg.hiddenZ, dir);
        }
      }
    });
  }

  // [서벽 전체: Z = -24.40 .. +52.60]
  buildCorridorWallRun("west", [
    { type: "bay",  z1: Z_CORR_N, z2: -22.20, skipN: true }, // 북측 막다른 끝 서벽 (사진 14822 좌측!)
    { type: "flat", z1: -22.20,   z2: -18.80 },              // 좁은 통로 N4
    { type: "bay",  z1: -18.80,   z2: -15.40, doors: [{ room: 3412, z: -16.15, plaqueOff: -0.78, interactive: true }] }, // 북측 베이 4 (사진 14821 좌측!)
    { type: "flat", z1: -15.40,   z2: -11.60 },              // 좁은 통로 N3
    { type: "bay",  z1: -11.60,   z2:  -7.80, doors: [{ room: 3414, z: -10.85, plaqueOff: +0.78, interactive: true }] }, // 북측 베이 3 (사진 14820 좌측!)
    { type: "flat", z1:  -7.80,   z2:  -4.00 },              // 좁은 통로 N2
    { type: "bay",  z1:  -4.00,   z2:  -0.80 },              // 북측 베이 2 (사진 14819 좌측: 평벽!)
    { type: "flat", z1:  -0.80,   z2: Z_ALC_N },             // 좁은 통로 N1
    // (기준 3416 알코브 Z=3.10..5.66 별도 배치)
    { type: "flat", z1: Z_ALC_S,  z2: Z_SB1_N },             // 좁은 통로 S1
    // ★ 남측 베이 1 (사진 1000014824 우측): 3418호 알코브! ★
    { type: "bay",  z1: Z_SB1_N,  z2: Z_SB1_S, doors: [{ room: 3418, z: 10.50, plaqueOff: +0.80, interactive: true }] },
    { type: "flat", z1: Z_SB1_S,  z2: Z_WIDE_S },            // 좁은 통로 S2 + 엘베홀 맞은편 서벽 (CCTV/안내판/유도등)
    // ★ 남측 베이 2 (사진 1000014826 우측): 3420호 + 숨은 점검문! ★
    { type: "bay",  z1: Z_WIDE_S, z2: 29.60, doors: [{ room: 3420, z: 26.95, plaqueOff: +0.78, interactive: true }], hiddenZ: 28.75 },
    { type: "flat", z1: 29.60,    z2: 33.20 },               // 좁은 통로 S3
    { type: "bay",  z1: 33.20,    z2: 36.80, doors: [{ room: 3422, z: 34.10, plaqueOff: +0.78 }], hiddenZ: 35.90 },
    { type: "flat", z1: 36.80,    z2: 40.40 },               // 좁은 통로 S4
    { type: "bay",  z1: 40.40,    z2: 44.00, doors: [{ room: 3424, z: 41.30, plaqueOff: +0.78 }] },
    { type: "flat", z1: 44.00,    z2: 47.20 },               // 좁은 통로 S5
    // ★ 남측 끝 마지막 객실 3426호 (맞은편 화물·비상 엘베 & 쓰레기 수거실 바로 앞!) ★
    { type: "bay",  z1: 47.20,    z2: 50.80, doors: [{ room: 3426, z: 48.20, plaqueOff: +0.78, interactive: true }] },
    { type: "flat", z1: 50.80,    z2: Z_CORR_S }
  ]);

  // 3416호 알코브 (Z = 3.10..5.66, X >= 8.40 엄수!)
  addTiledWall(0.24, H, 0.06, corrWallMat, (X_W_ALC + X_W_COR) / 2, H / 2, Z_ALC_N);
  addTiledWall(0.24, H, 0.06, corrWallMat, (X_W_ALC + X_W_COR) / 2, H / 2, Z_ALC_S);
  addTiledWall(0.04, H, 1.40, corrWallMat, X_W_ALC + 0.01, H / 2, 3.80);
  addTiledWall(0.04, H, 0.16, corrWallMat, X_W_ALC + 0.01, H / 2, 5.58);
  addTiledWall(0.04, H - DOOR_H, 1.02, corrWallMat, X_W_ALC + 0.01, DOOR_H + (H - DOOR_H) / 2, 5.00);
  addBox(0.02, 0.10, 1.40, darkTrimMat, X_W_ALC + 0.036, 0.052, 3.80);
  addBox(0.02, 0.10, 0.16, darkTrimMat, X_W_ALC + 0.036, 0.052, 5.58);
  addBox(0.05, DOOR_H, 0.06, darkTrimMat, X_W_ALC + 0.02, DOOR_H / 2, 4.48);
  addBox(0.05, DOOR_H, 0.06, darkTrimMat, X_W_ALC + 0.02, DOOR_H / 2, 5.52);
  addBox(0.05, 0.06, 1.10, darkTrimMat, X_W_ALC + 0.02, DOOR_H + 0.02, 5.00);
  buildRoomPlaqueSet(3416, X_W_ALC + 0.03, 4.20, +1, true);

  // [동벽 전체: Z = -24.40 .. +52.60]
  const S_SVC_DOOR_Z1 = 48.58, S_SVC_DOOR_Z2 = 50.22; // 남측 끝 1.64m 양문 서비스 입구
  const STAFF_DOOR_Z1 = 10.75, STAFF_DOOR_Z2 = 11.87; // 3418호 맞은편 1.12m 직원·비상계단 큰 문!

  buildCorridorWallRun("east", [
    // ★ 북측 막다른 끝 동벽 (사진 1000014822 우측): 화물엘베 없음! 마지막 객실 3409호 1개! ★
    { type: "bay",  z1: Z_CORR_N, z2: -22.20, skipN: true, doors: [{ room: 3409, z: -22.95, plaqueOff: -0.92, interactive: true }] },
    { type: "flat", z1: -22.20,   z2: -18.80 },              // 좁은 통로 N4 (빨간 발신기·소화전)
    { type: "bay",  z1: -18.80,   z2: -15.40, hiddenZ: -17.10 }, // 북측 베이 4 (사진 14821 우측: 숨은 점검문!)
    { type: "flat", z1: -15.40,   z2: -11.60 },              // 좁은 통로 N3
    // ★ 북측 베이 3 (사진 1000014820 우측): 객실 2개(3411 & 3413) + 사이 숨은 점검문! ★
    { type: "bay",  z1: -11.60,   z2:  -7.80, doors: [
        { room: 3411, z: -10.95, plaqueOff: +0.72, interactive: true },
        { room: 3413, z:  -8.45, plaqueOff: -0.72, interactive: true }
      ], hiddenZ: -9.70 },
    { type: "flat", z1:  -7.80,   z2:  -4.00 },              // 좁은 통로 N2
    { type: "bay",  z1:  -4.00,   z2:  -0.80, hiddenZ: -2.40 }, // 북측 베이 2 (사진 14819 우측: 숨은 점검문!)
    { type: "flat", z1:  -0.80,   z2: Z_ALC_N },             // 좁은 통로 N1 (청록 하단 유도등)
    // 기준 3415호 알코브 (사진 14818 우측!)
    { type: "bay",  z1: Z_ALC_N,  z2: Z_ALC3415_S, doors: [{ room: 3415, z: 5.00, plaqueOff: +0.85, interactive: true }] },
    { type: "flat", z1: Z_ALC3415_S, z2: Z_SB1_N },          // 좁은 통로 S1 (사진 14823 좌측: 빨간 경보기·소화전!)
    // (남측 베이 1 동벽 Z=9.80..13.00: 3418호 맞은편 직원·비상계단 큰 문 구역 별도 정밀 배치!)
    { type: "flat", z1: Z_SB1_S,  z2: Z_HALL_N },            // 좁은 통로 S2 (사진 14560 좌측: 소화기/소화전!)
    // (중앙 그랜드 엘리베이터 홀 개구부 Z=16.20..23.40!)
    // (Z=23.40..24.80 제브라우 콘솔 벽면)
    { type: "flat", z1: Z_CONS_END, z2: Z_WIDE_S, xOverride: X_E_WIDE },
    // ★ 남측 베이 2 동벽 (사진 1000014826 좌측): 대형 흰색 가로 환기 그릴! ★
    { type: "bay",  z1: Z_WIDE_S, z2: 29.60 },
    { type: "flat", z1: 29.60,    z2: 33.20 },               // 좁은 통로 S3
    { type: "bay",  z1: 33.20,    z2: 36.80, doors: [{ room: 3421, z: 35.60, plaqueOff: -0.78 }] },
    { type: "flat", z1: 36.80,    z2: 40.40 },               // 좁은 통로 S4
    { type: "bay",  z1: 40.40,    z2: 44.00, doors: [{ room: 3423, z: 42.80, plaqueOff: -0.78 }], hiddenZ: 41.30 },
    { type: "flat", z1: 44.00,    z2: S_SVC_DOOR_Z1 },       // 좁은 통로 S5 ~ 남측 끝 서비스 양문 북단
    // (남측 끝 화물·비상 엘베 & 쓰레기 수거실 양문 개구부: 48.58 .. 50.22!)
    { type: "flat", z1: S_SVC_DOOR_Z2, z2: Z_CORR_S }
  ]);

  // 남측 베이 2 동벽(X_E_ALC = 10.58) 대형 흰색 가로 환기 그릴 (사진 1000014826 좌측!)
  addVentGrille(X_E_ALC - 0.015, 1.72, 27.90, 1.45, 0.62, 0.03, -Math.PI / 2);

  // 넓은 전환구간 꺾임 벽 + 벽면 점검 패널
  addTiledWall(X_E_WIDE - X_E_COR + 0.08, H, 0.08, corrWallMat, (X_E_COR + X_E_WIDE) / 2, H / 2, Z_WIDE_S);
  addBox(0.03, 0.65, 0.85, new THREE.MeshStandardMaterial({ color: 0xcfc4b0, emissive: 0x7c705e, emissiveIntensity: 0.4, roughness: 0.6 }), X_E_WIDE - 0.016, 1.55, 25.5, z6Group, false, false);

  // =========================================================================
  // 2-A. ★ 사진 1000014822 북측 막다른 끝벽 (좌측 대형 환기그릴·소형 루버·패널 / 우측 다크우드 비상계단문 + 청록 EXIT!) ★
  // =========================================================================
  addTiledWall(2.26, H, 0.12, corrWallMat, 9.49, H / 2, Z_CORR_N - 0.06);
  addBox(2.22, 0.10, 0.02, darkTrimMat, 9.49, 0.052, Z_CORR_N + 0.012);
  addVentGrille(8.98, 1.96, Z_CORR_N + 0.02, 1.02, 0.34, 0.03, 0);
  addVentGrille(9.26, 1.48, Z_CORR_N + 0.02, 0.30, 0.28, 0.03, 0);
  addBox(0.16, 0.20, 0.025, redFireMat, 8.82, 1.24, Z_CORR_N + 0.016, z6Group, false, false);
  // 우측 다크우드 비상계단 문 + 청록색 EXIT 유도등!
  const northStairDoor = addBox(0.92, 2.22, 0.05, darkWoodMat, 9.98, 1.11, Z_CORR_N + 0.025);
  addBox(0.05, 2.24, 0.06, darkTrimMat, 9.50, 1.12, Z_CORR_N + 0.025);
  addBox(0.05, 2.24, 0.06, darkTrimMat, 10.46, 1.12, Z_CORR_N + 0.025);
  addBox(1.00, 0.06, 0.06, darkTrimMat, 9.98, 2.25, Z_CORR_N + 0.025);
  addBox(0.14, 0.022, 0.05, chromeMat, 10.34, 1.02, Z_CORR_N + 0.065, z6Group, false, false);
  addBox(0.36, 0.18, 0.06, cyanExitMat, 9.52, 2.38, Z_CORR_N + 0.08, z6Group, false, false);
  registerInteractable(northStairDoor, {
    id: "north_end_stair_door",
    getPrompt: () => "북측 끝 비상계단 출입문 확인",
    onInteract: () => ({ sfx: "click", toast: "🚪 [34층 북측 비상계단] 경보 연동 잠금 상태입니다. (비상 시에만 개방)" })
  });

  // 남측 끝 마감벽 (Z = 52.60) + 비상구 문 + 청록 유도등
  addTiledWall(1.90, H, 0.12, corrWallMat, 9.49, H / 2, Z_CORR_S + 0.06);
  addBox(0.36, 0.16, 0.04, cyanExitMat, 9.49, 2.38, Z_CORR_S - 0.04, z6Group, false, false);
  addBox(0.96, 2.18, 0.05, darkWoodMat, 9.49, 1.09, Z_CORR_S - 0.03);

  // =========================================================================
  // 2-B. ★ 사진 1000014824: 3418호 맞은편 직원·비상계단 큰 문 + 내부 계단실 + 검정 커버 카트! ★
  // =========================================================================
  const serviceDoors = [];
  // 남측 베이 1 동벽(X=10.58): 꺾임 벽 + 문 양옆 벽 + 상단 인방 + 밝은 청록 EXIT 등!
  addTiledWall(0.24, H, 0.06, corrWallMat, (X_E_ALC + X_E_COR) / 2, H / 2, Z_SB1_N);
  addTiledWall(0.24, H, 0.06, corrWallMat, (X_E_ALC + X_E_COR) / 2, H / 2, Z_SB1_S);
  addTiledWall(0.05, H, STAFF_DOOR_Z1 - Z_SB1_N, corrWallMat, X_E_ALC + 0.025, H / 2, (Z_SB1_N + STAFF_DOOR_Z1) / 2);
  addTiledWall(0.05, H, Z_SB1_S - STAFF_DOOR_Z2, corrWallMat, X_E_ALC + 0.025, H / 2, (STAFF_DOOR_Z2 + Z_SB1_S) / 2);
  addTiledWall(0.05, H - DOOR_H, STAFF_DOOR_Z2 - STAFF_DOOR_Z1 + 0.04, corrWallMat, X_E_ALC + 0.025, DOOR_H + (H - DOOR_H) / 2, (STAFF_DOOR_Z1 + STAFF_DOOR_Z2) / 2);
  // 청록색 EXIT 유도등 (사진 1000014824 큰 문 남쪽 코너 위!)
  addBox(0.06, 0.18, 0.30, cyanExitMat, X_E_COR - 0.02, 2.36, 12.68, z6Group, false, false);
  // 큰 다크우드 문틀
  addBox(0.08, DOOR_H, 0.06, darkTrimMat, X_E_ALC + 0.02, DOOR_H / 2, STAFF_DOOR_Z1 - 0.02);
  addBox(0.08, DOOR_H, 0.06, darkTrimMat, X_E_ALC + 0.02, DOOR_H / 2, STAFF_DOOR_Z2 + 0.02);
  addBox(0.08, 0.06, 1.20, darkTrimMat, X_E_ALC + 0.02, DOOR_H + 0.025, (STAFF_DOOR_Z1 + STAFF_DOOR_Z2) / 2);

  // ★ 3418호 맞은편 개폐 가능 직원·비상계단 큰 문 (1.12m 폭, 안쪽 +X 계단실로 개방!) ★
  const staffCol = { minX: X_E_ALC - 0.04, maxX: X_E_ALC + 0.14, minZ: STAFF_DOOR_Z1, maxZ: STAFF_DOOR_Z2, disabled: false };
  colliders.push(staffCol);
  const staffPv = new THREE.Group();
  staffPv.position.set(X_E_ALC + 0.04, DOOR_H / 2, STAFF_DOOR_Z2 - 0.01); // 남쪽 경첩 -> 안쪽(+X)으로 개방!
  z6Group.add(staffPv);
  const sdw = STAFF_DOOR_Z2 - STAFF_DOOR_Z1 - 0.02; // 1.10m
  addBox(0.05, DOOR_H - 0.02, sdw, darkWoodMat, 0, 0, -sdw / 2, staffPv, false, true);
  addBox(0.04, 0.022, 0.14, chromeMat, -0.045, -0.10, -(sdw - 0.10), staffPv, false, false);
  addBox(0.04, 0.030, 0.62, steelMat, 0.045, -0.10, -sdw * 0.50, staffPv, false, false);
  const staffDoorSt = { pivot: staffPv, angle: 0, target: 0, maxAngle: -1.45, colBox: staffCol };
  serviceDoors.push(staffDoorSt);
  registerInteractable(staffPv, {
    id: "staff_stair_door_3418",
    getPrompt: () => Math.abs(staffDoorSt.target) > 0.2 ? "3418 맞은편 직원·비상계단 큰 문 닫기" : "3418 맞은편 직원·비상계단 큰 문 열기",
    onInteract: () => {
      const openNow = Math.abs(staffDoorSt.target) <= 0.2;
      staffDoorSt.target = openNow ? staffDoorSt.maxAngle : 0;
      return {
        sfx: "click",
        toast: openNow
          ? "🚪 [34층 직원·비상계단 개방] 3418호 맞은편 직원 전용 비상계단실입니다."
          : "🚪 직원·비상계단 문을 닫았습니다."
      };
    }
  });

  // 3418호 맞은편 비상계단실 내부 (X = 10.58 .. 13.00, Z = 10.00 .. 12.80 — 0.000mm 맞대기!)
  addTiledSlab(X_E_ALC, X_STAIR_E, 10.00, 12.80, 0.002, utilFloorMat, 1.0, 1.0, false);
  addTiledSlab(X_E_ALC, X_STAIR_E, 10.00, 12.80, H, utilCeilMat, 2.0, 2.0, true);
  addBox(0.28, 0.025, 1.10, utilFluorMat, 11.75, H - 0.015, 11.40, z6Group, false, false);
  addBox(X_STAIR_E - X_E_ALC, H, 0.10, utilWallMat, (X_E_ALC + X_STAIR_E) / 2, H / 2, 9.95);
  addBox(X_STAIR_E - X_E_ALC, H, 0.10, utilWallMat, (X_E_ALC + X_STAIR_E) / 2, H / 2, 12.85);
  addBox(0.10, H, 2.90, utilWallMat, X_STAIR_E + 0.05, H / 2, 11.40);
  // 비상계단 단차(5단 올라가는 계단 모형 + 철제 난간!)
  for (let s = 0; s < 5; s++) {
    addBox(0.30, 0.18 * (s + 1), 1.20, utilFloorMat, 11.65 + s * 0.28, 0.09 * (s + 1), 10.65, z6Group, false, true);
  }
  addBox(1.40, 0.04, 0.04, steelMat, 12.20, 1.35, 11.24, z6Group, false, false);
  colliders.push(
    { minX: X_E_ALC, maxX: X_STAIR_E + 0.2, minZ: 9.85, maxZ: 10.12 },
    { minX: X_E_ALC, maxX: X_STAIR_E + 0.2, minZ: 12.68, maxZ: 12.95 },
    { minX: 11.50, maxX: X_STAIR_E + 0.3, minZ: 10.00, maxZ: 11.30 },
    { minX: X_STAIR_E - 0.10, maxX: X_STAIR_E + 0.3, minZ: 10.00, maxZ: 12.85 }
  );

  // ★ 사진 1000014824 좌측 앞 검정 커버 씌운 룸서비스 카트 (실사 모드 소품!) ★
  const coverCartG = new THREE.Group();
  coverCartG.position.set(10.30, 0, 10.22);
  z6ClutterGroup.add(coverCartG);
  addBox(0.50, 0.06, 0.86, boxBrownMat, 0, 0.07, 0, coverCartG);
  addRounded(0.44, 1.24, 0.78, 0.04, trashBagMat, 0, 0.72, 0, coverCartG);

  // =========================================================================
  // 2-C. 복도 안전 설비 (실사 위치 1:1!)
  // =========================================================================
  // 북측 N1 동벽 하단 청록 유도등 (사진 14818!) + 남측 S3/S4 청록 유도등
  [1.60, 38.6].forEach((ez) => {
    addBox(0.022, 0.22, 0.14, cyanExitMat, X_E_COR - 0.015, 0.36, ez, z6Group, false, false);
  });
  // 빨간 화재 발신기 & 매립 소화전 함 3곳: 북측 N4(-20.50, 사진 14821), 남측 S1(7.90, 사진 14823), 남측 S2(14.60, 사진 14560), 남측 S3(31.40, 사진 14826)!
  [-20.50, 7.90, 14.60, 31.40].forEach((fz, idx) => {
    const al = addBox(0.04, 0.14, 0.11, redFireMat, X_E_COR - 0.024, 1.72, fz);
    addBox(0.02, 0.12, 0.09, blackBezelMat, X_E_COR - 0.014, 0.78, fz, z6Group, false, false);
    addBox(0.035, 0.56, 0.34, steelMat, X_E_COR - 0.018, 0.36, fz, z6Group, false, false);
    addBox(0.042, 0.44, 0.24, darkWoodMat, X_E_COR - 0.024, 0.36, fz, z6Group, false, false);
    if (idx === 1) {
      registerInteractable(al, {
        id: "corridor_fire_alarm",
        getPrompt: () => "34층 복도 화재경보기 & 소화전 함 확인",
        onInteract: () => ({ sfx: "beep", toast: "🧯 [34층 소화전 & 발신기] 정상 대기 중 (유리 덮개가 닫혀 있습니다)." })
      });
    }
  });

  // =========================================================================
  // 3. ★ 남측 맨 끝 왼쪽(동벽): 문 두 개짜리 화물·비상 엘리베이터 & 쓰레기 수거 공간! (Z = 47.20 .. 51.60) ★
  // =========================================================================
  const serviceElevators = [];
  {
    const z1 = Z_SVC_S1, z2 = Z_SVC_S2;
    const zMid = (z1 + z2) / 2; // 49.40
    const wX = X_SVC_E - X_E_COR; // 4.86m
    const xMid = (X_SVC_E + X_E_COR) / 2;
    const doorMidZ = (S_SVC_DOOR_Z1 + S_SVC_DOOR_Z2) / 2;
    const doorW = S_SVC_DOOR_Z2 - S_SVC_DOOR_Z1; // 1.64m

    addTiledSlab(X_E_COR, X_SVC_E, z1, z2, 0.002, utilFloorMat, 1.0, 1.0, false);
    addTiledSlab(X_E_COR, X_SVC_E, z1, z2, H, utilCeilMat, 2.0, 2.0, true);
    addBox(0.05, 0.006, doorW, steelMat, X_E_COR + 0.02, 0.005, doorMidZ, z6Group, false, true);
    [-1.05, 1.05].forEach((oz) => {
      addBox(0.32, 0.025, 1.15, utilFluorMat, xMid, H - 0.015, zMid + oz, z6Group, false, false);
    });

    addBox(wX, H, 0.12, utilWallMat, xMid, H / 2, z1 - 0.06);
    addBox(wX, H, 0.12, utilWallMat, xMid, H / 2, z2 + 0.06);
    addTiledWall(0.05, H - DOOR_H, doorW + 0.04, corrWallMat, X_E_COR + 0.025, DOOR_H + (H - DOOR_H) / 2, doorMidZ);
    addBox(0.04, H - DOOR_H, doorW + 0.04, utilWallMat, X_E_COR + 0.07, DOOR_H + (H - DOOR_H) / 2, doorMidZ);
    addBox(0.04, H, S_SVC_DOOR_Z1 - z1, utilWallMat, X_E_COR + 0.08, H / 2, (z1 + S_SVC_DOOR_Z1) / 2);
    addBox(0.04, H, z2 - S_SVC_DOOR_Z2, utilWallMat, X_E_COR + 0.08, H / 2, (S_SVC_DOOR_Z2 + z2) / 2);

    addBox(0.10, DOOR_H, 0.055, darkTrimMat, X_E_COR + 0.03, DOOR_H / 2, S_SVC_DOOR_Z1 - 0.02);
    addBox(0.10, DOOR_H, 0.055, darkTrimMat, X_E_COR + 0.03, DOOR_H / 2, S_SVC_DOOR_Z2 + 0.02);
    addBox(0.10, 0.055, doorW + 0.10, darkTrimMat, X_E_COR + 0.03, DOOR_H + 0.025, doorMidZ);
    const signPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.11), staffSignMat);
    signPlane.rotation.y = -Math.PI / 2;
    signPlane.position.set(X_E_COR - 0.008, 1.66, S_SVC_DOOR_Z1 - 0.24);
    z6Group.add(signPlane);

    // 문 두 개짜리 양문 방화문 (좌/우 독립 개폐!)
    [
      { side: "l", hingeZ: S_SVC_DOOR_Z1 + 0.01, sign: +1, colZ1: S_SVC_DOOR_Z1, colZ2: doorMidZ, lbl: "남측 끝 서비스 양문 (좌)" },
      { side: "r", hingeZ: S_SVC_DOOR_Z2 - 0.01, sign: -1, colZ1: doorMidZ, colZ2: S_SVC_DOOR_Z2, lbl: "남측 끝 서비스 양문 (우)" }
    ].forEach(({ side, hingeZ, sign, colZ1, colZ2, lbl }) => {
      const colBox = { minX: X_E_COR - 0.04, maxX: X_E_COR + 0.14, minZ: colZ1, maxZ: colZ2, disabled: false };
      colliders.push(colBox);
      const pv = new THREE.Group();
      pv.position.set(X_E_COR + 0.05, DOOR_H / 2, hingeZ);
      z6Group.add(pv);
      const lw = doorW / 2 - 0.015;
      addBox(0.046, DOOR_H - 0.02, lw, svcDoorMat, 0, 0, sign * (lw / 2), pv, false, true);
      addBox(0.052, 0.34, lw - 0.04, steelMat, 0, -DOOR_H / 2 + 0.19, sign * (lw / 2), pv, false, false);
      addBox(0.052, 0.62, 0.14, new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.15, metalness: 0.4 }), 0, 0.36, sign * (lw - 0.18), pv, false, false);
      addBox(0.036, 0.024, 0.14, chromeMat, -0.04, -0.10, sign * (lw - 0.10), pv, false, false);
      addBox(0.036, 0.024, 0.44, steelMat, 0.04, -0.10, sign * (lw * 0.52), pv, false, false);

      const st = { pivot: pv, angle: 0, target: 0, maxAngle: sign * 1.42, colBox };
      serviceDoors.push(st);
      registerInteractable(pv, {
        id: `svc_door_south_${side}`,
        getPrompt: () => Math.abs(st.target) > 0.2 ? `${lbl} 닫기` : `${lbl} 열기 (화물·비상 엘베 & 쓰레기 수거실)`,
        onInteract: () => {
          const openNow = Math.abs(st.target) <= 0.2;
          st.target = openNow ? st.maxAngle : 0;
          return {
            sfx: "click",
            toast: openNow
              ? "🚪 [남측 끝 서비스 홀 개방] 화물용·비상용 엘리베이터와 쓰레기 수거 공간입니다."
              : `🚪 ${lbl}을(를) 닫았습니다.`
          };
        }
      });
    });

    // 동벽 (X = 15.20): ① 대형 화물용 엘리베이터 + ② 비상·직원용 엘리베이터
    const fZ = zMid - 0.92, eZ = zMid + 1.04;
    addBox(0.18, H, (fZ - 0.75) - z1, utilWallMat, X_SVC_E + 0.09, H / 2, (z1 + (fZ - 0.75)) / 2);
    addBox(0.18, H, (eZ - 0.55) - (fZ + 0.75), utilWallMat, X_SVC_E + 0.09, H / 2, ((fZ + 0.75) + (eZ - 0.55)) / 2);
    addBox(0.18, H, z2 - (eZ + 0.55), utilWallMat, X_SVC_E + 0.09, H / 2, ((eZ + 0.55) + z2) / 2);

    const buildSvcElev = (ez, ew, eh, isFreight, elevKey) => {
      addBox(0.22, eh + 0.14, 0.14, steelMat, X_SVC_E - 0.02, (eh + 0.14) / 2, ez - ew / 2 - 0.07);
      addBox(0.22, eh + 0.14, 0.14, steelMat, X_SVC_E - 0.02, (eh + 0.14) / 2, ez + ew / 2 + 0.07);
      addBox(0.22, 0.14, ew, steelMat, X_SVC_E - 0.02, eh + 0.07, ez);
      addBox(0.18, H - (eh + 0.14), ew + 0.28, utilWallMat, X_SVC_E + 0.09, eh + 0.14 + (H - (eh + 0.14)) / 2, ez);

      const sMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.22), isFreight ? freightSignMat : emgElevSignMat);
      sMesh.rotation.y = -Math.PI / 2;
      sMesh.position.set(X_SVC_E - 0.135, eh + 0.22, ez);
      z6Group.add(sMesh);

      const cabD = 1.65, cabX = X_SVC_E + cabD / 2 + 0.08;
      const cabWallM = new THREE.MeshStandardMaterial({ color: isFreight ? 0x64748b : 0x94a3b8, emissive: 0x334155, emissiveIntensity: 0.45, roughness: 0.42, metalness: 0.60 });
      addBox(cabD, 0.04, ew, utilFloorMat, cabX, 0.02, ez, z6Group, false, true);
      addBox(cabD, 0.04, ew, utilCeilMat, cabX, eh - 0.02, ez, z6Group, false, false);
      addBox(0.05, eh, ew, cabWallM, X_SVC_E + cabD + 0.07, eh / 2, ez, z6Group, false, true);
      addBox(cabD, eh, 0.05, cabWallM, cabX, eh / 2, ez - ew / 2 + 0.02, z6Group, false, true);
      addBox(cabD, eh, 0.05, cabWallM, cabX, eh / 2, ez + ew / 2 - 0.02, z6Group, false, true);
      addBox(0.95, 0.02, 0.55, utilFluorMat, cabX, eh - 0.05, ez, z6Group, false, false);
      if (isFreight) addBox(0.06, 0.14, ew - 0.10, boxBrownMat, X_SVC_E + cabD + 0.02, 0.95, ez, z6Group, false, false);

      const leafW = ew / 2;
      const lMesh = new THREE.Mesh(new THREE.BoxGeometry(0.036, eh, leafW), freightDoorMat);
      const rMesh = new THREE.Mesh(new THREE.BoxGeometry(0.036, eh, leafW), freightDoorMat);
      lMesh.position.set(X_SVC_E + 0.03, eh / 2, ez - leafW / 2);
      rMesh.position.set(X_SVC_E + 0.03, eh / 2, ez + leafW / 2);
      z6Group.add(lMesh, rMesh);
      if (isFreight) {
        addBox(0.046, 0.08, leafW - 0.04, rubberBumperMat, 0, -0.35, 0, lMesh, false, false);
        addBox(0.046, 0.08, leafW - 0.04, rubberBumperMat, 0, -0.35, 0, rMesh, false, false);
      }
      const st = { id: elevKey, lMesh, rMesh, ez, leafW, open: 0, target: 0 };
      serviceElevators.push(st);
      return st;
    };

    const freightSt = buildSvcElev(fZ, 1.50, 2.34, true, "svc_freight_south");
    const emgSt = buildSvcElev(eZ, 1.10, 2.24, false, "svc_emg_south");

    const midElevZ = (fZ + 0.75 + eZ - 0.55) / 2;
    const svcPanel = addBox(0.03, 0.34, 0.14, steelMat, X_SVC_E - 0.015, 1.22, midElevZ);
    const svcBtnUp = addBox(0.04, 0.08, 0.07, new THREE.MeshBasicMaterial({ color: 0xfde047 }), X_SVC_E - 0.025, 1.29, midElevZ);
    const svcBtnDn = addBox(0.04, 0.08, 0.07, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }), X_SVC_E - 0.025, 1.15, midElevZ);

    const fMeta = {
      id: "svc_call_freight_south",
      getPrompt: () => freightSt.target > 0.1 ? "화물용 엘리베이터 문 닫기" : "화물용 엘리베이터 호출 (▲/▼)",
      onInteract: () => {
        freightSt.target = freightSt.target > 0.1 ? 0.0 : 0.88;
        return { sfx: "chime", toast: freightSt.target > 0.1 ? "🛗 [화물용 엘리베이터] 덜컹— ♪ 대형 화물용 문이 열립니다!" : "🛗 화물용 엘리베이터 문이 닫힙니다." };
      }
    };
    const eMeta = {
      id: "svc_call_emg_south",
      getPrompt: () => emgSt.target > 0.1 ? "비상·직원용 엘리베이터 문 닫기" : "비상·직원용 엘리베이터 호출",
      onInteract: () => {
        emgSt.target = emgSt.target > 0.1 ? 0.0 : 0.88;
        return { sfx: "chime", toast: emgSt.target > 0.1 ? "🛗 [비상·직원용 엘리베이터] 띵— ♪ 비상·직원용 문이 열립니다!" : "🛗 비상·직원용 엘리베이터 문이 닫힙니다." };
      }
    };
    registerInteractable(svcBtnUp, fMeta);
    registerInteractable(svcPanel, fMeta);
    registerInteractable(svcBtnDn, eMeta);

    // 쓰레기 & 하우스키핑 수거 코너
    const trashZ = z1 + 0.42;
    [[11.35, binGreyMat], [12.02, binBlueMat], [12.69, binGreenMat]].forEach(([bx, bMat], idx) => {
      const binG = new THREE.Group();
      binG.position.set(bx, 0, trashZ);
      z6Group.add(binG);
      addRounded(0.54, 0.78, 0.56, 0.03, bMat, 0, 0.45, 0, binG);
      addRounded(0.58, 0.06, 0.60, 0.02, rubberBumperMat, 0, 0.86, 0, binG);
      [-0.22, 0.22].forEach((wx) => {
        const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.035, 24), rubberBumperMat);
        wh.rotation.z = Math.PI / 2;
        wh.position.set(wx, 0.06, -0.22);
        binG.add(wh);
      });
      if (idx === 0) {
        registerInteractable(binG, {
          id: "svc_trash_south",
          getPrompt: () => "남측 서비스실 쓰레기·분리수거함 조사",
          onInteract: () => ({ sfx: "click", toast: "🗑️ [쓰레기 수거 공간] 대형 분리수거함 3개와 검은 쓰레기 봉투가 쌓여 있습니다. (본편 핵심 증거 슬롯!)" })
        });
      }
    });
    const bagZ = z2 - 0.42;
    [[11.30, 0.22], [11.72, 0.25], [11.50, 0.19]].forEach(([bx, r], i) => {
      const bag = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), trashBagMat);
      bag.scale.set(1.0, 0.92, 0.95);
      bag.position.set(bx, r * 0.88, bagZ - (i === 2 ? 0.28 : 0));
      z6Group.add(bag);
    });
    addBox(0.95, 0.04, 0.52, steelMat, 12.75, 0.16, bagZ, z6Group, false, true);
    addBox(0.95, 0.04, 0.52, steelMat, 12.75, 0.62, bagZ, z6Group, false, true);
    addBox(0.95, 0.04, 0.52, steelMat, 12.75, 1.04, bagZ, z6Group, false, true);
    [[12.30, bagZ - 0.23], [13.20, bagZ - 0.23], [12.30, bagZ + 0.23], [13.20, bagZ + 0.23]].forEach(([px, pz]) => {
      addBox(0.03, 1.02, 0.03, steelMat, px, 0.55, pz, z6Group, false, false);
    });
    addBox(0.42, 0.34, 0.36, boxBrownMat, 12.55, 0.35, bagZ, z6Group, false, true);
    addBox(0.38, 0.28, 0.34, boxBrownMat, 12.95, 0.78, bagZ, z6Group, false, true);

    colliders.push(
      { minX: X_E_COR, maxX: X_SVC_E + 0.3, minZ: z1 - 0.2, maxZ: z1 + 0.10 },
      { minX: X_E_COR, maxX: X_SVC_E + 0.3, minZ: z2 - 0.10, maxZ: z2 + 0.2 },
      { minX: X_SVC_E - 0.12, maxX: X_SVC_E + 0.4, minZ: z1, maxZ: z2 },
      { minX: X_E_COR - 0.04, maxX: X_E_COR + 0.12, minZ: z1, maxZ: S_SVC_DOOR_Z1 },
      { minX: X_E_COR - 0.04, maxX: X_E_COR + 0.12, minZ: S_SVC_DOOR_Z2, maxZ: z2 },
      { minX: 11.02, maxX: 13.02, minZ: z1, maxZ: z1 + 0.76 },
      { minX: 11.02, maxX: 13.30, minZ: z2 - 0.76, maxZ: z2 }
    );
  }

  // =========================================================================
  // 4. 그랜드 대리석 엘리베이터 홀 (깊이 8.00m × 폭 7.20m × 3.12m, X=10.34..18.34, Z=16.20..23.40)
  // =========================================================================
  const hallW = X_HALL_E - X_E_COR;
  const hallD = Z_HALL_S - Z_HALL_N;
  const hallMidX = (X_HALL_E + X_E_COR) / 2;
  const hallMidZ = (Z_HALL_S + Z_HALL_N) / 2; // 19.80

  addTiledSlab(X_E_COR, X_HALL_E + 0.04, Z_HALL_N, Z_HALL_S, 0.002, hallMarbleMat, 1.8, 1.8, false);

  const hRug = new THREE.Mesh(new THREE.PlaneGeometry(4.40, 3.70), hallRugMat);
  hRug.rotation.x = -Math.PI / 2;
  hRug.position.set(14.55, 0.010, hallMidZ);
  z6Group.add(hRug);

  addTiledSlab(X_E_COR, X_HALL_E + 0.04, Z_HALL_N, Z_HALL_S, H_HALL_COFF, ceilMat, 2.0, 2.0, true);
  const soffDrop = H_HALL_COFF - H;
  addBox(hallW, soffDrop, 0.55, ceilMat, hallMidX, H + soffDrop / 2, Z_HALL_N + 0.275, z6Group, false, false);
  addBox(hallW, soffDrop, 0.55, ceilMat, hallMidX, H + soffDrop / 2, Z_HALL_S - 0.275, z6Group, false, false);
  addBox(0.55, soffDrop, hallD - 1.10, ceilMat, X_HALL_E - 0.275, H + soffDrop / 2, hallMidZ, z6Group, false, false);
  addBox(0.55, soffDrop, hallD - 1.10, ceilMat, X_E_COR + 0.275, H + soffDrop / 2, hallMidZ, z6Group, false, false);
  addBox(hallW - 1.16, 0.04, 0.04, coveGlowMat, hallMidX, H + 0.08, Z_HALL_N + 0.57, z6Group, false, false);
  addBox(hallW - 1.16, 0.04, 0.04, coveGlowMat, hallMidX, H + 0.08, Z_HALL_S - 0.57, z6Group, false, false);
  addBox(0.04, 0.04, hallD - 1.16, coveGlowMat, X_HALL_E - 0.57, H + 0.08, hallMidZ, z6Group, false, false);
  addBox(0.04, 0.04, hallD - 1.16, coveGlowMat, X_E_COR + 0.57, H + 0.08, hallMidZ, z6Group, false, false);

  const hallDownMat = new THREE.MeshBasicMaterial({ color: 0xfff5dc });
  [12.0, 13.7, 15.4, 16.9].forEach((hx) => {
    [hallMidZ - 1.75, hallMidZ + 1.75].forEach((hz) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.015, 24), hallDownMat);
      b.position.set(hx, H_HALL_COFF - 0.012, hz);
      z6Group.add(b);
    });
  });

  function buildAmberLamp(x, y, z, tall = 0.46) {
    const lg = new THREE.Group();
    lg.position.set(x, y, z);
    z6Group.add(lg);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.036, 0.12, 24), chromeMat);
    stem.position.y = 0.06;
    lg.add(stem);
    addRounded(0.18, tall, 0.18, 0.012, amberLampMat, 0, 0.12 + tall / 2, 0, lg, false, false);
  }

  addTiledWall(0.12, H, 0.22, zebrawoodMat, 10.40, H / 2, Z_HALL_N + 0.11, 0.9, 0.5);
  addTiledWall(1.20, H, 0.18, creamStoneMat, 11.06, H / 2, Z_HALL_N + 0.09, 0.78, 0.72);
  addTiledWall(0.14, H, 0.22, zebrawoodMat, 11.73, H / 2, Z_HALL_N + 0.11, 0.9, 0.5);

  addTiledWall(0.12, H, 0.22, zebrawoodMat, 10.40, H / 2, Z_HALL_S - 0.11, 0.9, 0.5);
  addTiledWall(1.20, H, 0.18, creamStoneMat, 11.06, H / 2, Z_HALL_S - 0.09, 0.78, 0.72);
  addTiledWall(0.14, H, 0.22, zebrawoodMat, 11.73, H / 2, Z_HALL_S - 0.11, 0.9, 0.5);

  addTiledWall(0.68, H, 0.12, zebrawoodMat, 10.71, H / 2, Z_HALL_S + 0.06, 0.85, 0.5);
  addTiledWall(0.08, H, Z_CONS_END - Z_HALL_S, zebrawoodMat, X_E_WIDE + 0.04, H / 2, (Z_HALL_S + Z_CONS_END) / 2, 0.85, 0.5);
  addBox(0.025, 0.44, 0.46, steelMat, X_E_WIDE - 0.015, 1.48, Z_HALL_S + 0.95, z6Group, false, false);
  addBox(0.46, 0.82, 1.12, darkWoodMat, X_E_WIDE - 0.26, 0.41, Z_HALL_S + 0.68, z6Group, false, true);
  addBox(0.50, 0.035, 1.16, creamStoneMat, X_E_WIDE - 0.26, 0.835, Z_HALL_S + 0.68, z6Group, false, true);
  buildAmberLamp(X_E_WIDE - 0.26, 0.855, Z_HALL_S + 0.30, 0.42);
  const hallPhone = addBox(0.18, 0.06, 0.22, darkWoodMat, X_E_WIDE - 0.26, 0.88, Z_HALL_S + 0.78);
  registerInteractable(hallPhone, {
    id: "hall_house_phone",
    getPrompt: () => "34층 엘리베이터 홀 하우스 전화기 수화기 들기",
    onInteract: () => ({ sfx: "beep", toast: "☎️ [34층 홀 전화기] 프론트 데스크 연결 시도 중... 뚜— 뚜— (응답이 없습니다)" })
  });
  colliders.push({ minX: X_E_WIDE - 0.52, maxX: X_E_WIDE + 0.05, minZ: Z_HALL_S, maxZ: Z_HALL_S + 1.32 });

  // 4기 승객용 엘리베이터
  const elevatorDoors = [];
  let elevDownOpen = false;
  let elevUpOpen = false;
  const upLedMats = [];
  const downLedMats = [];

  function buildElevatorBank(wallZ, faceDirZ, bankId) {
    addTiledWall(0.68, H, 0.22, zebrawoodMat, 16.92, H / 2, wallZ, 0.85, 0.5);
    addTiledWall(1.08, H, 0.18, creamStoneMat, 17.80, H / 2, wallZ, 0.80, 0.72);

    [12.64, 15.74].forEach((ex, idx) => {
      const ew = 1.16, eh = 2.26;
      addBox(0.26, eh + 0.22, 0.26, blackMarbleMat, ex - ew / 2 - 0.13, (eh + 0.22) / 2, wallZ + faceDirZ * 0.04);
      addBox(0.26, eh + 0.22, 0.26, blackMarbleMat, ex + ew / 2 + 0.13, (eh + 0.22) / 2, wallZ + faceDirZ * 0.04);
      addBox(ew, 0.22, 0.26, blackMarbleMat, ex, eh + 0.11, wallZ + faceDirZ * 0.04);
      addTiledWall(ew + 0.52, H - (eh + 0.22), 0.22, zebrawoodMat, ex, eh + 0.22 + (H - (eh + 0.22)) / 2, wallZ + faceDirZ * 0.03, 0.85, 0.5);

      // ★ v19 실사 1:1 미쓰비시/롯데호텔 마호가니·골드 엘리베이터 내부 캐빈 (북측 1·2호기 직접 탑승 가능!) ★
      let doorCol = null;
      if (bankId === "north") {
        doorCol = { minX: ex - ew / 2 - 0.04, maxX: ex + ew / 2 + 0.04, minZ: wallZ - 0.14, maxZ: wallZ + 0.14, disabled: false };
        colliders.push(doorCol);
        // ★ v23 34F 북측 1·2호기 문지방 대리석 연결 바닥 (Z = 16.00 .. 16.22 -> 19cm 문턱 틈새 0%!) ★
        addTiledSlab(ex - ew / 2, ex + ew / 2, wallZ - 0.22, wallZ, 0.004, hallMarbleMat, 1.8, 1.8, false);
        const cab34 = buildLotteElevatorCabin(z6Group, tex, {
          x: ex, y: 0, z: wallZ - 1.02,
          rotY: 0, // 로컬 +Z(문)가 남쪽(+Z, 34F 홀 방향)을 향하도록!
          width: 1.84, depth: 1.66, height: 2.46,
          currentFloor: 34,
          cabinId: `elev_34f_${idx}`,
          registerInteractable,
          onOpenPanel: callbacks && callbacks.openElevatorPanel,
          onDoorOpen: callbacks && callbacks.onDoorOpen,
          onDoorClose: callbacks && callbacks.onDoorClose
        });
        if (!z6Group.userData.cabins34) z6Group.userData.cabins34 = [];
        z6Group.userData.cabins34[idx] = cab34;
        // 캐빈 3면 외벽 충돌체
        colliders.push(
          { minX: ex - 0.98, maxX: ex - 0.86, minZ: wallZ - 1.90, maxZ: wallZ },
          { minX: ex + 0.86, maxX: ex + 0.98, minZ: wallZ - 1.90, maxZ: wallZ },
          { minX: ex - 0.98, maxX: ex + 0.98, minZ: wallZ - 1.96, maxZ: wallZ - 1.80 }
        );
      } else {
        // 남측 2기는 외관 내부 장식용
        buildLotteElevatorCabin(z6Group, tex, {
          x: ex, y: 0, z: wallZ + 0.90,
          rotY: Math.PI,
          width: 1.84, depth: 1.66, height: 2.46,
          currentFloor: 34,
          cabinId: `elev_34f_s_${idx}`
        });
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

      elevatorDoors.push({ id: `${bankId}_${idx}`, lMesh, rMesh, ex, leafW, open: 0, target: 0, colBox: doorCol });
    });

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
    addBox(0.64, 0.008, 0.34, beigeBenchMat, midPierX, 0.008, wallZ + faceDirZ * 0.50, z6Group, false, true);

    const panelZ = wallZ + faceDirZ * 0.15;
    addBox(0.14, 0.36, 0.026, brassMat, midPierX, 1.22, panelZ);
    const upLedMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    const downLedMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    upLedMats.push(upLedMat);
    downLedMats.push(downLedMat);

    const upBtnBox = addBox(0.075, 0.095, 0.014, darkWoodMat, midPierX, 1.295, panelZ + faceDirZ * 0.015);
    const upTri = new THREE.Mesh(upTriGeom, upLedMat);
    upTri.rotation.y = faceDirZ > 0 ? 0 : Math.PI;
    upTri.position.set(midPierX, 1.295, panelZ + faceDirZ * 0.024);
    z6Group.add(upTri);

    const downBtnBox = addBox(0.075, 0.095, 0.014, darkWoodMat, midPierX, 1.145, panelZ + faceDirZ * 0.015);
    const downTri = new THREE.Mesh(downTriGeom, downLedMat);
    downTri.rotation.y = faceDirZ > 0 ? 0 : Math.PI;
    downTri.position.set(midPierX, 1.145, panelZ + faceDirZ * 0.024);
    z6Group.add(downTri);

    const upMeta = {
      id: `elev_call_up_${bankId}`,
      getPrompt: () => elevUpOpen ? "▲ 상행 엘리베이터 문 닫기" : "▲ 위로 가는 엘리베이터 호출 (35F~ 상층)",
      onInteract: () => {
        elevUpOpen = !elevUpOpen;
        if (elevatorDoors[1]) elevatorDoors[1].target = elevUpOpen ? 0.88 : 0.0;
        upLedMats.forEach((m) => m.color.setHex(elevUpOpen ? 0x38bdf8 : 0xfde68a));
        return { sfx: "chime", toast: elevUpOpen ? "🛗 [▲ 상행 호출] 띵— ♪ 북측 2번 엘리베이터(상층행) 문이 열립니다!" : "🛗 2번 엘리베이터 문이 닫힙니다." };
      }
    };
    const downMeta = {
      id: `elev_call_down_${bankId}`,
      getPrompt: () => elevDownOpen ? "▼ 하행 엘리베이터 문 닫기" : "▼ 아래로 가는 엘리베이터 호출 (1F 로비)",
      onInteract: () => {
        elevDownOpen = !elevDownOpen;
        if (elevatorDoors[0]) elevatorDoors[0].target = elevDownOpen ? 0.88 : 0.0;
        downLedMats.forEach((m) => m.color.setHex(elevDownOpen ? 0xf97316 : 0xfde68a));
        return { sfx: "chime", toast: elevDownOpen ? "🛗 [▼ 하행 호출] 띵— ♪ 북측 1번 엘리베이터(1F 로비행) 문이 열립니다!" : "🛗 1번 엘리베이터 문이 닫힙니다." };
      }
    };
    registerInteractable(upBtnBox, upMeta);
    registerInteractable(upTri, upMeta);
    registerInteractable(downBtnBox, downMeta);
    registerInteractable(downTri, downMeta);
  }

  buildElevatorBank(Z_HALL_N, +1, "north");
  buildElevatorBank(Z_HALL_S, -1, "south");

  // 동쪽 끝벽 (X = 18.34): 4.80m 대형 실시간 거울 + 3.20m 벤치 + 앰버 램프 2개
  addTiledWall(0.14, H, hallD + 0.2, corrWallMat, X_HALL_E + 0.07, H / 2, hallMidZ);
  addBox(0.02, 0.10, hallD, darkTrimMat, X_HALL_E - 0.012, 0.052, hallMidZ);
  addBox(0.048, 1.24, 5.02, darkTrimMat, X_HALL_E - 0.024, 1.90, hallMidZ);
  const hMir = createRealMirror(4.80, 1.06, { color: 0xe0e6ec, textureWidth: 384, textureHeight: 256, zone: "zone6", maxDist: 24.0 });
  hMir.rotation.y = -Math.PI / 2;
  hMir.position.set(X_HALL_E - 0.050, 1.90, hallMidZ);
  z6Group.add(hMir);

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
  // 5. 복도 외벽 충돌체 (3418호 맞은편 직원·비상계단문 & 남측 끝 서비스 양문 정확 개방!)
  // =========================================================================
  colliders.push(
    // 서벽 (X >= 8.40 엄수!)
    { minX: 8.40, maxX: X_W_COR + 0.04, minZ: Z_CORR_N - 0.3, maxZ: Z_ALC_N + 0.04 },
    { minX: 8.40, maxX: X_W_COR + 0.04, minZ: Z_ALC_S - 0.04, maxZ: Z_SB1_N + 0.04 },
    { minX: 8.40, maxX: X_W_ALC + 0.04, minZ: Z_SB1_N,        maxZ: Z_SB1_S },
    { minX: 8.40, maxX: X_W_COR + 0.04, minZ: Z_SB1_S - 0.04, maxZ: Z_CORR_S + 0.3 },
    // 동벽: 북쪽 끝(-24.40) ~ 남측 베이 1(직원·비상계단문 10.75..11.87 개방!) ~ 엘베홀(16.20..23.40 개방!) ~ 남측 끝 서비스 양문(48.58..50.22 개방!)
    { minX: X_E_ALC - 0.04, maxX: X_E_ALC + 0.4, minZ: Z_CORR_N - 0.3, maxZ: -22.20 },
    { minX: X_E_COR - 0.04, maxX: X_E_ALC + 0.4, minZ: -22.20,         maxZ: Z_ALC_N + 0.04 },
    { minX: X_E_ALC - 0.04, maxX: X_E_ALC + 0.4, minZ: Z_ALC_N,        maxZ: Z_ALC3415_S },
    { minX: X_E_COR - 0.04, maxX: X_E_ALC + 0.4, minZ: Z_ALC3415_S - 0.04, maxZ: Z_SB1_N + 0.04 },
    { minX: X_E_ALC - 0.04, maxX: X_E_ALC + 0.4, minZ: Z_SB1_N,        maxZ: STAFF_DOOR_Z1 },
    { minX: X_E_ALC - 0.04, maxX: X_E_ALC + 0.4, minZ: STAFF_DOOR_Z2,  maxZ: Z_SB1_S },
    { minX: X_E_COR - 0.04, maxX: X_E_ALC + 0.4, minZ: Z_SB1_S - 0.04, maxZ: Z_HALL_N + 0.22 },
    { minX: X_E_WIDE - 0.04, maxX: X_E_WIDE + 0.4, minZ: Z_HALL_S - 0.10, maxZ: Z_WIDE_S + 0.08 },
    { minX: X_E_COR - 0.04, maxX: X_E_WIDE + 0.4, minZ: Z_WIDE_S - 0.04, maxZ: S_SVC_DOOR_Z1 },
    { minX: X_E_COR - 0.04, maxX: X_E_ALC + 0.4, minZ: S_SVC_DOOR_Z2,  maxZ: Z_CORR_S + 0.3 },
    // 북/남 끝 마감벽 & 중앙 엘베홀 북/남벽
    { minX: 8.40, maxX: 10.70, minZ: Z_CORR_N - 0.3, maxZ: Z_CORR_N + 0.14 },
    { minX: 8.40, maxX: 10.70, minZ: Z_CORR_S - 0.14, maxZ: Z_CORR_S + 0.3 },
    { minX: X_E_COR, maxX: 12.04, minZ: Z_HALL_N - 0.3, maxZ: Z_HALL_N + 0.24 },
    { minX: 13.24,   maxX: 15.14, minZ: Z_HALL_N - 0.3, maxZ: Z_HALL_N + 0.24 },
    { minX: 16.34,   maxX: X_HALL_E + 0.3, minZ: Z_HALL_N - 0.3, maxZ: Z_HALL_N + 0.24 },
    { minX: X_E_COR, maxX: X_HALL_E + 0.3, minZ: Z_HALL_S - 0.24, maxZ: Z_HALL_S + 0.20 }
  );

  return {
    z6Group, z6ClutterGroup, elevatorDoors, serviceDoors, serviceElevators, zone6Lights: [],
    setCabinDisplay(flNum, arrowStr = "") { (z6Group.userData.cabins34 || []).forEach((c) => { if (c && c.userData.setCabinDisplay) c.userData.setCabinDisplay(flNum, arrowStr); }); },
    setNorthElevOpen(idx, openFlag) {
      if (idx === 0) elevDownOpen = openFlag;
      else elevUpOpen = openFlag;
      if (elevatorDoors[idx]) elevatorDoors[idx].target = openFlag ? 0.88 : 0.0;
      if (idx === 0) downLedMats.forEach((m) => m.color.setHex(openFlag ? 0xf97316 : 0xfde68a));
      else upLedMats.forEach((m) => m.color.setHex(openFlag ? 0x38bdf8 : 0xfde68a));
    }
  };
}
