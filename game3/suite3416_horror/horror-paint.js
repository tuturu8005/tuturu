import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

export const PAINT_SWATCHES = [
  "#ffffff", "#18181b", "#c9baa3", "#8b6b4a", "#4a3222",
  "#7f1d1d", "#1e293b", "#64748b", "#d4af6a", "#1f4d36"
];

export const POSE_LIST = [
  { id: "stand",     key: "1", label: "🧍 서기",     eyeH: 1.48 },
  { id: "crouch",    key: "2", label: "🧎 웅크림",   eyeH: 0.96 },
  { id: "sit",       key: "3", label: "🪑 앉기",     eyeH: 0.88 },
  { id: "lie",       key: "4", label: "🛌 눕기",     eyeH: 0.42 },
  { id: "ball",      key: "5", label: "🎱 공말기",   eyeH: 0.62 },
  { id: "wall",      key: "6", label: "🧱 벽밀착",   eyeH: 1.46 },
  { id: "statue",    key: "7", label: "🗿 동상",     eyeH: 1.50 },
  { id: "prone",     key: "8", label: "🐊 납작엎드림", eyeH: 0.36 },
  { id: "side_lie",  key: "9", label: "😴 옆눕기",   eyeH: 0.42 },
  { id: "bridge",    key: "",  label: "🌉 엎드려아치", eyeH: 0.68 },
  { id: "handstand", key: "",  label: "🤸 물구나무", eyeH: 1.25 },
  { id: "split",     key: "",  label: "🩰 다리찢기", eyeH: 0.82 },
  { id: "lean",      key: "",  label: "🕺 기대기",   eyeH: 1.40 }
];

// UV 영역을 지정해 박스 각 면이 128x128 바디 캔버스의 해당 부위(머리/몸통/왼팔/오른팔/왼다리/오른다리)에 정확히 매핑되게 설정!
function remapBoxUV(geom, u0, v0, u1, v1) {
  // Canvas Y=0 is top -> WebGL UV V=1 is top!
  const uv = geom.attributes.uv;
  const tv0 = 1 - v1;
  const tv1 = 1 - v0;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, u0 + u * (u1 - u0), tv0 + v * (tv1 - tv0));
  }
  uv.needsUpdate = true;
  return geom;
}

// 결정적 해시 -> 마지막 30초 동안 모든 유저 화면에서 "칠한 부분의 RGB값"이 똑같이 화려한 랜덤 RGB로 변조됨!
function hashInt(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function randomizePaintedHex(origHex, seedKey, chaosEpoch) {
  if (!chaosEpoch || chaosEpoch <= 0) return origHex;
  const clean = String(origHex || "#ffffff").toLowerCase();
  // 순수 흰색(안 칠한 기본 바탕 / 지우개)은 그대로 흰색 유지! 칠한 색만 랜덤 RGB로 변조!
  if (clean === "#ffffff" || clean === "#fff") return "#ffffff";
  const h = hashInt(`${clean}_${seedKey}_${chaosEpoch}`);
  // 어두운 방에서도 선명하게 눈에 확 띄는 고채도 랜덤 RGB 생성!
  const r = 45 + (h & 0xff) % 210;
  const g = 45 + ((h >>> 8) & 0xff) % 210;
  const b = 45 + ((h >>> 16) & 0xff) % 210;
  const toH = (v) => v.toString(16).padStart(2, "0");
  return `#${toH(r)}${toH(g)}${toH(b)}`;
}

// =========================================================================
// 1. 스트로크 직렬화 / 역직렬화 (초경량 RTDB 실시간 페인팅 동기화!)
//    포맷: "F:rrggbb|x,y,r,rrggbb|x,y,r,rrggbb" (최대 110개 스트로크 -> < 1.8KB!)
// =========================================================================
export function serializePaint(paintState) {
  const parts = [];
  const base = (paintState.base || "#ffffff").replace("#", "");
  if (base.toLowerCase() !== "ffffff") parts.push(`F:${base}`);
  const strokes = (paintState.strokes || []).slice(-110);
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    parts.push(`${Math.round(s.x)},${Math.round(s.y)},${Math.round(s.r)},${String(s.c || "#ffffff").replace("#", "")}`);
  }
  return parts.join("|");
}

