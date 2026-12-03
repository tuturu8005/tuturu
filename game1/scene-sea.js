import { getSeaEnvironment } from "./environment.js";

export const SEA_WORLD = { width: 1500 };

const STARS = Array.from({ length: 42 }, (_, i) => ({
  x: (i * 97) % 1500, y: 12 + ((i * 53) % 140), r: 0.8 + (i % 3) * 0.6, p: i * 0.9
}));
const CLOUDS = Array.from({ length: 7 }, (_, i) => ({
  x: i * 240, y: 38 + (i % 3) * 26, s: 0.8 + (i % 3) * 0.35, v: 6 + (i % 4) * 3
}));
const FISH = Array.from({ length: 20 }, (_, i) => ({
  x: (i * 83) % 1500, depth: 0.16 + ((i * 31) % 68) / 100,
  vx: (i % 2 ? 1 : -1) * (22 + (i % 5) * 8), len: 14 + (i % 4) * 5,
  col: i % 6 === 0 ? "#fbbf24" : i % 3 === 0 ? "#7dd3fc" : "#94a3b8"
}));
const BUBBLES = Array.from({ length: 18 }, (_, i) => ({
  x: (i * 89) % 1500, y: (i * 47) % 100, r: 1.5 + (i % 3), sp: 16 + (i % 4) * 7
}));
const JACKETS = ["#0284c7", "#e11d48", "#059669", "#d97706", "#7c3aed"];

export function getSeaZone(x) {
  if (x <= 460) return { name: "부둣가 선착장", canFish: true };
  if (x >= 1030) return { name: "바위치기 갯바위", canFish: true };
  return { name: "서해 모래해변", canFish: true };
}

function getGroundY(x, wy) {
  if (x <= 435) return wy - 20;
  if (x >= 1030) return wy - 28;
  if (x >= 460 && x <= 1020) return wy - 4 - Math.sin(((x - 460) / 560) * Math.PI) * 16;
  return wy - 4;
}

export function renderSeaWorld(ctx, vw, vh, t, dt, player, bobber, others) {
  const env = getSeaEnvironment();
  const waterY = vh * (0.40 - env.tideLevel * 0.03);
  const camX = Math.max(0, Math.min(SEA_WORLD.width - vw, player.x - vw / 2));

  ctx.save();
  ctx.clearRect(0, 0, vw, vh);
  drawSkyAndHorizon(ctx, vw, waterY, t, env, camX);

  ctx.translate(-camX, 0);
  drawUnderwater(ctx, vw, vh, waterY, t, dt, camX, env, bobber);
  drawCoastTerrain(ctx, vh, waterY, t, env);

  // 접속 중인 다른 유저들 (피버 진입 중이면 심연에 빨려드는 공포 연출!)
  others.forEach((o, nick) => {
    o.x += (o.tx - o.x) * 0.14;
    const gy = getGroundY(o.x, waterY);
    if (o.fever) drawAbductedPlayer(ctx, o.x, gy, t, nick);
    else drawStylizedAngler(ctx, o.x, gy, o.dir, o.walk || 0, nick, false, false, t);
  });

  // 내 아바타 & 휘어지는 낚싯대 + 수중 찌
  const myGy = getGroundY(player.x, waterY);
  const rodTip = drawStylizedAngler(ctx, player.x, myGy, player.dir, player.walkPhase, player.nick, true, bobber.active, t, bobber.golden);
  if (bobber.active) drawBobberAndLine(ctx, rodTip, waterY, vh, t, dt, bobber);

  // 수면 파도 & 윤슬 반사광
  drawWaterSurface(ctx, vw, waterY, t, camX, env);
  ctx.restore();
  return env;
}

