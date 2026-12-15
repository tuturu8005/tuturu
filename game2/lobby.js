import * as THREE from 'three';
import {
  toonGradientMap,
  createToonMat,
  addOutlinedMesh,
  createCobbleTexture,
  createCheckeredTexture,
  buildAvatarModel,
  buildKartModel,
  animateLimbs
} from './models.js';
import { getKartById, stepKartPhysics, getKartWheelWorldPoints, SPEED_TO_KMH } from './kartData.js';

// 0번 슬롯을 중앙 앞쪽에 두어 세로 화면에서도 첫 카트가 바로 보이도록 배치
const PARKING_SLOTS = [
  { x: -18, z: -14, angle: 0.25 },
  { x: 18,  z: -14, angle: -0.25 },
  { x: -48, z: -18, angle: 0.45 },
  { x: 48,  z: -18, angle: -0.45 },
  { x: -52, z: 14,  angle: 0.85 },
  { x: 52,  z: 14,  angle: -0.85 }
];

function computeResponsiveFov(aspect, baseFov = 50) {
  return aspect < 1 ? Math.min(72, baseFov / Math.pow(aspect, 0.44)) : baseFov;
}

export function createLobbyWorld(renderer) {
  // 1. 아바타 생성 스튜디오 씬
  const studioScene = new THREE.Scene();
  studioScene.background = new THREE.Color(0x60a5fa);

  const studioCamera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 300);
  studioScene.add(new THREE.AmbientLight(0xffffff, 0.78));
  const studioDir = new THREE.DirectionalLight(0xfffbeb, 0.95);
  studioDir.position.set(18, 35, 28);
  studioDir.castShadow = true;
  studioScene.add(studioDir);

  const pedestal = new THREE.Group();
  studioScene.add(pedestal);
  const pedBase = addOutlinedMesh(pedestal, new THREE.CylinderGeometry(11, 12.5, 3, 24), createToonMat('#fde047'), 0.3);
  pedBase.position.y = -1.5;
  const pedTop = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 9.6, 0.4, 24), createToonMat('#ffffff'));
  pedTop.position.y = 0.1;
  pedTop.receiveShadow = true;
  pedestal.add(pedTop);

  let previewAvatar = null;
  let previewRotY = 0.25;

  function updateStudioCameraLayout(w, h) {
    const aspect = w / h;
    studioCamera.aspect = aspect;
    if (aspect < 1) {
      studioCamera.fov = 48;
      studioCamera.position.set(0, 14, 46);
      studioCamera.lookAt(0, 4, 0);
    } else {
      studioCamera.fov = 42;
      studioCamera.position.set(8, 15, 36);
      studioCamera.lookAt(5, 10, 0);
    }
    studioCamera.updateProjectionMatrix();
  }
  updateStudioCameraLayout(window.innerWidth, window.innerHeight);

  function rebuildPreviewAvatar(avatarConfig) {
    if (previewAvatar) studioScene.remove(previewAvatar);
    previewAvatar = buildAvatarModel(avatarConfig);
    previewAvatar.rotation.y = previewRotY;
    studioScene.add(previewAvatar);
  }

  function rotatePreview(deltaX) {
    previewRotY += deltaX * 0.015;
    if (previewAvatar) previewAvatar.rotation.y = previewRotY;
  }

  function renderStudio(timeSec) {
    if (previewAvatar) animateLimbs(previewAvatar.userData, false, timeSec);
    renderer.render(studioScene, studioCamera);
  }

  // 2. 개인 마이룸 로비 씬
  const plazaScene = new THREE.Scene();
  plazaScene.background = new THREE.Color(0x7dd3fc);
  plazaScene.fog = new THREE.Fog(0xbae6fd, 260, 620);

  const initAspect = window.innerWidth / window.innerHeight;
  const plazaCamera = new THREE.PerspectiveCamera(computeResponsiveFov(initAspect, 50), initAspect, 1, 900);
  plazaCamera.position.set(0, 42, 70);

  plazaScene.add(new THREE.AmbientLight(0xffffff, 0.74));
  const sun = new THREE.DirectionalLight(0xfffbeb, 0.95);
  sun.position.set(120, 200, 110);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -220; sun.shadow.camera.right = 220;
  sun.shadow.camera.top = 220; sun.shadow.camera.bottom = -220;
  sun.shadow.camera.near = 20; sun.shadow.camera.far = 550;
  plazaScene.add(sun);

  buildEnvironment();

  function buildEnvironment() {
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), createToonMat('#65a30d'));
    grass.rotation.x = -Math.PI / 2; grass.position.y = -0.4; grass.receiveShadow = true;
    plazaScene.add(grass);

    const trackOuter = new THREE.Mesh(new THREE.PlaneGeometry(340, 260), createToonMat('#475569'));
    trackOuter.rotation.x = -Math.PI / 2; trackOuter.position.set(0, -0.2, 20); trackOuter.receiveShadow = true;
    plazaScene.add(trackOuter);

    const innerLawn = new THREE.Mesh(new THREE.PlaneGeometry(230, 160), createToonMat('#84cc16'));
    innerLawn.rotation.x = -Math.PI / 2; innerLawn.position.set(0, -0.05, 16); innerLawn.receiveShadow = true;
    plazaScene.add(innerLawn);

    const courtyard = new THREE.Mesh(
      new THREE.PlaneGeometry(174, 122),
      new THREE.MeshToonMaterial({ map: createCobbleTexture(), gradientMap: toonGradientMap })
    );
    courtyard.rotation.x = -Math.PI / 2; courtyard.position.set(0, 0.05, 12); courtyard.receiveShadow = true;
    plazaScene.add(courtyard);

    const startLine = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 48),
      new THREE.MeshBasicMaterial({ map: createCheckeredTexture() })
    );
    startLine.rotation.x = -Math.PI / 2; startLine.position.set(0, -0.1, 125);
    plazaScene.add(startLine);

    // 마이룸 하우스
    const house = new THREE.Group();
    house.position.set(0, 0, -82);
    const wall = addOutlinedMesh(house, new THREE.BoxGeometry(96, 44, 42), createToonMat('#fef3c7'), 0.5);
    wall.position.y = 22;
    const roof = addOutlinedMesh(house, new THREE.ConeGeometry(72, 28, 4), createToonMat('#ea580c'), 0.55);
    roof.position.y = 56; roof.rotation.y = Math.PI / 4; roof.scale.set(1.1, 1, 0.65);
    const door = addOutlinedMesh(house, new THREE.BoxGeometry(18, 26, 3), createToonMat('#92400e'), 0.35);
    door.position.set(0, 13, 21);
    const awning = addOutlinedMesh(house, new THREE.BoxGeometry(28, 3, 12), createToonMat('#b45309'), 0.3);
    awning.position.set(0, 28, 25);

    [-28, 28].forEach(wx => {
      const frame = addOutlinedMesh(house, new THREE.BoxGeometry(16, 16, 2.5), createToonMat('#78350f'), 0.3);
      frame.position.set(wx, 24, 21);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(12, 12, 3), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      glass.position.set(wx, 24, 21.2);
      house.add(glass);
    });
    [-15, 15].forEach(px => {
      const pot = addOutlinedMesh(house, new THREE.CylinderGeometry(3.2, 2.4, 4.5, 10), createToonMat('#c2410c'), 0.2);
      pot.position.set(px, 2.25, 25);
      const bush = addOutlinedMesh(house, new THREE.SphereGeometry(3.4, 10, 10), createToonMat('#22c55e'), 0.2);
      bush.position.set(px, 6.2, 25);
    });
    plazaScene.add(house);

    // 울타리 & 화단
    const fenceMat = createToonMat('#f8fafc');
    const flowerColors = ['#ef4444', '#facc15', '#fb923c', '#f472b6'];
    [-90, 90].forEach(fx => {
      for (let z = -42; z <= 58; z += 14) {
        const post = addOutlinedMesh(plazaScene, new THREE.BoxGeometry(2.4, 9, 2.4), fenceMat, 0.2);
        post.position.set(fx, 4.5, z);
      }
      const rail = addOutlinedMesh(plazaScene, new THREE.BoxGeometry(1.6, 2.2, 108), fenceMat, 0.2);
      rail.position.set(fx, 6.2, 8);
      const flowerX = fx > 0 ? fx + 8 : fx - 8;
      for (let z = -38; z <= 54; z += 9) {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 3.2, 6), createToonMat('#16a34a'));
        stem.position.set(flowerX, 1.6, z);
        plazaScene.add(stem);
        const bud = addOutlinedMesh(
          plazaScene, new THREE.SphereGeometry(2.0, 8, 8),
          createToonMat(flowerColors[Math.abs(z) % flowerColors.length]), 0.16, false
        );
        bud.position.set(flowerX, 3.8, z);
      }
    });

    // 나무
    function placeTree(x, z, scale = 1) {
      const t = new THREE.Group();
      t.position.set(x, 0, z); t.scale.setScalar(scale);
      const trunk = addOutlinedMesh(t, new THREE.CylinderGeometry(2.6, 3.6, 16, 10), createToonMat('#92400e'), 0.28);
      trunk.position.y = 8;
      const c1 = addOutlinedMesh(t, new THREE.SphereGeometry(11, 12, 12), createToonMat('#22c55e'), 0.35);
      c1.position.y = 20;
      const c2 = addOutlinedMesh(t, new THREE.SphereGeometry(8.5, 10, 10), createToonMat('#4ade80'), 0.3);
      c2.position.set(4, 26, 2);
      plazaScene.add(t);
    }
    [
      [-76, -68, 1.2], [-96, -45, 1.0], [76, -68, 1.25], [96, -42, 1.0],
      [-114, 48, 1.15], [114, 48, 1.15], [-195, -90, 1.4], [195, -90, 1.4]
    ].forEach(([x, z, s]) => placeTree(x, z, s));

    // 남쪽 가드레일
    for (let i = -160; i <= 160; i += 24) {
      const bMat = createToonMat((Math.abs(i / 24) % 2 === 0) ? '#facc15' : '#1e293b');
      const bar = addOutlinedMesh(plazaScene, new THREE.BoxGeometry(22, 6, 4), bMat, 0.25);
      bar.position.set(i, 3, 152);
    }

    // 뭉게구름
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [[-120, 110, -180], [40, 125, -210], [160, 105, -160]].forEach(([cx, cy, cz]) => {
      const c = new THREE.Group();
      c.position.set(cx, cy, cz);
      [0, 12, -12].forEach((ox, idx) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(idx === 0 ? 15 : 10, 10, 10), cloudMat);
        puff.position.set(ox, idx === 0 ? 3 : 0, 0);
        c.add(puff);
      });
      plazaScene.add(c);
    });
  }

  // 3. 플레이어 & 보유 카트 실체 관리
  let myAvatarObj = null;
  let currentAvatarCfg = null;
  let lobbyKarts = [];
  let activeKart = null;

  const playerState = {
    x: 0, z: 22, angle: 0, mode: 'avatar', speed: 0, steer: 0, moving: false,
    bodyRoll: 0, bodyPitch: 0, scrubIntensity: 0, knockVx: 0, knockVz: 0, hitRoll: 0
  };

  function getLobbySurface(x, z) {
    // 돌바닥 마당
    if (Math.abs(x) <= 87 && z >= -49 && z <= 73) return 'asphalt';
    // 외곽 아스팔트 미니 트랙 (안쪽 잔디 제외)
    const inOuter = Math.abs(x) <= 170 && z >= -110 && z <= 150;
    const inInnerLawn = Math.abs(x) <= 115 && z >= -64 && z <= 96;
    if (inOuter && !inInnerLawn) return 'asphalt';
    return 'grass';
  }

  function createSeatedRider(avatarCfg) {
    const rider = buildAvatarModel(avatarCfg);
    rider.scale.setScalar(0.62);
    rider.position.set(0, 1.85, -0.55);
    rider.userData.legL.rotation.x = -Math.PI / 2.1;
    rider.userData.legR.rotation.x = -Math.PI / 2.1;
    rider.userData.armL.rotation.x = -Math.PI / 1.85;
    rider.userData.armR.rotation.x = -Math.PI / 1.85;
    rider.userData.armL.rotation.z = -0.14;
    rider.userData.armR.rotation.z = 0.14;
    rider.visible = false;
    return rider;
  }

  function getParkingSlot(index) {
    if (index < PARKING_SLOTS.length) return PARKING_SLOTS[index];
    const col = index % 4;
    const row = Math.floor(index / 4);
    return { x: -45 + col * 30, z: -26 + row * 32, angle: 0 };
  }

  function initLobby(avatarCfg, ownedKartIds) {
    currentAvatarCfg = { ...avatarCfg };
    if (myAvatarObj) plazaScene.remove(myAvatarObj);
    myAvatarObj = buildAvatarModel(currentAvatarCfg);
    plazaScene.add(myAvatarObj);

    playerState.x = 0; playerState.z = 22; playerState.angle = 0;
    playerState.mode = 'avatar'; playerState.speed = 0; playerState.steer = 0; playerState.moving = false;
    playerState.bodyRoll = 0; playerState.bodyPitch = 0; playerState.scrubIntensity = 0;
    activeKart = null;

    lobbyKarts.forEach(k => plazaScene.remove(k.mesh));
    lobbyKarts = [];
    syncOwnedKarts(ownedKartIds);

    plazaCamera.position.set(0, 42, 72);
    camLookTarget.set(0, 8, 16);
    plazaCamera.lookAt(camLookTarget);
  }

  function syncOwnedKarts(ownedKartIds) {
    const existingIds = new Set(lobbyKarts.map(k => k.id));
    ownedKartIds.forEach(id => {
      if (existingIds.has(id)) return;
      const kartData = getKartById(id);
      const slot = getParkingSlot(lobbyKarts.length);
      const mesh = buildKartModel(kartData);
      const rider = createSeatedRider(currentAvatarCfg);
      mesh.add(rider);
      mesh.position.set(slot.x, 0, slot.z);
      mesh.rotation.y = slot.angle;
      plazaScene.add(mesh);
      lobbyKarts.push({ id, kartData, mesh, rider, x: slot.x, z: slot.z, angle: slot.angle });
    });
  }

  function resetKartPositions() {
    if (activeKart) dismountKart();
    lobbyKarts.forEach((k, idx) => {
      const slot = getParkingSlot(idx);
      k.x = slot.x; k.z = slot.z; k.angle = slot.angle;
      k.mesh.position.set(k.x, 0, k.z);
      k.mesh.rotation.set(0, k.angle, 0);
    });
  }

  function findNearestKart(maxDist = 25) {
    let best = null, bestDist = maxDist;
    for (const k of lobbyKarts) {
      const d = Math.hypot(playerState.x - k.x, playerState.z - k.z);
      if (d < bestDist) { bestDist = d; best = k; }
    }
    return best;
  }

  function mountKart(kartEntry) {
    if (!kartEntry) return null;
    activeKart = kartEntry;
    playerState.mode = 'kart';
    playerState.x = kartEntry.x; playerState.z = kartEntry.z; playerState.angle = kartEntry.angle;
    playerState.speed = 0; playerState.steer = 0;
    playerState.bodyRoll = 0; playerState.bodyPitch = 0; playerState.scrubIntensity = 0;
    lobbyCamYaw = playerState.angle;
    lobbyCamDist = 44;
    if (myAvatarObj) myAvatarObj.visible = false;
    activeKart.rider.visible = true;
    return activeKart;
  }

  function dismountKart() {
    if (!activeKart) return;
    activeKart.rider.visible = false;
    activeKart.mesh.rotation.x = 0;
    activeKart.mesh.rotation.z = 0;
    activeKart.mesh.userData.frontWheels.forEach(w => { w.rotation.y = 0; });
    activeKart.mesh.userData.steerWheel.rotation.z = 0;

    const exitX = activeKart.x + Math.cos(activeKart.angle) * 15;
    const exitZ = activeKart.z - Math.sin(activeKart.angle) * 15;
    playerState.x = Math.max(-155, Math.min(155, exitX));
    playerState.z = Math.max(-50, Math.min(136, exitZ));
    playerState.mode = 'avatar';
    playerState.speed = 0; playerState.steer = 0; playerState.moving = false;
    playerState.bodyRoll = 0; playerState.bodyPitch = 0; playerState.scrubIntensity = 0;
    if (myAvatarObj) {
      myAvatarObj.position.set(playerState.x, 0, playerState.z);
      myAvatarObj.visible = true;
    }
    activeKart = null;
  }

  function applyLobbyCollisions(radius) {
    if (playerState.mode === 'kart') {
      // 4개 바퀴 끝단 기준 외곽 벽 쿵쿵 넉백 판정
      const wheels = getKartWheelWorldPoints(playerState.x, playerState.z, playerState.angle);
      let pushX = 0, pushZ = 0, hitWall = false;
      for (const w of wheels) {
        if (w.x > 162)  { pushX = Math.min(pushX, 162 - w.x); hitWall = true; }
        if (w.x < -162) { pushX = Math.max(pushX, -162 - w.x); hitWall = true; }
        if (w.z > 144)  { pushZ = Math.min(pushZ, 144 - w.z); hitWall = true; }
        if (w.z < -56)  { pushZ = Math.max(pushZ, -56 - w.z); hitWall = true; }
      }
      if (hitWall) {
        playerState.x += pushX;
        playerState.z += pushZ;
        const pLen = Math.hypot(pushX, pushZ) || 1;
        const bounce = Math.min(1.6, Math.abs(playerState.speed) * 0.55 + 0.45);
        playerState.knockVx += (pushX / pLen) * bounce;
        playerState.knockVz += (pushZ / pLen) * bounce;
        playerState.hitRoll = (pushX !== 0 ? Math.sign(pushX) : 1) * 0.16;
        playerState.speed *= 0.68;
      }
    } else {
      playerState.x = Math.max(-158, Math.min(158, playerState.x));
      playerState.z = Math.max(-50, Math.min(138, playerState.z));
    }

    if (playerState.z > -45 && playerState.z < 60) {
      if (playerState.x > 84 - radius && playerState.x < 96 + radius) {
        const dir = playerState.x < 90 ? -1 : 1;
        playerState.x = dir < 0 ? 84 - radius : 96 + radius;
        if (playerState.mode === 'kart') {
          playerState.knockVx += dir * (Math.abs(playerState.speed) * 0.5 + 0.45);
          playerState.hitRoll = dir * 0.16;
          playerState.speed *= 0.72;
        }
      }
      if (playerState.x < -84 + radius && playerState.x > -96 - radius) {
        const dir = playerState.x > -90 ? 1 : -1;
        playerState.x = dir > 0 ? -84 + radius : -96 - radius;
        if (playerState.mode === 'kart') {
          playerState.knockVx += dir * (Math.abs(playerState.speed) * 0.5 + 0.45);
          playerState.hitRoll = dir * 0.16;
          playerState.speed *= 0.72;
        }
      }
    }

    for (const k of lobbyKarts) {
      if (k === activeKart) continue;
      const dx = playerState.x - k.x;
      const dz = playerState.z - k.z;
      const dist = Math.hypot(dx, dz);
      const minDist = radius + 6.5;
      if (dist > 0.01 && dist < minDist) {
        const nx = dx / dist;
        const nz = dz / dist;
        playerState.x += nx * (minDist - dist);
        playerState.z += nz * (minDist - dist);
        if (playerState.mode === 'kart') {
          const bounce = Math.min(1.5, Math.abs(playerState.speed) * 0.55 + 0.45);
          playerState.knockVx += nx * bounce;
          playerState.knockVz += nz * bounce;
          playerState.hitRoll = 0.15;
          playerState.speed *= 0.74;
        }
      }
    }
  }

  const exhaustParticles = [];
  const puffGeo = new THREE.SphereGeometry(1.25, 6, 6);
  const puffBaseMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65 });
  let exhaustTimer = 0;

  function spawnExhaust(x, z, angle, colorHex = null) {
    const mat = puffBaseMat.clone();
    if (colorHex) mat.color.set(colorHex);
    const mesh = new THREE.Mesh(puffGeo, mat);
    mesh.position.set(
      x - Math.sin(angle) * 7.6 + (Math.random() - 0.5) * 2.5,
      2.4,
      z - Math.cos(angle) * 7.6 + (Math.random() - 0.5) * 2.5
    );
    plazaScene.add(mesh);
    exhaustParticles.push({ mesh, life: 1.0 });
  }

  const camLookTarget = new THREE.Vector3();
  let lobbyCamYaw = 0;
  let lobbyCamDist = 44;

  function updateLobby(dt, timeSec, input, callbacks) {
    if (!myAvatarObj) return;
    const step = Math.min(dt, 0.05) * 60;

    if (playerState.mode === 'avatar') {
      const mag = Math.hypot(input.moveX, input.moveZ);
      if (mag > 0.08) {
        const nx = input.moveX / Math.max(1, mag);
        const nz = input.moveZ / Math.max(1, mag);
        playerState.x += nx * 0.5 * step;
        playerState.z += nz * 0.5 * step;
        playerState.angle = Math.atan2(nx, nz);
        playerState.moving = true;
      } else {
        playerState.moving = false;
      }

      applyLobbyCollisions(6);
      myAvatarObj.position.set(playerState.x, 0, playerState.z);
      myAvatarObj.rotation.y = playerState.angle;
      animateLimbs(myAvatarObj.userData, playerState.moving, timeSec);
      callbacks.onNearKartChange(findNearestKart(25));

    } else if (playerState.mode === 'kart' && activeKart) {
      const spec = activeKart.kartData;
      const surface = getLobbySurface(playerState.x, playerState.z);

      // 레이스와 완전히 동일한 F1 코너 감속 · 그립 물리 적용
      stepKartPhysics(playerState, spec, input, dt, { surface });

      applyLobbyCollisions(7.5);
      activeKart.x = playerState.x; activeKart.z = playerState.z; activeKart.angle = playerState.angle;
      activeKart.mesh.position.set(activeKart.x, 0, activeKart.z);
      activeKart.mesh.rotation.order = 'YXZ';
      activeKart.mesh.rotation.y = activeKart.angle;
      activeKart.mesh.rotation.z = playerState.bodyRoll;
      activeKart.mesh.rotation.x = playerState.bodyPitch;

      activeKart.mesh.userData.frontWheels.forEach(w => { w.rotation.y = playerState.steer * 0.45; });
      activeKart.mesh.userData.steerWheel.rotation.z = playerState.steer * 0.6;
      activeKart.rider.userData.head.rotation.y = playerState.steer * 0.32;

      if (input.accel || playerState.scrubIntensity > 0.38) {
        exhaustTimer += dt;
        if (exhaustTimer > 0.08) {
          exhaustTimer = 0;
          const col = surface === 'grass' ? '#84cc16'
            : (playerState.scrubIntensity > 0.42 ? '#cbd5e1'
            : (spec.visualTier === 'scrap' ? '#a8a29e' : '#ffffff'));
          spawnExhaust(activeKart.x, activeKart.z, activeKart.angle, col);
        }
      }
      callbacks.onSpeedUpdate(Math.round(Math.abs(playerState.speed) * SPEED_TO_KMH), Math.round(spec.maxSpeed * SPEED_TO_KMH));
    }

    for (let i = exhaustParticles.length - 1; i >= 0; i--) {
      const p = exhaustParticles[i];
      p.life -= 0.032 * step;
      p.mesh.position.y += 0.16 * step;
      p.mesh.scale.addScalar(0.04 * step);
      p.mesh.material.opacity = Math.max(0, p.life * 0.6);
      if (p.life <= 0) {
        plazaScene.remove(p.mesh); p.mesh.material.dispose(); exhaustParticles.splice(i, 1);
      }
    }

    const safeDt = Math.min(dt, 0.05);
    if (playerState.mode === 'avatar') {
      const k = 1 - Math.exp(-8 * safeDt);
      plazaCamera.position.x += (playerState.x - plazaCamera.position.x) * k;
      plazaCamera.position.y += (42 - plazaCamera.position.y) * k;
      plazaCamera.position.z += (playerState.z + 52 - plazaCamera.position.z) * k;
      camLookTarget.set(playerState.x, 9, playerState.z - 6);
      plazaCamera.lookAt(camLookTarget);
    } else {
      // 무진동 앵커 카메라: 카트 위치에 직결 + 각도/거리만 지수 감쇠
      let dYaw = playerState.angle - lobbyCamYaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      lobbyCamYaw += dYaw * (1 - Math.exp(-7.5 * safeDt));
      const targetDist = 42 + Math.abs(playerState.speed) * 2.0;
      lobbyCamDist += (targetDist - lobbyCamDist) * (1 - Math.exp(-5.0 * safeDt));

      plazaCamera.position.set(
        playerState.x - Math.sin(lobbyCamYaw) * lobbyCamDist,
        34,
        playerState.z - Math.cos(lobbyCamYaw) * lobbyCamDist
      );
      camLookTarget.set(
        playerState.x + Math.sin(lobbyCamYaw) * 14,
        5.5,
        playerState.z + Math.cos(lobbyCamYaw) * 14
      );
      plazaCamera.lookAt(camLookTarget);
    }

    const isRabbit = currentAvatarCfg?.species === 'rabbit';
    const tagY = (playerState.mode === 'kart' ? 17 : 25) + (isRabbit ? 3 : 0);
    const anchorPos = new THREE.Vector3(playerState.x, tagY, playerState.z);
    anchorPos.project(plazaCamera);
    callbacks.onNameTagPosition(anchorPos);

    renderer.render(plazaScene, plazaCamera);
  }

  function handleResize(w, h) {
    updateStudioCameraLayout(w, h);
    const aspect = w / h;
    plazaCamera.aspect = aspect;
    plazaCamera.fov = computeResponsiveFov(aspect, 50);
    plazaCamera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  return {
    playerState,
    rebuildPreviewAvatar,
    rotatePreview,
    renderStudio,
    initLobby,
    syncOwnedKarts,
    resetKartPositions,
    findNearestKart,
    mountKart,
    dismountKart,
    updateLobby,
    handleResize,
    getActiveKart: () => activeKart
  };
}
