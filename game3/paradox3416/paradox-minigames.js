export function mountParadoxMinigame(container, kind, title, onComplete, playSfx) {
  if (!container) return;
  container.innerHTML = "";

  // 1) ⚡ 4색 배선 연결 (배전반 / 일반 태스크 / 정전 수리)
  if (kind === "wires" || kind === "fix_lights") {
    const isLights = kind === "fix_lights";
    const cols = [
      { id: "r", name: isLights ? "전력 A" : "RED",    hex: "#ef4444" },
      { id: "b", name: isLights ? "조명 B" : "BLUE",   hex: "#38bdf8" },
      { id: "y", name: isLights ? "비상 C" : "GOLD",   hex: "#facc15" },
      { id: "g", name: isLights ? "복구 D" : "EMERALD",hex: "#22c55e" }
    ];
    const rightCols = [...cols].sort(() => Math.random() - 0.5);
    let selL = null;
    const matched = new Set();

    container.innerHTML = `
      <p class="mg-desc">${isLights ? "💡 정전 복구! 같은 색 단자 4쌍을 빠르게 연결하세요." : "⚡ 왼쪽 단자를 누른 뒤 같은 색 오른쪽 단자를 눌러 연결하세요."}</p>
      <div class="wire-grid">
        <div class="wire-col">${cols.map((c) => `<button class="wire-node" data-side="L" data-id="${c.id}" style="border-color:${c.hex};color:${c.hex}">● ${c.name}</button>`).join("")}</div>
        <div class="wire-col">${rightCols.map((c) => `<button class="wire-node" data-side="R" data-id="${c.id}" style="border-color:${c.hex};color:${c.hex}">${c.name} ●</button>`).join("")}</div>
      </div>
      <div id="mg-stat" class="mg-stat">연결: 0 / 4</div>
    `;
    const sync = () => {
      container.querySelectorAll(".wire-node").forEach((b) => {
        const done = matched.has(b.dataset.id);
        b.classList.toggle("done", done);
        b.classList.toggle("sel", b.dataset.side === "L" && b.dataset.id === selL && !done);
      });
      container.querySelector("#mg-stat").textContent = `연결: ${matched.size} / 4`;
      if (matched.size >= 4) { if (playSfx) playSfx("task_done"); setTimeout(onComplete, 200); }
    };
    container.querySelectorAll(".wire-node").forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.id; if (matched.has(id)) return;
        if (b.dataset.side === "L") { selL = id; if (playSfx) playSfx("click"); sync(); }
        else if (selL) {
          if (selL === id) { matched.add(id); selL = null; if (playSfx) playSfx("vote"); sync(); }
          else { selL = null; if (playSfx) playSfx("wrong"); sync(); }
        }
      };
    });
    return;
  }

  // 2) 🔢 보안 시퀀스 1~6 (또는 멜트다운 긴급 코드!)
  if (kind === "sequence" || kind === "fix_meltdown") {
    const nums = [1, 2, 3, 4, 5, 6].sort(() => Math.random() - 0.5);
    let nextN = 1;
    container.innerHTML = `
      <p class="mg-desc">${kind === "fix_meltdown" ? "☢️ 코어 멜트다운! 1~6을 순서대로 눌러 폭주를 막으세요!" : "🔢 1부터 6까지 순서대로 눌러 보안 잠금을 해제하세요."}</p>
      <div class="seq-grid">${nums.map((n) => `<button class="seq-btn" data-n="${n}">${n}</button>`).join("")}</div>
      <div id="mg-stat" class="mg-stat">다음 숫자: 1</div>
    `;
    container.querySelectorAll(".seq-btn").forEach((b) => {
      b.onclick = () => {
        const n = Number(b.dataset.n);
        if (n === nextN) {
          b.classList.add("done"); nextN++;
          if (playSfx) playSfx("vote");
          container.querySelector("#mg-stat").textContent = nextN > 6 ? "✅ 인증 완료!" : `다음 숫자: ${nextN}`;
          if (nextN > 6) { if (playSfx) playSfx("task_done"); setTimeout(onComplete, 180); }
        } else {
          if (playSfx) playSfx("wrong"); nextN = 1;
          container.querySelectorAll(".seq-btn").forEach((x) => x.classList.remove("done"));
          container.querySelector("#mg-stat").textContent = "❌ 순서 틀림! 다시 1부터";
        }
      };
    });
    return;
  }

  // 3) 🧠 3×3 보안 패턴 기억 (4칸 깜빡인 뒤 그대로 누르기 — 방탈출 감성!)
  if (kind === "memory") {
    const seq = [0, 1, 2, 3, 4, 5, 6, 7, 8].sort(() => Math.random() - 0.5).slice(0, 4);
    let step = 0;
    let locked = true;
    container.innerHTML = `
      <p class="mg-desc">🧠 빛나는 4개 보안 패널 순서를 기억했다가 그대로 누르세요!</p>
      <div class="mem-grid">${Array.from({ length: 9 }, (_, i) => `<button class="mem-cell" data-i="${i}"></button>`).join("")}</div>
      <div id="mg-stat" class="mg-stat">👀 패턴 표시 중...</div>
    `;
    const cells = container.querySelectorAll(".mem-cell");
    const showPattern = () => {
      locked = true; step = 0;
      cells.forEach((c) => c.classList.remove("lit", "ok"));
      container.querySelector("#mg-stat").textContent = "👀 패턴 표시 중...";
      seq.forEach((cellIdx, k) => {
        setTimeout(() => {
          cells[cellIdx].classList.add("lit");
          if (playSfx) playSfx("click");
          setTimeout(() => cells[cellIdx].classList.remove("lit"), 340);
        }, 350 + k * 460);
      });
      setTimeout(() => {
        locked = false;
        container.querySelector("#mg-stat").textContent = "👆 이제 순서대로 4칸 누르세요! (0/4)";
      }, 420 + seq.length * 460);
    };
    cells.forEach((c) => {
      c.onclick = () => {
        if (locked) return;
        const idx = Number(c.dataset.i);
        if (idx === seq[step]) {
          c.classList.add("ok"); step++;
          if (playSfx) playSfx("vote");
          container.querySelector("#mg-stat").textContent = step >= 4 ? "✅ 패턴 인증 성공!" : `👆 계속 누르세요 (${step}/4)`;
          if (step >= 4) { locked = true; if (playSfx) playSfx("task_done"); setTimeout(onComplete, 200); }
        } else {
          if (playSfx) playSfx("wrong");
          container.querySelector("#mg-stat").textContent = "❌ 틀렸습니다! 패턴을 다시 보여줍니다...";
          setTimeout(showPattern, 650);
        }
      };
    });
    showPattern();
    return;
  }

  // 4) 💳 어몽어스 시그니처 마스터 카드키 스와이프 (최종 탈출 게이트!)
  if (kind === "card_swipe") {
    let startAt = 0;
    let started = false;
    container.innerHTML = `
      <p class="mg-desc">💳 <b>마스터 탈출 카드키</b>를 왼쪽 끝에서 오른쪽 끝까지 일정한 속도로 쓱~ 밀어 탈출 게이트를 여세요!</p>
      <div class="swipe-box">
        <div class="swipe-slot">💳 MASTER KEYCARD →→→ 🚪</div>
        <input id="swipe-range" class="swipe-range" type="range" min="0" max="100" value="0" />
      </div>
      <div id="mg-stat" class="mg-stat">슬라이더를 오른쪽 끝(100)까지 쭉 밀어주세요!</div>
    `;
    const sl = container.querySelector("#swipe-range");
    const st = container.querySelector("#mg-stat");
    sl.addEventListener("input", () => {
      const v = Number(sl.value);
      if (!started && v > 5) { started = true; startAt = performance.now(); }
      if (v >= 96) {
        const dtMs = performance.now() - startAt;
        if (dtMs < 130) {
          if (playSfx) playSfx("wrong");
          st.textContent = "⚡ 너무 빠릅니다! 조금만 천천히 끝까지 밀어주세요!";
          sl.value = "0"; started = false;
        } else {
          sl.disabled = true;
          st.textContent = "✅ 카드키 승인 완료! 탈출 게이트 개방!";
          if (playSfx) playSfx("unlock");
          setTimeout(onComplete, 240);
        }
      }
    });
    return;
  }

  // 5) 🧬 생체 센서 스캔
  if (kind === "scan") {
    let pct = 0;
    container.innerHTML = `
      <p class="mg-desc">🧬 생체 인증 스캐너를 연타해 100%까지 스캔하세요.</p>
      <div class="scan-bar-wrap"><div id="scan-bar-fill" style="width:0%"></div></div>
      <button id="btn-scan-tap" class="btn cyan" style="width:100%;margin-top:8px">🧬 생체 스캔 (0%)</button>
    `;
    const btn = container.querySelector("#btn-scan-tap");
    const fill = container.querySelector("#scan-bar-fill");
    btn.onclick = () => {
      pct = Math.min(100, pct + 20);
      fill.style.width = `${pct}%`;
      btn.textContent = pct >= 100 ? "✅ 스캔 완료!" : `🧬 생체 스캔 (${pct}%)`;
      if (playSfx) playSfx(pct >= 100 ? "task_done" : "vote");
      if (pct >= 100) { btn.disabled = true; setTimeout(onComplete, 200); }
    };
    return;
  }

  // 6) 📡 주파수 동조
  const targetHz = 22 + Math.floor(Math.random() * 64);
  container.innerHTML = `
    <p class="mg-desc">📡 슬라이더를 맞춰 목표 주파수 <b>${targetHz} Hz</b> (±3 이내)에 고정하세요.</p>
    <input id="tune-sl" type="range" min="10" max="95" value="50" style="width:100%;accent-color:#38bdf8" />
    <div id="mg-stat" class="mg-stat">현재: 50 Hz / 목표: ${targetHz} Hz</div>
    <button id="btn-tune-ok" class="btn cyan" style="width:100%;margin-top:8px">📡 주파수 고정</button>
  `;
  const sl = container.querySelector("#tune-sl");
  const st = container.querySelector("#mg-stat");
  sl.oninput = () => { st.textContent = `현재: ${sl.value} Hz / 목표: ${targetHz} Hz`; };
  container.querySelector("#btn-tune-ok").onclick = () => {
    const diff = Math.abs(Number(sl.value) - targetHz);
    if (diff <= 3) { if (playSfx) playSfx("task_done"); st.textContent = "✅ 주파수 고정 완료!"; setTimeout(onComplete, 180); }
    else { if (playSfx) playSfx("wrong"); st.textContent = `❌ 오차 ${diff}Hz! ${targetHz} Hz 근처로 맞추세요`; }
  };
}
