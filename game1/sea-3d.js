import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { buildAvatarMesh, DEFAULT_AVATAR } from "./avatar-3d.js";
import { buildSwordMesh, getSunInfo } from "./sword-data.js";

export const PIER_BOUNDS = { minX: -13.2, maxX: 13.2, minZ: -3.5, maxZ: 3.9 };

export function getSeaZone(x) {
  if (x <= -4.4) {
    return {
      id: "pier", name: "부둣가 선착장", icon: "⚓",
      speed: 1.0, waitMult: 0.75, goldenP: 0.44, feverMult: 1.0,
      desc: "입질 25% 빠름 · 황금입질↑ (크기·희귀 기본)"
    };
  }
  if (x >= 4.4) {
    return {
      id: "rock", name: "바위치기 갯바위", icon: "🪨",
      speed: 0.94, waitMult: 1.25, goldenP: 0.36, feverMult: 1.0,
      desc: "고급·전설↑ · 대어 크기+15% (입질 25% 느림)"
    };
  }
  return {
    id: "mud", name: "서해 갯벌", icon: "🦀",
    speed: 0.58, waitMult: 1.1, goldenP: 0.36, feverMult: 1.5,
    desc: "갯벌 특산·판매가+15%·심연1.5배 (이속·입질 느림)"
  };
}

export function getGroundY(x) {
  if (x <= -4.7) return 0.0;
  if (x < -4.0) return ((x + 4.7) / 0.7) * -0.22;
  if (x <= 4.0) return -0.22;
  if (x < 4.7) return -0.22 + ((x - 4.0) / 0.7) * 0.48;
  return 0.26;
}

function makeRadialTex(size, stops) {
  const c = document.createElement("canvas"); c.width = c.height = size;
  const ctx = c.getContext("2d"), h = size / 2;
  const g = ctx.createRadialGradient(h, h, 0, h, h, h);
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
    g.addColorStop(0, "rgba(255,244,196,0.55)"); g.addColorStop(0.45, "rgba(253,186,116,0.18)"); g.addColorStop(1, "rgba(253,186,116,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(0, -124); ctx.lineTo(6, 0); ctx.closePath(); ctx.fill();
  }
  return new THREE.CanvasTexture(c);
}

function makeMoonTex() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(112, 108, 18, 128, 128, 114);
  g.addColorStop(0, "#fff"); g.addColorStop(0.65, "#e2e8f0"); g.addColorStop(0.92, "#94a3b8"); g.addColorStop(1, "rgba(148,163,184,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(128, 128, 114, 0, Math.PI * 2); ctx.fill();
  [[96, 102, 22], [156, 94, 15], [146, 152, 26], [94, 156, 13], [124, 124, 11]].forEach(([x, y, r]) => {
    ctx.fillStyle = "rgba(100,116,139,0.22)"; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  });
  return new THREE.CanvasTexture(c);
}

function makeSeagullMesh() {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, flatShading: true, roughness: 0.7 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0x334155, flatShading: true });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, flatShading: true });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.2), whiteMat);
  const beak = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.07), beakMat);
  beak.position.set(0.29, -0.01, 0);
  g.add(body, beak);

  const mkWing = (side) => {
    const piv = new THREE.Group();
    piv.position.set(0, 0.04, side * 0.08);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.42), whiteMat);
    inner.position.z = side * 0.21;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.24), tipMat);
    tip.position.set(-0.02, 0, side * 0.52);
    piv.add(inner, tip);
    return piv;
  };
  const lw = mkWing(-1), rw = mkWing(1);
  g.add(lw, rw);
  g.userData = { lw, rw };
  return g;
}