export function deserializePaint(str) {
  const out = { base: "#ffffff", strokes: [] };
  if (!str || typeof str !== "string") return out;
  const toks = str.split("|");
  for (let i = 0; i < toks.length; i++) {
    const tk = toks[i];
    if (!tk) continue;
    if (tk.startsWith("F:")) {
      out.base = `#${tk.slice(2, 8)}`;
    } else {
      const p = tk.split(",");
      if (p.length >= 4) {
        out.strokes.push({
          x: Number(p[0]) || 0,
          y: Number(p[1]) || 0,
          r: Math.max(3, Math.min(40, Number(p[2]) || 10)),
          c: `#${p[3].slice(0, 6)}`
        });
      }
    }
  }
  return out;
}

// 128×128 바디 텍스처 캔버스에 실시간 브러시 & 마지막 30초 랜덤 RGB 변조 렌더링!
export function renderPaintCanvas(canvas, paintState, chaosEpoch = 0, playerSalt = "p") {
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  // 1) 바탕색 (기본 올 흰색 #ffffff, 전체 칠하기 했을 경우 그 색이 마지막 30초에 랜덤 RGB로!)
  const baseHex = randomizePaintedHex(paintState.base || "#ffffff", `${playerSalt}_base`, chaosEpoch);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, W, H);

  // 2) 브러시 스트로크 순차 렌더링 (실시간 칠해지는 그대로!)
  const strokes = paintState.strokes || [];
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    ctx.fillStyle = randomizePaintedHex(s.c, `${playerSalt}_s${i}_${s.c}`, chaosEpoch);
    ctx.beginPath();
    ctx.arc((s.x / 128) * W, (s.y / 128) * H, (s.r / 128) * W, 0, Math.PI * 2);
    ctx.fill();
  }
}

