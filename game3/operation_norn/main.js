// OPERATION NORN — Main Engine, Strict Real-Time KST Sync & Mobile Thermal/Battery Guard
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
import { getFullKSTSnapshot } from "./kst-astronomy.js";
import { buildAllTextures } from "./textures.js";
import { createSkyAndLighting } from "./sky-lighting.js";
import { buildSogongCity } from "./city-builder.js";
import { createTrafficAndSignals } from "./traffic-signals.js";
import { createCrowdSystem } from "./crowd-system.js";
import { createAudioEngine } from "./audio-engine.js";
import { createControlsAndPhoto } from "./controls-photo.js";

const canvas = document.getElementById("norn-canvas");
const splashOverlay = document.getElementById("splash-overlay");
const splashClockEl = document.getElementById("splash-kst-clock");
const splashMetaEl = document.getElementById("splash-kst-meta");
const loadBar = document.getElementById("load-bar");
const loadStatus = document.getElementById("load-status");
const btnEnter = document.getElementById("btn-enter");
const hudTop = document.getElementById("hud-top");
const controlsLayer = document.getElementById("controls-layer");
const toastBox = document.getElementById("toast-box");

const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth < 820;

// Mobile Thermal & Battery Guard state:
// Mobile defaults to ultra-cool 30fps Eco mode (DPR 1.0, shadows off), Desktop defaults to crisp 60fps!
let ecoMode = isMobile;
let thermalDownscaled = false;
let entered = false;

let toastTimer = null;
function showToast(msg, ms = 2800) {
  if (!toastBox || !msg) return;
  toastBox.textContent = msg;
  toastBox.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastBox.classList.add("hidden"), ms);
}

function setProgress(pct, msg) {
  if (loadBar) loadBar.style.width = `${pct}%`;
  if (loadStatus && msg) loadStatus.textContent = msg;
}

function formatHourMin(hFloat) {
  const norm = ((hFloat % 24) + 24) % 24;
  const hh = Math.floor(norm);
  const mm = Math.floor((norm - hh) * 60);
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

// Keep splash clock ticking live at strict KST before boot finishes
function updateSplashClock(snap) {
  if (splashClockEl) splashClockEl.textContent = `${snap.kst.timeText} KST`;
  if (splashMetaEl) {
    splashMetaEl.textContent = `${snap.kst.dateText} · ${snap.rhythm.phaseLabel} · ${snap.season.subLabel} (${snap.season.estTempC}°C)`;
  }
}

const initialSnap = getFullKSTSnapshot();
updateSplashClock(initialSnap);

// 1. Mobile-optimized WebGL2 Renderer (no full-screen bloom post-pass = ultra-low battery & heat!)
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !isMobile,
  powerPreference: isMobile ? "low-power" : "high-performance",
  stencil: false,
  depth: true
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = initialSnap.atmo.exposure;
renderer.shadowMap.enabled = !isMobile;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

function applyResolutionBudget() {
  const rawDpr = window.devicePixelRatio || 1;
  let cap = ecoMode ? 1.0 : (isMobile ? 1.18 : 1.5);
  if (thermalDownscaled) cap = Math.min(cap, 0.88);
  renderer.setPixelRatio(Math.min(rawDpr, cap));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}
applyResolutionBudget();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  window.innerWidth < window.innerHeight ? 68 : 58,
  window.innerWidth / Math.max(1, window.innerHeight),
  0.18,
  440
);

const yieldFrame = () => new Promise((r) => setTimeout(r, 14));

