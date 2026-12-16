export function createDeadlockAudio() {
  let ctx = null;
  let muted = false;
  let droneStarted = false;
  let droneGain = null;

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

  function startDrone() {
    const c = ensure();
    if (!c || droneStarted) return;
    droneStarted = true;
    try {
      const o1 = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter();
      droneGain = c.createGain();
      o1.type = "sine"; o1.frequency.value = 52;
      o2.type = "triangle"; o2.frequency.value = 78;
      lp.type = "lowpass"; lp.frequency.value = 140;
      droneGain.gain.value = 0.036;
      o1.connect(lp); o2.connect(lp); lp.connect(droneGain); droneGain.connect(c.destination);
      o1.start(); o2.start();
    } catch (_) {}
  }

  function play(type) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    try {
      if (type === "clue") {
        [523, 659, 880].forEach((f, i) => {
          const o = c.createOscillator(), g = c.createGain();
          o.type = "triangle";
          o.frequency.setValueAtTime(f, t + i * 0.07);
          g.gain.setValueAtTime(0.09, t + i * 0.07);
          g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.24);
          o.connect(g); g.connect(c.destination);
          o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.26);
        });
      } else if (type === "servo") {
        // RB-Y1이 등 뒤에서 스르륵 고개 돌리는 서보 기괴음!
        const o = c.createOscillator(), g = c.createGain();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(110, t);
        o.frequency.linearRampToValueAtTime(240, t + 0.22);
        o.frequency.linearRampToValueAtTime(88, t + 0.45);
        const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 380; f.Q.value = 4;
        g.gain.setValueAtTime(0.09, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
        o.connect(f); f.connect(g); g.connect(c.destination);
        o.start(t); o.stop(t + 0.48);
      } else if (type === "vr") {
        const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.22), c.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.4 * Math.exp(-i / (c.sampleRate * 0.14));
        const ns = c.createBufferSource(); ns.buffer = buf;
        const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1200;
        const g = c.createGain(); g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        ns.connect(bp); bp.connect(g); g.connect(c.destination); ns.start(t);
      } else if (type === "unlock") {
        [440, 554, 659, 880].forEach((f, i) => {
          const o = c.createOscillator(), g = c.createGain();
          o.type = "sine"; o.frequency.setValueAtTime(f, t + i * 0.08);
          g.gain.setValueAtTime(0.11, t + i * 0.08);
          g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.26);
          o.connect(g); g.connect(c.destination); o.start(t + i * 0.08); o.stop(t + i * 0.08 + 0.28);
        });
      } else if (type === "wrong") {
        [180, 140].forEach((f, i) => {
          const o = c.createOscillator(), g = c.createGain();
          o.type = "sawtooth"; o.frequency.setValueAtTime(f, t + i * 0.12);
          g.gain.setValueAtTime(0.12, t + i * 0.12);
          g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.12 + 0.16);
          o.connect(g); g.connect(c.destination); o.start(t + i * 0.12); o.stop(t + i * 0.12 + 0.18);
        });
      } else if (type === "bpm") {
        const o = c.createOscillator(), g = c.createGain();
        o.type = "sine"; o.frequency.setValueAtTime(980, t);
        g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.08);
      } else if (type === "jumpscare") {
        const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.72), c.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.34));
        const ns = c.createBufferSource(); ns.buffer = buf;
        const ng = c.createGain(); ng.gain.setValueAtTime(0.28, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
        ns.connect(ng); ng.connect(c.destination); ns.start(t);
        [110, 587, 622, 1175].forEach((f) => {
          const o = c.createOscillator(), g = c.createGain();
          o.type = "sawtooth"; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.62);
          g.gain.setValueAtTime(0.10, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.64);
          o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.66);
        });
      } else if (type === "door") {
        const o = c.createOscillator(), g = c.createGain();
        o.type = "sine"; o.frequency.setValueAtTime(145, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.16);
        g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.20);
      } else {
        const o = c.createOscillator(), g = c.createGain();
        o.type = "sine"; o.frequency.setValueAtTime(640, t);
        g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.07);
      }
    } catch (_) {}
  }

  function setMuted(m) {
    muted = !!m;
    if (droneGain && ctx) droneGain.gain.setValueAtTime(muted ? 0 : 0.036, ctx.currentTime);
  }

  return { play, startDrone, setMuted, isMuted: () => muted };
}
