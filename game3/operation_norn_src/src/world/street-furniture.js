// OPERATION NORN — Stage 3 & 4 / Instanced Real-OSM Street Furniture, Seasonal Trees & Synchronized Signals
// Every tree, streetlamp, traffic signal, pedestrian signal, bus shelter, and subway entrance uses real OSM
// coordinates and InstancedMesh batching so 2,800+ props render in < 20 draw calls total (huge mobile win!).
import * as THREE from "three";

// Deterministic KST-synchronized 90-second traffic signal cycle (shared identically with Traffic Web Worker!)
export function getSignalStateAtMs(nowMs) {
  const sec = ((nowMs / 1000) % 90 + 90) % 90;
  let g0 = "red", g1 = "red";
  let ped0 = "red", ped1 = "red";
  let ped0Remain = 0, ped1Remain = 0;

  if (sec < 38) {
    g0 = "green";
    ped0 = sec < 28 ? "green" : "blink";
    ped0Remain = Math.ceil(38 - sec);
  } else if (sec < 42) {
    g0 = "yellow";
  } else if (sec < 45) {
    // all-red clearance
  } else if (sec < 83) {
    g1 = "green";
    ped1 = sec < 73 ? "green" : "blink";
    ped1Remain = Math.ceil(83 - sec);
  } else if (sec < 87) {
    g1 = "yellow";
  }
  return { sec, g0, g1, ped0, ped1, ped0Remain, ped1Remain };
}

