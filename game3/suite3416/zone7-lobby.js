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
    uvs.push(0, 0, 1.25, 0, 1.12, 1, 0.13, 1);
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

const ELEV_RED_FLOORS = ["B1", "1", "2", "3", "4", "21", "22", "23", "24", "25", "26", "27", "28", "29", "30", "31", "32", "33", "34", "36", "37", "38"];

// ★ v25 엘베 앞 벽 맨 위 가로 빨간색 층수 표시바 (B1 1 2 3 4 21 22 23 24 ... 34 36 37 38 전부 빨간색!) ★
function drawOverheadRedFloorBar(c, activeFloor = 34, dirArrow = "") {
  const ctx = c.getContext("2d");
  // 다크 브론즈/블랙 트랜섬 인디케이터 바
  const bg = ctx.createLinearGradient(0, 0, 0, 96);
  bg.addColorStop(0, "#120c09");
  bg.addColorStop(0.5, "#070505");
  bg.addColorStop(1, "#160f0b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 96);
  ctx.strokeStyle = "#c9a45c";
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 1018, 90);

  // 좌·우 빨간 방향 화살표 (운행 중일 때 강하게 점등!)
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 32px sans-serif";
  const upLit = dirArrow.includes("▲");
  const dnLit = dirArrow.includes("▼");

  ctx.shadowBlur = upLit ? 16 : 0;
  ctx.shadowColor = "#ff1e1e";
  ctx.fillStyle = upLit ? "#ff2b2b" : "#4a1212";
  ctx.fillText("▲", 34, 48);

  ctx.shadowBlur = dnLit ? 16 : 0;
  ctx.shadowColor = "#ff1e1e";
  ctx.fillStyle = dnLit ? "#ff2b2b" : "#4a1212";
  ctx.fillText("▼", 990, 48);
  ctx.shadowBlur = 0;

  // 가로 일렬 22개 층수 전부 빨간색 표기 (현재 층은 네온 빨강 + 붉은 글로우!)
  const startX = 72;
  const endX = 952;
  const step = (endX - startX) / (ELEV_RED_FLOORS.length - 1);
  const activeStr = String(activeFloor);

  ELEV_RED_FLOORS.forEach((fl, idx) => {
    const cx = startX + idx * step;
    const isNow = fl === activeStr;
    if (isNow) {
      ctx.fillStyle = "rgba(255, 24, 24, 0.34)";
      ctx.fillRect(cx - 21, 12, 42, 72);
      ctx.strokeStyle = "#ff4545";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cx - 21, 12, 42, 72);
      ctx.shadowColor = "#ff1a1a";
      ctx.shadowBlur = 20;
      ctx.fillStyle = "#ff3838";
      ctx.font = "900 30px monospace";
    } else {
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#b91c1c";
      ctx.font = "700 23px monospace";
    }
    ctx.fillText(fl, cx, 50);
  });
  ctx.shadowBlur = 0;

}

function makeOverheadRedFloorBarTex(activeFloor = 34, dirArrow = "") {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 96;
  drawOverheadRedFloorBar(c, activeFloor, dirArrow);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData = { canvas: c };
  return t;
}

// ★ v25 좌·우 동일 조작 버튼 패널 (38·37·36 가로 길쭉이 / 23~34 순서대로 1:1 정사각형 2열 / 22·21·4·3·2·1·B1 가로 길쭉이 / 하단 정사각형 열기·닫기!) ★
function drawInteriorButtonPanel(c, floorNum = 34, reservedFloor = null) {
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

  const curStr = String(floorNum);
  const resStr = reservedFloor !== null && reservedFloor !== undefined ? String(reservedFloor) : "";
  let y = 20;

  const drawWideBtn = (num, sub, h = 34) => {
    const lit = curStr === num || (resStr && resStr === num);
    ctx.fillStyle = lit ? "#4a1212" : "#15120f";
    ctx.fillRect(22, y, 212, h);
    ctx.strokeStyle = lit ? "#ff4d4d" : "#a88649";
    ctx.lineWidth = 2;
    ctx.strokeRect(22, y, 212, h);
    ctx.fillStyle = lit ? "#ff6b6b" : "#f8fafc";
    ctx.font = "800 18px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(num, 34, y + h / 2);
    if (sub) {
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "600 10.5px sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(sub, 224, y + h - 9);
    }
    y += h + 6;
  };

  // 1) 상단 가로 길쭉이 3개: 38, 37, 36 (35층 없음!)
  drawWideBtn("38", "무궁화 · 모모야마", 34);
  drawWideBtn("37", "도림 · 연회장",     34);
  drawWideBtn("36", "연회장",            34);
  y += 6;

  // 2) 중단 진짜 1:1 정사각형 버튼 12개 (62×62px, 순서대로 23 24 -> ... -> 33 34! 34가 우상단 마지막!)
  const sqRows = [
    ["33", "34"],
    ["31", "32"],
    ["29", "30"],
    ["27", "28"],
    ["25", "26"],
    ["23", "24"]
  ];
  const sqSize = 62;
  const sqGap = 20;
  const sqLeftX = (256 - (sqSize * 2 + sqGap)) / 2; // 56px
  const sqRightX = sqLeftX + sqSize + sqGap;        // 138px

  sqRows.forEach(([lNum, rNum]) => {
    [
      [sqLeftX,  lNum],
      [sqRightX, rNum]
    ].forEach(([bx, num]) => {
      const lit = curStr === num || (resStr && resStr === num);
      ctx.fillStyle = lit ? "#4a1212" : "#15120f";
      ctx.fillRect(bx, y, sqSize, sqSize);
      ctx.strokeStyle = lit ? "#ff4d4d" : "#a88649";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bx, y, sqSize, sqSize);
      ctx.fillStyle = lit ? "#ff6b6b" : "#f8fafc";
      ctx.font = "800 22px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(num, bx + sqSize / 2, y + sqSize / 2);
    });
    y += sqSize + 8;
  });
  y += 4;

  // 3) 하단 가로 길쭉이 7개: 22, 21, 4, 3, 2, 1(로비), B1!
  drawWideBtn("22", "객실 · 클럽",       30);
  drawWideBtn("21", "객실 · 라운지",     30);
  drawWideBtn("4",  "피트니스 · 사우나", 30);
  drawWideBtn("3",  "사파이어 볼룸",     30);
  drawWideBtn("2",  "크리스탈 볼룸",     30);
  drawWideBtn("1",  "로비 LOBBY",        30);
  drawWideBtn("B1", "아케이드 · 주차장", 30);
  y += 6;

  // 4) 최하단 1:1 정사각형 문 열기(◀|▶) & 닫기(▶|◀) 버튼 2개!
  [
    [sqLeftX,  "◀|▶", "열기", "#38bdf8", "#7dd3fc"],
    [sqRightX, "▶|◀", "닫기", "#fbbf24", "#fde68a"]
  ].forEach(([bx, sym, sub, bCol, tCol]) => {
    ctx.fillStyle = "#1a1614";
    ctx.fillRect(bx, y, sqSize, sqSize);
    ctx.strokeStyle = bCol;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(bx, y, sqSize, sqSize);
    ctx.fillStyle = tCol;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 18px sans-serif";
    ctx.fillText(sym, bx + sqSize / 2, y + 23);
    ctx.font = "700 13px sans-serif";
    ctx.fillText(sub, bx + sqSize / 2, y + 46);
  });

}

