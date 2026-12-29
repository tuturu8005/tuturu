// OPERATION NORN — Main Application Entry (Three.js r188 + Vite + Web Worker + Real OSM/Terrain + KST)
// Strictly synced to real Korea Standard Time (Asia/Seoul) year, month, day, hour, minute, second.
// Engineered for BOTH PC Ultra photorealism AND Mobile battery/thermal optimization.
import * as THREE from "three";
import { loadMapData } from "./data/map-loader.js";
import { buildTextureKit } from "./textures/index.js";
import { getFullKSTSnapshot } from "./world/kst-astronomy.js";
import { buildTerrainAndRoads } from "./world/terrain-surface.js";
import { buildCityBuildings } from "./world/buildings-builder.js";
import { buildLotteHeroLandmarks } from "./world/lotte-landmarks.js";
import { buildStreetFurniture, getSignalStateAtMs } from "./world/street-furniture.js";
import { createSkyAndAtmosphere } from "./world/sky-atmosphere.js";
import { createPostPipeline } from "./render/post-processing.js";
import { createTrafficRenderer } from "./sim/traffic-renderer.js";
import { createCrowdRenderer } from "./sim/crowd-renderer.js";
import { createAudioEngine } from "./audio/audio-engine.js";
import { createControlsAndPhoto, VIEWPOINTS } from "./ui/controls-photo.js";

const $ = (id) => document.getElementById(id);

