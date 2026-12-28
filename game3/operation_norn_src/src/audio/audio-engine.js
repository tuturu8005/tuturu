// OPERATION NORN — Spatial Procedural Web Audio Soundscape (Zero External Audio Files)
// Layers: KST-scaled Seoul traffic wash, spatial Lotte waterfall, real OSM crosswalk bird-chirp signal,
// spatial Korean dual-tone car horns, surface-aware footsteps, DSLR shutter SFX.

export function createAudioEngine(mapRt, waterfallPos = { x: 8.0, z: -36.5 }) {
  const crosswalks = (mapRt?.raw?.crosswalks || []).filter((c) => c.sig);
  let ctx = null, masterGain = null, cityGain = null, cityFilter = null;
  let waterfallGain = null, waterfallPanner = null, noiseBuffer = null;
  let muted = false, unlocked = false, lastBeepTime = 0;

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
      masterGain.gain.value = muted ? 0 : 0.7;
      masterGain.connect(ctx.destination);
      noiseBuffer = buildNoiseBuffer(ctx);

      const citySrc = ctx.createBufferSource();
      citySrc.buffer = noiseBuffer;
      citySrc.loop = true;
      cityFilter = ctx.createBiquadFilter();
      cityFilter.type = "lowpass";
      cityFilter.frequency.value = 340;
      cityGain = ctx.createGain();
      cityGain.gain.value = 0.12;
      citySrc.connect(cityFilter); cityFilter.connect(cityGain); cityGain.connect(masterGain);
      citySrc.start();

      const wfSrc = ctx.createBufferSource();
      wfSrc.buffer = noiseBuffer;
      wfSrc.loop = true;
      const wfFilter = ctx.createBiquadFilter();
      wfFilter.type = "bandpass";
      wfFilter.frequency.value = 920;
      wfFilter.Q.value = 0.65;
      waterfallGain = ctx.createGain();
      waterfallGain.gain.value = 0;
      waterfallPanner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      wfSrc.connect(wfFilter); wfFilter.connect(waterfallGain);
      if (waterfallPanner) { waterfallGain.connect(waterfallPanner); waterfallPanner.connect(masterGain); }
      else waterfallGain.connect(masterGain);
      wfSrc.start();

      unlocked = true;
    } catch (_) { /* autoplay policy */ }
  }

  function computePan(srcX, srcZ, camPos, camYaw) {
    const dx = srcX - camPos.x, dz = srcZ - camPos.z;
    const dist = Math.max(0.5, Math.hypot(dx, dz));
    const rightX = Math.cos(camYaw), rightZ = -Math.sin(camYaw);
    return { pan: Math.max(-1, Math.min(1, (dx * rightX + dz * rightZ) / dist)), dist };
  }

  function updateSpatial(nowMs, snap, sigState, camPos, camYaw) {
    if (!unlocked || !ctx || muted) return;
    const now = ctx.currentTime;
    const roadProx = Math.max(0.35, 1.0 - Math.abs(camPos.z + 75) / 80.0);
    cityGain.gain.setTargetAtTime((0.05 + snap.rhythm.cityAmbientLevel * 0.18) * roadProx, now, 0.25);
    cityFilter.frequency.setTargetAtTime(240 + snap.rhythm.trafficDensity * 280, now, 0.25);

    const wf = computePan(waterfallPos.x, waterfallPos.z, camPos, camYaw);
    const wfVol = Math.max(0, 1.0 - wf.dist / 42.0);
    waterfallGain.gain.setTargetAtTime(wfVol * wfVol * 0.34, now, 0.14);
    if (waterfallPanner) waterfallPanner.pan.setTargetAtTime(wf.pan, now, 0.12);

    // Authentic Korean crosswalk acoustic chirp when nearest OSM crosswalk signal is green/blinking
    if (nowMs - lastBeepTime > 480) {
      let best = null;
      for (let i = 0; i < crosswalks.length; i++) {
        const c = crosswalks[i];
        const phase = c.g === 0 ? sigState.ped0 : sigState.ped1;
        if (phase !== "green" && phase !== "blink") continue;
        const mx = (c.a[0] + c.b[0]) * 0.5, mz = (c.a[1] + c.b[1]) * 0.5;
        const info = computePan(mx, mz, camPos, camYaw);
        if (info.dist < 34 && (!best || info.dist < best.dist)) best = { ...info, phase };
      }
      if (best && nowMs - lastBeepTime > (best.phase === "blink" ? 480 : 1250)) {
        lastBeepTime = nowMs;
        playChirp(best.pan, Math.max(0.02, (1 - best.dist / 34) * 0.11));
      }
    }
  }

  function playChirp(pan, vol) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1680, t);
    osc.frequency.exponentialRampToValueAtTime(2180, t + 0.09);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(g);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(masterGain); }
    else g.connect(masterGain);
    osc.start(t); osc.stop(t + 0.18);
  }

  function playHorn(srcX, srcZ, camPos, camYaw, pitchMul = 1.0) {
    if (!unlocked || !ctx || muted) return;
    const { pan, dist } = computePan(srcX, srcZ, camPos, camYaw);
    const vol = Math.max(0.02, Math.min(0.22, (1 - dist / 46) * 0.22));
    const t = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass"; filter.frequency.value = 920 * pitchMul; filter.Q.value = 1.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.025);
    g.gain.setValueAtTime(vol, t + 0.28);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.44);
    [415 * pitchMul, 520 * pitchMul].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth"; osc.frequency.setValueAtTime(freq, t);
      osc.connect(filter); osc.start(t); osc.stop(t + 0.46);
    });
    filter.connect(g);
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(masterGain); }
    else g.connect(masterGain);
  }

  function playFootstep(surface = "granite", running = false) {
    if (!unlocked || !ctx || !noiseBuffer || muted) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer;
    const f = ctx.createBiquadFilter(); f.type = "bandpass";
    f.frequency.value = surface === "marble" ? 1650 + Math.random() * 240 : surface === "asphalt" ? 520 + Math.random() * 120 : 980 + Math.random() * 180;
    f.Q.value = surface === "marble" ? 2.4 : surface === "asphalt" ? 1.2 : 1.8;
    const g = ctx.createGain();
    const vol = (running ? 0.13 : 0.08) * (surface === "marble" ? 1.15 : 1.0);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
    src.connect(f); f.connect(g); g.connect(masterGain);
    src.start(t, Math.random() * 1.4, 0.11);
  }

  function playShutter() {
    if (!unlocked || !ctx || !noiseBuffer || muted) return;
    const t = ctx.currentTime;
    [0, 0.055].forEach((off, idx) => {
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer;
      const f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = idx === 0 ? 2200 : 1500;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t + off); g.gain.linearRampToValueAtTime(idx === 0 ? 0.24 : 0.16, t + off + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.04);
      src.connect(f); f.connect(g); g.connect(masterGain);
      src.start(t + off, 0.1, 0.05);
    });
  }

  function setMuted(flag) {
    muted = !!flag;
    if (masterGain && ctx) masterGain.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.05);
  }

  return { unlock, updateSpatial, playHorn, playFootstep, playShutter, setMuted, isMuted: () => muted };
}
