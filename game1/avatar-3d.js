import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { buildSwordMesh, getSwordInfo } from "./sword-data.js";

export const SPECIES_LIST = [
  { id: "human",    name: "인간",     emoji: "🧑", def: "#fbbf90" },
  { id: "shiba",    name: "시바견",   emoji: "🐕", def: "#e59a4b" },
  { id: "cat",      name: "고양이",   emoji: "🐱", def: "#f8fafc" },
  { id: "chick",    name: "병아리",   emoji: "🐥", def: "#facc15" },
  { id: "duck",     name: "오리",     emoji: "🦆", def: "#f8fafc" },
  { id: "penguin",  name: "펭귄",     emoji: "🐧", def: "#1e293b" },
  { id: "bear",     name: "곰",       emoji: "🐻", def: "#854d0e" },
  { id: "panda",    name: "판다",     emoji: "🐼", def: "#f8fafc" },
  { id: "frog",     name: "개구리",   emoji: "🐸", def: "#22c55e" },
  { id: "rabbit",   name: "토끼",     emoji: "🐰", def: "#fbcfe8" },
  { id: "fox",      name: "여우",     emoji: "🦊", def: "#ea580c" },
  { id: "capybara", name: "카피바라", emoji: "🦫", def: "#a16207" }
];

export const COLOR_PALETTE = [
  "#e59a4b", "#f8fafc", "#facc15", "#ea580c", "#854d0e",
  "#22c55e", "#fbcfe8", "#38bdf8", "#a855f7", "#334155"
];

export const HAT_LIST = [
  { id: "none",    name: "없음",     emoji: "✖️" },
  { id: "beanie",  name: "겨울비니", emoji: "🧶" },
  { id: "straw",   name: "밀짚모자", emoji: "👒" },
  { id: "crown",   name: "왕관",     emoji: "👑" },
  { id: "glasses", name: "선글라스", emoji: "🕶️" }
];

export const DEFAULT_AVATAR = { species: "shiba", color: "#e59a4b", hat: "beanie" };

const box = (w, h, d, col, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: col, flatShading: true, roughness: 0.72 })
  );
  m.position.set(x, y, z); m.castShadow = true; return m;
};