function drawSkyAndHorizon(c, vw, wy, t, env, camX) {
  const g = c.createLinearGradient(0, 0, 0, wy);
  if (env.isNight) { g.addColorStop(0, "#020617"); g.addColorStop(0.6, "#0f172a"); g.addColorStop(1, "#1e3a5f"); }
  else if (env.timeLabel === "서해 노을") { g.addColorStop(0, "#3b0764"); g.addColorStop(0.45, "#db2777"); g.addColorStop(0.8, "#fb923c"); g.addColorStop(1, "#fde68a"); }
  else if (env.timeLabel === "새벽 여명") { g.addColorStop(0, "#1e1b4b"); g.addColorStop(0.6, "#6366f1"); g.addColorStop(1, "#fbcfe8"); }
  else { g.addColorStop(0, "#0284c7"); g.addColorStop(0.6, "#38bdf8"); g.addColorStop(1, "#e0f2fe"); }
  c.fillStyle = g; c.fillRect(0, 0, vw, wy);

  // 별 & 달 / 태양 글로우
  if (env.isNight) {
    STARS.forEach((s) => {
      const sx = ((s.x - camX * 0.1) % vw + vw) % vw;
      c.fillStyle = `rgba(255,255,255,${0.35 + 0.55 * Math.abs(Math.sin(t * 2 + s.p))})`;
      c.beginPath(); c.arc(sx, s.y, s.r, 0, Math.PI * 2); c.fill();
    });
    c.fillStyle = "#fef9c3"; c.beginPath(); c.arc(vw * 0.78, wy * 0.28, 18, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#0b1528"; c.beginPath(); c.arc(vw * 0.78 + 7, wy * 0.28 - 4, 16, 0, Math.PI * 2); c.fill();
  } else {
    const sy = env.timeLabel === "서해 노을" ? wy * 0.78 : wy * 0.3;
    const sunG = c.createRadialGradient(vw * 0.72, sy, 6, vw * 0.72, sy, 85);
    sunG.addColorStop(0, "rgba(254, 249, 195, 0.95)");
    sunG.addColorStop(0.35, "rgba(253, 186, 116, 0.45)");
    sunG.addColorStop(1, "rgba(255, 255, 255, 0)");
    c.fillStyle = sunG; c.beginPath(); c.arc(vw * 0.72, sy, 85, 0, Math.PI * 2); c.fill();
  }

  // 원경 서해 다도해 섬 실루엣 (패럴랙스)
  c.fillStyle = env.isNight ? "rgba(15, 23, 42, 0.85)" : env.timeLabel === "서해 노을" ? "rgba(88, 28, 135, 0.45)" : "rgba(14, 116, 144, 0.28)";
  c.beginPath(); c.moveTo(0, wy);
  for (let x = 0; x <= vw + 40; x += 28) {
    const h = Math.max(0, Math.sin((x + camX * 0.22) * 0.011) * 32 + Math.cos((x + camX * 0.22) * 0.025) * 16);
    c.lineTo(x, wy - h);
  }
  c.lineTo(vw, wy); c.fill();

  // 구름 & 갈매기
  c.fillStyle = env.isNight ? "rgba(148,163,184,0.12)" : "rgba(255,255,255,0.55)";
  CLOUDS.forEach((cl) => {
    const cx = ((cl.x + t * cl.v - camX * 0.18) % (vw + 140) + vw + 140) % (vw + 140) - 70;
    c.beginPath(); c.arc(cx, cl.y, 18 * cl.s, 0, Math.PI * 2); c.arc(cx + 18 * cl.s, cl.y - 6, 22 * cl.s, 0, Math.PI * 2); c.arc(cx + 38 * cl.s, cl.y, 16 * cl.s, 0, Math.PI * 2); c.fill();
  });
  if (!env.isNight) {
    c.strokeStyle = "rgba(30,41,59,0.55)"; c.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const gx = ((t * 28 + i * 190) % (vw + 80)) - 40, gy = 48 + i * 24 + Math.sin(t * 2 + i) * 6, flap = Math.sin(t * 7 + i * 2) * 4;
      c.beginPath(); c.moveTo(gx - 8, gy + flap); c.quadraticCurveTo(gx - 3, gy - 4, gx, gy); c.quadraticCurveTo(gx + 3, gy - 4, gx + 8, gy + flap); c.stroke();
    }
  }
}

