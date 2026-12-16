import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

// 1) 3D 용의자 NPC 아바타 (실내 배치 · 호흡 · 심박수 높아지면 어깨/머리 떨림!)
export function createSuspectNpc(profile) {
  const root = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: profile.colorHex, roughness: 0.62, metalness: 0.12 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.78 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6c3a5, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1a1718, roughness: 0.85 });

  const rig = new THREE.Group();
  root.add(rig);

  // 다리
  const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.74, 0.15), darkMat);
  lLeg.position.set(-0.10, 0.37, 0);
  const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.74, 0.15), darkMat);
  rLeg.position.set(0.10, 0.37, 0);
  rig.add(lLeg, rLeg);

  // 연구원 재킷 상체
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.56, 0.22), coatMat);
  torso.position.set(0, 1.02, 0);
  rig.add(torso);

  // 팔
  const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.50, 0.12), coatMat);
  lArm.position.set(-0.27, 1.00, 0);
  const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.50, 0.12), coatMat);
  rArm.position.set(0.27, 1.00, 0);
  rig.add(lArm, rArm);

  // 머리 + 머리카락
  const headG = new THREE.Group();
  headG.position.set(0, 1.44, 0);
  rig.add(headG);
  headG.add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.24), skinMat));
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.26), hairMat);
  hair.position.set(0, 0.10, 0);
  headG.add(hair);

  // 발밑 용의자 링
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.34, 20),
    new THREE.MeshBasicMaterial({ color: profile.colorHex, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  root.add(ring);

  root.position.set(profile.pos.x, 0, profile.pos.z);
  root.rotation.y = profile.pos.yaw || 0;
  root.userData = { rig, headG, lArm, rArm, ring };
  return root;
}

export function animateSuspectNpc(mesh, elapsed, bpm = 76, playerPos = null) {
  const u = mesh.userData;
  if (!u) return;
  const stress = Math.max(0, Math.min(1, (bpm - 85) / 70));
  u.rig.position.y = Math.sin(elapsed * (2.2 + stress * 4.5)) * (0.012 + stress * 0.014);
  if (stress > 0.35) {
    u.headG.rotation.z = Math.sin(elapsed * 26) * 0.045 * stress;
  } else {
    u.headG.rotation.z = 0;
  }
  // 플레이어가 가까이 오면 고개를 살짝 돌려 쳐다봄
  if (playerPos) {
    const dx = playerPos.x - mesh.position.x;
    const dz = playerPos.z - mesh.position.z;
    if (Math.hypot(dx, dz) < 3.6) {
      const want = Math.atan2(dx, dz) - mesh.rotation.y;
      let d = want;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      u.headG.rotation.y = Math.max(-0.75, Math.min(0.75, d));
    } else {
      u.headG.rotation.y *= 0.92;
    }
  }
}

// 2) 3D 현장 단서 마커 + 고유 증거 프롭
export function createClueMarker(clue) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: clue.color,
    emissive: clue.color,
    emissiveIntensity: 0.85,
    roughness: 0.2
  });
  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mat);
  diamond.position.y = 0.16;
  g.add(diamond);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.14, 0.20, 18),
    new THREE.MeshBasicMaterial({ color: clue.color, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  g.add(ring);

  g.position.set(clue.pos.x, clue.pos.y, clue.pos.z);
  g.userData = { diamond, ring, mat, baseY: clue.pos.y };
  return g;
}

// 3) 협동 멀티 수사관 동료 아바타
export function createCoopInvestigator() {
  const g = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.25, roughness: 0.5 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6c3a5, roughness: 0.65 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
  const add = (geom, mat, x, y, z) => { const m = new THREE.Mesh(geom, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(new THREE.BoxGeometry(0.14, 0.72, 0.15), darkMat, -0.10, 0.36, 0);
  add(new THREE.BoxGeometry(0.14, 0.72, 0.15), darkMat,  0.10, 0.36, 0);
  add(new THREE.BoxGeometry(0.38, 0.54, 0.22), coatMat, 0, 1.00, 0);
  add(new THREE.BoxGeometry(0.24, 0.25, 0.24), skinMat, 0, 1.43, 0);
  return g;
}
