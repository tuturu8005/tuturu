let horrorCtx = null;

function getAudio() {
  if (!horrorCtx) horrorCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (horrorCtx.state === "suspended") horrorCtx.resume();
  return horrorCtx;
}

// 심연으로 빨려 들어가는 저주파 진공 굉음 + 불협화음 비명
export function playSuctionHorrorSound() {
  try {
    const ac = getAudio(), now = ac.currentTime;
    const sub = ac.createOscillator(), subG = ac.createGain();
    sub.type = "sawtooth";
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 1.8);
    subG.gain.setValueAtTime(0.28, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
    sub.connect(subG); subG.connect(ac.destination);
    sub.start(now); sub.stop(now + 1.95);

    [466, 493, 622].forEach((f) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = "square";
      o.frequency.setValueAtTime(f, now + 0.35);
      o.frequency.exponentialRampToValueAtTime(f * 0.42, now + 1.7);
      g.gain.setValueAtTime(0.07, now + 0.35);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.75);
      o.connect(g); g.connect(ac.destination);
      o.start(now + 0.35); o.stop(now + 1.8);
    });
    if (navigator.vibrate) navigator.vibrate([120, 40, 220, 30, 480]);
  } catch (_) {}
}

// 퀴즈 오답으로 카오스에서 쫓겨날 때 파열음
export function playBanishSound() {
  try {
    const ac = getAudio(), now = ac.currentTime;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(520, now);
    o.frequency.exponentialRampToValueAtTime(48, now + 0.55);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    o.connect(g); g.connect(ac.destination);
    o.start(now); o.stop(now + 0.62);
    if (navigator.vibrate) navigator.vibrate([250, 60, 150]);
  } catch (_) {}
}

export function runSuctionSequence(isAmbush, onEnterChaos) {
  const root = document.getElementById("chaos-root");
  const ov = document.getElementById("suction-overlay");
  const txt = document.getElementById("suction-text");

  playSuctionHorrorSound();
  root.classList.add("horror-flash");
  ov.classList.remove("hidden");
  txt.textContent = isAmbush ? "⚠️ 무언가 수면 아래서 당신을 끌어당깁니다..." : "👁️ 바다가 멈췄다... 심연이 열린다";

  setTimeout(() => {
    txt.textContent = "혼 돈 으 로  빨 려  들 어 간 다 !";
    root.classList.add("world-sucking");
  }, 650);

  setTimeout(() => {
    root.classList.remove("horror-flash", "world-sucking");
    onEnterChaos();
    ov.classList.add("hidden");
  }, 1950);
}

export function runBanishSequence(onReturnSea) {
  const root = document.getElementById("chaos-root");
  const ov = document.getElementById("suction-overlay");
  const txt = document.getElementById("suction-text");

  playBanishSound();
  ov.classList.remove("hidden");
  txt.textContent = "💀 시험 탈락 — 현실로 추방됩니다!";
  root.classList.add("glitch-invert");

  setTimeout(() => {
    root.classList.remove("glitch-invert");
    root.style.transform = "";
    const btnCast = document.getElementById("btn-cast");
    if (btnCast) btnCast.style.transform = "";
    onReturnSea();
    ov.classList.add("hidden");
  }, 1150);
}
