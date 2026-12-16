import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

export const LOOP_DURATION_SEC = 20.0;
export const MAX_LOOPS = 4;
const SAMPLE_STEP_SEC = 0.12; // ~167 keyframes per 20s loop -> ultra-compact for RTDB!

// 홀로그램 3D 아바타 (플레이어 본인, 과거 잔상 클론, 라이벌 공용!)
export function createParadoxAvatar({ colorHex = 0x38bdf8, isGhost = false, ghostOpacity = 0.56 } = {}) {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: isGhost ? 0.55 : 0.26,
    roughness: 0.35,
    metalness: 0.35,
    transparent: isGhost,
    opacity: isGhost ? ghostOpacity : 1.0
  });
  const wireMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    wireframe: true,
    transparent: true,
    opacity: isGhost ? 0.55 : 0.20
  });
  const visorMat = new THREE.MeshBasicMaterial({ color: isGhost ? 0xffffff : 0xfef08a });

  const rig = new THREE.Group();
  root.add(rig);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.56, 0.22), bodyMat);
  torso.position.set(0, 1.04, 0);
  rig.add(torso);

  const headG = new THREE.Group();
  headG.position.set(0, 1.46, 0);
  rig.add(headG);
  headG.add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), bodyMat));
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.03), visorMat);
  visor.position.set(0, 0.02, -0.13);
  headG.add(visor);

  const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.12), bodyMat);
  lArm.position.set(-0.28, 1.02, 0);
  const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.12), bodyMat);
  rArm.position.set(0.28, 1.02, 0);
  const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.76, 0.15), bodyMat);
  lLeg.position.set(-0.11, 0.38, 0);
  const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.76, 0.15), bodyMat);
  rLeg.position.set(0.11, 0.38, 0);
  rig.add(lArm, rArm, lLeg, rLeg);

  // 과거 잔상 전용 글리치 외곽 링 + 와이어프레임
  if (isGhost) {
    const shell = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.68, 0.34), wireMat);
    shell.position.set(0, 0.86, 0);
    rig.add(shell);
    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.36, 20),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.04;
    rig.add(baseRing);
    root.userData.baseRing = baseRing;
  }

  root.userData.parts = { rig, headG, lArm, rArm, lLeg, rLeg };
  return root;
}

export function animateParadoxAvatar(model, walkPhase, isMoving, elapsed = 0) {
  const p = model.userData.parts;
  if (!p) return;
  const sw = isMoving ? Math.sin(walkPhase) * 0.65 : 0;
  p.lArm.rotation.x = -sw;
  p.rArm.rotation.x = sw;
  p.lLeg.rotation.x = sw;
  p.rLeg.rotation.x = -sw;
  p.rig.position.y = isMoving ? Math.abs(Math.sin(walkPhase)) * 0.04 : 0;
  if (model.userData.baseRing) {
    model.userData.baseRing.rotation.z = elapsed * 2.2;
  }
}

