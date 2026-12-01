import { db } from "./firebase-config.js";
import {
  doc, setDoc, deleteDoc, collection, onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getSeaEnvironment } from "./environment.js";
import {
  canvas, ctx, WORLD, isWalkable, getZoneAt, renderTerrainBase, getWorldDrawables
} from "./world-2d.js";

const OUTFITS = [
  { shirt: "#38bdf8", hat: "#fde047" },
  { shirt: "#f472b6", hat: "#fef08a" },
  { shirt: "#34d399", hat: "#fed7aa" },
  { shirt: "#fb923c", hat: "#f8fafc" },
  { shirt: "#a78bfa", hat: "#fde047" }
];

let myUser = null;
let myPos = { x: 230, y: 420, dir: 1, walkPhase: 0, isFishing: false };
let joyVec = { x: 0, y: 0 };
const others = new Map();
let bobberState = { visible: false, x: 0, y: 0, golden: false };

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

    // 1. 내 아바타 조이스틱 이동
    if (Math.hypot(joyVec.x, joyVec.y) > 0.08) {
      const speed = 165 * dt;
      const nx = myPos.x + joyVec.x * speed;
      const ny = myPos.y + joyVec.y * speed;
      if (isWalkable(nx, ny)) {
        myPos.x = nx;
        myPos.y = ny;
      }
      if (Math.abs(joyVec.x) > 0.1) myPos.dir = joyVec.x >= 0 ? 1 : -1;
      myPos.walkPhase += dt * 11;
      onZoneChange(getZoneAt(myPos.x, myPos.y));
    } else {
      myPos.walkPhase = 0;
    }

    // 2. 카메라가 내 아바타를 부드럽게 따라감
    const vw = canvas.clientWidth;
    const vh = canvas.clientHeight;
    const camX = Math.max(0, Math.min(WORLD.width - vw, myPos.x - vw / 2));
    const camY = Math.max(0, Math.min(WORLD.height - vh, myPos.y - vh * 0.58));

    ctx.save();
    ctx.clearRect(0, 0, vw, vh);
    ctx.translate(-camX, -camY);

    // 배경(바다·모래·풀밭·부둣가) 렌더링
    const env = getSeaEnvironment();
    const waterLineY = renderTerrainBase(ctx, timeSec, env);

    // 3. Y-Sorting 깊이 정렬 (등대, 갯바위, 나무, 내 아바타, 다른 유저 아바타)
    const drawables = getWorldDrawables(waterLineY);
    drawables.push({
      sortY: myPos.y,
      draw: (c) => drawCharacter(c, myPos.x, myPos.y, myPos.dir, myPos.walkPhase, myUser.nickname, true)
    });

    others.forEach((o, nick) => {
      const moved = Math.hypot(o.tx - o.x, o.ty - o.y);
      o.x += (o.tx - o.x) * 0.12;
      o.y += (o.ty - o.y) * 0.12;
      o.walkPhase = moved > 1.5 ? o.walkPhase + dt * 10 : 0;
      drawables.push({
        sortY: o.y,
        draw: (c) => drawCharacter(c, o.x, o.y, o.dir, o.walkPhase, nick, false)
      });
    });

    drawables.sort((a, b) => a.sortY - b.sortY);
    drawables.forEach((d) => d.draw(ctx));

    // 4. 물 위에 둥둥 떠 있는 찌 & 파문
    if (bobberState.visible) drawBobber(ctx, bobberState, timeSec);

    ctx.restore();
  }
  requestAnimationFrame(frame);
}

function drawCharacter(c, x, y, dir, walkPhase, nickname, isMe) {
  let hash = 0;
  for (let i = 0; i < nickname.length; i++) hash = nickname.charCodeAt(i) + ((hash << 5) - hash);
  const outfit = OUTFITS[Math.abs(hash) % OUTFITS.length];
  const bounce = walkPhase > 0 ? Math.abs(Math.sin(walkPhase)) * 4 : 0;
  const legSwing = walkPhase > 0 ? Math.sin(walkPhase) * 4 : 0;

  // 발밑 부드러운 그림자
  c.fillStyle = "rgba(15, 23, 42, 0.28)";
  c.beginPath();
  c.ellipse(x, y, 15, 7, 0, 0, Math.PI * 2);
  c.fill();

  const by = y - bounce;
  c.lineWidth = 2;
  c.strokeStyle = "#1e293b";

  // 아장아장 다리
  c.fillStyle = "#1e3a8a";
  c.beginPath();
  c.arc(x - 5, by - 5 + legSwing, 4.5, 0, Math.PI * 2);
  c.arc(x + 5, by - 5 - legSwing, 4.5, 0, Math.PI * 2);
  c.fill();

  // 동글동글 몸통
  c.fillStyle = outfit.shirt;
  c.beginPath();
  c.roundRect(x - 11, by - 25, 22, 19, 8);
  c.fill();
  c.stroke();

  // 머리 & 볼터치 & 눈
  c.fillStyle = "#fed7aa";
  c.beginPath();
  c.arc(x, by - 36, 13, 0, Math.PI * 2);
  c.fill();
  c.stroke();

  const eyeOffsetX = dir * 3;
  c.fillStyle = "#1e293b";
  c.beginPath();
  c.arc(x - 4 + eyeOffsetX, by - 36, 1.8, 0, Math.PI * 2);
  c.arc(x + 4 + eyeOffsetX, by - 36, 1.8, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = "rgba(251, 113, 133, 0.65)";
  c.beginPath();
  c.arc(x - 7 + eyeOffsetX, by - 33, 2.4, 0, Math.PI * 2);
  c.arc(x + 7 + eyeOffsetX, by - 33, 2.4, 0, Math.PI * 2);
  c.fill();

  // 챙 넓은 밀짚 어부 모자
  c.fillStyle = outfit.hat;
  c.beginPath();
  c.ellipse(x, by - 46, 19, 6, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();

  c.beginPath();
  c.arc(x, by - 47, 11, Math.PI, 0);
  c.fill();
  c.stroke();

  // 손에 쥔 낚싯대
  c.strokeStyle = "#78350f";
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(x + dir * 10, by - 18);
  c.lineTo(x + dir * 34, by - 42);
  c.stroke();

  // 머리 위 닉네임 태그
  c.font = "bold 11px sans-serif";
  const tw = c.measureText(nickname).width + 14;
  c.fillStyle = isMe ? "rgba(2, 132, 199, 0.88)" : "rgba(15, 23, 42, 0.72)";
  c.beginPath();
  c.roundRect(x - tw / 2, by - 74, tw, 18, 9);
  c.fill();
  c.fillStyle = "#ffffff";
  c.textAlign = "center";
  c.fillText(nickname, x, by - 61);
}

function drawBobber(c, b, timeSec) {
  const bobY = b.y + Math.sin(timeSec * 4) * 2.5;
  // 동심원 물결 파문
  const ripple = (timeSec * 22) % 24;
  c.strokeStyle = b.golden ? "rgba(253, 224, 71, 0.85)" : "rgba(255, 255, 255, 0.55)";
  c.lineWidth = 1.8;
  c.beginPath();
  c.ellipse(b.x, b.y + 3, 6 + ripple, 3 + ripple * 0.45, 0, 0, Math.PI * 2);
  c.stroke();

  // 빨간/하얀 찌
  c.fillStyle = b.golden ? "#fde047" : "#ef4444";
  c.beginPath();
  c.arc(b.x, bobY, b.golden ? 6.5 : 4.5, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#1e293b";
  c.lineWidth = 1.5;
  c.stroke();
}
