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
  { id: "red", name: "빨간색", hex: "#f43f5e" }, { id: "blue", name: "파란색", hex: "#38bdf8" },
  { id: "yellow", name: "노란색", hex: "#fde047" }, { id: "purple", name: "보라색", hex: "#c084fc" }
];

let activeItems = [], quizModal = null, isRunning = false;

export function triggerShapeQuiz(state, refreshUi) {
  if (isRunning) return;
  isRunning = true;
  playChaosAlarm(1.3);

  const roll = Math.random();
  // 65% 기본 메인: 도형 흘려보내기 카운팅 / 나머지 35%는 5종 희귀 변칙 시험
  if (roll < 0.65) startShapeStream(state, refreshUi);
  else if (roll < 0.72) startShellGame(state, refreshUi);
  else if (roll < 0.79) startFlashGrid(state, refreshUi);
  else if (roll < 0.86) startStroopTrap(state, refreshUi);
  else if (roll < 0.93) startMetaQuestion(state, refreshUi);
  else startTimingRing(state, refreshUi);
}

function openBox(html) {
  quizModal = document.createElement("div");
  quizModal.style.cssText = "position:fixed;inset:0;z-index:99;background:rgba(3,0,20,0.88);display:flex;align-items:center;justify-content:center;padding:20px;text-align:center;";
  quizModal.innerHTML = `<div style="background:#1e1b4b;border:2px solid #e879f9;border-radius:18px;padding:20px;max-width:340px;width:100%;box-shadow:0 0 30px #a855f7;">${html}</div>`;
  document.body.appendChild(quizModal);
}

// [메인 65%] 도형 흘려보내기
function startShapeStream(state, refreshUi) {
  triggerAiSpeak("👁️ 관측자: 시선을 집중해라. 흘러가는 도형의 수를 세어라!");
  const cnt = 7 + Math.floor(Math.random() * 8), vw = window.innerWidth, vh = window.innerHeight, left = Math.random() > 0.5;
  activeItems = Array.from({ length: cnt }, (_, i) => ({
    sh: SHAPES[Math.floor(Math.random() * 4)], col: COLORS[Math.floor(Math.random() * 4)],
    x: left ? -40 - i * 75 : vw + 40 + i * 75, y: vh * (0.22 + Math.random() * 0.44),
    vx: (left ? 1 : -1) * (185 + Math.random() * 120), vy: (Math.random() - 0.5) * 60,
    rot: 0, vrot: (Math.random() - 0.5) * 5, size: 20
  }));
  setTimeout(() => {
    const byCol = Math.random() > 0.5;
    const t = byCol ? COLORS[Math.floor(Math.random() * 4)] : SHAPES[Math.floor(Math.random() * 4)];
    const ans = activeItems.filter((it) => (byCol ? it.col.id : it.sh.id) === t.id).length;
    activeItems = [];
    askChoices(`방금 지나간 [${t.name}] 도형은 총 몇 개였나?`, ans, [ans, ans + 1, Math.max(0, ans - 1), ans + 2], state, refreshUi);
  }, 3600);
}

// [희귀 1] 야바위 궤도 추적
function startShellGame(state, refreshUi) {
  triggerAiSpeak("👁️ 관측자: 희귀 시험 [차원 야바위]! 황금 구체 위치를 놓치지 마라!");
  const winIdx = Math.floor(Math.random() * 3);
  openBox(`<div style="color:#fde047;font-size:12px;">✨ 희귀 시험: 차원 야바위</div><p style="margin:12px 0;font-weight:800;">황금 물고기는 [${winIdx + 1}번]에 들어갔다!</p><div id="sh-area" style="display:flex;justify-content:space-around;font-size:32px;margin:16px 0;"><span>🔮</span><span>🔮</span><span>🔮</span></div>`);
  setTimeout(() => {
    if (!quizModal) return;
    quizModal.querySelector("p").textContent = "시공간이 뒤틀렸다! 황금 물고기는 어디에 있나?";
    const spans = quizModal.querySelectorAll("#sh-area span");
    spans.forEach((s, i) => { s.style.cursor = "pointer"; s.onclick = () => finishQuiz(i === winIdx, `${winIdx + 1}번`, state, refreshUi); });
  }, 1500);
  setTimeout(() => { if (isRunning) finishQuiz(false, `${winIdx + 1}번`, state, refreshUi); }, 5500);
}

// [희귀 2] 순간 기억 매트릭스
function startFlashGrid(state, refreshUi) {
  triggerAiSpeak("👁️ 관측자: 희귀 시험 [기억 각인]! 빛나는 칸을 외워라!");
  const targets = new Set(); while (targets.size < 4) targets.add(Math.floor(Math.random() * 9));
  openBox(`<div style="color:#fde047;font-size:12px;">✨ 희귀 시험: 순간 기억</div><p style="margin:8px 0;font-size:14px;">빛나는 4칸을 기억해 터치하라!</p><div id="fg" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px;">${Array.from({length:9},(_,i)=>`<div data-i="${i}" style="height:48px;border-radius:8px;background:${targets.has(i)?'#e879f9':'#312e81'};"></div>`).join("")}</div>`);
  setTimeout(() => {
    if (!quizModal) return;
    const picked = new Set();
    quizModal.querySelectorAll("#fg div").forEach((d) => {
      d.style.background = "#312e81";
      d.onclick = () => {
        const idx = Number(d.dataset.i);
        if (!targets.has(idx)) return finishQuiz(false, "함정 칸", state, refreshUi);
        d.style.background = "#38bdf8"; picked.add(idx);
        if (picked.size === 4) finishQuiz(true, "완벽", state, refreshUi);
      };
    });
  }, 1200);
  setTimeout(() => { if (isRunning) finishQuiz(false, "시간 초과", state, refreshUi); }, 6000);
}