// =========================================================================
// ★ 타임루프 레코더 & 3D 잔상 클론 매니저 ★
//   - 현재 루프의 [이동/점프/회전 + 액션(HUD 투척·발판 설치·엘베 호출)]을 기록
//   - 다음 루프가 되면 과거의 모든 기록이 실제 3D 잔상 클론으로 동시 재생됨!
// =========================================================================
export function createTimeLoopManager(scene) {
  let myFrames = [];
  let myEvents = [];
  let lastSampleT = -1;

  // clones: [{ id, ownerId, nick, isMine, loopIdx, frames, events, firedEvIdx, mesh, x, y, z, yaw, alive, walkPhase }]
  const clones = [];

  function resetRecording() {
    myFrames = [];
    myEvents = [];
    lastSampleT = -1;
  }

  function recordFrame(loopSec, x, y, z, yaw) {
    if (loopSec - lastSampleT < SAMPLE_STEP_SEC && myFrames.length > 0) return;
    lastSampleT = loopSec;
    myFrames.push([
      +loopSec.toFixed(2),
      +x.toFixed(2),
      +y.toFixed(2),
      +z.toFixed(2),
      +yaw.toFixed(2)
    ]);
  }

  function recordAction(loopSec, ev) {
    myEvents.push({ t: +loopSec.toFixed(2), ...ev });
  }

  function exportRecording() {
    return { frames: myFrames, events: myEvents };
  }

  function addClone({ id, ownerId, nick, isMine, loopIdx, frames, events }) {
    if (!frames || frames.length < 2) return;
    // 중복 방지
    const existingIdx = clones.findIndex((c) => c.id === id);
    if (existingIdx >= 0) {
      scene.remove(clones[existingIdx].mesh);
      clones.splice(existingIdx, 1);
    }
    const colorHex = isMine ? 0x22d3ee : 0xf43f5e;
    const mesh = createParadoxAvatar({ colorHex, isGhost: true, ghostOpacity: 0.56 });
    scene.add(mesh);
    clones.push({
      id,
      ownerId,
      nick,
      isMine,
      loopIdx,
      frames,
      events: events || [],
      firedEvIdx: 0,
      mesh,
      x: frames[0][1],
      y: frames[0][2],
      z: frames[0][3],
      yaw: frames[0][4],
      alive: true,
      walkPhase: 0
    });
  }

  function rewindAllClones() {
    clones.forEach((c) => {
      c.alive = true;
      c.firedEvIdx = 0;
      c.walkPhase = 0;
      if (c.frames.length > 0) {
        c.x = c.frames[0][1];
        c.y = c.frames[0][2];
        c.z = c.frames[0][3];
        c.yaw = c.frames[0][4];
      }
      c.mesh.visible = true;
    });
  }

  function clearAll() {
    clones.forEach((c) => scene.remove(c.mesh));
    clones.length = 0;
    resetRecording();
  }

  function shatterClone(cloneId) {
    const c = clones.find((x) => x.id === cloneId);
    if (!c || !c.alive) return null;
    c.alive = false;
    c.mesh.visible = false;
    return c;
  }

  function updateClones(loopSec, dt, elapsed, camFloor1F, onCloneAction) {
    for (let i = 0; i < clones.length; i++) {
      const c = clones[i];
      if (!c.alive) { c.mesh.visible = false; continue; }

      const fr = c.frames;
      // 현재 loopSec에 해당하는 키프레임 보간!
      let idx = 0;
      while (idx < fr.length - 2 && fr[idx + 1][0] <= loopSec) idx++;
      const a = fr[idx];
      const b = fr[Math.min(fr.length - 1, idx + 1)];
      const span = Math.max(0.001, b[0] - a[0]);
      const k = Math.max(0, Math.min(1, (loopSec - a[0]) / span));

      const prevX = c.x, prevZ = c.z;
      // 층 전환(34F<->1F 100m 점프) 시 즉시 스냅!
      if (Math.abs(b[1] - a[1]) > 20) {
        c.x = k < 0.5 ? a[1] : b[1];
        c.y = k < 0.5 ? a[2] : b[2];
        c.z = k < 0.5 ? a[3] : b[3];
      } else {
        c.x = a[1] + (b[1] - a[1]) * k;
        c.y = a[2] + (b[2] - a[2]) * k;
        c.z = a[3] + (b[3] - a[3]) * k;
      }
      c.yaw = a[4] + (b[4] - a[4]) * k;

      const moved = Math.hypot(c.x - prevX, c.z - prevZ) > 0.012;
      if (moved) c.walkPhase += dt * 11.0;

      const sameFl = (c.x > 80) === camFloor1F;
      c.mesh.visible = sameFl;
      if (sameFl) {
        c.mesh.position.set(c.x, c.y, c.z);
        c.mesh.rotation.y = c.yaw;
        animateParadoxAvatar(c.mesh, c.walkPhase, moved, elapsed);
      }

      // ★ 과거 클론이 그 시각에 했던 행동(HUD 투척 · 발판 깔기 · 엘베 호출)을 실제로 재실행! ★
      while (c.firedEvIdx < c.events.length && c.events[c.firedEvIdx].t <= loopSec) {
        const ev = c.events[c.firedEvIdx++];
        if (onCloneAction) onCloneAction(c, ev);
      }
    }
  }

  return {
    resetRecording,
    recordFrame,
    recordAction,
    exportRecording,
    addClone,
    rewindAllClones,
    clearAll,
    shatterClone,
    updateClones,
    getClones: () => clones
  };
}
