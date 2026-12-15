import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { createSmoothRoundedBox } from "./furniture-core.js";
import { createRealMirror } from "./mirror-reflector.js";

function createMeterTiledBox(w, h, d, scaleU = 0.65, scaleV = 0.36) {
  const geom = new THREE.BoxGeometry(w, h, d);
  const pos = geom.attributes.position;
  const norm = geom.attributes.normal;
  const uv = geom.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    if (nx > 0.5) uv.setXY(i, (pz + d * 0.5) * scaleU, (py + h * 0.5) * scaleV);
    else if (ny > 0.5) uv.setXY(i, (px + w * 0.5) * scaleU, (pz + d * 0.5) * scaleU);
    else uv.setXY(i, (px + w * 0.5) * scaleU, (py + h * 0.5) * scaleV);
  }
  uv.needsUpdate = true;
  return geom;
}

function createWorldFloorGeom(x1, x2, z1, z2, tileW = 2.0, tileD = 2.0, flipCeil = false) {
  const geom = new THREE.PlaneGeometry(x2 - x1, z2 - z1);
  geom.rotateX(flipCeil ? Math.PI / 2 : -Math.PI / 2);
  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;
  const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + cx) / tileW, (pos.getZ(i) + cz) / tileD);
  }
  uv.needsUpdate = true;
  return geom;
}