// =========================================================================
// 2. ★ 올 흰색 칠할 수 있는 3D 메카 카멜레온 사람 모델 (`createPaintableChameleon`) ★
//    - 머리, 몸통, 왼팔, 오른팔, 왼다리, 오른다리 전부 128x128 실시간 바디 캔버스에 매핑!
// =========================================================================
export function createPaintableChameleon(playerSalt = "p") {
  const root = new THREE.Group();

  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;

  // 순수 매트 화이트(조명 받으면 자연스럽게 주변에 스며드는 페인트 질감!)
  const bodyMat = new THREE.MeshStandardMaterial({
    map: tex,
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.04,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 0.14
  });

  const rig = new THREE.Group();
  root.add(rig);

  // 관절 피벗 그룹들 (포즈: 서기 / 웅크리기 / 앉기 / 눕기 완벽 지원!)
  const torsoG = new THREE.Group();
  torsoG.position.set(0, 0.78, 0);
  rig.add(torsoG);

  // 몸통 (UV: x=36..92, y=38..84)
  const torsoMesh = new THREE.Mesh(
    remapBoxUV(new THREE.BoxGeometry(0.38, 0.54, 0.22), 36 / 128, 38 / 128, 92 / 128, 84 / 128),
    bodyMat
  );
  torsoMesh.position.set(0, 0.27, 0);
  torsoG.add(torsoMesh);

  // 목 + 머리 (UV: x=42..86, y=4..36)
  const headG = new THREE.Group();
  headG.position.set(0, 0.56, 0);
  torsoG.add(headG);
  const neck = new THREE.Mesh(
    remapBoxUV(new THREE.BoxGeometry(0.11, 0.08, 0.11), 54 / 128, 32 / 128, 74 / 128, 40 / 128),
    bodyMat
  );
  neck.position.set(0, 0.03, 0);
  headG.add(neck);
  const headMesh = new THREE.Mesh(
    remapBoxUV(new THREE.BoxGeometry(0.26, 0.27, 0.25), 42 / 128, 4 / 128, 86 / 128, 36 / 128),
    bodyMat
  );
  headMesh.position.set(0, 0.18, 0);
  headG.add(headMesh);

  // 왼팔 (UV: x=8..34, y=38..86)
  const lArmG = new THREE.Group();
  lArmG.position.set(-0.255, 0.49, 0);
  torsoG.add(lArmG);
  const lArmMesh = new THREE.Mesh(
    remapBoxUV(new THREE.BoxGeometry(0.125, 0.54, 0.125), 8 / 128, 38 / 128, 34 / 128, 86 / 128),
    bodyMat
  );
  lArmMesh.position.set(0, -0.24, 0);
  lArmG.add(lArmMesh);

  // 오른팔 (UV: x=94..120, y=38..86)
  const rArmG = new THREE.Group();
  rArmG.position.set(0.255, 0.49, 0);
  torsoG.add(rArmG);
  const rArmMesh = new THREE.Mesh(
    remapBoxUV(new THREE.BoxGeometry(0.125, 0.54, 0.125), 94 / 128, 38 / 128, 120 / 128, 86 / 128),
    bodyMat
  );
  rArmMesh.position.set(0, -0.24, 0);
  rArmG.add(rArmMesh);

  // 왼다리 (UV: x=36..62, y=86..126)
  const lLegG = new THREE.Group();
  lLegG.position.set(-0.105, 0.78, 0);
  rig.add(lLegG);
  const lLegMesh = new THREE.Mesh(
    remapBoxUV(new THREE.BoxGeometry(0.15, 0.78, 0.16), 36 / 128, 86 / 128, 62 / 128, 126 / 128),
    bodyMat
  );
  lLegMesh.position.set(0, -0.39, 0);
  lLegG.add(lLegMesh);

  // 오른다리 (UV: x=66..92, y=86..126)
  const rLegG = new THREE.Group();
  rLegG.position.set(0.105, 0.78, 0);
  rig.add(rLegG);
  const rLegMesh = new THREE.Mesh(
    remapBoxUV(new THREE.BoxGeometry(0.15, 0.78, 0.16), 66 / 128, 86 / 128, 92 / 128, 126 / 128),
    bodyMat
  );
  rLegMesh.position.set(0, -0.39, 0);
  rLegG.add(rLegMesh);

  // 스캔 발각 시 붉은 와이어프레임 박스
  const scanWire = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 1.66, 0.44),
    new THREE.MeshBasicMaterial({ color: 0xff2233, wireframe: true, transparent: true, opacity: 0.9 })
  );
  scanWire.position.set(0, 0.84, 0);
  scanWire.visible = false;
  rig.add(scanWire);

  let currentPaint = { base: "#ffffff", strokes: [] };
  let lastPaintSig = "";
  let lastChaosEpoch = -1;

  function applyPaint(paintState, chaosEpoch = 0, force = false) {
    const sig = serializePaint(paintState);
    if (!force && sig === lastPaintSig && chaosEpoch === lastChaosEpoch) return;
    currentPaint = paintState;
    lastPaintSig = sig;
    lastChaosEpoch = chaosEpoch;
    renderPaintCanvas(canvas, paintState, chaosEpoch, playerSalt);
    tex.needsUpdate = true;
  }

  applyPaint(currentPaint, 0, true);

  root.userData = {
    isPaintableChameleon: true,
    rig,
    torsoG,
    headG,
    lArmG,
    rArmG,
    lLegG,
    rLegG,
    scanWire,
    paintCanvas: canvas,
    paintTex: tex,
    applyPaint,
    applyPaintString(str, chaosEpoch = 0) {
      if (str === lastPaintSig && chaosEpoch === lastChaosEpoch) return;
      applyPaint(deserializePaint(str), chaosEpoch, true);
    },
    refreshChaos(chaosEpoch) {
      if (chaosEpoch === lastChaosEpoch) return;
      applyPaint(currentPaint, chaosEpoch, true);
    }
  };

  return root;
}

