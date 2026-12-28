// OPERATION NORN — Stage 4 / Sculpted InstancedMesh Vehicles (Aerodynamic Sedans, Taxis & Seoul City Buses)
// Zero boxy cars! Extruded aerodynamic profiles + metallic paint + glass cabins + dynamic HDR headlights & brake lights
// + distance culling so up to 64 vehicles render in only 8 draw calls total!
import * as THREE from "three";

const VEHICLE_PALETTE = [
  0x1d4ed8, // 0: Seoul Blue Trunk Bus (간선버스)
  0x15803d, // 1: Seoul Green Branch Bus (지선버스)
  0xf97316, // 2: Seoul Haechi Orange Taxi
  0xcbd5e1, // 3: Seoul Silver Taxi
  0x141820, // 4: Executive Black Sedan (Lotte / Euljiro VIP)
  0xf1f5f9, // 5: Pearl White Sedan
  0x334155, // 6: Gunmetal Gray Sedan
  0x1e3a5f, // 7: Deep Midnight Navy Sedan
  0x64748b, // 8: Titanium Silver Sedan
  0x5c1d24, // 9: Burgundy Executive Sedan
];

function createSedanBodyGeo() {
  // Aerodynamic side profile in XY (+X = forward, +Y = up), extruded along Z (width), then rotated so +Z = forward!
  const s = new THREE.Shape();
  s.moveTo(-2.22, 0.34);
  s.lineTo(-2.26, 0.88);
  s.lineTo(-1.72, 1.02); // trunk
  s.lineTo(-1.02, 1.44); // rear pillar
  s.lineTo(0.45, 1.46);  // roof
  s.lineTo(1.22, 0.98);  // windshield
  s.lineTo(2.15, 0.82);  // hood
  s.lineTo(2.28, 0.56);  // nose
  s.lineTo(2.22, 0.34);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.76,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.88);
  geo.rotateY(-Math.PI / 2); // now +Z = forward, X = width!
  geo.computeVertexNormals();
  return geo;
}

function createBusBodyGeo() {
  const s = new THREE.Shape();
  s.moveTo(-5.15, 0.42);
  s.lineTo(-5.20, 2.86);
  s.lineTo(-4.85, 3.06);
  s.lineTo(4.70, 3.06);
  s.lineTo(5.15, 2.72); // sloped front bus windshield
  s.lineTo(5.24, 0.85);
  s.lineTo(5.12, 0.42);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 2.32,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -1.16);
  geo.rotateY(-Math.PI / 2); // +Z = forward
  geo.computeVertexNormals();
  return geo;
}

