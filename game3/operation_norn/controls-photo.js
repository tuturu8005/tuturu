// OPERATION NORN — Smooth 1st-Person Walking Controls (PC & Mobile) + Cinematic Photo Mode
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
import { WORLD, getSurfaceTypeAt } from "./map-data.js";

const LENS_PRESETS = {
  "24": { fov: 72, label: "24mm" },
  "35": { fov: 54, label: "35mm" },
  "50": { fov: 40, label: "50mm" },
  "85": { fov: 25, label: "85mm" }
};

const FILM_LOOKS = {
  natural: { label: "실사", filter: "none" },
  cinema:  { label: "시네마", filter: "contrast(1.08) saturate(1.12) sepia(0.08)" },
  blue:    { label: "블루아워", filter: "contrast(1.10) saturate(1.14) hue-rotate(-8deg)" },
  noir:    { label: "모노", filter: "grayscale(1) contrast(1.22)" }
};

export const VIEWPOINTS = {
  hotel: {
    name: "을지로 · 롯데호텔 파노라마",
    x: -24.0, z: -15.2, yaw: Math.PI + 0.50, pitch: 0.14
  },
  waterfall: {
    name: "야외 폭포 · 계절 트리 광장",
    x: -17.5, z: 16.5, yaw: Math.PI - 0.36, pitch: 0.12
  },
  crosswalk: {
    name: "을지로 횡단보도 (7번 출구 앞)",
    x: 19.2, z: 15.6, yaw: -0.46, pitch: 0.10
  },
  douzone: {
    name: "더존을지타워 · 롯데정문 광장",
    x: 14.0, z: 21.8, yaw: 0.42, pitch: 0.15
  }
};

