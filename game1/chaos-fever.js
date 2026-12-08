import { isMuted } from "./sound-engine.js";

const $ = (id) => document.getElementById(id);
let ac = null, streamItems = [], streamRaf = 0;

function audio() {
  if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
  if (ac.state === "suspended") ac.resume().catch(() => {});
  return ac;
}

function playHorrorSound(isBanish = false, region = "west") {
  if (isMuted()) return;
  try {
    const c = audio(), now = c.currentTime;
    if (region === "east") {
      // 동해 빙해구: 청명하고 서늘한 크리스탈 빙결 신스음
      const notes = isBanish ? [1240, 880, 520] : [523, 784, 1175, 1568];
      notes.forEach((f, i) => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(f, now + i * 0.14);
        o.frequency.exponentialRampToValueAtTime(f * (isBanish ? 0.65 : 1.15), now + i * 0.14 + 0.55);
        g.gain.setValueAtTime(0.14, now + i * 0.14);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.6);
        o.connect(g); g.connect(c.destination);
        o.start(now + i * 0.14); o.stop(now + i * 0.14 + 0.62);
      });
      if (navigator.vibrate) navigator.vibrate(isBanish ? [140, 50, 120] : [70, 50, 120, 40, 220]);
      return;
    }
    // 서해 혼돈 심연: 저주파 공포 진공음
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

export function runSuctionSequence(isAmbush, onEnter, region = "west") {
  const screen = $("screen-sea"), ov = $("suction-overlay"), txt = $("suction-text");
  const vtx = ov ? ov.querySelector(".suction-vortex") : null;
  playHorrorSound(false, region);
  if (ov) {
    ov.classList.remove("hidden", "phase-deep");
    ov.classList.toggle("east-theme", region === "east");
    // 1단계: 중앙을 투명하게 비워 3D 캐릭터가 발밑 소용돌이로 회전 침강하는 모션이 생생히 보이게!
    ov.style.background = region === "east"
      ? "radial-gradient(circle, rgba(14,165,233,0.04) 26%, rgba(2,24,43,0.72) 86%)"
      : "radial-gradient(circle, rgba(136,19,55,0.06) 24%, rgba(2,6,23,0.74) 84%)";
  }
  if (vtx) {
    vtx.style.borderColor = region === "east" ? "#38bdf8" : "#f43f5e";
    vtx.style.boxShadow = region === "east"
      ? "0 0 46px #0ea5e9, inset 0 0 34px rgba(2,24,43,0.7)"
      : "0 0 50px #e11d48, inset 0 0 40px #000";
  }
  if (region === "east") {
    txt.style.color = "#e0f2fe";
    txt.style.textShadow = "0 0 22px #38bdf8, 0 0 12px #0284c7";
    txt.textContent = isAmbush ? "❄️ 심해 해구에서 극한의 한기가 치솟는다..." : "❄️ 파도가 얼어붙는다... 백야의 빙해구가 열린다!";
  } else {
    txt.style.color = "";
    txt.style.textShadow = "";
    screen.classList.add("horror-flash");
    txt.textContent = isAmbush ? "⚠️ 무언가 바다 밑에서 당신을 끌어당깁니다..." : "👁️ 바다가 멈췄다... 심연이 열린다";
  }

  setTimeout(() => {
    txt.textContent = region === "east" ? "❄️ 백 야 의  빙 해 구 로  침 잠 한 다 !" : "혼 돈 으 로  빨 려  들 어 간 다 !";
    if (ov) ov.classList.add("phase-deep");
    screen.classList.add("world-sucking");
  }, 750);
  setTimeout(() => {
    screen.classList.remove("horror-flash", "world-sucking");
    if (ov) { ov.classList.remove("phase-deep", "east-theme"); ov.classList.add("hidden"); }
    onEnter();
  }, 1950);
}

