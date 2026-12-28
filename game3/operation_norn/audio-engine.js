// OPERATION NORN — Pure Procedural Web Audio 3D Spatial Soundscape (Zero External Files)
// Layers: KST-scaled Seoul traffic wash, spatial Lotte waterfall, Korean crosswalk acoustic signal, spatial car horns, surface footsteps, shutter SFX.
import { CROSSWALKS } from "./map-data.js";

const WATERFALL_POS = { x: -24.5, z: 32.0 };

export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let cityGain = null;
  let cityFilter = null;
  let waterfallGain = null;
  let waterfallPanner = null;
  let noiseBuffer = null;
  let muted = false;
  let unlocked = false;
  let lastBeepTime = 0;

  function buildNoiseBuffer(audioCtx) {
    const len = audioCtx.sampleRate * 2;
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.018) * 1.4;
    }
    return buf;
  }

  function unlock() {
    if (unlocked) {
      if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.72;
      masterGain.connect(ctx.destination);

      noiseBuffer = buildNoiseBuffer(ctx);

      // 1. Seoul Euljiro Urban Traffic Bed (continuous warm low-passed rush)
      const citySrc = ctx.createBufferSource();
      citySrc.buffer = noiseBuffer;
      citySrc.loop = true;
      cityFilter = ctx.createBiquadFilter();
      cityFilter.type = "lowpass";
      cityFilter.frequency.value = 340;
      cityGain = ctx.createGain();
      cityGain.gain.value = 0.14;
      citySrc.connect(cityFilter);
      cityFilter.connect(cityGain);
      cityGain.connect(masterGain);
      citySrc.start();

      // 2. Spatial Lotte Hotel Waterfall Stream (band-passed shimmering water)
      const wfSrc = ctx.createBufferSource();
      wfSrc.buffer = noiseBuffer;
      wfSrc.loop = true;
      const wfFilter = ctx.createBiquadFilter();
      wfFilter.type = "bandpass";
      wfFilter.frequency.value = 920;
      wfFilter.Q.value = 0.65;
      waterfallGain = ctx.createGain();
      waterfallGain.gain.value = 0.0;
      waterfallPanner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      wfSrc.connect(wfFilter);
      wfFilter.connect(waterfallGain);
      if (waterfallPanner) {
        waterfallGain.connect(waterfallPanner);
        waterfallPanner.connect(masterGain);
      } else {
        waterfallGain.connect(masterGain);
      }
      wfSrc.start();

      unlocked = true;
    } catch (_) {
      // Gracefully ignore blocked autoplay
    }
  }

  function computePan(srcX, srcZ, camPos, camYaw) {
    const dx = srcX - camPos.x;
    const dz = srcZ - camPos.z;
    const dist = Math.max(0.5, Math.hypot(dx, dz));
    // Camera right vector when looking along (-sin(yaw), -cos(yaw)) is (cos(yaw), -sin(yaw))
    const rightX = Math.cos(camYaw);
    const rightZ = -Math.sin(camYaw);
    const pan = Math.max(-1, Math.min(1, (dx * rightX + dz * rightZ) / dist));
    return { pan, dist };
  }

  function updateSpatial(nowMs, snap, sigState, camPos, camYaw) {
    if (!unlocked || !ctx || muted) return;
    const now = ctx.currentTime;

    // 1. Scale city rumble by KST traffic/crowd ambient level + proximity to Euljiro road
    const roadProx = Math.max(0.35, 1.0 - Math.abs(camPos.z) / 55.0);
    const targetCityVol = (0.06 + snap.rhythm.cityAmbientLevel * 0.20) * roadProx;
    cityGain.gain.setTargetAtTime(targetCityVol, now, 0.25);
    cityFilter.frequency.setTargetAtTime(240 + snap.rhythm.trafficDensity * 290, now, 0.25);

    // 2. Spatial Lotte Hotel Waterfall attenuation & stereo pan
    const wf = computePan(WATERFALL_POS.x, WATERFALL_POS.z, camPos, camYaw);
    const wfVol = Math.max(0, 1.0 - wf.dist / 42.0);
    waterfallGain.gain.setTargetAtTime(wfVol * wfVol * 0.34, now, 0.14);
    if (waterfallPanner) waterfallPanner.pan.setTargetAtTime(wf.pan, now, 0.12);

    // 3. Authentic Korean Crosswalk Acoustic Signal (gentle two-tone bird chirp on pedestrian GREEN!)
    const isPedGreen = sigState.ped === "green" || sigState.ped === "blink";
    const intervalMs = sigState.ped === "blink" ? 480 : 1250;
    if (isPedGreen && nowMs - lastBeepTime > intervalMs) {
      // Find nearest crosswalk within 36m
      let best = null;
      for (let i = 0; i < CROSSWALKS.length; i++) {
        const cw = CROSSWALKS[i];
        const info = computePan(cw.xCenter, camPos.z >= 0 ? 12.6 : -12.6, camPos, camYaw);
        if (info.dist < 36 && (!best || info.dist < best.dist)) best = info;
      }
      if (best) {
        lastBeepTime = nowMs;
        playCrosswalkChirp(best.pan, Math.max(0.02, (1 - best.dist / 36) * 0.11));
      }
    }
  }

  function playCrosswalkChirp(pan, vol) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1680, t);
    osc.frequency.exponentialRampToValueAtTime(2180, t + 0.09);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(g);
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      p.connect(masterGain);
    } else {
      g.connect(masterGain);
    }
    osc.start(t);
    osc.stop(t + 0.18);
  }

  // Dual-tone Korean vehicle emergency horn (triggered when player steps in front of traffic!)
  function playHorn(srcX, srcZ, camPos, camYaw, pitchMul = 1.0) {
    if (!unlocked || !ctx || muted) return;
    const { pan, dist } = computePan(srcX, srcZ, camPos, camYaw);
    const vol = Math.max(0.03, Math.min(0.24, (1 - dist / 48) * 0.24));
    const t = ctx.currentTime;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 920 * pitchMul;
    filter.Q.value = 1.8;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.025);
    g.gain.setValueAtTime(vol, t + 0.28);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.44);

    [415 * pitchMul, 520 * pitchMul].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, t);
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + 0.46);
    });

    filter.connect(g);
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      p.connect(masterGain);
    } else {
      g.connect(masterGain);
    }
  }

  // Surface-aware footsteps (marble apron / granite sidewalk / Euljiro asphalt)
  function playFootstep(surface = "granite", running = false) {
    if (!unlocked || !ctx || !noiseBuffer || muted) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    if (surface === "marble") {
      f.frequency.value = 1650 + Math.random() * 240;
      f.Q.value = 2.4;
    } else if (surface === "asphalt") {
      f.frequency.value = 520 + Math.random() * 120;
      f.Q.value = 1.2;
    } else {
      f.frequency.value = 980 + Math.random() * 180;
      f.Q.value = 1.8;
    }

    const g = ctx.createGain();
    const vol = (running ? 0.14 : 0.085) * (surface === "marble" ? 1.15 : 1.0);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);

    src.connect(f);
    f.connect(g);
    g.connect(masterGain);
    src.start(t, Math.random() * 1.4, 0.11);
  }

  // Crisp DSLR Mechanical Shutter Click for Photo Mode
  function playShutter() {
    if (!unlocked || !ctx || !noiseBuffer || muted) return;
    const t = ctx.currentTime;
    [0, 0.055].forEach((offset, idx) => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = "highpass";
      f.frequency.value = idx === 0 ? 2200 : 1500;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t + offset);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.24 : 0.16, t + offset + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.04);
      src.connect(f);
      f.connect(g);
      g.connect(masterGain);
      src.start(t + offset, 0.1, 0.05);
    });
  }

  function setMuted(flag) {
    muted = !!flag;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.05);
    }
  }

  return {
    unlock,
    updateSpatial,
    playHorn,
    playFootstep,
    playShutter,
    setMuted,
    isMuted: () => muted
  };
}
