export function createParadoxAudio() {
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
      o1.type = "sine"; o1.frequency.value = 50;
      o2.type = "triangle"; o2.frequency.value = 75;
      lp.type = "lowpass"; lp.frequency.value = 130;
      droneGain.gain.value = 0.028;
      o1.connect(lp); o2.connect(lp); lp.connect(droneGain); droneGain.connect(c.destination);
      o1.start(); o2.start();
    } catch (_) {}
  }

  function play(type) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    try {
      if (type === "meeting" || type === "report") {
        const freqs = type === "report" ? [220, 311, 440, 622] : [261, 392, 523];
        freqs.forEach((f, i) => {
          const o = c.createOscillator(), g = c.createGain();
          o.type = "sawtooth";
          o.frequency.setValueAtTime(f, t + i * 0.03);
          o.frequency.exponentialRampToValueAtTime(f * 0.96, t + 0.85);
          const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1350;
          g.gain.setValueAtTime(0.001, t + i * 0.03);
          g.gain.linearRampToValueAtTime(0.11, t + i * 0.03 + 0.04);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.90);
          o.connect(lp); lp.connect(g); g.connect(c.destination);
          o.start(t + i * 0.03); o.stop(t + 0.94);
        });
      } else if (type === "kill") {
        const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.24), c.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.07));
        const ns = c.createBufferSource(); ns.buffer = buf;
        const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1600;
        const ng = c.createGain(); ng.gain.setValueAtTime(0.28, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        ns.connect(bp); bp.connect(ng); ng.connect(c.destination); ns.start(t);

        const o = c.createOscillator(), g = c.createGain();
        o.type = "sawtooth"; o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(36, t + 0.34);
        g.gain.setValueAtTime(0.26, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.38);
      } else if (type === "vent") {
        const o = c.createOscillator(), g = c.createGain();
        o.type = "triangle"; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(420, t + 0.14);
        o.frequency.exponentialRampToValueAtTime(92, t + 0.28);
        g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.32);
      } else if (type === "sabotage") {
        [0, 0.35].forEach((off) => {
          const o = c.createOscillator(), g = c.createGain();
          o.type = "sawtooth"; o.frequency.setValueAtTime(530, t + off); o.frequency.linearRampToValueAtTime(300, t + off + 0.28);
          g.gain.setValueAtTime(0.11, t + off); g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.30);
          o.connect(g); g.connect(c.destination); o.start(t + off); o.stop(t + off + 0.32);
        });
      } else if (type === "pickup" || type === "task_done" || type === "unlock") {
        const seq = type === "unlock" ? [440, 554, 659, 880] : [523, 659, 880];
        seq.forEach((f, i) => {
          const o = c.createOscillator(), g = c.createGain();
          o.type = "triangle"; o.frequency.setValueAtTime(f, t + i * 0.065);
          g.gain.setValueAtTime(0.10, t + i * 0.065); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.065 + 0.22);
          o.connect(g); g.connect(c.destination); o.start(t + i * 0.065); o.stop(t + i * 0.065 + 0.24);
        });
      } else if (type === "vote" || type === "cctv") {
        const o = c.createOscillator(), g = c.createGain();
        o.type = type === "cctv" ? "square" : "sine";
        o.frequency.setValueAtTime(type === "cctv" ? 960 : 740, t);
        o.frequency.setValueAtTime(type === "cctv" ? 1220 : 980, t + 0.045);
        g.gain.setValueAtTime(0.075, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.14);
      } else if (type === "eject") {
        const o = c.createOscillator(), g = c.createGain();
        o.type = "sine"; o.frequency.setValueAtTime(320, t); o.frequency.exponentialRampToValueAtTime(68, t + 1.15);
        g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.20);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 1.22);
      } else if (type === "wrong") {
        [185, 140].forEach((f, i) => {
          const o = c.createOscillator(), g = c.createGain();
          o.type = "sawtooth"; o.frequency.setValueAtTime(f, t + i * 0.11);
          g.gain.setValueAtTime(0.11, t + i * 0.11); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.15);
          o.connect(g); g.connect(c.destination); o.start(t + i * 0.11); o.stop(t + i * 0.11 + 0.17);
        });
      } else if (type === "door") {
        const o = c.createOscillator(), g = c.createGain();
        o.type = "sine"; o.frequency.setValueAtTime(145, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.16);
        g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.20);
      } else {
        const o = c.createOscillator(), g = c.createGain();
        o.type = "sine"; o.frequency.setValueAtTime(620, t);
        g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.07);
      }
    } catch (_) {}
  }

  function setMuted(m) {
    muted = !!m;
    if (droneGain && ctx) droneGain.gain.setValueAtTime(muted ? 0 : 0.028, ctx.currentTime);
  }

  return { play, startDrone, setMuted, isMuted: () => muted };
}
