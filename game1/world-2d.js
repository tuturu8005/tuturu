import { getSeaEnvironment } from "./environment.js";

export let canvas, ctx;
export const WORLD = { width: 1500, height: 820 };
let paperTex = null;

export function initWorld2D(canvasEl) {
  canvas = canvasEl;
  ctx = canvas.getContext("2d");
  buildWatercolorPaper();
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);
}

// 종이 수채화 결 & 회화 브러시 노이즈 오프스크린 생성
function buildWatercolorPaper() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const g = c.getContext("2d");
  for (let i = 0; i < 900; i++) {
    g.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.035)" : "rgba(30,41,59,0.03)";
    g.beginPath();
    g.arc(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 18, 0, Math.PI * 2);
    g.fill();
  }
  paperTex = ctx.createPattern(c, "repeat");
}

export function getZoneAt(x, y) {
  if (x <= 390 && y <= 460) return { name: "부둣가 선착장", canFish: y <= 390 };
  if (x >= 960 && y <= 460) return { name: "바위치기 갯바위", canFish: y <= 425 };
  return { name: "서해 모래해변", canFish: y <= 435 };
}

export function isWalkable(x, y) {
  if (x < 45 || x > WORLD.width - 45 || y > WORLD.height - 40) return false;
  if (x >= 115 && x <= 345 && y >= 175 && y <= 470) return true;
  if (x >= 980 && x <= 1380 && y >= 220 && y <= 455) return true;
  return y >= 415;
}