export function createTrafficRenderer(scene, { maxVehicles = 64, isMobile = false } = {}) {
  const cullDistSq = (isMobile ? 195 : 270) ** 2;

  const paintMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.24,
    metalness: 0.58,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x162230,
    roughness: 0.08,
    metalness: 0.35,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x17191e, roughness: 0.85 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff4d8 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2218 });
  const taxiCapMat = new THREE.MeshBasicMaterial({ color: 0xffd54f });

  const sedanMesh = new THREE.InstancedMesh(createSedanBodyGeo(), paintMat, maxVehicles);
  const sedanGlass = new THREE.InstancedMesh(new THREE.BoxGeometry(1.66, 0.46, 2.05), glassMat, maxVehicles);
  const busMesh = new THREE.InstancedMesh(createBusBodyGeo(), paintMat, maxVehicles);
  const busGlass = new THREE.InstancedMesh(new THREE.BoxGeometry(2.42, 1.12, 8.9), glassMat, maxVehicles);

  const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.24, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelsMesh = new THREE.InstancedMesh(wheelGeo, wheelMat, maxVehicles * 4);

  const lightGeo = new THREE.BoxGeometry(0.32, 0.14, 0.08);
  const headsMesh = new THREE.InstancedMesh(lightGeo, headMat, maxVehicles * 2);
  const tailsMesh = new THREE.InstancedMesh(lightGeo, tailMat, maxVehicles * 2);
  const taxiCapsMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.16, 0.24), taxiCapMat, maxVehicles);

  [sedanMesh, sedanGlass, busMesh, busGlass, wheelsMesh, headsMesh, tailsMesh, taxiCapsMesh].forEach((m) => {
    m.frustumCulled = false;
    m.count = 0;
    scene.add(m);
  });
  sedanMesh.castShadow = !isMobile;
  busMesh.castShadow = !isMobile;

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const cBrake = new THREE.Color();
  const cHead = new THREE.Color();
  const mP = new THREE.Matrix4();
  const mL = new THREE.Matrix4();

  function updateFromBuffer(vBuf, vCount, camPos, snap) {
    let nSedan = 0, nBus = 0, nWheel = 0, nHead = 0, nTail = 0, nTaxi = 0;
    const night = snap.rhythm.darkness;
    const headIntensity = 0.7 + night * 1.9;
    cHead.setRGB(1.0 * headIntensity, 0.94 * headIntensity, 0.80 * headIntensity);

    for (let i = 0; i < vCount; i++) {
      const o = i * 8;
      const x = vBuf[o], y = vBuf[o + 1], z = vBuf[o + 2];
      if (camPos) {
        const d2 = (x - camPos.x) ** 2 + (z - camPos.z) ** 2;
        if (d2 > cullDistSq) continue;
      }
      const yaw = vBuf[o + 3];
      const braking = vBuf[o + 5];
      const kind = vBuf[o + 6];
      const colorIdx = Math.min(VEHICLE_PALETTE.length - 1, Math.max(0, vBuf[o + 7] | 0));
      cTmp.setHex(VEHICLE_PALETTE[colorIdx]);

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mP.copy(dummy.matrix);

      const brakeMul = braking > 0.5 ? (2.4 + night * 1.1) : (0.45 + night * 0.95);
      cBrake.setRGB(1.1 * brakeMul, 0.08 * brakeMul, 0.06 * brakeMul);

      if (kind === 2) {
        // Seoul City Bus
        busMesh.setMatrixAt(nBus, mP);
        busMesh.setColorAt(nBus, cTmp);
        busGlass.setMatrixAt(nBus, mP.clone().multiply(mL.makeTranslation(0, 2.02, 0.15)));
        nBus++;

        for (const [wx, wz] of [[-1.16, 3.2], [1.16, 3.2], [-1.16, -3.1], [1.16, -3.1]]) {
          wheelsMesh.setMatrixAt(nWheel++, mP.clone().multiply(mL.makeTranslation(wx, 0.42, wz)));
        }
        for (const lx of [-0.82, 0.82]) {
          headsMesh.setMatrixAt(nHead, mP.clone().multiply(mL.makeTranslation(lx, 0.88, 5.26)));
          headsMesh.setColorAt(nHead++, cHead);
          tailsMesh.setMatrixAt(nTail, mP.clone().multiply(mL.makeTranslation(lx, 0.98, -5.24)));
          tailsMesh.setColorAt(nTail++, cBrake);
        }
      } else {
        // Sedan or Seoul Taxi
        sedanMesh.setMatrixAt(nSedan, mP);
        sedanMesh.setColorAt(nSedan, cTmp);
        sedanGlass.setMatrixAt(nSedan, mP.clone().multiply(mL.makeTranslation(0, 1.18, -0.22)));
        nSedan++;

        if (kind === 1) {
          taxiCapsMesh.setMatrixAt(nTaxi++, mP.clone().multiply(mL.makeTranslation(0, 1.56, -0.15)));
        }

        for (const [wx, wz] of [[-0.88, 1.38], [0.88, 1.38], [-0.88, -1.36], [0.88, -1.36]]) {
          wheelsMesh.setMatrixAt(nWheel++, mP.clone().multiply(mL.makeTranslation(wx, 0.35, wz)));
        }
        for (const lx of [-0.62, 0.62]) {
          headsMesh.setMatrixAt(nHead, mP.clone().multiply(mL.makeTranslation(lx, 0.66, 2.28)));
          headsMesh.setColorAt(nHead++, cHead);
          tailsMesh.setMatrixAt(nTail, mP.clone().multiply(mL.makeTranslation(lx, 0.72, -2.26)));
          tailsMesh.setColorAt(nTail++, cBrake);
        }
      }
    }

    sedanMesh.count = nSedan; sedanGlass.count = nSedan;
    busMesh.count = nBus; busGlass.count = nBus;
    wheelsMesh.count = nWheel;
    headsMesh.count = nHead; tailsMesh.count = nTail;
    taxiCapsMesh.count = nTaxi;

    [sedanMesh, sedanGlass, busMesh, busGlass, wheelsMesh, headsMesh, tailsMesh, taxiCapsMesh].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
    return { sedans: nSedan, buses: nBus, total: nSedan + nBus };
  }

  return { updateFromBuffer };
}