export function runBanishSequence(onReturn, reason, region = "west") {
  stopShapeStream();
  const screen = $("screen-sea"), ov = $("suction-overlay"), txt = $("suction-text");
  playHorrorSound(true, region);
  ov.classList.remove("hidden");
  if (region === "east") {
    ov.style.background = "radial-gradient(circle, rgba(56,189,248,0.28) 10%, rgba(3,20,38,0.95) 85%)";
    txt.style.color = "#bae6fd";
    txt.textContent = reason || "🧊 빙결 시험 실패 — 동해안으로 귀환합니다!";
  } else {
    ov.style.background = "";
    txt.style.color = "";
    txt.textContent = reason || "💀 심연 시험 탈락 — 현실 서해안으로 추방!";
  }
  screen.classList.add("glitch-invert");
  setTimeout(() => {
    screen.classList.remove("glitch-invert");
    ov.classList.add("hidden");
    onReturn();
  }, 1150);
}

// 서해 혼돈 심연 전리품 (v1.1.2 너프 수치 유지)
export const ABYSS_LOOT = [
  { name: "공허의 멸치",        icon: "👁️", base: 2700,  minCm: 15,  maxCm: 35 },
  { name: "차원 붕괴 고등어",   icon: "🌀", base: 4600,  minCm: 35,  maxCm: 75 },
  { name: "촉수 달린 참돔",     icon: "🐙", base: 7800,  minCm: 50,  maxCm: 110 },
  { name: "역행하는 시간의 게", icon: "🦀", base: 12200, minCm: 45,  maxCm: 95 },
  { name: "블랙홀 아귀",        icon: "🕳️", base: 19500, minCm: 80,  maxCm: 165 },
  { name: "아자토스 참치",      icon: "🐋", base: 35000, minCm: 130, maxCm: 260 }
];

// 동해 《❄️ 백야의 빙해구》 전용 전리품 6종 (골드 밸런스 동급)
export const EAST_ABYSS_LOOT = [
  { name: "빙하 꽁치",          icon: "❄️", base: 2700,  minCm: 24,  maxCm: 46 },
  { name: "서리 오징어",        icon: "🦑", base: 4600,  minCm: 32,  maxCm: 68 },
  { name: "수정 대게",          icon: "🦀", base: 7800,  minCm: 38,  maxCm: 76 },
  { name: "오로라 연어",        icon: "🌈", base: 12200, minCm: 55,  maxCm: 115 },
  { name: "만년설 산갈치",      icon: "🐉", base: 19500, minCm: 180, maxCm: 420 },
  { name: "빙룡 레비아탄",      icon: "🧊", base: 35000, minCm: 210, maxCm: 480 }
];

export function rollAbyssLoot(region = "west") {
  const pool = region === "east" ? EAST_ABYSS_LOOT : ABYSS_LOOT;
  const idx = Math.min(pool.length - 1, Math.floor(Math.pow(Math.random(), 1.55) * pool.length));
  const it = pool[idx];
  const sizeCm = Math.round((it.minCm + Math.random() * (it.maxCm - it.minCm)) * 10) / 10;
  const val = Math.round(it.base * (0.9 + Math.random() * 0.28));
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
  if (r < 0.3) { const a = 3 + Math.floor(Math.random() * 12), b = 2 + Math.floor(Math.random() * 10); expr = `${a} + ${b}`; ans = a + b; }
  else if (r < 0.6) { const b = 2 + Math.floor(Math.random() * 9), a = b + 2 + Math.floor(Math.random() * 11); expr = `${a} - ${b}`; ans = a - b; }
  else if (r < 0.85) { const a = 2 + Math.floor(Math.random() * 6), b = 2 + Math.floor(Math.random() * 5); expr = `${a} × ${b}`; ans = a * b; }
  else { const b = 2 + Math.floor(Math.random() * 5), ans0 = 2 + Math.floor(Math.random() * 6); expr = `${b * ans0} ÷ ${b}`; ans = ans0; }
  return { expr, ans };
}

