import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

// v3: 20:9 세로 스마트폰에서도 망원 확대 착시 없이 자연스러운 가로 화각(표준 ~60° / 0.6x ~74°) 확보
export function computeResponsiveFov(aspect, isWideMode = false) {
  if (aspect >= 1.0) {
    return isWideMode ? 76 : 62;
  }
  const targetHFovDeg = isWideMode ? 78 : 62;
  const hRad = THREE.MathUtils.degToRad(targetHFovDeg);
  const vRad = 2 * Math.atan(Math.tan(hRad / 2) / Math.max(0.44, aspect));
  const vDeg = THREE.MathUtils.radToDeg(vRad);
  return THREE.MathUtils.clamp(vDeg, isWideMode ? 80 : 68, isWideMode ? 114 : 102);
}

export function createPlayerControls({ camera, canvas, colliders, isModalOpen, onInteract, onShortcut }) {
  const EYE_HEIGHT = 1.60;
  const MOVE_SPEED = 2.35;
  const PLAYER_RADIUS = 0.21;

  const START_POS = { x: 4.65, z: 4.95, yaw: Math.PI * 0.44, pitch: -0.04 };
  const state = { x: START_POS.x, z: START_POS.z, yaw: START_POS.yaw, pitch: START_POS.pitch, bobPhase: 0 };

  camera.rotation.order = "YXZ";

  function syncCamera() {
    const bobOffset = Math.sin(state.bobPhase) * 0.015;
    camera.position.set(state.x, EYE_HEIGHT + bobOffset, state.z);
    camera.rotation.set(state.pitch, state.yaw, 0, "YXZ");
  }

  function resetToEntrance() {
    state.x = START_POS.x;
    state.z = START_POS.z;
    state.yaw = START_POS.yaw;
    state.pitch = START_POS.pitch;
    state.bobPhase = 0;
    syncCamera();
  }
  resetToEntrance();

  function collidesAt(nx, nz) {
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (b.disabled) continue;
      const cx = Math.max(b.minX, Math.min(nx, b.maxX));
      const cz = Math.max(b.minZ, Math.min(nz, b.maxZ));
      const dx = nx - cx;
      const dz = nz - cz;
      if (dx * dx + dz * dz < PLAYER_RADIUS * PLAYER_RADIUS) return true;
    }
    return false;
  }

  const keys = {};
  window.addEventListener("keydown", (e) => {
    if (e.code === "Escape") { if (onShortcut) onShortcut("escape"); return; }
    if (isModalOpen()) return;
    keys[e.code] = true;
    if (e.code === "KeyE" && onInteract) onInteract();
    if (e.code === "KeyC" && onShortcut) onShortcut("curtain");
    if (e.code === "KeyL" && onShortcut) onShortcut("lights");
    if (e.code === "KeyM" && onShortcut) onShortcut("preset");
    if (e.code === "KeyV" && onShortcut) onShortcut("fov");
  });
  window.addEventListener("keyup", (e) => { keys[e.code] = false; });

  const joyBase = document.getElementById("joy-base");
  const joyKnob = document.getElementById("joy-knob");
  const joy = { active: false, id: null, vx: 0, vy: 0 };

  function updateJoyVisual(dx, dy) {
    if (!joyKnob) return;
    joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }

  if (joyBase) {
    const handleJoyMove = (e) => {
      if (!joy.active || e.pointerId !== joy.id) return;
      const rect = joyBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.36;
      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
      joy.vx = dx / maxR;
      joy.vy = dy / maxR;
      updateJoyVisual(dx, dy);
    };
    const endJoy = (e) => {
      if (e.pointerId !== joy.id) return;
      joy.active = false; joy.id = null; joy.vx = 0; joy.vy = 0;
      updateJoyVisual(0, 0);
    };
    joyBase.addEventListener("pointerdown", (e) => {
      if (isModalOpen()) return;
      e.stopPropagation();
      joy.active = true; joy.id = e.pointerId;
      joyBase.setPointerCapture(e.pointerId);
      handleJoyMove(e);
    });
    joyBase.addEventListener("pointermove", handleJoyMove);
    joyBase.addEventListener("pointerup", endJoy);
    joyBase.addEventListener("pointercancel", endJoy);
  }

  const look = { active: false, id: null, lastX: 0, lastY: 0, startX: 0, startY: 0, startT: 0 };
  canvas.addEventListener("pointerdown", (e) => {
    if (isModalOpen()) return;
    if (document.pointerLockElement === canvas) { if (e.button === 0 && onInteract) onInteract(); return; }
    look.active = true; look.id = e.pointerId;
    look.lastX = look.startX = e.clientX; look.lastY = look.startY = e.clientY;
    look.startT = performance.now();
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (isModalOpen()) return;
    if (document.pointerLockElement === canvas) {
      state.yaw -= e.movementX * 0.0022;
      state.pitch = THREE.MathUtils.clamp(state.pitch - e.movementY * 0.0022, -1.22, 1.18);
      return;
    }
    if (!look.active || e.pointerId !== look.id) return;
    const dx = e.clientX - look.lastX;
    const dy = e.clientY - look.lastY;
    look.lastX = e.clientX; look.lastY = e.clientY;
    const sens = e.pointerType === "touch" ? 0.0046 : 0.0032;
    state.yaw -= dx * sens;
    state.pitch = THREE.MathUtils.clamp(state.pitch - dy * sens, -1.22, 1.18);
  });

  const endLook = (e) => {
    if (!look.active || e.pointerId !== look.id) return;
    const moved = Math.hypot(e.clientX - look.startX, e.clientY - look.startY);
    const elapsed = performance.now() - look.startT;
    look.active = false; look.id = null;
    if (moved < 9 && elapsed < 280 && !isModalOpen() && onInteract) onInteract();
  };
  canvas.addEventListener("pointerup", endLook);
  canvas.addEventListener("pointercancel", endLook);

  canvas.addEventListener("dblclick", () => {
    if (isModalOpen()) return;
    if (canvas.requestPointerLock && document.pointerLockElement !== canvas) canvas.requestPointerLock();
  });

  const posReadout = document.getElementById("pos-readout");
  const zoneLabel = document.getElementById("zone-sub-label");
  function update(dt) {
    if (!isModalOpen()) {
      let forward = 0, strafe = 0;
      if (keys["KeyW"] || keys["ArrowUp"]) forward += 1;
      if (keys["KeyS"] || keys["ArrowDown"]) forward -= 1;
      if (keys["KeyD"] || keys["ArrowRight"]) strafe += 1;
      if (keys["KeyA"] || keys["ArrowLeft"]) strafe -= 1;
      if (joy.active) { forward -= joy.vy; strafe += joy.vx; }

      const len = Math.hypot(forward, strafe);
      if (len > 0.04) {
        if (len > 1) { forward /= len; strafe /= len; }
        const fx = -Math.sin(state.yaw), fz = -Math.cos(state.yaw);
        const rx = Math.cos(state.yaw), rz = -Math.sin(state.yaw);
        const step = MOVE_SPEED * dt;
        const dx = (fx * forward + rx * strafe) * step;
        const dz = (fz * forward + rz * strafe) * step;
        if (!collidesAt(state.x + dx, state.z)) state.x += dx;
        if (!collidesAt(state.x, state.z + dz)) state.z += dz;
        state.bobPhase += dt * 8.5 * Math.min(1, len);
      }
    }
    syncCamera();
    if (posReadout) posReadout.textContent = `X: ${state.x.toFixed(1)} · Z: ${state.z.toFixed(1)}`;
    if (zoneLabel) {
      if (state.x > 80.0) {
        zoneLabel.textContent = state.x < 122.0 ? "ZONE 7 · 1F 엘리베이터 홀" : "ZONE 7 · 1F 그랜드 로비";
      } else if (state.x > 8.35) {
        if (state.x > 10.58) {
          zoneLabel.textContent = state.z < 15.0 ? "ZONE 6 · 직원 비상계단실" : (state.z > 45.0 ? "ZONE 6 · 남측 화물·서비스 홀" : "ZONE 6 · 34F 엘리베이터 홀");
        } else {
          zoneLabel.textContent = "ZONE 6 · 34층 복도";
        }
      } else if (state.x > 5.52) {
        zoneLabel.textContent = state.z < 3.4 ? "ZONE 5 · 메인 욕실" : (state.z >= 5.75 ? "ZONE 4 · 게스트 화장실" : "ZONE 3 · 현관 복도");
      } else {
        zoneLabel.textContent = state.z < -0.11 ? "ZONE 2 · 침실" : "ZONE 1 · 메인룸";
      }
    }
  }

  function teleportTo(x, z, yaw = 0, pitch = -0.02) {
    state.x = x;
    state.z = z;
    state.yaw = yaw;
    state.pitch = pitch;
    state.bobPhase = 0;
    syncCamera();
  }

  return { update, resetToEntrance, teleportTo, state };
}
