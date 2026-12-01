let audioCtx = null;

function ensureAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();
}

export function playSplash() {
  ensureAudio();
  const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(320, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(65, audioCtx.currentTime + 0.25);
  gain.gain.setValueAtTime(0.25, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.25);
  osc.connect(gain); gain.connect(audioCtx.destination);
  osc.start(); osc.stop(audioCtx.currentTime + 0.26);
}

export function playChaosAlarm(intensity = 1) {
  ensureAudio();
  const now = audioCtx.currentTime;
  [110, 146.8, 220 * intensity].forEach((freq, i) => {
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.type = i === 2 ? "sawtooth" : "square";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.linearRampToValueAtTime(freq * 1.45, now + 0.35);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(now); osc.stop(now + 0.42);
  });
  if (navigator.vibrate) navigator.vibrate([80, 40, 120]);
}

export function playCosmicJackpot() {
  ensureAudio();
  const notes = [261.6, 329.6, 392.0, 523.2, 659.2, 1046.5];
  notes.forEach((n, idx) => {
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    const t = audioCtx.currentTime + idx * 0.06;
    osc.type = "sine"; osc.frequency.setValueAtTime(n, t);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(t); osc.stop(t + 0.36);
  });
  if (navigator.vibrate) navigator.vibrate([150, 50, 150, 50, 300]);
}
