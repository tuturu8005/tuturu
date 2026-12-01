import * as THREE from "https://unpkg.com/three@0.160.0/build/three.module.js";
import { GLTFLoader } from "https://unpkg.com/three@0.160.0/examples/jsm/loaders/GLTFLoader.js";
import { db } from "./firebase-config.js";
import { doc, setDoc, deleteDoc, collection, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { scene, camera, renderer, WORLD, isWalkable, getZoneAt, updateHD2DFrame } from "./world-2d.js";

// Three.js 공식 호스팅 실제 블렌더 리깅 3D 캐릭터(.glb) 직통 링크
const GLB_URL = "https://threejs.org/examples/models/gltf/RobotExpressive/RobotExpressive.glb";

let myUser = null, myPos = { x: 230, y: 420, dir: 1 }, joyVec = { x: 0, y: 0 };
let myModel = null, myMixer = null, myActions = {}, activeAction = null, bobberMesh = null;
const others = new Map();

const to3D = (x, y) => new THREE.Vector3(((x / WORLD.width) - 0.5) * 28, 0.15, ((y / WORLD.height) - 0.5) * 16);

function makeNameTag(nick) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 64;
  const g = c.getContext("2d");
  g.fillStyle = "rgba(15, 23, 42, 0.78)";
  g.beginPath(); g.roundRect(38, 12, 180, 38, 18); g.fill();
  g.font = "bold 22px sans-serif"; g.fillStyle = "#fff"; g.textAlign = "center";
  g.fillText(nick, 128, 38);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
  sp.scale.set(2.2, 0.55, 1); sp.position.y = 2.6;
  return sp;
}

function playAnim(name) {
  if (!myActions[name] || activeAction === myActions[name]) return;
  if (activeAction) activeAction.fadeOut(0.2);
  activeAction = myActions[name].reset().fadeIn(0.2).play();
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
  const loader = new GLTFLoader();

  // 리얼 3D .glb 모델 로드 & 뼈대 애니메이션 연결
  loader.load(GLB_URL, (gltf) => {
    myModel = gltf.scene;
    myModel.scale.set(0.45, 0.45, 0.45);
    myModel.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    myModel.add(makeNameTag(user.nickname));
    scene.add(myModel);

    myMixer = new THREE.AnimationMixer(myModel);
    gltf.animations.forEach((clip) => { myActions[clip.name] = myMixer.clipAction(clip); });
    playAnim("Idle");
  });

  bobberMesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
  bobberMesh.visible = false; scene.add(bobberMesh);

  // 조이스틱 이벤트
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

  // 멀티 동기화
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
      let other = others.get(data.nickname);
      if (!other) {
        const grp = new THREE.Group();
        grp.add(makeNameTag(data.nickname));
        loader.load(GLB_URL, (g) => { g.scene.scale.set(0.45, 0.45, 0.45); grp.add(g.scene); });
        scene.add(grp);
        other = { grp, target: to3D(data.x, data.y) };
        others.set(data.nickname, other);
      }
      other.target = to3D(data.x, data.y);
    });
    for (const [k, o] of others.entries()) if (!active.has(k)) { scene.remove(o.grp); others.delete(k); }
    document.getElementById("online-count").textContent = Math.max(1, active.size);
    onZoneChange(getZoneAt(myPos.x, myPos.y));
  });

  // 메인 루프
  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;
    updateHD2DFrame(t);
    if (myMixer) myMixer.update(dt);

    const moving = Math.hypot(joyVec.x, joyVec.y) > 0.08;
    if (moving) {
      const nx = myPos.x + joyVec.x * 165 * dt, ny = myPos.y + joyVec.y * 165 * dt;
      if (isWalkable(nx, ny)) { myPos.x = nx; myPos.y = ny; }
      if (myModel) myModel.rotation.y = Math.atan2(joyVec.x, joyVec.y);
      playAnim("Walking");
      onZoneChange(getZoneAt(myPos.x, myPos.y));
    } else {
      playAnim("Idle");
    }

    const p3 = to3D(myPos.x, myPos.y);
    if (myModel) myModel.position.copy(p3);
    others.forEach((o) => o.grp.position.lerp(o.target, 0.12));

    camera.position.x += (p3.x - camera.position.x) * 0.08;
    camera.position.z += (p3.z + 8.5 - camera.position.z) * 0.08;
    camera.lookAt(camera.position.x, 0.6, camera.position.z - 8.5);
    renderer.render(scene, camera);
  }
  frame();
}