function drawUnderwater(c, vw, vh, wy, t, dt, camX, env, bobber) {
  const sea = c.createLinearGradient(0, wy, 0, vh);
  if (env.isNight) { sea.addColorStop(0, "#0c4a6e"); sea.addColorStop(0.55, "#082f49"); sea.addColorStop(1, "#020617"); }
  else { sea.addColorStop(0, "#0ea5e9"); sea.addColorStop(0.45, "#0369a1"); sea.addColorStop(1, "#082f49"); }
  c.fillStyle = sea; c.fillRect(camX, wy, vw, vh - wy);

  // 바닷속 빛 기둥 (God rays)
  for (let i = 0; i < 7; i++) {
    const rx = 110 + i * 220 + Math.sin(t * 0.6 + i) * 20;
    const rg = c.createLinearGradient(rx, wy, rx + 50, vh * 0.9);
    rg.addColorStop(0, env.isNight ? "rgba(186,230,253,0.07)" : "rgba(254,249,195,0.22)");
    rg.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = rg; c.beginPath(); c.moveTo(rx - 18, wy); c.lineTo(rx + 26, wy); c.lineTo(rx + 95, vh * 0.92); c.lineTo(rx - 45, vh * 0.92); c.fill();
  }

  // 해저 모래 & 흔들리는 다시마 숲
  c.fillStyle = "#0b192c";
  c.beginPath(); c.moveTo(0, vh);
  for (let x = 0; x <= SEA_WORLD.width; x += 50) c.lineTo(x, vh - 34 + Math.sin(x * 0.018) * 12);
  c.lineTo(SEA_WORLD.width, vh); c.fill();
  for (let i = 0; i < 24; i++) {
    const kx = 55 + i * 62, kh = 42 + (i % 4) * 18;
    c.strokeStyle = i % 2 ? "#059669" : "#10b981"; c.lineWidth = 4; c.lineCap = "round";
    c.beginPath(); c.moveTo(kx, vh - 26);
    c.quadraticCurveTo(kx + Math.sin(t * 2 + i) * 14, vh - 26 - kh * 0.5, kx + Math.cos(t * 1.7 + i) * 12, vh - 26 - kh);
    c.stroke();
  }

  // 기포 & 꼬리 흔드는 관절 물고기
  c.fillStyle = "rgba(224,242,254,0.35)";
  BUBBLES.forEach((b) => {
    const by = vh - 30 - ((b.y + t * b.sp) % (vh - wy - 40));
    c.beginPath(); c.arc(b.x + Math.sin(t * 2 + b.y) * 5, by, b.r, 0, Math.PI * 2); c.fill();
  });
  FISH.forEach((f, idx) => {
    let dir = f.vx >= 0 ? 1 : -1;
    if (bobber.active && Math.abs(f.x - bobber.x) < 200) {
      dir = bobber.x >= f.x ? 1 : -1;
      f.x += dir * (bobber.golden ? 72 : 34) * dt;
    } else f.x = (f.x + f.vx * dt + SEA_WORLD.width) % SEA_WORLD.width;
    const fy = wy + 34 + f.depth * (vh - wy - 86) + Math.sin(t * 3 + idx) * 5;
    const wag = Math.sin(t * 9 + idx) * 4;
    c.save(); c.translate(f.x, fy); c.scale(dir, 1); c.fillStyle = f.col; c.globalAlpha = 0.82;
    c.beginPath(); c.ellipse(0, 0, f.len * 0.65, f.len * 0.3, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(-f.len * 0.55, 0); c.lineTo(-f.len * 1.05, -5 + wag); c.lineTo(-f.len * 1.05, 5 + wag); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-2, -f.len * 0.25); c.lineTo(-6, -f.len * 0.52); c.lineTo(4, -f.len * 0.22); c.fill();
    c.fillStyle = "#0f172a"; c.beginPath(); c.arc(f.len * 0.35, -1.5, 1.6, 0, Math.PI * 2); c.fill();
    c.restore();
  });
}

