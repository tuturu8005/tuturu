import { renderShader } from "./chaos-shader.js";
import { getBossState } from "./meta-hack.js";
import { updateAndDrawQuizShapes } from "./chaos-quiz.js";

const particles = [];
const embers = Array.from({ length: 28 }, (_, i) => ({
  x: (i * 59) % 100, y: (i * 37) % 100, sp: 14 + (i % 5) * 8, s: 1.5 + (i % 3)
}));
let bossHitFlash = 0;

export function spawnChaosBurst(x, y, color = "#e879f9", count = 24) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, sp = 45 + Math.random() * 210;
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, col: color, r: 2 + Math.random() * 3 });
  }
}

export function triggerBossHitFlash() { bossHitFlash = 1; }

export function renderChaosWorld(ctx, fxCtx, vw, vh, t, dt, state, player, bobber) {
  renderShader(t, state.chaos, state.dim);
  ctx.clearRect(0, 0, vw, vh);
  fxCtx.clearRect(0, 0, vw, vh);

  const waterY = vh * 0.45;
  const px = vw * player.nx;

  // 1. 공포 비네트 & 상승하는 심연 불티
  const vig = ctx.createRadialGradient(vw * 0.5, vh * 0.45, vw * 0.2, vw * 0.5, vh * 0.45, vh * 0.72);
  vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, "rgba(10,0,18,0.78)");
  ctx.fillStyle = vig; ctx.fillRect(0, 0, vw, vh);

  embers.forEach((e) => {
    const ex = (e.x / 100) * vw + Math.sin(t * 2 + e.y) * 14;
    const ey = vh - (((e.y * 8) + t * e.sp * 3) % vh);
    ctx.fillStyle = state.chaos > 0.5 ? "rgba(244,63,94,0.65)" : "rgba(216,180,254,0.55)";
    ctx.fillRect(ex, ey, e.s, e.s * 2.5);
  });

  // 2. 플레이어를 실시간 응시하는 [거대한 관측자의 눈]
  drawObserverEye(ctx, vw * 0.5, vh * 0.22, px, bobber.active ? waterY + 60 : waterY, t, state, bobber.biting);

  // 3. 피빛/네온 왜곡 수면 라인
  ctx.strokeStyle = bobber.biting ? "#f43f5e" : "#c084fc";
  ctx.lineWidth = 3;
  ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 14;
  ctx.beginPath();
  for (let x = 0; x <= vw; x += 14) {
    const y = waterY + Math.sin(x * 0.035 + t * (4 + state.chaos * 6)) * (5 + state.chaos * 9);
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke(); ctx.shadowBlur = 0;

  // 4. 공중에 떠 있는 균열된 흑요석 부둣가 파편
  const floatY = waterY - 12 + Math.sin(t * 2.4) * 4;
  drawFracturedPier(ctx, vw, floatY, t);

  // 5. 네온 실루엣 아바타 & 번개 낚싯줄
  drawShadowAngler(ctx, px, floatY, player.dir, player.nick, t, bobber);

  // 6. 엘드리치 레비아탄 보스 [아자토스 참치]
  const boss = getBossState();
  if (boss.active) drawEldritchBoss(ctx, vw, vh, t, dt, boss);

  // 7. 폭발 파티클 & 도형 퀴즈 오버레이
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 1.9;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    fxCtx.globalAlpha = p.life; fxCtx.fillStyle = p.col;
    fxCtx.beginPath(); fxCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2); fxCtx.fill();
  }
  fxCtx.globalAlpha = 1;
  updateAndDrawQuizShapes(fxCtx, dt);
}

