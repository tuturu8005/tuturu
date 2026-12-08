import * as THREE from 'three';

// 3단계 셀 셰이딩(Toon) 그라데이션 맵
const toonGradientData = new Uint8Array([
  115, 115, 115, 255,
  198, 198, 198, 255,
  255, 255, 255, 255
]);
export const toonGradientMap = new THREE.DataTexture(toonGradientData, 3, 1, THREE.RGBAFormat);
toonGradientMap.minFilter = THREE.NearestFilter;
toonGradientMap.magFilter = THREE.NearestFilter;
toonGradientMap.generateMipmaps = false;
toonGradientMap.needsUpdate = true;

const outlineMaterial = new THREE.MeshBasicMaterial({
  color: 0x16161e,
  side: THREE.BackSide
});

export function createToonMat(color, extra = {}) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: toonGradientMap,
    ...extra
  });
}

// 카트라이더풍 균일 검은 외곽선 부착
export function addOutlinedMesh(parent, geometry, material, outlineSize = 0.3, castShadow = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;

  if (outlineSize > 0) {
    geometry.computeBoundingBox();
    const size = new THREE.Vector3();
    geometry.boundingBox.getSize(size);
    const outline = new THREE.Mesh(geometry, outlineMaterial);
    const sx = size.x > 0.01 ? (size.x + outlineSize * 2) / size.x : 1.08;
    const sy = size.y > 0.01 ? (size.y + outlineSize * 2) / size.y : 1.08;
    const sz = size.z > 0.01 ? (size.z + outlineSize * 2) / size.z : 1.08;
    outline.scale.set(sx, sy, sz);
    mesh.add(outline);
  }
  parent.add(mesh);
  return mesh;
}