function drawCoastTerrain(c, vh, wy, t, env) {
  // 좌측 목선 & 부둣가 + 따뜻한 등불 + 등대
  const boatY = wy - 4 + Math.sin(t * 2.2) * 3;
  c.save(); c.translate(64, boatY); c.rotate(Math.sin(t * 1.9) * 0.04);
  c.fillStyle = "#7c2d12"; c.beginPath(); c.moveTo(-36, 0); c.lineTo(36, 0); c.lineTo(24, 14); c.lineTo(-24, 14); c.closePath(); c.fill();
  c.fillStyle = "#f8fafc"; c.fillRect(-10, -14, 20, 14); c.fillStyle = "#38bdf8"; c.fillRect(-5, -10, 10, 6);
  c.restore();

  c.fillStyle = "#451a03";
  [125, 215, 305, 395].forEach((px) => c.fillRect(px, wy - 16, 11, vh - wy));
  c.fillStyle = "#92400e"; c.fillRect(92, wy - 22, 345, 10);
  c.fillStyle = "#b45309"; c.fillRect(92, wy - 22, 345, 3);
  // 부둣가 등불 기둥
  [205, 385].forEach((lx) => {
    c.fillStyle = "#1e293b"; c.fillRect(lx, wy - 64, 4, 42); c.fillRect(lx, wy - 64, 14, 3);
    c.fillStyle = "#fef08a"; c.beginPath(); c.arc(lx + 12, wy - 58, 4, 0, Math.PI * 2); c.fill();
    if (env.isNight || env.timeLabel === "서해 노을") {
      const lg = c.createRadialGradient(lx + 12, wy - 58, 2, lx + 12, wy - 58, 42);
      lg.addColorStop(0, "rgba(254,240,138,0.55)"); lg.addColorStop(1, "rgba(254,240,138,0)");
      c.fillStyle = lg; c.beginPath(); c.arc(lx + 12, wy - 58, 42, 0, Math.PI * 2); c.fill();
    }
  });
  // 등대 & 회전 광선
  ["#dc2626", "#f8fafc", "#dc2626", "#f8fafc"].forEach((col, i) => {
    c.fillStyle = col; c.fillRect(116 + i * 1.5, wy - 22 - (i + 1) * 19, 28 - i * 3, 19);
  });
  c.fillStyle = "#fef08a"; c.beginPath(); c.arc(130, wy - 103, 7, 0, Math.PI * 2); c.fill();
  const beamW = Math.sin(t * 0.9) * 180;
  const bg = c.createLinearGradient(130, wy - 103, 130 + beamW, wy - 60);
  bg.addColorStop(0, "rgba(254,249,195,0.45)"); bg.addColorStop(1, "rgba(254,249,195,0)");
  c.fillStyle = bg; c.beginPath(); c.moveTo(130, wy - 103); c.lineTo(130 + beamW, wy - 130); c.lineTo(130 + beamW, wy - 50); c.closePath(); c.fill();

  // 중앙 모래해변
  c.fillStyle = "#fde68a";
  c.beginPath(); c.moveTo(455, wy + 12); c.quadraticCurveTo(740, wy - 36, 1025, wy + 12); c.fill();

  // 우측 입체 갯바위 암반
  c.fillStyle = "#334155";
  c.beginPath(); c.moveTo(1025, vh); c.lineTo(1045, wy - 18); c.lineTo(1160, wy - 44); c.lineTo(1310, wy - 32); c.lineTo(1465, wy - 16); c.lineTo(1500, vh); c.fill();
  c.fillStyle = "#475569";
  c.beginPath(); c.moveTo(1045, wy - 18); c.lineTo(1160, wy - 44); c.lineTo(1235, wy - 16); c.closePath(); c.fill();
}

