import { getSunInfo } from "./sword-data.js";

let ctx = null;
let muted = localStorage.getItem("game1_mute") === "1";
let bgmNodes = null, bgmTrack = null, bgmTimer = null;
let desiredTrack = null;

function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

// 모바일/브라우저 자동재생 정책 대응: 첫 터치 시 대기 중인 BGM 자연스럽게 시작
if (typeof window !== "undefined") {
  const unlockAudio = () => {
    try {
      if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
      if (desiredTrack && !bgmNodes && !muted) startBgm(desiredTrack);
    } catch (_) {}
  };
  window.addEventListener("pointerdown", unlockAudio, { passive: true });
  window.addEventListener("keydown", unlockAudio, { passive: true });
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
  } else if (!muted && desiredTrack) {
    startBgm(desiredTrack);
  }
  syncMuteButtons();
  return muted;
}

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

    const sub = c.createOscillator(), sg = c.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(p.f * 0.72 * pitch, t);
    sub.frequency.exponentialRampToValueAtTime(42, t + 0.15);
    sg.gain.setValueAtTime(0.24, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    sub.connect(sg); sg.connect(c.destination); sub.start(t); sub.stop(t + 0.19);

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
    o.type = type === "splash" ? "sine" : "triangle";
    o.frequency.setValueAtTime(type === "cast" ? 220 : type === "splash" ? 340 : 440, t);
    o.frequency.exponentialRampToValueAtTime(type === "cast" ? 520 : type === "splash" ? 110 : 880, t + 0.15);
    g.gain.setValueAtTime(0.1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.18);
  } catch (_) {}
}

// 멀리서 들리는 부드러운 원거리 갈매기 소리 (낮/노을 전용)
function playDistantGull(c, dest) {
  const now = c.currentTime;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass"; bp.frequency.value = 1150; bp.Q.value = 3.2;
  bp.connect(dest);

  [0, 0.42].forEach((offset, idx) => {
    const t0 = now + offset;
    const o = c.createOscillator(), g = c.createGain();
    o.type = "triangle";
    const startF = idx === 0 ? 1180 : 1080;
    o.frequency.setValueAtTime(startF, t0);
    o.frequency.exponentialRampToValueAtTime(startF * 1.18, t0 + 0.11);
    o.frequency.exponentialRampToValueAtTime(startF * 0.78, t0 + 0.34);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(idx === 0 ? 0.022 : 0.015, t0 + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.36);
    o.connect(g); g.connect(bp); o.start(t0); o.stop(t0 + 0.38);
  });
}

