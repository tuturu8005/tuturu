// OPERATION NORN — High-Craft Procedural PBR CanvasTexture Atlases & Dynamic Seoul Signage
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTex(canvas, { repeatX = 1, repeatY = 1, srgb = true, maxAniso = 4, clamp = false } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (repeatX !== 1 || repeatY !== 1) tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

// Deterministic fast PRNG so facades/windows stay coherent
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 1. Euljiro Asphalt PBR (albedo + tire-track/puddle roughness map)
function createAsphaltTextures(maxAniso) {
  const S = 512;
  const alb = makeCanvas(S, S);
  const rgh = makeCanvas(S, S);
  const aCtx = alb.getContext("2d");
  const rCtx = rgh.getContext("2d");
  const rand = mulberry32(341601);

  aCtx.fillStyle = "#262a31";
  aCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = "#c8c8c8"; // Matte base ~0.78 roughness
  rCtx.fillRect(0, 0, S, S);

  // Subtle dark wet-sheen patches & longitudinal tire wear tracks
  for (let i = 0; i < 18; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rx = 42 + rand() * 90;
    const ry = 22 + rand() * 44;
    const gA = aCtx.createRadialGradient(x, y, 4, x, y, rx);
    gA.addColorStop(0, "rgba(18,21,26,0.34)");
    gA.addColorStop(1, "rgba(18,21,26,0)");
    aCtx.fillStyle = gA;
    aCtx.fillRect(x - rx, y - ry, rx * 2, ry * 2);

    // Lower roughness in wet/polished areas -> crisp streetlight reflections!
    const gR = rCtx.createRadialGradient(x, y, 4, x, y, rx);
    gR.addColorStop(0, "rgba(55,55,55,0.62)");
    gR.addColorStop(1, "rgba(55,55,55,0)");
    rCtx.fillStyle = gR;
    rCtx.fillRect(x - rx, y - ry, rx * 2, ry * 2);
  }

  // Horizontal tire wear bands (along X travel direction)
  [110, 210, 320, 420].forEach((ty) => {
    const grd = rCtx.createLinearGradient(0, ty - 28, 0, ty + 28);
    grd.addColorStop(0, "rgba(180,180,180,0)");
    grd.addColorStop(0.5, "rgba(92,92,92,0.48)");
    grd.addColorStop(1, "rgba(180,180,180,0)");
    rCtx.fillStyle = grd;
    rCtx.fillRect(0, ty - 28, S, 56);
  });

  // Fine mineral aggregate speckles
  for (let i = 0; i < 6500; i++) {
    const x = (rand() * S) | 0;
    const y = (rand() * S) | 0;
    const v = 28 + ((rand() * 36) | 0);
    aCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    aCtx.fillRect(x, y, 2, 2);
  }

  // Subtle tar repair seams
  aCtx.strokeStyle = "rgba(15,17,21,0.55)";
  aCtx.lineWidth = 1.6;
  for (let c = 0; c < 4; c++) {
    aCtx.beginPath();
    let cx = rand() * S;
    let cy = rand() * S;
    aCtx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (rand() - 0.5) * 45;
      cy += (rand() - 0.5) * 35;
      aCtx.lineTo(cx, cy);
    }
    aCtx.stroke();
  }

  return {
    map: finalizeTex(alb, { repeatX: 28, repeatY: 4, srgb: true, maxAniso }),
    roughnessMap: finalizeTex(rgh, { repeatX: 28, repeatY: 4, srgb: false, maxAniso })
  };
}

// 2. Seoul Granite Sidewalk Blocks PBR (albedo + roughness)
function createGraniteSidewalkTextures(maxAniso) {
  const S = 512;
  const alb = makeCanvas(S, S);
  const rgh = makeCanvas(S, S);
  const aCtx = alb.getContext("2d");
  const rCtx = rgh.getContext("2d");
  const rand = mulberry32(341602);

  aCtx.fillStyle = "#5c6068";
  aCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = "#b8b8b8";
  rCtx.fillRect(0, 0, S, S);

  const cols = 8;
  const rows = 8;
  const cw = S / cols;
  const ch = S / rows;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * cw + offset;
      const by = r * ch;
      const tone = 112 + ((rand() * 24 - 12) | 0);
      const warm = ((rand() * 8 - 4) | 0);
      aCtx.fillStyle = `rgb(${tone + warm},${tone + Math.floor(warm * 0.5)},${tone + 4})`;
      aCtx.fillRect(bx + 1.5, by + 1.5, cw - 3, ch - 3);

      const rt = 138 + ((rand() * 44) | 0);
      rCtx.fillStyle = `rgb(${rt},${rt},${rt})`;
      rCtx.fillRect(bx + 1.5, by + 1.5, cw - 3, ch - 3);
    }
  }

  // Granite salt-and-pepper flecks
  for (let i = 0; i < 4200; i++) {
    const x = (rand() * S) | 0;
    const y = (rand() * S) | 0;
    const v = rand() > 0.5 ? 168 : 72;
    aCtx.fillStyle = `rgba(${v},${v},${v + 4},0.22)`;
    aCtx.fillRect(x, y, 2, 2);
  }

  return {
    map: finalizeTex(alb, { repeatX: 30, repeatY: 2.2, srgb: true, maxAniso }),
    roughnessMap: finalizeTex(rgh, { repeatX: 30, repeatY: 2.2, srgb: false, maxAniso })
  };
}