function drawStylizedAngler(c, x, gy, dir, wp, nick, isMe, casting, t, golden = false) {
  let h = 0; for (let i = 0; i < nick.length; i++) h = nick.charCodeAt(i) + ((h << 5) - h);
  const jacket = JACKETS[Math.abs(h) % JACKETS.length];
  const bob = wp > 0 ? Math.abs(Math.sin(wp)) * 3 : 0;
  const y = gy - bob;

  // 다리 & 부츠
  const legSwing = wp > 0 ? Math.sin(wp) * 4 : 0;
  c.strokeStyle = "#1e293b"; c.lineWidth = 4; c.lineCap = "round";
  c.beginPath(); c.moveTo(x - 3, y - 9); c.lineTo(x - 3 - legSwing, y); c.moveTo(x + 3, y - 9); c.lineTo(x + 3 + legSwing, y); c.stroke();

  // 코트 & 바람에 날리는 목도리
  c.fillStyle = jacket; c.beginPath(); c.roundRect(x - 8, y - 27, 16, 19, 6); c.fill();
  c.fillStyle = "#f43f5e";
  c.beginPath(); c.moveTo(x - dir * 5, y - 24);
  c.quadraticCurveTo(x - dir * 16, y - 23 + Math.sin(t * 5) * 4, x - dir * 21, y - 16 + Math.cos(t * 4) * 3);
  c.lineWidth = 4; c.strokeStyle = "#f43f5e"; c.stroke();

  // 얼굴, 눈, 밀짚모자
  c.fillStyle = "#fed7aa"; c.beginPath(); c.arc(x, y - 34, 8.5, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#0f172a"; c.beginPath(); c.arc(x + dir * 3.5, y - 35, 1.4, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#eab308"; c.beginPath(); c.ellipse(x, y - 40, 14, 3.8, 0, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(x, y - 41, 7.5, Math.PI, 0); c.fill();
  c.fillStyle = "#dc2626"; c.fillRect(x - 7, y - 42, 14, 2.5);

  // 휘어지는 곡선 낚싯대
  const bend = golden ? Math.sin(t * 22) * 7 + 10 : casting ? 4 : 0;
  const tipX = x + dir * 38, tipY = y - 44 + bend;
  c.strokeStyle = "#451a03"; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(x + dir * 6, y - 19); c.quadraticCurveTo(x + dir * 24, y - 42, tipX, tipY); c.stroke();

  // 닉네임 배지
  c.font = "bold 10px sans-serif"; const tw = c.measureText(nick).width + 12;
  c.fillStyle = isMe ? "rgba(2,132,199,0.9)" : "rgba(15,23,42,0.75)";
  c.beginPath(); c.roundRect(x - tw / 2, y - 64, tw, 15, 7); c.fill();
  c.fillStyle = "#fff"; c.textAlign = "center"; c.fillText(nick, x, y - 53);
  return { x: tipX, y: tipY };
}

// 같은 방 다른 유저가 피버타임(혼돈)에 빨려 들어갈 때 남들 시점에서 보이는 공포 연출
function drawAbductedPlayer(c, x, gy, t, nick) {
  c.save();
  // 발밑이 검붉은 차원 균열로 찢어짐
  const r = 24 + Math.sin(t * 14) * 5;
  const g = c.createRadialGradient(x, gy + 4, 2, x, gy + 4, r);
  g.addColorStop(0, "#000000"); g.addColorStop(0.6, "#881337"); g.addColorStop(1, "rgba(244,63,94,0)");
  c.fillStyle = g; c.beginPath(); c.ellipse(x, gy + 4, r * 1.4, r * 0.55, 0, 0, Math.PI * 2); c.fill();

  // 수면 아래서 뻗어 나온 어둠 촉수 & 끌려 내려가는 글리치 아바타
  const sink = Math.abs(Math.sin(t * 3.5)) * 16;
  const jx = (Math.random() - 0.5) * 6;
  c.globalAlpha = 0.85;
  c.fillStyle = "#1e1b4b"; c.beginPath(); c.roundRect(x + jx - 8, gy - 22 + sink, 16, 18, 5); c.fill();
  c.fillStyle = "#fecdd3"; c.beginPath(); c.arc(x + jx, gy - 28 + sink, 7.5, 0, Math.PI * 2); c.fill();

  c.strokeStyle = "#f43f5e"; c.lineWidth = 2.5;
  for (let i = -1; i <= 1; i += 2) {
    c.beginPath(); c.moveTo(x + i * 20, gy + 6);
    c.quadraticCurveTo(x + i * 8, gy - 14 + Math.sin(t * 12 + i) * 6, x + jx, gy - 18 + sink); c.stroke();
  }
  c.font = "bold 10px sans-serif"; c.fillStyle = "#fda4af"; c.textAlign = "center";
  c.fillText(`⚠ ${nick} [혼돈 흡입중]`, x, gy - 46);
  c.restore();
}

function drawBobberAndLine(c, tip, wy, vh, t, dt, bobber) {
  bobber.sink = Math.min(vh * 0.32, (bobber.sink || 0) + 95 * dt);
  const bx = bobber.x, by = wy + Math.sin(t * 4) * 3;
  const hy = wy + bobber.sink + (bobber.golden ? Math.sin(t * 22) * 7 : Math.sin(t * 2.5) * 4);
  c.strokeStyle = "rgba(255,255,255,0.78)"; c.lineWidth = 1.3;
  c.beginPath(); c.moveTo(tip.x, tip.y); c.lineTo(bx, by); c.lineTo(bx, hy); c.stroke();
  c.fillStyle = bobber.golden ? "#fde047" : "#ef4444"; c.beginPath(); c.arc(bx, by, 5, 0, Math.PI * 2); c.fill();
  if (bobber.golden) {
    const p = (t * 48) % 40;
    c.strokeStyle = "rgba(253,224,71,0.9)"; c.lineWidth = 2; c.beginPath(); c.arc(bx, hy, 8 + p, 0, Math.PI * 2); c.stroke();
  }
  c.fillStyle = bobber.golden ? "#fde047" : "#fb7185"; c.beginPath(); c.arc(bx, hy, 4, 0, Math.PI * 2); c.fill();
}

function drawWaterSurface(c, vw, wy, t, camX, env) {
  // 윤슬 반사광
  const sunX = camX + vw * 0.72;
  c.fillStyle = env.isNight ? "rgba(226,232,240,0.22)" : "rgba(254,249,195,0.45)";
  for (let i = 0; i < 6; i++) {
    const rw = Math.max(8, 42 - i * 5 + Math.sin(t * 4 + i) * 8);
    c.fillRect(sunX - rw / 2 + Math.sin(t * 3 + i) * 6, wy + 5 + i * 8, rw, 2.5);
  }
  c.strokeStyle = "rgba(255,255,255,0.82)"; c.lineWidth = 2.6;
  c.beginPath();
  for (let x = camX; x <= camX + vw + 20; x += 18) {
    const y = wy + Math.sin(x * 0.032 + t * 3.2) * 3.2;
    x === camX ? c.moveTo(x, y) : c.lineTo(x, y);
  }
  c.stroke();
}
