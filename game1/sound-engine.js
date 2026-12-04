let ctx = null;
let muted = localStorage.getItem("game1_mute") === "1";
let bgmNodes = null, bgmMode = null, bgmTimer = null;

function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

export function isMuted() { return muted; }

export function syncMuteButtons() {
  document.querySelectorAll(".btn-mute").forEach((b) => {
    b.textContent = muted ? "🔇" : "🔊";
    b.title = muted ? "소리 켜기" : "소리 끄기";
  });
}

export function toggleMute() {
  muted = !muted;
  localStorage.setItem("game1_mute", muted ? "1" : "0");
  if (bgmNodes && bgmNodes.master && ctx) {
    bgmNodes.master.gain.setTargetAtTime(muted ? 0 : bgmNodes.baseGain, ctx.currentTime, 0.15);
  }
  syncMuteButtons();
  return muted;
}

// 무기 계열별 음색 프로파일 (묵직한 저음 / 날카로운 금속 / 레이저 / 경쾌 탄성)
const FAM_TONE = {
  club:     { f: 115, type: "triangle", ring: 180, dur: 0.19 },
  axe:      { f: 130, type: "sawtooth", ring: 240, dur: 0.20 },
  sword:    { f: 220, type: "triangle", ring: 620, dur: 0.22 },
  katana:   { f: 310, type: "sine",     ring: 920, dur: 0.24 },
  knife:    { f: 280, type: "triangle", ring: 780, dur: 0.18 },
  dagger:   { f: 350, type: "sine",     ring: 1050, dur: 0.16 },
  trident:  { f: 195, type: "triangle", ring: 540, dur: 0.22 },
  scythe:   { f: 165, type: "sawtooth", ring: 490, dur: 0.24 },
  saber:    { f: 240, type: "sawtooth", ring: 480, dur: 0.22 },
  umbrella: { f: 260, type: "sine",     ring: 520, dur: 0.17 },
  leek:     { f: 300, type: "triangle", ring: 440, dur: 0.15 },
  fish:     { f: 210, type: "sine",     ring: 340, dur: 0.16 }
};

const EL_ACCENT = {
  normal: 0, fire: -25, water: 30, thunder: 120, poison: -40, ice: 180, dark: -65, sun: 220
};

export function playHammerHit(family = "sword", element = "normal", lv = 0, beat = 1) {
  if (muted) return;
  try {
    const c = ac(), t = c.currentTime;
    const p = FAM_TONE[family] || FAM_TONE.sword;
    const pitch = 1 + beat * 0.08 + Math.min(lv, 25) * 0.012;

    // 1. 묵직한 저음 타격 바디
    const sub = c.createOscillator(), sg = c.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(p.f * 0.72 * pitch, t);
    sub.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    sg.gain.setValueAtTime(0.22, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    sub.connect(sg); sg.connect(c.destination); sub.start(t); sub.stop(t + 0.17);

    // 2. 무기 재질 + 속성 공명음
    const ring = c.createOscillator(), rg = c.createGain();
    ring.type = p.type;
    const rFreq = Math.max(120, (p.ring + (EL_ACCENT[element] || 0)) * pitch);
    ring.frequency.setValueAtTime(rFreq, t);
    ring.frequency.exponentialRampToValueAtTime(rFreq * (family === "saber" ? 1.25 : 0.88), t + p.dur);
    rg.gain.setValueAtTime(0.11, t);
    rg.gain.exponentialRampToValueAtTime(0.001, t + p.dur);
    ring.connect(rg); rg.connect(c.destination); ring.start(t); ring.stop(t + p.dur + 0.02);
  } catch (_) {}
}

export function playEnhanceResult(type, family = "sword", element = "normal", lv = 0) {
  if (muted) return;
  try {
    const c = ac(), t = c.currentTime;
    if (type === "success") {
      const notes = lv >= 15 ? [392, 523, 659, 784, 1046] : lv >= 10 ? [392, 523, 659, 784] : [440, 554, 659];
      notes.forEach((f, i) => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = element === "sun" || lv >= 15 ? "triangle" : "sine";
        o.frequency.setValueAtTime(f, t + i * 0.075);
        g.gain.setValueAtTime(0.14, t + i * 0.075);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.075 + 0.36);
        o.connect(g); g.connect(c.destination); o.start(t + i * 0.075); o.stop(t + i * 0.075 + 0.38);
      });
    } else if (type === "break") {
      [180, 115, 65].forEach((f, i) => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(f, t + i * 0.06);
        o.frequency.exponentialRampToValueAtTime(28, t + i * 0.06 + 0.35);
        g.gain.setValueAtTime(0.16, t + i * 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.38);
        o.connect(g); g.connect(c.destination); o.start(t + i * 0.06); o.stop(t + i * 0.06 + 0.4);
      });
    } else {
      const o = c.createOscillator(), g = c.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(190, t + 0.2);
      g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.24);
    }
  } catch (_) {}
}