// 3. Lotte Hotel Seoul Warm Travertine Stone + Guestroom Windows (Main & Executive)
function createHotelFacadeTextures(maxAniso, variant = "main") {
  const W = 512;
  const H = 1024;
  const alb = makeCanvas(W, H);
  const emi = makeCanvas(W, H);
  const rgh = makeCanvas(W, H);
  const aCtx = alb.getContext("2d");
  const eCtx = emi.getContext("2d");
  const rCtx = rgh.getContext("2d");
  const rand = mulberry32(variant === "main" ? 341603 : 341604);

  // Stone base color
  aCtx.fillStyle = variant === "main" ? "#c8b8a2" : "#6c6158";
  aCtx.fillRect(0, 0, W, H);
  eCtx.fillStyle = "#000000";
  eCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = "#c8c8c8"; // Matte stone
  rCtx.fillRect(0, 0, W, H);

  // Subtle horizontal stone coursing
  for (let y = 0; y < H; y += 16) {
    aCtx.fillStyle = variant === "main" ? "rgba(90,74,56,0.10)" : "rgba(25,20,18,0.18)";
    aCtx.fillRect(0, y, W, 1.5);
  }

  const cols = variant === "main" ? 8 : 6;
  const rows = 24;
  const cellW = W / cols;
  const cellH = H / rows;

  for (let r = 0; r < rows; r++) {
    // Mechanical band floor (e.g., 15F / 35F)
    const isMechFloor = r === 1 || r === 12;
    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + cellW * 0.14;
      const wy = r * cellH + cellH * 0.22;
      const ww = cellW * 0.72;
      const wh = cellH * 0.56;

      // Vertical architectural stone rib shadow
      aCtx.fillStyle = variant === "main" ? "rgba(85,70,54,0.22)" : "rgba(18,14,12,0.34)";
      aCtx.fillRect(c * cellW, r * cellH, 3, cellH);

      if (isMechFloor) {
        aCtx.fillStyle = variant === "main" ? "#8c7f70" : "#3a3532";
        aCtx.fillRect(wx, wy, ww, wh);
        continue;
      }

      // Window glass recess
      aCtx.fillStyle = variant === "main" ? "#212b38" : "#18202c";
      aCtx.fillRect(wx, wy, ww, wh);
      // Glossy glass roughness
      rCtx.fillStyle = "#242424";
      rCtx.fillRect(wx, wy, ww, wh);

      // Subtle bronze window frame + center mullion
      aCtx.strokeStyle = "#4c4036";
      aCtx.lineWidth = 2;
      aCtx.strokeRect(wx, wy, ww, wh);
      aCtx.fillStyle = "#3a322b";
      aCtx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);

      // Guestroom illumination (warm 2700K~3100K hotel rooms with curtains!)
      const litRoll = rand();
      if (litRoll > 0.38) {
        const bright = 0.42 + rand() * 0.58;
        const warmShift = rand();
        const rCol = Math.round(255 * bright);
        const gCol = Math.round((192 + warmShift * 36) * bright);
        const bCol = Math.round((118 + warmShift * 42) * bright);
        const grad = eCtx.createLinearGradient(wx, wy, wx, wy + wh);
        grad.addColorStop(0, `rgb(${rCol},${gCol},${bCol})`);
        grad.addColorStop(0.55, `rgb(${Math.round(rCol * 0.82)},${Math.round(gCol * 0.76)},${Math.round(bCol * 0.65)})`);
        grad.addColorStop(1, `rgb(${Math.round(rCol * 0.35)},${Math.round(gCol * 0.30)},${Math.round(bCol * 0.25)})`);
        eCtx.fillStyle = grad;
        // Partial curtain drape on some rooms
        const curtain = rand() > 0.55 ? ww * 0.22 : 0;
        eCtx.fillRect(wx + 2 + curtain, wy + 2, ww - 4 - curtain * 2, wh - 4);
      }
    }
  }

  return {
    map: finalizeTex(alb, { srgb: true, maxAniso }),
    emissiveMap: finalizeTex(emi, { srgb: true, maxAniso }),
    roughnessMap: finalizeTex(rgh, { srgb: false, maxAniso })
  };
}

