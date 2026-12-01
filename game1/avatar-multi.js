import { db } from "./firebase-config.js";
import { doc, setDoc, deleteDoc, collection, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { canvas, ctx, WORLD, isWalkable, getZoneAt, renderWatercolorWorld } from "./world-2d.js";

const PALETTES = [
  { coat: "#60a5fa", hat: "#fef08a", scarf: "#f87171" },
  { coat: "#f472b6", hat: "#fde68a", scarf: "#38bdf8" },
  { coat: "#34d399", hat: "#fed7aa", scarf: "#fb923c" },
  { coat: "#a78bfa", hat: "#fef9c3", scarf: "#f43f5e" }
];

let myUser = null, myPos = { x: 230, y: 420, dir: 1, walkPhase: 0 }, joyVec = { x: 0, y: 0 };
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
  const push = () => setDoc(myRef, { nickname: myUser.nickname, x: Math.round(myPos.x), y: Math.round(myPos.y), dir: myPos.dir, lastSeen: Date.now() });
  push(); setInterval(push, 1500);
  window.addEventListener("beforeunload", () => deleteDoc(myRef));

  onSnapshot(collection(db, "west_sea_presence"), (snap) => {
    const now = Date.now(), active = new Set();
    snap.forEach((d) => {
      const data = d.data();
      if (now - (data.lastSeen || 0) > 45000) return;
      active.add(data.nickname);
      if (data.nickname === myUser.nickname) return;
      const p = others.get(data.nickname) || { x: data.x, y: data.y, tx: data.x, ty: data.y, dir: 1, walkPhase: 0 };
      p.tx = data.x; p.ty = data.y; p.dir = data.dir || 1;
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
    if (Math.hypot(joyVec.x, joyVec.y) > 0.08) {
      const nx = myPos.x + joyVec.x * 165 * dt, ny = myPos.y + joyVec.y * 165 * dt;
      if (isWalkable(nx, ny)) { myPos.x = nx; myPos.y = ny; }
      if (Math.abs(joyVec.x) > 0.1) myPos.dir = joyVec.x >= 0 ? 1 : -1;
      myPos.walkPhase += dt * 10;
      onZoneChange(getZoneAt(myPos.x, myPos.y));
    } else myPos.walkPhase = 0;

    const vw = canvas.clientWidth, vh = canvas.clientHeight;
    const camX = Math.max(0, Math.min(WORLD.width - vw, myPos.x - vw / 2));
    const camY = Math.max(0, Math.min(WORLD.height - vh, myPos.y - vh * 0.58));

    ctx.save(); ctx.clearRect(0, 0, vw, vh); ctx.translate(-camX, -camY);
    renderWatercolorWorld(ctx, t, camX, camY);

    const chars = [{ x: myPos.x, y: myPos.y, dir: myPos.dir, wp: myPos.walkPhase, nick: myUser.nickname, isMe: true }];
    others.forEach((o, nick) => {
      const mv = Math.hypot(o.tx - o.x, o.ty - o.y);
      o.x += (o.tx - o.x) * 0.12; o.y += (o.ty - o.y) * 0.12;
      o.walkPhase = mv > 1.5 ? o.walkPhase + dt * 10 : 0;
      chars.push({ x: o.x, y: o.y, dir: o.dir, wp: o.walkPhase, nick, isMe: false });
    });
    chars.sort((a, b) => a.y - b.y);
    chars.forEach((ch) => drawStorybookChar(ctx, ch, t));

    if (bobberState.visible) {
      const by = bobberState.y + Math.sin(t * 4) * 2.5, rp = (t * 20) % 24;
      ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(bobberState.x, bobberState.y + 3, 5 + rp, 2.5 + rp * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = bobberState.golden ? "#fde047" : "#fb7185";
      ctx.beginPath(); ctx.arc(bobberState.x, by, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  requestAnimationFrame(frame);
}

function drawStorybookChar(c, ch, t) {
  let h = 0; for (let i = 0; i < ch.nick.length; i++) h = ch.nick.charCodeAt(i) + ((h << 5) - h);
  const pal = PALETTES[Math.abs(h) % PALETTES.length];
  const bob = ch.wp > 0 ? Math.abs(Math.sin(ch.wp)) * 3.5 : Math.sin(t * 2) * 1;
  const by = ch.y - bob;

  c.fillStyle = "rgba(30,41,59,0.2)"; c.beginPath(); c.ellipse(ch.x, ch.y, 15, 6, 0, 0, Math.PI * 2); c.fill();
  // 동화책 수채화 풍 망토 코트 & 바람에 날리는 머플러
  c.fillStyle = pal.coat; c.beginPath(); c.roundRect(ch.x - 11, by - 26, 22, 20, 9); c.fill();
  c.fillStyle = pal.scarf; c.beginPath();
  c.ellipse(ch.x - ch.dir * (9 + Math.sin(t * 5) * 3), by - 22, 9, 4, -0.2 * ch.dir, 0, Math.PI * 2); c.fill();
  // 얼굴 & 밀짚모자
  c.fillStyle = "#ffedd5"; c.beginPath(); c.arc(ch.x, by - 36, 12, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#334155"; c.beginPath();
  c.arc(ch.x - 3 + ch.dir * 3, by - 36, 1.6, 0, Math.PI * 2);
  c.arc(ch.x + 4 + ch.dir * 3, by - 36, 1.6, 0, Math.PI * 2); c.fill();
  c.fillStyle = pal.hat; c.beginPath(); c.ellipse(ch.x, by - 45, 18, 5.5, 0, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(ch.x, by - 46, 10, Math.PI, 0); c.fill();

  c.font = "bold 11px sans-serif"; const tw = c.measureText(ch.nick).width + 14;
  c.fillStyle = ch.isMe ? "rgba(14,165,233,0.85)" : "rgba(51,65,85,0.75)";
  c.beginPath(); c.roundRect(ch.x - tw / 2, by - 72, tw, 18, 9); c.fill();
  c.fillStyle = "#fff"; c.textAlign = "center"; c.fillText(ch.nick, ch.x, by - 59);
}
