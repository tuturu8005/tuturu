import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { buildAvatarMesh, DEFAULT_AVATAR } from "./avatar-3d.js";
import { buildSwordMesh, getSunInfo } from "./sword-data.js";

export const PIER_BOUNDS = { minX: -10.5, maxX: 10.5, minZ: -3.7, maxZ: 4.4 };

function attachSword(mesh, lv, meta) {
  if (!mesh.userData.body) return;
  if (mesh.userData.sword) mesh.userData.body.remove(mesh.userData.sword);
  const sw = buildSwordMesh(THREE, lv || 0, meta || null);
  sw.position.set(0.04, 0.52, -0.28);
  sw.rotation.set(0.08, 0, -0.58);
  mesh.userData.body.add(sw);
  mesh.userData.sword = sw;
}

function makePlayerVisual(avatarCfg, swordLv, swordMeta) {
  const root = buildAvatarMesh(avatarCfg || DEFAULT_AVATAR, swordLv || 0);
  attachSword(root, swordLv, swordMeta);
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.04, 2.3, 5),
    new THREE.MeshStandardMaterial({ color: 0x78350f, flatShading: true })
  );
  rod.position.set(0.35, 1.35, 0.95); rod.rotation.x = 0.85; rod.visible = false;
  root.userData.body.add(rod); root.userData.rod = rod;

  // 혼돈 피버 납치 시 발밑에 열리는 검붉은 차원 균열 링
  const vortex = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.95, 14),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  vortex.rotation.x = -Math.PI / 2; vortex.position.y = 0.06; vortex.visible = false;
  root.add(vortex); root.userData.vortex = vortex;
  return root;
}

