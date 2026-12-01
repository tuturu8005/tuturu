import * as THREE from "https://unpkg.com/three@0.160.0/build/three.module.js";
import { db } from "./firebase-config.js";
import { doc, setDoc, deleteDoc, collection, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { scene, camera, renderer, WORLD, isWalkable, getZoneAt, updateHD2DFrame } from "./world-2d.js";

const SPRITE_IDLE = [
  ".....KKKKKK.....","....KHHHHHHK....","...KHHHHHHHHK...","..KRRRRRRRRRRK..",
  ".KHHHHHHHHHHHHK.","..KKKKKKKKKKKK..","...KSSSSSSSSK...","...KSESSSSESK...",
  "...KSSSSSSSSK...","....KKKKKKKK....","...KCCCCCCCCK...","..KSCCCCCCCCSK..",
  "..KSCCCCCCCCSK..","..KKCCCCCCCCKK..","...KPPPPPPPPK...","...KPPPPPPPPK...",
  "...KPPK..KPPK...","...KBBK..KBBK...","....KK....KK...."
];
const OUTFITS = [
  { C: "#0284c7", P: "#1e3a8a", H: "#facc15", R: "#dc2626" },
  { C: "#db2777", P: "#4c1d95", H: "#fef08a", R: "#0284c7" },
  { C: "#059669", P: "#064e3b", H: "#fed7aa", R: "#ea580c" }
];

let myUser = null, myPos = { x: 230, y: 420, dir: 1, walkPhase: 0 }, joyVec = { x: 0, y: 0 };
let mySprite = null, bobberMesh = null;
const others = new Map();

// 2D 월드 좌표(1500x820)를 3D 공간 좌표로 매핑
const to3D = (x, y) => new THREE.Vector3(((x / WORLD.width) - 0.5) * 28, 0.25, ((y / WORLD.height) - 0.5) * 16);

function makeCharTexture(nick) {
  let h = 0; for (let i = 0; i < nick.length; i++) h = nick.charCodeAt(i) + ((h << 5) - h);
  const pal = OUTFITS[Math.abs(h) % OUTFITS.length];
  const colors = { K: "#18181b", S: "#fed7aa", E: "#18181b", B: "#451a03", H: pal.H, R: pal.R, C: pal.C, P: pal.P };
  const c = document.createElement("canvas"); c.width = 64; c.height = 80;
  const g = c.getContext("2d");
  g.font = "bold 11px sans-serif"; g.fillStyle = "rgba(15,23,42,0.75)";
  g.beginPath(); g.roundRect(4, 2, 56, 15, 7); g.fill();
  g.fillStyle = "#fff"; g.textAlign = "center"; g.fillText(nick.slice(0, 6), 32, 13);
  for (let r = 0; r < SPRITE_IDLE.length; r++) {
    for (let col = 0; col < 16; col++) {
      const ch = SPRITE_IDLE[r][col];
      if (ch !== "." && colors[ch]) { g.fillStyle = colors[ch]; g.fillRect(8 + col * 3, 20 + r * 3, 3, 3); }
    }
  }
  const tex = new THREE.CanvasTexture(c); tex.magFilter = THREE.NearestFilter; return tex;
}

export function setBobberState(visible, x = 0, y = 0, golden = false) {
  if (!bobberMesh) return;
  bobberMesh.visible = visible;
  const p = to3D(x, y);
  bobberMesh.position.set(p.x, 0.05, p.z);
  bobberMesh.material.color.setHex(golden ? 0xfde047 : 0xef4444);
}
export function getMyPosition() { return myPos; }

export function initAvatarAndJoystick(user, onZoneChange) {
  myUser = user;
  mySprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeCharTexture(user.nickname), transparent: true }));
  mySprite.center.set(0.5, 0); mySprite.scale.set(1.6, 2.0, 1);
  scene.add(mySprite);

  bobberMesh = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  bobberMesh.visible = false; scene.add(bobberMesh);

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
      let sp = others.get(data.nickname);
      if (!sp) {
        sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeCharTexture(data.nickname), transparent: true }));
        sp.center.set(0.5, 0); sp.scale.set(1.6, 2.0, 1); scene.add(sp);
        others.set(data.nickname, sp);
      }
      sp.userData.target = to3D(data.x, data.y);
    });
    for (const [k, sp] of others.entries()) if (!active.has(k)) { scene.remove(sp); others.delete(k); }
    document.getElementById("online-count").textContent = Math.max(1, active.size);
    onZoneChange(getZoneAt(myPos.x, myPos.y));
  });

  let lastT = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; const t = now / 1000;
    updateHD2DFrame(t);

    if (Math.hypot(joyVec.x, joyVec.y) > 0.08) {
      const nx = myPos.x + joyVec.x * 165 * dt, ny = myPos.y + joyVec.y * 165 * dt;
      if (isWalkable(nx, ny)) { myPos.x = nx; myPos.y = ny; }
      myPos.walkPhase += dt * 12;
      onZoneChange(getZoneAt(myPos.x, myPos.y));
    } else myPos.walkPhase = 0;

    const p3 = to3D(myPos.x, myPos.y);
    mySprite.position.set(p3.x, 0.2 + (myPos.walkPhase > 0 ? Math.abs(Math.sin(myPos.walkPhase)) * 0.12 : 0), p3.z);
    others.forEach((sp) => { if (sp.userData.target) sp.position.lerp(sp.userData.target, 0.12); });

    camera.position.x += (p3.x - camera.position.x) * 0.08;
    camera.position.z += (p3.z + 9.5 - camera.position.z) * 0.08;
    camera.lookAt(camera.position.x, 0.5, camera.position.z - 9.5);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
