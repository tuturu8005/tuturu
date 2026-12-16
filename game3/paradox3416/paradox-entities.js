import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { PROP_CATALOG, createPropModel } from "../suite3416_horror/horror-entities.js";

function mulberry32(seed) {
  let a = (seed >>> 0) || 1337;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 1) 살아 움직이는 3D 크루원/용의자 캐릭터 (어몽어스 감성 컬러 슈트 + 글래스 바이저 + 백팩 + 보행 관절!)
export function createSuspectNpc(profile) {
  const root = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({ color: profile.colorHex, roughness: 0.48, metalness: 0.14 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x151822, roughness: 0.72 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 0.35, roughness: 0.12, metalness: 0.55 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6c3a5, roughness: 0.65 });

  const rig = new THREE.Group();
  root.add(rig);

  // 다리 피벗 (보행 애니메이션!)
  const lLegG = new THREE.Group(); lLegG.position.set(-0.10, 0.72, 0); rig.add(lLegG);
  const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.15), darkMat); lLeg.position.y = -0.36; lLegG.add(lLeg);

  const rLegG = new THREE.Group(); rLegG.position.set(0.10, 0.72, 0); rig.add(rLegG);
  const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.15), darkMat); rLeg.position.y = -0.36; rLegG.add(rLeg);

  // 슈트 상체 + 어몽어스 감성 산소팩 백팩!
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), suitMat);
  torso.position.set(0, 1.00, 0);
  rig.add(torso);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.12), suitMat);
  pack.position.set(0, 1.02, -0.17);
  rig.add(pack);

  // 양팔 피벗
  const lArmG = new THREE.Group(); lArmG.position.set(-0.27, 1.24, 0); rig.add(lArmG);
  const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.48, 0.12), suitMat); lArm.position.y = -0.22; lArmG.add(lArm);

  const rArmG = new THREE.Group(); rArmG.position.set(0.27, 1.24, 0); rig.add(rArmG);
  const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.48, 0.12), suitMat); rArm.position.y = -0.22; rArmG.add(rArm);

  // 머리 + 전술 바이저
  const headG = new THREE.Group();
  headG.position.set(0, 1.42, 0);
  rig.add(headG);
  headG.add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.27, 0.26), suitMat));
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.05), visorMat);
  visor.position.set(0, 0.02, 0.13);
  headG.add(visor);
  const chin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.04), skinMat);
  chin.position.set(0, -0.09, 0.12);
  headG.add(chin);

  // 발밑 컬러 식별 링
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.34, 20),
    new THREE.MeshBasicMaterial({ color: profile.colorHex, transparent: true, opacity: 0.58, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  root.add(ring);

  root.position.set(profile.pos.x, 0, profile.pos.z);
  root.rotation.y = profile.pos.yaw || 0;
  root.userData = { rig, headG, lArmG, rArmG, lLegG, rLegG, ring };
  return root;
}

export function animateSuspectNpc(mesh, elapsed, bpm = 76, playerPos = null, isMoving = false, walkPhase = 0) {
  const u = mesh.userData;
  if (!u) return;
  const sw = isMoving ? Math.sin(walkPhase) * 0.62 : 0;
  u.lLegG.rotation.x = sw;
  u.rLegG.rotation.x = -sw;
  u.lArmG.rotation.x = -sw * 0.8;
  u.rArmG.rotation.x = sw * 0.8;

  const stress = Math.max(0, Math.min(1, (bpm - 85) / 70));
  u.rig.position.y = isMoving
    ? Math.abs(Math.sin(walkPhase)) * 0.04
    : Math.sin(elapsed * (2.2 + stress * 4.5)) * (0.012 + stress * 0.014);
  u.headG.rotation.z = stress > 0.35 ? Math.sin(elapsed * 26) * 0.045 * stress : 0;

  if (!isMoving && playerPos) {
    const dx = playerPos.x - mesh.position.x, dz = playerPos.z - mesh.position.z;
    if (Math.hypot(dx, dz) < 3.8) {
      let d = Math.atan2(dx, dz) - mesh.rotation.y;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      u.headG.rotation.y = Math.max(-0.75, Math.min(0.75, d));
    } else u.headG.rotation.y *= 0.92;
  } else {
    u.headG.rotation.y *= 0.88;
  }
}

// 2) ★ 어몽어스 스타일 3D 시체 (하반신 + 중앙 하얀 뼈 + 핏빛 웅덩이 + 펄스 신고 링!) ★
export function createDeadBodyMesh(colorHex = 0xef4444) {
  const g = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.55 });
  const bloodMat = new THREE.MeshBasicMaterial({ color: 0x991b1b, transparent: true, opacity: 0.86, side: THREE.DoubleSide });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe2e8f0, emissiveIntensity: 0.25, roughness: 0.35 });

  // 바닥 핏빛 웅덩이
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.46, 20), bloodMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.015;
  g.add(pool);

  // 쓰러진 하반신 슈트
  const lower = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.34), suitMat);
  lower.position.set(0, 0.14, 0.06);
  g.add(lower);
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, 0.30), suitMat);
  legL.position.set(-0.10, 0.08, -0.22);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, 0.30), suitMat);
  legR.position.set(0.10, 0.08, -0.22);
  g.add(legL, legR);

  // 시그니처 하얀 뼈!
  const boneStem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.24, 10), boneMat);
  boneStem.position.set(0, 0.34, 0.08);
  g.add(boneStem);
  const bTipL = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), boneMat);
  bTipL.position.set(-0.038, 0.46, 0.08);
  const bTipR = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), boneMat);
  bTipR.position.set(0.038, 0.46, 0.08);
  g.add(bTipL, bTipR);

  // 펄스 신고 링
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff2b3a, transparent: true, opacity: 0.90, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.48, 0.56, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.025;
  g.add(ring);

  g.userData = { ring, ringMat };
  return g;
}