export function buildAvatarMesh(cfg = DEFAULT_AVATAR, swordLv = 0, T = THREE, opts = {}) {
  const sp = cfg.species || "shiba";
  const mainCol = cfg.color || "#e59a4b";
  const heroPose = opts && opts.pose === "hero";
  const swordMeta = (opts && opts.swordMeta) || null;
  const root = new T.Group();
  const body = new T.Group();
  root.add(body);

  // 다리
  const legCol = sp === "panda" ? 0x111827 : sp === "chick" || sp === "duck" || sp === "penguin" ? 0xf97316 : sp === "human" ? 0x1e3a8a : mainCol;
  const leftLeg = box(0.2, 0.28, 0.2, legCol, -0.15, 0.14, 0);
  const rightLeg = box(0.2, 0.28, 0.2, legCol, 0.15, 0.14, 0);
  root.add(leftLeg, rightLeg);

  // 몸통 & 팔/날개
  const torsoCol = sp === "human" ? 0x2563eb : mainCol;
  body.add(box(0.56, 0.48, 0.42, torsoCol, 0, 0.5, 0));
  if (sp === "penguin" || sp === "shiba" || sp === "fox" || sp === "frog") {
    body.add(box(0.36, 0.34, 0.06, sp === "frog" ? 0xbef264 : 0xf8fafc, 0, 0.48, 0.2));
  }
  const armCol = sp === "panda" ? 0x111827 : mainCol;
  const leftArm = box(0.16, 0.34, 0.18, armCol, -0.36, 0.5, 0);
  const rightArm = box(0.16, 0.34, 0.18, armCol, 0.36, 0.5, 0);
  body.add(leftArm, rightArm);

  // 머리 (인간은 살구색 고정, 동물은 선택색)
  const headCol = sp === "human" ? 0xfed7aa : mainCol;
  body.add(box(0.62, 0.54, 0.56, headCol, 0, 0.98, 0));

  // 눈 & 종족별 특징 파츠
  const eyeY = sp === "frog" ? 1.28 : 1.02;
  const eyeZ = sp === "frog" ? 0.18 : 0.29;
  if (sp === "frog") {
    body.add(box(0.18, 0.18, 0.18, mainCol, -0.18, 1.28, 0.12), box(0.18, 0.18, 0.18, mainCol, 0.18, 1.28, 0.12));
  }
  if (sp === "panda") {
    body.add(box(0.16, 0.14, 0.05, 0x111827, -0.15, 1.02, 0.28), box(0.16, 0.14, 0.05, 0x111827, 0.15, 1.02, 0.28));
  }
  const eyeH = sp === "capybara" ? 0.035 : 0.08;
  body.add(box(0.08, eyeH, 0.05, 0x0f172a, -0.15, eyeY, eyeZ), box(0.08, eyeH, 0.05, 0x0f172a, 0.15, eyeY, eyeZ));

  if (sp === "human") body.add(box(0.66, 0.18, 0.6, mainCol, 0, 1.22, -0.02));
  if (sp === "shiba" || sp === "cat" || sp === "fox") {
    const ec = sp === "fox" ? 0x1e293b : mainCol;
    body.add(box(0.16, 0.2, 0.12, ec, -0.21, 1.32, 0), box(0.16, 0.2, 0.12, ec, 0.21, 1.32, 0));
    body.add(box(0.22, 0.14, 0.16, 0xf8fafc, 0, 0.9, 0.32), box(0.08, 0.06, 0.06, sp === "cat" ? 0xf472b6 : 0x0f172a, 0, 0.94, 0.4));
    body.add(box(0.16, 0.16, sp === "fox" ? 0.42 : 0.26, sp === "fox" ? 0xf8fafc : mainCol, 0, 0.44, -0.34));
  }
  if (sp === "chick" || sp === "duck" || sp === "penguin") {
    body.add(box(sp === "duck" ? 0.28 : 0.16, 0.09, sp === "duck" ? 0.22 : 0.14, 0xf97316, 0, 0.92, 0.34));
    if (sp === "chick") body.add(box(0.08, 0.14, 0.16, 0xef4444, 0, 1.3, 0.04));
  }
  if (sp === "bear" || sp === "panda") {
    const ec = sp === "panda" ? 0x111827 : mainCol;
    body.add(box(0.18, 0.18, 0.12, ec, -0.25, 1.28, 0), box(0.18, 0.18, 0.12, ec, 0.25, 1.28, 0));
    body.add(box(0.22, 0.15, 0.14, 0xfef3c7, 0, 0.9, 0.3), box(0.08, 0.06, 0.06, 0x0f172a, 0, 0.94, 0.37));
  }
  if (sp === "rabbit") {
    body.add(box(0.14, 0.42, 0.12, mainCol, -0.17, 1.44, 0), box(0.14, 0.42, 0.12, mainCol, 0.17, 1.44, 0));
    body.add(box(0.16, 0.16, 0.16, 0xffffff, 0, 0.4, -0.28));
  }
  if (sp === "capybara") {
    body.add(box(0.12, 0.12, 0.1, mainCol, -0.24, 1.26, -0.05), box(0.12, 0.12, 0.1, mainCol, 0.24, 1.26, -0.05));
    body.add(box(0.32, 0.22, 0.24, 0x78350f, 0, 0.91, 0.34));
    body.add(box(0.18, 0.16, 0.18, 0xf97316, 0, 1.33, 0.05), box(0.06, 0.06, 0.06, 0x22c55e, 0, 1.43, 0.05));
  }

  // 소품 (모자/선글라스)
  if (cfg.hat === "beanie") {
    body.add(box(0.68, 0.18, 0.62, 0xe11d48, 0, 1.28, 0), box(0.16, 0.16, 0.16, 0xf8fafc, 0, 1.42, 0));
  } else if (cfg.hat === "straw") {
    body.add(box(0.95, 0.06, 0.9, 0xeab308, 0, 1.26, 0), box(0.56, 0.18, 0.52, 0xfacc15, 0, 1.36, 0), box(0.58, 0.05, 0.54, 0xdc2626, 0, 1.3, 0));
  } else if (cfg.hat === "crown") {
    body.add(box(0.42, 0.16, 0.42, 0xfacc15, 0, 1.34, 0), box(0.1, 0.12, 0.1, 0xef4444, 0, 1.44, 0.14));
  } else if (cfg.hat === "glasses") {
    body.add(box(0.58, 0.13, 0.08, 0x0f172a, 0, eyeY, eyeZ + 0.04));
  }

  // 검 장착 (hero 포즈: 오른손에 당당하게 쥐고 폼 잡기 / 기본: 등 뒤)
  const sword = buildSwordMesh(T, swordLv, swordMeta);
  let handPivot = null;
  if (heroPose) {
    handPivot = new T.Group();
    handPivot.position.set(0.42, 0.56, 0.24);
    sword.position.set(0.02, 0.06, 0.06);
    sword.rotation.set(0.32, 0.18, -0.28);
    handPivot.add(sword);
    body.add(handPivot);
    rightArm.rotation.set(-0.95, 0, 0.22);
    rightArm.position.set(0.38, 0.56, 0.12);
    leftArm.rotation.set(0.24, 0, -0.22);
    leftLeg.position.set(-0.17, 0.14, 0.05);
    rightLeg.position.set(0.17, 0.14, -0.05);
  } else {
    sword.position.set(0.04, 0.52, -0.28);
    sword.rotation.set(0.08, 0, -0.58);
    body.add(sword);
  }

  root.userData = { body, leftLeg, rightLeg, leftArm, rightArm, sword, handPivot, heroPose };
  return root;
}