const STREAM_SHAPES = [
  { id: "circle", name: "동그라미(●)", draw: (c, r) => { c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill(); } },
  { id: "tri", name: "세모(▲)", draw: (c, r) => { c.beginPath(); c.moveTo(0, -r); c.lineTo(r, r); c.lineTo(-r, r); c.closePath(); c.fill(); } },
  { id: "sq", name: "네모(■)", draw: (c, r) => { c.fillRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7); } },
  { id: "star", name: "별(★)", draw: (c, r) => {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.45, a = (i * Math.PI) / 5 - Math.PI / 2;
      i === 0 ? c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad) : c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    c.closePath(); c.fill();
  }}
];
const STREAM_COLORS = [
  { id: "red", name: "빨간색", hex: "#f43f5e" },
  { id: "blue", name: "파란색", hex: "#38bdf8" },
  { id: "yellow", name: "노란색", hex: "#fde047" },
  { id: "purple", name: "보라색", hex: "#c084fc" }
];

function stopShapeStream() {
  streamItems = [];
  if (streamRaf) { cancelAnimationFrame(streamRaf); streamRaf = 0; }
  const cv = $("chaos-stream-canvas");
  if (cv) cv.remove();
}

function runShapeStream(onReadyToAsk) {
  stopShapeStream();
  const cv = document.createElement("canvas");
  cv.id = "chaos-stream-canvas";
  cv.style.cssText = "position:fixed;inset:0;z-index:9400;pointer-events:none;";
  document.body.appendChild(cv);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const vw = window.innerWidth, vh = window.innerHeight;
  cv.width = vw * dpr; cv.height = vh * dpr;
  cv.style.width = `${vw}px`; cv.style.height = `${vh}px`;
  const ctx = cv.getContext("2d");
  ctx.scale(dpr, dpr);

  const left = Math.random() > 0.5;
  const cnt = 6 + Math.floor(Math.random() * 6);
  streamItems = Array.from({ length: cnt }, (_, i) => ({
    sh: STREAM_SHAPES[Math.floor(Math.random() * 4)],
    col: STREAM_COLORS[Math.floor(Math.random() * 4)],
    x: left ? -45 - i * 85 : vw + 45 + i * 85,
    y: vh * (0.24 + Math.random() * 0.42),
    vx: (left ? 1 : -1) * (135 + Math.random() * 80),
    vy: (Math.random() - 0.5) * 34,
    rot: 0,
    vrot: (Math.random() - 0.5) * 3.0,
    size: 19
  }));

  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, vw, vh);
    streamItems.forEach((it) => {
      it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.vrot * dt;
      ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot);
      ctx.fillStyle = it.col.hex; ctx.shadowColor = it.col.hex; ctx.shadowBlur = 10;
      it.sh.draw(ctx, it.size); ctx.restore();
    });
    if (streamItems.length) streamRaf = requestAnimationFrame(loop);
  };
  streamRaf = requestAnimationFrame(loop);

  setTimeout(() => {
    const byCol = Math.random() > 0.5;
    const t = byCol ? STREAM_COLORS[Math.floor(Math.random() * 4)] : STREAM_SHAPES[Math.floor(Math.random() * 4)];
    const ans = streamItems.filter((it) => (byCol ? it.col.id : it.sh.id) === t.id).length;
    stopShapeStream();
    onReadyToAsk(`방금 지나간 [${t.name}] 도형은 몇 개?`, `${ans}개`, pickChoices(ans, 0, cnt).map((n) => `${n}개`));
  }, 4000);
}