// --- 프로시저럴 텍스처 ---
export function createCobbleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8, cols = 4;
  const tileW = 256 / cols, tileH = 256 / rows;
  const shades = ['#d6dce5', '#cbd5e1', '#e2e8f0', '#c7d0dc'];

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (tileW / 2);
    for (let c = -1; c <= cols; c++) {
      ctx.fillStyle = shades[(r * 3 + c + 4) % shades.length];
      ctx.beginPath();
      ctx.roundRect(c * tileW + offset + 3, r * tileH + 3, tileW - 6, tileH - 6, 5);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 7);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCheckeredTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const sq = 32;
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#2563eb';
      ctx.fillRect(x * sq, y * sq, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlateTexture(text, bgColor = '#facc15', textColor = '#111827') {
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 56);
  ctx.fillStyle = textColor;
  ctx.font = '900 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const rearPlateTex = createPlateTexture('C A-R');
const scrapPlateTex = createPlateTexture('OLD-0', '#d6d3d1', '#44403c');
const frontNumTex = createPlateTexture('1', '#ffffff', '#111827');

// --- 3D 아바타 빌더 (둥근형 / 각진형 x 6종 동물) ---
function createShapeGeo(isRound, w, h, d) {
  if (isRound) {
    const geo = new THREE.SphereGeometry(0.5, 16, 14);
    geo.scale(w, h, d);
    return geo;
  }
  return new THREE.BoxGeometry(w, h, d);
}

export function buildAvatarModel({ style = 'round', species = 'bear', color = '#ef4444' }) {
  const isRound = (style === 'round');
  const root = new THREE.Group();

  const mainMat = createToonMat(color);
  const creamMat = createToonMat('#fff7ed');
  const pinkMat = createToonMat('#fda4af');
  const darkMat = createToonMat('#18181b');
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const beakMat = createToonMat('#fb923c');
  const spikeMat = createToonMat('#facc15');
  const spoutMat = createToonMat('#38bdf8');
  const outline = 0.28;

  // 몸통
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 6.2;
  root.add(bodyGroup);

  addOutlinedMesh(bodyGroup, createShapeGeo(isRound, 8.6, 7.6, 7.4), mainMat, outline);
  const belly = addOutlinedMesh(bodyGroup, createShapeGeo(isRound, 5.4, 5.0, 2.0), creamMat, 0);
  belly.position.set(0, -0.3, 3.1);

  // 머리 (2등신 큰 머리)
  const headGroup = new THREE.Group();
  headGroup.position.y = 14.4;
  root.add(headGroup);

  const headW = species === 'whale' ? 14.5 : 13.0;
  const headH = species === 'whale' ? 10.6 : 11.4;
  const headD = species === 'dino' ? 12.6 : 12.0;
  addOutlinedMesh(headGroup, createShapeGeo(isRound, headW, headH, headD), mainMat, outline * 1.15);

  const eyeZ = headD * 0.46;
  const eyeX = species === 'whale' ? 4.4 : 2.9;
  const eyeGeo = isRound ? new THREE.SphereGeometry(1.15, 10, 10) : new THREE.BoxGeometry(1.9, 2.3, 1.0);

  [-1, 1].forEach(side => {
    const eye = new THREE.Mesh(eyeGeo, darkMat);
    eye.position.set(side * eyeX, 0.4, eyeZ);
    headGroup.add(eye);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), whiteMat);
    glint.position.set(side * eyeX + 0.35, 0.85, eyeZ + (isRound ? 0.9 : 0.45));
    headGroup.add(glint);

    const cheek = new THREE.Mesh(
      isRound ? new THREE.SphereGeometry(0.95, 8, 8) : new THREE.BoxGeometry(1.7, 1.1, 0.5),
      pinkMat
    );
    cheek.scale.set(1.2, 0.7, 0.4);
    cheek.position.set(side * (eyeX + 1.4), -1.4, eyeZ - 0.3);
    headGroup.add(cheek);
  });

  // 종족별 디테일
  if (species === 'bear') {
    [-1, 1].forEach(s => {
      const ear = addOutlinedMesh(headGroup, createShapeGeo(isRound, 4.2, 4.2, 2.6), mainMat, outline * 0.8);
      ear.position.set(s * 5.0, 4.9, 0);
      const inner = addOutlinedMesh(headGroup, createShapeGeo(isRound, 2.2, 2.2, 1.2), creamMat, 0);
      inner.position.set(s * 5.0, 4.9, 1.0);
    });
    const muzzle = addOutlinedMesh(headGroup, createShapeGeo(isRound, 4.6, 3.2, 3.0), creamMat, 0.16);
    muzzle.position.set(0, -1.5, headD * 0.47);
    const nose = new THREE.Mesh(createShapeGeo(isRound, 1.8, 1.2, 1.2), darkMat);
    nose.position.set(0, -0.7, headD * 0.47 + 1.4);
    headGroup.add(nose);
    const tail = addOutlinedMesh(bodyGroup, createShapeGeo(isRound, 2.8, 2.8, 2.8), mainMat, outline * 0.7);
    tail.position.set(0, -1.8, -4.1);
  } else if (species === 'rabbit') {
    [-1, 1].forEach(s => {
      const ear = addOutlinedMesh(headGroup, createShapeGeo(isRound, 2.9, 7.6, 2.2), mainMat, outline * 0.8);
      ear.position.set(s * 3.1, 8.2, -0.4);
      ear.rotation.z = -s * 0.14;
      const inner = addOutlinedMesh(headGroup, createShapeGeo(isRound, 1.4, 5.2, 1.0), pinkMat, 0);
      inner.position.set(s * 3.1, 8.0, 0.45);
      inner.rotation.z = -s * 0.14;
    });
    const nose = new THREE.Mesh(createShapeGeo(isRound, 1.4, 1.0, 1.0), pinkMat);
    nose.position.set(0, -1.2, headD * 0.52);
    headGroup.add(nose);
    const tail = addOutlinedMesh(bodyGroup, createShapeGeo(isRound, 3.4, 3.4, 3.4), creamMat, outline * 0.7);
    tail.position.set(0, -1.8, -4.3);
  } else if (species === 'cat') {
    [-1, 1].forEach(s => {
      const earGeo = isRound ? new THREE.ConeGeometry(2.5, 4.6, 12) : new THREE.BoxGeometry(3.2, 4.2, 2.4);
      const ear = addOutlinedMesh(headGroup, earGeo, mainMat, outline * 0.8);
      ear.position.set(s * 4.4, 6.2, 0.2);
      ear.rotation.z = -s * 0.25;
      const innerGeo = isRound ? new THREE.ConeGeometry(1.3, 2.6, 8) : new THREE.BoxGeometry(1.6, 2.2, 0.8);
      const inner = addOutlinedMesh(headGroup, innerGeo, pinkMat, 0);
      inner.position.set(s * 4.4, 5.9, 1.0);
      inner.rotation.z = -s * 0.25;
      [-0.5, 0.6].forEach(wy => {
        const w = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.32, 0.32), darkMat);
        w.position.set(s * 5.8, -1.2 + wy, headD * 0.43);
        w.rotation.z = s * wy * 0.22;
        headGroup.add(w);
      });
    });
    const nose = new THREE.Mesh(createShapeGeo(isRound, 1.3, 0.9, 0.9), pinkMat);
    nose.position.set(0, -1.2, headD * 0.51);
    headGroup.add(nose);
    const tail = addOutlinedMesh(bodyGroup, createShapeGeo(isRound, 1.8, 6.4, 1.8), mainMat, outline * 0.7);
    tail.position.set(0, 0.5, -4.6);
    tail.rotation.x = -0.65;
  } else if (species === 'dino') {
    const snout = addOutlinedMesh(headGroup, createShapeGeo(isRound, 7.6, 4.2, 6.2), mainMat, outline * 0.9);
    snout.position.set(0, -1.6, headD * 0.48);
    [-1, 1].forEach(s => {
      const nostril = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.8), darkMat);
      nostril.position.set(s * 1.8, 0.2, headD * 0.48 + 2.6);
      headGroup.add(nostril);
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.5, 6), whiteMat);
      tooth.rotation.x = Math.PI;
      tooth.position.set(s * 2.5, -3.7, headD * 0.48 + 1.5);
      headGroup.add(tooth);
    });
    for (let i = 0; i < 3; i++) {
      const spGeo = isRound ? new THREE.ConeGeometry(1.5, 3.0, 6) : new THREE.BoxGeometry(2.2, 2.6, 2.2);
      const sp = addOutlinedMesh(headGroup, spGeo, spikeMat, outline * 0.6);
      sp.position.set(0, 6.2 - i * 1.1, 1.5 - i * 3.5);
      sp.rotation.x = -0.35 * i;
    }
    const tail = addOutlinedMesh(bodyGroup, createShapeGeo(isRound, 4.2, 3.4, 7.2), mainMat, outline * 0.8);
    tail.position.set(0, -1.8, -5.8);
    tail.rotation.x = 0.2;
  } else if (species === 'whale') {
    const jaw = addOutlinedMesh(headGroup, createShapeGeo(isRound, 13.6, 3.8, 11.4), creamMat, 0.16);
    jaw.position.set(0, -3.5, 0.5);
    const spoutStem = addOutlinedMesh(headGroup, createShapeGeo(isRound, 1.4, 3.4, 1.4), spoutMat, 0.16);
    spoutStem.position.set(0, 6.6, 0);
    [-1, 1].forEach(s => {
      const drop = addOutlinedMesh(headGroup, createShapeGeo(isRound, 2.8, 1.5, 1.6), spoutMat, 0.16);
      drop.position.set(s * 1.9, 8.2, 0);
      drop.rotation.z = -s * 0.45;
    });
    const tailStem = addOutlinedMesh(bodyGroup, createShapeGeo(isRound, 3.0, 2.6, 5.2), mainMat, outline * 0.7);
    tailStem.position.set(0, -1.4, -5.2);
    const fluke = addOutlinedMesh(bodyGroup, createShapeGeo(isRound, 8.6, 1.4, 3.4), mainMat, outline * 0.7);
    fluke.position.set(0, -1.2, -7.4);
  } else if (species === 'bird') {
    const beakGeo = isRound ? new THREE.ConeGeometry(2.1, 4.2, 10) : new THREE.BoxGeometry(3.4, 2.2, 3.6);
    const beak = addOutlinedMesh(headGroup, beakGeo, beakMat, outline * 0.7);
    if (isRound) beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -1.0, headD * 0.56);
    [-0.2, 0.25].forEach((ang, idx) => {
      const tuft = addOutlinedMesh(headGroup, createShapeGeo(isRound, 1.6, 3.8, 1.6), mainMat, outline * 0.6);
      tuft.position.set(idx === 0 ? -0.6 : 0.8, 6.8, 0.4);
      tuft.rotation.z = ang;
    });
    const tail = addOutlinedMesh(bodyGroup, createShapeGeo(isRound, 4.2, 2.0, 4.2), mainMat, outline * 0.7);
    tail.position.set(0, -1.6, -4.6);
    tail.rotation.x = 0.35;
  }

  // 팔
  const armW = species === 'bird' || species === 'whale' ? 2.4 : 3.2;
  const armH = 5.4;
  const armD = species === 'bird' || species === 'whale' ? 4.2 : 3.2;

  const armLPivot = new THREE.Group();
  armLPivot.position.set(-5.3, 8.8, 0);
  const armLGeo = createShapeGeo(isRound, armW, armH, armD);
  armLGeo.translate(0, -armH * 0.45, 0);
  addOutlinedMesh(armLPivot, armLGeo, mainMat, outline * 0.8);
  if (species !== 'bird' && species !== 'whale') {
    const handL = addOutlinedMesh(armLPivot, createShapeGeo(isRound, 3.0, 2.4, 3.0), creamMat, outline * 0.6);
    handL.position.set(0, -armH * 0.85, 0);
  }
  root.add(armLPivot);

  const armRPivot = new THREE.Group();
  armRPivot.position.set(5.3, 8.8, 0);
  const armRGeo = createShapeGeo(isRound, armW, armH, armD);
  armRGeo.translate(0, -armH * 0.45, 0);
  addOutlinedMesh(armRPivot, armRGeo, mainMat, outline * 0.8);
  if (species !== 'bird' && species !== 'whale') {
    const handR = addOutlinedMesh(armRPivot, createShapeGeo(isRound, 3.0, 2.4, 3.0), creamMat, outline * 0.6);
    handR.position.set(0, -armH * 0.85, 0);
  }
  root.add(armRPivot);

  // 다리
  const legMat = species === 'bird' ? beakMat : mainMat;
  const legH = 4.4;

  const legLPivot = new THREE.Group();
  legLPivot.position.set(-2.3, 3.8, 0);
  const legLGeo = createShapeGeo(isRound, 3.3, legH, 4.0);
  legLGeo.translate(0, -legH * 0.45, 0.3);
  addOutlinedMesh(legLPivot, legLGeo, legMat, outline * 0.8);
  root.add(legLPivot);

  const legRPivot = new THREE.Group();
  legRPivot.position.set(2.3, 3.8, 0);
  const legRGeo = createShapeGeo(isRound, 3.3, legH, 4.0);
  legRGeo.translate(0, -legH * 0.45, 0.3);
  addOutlinedMesh(legRPivot, legRGeo, legMat, outline * 0.8);
  root.add(legRPivot);

  root.userData = {
    body: bodyGroup,
    head: headGroup,
    armL: armLPivot,
    armR: armRPivot,
    legL: legLPivot,
    legR: legRPivot
  };
  return root;
}

