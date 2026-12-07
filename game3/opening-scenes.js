import { makeCanvasTex } from "./data-audio.js";

export const LOTTO_NUMS = [
  { n: 7, bg: "#facc15", fg: "#0f172a" },
  { n: 14, bg: "#38bdf8", fg: "#0f172a" },
  { n: 21, bg: "#f87171", fg: "#ffffff" },
  { n: 28, bg: "#a78bfa", fg: "#ffffff" },
  { n: 35, bg: "#4ade80", fg: "#0f172a" },
  { n: 42, bg: "#fb923c", fg: "#0f172a" }
];

function mkBox(w, h, d, col, x = 0, y = 0, z = 0, extra = {}) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: col, flatShading: true, roughness: 0.7, ...extra })
  );
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function buildBlockyHuman(opts = {}) {
  const shirtCol = opts.shirtCol ?? 0xf8fafc;
  const pantsCol = opts.pantsCol ?? 0x1e293b;
  const hairCol = opts.hairCol ?? 0x1f2937;
  const root = new THREE.Group();

  const leftLegPivot = new THREE.Group(); leftLegPivot.position.set(-0.14, 0.28, 0);
  leftLegPivot.add(mkBox(0.19, 0.28, 0.2, pantsCol, 0, -0.14, 0));
  const rightLegPivot = new THREE.Group(); rightLegPivot.position.set(0.14, 0.28, 0);
  rightLegPivot.add(mkBox(0.19, 0.28, 0.2, pantsCol, 0, -0.14, 0));
  root.add(leftLegPivot, rightLegPivot);

  const body = new THREE.Group(); root.add(body);
  body.add(mkBox(0.56, 0.48, 0.40, shirtCol, 0, 0.52, 0));
  if (opts.loosenedTie) {
    const tie = mkBox(0.08, 0.30, 0.05, 0x0f172a, 0.03, 0.50, 0.21);
    tie.rotation.z = -0.14; body.add(tie);
  }
  if (opts.vestCol) body.add(mkBox(0.58, 0.38, 0.42, opts.vestCol, 0, 0.49, 0));
  if (opts.tieCol) body.add(mkBox(0.07, 0.28, 0.05, opts.tieCol, 0, 0.52, 0.22));

  const leftArmPivot = new THREE.Group(); leftArmPivot.position.set(-0.36, 0.68, 0);
  leftArmPivot.add(mkBox(0.16, 0.34, 0.18, shirtCol, 0, -0.14, 0));
  const rightArmPivot = new THREE.Group(); rightArmPivot.position.set(0.36, 0.68, 0);
  rightArmPivot.add(mkBox(0.16, 0.34, 0.18, shirtCol, 0, -0.14, 0));
  const rightHand = new THREE.Group(); rightHand.position.set(0, -0.32, 0.06);
  rightArmPivot.add(rightHand);
  body.add(leftArmPivot, rightArmPivot);

  const head = new THREE.Group(); head.position.set(0, 0.76, 0); body.add(head);
  head.add(mkBox(0.62, 0.54, 0.56, 0xfed7aa, 0, 0.27, 0));
  head.add(mkBox(0.66, 0.18, 0.60, hairCol, 0, 0.51, -0.02));

  const eyeL = mkBox(0.08, 0.08, 0.05, 0x0f172a, -0.15, 0.30, 0.285);
  const eyeR = mkBox(0.08, 0.08, 0.05, 0x0f172a, 0.15, 0.30, 0.285);
  const browL = mkBox(0.13, 0.036, 0.05, hairCol, -0.15, 0.39, 0.29);
  const browR = mkBox(0.13, 0.036, 0.05, hairCol, 0.15, 0.39, 0.29);
  head.add(eyeL, eyeR, browL, browR);

  const wideL = new THREE.Group(); wideL.position.set(-0.15, 0.30, 0.292);
  wideL.add(mkBox(0.17, 0.17, 0.03, 0xffffff, 0, 0, 0, { emissive: 0xffffff, emissiveIntensity: 0.4 }));
  wideL.add(mkBox(0.07, 0.07, 0.04, 0x0f172a, 0, 0, 0.01));
  wideL.visible = false;
  const wideR = wideL.clone(); wideR.position.x = 0.15; wideR.visible = false;
  head.add(wideL, wideR);

  const glowMat = new THREE.MeshBasicMaterial({ color: 0x2dd4bf });
  const glowL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.06), glowMat);
  glowL.position.set(-0.15, 0.30, 0.298); glowL.visible = false;
  const glowR = glowL.clone(); glowR.position.x = 0.15;
  head.add(glowL, glowR);

  if (opts.capCol) {
    head.add(mkBox(0.66, 0.14, 0.62, opts.capCol, 0, 0.58, 0));
    head.add(mkBox(0.56, 0.06, 0.26, opts.capCol, 0, 0.52, 0.38));
  }

  const propTicket = new THREE.Group();
  propTicket.add(mkBox(0.20, 0.025, 0.28, 0xfef9c3, 0, 0, 0.08, { emissive: 0xfacc15, emissiveIntensity: 0.45 }));
  propTicket.add(mkBox(0.205, 0.03, 0.045, 0xef4444, 0, 0, 0.04));
  propTicket.visible = false;
  rightHand.add(propTicket);

  root.userData = {
    body, head, leftLegPivot, rightLegPivot, leftArmPivot, rightArmPivot,
    eyeL, eyeR, browL, browR, wideL, wideR, glowL, glowR, propTicket
  };
  return root;
}

