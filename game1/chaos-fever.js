import { isMuted } from "./sound-engine.js";

const $ = (id) => document.getElementById(id);
let ac = null;
let activeCleanup = null;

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

export function cleanupChaosQuiz() {
  if (typeof activeCleanup === "function") {
    const fn = activeCleanup;
    activeCleanup = null;
    try { fn(); } catch (_) {}
  }
  const ov = $("chaos-stream-overlay");
  if (ov) ov.remove();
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
  cleanupChaosQuiz();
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

// v1.1.2 혼돈 심연 전리품 골드 소폭 너프 (~16% 하향)
export const ABYSS_LOOT = [
  { name: "공허의 멸치",       icon: "👁️", base: 2700,  minCm: 15,  maxCm: 35 },
  { name: "차원 붕괴 고등어",  icon: "🌀", base: 4600,  minCm: 35,  maxCm: 75 },
  { name: "촉수 달린 참돔",    icon: "🐙", base: 7800,  minCm: 50,  maxCm: 110 },
  { name: "역행하는 시간의 게",icon: "🦀", base: 12200, minCm: 45,  maxCm: 95 },
  { name: "블랙홀 아귀",       icon: "🕳️", base: 19500, minCm: 80,  maxCm: 165 },
  { name: "아자토스 참치",     icon: "🐋", base: 35000, minCm: 130, maxCm: 260 }
];

export function rollAbyssLoot() {
  const idx = Math.min(ABYSS_LOOT.length - 1, Math.floor(Math.pow(Math.random(), 1.5) * ABYSS_LOOT.length));
  const it = ABYSS_LOOT[idx];
  const sizeCm = Math.round((it.minCm + Math.random() * (it.maxCm - it.minCm)) * 10) / 10;
  const val = Math.round(it.base * (0.9 + Math.random() * 0.3));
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

function drawStreamShape(ctx, s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.rot);
  ctx.fillStyle = s.hex;
  ctx.strokeStyle = "rgba(15, 23, 42, 0.75)";
  ctx.lineWidth = 2.5;
  ctx.shadowColor = s.hex;
  ctx.shadowBlur = 12;
  const r = s.r;
  ctx.beginPath();
  if (s.shape === "circle") {
    ctx.arc(0, 0, r, 0, Math.PI * 2);
  } else if (s.shape === "square") {
    ctx.rect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
  } else if (s.shape === "tri") {
    ctx.moveTo(0, -r * 1.1);
    ctx.lineTo(r * 1.05, r * 0.85);
    ctx.lineTo(-r * 1.05, r * 0.85);
    ctx.closePath();
  } else {
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r * 1.15 : r * 0.5;
      const px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// 화면 전체 도형 흘려보내기 (아주 살짝 느린 템포)
function runFullScreenShapeStream(round, onDone) {
  const wrap = document.createElement("div");
  wrap.id = "chaos-stream-overlay";
  wrap.style.cssText = "position:fixed;inset:0;z-index:9999;pointer-events:none;background:rgba(8,3,18,0.28);";

  const banner = document.createElement("div");
  banner.textContent = "👁️ 지나가는 도형의 색깔과 모양을 기억하라!";
  banner.style.cssText = "position:fixed;top:14%;left:50%;transform:translateX(-50%);padding:8px 16px;border-radius:999px;background:rgba(18,7,36,0.92);border:1.5px solid #e879f9;color:#fdf4ff;font-size:13px;font-weight:800;white-space:nowrap;box-shadow:0 4px 18px rgba(0,0,0,0.45);";

  const cv = document.createElement("canvas");
  const vw = window.innerWidth, vh = window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(vw * dpr);
  cv.height = Math.round(vh * dpr);
  cv.style.cssText = "width:100%;height:100%;display:block;";
  const ctx = cv.getContext("2d");
  ctx.scale(dpr, dpr);

  wrap.appendChild(cv);
  wrap.appendChild(banner);
  document.body.appendChild(wrap);

  const shapes = [
    { id: "circle", label: "동그라미(●)" },
    { id: "tri", label: "세모(▲)" },
    { id: "square", label: "네모(■)" },
    { id: "star", label: "별(★)" }
  ];
  const colors = [
    { id: "red", label: "빨간색", hex: "#ef4444" },
    { id: "blue", label: "파란색", hex: "#38bdf8" },
    { id: "yellow", label: "노란색", hex: "#fde047" },
    { id: "purple", label: "보라색", hex: "#c084fc" }
  ];

  const count = Math.min(11, 7 + Math.floor(Math.random() * 3) + Math.floor(round / 2));
  const streamMs = Math.max(3300, 4200 - round * 140);
  const items = Array.from({ length: count }, (_, i) => {
    const sh = shapes[Math.floor(Math.random() * shapes.length)];
    const col = colors[Math.floor(Math.random() * colors.length)];
    const fromLeft = Math.random() < 0.5;
    const delay = (i / count) * (streamMs * 0.48) + Math.random() * 140;
    const dur = Math.max(1750, 2350 - round * 80) + Math.random() * 350;
    return {
      shape: sh.id, shapeLabel: sh.label,
      color: col.id, colorLabel: col.label, hex: col.hex,
      fromLeft, delay, dur,
      yBase: vh * (0.24 + Math.random() * 0.52),
      amp: 14 + Math.random() * 20,
      freq: 2.2 + Math.random() * 2.2,
      r: 19 + Math.random() * 7,
      rot: Math.random() * Math.PI * 2,
      rotSpd: (Math.random() < 0.5 ? -1 : 1) * (1.8 + Math.random() * 1.8),
      x: -60, y: -60
    };
  });

  const askByColor = Math.random() < 0.5;
  let askLabel = "", ans = 0;
  if (askByColor) {
    const pick = colors[Math.floor(Math.random() * colors.length)];
    askLabel = `[${pick.label}] 도형`;
    ans = items.filter((it) => it.color === pick.id).length;
  } else {
    const pick = shapes[Math.floor(Math.random() * shapes.length)];
    askLabel = `[${pick.label}] 모양`;
    ans = items.filter((it) => it.shape === pick.id).length;
  }

  let aborted = false, rafId = 0, t0 = performance.now(), lastT = t0;
  const finishTimer = setTimeout(() => {
    if (aborted) return;
    stop();
    onDone({ askLabel, ans, total: count });
  }, streamMs + 120);

  const stop = () => {
    aborted = true;
    clearTimeout(finishTimer);
    cancelAnimationFrame(rafId);
    wrap.remove();
  };
  activeCleanup = stop;

  (function loop(now) {
    if (aborted) return;
    const elapsed = now - t0;
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    ctx.clearRect(0, 0, vw, vh);
    for (const s of items) {
      const p = (elapsed - s.delay) / s.dur;
      if (p < 0 || p > 1.05) continue;
      s.x = s.fromLeft ? (-40 + p * (vw + 80)) : (vw + 40 - p * (vw + 80));
      s.y = s.yBase + Math.sin(p * Math.PI * s.freq) * s.amp;
      s.rot += s.rotSpd * dt;
      drawStreamShape(ctx, s);
    }
    if (elapsed < streamMs + 120) rafId = requestAnimationFrame(loop);
  })(t0);
}

// v1.1.2 혼돈 퀴즈 8종 (7종 각 13% 동일 + 쉬운 사칙연산 9%)
export function openChaosQuiz(onPass, onFail, round = 0) {
  cleanupChaosQuiz();
  const modal = $("chaos-quiz-modal"), qTitle = $("quiz-question"), qSub = $("quiz-visual"), qOpts = $("quiz-options"), qBar = $("quiz-bar");
  if (!modal || !qTitle || !qSub || !qOpts || !qBar) { onPass(0); return; }

  const limitMs = Math.max(2500, 5500 - round * 450);
  const secTxt = `${(limitMs / 1000).toFixed(1)}초`;
  const bonusGold = 4200 + round * 1500; // v1.1.2 퀴즈 보너스 소폭 너프
  const roll = Math.random();

  const startAnswerPhase = ({ answer, options, oddMode = false, moveShapes = null, moveCtx = null, title = "", subHtml = null }) => {
    if (!$("screen-sea")?.classList.contains("active")) return;
    if (title) qTitle.textContent = title;
    if (subHtml !== null) qSub.innerHTML = subHtml;
    if (!oddMode) {
      qOpts.className = "quiz-options";
      qOpts.innerHTML = options.map((opt) => `<button class="btn ghost quiz-opt" data-v="${opt}">${opt}</button>`).join("");
    }
    qBar.style.width = "100%";
    modal.classList.remove("hidden");

    let done = false, lastT = performance.now(), rafId = 0;
    const startAt = lastT;
    const guardTimer = setTimeout(() => finish(false), limitMs + 400);

    const stopOnly = () => {
      done = true;
      clearTimeout(guardTimer);
      cancelAnimationFrame(rafId);
      qOpts.onclick = null;
      modal.classList.add("hidden");
    };
    activeCleanup = stopOnly;

    const finish = (ok) => {
      if (done) return;
      stopOnly();
      activeCleanup = null;
      if (ok) onPass(bonusGold);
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
      else rafId = requestAnimationFrame(tick);
    })(lastT);
  };

  // 1) 화면 전체 도형 흘려보내기 (13%)
  if (roll < 0.13) {
    modal.classList.add("hidden");
    runFullScreenShapeStream(round, ({ askLabel, ans, total }) => {
      const options = pickChoices(ans, 0, total).map((n) => `${n}개`);
      startAnswerPhase({
        answer: `${ans}개`,
        options,
        title: `👁️ [${secTxt}] 방금 지나간 ${askLabel} 개수?`,
        subHtml: `<div class="quiz-stroop" style="color:#e879f9;font-size:20px;">${askLabel}</div>`
      });
    });
    return;
  }

  // 2) ⚡ 1초 잔상 기억 (13%)
  if (roll < 0.26) {
    const pool = ["👁️", "🐙", "🌀", "🦀", "🕳️", "🐋", "⚡", "🔮"].sort(() => Math.random() - 0.5);
    const len = round >= 2 ? 4 : 3;
    const seq = pool.slice(0, len);
    const targetIdx = Math.floor(Math.random() * len);
    const answer = seq[targetIdx];
    const options = [...seq, ...(len < 4 ? [pool[len]] : [])].sort(() => Math.random() - 0.5);
    const ordNames = ["첫 번째", "두 번째", "세 번째", "네 번째"];

    qTitle.textContent = "⚡ 1초 잔상 기억! 순서를 외워라!";
    qSub.innerHTML = `<div class="quiz-icons" style="display:flex;justify-content:center;gap:10px;font-size:28px;">${seq.map((ic, i) => `<div style="display:flex;flex-direction:column;align-items:center;background:rgba(232,121,249,0.14);border:1px solid rgba(232,121,249,0.45);border-radius:10px;padding:6px 10px;"><span>${ic}</span><small style="font-size:10px;color:#e9d5ff;">${i + 1}번</small></div>`).join("")}</div>`;
    qOpts.className = "quiz-options";
    qOpts.innerHTML = "";
    qBar.style.width = "100%";
    modal.classList.remove("hidden");

    const flashMs = Math.max(900, 1200 - round * 50);
    const flashTimer = setTimeout(() => {
      const hiddenSlots = seq.map((_, i) => `<div style="display:flex;flex-direction:column;align-items:center;background:${i === targetIdx ? "rgba(244,63,94,0.22)" : "rgba(148,163,184,0.12)"};border:1.5px solid ${i === targetIdx ? "#f43f5e" : "rgba(148,163,184,0.35)"};border-radius:10px;padding:6px 10px;"><span>${i === targetIdx ? "❓" : "▪"}</span><small style="font-size:10px;color:#f8fafc;">${i + 1}번</small></div>`).join("");
      startAnswerPhase({
        answer,
        options,
        title: `👁️ [${secTxt}] [${ordNames[targetIdx]}]에 있던 것은?`,
        subHtml: `<div class="quiz-icons" style="display:flex;justify-content:center;gap:10px;font-size:26px;">${hiddenSlots}</div>`
      });
    }, flashMs);

    activeCleanup = () => {
      clearTimeout(flashTimer);
      modal.classList.add("hidden");
    };
    return;
  }

  // 3) 움직이는 도형 세기 (13%)
  if (roll < 0.39) {
    const types = [
      { id: "c", label: "🔴 빨간 원", col: "#ef4444" },
      { id: "t", label: "🔺 노란 세모", col: "#facc15" },
      { id: "s", label: "🟦 파란 네모", col: "#38bdf8" }
    ];
    const target = types[Math.floor(Math.random() * 3)];
    const total = 9 + Math.floor(Math.random() * 3);
    const moveShapes = Array.from({ length: total }, () => {
      const tp = types[Math.floor(Math.random() * 3)];
      const ang = Math.random() * Math.PI * 2, sp = 38 + Math.random() * 28;
      return { id: tp.id, col: tp.col, x: 24 + Math.random() * 212, y: 20 + Math.random() * 80, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp };
    });
    const cnt = moveShapes.filter((s) => s.id === target.id).length;
    qTitle.textContent = `👁️ [${secTxt}] 움직이는 ${target.label} 개수?`;
    qSub.innerHTML = `<canvas id="quiz-move-cv" width="260" height="120" class="quiz-canvas"></canvas>`;
    const moveCtx = $("quiz-move-cv").getContext("2d");
    startAnswerPhase({ answer: `${cnt}개`, options: pickChoices(cnt, 0, total).map((n) => `${n}개`), moveShapes, moveCtx });
    return;
  }

  // 4) 정적 도형 세기 (13%)
  if (roll < 0.52) {
    const shapes = ["🔴", "🔺", "🔷"], target = shapes[Math.floor(Math.random() * 3)];
    const pool = Array.from({ length: 10 }, () => shapes[Math.floor(Math.random() * 3)]);
    const cnt = pool.filter((s) => s === target).length;
    startAnswerPhase({
      answer: `${cnt}개`,
      options: pickChoices(cnt, 0, 10).map((n) => `${n}개`),
      title: `👁️ [${secTxt}] ${target} 는 몇 개인가?`,
      subHtml: `<div class="quiz-icons">${pool.join(" ")}</div>`
    });
    return;
  }

  // 5) 글자 색깔 함정 (13%)
  if (roll < 0.65) {
    const cols = [{ n: "빨강", c: "#ef4444" }, { n: "파랑", c: "#38bdf8" }, { n: "노랑", c: "#fde047" }, { n: "초록", c: "#4ade80" }];
    const word = cols[Math.floor(Math.random() * 4)], ink = cols[Math.floor(Math.random() * 4)];
    startAnswerPhase({
      answer: ink.n,
      options: cols.map((x) => x.n).sort(() => Math.random() - 0.5),
      title: `👁️ [${secTxt}] 글자의 [색깔]을 골라라!`,
      subHtml: `<div class="quiz-stroop" style="color:${ink.c}">${word.n}</div>`
    });
    return;
  }

  // 6) 반대로 누르기 (13%)
  if (roll < 0.78) {
    const dirs = [
      { show: "⬅️ 왼쪽", opp: "➡️ 오른쪽" }, { show: "➡️ 오른쪽", opp: "⬅️ 왼쪽" },
      { show: "⬆️ 위", opp: "⬇️ 아래" }, { show: "⬇️ 아래", opp: "⬆️ 위" }
    ];
    const pick = dirs[Math.floor(Math.random() * 4)];
    startAnswerPhase({
      answer: pick.opp,
      options: ["⬆️ 위", "⬇️ 아래", "⬅️ 왼쪽", "➡️ 오른쪽"],
      title: `👁️ [${secTxt}] 표시된 방향의 [반대]를 눌러라!`,
      subHtml: `<div class="quiz-stroop" style="color:#38bdf8">${pick.show}</div>`
    });
    return;
  }

  // 7) 다른 그림 찾기 (13%)
  if (roll < 0.91) {
    const pairs = [["🐙", "🦑"], ["🦀", "🦞"], ["🐟", "🐠"], ["🌑", "🌚"], ["👁️", "👀"], ["⚔️", "🗡️"]];
    const [base, odd] = pairs[Math.floor(Math.random() * pairs.length)];
    const oddIdx = Math.floor(Math.random() * 9);
    qOpts.className = "quiz-options odd-grid";
    qOpts.innerHTML = Array.from({ length: 9 }, (_, i) =>
      `<button class="btn ghost quiz-opt odd-btn" data-v="${i}">${i === oddIdx ? odd : base}</button>`
    ).join("");
    startAnswerPhase({
      answer: String(oddIdx),
      options: [],
      oddMode: true,
      title: `👁️ [${secTxt}] 혼자 다른 1개를 찾아 눌러라!`,
      subHtml: ""
    });
    return;
  }

  // 8) 쉬운 사칙연산 (9% — 살짝 저확률)
  const m = makeEasyMath();
  startAnswerPhase({
    answer: String(m.ans),
    options: pickChoices(m.ans, 0, 99).map(String),
    title: `👁️ [${secTxt}] 빠르게 계산하라!`,
    subHtml: `<div class="quiz-stroop" style="color:#f472b6">${m.expr} = ?</div>`
  });
}
