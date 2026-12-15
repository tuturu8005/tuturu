export function createHorrorAudio() {
  let ctx = null;
  let muted = false;
  let droneGain = null;
  let droneStarted = false;
  let lastBeatAt = 0;

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function startAmbientDrone() {
    const c = ensure();
    if (!c || droneStarted) return;
    droneStarted = true;
    try {
      const osc1 = c.createOscillator();
      const osc2 = c.createOscillator();
      const lfo = c.createOscillator();
      const lfoG = c.createGain();
      const lp = c.createBiquadFilter();
      droneGain = c.createGain();

      osc1.type = "sawtooth";
      osc1.frequency.value = 46;
      osc2.type = "triangle";
      osc2.frequency.value = 69.3;
      lfo.type = "sine";
      lfo.frequency.value = 0.22;
      lfoG.gain.value = 18;
      lp.type = "lowpass";
      lp.frequency.value = 140;
      droneGain.gain.value = 0.045;

      lfo.connect(lfoG);
      lfoG.connect(lp.frequency);
      osc1.connect(lp);
      osc2.connect(lp);
      lp.connect(droneGain);
      droneGain.connect(c.destination);
      osc1.start();
      osc2.start();
      lfo.start();
    } catch (_) {}
  }

  function playHeartbeat(intensity = 0.5) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    [0, 0.16].forEach((off, idx) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(idx === 0 ? 64 : 52, t + off);
      o.frequency.exponentialRampToValueAtTime(28, t + off + 0.13);
      const vol = Math.min(0.32, 0.07 + intensity * 0.24) * (idx === 0 ? 1.0 : 0.72);
      g.gain.setValueAtTime(0.001, t + off);
      g.gain.linearRampToValueAtTime(vol, t + off + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.15);
      o.connect(g);
      g.connect(c.destination);
      o.start(t + off);
      o.stop(t + off + 0.16);
    });
  }

  function updateProximityHeartbeat(nowMs, distMeters) {
    if (muted || distMeters > 15.0) return;
    const norm = Math.max(0, Math.min(1, 1 - (distMeters - 2.0) / 13.0));
    const interval = 1080 - norm * 690; // 1.08s far -> 0.39s right behind you!
    if (nowMs - lastBeatAt >= interval) {
      lastBeatAt = nowMs;
      playHeartbeat(norm);
    }
  }

  function play(type) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    try {
      if (type === "morph") {
        // Optical chameleon shimmer
        [520, 780, 1180].forEach((freq, i) => {
          const o = c.createOscillator();
          const g = c.createGain();
          o.type = "sine";
          o.frequency.setValueAtTime(freq, t + i * 0.045);
          o.frequency.exponentialRampToValueAtTime(freq * 1.45, t + i * 0.045 + 0.16);
          g.gain.setValueAtTime(0.06, t + i * 0.045);
          g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.045 + 0.18);
          o.connect(g); g.connect(c.destination);
          o.start(t + i * 0.045); o.stop(t + i * 0.045 + 0.20);
        });
      } else if (type === "scan") {
        // Deep thermal sonar sweep
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(160, t);
        o.frequency.exponentialRampToValueAtTime(520, t + 0.25);
        o.frequency.exponentialRampToValueAtTime(95, t + 0.72);
        const f = c.createBiquadFilter();
        f.type = "bandpass"; f.frequency.value = 420; f.Q.value = 3;
        g.gain.setValueAtTime(0.14, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
        o.connect(f); f.connect(g); g.connect(c.destination);
        o.start(t); o.stop(t + 0.78);
      } else if (type === "attack") {
        // Heavy metallic claw slash
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(340, t);
        o.frequency.exponentialRampToValueAtTime(55, t + 0.22);
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        o.connect(g); g.connect(c.destination);
        o.start(t); o.stop(t + 0.25);
      } else if (type === "ping") {
        // Eerie chameleon location ping
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(1320, t);
        o.frequency.exponentialRampToValueAtTime(990, t + 0.28);
        g.gain.setValueAtTime(0.09, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
        o.connect(g); g.connect(c.destination);
        o.start(t); o.stop(t + 0.32);
      } else if (type === "spot") {
        // RB-Y1 target-locked screech!
        [880, 932, 415].forEach((freq, i) => {
          const o = c.createOscillator();
          const g = c.createGain();
          o.type = "sawtooth";
          o.frequency.setValueAtTime(freq, t);
          o.frequency.linearRampToValueAtTime(freq * (i === 2 ? 0.65 : 1.18), t + 0.38);
          g.gain.setValueAtTime(0.09, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
          o.connect(g); g.connect(c.destination);
          o.start(t); o.stop(t + 0.44);
        });
      } else if (type === "jumpscare") {
        // Distorted nightmare robotic scream + sub boom!
        const buf = c.createBuffer(1, c.sampleRate * 0.65, c.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.28));
        const noise = c.createBufferSource();
        noise.buffer = buf;
        const ng = c.createGain();
        ng.gain.setValueAtTime(0.26, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
        noise.connect(ng); ng.connect(c.destination);
        noise.start(t);

        [110, 622, 666, 1244].forEach((freq) => {
          const o = c.createOscillator();
          const g = c.createGain();
          o.type = "sawtooth";
          o.frequency.setValueAtTime(freq, t);
          o.frequency.exponentialRampToValueAtTime(freq * 0.42, t + 0.58);
          g.gain.setValueAtTime(0.11, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.60);
          o.connect(g); g.connect(c.destination);
          o.start(t); o.stop(t + 0.62);
        });
      } else if (type === "door") {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(140, t);
        o.frequency.exponentialRampToValueAtTime(68, t + 0.14);
        g.gain.setValueAtTime(0.12, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        o.connect(g); g.connect(c.destination);
        o.start(t); o.stop(t + 0.18);
      } else {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(520, t);
        g.gain.setValueAtTime(0.05, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        o.connect(g); g.connect(c.destination);
        o.start(t); o.stop(t + 0.09);
      }
    } catch (_) {}
  }

  function setMuted(m) {
    muted = !!m;
    if (droneGain && ctx) droneGain.gain.setValueAtTime(muted ? 0 : 0.045, ctx.currentTime);
  }

  return { play, startAmbientDrone, updateProximityHeartbeat, setMuted, isMuted: () => muted };
}
