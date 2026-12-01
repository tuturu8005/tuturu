import { db } from "./firebase-config.js";
import { doc, setDoc, deleteDoc, collection, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { canvas, ctx, WORLD, isWalkable, getZoneAt, renderCrossSectionWorld } from "./world-2d.js";

const COLORS = ["#0284c7", "#db2777", "#059669", "#ea580c", "#7c3aed"];
let myUser = null, myPos = { x: 260, y: 420, dir: 1, walkPhase: 0 }, joyVec = { x: 0, y: 0 };
const others = new Map();
let bobberState = { visible: false, x: 260, y: 420, golden: false, sink: 0 };

export function setBobberState(visible, _x = 0, _y = 0, golden = false) {
  bobberState = { visible, x: myPos.x + myPos.dir * 52, y: 420, golden, sink: visible ? bobberState.sink : 0 };
}
export function getMyPosition() { return myPos; }

export function initAvatarAndJoystick(user, onZoneChange) {
  myUser = user;
  const base = document.getElementById("joystick-base"), stick = document.getElementById("joystick-stick");
  let dragging = false;
  const upd = (cx, cy) => {
    const r = base.getBoundingClientRect(), dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
    const d = Math.min(36, Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
    stick.style.transform = `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px)`;
    joyVec = { x: (Math.cos(a) * d) / 36, y: (Math.sin(a) * d) / 36 };
  };
  base.addEventListener("pointerdown", (e) => { dragging = true; base.setPointerCapture(e.pointerId); upd(e.clientX, e.clientY); });
  base.addEventListener("pointermove", (e) => { if (dragging) upd(e.clientX, e.clientY); });
  const rst = () => { dragging = false; stick.style.transform = "translate(0,0)"; joyVec = { x: 0, y: 0 }; };
  base.addEventListener("pointerup", rst); base.addEventListener("pointercancel", rst);

  const myRef = doc(db, "west_sea_presence", myUser.nickname);
  const push = () => setDoc(myRef, { nickname: myUser.nickname, x: Math.round(myPos.x), y: 420, dir: myPos.dir, lastSeen: Date.now() });
  push(); setInterval(push, 1500);
  window.addEventListener("beforeunload", () => deleteDoc(myRef));

  onSnapshot(collection(db, "west_sea_presence"), (snap) => {
    const now = Date.now(), active = new Set();
    snap.forEach((d) => {
      const data = d.data();
      if (now - (data.lastSeen || 0) > 45000) return;
      active.add(data.nickname);
      if (data.nickname === myUser.nickname) return;
      const p = others.get(data.nickname) || { x: data.x, tx: data.x, dir: 1, walkPhase: 0 };
      p.tx = data.x; p.dir = data.dir || 1;
      others.set(data.nickname, p);
    });
    for (const k of others.keys()) if (!active.has(k)) others.delete(k);
    document.getElementById("online-count").textContent = Math.max(1, active.size);
    onZoneChange(getZoneAt(myPos.x));
  });

  // 지형 높이 계산 (부둣가 / 모래언덕 / 갯바위 위로 캐릭터가 자연스럽게 걸어 올라감)
  const getGroundOffset = (x) => {
    if (x <= 425) return -18;
    if (x >= 1040) return -28;
    if (x >= 460 && x <= 1020) return -Math.sin(((x - 460) / 560) * Math.PI) * 14;
    return 0;
  };

  let lastT = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; const t = now / 1000;

    if (Math.abs(joyVec.x) > 0.08) {
      const nx = myPos.x + joyVec.x * 210 * dt;
      if (isWalkable(nx, 420)) myPos.x = nx;
      myPos.dir = joyVec.x >= 0 ? 1 : -1;
      myPos.walkPhase += dt * 11;
      onZoneChange(getZoneAt(myPos.x));
    } else myPos.walkPhase = 0;

    const vw = canvas.clientWidth, vh = canvas.clientHeight;
    const camX = Math.max(0, Math.min(WORLD.width - vw, myPos.x - vw / 2));

    ctx.save(); ctx.clearRect(0, 0, vw, vh); ctx.translate(-camX, 0);
    const waterY = renderCrossSectionWorld(ctx, vw, vh, t, camX, bobberState);

    // 접속 중인 유저들 렌더링
    others.forEach((o, nick) => {
      const mv = Math.abs(o.tx - o.x);
      o.x += (o.tx - o.x) * 0.12;
      o.walkPhase = mv > 1.5 ? o.walkPhase + dt * 11 : 0;
      drawSideChar(ctx, o.x, waterY + getGroundOffset(o.x), o.dir, o.walkPhase, nick, false);
    });
    drawSideChar(ctx, myPos.x, waterY + getGroundOffset(myPos.x), myPos.dir, myPos.walkPhase, myUser.nickname, true);

    // 수면 위 찌 + 바닷속으로 가라앉는 낚싯바늘 연출
    if (bobberState.visible) {
      bobberState.x = myPos.x + myPos.dir * 54;
      bobberState.sink = Math.min(vh * 0.34, bobberState.sink + 95 * dt);
      const bx = bobberState.x, by = waterY + Math.sin(t * 4) * 3;
      const hookY = waterY + bobberState.sink + (bobberState.golden ? Math.sin(t * 20) * 6 : Math.sin(t * 2.5) * 4);

      // 수중 낚싯줄
      ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(myPos.x + myPos.dir * 34, waterY + getGroundOffset(myPos.x) - 36);
      ctx.lineTo(bx, by); ctx.lineTo(bx, hookY); ctx.stroke();

      // 수면 위 찌
      ctx.fillStyle = bobberState.golden ? "#fde047" : "#ef4444";
      ctx.beginPath(); ctx.arc(bx, by, 5, 0, Math.PI * 2); ctx.fill();

      // 바닷속 미끼 & 입질 황금 파동
      if (bobberState.golden) {
        const pulse = (t * 45) % 42;
        ctx.strokeStyle = "rgba(253, 224, 71, 0.85)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(bx, hookY, 8 + pulse, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = bobberState.golden ? "#fde047" : "#f43f5e";
      ctx.beginPath(); cArc(ctx, bx, hookY, 4.5); ctx.fill();
    }
    ctx.restore();
  }
  requestAnimationFrame(frame);
}

function cArc(c, x, y, r) { c.arc(x, y, r, 0, Math.PI * 2); }

function drawSideChar(c, x, groundY, dir, wp, nick, isMe) {
  let h = 0; for (let i = 0; i < nick.length; i++) h = nick.charCodeAt(i) + ((h << 5) - h);
  const col = COLORS[Math.abs(h) % COLORS.length];
  const bob = wp > 0 ? Math.abs(Math.sin(wp)) * 3 : 0;
  const y = groundY - bob;

  c.fillStyle = col; c.beginPath(); c.roundRect(x - 8, y - 22, 16, 20, 6); c.fill();
  c.fillStyle = "#fed7aa"; c.beginPath(); cArc(c, x, y - 30, 9); c.fill();
  c.fillStyle = "#facc15"; c.beginPath(); c.ellipse(x, y - 37, 14, 4, 0, 0, Math.PI * 2); c.fill();

  // 낚싯대
  c.strokeStyle = "#451a03"; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(x + dir * 6, y - 16); c.lineTo(x + dir * 34, y - 36); c.stroke();

  c.font = "bold 10px sans-serif"; const tw = c.measureText(nick).width + 12;
  c.fillStyle = isMe ? "rgba(2,132,199,0.9)" : "rgba(15,23,42,0.75)";
  c.beginPath(); c.roundRect(x - tw / 2, y - 58, tw, 15, 7); c.fill();
  c.fillStyle = "#fff"; c.textAlign = "center"; c.fillText(nick, x, y - 47);
}
