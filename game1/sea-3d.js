import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { buildAvatarMesh, DEFAULT_AVATAR } from "./avatar-3d.js";
import { buildSwordMesh, getSunInfo } from "./sword-data.js";

export const PIER_BOUNDS = { minX: -14.2, maxX: 14.2, minZ: -3.9, maxZ: 3.4 };

export function getSeaZone(x, region = "west") {
  if (region === "east") {
    if (x <= -4.4) {
      return {
        id: "east_pier", name: "테트라포드 방파제", icon: "🧱",
        speed: 0.96, waitMult: 1.1, goldenP: 0.38, feverMult: 1.5,
        desc: "대게·산오징어 특산·판매가+15%·빙해구1.5배 (입질 10% 느림)"
      };
    }
    if (x >= 4.4) {
      return {
        id: "east_cliff", name: "해안 절벽 촛대바위", icon: "⛰️",
        speed: 0.94, waitMult: 1.25, goldenP: 0.36, feverMult: 1.0,
        desc: "고급·전설↑ · 대어 크기+18% (입질 25% 느림)"
      };
    }
    return {
      id: "east_beach", name: "에메랄드 모래해변", icon: "🏖️",
      speed: 1.0, waitMult: 0.75, goldenP: 0.44, feverMult: 1.0,
      desc: "입질 25% 빠름 · 황금입질↑ · 백사장 특산"
    };
  }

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

export function getGroundY(x, region = "west") {
  if (region === "east") {
    if (x <= -4.7) return 0.12;
    if (x < -4.0) return 0.12 + ((x + 4.7) / 0.7) * -0.26;
    if (x <= 4.0) return -0.14;
    if (x < 4.7) return -0.14 + ((x - 4.0) / 0.7) * 0.52;
    return 0.38;
  }
  if (x <= -4.7) return 0.0;
  if (x < -4.0) return ((x + 4.7) / 0.7) * -0.22;
  if (x <= 4.0) return -0.22;
  if (x < 4.7) return -0.22 + ((x - 4.0) / 0.7) * 0.48;
  return 0.26;
}

function makeRadialTex(size, stops) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d"), h = size / 2;
  const g = ctx.createRadialGradient(h, h, 0, h, h, h);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

function makeSunRaysTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  ctx.translate(128, 128);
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
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(112, 108, 18, 128, 128, 114);
  g.addColorStop(0, "#fff"); g.addColorStop(0.65, "#e2e8f0");
  g.addColorStop(0.92, "#94a3b8"); g.addColorStop(1, "rgba(148,163,184,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(128, 128, 114, 0, Math.PI * 2); ctx.fill();
  [[96, 102, 22], [156, 94, 15], [146, 152, 26], [94, 156, 13], [124, 124, 11]].forEach(([x, y, r]) => {
    ctx.fillStyle = "rgba(100,116,139,0.22)";
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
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

function makeTetrapod(mat) {
  const g = new THREE.Group();
  const dirs = [
    [0, 1, 0],
    [0.94, -0.33, 0],
    [-0.47, -0.33, 0.81],
    [-0.47, -0.33, -0.81]
  ];
  const up = new THREE.Vector3(0, 1, 0);
  dirs.forEach(([dx, dy, dz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.28, 0.92, 6), mat);
    const v = new THREE.Vector3(dx, dy, dz).normalize();
    leg.quaternion.setFromUnitVectors(up, v);
    leg.position.copy(v).multiplyScalar(0.38);
    g.add(leg);
  });
  return g;
}

function makePineTree() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.24, 1.5, 6),
    new THREE.MeshStandardMaterial({ color: 0x78350f, flatShading: true })
  );
  trunk.position.y = 0.75;
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, flatShading: true, roughness: 0.85 });
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.4, 7), leafMat); c1.position.y = 1.9;
  const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.25, 7), leafMat); c2.position.y = 2.75;
  g.add(trunk, c1, c2);
  return g;
}

function makePlayerVisual(avatarCfg, swordLv, swordMeta) {
  const root = buildAvatarMesh(avatarCfg || DEFAULT_AVATAR, swordLv || 0);
  if (root.userData.sword) root.userData.body.remove(root.userData.sword);
  const sw = buildSwordMesh(THREE, swordLv || 0, swordMeta || null);
  sw.position.set(0.04, 0.52, -0.28);
  sw.rotation.set(0.08, 0, -0.58);
  root.userData.body.add(sw);
  root.userData.sword = sw;

  const rodPivot = new THREE.Group();
  rodPivot.position.set(0.36, 0.54, 0.22);
  const rodMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.042, 2.55, 5),
    new THREE.MeshStandardMaterial({ color: 0x78350f, flatShading: true })
  );
  rodMesh.position.y = 1.27;
  const rodTip = new THREE.Object3D();
  rodTip.position.set(0, 2.55, 0);
  rodPivot.add(rodMesh, rodTip);
  rodPivot.visible = false;
  root.userData.body.add(rodPivot);
  root.userData.rodPivot = rodPivot;
  root.userData.rodTip = rodTip;

  const vortexGroup = new THREE.Group();
  const vortexOuterMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.88 });
  const vortexOuter = new THREE.Mesh(new THREE.RingGeometry(0.58, 1.02, 18), vortexOuterMat);
  vortexOuter.rotation.x = -Math.PI / 2;
  const vortexCoreMat = new THREE.MeshBasicMaterial({ color: 0x090514, side: THREE.DoubleSide, transparent: true, opacity: 0.88 });
  const vortexCore = new THREE.Mesh(new THREE.CircleGeometry(0.58, 18), vortexCoreMat);
  vortexCore.rotation.x = -Math.PI / 2;
  vortexCore.position.y = -0.01;
  const vortexInnerMat = new THREE.MeshBasicMaterial({ color: 0xfb7185, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
  const vortexInner = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.42, 14), vortexInnerMat);
  vortexInner.rotation.x = -Math.PI / 2;
  vortexInner.position.y = 0.015;
  vortexGroup.add(vortexCore, vortexOuter, vortexInner);
  vortexGroup.position.y = 0.06;
  vortexGroup.visible = false;
  root.add(vortexGroup);
  root.userData.vortex = vortexGroup;
  root.userData.vortexOuter = vortexOuter;
  root.userData.vortexInner = vortexInner;
  root.userData.vortexOuterMat = vortexOuterMat;
  root.userData.vortexInnerMat = vortexInnerMat;
  return root;
}

