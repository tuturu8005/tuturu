import { getSeaEnvironment } from "./environment.js";

export let canvas, ctx;
export const WORLD = { width: 1500, height: 820 };
const GRID = 14; // 14x14 아이소메트릭 미니어처 섬 그리드
const TW = 54, TH = 27; // 타일 가로·세로 반지름 비율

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

// 2D 월드 좌표(1500x820) <-> 아이소메트릭 그리드(0~13) 변환
export function worldToGrid(x, y) {
  return { gx: (x / WORLD.width) * (GRID - 1), gy: (y / WORLD.height) * (GRID - 1) };
}

export function isoProject(gx, gy, elev, cx, cy) {
  return {
    sx: cx + (gx - gy) * (TW * 0.5),
    sy: cy + (gx + gy) * (TH * 0.5) - elev
  };
}

export function getTileType(gx, gy) {
  const ix = Math.round(gx), iy = Math.round(gy);
  if (ix >= 1 && ix <= 3 && iy >= 1 && iy <= 6) return "pier";   // 좌측 나무 부둣가
  if (ix >= 9 && ix <= 12 && iy >= 2 && iy <= 6) return "rock";  // 우측 바위치기 갯바위
  if (iy >= 7 && iy <= 10) return "sand";                        // 중앙 황금 모래해변
  if (iy >= 11) return "grass";                                  // 뒤쪽 풀밭 언덕
  return "water";
}

export function getZoneAt(x, y) {
  const { gx, gy } = worldToGrid(x, y);
  const t = getTileType(gx, gy);
  if (t === "pier") return { name: "부둣가 선착장", canFish: gy <= 4.2 };
  if (t === "rock") return { name: "바위치기 갯바위", canFish: gy <= 4.5 };
  return { name: "서해 모래해변", canFish: gy <= 7.8 };
}

export function isWalkable(x, y) {
  if (x < 60 || x > WORLD.width - 60 || y < 80 || y > WORLD.height - 60) return false;
  const { gx, gy } = worldToGrid(x, y);
  return getTileType(gx, gy) !== "water";
}

export function drawIsoCube(c, sx, sy, h, topCol, leftCol, rightCol) {
  const hw = TW * 0.5, hh = TH * 0.5;
  // 윗면
  c.fillStyle = topCol;
  c.beginPath(); c.moveTo(sx, sy - h); c.lineTo(sx + hw, sy + hh - h); c.lineTo(sx, sy + TH - h); c.lineTo(sx - hw, sy + hh - h); c.closePath(); c.fill();
  c.strokeStyle = "rgba(255,255,255,0.12)"; c.lineWidth = 0.8; c.stroke();
  // 왼쪽 단면
  c.fillStyle = leftCol;
  c.beginPath(); c.moveTo(sx - hw, sy + hh - h); c.lineTo(sx, sy + TH - h); c.lineTo(sx, sy + TH); c.lineTo(sx - hw, sy + hh); c.closePath(); c.fill();
  // 오른쪽 단면
  c.fillStyle = rightCol;
  c.beginPath(); c.moveTo(sx, sy + TH - h); c.lineTo(sx + hw, sy + hh - h); c.lineTo(sx + hw, sy + hh); c.lineTo(sx, sy + TH); c.closePath(); c.fill();
}

export function renderDioramaBase(c, vw, vh, t, camOffset) {
  const env = getSeaEnvironment();
  // 배경 스튜디오 그라데이션
  const bg = c.createRadialGradient(vw * 0.5, vh * 0.45, 40, vw * 0.5, vh * 0.5, vw * 0.8);
  if (env.isNight) { bg.addColorStop(0, "#1e293b"); bg.addColorStop(1, "#020617"); }
  else if (env.timeLabel === "서해 노을") { bg.addColorStop(0, "#fdba74"); bg.addColorStop(1, "#4c1d95"); }
  else { bg.addColorStop(0, "#e0f2fe"); bg.addColorStop(1, "#38bdf8"); }
  c.fillStyle = bg; c.fillRect(0, 0, vw, vh);

  const cx = vw * 0.5 - camOffset.x;
  const cy = vh * 0.28 - camOffset.y;

  // 디오라마 하단 암반 받침대 그림자
  const basePt = isoProject(GRID * 0.5, GRID * 0.5, -45, cx, cy);
  c.fillStyle = "rgba(15, 23, 42, 0.28)";
  c.beginPath(); c.ellipse(basePt.sx, basePt.sy + 35, 290, 125, 0, 0, Math.PI * 2); c.fill();

  // 뒤에서 앞으로(gx + gy 오름차순) 아이소메트릭 블록 타일 렌더링
  for (let sum = 0; sum <= (GRID - 1) * 2; sum++) {
    for (let gx = 0; gx < GRID; gx++) {
      const gy = sum - gx;
      if (gy < 0 || gy >= GRID) continue;
      const type = getTileType(gx, gy);
      const { sx, sy } = isoProject(gx, gy, 0, cx, cy);

      if (type === "water") {
        const wave = Math.sin(t * 2.5 + gx * 0.7 + gy * 0.5) * 3 + env.tideLevel * 5;
        drawIsoCube(c, sx, sy + 6, 22 + wave, "rgba(14,165,233,0.85)", "rgba(3,105,161,0.9)", "rgba(7,89,133,0.95)");
      } else if (type === "pier") {
        drawIsoCube(c, sx, sy + 6, 30, "#b45309", "#78350f", "#451a03");
      } else if (type === "rock") {
        const rh = 32 + ((gx * 7 + gy * 3) % 14);
        drawIsoCube(c, sx, sy + 6, rh, "#64748b", "#475569", "#334155");
      } else if (type === "sand") {
        drawIsoCube(c, sx, sy + 6, 27, "#fde68a", "#f59e0b", "#d97706");
      } else {
        drawIsoCube(c, sx, sy + 6, 35, "#4ade80", "#16a34a", "#15803d");
      }
    }
  }
  return { cx, cy };
}
