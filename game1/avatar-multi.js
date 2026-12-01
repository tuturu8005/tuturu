import { db } from "./firebase-config.js";
import {
  doc, setDoc, deleteDoc, collection, onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getSeaEnvironment } from "./environment.js";
import {
  canvas, ctx, WORLD, isWalkable, getZoneAt, renderTerrainBase, getWorldDrawables
} from "./world-2d.js";

// 16x22 정통 픽셀 아트 캐릭터 도트 매트릭스
// .:투명, K:외곽선, H:모자밝음, R:모자띠, S:피부, E:눈, C:상의, P:바지, B:신발
const SPRITE_IDLE = [
  ".....KKKKKK.....",
  "....KHHHHHHK....",
  "...KHHHHHHHHK...",
  "..KRRRRRRRRRRK..",
  ".KHHHHHHHHHHHHK.",
  "..KKKKKKKKKKKK..",
  "...KSSSSSSSSK...",
  "...KSESSSSESK...",
  "...KSSSSSSSSK...",
  "....KKKKKKKK....",
  "...KCCCCCCCCK...",
  "..KSCCCCCCCCSK..",
  "..KSCCCCCCCCSK..",
  "..KKCCCCCCCCKK..",
  "...KPPPPPPPPK...",
  "...KPPPPPPPPK...",
  "...KPPK..KPPK...",
  "...KBBK..KBBK...",
  "....KK....KK...."
];

const SPRITE_WALK = [
  ".....KKKKKK.....",
  "....KHHHHHHK....",
  "...KHHHHHHHHK...",
  "..KRRRRRRRRRRK..",
  ".KHHHHHHHHHHHHK.",
  "..KKKKKKKKKKKK..",
  "...KSSSSSSSSK...",
  "...KSESSSSESK...",
  "...KSSSSSSSSK...",
  "....KKKKKKKK....",
  "...KCCCCCCCCK...",
  "..KSCCCCCCCCSK..",
  "..KKCCCCCCCCKK..",
  "...KPPPPPPPPK...",
  "..KPPPK..KPPPK..",
  "..KBBK....KBBK..",
  "...KK......KK..."
];

const OUTFITS = [
  { C: "#0284c7", P: "#1e3a8a", H: "#facc15", R: "#dc2626" },
  { C: "#db2777", P: "#4c1d95", H: "#fef08a", R: "#0284c7" },
  { C: "#059669", P: "#064e3b", H: "#fed7aa", R: "#ea580c" },
  { C: "#ea580c", P: "#7c2d12", H: "#f8fafc", R: "#2563eb" },
  { C: "#7c3aed", P: "#312e81", H: "#fde047", R: "#16a34a" }
];

const spriteCache = new Map();
let myUser = null;
let myPos = { x: 230, y: 420, dir: 1, walkPhase: 0 };
let joyVec = { x: 0, y: 0 };
const others = new Map();
let bobberState = { visible: false, x: 0, y: 0, golden: false };

function getPixelSprite(outfitIdx, isWalk) {
  const key = `${outfitIdx}_${isWalk ? 1 : 0}`;
  if (spriteCache.has(key)) return spriteCache.get(key);

  const pal = OUTFITS[outfitIdx % OUTFITS.length];
  const colors = {
    K: "#18181b", S: "#fed7aa", E: "#18181b", B: "#451a03",
    H: pal.H, R: pal.R, C: pal.C, P: pal.P
  };

  const rows = isWalk ? SPRITE_WALK : SPRITE_IDLE;
  const scale = 3; // 1도트 = 3x3px (선명한 도트 질감)
  const off = document.createElement("canvas");
  off.width = 16 * scale;
  off.height = rows.length * scale;
  const oc = off.getContext("2d");

  for (let r = 0; r < rows.length; r++) {
    for (let col = 0; col < 16; col++) {
      const ch = rows[r][col];
      if (ch !== "." && colors[ch]) {
        oc.fillStyle = colors[ch];
        oc.fillRect(col * scale, r * scale, scale, scale);
      }
    }
  }
  spriteCache.set(key, off);
  return off;
}

export function setBobberState(visible, x = 0, y = 0, golden = false) {
  bobberState = { visible, x, y, golden };
}

export function getMyPosition() {
  return myPos;
}

export function initAvatarAndJoystick(user, onZoneChange) {
  myUser = user;
  setupJoystick();
  syncMultiplayer(onZoneChange);
  startLoop(onZoneChange);
}