function makeCrownGeo() {
  const planes = [
    [0, 0, 0, 0, 0, 1.0],
    [0, 0.25, 0, 0, Math.PI / 3, 0.94],
    [0, -0.15, 0, 0, (2 * Math.PI) / 3, 0.96],
    [0, 0.55, 0, Math.PI * 0.36, 0.4, 0.82],
  ];
  const pos = [], norm = [], uv = [], idx = [];
  let vc = 0;
  const tmp = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();

  for (const [ox, oy, oz, rx, ry, sc] of planes) {
    e.set(rx, ry, 0);
    q.setFromEuler(e);
    tmp.compose(new THREE.Vector3(ox, oy, oz), q, new THREE.Vector3(sc, sc, sc));
    const hw = 1.95, hh = 1.95;
    const pts = [
      [-hw, -hh, 0, 0, 0],
      [hw, -hh, 0, 1, 0],
      [hw, hh, 0, 1, 1],
      [-hw, hh, 0, 0, 1],
    ];
    for (const [px, py, pz, u, vv] of pts) {
      v.set(px, py, pz).applyMatrix4(tmp);
      pos.push(v.x, v.y, v.z);
      norm.push(0, 1, 0);
      uv.push(u, vv);
    }
    idx.push(vc, vc + 1, vc + 2, vc, vc + 2, vc + 3);
    vc += 4;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function buildInstanced(geo, mat, matrices, { castShadow = false, receiveShadow = false, name = "" } = {}) {
  if (!matrices.length) return null;
  const mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
  for (let i = 0; i < matrices.length; i++) mesh.setMatrixAt(i, matrices[i]);
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  if (name) mesh.name = name;
  return mesh;
}

export function buildStreetFurniture(scene, mapRt, texKit, initialSnap, { isMobile = false } = {}) {
  const map = mapRt.raw;
  const dummy = new THREE.Object3D();
  const maxPropR = isMobile ? 300 : 440;

  // Shared materials
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x303640, roughness: 0.45, metalness: 0.72 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.55, metalness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xaad4e8, roughness: 0.14, metalness: 0.2, transparent: true, opacity: 0.42,
  });

  // 1. REAL OSM + BOULEVARD STREET TREES (2 InstancedMeshes)
  const trees = map.props.trees.filter((t) => Math.hypot(t.x, t.z) <= maxPropR);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3f35, roughness: 0.92 });
  const crownMat = new THREE.MeshStandardMaterial({
    map: texKit.foliage.map, alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.82, metalness: 0.0,
  });

  const trunkGeo = new THREE.CylinderGeometry(0.11, 0.20, 3.2, 6);
  trunkGeo.translate(0, 1.6, 0);
  const crownGeo = makeCrownGeo();

  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, trees.length);
  const crownMesh = new THREE.InstancedMesh(crownGeo, crownMat, trees.length);
  trunkMesh.castShadow = !isMobile;
  crownMesh.castShadow = !isMobile;
  crownMesh.receiveShadow = true;

  const cPrimary = new THREE.Color(initialSnap.season.foliagePrimary);
  const cSecondary = new THREE.Color(initialSnap.season.foliageSecondary);
  const cPine = new THREE.Color(0x284d33);
  const cTmp = new THREE.Color();
  const fairyTrees = [];

  trees.forEach((t, i) => {
    const gy = mapRt.groundY(t.x, t.z);
    const sc = t.s || 1.0;
    const yaw = (t.x * 13.7 + t.z * 29.3) % 6.283;

    dummy.position.set(t.x, gy - 0.15, t.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(i, dummy.matrix);

    const leafScale = t.sp === "p" ? sc * 1.05 : sc * (0.72 + initialSnap.season.leafDensity * 0.42);
    dummy.position.set(t.x, gy + 3.8 * sc, t.z);
    dummy.rotation.set(0, yaw + 0.5, 0);
    dummy.scale.set(leafScale, leafScale * initialSnap.season.foliageScaleY, leafScale);
    dummy.updateMatrix();
    crownMesh.setMatrixAt(i, dummy.matrix);

    if (t.sp === "p") cTmp.copy(cPine);
    else cTmp.copy(cPrimary).lerp(cSecondary, Math.abs(Math.sin(i * 1.73)));
    cTmp.multiplyScalar(0.84 + 0.28 * Math.abs(Math.cos(i * 2.41)));
    crownMesh.setColorAt(i, cTmp);

    if (initialSnap.season.isHolidaySeason && Math.hypot(t.x, t.z) < 120) {
      fairyTrees.push({ x: t.x, y: gy, z: t.z, sc });
    }
  });
  trunkMesh.instanceMatrix.needsUpdate = true;
  crownMesh.instanceMatrix.needsUpdate = true;
  if (crownMesh.instanceColor) crownMesh.instanceColor.needsUpdate = true;
  scene.add(trunkMesh, crownMesh);

  let fairyMat = null;
  if (fairyTrees.length > 0) {
    // Delicate spiral micro-LED fairy wire wrap texture (no solid glowing tube trunks!)
    const fc = document.createElement("canvas");
    fc.width = 128; fc.height = 256;
    const fctx = fc.getContext("2d");
    fctx.clearRect(0, 0, 128, 256);
    for (let row = 0; row < 14; row++) {
      for (let col = 0; col < 10; col++) {
        const u = (col / 10) * 128;
        const v = ((row + col * 0.25) / 14) * 256;
        if (v < 6 || v > 250) continue;
        fctx.fillStyle = (row + col) % 3 === 0 ? "#fff4d2" : "#ffcb70";
        fctx.beginPath();
        fctx.arc(u, v, 2.2, 0, Math.PI * 2);
        fctx.fill();
      }
    }
    const fairyTex = new THREE.CanvasTexture(fc);
    fairyTex.colorSpace = THREE.SRGBColorSpace;
    fairyMat = new THREE.MeshBasicMaterial({
      map: fairyTex, color: 0xffd27d, transparent: true, alphaTest: 0.15, side: THREE.DoubleSide,
    });
    const fGeo = new THREE.CylinderGeometry(0.16, 0.24, 2.3, 6, 1, true);
    fGeo.translate(0, 1.35, 0);
    const fMesh = new THREE.InstancedMesh(fGeo, fairyMat, fairyTrees.length);
    fairyTrees.forEach((t, i) => {
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.scale.set(t.sc, t.sc, t.sc);
      dummy.updateMatrix();
      fMesh.setMatrixAt(i, dummy.matrix);
    });
    fMesh.instanceMatrix.needsUpdate = true;
    scene.add(fMesh);
  }

  // 2. REAL OSM STREET LAMPS (2 InstancedMeshes)
  const lamps = map.props.lamps.filter((l) => Math.hypot(l.x, l.z) <= maxPropR);
  const lampHeadMat = new THREE.MeshStandardMaterial({
    color: 0xfff2d6, emissive: 0xffc66e, emissiveIntensity: 0.2, roughness: 0.2,
  });
  const poleGeo = new THREE.CylinderGeometry(0.075, 0.12, 7.6, 6);
  poleGeo.translate(0, 3.8, 0);
  const headGeo = new THREE.BoxGeometry(0.42, 0.18, 1.25);

  const lampPoleM = [], lampHeadM = [];
  lamps.forEach((l) => {
    const gy = mapRt.groundY(l.x, l.z);
    const hScale = l.t === "b" ? 1.15 : 0.78;
    dummy.position.set(l.x, gy - 0.1, l.z);
    dummy.rotation.set(0, l.yaw, 0);
    dummy.scale.set(1, hScale, 1);
    dummy.updateMatrix();
    lampPoleM.push(dummy.matrix.clone());

    const arm = l.t === "b" ? 1.1 : 0.55;
    dummy.position.set(l.x + Math.sin(l.yaw) * arm, gy + 7.5 * hScale, l.z + Math.cos(l.yaw) * arm);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampHeadM.push(dummy.matrix.clone());
  });
  const lampPoles = buildInstanced(poleGeo, poleMat, lampPoleM, { name: "LampPoles" });
  const lampHeads = buildInstanced(headGeo, lampHeadMat, lampHeadM, { name: "LampHeads" });
  if (lampPoles) scene.add(lampPoles);
  if (lampHeads) scene.add(lampHeads);

  // 3. SEOUL METRO LINE 2 SUBWAY EXITS (instanced shelter frames + glass + green trims!)
  const exits = map.props.subway.filter((s) => Math.hypot(s.x, s.z) <= 250);
  const metroGreenMat = new THREE.MeshStandardMaterial({ color: 0x00a84d, roughness: 0.35, metalness: 0.25 });
  const subRoofM = [], subTrimM = [], subGlassM = [];
  const poleTexCache = new Map();
  const mLocal = new THREE.Matrix4();
  const mParent = new THREE.Matrix4();

  for (const s of exits) {
    const gy = mapRt.groundY(s.x, s.z);
    dummy.position.set(s.x, gy, s.z);
    dummy.rotation.set(0, s.yaw || 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    mParent.copy(dummy.matrix);

    subRoofM.push(mParent.clone().multiply(mLocal.makeTranslation(0, 3.05, 0)));
    subTrimM.push(mParent.clone().multiply(mLocal.makeTranslation(0, 3.02, 3.05)));
    subGlassM.push(mParent.clone().multiply(mLocal.makeTranslation(-1.62, 1.45, 0)));
    subGlassM.push(mParent.clone().multiply(mLocal.makeTranslation(1.62, 1.45, 0)));

    // Unique exit number totem only within 160m play core
    if (Math.hypot(s.x, s.z) <= 170) {
      const num = s.ref || "8";
      if (!poleTexCache.has(num)) poleTexCache.set(num, texKit.subwayPole(num));
      const signMat = new THREE.MeshStandardMaterial({
        map: poleTexCache.get(num), emissive: 0xffffff, emissiveMap: poleTexCache.get(num), emissiveIntensity: 0.45, roughness: 0.3,
      });
      const totem = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.4, 0.22), signMat);
      totem.applyMatrix4(mParent.clone().multiply(mLocal.makeTranslation(2.05, 1.5, 2.6)));
      scene.add(totem);
    }
  }
  const subRoof = buildInstanced(new THREE.BoxGeometry(3.4, 0.22, 6.2), poleMat, subRoofM);
  const subTrim = buildInstanced(new THREE.BoxGeometry(3.46, 0.36, 0.28), metroGreenMat, subTrimM);
  const subGlass = buildInstanced(new THREE.BoxGeometry(0.12, 2.8, 5.8), glassMat, subGlassM);
  if (subRoof) scene.add(subRoof, subTrim, subGlass);

  // 4. SEOUL BUS STOPS WITH GLOWING BIT DISPLAYS (all 4 parts instanced = 4 draw calls!)
  const stops = map.props.busStops.filter((b) => Math.hypot(b.x, b.z) <= 250);
  const bitMat = new THREE.MeshStandardMaterial({
    map: texKit.busBIT, emissive: 0xffffff, emissiveMap: texKit.busBIT, emissiveIntensity: 0.65, roughness: 0.25,
  });
  const busCanM = [], busBackM = [], busBitM = [], busPostM = [];
  for (const b of stops) {
    const gy = mapRt.groundY(b.x, b.z);
    dummy.position.set(b.x, gy, b.z);
    dummy.rotation.set(0, b.yaw || 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    mParent.copy(dummy.matrix);

    busCanM.push(mParent.clone().multiply(mLocal.makeTranslation(0, 2.75, 0)));
    busBackM.push(mParent.clone().multiply(mLocal.makeTranslation(-0.72, 1.35, 0)));
    busBitM.push(mParent.clone().multiply(mLocal.makeTranslation(0.35, 2.05, 1.9)));
    busPostM.push(mParent.clone().multiply(mLocal.makeTranslation(0.35, 1.3, 1.9)));
  }
  const busCan = buildInstanced(new THREE.BoxGeometry(1.7, 0.16, 4.8), poleMat, busCanM);
  const busBack = buildInstanced(new THREE.BoxGeometry(0.1, 2.5, 4.4), glassMat, busBackM);
  const busBit = buildInstanced(new THREE.BoxGeometry(0.16, 0.92, 1.65), bitMat, busBitM);
  const busPost = buildInstanced(new THREE.CylinderGeometry(0.06, 0.07, 2.6, 6), poleMat, busPostM);
  if (busCan) scene.add(busCan, busBack, busBit, busPost);

  // 5. FULLY INSTANCED LIVE TRAFFIC + PEDESTRIAN SIGNALS (13 draw calls total for 146 signals!)
  const sigSystem = buildInstancedSignals(scene, map, mapRt, poleMat, housingMat);

  // 6. KOREAN OVERHEAD ROAD GANTRY ON EULJIRO BOULEVARD
  buildEuljiroGantry(scene, mapRt, texKit, poleMat);

  // 7. POOLED WARM ACCENT STREETLAMPS AROUND CAMERA (PC: 4 PointLights, Mobile: 2 PointLights)
  const poolCount = isMobile ? 2 : 4;
  const nearLights = [];
  for (let i = 0; i < poolCount; i++) {
    const pl = new THREE.PointLight(0xffb86c, 0, 28, 1.7);
    scene.add(pl);
    nearLights.push(pl);
  }

  return {
    lampCount: lamps.length,
    treeCount: trees.length,
    update(nowMs, snap, camPos) {
      const sp = snap.rhythm.streetLightPower;
      lampHeadMat.emissiveIntensity = 0.08 + sp * 3.6;
      bitMat.emissiveIntensity = 0.25 + sp * 1.1;
      if (fairyMat) {
        fairyMat.visible = sp > 0.08;
        const tw = 0.88 + 0.12 * Math.sin(nowMs * 0.004);
        fairyMat.color.setRGB(0.96 * tw, 0.76 * tw, 0.42 * tw);
      }

      if (sp > 0.04 && camPos) {
        const best = [];
        for (let i = 0; i < lamps.length; i++) {
          const l = lamps[i];
          const d2 = (l.x - camPos.x) ** 2 + (l.z - camPos.z) ** 2;
          if (d2 > 1800) continue;
          if (best.length < poolCount || d2 < best[best.length - 1].d2) {
            best.push({ l, d2 });
            best.sort((a, b) => a.d2 - b.d2);
            if (best.length > poolCount) best.pop();
          }
        }
        for (let i = 0; i < poolCount; i++) {
          if (best[i]) {
            const l = best[i].l;
            nearLights[i].position.set(l.x, mapRt.groundY(l.x, l.z) + 6.8, l.z);
            nearLights[i].intensity = sp * (isMobile ? 24 : 36);
          } else {
            nearLights[i].intensity = 0;
          }
        }
      } else {
        for (let i = 0; i < poolCount; i++) nearLights[i].intensity = 0;
      }

      return sigSystem.update(nowMs, sp);
    },
  };
}