const isTouchDevice =
  /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
  (window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
const isMobile = isTouchDevice || Math.min(window.innerWidth, window.innerHeight) < 760;

// ---- Toast Helper ----
let toastTimer = null;
function showToast(msg, ms = 2400) {
  const el = $("norn-toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), ms);
}

function setLoadStatus(pct, label) {
  const bar = $("load-bar-fill");
  const txt = $("load-status");
  if (bar) bar.style.width = `${pct}%`;
  if (txt) txt.textContent = label;
}

async function boot() {
  const canvas = $("norn-canvas");
  const initialSnap = getFullKSTSnapshot(Date.now());

  // 1. WebGL2 Renderer with ACES Filmic Tone Mapping & Battery-Safe Pixel Ratio
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isMobile,
    powerPreference: isMobile ? "default" : "high-performance",
    preserveDrawingBuffer: true, // ensures crisp photo-mode capture on all browsers
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = initialSnap.atmo.exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // faster & cleaner than PCFSoft on mobile GPUs

  let curDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.45 : 2.0);
  renderer.setPixelRatio(curDpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.25, 1100);

  // 2. Stage 1 Data Load (real OSM + Mapzen DTM + TOPIS 24h profile, gzipped 278KB, zero external APIs)
  setLoadStatus(18, "소공동 · 을지로 실측 GIS 지형 데이터 로드 중...");
  const mapRt = await loadMapData("./data/map.json.gz");

  // 3. Stage 2 Procedural Texture & Korean Signboard Atlas
  setLoadStatus(42, "아스팔트 · 보도블록 · 파사드 · 네온 간판 아틀라스 생성 중...");
  const texKit = buildTextureKit(renderer, {
    isMobile,
    isHoliday: initialSnap.season.isHolidaySeason,
  });

  // 4. Stage 3 World Build (Terrain + 1,308 Real Extruded Buildings + Hero Lotte Town Landmarks + Sky + Post FX)
  setLoadStatus(68, "더그랜드롯데 서울 · 1,308동 실측 건물 · 하늘 AO 구성 중...");
  const terrainSys = await buildTerrainAndRoads(scene, mapRt, texKit, { isMobile });
  const buildingsSys = buildCityBuildings(scene, mapRt, texKit, terrainSys.skyAoTex, {
    isMobile,
    isHoliday: initialSnap.season.isHolidaySeason,
  });
  const lotteSys = buildLotteHeroLandmarks(scene, mapRt, texKit, {
    isMobile,
    isHoliday: initialSnap.season.isHolidaySeason,
  });
  const furnitureSys = buildStreetFurniture(scene, mapRt, texKit, initialSnap, { isMobile });
  const skySys = createSkyAndAtmosphere(scene, renderer, initialSnap, { isMobile });
  const postSys = createPostPipeline(renderer, scene, camera, { isMobile });

  // 5. Stage 4 Simulation (Dedicated Web Worker + Sculpted Instanced Vehicles & Articulated Crowd)
  setLoadStatus(88, "TOPIS 교통 · 보행자 웹 워커 시뮬레이션 연결 중...");
  const maxVehicles = isMobile ? 34 : 60;
  const maxPeds = isMobile ? 42 : 84;
  const trafficRend = createTrafficRenderer(scene, { maxVehicles, isMobile });
  const crowdRend = createCrowdRenderer(scene, { maxPeds, isMobile });

  const audio = createAudioEngine(mapRt, { x: lotteSys.waterfallPos.x, z: lotteSys.waterfallPos.z });

  let latestSim = { vCount: 0, pCount: 0, vBuf: null, pBuf: null };
  let workerReady = false;
  let hornEvents = [];

  const simWorker = new Worker(new URL("./sim/city.worker.js", import.meta.url), { type: "module" });
  simWorker.onmessage = (e) => {
    const d = e.data;
    if (d.type === "state") {
      latestSim = d;
      workerReady = true;
      if (d.events && d.events.length) {
        for (const ev of d.events) hornEvents.push(ev);
      }
    }
  };
  simWorker.postMessage({
    type: "init",
    nav: mapRt.raw.nav,
    terrain: {
      n: mapRt.terrain.n,
      cell: mapRt.terrain.cell,
      x0: mapRt.terrain.x0,
      z0: mapRt.terrain.z0,
    },
    heights: mapRt.terrain.heights.buffer.slice(0),
    maxVehicles,
    maxPeds,
  });

  // 6. Controls, Viewpoints & DSLR Photo Mode
  let latestSnap = initialSnap;
  let latestSig = getSignalStateAtMs(Date.now());
  let activeVehCount = 0;
  let activePedCount = 0;
  let rainBoost = 0; // optional subtle wetness feel; default strictly seasonal KST!

  const controls = createControlsAndPhoto(camera, canvas, mapRt, {
    audio,
    onToast: showToast,
    onPhotoToggle: (isPhoto) => {
      document.body.classList.toggle("photo-mode", isPhoto);
      showToast(isPhoto ? "📷 DSLR 포토모드 · 초점거리 선택 후 셔터" : "산책 모드 복귀");
    },
    onRenderBeforeCapture: () => {
      postSys.render(latestSnap);
    },
  });
  controls.bindJoystick($("stick-base"), $("stick-knob"));
  if (isMobile) document.body.classList.add("is-mobile");

  // Quality & Battery Profile Controller (ULTRA / BALANCED / ECO)
  let qualityMode = isMobile ? "balanced" : "ultra";
  let targetFpsCap = 60;
  function applyQualityMode(mode, notify = false) {
    qualityMode = mode;
    if (mode === "eco") {
      curDpr = Math.min(window.devicePixelRatio || 1, 1.15);
      targetFpsCap = 30;
      renderer.shadowMap.enabled = false;
      postSys.setTier("eco");
    } else if (mode === "balanced") {
      curDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.4 : 1.5);
      targetFpsCap = isMobile ? 45 : 60;
      renderer.shadowMap.enabled = true;
      postSys.setTier("balanced");
    } else {
      curDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.65 : 2.0);
      targetFpsCap = 60;
      renderer.shadowMap.enabled = true;
      postSys.setTier("ultra");
    }
    postSys.setSize(window.innerWidth, window.innerHeight, curDpr);
    const qBtn = $("btn-quality");
    if (qBtn) {
      const labelMap = { ultra: "초고화질", balanced: "밸런스", eco: "절전·발열" };
      qBtn.textContent = labelMap[mode] || mode;
    }
    if (notify) {
      const desc = {
        ultra: "✨ 초고화질 (블룸 · 갓레이 · 고해상도 그림자)",
        balanced: "⚡ 밸런스 (선명한 품질 + 발열 최적화)",
        eco: "🔋 절전·발열제어 (30fps · 저전력 패스)",
      };
      showToast(desc[mode]);
    }
  }
  applyQualityMode(qualityMode, false);

  // ---- Wire UI Buttons ----
  const btnEnter = $("btn-enter");
  const splash = $("norn-splash");
  const enterWorld = () => {
    audio.unlock();
    controls.setActive(true);
    if (splash) splash.classList.add("hidden");
    showToast("⏳ OPERATION NORN · 소공동 실시간 KST 동기화 완료");
  };
  if (btnEnter) btnEnter.addEventListener("click", enterWorld);

  document.querySelectorAll("[data-vp]").forEach((btn) => {
    btn.addEventListener("click", () => {
      controls.teleport(btn.dataset.vp);
      document.querySelectorAll("[data-vp]").forEach((b) => b.classList.toggle("active", b === btn));
    });
  });

  $("btn-photo")?.addEventListener("click", () => controls.setPhotoMode(!controls.isPhotoMode()));
  $("btn-exit-photo")?.addEventListener("click", () => controls.setPhotoMode(false));
  $("btn-shutter")?.addEventListener("click", () => controls.capturePhoto(latestSnap));
  document.querySelectorAll("[data-focal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      controls.setFocalLength(Number(btn.dataset.focal));
      document.querySelectorAll("[data-focal]").forEach((b) => b.classList.toggle("active", b === btn));
    });
  });

  $("btn-quality")?.addEventListener("click", () => {
    const order = ["ultra", "balanced", "eco"];
    const next = order[(order.indexOf(qualityMode) + 1) % order.length];
    applyQualityMode(next, true);
  });

  $("btn-mute")?.addEventListener("click", () => {
    audio.unlock();
    const next = !audio.isMuted();
    audio.setMuted(next);
    const el = $("btn-mute");
    if (el) el.textContent = next ? "🔇" : "🔊";
    showToast(next ? "사운드 음소거" : "서울 도심 공간 사운드 ON");
  });

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    postSys.setSize(window.innerWidth, window.innerHeight, curDpr);
  });

  // Pause GPU & Web Worker completely when tab/app goes to background (zero pocket battery drain!)
  let tabHidden = document.hidden;
  document.addEventListener("visibilitychange", () => {
    tabHidden = document.hidden;
    simWorker.postMessage({ type: "pause", paused: tabHidden });
  });

  // ---- HUD Updater (throttled to 1 Hz to avoid DOM layout thrashing!) ----
  let lastHudSec = -1;
  let lastWorkerSyncMs = 0;
  let fpsFrames = 0, fpsAccum = 0, curFps = 60, slowStreak = 0;
  let thermalNoticeShown = false;

  function updateHUD(snap, sig, topis) {
    const k = snap.kst;
    const elDate = $("hud-date");
    const elTime = $("hud-time");
    const elPhase = $("hud-phase");
    const elSeason = $("hud-season");
    const elTraffic = $("hud-traffic");
    const elSig = $("hud-signal");
    const elSplashTime = $("splash-kst-live");

    if (elDate) elDate.textContent = k.dateText;
    if (elTime) elTime.textContent = `${k.timeText} KST`;
    if (elPhase) elPhase.textContent = snap.rhythm.phaseLabel;
    if (elSeason) elSeason.textContent = `${snap.season.label} · ${snap.season.estTempC}°C`;
    if (elTraffic) elTraffic.textContent = `을지로 ${Math.round(topis.speedKmh)}km/h · 차량 ${activeVehCount} · 보행 ${activePedCount}`;
    if (elSplashTime) elSplashTime.textContent = `${k.dateText} ${k.timeText} KST · ${snap.season.subLabel}`;

    if (elSig) {
      const ew = sig.g0 === "green" ? "🟢" : sig.g0 === "yellow" ? "🟡" : "🔴";
      const ped = sig.ped0 === "green" ? `보행 ${sig.ped0Remain}s` : sig.ped0 === "blink" ? `점멸 ${sig.ped0Remain}s` : "정지";
      elSig.textContent = `을지로 ${ew} · ${ped}`;
    }
  }

  // ---- Initial Sync & Ready State ----
  setLoadStatus(100, "준비 완료!");
  const loadWrap = $("load-wrap");
  if (loadWrap) loadWrap.classList.add("done");
  if (btnEnter) btnEnter.disabled = false;

  // Expose live diagnostics for Playwright visual QA & debugging
  window.__NORN_STATE__ = () => ({
    ready: true,
    workerReady,
    qualityMode,
    dpr: curDpr,
    fps: Math.round(curFps),
    drawCalls: postSys.getStats().drawCalls,
    triangles: postSys.getStats().triangles,
    buildings: buildingsSys.buildingCount,
    signs: buildingsSys.signCount,
    lamps: furnitureSys.lampCount,
    trees: furnitureSys.treeCount,
    vehicles: activeVehCount,
    pedestrians: activePedCount,
    kst: `${latestSnap.kst.dateText} ${latestSnap.kst.timeText}`,
    solarAltDeg: +latestSnap.solar.altDeg.toFixed(1),
    season: latestSnap.season.id,
    phase: latestSnap.rhythm.phaseLabel,
    pos: {
      x: +controls.getPosition().x.toFixed(1),
      y: +controls.getPosition().y.toFixed(1),
      z: +controls.getPosition().z.toFixed(1),
    },
  });
  window.__NORN_TELEPORT__ = (id) => controls.teleport(id);
  window.__NORN_QUALITY__ = (m) => applyQualityMode(m, false);
  window.__NORN_WET__ = (w) => { rainBoost = w; };

  // ---- Main Render Loop with Smart Frame Pacing & Thermal Auto-Guard ----
  let lastFrameMs = performance.now();
  let lastRenderMs = 0;

  function tick(perfNow) {
    requestAnimationFrame(tick);
    if (tabHidden) {
      lastFrameMs = perfNow;
      return;
    }

    // Respect frame cap in Balanced/Eco modes to cut mobile heat & battery usage
    const minFrameMs = targetFpsCap < 58 ? 1000 / targetFpsCap - 1.5 : 0;
    if (minFrameMs > 0 && perfNow - lastRenderMs < minFrameMs) return;
    lastRenderMs = perfNow;

    const dt = Math.min(0.05, Math.max(0.001, (perfNow - lastFrameMs) / 1000));
    lastFrameMs = perfNow;

    const nowMs = Date.now();
    latestSnap = getFullKSTSnapshot(nowMs);
    const topis = mapRt.sampleTopis(latestSnap.kst.hourDecimal, latestSnap.kst.isWeekend);

    // 1. Player walking + collision
    controls.update(dt);
    const camPos = controls.getPosition();

    // 2. Sync player + TOPIS stats to Web Worker every 120ms
    if (perfNow - lastWorkerSyncMs > 120) {
      lastWorkerSyncMs = perfNow;
      simWorker.postMessage({
        type: "update",
        px: camPos.x,
        pz: camPos.z,
        nowMs,
        speedKmh: topis.speedKmh,
        trafficVol: topis.trafficVol,
        pedVol: topis.pedVol,
        taxiRatio: latestSnap.rhythm.taxiRatio,
        busRatio: 0.10 + latestSnap.rhythm.busFrequency * 0.12,
        pedSpeedMul: latestSnap.rhythm.crowdSpeed,
      });
    }

    // 3. Apply latest zero-copy Web Worker simulation transforms to InstancedMeshes
    if (latestSim.vBuf) {
      const vr = trafficRend.updateFromBuffer(latestSim.vBuf, latestSim.vCount, camPos, latestSnap);
      activeVehCount = vr.total;
    }
    if (latestSim.pBuf) {
      activePedCount = crowdRend.updateFromBuffer(latestSim.pBuf, latestSim.pCount, camPos, latestSnap);
    }

    // 4. Play any vehicle horn events triggered by player stepping into traffic
    if (hornEvents.length) {
      for (const ev of hornEvents) {
        audio.playHorn(ev.x, ev.z, camPos, controls.getYaw(), ev.pitch || 1.0);
        showToast("📢 차량 급정거! 횡단보도 신호를 확인하세요", 1600);
      }
      hornEvents.length = 0;
    }

    // 5. Update World Systems (Terrain wet/night, Buildings & Lotte Town night glow, Signals/Lamps, Sky/Shadows)
    const wetVal = rainBoost > 0 ? rainBoost : null;
    terrainSys.update(dt, latestSnap, wetVal);
    buildingsSys.update(perfNow * 0.001, latestSnap, wetVal);
    lotteSys.update(dt, latestSnap);
    latestSig = furnitureSys.update(nowMs, latestSnap, camPos);
    skySys.update(dt, latestSnap, camPos);
    audio.updateSpatial(nowMs, latestSnap, latestSig, camPos, controls.getYaw());

    // 6. Render via Filmic Post-Processing Pipeline
    postSys.render(latestSnap);

    // 7. 1Hz HUD refresh + Mobile Adaptive Thermal Guard
    const curSec = Math.floor(nowMs / 1000);
    if (curSec !== lastHudSec) {
      lastHudSec = curSec;
      updateHUD(latestSnap, latestSig, topis);
    }

    fpsFrames++;
    fpsAccum += dt;
    if (fpsAccum >= 2.0) {
      curFps = fpsFrames / fpsAccum;
      fpsFrames = 0;
      fpsAccum = 0;
      // On real mobile devices (skip headless software SwiftShader), auto-step down if overheating/throttled
      if (isMobile && curFps < 22 && curFps > 5 && qualityMode === "balanced") {
        slowStreak++;
        if (slowStreak >= 3 && !thermalNoticeShown) {
          thermalNoticeShown = true;
          applyQualityMode("eco", false);
          showToast("🌡️ 발열 보호 · 절전 모드로 자동 최적화되었습니다", 2600);
        }
      } else {
        slowStreak = 0;
      }
    }
  }

  // Push immediate first sync to worker & start animation loop
  simWorker.postMessage({
    type: "update",
    px: VIEWPOINTS.hotel.x,
    pz: VIEWPOINTS.hotel.z,
    nowMs: Date.now(),
    speedKmh: mapRt.sampleTopis(initialSnap.kst.hourDecimal, initialSnap.kst.isWeekend).speedKmh,
    trafficVol: mapRt.sampleTopis(initialSnap.kst.hourDecimal, initialSnap.kst.isWeekend).trafficVol,
    pedVol: mapRt.sampleTopis(initialSnap.kst.hourDecimal, initialSnap.kst.isWeekend).pedVol,
    taxiRatio: initialSnap.rhythm.taxiRatio,
    busRatio: 0.14,
    pedSpeedMul: initialSnap.rhythm.crowdSpeed,
  });
  updateHUD(initialSnap, latestSig, mapRt.sampleTopis(initialSnap.kst.hourDecimal, initialSnap.kst.isWeekend));
  requestAnimationFrame(tick);
}

boot().catch((err) => {
  console.error("[OPERATION NORN] Boot failed:", err);
  setLoadStatus(100, `초기화 오류: ${err.message}`);
});