export function playRerollTick(step, total) {
  if (muted) return;
  try {
    const c = ac(), t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(220 + (step / total) * 260, t);
    g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.1);
  } catch (_) {}
}

export function playSeaSfx(type) {
  if (muted) return;
  try {
    const c = ac(), t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    if (type === "warn") {
      o.type = "sawtooth"; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(260, t + 0.14);
      g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    } else {
      o.type = type === "splash" ? "sine" : "triangle";
      o.frequency.setValueAtTime(type === "cast" ? 220 : type === "splash" ? 340 : 440, t);
      o.frequency.exponentialRampToValueAtTime(type === "cast" ? 520 : type === "splash" ? 110 : 880, t + 0.15);
      g.gain.setValueAtTime(0.1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    }
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.18);
  } catch (_) {}
}

// 잔잔한 파도/바람(normal) & 몽환적 심연 저음(chaos) BGM
export function stopSeaBgm() {
  clearInterval(bgmTimer); bgmTimer = null; bgmMode = null;
  if (!bgmNodes) return;
  const old = bgmNodes; bgmNodes = null;
  try {
    if (ctx && old.master) old.master.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
    setTimeout(() => { old.stopList.forEach((n) => { try { n.stop(); } catch (_) {} }); }, 420);
  } catch (_) {}
}

export function startSeaBgm(mode = "normal") {
  if (bgmMode === mode && bgmNodes) return;
  stopSeaBgm();
  bgmMode = mode;
  try {
    const c = ac(), t = c.currentTime;
    const master = c.createGain();
    const baseGain = mode === "chaos" ? 0.11 : 0.16;
    master.gain.setValueAtTime(0.0001, t);
    master.gain.setTargetAtTime(muted ? 0 : baseGain, t, 0.5);
    master.connect(c.destination);
    const stopList = [];

    if (mode === "normal") {
      // 부드러운 핑크/브라운 노이즈 버퍼 (파도 소리)
      const len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), ch = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; ch[i] = last * 3.2; }
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
      const filt = c.createBiquadFilter(); filt.type = "lowpass"; filt.frequency.value = 340;
      const waveGain = c.createGain(); waveGain.gain.value = 0.65;
      const lfo = c.createOscillator(), lfoG = c.createGain();
      lfo.frequency.value = 0.14; lfoG.gain.value = 210; // ~7초 주기 잔잔한 파도
      lfo.connect(lfoG); lfoG.connect(filt.frequency);
      src.connect(filt); filt.connect(waveGain); waveGain.connect(master);
      src.start(t); lfo.start(t); stopList.push(src, lfo);

      // 아주 가끔 멀리서 들리는 잔잔한 갈매기 울음
      bgmTimer = setInterval(() => {
        if (muted || bgmMode !== "normal" || Math.random() > 0.35) return;
        try {
          const now = c.currentTime, g = c.createGain(), o = c.createOscillator();
          o.type = "sine"; o.frequency.setValueAtTime(1450, now);
          o.frequency.exponentialRampToValueAtTime(1920, now + 0.14);
          o.frequency.exponentialRampToValueAtTime(1250, now + 0.42);
          g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(0.045, now + 0.1);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
          o.connect(g); g.connect(master); o.start(now); o.stop(now + 0.48);
        } catch (_) {}
      }, 9000);
    } else {
      // 혼돈 심연: 귀 안 아픈 깊은 몽환 드론 + 은은한 저음 맥박
      const d1 = c.createOscillator(), d2 = c.createOscillator(), filt = c.createBiquadFilter();
      d1.type = "sine"; d1.frequency.value = 55;
      d2.type = "triangle"; d2.frequency.value = 82.4;
      filt.type = "lowpass"; filt.frequency.value = 190;
      const pulse = c.createOscillator(), pG = c.createGain();
      pulse.frequency.value = 0.45; pG.gain.value = 55;
      pulse.connect(pG); pG.connect(filt.frequency);
      d1.connect(filt); d2.connect(filt); filt.connect(master);
      d1.start(t); d2.start(t); pulse.start(t); stopList.push(d1, d2, pulse);
    }
    bgmNodes = { master, baseGain, stopList };
  } catch (_) {}
}
