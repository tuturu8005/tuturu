import { db } from "./firebase-config.js";
import { doc, setDoc, deleteDoc, collection, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { canvas, ctx, WORLD, isWalkable, getZoneAt, renderFirstPersonSea } from "./world-2d.js";

let myUser = null, myPos = { x: 750, y: 420 }, joyVec = { x: 0, y: 0 };
const others = new Map();
let bobberState = { visible: false, golden: false };

export function setBobberState(visible, _x = 0, _y = 0, golden = false) {
  bobberState = { visible, golden };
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
  const push = () => setDoc(myRef, { nickname: myUser.nickname, x: Math.round(myPos.x), y: 420, lastSeen: Date.now() });
  push(); setInterval(push, 1500);
  window.addEventListener("beforeunload", () => deleteDoc(myRef));

  onSnapshot(collection(db, "west_sea_presence"), (snap) => {
    const now = Date.now(), active = new Set();
    snap.forEach((d) => {
      const data = d.data();
      if (now - (data.lastSeen || 0) > 45000) return;
      active.add(data.nickname);
      if (data.nickname !== myUser.nickname) others.set(data.nickname, data.x || 750);
    });
    for (const k of others.keys()) if (!active.has(k)) others.delete(k);
    document.getElementById("online-count").textContent = Math.max(1, active.size);
    onZoneChange(getZoneAt(myPos.x));
  });

  let lastT = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; const t = now / 1000;

    if (Math.abs(joyVec.x) > 0.08) {
      const nx = myPos.x + joyVec.x * 320 * dt;
      if (isWalkable(nx, 420)) myPos.x = nx;
      onZoneChange(getZoneAt(myPos.x));
    }

    const vw = canvas.clientWidth, vh = canvas.clientHeight;
    ctx.clearRect(0, 0, vw, vh);

    // 1. 1인칭 서해 파노라마 배경 렌더링
    renderFirstPersonSea(ctx, vw, vh, t, myPos.x);

    // 2. 난간 라인에 함께 서 있는 다른 유저 실루엣 & 닉네임
    others.forEach((ox, nick) => {
      const sx = vw * 0.5 + (ox - myPos.x) * 0.55;
      if (sx < -40 || sx > vw + 40) return;
      const sy = vh * 0.84;
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.beginPath(); ctx.arc(sx, sy - 24, 9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.roundRect(sx - 11, sy - 14, 22, 22, 6); ctx.fill();
      ctx.font = "bold 10px sans-serif"; ctx.fillStyle = "#e0f2fe"; ctx.textAlign = "center";
      ctx.fillText(nick, sx, sy - 38);
    });

    // 3. 수면 위 찌 & 동심원 물결
    const tipX = vw * 0.54 + Math.sin(t * 1.5) * 4 + joyVec.x * 24;
    const tipY = vh * 0.52 + (bobberState.golden ? Math.sin(t * 18) * 6 : Math.sin(t * 2.5) * 3);
    const bobX = vw * 0.5 + joyVec.x * 18;
    const bobY = vh * 0.58 + (bobberState.golden ? Math.sin(t * 22) * 7 : Math.sin(t * 3.5) * 3);

    if (bobberState.visible) {
      const rp = (t * 24) % 34;
      ctx.strokeStyle = bobberState.golden ? "rgba(253,224,71,0.9)" : "rgba(255,255,255,0.65)";
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(bobX, bobY + 4, 8 + rp, 3 + rp * 0.35, 0, 0, Math.PI * 2); ctx.stroke();

      // 찌 본체
      ctx.fillStyle = bobberState.golden ? "#fde047" : "#ef4444";
      ctx.beginPath(); ctx.arc(bobX, bobY, bobberState.golden ? 8 : 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(bobX, bobY + 3, 4, 0, Math.PI); ctx.fill();

      // 낚싯대 끝 -> 찌까지 이어지는 팽팽한 낚싯줄
      ctx.strokeStyle = "rgba(255,255,255,0.72)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.quadraticCurveTo((tipX + bobX) * 0.5, Math.max(tipY, bobY) + (bobberState.golden ? 4 : 26), bobX, bobY - 3);
      ctx.stroke();
    }

    // 4. 화면 우측 하단에서 뻗어 나오는 1인칭 입체 카본 낚싯대 & 스피닝 릴
    const rodBaseX = vw * 0.78, rodBaseY = vh * 1.02;
    ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 10; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(rodBaseX, rodBaseY); ctx.quadraticCurveTo(vw * 0.65, vh * 0.76, tipX, tipY); ctx.stroke();

    ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(rodBaseX - 3, rodBaseY); ctx.quadraticCurveTo(vw * 0.65 - 2, vh * 0.76, tipX, tipY); ctx.stroke();

    // 스피닝 릴 몸체 & 손잡이
    ctx.fillStyle = "#334155";
    ctx.beginPath(); ctx.arc(vw * 0.71, vh * 0.87, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fde047";
    ctx.beginPath(); ctx.arc(vw * 0.71, vh * 0.87, 7, 0, Math.PI * 2); ctx.fill();
  }
  requestAnimationFrame(frame);
}
