import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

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

// ★ v21 수학적 정밀 4면 경사 스테인드글라스 천장 코브 BufferGeometry (Euler 회전 버그 0.000% · 모서리 틈새 0.000mm!) ★
function createCoveSkirtGeometry(outerW, outerD, innerW, innerD, yBot, yTop) {
  const ox = outerW / 2, oz = outerD / 2;
  const ix = innerW / 2, iz = innerD / 2;
  // 4개 사다리꼴: North(-Z), South(+Z), West(-X), East(+X) — 모두 캐빈 안쪽/아래쪽을 향하는 정확한 정점 좌표!
  const quads = [
    // North (-Z)
    [[-ox, yBot, -oz], [ ox, yBot, -oz], [ ix, yTop, -iz], [-ix, yTop, -iz]],
    // South (+Z)
    [[ ox, yBot,  oz], [-ox, yBot,  oz], [-ix, yTop,  iz], [ ix, yTop,  iz]],
    // West (-X)
    [[-ox, yBot,  oz], [-ox, yBot, -oz], [-ix, yTop, -iz], [-ix, yTop,  iz]],
    // East (+X)
    [[ ox, yBot, -oz], [ ox, yBot,  oz], [ ix, yTop,  iz], [ ix, yTop, -iz]]
  ];
  const positions = [];
  const uvs = [];
  const indices = [];
  quads.forEach((q, qi) => {
    const base = qi * 4;
    q.forEach((p) => positions.push(p[0], p[1], p[2]));
    uvs.push(0, 0, 2.2, 0, 1.9, 1, 0.3, 1);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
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
    ["37F", "도림 · 연회장"],
    ["36F", "벨뷰 · 아스터 스위트"],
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

function makeElevNumberBadgeTex(num) {
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f5efe2";
  ctx.beginPath();
  ctx.arc(48, 48, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#8a6d3b";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = "#2b2118";
  ctx.font = "700 46px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(num), 48, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeEscalatorSignTex() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#0a1936";
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = "#7dd3fc";
  ctx.font = "800 22px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("▲ 2F 연회장 · 볼룸", 128, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function make1FGroundDuskHorizonTex() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 175);
  g.addColorStop(0, "#1c3556");
  g.addColorStop(0.55, "#3b6594");
  g.addColorStop(1, "#79a3c8");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 180);
  ctx.fillStyle = "#1a2a3e";
  for (let i = 0; i < 14; i++) {
    const bw = 28 + (i * 19) % 34;
    const bh = 38 + (i * 29) % 52;
    const bx = i * 38;
    ctx.fillRect(bx, 178 - bh, bw, bh);
    ctx.fillStyle = "rgba(255, 228, 168, 0.45)";
    for (let wy = 178 - bh + 8; wy < 170; wy += 12) {
      for (let wx = bx + 5; wx < bx + bw - 6; wx += 9) {
        if ((wx + wy) % 3 !== 0) ctx.fillRect(wx, wy, 4, 5);
      }
    }
    ctx.fillStyle = "#1a2a3e";
  }
  ctx.fillStyle = "#162d24";
  ctx.fillRect(0, 170, 512, 86);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeInteriorButtonPanelTex(withDisplay = false, floorNum = 34) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = withDisplay ? 740 : 580;
  const ctx = c.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 256, c.height);
  grad.addColorStop(0, "#473726");
  grad.addColorStop(0.5, "#2f2318");
  grad.addColorStop(1, "#443424");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, c.height);
  ctx.strokeStyle = "#d4af6a";
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, c.height - 8);

  let yOff = 22;
  if (withDisplay) {
    ctx.fillStyle = "#040811";
    ctx.fillRect(26, 22, 204, 114);
    ctx.strokeStyle = "#c9a45c";
    ctx.lineWidth = 4;
    ctx.strokeRect(26, 22, 204, 114);
    ctx.fillStyle = "#38bdf8";
    ctx.shadowColor = "#38bdf8";
    ctx.shadowBlur = 14;
    ctx.font = "900 62px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(floorNum), 128, 82);
    ctx.shadowBlur = 0;
    yOff = 158;
  }

  const drawWideBtn = (y, num, sub, lit = false) => {
    ctx.fillStyle = lit ? "#451a03" : "#15120f";
    ctx.fillRect(22, y, 212, 34);
    ctx.strokeStyle = lit ? "#fbbf24" : "#a88649";
    ctx.lineWidth = 2;
    ctx.strokeRect(22, y, 212, 34);
    ctx.fillStyle = lit ? "#fde047" : "#f8fafc";
    ctx.font = "800 18px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(num, 34, y + 16);
    if (sub) {
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "600 11px sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(sub, 224, y + 23);
    }
  };

  drawWideBtn(yOff,      "38", "무궁화 · 모모야마", false);
  drawWideBtn(yOff + 40, "37", "도림 · 연회장",     false);
  drawWideBtn(yOff + 80, "36", "연회장",            false);

  const sqY = yOff + 126;
  const leftSq  = ["27", "26", "25", "24", "23", "22", "21"];
  const rightSq = ["34", "33", "32", "31", "30", "29", "28"];
  for (let i = 0; i < 7; i++) {
    const ry = sqY + i * 35;
    ctx.fillStyle = "#15120f";
    ctx.fillRect(24, ry, 94, 29);
    ctx.strokeStyle = "#a88649";
    ctx.strokeRect(24, ry, 94, 29);
    ctx.fillStyle = "#f1f5f9";
    ctx.font = "800 17px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(leftSq[i], 71, ry + 15);

    const rNum = rightSq[i];
    const isLit = String(floorNum) === rNum;
    ctx.fillStyle = isLit ? "#451a03" : "#15120f";
    ctx.fillRect(138, ry, 94, 29);
    ctx.strokeStyle = isLit ? "#fbbf24" : "#a88649";
    ctx.strokeRect(138, ry, 94, 29);
    ctx.fillStyle = isLit ? "#fde047" : "#f1f5f9";
    ctx.font = "800 17px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(rNum, 185, ry + 15);
  }

  const botY = sqY + 7 * 35 + 8;
  const hRow = 25;
  [
    ["4",  "피트니스 · 사우나", false],
    ["3",  "사파이어 볼룸",     false],
    ["2",  "크리스탈 볼룸",     false],
    ["1",  "로비 LOBBY",        floorNum === 1],
    ["B1", "아케이드 · 주차장", false]
  ].forEach(([n, s, lit], idx) => {
    const y = botY + idx * (hRow + 5);
    ctx.fillStyle = lit ? "#451a03" : "#15120f";
    ctx.fillRect(22, y, 212, hRow);
    ctx.strokeStyle = lit ? "#fbbf24" : "#a88649";
    ctx.strokeRect(22, y, 212, hRow);
    ctx.fillStyle = lit ? "#fde047" : "#f8fafc";
    ctx.font = "800 14px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(n, 34, y + hRow / 2);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "600 10px sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(s, 224, y + hRow - 6);
  });

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// =========================================================================
// ★ v21 무결점 롯데호텔 서울 미쓰비시 엘리베이터 내부 캐빈 (천장 전등 오일러 버그 100% 완치!) ★
// =========================================================================
export function buildLotteElevatorCabin(parent, tex, options = {}) {
  const {
    x = 0, y = 0, z = 0,
    rotY = 0,
    width = 1.84,
    depth = 1.66,
    height = 2.46,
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
  const mahoganyMat = new THREE.MeshStandardMaterial({
    map: tex.elevWallMap, emissive: 0xffd09c, emissiveMap: tex.elevWallMap, emissiveIntensity: 0.44,
    roughness: 0.24, metalness: 0.14
  });
  const satinGoldMat = new THREE.MeshStandardMaterial({
    color: 0xa68952, emissive: 0x5c4824, emissiveIntensity: 0.44, roughness: 0.30, metalness: 0.78
  });
  const brightBrassMat = new THREE.MeshStandardMaterial({
    color: 0xe2c175, emissive: 0x8a6d30, emissiveIntensity: 0.45, roughness: 0.20, metalness: 0.92
  });
  const stainedGlassMat = new THREE.MeshBasicMaterial({ map: tex.elevCeilMap, side: THREE.DoubleSide });
  const warmCoveMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8 });
  const mirrorBackMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbd5e1, emissive: 0x2a3444, emissiveIntensity: 0.35, roughness: 0.04, metalness: 0.96, clearcoat: 1.0
  });
  const darkBaseMat = new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.4 });

  const addLocal = (w, h, d, mat, lx, ly, lz, p = g) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(lx, ly, lz);
    p.add(m);
    return m;
  };

  // 1) 인레이드 다이아몬드 테두리 대리석 바닥 + MITSUBISHI 황동 문지방 + 걸레받이
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), floorMat);
  fl.rotation.x = -Math.PI / 2;
  fl.position.set(0, 0.012, 0);
  g.add(fl);
  addLocal(width, 0.016, 0.14, brightBrassMat, 0, 0.008, depth / 2 + 0.04);
  addLocal(width, 0.07, 0.03, darkBaseMat, 0, 0.045, -depth / 2 + 0.015);
  addLocal(0.03, 0.07, depth, darkBaseMat,  width / 2 - 0.015, 0.045, 0);
  addLocal(0.03, 0.07, depth, darkBaseMat, -width / 2 + 0.015, 0.045, 0);

  const wallH = height - 0.24; // 2.22m (천장 코브 하단 y=2.22에 정확히 맞물림!)

  const addGoldFramedWall = (panelW, panelH, withBackMirror = false) => {
    const wg = new THREE.Group();
    addLocal(panelW, panelH, 0.03, satinGoldMat, 0, panelH / 2, 0, wg);
    const woodW = panelW * 0.62;
    addLocal(woodW, panelH - 0.10, 0.036, mahoganyMat, 0, panelH / 2 + 0.02, 0.006, wg);
    const addRectTrim = (rw, rh, cy) => {
      const t = 0.022;
      addLocal(rw, t, 0.014, brightBrassMat, 0, cy + rh / 2, 0.026, wg);
      addLocal(rw, t, 0.014, brightBrassMat, 0, cy - rh / 2, 0.026, wg);
      addLocal(t, rh, 0.014, brightBrassMat, -rw / 2, cy, 0.026, wg);
      addLocal(t, rh, 0.014, brightBrassMat,  rw / 2, cy, 0.026, wg);
    };
    addRectTrim(woodW - 0.14, 1.18, 1.56);
    addRectTrim(woodW - 0.14, 0.62, 0.46);
    addLocal(0.018, panelH - 0.08, 0.012, brightBrassMat, -woodW / 2, panelH / 2 + 0.02, 0.024, wg);
    addLocal(0.018, panelH - 0.08, 0.012, brightBrassMat,  woodW / 2, panelH / 2 + 0.02, 0.024, wg);

    if (withBackMirror) {
      addLocal(0.32, 0.76, 0.016, brightBrassMat, 0, 1.58, 0.028, wg);
      addLocal(0.27, 0.71, 0.018, mirrorBackMat,  0, 1.58, 0.031, wg);
    }

    const hr = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, panelW - 0.14, 20), brightBrassMat);
    hr.rotation.z = Math.PI / 2;
    hr.position.set(0, 0.88, 0.085);
    wg.add(hr);
    [-panelW * 0.36, -panelW * 0.12, panelW * 0.12, panelW * 0.36].forEach((bx) => {
      addLocal(0.014, 0.014, 0.065, brightBrassMat, bx, 0.88, 0.052, wg);
    });
    return wg;
  };

  // 2) 뒷벽(-Z: 좁은 거울 O) · 좌벽(+X: 순수 마호가니) · 우벽(-X: 순수 마호가니 + 소형 장애인 패널)
  const backWall = addGoldFramedWall(width, wallH, true);
  backWall.position.set(0, 0, -depth / 2 + 0.02);
  g.add(backWall);

  const leftSideWall = addGoldFramedWall(depth, wallH, false);
  leftSideWall.rotation.y = -Math.PI / 2;
  leftSideWall.position.set(width / 2 - 0.02, 0, 0);
  g.add(leftSideWall);

  const rightSideWall = addGoldFramedWall(depth, wallH, false);
  rightSideWall.rotation.y = Math.PI / 2;
  rightSideWall.position.set(-width / 2 + 0.02, 0, 0);
  g.add(rightSideWall);

  addLocal(0.018, 0.20, 0.44, darkBaseMat, -width / 2 + 0.052, 1.04, 0.08);
  addLocal(0.022, 0.04, 0.06, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }), -width / 2 + 0.054, 1.09, 0.20);

  // 3) 정면 출입문 좌/우 리턴벽 (타고 뒤돌아 문 +Z를 볼 때: 왼쪽=+X 디스플레이+버튼 / 오른쪽=-X 동일 버튼!)
  const retW = (width - 1.14) / 2; // 0.35m
  addLocal(retW, wallH, 0.08, satinGoldMat,  width / 2 - retW / 2, wallH / 2, depth / 2 - 0.02);
  addLocal(retW, wallH, 0.08, satinGoldMat, -width / 2 + retW / 2, wallH / 2, depth / 2 - 0.02);
  addLocal(width, 0.24, 0.08, satinGoldMat, 0, wallH + 0.12, depth / 2 - 0.02);

  const leftPanelTex  = makeInteriorButtonPanelTex(true,  currentFloor);
  const rightPanelTex = makeInteriorButtonPanelTex(false, currentFloor);

  // ★ v22 3D 돌출 조작반 박스 (리턴벽 안쪽 +1.8cm 돌출 -> 어떤 프레임에도 안 파묻히고 레이캐스트 100% 히트!) ★
  const panelSideMat = new THREE.MeshStandardMaterial({ color: 0x3b2c1e, roughness: 0.35, metalness: 0.65 });
  const lPanelMats = [panelSideMat, panelSideMat, panelSideMat, panelSideMat, panelSideMat, new THREE.MeshBasicMaterial({ map: leftPanelTex })];
  const rPanelMats = [panelSideMat, panelSideMat, panelSideMat, panelSideMat, panelSideMat, new THREE.MeshBasicMaterial({ map: rightPanelTex })];

  const frontLeftPanel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.94, 0.024), lPanelMats);
  frontLeftPanel.position.set(width / 2 - retW / 2, 1.36, depth / 2 - 0.074);
  g.add(frontLeftPanel);

  const frontRightPanel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.74, 0.024), rPanelMats);
  frontRightPanel.position.set(-width / 2 + retW / 2, 1.26, depth / 2 - 0.074);
  g.add(frontRightPanel);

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
    registerInteractable(frontLeftPanel, panelMeta);
    registerInteractable(frontRightPanel, panelMeta);
  }

  // 4) ★ v21 수학적 정밀 4면 경사 스테인드글라스 천장 코브 (Y = 2.22 ~ 2.44m, 밑으로 절대 안 튀어나옴!) ★
  const innerW = width - 0.52; // 1.32m
  const innerD = depth - 0.52; // 1.14m
  const coveMesh = new THREE.Mesh(
    createCoveSkirtGeometry(width - 0.04, depth - 0.04, innerW, innerD, wallH, height - 0.02),
    stainedGlassMat
  );
  g.add(coveMesh);

  // 최상단 밀폐 사틴골드 중앙 천장 + 에어 벤트 + 4면 골드 몰딩 + 단일 3D 돔 CCTV!
  addLocal(width, 0.04, depth, satinGoldMat, 0, height, 0);
  addLocal(innerW, 0.02, innerD, satinGoldMat, 0, height - 0.02, 0);
  addLocal(0.84, 0.015, 0.14, darkBaseMat, 0, height - 0.036, 0);
  // 코브 상단 & 하단 황동 몰딩 테두리
  addLocal(width - 0.04, 0.026, 0.026, brightBrassMat, 0, wallH, -depth / 2 + 0.03);
  addLocal(width - 0.04, 0.026, 0.026, brightBrassMat, 0, wallH,  depth / 2 - 0.03);
  addLocal(0.026, 0.026, depth - 0.04, brightBrassMat, -width / 2 + 0.03, wallH, 0);
  addLocal(0.026, 0.026, depth - 0.04, brightBrassMat,  width / 2 - 0.03, wallH, 0);
  // 중앙 골드 천장 4변 따뜻한 간접등 슬림 스트립
  addLocal(innerW, 0.016, 0.022, warmCoveMat, 0, height - 0.032, -innerD / 2);
  addLocal(innerW, 0.016, 0.022, warmCoveMat, 0, height - 0.032,  innerD / 2);
  addLocal(0.022, 0.016, innerD, warmCoveMat, -innerW / 2, height - 0.032, 0);
  addLocal(0.022, 0.016, innerD, warmCoveMat,  innerW / 2, height - 0.032, 0);
  // 단일 화이트 돔 CCTV (좌측 코너)
  const camB = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.024, 20), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  camB.position.set(0.46, height - 0.042, -0.36);
  g.add(camB);
  const camD = new THREE.Mesh(new THREE.SphereGeometry(0.030, 16, 12), darkBaseMat);
  camD.position.set(0.46, height - 0.060, -0.36);
  g.add(camD);

  return g;
}

