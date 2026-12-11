import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext("2d") };
}

function finalizeTex(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// 1. 덩굴 패턴 호텔 카펫 (색상 + 범프맵)
function buildCarpetTextures() {
  const S = 1024;
  const { c, ctx } = makeCanvas(S, S);
  const { c: bc, ctx: bctx } = makeCanvas(S, S);

  ctx.fillStyle = "#8a7e72";
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = "#808080";
  bctx.fillRect(0, 0, S, S);

  // 미세 카펫 파일 텍스처 & 얼룩 톤 변화
  for (let i = 0; i < 420; i++) {
    const x = (i * 197) % S;
    const y = (i * 353) % S;
    const r = 35 + (i % 70);
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const tone = i % 2 === 0 ? "rgba(165,152,138,0.08)" : "rgba(82,72,64,0.08)";
    g.addColorStop(0, tone);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let y = 0; y < S; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? "rgba(255,248,238,0.035)" : "rgba(35,28,22,0.04)";
    ctx.fillRect(0, y, S, 2);
    bctx.fillStyle = y % 8 === 0 ? "#8c8c8c" : "#747474";
    bctx.fillRect(0, y, S, 2);
  }

  // 유기적인 짙은 브라운 덩굴 줄기 (타일링 연속성 확보를 위해 3x3 오프셋 드로잉)
  const drawVineSet = (targetCtx, strokeCol, leafCol, lwMul = 1) => {
    const curves = [
      [0, 140, 260, 40, 620, 310, 1024, 140],
      [0, 520, 340, 690, 710, 380, 1024, 520],
      [0, 860, 290, 760, 680, 990, 1024, 860],
      [210, 0, 110, 320, 420, 680, 210, 1024],
      [740, 0, 890, 340, 560, 710, 740, 1024],
      [0, 320, 480, 120, 520, 880, 1024, 320]
    ];
    targetCtx.strokeStyle = strokeCol;
    targetCtx.lineCap = "round";

    curves.forEach((pts, idx) => {
      targetCtx.lineWidth = (idx % 2 === 0 ? 5.2 : 3.4) * lwMul;
      targetCtx.beginPath();
      targetCtx.moveTo(pts[0], pts[1]);
      targetCtx.bezierCurveTo(pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]);
      targetCtx.stroke();

      // 줄기 따라 작은 나뭇잎 클러스터 배치
      targetCtx.fillStyle = leafCol;
      for (let t = 0.08; t <= 0.94; t += 0.14) {
        const mt = 1 - t;
        const px = mt * mt * mt * pts[0] + 3 * mt * mt * t * pts[2] + 3 * mt * t * t * pts[4] + t * t * t * pts[6];
        const py = mt * mt * mt * pts[1] + 3 * mt * mt * t * pts[3] + 3 * mt * t * t * pts[5] + t * t * t * pts[7];
        const ang = (idx * 1.1 + t * 8.5);
        for (let k = -1; k <= 1; k += 2) {
          targetCtx.save();
          targetCtx.translate(px + Math.cos(ang + k * 0.7) * 14, py + Math.sin(ang + k * 0.7) * 14);
          targetCtx.rotate(ang + k * 0.6);
          targetCtx.beginPath();
          targetCtx.ellipse(0, 0, 13 * lwMul, 5.2 * lwMul, 0, 0, Math.PI * 2);
          targetCtx.fill();
          targetCtx.restore();
        }
      }
    });
  };

  drawVineSet(ctx, "rgba(48,39,34,0.72)", "rgba(56,46,40,0.68)", 1.0);
  drawVineSet(ctx, "rgba(118,105,94,0.28)", "rgba(118,105,94,0.22)", 0.55);
  drawVineSet(bctx, "#4a4a4a", "#525252", 1.05);

  return {
    carpetMap: finalizeTex(c, 3.2, 4.8, true),
    carpetBump: finalizeTex(bc, 3.2, 4.8, false)
  };
}

// 2. 따뜻한 베이지 호텔 실크 벽지
function buildWallTexture() {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = "#cfc3b4";
  ctx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 2) {
    const a = 0.025 + ((x * 37) % 10) * 0.004;
    ctx.fillStyle = x % 4 === 0 ? `rgba(255,248,238,${a})` : `rgba(92,78,64,${a})`;
    ctx.fillRect(x, 0, 1, 512);
  }
  for (let y = 0; y < 512; y += 6) {
    ctx.fillStyle = "rgba(120,104,88,0.025)";
    ctx.fillRect(0, y, 512, 2);
  }
  return finalizeTex(c, 4, 2, true);
}

