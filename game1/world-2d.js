import { getSeaEnvironment } from "./environment.js";

export let canvas, ctx;
export const WORLD = { width: 1500, height: 820 };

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

// 1인칭 시선 X좌표(0~1500)에 따라 바라보는 해역 판정 (어디서든 캐스팅 가능)
export function getZoneAt(x) {
  if (x <= 480) return { name: "부둣가 선착장", canFish: true };
  if (x >= 1020) return { name: "바위치기 갯바위", canFish: true };
  return { name: "서해 모래해변", canFish: true };
}

export function isWalkable(x, y) {
  return x >= 60 && x <= WORLD.width - 60 && y >= 100 && y <= WORLD.height - 60;
}

export function renderFirstPersonSea(c, vw, vh, t, lookX) {
  const env = getSeaEnvironment();
  const horizonY = vh * (0.40 - env.tideLevel * 0.04);
  const pan = (lookX - 750) * 0.38; // 좌우 시선 이동 패럴랙스

  // 1. 하늘 그라데이션 & 태양/달
  const sky = c.createLinearGradient(0, 0, 0, horizonY);
  if (env.isNight) { sky.addColorStop(0, "#020617"); sky.addColorStop(1, "#0f172a"); }
  else if (env.timeLabel === "서해 노을") { sky.addColorStop(0, "#3b0764"); sky.addColorStop(0.55, "#ea580c"); sky.addColorStop(1, "#fde047"); }
  else { sky.addColorStop(0, "#0284c7"); sky.addColorStop(0.65, "#7dd3fc"); sky.addColorStop(1, "#e0f2fe"); }
  c.fillStyle = sky; c.fillRect(0, 0, vw, horizonY + 4);

  const sunX = vw * 0.52 - pan * 0.25, sunY = horizonY * (env.timeLabel === "서해 노을" ? 0.88 : 0.35);
  c.fillStyle = env.isNight ? "rgba(248,250,252,0.85)" : "rgba(254,240,138,0.9)";
  c.beginPath(); c.arc(sunX, sunY, env.isNight ? 18 : 26, 0, Math.PI * 2); c.fill();

  // 2. 원경 붉은 등대 방파제(좌측) & 갯바위 섬(우측)
  const pierX = vw * 0.16 - pan;
  c.fillStyle = "#1e293b"; c.fillRect(pierX - 55, horizonY - 6, 110, 10);
  c.fillStyle = "#dc2626"; c.fillRect(pierX - 10, horizonY - 46, 20, 40);
  c.fillStyle = "#f8fafc"; c.fillRect(pierX - 8, horizonY - 34, 16, 12);
  c.fillStyle = "#fef08a"; c.beginPath(); c.arc(pierX, horizonY - 50, 5, 0, Math.PI * 2); c.fill();

  const rockX = vw * 0.88 - pan;
  c.fillStyle = "#1e293b";
  c.beginPath();
  c.moveTo(rockX - 95, horizonY + 4); c.lineTo(rockX - 45, horizonY - 28);
  c.lineTo(rockX + 15, horizonY - 36); c.lineTo(rockX + 85, horizonY + 4);
  c.fill();

  // 3. 원근감 있는 서해 바다 & 수면 윤슬 길
  const sea = c.createLinearGradient(0, horizonY, 0, vh);
  if (env.isNight) { sea.addColorStop(0, "#082f49"); sea.addColorStop(1, "#020617"); }
  else if (env.timeLabel === "서해 노을") { sea.addColorStop(0, "#9a3412"); sea.addColorStop(0.4, "#0369a1"); sea.addColorStop(1, "#082f49"); }
  else { sea.addColorStop(0, "#0284c7"); sea.addColorStop(0.5, "#0ea5e9"); sea.addColorStop(1, "#0369a1"); }
  c.fillStyle = sea; c.fillRect(0, horizonY, vw, vh - horizonY);

  // 원근 파도 라인 (수평선에서 가까워질수록 간격이 넓어짐)
  for (let i = 1; i <= 18; i++) {
    const prog = Math.pow(i / 18, 1.75);
    const wy = horizonY + prog * (vh * 0.48);
    const waveShift = Math.sin(t * 1.8 + i * 0.7) * (4 + prog * 14);
    c.strokeStyle = `rgba(255, 255, 255, ${0.08 + prog * 0.16})`;
    c.lineWidth = 1 + prog * 2;
    c.beginPath();
    for (let x = 0; x <= vw; x += 40) {
      const y = wy + Math.sin(x * 0.015 + t * 2 + i) * (1.5 + prog * 3) + waveShift * 0.2;
      x === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
    }
    c.stroke();

    // 태양 아래 수면 반사 윤슬
    const glW = 14 + prog * 65;
    c.fillStyle = env.isNight ? "rgba(186,230,253,0.18)" : "rgba(254,249,195,0.28)";
    c.fillRect(sunX - glW / 2 + Math.sin(t * 3 + i) * 8, wy - 1, glW, 2 + prog * 2);
  }

  // 4. 화면 하단 1인칭 부둣가 나무 데크 난간
  const deckY = vh * 0.86;
  c.fillStyle = "#451a03"; c.fillRect(0, deckY, vw, vh - deckY);
  c.fillStyle = "#78350f"; c.fillRect(0, deckY - 12, vw, 14);
  for (let x = -((pan * 1.6) % 60); x < vw; x += 60) {
    c.fillStyle = "#5c2d16"; c.fillRect(x, deckY, 10, vh - deckY);
  }
}
