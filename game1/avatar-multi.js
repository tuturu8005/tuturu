import * as THREE from "https://unpkg.com/three@0.160.0/build/three.module.js";
import { db } from "./firebase-config.js";
import {
  doc, setDoc, deleteDoc, collection, onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { scene, camera, renderer, getZoneAt } from "./world-3d.js";

const PALETTE = [0x38bdf8, 0xf472b6, 0xfacc15, 0xa78bfa, 0x34d399, 0xfb7185];
let myAvatar = null;
let myUser = null;
let joyVec = { x: 0, z: 0 };
const otherAvatars = new Map();

export function createAvatarMesh(nickname, isMe) {
  const group = new THREE.Group();
  let hash = 0;
  for (let i = 0; i < nickname.length; i++) hash = nickname.charCodeAt(i) + ((hash << 5) - hash);
  const clothColor = PALETTE[Math.abs(hash) % PALETTE.length];

  // 몸통 (동글동글 동물의 숲 비율)
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.36, 0.42, 6, 12),
    new THREE.MeshStandardMaterial({ color: clothColor })
  );
  body.position.y = 0.65;
  body.castShadow = true;

  // 머리
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 14, 14),
    new THREE.MeshStandardMaterial({ color: 0xfed7aa })
  );
  head.position.y = 1.32;
  head.castShadow = true;

  // 어부/밀짚 모자
  const hatBrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.62, 0.08, 14),
    new THREE.MeshStandardMaterial({ color: isMe ? 0xfde047 : 0xe2e8f0 })
  );
  hatBrim.position.y = 1.66;
  const hatTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.4, 0.28, 14),
    new THREE.MeshStandardMaterial({ color: isMe ? 0xeab308 : 0x94a3b8 })
  );
  hatTop.position.y = 1.8;

  // 낚싯대
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.05, 1.8, 6),
    new THREE.MeshStandardMaterial({ color: 0x78350f })
  );
  rod.position.set(0.45, 1.2, -0.4);
  rod.rotation.x = -Math.PI / 4;

  // 닉네임 이름표 스프라이트
  const label = makeNameSprite(nickname, isMe);
  label.position.y = 2.35;

  group.add(body, head, hatBrim, hatTop, rod, label);
  return group;
}

function makeNameSprite(text, isMe) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = isMe ? "rgba(2, 132, 199, 0.85)" : "rgba(15, 23, 42, 0.75)";
  ctx.beginPath();
  ctx.roundRect(28, 12, 200, 40, 20);
  ctx.fill();
  ctx.font = "bold 24px sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.fillText(text, 128, 40);

  const tex = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sprite.scale.set(2.4, 0.6, 1);
  return sprite;
}

export function initAvatarAndJoystick(user, onZoneChange) {
  myUser = user;
  myAvatar = createAvatarMesh(user.nickname, true);
  // 뿅 떨어지지 않고 부둣가 선착장 입구에서 시작!
  myAvatar.position.set(-9, 0.35, 1.2);
  scene.add(myAvatar);

  setupJoystick();
  syncMultiplayer(onZoneChange);
  startRenderLoop(onZoneChange);
}

function setupJoystick() {
  const base = document.getElementById("joystick-base");
  const stick = document.getElementById("joystick-stick");
  let dragging = false;
  const maxR = 36;

  const updateStick = (clientX, clientY) => {
    const rect = base.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const dist = Math.min(maxR, Math.hypot(dx, dy));
    const angle = Math.atan2(dy, dx);
    const sx = Math.cos(angle) * dist;
    const sy = Math.sin(angle) * dist;
    stick.style.transform = `translate(${sx}px, ${sy}px)`;
    joyVec.x = sx / maxR;
    joyVec.z = sy / maxR;
  };

  base.addEventListener("pointerdown", (e) => {
    dragging = true;
    base.setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
  });
  base.addEventListener("pointermove", (e) => { if (dragging) updateStick(e.clientX, e.clientY); });
  const resetStick = () => {
    dragging = false;
    stick.style.transform = "translate(0px, 0px)";
    joyVec = { x: 0, z: 0 };
  };
  base.addEventListener("pointerup", resetStick);
  base.addEventListener("pointercancel", resetStick);
}