// 3) ★ 3D 긴급 회의 버튼 (3416 메인룸 중앙 책상 위 붉은 비상 돔!) ★
export function createEmergencyButtonMesh() {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.7 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.2, roughness: 0.2 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.28, roughness: 0.1 });

  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.32), baseMat));
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.07, 18), redMat);
  dome.position.y = 0.06;
  g.add(dome);
  const cover = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.28), glassMat);
  cover.position.y = 0.09;
  g.add(cover);

  g.position.set(3.04, 0.96, 1.62);
  g.userData = { dome, redMat };
  return g;
}

// 4) ★ 3D 바닥 벤트 격자 (임포스터 전용 워프 통로!) ★
export function createVentMesh(vent) {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.82, roughness: 0.30 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x334155 });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.028, 0.50), frameMat);
  frame.position.y = 0.015;
  g.add(frame);
  for (let i = -2; i <= 2; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.014, 0.038), glowMat);
    slat.position.set(0, 0.032, i * 0.085);
    g.add(slat);
  }
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.36, 0.42, 20),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.025;
  ring.visible = false; // 임포스터 시점에만 붉은 벤트 링 표시!
  g.add(ring);

  g.position.set(vent.x, 0, vent.z);
  g.userData = { ring };
  return g;
}

// 5) ★ 3D 어몽어스 크루원 태스크 스테이션 마커 ★
export function createTaskMarker(task) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.95, roughness: 0.18
  });
  const cube = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), mat);
  cube.position.y = 0.24;
  g.add(cube);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.25, 18),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.82, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  g.add(ring);
  g.position.set(task.x, task.y, task.z);
  g.userData = { cube, ring };
  return g;
}

