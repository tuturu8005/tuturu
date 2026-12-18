(function (global) {
  'use strict';

  const MUTE_KEY = 'game5_coop_delivery_muted';
  let ctx = null;
  let muted = false;

  try {
    muted = localStorage.getItem(MUTE_KEY) === '1';
  } catch (e) {
    muted = false;
  }

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(function () {});
    return ctx;
  }

  function tone(freq, delay, dur, type, vol, endFreq) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime + (delay || 0);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol || 0.14, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function playLift() {
    tone(220, 0, 0.09, 'triangle', 0.11, 390);
  }

  function playCrash() {
    tone(260, 0, 0.18, 'sawtooth', 0.14, 70);
    tone(520, 0.03, 0.16, 'square', 0.08, 120);
    tone(140, 0.12, 0.24, 'triangle', 0.14, 55);
  }

  function playCatMeow() {
    tone(620, 0, 0.12, 'triangle', 0.13, 860);
    tone(860, 0.11, 0.22, 'triangle', 0.12, 500);
  }

  function playSlip() {
    tone(420, 0, 0.16, 'sine', 0.14, 1180);
    tone(1180, 0.15, 0.16, 'sine', 0.12, 260);
  }

  function playWind() {
    tone(190, 0, 0.3, 'sawtooth', 0.05, 340);
  }

  function playShout() {
    tone(540, 0, 0.06, 'sine', 0.1, 740);
  }

  function playBeep(isGo) {
    tone(isGo ? 880 : 440, 0, isGo ? 0.22 : 0.09, 'triangle', 0.14);
  }

  function playFinish(success) {
    if (success) {
      [523.3, 659.3, 784.0, 1046.5].forEach(function (f, i) {
        tone(f, i * 0.08, 0.24, 'triangle', 0.15);
      });
    } else {
      // Comedic sad trombone wah-wah-wah-waaaah
      tone(311.1, 0.00, 0.20, 'sawtooth', 0.09, 300);
      tone(293.7, 0.21, 0.20, 'sawtooth', 0.09, 282);
      tone(277.2, 0.42, 0.20, 'sawtooth', 0.09, 268);
      tone(261.6, 0.63, 0.45, 'sawtooth', 0.10, 210);
    }
  }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) {}
    if (!muted) tone(580, 0, 0.08, 'sine', 0.1, 700);
    return muted;
  }

  global.CoopAudio = {
    unlock: ensure,
    playLift: playLift,
    playCrash: playCrash,
    playCatMeow: playCatMeow,
    playSlip: playSlip,
    playWind: playWind,
    playShout: playShout,
    playBeep: playBeep,
    playFinish: playFinish,
    toggleMute: toggleMute,
    isMuted: function () { return muted; }
  };
})(window);