function makeFishingRig(scene) {
  const bobberMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xef4444, flatShading: true })
  );
  bobberMesh.visible = false;
  scene.add(bobberMesh);

  const fishMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, flatShading: true });
  const fishMesh = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 5), fishMat);
  fishMesh.visible = false;
  scene.add(fishMesh);

  const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const lineMat = new THREE.LineBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.85 });
  const fishingLine = new THREE.Line(lineGeo, lineMat);
  fishingLine.visible = false;
  scene.add(fishingLine);

  const splashMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, side: THREE.DoubleSide, transparent: true, opacity: 0 });
  const splashRing = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.42, 14), splashMat);
  splashRing.rotation.x = -Math.PI / 2;
  splashRing.visible = false;
  scene.add(splashRing);

  return {
    bobberMesh, fishMesh, fishMat, lineGeo, fishingLine, splashRing, splashMat,
    splashX: 0, splashT: 1,
    dispose() {
      scene.remove(bobberMesh, fishMesh, fishingLine, splashRing);
    }
  };
}

export function createSea3D(container, labelsEl) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1e293b, 0.0072);

  const camera = new THREE.PerspectiveCamera(58, 1, 0.2, 240);
  camera.position.set(-8.5, 7.2, 11.4);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight(0xffe4c4, 0x1e3a5f, 0.8);
  scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(0xffd29d, 1.05);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -18; sunLight.shadow.camera.right = 18;
  sunLight.shadow.camera.top = 14; sunLight.shadow.camera.bottom = -14;
  scene.add(sunLight, sunLight.target);

  // 해 · 달 · 별 · 갈매기
  const sunGroup = new THREE.Group();
  const sunCore = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeRadialTex(256, [[0, "#fff"], [0.32, "#fef3c7"], [0.58, "#fbbf24"], [0.82, "rgba(249,115,22,0.45)"], [1, "rgba(249,115,22,0)"]]),
    transparent: true, fog: false, depthWrite: false
  }));
  sunCore.scale.set(22, 22, 1);
  const sunRaysMat = new THREE.SpriteMaterial({ map: makeSunRaysTex(), transparent: true, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, opacity: 0.85 });
  const sunRays = new THREE.Sprite(sunRaysMat); sunRays.scale.set(46, 46, 1);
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
  scene.add(horizonGlow);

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
  for (let i = 0; i < 160; i++) starPos.push((Math.random() - 0.5) * 200, 6 + Math.random() * 34, -92 - Math.random() * 28);
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xf8fafc, size: 0.75, transparent: true, opacity: 0.85, fog: false });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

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

  // 서해 혼돈 심연: 거대한 관측자의 눈
  const chaosEye = new THREE.Group();
  const sclera = new THREE.Mesh(new THREE.SphereGeometry(7.2, 12, 10), new THREE.MeshBasicMaterial({ color: 0x1e0620, fog: false }));
  const iris = new THREE.Mesh(new THREE.CircleGeometry(4.4, 18), new THREE.MeshBasicMaterial({ color: 0xe11d48, fog: false }));
  iris.position.z = 6.9;
  const pupil = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.2, 0.4), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }));
  pupil.position.z = 7.2;
  const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(9.6, 0.32, 6, 20), new THREE.MeshBasicMaterial({ color: 0xc084fc, fog: false }));
  chaosEye.add(sclera, iris, pupil, eyeRing);
  chaosEye.visible = false;
  scene.add(chaosEye);

  // 동해 혼돈 《❄️ 백야의 빙해구》: 3D 오로라 리본 + 공중 부유 빙산 파편 + 눈보라 파티클
  const frostGroup = new THREE.Group();
  const auroraRibbons = [];
  [0x38bdf8, 0x2dd4bf, 0xa5f3fc].forEach((hex, idx) => {
    const geo = new THREE.PlaneGeometry(110, 12, 26, 2);
    const mat = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.34, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 18 + idx * 4.5, -56 - idx * 8);
    frostGroup.add(mesh);
    auroraRibbons.push({ mesh, geo, baseZ: mesh.position.z, idx });
  });
  const iceShards = [];
  const shardMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x0284c7, emissiveIntensity: 0.45, roughness: 0.15, metalness: 0.25, flatShading: true });
  for (let i = 0; i < 9; i++) {
    const sh = new THREE.Mesh(new THREE.OctahedronGeometry(1.6 + (i % 3) * 0.9, 0), shardMat);
    sh.scale.set(0.75, 1.8, 0.75);
    sh.position.set(-24 + i * 6, 5.5 + (i % 3) * 2.8, -16 - (i % 4) * 7);
    frostGroup.add(sh);
    iceShards.push({ mesh: sh, baseY: sh.position.y, phase: i * 1.1 });
  }
  const snowPos = new Float32Array(260 * 3);
  for (let i = 0; i < 260; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 48;
    snowPos[i * 3 + 1] = Math.random() * 18;
    snowPos[i * 3 + 2] = -24 + Math.random() * 34;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
  const snowPts = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.32, transparent: true, opacity: 0.9 }));
  frostGroup.add(snowPts);
  frostGroup.visible = false;
  scene.add(frostGroup);

  const clouds = [], cloudMat = new THREE.MeshStandardMaterial({ color: 0xfff1e6, flatShading: true, roughness: 0.95 });
  for (let i = 0; i < 7; i++) {
    const cg = new THREE.Group();
    const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), cloudMat);
    const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 0), cloudMat);
    b2.position.set(2.2, -0.3, 0);
    cg.add(b1, b2);
    cg.position.set(-42 + i * 14, 16 + (i % 3) * 3, -62 - (i % 2) * 14);
    scene.add(cg);
    clouds.push(cg);
  }

  // 공용 3D 바다 메시
  const seaGeo = new THREE.PlaneGeometry(210, 125, 46, 30);
  seaGeo.rotateX(-Math.PI / 2);
  const seaPos = seaGeo.attributes.position;
  const baseSeaY = Float32Array.from({ length: seaPos.count }, (_, i) => seaPos.getY(i));
  const seaMat = new THREE.MeshStandardMaterial({ color: 0x0c5b82, roughness: 0.48, metalness: 0.16, flatShading: true });
  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.position.set(0, -0.95, -64);
  scene.add(seaMesh);

  // === 서해안 3구역 지형 그룹 (부둣가 · 갯벌 · 갯바위) ===
  const westCoast = new THREE.Group();
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xb47746, flatShading: true, roughness: 0.88 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x7c4620, flatShading: true });
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(10.2, 1.3, 9.4), deckMat);
  pierDeck.position.set(-9.5, -0.65, 0.2); pierDeck.receiveShadow = true; westCoast.add(pierDeck);
  for (let x = -14; x <= -5; x += 1.8) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 9.3), railMat);
    p.position.set(x, 0.01, 0.2); westCoast.add(p);
  }
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.14, 0.16), railMat);
  topRail.position.set(-9.5, 0.9, -4.35); topRail.castShadow = true; westCoast.add(topRail);
  const midRail = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.1, 0.12), railMat);
  midRail.position.set(-9.5, 0.48, -4.35); westCoast.add(midRail);
  for (let x = -14.2; x <= -4.6; x += 2.4) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.0, 0.18), railMat);
    post.position.set(x, 0.5, -4.35); westCoast.add(post);
  }
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.75), railMat);
  bench.position.set(-7.6, 0.48, 2.4); westCoast.add(bench);
  [0xdc2626, 0xf8fafc, 0xdc2626, 0xf8fafc].forEach((c, i) => {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.62 - i * 0.08, 0.7 - i * 0.08, 0.95, 7), new THREE.MeshStandardMaterial({ color: c, flatShading: true }));
    seg.position.set(-13.7, 0.48 + i * 0.95, -3.5); westCoast.add(seg);
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  beacon.position.set(-13.7, 4.15, -3.5); westCoast.add(beacon);

  const westBoat = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.65, 1.45), new THREE.MeshStandardMaterial({ color: 0x7c2d12, flatShading: true }));
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 1.0), new THREE.MeshStandardMaterial({ color: 0xf8fafc, flatShading: true }));
  cabin.position.set(-0.3, 0.6, 0); westBoat.add(hull, cabin);
  westBoat.position.set(-10.8, -0.78, -6.5); westCoast.add(westBoat);

  const rampL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 9.2), railMat);
  rampL.position.set(-4.35, -0.22, 0.2); rampL.rotation.z = -0.28; westCoast.add(rampL);

  const mudMat = new THREE.MeshStandardMaterial({ color: 0x4b4239, roughness: 0.36, metalness: 0.14, flatShading: true });
  const mudDeck = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.2, 9.8), mudMat);
  mudDeck.position.set(0, -0.82, 0.2); mudDeck.receiveShadow = true; westCoast.add(mudDeck);
  const puddleMat = new THREE.MeshStandardMaterial({ color: 0x1e4e68, roughness: 0.18, metalness: 0.35 });
  [[-2.1, -1.6, 1.3], [1.4, 0.8, 1.5], [-0.4, 2.2, 1.0], [2.4, -2.2, 1.1]].forEach(([px, pz, r]) => {
    const pud = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.04, 8), puddleMat);
    pud.position.set(px, -0.21, pz); westCoast.add(pud);
  });
  [-3.2, -1.0, 1.2, 3.2].forEach((sx) => {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.1, 5), railMat);
    st.position.set(sx, 0.2, -4.3); westCoast.add(st);
  });
  [[-2.6, 1.4], [0.6, -1.1], [2.8, 1.9]].forEach(([cx, cz]) => {
    const crab = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.2), new THREE.MeshStandardMaterial({ color: 0xe11d48, flatShading: true }));
    crab.position.set(cx, -0.15, cz); westCoast.add(crab);
  });

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569, flatShading: true, roughness: 0.88 });
  const rockDeck = new THREE.Mesh(new THREE.BoxGeometry(10.6, 1.6, 9.8), rockMat);
  rockDeck.position.set(9.7, -0.54, 0.2); rockDeck.receiveShadow = true; westCoast.add(rockDeck);
  const rampR = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.3, 9.2), rockMat);
  rampR.position.set(4.35, 0.02, 0.2); rampR.rotation.z = 0.36; westCoast.add(rampR);
  [[13.4, 1.1, -3.4, 1.8], [11.6, 0.85, 2.9, 1.35], [7.2, 0.72, 3.1, 1.1], [13.8, 1.35, 2.0, 1.5]].forEach(([rx, ry, rz, s]) => {
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
    b.position.set(rx, ry, rz); b.castShadow = true; westCoast.add(b);
  });
  scene.add(westCoast);

  // === 동해안 3구역 지형 그룹 (테트라포드 방파제 · 에메랄드 모래해변 · 해안 절벽 촛대바위) ===
  const eastCoast = new THREE.Group();
  const concMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, flatShading: true, roughness: 0.85 });
  const tetraMat = new THREE.MeshStandardMaterial({ color: 0x64748b, flatShading: true, roughness: 0.9 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, flatShading: true, roughness: 0.92 });
  const cliffMat = new THREE.MeshStandardMaterial({ color: 0x334155, flatShading: true, roughness: 0.88 });

  // 좌: 테트라포드 방파제
  const ePier = new THREE.Mesh(new THREE.BoxGeometry(10.2, 1.5, 9.4), concMat);
  ePier.position.set(-9.5, -0.63, 0.2); ePier.receiveShadow = true; eastCoast.add(ePier);
  const curb = new THREE.Mesh(new THREE.BoxGeometry(10.1, 0.32, 0.45), tetraMat);
  curb.position.set(-9.5, 0.28, -4.35); eastCoast.add(curb);
  // 삼발이 테트라포드 줄지어 배치
  for (let x = -14.0; x <= -5.2; x += 1.45) {
    const tp = makeTetrapod(tetraMat);
    tp.position.set(x, -0.15, -5.05 + (Math.sin(x) * 0.2));
    tp.rotation.set(x * 0.4, x * 0.7, 0.2);
    eastCoast.add(tp);
  }
  // 동해 하얀 등대
  [0xf8fafc, 0x0284c7, 0xf8fafc, 0x0284c7].forEach((c, i) => {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.58 - i * 0.07, 0.66 - i * 0.07, 0.98, 8), new THREE.MeshStandardMaterial({ color: c, flatShading: true }));
    seg.position.set(-13.7, 0.6 + i * 0.98, -3.5); eastCoast.add(seg);
  });
  const eBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
  eBeacon.position.set(-13.7, 4.35, -3.5); eastCoast.add(eBeacon);

  // 오징어 집어등 어선
  const squidBoat = new THREE.Group();
  const sHull = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.68, 1.55), new THREE.MeshStandardMaterial({ color: 0x0f172a, flatShading: true }));
  const sCab = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.72, 1.05), new THREE.MeshStandardMaterial({ color: 0xf8fafc, flatShading: true }));
  sCab.position.set(0.3, 0.62, 0); squidBoat.add(sHull, sCab);
  for (let i = -2; i <= 2; i++) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    bulb.position.set(i * 0.65, 1.38, 0); squidBoat.add(bulb);
  }
  squidBoat.position.set(-10.4, -0.78, -8.2); eastCoast.add(squidBoat);

  const eRampL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 9.2), concMat);
  eRampL.position.set(-4.35, -0.02, 0.2); eRampL.rotation.z = -0.32; eastCoast.add(eRampL);

  // 중앙: 에메랄드 모래해변 + 해송(소나무) + 파라솔
  const beachDeck = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.2, 9.8), sandMat);
  beachDeck.position.set(0, -0.74, 0.2); beachDeck.receiveShadow = true; eastCoast.add(beachDeck);
  [[-2.8, 3.0], [2.6, 3.1]].forEach(([px, pz]) => {
    const pine = makePineTree();
    pine.position.set(px, -0.14, pz);
    eastCoast.add(pine);
  });
  // 해변 파라솔
  const paraPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 6), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
  paraPole.position.set(0.4, 0.86, 2.4);
  const paraTop = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.55, 8), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, flatShading: true }));
  paraTop.position.set(0.4, 1.95, 2.4);
  eastCoast.add(paraPole, paraTop);

  // 우: 해안 절벽 & 추암 촛대바위
  const cliffDeck = new THREE.Mesh(new THREE.BoxGeometry(10.6, 1.8, 9.8), cliffMat);
  cliffDeck.position.set(9.7, -0.52, 0.2); cliffDeck.receiveShadow = true; eastCoast.add(cliffDeck);
  const eRampR = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.3, 9.2), cliffMat);
  eRampR.position.set(4.35, 0.12, 0.2); eRampR.rotation.z = 0.45; eastCoast.add(eRampR);

  // 추암 촛대바위 시그니처 (바다 위 우뚝 솟은 해식 기둥)
  const candleBase = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.35, 3.4, 7), cliffMat);
  candleBase.position.set(11.4, 0.9, -7.8);
  const candleTop = new THREE.Mesh(new THREE.ConeGeometry(0.68, 2.5, 7), cliffMat);
  candleTop.position.set(11.4, 3.85, -7.8);
  const candleFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), new THREE.MeshStandardMaterial({ color: 0x94a3b8, flatShading: true }));
  candleFlame.position.set(11.4, 5.2, -7.8);
  eastCoast.add(candleBase, candleTop, candleFlame);

  // 주상절리 육각 바위 기둥들
  [[13.5, 1.5, -3.4, 1.1, 2.6], [12.4, 1.2, 2.9, 1.0, 2.2], [7.2, 0.9, 3.2, 0.85, 1.5], [14.0, 1.9, 1.6, 1.2, 3.2]].forEach(([rx, ry, rz, rad, h]) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.85, rad, h, 6), cliffMat);
    col.position.set(rx, ry, rz); col.castShadow = true; eastCoast.add(col);
  });

  eastCoast.visible = false;
  scene.add(eastCoast);

  let region = "west";
  let chaosMode = false;
  let myMesh = null;
  const myRig = makeFishingRig(scene);
  const remoteMeshes = new Map();
  const remoteRigs = new Map();
  const labelEls = new Map();

  function ensureLabel(key, isMe) {
    let el = labelEls.get(key);
    if (!el) {
      el = document.createElement("div");
      el.className = "p-tag";
      el.innerHTML = `<div class="p-bubble hidden"></div><div class="p-name${isMe ? " me" : ""}"></div>`;
      labelsEl.appendChild(el);
      labelEls.set(key, el);
    }
    return el;
  }

  function updateSky(t, dt, camX, meX) {
    const isEast = region === "east";

    if (chaosMode) {
      sunGroup.visible = horizonGlow.visible = moonGroup.visible = stars.visible = false;
      gulls.forEach((g) => { g.mesh.visible = false; });

      if (isEast) {
        // 동해 혼돈: 《❄️ 백야의 빙해구》 (오로라 · 빙산 · 눈보라)
        chaosEye.visible = false;
        frostGroup.visible = true;
        frostGroup.position.x = camX * 0.7;
        scene.background = new THREE.Color(0x03182b);
        scene.fog.color.setHex(0x072c46);
        sunLight.color.setHex(0x7dd3fc);
        sunLight.intensity = 1.2;
        hemi.intensity = 0.95;
        seaMat.color.setHex(0x0e4d6c);
        concMat.color.setHex(0x1e3a5f);
        sandMat.color.setHex(0xbae6fd);
        cliffMat.color.setHex(0x0f2942);

        auroraRibbons.forEach((ar) => {
          const p = ar.geo.attributes.position;
          for (let i = 0; i < p.count; i++) {
            const px = p.getX(i);
            p.setZ(i, Math.sin(px * 0.08 + t * (1.2 + ar.idx * 0.35)) * 5.5);
          }
          p.needsUpdate = true;
        });
        iceShards.forEach((sh) => {
          sh.mesh.position.y = sh.baseY + Math.sin(t * 1.4 + sh.phase) * 0.8;
          sh.mesh.rotation.y += dt * 0.55;
        });
        const sp = snowGeo.attributes.position;
        for (let i = 0; i < sp.count; i++) {
          let sy = sp.getY(i) - dt * 3.8;
          let sx = sp.getX(i) + Math.sin(t + i) * dt * 1.6;
          if (sy < -1) sy = 17;
          sp.setXYZ(i, sx, sy, sp.getZ(i));
        }
        sp.needsUpdate = true;
        return;
      }

      // 서해 혼돈: 보라/검붉은 심연 + 관측자의 눈
      frostGroup.visible = false;
      scene.background = new THREE.Color(0x0b0214);
      scene.fog.color.setHex(0x22042c);
      sunLight.color.setHex(0xf43f5e);
      sunLight.intensity = 1.1;
      seaMat.color.setHex(0x3b0764);
      deckMat.color.setHex(0x2e1065);
      mudMat.color.setHex(0x1f0b2e);
      rockMat.color.setHex(0x271338);
      hemi.intensity = 0.7;
      chaosEye.visible = true;
      chaosEye.position.set(camX * 0.85, 12, -52);
      eyeRing.rotation.z = t * 0.9;
      eyeRing.rotation.x = Math.sin(t) * 0.35;
      pupil.position.x = Math.max(-2.2, Math.min(2.2, (meX - camX * 0.85) * 0.25));
      return;
    }

    // 일반 모드 복원
    chaosEye.visible = false;
    frostGroup.visible = false;
    deckMat.color.setHex(0xb47746);
    mudMat.color.setHex(0x4b4239);
    rockMat.color.setHex(0x475569);
    concMat.color.setHex(0x94a3b8);
    sandMat.color.setHex(0xfde68a);
    cliffMat.color.setHex(0x334155);

    const now = new Date();
    const elev = getSunInfo(now, region).elevDeg;
    const isNight = elev < -2, isGolden = elev >= -2 && elev < 16;
    const sunY = 4.2 + Math.max(-4, Math.min(45, elev)) * 0.38;
    const sunX = camX * 0.75 + Math.max(-14, Math.min(14, ((now.getHours() + now.getMinutes() / 60 - 12) / 6) * 10));
    sunGroup.position.set(sunX, sunY, -98);
    sunGroup.visible = elev > -5;
    sunRaysMat.rotation = t * 0.08;
    horizonGlow.position.set(sunX, 3.8, -104);
    horizonGlow.visible = isGolden;

    const moonY = 7.5 + Math.max(0, Math.min(45, -elev)) * 0.32;
    const moonX = camX * 0.75 + Math.sin((now.getHours() + now.getMinutes() / 60) * 0.26) * 10;
    moonGroup.position.set(moonX, moonY, -96);
    moonGroup.visible = elev < 3;
    stars.visible = elev < 1;
    stars.position.x = camX * 0.6;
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

    sunLight.target.position.set(camX, 0, 0);
    sunLight.target.updateMatrixWorld();

    if (isNight) {
      scene.background = new THREE.Color(isEast ? 0x05182e : 0x071329);
      scene.fog.color.setHex(isEast ? 0x0a2540 : 0x0d1f3d);
      sunLight.color.setHex(0x93c5fd); sunLight.intensity = 0.68; sunLight.position.set(camX + 4, 14, -24);
      seaMat.color.setHex(isEast ? 0x0a4966 : 0x0b3556);
      hemi.intensity = 0.56; cloudMat.color.setHex(0x334155);
    } else if (isGolden) {
      scene.background = new THREE.Color(isEast ? 0xf29f6d : 0xe88358);
      scene.fog.color.setHex(isEast ? 0xf6b88e : 0xf3a377);
      sunLight.color.setHex(0xffbe76); sunLight.intensity = 0.94; sunLight.position.set(camX, 9, -26);
      seaMat.color.setHex(isEast ? 0x0e7490 : 0x0f567a);
      hemi.intensity = 0.8; cloudMat.color.setHex(0xffd7ba);
    } else {
      scene.background = new THREE.Color(isEast ? 0x22d3ee : 0x38bdf8);
      scene.fog.color.setHex(isEast ? 0x7dd3fc : 0x93d5f8);
      sunLight.color.setHex(0xfff5db); sunLight.intensity = 1.08; sunLight.position.set(camX, 18, -22);
      seaMat.color.setHex(isEast ? 0x0891b2 : 0x0c6b96);
      hemi.intensity = 0.92; cloudMat.color.setHex(0xf8fafc);
    }
  }

  const resize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  window.addEventListener("resize", resize);
  resize();

  function animateAvatar(mesh, walk, casting, isFever, anim, animT, biting, t, isSucking = false, suckT = 0) {
    const u = mesh.userData;
    const sw = walk > 0 ? Math.sin(walk) * 0.5 : 0;
    u.leftLeg.rotation.x = sw;
    u.rightLeg.rotation.x = -sw;
    u.leftArm.rotation.x = -sw * 0.7;
    u.body.rotation.x = 0;
    u.body.rotation.y = 0;
    u.body.rotation.z = 0;
    u.body.scale.set(1, 1, 1);
    u.leftLeg.visible = true;
    u.rightLeg.visible = true;
    let hop = walk > 0 ? Math.abs(Math.sin(walk)) * 0.22 : Math.sin(t * 2.5) * 0.025;
    const showRod = !isSucking && (!!casting || anim === "cast" || anim === "yank");

    if (isSucking) {
      const p = Math.max(0, Math.min(1, suckT || 0));
      u.body.rotation.y = t * (10 + p * 18);
      u.body.rotation.z = Math.sin(t * 32) * 0.28;
      u.leftArm.rotation.x = -2.6;
      u.rightArm.rotation.x = -2.6;
      hop = -Math.pow(p, 1.45) * 1.35 + Math.sin(t * 28) * 0.05;
      const sc = Math.max(0.16, 1 - p * 0.8);
      u.body.scale.set(sc, sc, sc);
      u.leftLeg.visible = p < 0.55;
      u.rightLeg.visible = p < 0.55;
    } else if (anim === "cast") {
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
    } else {
      u.rightArm.rotation.x = sw * 0.7;
    }

    u.body.position.y = hop;
    if (u.rodPivot) u.rodPivot.visible = showRod;
    if (u.vortex) {
      u.vortex.visible = !!isFever || !!isSucking;
      const cOuter = region === "east" ? 0x38bdf8 : 0xf43f5e;
      const cInner = region === "east" ? 0xe0f2fe : 0xfb7185;
      if (u.vortexOuterMat) u.vortexOuterMat.color.setHex(cOuter);
      if (u.vortexInnerMat) u.vortexInnerMat.color.setHex(cInner);
      if (isSucking) {
        const p = Math.max(0, Math.min(1, suckT || 0));
        const sc = 0.85 + p * 1.95;
        u.vortex.scale.set(sc, 1, sc);
        u.vortexOuter.rotation.z = t * 11;
        u.vortexInner.rotation.z = -t * 16;
      } else {
        u.vortex.scale.set(1, 1, 1);
        u.vortexOuter.rotation.z = t * 4;
        u.vortexInner.rotation.z = -t * 6;
      }
    }
  }

  const projVec = new THREE.Vector3(), tipVec = new THREE.Vector3();
  function projectLabel(key, mesh, nick, swordLv, chatText, isMe, isFever, isSucking = false) {
    const el = ensureLabel(key, isMe);
    projVec.set(mesh.position.x, mesh.position.y + 1.58, mesh.position.z).project(camera);
    if (projVec.z > 1 || projVec.z < -1) { el.style.display = "none"; return; }
    const cRect = renderer.domElement.getBoundingClientRect();
    const lRect = labelsEl.getBoundingClientRect();
    const w = cRect.width || container.clientWidth || window.innerWidth;
    const h = cRect.height || container.clientHeight || window.innerHeight;
    const offX = cRect.left - lRect.left;
    const offY = cRect.top - lRect.top;
    el.style.display = "flex";
    el.style.left = `${offX + (projVec.x * 0.5 + 0.5) * w}px`;
    el.style.top = `${offY + (-projVec.y * 0.5 + 0.5) * h}px`;
    const tag = swordLv > 0 ? `+${swordLv} ${nick}` : nick;
    const prefix = isSucking
      ? (region === "east" ? "❄️ [침잠중] " : "🌀 [흡입중] ")
      : isFever ? (region === "east" ? "❄️ " : "👁️ ") : "";
    el.querySelector(".p-name").textContent = `${prefix}${tag}`;
    const bub = el.querySelector(".p-bubble");
    if (chatText) { bub.textContent = chatText; bub.classList.remove("hidden"); }
    else bub.classList.add("hidden");
  }

  function updateFishingRig(rig, mesh, x, z, groundY, anim, animT, active, golden, biting, catchCol, isFever, t, dt) {
    let lineEnd = null;
    rig.fishMesh.visible = false;
    rig.bobberMesh.visible = false;
    const bobColor = isFever ? (region === "east" ? 0x38bdf8 : 0xe879f9) : golden ? 0xfde047 : 0xef4444;

    if (anim === "cast" && mesh) {
      mesh.userData.rodTip.getWorldPosition(tipVec);
      const f = Math.max(0, Math.min(1, (animT - 0.35) / 0.65));
      rig.bobberMesh.visible = true;
      if (f <= 0) rig.bobberMesh.position.copy(tipVec);
      else rig.bobberMesh.position.set(
        THREE.MathUtils.lerp(tipVec.x, x, f),
        THREE.MathUtils.lerp(tipVec.y, -0.75, f) + Math.sin(f * Math.PI) * 2.5,
        THREE.MathUtils.lerp(tipVec.z, -7.4, f)
      );
      rig.bobberMesh.material.color.setHex(bobColor);
      lineEnd = rig.bobberMesh.position;
    } else if (anim === "yank" && mesh) {
      const k = Math.min(1, animT / 0.85);
      rig.fishMesh.visible = true;
      rig.fishMat.color.setHex(catchCol || 0x38bdf8);
      rig.fishMesh.position.set(
        THREE.MathUtils.lerp(x, x, k),
        THREE.MathUtils.lerp(-0.7, groundY + 1.15, k) + Math.sin(k * Math.PI) * 3.1,
        THREE.MathUtils.lerp(-7.4, z, k)
      );
      rig.fishMesh.rotation.set(k * 9, t * 8, Math.sin(t * 25) * 0.5);
      lineEnd = rig.fishMesh.position;
    } else if (active) {
      rig.bobberMesh.visible = true;
      rig.bobberMesh.position.set(x, -0.75 + Math.sin(t * (golden || biting ? 20 : 4)) * (golden || biting ? 0.24 : 0.08), -7.4);
      rig.bobberMesh.material.color.setHex(bobColor);
      lineEnd = rig.bobberMesh.position;
    }

    if (lineEnd && mesh && mesh.userData.rodPivot.visible) {
      mesh.userData.rodTip.getWorldPosition(tipVec);
      const pos = rig.lineGeo.attributes.position;
      pos.setXYZ(0, tipVec.x, tipVec.y, tipVec.z);
      pos.setXYZ(1, lineEnd.x, lineEnd.y, lineEnd.z);
      pos.needsUpdate = true;
      rig.fishingLine.visible = true;
    } else {
      rig.fishingLine.visible = false;
    }

    if (rig.splashT < 1) {
      rig.splashT = Math.min(1, rig.splashT + dt * 2.2);
      rig.splashRing.visible = true;
      rig.splashRing.position.set(rig.splashX, -0.78, -7.4);
      const sc = 0.6 + rig.splashT * 3.4;
      rig.splashRing.scale.set(sc, sc, 1);
      rig.splashMat.opacity = (1 - rig.splashT) * 0.85;
    } else {
      rig.splashRing.visible = false;
    }
  }

  return {
    setSeaRegion(reg = "west") {
      region = reg === "east" ? "east" : "west";
      westCoast.visible = region === "west";
      eastCoast.visible = region === "east";
    },
    setMyVisual(av, lv, sw) {
      if (myMesh) scene.remove(myMesh);
      myMesh = makePlayerVisual(av, lv, sw);
      scene.add(myMesh);
    },
    setChaosMode(on) { chaosMode = !!on; },
    triggerSplash(x) { myRig.splashX = x; myRig.splashT = 0; },
    clearLabels() {
      labelEls.forEach((el) => el.remove()); labelEls.clear();
      remoteMeshes.forEach((rm) => scene.remove(rm)); remoteMeshes.clear();
      remoteRigs.forEach((rg) => rg.dispose()); remoteRigs.clear();
      labelsEl.innerHTML = "";
    },
    resize,
    render(t, dt, me, bobber, remotes) {
      camera.position.x += (me.x - camera.position.x) * Math.min(1, dt * 8);
      const shk = me.sucking ? (0.14 + (me.suckT || 0) * 0.24) : 0;
      const sx = shk ? (Math.random() - 0.5) * shk : 0;
      const sy = shk ? (Math.random() - 0.5) * shk : 0;
      camera.lookAt(camera.position.x + sx, 2.0 + sy, -5.5);

      updateSky(t, dt, camera.position.x, me.x);
      westBoat.position.y = -0.78 + Math.sin(t * 2.2) * 0.1;
      westBoat.rotation.z = Math.sin(t * 1.8) * 0.05;
      squidBoat.position.y = -0.78 + Math.sin(t * 2.4 + 1) * 0.12;
      squidBoat.rotation.z = Math.sin(t * 1.9) * 0.06;

      const wAmp = chaosMode ? (region === "east" ? 0.36 : 0.55) : (region === "east" ? 0.28 : 0.22);
      const wSpd = chaosMode ? 4.2 : (region === "east" ? 2.4 : 2.0);
      for (let i = 0; i < seaPos.count; i++) {
        seaPos.setY(i, baseSeaY[i] + Math.sin(seaPos.getX(i) * 0.22 + t * wSpd) * wAmp + Math.cos(seaPos.getZ(i) * 0.26 + t * 1.7) * 0.16);
      }
      seaPos.needsUpdate = true;

      clouds.forEach((c, i) => {
        c.visible = !chaosMode;
        c.position.x += dt * (0.4 + (i % 3) * 0.15);
        if (c.position.x > 52) c.position.x = -52;
      });

      const myGroundY = getGroundY(me.x, region);
      if (myMesh) {
        myMesh.position.set(me.x, myGroundY, me.z);
        myMesh.rotation.y = me.rot;
        animateAvatar(myMesh, me.walk, bobber.active, chaosMode, me.anim, me.animT || 0, bobber.golden || bobber.biting, t, !!me.sucking, me.suckT || 0);
        myMesh.updateMatrixWorld(true);
        projectLabel("__me__", myMesh, me.nick, me.swordLv, me.chat, true, chaosMode, !!me.sucking);
      }
      updateFishingRig(myRig, myMesh, bobber.active ? bobber.x : me.x, me.z, myGroundY, me.anim, me.animT || 0, bobber.active && !me.sucking, bobber.golden, bobber.biting, me.catchCol, chaosMode, t, dt);

      const alive = new Set();
      remotes.forEach((p, key) => {
        const visibleInDim = chaosMode ? !!p.fever : (!p.fever || !!p.suck);
        if (!visibleInDim) return;
        alive.add(key);
        const sig = `${p.av?.species}_${p.av?.color}_${p.av?.hat}_${p.lv}_${p.sw?.element}`;
        let rm = remoteMeshes.get(key);
        if (!rm || rm.userData.sig !== sig) {
          if (rm) scene.remove(rm);
          rm = makePlayerVisual(p.av, p.lv, p.sw);
          rm.userData.sig = sig;
          scene.add(rm);
          remoteMeshes.set(key, rm);
        }
        let rg = remoteRigs.get(key);
        if (!rg) { rg = makeFishingRig(scene); remoteRigs.set(key, rg); }

        const gy = getGroundY(p.x, region);
        rm.position.set(p.x, gy, p.z);
        rm.rotation.y = p.rot || 0;
        animateAvatar(rm, p.walk || 0, p.cast, p.fever, p.anim || "", p.animT || 0, false, t, !!p.suck, p.suckT || 0);
        rm.updateMatrixWorld(true);
        projectLabel(key, rm, p.n, p.lv || 0, p.chat, false, p.fever, !!p.suck);
        updateFishingRig(rg, rm, p.x, p.z, gy, p.anim || "", p.animT || 0, !!p.cast && !p.suck, false, false, 0x38bdf8, !!p.fever, t, dt);
      });

      remoteMeshes.forEach((rm, key) => {
        if (!alive.has(key)) {
          scene.remove(rm); remoteMeshes.delete(key);
          const rg = remoteRigs.get(key); if (rg) { rg.dispose(); remoteRigs.delete(key); }
          const lb = labelEls.get(key); if (lb) { lb.remove(); labelEls.delete(key); }
        }
      });

      renderer.render(scene, camera);
    }
  };
}