// --- 3D 카트 빌더 (등급별 외형 차별화) ---
export function buildKartModel(kartData) {
  const group = new THREE.Group();
  const tier = kartData.visualTier || 'classic';
  const bodyMat = createToonMat(kartData.color || '#ef4444');
  const accentMat = createToonMat(kartData.accent || '#ffffff');
  const darkMetal = createToonMat('#334155');
  const tireMat = createToonMat('#1e293b');
  const rimMat = createToonMat(tier === 'scrap' ? '#a8a29e' : '#e2e8f0');
  const seatMat = createToonMat('#475569');
  const lightMat = createToonMat(tier === 'pro' ? '#38bdf8' : '#fef08a');
  const tailLightMat = createToonMat('#f97316');
  const outline = 0.28;

  // 1) 하부 섀시
  const chassis = addOutlinedMesh(group, new THREE.BoxGeometry(15.5, 2.6, 25), darkMetal, outline);
  chassis.position.set(0, 3.0, 0);

  // 2) 메인 차체
  const mainBody = addOutlinedMesh(group, new THREE.BoxGeometry(14.0, 4.4, 15.5), bodyMat, outline);
  mainBody.position.set(0, 5.8, -2.5);

  if (tier === 'scrap') {
    // 고물 카트: 녹슨 패치 & 투박한 나무 상자 느낌 앞코
    const patch = addOutlinedMesh(group, new THREE.BoxGeometry(6, 0.8, 6), accentMat, 0.14);
    patch.position.set(2.5, 8.1, -1.5);
    patch.rotation.y = 0.3;

    const frontBox = addOutlinedMesh(group, new THREE.BoxGeometry(12.2, 4.2, 8.5), bodyMat, outline);
    frontBox.position.set(0, 5.4, 8.5);
  } else {
    // 일반 이상: 사이드 포드 + 날렵한 노즈콘
    [-1, 1].forEach(s => {
      const pod = addOutlinedMesh(group, new THREE.BoxGeometry(3.8, 3.5, 13.5), bodyMat, outline * 0.85);
      pod.position.set(s * 8.2, 5.0, -1);

      const stripe = addOutlinedMesh(group, new THREE.BoxGeometry(4.0, 1.0, 10.0), accentMat, 0);
      stripe.position.set(s * 8.2, 6.2, -1);
    });

    const nose = addOutlinedMesh(group, new THREE.BoxGeometry(11.4, 3.9, 9.5), bodyMat, outline);
    nose.position.set(0, 5.5, 9.0);
    nose.rotation.x = 0.14;

    const numSticker = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 4.2),
      new THREE.MeshBasicMaterial({ map: frontNumTex })
    );
    numSticker.position.set(0, 7.55, 9.3);
    numSticker.rotation.x = -Math.PI / 2 + 0.14;
    group.add(numSticker);
  }

  // 앞 범퍼 & 헤드라이트
  const frontBumper = addOutlinedMesh(group, new THREE.BoxGeometry(19.0, 2.3, 3.0), darkMetal, outline * 0.8);
  frontBumper.position.set(0, 3.2, 13.8);

  if (tier !== 'scrap') {
    [-1, 1].forEach(s => {
      const hl = addOutlinedMesh(group, new THREE.CylinderGeometry(1.1, 1.1, 1.2, 10), lightMat, 0.16);
      hl.rotation.x = Math.PI / 2;
      hl.position.set(s * 4.4, 5.8, 13.6);
    });
  } else {
    // 고물 카트는 외눈 헤드라이트 하나만 삐뚤게
    const hl = addOutlinedMesh(group, new THREE.CylinderGeometry(1.1, 1.1, 1.2, 8), lightMat, 0.16);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(-3.2, 5.6, 13.0);
  }

  // 시트 & 핸들
  const seatBack = addOutlinedMesh(group, new THREE.BoxGeometry(9.2, 6.2, 2.2), seatMat, outline * 0.8);
  seatBack.position.set(0, 9.2, -7.6);
  seatBack.rotation.x = -0.15;

  const steerCol = addOutlinedMesh(group, new THREE.CylinderGeometry(0.65, 0.65, 5.2, 8), darkMetal, 0.14);
  steerCol.position.set(0, 8.4, 4.4);
  steerCol.rotation.x = -0.5;

  const steerWheel = addOutlinedMesh(group, new THREE.TorusGeometry(2.3, 0.52, 8, 16), darkMetal, 0.14);
  steerWheel.position.set(0, 10.4, 3.0);
  steerWheel.rotation.x = -0.5;

  // 뒤쪽 엔진룸 & 번호판 & 배기구
  const rearBox = addOutlinedMesh(group, new THREE.BoxGeometry(12.2, 5.8, 5.2), bodyMat, outline);
  rearBox.position.set(0, 7.0, -10.5);

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(7.0, 3.2),
    new THREE.MeshBasicMaterial({ map: tier === 'scrap' ? scrapPlateTex : rearPlateTex })
  );
  plate.position.set(0, 7.0, -13.25);
  plate.rotation.y = Math.PI;
  group.add(plate);

  if (tier === 'scrap') {
    const singlePipe = addOutlinedMesh(group, new THREE.CylinderGeometry(0.95, 1.15, 3.8, 8), rimMat, 0.16);
    singlePipe.rotation.x = Math.PI / 2;
    singlePipe.position.set(3.2, 4.4, -13.8);
  } else {
    const pipeR = tier === 'pro' || tier === 'gt' ? 1.55 : 1.15;
    [-1, 1].forEach(s => {
      const pipe = addOutlinedMesh(group, new THREE.CylinderGeometry(pipeR * 0.85, pipeR, 4.5, 10), rimMat, 0.18);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(s * 3.8, 4.6, -14.0);

      const tl = addOutlinedMesh(group, new THREE.SphereGeometry(0.95, 8, 8), tailLightMat, 0.14);
      tl.position.set(s * 4.8, 8.0, -13.2);
    });
  }

  // 고급/희귀/전설 리어 윙(스포일러)
  if (tier === 'cruiser' || tier === 'gt' || tier === 'pro') {
    const wingW = tier === 'pro' ? 20 : 16.5;
    const wingY = tier === 'pro' ? 13.6 : 12.6;
    [-1, 1].forEach(s => {
      const strut = addOutlinedMesh(group, new THREE.BoxGeometry(1.1, 4.2, 2.2), darkMetal, 0.14);
      strut.position.set(s * 5.2, 10.8, -11.2);
    });
    const wing = addOutlinedMesh(group, new THREE.BoxGeometry(wingW, 1.3, 3.6), accentMat, 0.22);
    wing.position.set(0, wingY, -11.6);
    wing.rotation.x = 0.16;

    if (tier === 'pro') {
      [-1, 1].forEach(s => {
        const endPlate = addOutlinedMesh(group, new THREE.BoxGeometry(0.9, 3.2, 4.6), bodyMat, 0.16);
        endPlate.position.set(s * (wingW / 2), wingY, -11.6);
      });
    }
  }

  // 바퀴 4개
  const wRadius = tier === 'scrap' ? 3.1 : 3.6;
  const tireGeo = new THREE.CylinderGeometry(wRadius, wRadius, 3.6, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(wRadius * 0.52, wRadius * 0.52, 3.85, 10);
  rimGeo.rotateZ(Math.PI / 2);

  const frontWheels = [];
  const wheelCoords = [
    [-9.6, wRadius, 8.6, true],
    [9.6, wRadius, 8.6, true],
    [-10.0, wRadius * 1.08, -8.3, false],
    [10.0, wRadius * 1.08, -8.3, false]
  ];

  wheelCoords.forEach(([x, y, z, isFront]) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    pivot.scale.setScalar(isFront ? 1.0 : 1.08);
    addOutlinedMesh(pivot, tireGeo, tireMat, 0.2);
    pivot.add(new THREE.Mesh(rimGeo, rimMat));
    group.add(pivot);
    if (isFront) frontWheels.push(pivot);
  });

  group.userData = { frontWheels, steerWheel };
  return group;
}

// 걷기/대기 애니메이션 (느긋한 걸음걸이 템포)
export function animateLimbs(limbs, isMoving, timeSec) {
  if (isMoving) {
    const t = timeSec * 8.2;
    limbs.armL.rotation.x = Math.sin(t) * 0.62;
    limbs.armR.rotation.x = -Math.sin(t) * 0.62;
    limbs.legL.rotation.x = -Math.sin(t) * 0.68;
    limbs.legR.rotation.x = Math.sin(t) * 0.68;
    limbs.body.position.y = 6.2 + Math.abs(Math.sin(t)) * 0.85;
    limbs.head.position.y = 14.4 + Math.abs(Math.sin(t)) * 0.85;
    limbs.head.rotation.z = Math.sin(t) * 0.06;
  } else {
    const breath = Math.sin(timeSec * 2.8) * 0.3;
    limbs.armL.rotation.x *= 0.84;
    limbs.armR.rotation.x *= 0.84;
    limbs.legL.rotation.x *= 0.84;
    limbs.legR.rotation.x *= 0.84;
    limbs.body.position.y = 6.2 + breath;
    limbs.head.position.y = 14.4 + breath;
    limbs.head.rotation.z *= 0.84;
  }
}