function isWalkable(x, z) {
  if (x < -12.5 || x > 12.5 || z > 5.5) return false;
  // 부둣가 나무 데크 위 (-11.2 ~ -6.8, z >= -5.6)
  if (x >= -11.0 && x <= -7.0 && z >= -5.4) return true;
  // 바위치기 갯바위 지대 (x >= 6.4, z >= -4.2)
  if (x >= 6.4 && x <= 12.2 && z >= -4.0) return true;
  // 일반 모래사장 (z >= -2.1)
  return z >= -2.1;
}

function syncMultiplayer(onZoneChange) {
  const myRef = doc(db, "west_sea_presence", myUser.nickname);
  const pushPos = () => setDoc(myRef, {
    nickname: myUser.nickname,
    x: Number(myAvatar.position.x.toFixed(2)),
    z: Number(myAvatar.position.z.toFixed(2)),
    lastSeen: Date.now()
  });
  pushPos();
  setInterval(pushPos, 1500);
  window.addEventListener("beforeunload", () => deleteDoc(myRef));

  onSnapshot(collection(db, "west_sea_presence"), (snap) => {
    const now = Date.now();
    const activeIds = new Set();
    snap.forEach((d) => {
      const data = d.data();
      if (now - (data.lastSeen || 0) > 45000) return;
      activeIds.add(data.nickname);
      if (data.nickname === myUser.nickname) return;

      let mesh = otherAvatars.get(data.nickname);
      if (!mesh) {
        mesh = createAvatarMesh(data.nickname, false);
        scene.add(mesh);
        otherAvatars.set(data.nickname, mesh);
      }
      mesh.userData.targetPos = new THREE.Vector3(data.x || 0, 0.25, data.z || 0);
    });

    for (const [nick, mesh] of otherAvatars.entries()) {
      if (!activeIds.has(nick)) {
        scene.remove(mesh);
        otherAvatars.delete(nick);
      }
    }
    document.getElementById("online-count").textContent = Math.max(1, activeIds.size);
    onZoneChange(getZoneAt(myAvatar.position.x, myAvatar.position.z));
  });
}

function startRenderLoop(onZoneChange) {
  let walkCycle = 0;
  function animate() {
    requestAnimationFrame(animate);

    if (Math.hypot(joyVec.x, joyVec.z) > 0.08) {
      const speed = 0.085;
      const nx = myAvatar.position.x + joyVec.x * speed;
      const nz = myAvatar.position.z + joyVec.z * speed;
      if (isWalkable(nx, nz)) {
        myAvatar.position.x = nx;
        myAvatar.position.z = nz;
        myAvatar.position.y = (nx <= -6.8 && nz <= -1.5) ? 0.35 : (nx >= 6.4 && nz <= -1.0 ? 0.45 : 0.1);
      }
      myAvatar.rotation.y = Math.atan2(joyVec.x, joyVec.z);
      walkCycle += 0.22;
      myAvatar.children[0].position.y = 0.65 + Math.abs(Math.sin(walkCycle)) * 0.08;
      onZoneChange(getZoneAt(myAvatar.position.x, myAvatar.position.z));
    }

    // 다른 유저 부드럽게 보간 이동
    otherAvatars.forEach((mesh) => {
      if (mesh.userData.targetPos) mesh.position.lerp(mesh.userData.targetPos, 0.12);
    });

    // 카메라 부드럽게 내 아바타 추적
    camera.position.x += (myAvatar.position.x - camera.position.x) * 0.08;
    camera.position.z += (myAvatar.position.z + 15 - camera.position.z) * 0.08;
    camera.lookAt(camera.position.x, 0, camera.position.z - 15);

    renderer.render(scene, camera);
  }
  animate();
}

export function getMyPosition() {
  return myAvatar ? myAvatar.position : { x: -9, y: 0.35, z: 1.2 };
}