function playNote(c, dest, freq, start, dur, type = "triangle", peak = 0.25, filtFreq = 1800) {
  if (!freq || freq <= 0) return;
  const o = c.createOscillator();
  const g = c.createGain();
  const f = c.createBiquadFilter();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  f.type = "lowpass";
  f.frequency.setValueAtTime(filtFreq, start);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(peak, start + Math.min(0.04, dur * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(f); f.connect(g); g.connect(dest);
  o.start(start); o.stop(start + dur + 0.03);
}

function playDrumHit(c, dest, start, pitch = 95, peak = 0.45, dur = 0.22) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(pitch, start);
  o.frequency.exponentialRampToValueAtTime(32, start + dur);
  g.gain.setValueAtTime(peak, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g); g.connect(dest);
  o.start(start); o.stop(start + dur + 0.02);
}

export function stopBgm() {
  clearInterval(bgmTimer); bgmTimer = null; bgmTrack = null;
  if (!bgmNodes) return;
  const old = bgmNodes; bgmNodes = null;
  try {
    if (ctx && old.master) old.master.gain.setTargetAtTime(0, ctx.currentTime, 0.14);
    setTimeout(() => { old.stopList.forEach((n) => { try { n.stop(); } catch (_) {} }); }, 400);
  } catch (_) {}
}

export function startBgm(track = "home") {
  desiredTrack = track;
  if (bgmTrack === track && bgmNodes) return;
  stopBgm();
  bgmTrack = track;

  try {
    const c = ac(), t = c.currentTime;
    const master = c.createGain();
    const baseGain = track === "battle" ? 0.15 : track === "sea" ? 0.16 : track === "home" ? 0.11 : 0.12;
    master.gain.setValueAtTime(0.0001, t);
    master.gain.setTargetAtTime(muted ? 0 : baseGain, t, 0.45);
    master.connect(c.destination);
    const stopList = [];

    if (track === "sea") {
      // 기존 잔잔한 파도 소리 100% 그대로 유지
      const len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), ch = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; ch[i] = last * 3.2; }
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
      const filt = c.createBiquadFilter(); filt.type = "lowpass"; filt.frequency.value = 340;
      const waveGain = c.createGain(); waveGain.gain.value = 0.65;
      const lfo = c.createOscillator(), lfoG = c.createGain();
      lfo.frequency.value = 0.14; lfoG.gain.value = 210;
      lfo.connect(lfoG); lfoG.connect(filt.frequency);
      src.connect(filt); filt.connect(waveGain); waveGain.connect(master);
      src.start(t); lfo.start(t); stopList.push(src, lfo);

      bgmTimer = setInterval(() => {
        if (muted || bgmTrack !== "sea" || Math.random() > 0.35) return;
        if (getSunInfo(new Date()).elevDeg < -2) return;
        try { playDistantGull(c, master); } catch (_) {}
      }, 15000);

    } else if (track === "home") {
      // 메인 화면(검 강화 홈): 포근하고 은근히 모험심 자극하는 대장간·항구 마을 테마 (A minor / C major)
      const chords = [
        [220.0, 261.63, 329.63], // Am
        [174.61, 220.0, 261.63], // F
        [130.81, 196.0, 261.63], // C
        [196.0, 246.94, 293.66]  // G
      ];
      const melody = [
        329.63, 392.00, 440.00, 392.00, 329.63, 0, 293.66, 329.63,
        349.23, 440.00, 523.25, 440.00, 392.00, 0, 329.63, 293.66,
        261.63, 329.63, 392.00, 523.25, 440.00, 392.00, 329.63, 0,
        293.66, 329.63, 392.00, 329.63, 293.66, 246.94, 220.00, 0
      ];
      let step = 0;
      const tick = () => {
        if (muted || bgmTrack !== "home") return;
        const now = c.currentTime;
        if (step % 8 === 0) {
          const ch = chords[Math.floor((step % 32) / 8)];
          ch.forEach((f) => playNote(c, master, f, now, 2.3, "sine", 0.12, 750));
        }
        const m = melody[step % melody.length];
        if (m) playNote(c, master, m, now, 0.42, "triangle", 0.24, 1500);
        if (step % 4 === 0) {
          const bass = chords[Math.floor((step % 32) / 8)][0] * 0.5;
          playNote(c, master, bass, now, 0.85, "triangle", 0.16, 420);
        }
        step++;
      };
      tick();
      bgmTimer = setInterval(tick, 320);

    } else if (track === "battle") {
      // 콜로세움 전투 BGM: 긴장되고 웅장한 검투사 오케스트라 테마 (D minor · 132 BPM)
      const ostinato = [146.83, 146.83, 174.61, 146.83, 220.00, 146.83, 196.00, 174.61];
      const brass = [
        293.66, 0, 0, 349.23, 440.00, 0, 392.00, 349.23,
        329.63, 0, 349.23, 392.00, 349.23, 0, 293.66, 0,
        440.00, 0, 0, 466.16, 523.25, 0, 466.16, 440.00,
        392.00, 0, 349.23, 329.63, 293.66, 0, 220.00, 0
      ];
      const bassRoot = [73.42, 58.27, 65.41, 55.00]; // D2, Bb1, C2, A1
      let step = 0;
      const tick = () => {
        if (muted || bgmTrack !== "battle") return;
        const now = c.currentTime;
        // 웅장한 전쟁 북(팀파니) 패턴
        if (step % 4 === 0) playDrumHit(c, master, now, 92, 0.52, 0.22);
        else if (step % 4 === 2) playDrumHit(c, master, now, 68, 0.34, 0.16);
        else if (step % 8 === 7) playDrumHit(c, master, now, 115, 0.28, 0.12);

        // 현악 스타카토 오스티나토
        const ost = ostinato[step % ostinato.length];
        playNote(c, master, ost, now, 0.18, "sawtooth", 0.14, 720);

        // 장중한 금관 브라스(호른) 화음 & 멜로디
        if (step % 8 === 0) {
          const root = bassRoot[Math.floor((step % 32) / 8)];
          playNote(c, master, root, now, 1.7, "sawtooth", 0.22, 340);
          playNote(c, master, root * 1.5, now, 1.7, "triangle", 0.15, 580);
        }
        const lead = brass[step % brass.length];
        if (lead) {
          playNote(c, master, lead, now, 0.52, "sawtooth", 0.2, 1250);
          playNote(c, master, lead * 0.5, now, 0.52, "triangle", 0.14, 700);
        }
        step++;
      };
      tick();
      bgmTimer = setInterval(tick, 225);

    } else if (track === "chaos_east") {
      // 동해 혼돈 《❄️ 백야의 빙해구》: 서늘한 극지 설풍 + 몽환적 크리스탈 빙결 종소리 + 긴장 펄스
      const len = c.sampleRate * 3, buf = c.createBuffer(1, len, c.sampleRate), ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * 0.55;
      const wind = c.createBufferSource(); wind.buffer = buf; wind.loop = true;
      const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1450; bp.Q.value = 2.8;
      const wLfo = c.createOscillator(), wLfoG = c.createGain();
      wLfo.frequency.value = 0.22; wLfoG.gain.value = 520;
      wLfo.connect(wLfoG); wLfoG.connect(bp.frequency);
      const windG = c.createGain(); windG.gain.value = 0.22;
      wind.connect(bp); bp.connect(windG); windG.connect(master);
      wind.start(t); wLfo.start(t); stopList.push(wind, wLfo);

      // 서늘한 고음 빙결 드론 (F#m9)
      const pad = c.createOscillator(), padG = c.createGain();
      pad.type = "sine"; pad.frequency.value = 185.0; // F#3
      padG.gain.value = 0.18;
      pad.connect(padG); padG.connect(master); pad.start(t); stopList.push(pad);

      // 크리스탈 얼음 아르페지오 & 극지 펄스
      const iceNotes = [739.99, 880.0, 1108.73, 1318.51, 1479.98, 1108.73, 987.77, 880.0];
      let step = 0;
      const tick = () => {
        if (muted || bgmTrack !== "chaos_east") return;
        const now = c.currentTime;
        const n = iceNotes[step % iceNotes.length];
        playNote(c, master, n, now, 0.55, "sine", 0.19, 3200);
        if (step % 2 === 0) playNote(c, master, n * 0.5, now + 0.04, 0.45, "triangle", 0.1, 1800);
        if (step % 4 === 0) playDrumHit(c, master, now, 118, 0.24, 0.14);
        step++;
      };
      tick();
      bgmTimer = setInterval(tick, 310);

    } else {
      // 서해 혼돈 심연 (chaos_west): 깊고 어두운 심해 저주파 드론 + 불길한 심장 박동 + 불협화음 숨결
      const d1 = c.createOscillator(), d2 = c.createOscillator(), filt = c.createBiquadFilter();
      d1.type = "sine"; d1.frequency.value = 55;
      d2.type = "sawtooth"; d2.frequency.value = 58.27; // 불길한 단2도 간섭
      filt.type = "lowpass"; filt.frequency.value = 165;
      const pulse = c.createOscillator(), pG = c.createGain();
      pulse.frequency.value = 0.55; pG.gain.value = 65;
      pulse.connect(pG); pG.connect(filt.frequency);
      const dG = c.createGain(); dG.gain.value = 0.52;
      d1.connect(filt); d2.connect(filt); filt.connect(dG); dG.connect(master);
      d1.start(t); d2.start(t); pulse.start(t); stopList.push(d1, d2, pulse);

      let beat = 0;
      const tick = () => {
        if (muted || bgmTrack !== "chaos_west") return;
        const now = c.currentTime;
        playDrumHit(c, master, now, 62, 0.42, 0.24);
        playDrumHit(c, master, now + 0.24, 52, 0.28, 0.2);
        if (beat % 3 === 1) {
          playNote(c, master, 233.08, now + 0.1, 0.85, "triangle", 0.11, 520);
          playNote(c, master, 220.0, now + 0.5, 0.9, "sine", 0.09, 440);
        }
        beat++;
      };
      tick();
      bgmTimer = setInterval(tick, 1150);
    }

    bgmNodes = { master, baseGain, stopList };
  } catch (_) {}
}

// 기존 하위호환: startSeaBgm("normal" | "chaos", "west" | "east")
export function stopSeaBgm() { stopBgm(); }
export function startSeaBgm(mode = "normal", region = "west") {
  if (mode === "normal") return startBgm("sea");
  return startBgm(region === "east" ? "chaos_east" : "chaos_west");
}