export function animateChameleonPose(model, poseId = "stand", walkPhase = 0, isMoving = false) {
  const u = model.userData;
  if (!u || !u.rig) return;
  const sw = isMoving ? Math.sin(walkPhase) * 0.55 : 0;

  // 기본 초기화
  u.rig.position.set(0, 0, 0);
  u.rig.rotation.set(0, 0, 0);
  u.torsoG.position.set(0, 0.78, 0);
  u.torsoG.rotation.set(0, 0, 0);
  u.headG.rotation.set(0, 0, 0);
  u.lLegG.position.set(-0.105, 0.78, 0);
  u.rLegG.position.set(0.105, 0.78, 0);

  if (poseId === "crouch") {
    u.rig.position.y = -0.34;
    u.torsoG.rotation.x = 0.42;
    u.headG.rotation.x = -0.25;
    u.lArmG.rotation.set(-0.55, 0, 0.14);
    u.rArmG.rotation.set(-0.55, 0, -0.14);
    u.lLegG.rotation.set(-0.82 + sw * 0.35, 0, 0);
    u.rLegG.rotation.set(-0.82 - sw * 0.35, 0, 0);
  } else if (poseId === "sit") {
    u.rig.position.y = -0.44;
    u.torsoG.rotation.x = -0.05;
    u.lArmG.rotation.set(-0.42, 0, 0.12);
    u.rArmG.rotation.set(-0.42, 0, -0.12);
    u.lLegG.rotation.set(-1.42, 0, 0);
    u.rLegG.rotation.set(-1.42, 0, 0);
  } else if (poseId === "lie") {
    u.rig.position.set(0, 0.14, 0.45);
    u.rig.rotation.x = -Math.PI / 2;
    u.lArmG.rotation.set(0.1, 0, 0.15);
    u.rArmG.rotation.set(0.1, 0, -0.15);
    u.lLegG.rotation.set(0, 0, 0.06);
    u.rLegG.rotation.set(0, 0, -0.06);
  } else if (poseId === "ball") {
    // 웅크려 공말기: 무릎 감싸고 아주 작게 뭉쳐서 박스/바구니 틈에 숨기 최적!
    u.rig.position.y = -0.52;
    u.torsoG.rotation.x = 1.05;
    u.headG.rotation.x = 0.48;
    u.lArmG.rotation.set(-1.25, 0.25, -0.32);
    u.rArmG.rotation.set(-1.25, -0.25, 0.32);
    u.lLegG.rotation.set(-1.48, 0, 0.06);
    u.rLegG.rotation.set(-1.48, 0, -0.06);
  } else if (poseId === "wall") {
    // 벽밀착: 차렷 자세로 팔·다리 딱 붙여 기둥/벽 모서리에 납작하게 은신!
    u.rig.position.y = isMoving ? Math.abs(Math.sin(walkPhase)) * 0.03 : 0;
    u.lArmG.rotation.set(0, 0, -0.05);
    u.rArmG.rotation.set(0, 0, 0.05);
    u.lLegG.rotation.set(sw * 0.4, 0, -0.02);
    u.rLegG.rotation.set(-sw * 0.4, 0, 0.02);
  } else if (poseId === "statue") {
    // 동상(만세-T포즈)
    u.rig.position.y = 0;
    u.torsoG.rotation.x = -0.04;
    u.headG.rotation.y = 0.28;
    u.lArmG.rotation.set(-0.20, 0, -1.35);
    u.rArmG.rotation.set(-0.20, 0, 1.35);
    u.lLegG.rotation.set(0.08, 0, -0.10);
    u.rLegG.rotation.set(-0.08, 0, 0.10);
  } else if (poseId === "prone") {
    // 납작 엎드리기 (배를 바닥에 완전히 깔아 러그/카펫 위장!)
    u.rig.position.set(0, 0.12, -0.42);
    u.rig.rotation.x = Math.PI / 2;
    u.headG.rotation.x = -0.45;
    u.lArmG.rotation.set(-2.65, 0, -0.18);
    u.rArmG.rotation.set(-2.65, 0, 0.18);
    u.lLegG.rotation.set(0.04, 0, -0.06);
    u.rLegG.rotation.set(0.04, 0, 0.06);
  } else if (poseId === "side_lie") {
    // 옆으로 눕기 (소파 등받이·침대 가장자리·벽 모서리에 착 붙기!)
    u.rig.position.set(0.45, 0.16, 0);
    u.rig.rotation.z = Math.PI / 2;
    u.torsoG.rotation.x = 0.16;
    u.lArmG.rotation.set(-0.45, 0, -0.18);
    u.rArmG.rotation.set(-0.95, 0, 0.25);
    u.lLegG.rotation.set(-0.55, 0, 0.05);
    u.rLegG.rotation.set(-0.25, 0, -0.05);
  } else if (poseId === "bridge") {
    // 엎드려 아치/테이블 (네 발로 짚어 테이블·의자·박스 사이 위장!)
    u.rig.position.set(0, -0.22, 0);
    u.torsoG.rotation.x = 1.48;
    u.headG.rotation.x = -0.75;
    u.lArmG.rotation.set(-1.48, 0, 0.08);
    u.rArmG.rotation.set(-1.48, 0, -0.08);
    u.lLegG.rotation.set(-0.25 + sw * 0.25, 0, 0);
    u.rLegG.rotation.set(-0.25 - sw * 0.25, 0, 0);
  } else if (poseId === "handstand") {
    // 물구나무 (거꾸로 서서 기둥·화분·램프인 척!)
    u.rig.position.set(0, 1.62, 0);
    u.rig.rotation.z = Math.PI;
    u.lArmG.rotation.set(0, 0, -2.95);
    u.rArmG.rotation.set(0, 0, 2.95);
    u.lLegG.rotation.set(0.12, 0, -0.14);
    u.rLegG.rotation.set(-0.12, 0, 0.14);
  } else if (poseId === "split") {
    // 다리찢기 (바닥에 좌우로 쫙 펼쳐 낮게 붙기!)
    u.rig.position.set(0, -0.62, 0);
    u.torsoG.rotation.x = 0.10;
    u.lArmG.rotation.set(0, 0, -1.10);
    u.rArmG.rotation.set(0, 0, 1.10);
    u.lLegG.rotation.set(0, 0, -1.48);
    u.rLegG.rotation.set(0, 0, 1.48);
  } else if (poseId === "lean") {
    // 벽/기둥에 삐딱하게 기대기
    u.rig.position.set(0, -0.04, 0);
    u.rig.rotation.z = 0.22;
    u.torsoG.rotation.x = -0.14;
    u.headG.rotation.set(0.08, -0.22, -0.18);
    u.lArmG.rotation.set(-0.35, 0, -0.35);
    u.rArmG.rotation.set(0.15, 0, 0.18);
    u.lLegG.rotation.set(0.18, 0, -0.14);
    u.rLegG.rotation.set(-0.22, 0, 0.12);
  } else {
    // stand
    u.rig.position.y = isMoving ? Math.abs(Math.sin(walkPhase)) * 0.04 : 0;
    u.lArmG.rotation.set(-sw * 0.85, 0, 0.06);
    u.rArmG.rotation.set(sw * 0.85, 0, -0.06);
    u.lLegG.rotation.set(sw, 0, 0);
    u.rLegG.rotation.set(-sw, 0, 0);
  }
}