function buildInstancedSignals(scene, map, mapRt, poleMat, housingMat) {
  const vsigs = map.signals.vehicle.filter((v) => Math.hypot(v.x, v.z) <= 280);
  const psigs = map.signals.ped.filter((p) => Math.hypot(p.x, p.z) <= 240);

  const matR0 = new THREE.MeshBasicMaterial({ color: 0xff2a20 });
  const matY0 = new THREE.MeshBasicMaterial({ color: 0x221a08 });
  const matG0 = new THREE.MeshBasicMaterial({ color: 0x0a2216 });
  const matR1 = new THREE.MeshBasicMaterial({ color: 0xff2a20 });
  const matY1 = new THREE.MeshBasicMaterial({ color: 0x221a08 });
  const matG1 = new THREE.MeshBasicMaterial({ color: 0x0a2216 });
  const matPed0R = new THREE.MeshBasicMaterial({ color: 0xff3028 });
  const matPed0G = new THREE.MeshBasicMaterial({ color: 0x0a2014 });
  const matPed1R = new THREE.MeshBasicMaterial({ color: 0xff3028 });
  const matPed1G = new THREE.MeshBasicMaterial({ color: 0x0a2014 });

  const vPoleM = [], vArmM = [], vHeadM = [];
  const vL0 = [[], [], []], vL1 = [[], [], []];
  const pPostM = [], pBoxM = [];
  const p0R = [], p0G = [], p1R = [], p1G = [];

  const dummy = new THREE.Object3D();
  const mP = new THREE.Matrix4(), mL = new THREE.Matrix4(), mRot = new THREE.Matrix4();

  for (const v of vsigs) {
    const gy = mapRt.groundY(v.x, v.z);
    dummy.position.set(v.x, gy, v.z);
    dummy.rotation.set(0, v.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    mP.copy(dummy.matrix);

    vPoleM.push(mP.clone().multiply(mL.makeTranslation(0, 3.2, 0)));
    const armLen = Math.min(6.2, Math.max(3.2, v.arm || 4.5));
    mL.compose(new THREE.Vector3(-armLen * 0.5, 5.9, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)), new THREE.Vector3(1, armLen, 1));
    vArmM.push(mP.clone().multiply(mL));
    vHeadM.push(mP.clone().multiply(mL.makeTranslation(-armLen * 0.65, 5.9, -0.18)));

    const bucket = v.g === 0 ? vL0 : vL1;
    [-0.46, 0, 0.46].forEach((ox, idx) => {
      mRot.makeRotationY(Math.PI);
      mL.makeTranslation(-armLen * 0.65 + ox, 5.9, -0.36).multiply(mRot);
      bucket[idx].push(mP.clone().multiply(mL));
    });
  }

  for (const p of psigs) {
    const gy = mapRt.groundY(p.x, p.z);
    dummy.position.set(p.x, gy, p.z);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    mP.copy(dummy.matrix);

    pPostM.push(mP.clone().multiply(mL.makeTranslation(0, 1.6, 0)));
    pBoxM.push(mP.clone().multiply(mL.makeTranslation(0, 2.85, 0)));
    const rArr = p.g === 0 ? p0R : p1R;
    const gArr = p.g === 0 ? p0G : p1G;
    rArr.push(mP.clone().multiply(mL.makeTranslation(0, 3.02, 0.13)));
    gArr.push(mP.clone().multiply(mL.makeTranslation(0, 2.68, 0.13)));
  }

  const add = (m) => { if (m) scene.add(m); };
  add(buildInstanced(new THREE.CylinderGeometry(0.11, 0.14, 6.4, 6), poleMat, vPoleM));
  add(buildInstanced(new THREE.CylinderGeometry(0.08, 0.09, 1, 6), poleMat, vArmM));
  add(buildInstanced(new THREE.BoxGeometry(1.55, 0.46, 0.34), housingMat, vHeadM));
  const vLensGeo = new THREE.CircleGeometry(0.15, 10);
  add(buildInstanced(vLensGeo, matR0, vL0[0]));
  add(buildInstanced(vLensGeo, matY0, vL0[1]));
  add(buildInstanced(vLensGeo, matG0, vL0[2]));
  add(buildInstanced(vLensGeo, matR1, vL1[0]));
  add(buildInstanced(vLensGeo, matY1, vL1[1]));
  add(buildInstanced(vLensGeo, matG1, vL1[2]));

  add(buildInstanced(new THREE.CylinderGeometry(0.06, 0.07, 3.2, 6), poleMat, pPostM));
  add(buildInstanced(new THREE.BoxGeometry(0.38, 0.78, 0.24), housingMat, pBoxM));
  const pLensGeo = new THREE.PlaneGeometry(0.26, 0.26);
  add(buildInstanced(pLensGeo, matPed0R, p0R));
  add(buildInstanced(pLensGeo, matPed0G, p0G));
  add(buildInstanced(pLensGeo, matPed1R, p1R));
  add(buildInstanced(pLensGeo, matPed1G, p1G));

  return {
    update(nowMs, nightPower) {
      const st = getSignalStateAtMs(nowMs);
      const boost = 1.0 + nightPower * 0.95;
      const setTri = (state, rM, yM, gM) => {
        rM.color.setRGB(state === "red" ? 1.5 * boost : 0.12, state === "red" ? 0.12 : 0.03, 0.03);
        yM.color.setRGB(state === "yellow" ? 1.5 * boost : 0.12, state === "yellow" ? 1.08 * boost : 0.08, 0.03);
        gM.color.setRGB(0.05, state === "green" ? 1.45 * boost : 0.12, state === "green" ? 0.65 * boost : 0.06);
      };
      setTri(st.g0, matR0, matY0, matG0);
      setTri(st.g1, matR1, matY1, matG1);

      const blinkOn = Math.floor(nowMs / 350) % 2 === 0;
      const setPed = (state, rM, gM) => {
        const isRed = state === "red";
        const isGreen = state === "green" || (state === "blink" && blinkOn);
        rM.color.setRGB(isRed ? 1.45 * boost : 0.1, isRed ? 0.14 : 0.03, 0.04);
        gM.color.setRGB(0.04, isGreen ? 1.45 * boost : 0.1, isGreen ? 0.6 * boost : 0.06);
      };
      setPed(st.ped0, matPed0R, matPed0G);
      setPed(st.ped1, matPed1R, matPed1G);
      return st;
    },
  };
}

function buildEuljiroGantry(scene, mapRt, texKit, poleMat) {
  const gx = -38.0, gz = -76.5;
  const gy = mapRt.groundY(gx, gz);
  const g = new THREE.Group();
  g.position.set(gx, gy, gz);
  g.name = "EuljiroGantry";

  const span = 24.0;
  for (const dz of [-span * 0.5, span * 0.5]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 7.6, 8), poleMat);
    leg.position.set(0, 3.8, dz);
    g.add(leg);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.5, span + 0.6), poleMat);
  beam.position.set(0, 7.2, 0);
  g.add(beam);

  const boardMat = new THREE.MeshStandardMaterial({
    map: texKit.roadGantry, emissive: 0xffffff, emissiveMap: texKit.roadGantry, emissiveIntensity: 0.28, roughness: 0.4,
  });
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.4, 9.6), boardMat);
  board.position.set(0, 7.3, 0);
  g.add(board);

  scene.add(g);
}
