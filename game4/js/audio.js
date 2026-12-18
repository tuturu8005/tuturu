(function (global) {
  'use strict';

  const STORAGE_MUTE_KEY = 'game4_toast_merge_muted';
  let ctx = null;
  let muted = false;

  try {
    muted = localStorage.getItem(STORAGE_MUTE_KEY) === '1';
  } catch (e) {
    muted = false;
  }

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function tone(freq, startOffset, duration, type, volume, endFreq) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + (startOffset || 0);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume || 0.14, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playDrop() {
    tone(320, 0, 0.09, 'triangle', 0.12, 165);
  }

  function playHit(intensity) {
    const v = Math.min(0.08, Math.max(0.015, intensity * 0.00025));
    tone(140 + Math.random() * 40, 0, 0.045, 'sine', v, 90);
  }

  function playMerge(tier, combo) {
    const scale = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3, 784.0];
    const base = scale[Math.min(scale.length - 1, tier)] * (1 + Math.min(combo - 1, 5) * 0.06);
    tone(base, 0, 0.14, 'triangle', 0.16, base * 1.25);
    tone(base * 1.5, 0.045, 0.16, 'sine', 0.11, base * 1.65);
  }

  function playOrderComplete() {
    // Classic warm cafe service bell + cheerful arpeggio
    tone(523.25, 0.00, 0.14, 'triangle', 0.15);
    tone(659.25, 0.07, 0.15, 'triangle', 0.15);
    tone(783.99, 0.14, 0.18, 'triangle', 0.16);
    tone(1046.5, 0.21, 0.32, 'sine', 0.17);
  }

  function playRoyalFeast() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach(function (n, i) {
      tone(n, i * 0.07, 0.28, 'triangle', 0.15);
    });
  }

  function playGameOver() {
    tone(392.0, 0.00, 0.18, 'sawtooth', 0.08, 330.0);
    tone(329.6, 0.16, 0.20, 'sawtooth', 0.08, 261.6);
    tone(261.6, 0.34, 0.38, 'triangle', 0.12, 180.0);
  }

  function toggleMute() {
    muted = !muted;
    try {
      localStorage.setItem(STORAGE_MUTE_KEY, muted ? '1' : '0');
    } catch (e) {}
    if (!muted) {
      ensureContext();
      tone(520, 0, 0.08, 'sine', 0.1, 660);
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  global.ToastAudio = {
    unlock: ensureContext,
    playDrop: playDrop,
    playHit: playHit,
    playMerge: playMerge,
    playOrderComplete: playOrderComplete,
    playRoyalFeast: playRoyalFeast,
    playGameOver: playGameOver,
    toggleMute: toggleMute,
    isMuted: isMuted
  };
})(window);
