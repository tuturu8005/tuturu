import { getSeaEnvironment } from "./environment.js";

export let canvas, ctx;
export const WORLD = { width: 1500, height: 820 };

// 울퉁불퉁한 다층 갯바위 데이터 (x, y, 반경, 높이층, 다각형 꼭짓점 오프셋)
const ROCK_FORMATIONS = [
  { x: 1080, y: 290, r: 78, h: 36, seed: 1.1 },
  { x: 1210, y: 245, r: 95, h: 48, seed: 2.4 },
  { x: 1340, y: 310, r: 82, h: 38, seed: 3.7 },
  { x: 1140, y: 395, r: 68, h: 28, seed: 4.2 },
  { x: 1290, y: 410, r: 74, h: 32, seed: 5.5 },
  { x: 1010, y: 360, r: 52, h: 22, seed: 6.1 }
];

const TREES = [
  { x: 130, y: 610 }, { x: 420, y: 635 }, { x: 760, y: 615 }, { x: 1120, y: 640 }, { x: 1390, y: 620 }
];

export function initWorld2D(canvasEl) {
  canvas = canvasEl;
  ctx = canvas.getContext("2d");
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);
}

export function getZoneAt(x, y) {
  if (x <= 390 && y <= 460) return { name: "부둣가 선착장", canFish: y <= 390 };
  if (x >= 960 && y <= 450) return { name: "바위치기 갯바위", canFish: y <= 410 };
  return { name: "서해 모래해변", canFish: y <= 435 };
}

export function isWalkable(x, y) {
  if (x < 45 || x > WORLD.width - 45 || y > WORLD.height - 40) return false;
  // 부둣가 나무 데크 위 (x: 110~350, y: 170~470)
  if (x >= 115 && x <= 345 && y >= 175 && y <= 470) return true;
  // 울퉁불퉁 갯바위 지대 위 (x: 980~1380, y: 220~450)
  if (x >= 985 && x <= 1370 && y >= 225 && y <= 450) return true;
  // 모래사장 및 풀밭 (y >= 415)
  return y >= 415;
}

// Y-Sorting(깊이 정렬)을 위한 월드 오브젝트 목록 반환
export function getWorldDrawables(waterLineY) {
  const list = [];
  // 등대
  list.push({ sortY: 205, draw: (c) => drawLighthouse(c, 155, 195) });
  // 울퉁불퉁 갯바위 군락
  ROCK_FORMATIONS.forEach((rk) => {
    list.push({ sortY: rk.y + rk.r * 0.45, draw: (c) => drawJaggedRock(c, rk, waterLineY) });
  });
  // 해안 언덕 나무
  TREES.forEach((tr) => {
    list.push({ sortY: tr.y, draw: (c) => drawStylizedTree(c, tr.x, tr.y) });
  });
  return list;
}

