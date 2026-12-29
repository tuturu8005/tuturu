// OPERATION NORN — First-Person Walking Controls, Verified Real-OSM Viewpoints & DSLR Photo Mode
// Supports PC (WASD/Arrows + Mouse Drag / PointerLock) and Mobile (Left Virtual Stick + Right Touch Look).
import * as THREE from "three";

// All 5 viewpoints verified clear on real OSM sidewalks/plazas matching iconic Lotte Hotel Seoul angles!
export const VIEWPOINTS = {
  hotel: {
    label: "더그랜드롯데 정문",
    x: 44.0,
    z: -99.0,
    yaw: 0,
    pitch: 0.39,
  },
  euljiro: {
    label: "포르테코셰 · 을지로",
    x: -26.5,
    z: -37.6,
    yaw: 0,
    pitch: 0.21,
  },
  crosswalk: {
    label: "을지로1가 사거리",
    x: 121.5,
    z: -94.5,
    yaw: 0,
    pitch: 0.24,
  },
  hwangudan: {
    label: "환구단 전통정원",
    x: -136.0,
    z: 48.0,
    yaw: 0,
    pitch: 0.15,
  },
  myeongdong: {
    label: "명동 네온거리",
    x: 142.0,
    z: 40.0,
    yaw: 0,
    pitch: 0.09,
  },
};

function yawPitchToward(fromX, fromZ, toX, toZ, pitch = 0.10) {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const yaw = Math.atan2(-dx, -dz);
  return { yaw, pitch };
}

// Landmark-locked real Seoul sightlines (all clear of traffic lanes & columns):
// 1. hotel: north sidewalk plaza across Euljiro looking SW at BOTH full Lotte Hotel pinstriped towers + LOTTE HOTEL crown + sandstone podium + golden trees!
Object.assign(VIEWPOINTS.hotel, yawPitchToward(44.0, -99.0, -16.0, 4.0, 0.39));
// 2. euljiro: standing on Lotte Hotel driveway outside Porte-Cochère overhang looking ENE down Euljiro at Hana Bank HQ + DOUZONE + Euljiro skyline (wiki_1 angle!)
Object.assign(VIEWPOINTS.euljiro, yawPitchToward(-26.5, -37.6, 95.0, -92.0, 0.21));
// 3. crosswalk: Euljiro 1-ga NE sidewalk corner (clear of ped signal pole) looking SW at Lotte Dept Store + Lotte Hotel twin towers + President Hotel + DOUZONE (wiki_0 angle!)
Object.assign(VIEWPOINTS.crosswalk, yawPitchToward(121.5, -94.5, -12.0, 4.0, 0.24));
// 4. hwangudan: Hwangudan Altar framed by pinstriped Lotte Hotel & Westin Josun
Object.assign(VIEWPOINTS.hwangudan, yawPitchToward(-136.0, 48.0, -114.0, 30.0, 0.15));
// 5. myeongdong: Namdaemun-ro / Myeongdong neon street corridor
Object.assign(VIEWPOINTS.myeongdong, yawPitchToward(142.0, 40.0, 122.0, -45.0, 0.09));