export function createSea3D(container, labelsEl) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xffb07c, 0.0085);

  const camera = new THREE.PerspectiveCamera(58, 1, 0.2, 220);
  camera.position.set(0, 7.2, 11.4);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight(0xffe4c4, 0x1e3a5f, 0.9);
  scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(0xffd29d, 1.8);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -16; sunLight.shadow.camera.right = 16;
  sunLight.shadow.camera.top = 12; sunLight.shadow.camera.bottom = -12;
  scene.add(sunLight);

  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(6.8, 24), new THREE.MeshBasicMaterial({ color: 0xfff7cc, fog: false }));
  const sunHalo = new THREE.Mesh(new THREE.CircleGeometry(14, 24), new THREE.MeshBasicMaterial({ color: 0xfdba74, transparent: true, opacity: 0.35, fog: false }));
  scene.add(sunDisc, sunHalo);

  // 혼돈 피버 전용: 수평선 위 거대한 3D 관측자의 눈
  const chaosEye = new THREE.Group();
  chaosEye.position.set(0, 12, -52);
  const sclera = new THREE.Mesh(new THREE.SphereGeometry(7.2, 12, 10), new THREE.MeshBasicMaterial({ color: 0x1e0620, fog: false }));
  const iris = new THREE.Mesh(new THREE.CircleGeometry(4.4, 18), new THREE.MeshBasicMaterial({ color: 0xe11d48, fog: false }));
  iris.position.z = 6.9;
  const pupil = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.2, 0.4), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }));
  pupil.position.z = 7.2;
  const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(9.6, 0.32, 6, 20), new THREE.MeshBasicMaterial({ color: 0xc084fc, fog: false }));
  chaosEye.add(sclera, iris, pupil, eyeRing);
  chaosEye.visible = false;
  scene.add(chaosEye);

  // 로우폴리 구름
  const clouds = [];
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xfff1e6, flatShading: true, roughness: 0.9 });
  for (let i = 0; i < 6; i++) {
    const cg = new THREE.Group();
    const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), cloudMat);
    const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 0), cloudMat);
    b2.position.set(2.2, -0.3, 0); cg.add(b1, b2);
    cg.position.set(-34 + i * 14, 15 + (i % 3) * 3, -55 - (i % 2) * 14);
    scene.add(cg); clouds.push(cg);
  }

  // 각진 로우폴리 바다
  const seaGeo = new THREE.PlaneGeometry(180, 120, 42, 30);
  seaGeo.rotateX(-Math.PI / 2);
  const seaPos = seaGeo.attributes.position;
  const baseSeaY = Float32Array.from({ length: seaPos.count }, (_, i) => seaPos.getY(i));
  const seaMat = new THREE.MeshStandardMaterial({ color: 0x0c6b96, roughness: 0.24, metalness: 0.38, flatShading: true });
  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.position.set(0, -0.95, -62);
  scene.add(seaMesh);

  // 방파제 광장
  const pier = new THREE.Group();
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xb47746, flatShading: true, roughness: 0.85 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(24, 1.3, 10.2), deckMat);
  deck.position.set(0, -0.65, 0.4); deck.receiveShadow = true; pier.add(deck);
  const plankMat = new THREE.MeshStandardMaterial({ color: 0x9c6236, flatShading: true });
  for (let x = -11; x <= 11; x += 2) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 10.1), plankMat);
    line.position.set(x, 0.01, 0.4); line.receiveShadow = true; pier.add(line);
  }
  const railMat = new THREE.MeshStandardMaterial({ color: 0x7c4620, flatShading: true });
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(24, 0.14, 0.16), railMat);
  topRail.position.set(0, 0.92, -4.5); topRail.castShadow = true; pier.add(topRail);
  const midRail = new THREE.Mesh(new THREE.BoxGeometry(24, 0.1, 0.12), railMat);
  midRail.position.set(0, 0.48, -4.5); pier.add(midRail);
  for (let x = -11.5; x <= 11.5; x += 2.3) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 0.18), railMat);
    post.position.set(x, 0.52, -4.5); post.castShadow = true; pier.add(post);
  }
  [-5.5, 5.5].forEach((bx) => {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.8), railMat);
    seat.position.set(bx, 0.48, 2.2); seat.castShadow = true; pier.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.12), railMat);
    back.position.set(bx, 0.82, 2.55); back.castShadow = true; pier.add(back);
  });
  [-9.2, 0, 9.2].forEach((lx) => {
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.8, 0.16), new THREE.MeshStandardMaterial({ color: 0x334155, flatShading: true }));
    pole.position.set(lx, 1.4, 3.8); pier.add(pole);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 0.42), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    lamp.position.set(lx, 2.85, 3.8); pier.add(lamp);
  });
  scene.add(pier);

  const bobberMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.35, flatShading: true })
  );
  bobberMesh.visible = false; scene.add(bobberMesh);

  const remoteMeshes = new Map(), labelEls = new Map();
  let myMesh = null, demoSunrise = false, demoT = 0, chaosMode = false;

  function ensureLabel(key, isMe) {
    if (labelEls.has(key)) return labelEls.get(key);
    const wrap = document.createElement("div");
    wrap.className = "p-tag";
    wrap.innerHTML = `<div class="p-bubble hidden"></div><div class="p-name ${isMe ? "me" : ""}"></div>`;
    labelsEl.appendChild(wrap);
    labelEls.set(key, wrap);
    return wrap;
  }

  function updateSky(dt, t, meX) {
    if (chaosMode) {
      scene.background = new THREE.Color(0x0b0214);
      scene.fog.color.setHex(0x22042c);
      sunLight.color.setHex(0xf43f5e);
      seaMat.color.setHex(0x3b0764);
      deckMat.color.setHex(0x2e1065);
      hemi.intensity = 0.75;
      sunDisc.visible = false; sunHalo.visible = false;
      chaosEye.visible = true;
      eyeRing.rotation.z = t * 0.9;
      eyeRing.rotation.x = Math.sin(t) * 0.35;
      pupil.position.x = Math.max(-2.2, Math.min(2.2, meX * 0.2));
      return;
    }
    chaosEye.visible = false;
    deckMat.color.setHex(0xb47746);

    let elev = demoSunrise ? (-1 + Math.sin(((demoT = (demoT + dt * 0.25) % 1)) * Math.PI) * 14) : getSunInfo(new Date()).elevDeg;
    const clamped = Math.max(-6, Math.min(48, elev));
    const rad = clamped * Math.PI / 180;
    const sy = Math.sin(rad) * 95 + 1.5, sz = -Math.cos(rad) * 95;
    sunDisc.position.set(0, sy, sz); sunHalo.position.set(0, sy, sz - 0.5);
    sunDisc.visible = clamped > -4; sunHalo.visible = clamped > -4;
    sunLight.position.set(0, Math.max(4, sy * 0.35), -26);

    if (clamped < -2) {
      scene.background = new THREE.Color(0x071126); scene.fog.color.setHex(0x0b1a36); sunLight.color.setHex(0x93c5fd); seaMat.color.setHex(0x082f49); hemi.intensity = 0.55;
    } else if (clamped < 15) {
      scene.background = new THREE.Color(0xfb9260); scene.fog.color.setHex(0xfdba8c); sunLight.color.setHex(0xffc87c); seaMat.color.setHex(0x0f5f8a); hemi.intensity = 0.95;
    } else {
      scene.background = new THREE.Color(0x38bdf8); scene.fog.color.setHex(0xbae6fd); sunLight.color.setHex(0xfff8e1); seaMat.color.setHex(0x0284c7); hemi.intensity = 1.1;
    }
  }

  const resize = () => {
    const w = container.clientWidth || window.innerWidth, h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, false);
  };
  window.addEventListener("resize", resize); resize();

  function animateAvatar(mesh, walk, casting, isFever, t) {
    const u = mesh.userData;
    u.body.position.y = walk > 0 ? Math.abs(Math.sin(walk)) * 0.24 : Math.sin(t * 2.5) * 0.025;
    const sw = walk > 0 ? Math.sin(walk) * 0.5 : 0;
    u.leftLeg.rotation.x = sw; u.rightLeg.rotation.x = -sw;
    u.leftArm.rotation.x = -sw * 0.7; u.rightArm.rotation.x = casting ? -0.9 : sw * 0.7;
    if (u.rod) u.rod.visible = !!casting;
    if (u.vortex) { u.vortex.visible = !!isFever; u.vortex.rotation.z = t * 4; }
  }

  const projVec = new THREE.Vector3();
  function projectLabel(key, mesh, nick, swordLv, chatText, isMe, isFever) {
    const el = ensureLabel(key, isMe);
    projVec.set(mesh.position.x, mesh.position.y + 1.85, mesh.position.z).project(camera);
    if (projVec.z > 1) { el.style.display = "none"; return; }
    el.style.display = "flex";
    el.style.left = `${(projVec.x * 0.5 + 0.5) * window.innerWidth}px`;
    el.style.top = `${(-projVec.y * 0.5 + 0.5) * window.innerHeight}px`;
    const tag = swordLv > 0 ? `+${swordLv} ${nick}` : nick;
    el.querySelector(".p-name").textContent = isFever ? `👁️ ${tag} [혼돈]` : tag;
    const bub = el.querySelector(".p-bubble");
    if (chatText) { bub.textContent = chatText; bub.classList.remove("hidden"); }
    else bub.classList.add("hidden");
  }

  return {
    setMyVisual(av, lv, sw) { if (myMesh) scene.remove(myMesh); myMesh = makePlayerVisual(av, lv, sw); scene.add(myMesh); },
    setChaosMode(on) { chaosMode = !!on; },
    toggleSunriseDemo() { demoSunrise = !demoSunrise; demoT = 0.28; return demoSunrise; },
    resize,
    render(t, dt, me, bobber, remotes) {
      updateSky(dt, t, me.x);
      const waveAmp = chaosMode ? 0.55 : 0.22, waveSpd = chaosMode ? 4.4 : 2.1;
      for (let i = 0; i < seaPos.count; i++) {
        const vx = seaPos.getX(i), vz = seaPos.getZ(i);
        seaPos.setY(i, baseSeaY[i] + Math.sin(vx * 0.22 + t * waveSpd) * waveAmp + Math.cos(vz * 0.26 + t * 1.7) * 0.18);
      }
      seaPos.needsUpdate = true;
      clouds.forEach((c, i) => { c.visible = !chaosMode; c.position.x += dt * (0.45 + (i % 3) * 0.15); if (c.position.x > 46) c.position.x = -46; });

      if (myMesh) {
        myMesh.position.set(me.x, 0, me.z); myMesh.rotation.y = me.rot;
        animateAvatar(myMesh, me.walk, bobber.active, chaosMode, t);
        projectLabel("__me__", myMesh, me.nick, me.swordLv, me.chat, true, chaosMode);
      }
      bobberMesh.visible = bobber.active;
      if (bobber.active) {
        bobberMesh.position.set(bobber.x, -0.75 + Math.sin(t * (bobber.golden || chaosMode ? 18 : 4)) * 0.18, -7.4);
        bobberMesh.material.color.setHex(chaosMode ? 0xe879f9 : bobber.golden ? 0xfde047 : 0xef4444);
      }

      const alive = new Set();
      remotes.forEach((p, key) => {
        alive.add(key);
        const sig = `${p.av?.species}_${p.av?.color}_${p.av?.hat}_${p.lv}_${p.sw?.element}`;
        let rm = remoteMeshes.get(key);
        if (!rm || rm.userData.sig !== sig) {
          if (rm) scene.remove(rm);
          rm = makePlayerVisual(p.av, p.lv, p.sw); rm.userData.sig = sig;
          scene.add(rm); remoteMeshes.set(key, rm);
        }
        rm.position.set(p.x, 0, p.z); rm.rotation.y = p.rot || 0;
        animateAvatar(rm, p.walk || 0, p.cast, p.fever, t);
        projectLabel(key, rm, p.n, p.lv || 0, p.chat, false, p.fever);
      });
      remoteMeshes.forEach((rm, key) => {
        if (!alive.has(key)) { scene.remove(rm); remoteMeshes.delete(key); labelEls.get(key)?.remove(); labelEls.delete(key); }
      });

      const targetCamX = Math.max(-5.5, Math.min(5.5, me.x * 0.55));
      camera.position.x += (targetCamX - camera.position.x) * Math.min(1, dt * 6);
      camera.lookAt(camera.position.x * 0.85, 2.3, -5.5);
      renderer.render(scene, camera);
    }
  };
}
