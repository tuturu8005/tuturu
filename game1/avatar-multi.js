import { db } from "./firebase-config.js";
import { doc, setDoc, deleteDoc, collection, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { canvas, ctx, WORLD, isWalkable, getZoneAt, worldToGrid, isoProject, renderDioramaBase } from "./world-2d.js";

const COLORS = ["#0284c7", "#db2777", "#059669", "#ea580c", "#7c3aed"];
let myUser = null, myPos = { x: 260, y: 310, walkPhase: 0 }, joyVec = { x: 0, y: 0 };
const others = new Map();
let bobberState = { visible: false, x: 0, y: 0, golden: false };

export function setBobberState(visible, x = 0, y = 0, golden = false) { bobberState = { visible, x, y, golden }; }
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
  const push = () => setDoc(myRef, { nickname: myUser.nickname, x: Math.round(myPos.x), y: Math.round(myPos.y), lastSeen: Date.now() });
  push(); setInterval(push, 1500);
  window.addEventListener("beforeunload", () => deleteDoc(myRef));

  onSnapshot(collection(db, "west_sea_presence"), (snap) => {
    const now = Date.now(), active = new Set();
    snap.forEach((d) => {
      const data = d.data();
      if (now - (data.lastSeen || 0) > 45000) return;
      active.add(data.nickname);
      if (data.nickname === myUser.nickname) return;
      const p = others.get(data.nickname) || { x: data.x, y: data.y, tx: data.x, ty: data.y, walkPhase: 0 };
      p.tx = data.x; p.ty = data.y;
      others.set(data.nickname, p);
    });
    for (const k of others.keys()) if (!active.has(k)) others.delete(k);
    document.getElementById("online-count").textContent = Math.max(1, active.size);
    onZoneChange(getZoneAt(myPos.x, myPos.y));
  });

  let lastT = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; const t = now / 1000;

    // 아이소메트릭 방향에 맞춘 직관적 조이스틱 이동
    if (Math.hypot(joyVec.x, joyVec.y) > 0.08) {
      const isoDx = (joyVec.x + joyVec.y) * 145 * dt;
      const isoDy = (joyVec.y - joyVec.x) * 145 * dt;
      if (isWalkable(myPos.x + isoDx, myPos.y)) myPos.x += isoDx;
      if (isWalkable(myPos.x, myPos.y + isoDy)) myPos.y += isoDy;
      myPos.walkPhase += dt * 11;
      onZoneChange(getZoneAt(myPos.x, myPos.y));
    } else myPos.walkPhase = 0;

    const vw = canvas.clientWidth, vh = canvas.clientHeight;
    ctx.clearRect(0, 0, vw, vh);

    const myG = worldToGrid(myPos.x, myPos.y);
    const camOffset = { x: (myG.gx - myG.gy) * 14, y: (myG.gx + myG.gy - 11) * 7 };
    const { cx, cy } = renderDioramaBase(ctx, vw, vh, t, camOffset);

    // 깊이 정렬(gx + gy) 오브젝트 리스트 (등대 + 나무 + 모든 플레이어)
    const items = [
      { depth: 2.2, draw: () => drawIsoLighthouse(ctx, isoProject(1.2, 1.0, 24, cx, cy)) },
      { depth: 13.5, draw: () => drawIsoTree(ctx, isoProject(2.2, 11.5, 29, cx, cy)) },
      { depth: 18.5, draw: () => drawIsoTree(ctx, isoProject(7.2, 11.5, 29, cx, cy)) },
      { depth: 22.5, draw: () => drawIsoTree(ctx, isoProject(11.2, 11.5, 29, cx, cy)) }
    ];

    const addPlayer = (x, y, wp, nick, isMe) => {
      const g = worldToGrid(x, y);
      const pt = isoProject(g.gx, g.gy, 24, cx, cy);
      items.push({ depth: g.gx + g.gy, draw: () => drawDioramaChar(ctx, pt.sx, pt.sy, wp, nick, isMe) });
    };
    addPlayer(myPos.x, myPos.y, myPos.walkPhase, myUser.nickname, true);
    others.forEach((o, nick) => {
      const mv = Math.hypot(o.tx - o.x, o.ty - o.y);
      o.x += (o.tx - o.x) * 0.12; o.y += (o.ty - o.y) * 0.12;
      o.walkPhase = mv > 1.5 ? o.walkPhase + dt * 11 : 0;
      addPlayer(o.x, o.y, o.walkPhase, nick, false);
    });

    items.sort((a, b) => a.depth - b.depth);
    items.forEach((it) => it.draw());

    if (bobberState.visible) {
      const bg = worldToGrid(bobberState.x, bobberState.y);
      const bp = isoProject(bg.gx, bg.gy, 18 + Math.sin(t * 4) * 2, cx, cy);
      ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(bp.sx, bp.sy + 3, 6 + ((t * 18) % 18), 3 + ((t * 9) % 9), 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = bobberState.golden ? "#fde047" : "#ef4444";
      ctx.beginPath(); ctx.arc(bp.sx, bp.sy, 4.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  requestAnimationFrame(frame);
}

function drawDioramaChar(c, sx, sy, wp, nick, isMe) {
  let h = 0; for (let i = 0; i < nick.length; i++) h = nick.charCodeAt(i) + ((h << 5) - h);
  const col = COLORS[Math.abs(h) % COLORS.length];
  const hop = wp > 0 ? Math.abs(Math.sin(wp)) * 4 : 0;
  const y = sy - hop;

  c.fillStyle = "rgba(15,23,42,0.35)"; c.beginPath(); c.ellipse(sx, sy + 11, 10, 5, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = col; c.beginPath(); c.roundRect(sx - 7, y - 12, 14, 18, 5); c.fill();
  c.fillStyle = "#fed7aa"; c.beginPath(); c.arc(sx, y - 19, 8, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#facc15"; c.beginPath(); c.ellipse(sx, y - 25, 12, 4, 0, 0, Math.PI * 2); c.fill();

  c.font = "bold 10px sans-serif"; const tw = c.measureText(nick).width + 12;
  c.fillStyle = isMe ? "rgba(2,132,199,0.9)" : "rgba(15,23,42,0.75)";
  c.beginPath(); c.roundRect(sx - tw / 2, y - 47, tw, 15, 7); c.fill();
  c.fillStyle = "#fff"; c.textAlign = "center"; c.fillText(nick, sx, y - 36);
}

function drawIsoLighthouse(c, pt) {
  ["#ef4444", "#fff", "#ef4444", "#fff"].forEach((col, i) => {
    c.fillStyle = col; c.fillRect(pt.sx - 9 + i * 0.8, pt.sy - 14 * (i + 1) + 8, 18 - i * 1.6, 14);
  });
  c.fillStyle = "#fef08a"; c.beginPath(); c.arc(pt.sx, pt.sy - 54, 6, 0, Math.PI * 2); c.fill();
}

function drawIsoTree(c, pt) {
  c.fillStyle = "#78350f"; c.fillRect(pt.sx - 4, pt.sy - 14, 8, 22);
  c.fillStyle = "#16a34a"; c.beginPath(); c.arc(pt.sx, pt.sy - 24, 15, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#4ade80"; c.beginPath(); c.arc(pt.sx - 4, pt.sy - 29, 9, 0, Math.PI * 2); c.fill();
}
