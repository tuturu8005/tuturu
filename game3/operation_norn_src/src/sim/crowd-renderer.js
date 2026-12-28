// OPERATION NORN — Stage 4 / Articulated InstancedMesh Pedestrians (Zero Boxy Cubes!)
// Smooth capsule torsos, rounded heads, and swinging legs & arms tinted by real KST seasonal Seoul fashion palettes.
// Up to 90 pedestrians rendered in just 5 draw calls total with distance culling!
import * as THREE from "three";

export function createCrowdRenderer(scene, { maxPeds = 90, isMobile = false } = {}) {
  const cullDistSq = (isMobile ? 95 : 138) ** 2;

  const coatMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.04 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x222630, roughness: 0.85 });
  const skinHairMat = new THREE.MeshStandardMaterial({ color: 0xd9b394, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1b1a1d, roughness: 0.75 });

  // Sculpted organic capsule/sphere silhouette (never boxes!)
  const torsoGeo = new THREE.CapsuleGeometry(0.19, 0.44, 5, 10);
  const headGeo = new THREE.SphereGeometry(0.135, 10, 8);
  const hairGeo = new THREE.SphereGeometry(0.142, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const legGeo = new THREE.CapsuleGeometry(0.068, 0.56, 4, 6);
  legGeo.translate(0, -0.34, 0); // hip pivot at top!
  const armGeo = new THREE.CapsuleGeometry(0.052, 0.42, 4, 6);
  armGeo.translate(0, -0.24, 0); // shoulder pivot at top!

  const torsos = new THREE.InstancedMesh(torsoGeo, coatMat, maxPeds);
  const heads = new THREE.InstancedMesh(headGeo, skinHairMat, maxPeds);
  const hairs = new THREE.InstancedMesh(hairGeo, hairMat, maxPeds);
  const legs = new THREE.InstancedMesh(legGeo, pantsMat, maxPeds * 2);
  const arms = new THREE.InstancedMesh(armGeo, coatMat, maxPeds * 2);

  [torsos, heads, hairs, legs, arms].forEach((m) => {
    m.frustumCulled = false;
    m.count = 0;
    scene.add(m);
  });
  torsos.castShadow = !isMobile;

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const mP = new THREE.Matrix4();
  const mL = new THREE.Matrix4();
  const qRot = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const vPos = new THREE.Vector3();
  const vScl = new THREE.Vector3(1, 1, 1);

  function updateFromBuffer(pBuf, pCount, camPos, snap) {
    const palette = snap.season.coatPalette || [0x1c212b, 0x2c303a, 0x4b3f35, 0x1e2d3d];
    let n = 0;

    for (let i = 0; i < pCount; i++) {
      const o = i * 7;
      const x = pBuf[o], y = pBuf[o + 1], z = pBuf[o + 2];
      if (camPos) {
        const d2 = (x - camPos.x) ** 2 + (z - camPos.z) ** 2;
        if (d2 > cullDistSq) continue;
      }
      const yaw = pBuf[o + 3];
      const phase = pBuf[o + 4];
      const coatIdx = (pBuf[o + 5] | 0) % palette.length;
      const sc = pBuf[o + 6] || 1.0;

      const stride = Math.sin(phase) * 0.46;
      const bob = Math.abs(Math.cos(phase)) * 0.045;

      dummy.position.set(x, y + bob, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      mP.copy(dummy.matrix);

      cTmp.setHex(palette[coatIdx]);

      // Torso
      torsos.setMatrixAt(n, mP.clone().multiply(mL.makeTranslation(0, 1.12, 0)));
      torsos.setColorAt(n, cTmp);

      // Head + Hair cap
      heads.setMatrixAt(n, mP.clone().multiply(mL.makeTranslation(0, 1.62, 0)));
      hairs.setMatrixAt(n, mP.clone().multiply(mL.makeTranslation(0, 1.64, -0.01)));

      // Left & Right articulated legs from hip pivot (zero joint gap!)
      euler.set(stride, 0, 0); qRot.setFromEuler(euler);
      mL.compose(vPos.set(-0.095, 0.80, 0), qRot, vScl);
      legs.setMatrixAt(n * 2, mP.clone().multiply(mL));

      euler.set(-stride, 0, 0); qRot.setFromEuler(euler);
      mL.compose(vPos.set(0.095, 0.80, 0), qRot, vScl);
      legs.setMatrixAt(n * 2 + 1, mP.clone().multiply(mL));

      // Counter-swinging arms from shoulder pivot
      euler.set(-stride * 0.72, 0, 0.08); qRot.setFromEuler(euler);
      mL.compose(vPos.set(-0.24, 1.36, 0), qRot, vScl);
      arms.setMatrixAt(n * 2, mP.clone().multiply(mL));
      arms.setColorAt(n * 2, cTmp);

      euler.set(stride * 0.72, 0, -0.08); qRot.setFromEuler(euler);
      mL.compose(vPos.set(0.24, 1.36, 0), qRot, vScl);
      arms.setMatrixAt(n * 2 + 1, mP.clone().multiply(mL));
      arms.setColorAt(n * 2 + 1, cTmp);

      n++;
    }

    torsos.count = heads.count = hairs.count = n;
    legs.count = arms.count = n * 2;
    [torsos, heads, hairs, legs, arms].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
    return n;
  }

  return { updateFromBuffer };
}
