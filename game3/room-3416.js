import { makeCanvasTex } from "./data-audio.js";

export function createWorkshopScene(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0d14);
  scene.fog = new THREE.FogExp2(0x0a0d14, 0.012);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // --- 1. 3416호 프로시저럴 텍스처 (원본 그대로 이식) ---
  const carpetColorTex = makeCanvasTex(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = "#b9a68e"; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 16000; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,248,236,0.09)" : "rgba(65,50,36,0.08)";
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    for (let i = 0; i < 36; i++) {
      const rx = Math.random() * w, ry = Math.random() * h;
      const g = ctx.createRadialGradient(rx, ry, 10, rx, ry, 160);
      g.addColorStop(0, "rgba(130,108,84,0.12)"); g.addColorStop(1, "rgba(130,108,84,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    ctx.strokeStyle = "rgba(68,52,38,0.62)"; ctx.lineCap = "round";
    const curves = [
      [0, 180, 320, 120, 680, 380, 1024, 180], [0, 620, 260, 480, 740, 790, 1024, 620],
      [220, 0, 140, 340, 460, 690, 220, 1024], [740, 0, 880, 290, 560, 680, 740, 1024],
      [0, 900, 420, 720, 620, 220, 1024, 900]
    ];
    curves.forEach((p, idx) => {
      ctx.lineWidth = idx % 2 === 0 ? 5.5 : 3.5;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]); ctx.stroke();
      ctx.fillStyle = "rgba(74,57,42,0.48)";
      for (let t = 0.15; t <= 0.85; t += 0.22) {
        const lx = (1 - t) ** 3 * p[0] + 3 * (1 - t) ** 2 * t * p[2] + 3 * (1 - t) * t ** 2 * p[4] + t ** 3 * p[6];
        const ly = (1 - t) ** 3 * p[1] + 3 * (1 - t) ** 2 * t * p[3] + 3 * (1 - t) * t ** 2 * p[5] + t ** 3 * p[7];
        ctx.save(); ctx.translate(lx, ly); ctx.rotate(idx + t * 5);
        ctx.beginPath(); ctx.ellipse(14, 0, 16, 6, 0.35, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
    });
  }, 4.5, 4.0, true, aniso);

  const carpetBumpTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#808080"; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 14000; i++) {
      const g = 100 + Math.floor(Math.random() * 55);
      ctx.fillStyle = `rgb(${g},${g},${g})`; ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, 8, 8, false, aniso);

  const wallColorTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#dfd7c8"; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(120,108,92,0.08)"; ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 4) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    for (let x = 0; x < w; x += 6) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  }, 4, 2, true, aniso);

  const walnutTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#3a2518"; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      ctx.strokeStyle = i % 3 === 0 ? "rgba(22,12,6,0.35)" : "rgba(92,62,38,0.22)";
      ctx.lineWidth = 1 + Math.random() * 3;
      const x = Math.random() * w;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.bezierCurveTo(x + 12, h * 0.33, x - 12, h * 0.66, x + 4, h); ctx.stroke();
    }
  }, 2, 2, true, aniso);

  const gridWallTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#d9d4cb"; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 50; i++) {
      ctx.strokeStyle = "rgba(145,138,126,0.16)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(Math.random() * w, Math.random() * h);
      ctx.quadraticCurveTo(Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h); ctx.stroke();
    }
    ctx.strokeStyle = "#2f1e14"; ctx.lineWidth = 18; ctx.strokeRect(0, 0, w, h); ctx.lineWidth = 14;
    [w / 3, (w * 2) / 3].forEach((x) => { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); });
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
  }, 1, 1, true, aniso);

  const bannerTex = makeCanvasTex(1024, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#eff7f6"); grad.addColorStop(0.55, "#b7e4e2"); grad.addColorStop(1, "#6ec5cb");
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 10; ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.fillStyle = "#8a6d56"; ctx.beginPath(); ctx.arc(245, 195, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "italic 900 44px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("l", 245, 198);
    ctx.fillStyle = "#6e5544"; ctx.font = "800 44px sans-serif"; ctx.fillText("LOTTE", 245, 286);
    ctx.font = "600 18px sans-serif"; ctx.fillText("HOTELS & RESORTS", 245, 324);
    ctx.fillStyle = "#475569"; ctx.font = "400 40px sans-serif"; ctx.fillText("×", 455, 255);
    ctx.fillStyle = "#0f172a"; ctx.font = "900 78px 'Courier New', monospace"; ctx.fillText("RLWRLD", 725, 260);
  }, 1, 1, true, aniso);

  const paintingTex = makeCanvasTex(512, 384, (ctx, w, h) => {
    ctx.fillStyle = "#f4f1ea"; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#d95d24"; ctx.fillRect(105, 84, 118, 216);
    ctx.fillStyle = "#262a33"; ctx.fillRect(245, 84, 152, 216);
    ctx.fillStyle = "#e8e3d6"; ctx.fillRect(285, 128, 72, 128);
  }, 1, 1, true, aniso);

  const monitorTex = makeCanvasTex(512, 320, (ctx, w, h) => {
    ctx.fillStyle = "#0b1120"; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#1e293b"; ctx.fillRect(0, 0, w, 28);
    ctx.fillStyle = "#38bdf8"; ctx.font = "700 13px monospace";
    ctx.fillText("RLWRLD-TELEOP v2.4  |  ROS2 HUMANOID NODE : ACTIVE", 12, 18);
    ctx.fillStyle = "#111827"; ctx.fillRect(14, 42, 220, 150);
    ctx.strokeStyle = "#334155"; ctx.strokeRect(14, 42, 220, 150);
    ctx.fillStyle = "#2dd4bf"; ctx.font = "11px monospace"; ctx.fillText("[STEREO_CAM_0] 60.0 FPS", 24, 62);
    const lines = ["[INFO] AGV_BASE: READY", "[INFO] ARM_L_TORQUE: 12.4 Nm", "[INFO] ARM_R_TORQUE: 11.9 Nm", "[INFO] WUJI_BUS: ONLINE", "[WARN] REAL_STEEL: ONLINE", "[OK]   SAFETY_ZONE: YELLOW_L"];
    lines.forEach((l, i) => { ctx.fillStyle = l.includes("WARN") ? "#fbbf24" : "#7dd3fc"; ctx.fillText(l, 250, 62 + i * 24); });
  }, 1, 1, true, aniso);

  const pillowTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#f1efe9"; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#8a8275"; ctx.lineWidth = 5;
    for (let y = 24; y < h; y += 44) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 16) { const wy = y + Math.sin(x * 0.045) * 12; x === 0 ? ctx.moveTo(x, wy) : ctx.lineTo(x, wy); }
      ctx.stroke();
    }
  }, 1, 1, true, aniso);

  const curtainTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    for (let i = 0; i <= 16; i++) g.addColorStop(i / 16, i % 2 === 0 ? "#cfc1ac" : "#9c8d77");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }, 2, 1, true, aniso);

  // --- 2. PBR 재질 ---
  const matCarpet = new THREE.MeshStandardMaterial({ map: carpetColorTex, bumpMap: carpetBumpTex, bumpScale: 0.015, roughness: 0.92, metalness: 0.02 });
  const matWall = new THREE.MeshStandardMaterial({ map: wallColorTex, roughness: 0.85, metalness: 0.02 });
  const matWalnut = new THREE.MeshStandardMaterial({ map: walnutTex, roughness: 0.55, metalness: 0.05 });
  const matChrome = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.92 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.42, metalness: 0.65 });
  const matWhite = new THREE.MeshStandardMaterial({ color: 0xe8ecf1, roughness: 0.36, metalness: 0.12 });
  const matBrown = new THREE.MeshStandardMaterial({ color: 0x615344, roughness: 0.92 });
  const matCream = new THREE.MeshStandardMaterial({ color: 0xddd4c0, roughness: 0.88 });
  const matGlass = new THREE.MeshStandardMaterial({ color: 0x11161f, roughness: 0.12, metalness: 0.4 });
  const matMon = new THREE.MeshStandardMaterial({ map: monitorTex, emissive: 0x38bdf8, emissiveMap: monitorTex, emissiveIntensity: 0.75, roughness: 0.2 });

  // --- 3. 3416호 룸 구조 & 가구 ---
  const H = 3.1, WT = 0.16;
  const addBox = (w, h, d, mat, x, y, z, shadow = false) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); if (shadow) m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
  };
  const wsFloor = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 7.0), matCarpet);
  wsFloor.rotation.x = -Math.PI / 2; wsFloor.receiveShadow = true; scene.add(wsFloor);
  const wsCeil = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 7.0), new THREE.MeshStandardMaterial({ color: 0xe6e1d6, roughness: 0.9 }));
  wsCeil.rotation.x = Math.PI / 2; wsCeil.position.y = H; scene.add(wsCeil);

  [[-4.2, -3.5, -4.2, 3.5], [-4.2, 3.5, 4.2, 3.5], [4.2, -3.5, 4.2, 3.5], [-4.2, -3.5, 4.2, -3.5]].forEach(([x1, z1, x2, z2]) => {
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz), hz = Math.abs(dx) >= Math.abs(dz);
    addBox(hz ? len : WT, H, hz ? WT : len, matWall, (x1 + x2) / 2, H / 2, (z1 + z2) / 2);
    addBox(hz ? len : WT + 0.03, 0.11, hz ? WT + 0.03 : len, matWalnut, (x1 + x2) / 2, 0.055, (z1 + z2) / 2);
  });

  addBox(0.06, 2.85, 3.1, new THREE.MeshStandardMaterial({ map: gridWallTex, roughness: 0.45 }), -4.09, 1.5, 1.85);
  [-2.7, 2.7].forEach((dx) => addBox(1.22, 2.3, 0.08, matWalnut, dx, 1.15, -3.41));

  // 바닥 마스킹 테이프 구역 (빨강 / 노랑 / 파랑)
  const addTape = (x, z, w, d, col) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.88 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.005, z); scene.add(m);
  };
  addTape(-1.85, -1.1, 1.35, 0.045, 0xef4444); addTape(-1.85, 0.05, 1.35, 0.045, 0xef4444);
  addTape(-2.52, -0.52, 0.045, 1.18, 0xef4444); addTape(-1.18, -0.52, 0.045, 1.18, 0xef4444);
  addTape(0.25, 0.92, 1.35, 0.05, 0xfacc15); addTape(-0.42, 0.25, 0.05, 1.38, 0xfacc15);
  addTape(-1.05, 1.55, 0.95, 0.045, 0x38bdf8);

  // LOTTE × RLWRLD 배너 2종 & 추상화 액자
  const bMat = new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.45 });
  const nBan = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.95), bMat); nBan.position.set(0, 2.15, -3.41); scene.add(nBan);
  const wBan = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.15), bMat); wBan.rotation.y = Math.PI / 2; wBan.position.set(-4.04, 1.72, 1.85); scene.add(wBan);
  const pg = new THREE.Group(); pg.add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.68, 0.88), matWalnut));
  const pArt = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.56), new THREE.MeshStandardMaterial({ map: paintingTex, roughness: 0.6 }));
  pArt.rotation.y = Math.PI / 2; pArt.position.x = 0.028; pg.add(pArt); pg.position.set(-4.1, 1.82, -0.45); scene.add(pg);

  // 주름 커튼 + 서울 야경 틈
  const matC = new THREE.MeshStandardMaterial({ map: curtainTex, roughness: 0.82 });
  [[-3.4, -1.05], [-0.92, -0.65]].forEach(([zs, ze]) => {
    const n = Math.max(8, Math.floor((ze - zs) * 7));
    for (let i = 0; i < n; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, H - 0.12, 8), matC);
      col.position.set(-4.06 + (i % 2 === 0 ? 0.02 : -0.02), (H - 0.12) / 2, zs + (i + 0.5) * ((ze - zs) / n)); scene.add(col);
    }
  });
  const slit = new THREE.Mesh(new THREE.PlaneGeometry(0.11, H - 0.3), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  slit.rotation.y = Math.PI / 2; slit.position.set(-4.11, H / 2, -0.985); scene.add(slit);

  // 크리스탈 샹들리에
  const chand = new THREE.Group(); chand.position.set(0, H, -0.2);
  const cStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.45, 8), matChrome); cStem.position.y = -0.22;
  const cR1 = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.02, 8, 24), matChrome); cR1.rotation.x = Math.PI / 2; cR1.position.y = -0.45;
  const cR2 = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.018, 8, 18), matChrome); cR2.rotation.x = Math.PI / 2; cR2.position.y = -0.62;
  chand.add(cStem, cR1, cR2);
  const crMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe4b5, emissiveIntensity: 0.55, roughness: 0.1 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, d = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), crMat);
    d.position.set(Math.cos(a) * 0.46, -0.53, Math.sin(a) * 0.46); chand.add(d);
  }
  scene.add(chand);

  // 워크스테이션 책상 + 듀얼 ROS 모니터 + VR + 파란 LED PC + 사이드 데스크/스툴
  addBox(2.4, 0.75, 0.78, matWalnut, 0, 0.375, -3.02, true);
  [-0.52, 0.46].forEach((mx) => {
    const m = addBox(0.68, 0.42, 0.04, matDark, mx, 1.04, -3.18);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.38), matMon); s.position.z = 0.022; m.add(s);
  });
  addBox(0.21, 0.11, 0.13, matWhite, -0.02, 0.82, -2.8);
  addBox(0.28, 0.46, 0.44, matWhite, -1.35, 0.23, -1.25, true);
  const pcVent = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.36), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  pcVent.position.set(-1.35, 0.23, -1.028); scene.add(pcVent);
  const pcLight = new THREE.PointLight(0x38bdf8, 1.0, 3.6); pcLight.position.set(-1.12, 0.34, -1.05); scene.add(pcLight);
  addBox(0.75, 0.75, 1.45, matWalnut, -3.68, 0.375, -1.95);
  addBox(0.32, 0.02, 0.24, matDark, -3.65, 0.76, -1.85);
  const lapS = addBox(0.32, 0.21, 0.015, matMon, -3.78, 0.86, -1.85); lapS.rotation.y = Math.PI / 2;
  const stool = new THREE.Group(); stool.position.set(-2.65, 0, -1.45);
  [[0.22, 0.24, 0.04, 0.02, matChrome], [0.03, 0.03, 0.65, 0.34, matChrome], [0.22, 0.18, 0.08, 0.68, matWhite]].forEach(([r1, r2, h, y, mat]) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 14), mat); c.position.y = y; stool.add(c);
  });
  scene.add(stool);

  // 소파, 암체어, 유리 테이블, 물결 쿠션, 생수병, 소화기, 3단 카트
  addBox(0.88, 0.42, 2.2, matBrown, -3.45, 0.21, 1.45); addBox(0.22, 0.78, 2.2, matBrown, -3.79, 0.42, 1.45);
  [[-2.6, 2.95, Math.PI], [3.45, 2.95, -Math.PI * 0.75]].forEach(([x, z, ry]) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.42, 0.76), matCream); b.position.y = 0.21;
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.78, 0.18), matCream); bk.position.set(0, 0.42, -0.3);
    g.add(b, bk); scene.add(g);
  });
  addBox(1.35, 0.42, 0.75, matGlass, -0.65, 0.21, 2.55);
  const pil = addBox(0.52, 0.14, 0.42, new THREE.MeshStandardMaterial({ map: pillowTex, roughness: 0.9 }), -0.82, 0.49, 2.55); pil.rotation.y = 0.18;
  addBox(0.56, 0.78, 2.5, matWalnut, 3.84, 0.39, -1.65);
  addBox(0.32, 0.03, 0.58, matChrome, 3.85, 0.015, 0.95);
  [-0.14, 0.14].forEach((oz) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.52, 12), matChrome); c.position.set(3.85, 0.28, 0.95 + oz); scene.add(c);
  });
  const cart = new THREE.Group(); cart.position.set(2.05, 0, 1.95);
  [0.24, 0.56, 0.88].forEach((sy) => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.035, 0.54), matChrome); s.position.y = sy; cart.add(s); });
  [[-0.44, -0.25], [0.44, -0.25], [-0.44, 0.25], [0.44, 0.25]].forEach(([px, pz]) => {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.95, 8), matChrome); l.position.set(px, 0.48, pz); cart.add(l);
  });
  const yBin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.34), new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45 })); yBin.position.y = 0.34;
  cart.add(yBin); scene.add(cart);

  // --- 4. 작업실 조명 ---
  const wsHemi = new THREE.HemisphereLight(0xf1f5f9, 0x3b2f24, 0.85); scene.add(wsHemi);
  const wsMain = new THREE.PointLight(0xffe8cc, 1.55, 16, 1.4);
  wsMain.position.set(0.1, 2.55, 0.1); wsMain.castShadow = true; wsMain.shadow.mapSize.set(1024, 1024); scene.add(wsMain);
  const wsFill = new THREE.DirectionalLight(0xdbeafe, 0.45); wsFill.position.set(-2.5, 2.6, 2.8); scene.add(wsFill);

  function applyWorkshopLighting(bright) {
    const btn = document.getElementById("btn-ws-light");
    if (bright) {
      wsHemi.intensity = 0.85; wsMain.intensity = 1.55; wsFill.intensity = 0.45; scene.fog.density = 0.01;
      if (btn) { btn.textContent = "💡 조명 ON"; btn.classList.add("active"); }
    } else {
      wsHemi.intensity = 0.25; wsMain.intensity = 0.42; wsFill.intensity = 0.12; scene.fog.density = 0.032;
      if (btn) { btn.textContent = "🌙 야근암전"; btn.classList.remove("active"); }
    }
  }

  return { workshopScene: scene, applyWorkshopLighting };
}