// 4. DOUZONE & CBD Modern Glass Curtain Wall (albedo + office night emissive + glossy roughness)
function createGlassOfficeTextures(maxAniso, tint = "douzone") {
  const W = 512;
  const H = 1024;
  const alb = makeCanvas(W, H);
  const emi = makeCanvas(W, H);
  const rgh = makeCanvas(W, H);
  const aCtx = alb.getContext("2d");
  const eCtx = emi.getContext("2d");
  const rCtx = rgh.getContext("2d");
  const rand = mulberry32(tint === "douzone" ? 341605 : tint === "hana" ? 341606 : 341607);

  // Dark blue-slate vs crisp silver-teal vs warm CBD charcoal
  const glassBase = tint === "douzone" ? "#1d2d42" : tint === "hana" ? "#344a5e" : "#2b323b";
  const spandrelBase = tint === "douzone" ? "#111a28" : tint === "hana" ? "#8c9aa8" : "#4b4a48";
  aCtx.fillStyle = glassBase;
  aCtx.fillRect(0, 0, W, H);
  eCtx.fillStyle = "#000000";
  eCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = "#1d1d1d"; // High gloss glass!
  rCtx.fillRect(0, 0, W, H);

  const cols = 10;
  const rows = 26;
  const cw = W / cols;
  const ch = H / rows;

  for (let r = 0; r < rows; r++) {
    // Whole floor occupancy probability (realistic Seoul CBD office floors)
    const floorLitProb = rand() > 0.34 ? 0.72 : 0.16;
    const floorTemp = rand() > 0.35 ? "cool" : "warm";
    // Horizontal spandrel slab between floors
    aCtx.fillStyle = spandrelBase;
    aCtx.fillRect(0, r * ch, W, ch * 0.30);
    rCtx.fillStyle = tint === "hana" ? "#606060" : "#424242";
    rCtx.fillRect(0, r * ch, W, ch * 0.30);

    for (let c = 0; c < cols; c++) {
      const px = c * cw;
      const py = r * ch + ch * 0.30;
      const ph = ch * 0.70;

      // Subtle per-pane glass reflection tint variation
      const delta = ((rand() * 14 - 7) | 0);
      aCtx.fillStyle =
        tint === "hana"
          ? `rgba(${130 + delta},${165 + delta},${195 + delta},0.16)`
          : `rgba(${50 + delta},${85 + delta},${125 + delta},0.18)`;
      aCtx.fillRect(px + 2, py + 1, cw - 4, ph - 2);

      // Vertical aluminum mullion
      aCtx.fillStyle = tint === "hana" ? "#aeb9c4" : "#121822";
      aCtx.fillRect(px, r * ch, 2.5, ch);
      rCtx.fillStyle = "#888888";
      rCtx.fillRect(px, r * ch, 2.5, ch);

      // Office interior ceiling LED strip & desk glow
      if (rand() < floorLitProb) {
        const intensity = 0.45 + rand() * 0.55;
        const cTop =
          floorTemp === "cool"
            ? `rgba(${Math.round(212 * intensity)},${Math.round(234 * intensity)},${Math.round(255 * intensity)},1)`
            : `rgba(${Math.round(255 * intensity)},${Math.round(220 * intensity)},${Math.round(165 * intensity)},1)`;
        const cBot =
          floorTemp === "cool"
            ? `rgba(${Math.round(85 * intensity)},${Math.round(108 * intensity)},${Math.round(136 * intensity)},1)`
            : `rgba(${Math.round(120 * intensity)},${Math.round(92 * intensity)},${Math.round(62 * intensity)},1)`;
        const grad = eCtx.createLinearGradient(px, py, px, py + ph);
        grad.addColorStop(0, cTop);
        grad.addColorStop(0.35, cTop);
        grad.addColorStop(1, cBot);
        eCtx.fillStyle = grad;
        eCtx.fillRect(px + 3, py + 2, cw - 6, ph - 4);

        // Occasional lowered blinds on upper half
        if (rand() > 0.72) {
          eCtx.fillStyle = "rgba(0,0,0,0.45)";
          eCtx.fillRect(px + 3, py + 2, cw - 6, ph * 0.45);
        }
      }
    }
  }

  return {
    map: finalizeTex(alb, { srgb: true, maxAniso }),
    emissiveMap: finalizeTex(emi, { srgb: true, maxAniso }),
    roughnessMap: finalizeTex(rgh, { srgb: false, maxAniso })
  };
}