// 3. 3분할 은빛 아트월 (TV 벽면)
function buildSilverArtTextures() {
  const S = 512;
  const { c, ctx } = makeCanvas(S, S);
  const { c: bc, ctx: bctx } = makeCanvas(S, S);

  const grad = ctx.createLinearGradient(0, 0, S, S);
  grad.addColorStop(0, "#cbc4b6");
  grad.addColorStop(0.5, "#dfd9cc");
  grad.addColorStop(1, "#b4ac9d");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  bctx.fillStyle = "#808080";
  bctx.fillRect(0, 0, S, S);

  // 은박지 구겨진 질감 & 임파스토 스트로크
  for (let i = 0; i < 650; i++) {
    const x = (i * 173 + 31) % S;
    const y = (i * 281 + 17) % S;
    const w = 14 + (i % 46);
    const h = 8 + ((i * 7) % 34);
    const rot = ((i * 29) % 360) * Math.PI / 180;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = i % 3 === 0
      ? "rgba(255,252,244,0.16)"
      : i % 3 === 1
        ? "rgba(128,118,104,0.14)"
        : "rgba(196,184,162,0.14)";
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();

    bctx.save();
    bctx.translate(x, y);
    bctx.rotate(rot);
    bctx.fillStyle = i % 2 === 0 ? "rgba(220,220,220,0.22)" : "rgba(50,50,50,0.22)";
    bctx.fillRect(-w / 2, -h / 2, w, h);
    bctx.restore();
  }

  return {
    silverArtMap: finalizeTex(c, 1, 1, true),
    silverArtBump: finalizeTex(bc, 1, 1, false)
  };
}

// 4. 월넛 우드 (포켓 도어 & 프레임)
function buildWalnutTexture() {
  const { c, ctx } = makeCanvas(512, 512);
  const g = ctx.createLinearGradient(0, 0, 512, 0);
  g.addColorStop(0, "#75411f");
  g.addColorStop(0.5, "#8a5027");
  g.addColorStop(1, "#663618");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 180; i++) {
    const x = (i * 29) % 512;
    ctx.strokeStyle = i % 2 === 0 ? "rgba(42,19,8,0.22)" : "rgba(180,118,64,0.14)";
    ctx.lineWidth = 1.5 + (i % 4);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + Math.sin(i) * 18, 170, x - Math.cos(i) * 16, 340, x + Math.sin(i * 2) * 10, 512);
    ctx.stroke();
  }
  return finalizeTex(c, 1, 1, true);
}

