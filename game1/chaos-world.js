import { renderShader } from "./chaos-shader.js";
import { getBossState } from "./meta-hack.js";

const particles = [];
const swimmers = Array.from({ length: 18 }, (_, i) => ({
  x: (i * 83) % 1000, y: 0.45 + (i % 5) * 0.09, vx: (i % 2 ? 1 : -1) * (35 + i * 4), s: 6 + (i % 4) * 3
}));

export function spawnExplosion(x, y, color, count = 28) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 190;
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, col: color });
  }
}

export function renderChaosScene(ctx, overlayCtx, vw, vh, t, state, player, bobber, others) {
  renderShader(t, state.chaos, state.dim);
  ctx.clearRect(0, 0, vw, vh);
  overlayCtx.clearRect(0, 0, vw, vh);

  const waterY = vh * 0.44;
  // 수면 위 차원 균열 하늘 & 부둣가 데크
  ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
  ctx.fillRect(0, 0, vw, waterY);

  // 수면 파도 라인
  ctx.strokeStyle = state.chaos > 0.6 ? "#f43f5e" : "#38bdf8";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= vw; x += 18) {
    const wy = waterY + Math.sin(x * 0.03 + t * (3 + state.chaos * 5)) * (4 + state.chaos * 8);
    x === 0 ? ctx.moveTo(x, wy) : ctx.lineTo(x, wy);
  }
  ctx.stroke();

  // 나무 부둣가 판자
  ctx.fillStyle = "#78350f";
  ctx.fillRect(vw * 0.1, waterY - 12, vw * 0.8, 12);

  // 바닷속 유영 실루엣
  swimmers.forEach((f) => {
    f.x = (f.x + f.vx * 0.016 + vw) % vw;
    const fy = vh * f.y + Math.sin(t * 3 + f.x * 0.02) * 6;
    ctx.fillStyle = state.chaos > 0.5 ? "rgba(244, 63, 94, 0.55)" : "rgba(56, 189, 248, 0.5)";
    ctx.beginPath(); ctx.ellipse(f.x, fy, f.s * 1.6, f.s * 0.7, 0, 0, Math.PI * 2); ctx.fill();
  });

  // 다른 접속 유저 표시
  others.forEach((o, nick) => {
    const ox = vw * o.nx;
    drawAngler(ctx, ox, waterY - 12, o.dir, nick, false, t);
  });

  // 내 아바타
  const px = vw * player.nx;
  drawAngler(ctx, px, waterY - 12, player.dir, player.nick, true, t);

  // 찌 & 낚싯줄
  if (bobber.active) {
    const bx = px + player.dir * 45;
    const by = waterY + bobber.depth + Math.sin(t * 14) * (bobber.biting ? 9 : 2);
    ctx.strokeStyle = "#fde047"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(px + player.dir * 26, waterY - 42); ctx.lineTo(bx, by); ctx.stroke();
    ctx.fillStyle = bobber.biting ? "#f43f5e" : "#38bdf8";
    ctx.beginPath(); ctx.arc(bx, by, bobber.biting ? 8 : 5, 0, Math.PI * 2); ctx.fill();
  }

  // 우주 보스 렌더링
  const boss = getBossState();
  if (boss.active) {
    const bx = vw * 0.5 + Math.sin(t * 2.5) * 45, by = vh * 0.66 + Math.cos(t * 3) * 15;
    ctx.fillStyle = "#4c0519"; ctx.beginPath(); ctx.arc(bx, by, 58, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#f43f5e"; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.arc(bx - 18, by - 10, 9, 0, Math.PI * 2); ctx.arc(bx + 18, by - 10, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "bold 13px sans-serif"; ctx.textAlign = "center";
    ctx.fillText(`👹 아자토스 참치 HP: ${boss.hp} / ${boss.max} (터치 공격!)`, bx, by - 70);
  }

  // 폭발 파티클
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * 0.016; p.y += p.vy * 0.016; p.life -= 0.025;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    overlayCtx.globalAlpha = p.life; overlayCtx.fillStyle = p.col;
    overlayCtx.beginPath(); overlayCtx.arc(p.x, p.y, 4, 0, Math.PI * 2); overlayCtx.fill();
  }
  overlayCtx.globalAlpha = 1;
}

function drawAngler(c, x, y, dir, nick, isMe, t) {
  c.fillStyle = isMe ? "#a855f7" : "#38bdf8";
  c.beginPath(); c.roundRect(x - 8, y - 24, 16, 24, 6); c.fill();
  c.fillStyle = "#fed7aa"; c.beginPath(); c.arc(x, y - 32, 9, 0, Math.PI * 2); c.fill();
  c.strokeStyle = "#fde047"; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(x + dir * 6, y - 18); c.lineTo(x + dir * 28, y - 42 + Math.sin(t * 4) * 2); c.stroke();
  c.fillStyle = "#fff"; c.font = "bold 11px sans-serif"; c.textAlign = "center";
  c.fillText(nick, x, y - 48);
}