// 5. Lotte Department Store Limestone + Arched Luxury Media Facade (Holiday ready!)
function createDeptStoreTextures(maxAniso, isHoliday) {
  const W = 512;
  const H = 512;
  const alb = makeCanvas(W, H);
  const emi = makeCanvas(W, H);
  const aCtx = alb.getContext("2d");
  const eCtx = emi.getContext("2d");
  const rand = mulberry32(341608);

  aCtx.fillStyle = "#d5c7b2";
  aCtx.fillRect(0, 0, W, H);
  eCtx.fillStyle = "#000000";
  eCtx.fillRect(0, 0, W, H);

  // Classical limestone stone blocks
  aCtx.strokeStyle = "rgba(110,92,70,0.18)";
  aCtx.lineWidth = 1.2;
  for (let y = 0; y < H; y += 24) {
    aCtx.beginPath();
    aCtx.moveTo(0, y);
    aCtx.lineTo(W, y);
    aCtx.stroke();
  }

  // Grand arched windows across upper & lower floors
  const cols = 4;
  const cw = W / cols;
  for (let row = 0; row < 2; row++) {
    const baseY = row === 0 ? 48 : 280;
    const archH = row === 0 ? 185 : 195;
    for (let c = 0; c < cols; c++) {
      const cx = c * cw + cw * 0.5;
      const rx = cw * 0.34;

      // Arch fill
      aCtx.fillStyle = "#222026";
      aCtx.beginPath();
      aCtx.arc(cx, baseY + rx, rx, Math.PI, 0);
      aCtx.lineTo(cx + rx, baseY + archH);
      aCtx.lineTo(cx - rx, baseY + archH);
      aCtx.closePath();
      aCtx.fill();

      // Warm boutique / holiday glow inside arches
      const grad = eCtx.createLinearGradient(cx, baseY, cx, baseY + archH);
      if (isHoliday) {
        grad.addColorStop(0, "#ffe4a8");
        grad.addColorStop(0.55, "#f5a638");
        grad.addColorStop(1, "#7c2d12");
      } else {
        grad.addColorStop(0, "#ffefd2");
        grad.addColorStop(1, "#a67c52");
      }
      eCtx.fillStyle = grad;
      eCtx.beginPath();
      eCtx.arc(cx, baseY + rx, rx - 3, Math.PI, 0);
      eCtx.lineTo(cx + rx - 3, baseY + archH - 3);
      eCtx.lineTo(cx - rx + 3, baseY + archH - 3);
      eCtx.closePath();
      eCtx.fill();

      // Gold filigree arch trim
      eCtx.strokeStyle = isHoliday ? "#ffd873" : "#d9b37c";
      eCtx.lineWidth = isHoliday ? 5 : 2.5;
      eCtx.stroke();
    }
  }

  // Iconic Lotte Myeongdong/Sogong-dong Year-End Sparkling Curtain Lights!
  if (isHoliday) {
    for (let i = 0; i < 420; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const rad = 1.2 + rand() * 2.4;
      eCtx.fillStyle = rand() > 0.25 ? "rgba(255,232,168,0.88)" : "rgba(255,190,110,0.92)";
      eCtx.beginPath();
      eCtx.arc(x, y, rad, 0, Math.PI * 2);
      eCtx.fill();
    }
  }

  return {
    map: finalizeTex(alb, { repeatX: 2, repeatY: 1.5, srgb: true, maxAniso }),
    emissiveMap: finalizeTex(emi, { repeatX: 2, repeatY: 1.5, srgb: true, maxAniso })
  };
}

