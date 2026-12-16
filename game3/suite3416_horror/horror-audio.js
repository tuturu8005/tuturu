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

      osc1.type = "sawtooth"; osc1.frequency.value = 46;
      osc2.type = "triangle"; osc2.frequency.value = 69.3;
      lfo.type = "sine"; lfo.frequency.value = 0.22;
      lfoG.gain.value = 18;
      lp.type = "lowpass"; lp.frequency.value = 140;
      droneGain.gain.value = 0.042;

      lfo.connect(lfoG); lfoG.connect(lp.frequency);
      osc1.connect(lp); osc2.connect(lp);
      lp.connect(droneGain); droneGain.connect(c.destination);
      osc1.start(); osc2.start(); lfo.start();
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
      o.connect(g); g.connect(c.destination);
      o.start(t + off); o.stop(t + off + 0.16);
    });
  }

  function updateProximityHeartbeat(nowMs, distMeters) {
    if (muted || distMeters > 15.0) return;
    const norm = Math.max(0, Math.min(1, 1 - (distMeters - 2.0) / 13.0));
    const interval = 1080 - norm * 690;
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
      if (type === "attack") {
        // ★ 1) 쭉 뻗어나가는 피스톤 쉭- 소리 + 2) 0.12초 뒤 묵직한 "퍽!" 타격음! ★
        const zip = c.createOscillator();
        const zg = c.createGain();
        zip.type = "sawtooth";
        zip.frequency.setValueAtTime(190, t);
        zip.frequency.exponentialRampToValueAtTime(760, t + 0.11);
        zg.gain.setValueAtTime(0.11, t);
        zg.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
        zip.connect(zg); zg.connect(c.destination);
        zip.start(t); zip.stop(t + 0.14);

        // "퍽!" 로우 서브 펀치
        const thud = c.createOscillator();
        const tg = c.createGain();
        thud.type = "sine";
        thud.frequency.setValueAtTime(155, t + 0.10);
        thud.frequency.exponentialRampToValueAtTime(34, t + 0.28);
        tg.gain.setValueAtTime(0.32, t + 0.10);
        tg.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
        thud.connect(tg); tg.connect(c.destination);
        thud.start(t + 0.10); thud.stop(t + 0.32);

        // "퍽!" 찰진 임팩트 노이즈 버스트
        const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.12), c.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.032));
        const ns = c.createBufferSource();
        ns.buffer = buf;
        const bp = c.createBiquadFilter();
        bp.type = "bandpass"; bp.frequency.value = 680; bp.Q.value = 1.2;
        const ng = c.createGain();
        ng.gain.setValueAtTime(0.28, t + 0.10);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        ns.connect(bp); bp.connect(ng); ng.connect(c.destination);
        ns.start(t + 0.10);
      } else if (type === "paint") {
        // 부드러운 스프레이/붓칠 치익- 소리
        const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.09), c.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.04));
        const ns = c.createBufferSource(); ns.buffer = buf;
        const hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1800;
        const g = c.createGain(); g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        ns.connect(hp); hp.connect(g); g.connect(c.destination);
        ns.start(t);
      } else if (type === "rgb_chaos") {
        // 마지막 30초 RGB 글리치 경보!
        [440, 622, 880, 1244].forEach((freq, i) => {
          const o = c.createOscillator(); const g = c.createGain();
          o.type = "square";
          o.frequency.setValueAtTime(freq, t + i * 0.07);
          o.frequency.exponentialRampToValueAtTime(freq * 1.35, t + i * 0.07 + 0.11);
          g.gain.setValueAtTime(0.075, t + i * 0.07);
          g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.13);
          o.connect(g); g.connect(c.destination);
          o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.15);
        });
      } else if (type === "scan") {
        const o = c.createOscillator(); const g = c.createGain();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(160, t);
        o.frequency.exponentialRampToValueAtTime(520, t + 0.25);
        o.frequency.exponentialRampToValueAtTime(95, t + 0.72);
        const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 420; f.Q.value = 3;
        g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
        o.connect(f); f.connect(g); g.connect(c.destination);
        o.start(t); o.stop(t + 0.78);
      } else if (type === "ping") {
        const o = c.createOscillator(); const g = c.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(1320, t);
        o.frequency.exponentialRampToValueAtTime(990, t + 0.28);
        g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
        o.connect(g); g.connect(c.destination);
        o.start(t); o.stop(t + 0.32);
      } else if (type === "spot") {
        [880, 932, 415].forEach((freq, i) => {
          const o = c.createOscillator(); const g = c.createGain();
          o.type = "sawtooth";
          o.frequency.setValueAtTime(freq, t);
          o.frequency.linearRampToValueAtTime(freq * (i === 2 ? 0.65 : 1.18), t + 0.38);
          g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
          o.connect(g); g.connect(c.destination);
          o.start(t); o.stop(t + 0.44);
        });
      } else if (type === "jumpscare") {
        const buf = c.createBuffer(1, c.sampleRate * 0.65, c.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.28));
        const noise = c.createBufferSource(); noise.buffer = buf;
        const ng = c.createGain(); ng.gain.setValueAtTime(0.26, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
        noise.connect(ng); ng.connect(c.destination); noise.start(t);

        [110, 622, 666, 1244].forEach((freq) => {
          const o = c.createOscillator(); const g = c.createGain();
          o.type = "sawtooth";
          o.frequency.setValueAtTime(freq, t);
          o.frequency.exponentialRampToValueAtTime(freq * 0.42, t + 0.58);
          g.gain.setValueAtTime(0.11, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.60);
          o.connect(g); g.connect(c.destination);
          o.start(t); o.stop(t + 0.62);
        });
      } else if (type === "door") {
        const o = c.createOscillator(); const g = c.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(140, t);
        o.frequency.exponentialRampToValueAtTime(68, t + 0.14);
        g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        o.connect(g); g.connect(c.destination);
        o.start(t); o.stop(t + 0.18);
      } else {
        const o = c.createOscillator(); const g = c.createGain();
        o.type = "sine"; o.frequency.setValueAtTime(520, t);
        g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        o.connect(g); g.connect(c.destination);
        o.start(t); o.stop(t + 0.09);
      }
    } catch (_) {}
  }

  function setMuted(m) {
    muted = !!m;
    if (droneGain && ctx) droneGain.gain.setValueAtTime(muted ? 0 : 0.042, ctx.currentTime);
  }


  // ★ v10 숨은 사람 미세 소리 힌트 (눈에 보이는 파동 0% — 순수 좌/우 스테레오 패닝 + 거리별 음량/먹먹함으로만 슬쩍 암시!) ★
  function playSpatialHiderHint(pan = 0, distMeters = 10) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const clampedDist = Math.max(1.2, Math.min(22, Number(distMeters) || 10));
    const atten = Math.pow(Math.max(0.08, 1 - clampedDist / 23), 1.45);
    const vol = 0.02 + atten * 0.14;
    const cutoff = 420 + atten * 2400;

    try {
      const lp = c.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(cutoff, t);

      const masterG = c.createGain();
      masterG.gain.setValueAtTime(vol, t);

      if (typeof c.createStereoPanner === "function") {
        const panner = c.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-0.92, Math.min(0.92, pan)), t);
        masterG.connect(panner);
        panner.connect(c.destination);
      } else {
        masterG.connect(c.destination);
      }
      lp.connect(masterG);

      // 짧고 은은한 2음 소리 힌트 (시각 파동 전혀 없이 귀로만 방향/거리 추론!)
      [0, 0.16].forEach((off, idx) => {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = "sine";
        const f0 = idx === 0 ? 780 : 620;
        o.frequency.setValueAtTime(f0, t + off);
        o.frequency.exponentialRampToValueAtTime(f0 * 0.84, t + off + 0.14);
        g.gain.setValueAtTime(0.001, t + off);
        g.gain.linearRampToValueAtTime(0.9, t + off + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.15);
        o.connect(g);
        g.connect(lp);
        o.start(t + off);
        o.stop(t + off + 0.17);
      });
    } catch (_) {}
  }

  return { play, playSpatialHiderHint, startAmbientDrone, updateProximityHeartbeat, setMuted, isMuted: () => muted };
}