export function renderTerrainBase(c, timeSec, env) {
  // 밀물/썰물에 따른 해안선 Y 위치 (360 ~ 435)
  const waterLineY = 435 - env.tideLevel * 75;

  // 1. 깊은 서해 바다 그라데이션
  const seaGrad = c.createLinearGradient(0, 0, 0, waterLineY + 30);
  if (env.isNight) {
    seaGrad.addColorStop(0, "#071326");
    seaGrad.addColorStop(1, "#0f294a");
  } else if (env.timeLabel === "서해 노을") {
    seaGrad.addColorStop(0, "#7c2d12");
    seaGrad.addColorStop(0.55, "#c2410c");
    seaGrad.addColorStop(1, "#0369a1");
  } else {
    seaGrad.addColorStop(0, "#0284c7");
    seaGrad.addColorStop(0.65, "#0ea5e9");
    seaGrad.addColorStop(1, "#38bdf8");
  }
  c.fillStyle = seaGrad;
  c.fillRect(0, 0, WORLD.width, waterLineY + 25);

  // 잔잔한 수면 윤슬 & 물결 라인
  c.strokeStyle = env.timeLabel === "서해 노을" ? "rgba(254, 240, 138, 0.28)" : "rgba(255, 255, 255, 0.22)";
  c.lineWidth = 2;
  for (let row = 0; row < 9; row++) {
    const wy = 45 + row * 40;
    if (wy > waterLineY - 12) break;
    for (let col = 0; col < 11; col++) {
      const wx = 40 + col * 135 + Math.sin(timeSec * 1.2 + row + col) * 14;
      c.beginPath();
      c.moveTo(wx, wy);
      c.quadraticCurveTo(wx + 22, wy - 4, wx + 44, wy);
      c.stroke();
    }
  }

  // 2. 촉촉한 젖은 모래 & 마른 황금 모래사장
  c.fillStyle = "#d6b87c"; // 물 빠진 촉촉한 모래
  c.fillRect(0, waterLineY - 4, WORLD.width, 65);

  const sandGrad = c.createLinearGradient(0, waterLineY + 25, 0, 620);
  sandGrad.addColorStop(0, "#f3dfa2");
  sandGrad.addColorStop(1, "#e7cb83");
  c.fillStyle = sandGrad;
  c.fillRect(0, waterLineY + 25, WORLD.width, 620 - waterLineY);

  // 해안선 하얀 파도 포말(물보라) 애니메이션
  const waveOffset = Math.sin(timeSec * 2.1) * 6;
  c.strokeStyle = "rgba(255, 255, 255, 0.78)";
  c.lineWidth = 4;
  c.beginPath();
  for (let x = 0; x <= WORLD.width; x += 30) {
    const y = waterLineY + waveOffset + Math.sin(x * 0.025 + timeSec * 2.5) * 4;
    if (x === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();

  // 3. 뒤쪽 아기자기한 해안 풀밭 언덕
  c.fillStyle = "#4ade80";
  c.beginPath();
  c.moveTo(0, 585);
  for (let x = 0; x <= WORLD.width; x += 60) {
    c.lineTo(x, 580 + Math.sin(x * 0.01) * 10);
  }
  c.lineTo(WORLD.width, WORLD.height);
  c.lineTo(0, WORLD.height);
  c.closePath();
  c.fill();

  // 풀밭 2.5D 절벽 단면 음영
  c.fillStyle = "#16a34a";
  c.fillRect(0, 585, WORLD.width, 10);

  // 4. 부둣가 나무 선착장 (나무판자 결 + 말뚝 + 수면 그림자)
  drawWoodenPier(c, waterLineY);

  return waterLineY;
}

function drawWoodenPier(c, waterLineY) {
  const px = 110, py = 165, pw = 240, ph = 310;
  // 수면 아래 부둣가 그림자 & 나무 기둥
  c.fillStyle = "rgba(15, 23, 42, 0.35)";
  c.fillRect(px + 10, py + 14, pw, ph);

  const posts = [[px + 14, py + 20], [px + pw - 14, py + 20], [px + 14, py + 150], [px + pw - 14, py + 150]];
  posts.forEach(([x, y]) => {
    c.fillStyle = "#451a03";
    c.fillRect(x - 7, y, 14, 34);
  });

  // 가로 나무판자 한 장씩 결 표현
  const plankCount = 19;
  const plankH = ph / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const y = py + i * plankH;
    c.fillStyle = i % 2 === 0 ? "#92400e" : "#78350f";
    c.fillRect(px, y, pw, plankH - 1.5);
    c.fillStyle = "rgba(254, 243, 199, 0.12)";
    c.fillRect(px + 4, y + 2, pw - 8, 2);
  }

  // 양옆 난간 말뚝
  for (let i = 0; i <= 4; i++) {
    const y = py + i * 72;
    [px + 8, px + pw - 8].forEach((mx) => {
      c.fillStyle = "#451a03";
      c.beginPath();
      c.arc(mx, y, 8, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#b45309";
      c.beginPath();
      c.arc(mx, y - 2, 5, 0, Math.PI * 2);
      c.fill();
    });
  }
}

// 울퉁불퉁한 다층 갯바위(암반 측면 + 거친 능선 + 이끼 + 파도 포말) 그리기
function drawJaggedRock(c, rk, waterLineY) {
  const pts = 11;
  const poly = [];
  for (let i = 0; i < pts; i++) {
    const ang = (i / pts) * Math.PI * 2;
    const jag = 0.72 + Math.sin(i * 2.7 + rk.seed) * 0.24 + Math.cos(i * 4.1 + rk.seed) * 0.14;
    poly.push({
      x: rk.x + Math.cos(ang) * rk.r * jag,
      y: rk.y + Math.sin(ang) * rk.r * 0.65 * jag
    });
  }

  // 1. 바위 주변 하얀 파도 포말(물보라) 테두리
  if (rk.y - rk.r * 0.5 < waterLineY + 25) {
    c.strokeStyle = "rgba(255, 255, 255, 0.65)";
    c.lineWidth = 6;
    c.beginPath();
    poly.forEach((p, idx) => (idx === 0 ? c.moveTo(p.x, p.y + 8) : c.lineTo(p.x, p.y + 8)));
    c.closePath();
    c.stroke();
  }

  // 2. 2.5D 갯바위 절벽 옆면 (어두운 현무암 질감)
  c.fillStyle = "#1e293b";
  c.beginPath();
  poly.forEach((p, idx) => (idx === 0 ? c.moveTo(p.x, p.y + 10) : c.lineTo(p.x, p.y + 10)));
  c.closePath();
  c.fill();

  // 3. 중간 암반 층
  c.fillStyle = "#334155";
  c.beginPath();
  poly.forEach((p, idx) => (idx === 0 ? c.moveTo(p.x, p.y - rk.h * 0.45) : c.lineTo(p.x, p.y - rk.h * 0.45)));
  c.closePath();
  c.fill();

  // 4. 윗면 울퉁불퉁한 능선 (밝은 회색 암석 + 바위 결 크랙)
  c.fillStyle = "#475569";
  c.beginPath();
  poly.forEach((p, idx) => {
    const ix = rk.x + (p.x - rk.x) * 0.72;
    const iy = (rk.y - rk.h * 0.75) + (p.y - rk.y) * 0.72;
    idx === 0 ? c.moveTo(ix, iy) : c.lineTo(ix, iy);
  });
  c.closePath();
  c.fill();

  // 바위 위 초록 해초/이끼 디테일
  c.fillStyle = "rgba(34, 197, 94, 0.35)";
  c.beginPath();
  c.ellipse(rk.x - rk.r * 0.18, rk.y - rk.h * 0.65, rk.r * 0.25, rk.r * 0.12, 0.3, 0, Math.PI * 2);
  c.fill();
}

function drawLighthouse(c, x, y) {
  // 등대 그림자
  c.fillStyle = "rgba(15, 23, 42, 0.35)";
  c.beginPath();
  c.ellipse(x + 18, y + 6, 32, 14, 0.2, 0, Math.PI * 2);
  c.fill();

  // 빨간/하얀 줄무늬 몸통
  const bands = ["#ef4444", "#f8fafc", "#ef4444", "#f8fafc"];
  bands.forEach((col, i) => {
    c.fillStyle = col;
    const wTop = 26 - i * 2.5;
    const wBot = 30 - i * 2.5;
    const by = y - i * 24;
    c.beginPath();
    c.moveTo(x - wBot / 2, by);
    c.lineTo(x + wBot / 2, by);
    c.lineTo(x + wTop / 2, by - 24);
    c.lineTo(x - wTop / 2, by - 24);
    c.closePath();
    c.fill();
  });

  // 등대 불빛 유리창 & 빨간 지붕
  c.fillStyle = "#fef08a";
  c.fillRect(x - 9, y - 110, 18, 14);
  c.fillStyle = "#dc2626";
  c.beginPath();
  c.moveTo(x - 13, y - 110);
  c.lineTo(x + 13, y - 110);
  c.lineTo(x, y - 126);
  c.closePath();
  c.fill();
}

function drawStylizedTree(c, x, y) {
  c.fillStyle = "rgba(15, 23, 42, 0.22)";
  c.beginPath();
  c.ellipse(x + 8, y + 4, 28, 12, 0, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = "#78350f";
  c.fillRect(x - 7, y - 34, 14, 34);

  // 동물의 숲풍 3단 몽글몽글 수관
  const puffs = [
    { dx: -18, dy: -44, r: 22, col: "#15803d" },
    { dx: 18, dy: -44, r: 22, col: "#15803d" },
    { dx: 0, dy: -62, r: 26, col: "#22c55e" },
    { dx: -6, dy: -68, r: 14, col: "#4ade80" }
  ];
  puffs.forEach((p) => {
    c.fillStyle = p.col;
    c.beginPath();
    c.arc(x + p.dx, y + p.dy, p.r, 0, Math.PI * 2);
    c.fill();
  });
}