// 6. Crisp Korean Architectural & Virtual Storefront Signage Canvas Builder
export function createSignTexture(title, subtitle, { bg = "#0b1220", fg = "#f8fafc", accent = "#f59e0b", w = 512, h = 144, border = true } = {}) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  if (border) {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = fg;
  ctx.font = `900 ${subtitle ? Math.round(h * 0.36) : Math.round(h * 0.44)}px "Pretendard", "Noto Sans KR", sans-serif`;
  ctx.fillText(title, w / 2, subtitle ? h * 0.40 : h * 0.52);

  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.round(h * 0.18)}px "Pretendard", "Noto Sans KR", sans-serif`;
    ctx.fillText(subtitle, w / 2, h * 0.74);
  }
  return finalizeTex(c, { srgb: true, maxAniso: 4, clamp: true });
}

// 7. Seoul Metro Line 2 Illuminated Pole Sign ("② 을지로입구")
export function createSubwayPoleTexture(exitNum) {
  const c = makeCanvas(256, 384);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#181d24";
  ctx.fillRect(0, 0, 256, 384);

  // Seoul Line 2 iconic green header
  ctx.fillStyle = "#00a84d";
  ctx.fillRect(0, 0, 256, 128);

  // Circle "2"
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(62, 64, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#00a84d";
  ctx.font = "900 46px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("2", 62, 66);

  // Exit number badge
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(126, 22, 108, 84);
  ctx.fillStyle = "#0f172a";
  ctx.font = "900 48px sans-serif";
  ctx.fillText(exitNum, 180, 66);

  // Station Name
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 36px sans-serif";
  ctx.fillText("을지로입구", 128, 196);
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "700 20px sans-serif";
  ctx.fillText("Euljiro 1(il)-ga", 128, 240);
  ctx.fillStyle = "#94a3b8";
  ctx.font = "600 18px sans-serif";
  ctx.fillText(exitNum === "7" ? "롯데호텔 · 백화점" : "을지로 · 광교", 128, 294);
  ctx.fillStyle = "#00a84d";
  ctx.fillRect(16, 344, 224, 14);

  return finalizeTex(c, { srgb: true, maxAniso: 4, clamp: true });
}

// 8. Seoul Blue Overhead Road Sign (Korean Expressway/Arterial style — clean non-overlapping layout)
export function createRoadGantrySignTexture() {
  const c = makeCanvas(640, 224);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#005baa";
  ctx.fillRect(0, 0, 640, 224);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 7;
  ctx.strokeRect(9, 9, 622, 206);

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 28px sans-serif";
  ctx.fillText("← 시청 · 광화문", 162, 66);
  ctx.fillText("을지로2가 · 명동 →", 478, 66);

  ctx.font = "600 18px sans-serif";
  ctx.fillStyle = "#dbeafe";
  ctx.fillText("City Hall · Gwanghwamun", 162, 108);
  ctx.fillText("Euljiro 2-ga · Myeong-dong", 478, 108);

  // Center divider & street name plate
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(318, 22, 4, 110);
  ctx.fillStyle = "#003d75";
  ctx.fillRect(195, 146, 250, 50);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(195, 146, 250, 50);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 24px sans-serif";
  ctx.fillText("을지로  Eulji-ro", 320, 171);

  return finalizeTex(c, { srgb: true, maxAniso: 4, clamp: true });
}

// 8B. Procedural Ground-Floor Storefront / Cafe / Convenience / Lobby Window Interior Texture
function createStorefrontInteriorTexture(variant, maxAniso) {
  const W = 512;
  const H = 256;
  const c = makeCanvas(W, H);
  const ctx = c.getContext("2d");
  const rand = mulberry32(variant === "conv" ? 8801 : variant === "lobby" ? 8802 : 8803);

  // Warm interior ceiling-to-floor depth gradient
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  if (variant === "conv") {
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.28, "#dbeafe");
    grad.addColorStop(0.75, "#93c5fd");
    grad.addColorStop(1, "#334155");
  } else if (variant === "lobby") {
    grad.addColorStop(0, "#fff2d6");
    grad.addColorStop(0.35, "#d8b484");
    grad.addColorStop(0.78, "#6e5640");
    grad.addColorStop(1, "#2b2119");
  } else {
    grad.addColorStop(0, "#ffebd0");
    grad.addColorStop(0.38, "#c2864b");
    grad.addColorStop(0.8, "#523724");
    grad.addColorStop(1, "#1f150f");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Ceiling recessed LED strips or warm cafe pendant lamps
  if (variant === "conv") {
    ctx.fillStyle = "#ffffff";
    for (let x = 28; x < W; x += 96) ctx.fillRect(x, 12, 68, 12);
    // Colorful convenience store drink/snack aisles
    const aisleCols = ["#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#ec4899", "#fbbf24"];
    for (let row = 0; row < 4; row++) {
      const sy = 94 + row * 34;
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(10, sy + 22, W - 20, 6);
      for (let bx = 18; bx < W - 24; bx += 18) {
        ctx.fillStyle = aisleCols[(bx + row * 3) % aisleCols.length];
        ctx.fillRect(bx, sy + 4 + (bx % 5), 12, 18 - (bx % 5));
      }
    }
  } else if (variant === "lobby") {
    // Grand marble hotel columns & crystal chandeliers inside lobby
    for (let x = 48; x < W; x += 128) {
      ctx.fillStyle = "rgba(42,32,24,0.65)";
      ctx.fillRect(x - 10, 0, 20, H);
      // Warm chandelier cluster
      const cg = ctx.createRadialGradient(x + 64, 48, 3, x + 64, 48, 42);
      cg.addColorStop(0, "#fffbeb");
      cg.addColorStop(0.4, "rgba(255,214,140,0.75)");
      cg.addColorStop(1, "rgba(255,214,140,0)");
      ctx.fillStyle = cg;
      ctx.fillRect(x + 22, 6, 84, 84);
    }
    // Lounge sofa silhouettes
    ctx.fillStyle = "rgba(35,25,18,0.72)";
    for (let x = 76; x < W; x += 128) ctx.fillRect(x, 186, 56, 36);
  } else {
    // Cafe / Bakery shelving, warm hanging pendants & tables
    for (let x = 46; x < W; x += 84) {
      ctx.strokeStyle = "#1c1917";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 54);
      ctx.stroke();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(x, 58, 10, 0, Math.PI * 2);
      ctx.fill();
      const lg = ctx.createRadialGradient(x, 58, 4, x, 58, 44);
      lg.addColorStop(0, "rgba(255,232,165,0.65)");
      lg.addColorStop(1, "rgba(255,232,165,0)");
      ctx.fillStyle = lg;
      ctx.fillRect(x - 44, 14, 88, 88);
    }
    // Espresso counter & customer silhouettes
    ctx.fillStyle = "rgba(28,19,14,0.82)";
    ctx.fillRect(0, 174, W, 82);
    for (let i = 0; i < 6; i++) {
      const sx = 40 + i * 82 + (rand() * 20 - 10);
      ctx.fillStyle = "rgba(20,16,14,0.7)";
      ctx.beginPath();
      ctx.arc(sx, 148, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(sx - 15, 160, 30, 34);
    }
  }

  // Dark bronze glass window mullions & subtle diagonal glass reflection sheen!
  ctx.fillStyle = "rgba(18,22,28,0.88)";
  for (let x = 0; x <= W; x += 128) ctx.fillRect(x - 3, 0, 6, H);
  ctx.fillRect(0, 0, W, 8);
  ctx.fillRect(0, H - 10, W, 10);
  ctx.fillRect(0, 66, W, 4);

  const sheen = ctx.createLinearGradient(0, 0, W * 0.5, H);
  sheen.addColorStop(0, "rgba(180,215,255,0.16)");
  sheen.addColorStop(0.5, "rgba(255,255,255,0.03)");
  sheen.addColorStop(1, "rgba(180,215,255,0.12)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);

  return finalizeTex(c, { repeatX: variant === "lobby" ? 2 : 1, repeatY: 1, srgb: true, maxAniso });
}

// 8C. Authentic Seoul City Bus Side/Front Livery Texture (Blue Trunk / Green Branch)
function createSeoulBusTexture(maxAniso) {
  const W = 512;
  const H = 256;
  const alb = makeCanvas(W, H);
  const emi = makeCanvas(W, H);
  const aCtx = alb.getContext("2d");
  const eCtx = emi.getContext("2d");

  // White base so per-instance color tints the bus body cleanly (Blue 간선 / Green 지선!)
  aCtx.fillStyle = "#e8eef5";
  aCtx.fillRect(0, 0, W, H);
  eCtx.fillStyle = "#000000";
  eCtx.fillRect(0, 0, W, H);

  // Iconic Seoul City Bus white sweeping curve stripe along lower flank
  aCtx.fillStyle = "#ffffff";
  aCtx.beginPath();
  aCtx.moveTo(0, 166);
  aCtx.quadraticCurveTo(180, 146, 360, 174);
  aCtx.lineTo(512, 162);
  aCtx.lineTo(512, 198);
  aCtx.quadraticCurveTo(300, 206, 0, 188);
  aCtx.closePath();
  aCtx.fill();

  // Dark lower bumper skirt & wheel wells
  aCtx.fillStyle = "#1e242c";
  aCtx.fillRect(0, 224, W, 32);

  // Framed dark tinted passenger windows with warm interior seats/handles glow
  for (let i = 0; i < 6; i++) {
    const wx = 26 + i * 78;
    aCtx.fillStyle = "#101824";
    aCtx.fillRect(wx, 34, 68, 96);
    aCtx.strokeStyle = "#0b1018";
    aCtx.lineWidth = 4;
    aCtx.strokeRect(wx, 34, 68, 96);

    // Warm interior lighting visible through bus windows at dusk/night
    const wg = eCtx.createLinearGradient(wx, 34, wx, 130);
    wg.addColorStop(0, "#fff2cf");
    wg.addColorStop(0.55, "#d8c39e");
    wg.addColorStop(1, "#45392a");
    eCtx.fillStyle = wg;
    eCtx.fillRect(wx + 4, 38, 60, 88);
    // Subtle dark passenger head silhouettes inside bus!
    eCtx.fillStyle = "rgba(15,20,28,0.58)";
    if (i % 2 === 0) {
      eCtx.beginPath();
      eCtx.arc(wx + 24, 96, 9, 0, Math.PI * 2);
      eCtx.fill();
      eCtx.fillRect(wx + 13, 106, 22, 20);
    }
  }

  // Amber LED side destination board ("143 · 을지로입구")
  aCtx.fillStyle = "#090d14";
  aCtx.fillRect(36, 138, 128, 22);
  eCtx.fillStyle = "#ff9900";
  eCtx.font = "900 16px monospace";
  eCtx.fillText("143  SEOUL", 44, 155);

  return {
    map: finalizeTex(alb, { srgb: true, maxAniso, clamp: true }),
    emissiveMap: finalizeTex(emi, { srgb: true, maxAniso, clamp: true })
  };
}

// 8D. Organic Leaf/Blossom/Ginkgo Foliage Texture (eliminates smooth plastic sphere look!)
function createFoliageTexture(season, maxAniso) {
  const S = 256;
  const c = makeCanvas(S, S);
  const ctx = c.getContext("2d");
  const rand = mulberry32(9911 + season.id.charCodeAt(0));

  ctx.clearRect(0, 0, S, S);
  const count = season.id === "winter" ? 46 : 165;
  for (let i = 0; i < count; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * (S * 0.43);
    const x = S / 2 + Math.cos(ang) * rad;
    const y = S / 2 + Math.sin(ang) * rad;
    const sz = season.id === "winter" ? (4 + rand() * 7) : (9 + rand() * 14);
    const shade = 0.74 + rand() * 0.42;
    const baseHex = rand() > 0.35 ? season.foliagePrimary : season.foliageSecondary;
    const r = Math.min(255, Math.round(((baseHex >> 16) & 255) * shade));
    const g = Math.min(255, Math.round(((baseHex >> 8) & 255) * shade));
    const b = Math.min(255, Math.round((baseHex & 255) * shade));
    ctx.fillStyle = `rgba(${r},${g},${b},${season.id === "winter" ? 0.55 : 0.92})`;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * Math.PI);
    ctx.beginPath();
    ctx.ellipse(0, 0, sz, sz * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return finalizeTex(c, { srgb: true, maxAniso, clamp: true });
}

// 9. Live KST Bus Stop BIT (Bus Information Terminal) Dynamic Canvas
export function createLiveBusBITTexture(stopName) {
  const c = makeCanvas(256, 384);
  const ctx = c.getContext("2d");
  const tex = finalizeTex(c, { srgb: true, maxAniso: 4, clamp: true });

  function redraw(kst) {
    const isNightOwl = kst.hour >= 0 && kst.hour < 4;
    ctx.fillStyle = "#081222";
    ctx.fillRect(0, 0, 256, 384);

    ctx.fillStyle = "#1d4ed8";
    ctx.fillRect(0, 0, 256, 58);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 17px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("SEOUL BUS INFO", 14, 24);
    ctx.font = "700 14px monospace";
    ctx.fillStyle = "#fde68a";
    ctx.textAlign = "right";
    ctx.fillText(kst.shortTimeText + " KST", 242, 24);
    ctx.textAlign = "left";
    ctx.fillStyle = "#e0f2fe";
    ctx.font = "700 15px sans-serif";
    ctx.fillText(stopName, 14, 48);

    const routes = isNightOwl
      ? [
          { num: "N30", col: "#f59e0b", min: (kst.minute * 3 + 2) % 14 + 1, status: "심야운행" },
          { num: "N15", col: "#f59e0b", min: (kst.minute * 2 + 7) % 18 + 2, status: "여유" },
          { num: "N62", col: "#f59e0b", min: (kst.minute + 11) % 21 + 3, status: "여유" }
        ]
      : [
          { num: "143", col: "#2563eb", min: ((kst.minute * 2 + 1) % 7) + 1, status: "보통" },
          { num: "201", col: "#2563eb", min: ((kst.minute * 3 + 4) % 9) + 2, status: "여유" },
          { num: "406", col: "#2563eb", min: ((kst.minute + 5) % 11) + 2, status: "혼잡" },
          { num: "7017", col: "#16a34a", min: ((kst.minute * 2 + 3) % 8) + 1, status: "보통" },
          { num: "6015", col: "#b45309", min: ((kst.minute + 9) % 15) + 4, status: "공항" }
        ];

    routes.forEach((rt, idx) => {
      const y = 78 + idx * 56;
      ctx.fillStyle = "#101e36";
      ctx.fillRect(10, y, 236, 48);
      ctx.fillStyle = rt.col;
      ctx.fillRect(10, y, 8, 48);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "900 22px monospace";
      ctx.textAlign = "left";
      ctx.fillText(rt.num, 26, y + 31);

      ctx.textAlign = "right";
      ctx.fillStyle = rt.min <= 2 ? "#fbbf24" : "#38bdf8";
      ctx.font = "900 20px sans-serif";
      ctx.fillText(rt.min <= 1 ? "곧 도착" : `${rt.min}분`, 236, y + 24);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "600 12px sans-serif";
      ctx.fillText(rt.status, 236, y + 41);
    });

    ctx.fillStyle = "#334155";
    ctx.fillRect(0, 356, 256, 28);
    ctx.fillStyle = "#cbd5e1";
    ctx.textAlign = "center";
    ctx.font = "700 12px monospace";
    ctx.fillText(`OPERATION NORN · ${kst.dateText}`, 128, 374);
    tex.needsUpdate = true;
  }

  return { tex, redraw };
}

// 10. Soft Radial Glow Sprite (used for zero-light-cost halos & light pools!)
function createRadialGlowTexture(innerRGBA, midRGBA) {
  const S = 128;
  const c = makeCanvas(S, S);
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
  g.addColorStop(0.0, innerRGBA);
  g.addColorStop(0.32, midRGBA);
  g.addColorStop(1.0, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return finalizeTex(c, { srgb: true, maxAniso: 1, clamp: true });
}

// 11. Animated Waterfall Cascade Texture
function createWaterfallTexture(maxAniso) {
  const W = 256;
  const H = 256;
  const c = makeCanvas(W, H);
  const ctx = c.getContext("2d");
  const rand = mulberry32(341609);

  ctx.fillStyle = "#1b3a52";
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 240; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const h = 18 + rand() * 58;
    const w = 1.5 + rand() * 4.5;
    const alpha = 0.16 + rand() * 0.42;
    ctx.fillStyle = `rgba(210,238,255,${alpha})`;
    ctx.fillRect(x, y, w, h);
  }
  return finalizeTex(c, { repeatX: 2.5, repeatY: 1.5, srgb: true, maxAniso });
}

// 12. Pedestrian Countdown LED Texture Helper
export function createPedSignalCanvas() {
  const c = makeCanvas(128, 192);
  const ctx = c.getContext("2d");
  const tex = finalizeTex(c, { srgb: true, maxAniso: 2, clamp: true });

  function redraw(state, secondsLeft) {
    ctx.fillStyle = "#0a0d12";
    ctx.fillRect(0, 0, 128, 192);
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 122, 186);

    const isGreen = state === "green" || state === "blink";
    const blinkOff = state === "blink" && Math.floor(performance.now() / 240) % 2 === 0;

    // Top red standing lamp
    ctx.fillStyle = !isGreen ? "#ff2e3b" : "#261215";
    ctx.beginPath();
    ctx.arc(64, 48, 28, 0, Math.PI * 2);
    ctx.fill();
    if (!isGreen) {
      ctx.fillStyle = "#ffe4e6";
      ctx.fillRect(59, 34, 10, 26);
    }

    // Bottom green walking / countdown lamp
    ctx.fillStyle = isGreen && !blinkOff ? "#10e881" : "#0e2219";
    ctx.beginPath();
    ctx.arc(64, 118, 28, 0, Math.PI * 2);
    ctx.fill();

    // Countdown bar / digits at very bottom
    ctx.fillStyle = isGreen ? "#22c55e" : "#ef4444";
    ctx.font = "900 28px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(Math.max(0, Math.ceil(secondsLeft))).padStart(2, "0"), 64, 168);

    tex.needsUpdate = true;
  }

  return { tex, redraw };
}

export function buildAllTextures(renderer, season, isMobile) {
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), isMobile ? 2 : 6);
  return {
    asphalt: createAsphaltTextures(maxAniso),
    granite: createGraniteSidewalkTextures(maxAniso),
    hotelMain: createHotelFacadeTextures(maxAniso, "main"),
    hotelExec: createHotelFacadeTextures(maxAniso, "exec"),
    douzone: createGlassOfficeTextures(maxAniso, "douzone"),
    hana: createGlassOfficeTextures(maxAniso, "hana"),
    cbdStone: createGlassOfficeTextures(maxAniso, "cbd"),
    dept: createDeptStoreTextures(maxAniso, season.isHolidaySeason),
    storefrontCafe: createStorefrontInteriorTexture("cafe", maxAniso),
    storefrontConv: createStorefrontInteriorTexture("conv", maxAniso),
    storefrontLobby: createStorefrontInteriorTexture("lobby", maxAniso),
    seoulBus: createSeoulBusTexture(maxAniso),
    foliageCard: createFoliageTexture(season, maxAniso),
    waterfall: createWaterfallTexture(maxAniso),
    roadGantry: createRoadGantrySignTexture(),
    subwayExit7: createSubwayPoleTexture("7"),
    subwayExit2: createSubwayPoleTexture("2"),
    glowWarm: createRadialGlowTexture("rgba(255,244,210,1)", "rgba(255,190,105,0.48)"),
    glowCool: createRadialGlowTexture("rgba(220,240,255,1)", "rgba(110,175,255,0.42)"),
    glowRed: createRadialGlowTexture("rgba(255,160,160,1)", "rgba(255,35,35,0.52)"),
    poolWarm: createRadialGlowTexture("rgba(255,205,135,0.44)", "rgba(255,175,90,0.16)"),
    shadowSoft: createRadialGlowTexture("rgba(0,0,0,0.52)", "rgba(0,0,0,0.22)"),
    signs: {
      lotte: createSignTexture("THE GRAND LOTTE", "SEOUL · SOGONG-DONG", {
        bg: "#171310", fg: "#f7e3b5", accent: "#d4a44e", w: 512, h: 128
      }),
      douzone: createSignTexture("DOUZONE", "EULJI TOWER", {
        bg: "#0a1628", fg: "#e0f2fe", accent: "#38bdf8", w: 512, h: 128
      }),
      lotteDept: createSignTexture("LOTTE DEPARTMENT", "AVENUEL · MAIN", {
        bg: "#1f1512", fg: "#fde68a", accent: "#eab308", w: 512, h: 128
      }),
      hana: createSignTexture("HANA PLAZA", "EULJIRO FINANCE", {
        bg: "#072622", fg: "#ecfdf5", accent: "#10b981", w: 512, h: 128
      }),
      norn24: createSignTexture("NORN 24", "24H CONVENIENCE · 카페", {
        bg: "#0c1f3a", fg: "#ffffff", accent: "#fb923c", w: 384, h: 112
      }),
      pharmacy: createSignTexture("을지 온누리 약국", "PHARMACY · 08:00-22:00", {
        bg: "#063b2a", fg: "#ffffff", accent: "#34d399", w: 384, h: 112
      }),
      cafe: createSignTexture("EULJI ROASTERY", "SPECIALTY COFFEE · 30", {
        bg: "#1f1610", fg: "#fef3c7", accent: "#d97706", w: 384, h: 112
      }),
      bakery: createSignTexture("소공 아티장 베이커리", "SOGONG BAKERY & CAFE", {
        bg: "#261812", fg: "#ffedd5", accent: "#f59e0b", w: 384, h: 112
      })
    }
  };
}