function makeBlueFloorSignTex(isHighRise = true) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 384;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#060b14";
  ctx.fillRect(0, 0, 128, 384);
  ctx.strokeStyle = "#1e3a8a";
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 122, 378);
  ctx.fillStyle = "#38bdf8";
  ctx.shadowColor = "#38bdf8";
  ctx.shadowBlur = 10;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (isHighRise) {
    ctx.font = "800 22px monospace";
    ["38", "37", "36"].forEach((t, i) => ctx.fillText(t, 64, 34 + i * 26));
    ctx.font = "700 20px monospace";
    const leftC = ["27", "26", "25", "24", "23", "22", "4"];
    const rightC = ["34", "33", "32", "31", "30", "29", "28"];
    for (let i = 0; i < 7; i++) {
      ctx.fillText(leftC[i], 38, 134 + i * 27);
      ctx.fillText(rightC[i], 90, 134 + i * 27);
    }
    ctx.font = "800 22px monospace";
    ctx.fillText("1", 64, 332);
    ctx.fillText("B1", 64, 358);
  } else {
    ctx.font = "800 20px monospace";
    ["21", "20", "19", "18", "17", "16", "15", "14", "12", "11", "10", "4", "1", "B1"].forEach((t, i) => {
      ctx.fillText(t, 64, 24 + i * 25.5);
    });
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeLobbyDirScreenTex() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#081226";
  ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = "#1d4ed8";
  ctx.fillRect(0, 0, 256, 48);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "800 18px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("FLOOR DIRECTORY", 128, 30);
  ctx.textAlign = "left";
  ctx.font = "700 15px monospace";
  const rows = [
    ["38F", "무궁화 · 모모야마"],
    ["37F", "도림 · 가넷/펄 스위트"],
    ["36F", "벨뷰 · 아스터 연회장"],
    ["34F", "스위트 3416 · 객실"],
    ["22-33F", "메인타워 고층 객실"],
    ["4F", "피트니스 · 사우나"],
    ["3F", "사파이어 볼룸"],
    ["2F", "크리스탈 볼룸"],
    ["1F", "로비 · 델리카한스 · 채율"],
    ["B1", "아케이드 · 주차장"]
  ];
  rows.forEach(([fl, nm], idx) => {
    const y = 84 + idx * 41;
    ctx.fillStyle = "#60a5fa";
    ctx.fillText(fl, 18, y);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText(nm, 84, y);
    ctx.fillStyle = "rgba(148,163,184,0.22)";
    ctx.fillRect(16, y + 12, 224, 1);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ★ 실사 1:1 미쓰비시/롯데호텔 내부 조작 버튼 패널 텍스처 (좌/우 동일 버튼 배치 + 좌측 전용 상단 디스플레이!) ★
function makeInteriorButtonPanelTex(withDisplay = false, floorNum = 34) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = withDisplay ? 640 : 512;
  const ctx = c.getContext("2d");
  // 브러시드 다크 브론즈 패널 배경
  const grad = ctx.createLinearGradient(0, 0, 256, c.height);
  grad.addColorStop(0, "#3d2f22");
  grad.addColorStop(0.5, "#2b2016");
  grad.addColorStop(1, "#3b2d20");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, c.height);
  ctx.strokeStyle = "#c9a45c";
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, c.height - 8);

  let yOff = 18;
  // ★ 왼쪽 패널 위쪽에만 있는 디지털 층수 디스플레이! ★
  if (withDisplay) {
    ctx.fillStyle = "#060b14";
    ctx.fillRect(28, 22, 200, 92);
    ctx.strokeStyle = "#b89552";
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 22, 200, 92);
    ctx.fillStyle = "#38bdf8";
    ctx.shadowColor = "#38bdf8";
    ctx.shadowBlur = 12;
    ctx.font = "900 52px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(floorNum), 128, 69);
    ctx.shadowBlur = 0;
    yOff = 136;
  }

  const drawWideBtn = (y, num, sub, lit = false) => {
    ctx.fillStyle = lit ? "#451a03" : "#161310";
    ctx.fillRect(24, y, 208, 34);
    ctx.strokeStyle = lit ? "#fbbf24" : "#9c7e47";
    ctx.lineWidth = 2;
    ctx.strokeRect(24, y, 208, 34);
    ctx.fillStyle = lit ? "#fde047" : "#f8fafc";
    ctx.font = "800 18px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(num, 36, y + 17);
    if (sub) {
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "600 11px sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(sub, 222, y + 23);
    }
  };

  // 상단 직사각형 길쭉이 버튼 3개: 38, 37, 36 (35층 없음! 우하단 식음업장 표기!)
  drawWideBtn(yOff,      "38", "무궁화 · 모모야마", false);
  drawWideBtn(yOff + 40, "37", "도림 · 연회장",     false);
  drawWideBtn(yOff + 80, "36", "연회장",            false);

  // 중단 정사각형 2줄 버튼: 좌(27..22) / 우(34..28 -> 34가 오른쪽 위 정사각형 마지막!)
  const sqY = yOff + 126;
  const leftSq  = ["27", "26", "25", "24", "23", "22"];
  const rightSq = ["34", "33", "32", "31", "30", "29", "28"];
  for (let i = 0; i < 7; i++) {
    const ry = sqY + i * 36;
    if (i < leftSq.length) {
      ctx.fillStyle = "#161310";
      ctx.fillRect(26, ry, 92, 30);
      ctx.strokeStyle = "#9c7e47";
      ctx.strokeRect(26, ry, 92, 30);
      ctx.fillStyle = "#f1f5f9";
      ctx.font = "800 17px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(leftSq[i], 72, ry + 15);
    }
    const rNum = rightSq[i];
    const isLit = String(floorNum) === rNum;
    ctx.fillStyle = isLit ? "#451a03" : "#161310";
    ctx.fillRect(138, ry, 92, 30);
    ctx.strokeStyle = isLit ? "#fbbf24" : "#9c7e47";
    ctx.strokeRect(138, ry, 92, 30);
    ctx.fillStyle = isLit ? "#fde047" : "#f1f5f9";
    ctx.font = "800 17px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(rNum, 184, ry + 15);
  }

  // 하단 직사각형 길쭉이 버튼: 4, 3, 2, 1(로비), B1
  const botY = sqY + 7 * 36 + 8;
  const hRow = 26;
  [
    ["4",  "피트니스 · 사우나", false],
    ["1",  "로비 LOBBY",        floorNum === 1],
    ["B1", "아케이드 · 주차장", false]
  ].forEach(([n, s, lit], idx) => {
    const y = botY + idx * (hRow + 5);
    ctx.fillStyle = lit ? "#451a03" : "#161310";
    ctx.fillRect(24, y, 208, hRow);
    ctx.strokeStyle = lit ? "#fbbf24" : "#9c7e47";
    ctx.strokeRect(24, y, 208, hRow);
    ctx.fillStyle = lit ? "#fde047" : "#f8fafc";
    ctx.font = "800 15px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(n, 36, y + hRow / 2);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "600 10px sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(s, 222, y + hRow - 7);
  });

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// =========================================================================
// ★ 공통 익스포트: 실사 1:1 롯데호텔 서울 미쓰비시 엘리베이터 내부 캐빈 빌더 (34F & 1F 공용!) ★
//   - 로컬 +Z가 출입문 방향, -Z가 뒷벽(거울), 타고 돌아서면(문 방향 +Z를 바라보면):
//     * 왼쪽 = +X 벽 (상단 디지털 디스플레이 + 버튼 패널!)
//     * 오른쪽 = -X 벽 (동일 버튼 패널!)
// =========================================================================
export function buildLotteElevatorCabin(parent, tex, options = {}) {
  const {
    x = 0, y = 0, z = 0,
    rotY = 0,
    width = 1.66,
    depth = 1.62,
    height = 2.34,
    currentFloor = 34,
    cabinId = "elev_34f",
    registerInteractable = null,
    onOpenPanel = null
  } = options;

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  parent.add(g);

  const floorMat = new THREE.MeshStandardMaterial({
    map: tex.elevFloorMap, emissive: 0xffe6c4, emissiveMap: tex.elevFloorMap, emissiveIntensity: 0.58,
    roughness: 0.22, metalness: 0.08
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.elevWallMap, emissive: 0xffd9a8, emissiveMap: tex.elevWallMap, emissiveIntensity: 0.50,
    roughness: 0.26, metalness: 0.22
  });
  const ceilMat = new THREE.MeshBasicMaterial({ map: tex.elevCeilMap });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9b366, emissive: 0x7c5f28, emissiveIntensity: 0.38, roughness: 0.22, metalness: 0.90
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x261d16, emissive: 0x1c140e, emissiveIntensity: 0.35, roughness: 0.32, metalness: 0.65
  });

  // 1) 인레이드 다이아몬드 테두리 대리석 바닥 + 스테인드글라스 천장 + MITSUBISHI 황동 문지방
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), floorMat);
  fl.rotation.x = -Math.PI / 2;
  fl.position.set(0, 0.012, 0);
  g.add(fl);

  const cl = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), ceilMat);
  cl.rotation.x = Math.PI / 2;
  cl.position.set(0, height - 0.02, 0);
  g.add(cl);

  const sill = new THREE.Mesh(new THREE.BoxGeometry(width, 0.016, 0.14), brassMat);
  sill.position.set(0, 0.008, depth / 2 + 0.04);
  g.add(sill);

  // 2) 뒷벽(-Z) · 좌벽(+X) · 우벽(-X) 마호가니·골드 실사 패널 + 3면 브라스 핸드레일!
  const backW = new THREE.Mesh(new THREE.PlaneGeometry(width, height), wallMat);
  backW.position.set(0, height / 2, -depth / 2 + 0.02);
  g.add(backW);

  const leftW = new THREE.Mesh(new THREE.PlaneGeometry(depth, height), wallMat);
  leftW.rotation.y = -Math.PI / 2;
  leftW.position.set(width / 2 - 0.02, height / 2, 0);
  g.add(leftW);

  const rightW = new THREE.Mesh(new THREE.PlaneGeometry(depth, height), wallMat);
  rightW.rotation.y = Math.PI / 2;
  rightW.position.set(-width / 2 + 0.02, height / 2, 0);
  g.add(rightW);

  // 앞벽 좌/우 브론즈 도어 리턴 패널 (문폭 1.14m 바깥쪽)
  const retW = (width - 1.14) / 2;
  [-1, 1].forEach((s) => {
    const ret = new THREE.Mesh(new THREE.BoxGeometry(retW, height, 0.08), darkMetalMat);
    ret.position.set(s * (width / 2 - retW / 2), height / 2, depth / 2 - 0.02);
    g.add(ret);
  });

  // 3D 브라스 핸드레일 3면 (높이 0.88m)
  const hrBack = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, width - 0.18, 20), brassMat);
  hrBack.rotation.z = Math.PI / 2;
  hrBack.position.set(0, 0.88, -depth / 2 + 0.08);
  g.add(hrBack);
  [-1, 1].forEach((s) => {
    const hrSide = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, depth - 0.24, 20), brassMat);
    hrSide.rotation.x = Math.PI / 2;
    hrSide.position.set(s * (width / 2 - 0.08), 0.88, 0);
    g.add(hrSide);
  });

  // 3) ★ 타고 돌아서서 왼쪽(+X, 상단 디스플레이 O) & 오른쪽(-X, 동일 버튼 패널) 조작반! ★
  const leftPanelTex = makeInteriorButtonPanelTex(true, currentFloor);
  const rightPanelTex = makeInteriorButtonPanelTex(false, currentFloor);

  // 왼쪽 패널(+X 벽 앞쪽, 상단에 디지털 층수 디스플레이 포함!)
  const lPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.028, 0.82, 0.30),
    new THREE.MeshBasicMaterial({ map: leftPanelTex })
  );
  lPanel.position.set(width / 2 - 0.036, 1.32, depth / 2 - 0.32);
  g.add(lPanel);

  // 오른쪽 패널(-X 벽 앞쪽, 디스플레이 없이 동일 버튼 배치!)
  const rPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.028, 0.66, 0.30),
    new THREE.MeshBasicMaterial({ map: rightPanelTex })
  );
  rPanel.position.set(-width / 2 + 0.036, 1.24, depth / 2 - 0.32);
  g.add(rPanel);

  if (registerInteractable && onOpenPanel) {
    const panelMeta = {
      id: `${cabinId}_panel`,
      getPrompt: () => currentFloor === 34
        ? "엘리베이터 층수 버튼 패널 (1F 로비 이동)"
        : "엘리베이터 층수 버튼 패널 (34F 스위트 이동)",
      onInteract: () => {
        onOpenPanel(currentFloor);
        return { sfx: "beep" };
      }
    };
    registerInteractable(lPanel, panelMeta);
    registerInteractable(rPanel, panelMeta);
  }

  return g;
}

