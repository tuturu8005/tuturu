export function renderVrTimelineFrame(canvas, caseData, curMin, elapsed = 0) {
  if (!canvas || !caseData) return null;
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;

  // 가장 가까운 이벤트 찾기 (오차 ±1.5분 이내)
  let activeEv = null;
  for (const ev of caseData.vrEvents) {
    if (Math.abs(ev.min - curMin) <= 1.5) { activeEv = ev; break; }
  }

  // 1) 나이트비전 ZED-M 스테레오 듀얼뷰 배경
  ctx.fillStyle = activeEv?.isCritical ? "#12060a" : (activeEv?.isHorror ? "#0c0408" : "#04110e");
  ctx.fillRect(0, 0, W, H);

  // 좌/우 스테레오 분할선 + 그리드
  ctx.strokeStyle = activeEv?.isCritical ? "rgba(244,63,94,0.35)" : "rgba(45,212,191,0.22)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H);
  for (let y = 0; y < H; y += 6) {
    ctx.moveTo(0, y); ctx.lineTo(W, y);
  }
  ctx.stroke();

  // 3416호 원근 와이어프레임 (좌/우 스테레오 시차!)
  [-1, 1].forEach((side) => {
    const cx = side < 0 ? W * 0.25 : W * 0.75;
    const parallax = side * 6;
    ctx.strokeStyle = activeEv?.isCritical ? "rgba(251,113,133,0.45)" : "rgba(56,189,248,0.35)";
    ctx.lineWidth = 1.5;
    // 방 투시선
    ctx.strokeRect(cx - 72 + parallax, 34, 144, 86);
    ctx.beginPath();
    ctx.moveTo(cx - 120, 12); ctx.lineTo(cx - 72 + parallax, 34);
    ctx.moveTo(cx + 120, 12); ctx.lineTo(cx + 72 + parallax, 34);
    ctx.moveTo(cx - 120, 150); ctx.lineTo(cx - 72 + parallax, 120);
    ctx.moveTo(cx + 120, 150); ctx.lineTo(cx + 72 + parallax, 120);
    ctx.stroke();

    // 실루엣 연출 (결정적 순간 / 공포 순간 / 일반 순찰)
    if (activeEv?.isCritical) {
      const jitter = Math.sin(elapsed * 42) * 3;
      ctx.fillStyle = "rgba(244,63,94,0.88)";
      ctx.beginPath();
      ctx.arc(cx + parallax + jitter, 68, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 16 + parallax + jitter, 82, 32, 38);
      // 붉은 경고 타겟 박스
      ctx.strokeStyle = "#ff2b3a";
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 26 + parallax, 48, 52, 78);
    } else if (activeEv?.isHorror) {
      // 화면에 얼굴을 바짝 들이민 공포 실루엣!
      ctx.fillStyle = "rgba(255,30,45,0.92)";
      ctx.beginPath();
      ctx.arc(cx - 16, 78, 5, 0, Math.PI * 2);
      ctx.arc(cx + 16, 78, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (activeEv) {
      ctx.fillStyle = "rgba(45,212,191,0.55)";
      ctx.beginPath();
      ctx.arc(cx + 22 + parallax, 74, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx + 12 + parallax, 84, 20, 32);
    }
  });

  // 2) 하단 실시간 오디오 파형(Waveform) — 범행 시각(crimeTime)에 거대한 붉은 스파이크!
  const waveY = H - 34;
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.fillRect(0, waveY - 18, W, 36);

  for (let px = 8; px < W - 8; px += 4) {
    const mAt = ((px - 8) / (W - 16)) * 76;
    let amp = 3 + Math.abs(Math.sin(px * 0.35 + elapsed * 3)) * 4;
    let col = "#2dd4bf";
    for (const ev of caseData.vrEvents) {
      const dist = Math.abs(ev.min - mAt);
      if (dist < 2.2) {
        const boost = (1 - dist / 2.2) * (ev.waveform || 0.5) * 16;
        if (boost > amp) {
          amp = boost;
          if (ev.isCritical) col = "#f43f5e";
          else if (ev.isHorror) col = "#a855f7";
        }
      }
    }
    ctx.fillStyle = col;
    ctx.fillRect(px, waveY - amp, 2, amp * 2);
  }

  // 현재 재생 헤드 세로선
  const headX = 8 + (curMin / 76) * (W - 16);
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(headX, waveY - 18); ctx.lineTo(headX, waveY + 18);
  ctx.stroke();

  // 3) 상단 타임스탬프 OSD
  const hh = curMin >= 60 ? "03" : "02";
  const mm = String(Math.floor(curMin % 60)).padStart(2, "0");
  ctx.fillStyle = activeEv?.isCritical ? "#fda4af" : "#7dd3fc";
  ctx.font = "bold 12px ui-monospace, monospace";
  ctx.fillText(`ZED-M STEREO REC  ${hh}:${mm}:00`, 10, 18);
  ctx.fillText(activeEv?.isCritical ? "⚠️ ANOMALY PEAK" : "CAM-L / CAM-R", W - 125, 18);

  return activeEv;
}
