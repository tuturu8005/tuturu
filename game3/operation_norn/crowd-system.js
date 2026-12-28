// OPERATION NORN — Ultra-Optimized Instanced Seoul Pedestrian Crowd + Hotel Doorman
// Renders up to 44 animated seasonal pedestrians in ONLY 6 draw calls with crosswalk waiting & player avoidance!
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
import { CROSSWALKS, WORLD } from "./map-data.js";

export function createCrowdSystem(scene, initialSnap, isMobile) {
  const MAX_PEDS = isMobile ? 28 : 44;
  const group = new THREE.Group();
  scene.add(group);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6c1a3, roughness: 0.62 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x16181e, roughness: 0.85 });
  const coatMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.04 });
  const pantsMat = new THREE.MeshStandardMaterial({ roughness: 0.84, metalness: 0.02 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x2b2520, roughness: 0.55 });

  // 6 tiny InstancedMeshes for ALL 44 pedestrians (zero SkinnedMesh thermal overhead!)
  const legGeo = new THREE.BoxGeometry(0.155, 0.78, 0.175);
  legGeo.translate(0, -0.37, 0); // Pivot cleanly from the hip joint!
  const armGeo = new THREE.BoxGeometry(0.115, 0.58, 0.125);
  armGeo.translate(0, -0.25, 0); // Pivot cleanly from the shoulder joint!

  const headInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.135, 8, 7), skinMat, MAX_PEDS);
  const hairInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.145, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat, MAX_PEDS);
  const torsoInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.68, 0.24), coatMat, MAX_PEDS);
  const legLInst = new THREE.InstancedMesh(legGeo, pantsMat, MAX_PEDS);
  const legRInst = new THREE.InstancedMesh(legGeo, pantsMat, MAX_PEDS);
  const armPairInst = new THREE.InstancedMesh(armGeo, coatMat, MAX_PEDS * 2);

  group.add(headInst, hairInst, torsoInst, legLInst, legRInst, armPairInst);

  // Iconic Lotte Hotel Bell Captain / Doorman standing warmly by the Porte-Cochère!
  const doormanG = new THREE.Group();
  doormanG.position.set(-4.8, WORLD.sidewalkY, 43.2);
  doormanG.rotation.y = Math.PI; // Facing Euljiro
  const uniformMat = new THREE.MeshStandardMaterial({ color: 0x2a1419, roughness: 0.65 }); // Burgundy luxury bellman coat
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xd4a44e, roughness: 0.3, metalness: 0.8 });
  const dmBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.86, 0.26), uniformMat);
  dmBody.position.y = 1.12;
  const dmLegs = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.74, 0.22), new THREE.MeshStandardMaterial({ color: 0x16161c, roughness: 0.8 }));
  dmLegs.position.y = 0.37;
  const dmHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), skinMat);
  dmHead.position.y = 1.69;
  const dmCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.11, 12), uniformMat);
  dmCap.position.y = 1.82;
  const dmTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.152, 0.025, 12), goldTrimMat);
  dmTrim.position.y = 1.78;
  doormanG.add(dmBody, dmLegs, dmHead, dmCap, dmTrim);
  group.add(doormanG);

  const PANTS_PALETTE = [0x181c24, 0x252a34, 0x2d3748, 0x3b3632, 0x1c2738, 0x4a453e];
  const { season } = initialSnap;
  const tmpColor = new THREE.Color();

  // Pedestrian agent pool with 3 natural urban behaviors:
  // "sidewalk" (strolling along Euljiro N/S), "crosser" (waits at crosswalk -> crosses on GREEN), "plaza" (explores Lotte Hotel plaza & waterfall)
  const peds = [];
  for (let i = 0; i < MAX_PEDS; i++) {
    const coatHex = season.coatPalette[i % season.coatPalette.length];
    const pantsHex = PANTS_PALETTE[i % PANTS_PALETTE.length];
    tmpColor.setHex(coatHex);
    torsoInst.setColorAt(i, tmpColor);
    armPairInst.setColorAt(i * 2, tmpColor);
    armPairInst.setColorAt(i * 2 + 1, tmpColor);
    tmpColor.setHex(pantsHex);
    legLInst.setColorAt(i, tmpColor);
    legRInst.setColorAt(i, tmpColor);

    const roleRoll = i % 10;
    const role = roleRoll < 4 ? "crosser" : roleRoll < 8 ? "sidewalk" : "plaza";
    const cw = CROSSWALKS[i % CROSSWALKS.length];
    const sideSign = i % 2 === 0 ? 1 : -1;

    let x, z, dirX = 0, dirZ = 0;
    if (role === "crosser") {
      x = cw.xCenter + ((i % 7) - 3) * 0.92;
      z = sideSign * (13.4 + (i % 3) * 0.95);
      dirZ = -sideSign;
    } else if (role === "sidewalk") {
      x = -68 + ((i * 17) % 136);
      z = sideSign * (15.0 + ((i * 7) % 36) / 10);
      dirX = i % 3 === 0 ? -1 : 1;
    } else {
      // Hotel plaza & waterfall strollers
      x = -34 + ((i * 13) % 58);
      z = 20.8 + ((i * 11) % 18);
      dirX = i % 2 === 0 ? 1 : -1;
    }

    peds.push({
      slot: i,
      role,
      cw,
      x,
      z,
      dirX,
      dirZ,
      yaw: Math.atan2(dirX, dirZ),
      baseSpeed: 1.15 + ((i * 13) % 45) / 100,
      curSpeed: 0,
      heightScale: 0.91 + ((i * 7) % 17) / 100,
      phase: i * 1.37,
      waiting: false,
      crossing: false,
      active: true
    });
  }
  torsoInst.instanceColor.needsUpdate = true;
  armPairInst.instanceColor.needsUpdate = true;
  legLInst.instanceColor.needsUpdate = true;
  legRInst.instanceColor.needsUpdate = true;

  const dummy = new THREE.Object3D();
  const hideMat = new THREE.Matrix4().makeScale(0, 0, 0);

  function updateCrowd(dt, elapsedSec, snap, sigState, playerPos) {
    const { rhythm } = snap;
    const activeTarget = Math.max(5, Math.round(MAX_PEDS * rhythm.crowdDensity));
    const speedMul = rhythm.crowdSpeed;
    const pedCanStart = sigState.ped === "green";
    const pedHurry = sigState.ped === "blink";

    // Subtle Doorman head glance toward player when standing near hotel entrance
    const dmDx = playerPos.x - doormanG.position.x;
    const dmDz = playerPos.z - doormanG.position.z;
    if (dmDx * dmDx + dmDz * dmDz < 64) {
      const targetYaw = Math.atan2(dmDx, dmDz);
      dmHead.rotation.y = THREE.MathUtils.lerp(dmHead.rotation.y, targetYaw - Math.PI, Math.min(1, dt * 4));
    }

    for (let i = 0; i < MAX_PEDS; i++) {
      const p = peds[i];
      p.active = i < activeTarget;
      if (!p.active) {
        headInst.setMatrixAt(i, hideMat);
        hairInst.setMatrixAt(i, hideMat);
        torsoInst.setMatrixAt(i, hideMat);
        legLInst.setMatrixAt(i, hideMat);
        legRInst.setMatrixAt(i, hideMat);
        armPairInst.setMatrixAt(i * 2, hideMat);
        armPairInst.setMatrixAt(i * 2 + 1, hideMat);
        continue;
      }

      let vx = 0;
      let vz = 0;
      p.waiting = false;

      if (p.role === "crosser") {
        const onRoad = Math.abs(p.z) < 12.1;
        const nearCurb = !onRoad && Math.abs(p.z) < 14.8 && Math.sign(p.z) === -Math.sign(p.dirZ);

        if (nearCurb && !pedCanStart) {
          // Wait politely at crosswalk curb for GREEN signal!
          p.waiting = true;
          p.crossing = false;
        } else {
          if (nearCurb && pedCanStart) p.crossing = true;
          const spd = p.baseSpeed * speedMul * (onRoad && pedHurry ? 1.48 : 1.0);
          vz = p.dirZ * spd;
          // Once cleanly across on opposite sidewalk, stroll slightly then turn back to wait next cycle
          if (p.dirZ < 0 && p.z < -15.6) {
            p.dirZ = 1;
            p.crossing = false;
          } else if (p.dirZ > 0 && p.z > 15.6) {
            p.dirZ = -1;
            p.crossing = false;
          }
        }
      } else if (p.role === "sidewalk") {
        const spd = p.baseSpeed * speedMul;
        vx = p.dirX * spd;
        if (p.x > 70) p.dirX = -1;
        if (p.x < -70) p.dirX = 1;
      } else {
        // Hotel plaza & waterfall strollers (avoid waterfall basin box)
        const spd = p.baseSpeed * 0.85 * speedMul;
        vx = p.dirX * spd;
        if (p.x > 20) p.dirX = -1;
        if (p.x < -34) p.dirX = 1;
        if (p.z > 24.0 && p.x > -35 && p.x < -13.5) {
          vz = -0.6;
        }
      }

      // Smooth Player Proximity Sidestep Avoidance + Glance!
      const dxP = p.x - playerPos.x;
      const dzP = p.z - playerPos.z;
      const distSq = dxP * dxP + dzP * dzP;
      let headLookOffset = 0;
      if (distSq < 7.8 && distSq > 0.04) {
        const dist = Math.sqrt(distSq);
        if (!p.waiting && dist < 2.2) {
          const push = (2.2 - dist) * 1.15;
          vx += (dxP / dist) * push;
          vz += (dzP / dist) * push;
        }
        // Subtle natural glance toward player as they walk by
        const toPlayerYaw = Math.atan2(-dxP, -dzP);
        let diff = toPlayerYaw - p.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        headLookOffset = THREE.MathUtils.clamp(diff, -0.55, 0.55);
      }

      p.x += vx * dt;
      p.z += vz * dt;
      // Keep sidewalk walkers safely out of traffic
      if (p.role === "sidewalk") {
        if (p.z > 0) p.z = THREE.MathUtils.clamp(p.z, 13.3, 18.8);
        else p.z = THREE.MathUtils.clamp(p.z, -18.8, -13.3);
      } else if (p.role === "plaza") {
        p.z = THREE.MathUtils.clamp(p.z, 19.6, 33.5);
      }

      const moveSpeed = Math.hypot(vx, vz);
      p.curSpeed += (moveSpeed - p.curSpeed) * Math.min(1, dt * 8);
      if (moveSpeed > 0.15) {
        const desiredYaw = Math.atan2(vx, vz);
        let dyaw = desiredYaw - p.yaw;
        while (dyaw > Math.PI) dyaw -= Math.PI * 2;
        while (dyaw < -Math.PI) dyaw += Math.PI * 2;
        p.yaw += dyaw * Math.min(1, dt * 7);
      } else if (p.waiting) {
        const faceRoadYaw = p.z > 0 ? Math.PI : 0;
        let dyaw = faceRoadYaw - p.yaw;
        while (dyaw > Math.PI) dyaw -= Math.PI * 2;
        while (dyaw < -Math.PI) dyaw += Math.PI * 2;
        p.yaw += dyaw * Math.min(1, dt * 5);
      }

      // Compute bipedal walk cycle pose
      p.phase += p.curSpeed * dt * 4.4;
      const stride = Math.min(1, p.curSpeed / 1.15);
      const swing = Math.sin(p.phase) * 0.52 * stride;
      const bob = Math.abs(Math.sin(p.phase)) * 0.045 * stride;
      const s = p.heightScale;
      const groundY = Math.abs(p.z) < WORLD.roadHalfW ? 0.0 : WORLD.sidewalkY;
      const sinY = Math.sin(p.yaw);
      const cosY = Math.cos(p.yaw);

      // Torso / Coat
      dummy.position.set(p.x, groundY + (1.06 + bob) * s, p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      torsoInst.setMatrixAt(i, dummy.matrix);

      // Head + Hair (with subtle glance toward player!)
      dummy.position.set(p.x, groundY + (1.56 + bob) * s, p.z);
      dummy.rotation.set(p.waiting ? 0.22 : 0, p.yaw + headLookOffset, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      headInst.setMatrixAt(i, dummy.matrix);
      dummy.position.y += 0.02 * s;
      dummy.updateMatrix();
      hairInst.setMatrixAt(i, dummy.matrix);

      // Left & Right Legs striding cleanly from hip joint (zero torso-leg gap!)
      const hipOff = 0.11 * s;
      const legY = groundY + (0.76 + bob * 0.5) * s;
      dummy.position.set(p.x + cosY * hipOff, legY, p.z - sinY * hipOff);
      dummy.rotation.set(swing, p.yaw, 0, "YXZ");
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      legLInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x - cosY * hipOff, legY, p.z + sinY * hipOff);
      dummy.rotation.set(-swing, p.yaw, 0, "YXZ");
      dummy.updateMatrix();
      legRInst.setMatrixAt(i, dummy.matrix);

      // Left & Right Arms swinging naturally from shoulder joint
      const shOff = 0.26 * s;
      const armY = groundY + (1.33 + bob) * s;
      dummy.position.set(p.x + cosY * shOff, armY, p.z - sinY * shOff);
      dummy.rotation.set(-swing * 0.75, p.yaw, 0, "YXZ");
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      armPairInst.setMatrixAt(i * 2, dummy.matrix);

      dummy.position.set(p.x - cosY * shOff, armY, p.z + sinY * shOff);
      dummy.rotation.set(p.waiting ? -0.65 : swing * 0.75, p.yaw, 0, "YXZ"); // Waiting ped glances at phone!
      dummy.updateMatrix();
      armPairInst.setMatrixAt(i * 2 + 1, dummy.matrix);
    }

    headInst.instanceMatrix.needsUpdate = true;
    hairInst.instanceMatrix.needsUpdate = true;
    torsoInst.instanceMatrix.needsUpdate = true;
    legLInst.instanceMatrix.needsUpdate = true;
    legRInst.instanceMatrix.needsUpdate = true;
    armPairInst.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    updateCrowd,
    getActiveCrowdCount: () => peds.filter((p) => p.active).length
  };
}
