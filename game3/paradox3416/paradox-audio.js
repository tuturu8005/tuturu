export function createParadoxAudio() {
  let ctx = null;
  let muted = false;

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

  function play(type) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    try {
      if (type === "rewind") {
        // 테이프 역재생 타임루프 굉음!
        [180, 320, 560, 920].forEach((f, i) => {
          const o = c.createOscillator(); const g = c.createGain();
          o.type = "sawtooth";
          o.frequency.setValueAtTime(f * 1.4, t + i * 0.06);
          o.frequency.exponentialRampToValueAtTime(f * 0.35, t + i * 0.06 + 0.28);
          g.gain.setValueAtTime(0.08, t + i * 0.06);
          g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.30);
          o.connect(g); g.connect(c.destination);
          o.start(t + i * 0.06); o.stop(t + i * 0.06 + 0.32);
        });
      } else if (type === "rip") {
        // 화면 HUD 뜯어내는 찢김+디지털 퍽!
        const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.14), c.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.05));
        const ns = c.createBufferSource(); ns.buffer = buf;
        const hp = c.createBiquadFilter(); hp.type = "bandpass"; hp.frequency.value = 1400;
        const g = c.createGain(); g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        ns.connect(hp); hp.connect(g); g.connect(c.destination); ns.start(t);

        const o = c.createOscillator(); const og = c.createGain();
        o.type = "triangle"; o.frequency.setValueAtTime(280, t); o.frequency.exponentialRampToValueAtTime(760, t + 0.11);
        og.gain.setValueAtTime(0.12, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
        o.connect(og); og.connect(c.destination); o.start(t); o.stop(t + 0.14);
      } else if (type === "throw") {
        const o = c.createOscillator(); const g = c.createGain();
        o.type = "sine"; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.18);
        g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.20);
      } else if (type === "place") {
        const o = c.createOscillator(); const g = c.createGain();
        o.type = "square"; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(440, t + 0.12);
        g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.15);
      } else if (type === "hijack") {
        // 감각 강탈 불협화음 글리치!
        [330, 351, 660, 702].forEach((f) => {
          const o = c.createOscillator(); const g = c.createGain();
          o.type = "sawtooth";
          o.frequency.setValueAtTime(f, t);
          o.frequency.linearRampToValueAtTime(f * 0.65, t + 0.34);
          g.gain.setValueAtTime(0.065, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
          o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.38);
        });
      } else if (type === "blackout") {
        const o = c.createOscillator(); const g = c.createGain();
        o.type = "sawtooth"; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(32, t + 0.55);
        g.gain.setValueAtTime(0.20, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.60);
      } else if (type === "cctv") {
        const o = c.createOscillator(); const g = c.createGain();
        o.type = "square"; o.frequency.setValueAtTime(980, t); o.frequency.setValueAtTime(1240, t + 0.04);
        g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.11);
      } else if (type === "score") {
        [523, 659, 784].forEach((f, i) => {
          const o = c.createOscillator(); const g = c.createGain();
          o.type = "triangle"; o.frequency.setValueAtTime(f, t + i * 0.055);
          g.gain.setValueAtTime(0.09, t + i * 0.055); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.16);
          o.connect(g); g.connect(c.destination); o.start(t + i * 0.055); o.stop(t + i * 0.055 + 0.18);
        });
      } else if (type === "shatter") {
        const o = c.createOscillator(); const g = c.createGain();
        o.type = "sawtooth"; o.frequency.setValueAtTime(840, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.24);
        g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.28);
      } else {
        const o = c.createOscillator(); const g = c.createGain();
        o.type = "sine"; o.frequency.setValueAtTime(520, t);
        g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.09);
      }
    } catch (_) {}
  }

  return {
    play,
    setMuted: (m) => { muted = !!m; },
    isMuted: () => muted
  };
}