export function createControlsAndPhoto(camera, canvas, colliders, { audio, onToast, onPhotoToggle, onRenderBeforeCapture } = {}) {
  let yaw = WORLD.spawn.yaw;
  let pitch = WORLD.spawn.pitch;
  const pos = new THREE.Vector3(WORLD.spawn.x, WORLD.spawn.y, WORLD.spawn.z);
  const vel = new THREE.Vector3();

  // Keyboard state
  const keys = Object.create(null);
  let joyX = 0;
  let joyY = 0;
  let stepAccum = 0;
  let bobPhase = 0;
  let enabled = false;

  // Photo mode state
  let photoActive = false;
  let currentLens = "35";
  let currentLook = "natural";
  let currentEv = 0;
  let showGrid = true;
  let baseFov = 58;

  function applyCameraTransform(bobY = 0) {
    camera.position.set(pos.x, pos.y + bobY, pos.z);
    camera.rotation.order = "YXZ";
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
    camera.rotation.z = 0;
  }

  function teleportTo(key) {
    const vp = VIEWPOINTS[key];
    if (!vp) return;
    pos.x = vp.x;
    pos.z = vp.z;
    const baseY = Math.abs(pos.z) < WORLD.roadHalfW ? 1.56 : 1.56 + WORLD.sidewalkY;
    pos.y = baseY;
    yaw = vp.yaw;
    pitch = vp.pitch;
    applyCameraTransform(0);
    if (onToast) onToast(`📍 ${vp.name} 시점으로 이동했습니다.`);
  }

  // Keyboard bindings
  window.addEventListener("keydown", (e) => {
    if (!enabled) return;
    keys[e.code] = true;
    if (e.code === "KeyP") {
      setPhotoMode(!photoActive);
    } else if (e.code === "Escape" && photoActive) {
      setPhotoMode(false);
    } else if (e.code === "KeyR" && !photoActive) {
      teleportTo("hotel");
    } else if (e.code === "Digit1") teleportTo("hotel");
    else if (e.code === "Digit2") teleportTo("waterfall");
    else if (e.code === "Digit3") teleportTo("crosswalk");
    else if (e.code === "Digit4") teleportTo("douzone");
  });
  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  // Mouse drag look + optional double-click pointer lock on desktop
  let mouseDragging = false;
  let lastMX = 0;
  let lastMY = 0;

  canvas.addEventListener("mousedown", (e) => {
    if (!enabled || e.button !== 0) return;
    mouseDragging = true;
    lastMX = e.clientX;
    lastMY = e.clientY;
  });
  window.addEventListener("mouseup", () => { mouseDragging = false; });
  window.addEventListener("mousemove", (e) => {
    if (!enabled) return;
    if (document.pointerLockElement === canvas) {
      yaw -= e.movementX * 0.0022;
      pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.0020, -1.18, 1.25);
    } else if (mouseDragging) {
      const dx = e.clientX - lastMX;
      const dy = e.clientY - lastMY;
      lastMX = e.clientX;
      lastMY = e.clientY;
      yaw -= dx * 0.0036;
      pitch = THREE.MathUtils.clamp(pitch - dy * 0.0032, -1.18, 1.25);
    }
  });
  canvas.addEventListener("dblclick", () => {
    if (!enabled || photoActive) return;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    else if (canvas.requestPointerLock) canvas.requestPointerLock();
  });

  // Mobile Touch Controls: Left Virtual Joystick + Right Screen Look Drag (Multi-touch safe!)
  const joyZone = document.getElementById("joy-zone");
  const joyKnob = document.getElementById("joy-knob");
  let joyTouchId = null;
  let joyOriginX = 0;
  let joyOriginY = 0;
  let lookTouchId = null;
  let lookLastX = 0;
  let lookLastY = 0;
  const JOY_MAX = 40;

  if (joyZone && joyKnob) {
    joyZone.addEventListener("touchstart", (e) => {
      if (!enabled) return;
      e.preventDefault();
      const t = e.changedTouches[0];
      joyTouchId = t.identifier;
      const rect = joyZone.getBoundingClientRect();
      joyOriginX = rect.left + rect.width / 2;
      joyOriginY = rect.top + rect.height / 2;
      updateJoyFromTouch(t);
    }, { passive: false });

    const updateJoyFromTouch = (t) => {
      const dx = t.clientX - joyOriginX;
      const dy = t.clientY - joyOriginY;
      const d = Math.hypot(dx, dy);
      const clamped = Math.min(d, JOY_MAX);
      const ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * clamped;
      const ky = Math.sin(ang) * clamped;
      joyKnob.style.transform = `translate(${kx}px, ${ky}px)`;
      joyX = kx / JOY_MAX;
      joyY = ky / JOY_MAX;
    };

    window.addEventListener("touchmove", (e) => {
      if (!enabled) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === joyTouchId) {
          updateJoyFromTouch(t);
        } else if (t.identifier === lookTouchId) {
          const dx = t.clientX - lookLastX;
          const dy = t.clientY - lookLastY;
          lookLastX = t.clientX;
          lookLastY = t.clientY;
          yaw -= dx * 0.0046;
          pitch = THREE.MathUtils.clamp(pitch - dy * 0.0040, -1.18, 1.25);
        }
      }
    }, { passive: true });

    const endTouch = (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === joyTouchId) {
          joyTouchId = null;
          joyX = 0;
          joyY = 0;
          joyKnob.style.transform = "translate(0px, 0px)";
        } else if (t.identifier === lookTouchId) {
          lookTouchId = null;
        }
      }
    };
    window.addEventListener("touchend", endTouch);
    window.addEventListener("touchcancel", endTouch);
  }

  canvas.addEventListener("touchstart", (e) => {
    if (!enabled) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier !== joyTouchId && lookTouchId === null) {
        lookTouchId = t.identifier;
        lookLastX = t.clientX;
        lookLastY = t.clientY;
      }
    }
  }, { passive: true });

  // Collision check against AABBs with player radius 0.48m
  function collidesAt(nx, nz) {
    if (nx < WORLD.walkMinX || nx > WORLD.walkMaxX || nz < WORLD.walkMinZ || nz > WORLD.walkMaxZ) {
      return true;
    }
    const r = 0.48;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (nx + r > c.minX && nx - r < c.maxX && nz + r > c.minZ && nz - r < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  function update(dt) {
    if (!enabled) return;

    let fwd = 0;
    let strafe = 0;
    if (keys["KeyW"] || keys["ArrowUp"]) fwd += 1;
    if (keys["KeyS"] || keys["ArrowDown"]) fwd -= 1;
    if (keys["KeyD"] || keys["ArrowRight"]) strafe += 1;
    if (keys["KeyA"] || keys["ArrowLeft"]) strafe -= 1;

    if (Math.abs(joyY) > 0.08) fwd -= joyY;
    if (Math.abs(joyX) > 0.08) strafe += joyX;

    const inputMag = Math.hypot(fwd, strafe);
    if (inputMag > 1) {
      fwd /= inputMag;
      strafe /= inputMag;
    }

    const running = !!(keys["ShiftLeft"] || keys["ShiftRight"]);
    const maxSpeed = photoActive ? 2.4 : (running ? 6.2 : 3.4);

    // Camera forward projected onto XZ plane: (-sin(yaw), -cos(yaw))
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const desiredVx = (-sinY * fwd + cosY * strafe) * maxSpeed;
    const desiredVz = (-cosY * fwd - sinY * strafe) * maxSpeed;

    const damp = Math.min(1, dt * 11);
    vel.x += (desiredVx - vel.x) * damp;
    vel.z += (desiredVz - vel.z) * damp;

    const nextX = pos.x + vel.x * dt;
    const nextZ = pos.z + vel.z * dt;
    if (!collidesAt(nextX, pos.z)) pos.x = nextX;
    if (!collidesAt(pos.x, nextZ)) pos.z = nextZ;

    // Smooth curb height transition (Euljiro asphalt 0.0 <-> Granite sidewalk 0.16)
    const targetEyeY = (Math.abs(pos.z) < WORLD.roadHalfW ? 0.0 : WORLD.sidewalkY) + 1.56;
    pos.y += (targetEyeY - pos.y) * Math.min(1, dt * 14);

    // Gentle head-bob & surface-aware footsteps
    const speed = Math.hypot(vel.x, vel.z);
    let bobY = 0;
    if (speed > 0.35 && !photoActive) {
      const freq = running ? 11.2 : 7.8;
      bobPhase += dt * freq;
      bobY = Math.sin(bobPhase) * (running ? 0.042 : 0.026);
      stepAccum += speed * dt;
      const strideLen = running ? 2.1 : 1.55;
      if (stepAccum >= strideLen) {
        stepAccum = 0;
        if (audio) audio.playFootstep(getSurfaceTypeAt(pos.x, pos.z), running);
      }
    }

    applyCameraTransform(bobY);
  }

  // =========================================================================
  // CINEMATIC PHOTO MODE (24/35/50/85mm, Exposure EV, 4 Film Looks, PNG + KST Watermark)
  // =========================================================================
  function setPhotoMode(active) {
    photoActive = !!active;
    if (photoActive && document.pointerLockElement === canvas) {
      document.exitPointerLock();
    }
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    if (photoActive) {
      const preset = LENS_PRESETS[currentLens] || LENS_PRESETS["35"];
      camera.fov = aspect < 1 ? Math.min(92, preset.fov * 1.24) : preset.fov;
      canvas.style.filter = FILM_LOOKS[currentLook].filter;
    } else {
      camera.fov = aspect < 1 ? Math.min(76, baseFov * 1.18) : baseFov;
      canvas.style.filter = "none";
    }
    camera.updateProjectionMatrix();
    if (onPhotoToggle) onPhotoToggle(photoActive);
  }

  function setLens(lensKey) {
    if (!LENS_PRESETS[lensKey]) return;
    currentLens = lensKey;
    if (photoActive) setPhotoMode(true);
  }

  function setFilmLook(lookKey) {
    if (!FILM_LOOKS[lookKey]) return;
    currentLook = lookKey;
    if (photoActive) canvas.style.filter = FILM_LOOKS[currentLook].filter;
  }

  function setExposureOffset(ev) {
    currentEv = THREE.MathUtils.clamp(ev, -0.8, 0.8);
  }

  function toggleGrid() {
    showGrid = !showGrid;
    return showGrid;
  }

  function captureSnapshot(snap) {
    if (audio) audio.playShutter();
    if (onRenderBeforeCapture) onRenderBeforeCapture();

    const w = canvas.width;
    const h = canvas.height;
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const ctx = out.getContext("2d");

    // Bake active film color grading directly into PNG
    ctx.filter = FILM_LOOKS[currentLook].filter;
    ctx.drawImage(canvas, 0, 0, w, h);
    ctx.filter = "none";

    // Subtle film vignette + authentic KST Seoul timestamp watermark
    const vGrad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72);
    vGrad.addColorStop(0, "rgba(0,0,0,0)");
    vGrad.addColorStop(1, "rgba(0,0,0,0.34)");
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, w, h);

    const fontSize = Math.max(13, Math.round(Math.min(w, h) * 0.022));
    const pad = Math.round(fontSize * 1.1);
    ctx.fillStyle = "rgba(8, 12, 20, 0.52)";
    ctx.fillRect(0, h - fontSize * 2.5, w, fontSize * 2.5);

    ctx.font = `700 ${fontSize}px monospace`;
    ctx.fillStyle = "#fbbf24";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(
      `OPERATION NORN · SEOUL EULJIRO 30 · ${LENS_PRESETS[currentLens].label}`,
      pad,
      h - fontSize * 1.25
    );

    ctx.textAlign = "right";
    ctx.fillStyle = "#f8fafc";
    ctx.fillText(
      `${snap.kst.dateEnText} ${snap.kst.timeText} KST · ${snap.season.label}`,
      w - pad,
      h - fontSize * 1.25
    );

    // Flash animation
    const flash = document.getElementById("photo-flash");
    if (flash) {
      flash.classList.add("flash");
      setTimeout(() => flash.classList.remove("flash"), 210);
    }

    const link = document.createElement("a");
    const stamp = `${snap.kst.year}${String(snap.kst.month).padStart(2, "0")}${String(snap.kst.day).padStart(2, "0")}_${String(snap.kst.hour).padStart(2, "0")}${String(snap.kst.minute).padStart(2, "0")}${String(snap.kst.second).padStart(2, "0")}`;
    link.download = `OPERATION_NORN_Seoul_${stamp}_KST.png`;
    link.href = out.toDataURL("image/png");
    link.click();

    if (onToast) onToast(`📸 서울 ${snap.kst.timeText} KST 스냅샷이 저장되었습니다!`);
  }

  function syncAspectFov() {
    setPhotoMode(photoActive);
  }

  applyCameraTransform(0);

  return {
    pos,
    getYaw: () => yaw,
    getPitch: () => pitch,
    setEnabled(flag) { enabled = !!flag; },
    update,
    teleportTo,
    setPhotoMode,
    isPhotoMode: () => photoActive,
    setLens,
    setFilmLook,
    setExposureOffset,
    getExposureOffset: () => currentEv,
    toggleGrid,
    captureSnapshot,
    syncAspectFov
  };
}