export function resetPose(h) {
  const u = h.userData;
  h.position.set(0, 0, 0); h.rotation.set(0, 0, 0);
  u.body.position.set(0, 0, 0); u.body.rotation.set(0, 0, 0);
  u.head.rotation.set(0, 0, 0);
  u.leftLegPivot.rotation.set(0, 0, 0); u.rightLegPivot.rotation.set(0, 0, 0);
  u.leftArmPivot.rotation.set(0, 0, 0); u.rightArmPivot.rotation.set(0, 0, 0);
  u.browL.rotation.z = 0; u.browR.rotation.z = 0;
  u.eyeL.visible = true; u.eyeR.visible = true;
  u.wideL.visible = false; u.wideR.visible = false;
  u.glowL.visible = false; u.glowR.visible = false;
  u.propTicket.visible = false;
}

export function createOpeningScenes() {
  // Live TV canvas texture (Scene 4 & 5)
  const tvCanvas = document.createElement("canvas");
  tvCanvas.width = 512; tvCanvas.height = 320;
  const tvCtx = tvCanvas.getContext("2d");
  const tvTex = new THREE.CanvasTexture(tvCanvas);
  tvTex.encoding = THREE.sRGBEncoding;

  function drawTVScreen(count, jackpot = false) {
    const ctx = tvCtx, w = 512, h = 320;
    ctx.fillStyle = jackpot ? "#1e1b4b" : "#0b132b"; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#dc2626"; ctx.fillRect(0, 0, w, 54);
    ctx.fillStyle = "#ffffff"; ctx.font = "900 28px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(jackpot ? "🎉 1등 당첨! 축하합니다! 🎉" : "● 생방송 로또 추첨", w / 2, 28);
    for (let i = 0; i < 6; i++) {
      const cx = 56 + i * 80, cy = 175;
      ctx.beginPath(); ctx.arc(cx, cy, 31, 0, Math.PI * 2);
      if (i < count) {
        ctx.fillStyle = LOTTO_NUMS[i].bg; ctx.fill();
        ctx.fillStyle = LOTTO_NUMS[i].fg; ctx.font = "900 28px sans-serif";
        ctx.fillText(String(LOTTO_NUMS[i].n), cx, cy + 2);
      } else {
        ctx.fillStyle = "#1e293b"; ctx.fill();
        ctx.strokeStyle = "#475569"; ctx.lineWidth = 3; ctx.stroke();
      }
    }
    tvTex.needsUpdate = true;
  }
  drawTVScreen(0);

  // --- SCENE 1: 야근 퇴근길 ---
  const sc1 = new THREE.Scene();
  sc1.background = new THREE.Color(0x0b1020); sc1.fog = new THREE.FogExp2(0x0b1020, 0.055);
  sc1.add(new THREE.HemisphereLight(0x6366f1, 0x0f172a, 0.55));
  const sc1Lamp = new THREE.PointLight(0xffcf82, 2.4, 12); sc1Lamp.position.set(-1.6, 3.6, 1.2); sc1.add(sc1Lamp);
  sc1.add(mkBox(22, 0.2, 5, 0x1e293b, 0, -0.1, 2.5), mkBox(22, 0.34, 4, 0x475569, 0, -0.02, -0.6));
  [[-4.5, 5.5], [-1.8, 6.8], [1.2, 5.2], [4.0, 6.4]].forEach(([bx, bh]) => {
    sc1.add(mkBox(2.4, bh, 2.4, 0x172033, bx, bh / 2, -3.8));
    for (let wy = 1.2; wy < bh - 0.6; wy += 0.9)
      if ((bx + wy) % 2 > 0.5) sc1.add(mkBox(0.45, 0.35, 0.08, 0xfef08a, bx - 0.45, wy, -2.58, { emissive: 0xfde047, emissiveIntensity: 0.45 }));
  });
  sc1.add(mkBox(0.15, 3.8, 0.15, 0x334155, -2.0, 1.9, 0.9), mkBox(0.6, 0.12, 0.15, 0x334155, -1.75, 3.75, 0.9));
  sc1.add(mkBox(0.32, 0.12, 0.2, 0xfef08a, -1.6, 3.65, 0.9, { emissive: 0xfacc15, emissiveIntensity: 1.0 }));
  const sc1Hero = buildBlockyHuman({ loosenedTie: true }); sc1.add(sc1Hero);
  const walletTex = makeCanvasTex(256, 128, (ctx, w, h) => {
    ctx.fillStyle = "rgba(15,23,42,0.88)"; ctx.fillRect(8, 8, w - 16, h - 16);
    ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 6; ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = "#f87171"; ctx.font = "900 36px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("👛 ₩0", w / 2, h / 2);
  });
  const walletBub = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.48), new THREE.MeshBasicMaterial({ map: walletTex, transparent: true }));
  sc1.add(walletBub);

  // --- SCENE 2: 복권방 발견 ---
  const sc2 = new THREE.Scene();
  sc2.background = new THREE.Color(0x11172a); sc2.fog = new THREE.FogExp2(0x11172a, 0.045);
  sc2.add(new THREE.HemisphereLight(0x94a3b8, 0x1e293b, 0.65));
  const sc2Glow = new THREE.PointLight(0xfef08a, 2.5, 11); sc2Glow.position.set(0.6, 2.2, 0.4); sc2.add(sc2Glow);
  sc2.add(mkBox(20, 0.2, 5, 0x1e293b, 0, -0.1, 2.5), mkBox(20, 0.34, 4, 0x64748b, 0, -0.02, -0.6));
  const lottoSignTex = makeCanvasTex(512, 160, (ctx, w, h) => {
    ctx.fillStyle = "#facc15"; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#dc2626"; ctx.fillRect(0, 0, w, 40);
    ctx.fillStyle = "#fff"; ctx.font = "900 24px sans-serif"; ctx.textAlign = "center"; ctx.fillText("★ LOTTO 6/45 ★", w / 2, 28);
    ctx.fillStyle = "#0f172a"; ctx.font = "900 64px sans-serif"; ctx.fillText("로또 명당", w / 2, 122);
  });
  sc2.add(mkBox(3.8, 3.0, 2.4, 0xf8fafc, 0.6, 1.5, -2.7));
  const sign2 = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 1.15), new THREE.MeshBasicMaterial({ map: lottoSignTex }));
  sign2.position.set(0.6, 2.65, -1.48); sc2.add(sign2);
  sc2.add(mkBox(2.7, 1.4, 0.1, 0xfef9c3, 0.6, 1.3, -1.49, { emissive: 0xfde68a, emissiveIntensity: 0.6 }));
  const sc2Hero = buildBlockyHuman({ loosenedTie: true }); sc2.add(sc2Hero);
  const sc2Bang = new THREE.Group();
  sc2Bang.add(mkBox(0.16, 0.48, 0.16, 0xfacc15, 0, 0.34, 0, { emissive: 0xfacc15, emissiveIntensity: 0.9 }));
  sc2Bang.add(mkBox(0.16, 0.16, 0.16, 0xfacc15, 0, -0.04, 0, { emissive: 0xfacc15, emissiveIntensity: 0.9 }));
  sc2Bang.visible = false; sc2.add(sc2Bang);

  // --- SCENE 3: 로또 구매 ---
  const sc3 = new THREE.Scene();
  sc3.background = new THREE.Color(0x1f2536);
  sc3.add(new THREE.HemisphereLight(0xfffbeb, 0x334155, 0.95));
  const sc3L = new THREE.PointLight(0xffffff, 1.3, 12); sc3L.position.set(0, 3.2, 1.4); sc3.add(sc3L);
  sc3.add(mkBox(10, 0.2, 8, 0x334155, 0, -0.1, 0), mkBox(10, 4.5, 0.2, 0xfef3c7, 0, 2.2, -2.4));
  sc3.add(mkBox(4.8, 1.05, 0.85, 0xb45309, 0, 0.52, 0), mkBox(4.8, 0.08, 0.92, 0xf8fafc, 0, 1.07, 0));
  const sc3Keeper = buildBlockyHuman({ shirtCol: 0x475569, vestCol: 0x0f766e, hairCol: 0x64748b });
  sc3Keeper.position.set(0.1, 0.18, -0.95); sc3.add(sc3Keeper);
  const sc3Hero = buildBlockyHuman({ loosenedTie: true });
  sc3Hero.position.set(0.1, 0, 1.15); sc3Hero.rotation.y = Math.PI; sc3.add(sc3Hero);
  const sc3Slip = mkBox(0.22, 0.025, 0.32, 0xfef9c3, 0, 1.16, 0, { emissive: 0xfacc15, emissiveIntensity: 0.7 });
  sc3Slip.visible = false; sc3.add(sc3Slip);

  // --- SCENE 4 & 5: 집에서 번호 확인 → 펄쩍펄쩍 ---
  const scHome = new THREE.Scene();
  scHome.background = new THREE.Color(0x14131c);
  const homeHemi = new THREE.HemisphereLight(0xffe4b5, 0x1e1b2e, 0.65); scHome.add(homeHemi);
  const homeLamp = new THREE.PointLight(0xffb76b, 1.8, 10); homeLamp.position.set(-1.8, 1.6, -1.2); scHome.add(homeLamp);
  const tvGlow = new THREE.PointLight(0x38bdf8, 1.4, 8); tvGlow.position.set(0, 1.15, -1.2); scHome.add(tvGlow);
  scHome.add(mkBox(7.2, 0.2, 6.6, 0x8b6b4a, 0, -0.1, 0), mkBox(7.2, 4.2, 0.2, 0xdfd7c8, 0, 2.0, -2.6), mkBox(0.2, 4.2, 6.6, 0xd4cbb8, -3.5, 2.0, 0));
  scHome.add(mkBox(1.8, 0.45, 2.5, 0xf8fafc, -2.35, 0.22, 0.4), mkBox(1.85, 0.32, 1.6, 0x3b82f6, -2.35, 0.34, 0.85), mkBox(0.95, 0.16, 0.5, 0xfef9c3, -2.35, 0.50, -0.5));
  scHome.add(mkBox(0.12, 0.45, 0.12, 0x334155, -2.0, 0.22, -1.8), mkBox(0.38, 0.26, 0.38, 0xfef08a, -2.0, 0.55, -1.8, { emissive: 0xf59e0b, emissiveIntensity: 0.9 }));
  scHome.add(mkBox(2.2, 0.45, 0.65, 0x3f2e21, 0, 0.22, -2.0), mkBox(1.95, 1.25, 0.14, 0x0f172a, 0, 1.1, -2.05));
  const tvMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 1.1), new THREE.MeshBasicMaterial({ map: tvTex }));
  tvMesh.position.set(0, 1.1, -1.97); scHome.add(tvMesh);
  scHome.add(mkBox(1.15, 0.08, 0.72, 0x78350f, 0, 0.34, -0.45));
  const homeHero = buildBlockyHuman({ loosenedTie: true }); scHome.add(homeHero);
  const homeBigTicket = new THREE.Group();
  homeBigTicket.add(mkBox(0.32, 0.22, 0.03, 0xfef9c3, 0, 0, 0, { emissive: 0xfacc15, emissiveIntensity: 0.5 }), mkBox(0.325, 0.045, 0.035, 0xef4444, 0, 0.06, 0));
  scHome.add(homeBigTicket);

  const confetti = [], confCols = [0xfacc15, 0xef4444, 0x38bdf8, 0x4ade80, 0xf472b6, 0xa855f7];
  for (let i = 0; i < 64; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.035), new THREE.MeshBasicMaterial({ color: confCols[i % confCols.length] }));
    m.visible = false; scHome.add(m);
    confetti.push({ mesh: m, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0 });
  }
  function burstHomeConfetti() {
    confetti.forEach((c) => {
      c.mesh.visible = true;
      c.mesh.position.set((Math.random() - 0.5) * 0.6, 1.4, 0.5 + (Math.random() - 0.5) * 0.6);
      const a = Math.random() * Math.PI * 2, sp = 1.4 + Math.random() * 2.8;
      c.vx = Math.cos(a) * sp; c.vy = 2.6 + Math.random() * 3.0; c.vz = Math.sin(a) * sp;
      c.rx = (Math.random() - 0.5) * 12; c.ry = (Math.random() - 0.5) * 12;
    });
  }

  // --- SCENE 6: 농협 본점행 택시 ---
  const sc6 = new THREE.Scene();
  sc6.background = new THREE.Color(0x7dd3fc); sc6.fog = new THREE.FogExp2(0x7dd3fc, 0.025);
  sc6.add(new THREE.HemisphereLight(0xffffff, 0x4ade80, 1.05));
  const sc6Sun = new THREE.DirectionalLight(0xfffbeb, 1.15); sc6Sun.position.set(4, 8, 5); sc6.add(sc6Sun);
  sc6.add(mkBox(42, 0.2, 6, 0x334155, 0, -0.1, 0), mkBox(42, 0.25, 8, 0x86efac, 0, -0.05, -7));
  const scrollProps = [];
  for (let i = 0; i < 10; i++) { const d = mkBox(1.4, 0.04, 0.16, 0xfef08a, -16 + i * 3.8, 0.02, 0); sc6.add(d); scrollProps.push({ mesh: d, span: 38 }); }
  for (let i = 0; i < 8; i++) {
    const bg = new THREE.Group(), bh = 2.8 + (i % 3) * 1.4;
    bg.add(mkBox(2.2, bh, 2.0, i % 2 === 0 ? 0xe2e8f0 : 0xcbd5e1, 0, bh / 2, -5.2), mkBox(0.22, 0.8, 0.22, 0x78350f, 1.4, 0.4, -3.5), mkBox(0.9, 0.9, 0.9, 0x22c55e, 1.4, 1.15, -3.5));
    bg.position.x = -16 + i * 4.8; sc6.add(bg); scrollProps.push({ mesh: bg, span: 38.4 });
  }
  const taxi = new THREE.Group();
  taxi.add(mkBox(3.15, 0.56, 1.55, 0xf97316, 0, 0.52, 0), mkBox(3.2, 0.12, 1.58, 0xe2e8f0, 0, 0.34, 0));
  taxi.add(mkBox(0.12, 0.65, 1.45, 0xbae6fd, 0.65, 1.1, 0, { transparent: true, opacity: 0.45 }));
  const taxiSignTex = makeCanvasTex(256, 96, (ctx, w, h) => {
    ctx.fillStyle = "#fef08a"; ctx.fillRect(0, 0, w, h); ctx.fillStyle = "#0f172a"; ctx.font = "900 44px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("서울 택시", w / 2, h / 2);
  });
  const roofSign = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.24, 0.72), new THREE.MeshBasicMaterial({ map: taxiSignTex }));
  roofSign.position.set(0.1, 1.6, 0);
  taxi.add(mkBox(0.1, 0.55, 0.1, 0x334155, 0.1, 1.25, -0.7), mkBox(0.1, 0.55, 0.1, 0x334155, 0.1, 1.25, 0.7), mkBox(0.1, 0.1, 1.46, 0x334155, 0.1, 1.48, 0), roofSign);
  const taxiWheels = [[-0.95, 0.8], [0.95, 0.8], [-0.95, -0.8], [0.95, -0.8]].map(([wx, wz]) => { const w = mkBox(0.46, 0.46, 0.18, 0x0f172a, wx, 0.26, wz); taxi.add(w); return w; });
  const sc6Driver = buildBlockyHuman({ shirtCol: 0x38bdf8, capCol: 0x1e293b });
  sc6Driver.position.set(0.35, 0.42, -0.25); sc6Driver.rotation.y = Math.PI / 2; taxi.add(sc6Driver);
  const sc6Hero = buildBlockyHuman({ loosenedTie: true });
  sc6Hero.position.set(-0.62, 0.42, 0.12); sc6Hero.rotation.y = Math.PI / 2; taxi.add(sc6Hero);
  const noteTex = makeCanvasTex(128, 128, (ctx, w, h) => { ctx.fillStyle = "#fde047"; ctx.font = "900 84px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("♪", w / 2, h / 2); });
  const notes = Array.from({ length: 6 }, (_, i) => {
    const n = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), new THREE.MeshBasicMaterial({ map: noteTex, transparent: true }));
    n.position.set(-0.7 + i * 0.25, 1.9, 0.5); taxi.add(n); return n;
  });
  sc6.add(taxi);

  // --- SCENE 7 & 8: 농협 창구 → 급우울 ---
  const scBank = new THREE.Scene(); scBank.background = new THREE.Color(0xe6f7ed);
  const bankHemi = new THREE.HemisphereLight(0xffffff, 0x64748b, 1.05); scBank.add(bankHemi);
  const bankDir = new THREE.DirectionalLight(0xfffbeb, 1.0); bankDir.position.set(2, 5, 4); scBank.add(bankDir);
  scBank.add(mkBox(12, 0.2, 9, 0xf1f5f9, 0, -0.1, 0), mkBox(12, 4.5, 0.2, 0xf8fafc, 0, 2.2, -2.5), mkBox(12, 0.55, 0.22, 0x16a34a, 0, 3.6, -2.42));
  scBank.add(mkBox(5.2, 1.05, 0.9, 0xf8fafc, 0, 0.52, -0.1), mkBox(5.2, 0.14, 0.94, 0x15803d, 0, 1.08, -0.1));
  const nhSignTex = makeCanvasTex(512, 128, (ctx, w, h) => { ctx.fillStyle = "#15803d"; ctx.fillRect(0, 0, w, h); ctx.fillStyle = "#facc15"; ctx.font = "900 32px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("NH 농협 본점 · 1등 지급처", w / 2, h / 2); });
  const nhSign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: nhSignTex }));
  nhSign.position.set(0, 2.65, -2.36); scBank.add(nhSign);
  const bankTeller = buildBlockyHuman({ shirtCol: 0xf8fafc, vestCol: 0x16a34a, tieCol: 0xfacc15 });
  bankTeller.position.set(0, 0.18, -1.05); scBank.add(bankTeller);
  const bankHero = buildBlockyHuman({ loosenedTie: true });
  bankHero.position.set(0, 0, 1.15); bankHero.rotation.y = Math.PI; scBank.add(bankHero);
  const bankCloud = new THREE.Group(); bankCloud.position.set(0, 2.55, 1.15);
  bankCloud.add(mkBox(1.18, 0.42, 0.86, 0x475569, 0, 0, 0), mkBox(0.72, 0.36, 0.65, 0x334155, -0.36, 0.22, 0.05), mkBox(0.65, 0.32, 0.62, 0x334155, 0.36, 0.18, -0.05));
  bankCloud.visible = false; scBank.add(bankCloud);
  const raindrops = Array.from({ length: 30 }, () => {
    const rd = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.2, 0.036), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    rd.visible = false; scBank.add(rd);
    return { mesh: rd, ox: (Math.random() - 0.5) * 0.9, oz: (Math.random() - 0.5) * 0.65, y: Math.random() * 2.3 };
  });

  // --- SCENE 9: 로봇 전투 결심 (RB-Y1 홀로그램) ---
  const sc9 = new THREE.Scene(); sc9.background = new THREE.Color(0x060a14); sc9.fog = new THREE.FogExp2(0x060a14, 0.045);
  sc9.add(new THREE.HemisphereLight(0x2dd4bf, 0x0f172a, 0.8));
  const sc9RimL = new THREE.PointLight(0x2dd4bf, 2.8, 14); sc9RimL.position.set(-2.5, 2.6, -1.2); sc9.add(sc9RimL);
  const sc9RimR = new THREE.PointLight(0xf59e0b, 2.6, 14); sc9RimR.position.set(2.5, 2.4, -1.0); sc9.add(sc9RimR);
  sc9.add(mkBox(14, 0.2, 14, 0x0f172a, 0, -0.1, 0));
  const sc9Ring = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.045, 8, 36), new THREE.MeshBasicMaterial({ color: 0x2dd4bf }));
  sc9Ring.rotation.x = Math.PI / 2; sc9Ring.position.y = 0.03; sc9.add(sc9Ring);
  const rbyHolo = new THREE.Group(); rbyHolo.position.set(0, -1.8, -1.65);
  const holoWire = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x0d9488, emissiveIntensity: 0.75, wireframe: true, transparent: true, opacity: 0.65 });
  const holoSolid = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0x14b8a6, emissiveIntensity: 0.35, transparent: true, opacity: 0.32, flatShading: true });
  const addHolo = (w, h, d, x, y, z, rx = 0) => {
    [holoSolid, holoWire].forEach((mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.x = rx; rbyHolo.add(m); });
  };
  addHolo(1.15, 0.28, 1.2, 0, 0.14, 0); addHolo(0.28, 0.62, 0.24, 0, 0.56, -0.10, -0.32); addHolo(0.30, 0.62, 0.26, 0, 1.05, -0.02, 0.36);
  addHolo(0.86, 0.68, 0.52, 0, 1.66, 0.06); addHolo(0.38, 0.16, 0.22, 0, 2.15, 0.08);
  const holoVisor = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.06), new THREE.MeshBasicMaterial({ color: 0x5eead4 }));
  holoVisor.position.set(0, 1.82, 0.34); rbyHolo.add(holoVisor);
  [-0.62, 0.62].forEach((ax) => { addHolo(0.22, 0.58, 0.22, ax, 1.56, 0.10, -0.35); addHolo(0.18, 0.54, 0.18, ax, 1.32, 0.44, 1.35); });
  sc9.add(rbyHolo);
  const sc9Hero = buildBlockyHuman({ loosenedTie: true }); sc9Hero.position.set(0, 0, 0.65); sc9.add(sc9Hero);

  // --- SCENE 10: 레인보우로보틱스 사이트 탐색 & RB-Y1 구매 ---
  const sc10 = new THREE.Scene(); sc10.background = new THREE.Color(0x0b1120);
  sc10.add(new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.72));
  const sc10Glow = new THREE.PointLight(0x38bdf8, 2.2, 8); sc10Glow.position.set(0, 1.4, -0.2); sc10.add(sc10Glow);
  sc10.add(mkBox(8, 0.2, 8, 0x1e293b, 0, -0.1, 0), mkBox(2.6, 0.88, 1.1, 0x3b2618, 0, 0.44, -0.45));
  sc10.add(mkBox(0.95, 0.05, 0.6, 0x334155, 0, 0.91, -0.32), mkBox(0.98, 0.68, 0.06, 0x1e293b, 0, 1.24, -0.62));
  const siteTex = makeCanvasTex(512, 320, (ctx, w, h) => {
    ctx.fillStyle = "#0f172a"; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#0284c7"; ctx.fillRect(0, 0, w, 48);
    ctx.fillStyle = "#fff"; ctx.font = "900 22px sans-serif"; ctx.fillText("RAINBOW ROBOTICS · 공식 스토어", 18, 31);
    ctx.fillStyle = "#2dd4bf"; ctx.font = "900 38px sans-serif"; ctx.fillText("RB-Y1 기본형", 24, 118);
    ctx.fillStyle = "#fde047"; ctx.font = "900 34px sans-serif"; ctx.fillText("₩105,300,000", 24, 178);
    ctx.fillStyle = "#94a3b8"; ctx.font = "700 20px sans-serif"; ctx.fillText("6축 외다리 · 7축 양팔 · 3억 예산 최적", 24, 224);
    ctx.fillStyle = "#0d9488"; ctx.fillRect(24, 250, 210, 46);
    ctx.fillStyle = "#fff"; ctx.font = "900 22px sans-serif"; ctx.fillText("바로 구매하기 →", 48, 281);
  });
  const sc10Screen = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), new THREE.MeshBasicMaterial({ map: siteTex }));
  sc10Screen.position.set(0, 1.24, -0.585); sc10.add(sc10Screen);
  const sc10Hero = buildBlockyHuman({ loosenedTie: true });
  sc10Hero.position.set(0, 0, 0.58); sc10Hero.rotation.y = Math.PI; sc10.add(sc10Hero);

  return {
    drawTVScreen, sc1, sc1Hero, walletBub, sc2, sc2Hero, sc2Bang, sc3, sc3Hero, sc3Keeper, sc3Slip,
    scHome, homeHemi, homeLamp, homeHero, homeBigTicket, confetti, burstHomeConfetti,
    sc6, scrollProps, taxi, taxiWheels, sc6Driver, sc6Hero, notes,
    scBank, bankHemi, bankDir, bankTeller, bankHero, bankCloud, raindrops,
    sc9, rbyHolo, sc9Ring, sc9Hero, sc10, sc10Hero
  };
}