function setupJoystick() {
  const base = document.getElementById("joystick-base");
  const stick = document.getElementById("joystick-stick");
  let dragging = false;
  const maxR = 36;

  const updateStick = (cx, cy) => {
    const r = base.getBoundingClientRect();
    const dx = cx - (r.left + r.width / 2);
    const dy = cy - (r.top + r.height / 2);
    const dist = Math.min(maxR, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    const sx = Math.cos(ang) * dist;
    const sy = Math.sin(ang) * dist;
    stick.style.transform = `translate(${sx}px, ${sy}px)`;
    joyVec = { x: sx / maxR, y: sy / maxR };
  };

  base.addEventListener("pointerdown", (e) => {
    dragging = true;
    base.setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
  });
  base.addEventListener("pointermove", (e) => { if (dragging) updateStick(e.clientX, e.clientY); });
  const reset = () => { dragging = false; stick.style.transform = "translate(0,0)"; joyVec = { x: 0, y: 0 }; };
  base.addEventListener("pointerup", reset);
  base.addEventListener("pointercancel", reset);
}

function syncMultiplayer(onZoneChange) {
  const myRef = doc(db, "west_sea_presence", myUser.nickname);
  const pushPos = () => setDoc(myRef, {
    nickname: myUser.nickname,
    x: Math.round(myPos.x),
    y: Math.round(myPos.y),
    dir: myPos.dir,
    lastSeen: Date.now()
  });
  pushPos();
  setInterval(pushPos, 1500);
  window.addEventListener("beforeunload", () => deleteDoc(myRef));

  onSnapshot(collection(db, "west_sea_presence"), (snap) => {
    const now = Date.now();
    const active = new Set();
    snap.forEach((d) => {
      const data = d.data();
      if (now - (data.lastSeen || 0) > 45000) return;
      active.add(data.nickname);
      if (data.nickname === myUser.nickname) return;

      const prev = others.get(data.nickname) || { x: data.x, y: data.y, tx: data.x, ty: data.y, dir: 1, walkPhase: 0 };
      prev.tx = data.x;
      prev.ty = data.y;
      prev.dir = data.dir || 1;
      others.set(data.nickname, prev);
    });

    for (const k of others.keys()) {
      if (!active.has(k)) others.delete(k);
    }
    document.getElementById("online-count").textContent = Math.max(1, active.size);
    onZoneChange(getZoneAt(myPos.x, myPos.y));
  });
}

function startLoop(onZoneChange) {
  let lastT = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    const timeSec = now / 1000;

    if (Math.hypot(joyVec.x, joyVec.y) > 0.08) {
      const speed = 165 * dt;
      const nx = myPos.x + joyVec.x * speed;
      const ny = myPos.y + joyVec.y * speed;
      if (isWalkable(nx, ny)) {
        myPos.x = nx;
        myPos.y = ny;
      }
      if (Math.abs(joyVec.x) > 0.1) myPos.dir = joyVec.x >= 0 ? 1 : -1;
      myPos.walkPhase += dt * 9;
      onZoneChange(getZoneAt(myPos.x, myPos.y));
    } else {
      myPos.walkPhase = 0;
    }

    const vw = canvas.clientWidth;
    const vh = canvas.clientHeight;
    const camX = Math.max(0, Math.min(WORLD.width - vw, myPos.x - vw / 2));
    const camY = Math.max(0, Math.min(WORLD.height - vh, myPos.y - vh * 0.58));

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, vw, vh);
    ctx.translate(-camX, -camY);

    const env = getSeaEnvironment();
    renderTerrainBase(ctx, timeSec, env, camX, camY);

    const drawables = getWorldDrawables();
    drawables.push({
      sortY: myPos.y,
      draw: (c) => drawPixelCharacter(c, myPos.x, myPos.y, myPos.dir, myPos.walkPhase, myUser.nickname, true)
    });

    others.forEach((o, nick) => {
      const moved = Math.hypot(o.tx - o.x, o.ty - o.y);
      o.x += (o.tx - o.x) * 0.12;
      o.y += (o.ty - o.y) * 0.12;
      o.walkPhase = moved > 1.5 ? o.walkPhase + dt * 9 : 0;
      drawables.push({
        sortY: o.y,
        draw: (c) => drawPixelCharacter(c, o.x, o.y, o.dir, o.walkPhase, nick, false)
      });
    });

    drawables.sort((a, b) => a.sortY - b.sortY);
    drawables.forEach((d) => d.draw(ctx));

    if (bobberState.visible) drawPixelBobber(ctx, bobberState, timeSec);

    ctx.restore();
  }
  requestAnimationFrame(frame);
}

function drawPixelCharacter(c, x, y, dir, walkPhase, nickname, isMe) {
  let hash = 0;
  for (let i = 0; i < nickname.length; i++) hash = nickname.charCodeAt(i) + ((hash << 5) - hash);
  const outfitIdx = Math.abs(hash) % OUTFITS.length;
  const isWalkFrame = walkPhase > 0 && Math.floor(walkPhase) % 2 === 