// 5. 블랙 마퀴나 대리석 (동쪽 붙박이 하부장 상판)
function buildBlackMarbleTexture() {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = "#17171a";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 24; i++) {
    ctx.strokeStyle = i % 4 === 0 ? "rgba(230,218,195,0.42)" : "rgba(255,255,255,0.22)";
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.0;
    ctx.beginPath();
    let x = (i * 53) % 512;
    let y = 0;
    ctx.moveTo(x, y);
    for (let s = 1; s <= 8; s++) {
      x += Math.sin(i * 1.7 + s * 1.3) * 44 + 12;
      y = s * 64;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return finalizeTex(c, 2, 1, true);
}

// 6. 현관 베이지 대리석 타일 (현관 출입구 너머 엿보기용)
function buildFoyerMarbleTexture() {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = "#a58e75";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = i % 2 === 0 ? "rgba(236,222,202,0.14)" : "rgba(86,68,52,0.14)";
    ctx.beginPath();
    ctx.ellipse((i * 89) % 512, (i * 131) % 512, 55, 22, i * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(70,56,44,0.45)";
  ctx.lineWidth = 3;
  for (let p = 0; p <= 512; p += 128) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
  }
  return finalizeTex(c, 2, 2, true);
}

// 7. LOTTE HOTELS & RESORTS / RLWRLD 북벽 배너
function buildBannerTexture() {
  const { c, ctx } = makeCanvas(1024, 560);
  const bg = ctx.createLinearGradient(0, 0, 1024, 560);
  bg.addColorStop(0, "#eef5f4");
  bg.addColorStop(0.55, "#b3e0dc");
  bg.addColorStop(1, "#55b8b1");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 560);

  // 롯데 버건디 엠블럼
  ctx.fillStyle = "#8a5256";
  ctx.beginPath();
  ctx.ellipse(512, 138, 34, 46, 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#f4f8f7";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(512, 132, 15, 0.2, Math.PI * 1.85);
  ctx.stroke();

  ctx.fillStyle = "#7a5b58";
  ctx.font = "700 48px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("LOTTE", 512, 240);
  ctx.font = "600 22px sans-serif";
  ctx.fillText("HOTELS & RESORTS", 512, 274);

  // RLWRLD 픽셀 스타일 로고
  ctx.fillStyle = "#172026";
  ctx.font = "900 104px monospace";
  ctx.fillText("RLWRLD", 512, 435);

  // 미세 천 주름 음영
  ctx.fillStyle = "rgba(0,0,0,0.04)";
  ctx.fillRect(0, 0, 1024, 14);
  ctx.fillRect(0, 546, 1024, 14);
  return finalizeTex(c, 1, 1, true);
}

// 8. 서쪽 돌출 기둥 동면 액자
function buildPillarArtTexture() {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = "#efe8dc";
  ctx.fillRect(0, 0, 512, 512);
  // 중앙 모던 지오메트릭 (주황 + 짙은 그레이)
  ctx.fillStyle = "#d95b38";
  ctx.fillRect(150, 178, 86, 156);
  ctx.fillStyle = "#474a4f";
  ctx.fillRect(256, 178, 104, 156);
  ctx.fillStyle = "#d9d3c7";
  ctx.fillRect(284, 212, 48, 88);
  ctx.strokeStyle = "#d6ccbc";
  ctx.lineWidth = 10;
  ctx.strokeRect(110, 138, 292, 236);
  return finalizeTex(c, 1, 1, true);
}

// 9. 2026-12-10 16:56 블루아워 서울 스카이라인 (DOUZONE · 사선유리빌딩 · 청록전광판 · 농협은행 · 안개산)
function buildSeoulSkylineTexture() {
  const W = 2048, H = 1024;
  const { c, ctx } = makeCanvas(W, H);

  // 흐린 겨울 블루아워 하늘
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.56);
  sky.addColorStop(0, "#6d8ba6");
  sky.addColorStop(0.45, "#8ba8c2");
  sky.addColorStop(0.85, "#a7bfd2");
  sky.addColorStop(1, "#7b96ad");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // 구름층 & 산 능선 안개
  for (let i = 0; i < 28; i++) {
    const cx = (i * 149) % W;
    const cy = 90 + (i % 5) * 65;
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 240);
    g.addColorStop(0, "rgba(220,234,246,0.22)");
    g.addColorStop(1, "rgba(220,234,246,0)");
    ctx.fillStyle = g;
    ctx.fillRect(cx - 240, cy - 120, 480, 240);
  }

  // 원경 산 능선 (북한산/인왕산 실루엣)
  ctx.fillStyle = "#536b82";
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.lineTo(180, 390);
  ctx.lineTo(390, 425);
  ctx.lineTo(640, 355);
  ctx.lineTo(860, 412);
  ctx.lineTo(1160, 368);
  ctx.lineTo(1480, 405);
  ctx.lineTo(1760, 378);
  ctx.lineTo(2048, 430);
  ctx.lineTo(2048, 620);
  ctx.lineTo(0, 620);
  ctx.closePath();
  ctx.fill();

  // 산 위 낮은 안개 띠
  const mist = ctx.createLinearGradient(0, 360, 0, 510);
  mist.addColorStop(0, "rgba(205,222,236,0)");
  mist.addColorStop(0.5, "rgba(205,222,236,0.42)");
  mist.addColorStop(1, "rgba(130,152,174,0.12)");
  ctx.fillStyle = mist;
  ctx.fillRect(0, 360, W, 160);

  // 원경 도심 빌딩 실루엣
  const drawBuilding = (x, y, w, h, bodyCol, winCol, litProb = 0.25, rows = 14, cols = 8) => {
    ctx.fillStyle = bodyCol;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "rgba(20,30,45,0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    const cw = (w - 16) / cols;
    const ch = (h - 24) / rows;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const hash = Math.sin(x * 0.13 + r * 12.7 + col * 7.3) * 43758.5453;
        const frac = hash - Math.floor(hash);
        const lit = frac < litProb;
        ctx.fillStyle = lit ? (frac < litProb * 0.6 ? "#f8dfaa" : "#c7ecff") : winCol;
        ctx.fillRect(x + 8 + col * cw + 2, y + 14 + r * ch + 2, Math.max(2, cw - 4), Math.max(2, ch - 4));
      }
    }
  };

  // 배경 빌딩군
  drawBuilding(60, 440, 170, 320, "#6c7684", "#465463", 0.22, 14, 7);
  drawBuilding(250, 420, 210, 360, "#8f837c", "#524c4a", 0.24, 15, 9); // 좌측 베이지 석재 대형 빌딩
  drawBuilding(490, 465, 160, 300, "#5c6c7c", "#3b4958", 0.20, 12, 6);
  drawBuilding(930, 330, 130, 320, "#545b68", "#343b46", 0.22, 16, 6); // 중앙 뒤 높은 회갈색 타워
  drawBuilding(1100, 420, 190, 310, "#758290", "#495664", 0.25, 13, 8);
  drawBuilding(1310, 410, 155, 340, "#68707d", "#3d4652", 0.24, 14, 7);
  drawBuilding(1480, 395, 170, 380, "#8b7c74", "#4e4541", 0.26, 15, 7);

  // 중경 핵심 1: 중앙 사선 X-브레이스 유리 커튼월 빌딩
  const gx = 735, gy = 455, gw = 220, gh = 430;
  const gGrad = ctx.createLinearGradient(gx, gy, gx + gw, gy + gh);
  gGrad.addColorStop(0, "#6e92a8");
  gGrad.addColorStop(0.5, "#426378");
  gGrad.addColorStop(1, "#2a4152");
  ctx.fillStyle = gGrad;
  ctx.fillRect(gx, gy, gw, gh);
  drawBuilding(gx, gy, gw, gh, "rgba(45,72,92,0.4)", "rgba(180,220,240,0.22)", 0.32, 18, 8);
  ctx.strokeStyle = "rgba(198,224,240,0.58)";
  ctx.lineWidth = 4;
  for (let d = 0; d < 4; d++) {
    const sy = gy + d * 105;
    ctx.beginPath(); ctx.moveTo(gx, sy); ctx.lineTo(gx + gw, sy + 105); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gx + gw, sy); ctx.lineTo(gx, sy + 105); ctx.stroke();
  }
  // 사선 유리 위 청록 포인트 조명
  ctx.fillStyle = "rgba(56,220,255,0.55)";
  ctx.fillRect(gx + 92, gy + 120, 18, 42);

  // 중경 핵심 2: 정면 우측 붉은 갈색 DOUZONE 빌딩!!
  const dx = 1040, dy = 525, dw = 340, dh = 460;
  const dGrad = ctx.createLinearGradient(dx, dy, dx + dw, dy + dh);
  dGrad.addColorStop(0, "#7b5246");
  dGrad.addColorStop(0.5, "#613e35");
  dGrad.addColorStop(1, "#3f2722");
  ctx.fillStyle = dGrad;
  ctx.fillRect(dx, dy, dw, dh);
  // 옥상 구조물
  ctx.fillStyle = "#70858a";
  ctx.fillRect(dx + 16, dy - 26, dw - 32, 26);
  // DOUZONE 간판 (선명한 흰색/청백색)
  ctx.fillStyle = "#edf6ff";
  ctx.font = "900 34px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("DOUZONE", dx + 22, dy + 34);
  // 가로띠 창문 & 따뜻한 사무실 불빛
  for (let r = 0; r < 14; r++) {
    const wy = dy + 54 + r * 28;
    ctx.fillStyle = "#2b1c1a";
    ctx.fillRect(dx + 14, wy, dw - 28, 15);
    for (let col = 0; col < 11; col++) {
      const h = Math.sin(r * 9.1 + col * 5.3) * 10000;
      const f = h - Math.floor(h);
      if (f < 0.42) {
        ctx.fillStyle = f < 0.25 ? "rgba(255,210,145,0.78)" : "rgba(205,232,255,0.65)";
        ctx.fillRect(dx + 18 + col * 28, wy + 2, 22, 11);
      }
    }
  }

  // 우측 전경: 짙은 유리 고층 빌딩 (농협은행)
  const nx = 1600, ny = 370, nw = 330, nh = 640;
  drawBuilding(nx, ny, nw, nh, "#263442", "#3a5064", 0.22, 22, 10);
  ctx.fillStyle = "#cfe3f5";
  ctx.font = "700 22px sans-serif";
  ctx.fillText("농협은행", nx + 24, ny + 34);

  // 좌측 하단 전경: 청록색 대형 LED 옥상 전광판 빌딩
  const lx = 260, ly = 740, lw = 280, lh = 260;
  ctx.fillStyle = "#3f4c59";
  ctx.fillRect(lx, ly, lw, lh);
  const led = ctx.createLinearGradient(lx + 14, ly + 10, lx + 230, ly + 96);
  led.addColorStop(0, "#1dd6e8");
  led.addColorStop(0.5, "#38f0ff");
  led.addColorStop(1, "#0ea5e9");
  ctx.fillStyle = led;
  ctx.fillRect(lx + 18, ly + 12, 220, 84);
  ctx.fillStyle = "rgba(56,240,255,0.22)";
  ctx.fillRect(lx - 10, ly - 10, 276, 128);

  // 도로 가로등 & 자동차 헤드라이트 점광
  for (let i = 0; i < 95; i++) {
    const sx = (i * 211) % W;
    const sy = 885 + (i % 7) * 18;
    ctx.fillStyle = i % 3 === 0 ? "rgba(255,214,135,0.85)" : i % 3 === 1 ? "rgba(255,110,95,0.75)" : "rgba(210,240,255,0.8)";
    ctx.beginPath();
    ctx.arc(sx, sy, 3.5 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// 10. 이중 커튼 텍스처 (베이지 암막 주름 / 흰색 쉬어)
function buildCurtainTextures() {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = "#c9b399";
  ctx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 32) {
    const g = ctx.createLinearGradient(x, 0, x + 32, 0);
    g.addColorStop(0, "rgba(75,58,42,0.34)");
    g.addColorStop(0.35, "rgba(248,236,218,0.28)");
    g.addColorStop(0.7, "rgba(182,158,130,0.08)");
    g.addColorStop(1, "rgba(75,58,42,0.34)");
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 32, 512);
  }
  const curtainBeigeMap = finalizeTex(c, 2, 1, true);

  const { c: sc, ctx: sctx } = makeCanvas(256, 256);
  sctx.fillStyle = "#f2f5f9";
  sctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    sctx.fillStyle = x % 32 === 0 ? "rgba(185,198,214,0.22)" : "rgba(255,255,255,0.25)";
    sctx.fillRect(x, 0, 6, 256);
  }
  const curtainSheerMap = finalizeTex(sc, 3, 1, true);
  return { curtainBeigeMap, curtainSheerMap };
}