export function renderWatercolorWorld(c, t, camX, camY) {
  const env = getSeaEnvironment();
  const waterY = 425 - env.tideLevel * 70;

  // 1. 감성 수채화 하늘 & 원경 구름 (패럴랙스 0.25x)
  const sky = c.createLinearGradient(0, 0, 0, waterY);
  if (env.isNight) { sky.addColorStop(0, "#0f172a"); sky.addColorStop(1, "#1e3a8a"); }
  else if (env.timeLabel === "서해 노을") { sky.addColorStop(0, "#4c1d95"); sky.addColorStop(0.5, "#f97316"); sky.addColorStop(1, "#fde047"); }
  else { sky.addColorStop(0, "#38bdf8"); sky.addColorStop(0.6, "#bae6fd"); sky.addColorStop(1, "#fef9c3"); }
  c.fillStyle = sky; c.fillRect(0, 0, WORLD.width, waterY);

  // 몽글몽글 지브리풍 뭉게구름
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 290 + t * 8 - camX * 0.7) % 1700) - 100;
    const cy = 75 + (i % 3) * 32;
    c.fillStyle = env.isNight ? "rgba(148,163,184,0.12)" : "rgba(255,255,255,0.68)";
    [0, 26, -24, 14].forEach((dx, idx) => {
      c.beginPath(); c.arc(cx + dx, cy + (idx % 2) * 6, 26 - idx * 3, 0, Math.PI * 2); c.fill();
    });
  }

  // 2. 수채화 에메랄드 바다 & 수평선 윤슬
  const sea = c.createLinearGradient(0, waterY * 0.45, 0, waterY + 25);
  sea.addColorStop(0, env.isNight ? "#082f49" : "#0284c7");
  sea.addColorStop(0.7, env.isNight ? "#0c4a6e" : "#2dd4bf");
  sea.addColorStop(1, "#99f6e4");
  c.fillStyle = sea; c.fillRect(0, waterY * 0.48, WORLD.width, waterY * 0.55 + 25);

  // 부드러운 물결 브러시 스트로크
  for (let i = 0; i < 24; i++) {
    const wy = waterY * 0.52 + i * 9;
    if (wy > waterY - 8) break;
    const wx = ((i * 193 + Math.sin(t + i) * 28) % 1450);
    c.fillStyle = "rgba(255,255,255,0.22)";
    c.beginPath(); c.ellipse(wx, wy, 36 + (i % 3) * 14, 2.5, 0, 0, Math.PI * 2); c.fill();
  }

  // 3. 파스텔 모래사장 & 해안 꽃밭 언덕
  const sand = c.createLinearGradient(0, waterY, 0, 610);
  sand.addColorStop(0, "#e2c792"); sand.addColorStop(0.25, "#fef3c7"); sand.addColorStop(1, "#fde68a");
  c.fillStyle = sand; c.fillRect(0, waterY, WORLD.width, 610 - waterY);

  // 해안선 레이스 파도 거품
  c.strokeStyle = "rgba(255,255,255,0.85)"; c.lineWidth = 5;
  c.beginPath();
  for (let x = 0; x <= WORLD.width; x += 25) {
    const y = waterY + Math.sin(t * 2.2) * 6 + Math.sin(x * 0.02 + t * 2) * 4;
    x === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
  }
  c.stroke();

  // 풀밭 & 야생화 점묘
  c.fillStyle = "#86efac"; c.fillRect(0, 580, WORLD.width, 250);
  for (let i = 0; i < 65; i++) {
    c.fillStyle = i % 3 === 0 ? "#fef08a" : (i % 2 === 0 ? "#ffffff" : "#fbcfe8");
    c.beginPath(); c.arc((i * 97) % 1480, 595 + (i * 43) % 200, 3, 0, Math.PI * 2); c.fill();
  }

  // 4. 부둣가 나무 데크 & 수채화 갯바위
  c.fillStyle = "#a16207"; c.beginPath(); c.roundRect(110, 170, 240, 300, 8); c.fill();
  for (let i = 0; i < 16; i++) {
    c.fillStyle = i % 2 === 0 ? "rgba(254,243,199,0.18)" : "rgba(69,26,3,0.18)";
    c.fillRect(114, 175 + i * 18.5, 232, 16);
  }
  [{ x: 1080, y: 310, r: 75 }, { x: 1220, y: 275, r: 92 }, { x: 1330, y: 345, r: 72 }].forEach((rk) => {
    const rg = c.createRadialGradient(rk.x - 15, rk.y - 25, 10, rk.x, rk.y, rk.r);
    rg.addColorStop(0, "#94a3b8"); rg.addColorStop(0.7, "#475569"); rg.addColorStop(1, "#1e293b");
    c.fillStyle = rg; c.beginPath(); c.ellipse(rk.x, rk.y, rk.r, rk.r * 0.62, 0.1, 0, Math.PI * 2); c.fill();
  });

  // 5. 등대 & 몽글 수채화 나무
  drawSoftLighthouse(c, 155, 195);
  [140, 460, 820, 1180].forEach((tx) => drawSoftTree(c, tx, 615));

  // 6. 빛내림(God Rays) & 떠다니는 감성 꽃가루 파티클 + 수채화 종이 텍스처 오버레이
  if (!env.isNight) {
    const ray = c.createLinearGradient(200, 0, 750, 550);
    ray.addColorStop(0, "rgba(254,249,195,0.22)"); ray.addColorStop(1, "rgba(254,249,195,0)");
    c.fillStyle = ray;
    c.beginPath(); c.moveTo(150, 0); c.lineTo(520, 0); c.lineTo(950, 620); c.lineTo(420, 620); c.fill();
  }
  for (let i = 0; i < 28; i++) {
    const px = (i * 137 + t * 18 + Math.sin(t + i) * 20) % WORLD.width;
    const py = (i * 89 + Math.cos(t * 0.8 + i) * 25) % 680;
    c.fillStyle = "rgba(255,255,255,0.65)";
    c.beginPath(); c.arc(px, py, 2.2, 0, Math.PI * 2); c.fill();
  }
  if (paperTex) { c.fillStyle = paperTex; c.fillRect(camX, camY, canvas.clientWidth, canvas.clientHeight); }
}

function drawSoftLighthouse(c, x, y) {
  ["#f87171", "#fff", "#f87171", "#fff"].forEach((col, i) => {
    c.fillStyle = col; c.beginPath(); c.roundRect(x - 15 + i, y - 24 * (i + 1), 30 - i * 2, 24, 4); c.fill();
  });
  c.fillStyle = "#fef08a"; c.beginPath(); c.arc(x, y - 104, 10, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#ef4444"; c.beginPath(); c.moveTo(x - 14, y - 108); c.lineTo(x + 14, y - 108); c.lineTo(x, y - 125); c.fill();
}

function drawSoftTree(c, x, y) {
  c.fillStyle = "#92400e"; c.beginPath(); c.roundRect(x - 6, y - 34, 12, 34, 4); c.fill();
  [{ dx: -16, dy: -42, r: 22, col: "#4ade80" }, { dx: 16, dy: -42, r: 22, col: "#22c55e" }, { dx: 0, dy: -56, r: 26, col: "#86efac" }]
    .forEach((p) => { c.fillStyle = p.col; c.beginPath(); c.arc(x + p.dx, y + p.dy, p.r, 0, Math.PI * 2); c.fill(); });
}