function makePlayerVisual(avatarCfg, swordLv, swordMeta) {
  const root = buildAvatarMesh(avatarCfg || DEFAULT_AVATAR, swordLv || 0);
  if (root.userData.sword) root.userData.body.remove(root.userData.sword);
  const sw = buildSwordMesh(THREE, swordLv || 0, swordMeta || null);
  sw.position.set(0.04, 0.52, -0.28); sw.rotation.set(0.08, 0, -0.58);
  root.userData.body.add(sw); root.userData.sword = sw;

  const rodPivot = new THREE.Group();
  rodPivot.position.set(0.36, 0.54, 0.22);
  const rodMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.042, 2.55, 5),
    new THREE.MeshStandardMaterial({ color: 0x78350f, flatShading: true })
  );
  rodMesh.position.y = 1.27;
  const rodTip = new THREE.Object3D(); rodTip.position.set(0, 2.55, 0);
  rodPivot.add(rodMesh, rodTip); rodPivot.visible = false;
  root.userData.body.add(rodPivot);
  root.userData.rodPivot = rodPivot; root.userData.rodTip = rodTip;

  const vortex = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.95, 14),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  vortex.rotation.x = -Math.PI / 2; vortex.position.y = 0.06; vortex.visible = false;
  root.add(vortex); root.userData.vortex = vortex;
  return root;
}

// 플레이어 1명당 독립 낚싯줄 + 찌 + 물고기 + 물보라 세트 생성
function makeFishingRig(scene) {
  const bobber = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.35, flatShading: true })
  );
  bobber.visible = false; scene.add(bobber);

  const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.78 }));
  line.visible = false; scene.add(line);

  const splashMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, side: THREE.DoubleSide, transparent: true, opacity: 0 });
  const splash = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.55, 16), splashMat);
  splash.rotation.x = -Math.PI / 2; splash.visible = false; scene.add(splash);

  const fish = new THREE.Group();
  const fishMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3, metalness: 0.4, flatShading: true });
  const fBody = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 5), fishMat); fBody.rotation.x = Math.PI / 2;
  const fTail = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.38, 4), fishMat); fTail.rotation.x = -Math.PI / 2; fTail.position.z = -0.5;
  fish.add(fBody, fTail); fish.visible = false; scene.add(fish);

  return { bobber, line, lineGeo, splash, splashMat, fish, fishMat, splashT: 1, splashX: 0, lastAnt: 0, castSplashed: false };
}

function disposeRig(scene, rig) {
  if (!rig) return;
  scene.remove(rig.bobber, rig.line, rig.splash, rig.fish);
}