// === 동해 전용 《❄️ 백야의 빙해구》 피지컬·순발력 4종 시험 ===
function openEastFrostTrial(onPass, onFail, round = 0) {
  const modal = $("chaos-quiz-modal"), qTitle = $("quiz-question"), qSub = $("quiz-visual"), qOpts = $("quiz-options"), qBar = $("quiz-bar");
  const bonus = 4200 + Math.max(0, round) * 1500;
  const trialType = Math.floor(Math.random() * 4);
  let done = false, rafId = 0, guardTimer = null;

  const finish = (ok) => {
    if (done) return;
    done = true;
    clearTimeout(guardTimer);
    cancelAnimationFrame(rafId);
    qOpts.onclick = null;
    modal.classList.add("hidden");
    if (ok) onPass(bonus);
    else onFail();
  };

  qOpts.className = "quiz-options";
  qBar.style.width = "100%";
  modal.classList.remove("hidden");

  // 1) 🎯 해류 타이밍 컷
  if (trialType === 0) {
    const limitMs = Math.max(3000, 4800 - round * 350);
    const zoneStart = 0.34 + Math.random() * 0.24;
    const zoneWidth = Math.max(0.16, 0.26 - round * 0.018);
    const zoneEnd = Math.min(0.92, zoneStart + zoneWidth);
    const speed = 1.15 + Math.min(0.85, round * 0.14);
    let pos = 0, dir = 1;

    qTitle.textContent = "❄️ 빙해 해류 컷: 파란 구간에 맞춰 터치!";
    qSub.innerHTML = `
      <div style="position:relative;width:100%;height:34px;background:#081629;border:1.5px solid #38bdf8;border-radius:10px;overflow:hidden;margin:6px 0;">
        <div style="position:absolute;top:0;bottom:0;left:${zoneStart * 100}%;width:${(zoneEnd - zoneStart) * 100}%;background:rgba(56,189,248,0.45);border-left:2px solid #7dd3fc;border-right:2px solid #7dd3fc;"></div>
        <div id="frost-needle" style="position:absolute;top:2px;bottom:2px;left:0%;width:8px;margin-left:-4px;background:#fef08a;border-radius:4px;box-shadow:0 0 12px #fef08a;"></div>
      </div>`;
    qOpts.innerHTML = `<button class="btn sea quiz-opt" style="grid-column:1 / span 2;padding:14px;font-size:16px;font-weight:900;" data-v="cut">🎯 지금 컷!</button>`;

    let lastT = performance.now();
    const startAt = lastT;
    guardTimer = setTimeout(() => finish(false), limitMs + 300);
    qOpts.onclick = (e) => {
      if (!e.target.closest(".quiz-opt")) return;
      finish(pos >= zoneStart && pos <= zoneEnd);
    };
    (function tick(now) {
      if (done) return;
      const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
      pos += dir * speed * dt;
      if (pos >= 1) { pos = 1; dir = -1; }
      if (pos <= 0) { pos = 0; dir = 1; }
      const nd = $("frost-needle");
      if (nd) nd.style.left = `${pos * 100}%`;
      const pct = Math.max(0, 1 - (now - startAt) / limitMs);
      qBar.style.width = `${pct * 100}%`;
      if (pct <= 0) finish(false);
      else rafId = requestAnimationFrame(tick);
    })(lastT);
    return;
  }

  // 2) ⚡ 동상 해제 연타
  if (trialType === 1) {
    const limitMs = Math.max(2400, 3200 - round * 150);
    const needTaps = Math.min(13, 8 + Math.floor(round * 0.9));
    let taps = 0;

    qTitle.textContent = `❄️ 동상 경보! 빠르게 ${needTaps}번 연타해 얼음 깨기!`;
    qSub.innerHTML = `
      <div style="width:100%;height:26px;background:#081629;border:1.5px solid #67e8f9;border-radius:99px;overflow:hidden;margin:6px 0;">
        <div id="frost-tap-fill" style="width:0%;height:100%;background:linear-gradient(90deg,#0284c7,#38bdf8,#fef08a);transition:width 0.06s;"></div>
      </div>
      <div id="frost-tap-txt" style="font-size:13px;font-weight:900;color:#bae6fd;">0 / ${needTaps}</div>`;
    qOpts.innerHTML = `<button class="btn sea quiz-opt" style="grid-column:1 / span 2;padding:16px;font-size:17px;font-weight:900;" data-v="tap">🧊 얼음 깨기 연타!</button>`;

    const startAt = performance.now();
    guardTimer = setTimeout(() => finish(false), limitMs + 250);
    qOpts.onclick = (e) => {
      if (!e.target.closest(".quiz-opt")) return;
      taps++;
      const fill = $("frost-tap-fill"), txt = $("frost-tap-txt");
      if (fill) fill.style.width = `${Math.min(100, (taps / needTaps) * 100)}%`;
      if (txt) txt.textContent = `${taps} / ${needTaps}`;
      if (taps >= needTaps) finish(true);
    };
    (function tick(now) {
      if (done) return;
      const pct = Math.max(0, 1 - (now - startAt) / limitMs);
      qBar.style.width = `${pct * 100}%`;
      if (pct <= 0) finish(false);
      else rafId = requestAnimationFrame(tick);
    })(startAt);
    return;
  }

  // 3) 🧭 폭풍 방향 반응 (2~3연속 입력)
  if (trialType === 2) {
    const dirs = [
      { id: "up", icon: "⬆️", label: "위" },
      { id: "down", icon: "⬇️", label: "아래" },
      { id: "left", icon: "⬅️", label: "왼쪽" },
      { id: "right", icon: "➡️", label: "오른쪽" }
    ];
    const seqLen = round >= 2 ? 3 : 2;
    const seq = Array.from({ length: seqLen }, () => dirs[Math.floor(Math.random() * 4)]);
    let step = 0;
    const limitMs = Math.max(2400, 3800 - round * 250);

    const renderSeq = () => {
      qSub.innerHTML = `<div style="display:flex;justify-content:center;gap:12px;font-size:32px;padding:6px 0;">
        ${seq.map((d, i) => `<span style="opacity:${i < step ? 0.25 : i === step ? 1 : 0.6};transform:${i === step ? "scale(1.22)" : "scale(1)"};display:inline-block;">${d.icon}</span>`).join("")}
      </div>`;
    };
    qTitle.textContent = "🧭 빙결 폭풍! 순서대로 방향을 눌러라!";
    renderSeq();
    qOpts.innerHTML = dirs.map((d) => `<button class="btn ghost quiz-opt" style="font-size:16px;padding:12px;" data-v="${d.id}">${d.icon} ${d.label}</button>`).join("");

    const startAt = performance.now();
    guardTimer = setTimeout(() => finish(false), limitMs + 250);
    qOpts.onclick = (e) => {
      const btn = e.target.closest(".quiz-opt");
      if (!btn) return;
      if (btn.dataset.v === seq[step].id) {
        step++;
        if (step >= seq.length) finish(true);
        else renderSeq();
      } else {
        finish(false);
      }
    };
    (function tick(now) {
      if (done) return;
      const pct = Math.max(0, 1 - (now - startAt) / limitMs);
      qBar.style.width = `${pct * 100}%`;
      if (pct <= 0) finish(false);
      else rafId = requestAnimationFrame(tick);
    })(startAt);
    return;
  }

  // 4) 🧊 정적 유지 (절대 누르지 마!)
  const holdMs = 2400;
  qTitle.textContent = "🧊 백야의 정적: 끝날 때까지 절대 누르지 마!";
  qSub.innerHTML = `<div class="quiz-stroop" style="color:#f43f5e;font-size:20px;">⚠️ 손 떼고 2.4초 버티기!</div>`;
  qOpts.innerHTML = `<button class="btn quiz-opt" style="grid-column:1 / span 2;padding:16px;font-size:16px;font-weight:900;background:linear-gradient(135deg,#dc2626,#ea580c);color:#fff;" data-v="trap">🚫 절대 누르지 마시오!</button>`;

  const startAt = performance.now();
  guardTimer = setTimeout(() => finish(true), holdMs + 80);
  qOpts.onclick = (e) => {
    if (e.target.closest(".quiz-opt")) finish(false);
  };
  (function tick(now) {
    if (done) return;
    const pct = Math.max(0, 1 - (now - startAt) / holdMs);
    qBar.style.width = `${pct * 100}%`;
    if (pct <= 0) finish(true);
    else rafId = requestAnimationFrame(tick);
  })(startAt);
}