// 6) 사건별 고유 3D 증거 오브젝트 + 빛나는 조사 마커!
export function createClueMarker(clue) {
  const g = new THREE.Group();
  const glowMat = new THREE.MeshStandardMaterial({
    color: clue.color, emissive: clue.color, emissiveIntensity: 0.90, roughness: 0.2
  });
  const k = clue.propKind || "note";
  if (k === "bottle") {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.24, 12), new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.2 }));
    b.position.y = 0.12; g.add(b);
  } else if (k === "cable") {
    const cb = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 8, 16), new THREE.MeshStandardMaterial({ color: 0x111827, emissive: 0x38bdf8, emissiveIntensity: 0.4 }));
    cb.rotation.x = Math.PI / 2; cb.position.y = 0.03; g.add(cb);
  } else if (k === "extinguisher") {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.36, 12), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.35 }));
    ex.rotation.z = 1.25; ex.position.y = 0.09; g.add(ex);
  } else if (k === "canister") {
    const cn = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.30, 12), new THREE.MeshStandardMaterial({ color: 0xbae6fd, metalness: 0.6, roughness: 0.2 }));
    cn.position.y = 0.15; g.add(cn);
  } else if (k === "wrench" || k === "cord") {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 0.05), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 }));
    bar.position.y = 0.04; g.add(bar);
  } else if (k === "folder" || k === "tablet") {
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.024, 0.19), new THREE.MeshStandardMaterial({ color: k === "folder" ? 0xf59e0b : 0x1e293b, roughness: 0.45 }));
    fl.position.y = 0.02; g.add(fl);
  } else {
    const pg = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.015, 0.15), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 }));
    pg.position.y = 0.02; g.add(pg);
  }

  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), glowMat);
  diamond.position.y = 0.34;
  g.add(diamond);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.16, 0.22, 18),
    new THREE.MeshBasicMaterial({ color: clue.color, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  g.add(ring);

  g.position.set(clue.pos.x, clue.pos.y, clue.pos.z);
  g.userData = { diamond, ring, baseY: clue.pos.y };
  return g;
}

// 7) 시드 기반 랜덤 3D 현장 오브젝트(24~50개)
const PROP_ZONES_SUITE = [
  { x1: 0.85, x2: 4.85, z1: 3.45, z2: 7.20 },
  { x1: 0.85, x2: 4.85, z1: -3.60, z2: -0.70 },
  { x1: 6.10, x2: 7.65, z1: -2.20, z2: 2.10 }
];
const PROP_ZONES_CORR = [
  { x1: 8.95, x2: 10.05, z1: -20.0, z2: 14.5 },
  { x1: 11.20, x2: 14.20, z1: 9.85, z2: 12.80 },
  { x1: 11.50, x2: 17.00, z1: 17.20, z2: 22.40 }
];
const PROP_ZONES_LOBBY = [
  { x1: 103.5, x2: 120.5, z1: -2.4, z2: 2.4 },
  { x1: 126.5, x2: 137.8, z1: -15.0, z2: 42.0 }
];

export function spawnRandomCaseProps(scene, seed, scope, colliders) {
  const grp34 = new THREE.Group();
  const grp1F = new THREE.Group();
  scene.add(grp34, grp1F);

  const rnd = mulberry32((Number(seed) ^ 0x51a7) >>> 0);
  const isBlocked = (x, z) => {
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (b.disabled) continue;
      const cx = Math.max(b.minX, Math.min(x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
      if ((x - cx) * (x - cx) + (z - cz) * (z - cz) < 0.38 * 0.38) return true;
    }
    return false;
  };

  const addBatch = (zones, parent, cnt) => {
    const placed = [];
    for (let i = 0; i < cnt; i++) {
      const def = PROP_CATALOG[Math.floor(rnd() * PROP_CATALOG.length)];
      let ok = false, px = 0, pz = 0;
      for (let t = 0; t < 20; t++) {
        const zn = zones[Math.floor(rnd() * zones.length)];
        px = zn.x1 + rnd() * (zn.x2 - zn.x1);
        pz = zn.z1 + rnd() * (zn.z2 - zn.z1);
        if (Math.hypot(px - 4.45, pz - 4.95) < 1.45) continue;
        if (Math.hypot(px - 3.10, pz - 5.35) < 1.20) continue;
        if (Math.hypot(px - 8.35, pz - 5.00) < 1.30) continue;
        if (Math.hypot(px - 12.64, pz - 16.20) < 1.45) continue;
        if (Math.hypot(px - 115.65, pz - 3.40) < 1.45) continue;
        if (isBlocked(px, pz)) continue;
        if (placed.some((p) => Math.hypot(p.x - px, p.z - pz) < 0.72)) continue;
        ok = true; break;
      }
      if (!ok) continue;
      const m = createPropModel(def.id);
      m.position.set(px, 0, pz);
      m.rotation.y = rnd() * Math.PI * 2;
      parent.add(m);
      placed.push({ x: px, z: pz });
    }
  };

  addBatch(PROP_ZONES_SUITE, grp34, 12);
  if (scope.allowCorridor) addBatch(PROP_ZONES_CORR, grp34, 16);
  if (scope.allowLobby) addBatch(PROP_ZONES_LOBBY, grp1F, 16);
  return { grp34, grp1F };
}

// 8) 멀티플레이 동료 / 유령 3D 아바타
export function createPlayerAvatar(colorHex = 0x38bdf8, isGhost = false) {
  const m = createSuspectNpc({ colorHex, pos: { x: 0, z: 0, yaw: 0 } });
  if (isGhost) {
    m.traverse((o) => {
      if (o.isMesh && o.material) {
        o.material = o.material.clone();
        o.material.transparent = true;
        o.material.opacity = 0.34;
      }
    });
  }
  return m;
}
// 9) ★ v6 멀티 협동 집결 핑 3D 빛기둥 ("📣 여기 모여!") ★
export function createPingBeaconMesh(colorHex = 0x38bdf8) {
  const g = new THREE.Group();
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.16, 2.6, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })
  );
  beam.position.y = 1.3;
  g.add(beam);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.48, 22),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  g.add(ring);
  g.userData = { beam, ring };
  return g;
}
// 10) ★ 방탈출 전용 3D 퓨즈 · 분할 암호 메모 · 마스터 카드키 메시 ★
export function createEscapeItemMesh(item) {
  const g = new THREE.Group();
  const glowMat = new THREE.MeshStandardMaterial({
    color: item.color, emissive: item.color, emissiveIntensity: 0.95, roughness: 0.2
  });

  if (item.kind === "fuse") {
    const capMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.22 });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.26, 14), glowMat);
    core.position.y = 0.16; g.add(core);
    const topC = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.045, 14), capMat);
    topC.position.y = 0.30; g.add(topC);
    const botC = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.045, 14), capMat);
    botC.position.y = 0.02; g.add(botC);
  } else if (item.kind === "card") {
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.018, 0.15), glowMat);
    card.position.y = 0.08; g.add(card);
  } else {
    const note = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.016, 0.16), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 }));
    note.position.y = 0.03; g.add(note);
  }

  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), glowMat);
  diamond.position.y = 0.42;
  g.add(diamond);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.25, 18),
    new THREE.MeshBasicMaterial({ color: item.color, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  g.add(ring);

  g.position.set(item.pos.x, item.pos.y, item.pos.z);
  g.userData = { diamond, ring };
  return g;
}