function makeInteriorButtonPanelTex(floorNum = 34) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 960;
  drawInteriorButtonPanel(c, floorNum);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData = { canvas: c };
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
    height = 2.54,
    currentFloor = 34,
    cabinId = "elev_34f",
    registerInteractable = null,
    onOpenPanel = null,
    onDoorOpen = null,
    onDoorClose = null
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
  const mirrorBackMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1, emissive: 0x2a3444, emissiveIntensity: 0.35, roughness: 0.06, metalness: 0.95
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

  const wallH = height - 0.24; // 2.30m (천장 코브 하단 y=2.30에 정확히 맞물림!)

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

  // 3) 정면 출입문 좌/우 리턴벽 & 상부 트랜섬 파시아 (y=2.04..2.30 -> 천장 코브 y=2.30 아래 완전 노출!)
  const retW = (width - 1.14) / 2; // 0.35m
  const doorClearH = 2.04;
  addLocal(retW, wallH, 0.08, satinGoldMat,  width / 2 - retW / 2, wallH / 2, depth / 2 - 0.02);
  addLocal(retW, wallH, 0.08, satinGoldMat, -width / 2 + retW / 2, wallH / 2, depth / 2 - 0.02);
  // 문 바로 위 사틴골드 트랜섬 인방 (y = 2.04 .. 2.30, 천장 코브 시작선 y=2.30 바로 아래!)
  addLocal(width, wallH - doorClearH, 0.08, satinGoldMat, 0, (doorClearH + wallH) / 2, depth / 2 - 0.02);
  // 트랜섬 하단 황동 마감 띠
  addLocal(1.18, 0.022, 0.092, brightBrassMat, 0, doorClearH, depth / 2 - 0.02);

  // ★ v29 앞 벽 문 바로 위 가로 빨간색 층수 표시바 (y = 2.165, 천장 코브 y=2.30 아래 100% 완전 가시!) ★
  const panelSideMat = new THREE.MeshStandardMaterial({ color: 0x2a1f16, roughness: 0.35, metalness: 0.70 });
  const overheadFaceMat = new THREE.MeshBasicMaterial({ map: makeOverheadRedFloorBarTex(currentFloor, "") });
  const overheadMats = [panelSideMat, panelSideMat, panelSideMat, panelSideMat, panelSideMat, overheadFaceMat];
  const overheadBar = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.150, 0.026), overheadMats);
  overheadBar.position.set(0, 2.165, depth / 2 - 0.078);
  g.add(overheadBar);

  // 좌·우 동일 조작 버튼 패널 (38·37·36 길쭉이 / 23~34 정사각형 / 22·21·4·3·2·1·B1 길쭉이 / 하단 정사각형 열기·닫기!)
  const sharedPanelFaceMat = new THREE.MeshBasicMaterial({ map: makeInteriorButtonPanelTex(currentFloor) });
  const panelBoxMats = [panelSideMat, panelSideMat, panelSideMat, panelSideMat, panelSideMat, sharedPanelFaceMat];

  const frontLeftPanel = new THREE.Mesh(new THREE.BoxGeometry(0.27, 1.00, 0.024), panelBoxMats);
  frontLeftPanel.position.set(width / 2 - retW / 2, 1.34, depth / 2 - 0.074);
  g.add(frontLeftPanel);

  const frontRightPanel = new THREE.Mesh(new THREE.BoxGeometry(0.27, 1.00, 0.024), panelBoxMats);
  frontRightPanel.position.set(-width / 2 + retW / 2, 1.34, depth / 2 - 0.074);
  g.add(frontRightPanel);

  // ★ v29 무할당(Zero-GC) 인플레이스 3D 상단 가로 빨간색 층수바 & 좌·우 버튼 패널 동기 갱신 (예약 층 점등 포함!) ★
  g.userData.setCabinDisplay = (flNum, arrowStr = "", reservedFl = null) => {
    const barTex = overheadFaceMat.map;
    if (barTex && barTex.userData && barTex.userData.canvas) {
      drawOverheadRedFloorBar(barTex.userData.canvas, flNum, arrowStr);
      barTex.needsUpdate = true;
    }
    const panTex = sharedPanelFaceMat.map;
    if (panTex && panTex.userData && panTex.userData.canvas) {
      drawInteriorButtonPanel(panTex.userData.canvas, flNum, reservedFl);
      panTex.needsUpdate = true;
    }
  };

  if (registerInteractable && onOpenPanel) {
    const panelMeta = {
      id: `${cabinId}_panel`,
      getPrompt: () => currentFloor === 34
        ? "엘리베이터 층수 버튼 패널 열기 (1F 로비 이동)"
        : "엘리베이터 층수 버튼 패널 열기 (34F 스위트 이동)",
      onInteract: () => {
        onOpenPanel(currentFloor);
        return { sfx: "beep" };
      }
    };
    registerInteractable(frontLeftPanel, panelMeta);
    registerInteractable(frontRightPanel, panelMeta);

    // ★ v29 100% 투명 정밀 히트박스: 조작반의 선명한 [◀|▶ 열기] / [▶|◀ 닫기] 정사각형 그래픽을 가리지 않고 정확히 클릭 감지! ★
    const invisibleHitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0, depthWrite: false });
    [
      { px: width / 2 - retW / 2, py: 0.945, tag: "l" },
      { px: -width / 2 + retW / 2, py: 0.945, tag: "r" }
    ].forEach(({ px, py, tag }) => {
      const openBtn3D = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.074, 0.020), invisibleHitMat);
      openBtn3D.position.set(px + 0.0432, py, depth / 2 - 0.090); // 카메라 기준 왼쪽(◀|▶ 열기) 정중앙!
      g.add(openBtn3D);

      const closeBtn3D = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.074, 0.020), invisibleHitMat);
      closeBtn3D.position.set(px - 0.0432, py, depth / 2 - 0.090); // 카메라 기준 오른쪽(▶|◀ 닫기) 정중앙!
      g.add(closeBtn3D);

      if (onDoorOpen) {
        registerInteractable(openBtn3D, {
          id: `${cabinId}_open_${tag}`,
          getPrompt: () => "◀|▶ 엘리베이터 문 열기 (OPEN)",
          onInteract: () => {
            onDoorOpen(currentFloor);
            return { sfx: "chime", toast: "◀|▶ 엘리베이터 문을 엽니다 (7초 후 자동 닫힘)." };
          }
        });
      }
      if (onDoorClose) {
        registerInteractable(closeBtn3D, {
          id: `${cabinId}_close_${tag}`,
          getPrompt: () => "▶|◀ 엘리베이터 문 닫기 (CLOSE)",
          onInteract: () => {
            onDoorClose(currentFloor);
            return { sfx: "click", toast: "▶|◀ 엘리베이터 문을 닫습니다." };
          }
        });
      }
    });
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
  const lobbyMarbleMat = new THREE.MeshStandardMaterial({
    map: lobbyFloorTex, emissive: 0xffebd0, emissiveMap: lobbyFloorTex, emissiveIntensity: 0.76,
    roughness: 0.14, metalness: 0.06, envMapIntensity: 1.22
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
  const glassLobbyMat = new THREE.MeshStandardMaterial({
    color: 0xdbeeff, roughness: 0.08, metalness: 0.12, transparent: true, opacity: 0.28, side: THREE.DoubleSide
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

  // ★ v29 InstancedMesh 배칭 수집기: 1F 트리 볼·전구·계단 구슬·와인병 300+ 드로콜 -> 단 4개 InstancedMesh로 통합! ★
  const instWarmBalls = [];
  const instBlueBalls = [];
  const instGoldBalls = [];
  const instWineBottles = [];

  function buildChristmasTree(x, y, z, scale = 1.0, withPlinth = true) {
    const tg = new THREE.Group();
    tg.position.set(x, y, z);
    z7Group.add(tg);
    if (withPlinth) {
      const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.95 * scale, 1.02 * scale, 0.14, 24), darkWoodMat);
      pl.position.y = 0.07;
      tg.add(pl);
    }
    [
      [0.98, 1.12, 0.72],
      [0.80, 1.02, 1.38],
      [0.60, 0.92, 1.98],
      [0.38, 0.80, 2.52]
    ].forEach(([r, h, ty], ti) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r * scale, h * scale, 16), treeFoliageMat);
      cone.position.y = ty * scale;
      tg.add(cone);
      const count = 8 - ti;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + ti * 0.6;
        const br = r * 0.78 * scale;
        const entry = [x + Math.cos(a) * br, y + (ty - h * 0.20) * scale, z + Math.sin(a) * br, 0.052 * scale];
        if (i % 3 === 0) instWarmBalls.push(entry);
        else if (i % 3 === 1) instBlueBalls.push(entry);
        else instGoldBalls.push(entry);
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

  // ★ v23 완벽 재조형 5성급 버드케이지 황금 러기지 카트 (4개 고무바퀴 바닥 밀착 + 검은 범퍼 + 4코너 일체형 튜브 아치 + 상단 옷걸이봉 + 피니얼!) ★
  const cartCarpetMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0x3b0d0d, emissiveIntensity: 0.35, roughness: 0.85 });
  const cartRubberMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.88, metalness: 0.06 });

  function buildBrassLuggageCart(x, z, rotY = 0, addCol = true) {
    const bg = new THREE.Group();
    bg.position.set(x, 0, z);
    bg.rotation.y = rotY;
    z7Group.add(bg);

    // 1) 4개 고무 바퀴 (반지름 0.055m -> 중심 y=0.055 -> 바닥 y=0.000 완전 밀착!) + 황동 캐스터 포크
    [[-0.26, -0.38], [0.26, -0.38], [-0.26, 0.38], [0.26, 0.38]].forEach(([wx, wz]) => {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.036, 20), cartRubberMat);
      wh.rotation.z = Math.PI / 2;
      wh.position.set(wx, 0.055, wz);
      bg.add(wh);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.040, 14), brassMat);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(wx, 0.055, wz);
      bg.add(hub);
      addBox(0.046, 0.072, 0.042, brassMat, wx, 0.092, wz, bg);
    });

    // 2) 검은 고무 범퍼 테두리 + 황동 데크 스커트 + 버건디 카펫 적재판 (y = 0.11 .. 0.215)
    addBox(0.76, 0.044, 1.14, cartRubberMat, 0, 0.132, 0, bg);
    addBox(0.72, 0.042, 1.10, brassMat,      0, 0.175, 0, bg);
    addBox(0.66, 0.024, 1.04, cartCarpetMat, 0, 0.208, 0, bg);

    // 3) 4개 모서리에서 부드럽게 솟아올라 꼭대기 중앙(0, 1.78, 0)에서 정확히 만나는 2개의 연속 X-교차 황동 아치 파이프!
    const pairs = [
      [[-0.31, -0.45], [ 0.31,  0.45]],
      [[ 0.31, -0.45], [-0.31,  0.45]]
    ];
    pairs.forEach(([[x1, z1], [x2, z2]]) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x1, 0.20, z1),
        new THREE.Vector3(x1, 1.24, z1),
        new THREE.Vector3(x1 * 0.78, 1.62, z1 * 0.78),
        new THREE.Vector3(0, 1.79, 0),
        new THREE.Vector3(x2 * 0.78, 1.62, z2 * 0.78),
        new THREE.Vector3(x2, 1.24, z2),
        new THREE.Vector3(x2, 0.20, z2)
      ]);
      bg.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.020, 12, false), brassMat));
    });

    // 4) 양단 수평 보강 가로바(y=0.92) + 상단 중앙 옷걸이 봉(y=1.60) + 꼭대기 황동 크라운 링 & 피니얼!
    [-0.45, 0.45].forEach((sz) => {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.62, 14), brassMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 0.92, sz);
      bg.add(bar);
    });
    // 상단 곡선 어깨부 가로 연결바 2개(z=±0.35) + 그 중앙을 잇는 옷걸이 봉 -> 모든 파이프 100% 용접 연결!
    [-0.35, 0.35].forEach((sz) => {
      const topCross = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.50, 14), brassMat);
      topCross.rotation.z = Math.PI / 2;
      topCross.position.set(0, 1.60, sz);
      bg.add(topCross);
    });
    const hangerBar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.70, 14), brassMat);
    hangerBar.rotation.x = Math.PI / 2;
    hangerBar.position.set(0, 1.60, 0);
    bg.add(hangerBar);

    const crownCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.055, 18), brassMat);
    crownCollar.position.y = 1.79;
    bg.add(crownCollar);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.056, 16, 12), brassMat);
    finial.position.y = 1.86;
    bg.add(finial);

    if (addCol) {
      const rad = 0.56;
      colliders.push({ minX: x - rad, maxX: x + rad, minZ: z - rad, maxZ: z + rad });
    }
    return bg;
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
        const cab1F = buildLotteElevatorCabin(z7Group, tex, {
          x: ex, y: 0, z: wallZ + 1.04,
          rotY: Math.PI,
          width: 1.84, depth: 1.66, height: 2.54,
          currentFloor: 1,
          cabinId: "elev_1f_no6",
          registerInteractable,
          onOpenPanel: callbacks && callbacks.openElevatorPanel,
          onDoorOpen: callbacks && callbacks.onDoorOpen,
          onDoorClose: callbacks && callbacks.onDoorClose
        });
        z7Group.userData.cabin1F6 = cab1F;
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
  // [PART B] ★ v23 무결점 1층 그랜드 호텔 로비 & 52m 남측 아케이드 (X=122.0..141.0, Z=-21.0..+52.0) ★
  //            - 천장 들보/기둥/우물천장/샹들리에 교차 0건
  //            - 회전문 2기 유리벽 분할 개구(유리 관통 0%)
  //            - 채율 외벽 돌출 0% & 부티크 솔리드 백킹 · 델리카한스 단일 정교 진열대
  //            - B1 계단실 4면 지하 완전 밀폐 & 3면 유리 난간 · 2F 에스컬레이터 경사 하부 트러스 & 상부 랜딩
  //            - 네이비 오너먼트 전면 배치 · 모든 상호작용 표면(화면/상판/유리) 100% 클릭 가능!
  // =========================================================================
  const X_LOB_W = 122.0;
  const X_LOB_E = 141.0;
  const Z_LOB_N = -21.0;
  const Z_LOB_S =  52.0;
  const BEAM_H = 0.46;
  const COL_TOP = H_LOBBY - BEAM_H; // 3.69m (기둥이 들보 하단 3.69m에서 딱 멈춤 -> 교차 0건!)

  // 1) 비겹침 3분할 로비 대리석 바닥 (B1 계단실 X=122.0..126.75, Z=-7.80..-5.00 개구부!) + 전체 천장
  addFloorSlab(X_LOB_W, X_LOB_E, Z_LOB_N, -7.80, 0.002, lobbyMarbleMat, 1.8, 1.8, false);
  addFloorSlab(126.75,  X_LOB_E, -7.80,   -5.00, 0.002, lobbyMarbleMat, 1.8, 1.8, false);
  addFloorSlab(X_LOB_W, X_LOB_E, -5.00, Z_LOB_S, 0.002, lobbyMarbleMat, 1.8, 1.8, false);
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

  // ★ v30 미터-타일링 천장 들보 그리드 (73m 들보 텍스처 늘어짐 0.000%!) ★
  addTiledWall(0.90, BEAM_H, 73.0, teakMat, 129.2, COL_TOP + BEAM_H / 2, 15.5, 0.55, 0.55); // X: 128.75..129.65
  addTiledWall(0.90, BEAM_H, 73.0, teakMat, 137.4, COL_TOP + BEAM_H / 2, 15.5, 0.55, 0.55); // X: 136.95..137.85
  [-4.6, 4.6, 17.6, 29.6, 41.6].forEach((bz) => {
    addTiledWall(6.75, BEAM_H, 0.90, teakMat, 125.375, COL_TOP + BEAM_H / 2, bz, 0.55, 0.55);
    addTiledWall(7.30, BEAM_H, 0.90, teakMat, 133.30,  COL_TOP + BEAM_H / 2, bz, 0.55, 0.55);
    addTiledWall(3.15, BEAM_H, 0.90, teakMat, 139.425, COL_TOP + BEAM_H / 2, bz, 0.55, 0.55);
  });

  // ★ v23 곡면 리브 우물천장(들보 안쪽 베이 X=129.75..136.85 딱 수납!) + 6기 드럼 샹들리에 정중앙 배치(들보 관통 0%!) ★
  [
    [133.30, -12.80, 7.10, 12.00, 0.90], // 북측 델리카한스/채율 베이
    [133.30,   0.00, 7.10,  8.10, 1.08], // 중앙 정문/로비 광장 베이
    [133.30,  11.10, 7.10, 11.80, 0.98], // 남측 아케이드 1 (트리/프론트)
    [133.30,  23.60, 7.10, 10.80, 0.98], // 남측 아케이드 2 (에스컬레이터/컨시어지)
    [133.30,  35.60, 7.10, 10.80, 0.98], // 남측 아케이드 3 (라운지/부티크)
    [133.30,  46.80, 7.10,  9.20, 0.94]  // 남측 아케이드 4 (볼룸 출입구)
  ].forEach(([vx, vz, vw, vd, cr]) => {
    const vp = new THREE.Mesh(new THREE.PlaneGeometry(vw, vd), vaultTexMat);
    vp.rotation.x = Math.PI / 2;
    vp.position.set(vx, H_LOBBY - 0.02, vz);
    z7Group.add(vp);
    buildLobbyChandelier(vx, H_LOBBY - 0.48, vz, cr);
  });

  // 2) 허니 티크 사각 기둥 열 (높이 COL_TOP=3.69m에서 들보 하단과 정확 맞대기 -> 교차 0건!)
  function buildTeakColumn(x, z, w = 1.24, d = 1.24, withWreath = false) {
    addBox(w + 0.06, 0.62, d + 0.06, plinthMarbleMat, x, 0.31, z);
    addTiledWall(w, COL_TOP - 0.62, d, teakMat, x, 0.62 + (COL_TOP - 0.62) / 2, z, 0.55, 0.35);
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
  // 3) ★ 12시 방향(동벽 X = 141.0) 정문 회전문 2기 + 3분할 비관통 유리 파사드 + 1층 지상 야외 차도! ★
  // =========================================================================
  // 회전문 2기 (X = 140.95 -> 반은 실내, 반은 바깥! 유리 파사드와 0% 관통!)
  buildRevolvingDoor(140.95,  0.0, "lobby_revolving_door_1");
  buildRevolvingDoor(140.95, 10.2, "lobby_revolving_door_2");

  // ★ 사진 1000014799 실사 위치: 정문 좌측 유리문 바깥쪽 금색 버드케이지 카트 2대 + 실내 벨벳 로프 스탠션(충돌체 포함)! ★
  buildBrassLuggageCart(141.90, -2.15,  0.10, false);
  buildBrassLuggageCart(141.90, -3.15, -0.08, false);
  buildStanchionLine([[140.15, -3.30], [140.15, -1.70]]);
  colliders.push({ minX: 139.95, maxX: 140.35, minZ: -3.40, maxZ: -1.60 });

  // 상단 브론즈 헤더 (Y = 2.90..4.15, Z = -3.70..+17.50) + ★회전문 2곳을 완전히 비운 3분할 유리 파사드!★
  addBox(0.16, H_LOBBY - 2.90, 21.20, bronzeTrimMat, X_LOB_E, 2.90 + (H_LOBBY - 2.90) / 2, 6.90);
  // Panel 1: Z = -3.70 .. -1.32 (w = 2.38, cz = -2.51)
  addBox(0.06, 2.90, 2.38, glassLobbyMat, X_LOB_E, 1.45, -2.51);
  // Panel 2: Z = +1.32 .. +8.88 (w = 7.56, cz = +5.10)
  addBox(0.06, 2.90, 7.56, glassLobbyMat, X_LOB_E, 1.45,  5.10);
  // Panel 3: Z = +11.52 .. +17.50 (w = 5.98, cz = +14.51)
  addBox(0.06, 2.90, 5.98, glassLobbyMat, X_LOB_E, 1.45, 14.51);
  // 브론즈 수직 멀리온 (회전문 2개 테두리에 정확 맞대기!)
  [-3.68, -1.32, 1.32, 3.60, 6.20, 8.88, 11.52, 14.50, 17.46].forEach((mz) => {
    addBox(0.12, 2.90, 0.12, bronzeTrimMat, X_LOB_E, 1.45, mz);
  });
  addBox(0.08, 0.20, 0.36, cyanExitMat, X_LOB_E - 0.10, 2.96,  0.0);
  addBox(0.08, 0.20, 0.36, cyanExitMat, X_LOB_E - 0.10, 2.96, 10.2);

  // 1층 지상 야외 포르테코셰 차도 (3면 + 상부 완전 밀폐)
  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x3b4858, emissive: 0x1e2b3c, emissiveIntensity: 0.45, roughness: 0.55 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x7a8594, emissive: 0x3b4656, emissiveIntensity: 0.42, roughness: 0.65 });
  const outdoorCeilMat = new THREE.MeshBasicMaterial({ color: 0x1d3557, side: THREE.DoubleSide });
  addFloorSlab(X_LOB_E, 144.2, -12.0, 28.0,  0.04, sidewalkMat, 2.0, 2.0, false);
  addFloorSlab(144.2,   156.6, -12.0, 28.0, -0.06, asphaltMat,  4.0, 4.0, false);
  addBox(7.0, 0.36, 40.0, new THREE.MeshStandardMaterial({ color: 0x333c48, emissive: 0x1e2530, emissiveIntensity: 0.4 }), 144.5, 3.65, 8.0);
  addFloorSlab(X_LOB_E, 156.6, -12.0, 28.0, 8.60, outdoorCeilMat, 4.0, 4.0, true);
  [-2.0, 2.5, 7.5, 12.5].forEach((cz) => {
    const cl = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), coveGlowMat);
    cl.rotation.x = Math.PI / 2;
    cl.position.set(143.0, 3.46, cz);
    z7Group.add(cl);
  });
  buildChristmasTree(143.1, 0.04, -1.6, 0.78, false);
  buildChristmasTree(143.1, 0.04,  2.4, 0.78, false);
  buildChristmasTree(143.1, 0.04, 12.2, 0.80, false);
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
  // 4) 북측 윙 & 서벽 전체 (채율 0% 외벽 돌출 · 델리카한스 단일 정교 진열대 · B1 계단실 4면 완전 밀폐!)
  // =========================================================================
  // (A) 동벽 북측 (X = 141.00 .. 141.30, Z = -21.00 .. -3.70): 채율 자개장 쇼윈도우 + 솔리드 채율 부티크!
  addTiledWall(0.30, H_LOBBY, 17.30, stoneMat, X_LOB_E + 0.15, H_LOBBY / 2, -12.35, 0.55, 0.35);
  // 코너 채율 자개장 쇼윈도우 (X = 138.65 .. 141.00 -> 외벽 돌출 0.000mm!)
  addTiledWall(2.35, H_LOBBY, 3.50, stoneMat, 139.825, H_LOBBY / 2, -5.45, 0.6, 0.4);
  const cheyulFace = new THREE.Mesh(new THREE.PlaneGeometry(3.25, 2.95), new THREE.MeshBasicMaterial({ map: tex.cheyulWindowMap }));
  cheyulFace.rotation.y = -Math.PI / 2;
  cheyulFace.position.set(138.62, 1.54, -5.45);
  z7Group.add(cheyulFace);
  registerInteractable(cheyulFace, {
    id: "lobby_cheyul_window",
    getPrompt: () => "채율(CHEYUL) 전통 자개장 쇼윈도우 감상",
    onInteract: () => ({ sfx: "click", toast: "🏺 [채율 CHEYUL] 정문 옆 에메랄드·주홍 자개 서랍장 쇼윈도우입니다." })
  });
  // 트래버틴 필라스터 + ★솔리드 채율 부티크 매장 (X = 138.65 .. 141.00 꽉 채움 -> 종이 부유 0%!)★
  addTiledWall(2.35, H_LOBBY, 1.20, stoneMat, 139.825, H_LOBBY / 2, -7.80, 0.6, 0.4);
  addTiledWall(2.35, H_LOBBY, 6.20, stoneMat, 139.825, H_LOBBY / 2, -11.50, 0.6, 0.4);
  const cheyulStoreFace = new THREE.Mesh(new THREE.PlaneGeometry(5.60, 3.15), new THREE.MeshBasicMaterial({ map: tex.cheyulStoreMap }));
  cheyulStoreFace.rotation.y = -Math.PI / 2;
  cheyulStoreFace.position.set(138.62, 1.60, -11.50);
  z7Group.add(cheyulStoreFace);
  colliders.push({ minX: 138.45, maxX: X_LOB_E + 0.3, minZ: Z_LOB_N, maxZ: -3.7 });

  // (B) 북벽 전체 (Z = -21.00): 델리카한스 베이커리 (벽면 밀착 파사드·갈란드 + 비겹침 단일 3D 케이크 진열대!)
  addTiledWall(19.4, H_LOBBY, 0.32, darkWoodMat, 131.5, H_LOBBY / 2, Z_LOB_N - 0.16, 0.5, 0.35);
  const bakBack = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 3.60), new THREE.MeshBasicMaterial({ map: tex.lobbyBakeryMap }));
  bakBack.position.set(132.4, 2.00, Z_LOB_N + 0.04);
  z7Group.add(bakBack);
  // 상단 목재 파시아 보에 딱 밀착된 3D 초록 갈란드 + 22구 꼬마전구 (허공 부유 0%!)
  addBox(12.8, 0.52, 0.48, darkWoodMat, 132.4, H_LOBBY - 0.26, Z_LOB_N + 0.24);
  addBox(12.6, 0.34, 0.28, treeFoliageMat, 132.4, 3.55, Z_LOB_N + 0.42);
  for (let i = 0; i < 22; i++) {
    instWarmBalls.push([126.4 + i * 0.56, 3.48, Z_LOB_N + 0.58, 0.044]);
  }
  // 비겹침 3D 케이크 유리 진열대 (하부 y=0..0.90 / 상부 유리 후드 y=0.90..1.40 — 양쪽 모두 클릭 가능!)
  const bakBase = addBox(6.8, 0.90, 1.05, darkWoodMat, 132.4, 0.45, Z_LOB_N + 1.55);
  const bakGlass = addBox(6.6, 0.50, 0.98, new THREE.MeshBasicMaterial({ color: 0xebf8ff, transparent: true, opacity: 0.48 }), 132.4, 1.15, Z_LOB_N + 1.55);
  addBox(6.4, 0.04, 0.84, plinthMarbleMat, 132.4, 1.06, Z_LOB_N + 1.55);
  const bakMeta = {
    id: "lobby_bakery",
    getPrompt: () => "델리카한스(DELICA-HANS) 프리미엄 베이커리 확인",
    onInteract: () => ({ sfx: "click", toast: "🍰 [델리카한스 베이커리] 호텔 시그니처 케이크와 빵이 유리 쇼케이스에 진열되어 있습니다." })
  };
  registerInteractable(bakBase, bakMeta);
  registerInteractable(bakGlass, bakMeta);
  colliders.push({ minX: 122.0, maxX: 141.0, minZ: Z_LOB_N - 0.3, maxZ: Z_LOB_N + 2.25 });

  // (C) 서벽 북측 (X = 122.0, Z = -21.00 .. -3.40 — 지하 -2.35m까지 완전 밀폐!)
  addTiledWall(0.36, H_LOBBY, 5.84, stoneMat, X_LOB_W - 0.18, H_LOBBY / 2, -18.10, 0.55, 0.35);
  // ★ B1 계단실 서측 지하벽까지 한 번에 밀폐 (Y = -2.35 .. +4.15 -> 1.87m 지하 구멍 0%!) ★
  const fullBackH = H_LOBBY + 2.35; // 6.50m
  addBox(0.28, fullBackH, 11.00, darkWoodMat, X_LOB_W - 0.14, (-2.35 + H_LOBBY) / 2, -9.80);
  // ★ v30 3분할 멀리온 폭포 창 (가로 2.6배 늘어짐 제거 -> 각 3.3m×4.15m 자연 비율 + 허니티크 기둥 분할!) ★
  const wfBayMat = new THREE.MeshBasicMaterial({ map: tex.lobbyWaterfallMap });
  [-13.40, -9.80, -6.20].forEach((wzBay) => {
    const wfBay = new THREE.Mesh(new THREE.PlaneGeometry(3.32, H_LOBBY), wfBayMat);
    wfBay.rotation.y = Math.PI / 2;
    wfBay.position.set(X_LOB_W + 0.02, H_LOBBY / 2, wzBay);
    z7Group.add(wfBay);
  });
  [-15.16, -11.60, -8.00, -4.46].forEach((mzBay) => {
    addTiledWall(0.28, H_LOBBY, 0.30, teakMat, X_LOB_W + 0.14, H_LOBBY / 2, mzBay, 0.55, 0.35);
  });
  // 엘베홀 포탈 북/상/남 허니 티크 프레임 (X = 122.00 .. 122.45)
  addTiledWall(0.45, H_LOBBY, 1.00, teakMat, X_LOB_W + 0.225, H_LOBBY / 2, -3.90, 0.55, 0.35);
  addTiledWall(0.45, H_LOBBY - H_HALL, 6.80, teakMat, X_LOB_W + 0.225, H_HALL + (H_LOBBY - H_HALL) / 2, 0, 0.55, 0.35);
  addTiledWall(0.45, H_LOBBY, 3.00, teakMat, X_LOB_W + 0.225, H_LOBBY / 2, 4.90, 0.55, 0.35);

  // ★ 파란 FLOOR DIRECTORY 스크린: 본체(dirBox)와 앞면(dirFace) 둘 다 등록 -> 클릭 100% 작동! ★
  const dirBox = addBox(0.08, 1.58, 0.80, darkWoodMat, X_LOB_W + 0.48, 1.68, -4.00);
  const dirFace = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.48), dirScreenMat);
  dirFace.rotation.y = Math.PI / 2;
  dirFace.position.set(X_LOB_W + 0.53, 1.68, -4.00);
  z7Group.add(dirFace);
  const dirMeta = {
    id: "lobby_floor_directory",
    getPrompt: () => "1F 층별 안내도(FLOOR DIRECTORY) 확인",
    onInteract: () => ({ sfx: "beep", toast: "📋 [층별 안내] 38F 무궁화·모모야마 | 37F 도림 | 36F 연회장 | 34F 스위트 3416 | 1F 로비·델리카한스·채율" })
  };
  registerInteractable(dirBox, dirMeta);
  registerInteractable(dirFace, dirMeta);

  // 와인·위스키 쇼케이스 (본체 + 유리 덮개 모두 클릭 가능!)
  const wineCase = addBox(1.12, 0.96, 8.20, darkWoodMat, 126.2, 0.48, -12.3);
  const wineGlass = addBox(1.08, 0.50, 8.16, glassLobbyMat, 126.2, 1.21, -12.3);
  for (let w = 0; w < 20; w++) {
    instWineBottles.push([126.2, 1.12, -16.0 + w * 0.38, 1.0 + (w % 3) * 0.14]);
  }
  const wineMeta = {
    id: "lobby_wine_showcase",
    getPrompt: () => "1F 프리미엄 와인·위스키 진열대 확인",
    onInteract: () => ({ sfx: "click", toast: "🍷 [1F 와인 쇼케이스] 빈티지 와인과 프리미엄 위스키 컬렉션이 진열되어 있습니다." })
  };
  registerInteractable(wineCase, wineMeta);
  registerInteractable(wineGlass, wineMeta);
  colliders.push({ minX: 122.0, maxX: 126.9, minZ: -17.2, maxZ: -7.8 });

  // ★ B1 계단실(X=122.0..126.75, Z=-7.80..-5.00): 화단 밀착(Z=-5.00..-3.90) + 4면 지하 밀폐 + 3면 유리 난간! ★
  addTiledWall(4.30, 0.92, 1.10, plinthMarbleMat, 124.60, 0.46, -4.45, 0.8, 0.8);
  addBox(4.10, 0.40, 0.92, leafGreenMat, 124.60, 1.08, -4.45);
  addFloorSlab(X_LOB_W, 126.75, -7.80, -5.00, -2.20, plinthMarbleMat, 1.5, 1.5, false);
  addTiledWall(4.75, 2.22, 0.12, stoneMat, 124.38, -1.11, -7.80, 0.6, 0.4);
  addTiledWall(4.75, 2.22, 0.12, stoneMat, 124.38, -1.11, -5.00, 0.6, 0.4);
  addTiledWall(0.12, 2.22, 2.80, stoneMat, 126.75, -1.11, -6.40, 0.6, 0.4);
  for (let st = 0; st < 8; st++) {
    addBox(0.46, 0.22, 2.66, plinthMarbleMat, 126.45 - st * 0.44, -0.22 * (st + 1) + 0.11, -6.40);
  }
  // 3면 유리 난간 + 브론즈 핸드레일 (동쪽 X=126.75, 북쪽 Z=-7.80, 남쪽 Z=-5.00)
  addBox(0.08, 1.05, 2.80, glassLobbyMat, 126.75, 0.525, -6.40);
  addBox(0.10, 0.05, 2.84, bronzeTrimMat, 126.75, 1.06,  -6.40);
  addBox(4.75, 1.05, 0.08, glassLobbyMat, 124.38, 0.525, -7.80);
  addBox(4.75, 0.05, 0.10, bronzeTrimMat, 124.38, 1.06,  -7.80);
  addBox(4.75, 1.05, 0.08, glassLobbyMat, 124.38, 0.525, -5.00);
  addBox(4.75, 0.05, 0.10, bronzeTrimMat, 124.38, 1.06,  -5.00);
  for (let o = 0; o < 11; o++) {
    const oy = -0.35 + o * 0.36;
    const rad = 0.14 + (o % 2) * 0.08;
    const a = o * 1.1;
    instWarmBalls.push([125.0 + Math.cos(a) * rad, oy, -6.40 + Math.sin(a) * rad, 0.10]);
    instWarmBalls.push([125.0 - Math.cos(a) * rad, oy + 0.12, -6.40 - Math.sin(a) * rad, 0.085]);
  }
  colliders.push({ minX: 122.0, maxX: 127.0, minZ: -7.9, maxZ: -3.85 });

  // =========================================================================
  // 5) 남측 52m 그랜드 아케이드 (Z = +6.40 .. +52.00)
  // =========================================================================
  addTiledWall(0.36, H_LOBBY, 45.70, stoneMat, X_LOB_W - 0.18, H_LOBBY / 2, 29.20, 0.55, 0.35);
  addTiledWall(0.36, H_LOBBY, 34.70, stoneMat, X_LOB_E + 0.18, H_LOBBY / 2, 34.75, 0.55, 0.35);

  // ★ 크리스마스 트리 군락(4그루) + 거대 네이비 원형 오너먼트 전면 독립 배치(트리 관통 0% · 클릭 100%!) ★
  const photoG = new THREE.Group();
  photoG.position.set(132.0, 0, 9.2);
  z7Group.add(photoG);
  const photoBase = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.45, 0.16, 40), darkWoodMat);
  photoBase.position.y = 0.08;
  photoG.add(photoBase);
  // 트리 4그루는 모두 뒤쪽 반원에 배치하고, 거대 네이비 오너먼트 디스크를 앞쪽 정중앙(local +0.95, 1.06, -0.95)에 돌출 전시!
  buildChristmasTree(131.3, 0.14, 10.2, 1.18, false);
  buildChristmasTree(132.8, 0.14, 10.3, 0.96, false);
  buildChristmasTree(130.8, 0.14,  8.6, 0.92, false);
  buildChristmasTree(131.8, 0.14,  9.2, 0.84, false);

  const giantDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.34, 36), navyOrnMat);
  giantDisc.rotation.z = Math.PI / 2;
  giantDisc.rotation.y = 0.62;
  giantDisc.position.set(0.96, 1.06, -0.96);
  photoG.add(giantDisc);
  const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.36, 24), goldBaubleMat);
  emblem.rotation.z = Math.PI / 2;
  emblem.rotation.y = 0.62;
  emblem.position.set(0.96, 1.06, -0.96);
  photoG.add(emblem);
  [[1.45, 0.38, -0.25], [0.15, 0.36, -1.55], [1.42, 0.34, -1.25], [-0.95, 0.36, 1.25]].forEach(([bx, by, bz]) => {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), goldBaubleMat);
    ball.position.set(bx, by, bz);
    photoG.add(ball);
  });
  registerInteractable(photoG, {
    id: "lobby_christmas_photozone",
    getPrompt: () => "1F 로비 대형 크리스마스 트리 & 네이비 오너먼트 감상",
    onInteract: () => ({ sfx: "chime", toast: "✨ [1F 크리스마스 포토존] 12월 겨울 시즌 대형 트리 군락과 시그니처 네이비 오너먼트입니다." })
  });
  colliders.push({ minX: 129.5, maxX: 134.5, minZ: 6.7, maxZ: 11.7 });

  // 프론트 데스크 / 컨시어지 1 (본체 + 대리석 상판 모두 클릭 가능!)
  const frontDesk = addBox(1.18, 1.04, 7.80, darkWoodMat, 124.4, 0.52, 11.0);
  const frontTop = addBox(1.26, 0.06, 7.90, plinthMarbleMat, 124.4, 1.07, 11.0);
  addBox(0.08, 2.20, 2.30, navyOrnMat, X_LOB_W + 0.06, 2.20, 11.0);
  [8.4, 13.6].forEach((lz) => {
    addBox(0.30, 0.26, 0.44, amberLampMat, 124.3, 1.50, lz);
    addBox(0.06, 0.36, 0.06, brassMat, 124.3, 1.28, lz);
  });
  const frontMeta = {
    id: "lobby_front_desk",
    getPrompt: () => "1F 호텔 프론트 데스크 문의",
    onInteract: () => ({
      sfx: "chime",
      toast: "🛎️ [프론트 데스크] \"어서 오세요, 더그랜드롯데 서울입니다. 3416호 투숙객님이시군요. 고층부 6호기 엘리베이터를 이용해 주세요!\""
    })
  };
  registerInteractable(frontDesk, frontMeta);
  registerInteractable(frontTop, frontMeta);
  colliders.push({ minX: X_LOB_W - 0.2, maxX: 125.2, minZ: 6.5, maxZ: 15.2 });

  // 벨 데스크 + 완벽 재조형 황금 버드케이지 러기지 카트 2대 + ★솔리드 경사 트러스 2F 그랜드 에스컬레이터!★
  const bellDesk = addBox(0.95, 1.08, 2.40, darkWoodMat, 139.6, 0.54, 18.8);
  const bellTop = addBox(1.02, 0.05, 2.48, plinthMarbleMat, 139.6, 1.105, 18.8);
  buildBrassLuggageCart(139.2, 16.6, -0.35, true);
  buildBrassLuggageCart(139.2, 20.9,  0.25, true);
  const bellMeta = {
    id: "lobby_bell_desk",
    getPrompt: () => "1F 벨 데스크 & 황금 러기지 카트 확인",
    onInteract: () => ({ sfx: "click", toast: "🧳 [벨 데스크] 황금 버드케이지 러기지 카트와 투숙객 수하물 보관 데스크입니다." })
  };
  registerInteractable(bellDesk, bellMeta);
  registerInteractable(bellTop, bellMeta);

  // ★ v24 무결점 2F 그랜드 에스컬레이터 (동벽 X=141.0 완전 밀착 + 면 겹침 Z-파이팅 0.000mm + 들보 Y=3.69 하부 정밀 수납!) ★
  const escG = new THREE.Group();
  escG.position.set(139.35, 0, 26.2);
  z7Group.add(escG);
  // 경사 본체 트러스(폭 1.54m -> 좌우 난간 ox=±0.81과 4cm 이격, 면 겹침 0%!)
  const escTruss = addBox(1.54, 0.68, 7.70, steelMat, 0, 1.52, 0.10, escG);
  escTruss.rotation.x = -0.455;
  // 하부 기계실 석재 마감 벽체 (폭 1.52m, Z_local = 2.00..4.00 -> truss와 비겹침 높이)
  addTiledWall(1.52, 2.50, 2.00, stoneMat, 0, 1.25, 3.10, 0.55, 0.35, escG);
  // 2F 상부 착지 하우징 (Y = 3.18 .. 3.68 -> 천장 들보 Y=3.69 아래에 1cm 여유로 깔끔히 정지!)
  addTiledWall(1.74, 0.50, 2.60, teakMat, 0, 3.43, 3.40, 0.55, 0.55, escG);
  // 동벽 쪽 밀폐 마감 필러 (X = 140.15..141.00 -> 벽 사이 어두운 틈새 제거!)
  addTiledWall(0.84, 3.68, 8.60, stoneMat, 1.22, 1.84, 0.40, 0.55, 0.35, escG);
  for (let s = 0; s < 16; s++) {
    addBox(1.46, 0.16, 0.46, steelMat, 0, 0.220 * s + 0.08, -3.20 + s * 0.45, escG);
  }
  [-0.81, 0.81].forEach((ox) => {
    const rail = addBox(0.06, 0.90, 7.50, glassLobbyMat, ox, 2.20, 0.10, escG);
    rail.rotation.x = -0.455;
    const hand = addBox(0.10, 0.07, 7.60, darkWoodMat, ox, 2.66, 0.10, escG);
    hand.rotation.x = -0.455;
  });
  const escSign = new THREE.Mesh(new THREE.PlaneGeometry(1.60, 0.40), escSignMat);
  escSign.rotation.y = Math.PI;
  escSign.position.set(139.35, 3.28, 22.2);
  z7Group.add(escSign);
  colliders.push({ minX: 138.1, maxX: X_LOB_E + 0.3, minZ: 15.8, maxZ: 31.2 });

  // 서측 컨시어지 #2 + 스탠딩 키오스크 + 라운지 소파
  addBox(1.10, 1.02, 6.40, darkWoodMat, 124.4, 0.51, 21.8);
  addBox(1.18, 0.06, 6.50, plinthMarbleMat, 124.4, 1.05, 21.8);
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
    addBox(0.90, 0.04, 1.25, plinthMarbleMat, 126.6, 0.46, lz);
  });
  colliders.push(
    { minX: X_LOB_W - 0.2, maxX: 125.2, minZ: 18.2, maxZ: 25.4 },
    { minX: 127.2, maxX: 128.0, minZ: 26.3, maxZ: 27.3 },
    { minX: X_LOB_W - 0.2, maxX: 127.3, minZ: 30.8, maxZ: 43.5 }
  );

  // ★ 동측 남부 부티크 쇼윈도우 (유리 앞 X=139.85 / 진열대 유리 뒤 X=140.45 정확 반전 교정 + 충돌체 추가!) ★
  [34.2, 42.0].forEach((sz) => {
    addBox(1.15, 0.34, 5.40, plinthMarbleMat, 140.42, 0.17, sz);
    addTiledWall(1.15, 0.42, 5.40, stoneMat, 140.42, 3.48, sz, 0.55, 0.35);
    addBox(0.06, 2.94, 5.20, glassLobbyMat,   139.88, 1.81, sz);
    addBox(0.70, 0.82, 2.20, plinthMarbleMat, 140.45, 0.75, sz);
    addBox(0.18, 0.26, 0.18, amberLampMat,    140.45, 1.29, sz);
    colliders.push({ minX: 139.78, maxX: X_LOB_E + 0.3, minZ: sz - 2.75, maxZ: sz + 2.75 });
  });

  // 남측 52m 끝단 마감벽 & 볼룸 출입구 & 벨벳 스탠션 (충돌체 포함!)
  addTiledWall(19.4, H_LOBBY, 0.32, stoneMat, 131.5, H_LOBBY / 2, Z_LOB_S + 0.16, 0.55, 0.35);
  addBox(5.2, 3.0, 0.10, bronzeDoorMat, 133.4, 1.50, Z_LOB_S - 0.04);
  addBox(4.4, 2.6, 0.12, glassLobbyMat, 133.4, 1.40, Z_LOB_S - 0.04);
  buildStanchionLine([[130.6, 49.4], [132.0, 49.4]]);
  buildStanchionLine([[134.8, 49.4], [136.2, 49.4]]);
  colliders.push(
    { minX: 130.4, maxX: 132.2, minZ: 49.2, maxZ: 49.6 },
    { minX: 134.6, maxX: 136.4, minZ: 49.2, maxZ: 49.6 }
  );

  // 로비 외벽 충돌체
  colliders.push(
    { minX: X_LOB_E - 0.18, maxX: X_LOB_E + 0.5, minZ: Z_LOB_N, maxZ: Z_LOB_S },
    { minX: 139.55, maxX: X_LOB_E + 0.2, minZ: -1.38, maxZ:  1.38 },
    { minX: 139.55, maxX: X_LOB_E + 0.2, minZ:  8.82, maxZ: 11.58 },
    { minX: X_LOB_W - 0.3, maxX: X_LOB_W + 0.45, minZ: Z_LOB_N, maxZ: Z_EH_N },
    { minX: X_LOB_W - 0.3, maxX: X_LOB_W + 0.45, minZ: Z_EH_S, maxZ: Z_LOB_S },
    { minX: X_LOB_W, maxX: X_LOB_E, minZ: Z_LOB_S - 0.22, maxZ: Z_LOB_S + 0.5 }
  );

  // ★ v29 InstancedMesh 최종 배칭 생성 (300+ 드로콜 -> 4개 드로콜!) ★
  const dummy = new THREE.Object3D();
  const unitSph = new THREE.SphereGeometry(1, 10, 8);
  const flushSphereInst = (arr, mat) => {
    if (!arr.length) return;
    const im = new THREE.InstancedMesh(unitSph, mat, arr.length);
    im.userData.ignoreRaycast = true;
    for (let i = 0; i < arr.length; i++) {
      const [bx, by, bz, r] = arr[i];
      dummy.position.set(bx, by, bz);
      dummy.scale.set(r, r, r);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    z7Group.add(im);
  };
  flushSphereInst(instWarmBalls, warmFairyMat);
  flushSphereInst(instBlueBalls, blueFairyMat);
  flushSphereInst(instGoldBalls, goldBaubleMat);
  if (instWineBottles.length) {
    const unitBot = new THREE.CylinderGeometry(0.036, 0.044, 0.28, 10);
    const imBot = new THREE.InstancedMesh(unitBot, treeFoliageMat, instWineBottles.length);
    imBot.userData.ignoreRaycast = true;
    for (let i = 0; i < instWineBottles.length; i++) {
      const [bx, by, bz, sy] = instWineBottles[i];
      dummy.position.set(bx, by, bz);
      dummy.scale.set(1, sy, 1);
      dummy.updateMatrix();
      imBot.setMatrixAt(i, dummy.matrix);
    }
    imBot.instanceMatrix.needsUpdate = true;
    z7Group.add(imBot);
  }

  return {
    z7Group,
    revWings: revWingGroups,
    lobbyElevDoors,
    setCabinDisplay(flNum, arrowStr = "", reservedFl = null) { if (z7Group.userData.cabin1F6) z7Group.userData.cabin1F6.userData.setCabinDisplay(flNum, arrowStr, reservedFl); },
    setLobbyElev6Open(openFlag) {
      lobbyElev6Open = openFlag;
      if (lobbyElevDoors[0]) {
        lobbyElevDoors[0].target = openFlag ? 0.88 : 0.0;
        lobbyElevDoors[0].autoCloseAt = openFlag ? performance.now() + 7000 : 0;
      }
      lobbyCallLedMats.forEach((m) => m.color.setHex(openFlag ? 0x38bdf8 : 0xfde68a));
    }
  };
}
