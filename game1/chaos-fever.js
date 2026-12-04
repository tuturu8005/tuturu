import { isMuted } from "./sound-engine.js";

const $ = (id) => document.getElementById(id);
let ac = null;

function audio() {
  if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
  if (ac.state === "suspended") ac.resume();
  return ac;
}

function playHorrorSound(isBanish = false) {
  if (isMuted()) return;
  try {
    const c = audio(), now = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(isBanish ? 520 : 115, now);
    o.frequency.exponentialRampToValueAtTime(isBanish ? 45 : 24, now + (isBanish ? 0.55 : 1.7));
    g.gain.setValueAtTime(0.22, now);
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

export function runBanishSequence(onReturn, reason = "💀 심연 시험 탈락 — 현실 서해안으로 추방!") {
  const screen = $("screen-sea"), ov = $("suction-overlay"), txt = $("suction-text");
  playHorrorSound(true);
  ov.classList.remove("hidden");
  txt.textContent = reason;
  screen.classList.add("glitch-invert");
  setTimeout(() => {
    screen.classList.remove("glitch-invert");
    ov.classList.add("hidden");
    onReturn();
  }, 1150);
}

export const ABYSS_LOOT = [
  { name: "공허의 멸치",       icon: "👁️", base: 850,  minCm: 15,  maxCm: 35 },
  { name: "차원 붕괴 고등어",  icon: "🌀", base: 1450, minCm: 35,  maxCm: 75 },
  { name: "촉수 달린 참돔",    icon: "🐙", base: 2300, minCm: 50,  maxCm: 110 },
  { name: "역행하는 시간의 게",icon: "🦀", base: 3600, minCm: 45,  maxCm: 95 },
  { name: "블랙홀 아귀",       icon: "🕳️", base: 5400, minCm: 80,  maxCm: 165 },
  { name: "아자토스 참치",     icon: "🐋", base: 9800, minCm: 130, maxCm: 260 }
];

export function rollAbyssLoot(rodLv = 1) {
  const idx = Math.min(ABYSS_LOOT.length - 1, Math.floor(Math.pow(Math.random(), 1.55) * ABYSS_LOOT.length));
  const it = ABYSS_LOOT[idx];
  const sizeCm = Math.round((it.minCm + Math.random() * (it.maxCm - it.minCm)) * 10) / 10;
  const val = Math.round(it.base * (1 + (rodLv - 1) * 0.22) * (0.9 + Math.random() * 0.25));
  return { name: it.name, icon: it.icon, val, sizeCm };
}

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

function makeEasyMath() {
  const r = Math.random();
  let expr = "", ans = 0;
  if (r < 0.28) { const a = 3 + Math.floor(Math.random() * 12), b = 2 + Math.floor(Math.random() * 10); expr = `${a} + ${b}`; ans = a + b; }
  else if (r < 0.56) { const b = 2 + Math.floor(Math.random() * 9), a = b + 2 + Math.floor(Math.random() * 11); expr = `${a} - ${b}`; ans = a - b; }
  else if (r < 0.78) { const a = 2 + Math.floor(Math.random() * 6), b = 2 + Math.floor(Math.random() * 5); expr = `${a} × ${b}`; ans = a * b; }
  else if (r < 0.92) { const b = 2 + Math.floor(Math.random() * 5), ans0 = 2 + Math.floor(Math.random() * 6); expr = `${b * ans0} ÷ ${b}`; ans = ans0; }
  else { const a = 2 + Math.floor(Math.random() * 4), b = 2 + Math.floor(Math.random() * 3), c = 1 + Math.floor(Math.random() * 4); expr = `${a} × ${b} + ${c}`; ans = a * b + c; }
  return { expr, ans };
}

// 6종 원스트라이크 퀴즈 (맞힐수록 제한시간 단축: 5.5초 → 최소 2.5초)
export function openChaosQuiz(onPass, onFail, round = 0) {
  const modal = $("chaos-quiz-modal"), qTitle = $("quiz-question"), qSub = $("quiz-visual"), qOpts = $("quiz-options"), qBar = $("quiz-bar");
  if (!modal || !qTitle || !qSub || !qOpts || !qBar) { onPass(0); return; }

  const limitMs = Math.max(2500, 5500 - round * 450);
  const secTxt = `${(limitMs / 1000).toFixed(1)}초`;
  const roll = Math.random();
  let answer = "", options = [], moveShapes = null, moveCtx = null, oddMode = false;

  if (roll < 0.26) {
    // 1. 움직이는 도형 세기 (적당한 속도로 둥둥)
    const types = [
      { id: "c", label: "🔴 빨간 원", col: "#ef4444" },
      { id: "t", label: "🔺 노란 세모", col: "#facc15" },
      { id: "s", label: "🟦 파란 네모", col: "#38bdf8" }
    ];
    const target = types[Math.floor(Math.random() * 3)];
    const total = 9 + Math.floor(Math.random() * 3);
    moveShapes = Array.from({ length: total }, () => {
      const tp = types[Math.floor(Math.random() * 3)];
      const ang = Math.random() * Math.PI * 2, sp = 38 + Math.random() * 28;
      return { id: tp.id, col: tp.col, x: 24 + Math.random() * 212, y: 20 + Math.random() * 80, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp };
    });
    const cnt = moveShapes.filter((s) => s.id === target.id).length;
    answer = `${cnt}개`;
    options = pickChoices(cnt, 0, total).map((n) => `${n}개`);
    qTitle.textContent = `👁️ [${secTxt}] 움직이는 ${target.label} 개수?`;
    qSub.innerHTML = `<canvas id="quiz-move-cv" width="260" height="120" class="quiz-canvas"></canvas>`;
    moveCtx = $("quiz-move-cv").getContext("2d");
  } else if (roll < 0.44) {
    // 2. 정적 도형 세기
    const shapes = ["🔴", "🔺", "🔷"], target = shapes[Math.floor(Math.random() * 3)];
    const pool = Array.from({ length: 10 }, () => shapes[Math.floor(Math.random() * 3)]);
    const cnt = pool.filter((s) => s === target).length;
    answer = `${cnt}개`;
    options = pickChoices(cnt, 0, 10).map((n) => `${n}개`);
    qTitle.textContent = `👁️ [${secTxt}] ${target} 는 몇 개인가?`;
    qSub.innerHTML = `<div class="quiz-icons">${pool.join(" ")}</div>`;
  } else if (roll < 0.62) {
    // 3. 글자 색깔 함정 (스트룹)
    const cols = [{ n: "빨강", c: "#ef4444" }, { n: "파랑", c: "#38bdf8" }, { n: "노랑", c: "#fde047" }, { n: "초록", c: "#4ade80" }];
    const word = cols[Math.floor(Math.random() * 4)], ink = cols[Math.floor(Math.random() * 4)];
    answer = ink.n;
    options = cols.map((x) => x.n).sort(() => Math.random() - 0.5);
    qTitle.textContent = `👁️ [${secTxt}] 글자의 [색깔]을 골라라!`;
    qSub.innerHTML = `<div class="quiz-stroop" style="color:${ink.c}">${word.n}</div>`;
  } else if (roll < 0.76) {
    // 4. 반대로 누르기
    const dirs = [
      { show: "⬅️ 왼쪽", opp: "➡️ 오른쪽" }, { show: "➡️ 오른쪽", opp: "⬅️ 왼쪽" },
      { show: "⬆️ 위", opp: "⬇️ 아래" }, { show: "⬇️ 아래", opp: "⬆️ 위" }
    ];
    const pick = dirs[Math.floor(Math.random() * 4)];
    answer = pick.opp;
    options = ["⬆️ 위", "⬇️ 아래", "⬅️ 왼쪽", "➡️ 오른쪽"];
    qTitle.textContent = `👁️ [${secTxt}] 표시된 방향의 [반대]를 눌러라!`;
    qSub.innerHTML = `<div class="quiz-stroop" style="color:#38bdf8">${pick.show}</div>`;
  } else if (roll < 0.88) {
    // 5. 다른 그림 1개 찾기 (3x3 직접 터치)
    oddMode = true;
    const pairs = [["🐙", "🦑"], ["🦀", "🦞"], ["🐟", "🐠"], ["🌑", "🌚"], ["👁️", "👀"], ["⚔️", "🗡️"]];
    const [base, odd] = pairs[Math.floor(Math.random() * pairs.length)];
    const oddIdx = Math.floor(Math.random() * 9);
    answer = String(oddIdx);
    qTitle.textContent = `👁️ [${secTxt}] 혼자 다른 1개를 찾아 눌러라!`;
    qSub.innerHTML = "";
    qOpts.className = "quiz-options odd-grid";
    qOpts.innerHTML = Array.from({ length: 9 }, (_, i) =>
      `<button class="btn ghost quiz-opt odd-btn" data-v="${i}">${i === oddIdx ? odd : base}</button>`
    ).join("");
  } else {
    // 6. 아주 쉬운 사칙연산 (저확률 12%)
    const m = makeEasyMath();
    answer = String(m.ans);
    options = pickChoices(m.ans, 0, 99).map(String);
    qTitle.textContent = `👁️ [${secTxt}] 빠르게 계산하라!`;
    qSub.innerHTML = `<div class="quiz-stroop" style="color:#f472b6">${m.expr} = ?</div>`;
  }

  if (!oddMode) {
    qOpts.className = "quiz-options";
    qOpts.innerHTML = options.map((opt) => `<button class="btn ghost quiz-opt" data-v="${opt}">${opt}</button>`).join("");
  }
  qBar.style.width = "100%";
  modal.classList.remove("hidden");

  let done = false, lastT = performance.now();
  const startAt = lastT;
  const guardTimer = setTimeout(() => finish(false), limitMs + 400);

  const finish = (ok) => {
    if (done) return;
    done = true;
    clearTimeout(guardTimer);
    modal.classList.add("hidden");
    if (ok) onPass(1200 + round * 300);
    else onFail();
  };

  qOpts.onclick = (e) => {
    const btn = e.target.closest(".quiz-opt");
    if (btn) finish(btn.dataset.v === answer);
  };

  (function tick(now) {
    if (done) return;
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    if (moveCtx && moveShapes) {
      moveCtx.clearRect(0, 0, 260, 120);
      moveShapes.forEach((s) => {
        s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.x < 14 || s.x > 246) { s.vx *= -1; s.x = Math.max(14, Math.min(246, s.x)); }
        if (s.y < 14 || s.y > 106) { s.vy *= -1; s.y = Math.max(14, Math.min(106, s.y)); }
        moveCtx.fillStyle = s.col;
        moveCtx.beginPath();
        if (s.id === "c") { moveCtx.arc(s.x, s.y, 9, 0, Math.PI * 2); moveCtx.fill(); }
        else if (s.id === "s") { moveCtx.fillRect(s.x - 8, s.y - 8, 16, 16); }
        else { moveCtx.moveTo(s.x, s.y - 10); moveCtx.lineTo(s.x + 10, s.y + 8); moveCtx.lineTo(s.x - 10, s.y + 8); moveCtx.closePath(); moveCtx.fill(); }
      });
    }
    const pct = Math.max(0, 1 - (now - startAt) / limitMs);
    qBar.style.width = `${pct * 100}%`;
    if (pct <= 0) finish(false);
    else requestAnimationFrame(tick);
  })(lastT);
}