// 11. 모니터 & TV 화면 텍스처 (우분투 ROS2 / IDE / TV 대기 / 홈캠 CCTV)
function buildScreenTextures() {
  // Ubuntu ROS2 Monitor ①
  const { c: u, ctx: uctx } = makeCanvas(512, 320);
  const ug = uctx.createLinearGradient(0, 0, 512, 320);
  ug.addColorStop(0, "#2c0d29");
  ug.addColorStop(0.6, "#6b1b42");
  ug.addColorStop(1, "#c2410c");
  uctx.fillStyle = ug;
  uctx.fillRect(0, 0, 512, 320);
  // 좌측 독
  uctx.fillStyle = "rgba(15,12,20,0.75)";
  uctx.fillRect(0, 0, 26, 320);
  // 터미널 창
  uctx.fillStyle = "rgba(18,16,24,0.92)";
  uctx.fillRect(38, 22, 260, 240);
  uctx.fillStyle = "#334155";
  uctx.fillRect(38, 22, 260, 18);
  uctx.fillStyle = "#4ade80";
  uctx.font = "11px monospace";
  const lines = [
    "doheon@suite3416:~$ ros2 launch rby1",
    "[INFO] U-PC link: 192.168.30.1 OK",
    "[INFO] ZED-M stereo: 60fps READY",
    "[INFO] R-ARM BYPASS: ARMED",
    "[WARN] Torque limit monitor active",
    "topics: /rby1/joint_states (500Hz)",
    "        /zedm/rgb/image_rect",
    "        /suite3416/homecam_01"
  ];
  lines.forEach((l, i) => uctx.fillText(l, 46, 58 + i * 22));
  // 우측 RViz 창
  uctx.fillStyle = "rgba(14,20,30,0.9)";
  uctx.fillRect(310, 44, 184, 210);
  uctx.strokeStyle = "#38bdf8";
  uctx.strokeRect(326, 68, 152, 160);
  uctx.fillStyle = "#38bdf8";
  uctx.fillText("RViz2 · RB-Y1", 336, 92);

  // Monitor ② (Code / Telemetry)
  const { c: m2, ctx: m2ctx } = makeCanvas(512, 320);
  m2ctx.fillStyle = "#111622";
  m2ctx.fillRect(0, 0, 512, 320);
  m2ctx.fillStyle = "#1b2436";
  m2ctx.fillRect(0, 0, 110, 320);
  m2ctx.fillRect(0, 0, 512, 24);
  for (let i = 0; i < 16; i++) {
    m2ctx.fillStyle = i % 3 === 0 ? "#60a5fa" : i % 3 === 1 ? "#cbd5e1" : "#fbbf24";
    m2ctx.fillRect(126 + (i % 3) * 14, 38 + i * 16, 120 + (i * 37) % 190, 6);
  }

  // TV Standby (subtle dark glossy screen)
  const { c: tv0, ctx: tv0ctx } = makeCanvas(512, 288);
  const tg = tv0ctx.createLinearGradient(0, 0, 512, 288);
  tg.addColorStop(0, "#101318");
  tg.addColorStop(0.5, "#191e26");
  tg.addColorStop(1, "#0b0d11");
  tv0ctx.fillStyle = tg;
  tv0ctx.fillRect(0, 0, 512, 288);
  tv0ctx.fillStyle = "rgba(255,255,255,0.035)";
  tv0ctx.beginPath();
  tv0ctx.moveTo(40, 0); tv0ctx.lineTo(180, 0); tv0ctx.lineTo(70, 288); tv0ctx.lineTo(0, 288);
  tv0ctx.fill();

  // TV Live SW Homecam CCTV View
  const { c: tv1, ctx: tv1ctx } = makeCanvas(512, 288);
  tv1ctx.fillStyle = "#0e1518";
  tv1ctx.fillRect(0, 0, 512, 288);
  // 원근 실내 와이어/실루엣 피드
  tv1ctx.strokeStyle = "rgba(110,231,183,0.32)";
  tv1ctx.lineWidth = 2;
  tv1ctx.strokeRect(20, 20, 472, 248);
  tv1ctx.fillStyle = "rgba(38,56,62,0.55)";
  tv1ctx.fillRect(50, 150, 140, 90); // desk
  tv1ctx.fillRect(220, 120, 88, 120); // RB-Y1 silhouette
  tv1ctx.fillStyle = "#5eead4";
  tv1ctx.font = "bold 16px monospace";
  tv1ctx.fillText("● REC  CAM-01 [SW LAMP HOMECAM]", 34, 48);
  tv1ctx.font = "14px monospace";
  tv1ctx.fillText("2026-12-10  16:56:14  SUITE 3416 MAIN", 34, 74);
  tv1ctx.fillStyle = "#fbbf24";
  tv1ctx.fillText("TARGET LOCK: RB-Y1 [STANDBY] · DOOR 1/2 HALF-CLOSED", 34, 250);
  // 스캔라인
  for (let y = 0; y < 288; y += 4) {
    tv1ctx.fillStyle = "rgba(0,0,0,0.22)";
    tv1ctx.fillRect(0, y, 512, 2);
  }

  return {
    monitorUbuntuMap: finalizeTex(u, 1, 1, true),
    monitorCodeMap: finalizeTex(m2, 1, 1, true),
    tvStandbyMap: finalizeTex(tv0, 1, 1, true),
    tvCctvMap: finalizeTex(tv1, 1, 1, true)
  };
}