export function createSea3D(container, labelsEl) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1e293b, 0.0072);

  const camera = new THREE.PerspectiveCamera(58, 1, 0.2, 240);
  camera.position.set(-8.5, 7.2, 11.4);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
  container.innerHTML = ""; container.appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight(0xffe4c4, 0x1e3a5f, 0.8); scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(0xffd29d, 1.05);
  sunLight.castShadow = true; sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -18; sunLight.shadow.camera.right = 18;
  sunLight.shadow.camera.top = 14; sunLight.shadow.camera.bottom = -14;
  scene.add(sunLight, sunLight.target);

  const sunGroup = new THREE.Group();
  const sunCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeRadialTex(256, [[0, "#fff"], [0.32, "#fef3c7"], [0.58, "#fbbf24"], [0.82, "rgba(249,115,22,0.45)"], [1, "rgba(249,115,22,0)"]]), transparent: true, fog: false, depthWrite: false }));
  sunCore.scale.set(22, 22, 1);
  const sunRaysMat = new THREE.SpriteMaterial({ map: makeSunRaysTex(), transparent: true, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, opacity: 0.85 });
  const sunRays = new THREE.Sprite(sunRaysMat); sunRays.scale.set(46, 46, 1);
  const sunAura = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeRadialTex(256, [[0, "rgba(253,186,116,0.55)"], [0.45, "rgba(249,115,22,0.22)"], [1, "rgba(234,88,12,0)"]]), transparent: true, blending: THREE.AdditiveBlending, fog: false, depthWrite: false }));
  sunAura.scale.set(68, 68, 1); sunGroup.add(sunAura, sunRays, sunCore); scene.add(sunGroup);

  const horizonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeRadialTex(256, [[0, "rgba(254,215,170,0.48)"], [0.5, "rgba(251,146,60,0.18)"], [1, "rgba(251,146,60,0)"]]), transparent: true, blending: THREE.AdditiveBlending, fog: false, depthWrite: false }));
  horizonGlow.scale.set(170, 34, 1); scene.add(horizonGlow);

  const moonGroup = new THREE.Group();
  const moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeRadialTex(256, [[0, "rgba(224,242,254,0.42)"], [0.45, "rgba(147,197,253,0.16)"], [1, "rgba(56,189,248,0)"]]), transparent: true, blending: THREE.AdditiveBlending, fog: false, depthWrite: false }));
  moonHalo.scale.set(40, 40, 1);
  const moonDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeMoonTex(), transparent: true, fog: false, depthWrite: false }));
  moonDisc.scale.set(14.5, 14.5, 1); moonGroup.add(moonHalo, moonDisc); scene.add(moonGroup);

  const starPos = []; for (let i = 0; i < 160; i++) starPos.push((Math.random() - 0.5) * 200, 6 + Math.random() * 34, -92 - Math.random() * 28);
  const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xf8fafc, size: 0.75, transparent: true, opacity: 0.85, fog: false });
  const stars = new THREE.Points(starGeo, starMat); scene.add(stars);

  const gulls = [];
  for (let i = 0; i < 5; i++) {
    const mesh = makeSeagullMesh();
    const dir = i % 2 === 0 ? 1 : -1;
    const sc = 0.85 + (i % 3) * 0.2;
    mesh.scale.set(sc, sc, sc);
    mesh.rotation.y = dir > 0 ? 0 : Math.PI;
    const baseY = 8.5 + i * 1.45, z = -18 - i * 6.5;
    mesh.position.set(-28 + i * 14, baseY, z);
    scene.add(mesh);
    gulls.push({ mesh, dir, baseY, z, spd: 2.3 + (i % 3) * 0.85, flap: 5.5 + i * 0.7, phase: i * 1.4 });
  }

  const chaosEye = new THREE.Group();
  const sclera = new THREE.Mesh(new THREE.SphereGeometry(7.2, 12, 10), new THREE.MeshBasicMaterial({ color: 0x1e0620, fog: false }));
  const iris = new THREE.Mesh(new THREE.CircleGeometry(4.4, 18), new THREE.MeshBasicMaterial({ color: 0xe11d48, fog: false })); iris.position.z = 6.9;
  const pupil = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.2, 0.4), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false })); pupil.position.z = 7.2;
  const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(9.6, 0.32, 6, 20), new THREE.MeshBasicMaterial({ color: 0xc084fc, fog: false }));
  chaosEye.add(sclera, iris, pupil, eyeRing); chaosEye.visible = false; scene.add(chaosEye);

  const clouds = [], cloudMat = new THREE.MeshStandardMaterial({ color: 0xfff1e6, flatShading: true, roughness: 0.95 });
  for (let i = 0; i < 7; i++) {
    const cg = new THREE.Group();
    const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), cloudMat);
    const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 0), cloudMat); b2.position.set(2.2, -0.3, 0);
    cg.add(b1, b2); cg.position.set(-42 + i * 14, 16 + (i % 3) * 3, -62 - (i % 2) * 14);
    scene.add(cg); clouds.push(cg);
  }
  const seaGeo = new THREE.PlaneGeometry(210, 125, 46, 30); seaGeo.rotateX(-Math.PI / 2);
  const seaPos = seaGeo.attributes.position, baseSeaY = Float32Array.from({ length: seaPos.count }, (_, i) => seaPos.getY(i));
  const seaMat = new THREE.MeshStandardMaterial({ color: 0x0c5b82, roughness: 0.48, metalness: 0.16, flatShading: true });
  const seaMesh = new THREE.Mesh(seaGeo, seaMat); seaMesh.position.set(0, -0.95, -64); scene.add(seaMesh);

  const coast = new THREE.Group();
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xb47746, flatShading: true, roughness: 0.88 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x7c4620, flatShading: true });
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(10.2, 1.3, 9.4), deckMat);
  pierDeck.position.set(-9.5, -0.65, 0.2); pierDeck.receiveShadow = true; coast.add(pierDeck);
  for (let x = -14; x <= -5; x += 1.8) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 9.3), railMat); p.position.set(x, 0.01, 0.2); coast.add(p); }
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.14, 0.16), railMat); topRail.position.set(-9.5, 0.9, -4.35); topRail.castShadow = true; coast.add(topRail);
  const midRail = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.1, 0.12), railMat); midRail.position.set(-9.5, 0.48, -4.35); coast.add(midRail);
  for (let x = -14.2; x <= -4.6; x += 2.4) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.0, 0.18), railMat); post.position.set(x, 0.5, -4.35); coast.add(post); }
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.75), railMat); bench.position.set(-7.6, 0.48, 2.4); coast.add(bench);
  [0xdc2626, 0xf8fafc, 0xdc2626, 0xf8fafc].forEach((c, i) => {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.62 - i * 0.08, 0.7 - i * 0.08, 0.95, 7), new THREE.MeshStandardMaterial({ color: c, flatShading: true }));
    seg.position.set(-13.7, 0.48 + i * 0.95, -3.5); coast.add(seg);
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  beacon.position.set(-13.7, 4.15, -3.5); coast.add(beacon);

  const boat = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.65, 1.45), new THREE.MeshStandardMaterial({ color: 0x7c2d12, flatShading: true }));
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 1.0), new THREE.MeshStandardMaterial({ color: 0xf8fafc, flatShading: true })); cabin.position.set(-0.3, 0.6, 0);
  boat.add(hull, cabin); boat.position.set(-10.8, -0.78, -6.5); scene.add(boat);
  const rampL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 9.2), railMat); rampL.position.set(-4.35, -0.22, 0.2); rampL.rotation.z = -0.28; coast.add(rampL);

  const mudMat = new THREE.MeshStandardMaterial({ color: 0x4b4239, roughness: 0.36, metalness: 0.14, flatShading: true });
  const mudDeck = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.2, 9.8), mudMat); mudDeck.position.set(0, -0.82, 0.2); mudDeck.receiveShadow = true; coast.add(mudDeck);
  const puddleMat = new THREE.MeshStandardMaterial({ color: 0x1e4e68, roughness: 0.18, metalness: 0.35 });
  [[-2.1, -1.6, 1.3], [1.4, 0.8, 1.5], [-0.4, 2.2, 1.0], [2.4, -2.2, 1.1]].forEach(([px, pz, r]) => {
    const pud = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.04, 8), puddleMat); pud.position.set(px, -0.21, pz); coast.add(pud);
  });
  [-3.2, -1.0, 1.2, 3.2].forEach((sx) => { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.1, 5), railMat); st.position.set(sx, 0.2, -4.3); coast.add(st); });
  [[-2.6, 1.4], [0.6, -1.1], [2.8, 1.9]].forEach(([cx, cz]) => {
    const crab = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.2), new THREE.MeshStandardMaterial({ color: 0xe11d48, flatShading: true }));
    crab.position.set(cx, -0.15, cz); coast.add(crab);
  });

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569, flatShading: true, roughness: 0.92 });
  const rockDark = new THREE.MeshStandardMaterial({ color: 0x334155, flatShading: true, roughness: 0.95 });
  const rockDeck = new THREE.Mesh(new THREE.BoxGeometry(10.2, 1.6, 9.4), rockMat); rockDeck.position.set(9.5, -0.54, 0.2); rockDeck.receiveShadow = true; coast.add(rockDeck);
  const rampR = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.4, 9.2), rockDark); rampR.position.set(4.35, -0.12, 0.2); rampR.rotation.z = 0.45; coast.add(rampR);
  [[6.4, -4.8, 1.1], [9.8, -5.0, 1.35], [13.2, -4.4, 1.25], [14.3, -1.2, 1.5], [14.2, 2.6, 1.6], [8.5, 4.4, 1.3], [11.8, 4.3, 1.4]].forEach(([rx, rz, s]) => {
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rx > 10 ? rockDark : rockMat);
    b.position.set(rx, 0.1 + s * 0.35, rz); b.scale.set(1.2, 0.72, 1.0); b.castShadow = true; coast.add(b);
  });
  [-11.2, 5.2].forEach((lx) => {
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.8, 0.16), rockDark); pole.position.set(lx, 1.4, 3.6); coast.add(pole);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 0.42), new THREE.MeshBasicMaterial({ color: 0xfef08a })); lamp.position.set(lx, 2.85, 3.6); coast.add(lamp);
  });
  scene.add(coast);

  const myRig = makeFishingRig(scene);
  const remoteMeshes = new Map(), remoteRigs = new Map(), labelEls = new Map();
  let myMesh = null, chaosMode = false;

  function ensureLabel(key, isMe) {
    const existing = labelEls.get(key);
    if (existing && existing.isConnected) return existing;
    const wrap = document.createElement("div"); wrap.className = "p-tag";
    wrap.innerHTML = `<div class="p-bubble hidden"></div><div class="p-name ${isMe ? "me" : ""}"></div>`;
    labelsEl.appendChild(wrap); labelEls.set(key, wrap); return wrap;
  }

  function updateSky(t, dt, camX, meX) {
    if (chaosMode) {
      scene.background = new THREE.Color(0x0b0214); scene.fog.color.setHex(0x22042c);
      sunLight.color.setHex(0xf43f5e); sunLight.intensity = 1.1; seaMat.color.setHex(0x3b0764);
      deckMat.color.setHex(0x2e1065); mudMat.color.setHex(0x1f0b2e); rockMat.color.setHex(0x271338); hemi.intensity = 0.7;
      sunGroup.visible = horizonGlow.visible = moonGroup.visible = stars.visible = false;
      gulls.forEach((g) => { g.mesh.visible = false; });
      chaosEye.visible = true; chaosEye.position.set(camX * 0.85, 12, -52);
      eyeRing.rotation.z = t * 0.9; eyeRing.rotation.x = Math.sin(t) * 0.35;
      pupil.position.x = Math.max(-2.2, Math.min(2.2, (meX - camX * 0.85) * 0.25));
      return;
    }
    chaosEye.visible = false;
    deckMat.color.setHex(0xb47746); mudMat.color.setHex(0x4b4239); rockMat.color.setHex(0x475569);
    const now = new Date(), elev = getSunInfo(now).elevDeg, isNight = elev < -2, isGolden = elev >= -2 && elev < 16;
    const sunY = 4.2 + Math.max(-4, Math.min(45, elev)) * 0.38;
    const sunX = camX * 0.75 + Math.max(-14, Math.min(14, ((now.getHours() + now.getMinutes() / 60 - 12) / 6) * 10));
    sunGroup.position.set(sunX, sunY, -98); sunGroup.visible = elev > -5; sunRaysMat.rotation = t * 0.08;
    horizonGlow.position.set(sunX, 3.8, -104); horizonGlow.visible = isGolden;

    const moonY = 7.5 + Math.max(0, Math.min(45, -elev)) * 0.32;
    const moonX = camX * 0.75 + Math.sin((now.getHours() + now.getMinutes() / 60) * 0.26) * 10;
    moonGroup.position.set(moonX, moonY, -96); moonGroup.visible = elev < 3;
    stars.visible = elev < 1; stars.position.x = camX * 0.6;
    starMat.opacity = isNight ? 0.65 + Math.sin(t * 2.2) * 0.2 : 0.25;

    gulls.forEach((g) => {
      g.mesh.visible = !isNight;
      if (isNight) return;
      g.mesh.position.x += g.dir * g.spd * dt;
      if (g.mesh.position.x > camX + 38) g.mesh.position.x = camX - 38;
      if (g.mesh.position.x < camX - 38) g.mesh.position.x = camX + 38;
      g.mesh.position.y = g.baseY + Math.sin(t * 1.4 + g.phase) * 0.85;
      const wAng = Math.sin(t * g.flap + g.phase) * 0.55;
      g.mesh.userData.lw.rotation.x = wAng;
      g.mesh.userData.rw.rotation.x = -wAng;
    });

    sunLight.target.position.set(camX, 0, 0); sunLight.target.updateMatrixWorld();
    if (isNight) {
      scene.background = new THREE.Color(0x071329); scene.fog.color.setHex(0x0d1f3d);
      sunLight.color.setHex(0x93c5fd); sunLight.intensity = 0.68; sunLight.position.set(camX + 4, 14, -24);
      seaMat.color.setHex(0x0b3556); hemi.intensity = 0.54; cloudMat.color.setHex(0x334155);
    } else if (isGolden) {
      scene.background = new THREE.Color(0xe88358); scene.fog.color.setHex(0xf3a377);
      sunLight.color.setHex(0xffbe76); sunLight.intensity = 0.92; sunLight.position.set(camX, 9, -26);
      seaMat.color.setHex(0x0f567a); hemi.intensity = 0.78; cloudMat.color.setHex(0xffd7ba);
    } else {
      scene.background = new THREE.Color(0x38bdf8); scene.fog.color.setHex(0x93d5f8);
      sunLight.color.setHex(0xfff5db); sunLight.intensity = 1.05; sunLight.position.set(camX, 18, -22);
      seaMat.color.setHex(0x0c6b96); hemi.intensity = 0.9; cloudMat.color.setHex(0xf8fafc);
    }
  }

  const resize = () => {
    const w = container.clientWidth || window.innerWidth, h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, false);
  };
  window.addEventListener("resize", resize); resize();

  function animateAvatar(mesh, walk, casting, isFever, anim, animT, biting, t) {
    const u = mesh.userData;
    const sw = walk > 0 ? Math.sin(walk) * 0.5 : 0;
    u.leftLeg.rotation.x = sw; u.rightLeg.rotation.x = -sw;
    u.leftArm.rotation.x = -sw * 0.7; u.body.rotation.x = 0;
    let hop = walk > 0 ? Math.abs(Math.sin(walk)) * 0.22 : Math.sin(t * 2.5) * 0.025;
    const showRod = !!casting || anim === "cast" || anim === "yank";

    if (anim === "cast") {
      if (animT < 0.35) {
        const k = animT / 0.35;
        u.rodPivot.rotation.x = 0.35 - k * 1.15; u.rightArm.rotation.x = -1.2 - k * 1.1; u.body.rotation.x = -0.18 * k;
      } else {
        const k = Math.min(1, (animT - 0.35) / 0.35);
        u.rodPivot.rotation.x = -0.8 + k * 1.95; u.rightArm.rotation.x = -2.3 + k * 1.45; u.body.rotation.x = -0.18 + k * 0.28;
      }
    } else if (anim === "yank") {
      if (animT < 0.25) {
        const k = animT / 0.25;
        u.rodPivot.rotation.x = 1.05 - k * 1.95; u.rightArm.rotation.x = -0.9 - k * 1.4; u.body.rotation.x = -0.26 * k;
        hop = Math.sin(k * Math.PI) * 0.22;
      } else {
        const k = Math.min(1, (animT - 0.25) / 0.75);
        u.rodPivot.rotation.x = -0.9 + k * 1.3; u.rightArm.rotation.x = -2.3 + k * 1.2; u.body.rotation.x = -0.26 * (1 - k);
      }
    } else if (casting) {
      const tw = biting ? Math.sin(t * 28) * 0.16 : Math.sin(t * 2.2) * 0.03;
      u.rodPivot.rotation.x = 1.05 + tw; u.rightArm.rotation.x = -0.92 + tw * 0.6;
    } else u.rightArm.rotation.x = sw * 0.7;

    u.body.position.y = hop;
    if (u.rodPivot) u.rodPivot.visible = showRod;
    if (u.vortex) { u.vortex.visible = !!isFever; u.vortex.rotation.z = t * 4; }
  }

  const projVec = new THREE.Vector3(), tipVec = new THREE.Vector3();

  // 내 아바타 & 친구 아바타 공용 낚싯줄·찌·물고기·물보라 렌더러
  function updateFishingRig(rig, mesh, px, pz, gy, bx, casting, biting, anim, animT, catchCol, isChaos, t, dt) {
    let lineEnd = null;
    rig.fish.visible = false; rig.bobber.visible = false;

    if (anim === "cast" && mesh) {
      mesh.userData.rodTip.getWorldPosition(tipVec);
      const f = Math.max(0, Math.min(1, (animT - 0.35) / 0.65));
      rig.bobber.visible = true;
      if (f <= 0) rig.bobber.position.copy(tipVec);
      else rig.bobber.position.set(THREE.MathUtils.lerp(tipVec.x, bx, f), THREE.MathUtils.lerp(tipVec.y, -0.75, f) + Math.sin(f * Math.PI) * 2.5, THREE.MathUtils.lerp(tipVec.z, -7.4, f));
      rig.bobber.material.color.setHex(isChaos ? 0xe879f9 : 0xef4444);
      lineEnd = rig.bobber.position;
    } else if (anim === "yank" && mesh) {
      const k = Math.min(1, animT / 0.85);
      rig.fish.visible = true; rig.fishMat.color.setHex(catchCol || 0x38bdf8);
      rig.fish.position.set(THREE.MathUtils.lerp(bx, px, k), THREE.MathUtils.lerp(-0.7, gy + 1.15, k) + Math.sin(k * Math.PI) * 3.1, THREE.MathUtils.lerp(-7.4, pz, k));
      rig.fish.rotation.set(k * 9, t * 8, Math.sin(t * 25) * 0.5);
      lineEnd = rig.fish.position;
    } else if (casting) {
      rig.bobber.visible = true;
      rig.bobber.position.set(bx, -0.75 + Math.sin(t * (biting ? 20 : 4)) * (biting ? 0.24 : 0.08), -7.4);
      rig.bobber.material.color.setHex(isChaos ? 0xe879f9 : biting ? 0xfde047 : 0xef4444);
      lineEnd = rig.bobber.position;
    }

    if (lineEnd && mesh && mesh.userData.rodPivot.visible) {
      mesh.userData.rodTip.getWorldPosition(tipVec);
      const pos = rig.lineGeo.attributes.position;
      pos.setXYZ(0, tipVec.x, tipVec.y, tipVec.z);
      pos.setXYZ(1, lineEnd.x, lineEnd.y, lineEnd.z);
      pos.needsUpdate = true;
      rig.line.visible = true;
    } else {
      rig.line.visible = false;
    }

    if (rig.splashT < 1) {
      rig.splashT = Math.min(1, rig.splashT + dt * 2.2);
      rig.splash.visible = true; rig.splash.position.set(rig.splashX, -0.78, -7.4);
      const sc = 0.6 + rig.splashT * 3.4; rig.splash.scale.set(sc, sc, 1); rig.splashMat.opacity = (1 - rig.splashT) * 0.85;
    } else {
      rig.splash.visible = false;
    }
  }

  function projectLabel(key, mesh, nick, swordLv, chatText, isMe, isFever) {
    const el = ensureLabel(key, isMe);
    projVec.set(mesh.position.x, mesh.position.y + 1.85, mesh.position.z).project(camera);
    if (projVec.z > 1) { el.style.display = "none"; return; }
    const cw = container.clientWidth || window.innerWidth;
    const ch = container.clientHeight || window.innerHeight;
    el.style.display = "flex";
    el.style.left = `${(projVec.x * 0.5 + 0.5) * cw}px`;
    el.style.top = `${(-projVec.y * 0.5 + 0.5) * ch}px`;
    const tag = swordLv > 0 ? `+${swordLv} ${nick}` : nick;
    el.querySelector(".p-name").textContent = isFever ? `👁️ ${tag}` : tag;
    const bub = el.querySelector(".p-bubble");
    if (chatText) { bub.textContent = chatText; bub.classList.remove("hidden"); } else bub.classList.add("hidden");
  }

  return {
    setMyVisual(av, lv, sw) { if (myMesh) scene.remove(myMesh); myMesh = makePlayerVisual(av, lv, sw); scene.add(myMesh); },
    setChaosMode(on) { chaosMode = !!on; },
    triggerSplash(x) { myRig.splashX = x; myRig.splashT = 0; },
    clearLabels() {
      labelEls.forEach((el) => el.remove()); labelEls.clear();
      remoteMeshes.forEach((rm) => scene.remove(rm)); remoteMeshes.clear();
      remoteRigs.forEach((rig) => disposeRig(scene, rig)); remoteRigs.clear();
      labelsEl.innerHTML = "";
    },
    resize,
    render(t, dt, me, bobber, remotes) {
      camera.position.x += (me.x - camera.position.x) * Math.min(1, dt * 8);
      camera.lookAt(camera.position.x, 2.0, -5.5);

      updateSky(t, dt, camera.position.x, me.x);
      boat.position.y = -0.78 + Math.sin(t * 2.2) * 0.1; boat.rotation.z = Math.sin(t * 1.8) * 0.05;
      const wAmp = chaosMode ? 0.55 : 0.22, wSpd = chaosMode ? 4.4 : 2.0;
      for (let i = 0; i < seaPos.count; i++) {
        seaPos.setY(i, baseSeaY[i] + Math.sin(seaPos.getX(i) * 0.22 + t * wSpd) * wAmp + Math.cos(seaPos.getZ(i) * 0.26 + t * 1.7) * 0.16);
      }
      seaPos.needsUpdate = true;
      clouds.forEach((c, i) => { c.visible = !chaosMode; c.position.x += dt * (0.4 + (i % 3) * 0.15); if (c.position.x > 52) c.position.x = -52; });

      const myGroundY = getGroundY(me.x);
      if (myMesh) {
        myMesh.position.set(me.x, myGroundY, me.z); myMesh.rotation.y = me.rot;
        animateAvatar(myMesh, me.walk, bobber.active, chaosMode, me.anim, me.animT || 0, bobber.golden || bobber.biting, t);
        myMesh.updateMatrixWorld(true);
        projectLabel("__me__", myMesh, me.nick, me.swordLv, me.displayChat ?? me.chat, true, chaosMode);
      }
      updateFishingRig(myRig, myMesh, me.x, me.z, myGroundY, bobber.x, bobber.active, bobber.golden || bobber.biting, me.anim, me.animT || 0, me.catchCol, chaosMode, t, dt);

      const alive = new Set();
      remotes.forEach((p, key) => {
        if (chaosMode !== !!p.fever) return;
        alive.add(key);
        const sig = `${p.av?.species}_${p.av?.color}_${p.av?.hat}_${p.lv}_${p.sw?.element}`;
        let rm = remoteMeshes.get(key);
        if (!rm || rm.userData.sig !== sig) {
          if (rm) scene.remove(rm);
          rm = makePlayerVisual(p.av, p.lv, p.sw); rm.userData.sig = sig;
          scene.add(rm); remoteMeshes.set(key, rm);
        }
        let rig = remoteRigs.get(key);
        if (!rig) { rig = makeFishingRig(scene); remoteRigs.set(key, rig); }

        const rGy = getGroundY(p.x);
        const rBx = typeof p.bx === "number" ? p.bx : p.x;
        rm.position.set(p.x, rGy, p.z); rm.rotation.y = p.rot || 0;
        animateAvatar(rm, p.walk || 0, p.cast, p.fever, p.anim || "", p.animT || 0, !!p.biting, t);
        rm.updateMatrixWorld(true);

        // 친구 투척 착수 / 챔질 시작 시 물보라 자동 트리거
        if (p.ant && p.ant !== rig.lastAnt) {
          rig.lastAnt = p.ant;
          rig.castSplashed = false;
          if (p.anim === "yank") { rig.splashX = rBx; rig.splashT = 0; }
        }
        if (p.anim === "cast" && (p.animT || 0) >= 0.78 && !rig.castSplashed) {
          rig.castSplashed = true; rig.splashX = rBx; rig.splashT = 0;
        }

        updateFishingRig(rig, rm, p.x, p.z, rGy, rBx, !!p.cast, !!p.biting, p.anim || "", p.animT || 0, p.catchCol || 0x38bdf8, !!p.fever, t, dt);
        projectLabel(key, rm, p.n, p.lv || 0, p.displayChat ?? p.chat, false, p.fever);
      });

      remoteMeshes.forEach((rm, key) => {
        if (!alive.has(key)) {
          scene.remove(rm); remoteMeshes.delete(key);
          disposeRig(scene, remoteRigs.get(key)); remoteRigs.delete(key);
          labelEls.get(key)?.remove(); labelEls.delete(key);
        }
      });

      renderer.render(scene, camera);
    }
  };
}