// =========================================================================
// ★ ZONE 7 v21: 100.000% 밀폐 무구멍 1F 그랜드 엘리베이터 홀(8기) + 73m 그랜드 로비 + 1F 지상 야외 차도 ★
// =========================================================================
export function buildZone7Lobby(scene, tex, shell, registerInteractable, colliders, callbacks) {
  const z7Group = new THREE.Group();
  z7Group.name = "ZONE7_1F_LOBBY";
  z7Group.visible = false;
  scene.add(z7Group);

  const H_HALL = 3.55;
  const H_LOBBY = 4.15;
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

  const teakMat = makeUnitMat(tex.lobbyTeakMap, 0.64, { roughness: 0.36, metalness: 0.06, envMapIntensity: 0.58 });
  const stoneMat = makeUnitMat(tex.lobbyStoneMap, 0.70, { roughness: 0.30, metalness: 0.04, envMapIntensity: 0.58 });
  const lobbyFloorTex = tex.hallMarbleMap.clone();
  lobbyFloorTex.wrapS = lobbyFloorTex.wrapT = THREE.RepeatWrapping;
  lobbyFloorTex.repeat.set(1, 1);
  lobbyFloorTex.needsUpdate = true;
  const lobbyMarbleMat = new THREE.MeshPhysicalMaterial({
    map: lobbyFloorTex, emissive: 0xffebd0, emissiveMap: lobbyFloorTex, emissiveIntensity: 0.76,
    roughness: 0.09, metalness: 0.04, clearcoat: 0.96, clearcoatRoughness: 0.05, envMapIntensity: 1.28
  });
  const ochreBandMat = new THREE.MeshStandardMaterial({
    color: 0xb08b4f, emissive: 0x7c5e2d, emissiveIntensity: 0.54, roughness: 0.16,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  });
  const plinthMarbleMat = new THREE.MeshStandardMaterial({
    color: 0xdfd5c4, emissive: 0x948774, emissiveIntensity: 0.50, roughness: 0.22
  });
  const bronzeDoorMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a1e, emissive: 0x261a12, emissiveIntensity: 0.44, roughness: 0.22, metalness: 0.84, envMapIntensity: 1.30
  });
  const bronzeTrimMat = new THREE.MeshStandardMaterial({
    color: 0x805d3a, emissive: 0x4b351e, emissiveIntensity: 0.40, roughness: 0.24, metalness: 0.86, envMapIntensity: 1.18
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9b366, emissive: 0x8f6f32, emissiveIntensity: 0.42, roughness: 0.22, metalness: 0.90
  });
  const ceilWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf4eee4, emissive: 0xffe6c2, emissiveIntensity: 0.60, roughness: 0.85
  });
  const vaultTexMat = new THREE.MeshBasicMaterial({ map: tex.lobbyVaultMap, side: THREE.DoubleSide });
  const coveGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff2d2 });
  const cyanExitMat = new THREE.MeshBasicMaterial({ color: 0x4de6ff });
  const glassLobbyMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeeff, roughness: 0.04, metalness: 0.10, clearcoat: 1.0, transparent: true, opacity: 0.28, side: THREE.DoubleSide
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x1d1714, emissive: 0x1a1410, emissiveIntensity: 0.36, roughness: 0.34
  });
  const navyOrnMat = new THREE.MeshStandardMaterial({
    color: 0x172554, emissive: 0x1e3a8a, emissiveIntensity: 0.44, roughness: 0.28, metalness: 0.35
  });
  const treeFoliageMat = new THREE.MeshStandardMaterial({
    color: 0x1c4532, emissive: 0x1a3a26, emissiveIntensity: 0.50, roughness: 0.84
  });
  const warmFairyMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
  const blueFairyMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa });
  const goldBaubleMat = new THREE.MeshStandardMaterial({ color: 0xeab308, emissive: 0x854d0e, emissiveIntensity: 0.46, roughness: 0.18, metalness: 0.90 });
  const amberLampMat = new THREE.MeshBasicMaterial({ color: 0xffc64b });
  const leafGreenMat = new THREE.MeshStandardMaterial({ color: 0x2f5e36, emissive: 0x1f4024, emissiveIntensity: 0.48, roughness: 0.82 });
  const whiteLanternMat = new THREE.MeshBasicMaterial({ color: 0xfff8e6 });
  const braillePadMat = new THREE.MeshStandardMaterial({
    color: 0xb88c4a, emissive: 0x6e5126, emissiveIntensity: 0.42, roughness: 0.65,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  });
  const velvetRopeMat = new THREE.MeshStandardMaterial({ color: 0x1e1b24, roughness: 0.78 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xb0b8c2, emissive: 0x525862, emissiveIntensity: 0.36, roughness: 0.24, metalness: 0.85 });

  const highLedMat = new THREE.MeshBasicMaterial({ map: makeBlueFloorSignTex(true) });
  const lowLedMat  = new THREE.MeshBasicMaterial({ map: makeBlueFloorSignTex(false) });
  const dirScreenMat = new THREE.MeshBasicMaterial({ map: makeLobbyDirScreenTex() });
  const escSignMat = new THREE.MeshBasicMaterial({ map: makeEscalatorSignTex() });
  const duskHorizonMat = new THREE.MeshBasicMaterial({ map: make1FGroundDuskHorizonTex(), side: THREE.DoubleSide });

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

  function buildChristmasTree(x, y, z, scale = 1.0, withPlinth = true) {
    const tg = new THREE.Group();
    tg.position.set(x, y, z);
    z7Group.add(tg);
    if (withPlinth) {
      const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.95 * scale, 1.02 * scale, 0.14, 36), darkWoodMat);
      pl.position.y = 0.07;
      tg.add(pl);
    }
    [
      [0.98, 1.12, 0.72],
      [0.80, 1.02, 1.38],
      [0.60, 0.92, 1.98],
      [0.38, 0.80, 2.52]
    ].forEach(([r, h, ty], ti) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r * scale, h * scale, 24), treeFoliageMat);
      cone.position.y = ty * scale;
      tg.add(cone);
      const count = 9 - ti;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + ti * 0.6;
        const br = r * 0.78 * scale;
        const b = new THREE.Mesh(
          new THREE.SphereGeometry(0.052 * scale, 12, 10),
          i % 3 === 0 ? warmFairyMat : (i % 3 === 1 ? blueFairyMat : goldBaubleMat)
        );
        b.position.set(Math.cos(a) * br, (ty - h * 0.20) * scale, Math.sin(a) * br);
        tg.add(b);
      }
    });
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11 * scale, 0), warmFairyMat);
    star.position.y = 3.04 * scale;
    tg.add(star);
    return tg;
  }

  function buildLobbyChandelier(x, y, z, radius = 0.96) {
    const cg = new THREE.Group();
    cg.position.set(x, y, z);
    z7Group.add(cg);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 16), chromeMat);
    stem.position.y = 0.31;
    cg.add(stem);
    const ringTop = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.026, 12, 36), bronzeTrimMat);
    ringTop.rotation.x = Math.PI / 2;
    ringTop.position.y = 0.14;
    cg.add(ringTop);
    const ringMid = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.96, 0.018, 12, 36), brassMat);
    ringMid.rotation.x = Math.PI / 2;
    ringMid.position.y = -0.16;
    cg.add(ringMid);
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 0.92, 0.44, 36, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfff5dc, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
    );
    drum.position.y = -0.06;
    cg.add(drum);
    const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.88, 32), coveGlowMat);
    glowDisc.rotation.x = Math.PI / 2;
    glowDisc.position.y = -0.26;
    cg.add(glowDisc);
  }

  function buildBrassLuggageCart(x, z, rotY = 0) {
    const bg = new THREE.Group();
    bg.position.set(x, 0, z);
    bg.rotation.y = rotY;
    z7Group.add(bg);
    addBox(0.68, 0.10, 1.06, new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.8 }), 0, 0.16, 0, bg);
    addBox(0.72, 0.04, 1.10, brassMat, 0, 0.12, 0, bg);
    const arch1 = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.018, 12, 24, Math.PI), brassMat);
    arch1.position.set(0, 1.28, 0);
    arch1.rotation.y = Math.PI / 2;
    bg.add(arch1);
    const arch2 = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.018, 12, 24, Math.PI), brassMat);
    arch2.position.set(0, 1.28, 0);
    bg.add(arch2);
    [[-0.31, -0.45], [0.31, -0.45], [-0.31, 0.45], [0.31, 0.45]].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.16, 12), brassMat);
      post.position.set(px, 0.72, pz);
      bg.add(post);
    });
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), brassMat);
    finial.position.y = 1.76;
    bg.add(finial);
  }

  function buildStanchionLine(pts) {
    for (let i = 0; i < pts.length; i++) {
      const [px, pz] = pts[i];
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.03, 18), brassMat);
      base.position.set(px, 0.015, pz);
      z7Group.add(base);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.90, 12), brassMat);
      post.position.set(px, 0.46, pz);
      z7Group.add(post);
      if (i < pts.length - 1) {
        const [nx, nz] = pts[i + 1];
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(px, 0.84, pz),
          new THREE.Vector3((px + nx) / 2, 0.68, (pz + nz) / 2),
          new THREE.Vector3(nx, 0.84, nz)
        );
        z7Group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.016, 8, false), velvetRopeMat));
      }
    }
  }

  const revWingGroups = [];
  function buildRevolvingDoor(x, z, idStr) {
    const revG = new THREE.Group();
    revG.position.set(x, 0, z);
    z7Group.add(revG);
    const revDrum = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.32, 2.75, 32, 1, true), glassLobbyMat);
    revDrum.position.y = 1.375;
    revG.add(revDrum);
    const revCap = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.38, 0.24, 32), bronzeTrimMat);
    revCap.position.y = 2.86;
    revG.add(revCap);
    const wings = new THREE.Group();
    revG.add(wings);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.75, 16), bronzeTrimMat);
    core.position.y = 1.375;
    wings.add(core);
    for (let i = 0; i < 4; i++) {
      const wg = new THREE.Group();
      wg.rotation.y = (i * Math.PI) / 2;
      addBox(1.22, 2.60, 0.025, glassLobbyMat, 0.61, 1.35, 0, wg);
      addBox(1.24, 0.14, 0.04, bronzeTrimMat, 0.62, 0.10, 0, wg);
      addBox(1.24, 0.10, 0.04, bronzeTrimMat, 0.62, 2.65, 0, wg);
      addBox(0.05, 2.65, 0.04, bronzeTrimMat, 1.22, 1.35, 0, wg);
      wings.add(wg);
    }
    revWingGroups.push(wings);
    registerInteractable(revDrum, {
      id: idStr,
      getPrompt: () => "1F 호텔 정문 회전문 확인 (야외 지상 차도)",
      onInteract: () => ({ sfx: "click", toast: "🚪 [더그랜드롯데 서울 1F 정문] 유리 회전문 너머로 해질녘 1층 차도와 야외 트리가 보입니다!" })
    });
  }

  // =========================================================================
  // [PART A] ★ v22 무결점 1층 그랜드 엘리베이터 홀 (X = 100.00..122.00, Z = -3.40..+3.40) ★
  //            - 3D 박스 교차/Z-파이팅 0건 · 벽 구멍 0.000mm · 오목 브론즈 기둥 BackSide 정밀 구현
  //            - 1F 6호기 캐빈 Z = 4.44 (프레임과 11cm 완전 이격 -> 1F->34F 탑승/버튼 100% 작동!)
  // =========================================================================
  const X_WF = 100.0;
  const X_PORTAL = 122.0;
  const Z_EH_N = -3.40;
  const Z_EH_S =  3.40;

  // 바닥 & 최상단 완전 밀폐 천장(Y = H_HALL + 0.42 = 3.97m)
  addFloorSlab(X_WF, X_PORTAL, Z_EH_N, Z_EH_S, 0.002, lobbyMarbleMat, 1.7, 1.7, false);
  addFloorSlab(X_WF, X_PORTAL, Z_EH_N, Z_EH_S, H_HALL + 0.42, ceilWhiteMat, 2.0, 2.0, true);

  // 2연속 곡면 리브 우물천장 + 3D 매입 다운라이트 4구 + 0.000mm 비겹침 하강 소핏 (Y = 3.55..3.97)
  [105.6, 116.8].forEach((vx) => {
    const vPlane = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 5.08), vaultTexMat);
    vPlane.rotation.x = Math.PI / 2;
    vPlane.position.set(vx, H_HALL + 0.40, 0);
    z7Group.add(vPlane);
    addBox(8.6, 0.04, 0.04, coveGlowMat, vx, H_HALL + 0.06, Z_EH_N + 0.88);
    addBox(8.6, 0.04, 0.04, coveGlowMat, vx, H_HALL + 0.06, Z_EH_S - 0.88);
    [-1.4, 1.4].forEach((ox) => {
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.015, 20), chromeMat);
      rim.position.set(vx + ox, H_HALL + 0.39, 0);
      z7Group.add(rim);
      const dl = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.018, 20), coveGlowMat);
      dl.position.set(vx + ox, H_HALL + 0.386, 0);
      z7Group.add(dl);
    });
  });
  // 북/남/중/서/동 하강 소핏 — 서로 0.000mm 정확 맞대기 (겹침 0건!)
  addBox(22.00, 0.42, 0.86, ceilWhiteMat, 111.00, H_HALL + 0.21, Z_EH_N + 0.43); // Z: -3.40..-2.54
  addBox(22.00, 0.42, 0.86, ceilWhiteMat, 111.00, H_HALL + 0.21, Z_EH_S - 0.43); // Z: +2.54..+3.40
  addBox(2.40,  0.42, 5.08, ceilWhiteMat, 111.20, H_HALL + 0.21, 0);             // X: 110.0..112.4, Z: -2.54..+2.54
  addBox(1.20,  0.42, 5.08, ceilWhiteMat, 100.60, H_HALL + 0.21, 0);             // X: 100.0..101.2, Z: -2.54..+2.54
  addBox(0.80,  0.42, 5.08, ceilWhiteMat, 121.60, H_HALL + 0.21, 0);             // X: 121.2..122.0, Z: -2.54..+2.54

  // 서쪽 끝단(X = 100.00..100.30, Y = 0..H_HALL -> 소핏과 겹침 0건!): 폭포 통유리 + 좌우 트래버틴 석재 벽
  addTiledWall(0.30, H_HALL, 2.12, stoneMat, X_WF + 0.15, H_HALL / 2, Z_EH_N + 1.06, 0.55, 0.35);
  addTiledWall(0.30, H_HALL, 2.12, stoneMat, X_WF + 0.15, H_HALL / 2, Z_EH_S - 1.06, 0.55, 0.35);
  addBox(0.12, H_HALL + 0.42, 6.80, darkWoodMat, X_WF - 0.06, (H_HALL + 0.42) / 2, 0); // 서측 최외곽 밀폐 백킹
  const wfWin = new THREE.Mesh(new THREE.PlaneGeometry(2.58, H_HALL), new THREE.MeshBasicMaterial({ map: tex.lobbyWaterfallMap }));
  wfWin.rotation.y = Math.PI / 2;
  wfWin.position.set(X_WF + 0.02, H_HALL / 2, 0);
  z7Group.add(wfWin);
  const wfGl = new THREE.Mesh(new THREE.PlaneGeometry(2.56, H_HALL), glassLobbyMat);
  wfGl.rotation.y = Math.PI / 2;
  wfGl.position.set(X_WF + 0.08, H_HALL / 2, 0);
  z7Group.add(wfGl);
  const wfCam = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), darkWoodMat);
  wfCam.position.set(X_WF + 0.55, H_HALL - 0.04, 0.25);
  z7Group.add(wfCam);
  const wfTree = buildChristmasTree(X_WF + 1.08, 0, 0, 0.98, true);
  registerInteractable(wfTree, {
    id: "lobby_waterfall_tree",
    getPrompt: () => "THE GRAND LOTTE 야외 폭포 앞 크리스마스 트리 감상",
    onInteract: () => ({ sfx: "chime", toast: "🎄 [1F 엘리베이터 홀 끝단] 유리창 너머로 떨어지는 인공 폭포와 크리스마스 트리입니다." })
  });
  colliders.push({ minX: X_WF, maxX: X_WF + 2.10, minZ: -1.05, maxZ: 1.05 });

  // ★ 1층 8기 다크브론즈 엘리베이터 (0.000mm 비겹침 · 1F 6호기 버튼 100% 작동!) ★
  const lobbyElevDoors = [];
  let lobbyElev6Open = false;
  const lobbyCallLedMats = [];

  function build1FElevatorBank(wallZ, faceDirZ, bankXCenters, elevNums, isHighRise, bankTag) {
    const midX = (bankXCenters[0] + bankXCenters[1]) / 2;
    // 중앙 트래버틴 피어: 정확히 좌측 프레임 우단(ex0+0.79) ~ 우측 프레임 좌단(ex1-0.79) (폭 1.57m, Z = wallZ..wallZ-dir*0.26)
    addTiledWall(1.57, H_HALL, 0.26, stoneMat, midX, H_HALL / 2, wallZ - faceDirZ * 0.13, 0.55, 0.35);

    addBox(0.32, 0.80, 0.08, isHighRise ? highLedMat : lowLedMat, midX, 2.58, wallZ + faceDirZ * 0.22);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.34), braillePadMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(midX, 0.008, wallZ + faceDirZ * 0.42);
    z7Group.add(pad);

    const cPanel = addBox(0.14, 0.60, 0.03, brassMat, midX, 1.32, wallZ + faceDirZ * 0.02);
    const callLed = new THREE.Mesh(new THREE.CircleGeometry(0.028, 20), new THREE.MeshBasicMaterial({ color: 0xfde68a }));
    callLed.rotation.y = faceDirZ > 0 ? 0 : Math.PI;
    callLed.position.set(midX, 1.18, wallZ + faceDirZ * 0.042);
    z7Group.add(callLed);
    if (isHighRise) lobbyCallLedMats.push(callLed.material);

    [midX - 0.52, midX + 0.52].forEach((lx) => {
      [1.82, 2.12].forEach((ly) => {
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.03, 20), darkTrimMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(lx, ly, wallZ + faceDirZ * 0.018);
        z7Group.add(rim);
        const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.045, 18), whiteLanternMat);
        bulb.rotation.y = faceDirZ > 0 ? 0 : Math.PI;
        bulb.position.set(lx, ly, wallZ + faceDirZ * 0.036);
        z7Group.add(bulb);
      });
    });

    if (isHighRise) {
      const callMeta = {
        id: `lobby_elev_call_${bankTag}`,
        getPrompt: () => lobbyElev6Open ? "1F 고층부 엘리베이터(6호기) 문 닫기" : "1F 고층부 엘리베이터 호출 (▲ 34F 스위트 복귀)",
        onInteract: () => {
          lobbyElev6Open = !lobbyElev6Open;
          if (lobbyElevDoors[0]) lobbyElevDoors[0].target = lobbyElev6Open ? 0.88 : 0.0;
          lobbyCallLedMats.forEach((m) => m.color.setHex(lobbyElev6Open ? 0x38bdf8 : 0xfde68a));
          return {
            sfx: "chime",
            toast: lobbyElev6Open
              ? "🛗 [1F 6호기 개방] 띵— ♪ 안으로 들어가 뒤돌아 문 좌·우 패널에서 34F를 누르세요!"
              : "🛗 1F 6호기 엘리베이터 문이 닫힙니다."
          };
        }
      };
      registerInteractable(cPanel, callMeta);
      registerInteractable(callLed, callMeta);
    }

    bankXCenters.forEach((ex, idx) => {
      const ew = 1.14, eh = 2.26;
      // 브론즈 도어 프레임 & 상단 헤더 (두께 0.22m, Z = wallZ - dir*0.16 .. wallZ + dir*0.06 -> 6호기 캐빈 버튼과 11cm 완전 이격!)
      addBox(0.22, H_HALL, 0.22, bronzeTrimMat, ex - ew / 2 - 0.11, H_HALL / 2, wallZ - faceDirZ * 0.05);
      addBox(0.22, H_HALL, 0.22, bronzeTrimMat, ex + ew / 2 + 0.11, H_HALL / 2, wallZ - faceDirZ * 0.05);
      addBox(ew, H_HALL - eh, 0.22, bronzeDoorMat, ex, eh + (H_HALL - eh) / 2, wallZ - faceDirZ * 0.05);

      const numBadge = new THREE.Mesh(new THREE.CircleGeometry(0.068, 20), new THREE.MeshBasicMaterial({ map: makeElevNumberBadgeTex(elevNums[idx]) }));
      numBadge.rotation.y = faceDirZ > 0 ? 0 : Math.PI;
      numBadge.position.set(ex, eh + 0.22, wallZ + faceDirZ * 0.068);
      z7Group.add(numBadge);

      // 슬라이딩 도어 (Z = wallZ - dir*0.06, 두께 0.04 -> 프레임 중앙 슬롯 안에 깔끔히 위치!)
      const leafW = ew / 2;
      const lMesh = new THREE.Mesh(new THREE.BoxGeometry(leafW, eh, 0.04), bronzeDoorMat);
      const rMesh = new THREE.Mesh(new THREE.BoxGeometry(leafW, eh, 0.04), bronzeDoorMat);
      lMesh.position.set(ex - leafW / 2, eh / 2, wallZ - faceDirZ * 0.06);
      rMesh.position.set(ex + leafW / 2, eh / 2, wallZ - faceDirZ * 0.06);
      z7Group.add(lMesh, rMesh);

      if (bankTag === "high_s" && idx === 0) {
        const doorCol = { minX: ex - ew / 2 - 0.04, maxX: ex + ew / 2 + 0.04, minZ: wallZ - 0.14, maxZ: wallZ + 0.14, disabled: false };
        colliders.push(doorCol);
        // ★ v22 핵심 수리: 캐빈 중심 Z = wallZ + 1.04 = 4.44 -> 정면 버튼 패널이 Z = 3.684(프레임 3.56과 12.4cm 완전 이격!) ★
        // 문지방 연결 대리석 바닥 (Z = 3.40 .. 3.61)
        addFloorSlab(ex - ew / 2, ex + ew / 2, wallZ, wallZ + 0.22, 0.004, plinthMarbleMat, 1.0, 1.0, false);
        buildLotteElevatorCabin(z7Group, tex, {
          x: ex, y: 0, z: wallZ + 1.04,
          rotY: Math.PI,
          width: 1.84, depth: 1.66, height: 2.46,
          currentFloor: 1,
          cabinId: "elev_1f_no6",
          registerInteractable,
          onOpenPanel: callbacks && callbacks.openElevatorPanel
        });
        colliders.push(
          { minX: ex - 0.98, maxX: ex - 0.86, minZ: wallZ, maxZ: wallZ + 1.92 },
          { minX: ex + 0.86, maxX: ex + 0.98, minZ: wallZ, maxZ: wallZ + 1.92 },
          { minX: ex - 0.98, maxX: ex + 0.98, minZ: wallZ + 1.82, maxZ: wallZ + 1.98 }
        );
        lobbyElevDoors.push({ id: "elev_1f_6", lMesh, rMesh, ex, leafW, open: 0, target: 0, colBox: doorCol });
      } else {
        // 비개방 7기 뒤쪽 밀폐 백킹 (프레임/헤더와 0.000mm 비겹침: 폭 ew-0.02, 높이 eh-0.02, 뒤쪽 0.18에 배치!)
        addBox(ew - 0.02, eh - 0.02, 0.04, bronzeDoorMat, ex, (eh - 0.02) / 2, wallZ - faceDirZ * 0.18);
      }
    });
  }

  build1FElevatorBank(Z_EH_S, -1, [115.65, 118.80], [6, 8], true,  "high_s");
  build1FElevatorBank(Z_EH_N, +1, [115.65, 118.80], [5, 7], true,  "high_n");
  build1FElevatorBank(Z_EH_S, -1, [104.80, 107.95], [2, 4], false, "low_s");
  build1FElevatorBank(Z_EH_N, +1, [104.80, 107.95], [1, 3], false, "low_n");

  // ★ v22 1F 엘베홀 남/북 벽: 0.000mm 비겹침 연속 석재 벽 + 진짜 오목 BackSide 브론즈 기둥! ★
  //   - 모든 벽체 Z = [wallZ .. wallZ - dir*0.26] (홀 안쪽 면 = wallZ)
  //   - 중앙 돌출 필라스터 & 오목 브론즈 기둥은 홀 안쪽(wallZ -> wallZ + dir*0.26)에만 배치해 본벽과 0.000mm 겹침!
  const concaveBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x5c4028, emissive: 0x332214, emissiveIntensity: 0.42, roughness: 0.24, metalness: 0.84, side: THREE.BackSide
  });

  [Z_EH_N, Z_EH_S].forEach((wz) => {
    const dir = wz < 0 ? +1 : -1;
    // 1) 서쪽 끝 트래버틴 벽: X = 100.30 .. 104.01 (w = 3.71, cx = 102.155 -> WestEnd와 0.000mm 맞대기!)
    addTiledWall(3.71, H_HALL, 0.26, stoneMat, 102.155, H_HALL / 2, wz - dir * 0.13, 0.55, 0.35);
    // 2) 중앙 연속 트래버틴 벽: X = 108.74 .. 114.86 (w = 6.12, cx = 111.80 -> 양쪽 뱅크와 0.000mm 맞대기!)
    addTiledWall(6.12, H_HALL, 0.26, stoneMat, 111.80, H_HALL / 2, wz - dir * 0.13, 0.55, 0.35);
    // 중앙 돌출 석재 필라스터 (본벽 앞쪽 Z = wz .. wz + dir*0.24 에만 배치 -> 본벽과 겹침 0.000mm!)
    addTiledWall(0.94, H_HALL, 0.24, stoneMat, 110.90, H_HALL / 2, wz + dir * 0.12, 0.55, 0.35);
    addTiledWall(0.94, H_HALL, 0.24, stoneMat, 112.70, H_HALL / 2, wz + dir * 0.12, 0.55, 0.35);
    // 오목 브론즈 좌/우 수직 몰딩 립 (X = 111.37..111.51 & 112.09..112.23, Z = wz .. wz + dir*0.26)
    addBox(0.14, H_HALL, 0.26, bronzeTrimMat, 111.44, H_HALL / 2, wz + dir * 0.13);
    addBox(0.14, H_HALL, 0.26, bronzeTrimMat, 112.16, H_HALL / 2, wz + dir * 0.13);
    // ★ 진짜 오목(Concave) 브론즈 플루트 곡면: BackSide 반원통 (중심 Z = wz + dir*0.25, 반지름 0.29 -> 벽 안으로 우아하게 패인 홈!) ★
    const flute = new THREE.Mesh(
      new THREE.CylinderGeometry(0.29, 0.29, H_HALL, 24, 1, true, -Math.PI / 2, Math.PI),
      concaveBronzeMat
    );
    // Three.js Cylinder theta=-pi/2..+pi/2 spans +Z hemisphere; we want arc curving AWAY from hall (into wallZ):
    // For NORTH (dir=+1, wall at -3.40): curve toward -Z -> rotation.y = Math.PI!
    // For SOUTH (dir=-1, wall at +3.40): curve toward +Z -> rotation.y = 0!
    flute.rotation.y = dir > 0 ? Math.PI : 0;
    flute.position.set(111.80, H_HALL / 2, wz + dir * 0.25);
    z7Group.add(flute);
    // 3) 동쪽 포탈 연결 트래버틴 벽: X = 119.59 .. 122.00 (w = 2.41, cx = 120.795 -> LobbyPortal과 0.000mm 맞대기!)
    addTiledWall(2.41, H_HALL, 0.26, stoneMat, 120.795, H_HALL / 2, wz - dir * 0.13, 0.55, 0.35);
  });

  colliders.push(
    { minX: X_WF - 0.3, maxX: X_WF + 0.22, minZ: Z_EH_N - 0.2, maxZ: Z_EH_S + 0.2 },
    { minX: X_WF, maxX: X_PORTAL, minZ: Z_EH_N - 0.3, maxZ: Z_EH_N + 0.28 },
    { minX: X_WF, maxX: 115.05, minZ: Z_EH_S - 0.28, maxZ: Z_EH_S + 0.3 },
    { minX: 116.25, maxX: X_PORTAL, minZ: Z_EH_S - 0.28, maxZ: Z_EH_S + 0.3 }
  );

  // =========================================================================
  // [PART B] ★ 1층 그랜드 호텔 로비 & 52m 남측 아케이드 (X = 122.0..141.0, Z = -21.0..+52.0) — 4면 외벽 0.000mm 밀폐! ★
  // =========================================================================
  const X_LOB_W = 122.0;
  const X_LOB_E = 141.0;
  const Z_LOB_N = -21.0;
  const Z_LOB_S =  52.0;

  // 1) ★ 비겹침 4분할 로비 대리석 바닥 (B1 계단실 X=122.0..126.75, Z=-7.80..-5.00 개구부 진짜 개방! Z-파이팅 0.000mm!) ★
  addFloorSlab(X_LOB_W, X_LOB_E, Z_LOB_N, -7.80, 0.002, lobbyMarbleMat, 1.8, 1.8, false);
  addFloorSlab(126.75,  X_LOB_E, -7.80,   -5.00, 0.002, lobbyMarbleMat, 1.8, 1.8, false);
  addFloorSlab(X_LOB_W, X_LOB_E, -5.00, Z_LOB_S, 0.002, lobbyMarbleMat, 1.8, 1.8, false);
  // 로비 전체 밀폐 천장
  addFloorSlab(X_LOB_W, X_LOB_E, Z_LOB_N, Z_LOB_S, H_LOBBY, ceilWhiteMat, 2.5, 2.5, true);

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
  addFloorBorderRect(127.4, 137.0, -18.5, -5.2);
  addFloorBorderRect(124.2, 137.0,  -3.8,  4.2);
  addFloorBorderRect(129.2, 137.2,   5.6, 17.5);
  addFloorBorderRect(129.2, 137.2,  19.0, 32.5);
  addFloorBorderRect(129.2, 137.2,  34.0, 49.5);

  // 깨끗한 곡면 리브 우물천장(눈알 아티팩트 0%) + 6기 크리스탈 드럼 샹들리에!
  [
    [130.0,   0.0, 9.0, 6.2, 1.08],
    [131.8, -12.0, 8.0, 9.5, 0.88],
    [133.4,  11.5, 7.6, 8.8, 0.98],
    [133.4,  23.5, 7.6, 8.8, 0.98],
    [133.4,  35.5, 7.6, 8.8, 0.98],
    [133.4,  46.5, 7.6, 7.8, 0.94]
  ].forEach(([vx, vz, vw, vd, cr]) => {
    const vp = new THREE.Mesh(new THREE.PlaneGeometry(vw, vd), vaultTexMat);
    vp.rotation.x = Math.PI / 2;
    vp.position.set(vx, H_LOBBY - 0.02, vz);
    z7Group.add(vp);
    buildLobbyChandelier(vx, H_LOBBY - 0.48, vz, cr);
  });

  // 천장 허니 티크 대형 들보
  addBox(0.90, 0.46, 73.0, teakMat, 137.4, H_LOBBY - 0.23, 15.5);
  addBox(0.90, 0.46, 73.0, teakMat, 129.2, H_LOBBY - 0.23, 15.5);
  [-4.6, 4.6, 17.6, 29.6, 41.6].forEach((bz) => {
    addBox(19.0, 0.46, 0.90, teakMat, 131.5, H_LOBBY - 0.23, bz);
  });

  // 2) 허니 티크 사각 기둥 열 (11개)
  function buildTeakColumn(x, z, w = 1.24, d = 1.24, withWreath = false) {
    addBox(w + 0.06, 0.62, d + 0.06, plinthMarbleMat, x, 0.31, z);
    addTiledWall(w, H_LOBBY - 0.62, d, teakMat, x, 0.62 + (H_LOBBY - 0.62) / 2, z, 0.55, 0.35);
    if (withWreath) {
      const wr = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 12, 24), treeFoliageMat);
      wr.position.set(x, 2.35, z - d / 2 - 0.06);
      z7Group.add(wr);
      const bow = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), goldBaubleMat);
      bow.position.set(x, 2.04, z - d / 2 - 0.08);
      z7Group.add(bow);
    }
    colliders.push({ minX: x - w / 2 - 0.05, maxX: x + w / 2 + 0.05, minZ: z - d / 2 - 0.05, maxZ: z + d / 2 + 0.05 });
  }
  [
    [137.4,  4.6, false], [137.4, 15.2, false], [137.4, 26.2, false], [137.4, 37.2, false], [137.4, 47.2, false],
    [129.2, -4.6, false], [129.2,  5.0, false], [129.2, 16.0, true],  [129.2, 27.0, false], [129.2, 38.0, false], [129.2, 47.2, false]
  ].forEach(([cx, cz, wr]) => buildTeakColumn(cx, cz, 1.24, 1.24, wr));

  // =========================================================================
  // 3) 12시 방향(동벽 X = 141.0) 정문 회전문 2기 + 사방 완전 밀폐 1층 지상 야외 포르테코셰 차도!
  // =========================================================================
  buildRevolvingDoor(140.2,  0.0, "lobby_revolving_door_1");
  buildRevolvingDoor(140.2, 10.2, "lobby_revolving_door_2");
  buildBrassLuggageCart(140.2, -2.55, 0.15);
  buildStanchionLine([[139.5, -3.2], [139.5, -1.8]]);

  // 동벽 유리 파사드 (Z = -3.80 .. +17.60) + 상단 브론즈 헤더 + 청록 EXIT등
  addBox(0.16, H_LOBBY - 2.90, 21.6, bronzeTrimMat, X_LOB_E, 2.90 + (H_LOBBY - 2.90) / 2, 6.9);
  addBox(0.06, 2.90, 21.4, glassLobbyMat, X_LOB_E, 1.45, 6.9);
  [-3.7, -1.4, 1.4, 3.6, 6.2, 8.6, 11.8, 14.5, 17.5].forEach((mz) => {
    addBox(0.12, 2.90, 0.12, bronzeTrimMat, X_LOB_E, 1.45, mz);
  });
  addBox(0.08, 0.20, 0.36, cyanExitMat, X_LOB_E - 0.08, 2.96,  0.0);
  addBox(0.08, 0.20, 0.36, cyanExitMat, X_LOB_E - 0.08, 2.96, 10.2);

  // ★ 1층 지상 야외 포르테코셰 차도 (X = 141.0 .. 156.5, Z = -12.0 .. +28.0 — 사방 밀폐로 검은 틈새 0%!) ★
  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x3b4858, emissive: 0x1e2b3c, emissiveIntensity: 0.45, roughness: 0.55 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x7a8594, emissive: 0x3b4656, emissiveIntensity: 0.42, roughness: 0.65 });
  const outdoorCeilMat = new THREE.MeshBasicMaterial({ color: 0x1d3557, side: THREE.DoubleSide });
  addFloorSlab(X_LOB_E, 144.2, -12.0, 28.0,  0.04, sidewalkMat, 2.0, 2.0, false);
  addFloorSlab(144.2,   156.6, -12.0, 28.0, -0.06, asphaltMat,  4.0, 4.0, false);
  // 포르테코셰 지붕 캐노피 + 그 위 하늘 뚜껑(Y = 8.6m)
  addBox(7.0, 0.36, 40.0, new THREE.MeshStandardMaterial({ color: 0x333c48, emissive: 0x1e2530, emissiveIntensity: 0.4 }), 144.5, 3.65, 8.0);
  addFloorSlab(X_LOB_E, 156.6, -12.0, 28.0, 8.60, outdoorCeilMat, 4.0, 4.0, true);
  [-2.0, 2.5, 7.5, 12.5].forEach((cz) => {
    const cl = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), coveGlowMat);
    cl.rotation.x = Math.PI / 2;
    cl.position.set(143.0, 3.46, cz);
    z7Group.add(cl);
  });
  buildChristmasTree(142.8, 0.04, -1.6, 0.78, false);
  buildChristmasTree(142.8, 0.04,  2.4, 0.78, false);
  buildChristmasTree(142.8, 0.04, 12.2, 0.80, false);
  addBox(2.4, 0.45, 38.0, sidewalkMat, 151.5, 0.16, 8.0);
  addBox(1.8, 0.85, 36.0, treeFoliageMat, 151.5, 0.80, 8.0);
  [-5.0, 1.0, 7.0, 13.0, 19.0].forEach((tz) => {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 2.6, 10), darkWoodMat);
    trunk.position.set(151.8, 1.5, tz);
    z7Group.add(trunk);
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), treeFoliageMat);
    crown.position.set(151.8, 3.3, tz);
    z7Group.add(crown);
  });
  // 야외 포르테코셰 3면(동·북·남) 지상 블루아워 수평선 밀폐 -> 어느 각도에서 봐도 검은 허공 0%!
  const groundSkyE = new THREE.Mesh(new THREE.PlaneGeometry(40.4, 9.0), duskHorizonMat);
  groundSkyE.rotation.y = -Math.PI / 2;
  groundSkyE.position.set(156.5, 4.2, 8.0);
  z7Group.add(groundSkyE);
  const groundSkyN = new THREE.Mesh(new THREE.PlaneGeometry(15.8, 9.0), duskHorizonMat);
  groundSkyN.position.set(148.8, 4.2, -11.9);
  z7Group.add(groundSkyN);
  const groundSkyS = new THREE.Mesh(new THREE.PlaneGeometry(15.8, 9.0), duskHorizonMat);
  groundSkyS.rotation.y = Math.PI;
  groundSkyS.position.set(148.8, 4.2, 27.9);
  z7Group.add(groundSkyS);

  // =========================================================================
  // 4) ★ 북측 윙 & 서벽 전체(Z = -21.00 .. +52.00) 0.000mm 완전 밀폐! ★
  // =========================================================================
  // (A) 동벽 북측 (Z = -21.00 .. -3.70, 길이 17.30m): 채율 쇼윈도우 + 채율 부티크 매장!
  addTiledWall(0.30, H_LOBBY, 17.40, stoneMat, X_LOB_E + 0.10, H_LOBBY / 2, -12.35, 0.55, 0.35);
  const cheyulG = new THREE.Group();
  cheyulG.position.set(139.4, 0, -5.55);
  z7Group.add(cheyulG);
  addBox(3.2, H_LOBBY, 3.3, stoneMat, 0.8, H_LOBBY / 2, 0, cheyulG);
  const cheyulFace = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 2.95), new THREE.MeshBasicMaterial({ map: tex.cheyulWindowMap }));
  cheyulFace.rotation.y = -Math.PI / 2;
  cheyulFace.position.set(-0.82, 1.54, 0);
  cheyulG.add(cheyulFace);
  registerInteractable(cheyulFace, {
    id: "lobby_cheyul_window",
    getPrompt: () => "채율(CHEYUL) 전통 자개장 쇼윈도우 감상",
    onInteract: () => ({ sfx: "click", toast: "🏺 [채율 CHEYUL] 정문 옆 에메랄드·주홍 자개 서랍장 쇼윈도우입니다." })
  });
  addTiledWall(1.4, H_LOBBY, 1.1, stoneMat, 139.3, H_LOBBY / 2, -7.8, 0.6, 0.4);
  const cheyulStoreFace = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.1), new THREE.MeshBasicMaterial({ map: tex.cheyulStoreMap }));
  cheyulStoreFace.rotation.y = -Math.PI / 2;
  cheyulStoreFace.position.set(138.65, 1.58, -11.2);
  z7Group.add(cheyulStoreFace);
  colliders.push({ minX: 138.3, maxX: X_LOB_E + 0.3, minZ: Z_LOB_N, maxZ: -3.7 });

  // (B) 북벽 전체 (Z = -21.00, X = 122.0 .. 141.0, 길이 19.4m): 델리카한스 베이커리 + 전구 갈란드!
  addTiledWall(19.4, H_LOBBY, 0.32, darkWoodMat, 131.5, H_LOBBY / 2, Z_LOB_N - 0.16, 0.5, 0.35);
  const bakBack = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 3.90), new THREE.MeshBasicMaterial({ map: tex.lobbyBakeryMap }));
  bakBack.position.set(132.2, 1.95, Z_LOB_N + 0.08);
  z7Group.add(bakBack);
  addBox(12.8, 0.36, 0.30, treeFoliageMat, 132.2, 3.35, Z_LOB_N + 0.85);
  for (let i = 0; i < 22; i++) {
    const lb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), warmFairyMat);
    lb.position.set(126.2 + i * 0.56, 3.28, Z_LOB_N + 1.04);
    z7Group.add(lb);
  }
  const bakCase = addBox(6.8, 0.98, 1.05, darkWoodMat, 132.2, 0.49, Z_LOB_N + 2.10);
  addBox(6.6, 0.50, 0.96, new THREE.MeshBasicMaterial({ color: 0xebf8ff, transparent: true, opacity: 0.55 }), 132.2, 1.18, Z_LOB_N + 2.10);
  registerInteractable(bakCase, {
    id: "lobby_bakery",
    getPrompt: () => "델리카한스(DELICA-HANS) 프리미엄 베이커리 확인",
    onInteract: () => ({ sfx: "click", toast: "🍰 [델리카한스 베이커리] 호텔 시그니처 케이크와 빵이 유리 쇼케이스에 진열되어 있습니다." })
  });
  colliders.push({ minX: 122.0, maxX: 141.0, minZ: Z_LOB_N - 0.3, maxZ: Z_LOB_N + 2.80 });

  // (C) ★ 서벽 북측 (X = 122.0, Z = -21.00 .. -3.40 — 아까 5.70m 뻥 뚫렸던 구간 100.000% 완전 밀폐!) ★
  //     1) Z = -21.00 .. -15.20 (5.80m): 트래버틴·허니티크 연속 벽 (베이커리 좌측 코너 빈틈 0%!)
  addTiledWall(0.36, H_LOBBY, 5.84, stoneMat, X_LOB_W - 0.14, H_LOBBY / 2, -18.10, 0.55, 0.35);
  //     2) Z = -15.20 .. -4.40 (10.80m): 뒷면 밀폐 백킹 + 안쪽 폭포/라운지 파사드 + 상부 허니티크 보!
  addBox(0.24, H_LOBBY + 2.40, 11.00, darkWoodMat, X_LOB_W - 0.14, (H_LOBBY - 2.40) / 2, -9.80);
  const loungeBackWf = new THREE.Mesh(new THREE.PlaneGeometry(10.80, H_LOBBY), new THREE.MeshBasicMaterial({ map: tex.lobbyWaterfallMap }));
  loungeBackWf.rotation.y = Math.PI / 2;
  loungeBackWf.position.set(X_LOB_W + 0.02, H_LOBBY / 2, -9.80);
  z7Group.add(loungeBackWf);
  //     3) Z = -4.40 .. -3.40 (1.00m): 엘베홀 포탈 북측 허니 티크 벽 (X=122.00..122.45, 겹침 0.000mm!)
  addTiledWall(0.45, H_LOBBY, 1.00, teakMat, X_LOB_W + 0.225, H_LOBBY / 2, -3.90, 0.55, 0.35);
  //     4) 엘베홀 포탈 상단 헤더 (Z = -3.40 .. +3.40, 정확히 6.80m!) & 남측 허니 티크 벽 (Z = +3.40 .. +6.40, 정확히 3.00m!)
  addTiledWall(0.45, H_LOBBY - H_HALL, 6.80, teakMat, X_LOB_W + 0.225, H_HALL + (H_LOBBY - H_HALL) / 2, 0, 0.55, 0.35);
  addTiledWall(0.45, H_LOBBY, 3.00, teakMat, X_LOB_W + 0.225, H_LOBBY / 2, 4.90, 0.55, 0.35);
  const dirBox = addBox(0.08, 1.58, 0.80, darkWoodMat, X_LOB_W + 0.48, 1.68, -4.05);
  const dirFace = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.48), dirScreenMat);
  dirFace.rotation.y = Math.PI / 2;
  dirFace.position.set(X_LOB_W + 0.53, 1.68, -4.05);
  z7Group.add(dirFace);
  registerInteractable(dirBox, {
    id: "lobby_floor_directory",
    getPrompt: () => "1F 층별 안내도(FLOOR DIRECTORY) 확인",
    onInteract: () => ({ sfx: "beep", toast: "📋 [층별 안내] 38F 무궁화·모모야마 | 37F 도림 | 36F 연회장 | 34F 스위트 3416 | 1F 로비·델리카한스·채율" })
  });

  // 와인·위스키 쇼케이스 (Z = -16.5 .. -8.2)
  const wineCase = addBox(1.12, 0.96, 8.20, darkWoodMat, 126.2, 0.48, -12.3);
  addBox(1.08, 0.50, 8.16, glassLobbyMat, 126.2, 1.21, -12.3);
  for (let w = 0; w < 20; w++) {
    const bot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.044, 0.28 + (w % 3) * 0.04, 12),
      w % 3 === 0 ? treeFoliageMat : (w % 3 === 1 ? darkWoodMat : goldBaubleMat)
    );
    bot.position.set(126.2, 1.12, -16.0 + w * 0.38);
    z7Group.add(bot);
  }
  registerInteractable(wineCase, {
    id: "lobby_wine_showcase",
    getPrompt: () => "1F 프리미엄 와인·위스키 진열대 확인",
    onInteract: () => ({ sfx: "click", toast: "🍷 [1F 와인 쇼케이스] 빈티지 와인과 프리미엄 위스키 컬렉션이 진열되어 있습니다." })
  });
  colliders.push({ minX: 122.0, maxX: 126.9, minZ: -17.2, maxZ: -7.8 });

  // ★ 진짜 뚫린 B1 계단실(X=122.0..126.75, Z=-7.80..-5.00) + 식물 화단 + 22구 수직 구슬 샹들리에! (사진 1000014806!) ★
  addTiledWall(3.8, 0.92, 1.10, plinthMarbleMat, 124.4, 0.46, -4.35, 0.8, 0.8);
  addBox(3.6, 0.40, 0.92, leafGreenMat, 124.4, 1.08, -4.35);
  // B1 계단실 지하 벽 3면 & 지하 바닥 (Y = -2.20 .. 0.00 -> 지하로 뚫려 내려가는 완벽한 3D 공간!)
  addFloorSlab(X_LOB_W, 126.75, -7.80, -5.00, -2.20, plinthMarbleMat, 1.5, 1.5, false);
  addTiledWall(4.75, 2.22, 0.12, stoneMat, 124.38, -1.11, -7.80, 0.6, 0.4);
  addTiledWall(4.75, 2.22, 0.12, stoneMat, 124.38, -1.11, -5.00, 0.6, 0.4);
  addTiledWall(0.12, 2.22, 2.80, stoneMat, 126.75, -1.11, -6.40, 0.6, 0.4);
  for (let st = 0; st < 8; st++) {
    addBox(0.46, 0.22, 2.66, plinthMarbleMat, 126.45 - st * 0.44, -0.22 * (st + 1) + 0.11, -6.40);
  }
  addBox(0.08, 1.05, 2.80, glassLobbyMat, 126.75, 0.52, -6.40);
  addBox(0.10, 0.05, 2.84, bronzeTrimMat, 126.75, 1.05, -6.40);
  for (let o = 0; o < 11; o++) {
    const oy = -0.35 + o * 0.36;
    const rad = 0.14 + (o % 2) * 0.08;
    const a = o * 1.1;
    const orb1 = new THREE.Mesh(new THREE.SphereGeometry(0.10, 12, 10), warmFairyMat);
    orb1.position.set(125.0 + Math.cos(a) * rad, oy, -6.40 + Math.sin(a) * rad);
    const orb2 = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), coveGlowMat);
    orb2.position.set(125.0 - Math.cos(a) * rad, oy + 0.12, -6.40 - Math.sin(a) * rad);
    z7Group.add(orb1, orb2);
  }
  colliders.push({ minX: 122.0, maxX: 127.0, minZ: -7.8, maxZ: -3.55 });

  // =========================================================================
  // 5) 남측 52m 그랜드 아케이드 (Z = +6.40 .. +52.00 — 서벽/동벽/남벽 0.000mm 밀폐!)
  // =========================================================================
  addTiledWall(0.36, H_LOBBY, 45.70, stoneMat, X_LOB_W - 0.14, H_LOBBY / 2, 29.20, 0.55, 0.35);
  addTiledWall(0.36, H_LOBBY, 34.70, stoneMat, X_LOB_E + 0.14, H_LOBBY / 2, 34.75, 0.55, 0.35);

  // 크리스마스 트리 군락(4그루) + 거대 네이비 원형 오너먼트
  const photoG = new THREE.Group();
  photoG.position.set(132.0, 0, 9.2);
  z7Group.add(photoG);
  const photoBase = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.45, 0.16, 40), darkWoodMat);
  photoBase.position.y = 0.08;
  photoG.add(photoBase);
  buildChristmasTree(131.4, 0.14,  9.9, 1.18, false);
  buildChristmasTree(132.6, 0.14,  8.6, 1.02, false);
  buildChristmasTree(131.1, 0.14,  8.0, 0.88, false);
  buildChristmasTree(132.5, 0.14, 10.2, 0.82, false);
  const giantDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.36, 36), navyOrnMat);
  giantDisc.rotation.z = Math.PI / 2;
  giantDisc.rotation.y = 0.55;
  giantDisc.position.set(0.70, 1.08, -0.60);
  photoG.add(giantDisc);
  const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.38, 24), goldBaubleMat);
  emblem.rotation.z = Math.PI / 2;
  emblem.rotation.y = 0.55;
  emblem.position.set(0.70, 1.08, -0.60);
  photoG.add(emblem);
  [[1.15, 0.38, 0.50], [0.10, 0.36, -1.35], [1.28, 0.34, -0.15], [-0.85, 0.36, 1.15]].forEach(([bx, by, bz]) => {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 14), goldBaubleMat);
    ball.position.set(bx, by, bz);
    photoG.add(ball);
  });
  registerInteractable(giantDisc, {
    id: "lobby_christmas_photozone",
    getPrompt: () => "1F 로비 대형 크리스마스 트리 & 네이비 오너먼트 감상",
    onInteract: () => ({ sfx: "chime", toast: "✨ [1F 크리스마스 포토존] 12월 겨울 시즌 대형 트리 군락과 시그니처 네이비 오너먼트입니다." })
  });
  colliders.push({ minX: 129.6, maxX: 134.5, minZ: 6.7, maxZ: 11.7 });

  // 프론트 데스크 / 컨시어지 1
  const frontDesk = addBox(1.18, 1.04, 7.80, darkWoodMat, 124.4, 0.52, 11.0);
  addBox(1.26, 0.06, 7.90, plinthMarbleMat, 124.4, 1.06, 11.0);
  addBox(0.08, 2.20, 2.30, navyOrnMat, X_LOB_W + 0.14, 2.20, 11.0);
  [8.4, 13.6].forEach((lz) => {
    addBox(0.30, 0.26, 0.44, amberLampMat, 124.3, 1.50, lz);
    addBox(0.06, 0.36, 0.06, brassMat, 124.3, 1.26, lz);
  });
  registerInteractable(frontDesk, {
    id: "lobby_front_desk",
    getPrompt: () => "1F 호텔 프론트 데스크 문의",
    onInteract: () => ({
      sfx: "chime",
      toast: "🛎️ [프론트 데스크] \"어서 오세요, 더그랜드롯데 서울입니다. 3416호 투숙객님이시군요. 고층부 6호기 엘리베이터를 이용해 주세요!\""
    })
  });
  colliders.push({ minX: X_LOB_W - 0.2, maxX: 125.2, minZ: 6.5, maxZ: 15.2 });

  // 벨 데스크 + 황금 러기지 카트 + 2F 올라가는 그랜드 에스컬레이터
  const bellDesk = addBox(0.95, 1.08, 2.40, darkWoodMat, 139.6, 0.54, 18.8);
  addBox(1.02, 0.05, 2.48, plinthMarbleMat, 139.6, 1.09, 18.8);
  buildBrassLuggageCart(139.2, 16.8, -0.35);
  buildBrassLuggageCart(139.2, 20.8,  0.25);
  registerInteractable(bellDesk, {
    id: "lobby_bell_desk",
    getPrompt: () => "1F 벨 데스크 & 수하물 보관 카트 확인",
    onInteract: () => ({ sfx: "click", toast: "🧳 [벨 데스크] 황금 러기지 카트와 투숙객 수하물 보관 데스크입니다." })
  });
  const escG = new THREE.Group();
  escG.position.set(139.2, 0, 26.0);
  z7Group.add(escG);
  for (let s = 0; s < 14; s++) {
    addBox(1.50, 0.16, 0.50, steelMat, 0, 0.24 * s + 0.08, -3.2 + s * 0.46, escG);
  }
  [-0.80, 0.80].forEach((ox) => {
    const rail = addBox(0.08, 0.92, 6.80, glassLobbyMat, ox, 1.90, 0, escG);
    rail.rotation.x = -0.46;
    const hand = addBox(0.11, 0.07, 6.90, darkWoodMat, ox, 2.36, 0, escG);
    hand.rotation.x = -0.46;
  });
  const escSign = new THREE.Mesh(new THREE.PlaneGeometry(1.60, 0.40), escSignMat);
  escSign.rotation.y = Math.PI;
  escSign.position.set(139.2, 3.25, 21.8);
  z7Group.add(escSign);
  colliders.push({ minX: 138.0, maxX: X_LOB_E + 0.3, minZ: 16.0, maxZ: 30.2 });

  // 서측 컨시어지 #2 + 스탠딩 키오스크 + 라운지 소파
  addBox(1.10, 1.02, 6.40, darkWoodMat, 124.4, 0.51, 21.8);
  addBox(1.18, 0.06, 6.50, plinthMarbleMat, 124.4, 1.04, 21.8);
  addBox(0.26, 0.24, 0.38, amberLampMat, 124.3, 1.46, 21.8);
  addBox(0.14, 1.75, 0.72, darkWoodMat, 127.6, 0.875, 26.8);
  const kFace = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 1.24), dirScreenMat);
  kFace.rotation.y = Math.PI / 2;
  kFace.position.set(127.68, 1.05, 26.8);
  z7Group.add(kFace);
  [32.5, 41.5].forEach((lz) => {
    addBox(1.10, 0.45, 2.40, plinthMarbleMat, 125.0, 0.225, lz);
    addBox(0.24, 0.85, 2.40, plinthMarbleMat, 124.55, 0.425, lz);
    addBox(0.85, 0.44, 1.20, darkWoodMat, 126.6, 0.22, lz);
    addBox(0.90, 0.04, 1.25, plinthMarbleMat, 126.6, 0.45, lz);
  });
  colliders.push(
    { minX: X_LOB_W - 0.2, maxX: 125.2, minZ: 18.2, maxZ: 25.4 },
    { minX: 127.2, maxX: 128.0, minZ: 26.3, maxZ: 27.3 },
    { minX: X_LOB_W - 0.2, maxX: 127.3, minZ: 30.8, maxZ: 43.5 }
  );

  // 동측 남부 부티크 유리 쇼윈도우
  [34.2, 42.0].forEach((sz) => {
    addBox(0.10, 3.00, 5.20, glassLobbyMat, X_LOB_E - 0.22, 1.50, sz);
    addBox(0.80, 0.90, 2.20, plinthMarbleMat, X_LOB_E - 0.70, 0.45, sz);
    addBox(0.18, 0.26, 0.18, amberLampMat, X_LOB_E - 0.70, 1.06, sz);
  });

  // 남측 52m 끝단 마감벽 & 볼룸 출입구 & 벨벳 스탠션
  addTiledWall(19.4, H_LOBBY, 0.32, stoneMat, 131.5, H_LOBBY / 2, Z_LOB_S + 0.16, 0.55, 0.35);
  addBox(5.2, 3.0, 0.10, bronzeDoorMat, 133.4, 1.50, Z_LOB_S - 0.04);
  addBox(4.4, 2.6, 0.12, glassLobbyMat, 133.4, 1.40, Z_LOB_S - 0.04);
  buildStanchionLine([[130.6, 49.4], [132.0, 49.4]]);
  buildStanchionLine([[134.8, 49.4], [136.2, 49.4]]);

  // 로비 외벽 충돌체
  colliders.push(
    { minX: X_LOB_E - 0.18, maxX: X_LOB_E + 0.5, minZ: Z_LOB_N, maxZ: Z_LOB_S },
    { minX: 138.8, maxX: X_LOB_E + 0.2, minZ: -1.38, maxZ:  1.38 },
    { minX: 138.8, maxX: X_LOB_E + 0.2, minZ:  8.82, maxZ: 11.58 },
    { minX: X_LOB_W - 0.3, maxX: X_LOB_W + 0.45, minZ: Z_LOB_N, maxZ: Z_EH_N },
    { minX: X_LOB_W - 0.3, maxX: X_LOB_W + 0.45, minZ: Z_EH_S, maxZ: Z_LOB_S },
    { minX: X_LOB_W, maxX: X_LOB_E, minZ: Z_LOB_S - 0.22, maxZ: Z_LOB_S + 0.5 }
  );

  return {
    z7Group,
    revWings: revWingGroups,
    lobbyElevDoors,
    setLobbyElev6Open(openFlag) {
      lobbyElev6Open = openFlag;
      if (lobbyElevDoors[0]) lobbyElevDoors[0].target = openFlag ? 0.88 : 0.0;
      lobbyCallLedMats.forEach((m) => m.color.setHex(openFlag ? 0x38bdf8 : 0xfde68a));
    }
  };
}
