import { getSeaEnvironment } from "./environment.js";

export let canvas, ctx;
export const WORLD = { width: 1500, height: 820 };

// 바닷속을 헤엄치는 배경 물고기 떼
const SWIMMERS = Array.from({ length: 22 }, (_, i) => ({
  x: (i * 73) % 1500,
  depth: 0.18 + ((i * 37) % 72) / 100,
  speed: (i % 2 === 0 ? 1 : -1) * (24 + (i % 5) * 9),
  size: 7 + (i % 4) * 3,
  hue: i % 5 === 0 ? "#fbbf24" : (i % 3 === 0 ? "#38bdf8" : "#94a3b8")
}));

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

export function getZoneAt(x) {
  if (x <= 460) return { name: "부둣가 선착장", canFish: true };
  if (x >= 1040) return { name: "바위치기 갯바위", canFish: true };
  return { name: "서해 모래해변", canFish: true };
}

export function isWalkable(x, y) {
  return x >= 55 && x <= WORLD.width - 55 && y >= 100 && y <= WORLD.height - 60;
}

export function renderCrossSectionWorld(c, vw, vh, t, camX, bobber) {
  const env = getSeaEnvironment();
  const waterY = vh * (0.37 - env.tideLevel * 0.03);

  // 1. 상단 수면 위 하늘
  const sky = c.createLinearGradient(0, 0, 0, waterY);
  if (env.isNight) { sky.addColorStop(0, "#020617"); sky.addColorStop(1, "#1e293b"); }
  else if (env.timeLabel === "서해 노을") { sky.addColorStop(0, "#4c1d95"); sky.addColorStop(0.55, "#f97316"); sky.addColorStop(1, "#fde047"); }
  else { sky.addColorStop(0, "#38bdf8"); sky.addColorStop(1, "#e0f2fe"); }
  c.fillStyle = sky; c.fillRect(camX, 0, vw, waterY);

  // 2. 하단 투명 바닷속 심해 그라데이션
  const sea = c.createLinearGradient(0, waterY, 0, vh);
  if (env.isNight) { sea.addColorStop(0, "#0c4a6e"); sea.addColorStop(1, "#020617"); }
  else { sea.addColorStop(0, "#0ea5e9"); sea.addColorStop(0.45, "#0369a1"); sea.addColorStop(1, "#082f49"); }
  c.fillStyle = sea; c.fillRect(camX, waterY, vw, vh - waterY);

  // 수면에서 바닷속으로 쏟아지는 빛 기둥(God Rays)
  for (let i = 0; i < 6; i++) {
    const rx = 140 + i * 250 + Math.sin(t * 0.7 + i) * 18;
    const rg = c.createLinearGradient(rx, waterY, rx + 40, vh * 0.88);
    rg.addColorStop(0, env.isNight ? "rgba(186,230,253,0.08)" : "rgba(254,249,195,0.22)");
    rg.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = rg;
    c.beginPath(); c.moveTo(rx - 22, waterY); c.lineTo(rx + 28, waterY); c.lineTo(rx + 95, vh * 0.9); c.lineTo(rx - 55, vh * 0.9); c.fill();
  }

  // 3. 수면 위 & 수중 연결 지형 (좌측 부둣가 기둥 / 중앙 모래해변 / 우측 갯바위 암반)
  // 좌측 부둣가 & 바닷속 나무 말뚝
  c.fillStyle = "#451a03";
  [120, 210, 300, 390].forEach((px) => c.fillRect(px, waterY - 12, 12, vh - waterY));
  c.fillStyle = "#92400e"; c.fillRect(85, waterY - 18, 340, 12);
  // 빨간 등대
  ["#dc2626", "#fff", "#dc2626", "#fff"].forEach((col, i) => {
    c.fillStyle = col; c.fillRect(115 + i * 1.5, waterY - 18 - (i + 1) * 18, 28 - i * 3, 18);
  });
  c.fillStyle = "#fef08a"; c.beginPath(); c.arc(129, waterY - 96, 7, 0, Math.PI * 2); c.fill();

  // 중앙 모래해변 언덕 & 해저 바닥 단면
  c.fillStyle = "#fde68a";
  c.beginPath(); c.moveTo(460, waterY); c.quadraticCurveTo(740, waterY - 26, 1020, waterY); c.lineTo(1020, waterY + 18); c.lineTo(460, waterY + 18); c.fill();

  // 우측 바위치기 갯바위 (수면 위 + 수중 암반 단면)
  c.fillStyle = "#334155";
  c.beginPath();
  c.moveTo(1030, vh); c.lineTo(1050, waterY - 14); c.lineTo(1160, waterY - 38);
  c.lineTo(1310, waterY - 28); c.lineTo(1460, waterY - 10); c.lineTo(1500, vh);
  c.fill();

  // 해저 바닥 모래 단면 & 흔들리는 다시마/해초 숲
  c.fillStyle = "#0f172a";
  c.beginPath(); c.moveTo(0, vh);
  for (let x = 0; x <= WORLD.width; x += 60) c.lineTo(x, vh - 36 + Math.sin(x * 0.015) * 14);
  c.lineTo(WORLD.width, vh); c.fill();

  for (let i = 0; i < 24; i++) {
    const kx = 60 + i * 62, kh = 38 + (i % 4) * 16;
    c.strokeStyle = i % 2 === 0 ? "#10b981" : "#059669"; c.lineWidth = 4; c.lineCap = "round";
    c.beginPath(); c.moveTo(kx, vh - 26);
    c.quadraticCurveTo(kx + Math.sin(t * 2.2 + i) * 14, vh - 26 - kh * 0.5, kx + Math.cos(t * 1.8 + i) * 10, vh - 26 - kh);
    c.stroke();
  }

  // 4. 바닷속 헤엄치는 물고기 실루엣 (입질 오면 찌 쪽으로 유인됨!)
  SWIMMERS.forEach((f, idx) => {
    let dir = f.speed >= 0 ? 1 : -1;
    if (bobber.visible && bobber.golden && Math.abs(f.x - bobber.x) < 220) {
      dir = bobber.x >= f.x ? 1 : -1;
      f.x += dir * 65 * 0.016;
    } else {
      f.x = (f.x + f.speed * 0.016 + WORLD.width) % WORLD.width;
    }
    const fy = waterY + 28 + f.depth * (vh - waterY - 75) + Math.sin(t * 3 + idx) * 5;
    c.save(); c.translate(f.x, fy); c.scale(dir, 1);
    c.fillStyle = f.hue; c.globalAlpha = 0.78;
    c.beginPath(); c.ellipse(0, 0, f.size, f.size * 0.48, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(-f.size + 2, 0); c.lineTo(-f.size - 6, -5); c.lineTo(-f.size - 6, 5); c.fill();
    c.restore();
  });

  // 5. 출렁이는 수면 파도 라인
  c.strokeStyle = "rgba(255, 255, 255, 0.85)"; c.lineWidth = 3;
  c.beginPath();
  for (let x = camX; x <= camX + vw + 20; x += 20) {
    const wy = waterY + Math.sin(x * 0.03 + t * 3.2) * 3.5;
    x === camX ? c.moveTo(x, wy) : c.lineTo(x, wy);
  }
  c.stroke();

  return waterY;
}