// 12. RB-Y1 상단 인터페이스 패널 텍스처
function buildRby1PanelTexture() {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = "#191c22";
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 492, 492);

  // LUDEC 허브
  ctx.fillStyle = "#0e1014";
  ctx.fillRect(24, 96, 112, 260);
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "italic bold 22px sans-serif";
  ctx.fillText("LUDEC", 40, 132);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i < 2 ? "#2563eb" : "#475569";
    ctx.fillRect(46, 154 + i * 48, 66, 20);
  }

  // EXT POWER & R-ARM BYPASS 녹색 터미널
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "bold 14px monospace";
  ctx.fillText("EXT POWER   R-ARM BYPASS", 210, 145);
  ctx.fillStyle = "#15803d";
  ctx.fillRect(208, 158, 268, 34);
  for (let p = 0; p < 14; p++) {
    ctx.fillStyle = "#052e16";
    ctx.fillRect(214 + p * 18.5, 166, 12, 18);
  }

  // 하단 4개 메탈 푸시 버튼
  const btns = [
    [290, 345, "R-PC"],
    [410, 345, "U-PC"],
    [290, 435, "HOTSPOT"],
    [410, 435, "ALARM"]
  ];
  btns.forEach(([bx, by, lbl]) => {
    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath(); ctx.arc(bx, by, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#475569";
    ctx.beginPath(); ctx.arc(bx, by, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 13px monospace";
    ctx.fillText(lbl, bx - 42, by + 38);
  });
  return finalizeTex(c, 1, 1, true);
}

// 13. 대형 운송 크레이트 / 소파 패브릭 / 접지 그림자
function buildMiscTextures() {
  // 크레이트
  const { c: cr, ctx: crctx } = makeCanvas(512, 512);
  crctx.fillStyle = "#a9825c";
  crctx.fillRect(0, 0, 512, 512);
  crctx.strokeStyle = "#7a593a";
  crctx.lineWidth = 18;
  crctx.strokeRect(18, 18, 476, 476);
  crctx.fillStyle = "#e2e8f0";
  crctx.fillRect(360, 72, 86, 36); // 배송 라벨 스티커
  crctx.fillStyle = "#1e293b";
  crctx.fillRect(370, 82, 66, 6);
  crctx.fillRect(370, 94, 48, 5);
  const crateWoodMap = finalizeTex(cr, 1, 1, true);

  // 소프트 접지 AO 그림자
  const { c: sh, ctx: shctx } = makeCanvas(256, 256);
  const sg = shctx.createRadialGradient(128, 128, 16, 128, 128, 124);
  sg.addColorStop(0, "rgba(8,6,5,0.52)");
  sg.addColorStop(0.55, "rgba(8,6,5,0.24)");
  sg.addColorStop(1, "rgba(8,6,5,0)");
  shctx.fillStyle = sg;
  shctx.fillRect(0, 0, 256, 256);
  const contactShadowMap = new THREE.CanvasTexture(sh);

  return { crateWoodMap, contactShadowMap };
}

export function createTextures() {
  const { carpetMap, carpetBump } = buildCarpetTextures();
  const wallMap = buildWallTexture();
  const { silverArtMap, silverArtBump } = buildSilverArtTextures();
  const walnutMap = buildWalnutTexture();
  const blackMarbleMap = buildBlackMarbleTexture();
  const foyerMarbleMap = buildFoyerMarbleTexture();
  const bannerMap = buildBannerTexture();
  const pillarArtMap = buildPillarArtTexture();
  const seoulSkylineMap = buildSeoulSkylineTexture();
  const { curtainBeigeMap, curtainSheerMap } = buildCurtainTextures();
  const { monitorUbuntuMap, monitorCodeMap, tvStandbyMap, tvCctvMap } = buildScreenTextures();
  const rby1PanelMap = buildRby1PanelTexture();
  const { crateWoodMap, contactShadowMap } = buildMiscTextures();

  return {
    carpetMap,
    carpetBump,
    wallMap,
    silverArtMap,
    silverArtBump,
    walnutMap,
    blackMarbleMap,
    foyerMarbleMap,
    bannerMap,
    pillarArtMap,
    seoulSkylineMap,
    curtainBeigeMap,
    curtainSheerMap,
    monitorUbuntuMap,
    monitorCodeMap,
    tvStandbyMap,
    tvCctvMap,
    rby1PanelMap,
    crateWoodMap,
    contactShadowMap
  };
}