export function createControlsAndPhoto(
  camera,
  canvas,
  mapRt,
  { audio, onToast, onPhotoToggle, onRenderBeforeCapture } = {}
) {
  const EYE_HEIGHT = 1.66;
  const pos = new THREE.Vector3(VIEWPOINTS.hotel.x, mapRt.groundY(VIEWPOINTS.hotel.x, VIEWPOINTS.hotel.z) + EYE_HEIGHT, VIEWPOINTS.hotel.z);
  let yaw = VIEWPOINTS.hotel.yaw;
  let pitch = VIEWPOINTS.hotel.pitch;
  let active = false;
  let photoMode = false;
  let focalMm = 35;

  const keys = new Set();
  let dragging = false;
  let lastPointerX = 0, lastPointerY = 0;

  // Mobile dual-touch state
  let lookTouchId = null;
  let lookLastX = 0, lookLastY = 0;
  let stickTouchId = null;
  let stickX = 0, stickY = 0;

  let stepDist = 0;
  let walkBob = 0;
  let moveSpeedCur = 0;

  const euler = new THREE.Euler(0, 0, 0, "YXZ");

  function syncCamera(bobY = 0) {
    euler.set(pitch, yaw, 0, "YXZ");
    camera.quaternion.setFromEuler(euler);
    camera.position.set(pos.x, pos.y + bobY, pos.z);
  }

  function teleport(id) {
    const vp = VIEWPOINTS[id];
    if (!vp) return;
    pos.x = vp.x;
    pos.z = vp.z;
    pos.y = mapRt.groundY(pos.x, pos.z) + EYE_HEIGHT;
    yaw = vp.yaw;
    pitch = vp.pitch;
    syncCamera(0);
    document.querySelectorAll("[data-vp]").forEach((b) => b.classList.toggle("active", b.dataset.vp === id));
    if (onToast) onToast(`시점 이동 · ${vp.label}`);
  }

  function setFocalLength(mm) {
    focalMm = mm;
    // Full-frame 35mm sensor vertical height = 24mm => vFOV = 2 * atan(12 / focalMm)
    camera.fov = (2 * Math.atan(12 / focalMm) * 180) / Math.PI;
    camera.updateProjectionMatrix();
  }

  function setPhotoMode(flag) {
    photoMode = !!flag;
    if (!photoMode) {
      camera.fov = 64;
      camera.updateProjectionMatrix();
    } else {
      setFocalLength(focalMm);
    }
    if (onPhotoToggle) onPhotoToggle(photoMode);
  }

  function capturePhoto(snap) {
    if (audio) audio.playShutter();
    if (onRenderBeforeCapture) onRenderBeforeCapture();

    const w = canvas.width, h = canvas.height;
    const out = document.createElement("canvas");
    out.width = w; out.height = h;
    const ctx = out.getContext("2d");
    ctx.drawImage(canvas, 0, 0, w, h);

    // Subtle DSLR EXIF film watermark strip at bottom
    const barH = Math.max(44, Math.round(h * 0.055));
    const grad = ctx.createLinearGradient(0, h - barH * 1.5, 0, h);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(6,10,18,0.72)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, h - barH * 1.5, w, barH * 1.5);

    const fontPx = Math.max(13, Math.round(h * 0.017));
    ctx.font = `600 ${fontPx}px "Noto Sans KR", monospace, sans-serif`;
    ctx.fillStyle = "rgba(248, 250, 252, 0.92)";
    ctx.textBaseline = "bottom";
    ctx.textAlign = "left";
    ctx.fillText(
      `OPERATION NORN · SOGONG-DONG SEOUL  |  ${snap.kst.dateText} ${snap.kst.timeText} KST`,
      Math.round(w * 0.025),
      h - Math.round(barH * 0.28)
    );
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(251, 191, 36, 0.92)";
    ctx.fillText(
      `${focalMm}mm  ${snap.season.label}  ${snap.season.estTempC}°C`,
      w - Math.round(w * 0.025),
      h - Math.round(barH * 0.28)
    );

    try {
      const a = document.createElement("a");
      a.download = `operation-norn_${snap.kst.year}${String(snap.kst.month).padStart(2, "0")}${String(snap.kst.day).padStart(2, "0")}_${String(snap.kst.hour).padStart(2, "0")}${String(snap.kst.minute).padStart(2, "0")}.png`;
      a.href = out.toDataURL("image/png");
      a.click();
      if (onToast) onToast("📸 사진이 저장되었습니다 (KST EXIF 기록)");
    } catch (_) {
      if (onToast) onToast("📸 셔터 캡처 완료");
    }
  }

  // ---- Keyboard Events ----
  window.addEventListener("keydown", (e) => {
    if (!active) return;
    keys.add(e.code);
    if (e.code === "KeyP") setPhotoMode(!photoMode);
    if (e.code === "Digit1") teleport("hotel");
    if (e.code === "Digit2") teleport("euljiro");
    if (e.code === "Digit3") teleport("crosswalk");
    if (e.code === "Digit4") teleport("hwangudan");
    if (e.code === "Digit5") teleport("myeongdong");
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => keys.clear());

  // ---- Mouse Look (Drag on Canvas) ----
  canvas.addEventListener("pointerdown", (e) => {
    if (!active || e.pointerType === "touch") return;
    dragging = true;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!active || !dragging || e.pointerType === "touch") return;
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    yaw -= dx * 0.0038;
    pitch = Math.max(-1.05, Math.min(1.22, pitch - dy * 0.0032));
  });
  const endDrag = () => { dragging = false; };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  // ---- Mobile Touch Look (right side / anywhere outside stick) ----
  canvas.addEventListener("touchstart", (e) => {
    if (!active) return;
    for (const t of e.changedTouches) {
      if (lookTouchId === null && t.identifier !== stickTouchId) {
        lookTouchId = t.identifier;
        lookLastX = t.clientX;
        lookLastY = t.clientY;
      }
    }
  }, { passive: true });
  canvas.addEventListener("touchmove", (e) => {
    if (!active || lookTouchId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier === lookTouchId) {
        const dx = t.clientX - lookLastX;
        const dy = t.clientY - lookLastY;
        lookLastX = t.clientX;
        lookLastY = t.clientY;
        yaw -= dx * 0.0048;
        pitch = Math.max(-1.05, Math.min(1.22, pitch - dy * 0.0040));
      }
    }
  }, { passive: true });
  const endTouchLook = (e) => {
    for (const t of e.changedTouches) if (t.identifier === lookTouchId) lookTouchId = null;
  };
  canvas.addEventListener("touchend", endTouchLook, { passive: true });
  canvas.addEventListener("touchcancel", endTouchLook, { passive: true });

  // ---- Mobile Virtual Joystick Binder ----
  function bindJoystick(baseEl, knobEl) {
    if (!baseEl || !knobEl) return;
    const maxR = 42;
    const updateStick = (clientX, clientY) => {
      const rect = baseEl.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      let dx = clientX - cx, dy = clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
      knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
      stickX = dx / maxR;
      stickY = dy / maxR;
    };
    baseEl.addEventListener("touchstart", (e) => {
      e.stopPropagation();
      const t = e.changedTouches[0];
      stickTouchId = t.identifier;
      updateStick(t.clientX, t.clientY);
    }, { passive: true });
    baseEl.addEventListener("touchmove", (e) => {
      e.stopPropagation();
      for (const t of e.changedTouches) {
        if (t.identifier === stickTouchId) updateStick(t.clientX, t.clientY);
      }
    }, { passive: true });
    const reset = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === stickTouchId) {
          stickTouchId = null;
          stickX = 0; stickY = 0;
          knobEl.style.transform = "translate(0px, 0px)";
        }
      }
    };
    baseEl.addEventListener("touchend", reset, { passive: true });
    baseEl.addEventListener("touchcancel", reset, { passive: true });
  }

  function update(dt) {
    let fwd = 0, right = 0;
    if (active) {
      if (keys.has("KeyW") || keys.has("ArrowUp")) fwd += 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) fwd -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) right += 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) right -= 1;

      if (Math.hypot(stickX, stickY) > 0.14) {
        right += stickX;
        fwd -= stickY;
      }
    }

    const mag = Math.hypot(fwd, right);
    const sprinting = keys.has("ShiftLeft") || keys.has("ShiftRight") || mag > 0.92;
    const baseSpeed = sprinting ? 6.4 : 3.7;
    const targetSpeed = mag > 0.01 ? baseSpeed * Math.min(1, mag) : 0;
    moveSpeedCur += (targetSpeed - moveSpeedCur) * Math.min(1, dt * 10);

    if (mag > 0.01) {
      const nf = fwd / Math.max(1, mag);
      const nr = right / Math.max(1, mag);
      const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
      const vx = (-sinY * nf + cosY * nr) * moveSpeedCur * dt;
      const vz = (-cosY * nf - sinY * nr) * moveSpeedCur * dt;
      pos.x += vx;
      pos.z += vz;
      mapRt.resolvePlayerCollision(pos, 0.55);

      const step = Math.hypot(vx, vz);
      stepDist += step;
      walkBob += step * 2.55;
      if (stepDist > (sprinting ? 1.85 : 1.55)) {
        stepDist = 0;
        if (audio) audio.playFootstep(mapRt.getSurfaceTypeAt(pos.x, pos.z), sprinting);
      }
    } else {
      walkBob *= 0.9;
    }

    const targetY = mapRt.groundY(pos.x, pos.z) + EYE_HEIGHT;
    pos.y += (targetY - pos.y) * Math.min(1, dt * 14);

    const bobOffset = moveSpeedCur > 0.3 && !photoMode ? Math.sin(walkBob) * 0.036 : 0;
    syncCamera(bobOffset);
  }

  syncCamera(0);

  return {
    update,
    teleport,
    setActive: (v) => { active = !!v; },
    setPhotoMode,
    isPhotoMode: () => photoMode,
    setFocalLength,
    capturePhoto,
    bindJoystick,
    getPosition: () => pos,
    getYaw: () => yaw,
    getPitch: () => pitch,
    setPose: (x, z, newYaw, newPitch) => {
      pos.x = x; pos.z = z;
      pos.y = mapRt.groundY(x, z) + EYE_HEIGHT;
      yaw = newYaw; pitch = newPitch;
      syncCamera(0);
    },
  };
}
