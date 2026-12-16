import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

// ★ v7 36색 멀티 팔레트 (호텔 위장 톤 + 메탈/석재 + 원색/파스텔 + 자유 RGB 피커!) ★
export const PAINT_SWATCHES = [
  // 1줄: 화이트 · 크림 · 베이지 · 우드 (호텔 벽·대리석·커튼·가구)
  "#ffffff", "#f5f0e6", "#dfd3c3", "#c9baa3", "#a68b6b", "#8b6b4a",
  // 2줄: 딥우드 · 브라운 · 블랙 · 그레이 · 실버 (문·수납장·바닥·소파)
  "#61422c", "#3f281b", "#18181b", "#3f3f46", "#71717a", "#cbd5e1",
  // 3줄: 버건디 · 레드 · 오렌지 · 앰버 · 옐로우 (소화기·바구니·램프)
  "#5c1218", "#991b1b", "#ef4444", "#ea580c", "#f59e0b", "#fde047",
  // 4줄: 올리브 · 딥그린 · 그린 · 에메랄드 · 민트 · 스카이 (트리·화분·유리·비상등)
  "#4d5d2b", "#166534", "#22c55e", "#10b981", "#2dd4bf", "#38bdf8",
  // 5줄: 블루 · 로열블루 · 네이비 · 인디고 · 퍼플 · 핑크
  "#2563eb", "#1e3a8a", "#1e293b", "#6366f1", "#9333ea", "#ec4899",
  // 6줄: 파스텔핑크 · 살구 · 골드 · 브론즈 · 슬레이트 · 딥틸
  "#fbcfe8", "#fed7aa", "#d4af6a", "#927147", "#475569", "#134e4a"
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

// ★ v6 베이크드 64×64 바디 텍스처: 몇만 번을 칠해도 처음 칠한 색이 절대 지워지지 않음! (무한 스트로크 + 초경량 PNG 동기화) ★
export const PAINT_SIZE = 64;

function remapBoxUV(geom, u0, v0, u1, v1) {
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

function hashInt(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

// ★ 마지막 30초: 베이크된 64×64 원본 캔버스에서 "안 칠한 순수 흰색"은 유지하고, 칠한 색상 버킷만 전원 동일 랜덤 RGB로 변조! ★
export function composeDisplayFromSource(srcCanvas, dstCanvas, chaosEpoch = 0, playerSalt = "p") {
  const dCtx = dstCanvas.getContext("2d", { willReadFrequently: true });
  const W = dstCanvas.width;
  const H = dstCanvas.height;
  if (!chaosEpoch || chaosEpoch <= 0) {
    dCtx.clearRect(0, 0, W, H);
    dCtx.drawImage(srcCanvas, 0, 0, W, H);
    return;
  }
  const sCtx = srcCanvas.getContext("2d", { willReadFrequently: true });
  const srcImg = sCtx.getImageData(0, 0, W, H);
  const dstImg = dCtx.createImageData(W, H);
  const sd = srcImg.data;
  const dd = dstImg.data;
  const cache = new Map();

  for (let i = 0; i < sd.length; i += 4) {
    const r = sd[i], g = sd[i + 1], b = sd[i + 2];
    // 안 칠한 순수 흰색(#ffffff 근처)은 흰색 그대로 유지!
    if (r >= 246 && g >= 246 && b >= 246) {
      dd[i] = 255; dd[i + 1] = 255; dd[i + 2] = 255; dd[i + 3] = 255;
      continue;
    }
    // 비슷한 칠 색상끼리 같은 버킷으로 묶어 자연스럽게 랜덤 RGB 변조!
    const bucket = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    let mapped = cache.get(bucket);
    if (!mapped) {
      const h = hashInt(`${bucket}_${playerSalt}_${chaosEpoch}`);
      mapped = [
        42 + (h & 0xff) % 212,
        42 + ((h >>> 8) & 0xff) % 212,
        42 + ((h >>> 16) & 0xff) % 212
      ];
      cache.set(bucket, mapped);
    }
    dd[i] = mapped[0];
    dd[i + 1] = mapped[1];
    dd[i + 2] = mapped[2];
    dd[i + 3] = 255;
  }
  dCtx.putImageData(dstImg, 0, 0);
}

// =========================================================================
// ★ 올 흰색 무한 페인팅 3D 메카 카멜레온 사람 모델 (`createPaintableChameleon`) ★
// =========================================================================
export function createPaintableChameleon(playerSalt = "p") {
  const root = new THREE.Group();

  // sourceCanvas: 사용자가 실제로 칠한 원본(절대 리셋 안 됨!)
  // displayCanvas: 3D 머티리얼에 바인딩되는 표시용(평소엔 원본과 동일, 마지막 30초엔 랜덤 RGB 변조!)
  const sourceCanvas = document.createElement("canvas");
  sourceCanvas.width = PAINT_SIZE;
  sourceCanvas.height = PAINT_SIZE;
  const sCtx = sourceCanvas.getContext("2d", { willReadFrequently: true });
  sCtx.fillStyle = "#ffffff";
  sCtx.fillRect(0, 0, PAINT_SIZE, PAINT_SIZE);

  const displayCanvas = document.createElement("canvas");
  displayCanvas.width = PAINT_SIZE;
  displayCanvas.height = PAINT_SIZE;
  const dCtx = displayCanvas.getContext("2d", { willReadFrequently: true });
  dCtx.fillStyle = "#ffffff";
  dCtx.fillRect(0, 0, PAINT_SIZE, PAINT_SIZE);

  const tex = new THREE.CanvasTexture(displayCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;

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

  const torsoG = new THREE.Group();
  torsoG.position.set(0, 0.78, 0);
  rig.add(torsoG);

  const torsoMesh = new THREE.Mesh(
    remapBoxUV(new THREE.BoxGeometry(0.38, 0.54, 0.22), 36 / 128, 38 / 128, 92 / 128, 84 / 128),
    bodyMat
  );
  torsoMesh.position.set(0, 0.27, 0);
  torsoG.add(torsoMesh);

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

  const lArmG = new THREE.Group();
  lArmG.position.set(-0.255, 0.49, 0);
  torsoG.add(lArmG);
  const lArmMesh = new THREE.Mesh(
    remapBoxUV(new THREE.BoxGeometry(0.125, 0.54, 0.125), 8 / 128, 38 / 128, 34 / 128, 86 / 128),
    bodyMat
  );
  lArmMesh.position.set(0, -0.24, 0);
  lArmG.add(lArmMesh);

  const rArmG = new THREE.Group();
  rArmG.position.set(0.255, 0.49, 0);
  torsoG.add(rArmG);
  const rArmMesh = new THREE.Mesh(
    remapBoxUV(new THREE.BoxGeometry(0.125, 0.54, 0.125), 94 / 128, 38 / 128, 120 / 128, 86 / 128),
    bodyMat
  );
  rArmMesh.position.set(0, -0.24, 0);
  rArmG.add(rArmMesh);

  const lLegG = new THREE.Group();
  lLegG.position.set(-0.105, 0.78, 0);
  rig.add(lLegG);
  const lLegMesh = new THREE.Mesh(
    remapBoxUV(new THREE.BoxGeometry(0.15, 0.78, 0.16), 36 / 128, 86 / 128, 62 / 128, 126 / 128),
    bodyMat
  );
  lLegMesh.position.set(0, -0.39, 0);
  lLegG.add(lLegMesh);

  const rLegG = new THREE.Group();
  rLegG.position.set(0.105, 0.78, 0);
  rig.add(rLegG);
  const rLegMesh = new THREE.Mesh(
    remapBoxUV(new THREE.BoxGeometry(0.15, 0.78, 0.16), 66 / 128, 86 / 128, 92 / 128, 126 / 128),
    bodyMat
  );
  rLegMesh.position.set(0, -0.39, 0);
  rLegG.add(rLegMesh);

  let lastChaosEpoch = 0;
  let lastDataUrl = "";
  let hasAnyPaint = false;

  function updateDisplay(chaosEpoch = lastChaosEpoch) {
    lastChaosEpoch = chaosEpoch;
    composeDisplayFromSource(sourceCanvas, displayCanvas, chaosEpoch, playerSalt);
    tex.needsUpdate = true;
  }

  function fillSolid(hex = "#ffffff", chaosEpoch = lastChaosEpoch) {
    const clean = String(hex || "#ffffff").toLowerCase();
    sCtx.fillStyle = clean;
    sCtx.fillRect(0, 0, PAINT_SIZE, PAINT_SIZE);
    hasAnyPaint = clean !== "#ffffff" && clean !== "#fff";
    updateDisplay(chaosEpoch);
  }

  // ★ 연속 선분 브러시 (x0, y0 -> x1, y1, 정규화 0..1 좌표!) — 몇만 번 칠해도 영구 누적! ★
  function drawBrushLine(nx0, ny0, nx1, ny1, radiusNorm, hex, chaosEpoch = lastChaosEpoch) {
    const x0 = nx0 * PAINT_SIZE, y0 = ny0 * PAINT_SIZE;
    const x1 = nx1 * PAINT_SIZE, y1 = ny1 * PAINT_SIZE;
    const rPx = Math.max(1.8, radiusNorm * PAINT_SIZE);
    sCtx.strokeStyle = hex;
    sCtx.fillStyle = hex;
    sCtx.lineWidth = rPx * 2;
    sCtx.lineCap = "round";
    sCtx.lineJoin = "round";
    sCtx.beginPath();
    sCtx.moveTo(x0, y0);
    sCtx.lineTo(x1, y1);
    sCtx.stroke();
    // 단일 점 클릭도 선명하게 찍힘
    if (Math.hypot(x1 - x0, y1 - y0) < 0.5) {
      sCtx.beginPath();
      sCtx.arc(x1, y1, rPx, 0, Math.PI * 2);
      sCtx.fill();
    }
    if (String(hex).toLowerCase() !== "#ffffff") hasAnyPaint = true;
    updateDisplay(chaosEpoch);
  }

  function exportPaintDataUrl() {
    if (!hasAnyPaint) return "";
    return sourceCanvas.toDataURL("image/png");
  }

  function applyPaintDataUrl(dataUrl, chaosEpoch = lastChaosEpoch) {
    if (!dataUrl) {
      if (lastDataUrl !== "" || chaosEpoch !== lastChaosEpoch) {
        lastDataUrl = "";
        fillSolid("#ffffff", chaosEpoch);
      }
      return;
    }
    if (dataUrl === lastDataUrl) {
      if (chaosEpoch !== lastChaosEpoch) updateDisplay(chaosEpoch);
      return;
    }
    lastDataUrl = dataUrl;
    hasAnyPaint = true;
    if (dataUrl.startsWith("data:image/")) {
      const img = new Image();
      img.onload = () => {
        sCtx.fillStyle = "#ffffff";
        sCtx.fillRect(0, 0, PAINT_SIZE, PAINT_SIZE);
        sCtx.drawImage(img, 0, 0, PAINT_SIZE, PAINT_SIZE);
        updateDisplay(lastChaosEpoch);
      };
      img.src = dataUrl;
    } else if (dataUrl.startsWith("#")) {
      fillSolid(dataUrl, chaosEpoch);
    }
  }

  root.userData = {
    isPaintableChameleon: true,
    rig, torsoG, headG, lArmG, rArmG, lLegG, rLegG,
    paintCanvas: displayCanvas,
    sourceCanvas,
    paintTex: tex,
    fillSolid,
    drawBrushLine,
    exportPaintDataUrl,
    applyPaintDataUrl,
    hasPaint: () => hasAnyPaint,
    refreshChaos(chaosEpoch) {
      if (chaosEpoch === lastChaosEpoch) return;
      updateDisplay(chaosEpoch);
    }
  };

  return root;
}

export function animateChameleonPose(model, poseId = "stand", walkPhase = 0, isMoving = false) {
  const u = model.userData;
  if (!u || !u.rig) return;
  const sw = isMoving ? Math.sin(walkPhase) * 0.55 : 0;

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
    u.rig.position.y = -0.52;
    u.torsoG.rotation.x = 1.05;
    u.headG.rotation.x = 0.48;
    u.lArmG.rotation.set(-1.25, 0.25, -0.32);
    u.rArmG.rotation.set(-1.25, -0.25, 0.32);
    u.lLegG.rotation.set(-1.48, 0, 0.06);
    u.rLegG.rotation.set(-1.48, 0, -0.06);
  } else if (poseId === "wall") {
    u.rig.position.y = isMoving ? Math.abs(Math.sin(walkPhase)) * 0.03 : 0;
    u.lArmG.rotation.set(0, 0, -0.05);
    u.rArmG.rotation.set(0, 0, 0.05);
    u.lLegG.rotation.set(sw * 0.4, 0, -0.02);
    u.rLegG.rotation.set(-sw * 0.4, 0, 0.02);
  } else if (poseId === "statue") {
    u.rig.position.y = 0;
    u.torsoG.rotation.x = -0.04;
    u.headG.rotation.y = 0.28;
    u.lArmG.rotation.set(-0.20, 0, -1.35);
    u.rArmG.rotation.set(-0.20, 0, 1.35);
    u.lLegG.rotation.set(0.08, 0, -0.10);
    u.rLegG.rotation.set(-0.08, 0, 0.10);
  } else if (poseId === "prone") {
    u.rig.position.set(0, 0.12, -0.42);
    u.rig.rotation.x = Math.PI / 2;
    u.headG.rotation.x = -0.45;
    u.lArmG.rotation.set(-2.65, 0, -0.18);
    u.rArmG.rotation.set(-2.65, 0, 0.18);
    u.lLegG.rotation.set(0.04, 0, -0.06);
    u.rLegG.rotation.set(0.04, 0, 0.06);
  } else if (poseId === "side_lie") {
    u.rig.position.set(0.45, 0.16, 0);
    u.rig.rotation.z = Math.PI / 2;
    u.torsoG.rotation.x = 0.16;
    u.lArmG.rotation.set(-0.45, 0, -0.18);
    u.rArmG.rotation.set(-0.95, 0, 0.25);
    u.lLegG.rotation.set(-0.55, 0, 0.05);
    u.rLegG.rotation.set(-0.25, 0, -0.05);
  } else if (poseId === "bridge") {
    u.rig.position.set(0, -0.22, 0);
    u.torsoG.rotation.x = 1.48;
    u.headG.rotation.x = -0.75;
    u.lArmG.rotation.set(-1.48, 0, 0.08);
    u.rArmG.rotation.set(-1.48, 0, -0.08);
    u.lLegG.rotation.set(-0.25 + sw * 0.25, 0, 0);
    u.rLegG.rotation.set(-0.25 - sw * 0.25, 0, 0);
  } else if (poseId === "handstand") {
    u.rig.position.set(0, 1.62, 0);
    u.rig.rotation.z = Math.PI;
    u.lArmG.rotation.set(0, 0, -2.95);
    u.rArmG.rotation.set(0, 0, 2.95);
    u.lLegG.rotation.set(0.12, 0, -0.14);
    u.rLegG.rotation.set(-0.12, 0, 0.14);
  } else if (poseId === "split") {
    u.rig.position.set(0, -0.62, 0);
    u.torsoG.rotation.x = 0.10;
    u.lArmG.rotation.set(0, 0, -1.10);
    u.rArmG.rotation.set(0, 0, 1.10);
    u.lLegG.rotation.set(0, 0, -1.48);
    u.rLegG.rotation.set(0, 0, 1.48);
  } else if (poseId === "lean") {
    u.rig.position.set(0, -0.04, 0);
    u.rig.rotation.z = 0.22;
    u.torsoG.rotation.x = -0.14;
    u.headG.rotation.set(0.08, -0.22, -0.18);
    u.lArmG.rotation.set(-0.35, 0, -0.35);
    u.rArmG.rotation.set(0.15, 0, 0.18);
    u.lLegG.rotation.set(0.18, 0, -0.14);
    u.rLegG.rotation.set(-0.22, 0, 0.12);
  } else {
    u.rig.position.y = isMoving ? Math.abs(Math.sin(walkPhase)) * 0.04 : 0;
    u.lArmG.rotation.set(-sw * 0.85, 0, 0.06);
    u.rArmG.rotation.set(sw * 0.85, 0, -0.06);
    u.lLegG.rotation.set(sw, 0, 0);
    u.rLegG.rotation.set(-sw, 0, 0);
  }
}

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

    if (mat.color) return `#${mat.color.getHexString()}`;
  }
  return "#c9baa3";
}
