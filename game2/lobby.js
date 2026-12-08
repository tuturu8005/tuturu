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
import { getKartById } from './kartData.js';

// 보유 카트 마당 전시 슬롯 (좌/우 6대 깔끔하게 주차)
const PARKING_SLOTS = [
  { x: -56, z: -18, angle: 0.45 },
  { x: -30, z: -26, angle: 0.25 },
  { x: 30,  z: -26, angle: -0.25 },
  { x: 56,  z: -18, angle: -0.45 },
  { x: -56, z: 14,  angle: 0.9 },
  { x: 56,  z: 14,  angle: -0.9 }
];

export function createLobbyWorld(renderer) {
  // =========================================================
  // 1. 아바타 생성 스튜디오 씬
  // =========================================================
  const studioScene = new THREE.Scene();
  studioScene.background = new THREE.Color(0x60a5fa);

  const studioCamera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 300);
  studioCamera.position.set(8, 15, 36);
  studioCamera.lookAt(5, 10, 0);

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

  // =========================================================
  // 2. 개인 마이룸 로비 씬
  // =========================================================
  const plazaScene = new THREE.Scene();
  plazaScene.background = new THREE.Color(0x7dd3fc);
  plazaScene.fog = new THREE.Fog(0xbae6fd, 260, 620);

  const plazaCamera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 1, 900);
  plazaCamera.position.set(0, 42, 70);

  plazaScene.add(new THREE.AmbientLight(0xffffff, 0.74));
  const sun = new THREE.DirectionalLight(0xfffbeb, 0.95);
  sun.position.set(120, 200, 110);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -220;
  sun.shadow.camera.right = 220;
  sun.shadow.camera.top = 220;
  sun.shadow.camera.bottom = -220;
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 550;
  plazaScene.add(sun);

  buildEnvironment();

  function buildEnvironment() {
    // 잔디 대지
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), createToonMat('#65a30d'));
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.4;
    grass.receiveShadow = true;
    plazaScene.add(grass);

    // 외곽 아스팔트 시승 트랙
    const trackOuter = new THREE.Mesh(new THREE.PlaneGeometry(340, 260), createToonMat('#475569'));
    trackOuter.rotation.x = -Math.PI / 2;
    trackOuter.position.set(0, -0.2, 20);
    trackOuter.receiveShadow = true;
    plazaScene.add(trackOuter);

    const innerLawn = new THREE.Mesh(new THREE.PlaneGeometry(230, 160), createToonMat('#84cc16'));
    innerLawn.rotation.x = -Math.PI / 2;
    innerLawn.position.set(0, -0.05, 16);
    innerLawn.receiveShadow = true;
    plazaScene.add(innerLawn);

    // 마이룸 돌바닥 마당
    const courtyard = new THREE.Mesh(
      new THREE.PlaneGeometry(174, 122),
      new THREE.MeshToonMaterial({ map: createCobbleTexture(), gradientMap: toonGradientMap })
    );
    courtyard.rotation.x = -Math.PI / 2;
    courtyard.position.set(0, 0.05, 12);
    courtyard.receiveShadow = true;
    plazaScene.add(courtyard);

    // 남쪽 직선 체커 라인
    const startLine = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 48),
      new THREE.MeshBasicMaterial({ map: createCheckeredTexture() })
    );
    startLine.rotation.x = -Math.PI / 2;
    startLine.position.set(0, -0.1, 125);
    plazaScene.add(startLine);

    // 마이룸 하우스
    const house = new THREE.Group();
    house.position.set(0, 0, -82);

    const wall = addOutlinedMesh(house, new THREE.BoxGeometry(96, 44, 42), createToonMat('#fef3c7'), 0.5);
    wall.position.y = 22;

    const roof = addOutlinedMesh(house, new THREE.ConeGeometry(72, 28, 4), createToonMat('#ea580c'), 0.55);
    roof.position.y = 56;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.1, 1, 0.65);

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

    // 하얀 울타리 + 튤립 화단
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
          plazaScene,
          new THREE.SphereGeometry(2.0, 8, 8),
          createToonMat(flowerColors[Math.abs(z) % flowerColors.length]),
          0.16,
          false
        );
        bud.position.set(flowerX, 3.8, z);
      }
    });

    // 카툰 나무
    function placeTree(x, z, scale = 1) {
      const t = new THREE.Group();
      t.position.set(x, 0, z);
      t.scale.setScalar(scale);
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
      [-114, 48, 1.15], [114, 48, 1.15], [-195, -90, 1.4], [195, -90, 1.4],
      [-195, 90, 1.3], [195, 90, 1.3]
    ].forEach(([x, z, s]) => placeTree(x, z, s));

    // 외곽 가드레일
    for (let i = -160; i <= 160; i += 24) {
      const bMat = createToonMat((Math.abs(i / 24) % 2 === 0) ? '#facc15' : '#1e293b');
      const bar = addOutlinedMesh(plazaScene, new THREE.BoxGeometry(22, 6, 4), bMat, 0.25);
      bar.position.set(i, 3, 152);
    }

    // 뭉게구름
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [[-120, 110, -180], [40, 125, -210], [160, 105, -160], [-40, 115, 190]].forEach(([cx, cy, cz]) => {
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

  // =========================================================
  // 3. 플레이어 아바타 & 보유 카트 실체 관리 (복사 버그 원천 차단)
  // =========================================================
  let myAvatarObj = null;
  let currentAvatarCfg = null;
  let lobbyKarts = [];       // [{ id, kartData, mesh, rider, x, z, angle }]
  let activeKart = null;     // 현재 탑승 중인 카트 실체 참조

  const playerState = {
    x: 0,
    z: 22,
    angle: 0,
    mode: 'avatar',  // 'avatar' | 'kart'
    speed: 0,
    steer: 0,
    moving: false
  };

  function createSeatedRider(avatarCfg) {
    const rider = buildAvatarModel(avatarCfg);
    rider.scale.setScalar(0.95);
    rider.position.set(0, 5.2, -2.5);
    rider.userData.legL.rotation.x = -Math.PI / 2.1;
    rider.userData.legR.rotation.x = -Math.PI / 2.1;
    rider.userData.armL.rotation.x = -Math.PI / 2.2;
    rider.userData.armR.rotation.x = -Math.PI / 2.2;
    rider.userData.armL.rotation.z = -0.18;
    rider.userData.armR.rotation.z = 0.18;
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

    // 아바타 생성
    if (myAvatarObj) plazaScene.remove(myAvatarObj);
    myAvatarObj = buildAvatarModel(currentAvatarCfg);
    plazaScene.add(myAvatarObj);

    playerState.x = 0;
    playerState.z = 24;
    playerState.angle = 0;
    playerState.mode = 'avatar';
    playerState.speed = 0;
    playerState.steer = 0;
    playerState.moving = false;
    activeKart = null;

    // 기존 카트 정리 후 보유 카트 전부 배치
    lobbyKarts.forEach(k => plazaScene.remove(k.mesh));
    lobbyKarts = [];
    syncOwnedKarts(ownedKartIds);

    plazaCamera.position.set(playerState.x, 42, playerState.z + 50);
    camLookTarget.set(playerState.x, 8, playerState.z - 4);
    plazaCamera.lookAt(camLookTarget);
  }

  // 상점에서 새 카트 구매 시 기존 주차 상태는 유지하고 새 카트만 빈 슬롯에 추가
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

      lobbyKarts.push({
        id,
        kartData,
        mesh,
        rider,
        x: slot.x,
        z: slot.z,
        angle: slot.angle
      });
    });
  }

  // 마당 주차 재정렬 (차고 버튼용)
  function resetKartPositions() {
    if (activeKart) dismountKart();
    lobbyKarts.forEach((k, idx) => {
      const slot = getParkingSlot(idx);
      k.x = slot.x;
      k.z = slot.z;
      k.angle = slot.angle;
      k.mesh.position.set(k.x, 0, k.z);
      k.mesh.rotation.y = k.angle;
    });
  }

  function findNearestKart(maxDist = 25) {
    let best = null;
    let bestDist = maxDist;
    for (const k of lobbyKarts) {
      const d = Math.hypot(playerState.x - k.x, playerState.z - k.z);
      if (d < bestDist) {
        bestDist = d;
        best = k;
      }
    }
    return best;
  }

  // 실제 주차된 카트에 그대로 탑승 (복사 없음)
  function mountKart(kartEntry) {
    if (!kartEntry) return null;
    activeKart = kartEntry;
    playerState.mode = 'kart';
    playerState.x = kartEntry.x;
    playerState.z = kartEntry.z;
    playerState.angle = kartEntry.angle;
    playerState.speed = 0;
    playerState.steer = 0;

    if (myAvatarObj) myAvatarObj.visible = false;
    activeKart.rider.visible = true;
    return activeKart;
  }

  // 내리면 그 카트는 멈춘 자리에 그대로 주차됨
  function dismountKart() {
    if (!activeKart) return;
    activeKart.rider.visible = false;
    activeKart.mesh.userData.frontWheels.forEach(w => { w.rotation.y = 0; });
    activeKart.mesh.userData.steerWheel.rotation.z = 0;

    // 카트 옆으로 안전하게 하차
    const exitX = activeKart.x + Math.cos(activeKart.angle) * 15;
    const exitZ = activeKart.z - Math.sin(activeKart.angle) * 15;
    playerState.x = Math.max(-155, Math.min(155, exitX));
    playerState.z = Math.max(-50, Math.min(136, exitZ));
    playerState.mode = 'avatar';
    playerState.speed = 0;
    playerState.steer = 0;
    playerState.moving = false;

    if (myAvatarObj) {
      myAvatarObj.position.set(playerState.x, 0, playerState.z);
      myAvatarObj.visible = true;
    }
    activeKart = null;
  }

  // 배기구 연기 파티클
  const exhaustParticles = [];
  const puffGeo = new THREE.SphereGeometry(1.25, 6, 6);
  const puffBaseMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65 });
  let exhaustTimer = 0;

  function spawnExhaust(x, z, angle, isScrap) {
    const mat = puffBaseMat.clone();
    if (isScrap) mat.color.set('#a8a29e'); // 고물 카트는 회색 매연
    const mesh = new THREE.Mesh(puffGeo, mat);
    const bx = x - Math.sin(angle) * 14 + (Math.random() - 0.5) * 2.5;
    const bz = z - Math.cos(angle) * 14 + (Math.random() - 0.5) * 2.5;
    mesh.position.set(bx, 4.2, bz);
    plazaScene.add(mesh);
    exhaustParticles.push({ mesh, life: 1.0 });
  }

  const camLookTarget = new THREE.Vector3();

  // =========================================================
  // 4. 메인 로비 업데이트 루프 (dt 기반 60fps 정규화)
  // =========================================================
  function updateLobby(dt, timeSec, input, callbacks) {
    if (!myAvatarObj) return;
    const step = Math.min(dt, 0.05) * 60; // 120Hz 폰에서도 동일한 속도 유지

    if (playerState.mode === 'avatar') {
      let mx = input.moveX;
      let mz = input.moveZ;
      const mag = Math.hypot(mx, mz);

      if (mag > 0.08) {
        const nx = mx / Math.max(1, mag);
        const nz = mz / Math.max(1, mag);
        // 아바타 느릿하고 여유로운 걸음 속도
        const walkSpeed = 0.5;
        playerState.x += nx * walkSpeed * step;
        playerState.z += nz * walkSpeed * step;
        playerState.angle = Math.atan2(nx, nz);
        playerState.moving = true;
      } else {
        playerState.moving = false;
      }

      playerState.x = Math.max(-158, Math.min(158, playerState.x));
      playerState.z = Math.max(-52, Math.min(138, playerState.z));

      myAvatarObj.position.set(playerState.x, 0, playerState.z);
      myAvatarObj.rotation.y = playerState.angle;
      animateLimbs(myAvatarObj.userData, playerState.moving, timeSec);

      const nearKart = findNearestKart(25);
      callbacks.onNearKartChange(nearKart);

    } else if (playerState.mode === 'kart' && activeKart) {
      const spec = activeKart.kartData;
      const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
      playerState.steer += (steerInput - playerState.steer) * Math.min(1, 0.2 * step);

      if (input.accel) {
        playerState.speed += spec.accel * step;
      } else if (input.brake) {
        playerState.speed -= spec.brake * step;
      }

      // 감속(마찰력) & 카트별 최고속도 제한
      playerState.speed *= Math.pow(0.968, step);
      if (playerState.speed > spec.maxSpeed) playerState.speed = spec.maxSpeed;
      if (playerState.speed < -spec.maxSpeed * 0.42) playerState.speed = -spec.maxSpeed * 0.42;
      if (Math.abs(playerState.speed) < 0.01 && !input.accel && !input.brake) playerState.speed = 0;

      const speedRatio = Math.min(Math.abs(playerState.speed) / Math.max(1, spec.maxSpeed), 1);
      const turnPower = (spec.turnRate * 0.65 + speedRatio * spec.turnRate * 0.55) * step;
      const reverseFlip = playerState.speed < -0.12 ? -1 : 1;
      playerState.angle += playerState.steer * turnPower * reverseFlip;

      playerState.x += Math.sin(playerState.angle) * playerState.speed * step;
      playerState.z += Math.cos(playerState.angle) * playerState.speed * step;

      playerState.x = Math.max(-158, Math.min(158, playerState.x));
      playerState.z = Math.max(-52, Math.min(138, playerState.z));

      // 탑승 중인 실체 카트 직접 이동
      activeKart.x = playerState.x;
      activeKart.z = playerState.z;
      activeKart.angle = playerState.angle;
      activeKart.mesh.position.set(activeKart.x, 0, activeKart.z);
      activeKart.mesh.rotation.y = activeKart.angle;

      // 조향 비주얼
      activeKart.mesh.userData.frontWheels.forEach(w => {
        w.rotation.y = playerState.steer * 0.45;
      });
      activeKart.mesh.userData.steerWheel.rotation.z = playerState.steer * 0.6;
      activeKart.rider.userData.head.rotation.y = playerState.steer * 0.32;

      // 배기구 연기
      if (input.accel) {
        exhaustTimer += dt;
        if (exhaustTimer > 0.08) {
          exhaustTimer = 0;
          spawnExhaust(activeKart.x, activeKart.z, activeKart.angle, spec.visualTier === 'scrap');
        }
      }

      const kmh = Math.round(Math.abs(playerState.speed) * 55);
      callbacks.onSpeedUpdate(kmh, Math.round(spec.maxSpeed * 55));
    }

    // 배기구 파티클 갱신
    for (let i = exhaustParticles.length - 1; i >= 0; i--) {
      const p = exhaustParticles[i];
      p.life -= 0.032 * step;
      p.mesh.position.y += 0.16 * step;
      p.mesh.scale.addScalar(0.04 * step);
      p.mesh.material.opacity = Math.max(0, p.life * 0.6);
      if (p.life <= 0) {
        plazaScene.remove(p.mesh);
        p.mesh.material.dispose();
        exhaustParticles.splice(i, 1);
      }
    }

    // 카메라 추적
    let targetCamX, targetCamY, targetCamZ, lookX, lookY, lookZ;
    if (playerState.mode === 'avatar') {
      // 도보: 아늑한 마이룸 3인칭 시점
      targetCamX = playerState.x;
      targetCamY = 40;
      targetCamZ = playerState.z + 50;
      lookX = playerState.x;
      lookY = 9;
      lookZ = playerState.z - 5;
    } else {
      // 카트 탑승: 기존보다 높고 아래를 내려다보는 탑뷰 성향의 레이싱 시점
      const backDist = 34 + Math.abs(playerState.speed) * 1.8;
      targetCamX = playerState.x - Math.sin(playerState.angle) * backDist;
      targetCamY = 38;
      targetCamZ = playerState.z - Math.cos(playerState.angle) * backDist;
      lookX = playerState.x + Math.sin(playerState.angle) * 13;
      lookY = 5;
      lookZ = playerState.z + Math.cos(playerState.angle) * 13;
    }

    const camLerp = Math.min(1, 0.1 * step);
    plazaCamera.position.x += (targetCamX - plazaCamera.position.x) * camLerp;
    plazaCamera.position.y += (targetCamY - plazaCamera.position.y) * camLerp;
    plazaCamera.position.z += (targetCamZ - plazaCamera.position.z) * camLerp;
    camLookTarget.lerp(new THREE.Vector3(lookX, lookY, lookZ), Math.min(1, 0.14 * step));
    plazaCamera.lookAt(camLookTarget);

    // 닉네임 2D 투영 좌표 전달
    const anchorPos = new THREE.Vector3(playerState.x, 24, playerState.z);
    anchorPos.project(plazaCamera);
    callbacks.onNameTagPosition(anchorPos);

    renderer.render(plazaScene, plazaCamera);
  }

  function handleResize(w, h) {
    studioCamera.aspect = w / h;
    studioCamera.updateProjectionMatrix();
    plazaCamera.aspect = w / h;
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
