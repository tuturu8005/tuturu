import { db } from "./firebase-config.js";
import { doc, setDoc, deleteDoc, collection, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getSeaEnvironment } from "./environment.js";
import { canvas, ctx, WORLD, isWalkable, getZoneAt, renderTerrainBase, getWorldDrawables } from "./world-2d.js";

const SPRITE_IDLE = [
  ".....KKKKKK.....","....KHHHHHHK....","...KHHHHHHHHK...","..KRRRRRRRRRRK..",
  ".KHHHHHHHHHHHHK.","..KKKKKKKKKKKK..","...KSSSSSSSSK...","...KSESSSSESK...",
  "...KSSSSSSSSK...","....KKKKKKKK....","...KCCCCCCCCK...","..KSCCCCCCCCSK..",
  "..KSCCCCCCCCSK..","..KKCCCCCCCCKK..","...KPPPPPPPPK...","...KPPPPPPPPK...",
  "...KPPK..KPPK...","...KBBK..KBBK...","....KK....KK...."
];
const SPRITE_WALK = [
  ".....KKKKKK.....","....KHHHHHHK....","...KHHHHHHHHK...","..KRRRRRRRRRRK..",
  ".KHHHHHHHHHHHHK.","..KKKKKKKKKKKK..","...KSSSSSSSSK...","...KSESSSSESK...",
  "...KSSSSSSSSK...","....KKKKKKKK....","...KCCCCCCCCK...","..KSCCCCCCCCSK..",
  "..KKCCCCCCCCKK..","...KPPPPPPPPK...","..KPPPK..KPPPK..","..KBBK....KBBK..","...KK......KK..."
];
const OUTFITS = [
  { C: "#0284c7", P: "#1e3a8a", H: "#facc15", R: "#dc2626" },
  { C: "#db2777", P: "#4c1d95", H: "#fef08a", R: "#0284c7" },
  { C: "#059669", P: "#064e3b", H: "#fed7aa", R: "#ea580c" },
  { C: "#ea580c", P: "#7c2d12", H: "#f8fafc", R: "#2563eb" },
  { C: "#7c3aed", P: "#312e81", H: "#fde047", R: "#16a34a" }
];

const spriteCache = new Map();
let myUser = null, myPos = { x: 230, y: 420, dir: 1, walkPhase: 0 }, joyVec = { x: 0, y: 0 };
const others = new Map();
let bobberState = { visible: false, x: 0, y: 0, golden: false };

function getPixelSprite(idx, isWalk) {
  const key = `${idx}_${isWalk ? 1 : 0}`;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const pal = OUTFITS[idx % OUTFITS.length];
  const colors = { K: "#18181b", S: "#fed7aa", E: "#18181b", B: "#451a03", H: pal.H, R: pal.R, C: pal.C, P: pal.P };
  const rows = isWalk ? SPRITE_WALK : SPRITE_IDLE;
  const off = document.createElement("canvas");
  off.width = 48; off.height = rows.length * 3;
  const oc = off.getContext("2d");
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < 16; c++) {
      const ch = rows[r][c];
      if (ch !== "." && colors[ch]) { oc.fillStyle = colors[ch]; oc.fillRect(c * 3, r * 3, 3, 3); }
    }
  }
  spriteCache.set(key, off);
  return off;
}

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
      myPos.walkPhase += dt * 9;
      onZoneChange(getZoneAt(myPos.x, myPos.y));
    } else myPos.walkPhase = 0;

    const vw = canvas.clientWidth, vh = canvas.clientHeight;
    const camX = Math.max(0, Math.min(WORLD.width - vw, myPos.x - vw / 2));
    const camY = Math.max(0, Math.min(WORLD.height - vh, myPos.y - vh * 0.58));

    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, vw, vh); ctx.translate(-camX, -camY);
    renderTerrainBase(ctx, t, getSeaEnvironment(), camX, camY);

    const list = getWorldDrawables();
    list.push({ sortY: myPos.y, draw: (c) => drawChar(c, myPos.x, myPos.y, myPos.dir, myPos.walkPhase, myUser.nickname, true) });
    others.forEach((o, nick) => {
      const mv = Math.hypot(o.tx - o.x, o.ty - o.y);
      o.x += (o.tx - o.x) * 0.12; o.y += (o.ty - o.y) * 0.12;
      o.walkPhase = mv > 1.5 ? o.walkPhase + dt * 9 : 0;
      list.push({ sortY: o.y, draw: (c) => drawChar(c, o.x, o.y, o.dir, o.walkPhase, nick, false) });
    });
    list.sort((a, b) => a.sortY - b.sortY);
    list.forEach((d) => d.draw(ctx));
    if (bobberState.visible) drawBobber(ctx, bobberState, t);
    ctx.restore();
  }
  requestAnimationFrame(frame);
}

function drawChar(c, x, y, dir, wp, nick, isMe) {
  let h = 0; for (let i = 0; i < nick.length; i++) h = nick.charCodeAt(i) + ((h << 5) - h);
  const spr = getPixelSprite(Math.abs(h) % OUTFITS.length, wp > 0 && Math.floor(wp) % 2 === 1);
  c.fillStyle = "rgba(15,23,42,0.34)"; c.beginPath(); c.ellipse(x, y, 16, 6, 0, 0, Math.PI * 2); c.fill();
  c.save(); c.translate(Math.round(x), Math.round(y)); c.scale(dir, 1);
  c.drawImage(spr, -spr.width / 2, -spr.height + 2);
  c.fillStyle = "#451a03"; c.fillRect(14, -28, 3, 14);
  c.fillStyle = "#92400e"; c.fillRect(16, -38, 3, 12); c.fillRect(18, -48, 2, 12);
  c.restore();
  c.font = "bold 11px sans-serif"; const tw = c.measureText(nick).width + 14;
  c.fillStyle = isMe ? "rgba(2,132,199,0.9)" : "rgba(15,23,42,0.75)";
  c.beginPath(); c.roundRect(x - tw / 2, y - 74, tw, 18, 9); c.fill();
  c.fillStyle = "#fff"; c.textAlign = "center"; c.fillText(nick, x, y - 61);
}

function drawBobber(c, b, t) {
  const by = Math.round(b.y + Math.sin(t * 4) * 2.5), rp = (t * 22) % 26, bx = Math.round(b.x);
  c.strokeStyle = b.golden ? "rgba(253,224,71,0.9)" : "rgba(255,255,255,0.65)"; c.lineWidth = 1.5;
  c.beginPath(); c.ellipse(b.x, b.y + 3, 6 + rp, 3 + rp * 0.45, 0, 0, Math.PI * 2); c.stroke();
  c.fillStyle = "#18181b"; c.fillRect(bx - 4, by - 4, 9, 9);
  c.fillStyle = b.golden ? "#fde047" : "#ef4444"; c.fillRect(bx - 3, by - 3, 7, 4);
  c.fillStyle = "#fff"; c.fillRect(bx - 3, by + 1, 7, 3);
}
