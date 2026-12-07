export function createRobotMesh({ model = "rby1", base = "stock", hand = "gripper", isEnemy = false, charred = false }) {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const isG2 = model === "g2";
  const effectiveBase = isG2 ? "custom3416" : base;
  const scale = isG2 ? 1.1 : 1.0;

  const matBody = new THREE.MeshStandardMaterial({
    color: charred ? 0x1a1a1d : (isG2 ? 0xf1f5f9 : 0xe9edf2),
    roughness: charred ? 0.95 : 0.32, metalness: 0.16
  });
  const matGunmetal = new THREE.MeshStandardMaterial({
    color: charred ? 0x111214 : 0x222730, roughness: 0.42, metalness: 0.68
  });
  const matSilver = new THREE.MeshStandardMaterial({
    color: charred ? 0x27272a : 0xcbd5e1, roughness: 0.24, metalness: 0.85
  });
  const matGlassDark = new THREE.MeshStandardMaterial({ color: 0x11161f, roughness: 0.12, metalness: 0.4 });
  const visorColor = charred ? 0x111111 : (isEnemy ? 0xf43f5e : (isG2 ? 0x38bdf8 : 0x2dd4bf));
  const matVisor = new THREE.MeshBasicMaterial({ color: visorColor });

  // --- A. 베이스 (순정 2륜 리튬배터리 vs 3416호 4륜 전방향 커스텀) ---
  const wheelPods = [];
  if (effectiveBase === "custom3416") {
    const bMesh = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.22, 0.90), matGunmetal);
    bMesh.position.y = 0.15; bMesh.castShadow = true; bMesh.receiveShadow = true;
    bodyTilt.add(bMesh);
    [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]].forEach(([wx, wz]) => {
      const pod = new THREE.Group(); pod.position.set(wx, 0.075, wz);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.065, 14), matSilver);
      wheel.rotation.z = Math.PI / 2;
      const hub = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.16), matGunmetal);
      hub.position.y = 0.05;
      pod.add(wheel, hub); bodyTilt.add(pod); wheelPods.push(pod);
    });
    const capBox = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.17, 0.24), matSilver);
    capBox.position.set(0, 0.34, -0.30); bodyTilt.add(capBox);
    const safeStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.035, 0.02),
      new THREE.MeshBasicMaterial({ color: charred ? 0x222222 : 0x10b981 })
    );
    safeStrip.position.set(0, 0.35, -0.425); bodyTilt.add(safeStrip);
  } else {
    const bMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.20, 0.72), matGunmetal);
    bMesh.position.y = 0.14; bMesh.castShadow = true; bMesh.receiveShadow = true;
    bodyTilt.add(bMesh);
    const frontBumper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.31, 0.31, 0.19, 16, 1, false, -Math.PI / 2, Math.PI),
      matGunmetal
    );
    frontBumper.position.set(0, 0.14, 0.26); bodyTilt.add(frontBumper);
    [-0.32, 0.32].forEach((wx) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.055, 14), matSilver);
      w.rotation.z = Math.PI / 2; w.position.set(wx, 0.08, 0.04); bodyTilt.add(w);
    });
    const rearPC = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.16, 0.22), matBody);
    rearPC.position.set(0, 0.31, -0.22); bodyTilt.add(rearPC);
    const eStop = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 12), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
    eStop.position.set(0.22, 0.26, -0.28); bodyTilt.add(eStop);
    const battMat = new THREE.MeshBasicMaterial({ color: charred ? 0x111111 : 0xf97316 });
    [-0.315, 0.315].forEach((bx) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.055, 0.38), battMat);
      strip.position.set(bx, 0.15, -0.02); bodyTilt.add(strip);
    });
  }

  // --- B. 하체 & 상체 (RB-Y1 Z자형 6축 외다리 vs 애지봇 G2 중장갑) ---
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.26, 0);
  bodyTilt.add(torsoPivot);

  if (isG2) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.78, 12), matGunmetal);
    col.position.set(0, 0.39, 0); col.castShadow = true; torsoPivot.add(col);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.40), matBody);
    chest.position.set(0, 1.04, 0.03); chest.castShadow = true; torsoPivot.add(chest);
    const armor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.43), matGunmetal);
    armor.position.set(0, 1.04, 0.03); torsoPivot.add(armor);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 14), matBody);
    head.scale.set(1.05, 0.92, 1.1); head.position.set(0, 1.48, 0.04); torsoPivot.add(head);
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.195, 0.195, 0.11, 16, 1, false, -Math.PI * 0.42, Math.PI * 0.84),
      matGlassDark
    );
    glass.position.set(0, 1.48, 0.05); torsoPivot.add(glass);
    const g2Visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.04), matVisor);
    g2Visor.position.set(0, 1.48, 0.23); torsoPivot.add(g2Visor);
  } else {
    const ankleJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 14), matGunmetal);
    ankleJoint.rotation.z = Math.PI / 2; ankleJoint.position.set(0, 0.05, 0); torsoPivot.add(ankleJoint);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 0.16), matSilver);
    shin.position.set(0, 0.26, -0.09); shin.rotation.x = -0.36; shin.castShadow = true; torsoPivot.add(shin);
    const kneeAct = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.26, 14), matGunmetal);
    kneeAct.rotation.z = Math.PI / 2; kneeAct.position.set(0, 0.47, -0.17); torsoPivot.add(kneeAct);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.46, 0.17), matBody);
    thigh.position.set(0, 0.67, -0.06); thigh.rotation.x = 0.42; thigh.castShadow = true; torsoPivot.add(thigh);
    const waistAct = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 14), matGunmetal);
    waistAct.position.set(0, 0.89, 0.04); torsoPivot.add(waistAct);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.46, 0.36), matBody);
    chest.position.set(0, 1.15, 0.06); chest.castShadow = true; torsoPivot.add(chest);
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.22, 0.05), matGunmetal);
    chestPlate.position.set(0, 1.16, 0.235); torsoPivot.add(chestPlate);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.03), matVisor);
    visor.position.set(0, 1.29, 0.245); torsoPivot.add(visor);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.12, 10), matGunmetal);
    neck.position.set(0, 1.43, 0.06); torsoPivot.add(neck);
    const camHead = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.12), matGunmetal);
    camHead.position.set(0, 1.51, 0.08); torsoPivot.add(camHead);
    [-0.07, 0.07].forEach((lx) => {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 10), matSilver);
      lens.rotation.x = Math.PI / 2; lens.position.set(lx, 1.51, 0.145); torsoPivot.add(lens);
    });
  }

  // --- C. 7축 양팔 & 교체형 핸드 (2지 그리퍼 / 우지1 / 우지2) ---
  const armY = isG2 ? 1.18 : 1.24;
  const armX = isG2 ? 0.39 : 0.35;

  function buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * armX, armY, 0.05);
    torsoPivot.add(shoulder);

    const shAct = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.22, 14), matGunmetal);
    shAct.rotation.z = Math.PI / 2; shoulder.add(shAct);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.40, 12), matBody);
    upper.position.set(side * 0.05, -0.19, 0.07); upper.rotation.x = -0.35; upper.castShadow = true;
    shoulder.add(upper);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(side * 0.05, -0.37, 0.14);
    shoulder.add(elbowPivot);

    const elbowAct = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.14, 12), matGunmetal);
    elbowAct.rotation.z = Math.PI / 2; elbowPivot.add(elbowAct);

    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.38, 12), matBody);
    fore.rotation.x = Math.PI / 2; fore.position.set(0, 0, 0.21); fore.castShadow = true;
    elbowPivot.add(fore);

    const handMount = new THREE.Group();
    handMount.position.set(0, 0, 0.43);
    elbowPivot.add(handMount);

    const fingers = [];
    let handMat = null;

    if (hand === "gripper") {
      handMount.add(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.08), matGunmetal));
      [-0.042, 0.042].forEach((gx) => {
        const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.036, 0.12), matSilver);
        jaw.position.set(gx, 0, 0.085); handMount.add(jaw);
      });
    } else {
      const isW1 = hand === "wuji1";
      handMat = new THREE.MeshStandardMaterial({
        color: charred ? 0x111111 : (isW1 ? 0x2e333b : 0x14171c),
        roughness: isW1 ? 0.55 : 0.38, metalness: 0.35,
        emissive: new THREE.Color(0x000000), emissiveIntensity: 0
      });
      const hs = isW1 ? 1.12 : 0.96;
      handMount.add(new THREE.Mesh(new THREE.BoxGeometry(0.105 * hs, 0.046 * hs, 0.11 * hs), handMat));

      for (let f = 0; f < 4; f++) {
        const fPivot = new THREE.Group();
        fPivot.position.set((-0.038 + f * 0.025) * hs, 0, 0.055 * hs);
        const fMesh = new THREE.Mesh(new THREE.BoxGeometry(0.017 * hs, 0.017 * hs, 0.095 * hs), handMat);
        fMesh.position.z = 0.048 * hs;
        fPivot.add(fMesh); handMount.add(fPivot); fingers.push(fPivot);
      }
      const thumbPivot = new THREE.Group();
      thumbPivot.position.set(-side * 0.056 * hs, -0.008, 0.015);
      thumbPivot.rotation.y = side * 0.55;
      const thumbMesh = new THREE.Mesh(new THREE.BoxGeometry(0.019 * hs, 0.019 * hs, 0.072 * hs), handMat);
      thumbMesh.position.z = 0.036 * hs;
      thumbPivot.add(thumbMesh); handMount.add(thumbPivot); fingers.push(thumbPivot);
    }

    return { shoulder, elbowPivot, handMount, fingers, handMat };
  }

  const armL = buildArm(-1);
  const armR = buildArm(1);

  // 순정 베이스 각도 종속 이동 방향 화살표
  const arrowGroup = new THREE.Group();
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
  const arrowShaft = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.52), arrowMat);
  arrowShaft.rotation.x = -Math.PI / 2; arrowShaft.position.set(0, 0.015, 0.65);
  const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 3), arrowMat);
  arrowHead.rotation.x = Math.PI / 2; arrowHead.position.set(0, 0.015, 0.98);
  arrowGroup.add(arrowShaft, arrowHead);
  arrowGroup.visible = false;
  root.add(arrowGroup);

  root.scale.setScalar(scale);

  return { root, bodyTilt, torsoPivot, armL, armR, wheelPods, arrowGroup, effectiveBase, hand };
}