// =========================================================================
// 3. ★ 주변 3D 벽/바닥/가구 색 즉시 흡수 스포이드 (레이캐스트 + 텍스처 픽셀 추출!) ★
// =========================================================================
const _eyedropRay = new THREE.Raycaster();
const _centerNdc = new THREE.Vector2(0, 0);
const _sampleCanvas = document.createElement("canvas");
_sampleCanvas.width = 1;
_sampleCanvas.height = 1;
const _sampleCtx = _sampleCanvas.getContext("2d", { willReadFrequently: true });

export function sampleWorldColorAtCrosshair(scene, camera, ignoreObjects = []) {
  _eyedropRay.setFromCamera(_centerNdc, camera);
  _eyedropRay.far = 12.0;
  const ignoreSet = new Set(ignoreObjects);
  const hits = _eyedropRay.intersectObjects(scene.children, true);

  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    let skip = false;
    let cur = h.object;
    while (cur) {
      if (!cur.visible || ignoreSet.has(cur) || cur.userData?.isPaintableChameleon) { skip = true; break; }
      cur = cur.parent;
    }
    if (skip || !h.object.isMesh || !h.object.material) continue;

    let mat = h.object.material;
    if (Array.isArray(mat)) {
      const mi = h.face ? h.face.materialIndex : 0;
      mat = mat[mi] || mat[0];
    }
    if (!mat || (mat.transparent && mat.opacity < 0.35)) continue;

    // 1) 텍스처가 있으면 UV 위치의 실제 이미지 픽셀 색 추출!
    if (mat.map && mat.map.image && h.uv) {
      try {
        const img = mat.map.image;
        const iw = img.width || img.naturalWidth || 0;
        const ih = img.height || img.naturalHeight || 0;
        if (iw > 0 && ih > 0) {
          let u = h.uv.x * (mat.map.repeat ? mat.map.repeat.x : 1);
          let v = h.uv.y * (mat.map.repeat ? mat.map.repeat.y : 1);
          u = ((u % 1) + 1) % 1;
          v = ((v % 1) + 1) % 1;
          const px = Math.min(iw - 1, Math.floor(u * iw));
          const py = Math.min(ih - 1, Math.floor((1 - v) * ih));
          _sampleCtx.clearRect(0, 0, 1, 1);
          _sampleCtx.drawImage(img, px, py, 1, 1, 0, 0, 1, 1);
          const d = _sampleCtx.getImageData(0, 0, 1, 1).data;
          const col = new THREE.Color(d[0] / 255, d[1] / 255, d[2] / 255);
          if (mat.color) col.multiply(mat.color);
          return `#${col.getHexString()}`;
        }
      } catch (_) {}
    }

    // 2) 단색 머티리얼이면 color 그대로 반환!
    if (mat.color) {
      return `#${mat.color.getHexString()}`;
    }
  }
  return "#c9baa3";
}