// === 서해 관측자 8종 뇌지컬 퀴즈 / 동해 빙해구 4종 피지컬 시험 자동 분기 ===
export function openChaosQuiz(onPass, onFail, round = 0, region = "west") {
  const modal = $("chaos-quiz-modal"), qTitle = $("quiz-question"), qSub = $("quiz-visual"), qOpts = $("quiz-options"), qBar = $("quiz-bar");
  if (!modal || !qTitle || !qSub || !qOpts || !qBar) { onPass(0); return; }

  if (region === "east") return openEastFrostTrial(onPass, onFail, round);

  const bonus = 4200 + Math.max(0, round) * 1500;
  const limitMs = Math.max(2500, 5500 - round * 450);
  const secTxt = `${(limitMs / 1000).toFixed(1)}초`;

  let done = false, lastT = performance.now(), guardTimer = null, rafId = 0;
  const finish = (ok) => {
    if (done) return;
    done = true;
    clearTimeout(guardTimer);
    cancelAnimationFrame(rafId);
    stopShapeStream();
    qOpts.onclick = null;
    modal.classList.add("hidden");
    if (ok) onPass(bonus);
    else onFail();
  };

  const roll = Math.random();

  // 1) 화면 전체 도형 흘려보내기 (13%)
  if (roll < 0.13) {
    runShapeStream((qText, ans, opts) => {
      if (done) return;
      qTitle.textContent = `👁️ [${secTxt}] 관측자 시험`;
      qSub.innerHTML = `<div class="quiz-stroop" style="color:#e879f9;font-size:17px;">${qText}</div>`;
      qOpts.className = "quiz-options";
      qOpts.innerHTML = opts.map((opt) => `<button class="btn ghost quiz-opt" data-v="${opt}">${opt}</button>`).join("");
      qBar.style.width = "100%";
      modal.classList.remove("hidden");
      const startAt = performance.now();
      guardTimer = setTimeout(() => finish(false), limitMs + 350);
      qOpts.onclick = (e) => { const b = e.target.closest(".quiz-opt"); if (b) finish(b.dataset.v === ans); };
      (function tick(now) {
        if (done) return;
        const pct = Math.max(0, 1 - (now - startAt) / limitMs);
        qBar.style.width = `${pct * 100}%`;
        if (pct <= 0) finish(false);
        else rafId = requestAnimationFrame(tick);
      })(startAt);
    });
    return;
  }

  // 2) ⚡ 1초 잔상 기억 (13%)
  if (roll < 0.26) {
    const poolIcons = ["🐙", "🦀", "👁️", "🌀", "🦈", "💎", "🔥", "⚡"].sort(() => Math.random() - 0.5).slice(0, 4);
    const pickIdx = Math.floor(Math.random() * 4);
    const ans = `${pickIdx + 1}번째`;
    qTitle.textContent = "⚡ 1초 잔상 기억! 위치를 외워라!";
    qSub.innerHTML = `<div style="font-size:32px;letter-spacing:10px;padding:10px 0;">${poolIcons.join("")}</div>`;
    qOpts.className = "quiz-options";
    qOpts.innerHTML = `<div style="grid-column:1/span 2;text-align:center;font-size:12px;color:#94a3b8;padding:10px;">집중해서 기억하세요...</div>`;
    qBar.style.width = "100%";
    modal.classList.remove("hidden");

    setTimeout(() => {
      if (done) return;
      qTitle.textContent = `👁️ [${secTxt}] ${poolIcons[pickIdx]} 는 몇 번째였나?`;
      qSub.innerHTML = `<div style="font-size:30px;letter-spacing:10px;color:#64748b;">❓❓❓❓</div>`;
      qOpts.innerHTML = ["1번째", "2번째", "3번째", "4번째"].map((opt) => `<button class="btn ghost quiz-opt" data-v="${opt}">${opt}</button>`).join("");
      const startAt = performance.now();
      guardTimer = setTimeout(() => finish(false), limitMs + 350);
      qOpts.onclick = (e) => { const b = e.target.closest(".quiz-opt"); if (b) finish(b.dataset.v === ans); };
      (function tick(now) {
        if (done) return;
        const pct = Math.max(0, 1 - (now - startAt) / limitMs);
        qBar.style.width = `${pct * 100}%`;
        if (pct <= 0) finish(false);
        else rafId = requestAnimationFrame(tick);
      })(startAt);
    }, 1050);
    return;
  }

  let answer = "", options = [], moveShapes = null, moveCtx = null, oddMode = false;

  if (roll < 0.39) {
    const types = [
      { id: "c", label: "🔴 빨간 원", col: "#ef4444" },
      { id: "t", label: "🔺 노란 세모", col: "#facc15" },
      { id: "s", label: "🟦 파란 네모", col: "#38bdf8" }
    ];
    const target = types[Math.floor(Math.random() * 3)];
    const total = 9 + Math.floor(Math.random() * 3);
    moveShapes = Array.from({ length: total }, () => {
      const tp = types[Math.floor(Math.random() * 3)];
      const ang = Math.random() * Math.PI * 2, sp = 36 + Math.random() * 26;
      return { id: tp.id, col: tp.col, x: 24 + Math.random() * 212, y: 20 + Math.random() * 80, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp };
    });
    const cnt = moveShapes.filter((s) => s.id === target.id).length;
    answer = `${cnt}개`;
    options = pickChoices(cnt, 0, total).map((n) => `${n}개`);
    qTitle.textContent = `👁️ [${secTxt}] 움직이는 ${target.label} 개수?`;
    qSub.innerHTML = `<canvas id="quiz-move-cv" width="260" height="120" class="quiz-canvas"></canvas>`;
    moveCtx = $("quiz-move-cv").getContext("2d");
  } else if (roll < 0.52) {
    const shapes = ["🔴", "🔺", "🔷"], target = shapes[Math.floor(Math.random() * 3)];
    const pool = Array.from({ length: 10 }, () => shapes[Math.floor(Math.random() * 3)]);
    const cnt = pool.filter((s) => s === target).length;
    answer = `${cnt}개`;
    options = pickChoices(cnt, 0, 10).map((n) => `${n}개`);
    qTitle.textContent = `👁️ [${secTxt}] ${target} 는 몇 개인가?`;
    qSub.innerHTML = `<div class="quiz-icons">${pool.join(" ")}</div>`;
  } else if (roll < 0.65) {
    const cols = [{ n: "빨강", c: "#ef4444" }, { n: "파랑", c: "#38bdf8" }, { n: "노랑", c: "#fde047" }, { n: "초록", c: "#4ade80" }];
    const word = cols[Math.floor(Math.random() * 4)], ink = cols[Math.floor(Math.random() * 4)];
    answer = ink.n;
    options = cols.map((x) => x.n).sort(() => Math.random() - 0.5);
    qTitle.textContent = `👁️ [${secTxt}] 글자의 [색깔]을 골라라!`;
    qSub.innerHTML = `<div class="quiz-stroop" style="color:${ink.c}">${word.n}</div>`;
  } else if (roll < 0.78) {
    const dirs = [
      { show: "⬅️ 왼쪽", opp: "➡️ 오른쪽" }, { show: "➡️ 오른쪽", opp: "⬅️ 왼쪽" },
      { show: "⬆️ 위", opp: "⬇️ 아래" }, { show: "⬇️ 아래", opp: "⬆️ 위" }
    ];
    const pick = dirs[Math.floor(Math.random() * 4)];
    answer = pick.opp;
    options = ["⬆️ 위", "⬇️ 아래", "⬅️ 왼쪽", "➡️ 오른쪽"];
    qTitle.textContent = `👁️ [${secTxt}] 표시된 방향의 [반대]를 눌러라!`;
    qSub.innerHTML = `<div class="quiz-stroop" style="color:#38bdf8">${pick.show}</div>`;
  } else if (roll < 0.91) {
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

  const startAt = lastT = performance.now();
  guardTimer = setTimeout(() => finish(false), limitMs + 400);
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
}
