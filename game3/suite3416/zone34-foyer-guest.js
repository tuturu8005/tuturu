import { createVirtualPointLight } from "./light-pool.js";
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { createSmoothRoundedBox } from "./furniture-core.js";
import { createRealMirror } from "./mirror-reflector.js";

// ★ v7 공통 48세그먼트 오목 언더마운트 타원 세면볼 (LatheGeometry) ★
export function createConcaveBasin(rx, rz, depth, mat) {
  const pts = [
    new THREE.Vector2(0.001, -depth),
    new THREE.Vector2(0.46, -depth),
    new THREE.Vector2(0.76, -depth * 0.78),
    new THREE.Vector2(0.93, -depth * 0.36),
    new THREE.Vector2(1.00, 0.0),
    new THREE.Vector2(1.04, 0.005)
  ];
  const geom = new THREE.LatheGeometry(pts, 48);
  geom.scale(rx, 1, rz);
  geom.computeVertexNormals();
  const matDouble = mat.clone();
  matDouble.side = THREE.DoubleSide;
  return new THREE.Mesh(geom, matDouble);
}

// ★ v7 공통 진짜 타원형 구멍이 뚫린 1피스 대리석 카운터 상판 (네 귀퉁이 빈틈 0%!) ★
// ExtrudeGeometry를 X-Y 평면에 만든 뒤 rotateX(-PI/2) -> 로컬 X는 +X, 로컬 Y는 -Z!
export function createMarbleCounterWithOvalHole(wX, dZ, thickness, holeOffsetX, holeOffsetZ, rx, rz, mat) {
  const shape = new THREE.Shape();
  shape.moveTo(-wX / 2, -dZ / 2);
  shape.lineTo(wX / 2, -dZ / 2);
  shape.lineTo(wX / 2, dZ / 2);
  shape.lineTo(-wX / 2, dZ / 2);
  shape.closePath();

  const hole = new THREE.Path();
  // rotateX(-PI/2) 후 local (x, y, z) -> (x, z, -y) 이므로 holeY = -holeOffsetZ!
  hole.absellipse(holeOffsetX, -holeOffsetZ, rx, rz, 0, Math.PI * 2, true, 0);
  shape.holes.push(hole);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 48
  });
  geom.rotateX(-Math.PI / 2);
  // UV 스케일을 미터 단위로 정규화해 대리석 결이 자연스럽게 이어지도록 보정
  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) * 0.65 + 0.5, pos.getZ(i) * 0.65 + 0.5);
  }
  uv.needsUpdate = true;
  geom.computeVertexNormals();
  const mesh = new THREE.Mesh(geom, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

// ★ v7 공통 둥근 사각 구멍이 뚫린 1피스 대리석 데크 (욕조 림 전용 — 모서리 틈 0%!) ★
export function createMarbleDeckWithRoundedHole(wX, dZ, thickness, holeOffsetX, holeOffsetZ, holeW, holeD, cornerR, mat) {
  const shape = new THREE.Shape();
  shape.moveTo(-wX / 2, -dZ / 2);
  shape.lineTo(wX / 2, -dZ / 2);
  shape.lineTo(wX / 2, dZ / 2);
  shape.lineTo(-wX / 2, dZ / 2);
  shape.closePath();

  const hx = holeOffsetX, hy = -holeOffsetZ;
  const hw = holeW / 2, hd = holeD / 2, r = Math.min(cornerR, hw * 0.45, hd * 0.45);
  const hole = new THREE.Path();
  hole.moveTo(hx - hw + r, hy - hd);
  hole.lineTo(hx + hw - r, hy - hd);
  hole.quadraticCurveTo(hx + hw, hy - hd, hx + hw, hy - hd + r);
  hole.lineTo(hx + hw, hy + hd - r);
  hole.quadraticCurveTo(hx + hw, hy + hd, hx + hw - r, hy + hd);
  hole.lineTo(hx - hw + r, hy + hd);
  hole.quadraticCurveTo(hx - hw, hy + hd, hx - hw, hy + hd - r);
  hole.lineTo(hx - hw, hy - hd + r);
  hole.quadraticCurveTo(hx - hw, hy - hd, hx - hw + r, hy - hd);
  shape.holes.push(hole);

  const geom = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 32 });
  geom.rotateX(-Math.PI / 2);
  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) * 0.55 + 0.5, pos.getZ(i) * 0.55 + 0.5);
  }
  uv.needsUpdate = true;
  geom.computeVertexNormals();
  const mesh = new THREE.Mesh(geom, mat);
  mesh.receiveShadow = true;
  return mesh;
}

// ★ v9 공통 고프레임 뽀얀 밀키 에칭 강화유리 (transmission 2중 패스 렉 제거 + 안쪽 안 들여다보이는 뽀얀 질감!) ★
export function createFrostedGlassMaterial(tex, opacity = 0.89, tint = 0xe8efec) {
  return new THREE.MeshStandardMaterial({
    color: tint,
    roughness: 0.44,
    roughnessMap: tex.frostedRoughnessMap || null,
    metalness: 0.02,
    clearcoat: 0.88,
    clearcoatRoughness: 0.10,
    reflectivity: 0.92,
    envMapIntensity: 1.20,
    transparent: true,
    opacity,
    side: THREE.DoubleSide
  });
}