// [희귀 3] 역설 명령 (아무것도 누르지 마라!)
function startStroopTrap(state, refreshUi) {
  triggerAiSpeak("👁️ 관측자: 희귀 시험 [절대 복종]! 지령을 똑바로 읽어라!");
  openBox(`<div style="color:#f43f5e;font-size:13px;font-weight:900;">⚠️ 희귀 시험: 역설의 함정</div><p style="margin:14px 0;font-size:17px;font-weight:900;">3.5초 동안 [아무 버튼도 누르지 마라!]</p><button id="trap-b" style="padding:12px 24px;border-radius:10px;background:#f43f5e;color:#fff;font-weight:900;border:none;">절대 누르지 마시오</button>`);
  document.getElementById("trap-b").onclick = () => finishQuiz(false, "인내심 부족", state, refreshUi);
  setTimeout(() => { if (isRunning) finishQuiz(true, "완벽한 절제", state, refreshUi); }, 3600);
}

// [희귀 4] 실시간 상태 역추적
function startMetaQuestion(state, refreshUi) {
  const ans = state.sanity + state.rodLv;
  askChoices(`✨ 희귀 시험: 현재 네 [이성(SAN) 수치 + 낚싯대 레벨]의 합은?`, ans, [ans, ans + 5, ans - 3, ans + 10], state, refreshUi);
}

// [희귀 5] 리듬 타이밍 싱크로
function startTimingRing(state, refreshUi) {
  openBox(`<div style="color:#fde047;font-size:12px;">✨ 희귀 시험: 차원 공명</div><p style="margin:10px 0;">게이지가 초록 구간(60~90%)일 때 눌러라!</p><div style="height:18px;background:#0f172a;border-radius:9px;overflow:hidden;margin:14px 0;"><div id="r-bar" style="width:0%;height:100%;background:linear-gradient(90deg,#ef4444 60%,#22c55e 60%,#22c55e 90%,#ef4444 90%);"></div></div><button id="r-btn" style="padding:12px 28px;border-radius:10px;background:#8b5cf6;color:#fff;font-weight:900;border:none;">지금 공명!</button>`);
  let p = 0; const iv = setInterval(() => { p = (p + 4) % 100; const b = document.getElementById("r-bar"); if (b) b.style.width = p + "%"; }, 40);
  document.getElementById("r-btn").onclick = () => { clearInterval(iv); finishQuiz(p >= 60 && p <= 90, `${p}%`, state, refreshUi); };
  setTimeout(() => { clearInterval(iv); if (isRunning) finishQuiz(false, "시간 초과", state, refreshUi); }, 5500);
}

function askChoices(q, correct, rawArr, state, refreshUi) {
  const uniq = [...new Set(rawArr)].sort(() => Math.random() - 0.5);
  openBox(`<div style="color:#fde047;font-size:12px;font-weight:800;">👁️ 관측자의 차원 시험 (5초)</div><div style="font-size:16px;font-weight:900;margin:14px 0;">${q}</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">${uniq.map((v) => `<button data-v="${v}" style="padding:12px;border-radius:10px;border:1px solid #818cf8;background:#312e81;color:#fff;font-size:16px;font-weight:900;">${v}</button>`).join("")}</div>`);
  const tm = setTimeout(() => finishQuiz(false, correct, state, refreshUi), 5200);
  quizModal.querySelectorAll("button").forEach((b) => {
    b.onclick = () => { clearTimeout(tm); finishQuiz(Number(b.dataset.v) === correct, correct, state, refreshUi); };
  });
}

function finishQuiz(win, ansText, state, refreshUi) {
  if (quizModal) { quizModal.remove(); quizModal = null; }
  isRunning = false;
  if (win) {
    const rw = 900 + state.dim * 700;
    state.gold += rw; state.sanity = Math.min(100, state.sanity + 25);
    playCosmicJackpot();
    triggerAiSpeak(`관측자: 통과(${ansText})인가... 흥미롭군. 보상으로 +${rw.toLocaleString()} G를 하사하지.`);
  } else {
    const loss = Math.min(state.gold, 400);
    state.gold -= loss;
    playChaosAlarm(1.6);
    triggerAiSpeak(`관측자: 오답(${ansText})이다! 어리석은 필멸자 같으니. -${loss} G 몰수!`);
  }
  refreshUi();
}

export function updateAndDrawQuizShapes(ctx, dt) {
  activeItems.forEach((it) => {
    it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.vrot * dt;
    ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot);
    ctx.fillStyle = it.col.hex; ctx.shadowColor = it.col.hex; ctx.shadowBlur = 12;
    it.sh.draw(ctx, it.size); ctx.restore();
  });
}