async function boot() {
  setProgress(12, "1/4 · 서울 천문 스카이돔 & 대기 산란 셰이더 초기화...");
  await yieldFrame();
  const sky = createSkyAndLighting(scene, renderer, isMobile);
  sky.applySnapshot(initialSnap, 0, true);

  setProgress(34, "2/4 · 고해상도 프로시저럴 PBR · 서울 간판 아틀라스 생성...");
  await yieldFrame();
  const tex = buildAllTextures(renderer, initialSnap.season, isMobile);

  setProgress(62, "3/4 · 소공동 롯데호텔 · 폭포 광장 · 을지로30 · 더존타워 구축...");
  await yieldFrame();
  const city = buildSogongCity(scene, tex, initialSnap, isMobile);

  setProgress(84, "4/4 · 실시간 신호등 · 을지로 차량 · 계절 군중 · 입체 오디오 연결...");
  await yieldFrame();
  const audio = createAudioEngine();

  let controls = null;
  const traffic = createTrafficAndSignals(scene, tex, isMobile, {
    onHorn: (vx, vz, pitchMul) => {
      if (controls) audio.playHorn(vx, vz, controls.pos, controls.getYaw(), pitchMul);
    },
    onJaywalkAlert: () => {
      showToast("🚗 차량 급정거! 안전하게 횡단보도 신호를 이용해 주세요.");
    }
  });
  const crowd = createCrowdSystem(scene, initialSnap, isMobile);

  controls = createControlsAndPhoto(camera, canvas, city.colliders, {
    audio,
    onToast: showToast,
    onPhotoToggle: (active) => {
      document.getElementById("photo-overlay")?.classList.toggle("hidden", !active);
      hudTop?.classList.toggle("hidden", active);
      controlsLayer?.classList.toggle("hidden", active);
      document.getElementById("vp-popover")?.classList.add("hidden");
    },
    onRenderBeforeCapture: () => {
      renderer.render(scene, camera);
    }
  });

  // Prime first frame behind splash so entering is instant with zero hitch!
  sky.followCamera(controls.pos);
  traffic.updateTraffic(0.016, Date.now(), initialSnap, controls.pos);
  crowd.updateCrowd(0.016, 0, initialSnap, traffic.getSignalState(), controls.pos);
  city.updateCity(0.016, 0, initialSnap, controls.pos);
  renderer.render(scene, camera);

  setProgress(100, `✅ 소공동 현장 준비 완료 (${initialSnap.season.label} · ${initialSnap.rhythm.phaseLabel})`);
  btnEnter?.classList.remove("hidden");

  // =========================================================================
  // UI WIRE-UP (Thermal Mode, Photo Mode, Viewpoints, Audio, Info Modal)
  // =========================================================================
  const btnThermal = document.getElementById("btn-thermal");
  const syncThermalUI = () => {
    if (!btnThermal) return;
    btnThermal.textContent = ecoMode ? "🔋30fps" : "⚡60fps";
    btnThermal.classList.toggle("active-eco", ecoMode);
    btnThermal.classList.toggle("active-amber", !ecoMode);
    applyResolutionBudget();
    sky.setShadowsEnabled(!ecoMode && !isMobile);
  };
  syncThermalUI();

  if (btnThermal) {
    btnThermal.onclick = () => {
      ecoMode = !ecoMode;
      thermalDownscaled = false;
      city.setParticlesVisible(true);
      syncThermalUI();
      showToast(ecoMode ? "🔋 30fps 초저발열·배터리 절전 모드 활성화" : "⚡ 60fps 고주사율 표준 모드 활성화");
    };
  }

  const vpPop = document.getElementById("vp-popover");
  document.getElementById("btn-vp")?.addEventListener("click", () => {
    vpPop?.classList.toggle("hidden");
  });
  document.querySelectorAll(".vp-btn").forEach((b) => {
    b.addEventListener("click", () => {
      controls.teleportTo(b.dataset.vp);
      vpPop?.classList.add("hidden");
    });
  });

  const btnMute = document.getElementById("btn-mute");
  const toggleMute = () => {
    audio.setMuted(!audio.isMuted());
    if (btnMute) btnMute.textContent = audio.isMuted() ? "🔇" : "🔊";
  };
  btnMute?.addEventListener("click", toggleMute);
  window.addEventListener("keydown", (e) => {
    if (entered && e.code === "KeyM") toggleMute();
  });

  // Info modal
  const infoModal = document.getElementById("info-modal");
  document.getElementById("btn-info")?.addEventListener("click", () => {
    vpPop?.classList.add("hidden");
    infoModal?.classList.remove("hidden");
  });
  document.getElementById("btn-info-close")?.addEventListener("click", () => infoModal?.classList.add("hidden"));
  infoModal?.addEventListener("click", (e) => { if (e.target === infoModal) infoModal.classList.add("hidden"); });

  // Photo Mode UI
  let currentLensLabel = "35mm";
  document.getElementById("btn-photo")?.addEventListener("click", () => controls.setPhotoMode(true));
  document.getElementById("btn-photo-exit")?.addEventListener("click", () => controls.setPhotoMode(false));
  document.getElementById("btn-grid-toggle")?.addEventListener("click", (e) => {
    const on = controls.toggleGrid();
    document.getElementById("photo-grid")?.classList.toggle("hidden", !on);
    e.currentTarget.classList.toggle("active-amber", on);
  });

  document.querySelectorAll("#lens-group .p-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#lens-group .p-chip").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      controls.setLens(btn.dataset.lens);
      currentLensLabel = `${btn.dataset.lens}mm`;
    });
  });
  document.querySelectorAll("#look-group .p-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#look-group .p-chip").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      controls.setFilmLook(btn.dataset.look);
    });
  });

  const evSlider = document.getElementById("ev-slider");
  const evVal = document.getElementById("ev-val");
  evSlider?.addEventListener("input", () => {
    const v = parseFloat(evSlider.value) || 0;
    controls.setExposureOffset(v);
    if (evVal) evVal.textContent = (v >= 0 ? "+" : "") + v.toFixed(1);
  });

  let latestSnap = initialSnap;
  document.getElementById("btn-shutter")?.addEventListener("click", () => {
    controls.captureSnapshot(latestSnap);
  });

  // Entry button
  btnEnter?.addEventListener("click", () => {
    entered = true;
    audio.unlock();
    controls.setEnabled(true);
    splashOverlay?.classList.add("fade-out");
    setTimeout(() => splashOverlay?.classList.add("hidden"), 430);
    hudTop?.classList.remove("hidden");
    controlsLayer?.classList.remove("hidden");
    showToast(`⏳ OPERATION NORN · ${latestSnap.kst.dateText} ${latestSnap.kst.shortTimeText} KST 현장 접속`, 3600);
  });

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    applyResolutionBudget();
    controls.syncAspectFov();
  });

  // =========================================================================
  // MAIN REAL-TIME KST RENDER LOOP + THERMAL WATCHDOG
  // =========================================================================
  const hudTimeEl = document.getElementById("hud-kst-time");
  const hudSubEl = document.getElementById("hud-kst-sub");
  const signalChip = document.getElementById("signal-chip");
  const perfChip = document.getElementById("perf-chip");
  const photoRecEl = document.getElementById("photo-kst-rec");

  let lastFrameMs = performance.now();
  let lastRenderMs = 0;
  let elapsedSec = 0;
  let lastHudSec = -1;
  let fpsAccum = 0;
  let fpsFrames = 0;
  let measuredFps = ecoMode ? 30 : 60;
  let slowFramesStreak = 0;

  function updateHudAndTelemetry(snap, sig) {
    if (hudTimeEl) hudTimeEl.textContent = snap.kst.timeText;
    if (hudSubEl) hudSubEl.textContent = `${snap.kst.dateText} · ${snap.rhythm.phaseLabel} · ${snap.season.label}`;
    if (photoRecEl) photoRecEl.textContent = `● PHOTO · ${currentLensLabel} · ${snap.kst.timeText} KST`;

    if (signalChip) {
      const sec = Math.ceil(sig.pedSec);
      if (sig.ped === "green") signalChip.textContent = `🟢 보행신호 녹색 (${sec}초)`;
      else if (sig.ped === "blink") signalChip.textContent = `🟩 보행신호 점멸 (${sec}초)`;
      else signalChip.textContent = `🔴 보행대기 · 차량통행 (${sec}초)`;
    }

    const dc = renderer.info.render.calls;
    const tris = renderer.info.render.triangles;
    if (perfChip) perfChip.textContent = `${measuredFps} FPS · ${dc} DC`;

    // Update Info Modal if open
    if (infoModal && !infoModal.classList.contains("hidden")) {
      const vStats = traffic.getActiveVehicleStats();
      const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      setTxt("st-kst", `${snap.kst.dateText} ${snap.kst.timeText}`);
      setTxt("st-season", `${snap.season.subLabel} (${snap.season.estTempC}°C)`);
      setTxt("st-solar", `${snap.solar.altDeg.toFixed(1)}° (${formatHourMin(snap.solar.sunriseH)}~${formatHourMin(snap.solar.sunsetH)})`);
      setTxt("st-life", `차량 ${vStats.cars} · 버스 ${vStats.buses} · 보행자 ${crowd.getActiveCrowdCount()}`);
      setTxt("st-perf", `${measuredFps} FPS · ${dc} DC · ${(tris / 1000).toFixed(1)}k tris`);
      setTxt("st-thermal", ecoMode ? "🔋 30fps 초저발열" : (thermalDownscaled ? "❄️ 자동 열보호" : "⚡ 60fps 표준"));
    }

    // Read-only diagnostic state for QA inspection
    window.__NORN_STATE__ = {
      entered,
      kst: snap.kst,
      season: snap.season.id,
      holiday: snap.season.isHolidaySeason,
      phaseLabel: snap.rhythm.phaseLabel,
      solarAltDeg: Number(snap.solar.altDeg.toFixed(2)),
      fps: measuredFps,
      drawCalls: dc,
      triangles: tris,
      ecoMode,
      thermalDownscaled,
      playerPos: { x: Number(controls.pos.x.toFixed(2)), z: Number(controls.pos.z.toFixed(2)) },
      signal: sig,
      vehicles: traffic.getActiveVehicleStats(),
      crowd: crowd.getActiveCrowdCount()
    };
  }

  function animate(nowPerf) {
    requestAnimationFrame(animate);

    // Zero battery drain when browser tab is backgrounded
    if (document.hidden) return;

    // Before entering splash: only tick live KST clock once/sec (0 GPU draws!)
    if (!entered) {
      const sNow = Math.floor(Date.now() / 1000);
      if (sNow !== lastHudSec) {
        lastHudSec = sNow;
        latestSnap = getFullKSTSnapshot();
        updateSplashClock(latestSnap);
      }
      return;
    }

    // Precision 30fps Eco Mode frame-pacer (cuts mobile GPU power & heat nearly in half!)
    const targetInterval = ecoMode ? 32.5 : 0;
    if (targetInterval > 0 && nowPerf - lastRenderMs < targetInterval) return;
    lastRenderMs = nowPerf;

    const rawDtMs = nowPerf - lastFrameMs;
    lastFrameMs = nowPerf;
    const dt = Math.min(rawDtMs / 1000, 0.06);
    elapsedSec += dt;

    // Rolling FPS & Mobile Thermal Watchdog
    fpsAccum += rawDtMs;
    fpsFrames++;
    if (fpsAccum >= 800) {
      measuredFps = Math.round((fpsFrames * 1000) / fpsAccum);
      if (isMobile && !thermalDownscaled && measuredFps < 21) {
        slowFramesStreak++;
        if (slowFramesStreak >= 4) {
          thermalDownscaled = true;
          ecoMode = true;
          city.setParticlesVisible(false);
          syncThermalUI();
          showToast("❄️ 모바일 발열·프레임 보호 모드 자동 적용");
        }
      } else {
        slowFramesStreak = 0;
      }
      fpsAccum = 0;
      fpsFrames = 0;
    }

    // Refresh real KST astronomy snapshot once per second (100% strict real-time KST!)
    const nowMs = Date.now();
    const curSec = Math.floor(nowMs / 1000);
    let secChanged = false;
    if (curSec !== lastHudSec) {
      lastHudSec = curSec;
      secChanged = true;
      latestSnap = getFullKSTSnapshot(nowMs);
    }

    controls.update(dt);
    sky.followCamera(controls.pos);
    sky.applySnapshot(latestSnap, elapsedSec, false);

    // Apply atmospheric exposure + Photo Mode EV compensation cleanly
    renderer.toneMappingExposure = Math.max(0.45, latestSnap.atmo.exposure + controls.getExposureOffset());

    traffic.updateTraffic(dt, nowMs, latestSnap, controls.pos);
    const sig = traffic.getSignalState();
    crowd.updateCrowd(dt, elapsedSec, latestSnap, sig, controls.pos);
    city.updateCity(dt, elapsedSec, latestSnap, controls.pos);
    audio.updateSpatial(nowMs, latestSnap, sig, controls.pos, controls.getYaw());

    renderer.render(scene, camera);

    // Update DOM HUD only once per second (zero DOM layout overhead on mobile!)
    if (secChanged) {
      updateHudAndTelemetry(latestSnap, sig);
    }
  }

  requestAnimationFrame(animate);
}

boot().catch((err) => {
  console.error("[OPERATION NORN BOOT ERROR]", err);
  setProgress(100, `❌ 초기화 오류: ${err && err.message ? err.message : err}`);
});