// ★ v7 공통 실사형 스마트 비데 도기 변기 빌더 (로컬 +Z가 변기 앞쪽, -Z가 벽쪽 등받이!) ★
export function createSculptedToilet(whitePorcelainMat, chromeMat, lidOpen = false) {
  const g = new THREE.Group();
  const bowlMat = whitePorcelainMat.clone();
  bowlMat.side = THREE.DoubleSide;

  // 1) 유선형 도기 하부 받침(페데스탈) & 외곽 림 (48세그먼트 LatheGeometry)
  const pedPts = [
    new THREE.Vector2(0.145, 0.0),
    new THREE.Vector2(0.148, 0.04),
    new THREE.Vector2(0.132, 0.14),
    new THREE.Vector2(0.162, 0.25),
    new THREE.Vector2(0.195, 0.35),
    new THREE.Vector2(0.200, 0.395),
    new THREE.Vector2(0.170, 0.395)
  ];
  const pedGeom = new THREE.LatheGeometry(pedPts, 48);
  pedGeom.scale(0.95, 1, 1.38);
  pedGeom.computeVertexNormals();
  const pedMesh = new THREE.Mesh(pedGeom, bowlMat);
  pedMesh.position.set(0, 0, 0.05);
  pedMesh.castShadow = true;
  pedMesh.receiveShadow = true;
  g.add(pedMesh);

  // 2) 속이 깊게 파인 타원형 도기 변기통 내부 + 고인 맑은 물 표면
  const innerPts = [
    new THREE.Vector2(0.001, 0.18),
    new THREE.Vector2(0.068, 0.185),
    new THREE.Vector2(0.115, 0.24),
    new THREE.Vector2(0.155, 0.32),
    new THREE.Vector2(0.168, 0.392)
  ];
  const innerGeom = new THREE.LatheGeometry(innerPts, 48);
  innerGeom.scale(0.92, 1, 1.28);
  innerGeom.computeVertexNormals();
  const innerMesh = new THREE.Mesh(innerGeom, bowlMat);
  innerMesh.position.set(0, 0, 0.075);
  g.add(innerMesh);

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(0.095, 36),
    new THREE.MeshPhysicalMaterial({ color: 0xcbe8f5, roughness: 0.05, metalness: 0.05, clearcoat: 1.0, transparent: true, opacity: 0.72 })
  );
  water.rotation.x = -Math.PI / 2;
  water.scale.set(0.92, 1.22, 1);
  water.position.set(0, 0.215, 0.075);
  g.add(water);

  // 3) 후면 스마트 비데 본체 하우징 (벽쪽에 딱 붙는 매끈한 곡선 블록)
  const rear = new THREE.Mesh(createSmoothRoundedBox(0.37, 0.42, 0.24, 0.045, 2, 4), whitePorcelainMat);
  rear.position.set(0, 0.21, -0.21);
  rear.castShadow = true;
  rear.receiveShadow = true;
  g.add(rear);
  const bidetDeck = new THREE.Mesh(createSmoothRoundedBox(0.38, 0.085, 0.19, 0.032, 2, 4), whitePorcelainMat);
  bidetDeck.position.set(0, 0.435, -0.19);
  bidetDeck.castShadow = true;
  g.add(bidetDeck);
  const chromeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.012, 0.018), chromeMat);
  chromeStrip.position.set(0, 0.468, -0.105);
  g.add(chromeStrip);

  // 4) 구멍 뚫린 곡면 타원 변기 시트 링 (ExtrudeGeometry + elliptical hole!)
  const seatOuter = new THREE.Shape();
  seatOuter.absellipse(0, 0, 0.188, 0.242, 0, Math.PI * 2, false, 0);
  const seatHole = new THREE.Path();
  seatHole.absellipse(0, -0.012, 0.118, 0.162, 0, Math.PI * 2, true, 0);
  seatOuter.holes.push(seatHole);
  const seatGeom = new THREE.ExtrudeGeometry(seatOuter, {
    depth: 0.016, bevelEnabled: true, bevelSegments: 4, bevelSize: 0.010, bevelThickness: 0.008, curveSegments: 40
  });
  seatGeom.rotateX(-Math.PI / 2);
  seatGeom.computeVertexNormals();
  const seatMesh = new THREE.Mesh(seatGeom, whitePorcelainMat);
  seatMesh.position.set(0, 0.402, 0.07);
  seatMesh.castShadow = true;
  g.add(seatMesh);

  // 5) 얇고 매끈한 곡면 변기 뚜껑 (사진 1000014522 게스트는 열림 / 1000014551 메인은 닫힘!)
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.44, -0.10);
  g.add(lidPivot);
  const lidShape = new THREE.Shape();
  lidShape.absellipse(0, 0, 0.185, 0.240, 0, Math.PI * 2, false, 0);
  const lidGeom = new THREE.ExtrudeGeometry(lidShape, {
    depth: 0.012, bevelEnabled: true, bevelSegments: 4, bevelSize: 0.009, bevelThickness: 0.007, curveSegments: 40
  });
  lidGeom.rotateX(-Math.PI / 2);
  lidGeom.computeVertexNormals();
  const lidMesh = new THREE.Mesh(lidGeom, whitePorcelainMat);
  lidMesh.position.set(0, 0, 0.18);
  lidMesh.castShadow = true;
  lidPivot.add(lidMesh);
  if (lidOpen) lidPivot.rotation.x = -1.42; // 세워진 상태!

  return g;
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
  const X_W = 5.56;
  const X_E = 8.35;
  const Z_N = 4.25;
  const Z_DIV = 5.75;
  const Z_S = 7.35;
  const X_TOI_DIV = 6.86;

  const { wallMat, ceilingMat, walnutMat, darkTrimMat, chromeMat } = shell.sharedMats;

  const foyerFloorMat = new THREE.MeshStandardMaterial({
    map: tex.foyerMarbleMap, roughness: 0.24, metalness: 0.08, envMapIntensity: 0.62
  });
  const guestWallMat = new THREE.MeshStandardMaterial({
    map: tex.bathWallMarbleMap, roughness: 0.28, metalness: 0.08, envMapIntensity: 0.55
  });
  const guestFloorMat = new THREE.MeshStandardMaterial({
    map: tex.bathFloorMarbleMap, roughness: 0.24, metalness: 0.08, envMapIntensity: 0.60
  });
  const blackMarbleMat = new THREE.MeshStandardMaterial({
    map: tex.blackMarbleMap, roughness: 0.16, metalness: 0.10, envMapIntensity: 0.72
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x1e1511, roughness: 0.42, metalness: 0.05, envMapIntensity: 0.35 });
  const blackGlossMat = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.26, metalness: 0.06, envMapIntensity: 0.42 });
  const silverFrameMat = new THREE.MeshStandardMaterial({ color: 0x8e887e, roughness: 0.36, metalness: 0.55, envMapIntensity: 0.9 });
  const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xbac7d4, roughness: 0.06, metalness: 0.88, envMapIntensity: 1.25 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ae, roughness: 0.34, metalness: 0.76, envMapIntensity: 0.95 });
  const whitePorcelainMat = new THREE.MeshStandardMaterial({ color: 0xf7f8fa, roughness: 0.14, metalness: 0.04, envMapIntensity: 0.82 });
  const whiteTowelMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.92 });
  const glassEdgeMat = new THREE.MeshStandardMaterial({ color: 0x7cb0ac, roughness: 0.14, metalness: 0.12 });
  const frostedMat = createFrostedGlassMaterial(tex, 0.89, 0xe8efec);
  const latticeGlassMat = createFrostedGlassMaterial(tex, 0.92, 0xf2f4f0);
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
  // [ZONE 3] 현관 복도 (X: 5.56..8.35, Z: 4.25..5.75)
  // =========================================================================
  const fW = X_E - X_W;
  const fD = Z_DIV - Z_N;
  const fMidX = (X_E + X_W) / 2;
  const fMidZ = (Z_DIV + Z_N) / 2;

  // v16: 정밀 맞대기 바닥·천장 (X=5.50..8.37, Z=4.25..5.75 -> 인접 존과 면 겹침 0.000mm!)
  const fFloor = new THREE.Mesh(new THREE.PlaneGeometry(2.87, fD), foyerFloorMat);
  fFloor.rotation.x = -Math.PI / 2;
  fFloor.position.set(6.935, 0.002, fMidZ);
  fFloor.receiveShadow = true;
  z34Group.add(fFloor);

  const fCeil = new THREE.Mesh(new THREE.PlaneGeometry(2.87, fD), ceilingMat);
  fCeil.rotation.x = Math.PI / 2;
  fCeil.position.set(6.935, H, fMidZ);
  z34Group.add(fCeil);

  addBox(0.56, 0.01, 0.56, new THREE.MeshStandardMaterial({ color: 0xdad2c4, roughness: 0.7 }), 6.90, H - 0.008, 4.98, z34Group, false, false);
  const foyerBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff4dd, emissive: 0xffcb78, emissiveIntensity: 1.5 });
  [6.35, 7.65].forEach((lx) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.014, 32), foyerBulbMat);
    b.position.set(lx, H - 0.008, 5.00);
    z34Group.add(b);
  });

  // 서벽 마감 + 게스트 화장실 1구 스위치
  addBox(0.08, H, 0.16, wallMat, X_W + 0.02, H / 2, 4.33);
  addBox(0.08, H, 0.16, wallMat, X_W + 0.02, H / 2, 5.67);
  addBox(0.016, 0.095, 0.082, new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4 }), X_W + 0.065, 1.24, 5.66, z34Group, false, false);
  const guestSwBtn = addBox(0.024, 0.064, 0.056, new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35 }), X_W + 0.070, 1.24, 5.66, z34Group, false, false);
  registerInteractable(guestSwBtn, {
    id: "guest_bath_switch",
    getPrompt: () => "게스트 화장실(ZONE 4) 조명 스위치 토글",
    onInteract: () => (callbacks && callbacks.toggleGuestLight ? callbacks.toggleGuestLight() : { sfx: "click" })
  });

  // 동쪽 외벽 & ★v7 깨끗하게 재추출한 순수 현관문 (바닥/벽 0% · 전용 전면 평면 매핑!)★
  addBox(0.12, H, 0.25, wallMat, X_E + 0.06, H / 2, 4.375);
  addBox(0.12, H, 0.25, wallMat, X_E + 0.06, H / 2, 5.625);
  addBox(0.12, H - DOOR_H, 1.00, wallMat, X_E + 0.06, DOOR_H + (H - DOOR_H) / 2, 5.00);
  addBox(0.08, DOOR_H, 0.05, darkTrimMat, X_E - 0.02, DOOR_H / 2, 4.49);
  addBox(0.08, DOOR_H, 0.05, darkTrimMat, X_E - 0.02, DOOR_H / 2, 5.51);
  addBox(0.08, 0.05, 1.08, darkTrimMat, X_E - 0.02, DOOR_H + 0.02, 5.00);

  // ★ v8 개폐·통과 가능한 3416호 현관문 (북쪽 Z=4.51 경첩 -> 실내 -X 방향 안쪽으로 활짝 열려 ZONE 6 복도 직결!) ★
  const entryDoorCol = { minX: X_E - 0.10, maxX: X_E + 0.12, minZ: 4.50, maxZ: 5.50, disabled: false };
  colliders.push(entryDoorCol);

  const entryDoorPivot = new THREE.Group();
  entryDoorPivot.position.set(X_E - 0.01, DOOR_H / 2, 4.51); // 북쪽 경첩, 남쪽(+Z)으로 0.98m 뻗음
  z34Group.add(entryDoorPivot);

  // ★ v27 무결점 6면 멀티머티리얼 3416 현관문 (2mm 겹침 평면 제거 -> Z-파이팅 0% & 실내/복도 텍스처 완벽 밀착!) ★
  const entryEdgeMat = new THREE.MeshStandardMaterial({ color: 0x1e140f, roughness: 0.40, metalness: 0.08 });
  const entryMatIn = new THREE.MeshStandardMaterial({
    map: tex.entryDoorMap, emissive: 0xffe4be, emissiveMap: tex.entryDoorMap, emissiveIntensity: 0.28,
    roughness: 0.42, metalness: 0.08, envMapIntensity: 0.42
  });
  const entryMatOut = new THREE.MeshStandardMaterial({
    map: tex.door3416ExtMap, emissive: 0xffe0b8, emissiveMap: tex.door3416ExtMap, emissiveIntensity: 0.56,
    roughness: 0.38, metalness: 0.10, envMapIntensity: 0.48
  });
  // BoxGeometry 면 순서: [+X(복도), -X(실내), +Y, -Y, +Z, -Z]
  const entryDoorLeaf = addBox(
    0.052, DOOR_H - 0.02, 0.98,
    [entryMatOut, entryMatIn, entryEdgeMat, entryEdgeMat, entryEdgeMat, entryEdgeMat],
    0, 0, 0.49, entryDoorPivot, false, true
  );
  // 복도 쪽(+X) 3D 카드키 도어락 플레이트 + 크롬 레버 (z = 0.86 손잡이 측)
  addBox(0.014, 0.22, 0.068, chromeMat, 0.033, -0.08, 0.88, entryDoorPivot, false, false);
  addBox(0.018, 0.052, 0.052, new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.25 }), 0.036, 0.00, 0.88, entryDoorPivot, false, false);
  addBox(0.046, 0.018, 0.13, chromeMat, 0.052, -0.12, 0.83, entryDoorPivot, false, false);
  // 실내 쪽(-X) 3D 모티스 도어락 플레이트 + 레버 + 안전걸쇠
  addBox(0.014, 0.20, 0.064, chromeMat, -0.033, -0.09, 0.88, entryDoorPivot, false, false);
  addBox(0.048, 0.018, 0.13, chromeMat, -0.052, -0.12, 0.83, entryDoorPivot, false, false);
  addBox(0.034, 0.024, 0.082, chromeMat, -0.042, 0.10, 0.90, entryDoorPivot, false, false);
  // 우측 벽 카드키 홀더
  addBox(0.022, 0.14, 0.085, whitePorcelainMat, 8.20, 1.28, 5.73, z34Group, false, false);

  // ★ v9 상호 물리 충돌 연동: 현관문과 현관장 우측 문은 서로 뚫고 열리지 않음! ★
  const foyerClosetDoors = [];
  const mainEntryDoor = { pivot: entryDoorPivot, angle: 0, target: 0, maxAngle: -1.46, colBox: entryDoorCol };
  registerInteractable(entryDoorPivot, {
    id: "main_entry_door",
    getPrompt: () => Math.abs(mainEntryDoor.target) > 0.2 ? "3416호 현관문 닫기" : "3416호 현관문 열기 (ZONE 6 34층 복도 & 엘리베이터 홀)",
    onInteract: () => {
      const wantOpen = Math.abs(mainEntryDoor.target) <= 0.2;
      if (wantOpen && foyerClosetDoors.some((cd) => Math.abs(cd.target) > 0.1 || Math.abs(cd.angle) > 0.15)) {
        return {
          sfx: "click",
          toast: "🗄️ 현관장 문이 열려 있어 현관문이 걸립니다! 현관장 문을 먼저 닫아주세요."
        };
      }
      mainEntryDoor.target = wantOpen ? mainEntryDoor.maxAngle : 0;
      return {
        sfx: "click",
        toast: wantOpen
          ? "🚪 3416호 현관문 개방! 34층 호텔 복도와 엘리베이터 홀(ZONE 6)로 나갈 수 있습니다."
          : "🚪 3416호 현관문을 닫았습니다."
      };
    }
  });

  // =========================================================================
  // ★ v7 현관장 완전 수리: 천장/바닥 밀폐 · 내/외부 밝은 허니 체스넛 우드 통일 · 배선함 오른쪽 내벽(X=8.11) 이동! ★
  // =========================================================================
  addBox(1.10, H, 0.12, wallMat, 6.11, H / 2, Z_N - 0.06);
  addBox(0.22, H, 0.12, wallMat, 8.26, H / 2, Z_N - 0.06);
  const FCL_H = 2.26;
  addBox(1.50, H - FCL_H, 0.12, wallMat, 7.40, FCL_H + (H - FCL_H) / 2, Z_N - 0.06);
  addBox(1.10, 0.09, 0.02, darkTrimMat, 6.11, 0.045, Z_N + 0.01);

  // 현관장 내부 완전 밀폐 박스 (천장 뚜껑 + 바닥판 + 뒷벽 + 좌/우 측벽 + 선반 전부 밝은 허니 체스넛 우드 통일!)
  const closetWoodMat = walnutMat;
  addBox(1.54, FCL_H, 0.06, closetWoodMat, 7.40, FCL_H / 2, Z_N - 0.62, z34Group, false, true);  // 뒷벽
  addBox(0.06, FCL_H, 0.64, closetWoodMat, 6.65, FCL_H / 2, Z_N - 0.31, z34Group, false, true);  // 좌측 내벽
  addBox(0.06, FCL_H, 0.64, closetWoodMat, 8.15, FCL_H / 2, Z_N - 0.31, z34Group, false, true);  // 우측 내벽
  addBox(1.56, 0.06, 0.68, closetWoodMat, 7.40, FCL_H + 0.02, Z_N - 0.31, z34Group, false, true); // ★천장 밀폐 뚜껑!★
  addBox(1.56, 0.04, 0.68, closetWoodMat, 7.40, 0.02, Z_N - 0.31, z34Group, false, true);         // ★바닥판 밀폐!★
  addBox(1.50, 0.036, 0.58, closetWoodMat, 7.40, 1.70, Z_N - 0.31, z34Group, false, true);        // 상단 2.5 : 하단 7.5 선반!
  const fcRail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.40, 28), chromeMat);
  fcRail.rotation.z = Math.PI / 2;
  fcRail.position.set(7.40, 1.56, Z_N - 0.30);
  z34Group.add(fcRail);

  // ★ 우측 내벽(X = 8.11) 하단에 부착된 대형 철제 통신·배선함 도어! (문을 열면 안쪽 왼쪽으로 스윙!) ★
  // 내부 통신 배선함 보드 (X=8.12, Z=3.70..4.16, Y=0.30..1.16)
  addBox(0.025, 0.80, 0.44, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 }), 8.11, 0.72, 3.93, z34Group, false, false);
  addBox(0.04, 0.14, 0.28, new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x22c55e, emissiveIntensity: 0.65 }), 8.085, 0.90, 3.93, z34Group, false, false);
  addBox(0.04, 0.16, 0.28, new THREE.MeshStandardMaterial({ color: 0x1e3a5f, emissive: 0x38bdf8, emissiveIntensity: 0.55 }), 8.085, 0.66, 3.93, z34Group, false, false);

  const telecomPivot = new THREE.Group();
  telecomPivot.position.set(8.095, 0.72, 3.70); // 북쪽(안쪽) 경첩, 남쪽(+Z)으로 0.46m 뻗음
  z34Group.add(telecomPivot);
  const telecomDoorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.84, 0.46), steelMat);
  telecomDoorMesh.position.set(0, 0, 0.23);
  telecomPivot.add(telecomDoorMesh);
  const telecomLock = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.028, 24), chromeMat);
  telecomLock.rotation.z = Math.PI / 2;
  telecomLock.position.set(-0.012, 0, 0.40);
  telecomPivot.add(telecomLock);

  // -Y 회전(-1.35 rad) 시 +Z 문짝이 -X(현관장 내부 중앙 방향)으로 완벽하게 열림!
  const telecomDoor = { pivot: telecomPivot, angle: 0, target: 0, maxAngle: -1.35 };
  registerInteractable(telecomPivot, {
    id: "foyer_telecom_box",
    getPrompt: () => telecomDoor.target !== 0 ? "현관장 우측 벽 철제 통신·배선함 닫기" : "현관장 우측 벽 대형 철제 통신·배선함 열기",
    onInteract: () => {
      telecomDoor.target = telecomDoor.target === 0 ? telecomDoor.maxAngle : 0;
      return {
        sfx: "beep",
        toast: telecomDoor.target !== 0
          ? "🔌 [통신·배선함 개방] 우측 내벽 배선함 안쪽에 3416호 네트워크·CCTV·비상전화 회선 단자대가 있습니다!"
          : "🔌 철제 통신·배선함을 닫았습니다."
      };
    }
  });

  // 현관장 밝은 허니 체스넛 양문 (현관문이 열려 있으면 물리적으로 걸려서 관통 불가!)
  [
    { id: "foyer_closet_l", hingeX: 6.68, sign: +1, label: "현관장 좌측 문" },
    { id: "foyer_closet_r", hingeX: 8.12, sign: -1, label: "현관장 우측 문 (우측 내벽 통신·배선함)" }
  ].forEach(({ id, hingeX, sign, label }) => {
    const pv = new THREE.Group();
    pv.position.set(hingeX, FCL_H / 2, Z_N + 0.01);
    z34Group.add(pv);
    const dw = 0.71;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(dw, FCL_H - 0.04, 0.036), closetWoodMat);
    leaf.position.x = sign * (dw / 2);
    leaf.castShadow = true;
    pv.add(leaf);
    const hnd = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.14, 0.022), chromeMat);
    hnd.position.set(sign * (dw - 0.05), -0.05, 0.024);
    pv.add(hnd);

    const st = { pivot: pv, angle: 0, target: 0, maxAngle: -sign * 1.45 };
    foyerClosetDoors.push(st);
    registerInteractable(pv, {
      id,
      getPrompt: () => st.target !== 0 ? `${label} 닫기` : `${label} 열기`,
      onInteract: () => {
        const wantOpen = st.target === 0;
        if (wantOpen && (Math.abs(mainEntryDoor.target) > 0.1 || Math.abs(mainEntryDoor.angle) > 0.15)) {
          return {
            sfx: "click",
            toast: "🚪 현관문이 안쪽으로 열려 있어 현관장 문이 걸립니다! 현관문을 먼저 닫아주세요."
          };
        }
        st.target = wantOpen ? st.maxAngle : 0;
        return {
          sfx: "click",
          toast: st.target !== 0
            ? (sign < 0 ? "🗄️ 현관장 우측 개방: 오른쪽 내벽 하단에 대형 철제 통신·배선함이 보입니다!" : "🗄️ 현관장 좌측 개방 (상단 2.5 : 하단 7.5 분할)")
            : "🗄️ 현관장 문을 닫았습니다."
        };
      }
    });
  });

  // 남벽: 현관측(북면 Z=5.68..5.74 베이지) & 게스트 화장실측(남면 Z=5.76..5.82 브라운 대리석) 완벽 분리!
  addBox(0.24, H, 0.06, wallMat, 5.66, H / 2, Z_DIV - 0.04);
  addBox(1.59, H, 0.06, wallMat, 7.56, H / 2, Z_DIV - 0.04);
  addBox(1.00, H - DOOR_H, 0.06, wallMat, 6.27, DOOR_H + (H - DOOR_H) / 2, Z_DIV - 0.04);
  // 게스트 화장실 북벽 브라운 대리석 마감 (격자문 좌/상/우 빈틈 0%!)
  addBox(0.24, H, 0.06, guestWallMat, 5.66, H / 2, Z_DIV + 0.04);
  addBox(1.59, H, 0.06, guestWallMat, 7.56, H / 2, Z_DIV + 0.04);
  addBox(1.00, H - DOOR_H, 0.06, guestWallMat, 6.27, DOOR_H + (H - DOOR_H) / 2, Z_DIV + 0.04);
  addBox(0.05, DOOR_H, 0.18, walnutMat, 5.78, DOOR_H / 2, Z_DIV);
  addBox(0.05, DOOR_H, 0.18, walnutMat, 6.76, DOOR_H / 2, Z_DIV);
  addBox(1.04, 0.05, 0.18, walnutMat, 6.27, DOOR_H + 0.02, Z_DIV);

  const fMirG = new THREE.Group();
  fMirG.position.set(7.44, 1.48, Z_DIV - 0.085);
  z34Group.add(fMirG);
  addBox(1.22, 1.72, 0.035, silverFrameMat, 0, 0, 0, fMirG, false, true);
  const fMirGlass = createRealMirror(1.02, 1.52, { color: 0xdbe3ea, textureWidth: 320, textureHeight: 320, zone: "zone34", maxDist: 15.0 });
  fMirGlass.rotation.y = Math.PI;
  fMirGlass.position.z = -0.020;
  fMirG.add(fMirGlass);

  const foyerDoorLightMat = new THREE.MeshStandardMaterial({
    color: 0xffeec4, emissive: 0xffc668, emissiveIntensity: 0.0
  });
  addBox(0.96, 0.036, 0.032, foyerDoorLightMat, 0, 0.72, -0.024, fMirG, false, false);
  let _foyerMirI = 0.0, _foyerHallBase = 1.30;

  const vertBanMat = new THREE.MeshStandardMaterial({
    map: tex.foyerBannerVertMap, roughness: 0.78, metalness: 0.0, transparent: true, opacity: 0.94, side: THREE.DoubleSide
  });
  const vertBanMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.42), vertBanMat);
  vertBanMesh.rotation.y = Math.PI;
  vertBanMesh.position.set(7.44, 1.46, Z_DIV - 0.14);
  z34Group.add(vertBanMesh);

  addBox(0.98, 0.04, 0.34, blackGlossMat, 7.45, 0.76, 5.52, z34Group, true, true);
  [[7.02, 5.40], [7.88, 5.40], [7.02, 5.64], [7.88, 5.64]].forEach(([lx, lz]) => {
    addBox(0.038, 0.74, 0.038, darkWoodMat, lx, 0.37, lz, z34Group, true, true);
  });
  colliders.push({ minX: 6.92, maxX: 7.98, minZ: 5.30, maxZ: 5.76 });

  // 현관 실사 [CLUTTER] (고세그먼트 롤 & 우산)
  const tpRollPts = [
    new THREE.Vector2(0.020, 0), new THREE.Vector2(0.055, 0), new THREE.Vector2(0.055, 0.105),
    new THREE.Vector2(0.020, 0.105), new THREE.Vector2(0.020, 0)
  ];
  const tpRollGeom = new THREE.LatheGeometry(tpRollPts, 36);
  [0.0, 0.108].forEach((hy) => {
    const tp = new THREE.Mesh(tpRollGeom, whiteTowelMat);
    tp.position.set(7.72, 0.782 + hy, 5.50);
    z34ClutterGroup.add(tp);
  });
  [-0.08, 0.08].forEach((dx) => {
    addRounded(0.11, 0.09, 0.26, 0.025, new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.7 }), 7.42 + dx, 0.045, 5.50, z34ClutterGroup);
  });
  // ★ v7 정밀 장우산 2개 (접힌 천 테이퍼 바디 + 크롬 촉 + 곡선 J자 손잡이!) ★
  const umbPts = [
    new THREE.Vector2(0.004, 0.0), new THREE.Vector2(0.008, 0.07), new THREE.Vector2(0.026, 0.14),
    new THREE.Vector2(0.030, 0.45), new THREE.Vector2(0.020, 0.68), new THREE.Vector2(0.009, 0.72),
    new THREE.Vector2(0.009, 0.80)
  ];
  const umbGeom = new THREE.LatheGeometry(umbPts, 32);
  const jHookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.78, 0), new THREE.Vector3(0, 0.855, 0),
    new THREE.Vector3(0.032, 0.882, 0), new THREE.Vector3(0.062, 0.855, 0), new THREE.Vector3(0.060, 0.815, 0)
  ]);
  const jHookGeom = new THREE.TubeGeometry(jHookCurve, 22, 0.0095, 14, false);
  [0, 0.07].forEach((ox, i) => {
    const ug = new THREE.Group();
    ug.position.set(5.76 + ox, 0.01, 4.35);
    ug.rotation.z = -0.14 - i * 0.05;
    ug.rotation.y = i * 0.55;
    ug.add(new THREE.Mesh(umbGeom, blackGlossMat));
    ug.add(new THREE.Mesh(jHookGeom, darkWoodMat));
    z34ClutterGroup.add(ug);
  });
  addBox(0.24, 0.22, 0.18, new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.7 }), 5.95, 0.11, 4.38, z34ClutterGroup, true, true);

  // 8단 반투명 격자 포켓 미닫이문 (매립 손잡이 ~13.5cm 한계!)
  const latLeafW = 0.96;
  const latticeDoorG = new THREE.Group();
  latticeDoorG.position.set(6.27, DOOR_H / 2, Z_DIV);
  z34Group.add(latticeDoorG);

  addBox(0.11, DOOR_H - 0.02, 0.044, walnutMat, -latLeafW / 2 + 0.055, 0, 0, latticeDoorG, false, true);
  addBox(0.11, DOOR_H - 0.02, 0.044, walnutMat, latLeafW / 2 - 0.055, 0, 0, latticeDoorG, false, true);
  for (let r = 0; r <= 8; r++) {
    const ry = -DOOR_H / 2 + 0.06 + r * ((DOOR_H - 0.12) / 8);
    addBox(latLeafW - 0.18, r === 0 || r === 8 ? 0.08 : 0.028, 0.044, walnutMat, 0, ry, 0, latticeDoorG, false, true);
  }
  const latGlass = new THREE.Mesh(new THREE.BoxGeometry(latLeafW - 0.20, DOOR_H - 0.14, 0.016), latticeGlassMat);
  latticeDoorG.add(latGlass);
  const hMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.26, metalness: 0.85 });
  addBox(0.034, 0.14, 0.052, hMat, -latLeafW / 2 + 0.065, -0.14, 0, latticeDoorG, false, false);

  const latticeMaxTravel = latLeafW - 0.135;
  const latticeColBox = { minX: 5.78, maxX: 6.76, minZ: Z_DIV - 0.08, maxZ: Z_DIV + 0.08, disabled: true };
  colliders.push(latticeColBox);

  const latticeDoor = {
    group: latticeDoorG,
    baseX: 6.27,
    leafW: latLeafW,
    maxTravel: latticeMaxTravel,
    openRatio: 0.85,
    targetRatio: 0.85,
    colBox: latticeColBox,
    syncCollider() {
      const curX = this.baseX + this.maxTravel * this.openRatio;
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
  // [ZONE 4] 게스트 화장실 (v7: 진짜 타원 컷아웃 대리석 + 속 빈 하부장 + 도기 변기 + 진짜 굴절 간유리!)
  // =========================================================================
  const gD = Z_S - Z_DIV;
  const gMidZ = (Z_S + Z_DIV) / 2;

  // v16: 정밀 맞대기 바닥·천장 (X=5.50..8.37, Z=5.75..7.35 -> 현관·복도와 면 겹침 0.000mm!)
  const gFloor = new THREE.Mesh(new THREE.PlaneGeometry(2.87, gD), guestFloorMat);
  gFloor.rotation.x = -Math.PI / 2;
  gFloor.position.set(6.935, 0.002, gMidZ);
  gFloor.receiveShadow = true;
  z34Group.add(gFloor);

  const gCeil = new THREE.Mesh(new THREE.PlaneGeometry(2.87, gD), ceilingMat);
  gCeil.rotation.x = Math.PI / 2;
  gCeil.position.set(6.935, H, gMidZ);
  z34Group.add(gCeil);

  addBox(0.05, H, gD, guestWallMat, X_W + 0.025, H / 2, gMidZ);
  addBox(fW + 0.1, H, 0.10, guestWallMat, fMidX, H / 2, Z_S + 0.05);
  addBox(0.04, H, gD, guestWallMat, X_E + 0.02, H / 2, gMidZ);

  const guestBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff4dd, emissive: 0xffcb78, emissiveIntensity: 1.7 });
  [[6.22, 6.45], [7.62, 6.55]].forEach(([gx, gz]) => {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.012, 32), chromeMat);
    rim.position.set(gx, H - 0.005, gz);
    z34Group.add(rim);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.015, 32), guestBulbMat);
    b.position.set(gx, H - 0.008, gz);
    z34Group.add(b);
  });

  // ★ v7 진짜 타원형 구멍이 뚫린 1피스 블랙 대리석 세면대 + 속 빈 하부장 (나무 채움 버그 100% 제거!) ★
  const gVanY = 0.82;
  const gSlab = createMarbleCounterWithOvalHole(1.20, 0.58, 0.044, 0.0, 0.0, 0.235, 0.170, blackMarbleMat);
  gSlab.position.set(6.21, gVanY, 7.05);
  z34Group.add(gSlab);
  // 48세그먼트 오목 언더마운트 타원 세면볼 (속이 완전히 비어 있음!)
  const gSink = createConcaveBasin(0.242, 0.176, 0.16, whitePorcelainMat);
  gSink.position.set(6.21, gVanY + 0.004, 7.05);
  z34Group.add(gSink);
  const gDrain = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 32), chromeMat);
  gDrain.position.set(6.21, gVanY - 0.154, 7.05);
  z34Group.add(gDrain);
  // 크롬 수전 & 밸브
  addBox(0.030, 0.12, 0.030, chromeMat, 6.21, gVanY + 0.09, 7.26);
  const gSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.14, 28), chromeMat);
  gSpout.rotation.x = Math.PI / 2.4;
  gSpout.position.set(6.21, gVanY + 0.14, 7.19);
  z34Group.add(gSpout);

  // ★ 속이 빈 4면 월넛 하부장 (세면볼 아래 공간은 완전히 비워둠 -> 절대 관통 불가!) ★
  addBox(1.12, 0.78, 0.036, walnutMat, 6.21, 0.41, 6.80, z34Group, false, true); // 전면 문판
  addBox(0.036, 0.78, 0.50, walnutMat, 5.67, 0.41, 7.06, z34Group, false, true); // 좌측판
  addBox(0.036, 0.78, 0.50, walnutMat, 6.75, 0.41, 7.06, z34Group, false, true); // 우측판
  addBox(1.08, 0.036, 0.48, walnutMat, 6.21, 0.04, 7.06, z34Group, false, true); // 바닥판
  // 전면 양문 크롬 손잡이 2개
  addBox(0.018, 0.045, 0.022, chromeMat, 6.16, 0.64, 6.775, z34Group, false, false);
  addBox(0.018, 0.045, 0.022, chromeMat, 6.26, 0.64, 6.775, z34Group, false, false);

  const gMir = createRealMirror(1.18, 1.38, { color: 0xe2e8ee, textureWidth: 320, textureHeight: 320, zone: "zone34", maxDist: 15.0 });
  gMir.rotation.y = Math.PI;
  gMir.position.set(6.21, 1.62, 7.31);
  z34Group.add(gMir);

  // 속이 빈 48세그먼트 검은 원형 휴지통
  const gBinPts = [
    new THREE.Vector2(0.001, 0), new THREE.Vector2(0.092, 0), new THREE.Vector2(0.110, 0.26),
    new THREE.Vector2(0.102, 0.26), new THREE.Vector2(0.086, 0.012), new THREE.Vector2(0.001, 0.012)
  ];
  const gBin = new THREE.Mesh(new THREE.LatheGeometry(gBinPts, 48), blackGlossMat);
  gBin.position.set(6.74, 0.002, 6.66);
  z34Group.add(gBin);

  [0.0, 0.108].forEach((hy) => {
    const tp = new THREE.Mesh(tpRollGeom, whiteTowelMat);
    tp.position.set(6.66, gVanY + 0.046 + hy, 6.98);
    z34ClutterGroup.add(tp);
  });
  addRounded(0.24, 0.045, 0.18, 0.02, whiteTowelMat, 5.82, gVanY + 0.068, 7.04, z34ClutterGroup);
  colliders.push({ minX: 5.56, maxX: 6.84, minZ: 6.72, maxZ: Z_S + 0.1 });

  // 동측 게스트 변기 부스 반투명 에칭 강화유리 파티션 + 여닫이문
  addBox(0.018, H - 0.06, 0.73, frostedMat, X_TOI_DIV, H / 2, 6.985, z34Group, false, false);
  addBox(0.022, H - 0.06, 0.010, glassEdgeMat, X_TOI_DIV, H / 2, 6.62, z34Group, false, false);

  const gDoorCol = { minX: X_TOI_DIV - 0.08, maxX: X_TOI_DIV + 0.08, minZ: 5.80, maxZ: 6.62, disabled: true };
  colliders.push(gDoorCol);
  const gPv = new THREE.Group();
  gPv.position.set(X_TOI_DIV, (H - 0.14) / 2, 5.83);
  z34Group.add(gPv);
  const gdw = 0.77;
  const gDoorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.016, H - 0.16, gdw), frostedMat);
  gDoorGlass.position.z = gdw / 2;
  gPv.add(gDoorGlass);
  addBox(0.018, H - 0.16, 0.008, glassEdgeMat, 0, 0, gdw, gPv, false, false);
  addBox(0.04, 0.08, 0.05, chromeMat, 0, 0.85, 0.03, gPv, false, false);
  addBox(0.04, 0.08, 0.05, chromeMat, 0, -0.85, 0.03, gPv, false, false);
  addBox(0.07, 0.02, 0.36, chromeMat, -0.045, -0.18, gdw * 0.52, gPv, false, false);

  const gDoorInit = -1.22;
  gPv.rotation.y = gDoorInit;
  const guestToiletDoor = { pivot: gPv, angle: gDoorInit, target: gDoorInit, maxAngle: -1.38, colBox: gDoorCol };
  registerInteractable(gPv, {
    id: "guest_toilet_glass_door",
    getPrompt: () => Math.abs(guestToiletDoor.target) > 0.2 ? "게스트 변기 부스 유리문 닫기" : "게스트 변기 부스 유리문 열기",
    onInteract: () => {
      guestToiletDoor.target = Math.abs(guestToiletDoor.target) > 0.2 ? 0 : guestToiletDoor.maxAngle;
      return { sfx: "click", toast: Math.abs(guestToiletDoor.target) > 0.2 ? "🚽 게스트 변기 부스 개방" : "🚪 게스트 변기 부스 유리문을 닫았습니다." };
    }
  });

  // ★ v7 실사형 스마트 비데 도기 변기 (남벽 등진 북향 -Z, 사진 1000014522대로 뚜껑 열림!) ★
  const gToi = createSculptedToilet(whitePorcelainMat, chromeMat, true);
  gToi.position.set(7.62, 0, 6.96);
  gToi.rotation.y = Math.PI; // 로컬 +Z(앞)가 북쪽(-Z)을 향하도록!
  z34Group.add(gToi);

  const gMiniBin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 36), whitePorcelainMat);
  gMiniBin.position.set(8.14, 0.08, 7.12);
  z34Group.add(gMiniBin);
  colliders.push({ minX: 7.32, maxX: 7.92, minZ: 6.52, maxZ: Z_S + 0.1 });

  // 동벽: 전화기 · 비데 리모컨 · 빨간 비상벨 · 2구 휴지걸이
  const gwCtrl = new THREE.Group();
  gwCtrl.position.set(X_E - 0.04, 0.92, 6.62);
  z34Group.add(gwCtrl);
  addBox(0.05, 0.22, 0.085, new THREE.MeshStandardMaterial({ color: 0xd8cfc2, roughness: 0.45 }), 0, 0.04, -0.22, gwCtrl);
  addBox(0.025, 0.11, 0.18, steelMat, 0, 0.06, -0.04, gwCtrl);
  const gEmer = addBox(0.028, 0.085, 0.075, steelMat, 0, 0.06, 0.12, gwCtrl);
  const gEmerRed = addBox(0.032, 0.026, 0.036, redAlertMat, -0.008, 0.06, 0.12, gwCtrl, false, false);
  [-0.08, 0.09].forEach((tz) => {
    const r = new THREE.Mesh(tpRollGeom, whiteTowelMat);
    r.rotation.x = Math.PI / 2;
    r.position.set(-0.04, -0.08, tz - 0.05);
    gwCtrl.add(r);
  });
  const gEmerMeta = {
    id: "guest_emergency_bell",
    getPrompt: () => "게스트 화장실 전화기 · 빨간 비상벨 확인",
    onInteract: () => ({ sfx: "beep", toast: "🚨 [게스트 화장실 비상벨] 프론트 응답 없음 — 현관장 우측 내벽 철제 통신·배선함을 확인해 보세요!" })
  };
  registerInteractable(gEmer, gEmerMeta);
  registerInteractable(gEmerRed, gEmerMeta);

  // v15: 현관 & 게스트 화장실 2개 영구 고정 슬롯 (이동 중 팝핑 0%!)
  const _foyerRealLight = createVirtualPointLight(0xffcf84, 1.30, 5.8, 1.35);
  _foyerRealLight.position.set(7.05, 2.40, 5.05);
  const foyerHallLight = { get intensity() { return _foyerHallBase; }, set intensity(v) { _foyerHallBase = v; _foyerRealLight.intensity = _foyerHallBase + _foyerMirI * 0.45; } };
  const foyerMirrorLight = { get intensity() { return _foyerMirI; }, set intensity(v) { _foyerMirI = v; _foyerRealLight.intensity = _foyerHallBase + _foyerMirI * 0.45; } };

  const _guestRealLight = createVirtualPointLight(0xffcf84, 1.48, 5.8, 1.35);
  _guestRealLight.position.set(6.90, 2.42, 6.50);
  let _gvI = 1.35, _gtI = 1.15;
  const guestVanityLight = { get intensity() { return _gvI; }, set intensity(v) { _gvI = v; _guestRealLight.intensity = (_gvI + _gtI) * 0.60; } };
  const guestToiletLight = { get intensity() { return _gtI; }, set intensity(v) { _gtI = v; _guestRealLight.intensity = (_gvI + _gtI) * 0.60; } };

  colliders.push(
    { minX: X_E - 0.10, maxX: X_E + 0.16, minZ: Z_N - 0.3, maxZ: 4.49 },
    { minX: X_E - 0.10, maxX: X_E + 0.16, minZ: 5.51, maxZ: Z_S + 0.3 },
    { minX: X_W - 0.1,  maxX: X_E + 0.3, minZ: Z_N - 0.3, maxZ: Z_N + 0.08 },
    { minX: X_W - 0.1,  maxX: X_E + 0.3, minZ: Z_S - 0.08, maxZ: Z_S + 0.3 },
    { minX: X_W - 0.12, maxX: X_W + 0.08, minZ: Z_DIV, maxZ: Z_S + 0.1 },
    { minX: 6.78, maxX: X_E + 0.1, minZ: Z_DIV - 0.08, maxZ: Z_DIV + 0.08 },
    { minX: X_TOI_DIV - 0.06, maxX: X_TOI_DIV + 0.06, minZ: 6.62, maxZ: Z_S + 0.1 }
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
    mainEntryDoor,
    lights: { foyerHallLight, guestVanityLight, guestToiletLight }
  };
}
