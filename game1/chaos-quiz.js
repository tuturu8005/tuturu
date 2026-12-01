import { playChaosAlarm, playCosmicJackpot } from "./chaos-audio.js";
import { triggerAiSpeak } from "./meta-hack.js";

const SHAPES = [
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

const COLORS = [
  { id: "red", name: "빨간색", hex: "#f43f5e" },
  { id: "blue", name: "파란색", hex: "#38bdf8" },
  { id: "yellow", name: "노란색", hex: "#fde047" },
  { id: "purple", name: "보라색", hex: "#c084fc" }
];

let activeItems = [], quizModal = null, isRunning = false;

export function triggerShapeQuiz(state, refreshUi) {
  if (isRunning) return;
  isRunning = true;
  playChaosAlarm(1.3);
  triggerAiSpeak("👁️ 제미나이 돌발 동체시력 테스트! 지나가는 도형을 똑똑히 세어라!");

  const totalCount = 7 + Math.floor(Math.random() * 8); // 7~14개 랜덤 생성
  const vw = window.innerWidth, vh = window.innerHeight;
  const fromLeft = Math.random() > 0.5;

  activeItems = Array.from({ length: totalCount }, (_, i) => {
    const sh = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    const col = COLORS[Math.floor(Math.random() * COLORS.length)];
    return {
      sh, col,
      x: fromLeft ? -40 - i * (55 + Math.random() * 45) : vw + 40 + i * (55 + Math.random() * 45),
      y: vh * (0.22 + Math.random() * 0.44),
      vx: (fromLeft ? 1 : -1) * (170 + Math.random() * 140),
      vy: (Math.random() - 0.5) * 65,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 5,
      size: 18 + Math.random() * 8
    };
  });

  // 3.6초 후 도형이 다 흘러간 뒤 즉시 문제 출제
  setTimeout(() => showQuestionPopup(state, refreshUi), 3600);
}

export function updateAndDrawQuizShapes(ctx, dt) {
  if (activeItems.length === 0) return;
  activeItems.forEach((it) => {
    it.x += it.vx * dt;
    it.y += it.vy * dt;
    it.rot += it.vrot * dt;
    ctx.save();
    ctx.translate(it.x, it.y);
    ctx.rotate(it.rot);
    ctx.fillStyle = it.col.hex;
    ctx.shadowColor = it.col.hex;
    ctx.shadowBlur = 12;
    it.sh.draw(ctx, it.size);
    ctx.restore();
  });
}

function showQuestionPopup(state, refreshUi) {
  const askByColor = Math.random() > 0.5;
  let questionText = "", correct = 0;

  if (askByColor) {
    const targetCol = COLORS[Math.floor(Math.random() * COLORS.length)];
    correct = activeItems.filter((it) => it.col.id === targetCol.id).length;
    questionText = `방금 지나간 [${targetCol.name}] 도형은 총 몇 개였게?`;
  } else {
    const targetSh = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    correct = activeItems.filter((it) => it.sh.id === targetSh.id).length;
    questionText = `방금 지나간 [${targetSh.name}] 모양은 총 몇 개였게?`;
  }
  activeItems = [];

  // 오답 보기 3개 자동 생성
  const choices = new Set([correct]);
  while (choices.size < 4) {
    const fake = Math.max(0, correct + Math.floor(Math.random() * 5) - 2);
    choices.add(fake);
  }
  const shuffled = [...choices].sort(() => Math.random() - 0.5);

  quizModal = document.createElement("div");
  quizModal.style.cssText = "position:fixed;inset:0;z-index:99;background:rgba(3,0,20,0.86);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;text-align:center;";
  quizModal.innerHTML = `
    <div style="background:#1e1b4b;border:2px solid #e879f9;border-radius:18px;padding:20px;max-width:340px;width:100%;box-shadow:0 0 30px #a855f7;">
      <div style="color:#fde047;font-size:13px;font-weight:800;margin-bottom:8px;">⚡ 제미나이 카오스 퀴즈쇼 (5초 제한)</div>
      <div style="font-size:17px;font-weight:900;line-height:1.4;margin-bottom:16px;">${questionText}</div>
      <div id="quiz-btns" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        ${shuffled.map((n) => `<button data-ans="${n}" style="padding:14px;border-radius:12px;border:1px solid #818cf8;background:#312e81;color:#fff;font-size:18px;font-weight:900;">${n}개</button>`).join("")}
      </div>
    </div>`;
  document.body.appendChild(quizModal);

  const timer = setTimeout(() => finishQuiz(false, correct, state, refreshUi), 5200);
  quizModal.querySelectorAll("button").forEach((b) => {
    b.onclick = () => {
      clearTimeout(timer);
      finishQuiz(Number(b.dataset.ans) === correct, correct, state, refreshUi);
    };
  });
}

function finishQuiz(isWin, correct, state, refreshUi) {
  if (quizModal) { quizModal.remove(); quizModal = null; }
  isRunning = false;
  if (isWin) {
    const reward = 800 + state.dim * 600;
    state.gold += reward;
    state.sanity = Math.min(100, state.sanity + 25);
    playCosmicJackpot();
    triggerAiSpeak(`🎯 정답(${correct}개)! 천재냐?! 상금 +${reward.toLocaleString()} G 지급!`);
  } else {
    const loss = Math.min(state.gold, 400);
    state.gold -= loss;
    playChaosAlarm(1.6);
    triggerAiSpeak(`❌ 땡! 정답은 ${correct}개였다! 눈이 삐었냐? -${loss} G 몰수!`);
  }
  refreshUi();
}