// =========================================================================
// ★ ZONE 7: 1층 그랜드 엘리베이터 홀 (8기) + 1층 그랜드 호텔 로비 (360° 실사 1:1 재현!) ★
//   좌표: X ∈ [100.0 .. 144.0], Z ∈ [-18.0 .. +26.0] (34F와 100% 공간 분리!)
// =========================================================================
export function buildZone7Lobby(scene, tex, shell, registerInteractable, colliders, callbacks) {
  const z7Group = new THREE.Group();
  z7Group.name = "ZONE7_1F_LOBBY";
  z7Group.visible = false; // 부팅 시 34F에 있으므로 숨김 (1F 도착 시 자동 ON -> 0 FPS 손실!)
  scene.add(z7Group);

  const H_HALL = 3.55;
  const H_LOBBY = 4.10;
  const H_VAULT = 4.55;
  const WARM_LIT = 0xffe8c8;

  const { darkTrimMat, chromeMat } = shell.sharedMats;

  const makeUnitMat = (srcTex, emInt, props) => {
    const t = srcTex.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 1);
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      map: t, emissive: WARM_LIT, emissiveMap: t, emissiveIntensity: emInt, ...props
    });
  };

  // 1F 로비 핵심 실사 재질
  const teakMat = makeUnitMat(tex.lobbyTeakMap, 0.62, { roughness: 0.38, metalness: 0.06, envMapIntensity: 0.55 });
  const stoneMat = makeUnitMat(tex.lobbyStoneMap, 0.68, { roughness: 0.32, metalness: 0.04, envMapIntensity: 0.55 });
  const lobbyFloorTex = tex.hallMarbleMap.clone();
  lobbyFloorTex.wrapS = lobbyFloorTex.wrapT = THREE.RepeatWrapping;
  lobbyFloorTex.repeat.set(1, 1);
  lobbyFloorTex.needsUpdate = true;
  const lobbyMarbleMat = new THREE.MeshPhysicalMaterial({
    map: lobbyFloorTex, emissive: 0xffebd0, emissiveMap: lobbyFloorTex, emissiveIntensity: 0.74,
    roughness: 0.10, metalness: 0.04, clearcoat: 0.95, clearcoatRoughness: 0.06, envMapIntensity: 1.25
  });
  const ochreBandMat = new THREE.MeshStandardMaterial({
    color: 0xb08b4f, emissive: 0x7c5e2d, emissiveIntensity: 0.52, roughness: 0.18,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  });
  const plinthMarbleMat = new THREE.MeshStandardMaterial({
    color: 0xddd3c2, emissive: 0x8f8270, emissiveIntensity: 0.48, roughness: 0.24
  });
  const bronzeDoorMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a1e, emissive: 0x261a12, emissiveIntensity: 0.42, roughness: 0.24, metalness: 0.82, envMapIntensity: 1.25
  });
  const bronzeTrimMat = new THREE.MeshStandardMaterial({
    color: 0x7a5938, emissive: 0x45311c, emissiveIntensity: 0.38, roughness: 0.26, metalness: 0.85, envMapIntensity: 1.15
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4af6a, emissive: 0x8a6a30, emissiveIntensity: 0.40, roughness: 0.24, metalness: 0.88
  });
  const ceilWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf4eee4, emissive: 0xffe6c2, emissiveIntensity: 0.58, roughness: 0.86
  });
  const vaultSilverMat = new THREE.MeshStandardMaterial({
    color: 0xe6dfd0, emissive: 0xffe4b8, emissiveIntensity: 0.64, roughness: 0.42, metalness: 0.25
  });
  const coveGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff0cc });
  const cyanExitMat = new THREE.MeshBasicMaterial({ color: 0x4de6ff });
  const glassLobbyMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeeff, roughness: 0.05, metalness: 0.12, clearcoat: 1.0, transparent: true, opacity: 0.32, side: THREE.DoubleSide
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x1d1714, emissive: 0x1a1410, emissiveIntensity: 0.35, roughness: 0.36
  });
  const navyOrnMat = new THREE.MeshStandardMaterial({
    color: 0x172554, emissive: 0x1e3a8a, emissiveIntensity: 0.42, roughness: 0.28, metalness: 0.35
  });
  const treeFoliageMat = new THREE.MeshStandardMaterial({
    color: 0x1c4532, emissive: 0x1a3a26, emissiveIntensity: 0.48, roughness: 0.85
  });
  const warmFairyMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
  const blueFairyMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa });
  const goldBaubleMat = new THREE.MeshStandardMaterial({ color: 0xeab308, emissive: 0x854d0e, emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.88 });
  const amberLampMat = new THREE.MeshBasicMaterial({ color: 0xffc64b });
  const leafGreenMat = new THREE.MeshStandardMaterial({ color: 0x2f5e36, emissive: 0x1f4024, emissiveIntensity: 0.45, roughness: 0.82 });

  const highLedMat = new THREE.MeshBasicMaterial({ map: makeBlueFloorSignTex(true) });
  const lowLedMat  = new THREE.MeshBasicMaterial({ map: makeBlueFloorSignTex(false) });
  const dirScreenMat = new THREE.MeshBasicMaterial({ map: makeLobbyDirScreenTex() });

  function addBox(w, h, d, mat, x, y, z, parent = z7Group) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  function addTiledWall(w, h, d, mat, x, y, z, su = 0.65, sv = 0.36, parent = z7Group) {
    const m = new THREE.Mesh(createMeterTiledBox(w, h, d, su, sv), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  function addFloorSlab(x1, x2, z1, z2, y, mat, tw = 1.8, td = 1.8, flipCeil = false) {
    const m = new THREE.Mesh(createWorldFloorGeom(x1, x2, z1, z2, tw, td, flipCeil), mat);
    m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    z7Group.add(m);
    return m;
  }

  // 크리스마스 트리 빌더 (다층 원뿔 + 황금/네이비 오너먼트 + 따뜻한 꼬마전구!)
  function buildChristmasTree(x, y, z, scale = 1.0, withPlinth = true) {
    const tg = new THREE.Group();
    tg.position.set(x, y, z);
    z7Group.add(tg);
    if (withPlinth) {
      const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.95 * scale, 1.02 * scale, 0.14, 36), darkWoodMat);
      pl.position.y = 0.07;
      tg.add(pl);
    }
    const tiers = [
      [0.95, 1.10, 0.72],
      [0.78, 1.00, 1.38],
      [0.58, 0.90, 1.98],
      [0.36, 0.80, 2.52]
    ];
    tiers.forEach(([r, h, ty], ti) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r * scale, h * scale, 24), treeFoliageMat);
      cone.position.y = ty * scale;
      tg.add(cone);
      const count = 8 - ti;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + ti * 0.6;
        const br = r * 0.78 * scale;
        const b = new THREE.Mesh(
          new THREE.SphereGeometry(0.052 * scale, 12, 10),
          i % 3 === 0 ? warmFairyMat : (i % 3 === 1 ? blueFairyMat : goldBaubleMat)
        );
        b.position.set(Math.cos(a) * br, (ty - h * 0.22) * scale, Math.sin(a) * br);
        tg.add(b);
      }
    });
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11 * scale, 0), warmFairyMat);
    star.position.y = 3.02 * scale;
    tg.add(star);
    return tg;
  }

  // 대형 원형 크리스탈 드럼 샹들리에 빌더 (사진 1000014801·4802·4804!)
  function buildLobbyChandelier(x, y, z, radius = 0.88) {
    const cg = new THREE.Group();
    cg.position.set(x, y, z);
    z7Group.add(cg);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 16), chromeMat);
    stem.position.y = 0.32;
    cg.add(stem);
    const ringTop = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.025, 12, 36), bronzeTrimMat);
    ringTop.rotation.x = Math.PI / 2;
    ringTop.position.y = 0.14;
    cg.add(ringTop);
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 0.92, 0.44, 36, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfff4d8, transparent: true, opacity: 0.86, side: THREE.DoubleSide })
    );
    drum.position.y = -0.06;
    cg.add(drum);
    const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.88, 32), coveGlowMat);
    glowDisc.rotation.x = Math.PI / 2;
    glowDisc.position.y = -0.26;
    cg.add(glowDisc);
  }

  // =========================================================================
  // [PART A] 1층 그랜드 엘리베이터 홀 (X = 102.0 .. 122.0, Z = -3.40 .. +3.40)
  //          8기 다크브론즈 엘리베이터 (앞 4기 고층부 + 오목 브론즈 기둥 + 뒤 4기 저층부) + 끝단 폭포 통유리 & 트리!
  // =========================================================================
  const X_WF = 102.0;    // 서쪽 끝 폭포 통유리 벽
  const X_PORTAL = 122.0; // 동쪽 로비 진입 포탈
  const Z_EH_N = -3.40;
  const Z_EH_S =  3.40;

  // 바닥 & 2연속 아치형 우물천장 (0.000mm 비겹침 맞대기: X=102.0..122.0!)
  addFloorSlab(X_WF, X_PORTAL, Z_EH_N, Z_EH_S, 0.002, lobbyMarbleMat, 1.7, 1.7, false);
  addFloorSlab(X_WF, X_PORTAL, Z_EH_N, Z_EH_S, H_HALL + 0.42, vaultSilverMat, 3.0, 3.0, true);
  // 2개 아치형 우물천장 외곽 하강 소핏 (전반부 X=112.6..121.6 / 후반부 X=102.6..111.4)
  addBox(20.0, 0.42, 0.90, ceilWhiteMat, 112.0, H_HALL + 0.21, Z_EH_N + 0.45);
  addBox(20.0, 0.42, 0.90, ceilWhiteMat, 112.0, H_HALL + 0.21, Z_EH_S - 0.45);
  addBox(1.40, 0.42, 5.00, ceilWhiteMat, 112.0, H_HALL + 0.21, 0);
  addBox(0.80, 0.42, 5.00, ceilWhiteMat, X_WF + 0.40, H_HALL + 0.21, 0);
  addBox(0.80, 0.42, 5.00, ceilWhiteMat, X_PORTAL - 0.40, H_HALL + 0.21, 0);
  // 우물천장 간접등 띠 & 다운라이트
  [107.0, 117.1].forEach((bx) => {
    addBox(7.8, 0.04, 0.04, coveGlowMat, bx, H_HALL + 0.08, Z_EH_N + 0.92);
    addBox(7.8, 0.04, 0.04, coveGlowMat, bx, H_HALL + 0.08, Z_EH_S - 0.92);
    [-1.4, 1.4].forEach((ox) => {
      const dl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 20), coveGlowMat);
      dl.position.set(bx + ox, H_HALL + 0.40, 0);
      z7Group.add(dl);
    });
  });

  // ★ 서쪽 끝단(X = 102.0): 야외 인공 폭포 & 정원 통유리(lobbyWaterfallMap) + THE GRAND LOTTE 크리스마스 트리 + 돔 CCTV! ★
  addTiledWall(0.30, H_HALL, 2.25, stoneMat, X_WF + 0.15, H_HALL / 2, Z_EH_N + 1.125, 0.55, 0.35);
  addTiledWall(0.30, H_HALL, 2.25, stoneMat, X_WF + 0.15, H_HALL / 2, Z_EH_S - 1.125, 0.55, 0.35);
  const wfWindow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.50, H_HALL),
    new THREE.MeshBasicMaterial({ map: tex.lobbyWaterfallMap })
  );
  wfWindow.rotation.y = Math.PI / 2;
  wfWindow.position.set(X_WF + 0.02, H_HALL / 2, 0);
  z7Group.add(wfWindow);
  const wfGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.48, H_HALL), glassLobbyMat);
  wfGlass.rotation.y = Math.PI / 2;
  wfGlass.position.set(X_WF + 0.08, H_HALL / 2, 0);
  z7Group.add(wfGlass);
  const wfTree = buildChristmasTree(X_WF + 1.05, 0, 0, 0.95, true);
  registerInteractable(wfTree, {
    id: "lobby_waterfall_tree",
    getPrompt: () => "THE GRAND LOTTE 폭포 앞 크리스마스 트리 확인",
    onInteract: () => ({ sfx: "chime", toast: "🎄 [1F 엘리베이터 홀] 창밖 인공 폭포와 반짝이는 크리스마스 트리입니다." })
  });
  colliders.push({ minX: X_WF, maxX: X_WF + 2.05, minZ: -1.05, maxZ: 1.05 });

  // ★ 1층 8기 다크브론즈 엘리베이터 (앞 고층부 4기 + 오목 브론즈 기둥 + 뒤 저층부 4기!) ★
  //   남측 고층부 #6번 엘리베이터(X = 115.65, Z = +3.40)가 34층 3416호 직결 작동 엘리베이터!
  const lobbyElevDoors = [];
  let lobbyElev6Open = false;
  const lobbyCallLedMats = [];

  function build1FElevatorBank(wallZ, faceDirZ, bankXCenters, isHighRise, bankTag) {
    // 2기 엘리베이터 (각 문폭 1.16m, 높이 2.28m) + 중앙 트래버틴 피어(1.60m)
    const midX = (bankXCenters[0] + bankXCenters[1]) / 2;
    addTiledWall(1.56, H_HALL, 0.24, stoneMat, midX, H_HALL / 2, wallZ - faceDirZ * 0.12, 0.55, 0.35);

    // 돌출형 파란 LED 층수 안내판 (사진 1000014808~4810!)
    const ledSign = addBox(0.32, 0.78, 0.08, isHighRise ? highLedMat : lowLedMat, midX, 2.55, wallZ + faceDirZ * 0.22);
    // 중앙 황동 호출 패널 + 원형 방향등 4개
    const cPanel = addBox(0.14, 0.52, 0.03, brassMat, midX, 1.32, wallZ + faceDirZ * 0.02);
    const upLed = new THREE.Mesh(new THREE.CircleGeometry(0.026, 20), new THREE.MeshBasicMaterial({ color: 0xfde68a }));
    upLed.rotation.y = faceDirZ > 0 ? 0 : Math.PI;
    upLed.position.set(midX, 1.24, wallZ + faceDirZ * 0.04);
    z7Group.add(upLed);
    if (isHighRise) lobbyCallLedMats.push(upLed.material);

    [midX - 0.52, midX + 0.52].forEach((lx) => {
      [1.82, 2.12].forEach((ly) => {
        const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 20), darkTrimMat);
        lan.rotation.x = Math.PI / 2;
        lan.position.set(lx, ly, wallZ + faceDirZ * 0.015);
        z7Group.add(lan);
      });
    });

    if (isHighRise) {
      const callMeta = {
        id: `lobby_elev_call_${bankTag}`,
        getPrompt: () => lobbyElev6Open ? "1F 고층부 엘리베이터(6호기) 문 닫기" : "1F 고층부 엘리베이터 호출 (▲ 34F 스위트행)",
        onInteract: () => {
          lobbyElev6Open = !lobbyElev6Open;
          if (lobbyElevDoors[0]) lobbyElevDoors[0].target = lobbyElev6Open ? 0.88 : 0.0;
          lobbyCallLedMats.forEach((m) => m.color.setHex(lobbyElev6Open ? 0x38bdf8 : 0xfde68a));
          return {
            sfx: "chime",
            toast: lobbyElev6Open
              ? "🛗 [1F 6호기 도착] 띵— ♪ 문이 열립니다! 안으로 들어가 조작 패널에서 34F를 누르세요."
              : "🛗 1F 6호기 엘리베이터 문이 닫힙니다."
          };
        }
      };
      registerInteractable(cPanel, callMeta);
      registerInteractable(upLed, callMeta);
    }

    bankXCenters.forEach((ex, idx) => {
      const ew = 1.16, eh = 2.28;
      // 다크 브론즈 외곽 프레임 & 상단 브론즈 헤더
      addBox(0.22, H_HALL, 0.28, bronzeTrimMat, ex - ew / 2 - 0.11, H_HALL / 2, wallZ - faceDirZ * 0.06);
      addBox(0.22, H_HALL, 0.28, bronzeTrimMat, ex + ew / 2 + 0.11, H_HALL / 2, wallZ - faceDirZ * 0.06);
      addBox(ew, H_HALL - eh, 0.28, bronzeDoorMat, ex, eh + (H_HALL - eh) / 2, wallZ - faceDirZ * 0.06);

      // 양쪽 다크 브론즈 슬라이딩 도어
      const leafW = ew / 2;
      const lMesh = new THREE.Mesh(new THREE.BoxGeometry(leafW, eh, 0.04), bronzeDoorMat);
      const rMesh = new THREE.Mesh(new THREE.BoxGeometry(leafW, eh, 0.04), bronzeDoorMat);
      lMesh.position.set(ex - leafW / 2, eh / 2, wallZ - faceDirZ * 0.06);
      rMesh.position.set(ex + leafW / 2, eh / 2, wallZ - faceDirZ * 0.06);
      z7Group.add(lMesh, rMesh);

      // ★ 1F 고층부 남측 6호기(bankTag="high_s", idx=0 -> X=115.65, Z=+3.40)에 실사 1:1 미쓰비시 내부 캐빈 + 출입 가능 동적 충돌체 장착! ★
      if (bankTag === "high_s" && idx === 0) {
        const doorCol = { minX: ex - ew / 2 - 0.04, maxX: ex + ew / 2 + 0.04, minZ: wallZ - 0.14, maxZ: wallZ + 0.14, disabled: false };
        colliders.push(doorCol);
        buildLotteElevatorCabin(z7Group, tex, {
          x: ex, y: 0, z: wallZ + 0.88,
          rotY: Math.PI, // 로컬 +Z(문)가 북쪽(-Z, 홀 방향)을 향하도록!
          width: 1.66, depth: 1.62, height: 2.34,
          currentFloor: 1,
          cabinId: "elev_1f_no6",
          registerInteractable,
          onOpenPanel: callbacks && callbacks.openElevatorPanel
        });
        // 캐빈 3면 외벽 충돌체
        colliders.push(
          { minX: ex - 0.90, maxX: ex - 0.78, minZ: wallZ, maxZ: wallZ + 1.74 },
          { minX: ex + 0.78, maxX: ex + 0.90, minZ: wallZ, maxZ: wallZ + 1.74 },
          { minX: ex - 0.90, maxX: ex + 0.90, minZ: wallZ + 1.62, maxZ: wallZ + 1.80 }
        );
        lobbyElevDoors.push({ id: "elev_1f_6", lMesh, rMesh, ex, leafW, open: 0, target: 0, colBox: doorCol });
      }
    });
  }

  // 앞 고층부 4기 (X = 115.65 & 118.80) + 뒤 저층부 4기 (X = 105.60 & 108.75)
  build1FElevatorBank(Z_EH_S, -1, [115.65, 118.80], true,  "high_s");
  build1FElevatorBank(Z_EH_N, +1, [115.65, 118.80], true,  "high_n");
  build1FElevatorBank(Z_EH_S, -1, [105.60, 108.75], false, "low_s");
  build1FElevatorBank(Z_EH_N, +1, [105.60, 108.75], false, "low_n");

  // ★ 중앙 오목 브론즈 기둥 디바이더 (X = 112.0, 양쪽 Z_EH_N / Z_EH_S — 사진 1000014810·4811!) ★
  [Z_EH_N, Z_EH_S].forEach((wz) => {
    const dir = wz < 0 ? +1 : -1;
    addTiledWall(2.60, H_HALL, 0.34, stoneMat, 112.15, H_HALL / 2, wz - dir * 0.08, 0.55, 0.35);
    addBox(0.56, H_HALL, 0.42, bronzeTrimMat, 112.15, H_HALL / 2, wz - dir * 0.04);
    // 양끝 트래버틴 연결 벽
    addTiledWall(2.80, H_HALL, 0.24, stoneMat, 103.40, H_HALL / 2, wz - dir * 0.12, 0.55, 0.35);
    addTiledWall(2.40, H_HALL, 0.24, stoneMat, 120.80, H_HALL / 2, wz - dir * 0.12, 0.55, 0.35);
  });

  // 1F 엘베홀 외벽 충돌체 (남측 6호기 X=115.07..116.23만 개방!)
  colliders.push(
    { minX: X_WF - 0.3, maxX: X_WF + 0.22, minZ: Z_EH_N - 0.2, maxZ: Z_EH_S + 0.2 },
    { minX: X_WF, maxX: X_PORTAL, minZ: Z_EH_N - 0.3, maxZ: Z_EH_N + 0.12 },
    { minX: X_WF, maxX: 115.04, minZ: Z_EH_S - 0.12, maxZ: Z_EH_S + 0.3 },
    { minX: 116.26, maxX: X_PORTAL, minZ: Z_EH_S - 0.12, maxZ: Z_EH_S + 0.3 }
  );

  // =========================================================================
  // [PART B] 1층 그랜드 호텔 로비 (X = 122.0 .. 142.0, Z = -16.0 .. +24.0)
  //          사진 1000014799 ~ 1000014807 360° 1:1 재현!
  // =========================================================================
  const X_LOB_W = 122.0; // 서벽 (엘베홀 포탈 · 프론트 데스크 · 화단/계단 · 와인 쇼케이스)
  const X_LOB_E = 141.0; // 동벽 (12시 현관 회전문 · 자동문 · 채율 쇼윈도우 · 남측 아케이드 파사드)
  const Z_LOB_N = -15.5; // 북벽 (9시 델리카한스 베이커리 쇼케이스!)
  const Z_LOB_S =  23.5; // 남벽 (3시 메인 아케이드 연장!)

  // 1) 1층 로비 광택 대리석 바닥 & 천장 (X = 122.0 .. 141.0 -> 엘베홀과 0.000mm 정확 맞대기!)
  addFloorSlab(X_LOB_W, X_LOB_E, Z_LOB_N, Z_LOB_S, 0.002, lobbyMarbleMat, 1.8, 1.8, false);
  addFloorSlab(X_LOB_W, X_LOB_E, Z_LOB_N, Z_LOB_S, H_LOBBY, ceilWhiteMat, 2.5, 2.5, true);

  // 바닥 황토색 대리석 사각 보더 패턴 (로비 중앙 + 남측 아케이드 + 북측 베이커리 앞 — polygonOffset 적용!)
  const addFloorBorderRect = (x1, x2, z1, z2, bw = 0.22) => {
    const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    const w = x2 - x1, d = z2 - z1;
    const mk = (pw, pd, px, pz) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), ochreBandMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(px, 0.006, pz);
      z7Group.add(m);
    };
    mk(w, bw, cx, z1); mk(w, bw, cx, z2);
    mk(bw, d - bw, x1, cz); mk(bw, d - bw, x2, cz);
  };
  addFloorBorderRect(124.2, 136.8, -3.6,  4.2);
  addFloorBorderRect(126.5, 138.8,  5.5, 21.5);
  addFloorBorderRect(126.5, 136.5, -13.5, -5.0);

  // 중앙 아치형 우물천장 + 대형 크리스탈 드럼 샹들리에 3기 (사진 1000014800~4804!)
  buildLobbyChandelier(129.0, H_LOBBY - 0.45, 0.0, 1.05);   // 로비 중앙 샹들리에
  buildLobbyChandelier(133.5, H_LOBBY - 0.45, 13.5, 0.95);  // 남측 아케이드 샹들리에 1
  buildLobbyChandelier(133.5, H_LOBBY - 0.45, 19.5, 0.95);  // 남측 아케이드 샹들리에 2
  buildLobbyChandelier(131.5, H_LOBBY - 0.45, -10.5, 0.85); // 북측 베이커리 앞 샹들리에
  // 천장 우드 대형 들보 (사진 14799·14802·14806!)
  addBox(0.90, 0.45, 39.0, teakMat, 137.4, H_LOBBY - 0.22, 4.0);
  addBox(0.90, 0.45, 39.0, teakMat, 129.6, H_LOBBY - 0.22, 4.0);
  addBox(19.0, 0.45, 0.90, teakMat, 131.5, H_LOBBY - 0.22, -4.4);
  addBox(19.0, 0.45, 0.90, teakMat, 131.5, H_LOBBY - 0.22,  4.6);

  // 2) ★ 굵은 허니 티크 사각 기둥 열 (하단 베이지 대리석 걸레받이 — 사진 14799~14805!) ★
  function buildTeakColumn(x, z, w = 1.24, d = 1.24) {
    addBox(w + 0.06, 0.62, d + 0.06, plinthMarbleMat, x, 0.31, z);
    addTiledWall(w, H_LOBBY - 0.62, d, teakMat, x, 0.62 + (H_LOBBY - 0.62) / 2, z, 0.55, 0.35);
    colliders.push({ minX: x - w / 2 - 0.05, maxX: x + w / 2 + 0.05, minZ: z - d / 2 - 0.05, maxZ: z + d / 2 + 0.05 });
  }
  // 동측 파사드 열 & 중앙 아케이드 열
  [[137.4, 4.6], [137.4, 12.2], [137.4, 19.4], [129.6, 5.2], [129.6, 13.8], [129.6, 20.5], [129.6, -4.8]].forEach(([cx, cz]) => {
    buildTeakColumn(cx, cz);
  });

  // 3) ★ 12시 방향 (동벽 X = 141.0): 브론즈 프레임 중앙 회전문 + 좌우 유리 자동문 + 블루아워 바깥 차도! (사진 14799·14804!) ★
  // 바깥 블루아워 배경 스크린 (X = 143.5)
  const outBg = new THREE.Mesh(
    new THREE.PlaneGeometry(24.0, H_LOBBY + 1.5),
    new THREE.MeshBasicMaterial({ map: tex.seoulSkylineMap })
  );
  outBg.rotation.y = -Math.PI / 2;
  outBg.position.set(143.4, H_LOBBY / 2, 6.0);
  z7Group.add(outBg);

  // 중앙 회전문 (X = 140.4, Z = 0.0, 반지름 1.25m, 4날개 유리 회전문!)
  const revG = new THREE.Group();
  revG.position.set(140.2, 0, 0.0);
  z7Group.add(revG);
  const revDrum = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.32, 2.75, 32, 1, true), glassLobbyMat);
  revDrum.position.y = 1.375;
  revG.add(revDrum);
  const revCap = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.36, 0.24, 32), bronzeTrimMat);
  revCap.position.y = 2.84;
  revG.add(revCap);
  const revWings = new THREE.Group();
  revG.add(revWings);
  const revCore = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.75, 16), bronzeTrimMat);
  revCore.position.y = 1.375;
  revWings.add(revCore);
  for (let i = 0; i < 4; i++) {
    const wg = new THREE.Group();
    wg.rotation.y = (i * Math.PI) / 2;
    const gLeaf = addBox(1.22, 2.60, 0.025, glassLobbyMat, 0.61, 1.35, 0, wg);
    addBox(1.24, 0.14, 0.04, bronzeTrimMat, 0.62, 0.10, 0, wg);
    addBox(1.24, 0.10, 0.04, bronzeTrimMat, 0.62, 2.65, 0, wg);
    addBox(0.05, 2.65, 0.04, bronzeTrimMat, 1.22, 1.35, 0, wg);
    revWings.add(wg);
  }
  registerInteractable(revDrum, {
    id: "lobby_revolving_door",
    getPrompt: () => "1F 호텔 메인 회전문 확인 (야외 차도)",
    onInteract: () => ({
      sfx: "click",
      toast: "🚪 [더그랜드롯데 서울 1F 정문] 회전문 너머로 해질녘 소공동 로비 차도가 보입니다!"
    })
  });
  // 좌/우 유리 자동문 + 브론즈 상단 파사드 + 청록 EXIT등
  addBox(0.14, H_LOBBY - 2.90, 26.0, bronzeTrimMat, X_LOB_E, 2.90 + (H_LOBBY - 2.90) / 2, 9.0);
  addBox(0.06, 2.90, 2.40, glassLobbyMat, X_LOB_E, 1.45, -2.6);
  addBox(0.06, 2.90, 18.0, glassLobbyMat, X_LOB_E, 1.45, 10.6);
  addBox(0.08, 0.20, 0.36, cyanExitMat, X_LOB_E - 0.08, 2.95, 0.0);
  addBox(0.08, 0.20, 0.36, cyanExitMat, X_LOB_E - 0.08, 2.95, 7.2);

  // 4) ★ 10~11시 방향 (북동쪽 X=137.5..141.0, Z=-13.5..-4.0): 채율(CHEYUL) 쇼윈도우 & 부티크! (사진 1000014803!) ★
  addTiledWall(0.30, H_LOBBY, 11.5, stoneMat, X_LOB_E, H_LOBBY / 2, -9.8, 0.55, 0.35);
  // 채율 대형 쇼윈도우 (에메랄드 & 주홍 자개 서랍장 실사 텍스처!)
  const cheyulG = new THREE.Group();
  cheyulG.position.set(139.2, 0, -5.8);
  z7Group.add(cheyulG);
  addBox(3.4, H_LOBBY, 3.2, stoneMat, 0.8, H_LOBBY / 2, 0, cheyulG);
  const cheyulFace = new THREE.Mesh(
    new THREE.PlaneGeometry(3.05, 2.85),
    new THREE.MeshBasicMaterial({ map: tex.cheyulWindowMap })
  );
  cheyulFace.rotation.y = -Math.PI / 2;
  cheyulFace.position.set(-0.92, 1.52, 0);
  cheyulG.add(cheyulFace);
  registerInteractable(cheyulFace, {
    id: "lobby_cheyul_window",
    getPrompt: () => "채율(CHEYUL) 전통 자개장 쇼윈도우 감상",
    onInteract: () => ({ sfx: "click", toast: "🏺 [채율 CHEYUL] 1층 정문 옆 명품 한국 공예 자개장(에메랄드·주홍) 쇼윈도우입니다." })
  });
  colliders.push({ minX: 138.1, maxX: X_LOB_E + 0.3, minZ: -15.5, maxZ: -3.8 });

  // 5) ★ 9시 방향 (북벽 Z = -15.5): 델리카한스(DELICA-HANS) 베이커리 & 크리스마스 갈란드! (사진 1000014802!) ★
  addTiledWall(19.0, H_LOBBY, 0.30, darkWoodMat, 131.5, H_LOBBY / 2, Z_LOB_N - 0.15, 0.5, 0.35);
  // 초록 갈란드 + 따뜻한 전구 띠
  addBox(10.5, 0.36, 0.32, treeFoliageMat, 131.8, 3.10, Z_LOB_N + 0.80);
  for (let i = 0; i < 18; i++) {
    const lb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), warmFairyMat);
    lb.position.set(126.8 + i * 0.58, 3.04, Z_LOB_N + 0.98);
    z7Group.add(lb);
  }
  // 베이커리 조명 유리 진열 쇼케이스 (케이크 & 패스트리!)
  const bakCase = addBox(6.4, 1.15, 1.05, darkWoodMat, 131.8, 0.575, Z_LOB_N + 1.80);
  addBox(6.2, 0.45, 0.95, new THREE.MeshBasicMaterial({ color: 0xe6f4ff, transparent: true, opacity: 0.72 }), 131.8, 1.12, Z_LOB_N + 1.80);
  registerInteractable(bakCase, {
    id: "lobby_bakery",
    getPrompt: () => "델리카한스(DELICA-HANS) 베이커리 쇼케이스 확인",
    onInteract: () => ({ sfx: "click", toast: "🍰 [델리카한스 베이커리] 프리미엄 케이크와 디저트가 진열되어 있습니다." })
  });
  colliders.push({ minX: 122.0, maxX: 141.0, minZ: Z_LOB_N - 0.3, maxZ: Z_LOB_N + 2.45 });

  // 6) ★ 8시 방향 (서벽 북측 X=122.0..126.2, Z=-13.0..-5.0): 블랙 와인·주류 쇼케이스 + 아래로 내려가는 구슬 샹들리에 계단! (사진 14802·14806!) ★
  const wineCase = addBox(1.10, 0.98, 6.20, darkWoodMat, 125.6, 0.49, -8.8);
  addBox(1.06, 0.46, 6.16, glassLobbyMat, 125.6, 1.21, -8.8);
  for (let w = 0; w < 14; w++) {
    const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.28, 14), w % 2 === 0 ? treeFoliageMat : darkWoodMat);
    bot.position.set(125.6, 1.12, -11.4 + w * 0.40);
    z7Group.add(bot);
  }
  registerInteractable(wineCase, {
    id: "lobby_wine_showcase",
    getPrompt: () => "1F 로비 프리미엄 와인·주류 진열대 확인",
    onInteract: () => ({ sfx: "click", toast: "🍷 [1F 와인 쇼케이스] 빈티지 와인과 위스키 컬렉션이 진열되어 있습니다." })
  });
  colliders.push({ minX: 122.0, maxX: 126.3, minZ: -12.6, maxZ: -5.4 });

  // ★ 사진 1000014806: 엘베홀 포탈 우측의 긴 식물 화단 + 아래로 내려가는 계단 & 세로 구슬 샹들리에! ★
  addTiledWall(3.8, 0.92, 1.15, plinthMarbleMat, 124.2, 0.46, -4.15, 0.8, 0.8);
  addBox(3.6, 0.38, 0.95, leafGreenMat, 124.2, 1.08, -4.15);
  // 계단 난간 & 세로 구슬 샹들리에 (B1 연결 장식)
  addBox(0.10, 1.00, 2.20, glassLobbyMat, 126.3, 0.50, -4.40);
  for (let o = 0; o < 7; o++) {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), warmFairyMat);
    orb.position.set(124.8, 0.9 + o * 0.42, -5.6);
    z7Group.add(orb);
  }
  colliders.push({ minX: 122.0, maxX: 126.5, minZ: -5.5, maxZ: -3.45 });

  // 7) ★ 6시 방향 (서벽 중앙 X = 122.0): 엘리베이터 홀 포탈 + 우측 파란 층별 안내 스크린! (사진 14801·14807!) ★
  addTiledWall(0.45, H_LOBBY - H_HALL, 7.40, teakMat, X_LOB_W + 0.22, H_HALL + (H_LOBBY - H_HALL) / 2, 0, 0.55, 0.35);
  addTiledWall(0.45, H_LOBBY, 2.40, teakMat, X_LOB_W + 0.22, H_LOBBY / 2, -4.60, 0.55, 0.35);
  addTiledWall(0.45, H_LOBBY, 3.20, teakMat, X_LOB_W + 0.22, H_LOBBY / 2,  5.00, 0.55, 0.35);
  // 파란 LED FLOOR DIRECTORY 스크린 (사진 1000014807 포탈 오른쪽!)
  const dirBox = addBox(0.08, 1.55, 0.78, darkWoodMat, X_LOB_W + 0.48, 1.68, -4.10);
  const dirFace = new THREE.Mesh(new THREE.PlaneGeometry(0.70, 1.46), dirScreenMat);
  dirFace.rotation.y = Math.PI / 2;
  dirFace.position.set(X_LOB_W + 0.53, 1.68, -4.10);
  z7Group.add(dirFace);
  registerInteractable(dirBox, {
    id: "lobby_floor_directory",
    getPrompt: () => "1F 층별 안내도(FLOOR DIRECTORY) 확인",
    onInteract: () => ({ sfx: "beep", toast: "📋 [층별 안내] 38F 무궁화·모모야마 | 37F 도림 | 36F 연회장 | 34F 스위트 3416 | 1F 로비·델리카한스·채율" })
  });

  // 8) ★ 3~5시 방향 (남서측 X=122.0..128.5, Z=6.5..21.5): 프론트 데스크 / 컨시어지 + 대형 트리 군락 & 네이비 원형 오너먼트! (사진 14800·14804·14805!) ★
  addTiledWall(0.35, H_LOBBY, 18.0, stoneMat, X_LOB_W, H_LOBBY / 2, 14.5, 0.55, 0.35);
  // 프론트 데스크 리셉션 (어두운 대리석 카운터 + 네이비 아트월 + 따뜻한 스탠드 2개!)
  const frontDesk = addBox(1.15, 1.02, 7.60, darkWoodMat, 124.2, 0.51, 11.2);
  addBox(1.22, 0.06, 7.70, plinthMarbleMat, 124.2, 1.04, 11.2);
  addBox(0.08, 2.10, 2.20, navyOrnMat, X_LOB_W + 0.22, 2.15, 11.2);
  [8.6, 13.8].forEach((lz) => {
    const lShade = addBox(0.28, 0.24, 0.42, amberLampMat, 124.1, 1.48, lz);
    addBox(0.06, 0.36, 0.06, brassMat, 124.1, 1.24, lz);
  });
  registerInteractable(frontDesk, {
    id: "lobby_front_desk",
    getPrompt: () => "1F 호텔 프론트 데스크 문의",
    onInteract: () => ({
      sfx: "chime",
      toast: "🛎️ [프론트 데스크] \"어서 오세요, 더그랜드롯데 서울입니다. 3416호 투숙객님이시군요. 고층부 6호기 엘리베이터를 이용해 주세요!\""
    })
  });
  colliders.push({ minX: X_LOB_W - 0.2, maxX: 125.0, minZ: 6.4, maxZ: 15.6 });

  // ★ 중앙 포토존: 대형 크리스마스 트리 군락(3그루) + 거대 시그니처 네이비 원형 오너먼트(황금 엠블럼)! (사진 14800·14804·14805!) ★
  const photoG = new THREE.Group();
  photoG.position.set(131.6, 0, 8.8);
  z7Group.add(photoG);
  const photoBase = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.25, 0.16, 40), darkWoodMat);
  photoBase.position.y = 0.08;
  photoG.add(photoBase);
  buildChristmasTree(131.2, 0.14,  9.5, 1.15, false);
  buildChristmasTree(132.2, 0.14,  8.2, 0.98, false);
  buildChristmasTree(130.9, 0.14,  7.7, 0.85, false);
  // 시그니처 거대 네이비 원형 디스크 오너먼트 (지름 1.75m!)
  const giantDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.34, 36), navyOrnMat);
  giantDisc.rotation.z = Math.PI / 2;
  giantDisc.rotation.y = 0.55;
  giantDisc.position.set(0.65, 1.04, -0.55);
  photoG.add(giantDisc);
  const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.36, 24), goldBaubleMat);
  emblem.rotation.z = Math.PI / 2;
  emblem.rotation.y = 0.55;
  emblem.position.set(0.65, 1.04, -0.55);
  photoG.add(emblem);
  // 주변 황금 대왕 볼 장식 4개
  [[1.1, 0.38, 0.45], [0.1, 0.35, -1.25], [1.2, 0.32, -0.15], [-0.8, 0.36, 1.1]].forEach(([bx, by, bz]) => {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), goldBaubleMat);
    ball.position.set(bx, by, bz);
    photoG.add(ball);
  });
  registerInteractable(giantDisc, {
    id: "lobby_christmas_photozone",
    getPrompt: () => "1F 로비 크리스마스 트리 & 대형 네이비 오너먼트 감상",
    onInteract: () => ({ sfx: "chime", toast: "✨ [1F 크리스마스 포토존] 12월 겨울 시즌 대형 트리와 시그니처 네이비 오너먼트입니다." })
  });
  colliders.push({ minX: 129.4, maxX: 133.9, minZ: 6.6, maxZ: 11.1 });

  // 남측 끝 마감벽 (Z = 23.5 — 긴 아케이드 끝 유리문)
  addTiledWall(19.0, H_LOBBY, 0.30, stoneMat, 131.5, H_LOBBY / 2, Z_LOB_S + 0.15, 0.55, 0.35);
  addBox(4.2, 2.8, 0.08, glassLobbyMat, 133.5, 1.4, Z_LOB_S - 0.04);

  // 로비 외벽 충돌체
  colliders.push(
    { minX: X_LOB_E - 0.18, maxX: X_LOB_E + 0.5, minZ: Z_LOB_N, maxZ: Z_LOB_S },     // 동측 정문 파사드
    { minX: 138.8, maxX: X_LOB_E + 0.2, minZ: -1.38, maxZ: 1.38 },                   // 회전문 드럼
    { minX: X_LOB_W - 0.3, maxX: X_LOB_W + 0.45, minZ: Z_LOB_N, maxZ: Z_EH_N },      // 서벽 북측
    { minX: X_LOB_W - 0.3, maxX: X_LOB_W + 0.45, minZ: Z_EH_S, maxZ: Z_LOB_S },      // 서벽 남측
    { minX: X_LOB_W, maxX: X_LOB_E, minZ: Z_LOB_S - 0.18, maxZ: Z_LOB_S + 0.5 }      // 남측 아케이드 끝벽
  );

  return {
    z7Group,
    revWings,
    lobbyElevDoors,
    setLobbyElev6Open(openFlag) {
      lobbyElev6Open = openFlag;
      if (lobbyElevDoors[0]) lobbyElevDoors[0].target = openFlag ? 0.88 : 0.0;
      lobbyCallLedMats.forEach((m) => m.color.setHex(openFlag ? 0x38bdf8 : 0xfde68a));
    }
  };
}