// 아바타 설정 & 내 정보 공용 3D 회전 뷰어 (WebGL 컨텍스트 1개 절약)
export function createStageViewer() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
  camera.position.set(0, 1.48, 3.7);
  camera.lookAt(0, 0.82, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  scene.add(new THREE.AmbientLight(0xffffff, 0.8));
  const sun = new THREE.DirectionalLight(0xfff1d0, 1.3);
  sun.position.set(3, 5, 4); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x38bdf8, 0.65);
  rim.position.set(-3, 3, -3); scene.add(rim);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.08, 0.22, 12),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, flatShading: true })
  );
  base.position.y = -0.11; scene.add(base);

  const auraRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.55 });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.06, 24), auraRingMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.015;
  auraRing.visible = false;
  scene.add(auraRing);

  let avatar = null, rotY = 0.35, drag = false, lastX = 0, fxTimer = 0, fxType = "", curPose = "default";
  const dom = renderer.domElement;
  dom.style.width = "100%";
  dom.style.height = "100%";
  dom.style.display = "block";
  dom.style.touchAction = "none";
  dom.addEventListener("pointerdown", (e) => { drag = true; lastX = e.clientX; });
  window.addEventListener("pointermove", (e) => { if (drag) { rotY += (e.clientX - lastX) * 0.015; lastX = e.clientX; } });
  window.addEventListener("pointerup", () => { drag = false; });

  const resize = () => {
    const p = dom.parentElement; if (!p) return;
    const w = p.clientWidth || 300, h = p.clientHeight || 220;
    camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, false);
  };
  window.addEventListener("resize", resize);

  let t = 0;
  (function loop() {
    requestAnimationFrame(loop);
    if (!dom.parentElement) return;
    t += 0.016;
    if (!drag) rotY += curPose === "hero" ? 0.006 : 0.008;
    if (auraRing.visible) {
      auraRing.rotation.z = t * 1.4;
      const sc = 1 + Math.sin(t * 3.2) * 0.04;
      auraRing.scale.set(sc, sc, 1);
    }
    if (avatar) {
      avatar.rotation.y = rotY;
      const u = avatar.userData;
      if (u && u.heroPose) {
        const breathe = Math.sin(t * 3.2);
        const hop = fxTimer > 0 && fxType === "ok" ? Math.abs(Math.sin(t * 10)) * 0.34 : Math.max(0, breathe) * 0.04;
        avatar.position.y = hop;
        u.body.rotation.z = Math.sin(t * 1.8) * 0.04;
        if (u.handPivot) {
          u.handPivot.rotation.x = Math.sin(t * 3.2) * 0.14 - (fxTimer > 0 && fxType === "ok" ? 0.55 : 0);
          u.handPivot.rotation.z = Math.cos(t * 2.1) * 0.08;
        }
        if (u.rightArm) u.rightArm.rotation.x = -0.95 + Math.sin(t * 3.2) * 0.12 - (fxTimer > 0 && fxType === "ok" ? 0.45 : 0);
        if (u.leftArm) u.leftArm.rotation.x = 0.24 - Math.sin(t * 3.2) * 0.1;
      } else {
        const hop = Math.abs(Math.sin(t * 4.2)) * (fxTimer > 0 && fxType === "ok" ? 0.32 : 0.05);
        avatar.position.y = hop;
      }
      if (fxTimer > 0) {
        fxTimer -= 0.016;
        avatar.position.x = fxType === "fail" ? Math.sin(t * 55) * 0.12 : 0;
      } else avatar.position.x = 0;
    }
    renderer.render(scene, camera);
  })();

  return {
    mountTo(el) { if (!el) return; el.appendChild(dom); resize(); requestAnimationFrame(() => { resize(); requestAnimationFrame(resize); }); },
    setAvatar(cfg, swordLv, swordMeta = null, pose = "default") {
      curPose = pose;
      if (avatar) scene.remove(avatar);
      avatar = buildAvatarMesh(cfg, swordLv, THREE, { swordMeta, pose });
      scene.add(avatar);
      if (pose === "hero") {
        const sw = getSwordInfo(swordLv || 0, swordMeta);
        auraRingMat.color.setHex(parseInt((sw.glow || "#38bdf8").slice(1), 16));
        auraRing.visible = true;
        rotY = -0.28;
        camera.position.set(0, 1.52, 3.85);
        camera.lookAt(0.08, 0.88, 0);
      } else {
        auraRing.visible = false;
        camera.position.set(0, 1.45, 3.6);
        camera.lookAt(0, 0.78, 0);
      }
      resize();
    },
    triggerFx(type) { fxType = type; fxTimer = 0.75; },
    resize
  };
}