function drawObserverEye(c, cx, cy, tx, ty, t, state, enraged) {
  const rx = 62, ry = 30 + Math.sin(t * 1.8) * 3;
  c.save(); c.translate(cx, cy);
  // 회전하는 오컬트 룬 링
  c.strokeStyle = enraged ? "rgba(244,63,94,0.55)" : "rgba(192,132,252,0.35)";
  c.lineWidth = 1.4; c.setLineDash([8, 6]);
  c.save(); c.rotate(t * 0.5); c.beginPath(); c.arc(0, 0, 74, 0, Math.PI * 2); c.stroke(); c.restore();
  c.setLineDash([]);

  // 공막
  c.fillStyle = "#090214";
  c.beginPath(); c.moveTo(-rx, 0); c.quadraticCurveTo(0, -ry * 1.5, rx, 0); c.quadraticCurveTo(0, ry * 1.5, -rx, 0); c.closePath();
  c.fill(); c.strokeStyle = enraged ? "#f43f5e" : "#e879f9"; c.lineWidth = 2.5; c.stroke();

  // 플레이어 추적 홍채 & 고양이 동공
  const ang = Math.atan2(ty - cy, tx - cx);
  const ix = Math.cos(ang) * 16, iy = Math.sin(ang) * 7;
  const ig = c.createRadialGradient(ix, iy, 3, ix, iy, 22);
  ig.addColorStop(0, "#fef08a"); ig.addColorStop(0.5, enraged ? "#f43f5e" : "#a855f7"); ig.addColorStop(1, "#3b0764");
  c.fillStyle = ig; c.beginPath(); c.arc(ix, iy, 20, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#000"; c.beginPath(); c.ellipse(ix, iy, enraged ? 3.5 : 6, 15, 0, 0, Math.PI * 2); c.fill();
  c.restore();
}

function drawFracturedPier(c, vw, y, t) {
  c.fillStyle = "#120824"; c.strokeStyle = "#a855f7"; c.lineWidth = 2;
  c.beginPath(); c.moveTo(vw * 0.1, y); c.lineTo(vw * 0.9, y); c.lineTo(vw * 0.84, y + 18); c.lineTo(vw * 0.52, y + 12); c.lineTo(vw * 0.18, y + 20); c.closePath();
  c.fill(); c.stroke();
  c.strokeStyle = `rgba(232,121,249,${0.4 + Math.sin(t * 5) * 0.3})`; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(vw * 0.35, y + 2); c.lineTo(vw * 0.42, y + 12); c.lineTo(vw * 0.48, y + 4); c.stroke();
}

function drawShadowAngler(c, x, y, dir, nick, t, bobber) {
  c.fillStyle = "#090414"; c.strokeStyle = "#e879f9"; c.lineWidth = 2;
  c.beginPath(); c.roundRect(x - 9, y - 28, 18, 28, 6); c.fill(); c.stroke();
  c.beginPath(); c.arc(x, y - 36, 9, 0, Math.PI * 2); c.fill(); c.stroke();
  // 빛나는 네온 눈
  c.fillStyle = "#fde047"; c.beginPath(); c.arc(x + dir * 3.5, y - 37, 2, 0, Math.PI * 2); c.fill();

  const tipX = x + dir * 34, tipY = y - 48 + Math.sin(t * 6) * 3;
  c.strokeStyle = "#f0abfc"; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(x + dir * 6, y - 20); c.lineTo(tipX, tipY); c.stroke();

  if (bobber.active) {
    const bx = x + dir * 48, by = y + 60 + Math.sin(t * 16) * (bobber.biting ? 10 : 3);
    c.strokeStyle = bobber.biting ? "#f43f5e" : "#38bdf8"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(tipX, tipY);
    c.lineTo((tipX + bx) / 2 + (Math.random() - 0.5) * 10, (tipY + by) / 2);
    c.lineTo(bx, by); c.stroke();
    c.fillStyle = bobber.biting ? "#f43f5e" : "#fde047";
    c.beginPath(); c.arc(bx, by, bobber.biting ? 9 : 5, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = "#f5d0fe"; c.font = "bold 10px sans-serif"; c.textAlign = "center"; c.fillText(nick, x, y - 54);
}

function drawEldritchBoss(c, vw, vh, t, dt, boss) {
  bossHitFlash = Math.max(0, bossHitFlash - dt * 5);
  const bx = vw * 0.5 + Math.sin(t * 2.4) * 36 + (bossHitFlash > 0 ? (Math.random() - 0.5) * 14 : 0);
  const by = vh * 0.65 + Math.cos(t * 3) * 12;

  // 꿈틀대는 6개 심연 촉수
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1, idx = i % 3;
    const baseA = side * (0.4 + idx * 0.45);
    c.strokeStyle = bossHitFlash > 0.2 ? "#ffffff" : "#881337"; c.lineWidth = 8 - idx * 1.5; c.lineCap = "round";
    c.beginPath(); c.moveTo(bx + Math.sin(baseA) * 38, by + 18);
    c.quadraticCurveTo(bx + side * (62 + idx * 20), by + 40 + Math.sin(t * 6 + i) * 24, bx + side * (86 + idx * 18), by - 10 + Math.cos(t * 5 + i) * 30);
    c.stroke();
  }
  // 보스 본체 & 3개의 눈
  c.fillStyle = bossHitFlash > 0.2 ? "#fff1f2" : "#2e0219";
  c.strokeStyle = "#f43f5e"; c.lineWidth = 4;
  c.beginPath(); c.arc(bx, by, 52, 0, Math.PI * 2); c.fill(); c.stroke();
  [[-20, -10, 8], [20, -10, 8], [0, -24, 6]].forEach(([ox, oy, r]) => {
    c.fillStyle = "#fde047"; c.beginPath(); c.arc(bx + ox, by + oy, r, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#000"; c.beginPath(); c.arc(bx + ox, by + oy, r * 0.4, 0, Math.PI * 2); c.fill();
  });
  // 체력바
  const ratio = Math.max(0, boss.hp / boss.max);
  c.fillStyle = "rgba(0,0,0,0.78)"; c.fillRect(bx - 70, by - 78, 140, 12);
  c.fillStyle = "#f43f5e"; c.fillRect(bx - 68, by - 76, 136 * ratio, 8);
  c.fillStyle = "#fff"; c.font = "bold 11px sans-serif"; c.textAlign = "center";
  c.fillText(`👹 아자토스 참치 (연타!) ${boss.hp}/${boss.max}`, bx, by - 84);
}
