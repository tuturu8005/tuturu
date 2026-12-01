import * as THREE from "https://unpkg.com/three@0.160.0/build/three.module.js";
import { db } from "./firebase-config.js";
import {
  doc, setDoc, deleteDoc, collection, onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { scene, camera, renderer, getZoneAt, updateWorldAnimation } from "./world-3d.js";

const OUTFITS = [
  { shirt: 0x38bdf8, pants: 0x1e3a8a, hat: 0xfde047 },
  { shirt: 0xf472b6, pants: 0x4c1d95, hat: 0xfef08a },
  { shirt: 0x34d399, pants: 0x064e3b, hat: 0xfed7aa },
  { shirt: 0xfb923c, pants: 0x7c2d12, hat: 0xf8fafc },
  { shirt: 0xa78bfa, pants: 0x312e81, hat: 0xfde047 }
];

let myAvatar = null;
let myUser = null;
let joyVec = { x: 0, z: 0 };
const otherAvatars = new Map();

export function createAvatarMesh(nickname, isMe) {
  const group = new THREE.Group();
  let hash = 0;
  for (let i = 0; i < nickname.length; i++) hash = nickname.charCodeAt(i) + ((hash << 5) - hash);
  const style = OUTFITS[Math.abs(hash) % OUTFITS.length];

  const skinMat = new THREE.MeshToonMaterial({ color: 0xfed7aa });
  const shirtMat = new THREE.MeshToonMaterial({ color: style.shirt });
  const pantsMat = new THREE.MeshToonMaterial({ color: style.pants });

  // 상의 + 멜빵/백팩 디테일
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.34, 6, 12), shirtMat);
  torso.position.y = 0.72;
  torso.castShadow = true;

  const backpack = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.36, 0.22),
    new THREE.MeshToonMaterial({ color: 0x92400e })
  );
  backpack.position.set(0, 0.74, -0.28);

  // 아장아장 흔들릴 팔/다리 관절
  const leftLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.22, 4, 8), pantsMat);
  leftLeg.position.set(-0.15, 0.28, 0);
  const rightLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.22, 4, 8), pantsMat);
  rightLeg.position.set(0.15, 0.28, 0);

  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.24, 4, 8), skinMat);
  leftArm.position.set(-0.42, 0.72, 0);
  const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.24, 4, 8), skinMat);
  rightArm.position.set(0.42, 0.72, 0);

  // 동글동글 머리 + 눈 + 볼터치
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 16), skinMat);
  head.position.y = 1.36;
  head.castShadow = true;

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
  eyeL.position.set(-0.14, 1.38, 0.38);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
  eyeR.position.set(0.14, 1.38, 0.38);

  const blushMat = new THREE.MeshBasicMaterial({ color: 0xfb7185 });
  const blushL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), blushMat);
  blushL.scale.set(1.3, 0.7, 0.4);
  blushL.position.set(-0.23, 1.3, 0.35);
  const blushR = blushL.clone();
  blushR.position.x = 0.23;

  // 밀짚 어부 모자 + 리본 띠
  const hatBrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.64, 0.64, 0.07, 16),
    new THREE.MeshToonMaterial({ color: style.hat })
  );
  hatBrim.position.y = 1.68;
  const hatRibbon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.41, 0.41, 0.1, 16),
    new THREE.MeshToonMaterial({ color: 0xef4444 })
  );
  hatRibbon.position.y = 1.74;
  const hatCrown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.4, 0.25, 16),
    new THREE.MeshToonMaterial({ color: style.hat })
  );
  hatCrown.position.y = 1.85;

  // 손에 쥔 낚싯대
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.045, 1.9, 8),
    new THREE.MeshToonMaterial({ color: 0x78350f })
  );
  rod.position.set(0.46, 1.15, 0.45);
  rod.rotation.x = Math.PI / 4;

  const label = makeNameSprite(nickname, isMe);
  label.position.y = 2.4;

  group.userData.limbs = { leftLeg, rightLeg, leftArm, rightArm };
  group.add(
    torso, backpack, leftLeg, rightLeg, leftArm, rightArm,
    head, eyeL, eyeR, blushL, blushR, hatBrim, hatRibbon, hatCrown, rod, label
  );
  return group;
}

function makeNameSprite(text, isMe) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = isMe ? "rgba(2, 132, 199, 0.88)" : "rgba(15, 23, 42, 0.76)";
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
  myAvatar.position.set(-9, 0.35, 1.2); // 부둣가 입구 스폰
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

  const updateStick = (cx, cy) => {
    const r = base.getBoundingClientRect();
    const dx = cx - (r.left + r.width / 2);
    const dy = cy - (r.top + r.height / 2);
    const dist = Math.min(maxR, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    const sx = Math.cos(ang) * dist;
    const sy = Math.sin(ang) * dist;
    stick.style.transform = `translate(${sx}px, ${sy}px)`;
    joyVec = { x: sx / maxR, z: sy / maxR };
  };

  base.addEventListener("pointerdown", (e) => {
    dragging = true;
    base.setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
  });
  base.addEventListener("pointermove", (e) => { if (dragging) updateStick(e.clientX, e.clientY); });
  const reset = () => { dragging = false; stick.style.transform = "translate(0,0)"; joyVec = { x: 0, z: 0 }; };
  base.addEventListener("pointerup", reset);
  base.addEventListener("pointercancel", reset);
}

function isWalkable(x, z) {
  if (x < -12.5 || x > 12.5 || z > 5.5) return false;
  if (x >= -11.0 && x <= -7.0 && z >= -5.4) return true; // 부둣가 데크
  if (x >= 6.4 && x <= 12.2 && z >= -4.0) return true;  // 바위치기 갯바위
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
  const clock = new THREE.Clock();
  let walkPhase = 0;

  function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();
    updateWorldAnimation(t);

    const limbs = myAvatar.userData.limbs;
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
      walkPhase += 0.25;
      limbs.leftLeg.rotation.x = Math.sin(walkPhase) * 0.55;
      limbs.rightLeg.rotation.x = -Math.sin(walkPhase) * 0.55;
      limbs.leftArm.rotation.x = -Math.sin(walkPhase) * 0.45;
      limbs.rightArm.rotation.x = Math.sin(walkPhase) * 0.35;
      onZoneChange(getZoneAt(myAvatar.position.x, myAvatar.position.z));
    } else {
      limbs.leftLeg.rotation.x *= 0.8;
      limbs.rightLeg.rotation.x *= 0.8;
      limbs.leftArm.rotation.x *= 0.8;
      limbs.rightArm.rotation.x *= 0.8;
    }

    otherAvatars.forEach((mesh) => {
      if (mesh.userData.targetPos) mesh.position.lerp(mesh.userData.targetPos, 0.12);
    });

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
