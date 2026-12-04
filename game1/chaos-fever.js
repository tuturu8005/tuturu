const $ = (id) => document.getElementById(id);
let ac = null;

function audio() {
  if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
  if (ac.state === "suspended") ac.resume();
  return ac;
}

function playHorrorSound(isBanish = false) {
  try {
    const c = audio(), now = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(isBanish ? 520 : 115, now);
    o.frequency.exponentialRampToValueAtTime(isBanish ? 45 : 24, now + (isBanish ? 0.55 : 1.7));
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isBanish ? 0.6 : 1.8));
    o.connect(g); g.connect(c.destination); o.start(now); o.stop(now + (isBanish ? 0.62 : 1.85));
    if (navigator.vibrate) navigator.vibrate(isBanish ? [220, 60, 140] : [110, 40, 200, 30, 380]);
  } catch (_) {}
}

export function runSuctionSequence(isAmbush, onEnter) {
  const screen = $("screen-sea"), ov = $("suction-overlay"), txt = $("suction-text");
  playHorrorSound(false);
  ov.classList.remove("hidden");
  screen.classList.add("horror-flash");
  txt.textContent = isAmbush ? "⚠️ 무언가 바다 밑에서 당신을 끌어당깁니다..." : "👁️ 바다가 멈췄다... 심연이 열린다";
  setTimeout(() => {
    txt.textContent = "혼 돈 으 로  빨 려  들 어 간 다 !";
    screen.classList.add("world-sucking");
  }, 600);
  setTimeout(() => {
    screen.classList.remove("horror-flash", "world-sucking");
    ov.classList.add("hidden");
    onEnter();
  }, 1850);
}

export function runBanishSequence(onReturn) {
  const screen = $("screen-sea"), ov = $("suction-overlay"), txt = $("suction-text");
  playHorrorSound(true);
  ov.classList.remove("hidden");
  txt.textContent = "💀 심연 시험 탈락 — 현실 서해안으로 추방!";
  screen.classList.add("glitch-invert");
  setTimeout(() => {
    screen.classList.remove("glitch-invert");
    ov.classList.add("hidden");
    onReturn();
  }, 1150);
}

const ABYSS_LOOT = [
  { name: "공허의 멸치",       icon: "👁️", base: 850 },
  { name: "차원 붕괴 고등어",  icon: "🌀", base: 1450 },
  { name: "촉수 달린 참돔",    icon: "🐙", base: 2300 },
  { name: "역행하는 시간의 게",icon: "🦀", base: 3600 },
  { name: "블랙홀 아귀",       icon: "🕳️", base: 5400 },
  { name: "아자토스 참치",     icon: "🐋", base: 9800 }
];

export function rollAbyssLoot(rodLv = 1) {
  const idx = Math.min(ABYSS_LOOT.length - 1, Math.floor(Math.pow(Math.random(), 1.55) * ABYSS_LOOT.length));
  const it = ABYSS_LOOT[idx];
  const val = Math.round(it.base * (1 + (rodLv - 1) * 0.22) * (0.9 + Math.random() * 0.25));
  return { name: it.name, icon: it.icon, val };
}

// 안전한 4지선다 생성 (무한루프 원천 차단)
function pickChoices(ans, minVal, maxVal) {
  const offsets = [-3, -2, -1, 1, 2, 3].sort(() => Math.random() - 0.5);
  const res = [ans];
  for (const d of offsets) {
    if (res.length >= 4) break;
    const v = ans + d;
    if (v >= minVal && v <= maxVal && !res.includes(v)) res.push(v);
  }
  return res.sort(() => Math.random() - 0.5);
}

// 원스트라이크 5.5초 돌발 퀴즈
export function openChaosQuiz(onPass, onFail) {
  const modal = $("chaos-quiz-modal"), qTitle = $("quiz-question"), qSub = $("quiz-visual"), qOpts = $("quiz-options"), qBar = $("quiz-bar");
  if (!modal || !qTitle || !qSub || !qOpts || !qBar) { onPass(0); return; }

  const mode = Math.floor(Math.random() * 3);
  let answer = "", options = [];

  if (mode === 0) {
    const shapes = ["🔴", "🔺", "🔷"], target = shapes[Math.floor(Math.random() * 3)];
    const pool = Array.from({ length: 10 }, () => shapes[Math.floor(Math.random() * 3)]);
    const cnt = pool.filter((s) => s === target).length;
    answer = `${cnt}개`;
    options = pickChoices(cnt, 0, 10).map((n) => `${n}개`);
    qTitle.textContent = `👁️ 관측자 시험: ${target} 는 몇 개인가?`;
    qSub.innerHTML = `<div class="quiz-icons">${pool.join(" ")}</div>`;
  } else if (mode === 1) {
    const cols = [{ n: "빨강", c: "#ef4444" }, { n: "파랑", c: "#38bdf8" }, { n: "노랑", c: "#fde047" }, { n: "초록", c: "#4ade80" }];
    const word = cols[Math.floor(Math.random() * 4)], ink = cols[Math.floor(Math.random() * 4)];
    answer = ink.n;
    options = cols.map((x) => x.n).sort(() => Math.random() - 0.5);
    qTitle.textContent = "👁️ 관측자 시험: 글자의 [색깔]을 골라라!";
    qSub.innerHTML = `<div class="quiz-stroop" style="color:${ink.c}">${word.n}</div>`;
  } else {
    const a = 7 + Math.floor(Math.random() * 14), b = 4 + Math.floor(Math.random() * 12);
    const ans = a + b;
    answer = `${ans}`;
    options = pickChoices(ans, 1, 99).map(String);
    qTitle.textContent = "👁️ 관측자 시험: 이성을 유지하라!";
    qSub.innerHTML = `<div class="quiz-stroop" style="color:#f472b6">${a} + ${b} = ?</div>`;
  }

  qOpts.innerHTML = options.map((opt) => `<button class="btn ghost quiz-opt" data-v="${opt}">${opt}</button>`).join("");
  qBar.style.width = "100%";
  modal.classList.remove("hidden");

  let done = false;
  const limitMs = 5500, startAt = performance.now();
  const guardTimer = setTimeout(() => finish(false), limitMs + 400);

  const finish = (ok) => {
    if (done) return;
    done = true;
    clearTimeout(guardTimer);
    modal.classList.add("hidden");
    if (ok) onPass(1200);
    else onFail();
  };

  qOpts.onclick = (e) => {
    const btn = e.target.closest(".quiz-opt");
    if (btn) finish(btn.dataset.v === answer);
  };

  (function tick() {
    if (done) return;
    const pct = Math.max(0, 1 - (performance.now() - startAt) / limitMs);
    qBar.style.width = `${pct * 100}%`;
    if (pct <= 0) finish(false);
    else requestAnimationFrame(tick);
  })();
}
