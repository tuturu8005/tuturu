import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { buildAvatarMesh, DEFAULT_AVATAR } from "./avatar-3d.js";
import { buildSwordMesh, getSunInfo } from "./sword-data.js";

export const PIER_BOUNDS = { minX: -10.5, maxX: 10.5, minZ: -3.7, maxZ: 4.4 };

// 절차적 캔버스 텍스처 (태양 코어 / 회전 광선 / 수평선 글로우 / 크레이터 달)
function makeRadialTex(size, stops) {
  const c = document.createElement("canvas"); c.width = c.height = size;
  const ctx = c.getContext("2d"), half = size / 2;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

function makeSunRaysTex() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const ctx = c.getContext("2d"); ctx.translate(128, 128);
  for (let i = 0; i < 16; i++) {
    ctx.rotate(Math.PI / 8);
    const g = ctx.createLinearGradient(0, 0, 0, -124);
    g.addColorStop(0, "rgba(255,244,196,0.55)");
    g.addColorStop(0.45, "rgba(253,186,116,0.18)");
    g.addColorStop(1, "rgba(253,186,116,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(0, -124); ctx.lineTo(6, 0); ctx.closePath(); ctx.fill();
  }
  return new THREE.CanvasTexture(c);
}

function makeMoonTex() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(112, 108, 18, 128, 128, 114);
  g.addColorStop(0, "#ffffff"); g.addColorStop(0.65, "#e2e8f0"); g.addColorStop(0.92, "#94a3b8"); g.addColorStop(1, "rgba(148,163,184,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(128, 128, 114, 0, Math.PI * 2); ctx.fill();
  // 은은한 달 크레이터
  [[96, 102, 22], [156, 94, 15], [146, 152, 26], [94, 156, 13], [124, 124, 11], [166, 128, 10]].forEach(([x, y, r]) => {
    ctx.fillStyle = "rgba(100,116,139,0.22)";
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  });
  return new THREE.CanvasTexture(c);
}

function attachSword(mesh, lv, meta) {
  if (!mesh.userData.body) return;
  if (mesh.userData.sword) mesh.userData.body.remove(mesh.userData.sword);
  const sw = buildSwordMesh(THREE, lv || 0, meta || null);
  sw.position.set(0.04, 0.52, -0.28); sw.rotation.set(0.08, 0, -0.58);
  mesh.userData.body.add(sw); mesh.userData.sword = sw;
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
  scene.fog = new THREE.FogExp2(0x1e293b, 0.0072);

  const camera = new THREE.PerspectiveCamera(58, 1, 0.2, 240);
  camera.position.set(0, 7.2, 11.4);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9; // 눈부심 억제
  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight(0xffe4c4, 0x1e3a5f, 0.8);
  scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(0xffd29d, 1.05);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -16; sunLight.shadow.camera.right = 16;
  sunLight.shadow.camera.top = 12; sunLight.shadow.camera.bottom = -12;
  scene.add(sunLight);

  // ── 웅장한 태양 (코어 + 회전 광선 + 외곽 코로나 + 수평선 글로우) ──
  const sunGroup = new THREE.Group();
  const sunCore = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeRadialTex(256, [[0, "#ffffff"], [0.32, "#fef3c7"], [0.58, "#fbbf24"], [0.82, "rgba(249,115,22,0.45)"], [1, "rgba(249,115,22,0)"]]),
    transparent: true, fog: false, depthWrite: false
  }));
  sunCore.scale.set(22, 22, 1);
  const sunRaysMat = new THREE.SpriteMaterial({ map: makeSunRaysTex(), transparent: true, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, opacity: 0.85 });
  const sunRays = new THREE.Sprite(sunRaysMat);
  sunRays.scale.set(46, 46, 1);
  const sunAura = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeRadialTex(256, [[0, "rgba(253,186,116,0.55)"], [0.45, "rgba(249,115,22,0.22)"], [1, "rgba(234,88,12,0)"]]),
    transparent: true, blending: THREE.AdditiveBlending, fog: false, depthWrite: false
  }));
  sunAura.scale.set(68, 68, 1);
  sunGroup.add(sunAura, sunRays, sunCore);
  scene.add(sunGroup);

  const horizonGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeRadialTex(256, [[0, "rgba(254,215,170,0.48)"], [0.5, "rgba(251,146,60,0.18)"], [1, "rgba(251,146,60,0)"]]),
    transparent: true, blending: THREE.AdditiveBlending, fog: false, depthWrite: false
  }));
  horizonGlow.scale.set(170, 34, 1);
  horizonGlow.position.set(0, 3.5, -104);
  scene.add(horizonGlow);

  // ── 크레이터 보름달 + 은빛 후광 + 밤하늘 별빛 ──
  const moonGroup = new THREE.Group();
  const moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeRadialTex(256, [[0, "rgba(224,242,254,0.42)"], [0.45, "rgba(147,197,253,0.16)"], [1, "rgba(56,189,248,0)"]]),
    transparent: true, blending: THREE.AdditiveBlending, fog: false, depthWrite: false
  }));
  moonHalo.scale.set(40, 40, 1);
  const moonDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeMoonTex(), transparent: true, fog: false, depthWrite: false }));
  moonDisc.scale.set(14.5, 14.5, 1);
  moonGroup.add(moonHalo, moonDisc);
  scene.add(moonGroup);

  const starPos = [];
  for (let i = 0; i < 150; i++) {
    starPos.push((Math.random() - 0.5) * 180, 6 + Math.random() * 34, -92 - Math.random() * 28);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xf8fafc, size: 0.75, transparent: true, opacity: 0.85, fog: false });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // 혼돈 피버 전용 3D 관측자의 눈
  const chaosEye = new THREE.Group();
  chaosEye.position.set(0, 12, -52);
  const sclera = new THREE.Mesh(new THREE.SphereGeometry(7.2, 12, 10), new THREE.MeshBasicMaterial({ color: 0x1e0620, fog: false }));
  const iris = new THREE.Mesh(new THREE.CircleGeometry(4.4, 18), new THREE.MeshBasicMaterial({ color: 0xe11d48, fog: false }));
  iris.position.z = 6.9;
  const pupil = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.2, 0.4), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }));
  pupil.position.z = 7.2;
  const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(9.6, 0.32, 6, 20), new THREE.MeshBasicMaterial({ color: 0xc084fc, fog: false }));
  chaosEye.add(sclera, iris, pupil, eyeRing); chaosEye.visible = false; scene.add(chaosEye);

  // 로우폴리 구름
  const clouds = [];
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xfff1e6, flatShading: true, roughness: 0.95 });
  for (let i = 0; i < 6; i++) {
    const cg = new THREE.Group();
    const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), cloudMat);
    const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 0), cloudMat);
    b2.position.set(2.2, -0.3, 0); cg.add(b1, b2);
    cg.position.set(-34 + i * 14, 16 + (i % 3) * 3, -62 - (i % 2) * 14);
    scene.add(cg); clouds.push(cg);
  }

  // 각진 로우폴리 바다 (부드러운 윤슬, 눈부심 억제)
  const seaGeo = new THREE.PlaneGeometry(185, 125, 42, 30);
  seaGeo.rotateX(-Math.PI / 2);
  const seaPos = seaGeo.attributes.position;
  const baseSeaY = Float32Array.from({ length: seaPos.count }, (_, i) => seaPos.getY(i));
  const seaMat = new THREE.MeshStandardMaterial({ color: 0x0c5b82, roughness: 0.48, metalness: 0.16, flatShading: true });
  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.position.set(0, -0.95, -64); scene.add(seaMesh);

  // 방파제 광장
  const pier = new THREE.Group();
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xb47746, flatShading: true, roughness: 0.88 });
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
  let myMesh = null, chaosMode = false;

  function ensureLabel(key, isMe) {
    if (labelEls.has(key)) return labelEls.get(key);
    const wrap = document.createElement("div");
    wrap.className = "p-tag";
    wrap.innerHTML = `<div class="p-bubble hidden"></div><div class="p-name ${isMe ? "me" : ""}"></div>`;
    labelsEl.appendChild(wrap); labelEls.set(key, wrap); return wrap;
  }

  function updateSky(t, meX) {
    if (chaosMode) {
      scene.background = new THREE.Color(0x0b0214); scene.fog.color.setHex(0x22042c);
      sunLight.color.setHex(0xf43f5e); sunLight.intensity = 1.1; seaMat.color.setHex(0x3b0764);
      deckMat.color.setHex(0x2e1065); hemi.intensity = 0.7;
      sunGroup.visible = false; horizonGlow.visible = false; moonGroup.visible = false; stars.visible = false;
      chaosEye.visible = true; eyeRing.rotation.z = t * 0.9; eyeRing.rotation.x = Math.sin(t) * 0.35;
      pupil.position.x = Math.max(-2.2, Math.min(2.2, meX * 0.2));
      return;
    }
    chaosEye.visible = false;
    deckMat.color.setHex(0xb47746);

    const now = new Date();
    const elev = getSunInfo(now).elevDeg;
    const isNight = elev < -2;
    const isGolden = elev >= -2 && elev < 16;

    // 태양 배치 (화면 상단 안쪽에 안정적으로 걸리게 매핑)
    const sunY = 4.2 + Math.max(-4, Math.min(45, elev)) * 0.38;
    const hrRatio = (now.getHours() + now.getMinutes() / 60 - 12) / 6;
    const sunX = Math.max(-18, Math.min(18, hrRatio * 14));
    sunGroup.position.set(sunX, sunY, -98);
    sunGroup.visible = elev > -5;
    sunRaysMat.rotation = t * 0.08;
    horizonGlow.position.set(sunX * 0.6, 3.8, -104);
    horizonGlow.visible = isGolden;

    // 달 & 별 배치 (밤에 바다 위로 부드럽게 떠오름)
    const moonDepth = Math.max(0, Math.min(45, -elev));
    const moonY = 7.5 + moonDepth * 0.32;
    const moonX = Math.sin((now.getHours() + now.getMinutes() / 60) * 0.26) * 14;
    moonGroup.position.set(moonX, moonY, -96);
    moonGroup.visible = elev < 3;
    stars.visible = elev < 1;
    starMat.opacity = isNight ? 0.65 + Math.sin(t * 2.2) * 0.2 : 0.25;

    if (isNight) {
      scene.background = new THREE.Color(0x071329); scene.fog.color.setHex(0x0d1f3d);
      sunLight.color.setHex(0x93c5fd); sunLight.intensity = 0.68;
      sunLight.position.set(moonX * 0.3, 14, -26);
      seaMat.color.setHex(0x0b3556); hemi.intensity = 0.52;
      cloudMat.color.setHex(0x334155);
    } else if (isGolden) {
      scene.background = new THREE.Color(0xe88358); scene.fog.color.setHex(0xf3a377);
      sunLight.color.setHex(0xffbe76); sunLight.intensity = 0.92;
      sunLight.position.set(sunX * 0.3, 9, -28);
      seaMat.color.setHex(0x0f567a); hemi.intensity = 0.78;
      cloudMat.color.setHex(0xffd7ba);
    } else {
      scene.background = new THREE.Color(0x38bdf8); scene.fog.color.setHex(0x93d5f8);
      sunLight.color.setHex(0xfff5db); sunLight.intensity = 1.05;
      sunLight.position.set(sunX * 0.3, 18, -22);
      seaMat.color.setHex(0x0c6b96); hemi.intensity = 0.9;
      cloudMat.color.setHex(0xf8fafc);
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
    resize,
    render(t, dt, me, bobber, remotes) {
      updateSky(t, me.x);
      const waveAmp = chaosMode ? 0.55 : 0.22, waveSpd = chaosMode ? 4.4 : 2.0;
      for (let i = 0; i < seaPos.count; i++) {
        const vx = seaPos.getX(i), vz = seaPos.getZ(i);
        seaPos.setY(i, baseSeaY[i] + Math.sin(vx * 0.22 + t * waveSpd) * waveAmp + Math.cos(vz * 0.26 + t * 1.7) * 0.16);
      }
      seaPos.needsUpdate = true;
      clouds.forEach((c, i) => { c.visible = !chaosMode; c.position.x += dt * (0.4 + (i % 3) * 0.15); if (c.position.x > 46) c.position.x = -46; });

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
