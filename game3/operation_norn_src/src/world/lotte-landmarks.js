// OPERATION NORN — Bespoke Photograph-Accurate Sogong-dong / Lotte Town Hero Landmarks
// Modeled directly from real architectural references of The Grand Lotte Seoul (Lotte Hotel Seoul, Euljiro 30):
//  - Main Tower (38F, 148m) & Executive Tower (35F, 136m): iconic white vertical pinstripe fins,
//    dark charcoal glass slots, precast concrete panel-seamed flank cores, warm-lit Executive Lounge neck band,
//    dark louvered mechanical crown with crisp transparent-cutout glowing "LOTTE HOTEL" signage,
//    and low 4-story warm ashlar sandstone podium (with 2F gallery windows + detailed 1F luxury glass lobby
//    + sleek dark-bronze cantilevered Porte-Cochère with coffered recessed downlights).
//  - Lotte Department Store Main Branch (14F, 54m): cream neoclassical limestone, delicate crystalline winter
//    snowflakes (non-repetitive), transparent glowing red/white LOTTE emblems & holiday media facade.
//  - Real Neighbors across Euljiro: Hana Bank HQ (cobalt-blue glass + flush "하나은행 Hana Bank"),
//    DOUZONE Eulji Tower (dark bronze horizontal bands), President Hotel (precast white ribbed hotel facade
//    with recessed window grid, subtle cyan-blue east-side architectural wash & vertical red signage).
//  - Forecourt: merged low dark-basalt stepped fountain + airy fairy-lit winter branches along Euljiro promenade.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const HERO_OSM_IDS = new Set([
  117914845,  // Lotte Hotel Main Tower
  400821755,  // Lotte Hotel Executive Tower + Podium combined OSM footprint
  233592424,  // Lotte Department Store Main Branch
  223165015,  // Hana Bank HQ
  233593621,  // DOUZONE Eulji Tower
  233593644,  // President Hotel
  768397081,  // Euljiro 1-ga SW corner subway pavilion (OSM lacked height -> falsely extruded 12.5m)
  1556516944, // Euljiro 1-ga Exit 7 canopy in front of Lotte (OSM falsely extruded 8.7m; handled by subway shelters)
]);

const FONT_KO = '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeTex(canvas, { srgb = true, repeat = [1, 1], aniso = 4, clamp = false } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

// 1. ICONIC LOTTE HOTEL SEOUL VERTICAL-PINSTRIPE FACADE (white architectural vertical fins + dark vertical glass)
function createLottePinstripeTextures(isMobile, aniso) {
  const W = isMobile ? 512 : 1024;
  const H = isMobile ? 512 : 1024;
  const dC = document.createElement("canvas");
  const eC = document.createElement("canvas");
  const rC = document.createElement("canvas");
  dC.width = eC.width = rC.width = W;
  dC.height = eC.height = rC.height = H;
  const d = dC.getContext("2d"), e = eC.getContext("2d"), r = rC.getContext("2d");
  const rand = rng(1979);

  d.fillStyle = "#161b23";
  d.fillRect(0, 0, W, H);
  e.fillStyle = "#000000";
  e.fillRect(0, 0, W, H);
  r.fillStyle = "#262626";
  r.fillRect(0, 0, W, H);

  const cols = 16;
  const rows = 14;
  const cw = W / cols;
  const rh = H / rows;

  for (let row = 0; row < rows; row++) {
    const y = row * rh;
    d.fillStyle = "#10141a";
    d.fillRect(0, y, W, rh * 0.34);
    r.fillStyle = "#4c4c4c";
    r.fillRect(0, y, W, rh * 0.34);

    for (let col = 0; col < cols; col++) {
      const x = col * cw;
      const gx = x + cw * 0.30;
      const gw = cw * 0.44;
      const gy = y + rh * 0.36;
      const gh = rh * 0.60;

      const gg = d.createLinearGradient(gx, gy, gx, gy + gh);
      gg.addColorStop(0, "#1c2633");
      gg.addColorStop(0.55, "#2d3c4e");
      gg.addColorStop(1, "#161e29");
      d.fillStyle = gg;
      d.fillRect(gx, gy, gw, gh);

      const p = rand();
      if (p < 0.28) {
        const bright = 0.42 + rand() * 0.52;
        const warm = rand() < 0.86;
        const cr = Math.round((warm ? 255 : 225) * bright);
        const cg = Math.round((warm ? 202 : 230) * bright);
        const cb = Math.round((warm ? 128 : 240) * bright);
        const eg = e.createLinearGradient(gx, gy, gx, gy + gh);
        eg.addColorStop(0, `rgb(${Math.round(cr * 0.62)},${Math.round(cg * 0.60)},${Math.round(cb * 0.56)})`);
        eg.addColorStop(0.55, `rgb(${cr},${cg},${cb})`);
        eg.addColorStop(1, `rgb(${Math.round(cr * 0.52)},${Math.round(cg * 0.50)},${Math.round(cb * 0.46)})`);
        e.fillStyle = eg;
        e.fillRect(gx, gy, gw, gh);
        d.fillStyle = `rgba(${cr},${cg},${cb},0.14)`;
        d.fillRect(gx, gy, gw, gh);
      }
    }
  }

  // Razor-sharp unbroken vertical white/silver precast-stone architectural fins
  for (let col = 0; col < cols; col++) {
    const x = col * cw;
    const finW = cw * 0.28;
    const fg = d.createLinearGradient(x, 0, x + finW, 0);
    fg.addColorStop(0, "#cdd3da");
    fg.addColorStop(0.45, "#eef1f5");
    fg.addColorStop(0.85, "#c3c9d1");
    fg.addColorStop(1, "#79808a");
    d.fillStyle = fg;
    d.fillRect(x, 0, finW, H);

    r.fillStyle = "#c8c8c8";
    r.fillRect(x, 0, finW, H);
  }

  return {
    map: makeTex(dC, { srgb: true, repeat: [2, 2.5], aniso }),
    emissiveMap: makeTex(eC, { srgb: true, repeat: [2, 2.5], aniso }),
    roughnessMap: makeTex(rC, { srgb: false, repeat: [2, 2.5], aniso }),
  };
}

// 1B. LOTTE TOWER PRECAST ARCHITECTURAL CONCRETE FLANK WALL (replaces flat gray box!)
function createLotteFlankTexture(isMobile, aniso) {
  const S = isMobile ? 256 : 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d");
  const rand = rng(4410);

  ctx.fillStyle = "#c9cfd6";
  ctx.fillRect(0, 0, S, S);

  const cols = 6, rows = 16;
  const cw = S / cols, rh = S / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const v = (rand() - 0.5) * 10;
      const base = Math.round(202 + v);
      ctx.fillStyle = `rgb(${base},${base + 3},${base + 7})`;
      ctx.fillRect(col * cw + 1, r * rh + 1, cw - 2, rh - 2);
    }
    // Crisp horizontal precast expansion joint
    ctx.fillStyle = "rgba(70,78,88,0.34)";
    ctx.fillRect(0, r * rh, S, 1.5);
  }
  // Vertical panel joints + subtle recessed center shadow groove (real Lotte tower flank!)
  for (let col = 0; col < cols; col++) {
    ctx.fillStyle = "rgba(70,78,88,0.28)";
    ctx.fillRect(col * cw, 0, 1.5, S);
  }
  ctx.fillStyle = "rgba(42,48,58,0.38)";
  ctx.fillRect(S * 0.485, 0, S * 0.03, S);

  // Subtle architectural stone micro-grain
  for (let i = 0; i < S * 4; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(40,46,54,0.06)";
    ctx.fillRect(rand() * S, rand() * S, 2, 2);
  }
  return makeTex(c, { srgb: true, repeat: [1, 3.5], aniso });
}

// 1C. LOTTE DARK MECHANICAL CROWN LOUVER TEXTURE (replaces flat black box!)
function createLotteCrownTexture(isMobile, aniso) {
  const S = isMobile ? 256 : 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#161b23";
  ctx.fillRect(0, 0, S, S);
  // Fine horizontal dark anodized aluminum mechanical louvers
  for (let y = 0; y < S; y += 6) {
    ctx.fillStyle = "#222934";
    ctx.fillRect(0, y, S, 2);
    ctx.fillStyle = "#0d1117";
    ctx.fillRect(0, y + 3, S, 2);
  }
  // Vertical dark structural pilasters matching facade rhythm
  const cols = 16, cw = S / cols;
  for (let col = 0; col < cols; col++) {
    ctx.fillStyle = "rgba(48,56,68,0.55)";
    ctx.fillRect(col * cw, 0, cw * 0.24, S);
  }
  return makeTex(c, { srgb: true, repeat: [2, 1], aniso });
}

// 1D. WARM EXECUTIVE LOUNGE TOP-FLOOR BAND (sits just below the dark crown, matching wiki_0.jpg!)
function createExecutiveLoungeTextures(isMobile, aniso) {
  const W = isMobile ? 256 : 512, H = 128;
  const dC = document.createElement("canvas"), eC = document.createElement("canvas");
  dC.width = eC.width = W; dC.height = eC.height = H;
  const d = dC.getContext("2d"), e = eC.getContext("2d");
  d.fillStyle = "#14181f"; d.fillRect(0, 0, W, H);
  e.fillStyle = "#000000"; e.fillRect(0, 0, W, H);

  const cols = 16, cw = W / cols;
  for (let col = 0; col < cols; col++) {
    const x = col * cw;
    // White vertical fin continues through the lounge
    d.fillStyle = "#dce0e6";
    d.fillRect(x, 0, cw * 0.26, H);
    // Warm amber-gold lit tall lounge window
    d.fillStyle = "#483a28";
    d.fillRect(x + cw * 0.29, H * 0.14, cw * 0.48, H * 0.72);
    const eg = e.createLinearGradient(0, H * 0.14, 0, H * 0.86);
    eg.addColorStop(0, "#ffd890");
    eg.addColorStop(0.5, "#ffb852");
    eg.addColorStop(1, "#8a5c28");
    e.fillStyle = eg;
    e.fillRect(x + cw * 0.30, H * 0.16, cw * 0.46, H * 0.68);
  }
  return {
    map: makeTex(dC, { srgb: true, repeat: [2, 1], aniso }),
    emissiveMap: makeTex(eC, { srgb: true, repeat: [2, 1], aniso }),
  };
}

// 2. LOTTE HOTEL 4-STORY WARM ASHLAR SANDSTONE PODIUM TEXTURE (with refined 2F/3F gallery windows & coping!)
function createSandstonePodiumTextures(isMobile, aniso) {
  const S = isMobile ? 512 : 1024;
  const dC = document.createElement("canvas"), eC = document.createElement("canvas");
  dC.width = eC.width = S; dC.height = eC.height = S;
  const ctx = dC.getContext("2d"), e = eC.getContext("2d");
  const rand = rng(3030);

  ctx.fillStyle = "#a28a72";
  ctx.fillRect(0, 0, S, S);
  e.fillStyle = "#000000";
  e.fillRect(0, 0, S, S);

  const cols = 12, rows = 20;
  const bw = S / cols, bh = S / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r & 1) ? bw * 0.5 : 0;
    for (let col = -1; col <= cols; col++) {
      const v = (rand() - 0.5) * 18;
      ctx.fillStyle = `rgb(${Math.round(178 + v)},${Math.round(154 + v * 0.9)},${Math.round(128 + v * 0.8)})`;
      ctx.fillRect(col * bw + off + 1.5, r * bh + 1.5, bw - 3, bh - 3);
    }
  }
  // Subtle ashlar stone grain
  for (let i = 0; i < S * 8; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,245,230,0.07)" : "rgba(55,42,30,0.08)";
    ctx.fillRect(rand() * S, rand() * S, 2, 2);
  }
  // Top dark-bronze parapet coping molding & subtle warm architectural cornice accents
  ctx.fillStyle = "#4d4136";
  ctx.fillRect(0, 0, S, S * 0.035);
  ctx.fillStyle = "#cbb59d";
  ctx.fillRect(0, S * 0.035, S, S * 0.015);

  // Subtle recessed 2F banquet/gallery window band along lower-mid podium (matches wiki_0.jpg warm podium rhythm!)
  const winY = S * 0.50;
  const winH = S * 0.14;
  for (let c = 0; c < 6; c++) {
    const wx = c * (S / 6) + S * 0.025;
    const ww = S / 6 - S * 0.05;
    ctx.fillStyle = "#2b2520";
    ctx.fillRect(wx - 3, winY - 3, ww + 6, winH + 6);
    const wg = ctx.createLinearGradient(wx, winY, wx, winY + winH);
    wg.addColorStop(0, "#232a32");
    wg.addColorStop(1, "#3d3328");
    ctx.fillStyle = wg;
    ctx.fillRect(wx, winY, ww, winH);
    // Warm tasteful hotel gallery lighting inside 2F windows
    const eg = e.createLinearGradient(wx, winY, wx, winY + winH);
    eg.addColorStop(0, "#5c452a");
    eg.addColorStop(0.6, "#b8894d");
    eg.addColorStop(1, "#664a2c");
    e.fillStyle = eg;
    e.fillRect(wx + 2, winY + 2, ww - 4, winH - 4);
  }
  // Delicate recessed warm stone sconce dots along upper sandstone facade (like wiki_0.jpg!)
  for (let c = 0; c < 6; c++) {
    const cx = (c + 0.5) * (S / 6);
    const cy = S * 0.25;
    const rad = e.createRadialGradient(cx, cy, 1, cx, cy, S * 0.032);
    rad.addColorStop(0, "rgba(255, 224, 168, 0.95)");
    rad.addColorStop(0.4, "rgba(245, 190, 115, 0.35)");
    rad.addColorStop(1, "rgba(0, 0, 0, 0)");
    e.fillStyle = rad;
    e.fillRect(cx - S * 0.035, cy - S * 0.035, S * 0.07, S * 0.07);
  }

  return {
    map: makeTex(dC, { srgb: true, repeat: [5, 1], aniso }),
    emissiveMap: makeTex(eC, { srgb: true, repeat: [5, 1], aniso }),
  };
}

// 2B. LUXURY 5-STAR HOTEL 1F LOBBY STOREFRONT TEXTURE (replaces flat solid tan wall!)
function createHotelLobbyFacadeTextures(isMobile, aniso) {
  const W = isMobile ? 512 : 1024;
  const H = isMobile ? 256 : 512;
  const dC = document.createElement("canvas"), eC = document.createElement("canvas");
  dC.width = eC.width = W; dC.height = eC.height = H;
  const d = dC.getContext("2d"), e = eC.getContext("2d");

  // Dark anodized bronze architectural frame background
  d.fillStyle = "#1b1815";
  d.fillRect(0, 0, W, H);
  e.fillStyle = "#000000";
  e.fillRect(0, 0, W, H);

  const bays = 8;
  const bw = W / bays;
  for (let i = 0; i < bays; i++) {
    const bx = i * bw;
    // Tall bronze structural column pier
    d.fillStyle = "#2b241e";
    d.fillRect(bx, 0, bw * 0.14, H);
    d.fillStyle = "#483c30";
    d.fillRect(bx + bw * 0.04, 0, bw * 0.03, H);

    // Tall clear dark-tinted hotel lobby glass bay
    const gx = bx + bw * 0.16;
    const gw = bw * 0.80;
    const gy = H * 0.10;
    const gh = H * 0.84;

    // Daytime dark reflective glass revealing warm travertine interior & columns
    const gg = d.createLinearGradient(gx, gy, gx, gy + gh);
    gg.addColorStop(0, "#1c222b");
    gg.addColorStop(0.45, "#2f2c27");
    gg.addColorStop(1, "#221d18");
    d.fillStyle = gg;
    d.fillRect(gx, gy, gw, gh);

    // Interior warm marble pilaster silhouette seen through glass
    d.fillStyle = "rgba(182, 152, 114, 0.22)";
    d.fillRect(gx + gw * 0.38, gy, gw * 0.24, gh);

    // Subtle interior warm lobby glow + crystal chandelier highlight in emissiveMap (NOT a flat white blob!)
    const eg = e.createLinearGradient(gx, gy, gx, gy + gh);
    eg.addColorStop(0, "#3b2c1a");
    eg.addColorStop(0.32, "#c89550");
    eg.addColorStop(0.75, "#876132");
    eg.addColorStop(1, "#402d18");
    e.fillStyle = eg;
    e.fillRect(gx + 3, gy + 3, gw - 6, gh - 6);

    // Chandelier jewel point near upper center of each glass bay
    const chX = gx + gw * 0.5, chY = gy + gh * 0.26;
    const chG = e.createRadialGradient(chX, chY, 1, chX, chY, gw * 0.26);
    chG.addColorStop(0, "rgba(255, 240, 200, 0.95)");
    chG.addColorStop(0.45, "rgba(235, 185, 110, 0.35)");
    chG.addColorStop(1, "rgba(0, 0, 0, 0)");
    e.fillStyle = chG;
    e.fillRect(gx, gy, gw, gh * 0.55);

    // Crisp horizontal bronze transom bar + fine vertical door mullions
    d.fillStyle = "#1c1814";
    d.fillRect(gx, gy + gh * 0.32, gw, H * 0.032);
    e.fillStyle = "#000000";
    e.fillRect(gx, gy + gh * 0.32, gw, H * 0.032);

    // Center mullion (or revolving brass door frame in bays 3 & 4)
    d.fillStyle = "#1f1a15";
    d.fillRect(gx + gw * 0.48, gy, gw * 0.04, gh);
    e.fillStyle = "#000000";
    e.fillRect(gx + gw * 0.48, gy, gw * 0.04, gh);
  }
  // Bottom granite plinth + top bronze lintel beam
  d.fillStyle = "#262320";
  d.fillRect(0, 0, W, H * 0.09);
  d.fillRect(0, H * 0.94, W, H * 0.06);
  e.fillStyle = "#000000";
  e.fillRect(0, 0, W, H * 0.09);
  e.fillRect(0, H * 0.94, W, H * 0.06);

  return {
    map: makeTex(dC, { srgb: true, repeat: [4, 1], aniso }),
    emissiveMap: makeTex(eC, { srgb: true, repeat: [4, 1], aniso }),
  };
}

// 2C. PORTE-COCHERE DARK-BRONZE COFFERED SOFFIT WITH RECESSED DOWNLIGHTS (replaces giant flat white slab!)
function createCanopySoffitTextures(isMobile, aniso) {
  const W = isMobile ? 256 : 512, H = isMobile ? 128 : 256;
  const dC = document.createElement("canvas"), eC = document.createElement("canvas");
  dC.width = eC.width = W; dC.height = eC.height = H;
  const d = dC.getContext("2d"), e = eC.getContext("2d");

  // Rich dark charcoal-bronze metallic coffered ceiling (matches wiki_1.jpg sleek dark underside!)
  d.fillStyle = "#24201c";
  d.fillRect(0, 0, W, H);
  e.fillStyle = "#000000";
  e.fillRect(0, 0, W, H);

  const cols = 8, rows = 3;
  const cw = W / cols, rh = H / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Recessed metallic panel bevel
      d.fillStyle = "#2f2924";
      d.fillRect(c * cw + 4, r * rh + 4, cw - 8, rh - 8);
      d.strokeStyle = "#14110f";
      d.lineWidth = 2;
      d.strokeRect(c * cw + 4, r * rh + 4, cw - 8, rh - 8);

      // Pinpoint warm recessed architectural LED downlight in center of each coffer
      const cx = (c + 0.5) * cw, cy = (r + 0.5) * rh;
      d.fillStyle = "#e8d5b0";
      d.beginPath();
      d.arc(cx, cy, Math.min(cw, rh) * 0.09, 0, Math.PI * 2);
      d.fill();

      const g = e.createRadialGradient(cx, cy, 1, cx, cy, Math.min(cw, rh) * 0.24);
      g.addColorStop(0, "rgba(255, 242, 210, 1.0)");
      g.addColorStop(0.35, "rgba(255, 200, 120, 0.55)");
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      e.fillStyle = g;
      e.fillRect(c * cw, r * rh, cw, rh);
    }
  }
  return {
    map: makeTex(dC, { srgb: true, repeat: [1, 1], aniso }),
    emissiveMap: makeTex(eC, { srgb: true, repeat: [1, 1], aniso }),
  };
}

// 3. CRISP TRANSPARENT-CUTOUT ILLUMINATED SIGNAGE (zero rectangular box border against buildings!)
function createSignTexture(text, {
  w = 1024, h = 192, bg = null, fg = "#ffffff", accent = null, fontPx = 88, vertical = false, stroke = null,
} = {}) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.clearRect(0, 0, w, h);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = fg;
  ctx.shadowColor = accent || fg;
  ctx.shadowBlur = 12;

  if (vertical) {
    ctx.font = `900 ${fontPx}px ${FONT_KO}`;
    const chars = [...text];
    const step = (h - 32) / Math.max(1, chars.length);
    chars.forEach((ch, idx) => {
      if (stroke) {
        ctx.lineWidth = 4;
        ctx.strokeStyle = stroke;
        ctx.strokeText(ch, w * 0.5, 16 + step * (idx + 0.5));
      }
      ctx.fillText(ch, w * 0.5, 16 + step * (idx + 0.5));
    });
  } else {
    ctx.font = `800 ${fontPx}px "Cinzel", "Times New Roman", ${FONT_KO}`;
    if (stroke) {
      ctx.lineWidth = 5;
      ctx.strokeStyle = stroke;
      ctx.strokeText(text, w * 0.5, h * 0.52, w - 40);
    }
    ctx.fillText(text, w * 0.5, h * 0.52, w - 40);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// 4. HANA BANK HQ COBALT-BLUE CURTAIN WALL (matches wiki_1.jpg left tower!)
function createHanaBlueCurtainTextures(isMobile, aniso) {
  const S = isMobile ? 512 : 1024;
  const dC = document.createElement("canvas"), eC = document.createElement("canvas");
  dC.width = eC.width = S; dC.height = eC.height = S;
  const d = dC.getContext("2d"), e = eC.getContext("2d");
  const rand = rng(2231);

  const bg = d.createLinearGradient(0, 0, 0, S);
  bg.addColorStop(0, "#1c4a75");
  bg.addColorStop(0.5, "#2a6294");
  bg.addColorStop(1, "#183e63");
  d.fillStyle = bg;
  d.fillRect(0, 0, S, S);
  e.fillStyle = "#000000";
  e.fillRect(0, 0, S, S);

  const cols = 12, rows = 8;
  const cw = S / cols, rh = S / rows;
  for (let row = 0; row < rows; row++) {
    const floorLit = rand() < 0.45 ? 0.52 : 0.12;
    d.fillStyle = "#163552";
    d.fillRect(0, row * rh, S, rh * 0.24);
    d.fillStyle = "rgba(180,220,250,0.45)";
    d.fillRect(0, row * rh + rh * 0.23, S, 2);

    for (let col = 0; col < cols; col++) {
      const gx = col * cw + 3, gy = row * rh + rh * 0.26, gw = cw - 6, gh = rh * 0.70;
      const g = d.createLinearGradient(gx, gy, gx, gy + gh);
      g.addColorStop(0, "#245785");
      g.addColorStop(1, "#3b76ab");
      d.fillStyle = g;
      d.fillRect(gx, gy, gw, gh);
      if (rand() < floorLit) {
        const b = 0.45 + rand() * 0.48;
        e.fillStyle = `rgb(${Math.round(188 * b)},${Math.round(222 * b)},${Math.round(252 * b)})`;
        e.fillRect(gx, gy, gw, gh * 0.65);
      }
    }
  }
  d.fillStyle = "rgba(145, 195, 232, 0.52)";
  for (let col = 0; col < cols; col++) d.fillRect(col * cw, 0, 2.5, S);

  return {
    map: makeTex(dC, { srgb: true, repeat: [2, 3], aniso }),
    emissiveMap: makeTex(eC, { srgb: true, repeat: [2, 3], aniso }),
  };
}

// 5. DOUZONE EULJI TOWER DARK BRONZE HORIZONTAL BANDS (matches wiki_0.jpg right brown tower!)
function createDouzoneBronzeTextures(isMobile, aniso) {
  const S = isMobile ? 512 : 1024;
  const dC = document.createElement("canvas"), eC = document.createElement("canvas");
  dC.width = eC.width = S; dC.height = eC.height = S;
  const d = dC.getContext("2d"), e = eC.getContext("2d");
  const rand = rng(2335);

  d.fillStyle = "#2b1f1a";
  d.fillRect(0, 0, S, S);
  e.fillStyle = "#000000";
  e.fillRect(0, 0, S, S);

  const cols = 10, rows = 8;
  const cw = S / cols, rh = S / rows;
  for (let row = 0; row < rows; row++) {
    const flLit = rand() < 0.50 ? 0.64 : 0.14;
    d.fillStyle = "#3c2c24";
    d.fillRect(0, row * rh, S, rh * 0.42);
    d.fillStyle = "#523d32";
    d.fillRect(0, row * rh + rh * 0.36, S, rh * 0.06);

    for (let col = 0; col < cols; col++) {
      const gx = col * cw + 3, gy = row * rh + rh * 0.44, gw = cw - 6, gh = rh * 0.52;
      d.fillStyle = "#191514";
      d.fillRect(gx, gy, gw, gh);
      if (rand() < flLit) {
        const b = 0.52 + rand() * 0.45;
        e.fillStyle = `rgb(${Math.round(255 * b)},${Math.round(212 * b)},${Math.round(140 * b)})`;
        e.fillRect(gx, gy, gw, gh * 0.78);
      }
    }
  }
  return {
    map: makeTex(dC, { srgb: true, repeat: [2, 2.6], aniso }),
    emissiveMap: makeTex(eC, { srgb: true, repeat: [2, 2.6], aniso }),
  };
}

// 5B. PRESIDENT HOTEL SEOUL PRECAST WHITE RIBBED FACADE + SUBTLE BLUE NIGHT SIDE ACCENT (matches wiki_0.jpg!)
function createPresidentHotelTextures(isMobile, aniso) {
  const S = isMobile ? 512 : 1024;
  const dC = document.createElement("canvas"), eC = document.createElement("canvas");
  dC.width = eC.width = S; dC.height = eC.height = S;
  const d = dC.getContext("2d"), e = eC.getContext("2d");
  const rand = rng(2336);

  // Crisp off-white precast concrete stone cladding (NOT solid box!)
  d.fillStyle = "#dde2e8";
  d.fillRect(0, 0, S, S);
  e.fillStyle = "#000000";
  e.fillRect(0, 0, S, S);

  const cols = 10, rows = 14;
  const cw = S / cols, rh = S / rows;

  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    // Crisp white concrete floor spandrel
    d.fillStyle = "#cfd5dd";
    d.fillRect(0, y, S, rh * 0.34);
    d.fillStyle = "#eceff4";
    d.fillRect(0, y + rh * 0.32, S, 2);

    for (let c = 0; c < cols; c++) {
      // Narrow vertical center atrium glass column at c === 4 & 5, recessed white precast bays elsewhere
      const isCenterGlass = c === 4 || c === 5;
      const gx = c * cw + cw * 0.16;
      const gw = cw * 0.68;
      const gy = y + rh * 0.36;
      const gh = rh * 0.56;

      d.fillStyle = isCenterGlass ? "#283a4e" : "#222c38";
      d.fillRect(gx, gy, gw, gh);

      // Subtle architectural window reflections
      d.fillStyle = isCenterGlass ? "rgba(150,200,245,0.22)" : "rgba(130,155,180,0.16)";
      d.fillRect(gx + 2, gy + 2, gw - 4, gh * 0.45);

      const litChance = isCenterGlass ? 0.55 : 0.26;
      if (rand() < litChance) {
        const b = 0.42 + rand() * 0.5;
        if (isCenterGlass) {
          e.fillStyle = `rgb(${Math.round(145 * b)},${Math.round(205 * b)},${Math.round(255 * b)})`;
        } else {
          e.fillStyle = `rgb(${Math.round(248 * b)},${Math.round(218 * b)},${Math.round(165 * b)})`;
        }
        e.fillRect(gx + 2, gy + 2, gw - 4, gh - 4);
      }
    }
  }

  // Vertical crisp white precast ribs between window columns
  for (let c = 0; c < cols; c++) {
    const x = c * cw;
    const g = d.createLinearGradient(x, 0, x + cw * 0.16, 0);
    g.addColorStop(0, "#eef2f6");
    g.addColorStop(0.7, "#d6dce4");
    g.addColorStop(1, "#9aa3b0");
    d.fillStyle = g;
    d.fillRect(x, 0, cw * 0.16, S);
  }

  // Signature subtle cyan-blue architectural floodlight wash along the right/east flank stripe (matches wiki_0.jpg!)
  const blueWash = e.createLinearGradient(S * 0.58, 0, S, 0);
  blueWash.addColorStop(0, "rgba(0,0,0,0)");
  blueWash.addColorStop(0.55, "rgba(45, 130, 235, 0.24)");
  blueWash.addColorStop(1, "rgba(75, 175, 255, 0.42)");
  e.fillStyle = blueWash;
  e.fillRect(S * 0.58, 0, S * 0.42, S);

  return {
    map: makeTex(dC, { srgb: true, repeat: [1.5, 2.2], aniso }),
    emissiveMap: makeTex(eC, { srgb: true, repeat: [1.5, 2.2], aniso }),
  };
}

// 6. LOTTE DEPARTMENT STORE MAIN BRANCH CREAM LIMESTONE + DELICATE CRYSTALLINE SNOWFLAKES (wiki_0.jpg left!)
function drawCrystallineSnowflake(ctx, cx, cy, rad, lw) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineWidth = lw;
  for (let a = 0; a < 6; a++) {
    const ang = (a * Math.PI) / 3;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + ca * rad, cy + sa * rad);
    ctx.stroke();

    // Two delicate V-branches on each arm for real crystalline snowflake silhouette (not a plain asterisk!)
    for (const frac of [0.46, 0.74]) {
      const bx = cx + ca * rad * frac;
      const by = cy + sa * rad * frac;
      const bLen = rad * (frac < 0.6 ? 0.30 : 0.20);
      for (const side of [-1, 1]) {
        const bAng = ang + side * 0.62;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(bAng) * bLen, by + Math.sin(bAng) * bLen);
        ctx.stroke();
      }
    }
  }
  ctx.beginPath();
  ctx.arc(cx, cy, rad * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function createLotteDeptTextures(isMobile, isHoliday, aniso) {
  const S = isMobile ? 512 : 1024;
  const dC = document.createElement("canvas"), eC = document.createElement("canvas");
  dC.width = eC.width = S; dC.height = eC.height = S;
  const d = dC.getContext("2d"), e = eC.getContext("2d");

  // Warm ivory-cream neoclassical limestone facade
  d.fillStyle = "#dbd2c4";
  d.fillRect(0, 0, S, S);
  e.fillStyle = "#000000";
  e.fillRect(0, 0, S, S);

  // Subtle horizontal stone ashlar courses
  const rows = 8;
  const rh = S / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    d.fillStyle = r === 0 ? "#c3b6a2" : "#cec2b0";
    d.fillRect(0, y, S, rh * 0.30);
    d.fillStyle = "#efe7db";
    d.fillRect(0, y + rh * 0.29, S, 3);

    // Soft warm champagne architectural cornice glow
    e.fillStyle = "rgba(255, 224, 175, 0.14)";
    e.fillRect(0, y + rh * 0.27, S, 4);

    // Refined neoclassical limestone pilasters & boutique display bays
    const cols = 8, cw = S / cols;
    for (let c = 0; c < cols; c++) {
      d.fillStyle = "#d6cbb9";
      d.fillRect(c * cw, y, cw * 0.30, rh);
      d.fillStyle = "#bfb29e";
      d.fillRect(c * cw + cw * 0.27, y, 2, rh);

      // Lower 2 retail floors have warm glowing luxury display windows; upper floors are tasteful cream-stone bays
      const isRetail = r >= 6;
      const isCrownBand = r === 0;
      const gx = c * cw + cw * 0.32, gy = y + rh * 0.36, gw = cw * 0.62, gh = rh * 0.56;
      d.fillStyle = isRetail ? "#423526" : (isCrownBand ? "#2c343e" : "#444a52");
      d.fillRect(gx, gy, gw, gh);
      e.fillStyle = isRetail
        ? "rgba(255, 206, 138, 0.68)"
        : (isCrownBand ? "rgba(255, 230, 185, 0.34)" : "rgba(255, 224, 175, 0.14)");
      e.fillRect(gx + 2, gy + 2, gw - 4, gh - 4);
    }
  }

  // Winter / Holiday season: varied delicate crystalline Lotte Dept Store snowflakes (sparse & artistic, NOT grid!)
  if (isHoliday) {
    const flakes = [
      [0.18, 0.22, 0.068],
      [0.44, 0.17, 0.042],
      [0.74, 0.26, 0.075],
      [0.31, 0.45, 0.052],
      [0.86, 0.48, 0.046],
      [0.58, 0.56, 0.064],
      [0.14, 0.64, 0.044],
    ];
    for (const [fx, fy, fr] of flakes) {
      const cx = fx * S, cy = fy * S, rad = fr * S;
      d.strokeStyle = "rgba(255, 252, 244, 0.88)";
      d.fillStyle = "rgba(255, 252, 244, 0.92)";
      drawCrystallineSnowflake(d, cx, cy, rad, Math.max(1.5, S / 340));

      e.save();
      e.strokeStyle = "#fff4d2";
      e.fillStyle = "#fff8e4";
      e.shadowColor = "#fbbf24";
      e.shadowBlur = 10;
      drawCrystallineSnowflake(e, cx, cy, rad, Math.max(1.6, S / 320));
      e.restore();
    }
  }

  // Larger architectural scale repeat so snowflakes appear naturally spaced across the 54m facade
  return {
    map: makeTex(dC, { srgb: true, repeat: [1, 1], aniso }),
    emissiveMap: makeTex(eC, { srgb: true, repeat: [1, 1], aniso }),
  };
}

// 7. AIRY WINTER FAIRY-LIT BRANCHING TREE TEXTURE (delicate sparkling branches, NOT solid whiteout blobs!)
function createHolidayFairyTreeTextures(isMobile, aniso) {
  const S = isMobile ? 256 : 512;
  const dC = document.createElement("canvas"), eC = document.createElement("canvas");
  dC.width = eC.width = S; dC.height = eC.height = S;
  const d = dC.getContext("2d"), e = eC.getContext("2d");
  const rand = rng(1225);

  d.clearRect(0, 0, S, S);
  e.fillStyle = "#000000";
  e.fillRect(0, 0, S, S);

  // Recursive graceful Korean zelkova bare winter boughs + pinpoint warm champagne-gold LEDs along branches!
  function drawBranch(x, y, len, ang, width, depth) {
    const x2 = x + Math.cos(ang) * len;
    const y2 = y + Math.sin(ang) * len;

    // Dark winter bark branch in diffuse canvas (carries alpha mask!)
    d.strokeStyle = depth <= 2 ? "#3a2e25" : "#4f3f30";
    d.lineWidth = width;
    d.lineCap = "round";
    d.beginPath();
    d.moveTo(x, y);
    d.lineTo(x2, y2);
    d.stroke();

    // Subtle warm LED wire beads wrapped along the twig in BOTH diffuse (gives crisp alpha!) and emissiveMap!
    const steps = Math.max(3, Math.floor(len / (S * 0.022)));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const lx = x + (x2 - x) * t + (rand() - 0.5) * width * 0.9;
      const ly = y + (y2 - y) * t + (rand() - 0.5) * width * 0.9;
      const dotR = Math.max(1.4, (depth >= 2 ? 2.6 : 1.9) * (S / 512));

      // Warm champagne micro-bulb
      const bright = 0.65 + rand() * 0.35;
      const r = Math.round(255 * bright);
      const g = Math.round((205 + rand() * 32) * bright);
      const b = Math.round((115 + rand() * 45) * bright);

      d.fillStyle = `rgba(${r},${g},${b},0.92)`;
      d.beginPath();
      d.arc(lx, ly, dotR, 0, Math.PI * 2);
      d.fill();

      e.fillStyle = `rgb(${r},${g},${b})`;
      e.beginPath();
      e.arc(lx, ly, dotR * 1.15, 0, Math.PI * 2);
      e.fill();
    }

    if (depth >= 4 || len < S * 0.045) return;
    const kids = depth === 0 ? 4 : (depth < 3 ? 3 : 2);
    for (let k = 0; k < kids; k++) {
      const spread = (k / Math.max(1, kids - 1) - 0.5) * (depth === 0 ? 1.55 : 1.05);
      const childAng = ang + spread + (rand() - 0.5) * 0.25;
      const childLen = len * (0.58 + rand() * 0.20);
      drawBranch(x2, y2, childLen, childAng, Math.max(1.2, width * 0.62), depth + 1);
    }
  }

  // Start trunk crown base at bottom-center of card
  drawBranch(S * 0.5, S * 0.94, S * 0.24, -Math.PI * 0.5, S * 0.028, 0);

  return {
    map: makeTex(dC, { srgb: true, clamp: true, aniso }),
    emissiveMap: makeTex(eC, { srgb: true, clamp: true, aniso }),
  };
}

// Helper: Extrude a real OSM flat polygon cleanly on terrain
function extrudeOsmFootprint(flatPts, baseY, height, matSide, matTop, uvScale = 0.025) {
  const shape = new THREE.Shape();
  for (let i = 0; i < flatPts.length; i += 2) {
    const x = flatPts[i], z = flatPts[i + 1];
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(norm.getX(i)), ny = Math.abs(norm.getY(i));
    if (ny > 0.5) {
      uv.setXY(i, pos.getX(i) * 0.04, pos.getZ(i) * 0.04);
    } else if (nx > 0.5) {
      uv.setXY(i, pos.getZ(i) * uvScale, pos.getY(i) * uvScale);
    } else {
      uv.setXY(i, pos.getX(i) * uvScale, pos.getY(i) * uvScale);
    }
  }
  uv.needsUpdate = true;

  const mesh = new THREE.Mesh(geo, [matTop, matSide]);
  mesh.position.y = baseY;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Helper: Build a 2-draw-call Lotte Tower shaft (group 0 = E/W/Top flankMat, group 1 = N/S pinstripeMat)
// Replaces Three.js 6-material BoxGeometry array (which wastes 6 draw calls + 6 shadow draw calls per tower!)
function buildTwoGroupShaftGeo(w, h, d) {
  const raw = new THREE.BoxGeometry(w, h, d);
  // BoxGeometry face order: 0:+X(E), 1:-X(W), 2:+Y(Top), 3:-Y(Bot), 4:+Z(S), 5:-Z(N)
  // Each face has 6 indices (36 total). Faces 0,1,2,3 are indices 0..23 -> mat 0 (flankMat).
  // Faces 4,5 are indices 24..35 -> mat 1 (pinstripeMat).
  raw.clearGroups();
  raw.addGroup(0, 24, 0);
  raw.addGroup(24, 12, 1);
  return raw;
}

// Helper: Sculpted Lotte Hotel twin pinstriped tower (2-group shaft + Executive Lounge neck + single-mat dark louvered crown!)
function buildLottePinstripedTower(group, {
  cx, cz, width, depth, baseY, height, crownH = 14.5, yaw = 0,
  pinstripeMat, flankMat, loungeMat, crownMat, signMat, showSignsOn = ["N", "E"],
}) {
  const tg = new THREE.Group();
  tg.position.set(cx, baseY, cz);
  tg.rotation.y = yaw;

  const loungeH = 3.2;
  const shaftH = height - crownH - loungeH;

  const shaft = new THREE.Mesh(
    buildTwoGroupShaftGeo(width, shaftH, depth),
    [flankMat, pinstripeMat]
  );
  shaft.position.y = shaftH * 0.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  tg.add(shaft);

  // Warm-lit Executive Lounge top-floor gallery band right under the crown (iconic wiki_0.jpg cue!)
  const lounge = new THREE.Mesh(
    buildTwoGroupShaftGeo(width + 0.14, loungeH, depth + 0.14),
    [flankMat, loungeMat]
  );
  lounge.position.y = shaftH + loungeH * 0.5;
  tg.add(lounge);

  // Single-material dark louvered mechanical crown + rooftop mechanical core merged into 1 draw call!
  const crownGeo = new THREE.BoxGeometry(width + 0.35, crownH, depth + 0.35);
  crownGeo.translate(0, shaftH + loungeH + crownH * 0.5, 0);
  const mechGeo = new THREE.BoxGeometry(width * 0.52, 4.2, depth * 0.55);
  mechGeo.translate(0, height + 2.1, 0);
  const mergedCrown = mergeGeometries([crownGeo, mechGeo], false);
  const crownMesh = new THREE.Mesh(mergedCrown, crownMat);
  crownMesh.castShadow = true;
  tg.add(crownMesh);

  // Crisp subtle white architectural cornice frame molding right below dark crown
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.85, 0.85, depth + 0.85),
    flankMat
  );
  trim.position.y = shaftH + loungeH + 0.42;
  tg.add(trim);

  // Transparent-cutout crisp glowing white rooftop "LOTTE HOTEL" lettering mounted flush on the dark crown!
  if (signMat) {
    const sw = Math.min(width * 0.68, 30);
    const sh = sw * 0.19;
    const sy = shaftH + loungeH + crownH * 0.56;
    if (showSignsOn.includes("N")) {
      const sN = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), signMat);
      sN.position.set(0, sy, -(depth * 0.5 + 0.32));
      sN.rotation.y = Math.PI;
      tg.add(sN);
    }
    if (showSignsOn.includes("E")) {
      const swE = Math.min(depth * 0.78, 22);
      const sE = new THREE.Mesh(new THREE.PlaneGeometry(swE, swE * 0.2), signMat);
      sE.position.set(width * 0.5 + 0.32, sy, 0);
      sE.rotation.y = Math.PI / 2;
      tg.add(sE);
    }
    if (showSignsOn.includes("S")) {
      const sS = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), signMat);
      sS.position.set(0, sy, depth * 0.5 + 0.32);
      tg.add(sS);
    }
  }

  group.add(tg);
}

export function buildLotteHeroLandmarks(scene, mapRt, texKit, { isMobile = false, isHoliday = false } = {}) {
  const aniso = isMobile ? 2 : 8;
  const g = new THREE.Group();
  g.name = "LotteTownHeroLandmarks";

  const lottePin = createLottePinstripeTextures(isMobile, aniso);
  const flankTex = createLotteFlankTexture(isMobile, aniso);
  const crownTex = createLotteCrownTexture(isMobile, aniso);
  const loungeTex = createExecutiveLoungeTextures(isMobile, aniso);
  const sandstoneTex = createSandstonePodiumTextures(isMobile, aniso);
  const lobbyTex = createHotelLobbyFacadeTextures(isMobile, aniso);
  const soffitTex = createCanopySoffitTextures(isMobile, aniso);
  const hanaTex = createHanaBlueCurtainTextures(isMobile, aniso);
  const douzoneTex = createDouzoneBronzeTextures(isMobile, aniso);
  const presTex = createPresidentHotelTextures(isMobile, aniso);
  const deptTex = createLotteDeptTextures(isMobile, isHoliday, aniso);

  const pinstripeMat = new THREE.MeshStandardMaterial({
    map: lottePin.map,
    roughnessMap: lottePin.roughnessMap,
    emissive: 0xffffff,
    emissiveMap: lottePin.emissiveMap,
    emissiveIntensity: 0.2,
    roughness: 0.72,
    metalness: 0.18,
  });
  const flankMat = new THREE.MeshStandardMaterial({ map: flankTex, roughness: 0.78, metalness: 0.08 });
  const crownMat = new THREE.MeshStandardMaterial({ map: crownTex, roughness: 0.46, metalness: 0.32 });
  const loungeMat = new THREE.MeshStandardMaterial({
    map: loungeTex.map, emissive: 0xffffff, emissiveMap: loungeTex.emissiveMap, emissiveIntensity: 0.35, roughness: 0.35, metalness: 0.22,
  });
  const roofMat = new THREE.MeshStandardMaterial({ map: texKit.roof.map, color: 0x626770, roughness: 0.9 });
  const sandstoneMat = new THREE.MeshStandardMaterial({
    map: sandstoneTex.map, emissive: 0xffffff, emissiveMap: sandstoneTex.emissiveMap, emissiveIntensity: 0.15, roughness: 0.78, metalness: 0.04,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x241f1a, roughness: 0.28, metalness: 0.78 });
  const lobbyGlassMat = new THREE.MeshStandardMaterial({
    map: lobbyTex.map,
    emissive: 0xffffff,
    emissiveMap: lobbyTex.emissiveMap,
    emissiveIntensity: 0.25,
    roughness: 0.14,
    metalness: 0.42,
  });
  const canopySoffitMat = new THREE.MeshStandardMaterial({
    map: soffitTex.map,
    emissive: 0xffffff,
    emissiveMap: soffitTex.emissiveMap,
    emissiveIntensity: 0.3,
    roughness: 0.36,
    metalness: 0.55,
  });

  // Transparent-cutout illuminated landmark lettering (zero pasted rectangle borders!)
  const lotteSignMat = new THREE.MeshBasicMaterial({
    map: createSignTexture("LOTTE HOTEL", { fg: "#ffffff", accent: "#dbeafe", fontPx: 92 }),
    transparent: true,
    alphaTest: 0.06,
    depthWrite: false,
  });
  const lotteDeptLogoMat = new THREE.MeshBasicMaterial({
    map: createSignTexture("LOTTE", { w: 512, h: 160, fg: "#dc2626", accent: "#fecaca", stroke: "#ffffff", fontPx: 96 }),
    transparent: true,
    alphaTest: 0.06,
    depthWrite: false,
  });
  const hanaSignMat = new THREE.MeshBasicMaterial({
    map: createSignTexture("하나은행  Hana Bank", { w: 1024, h: 160, fg: "#ffffff", accent: "#bae6fd", fontPx: 76 }),
    transparent: true,
    alphaTest: 0.06,
    depthWrite: false,
  });
  const presSignMat = new THREE.MeshBasicMaterial({
    map: createSignTexture("프레지던트호텔", { w: 192, h: 900, fg: "#ef4444", accent: "#fca5a5", stroke: "#ffffff", fontPx: 82, vertical: true }),
    transparent: true,
    alphaTest: 0.06,
    depthWrite: false,
  });

  const baseHotelY = mapRt.groundY(-20, 0) - 1.2;

  // =========================================================================
  // 1. THE GRAND LOTTE SEOUL (롯데호텔서울) — True Stepped Massing!
  //    Low 4-story warm sandstone podium along Euljiro + Twin 149m / 137m Pinstriped Towers cleanly stepped behind!
  // =========================================================================

  // A. Low 4-Story Warm Sandstone Podium spanning the Euljiro forecourt (single material = 1 draw call!)
  const podium = new THREE.Mesh(new THREE.BoxGeometry(126, 17.5, 49), sandstoneMat);
  podium.position.set(-34, baseHotelY + 8.75, -3.0); // spans x=[-97..+29], z=[-27.5..+21.5]
  podium.castShadow = true;
  podium.receiveShadow = true;
  g.add(podium);

  // Detailed 5-star ground-floor glass lobby showcase along the north podium facade (NO flat tan rectangle!)
  const lobbyGlass = new THREE.Mesh(new THREE.PlaneGeometry(98, 5.4), lobbyGlassMat);
  lobbyGlass.position.set(-32, baseHotelY + 3.45, -27.62);
  lobbyGlass.rotation.y = Math.PI;
  g.add(lobbyGlass);

  // Sculpted Dark-Bronze Cantilevered Porte-Cochère Canopies (merged into 1 bronze mesh + 1 soffit mesh = 2 draw calls!)
  const bronzeParts = [];
  const soffitParts = [];
  for (const [cx, cw] of [[-10, 28], [-68, 22]]) {
    const cy = mapRt.groundY(cx, -32);
    // Main stepped bronze overhang roof (cantilevered gracefully over driveway)
    const roofPlate = new THREE.BoxGeometry(cw, 0.72, 9.0);
    roofPlate.translate(cx, cy + 5.15, -31.8);
    bronzeParts.push(roofPlate);

    // Sculpted upper beveled dark-bronze fascia crown (matches wiki_1.jpg curved stepped lip!)
    const fascia = new THREE.BoxGeometry(cw + 0.7, 0.44, 9.6);
    fascia.translate(cx, cy + 5.65, -31.8);
    bronzeParts.push(fascia);

    // Lower bronze trim edge framing the recessed coffered ceiling
    const lowerLip = new THREE.BoxGeometry(cw - 0.4, 0.22, 8.6);
    lowerLip.translate(cx, cy + 4.72, -31.8);
    bronzeParts.push(lowerLip);

    // Slim dark bronze piers neatly recessed near inner bay (NEVER blocking the driveway camera sightline!)
    for (const dx of [-cw * 0.44, cw * 0.44]) {
      const col = new THREE.CylinderGeometry(0.24, 0.28, 4.9, 10);
      col.translate(cx + dx, cy + 2.45, -32.2);
      bronzeParts.push(col);
    }

    // Dark-bronze coffered soffit ceiling dotted with small recessed warm downlights
    const sof = new THREE.PlaneGeometry(cw - 1.0, 8.2);
    sof.rotateX(Math.PI / 2); // face downward (-Y)
    sof.translate(cx, cy + 4.60, -31.8);
    soffitParts.push(sof);
  }
  const mergedBronze = new THREE.Mesh(mergeGeometries(bronzeParts, false), bronzeMat);
  mergedBronze.castShadow = true;
  mergedBronze.receiveShadow = true;
  g.add(mergedBronze);

  const mergedSoffit = new THREE.Mesh(mergeGeometries(soffitParts, false), canopySoffitMat);
  g.add(mergedSoffit);

  // Entrance brass fascia sign "THE GRAND LOTTE · LOTTE HOTEL SEOUL" flush on Porte-Cochère front edge
  const entrSignTex = createSignTexture("THE GRAND LOTTE · LOTTE HOTEL SEOUL", {
    w: 1024, h: 128, bg: "#1c1712", fg: "#f6d99a", accent: "#fbbf24", fontPx: 42,
  });
  const entrSign = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 1.55), new THREE.MeshBasicMaterial({ map: entrSignTex }));
  entrSign.position.set(-10, mapRt.groundY(-10, -36) + 5.55, -36.65);
  entrSign.rotation.y = Math.PI;
  g.add(entrSign);

  // B. Main Tower (본관, East, 38F, 149m) — iconic vertical pinstripes + Executive Lounge neck + dark crown + "LOTTE HOTEL"!
  buildLottePinstripedTower(g, {
    cx: -10, cz: 5.5, width: 66, depth: 26,
    baseY: baseHotelY + 17.0, height: 132, crownH: 14.5, yaw: 0.0,
    pinstripeMat, flankMat, loungeMat, crownMat, signMat: lotteSignMat,
    showSignsOn: ["N", "E", "S"],
  });

  // C. Executive Tower (이그제큐티브 타워 / 신관, West, 35F, 137m) — stepped cleanly behind the warm sandstone podium!
  buildLottePinstripedTower(g, {
    cx: -72, cz: -2.5, width: 44, depth: 26,
    baseY: baseHotelY + 17.0, height: 120, crownH: 13.5, yaw: 0.0,
    pinstripeMat, flankMat, loungeMat, crownMat, signMat: lotteSignMat,
    showSignsOn: ["N", "S"],
  });

  // =========================================================================
  // 2. LOTTE DEPARTMENT STORE MAIN BRANCH (롯데백화점 본점, 14F, 54m)
  // =========================================================================
  const deptB = mapRt.raw.buildings.find((b) => b.id === 233592424);
  const deptMat = new THREE.MeshStandardMaterial({
    map: deptTex.map,
    emissive: 0xffffff,
    emissiveMap: deptTex.emissiveMap,
    emissiveIntensity: 0.25,
    roughness: 0.68,
    metalness: 0.08,
  });
  if (deptB) {
    const deptMesh = extrudeOsmFootprint(deptB.o, deptB.y - 1.6, 54.0, deptMat, roofMat, 0.018);
    g.add(deptMesh);

    // Transparent-cutout iconic red/white "LOTTE" corner emblems flush on facade (wiki_0.jpg!)
    const logoN = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 4.5), lotteDeptLogoMat);
    logoN.position.set(78, deptB.y + 46.5, -16.45);
    logoN.rotation.y = Math.PI;
    g.add(logoN);

    const logoE = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 4.5), lotteDeptLogoMat);
    logoE.position.set(104.2, deptB.y + 46.5, 10);
    logoE.rotation.y = Math.PI / 2;
    g.add(logoE);

    // Illuminated Winter / Seasonal Media Facade on north wall facing Euljiro 1-ga
    const mediaMat = new THREE.MeshStandardMaterial({
      map: texKit.mediaFacade, emissive: 0xffffff, emissiveMap: texKit.mediaFacade, emissiveIntensity: 0.4, roughness: 0.25,
    });
    const mediaPanel = new THREE.Mesh(new THREE.PlaneGeometry(32, 14), mediaMat);
    mediaPanel.position.set(58, deptB.y + 23.5, -16.45);
    mediaPanel.rotation.y = Math.PI;
    g.add(mediaPanel);
    g.userData.mediaMat = mediaMat;
  }

  // =========================================================================
  // 3. REAL PHOTO-ACCURATE NEIGHBORS ACROSS EULJIRO (wiki_0.jpg & wiki_1.jpg)
  // =========================================================================

  // A. Hana Bank HQ (하나은행 본점, 110m — cobalt-blue glass curtain wall + flush white rooftop signage!)
  const hanaB = mapRt.raw.buildings.find((b) => b.id === 223165015);
  const hanaMat = new THREE.MeshStandardMaterial({
    map: hanaTex.map, emissive: 0xffffff, emissiveMap: hanaTex.emissiveMap, emissiveIntensity: 0.25, roughness: 0.18, metalness: 0.45,
  });
  if (hanaB) {
    g.add(extrudeOsmFootprint(hanaB.o, hanaB.y - 1.6, 110, hanaMat, roofMat, 0.025));
    // Flush on South wall (z = -107.2) facing Lotte Hotel & Euljiro!
    const hsS = new THREE.Mesh(new THREE.PlaneGeometry(24, 3.8), hanaSignMat);
    hsS.position.set(71.5, hanaB.y + 103.5, -106.8);
    g.add(hsS);
    // Flush on West wall (x = 56.4) facing Porte-Cochère (matches wiki_1.jpg!)
    const hsW = new THREE.Mesh(new THREE.PlaneGeometry(24, 3.8), hanaSignMat);
    hsW.position.set(56.0, hanaB.y + 103.5, -126.0);
    hsW.rotation.y = -Math.PI / 2;
    g.add(hsW);
  }

  // B. DOUZONE Eulji Tower (더존을지타워, 72m — rich dark bronze horizontal-band corporate tower!)
  const dzB = mapRt.raw.buildings.find((b) => b.id === 233593621);
  const dzMat = new THREE.MeshStandardMaterial({
    map: douzoneTex.map, emissive: 0xffffff, emissiveMap: douzoneTex.emissiveMap, emissiveIntensity: 0.25, roughness: 0.42, metalness: 0.32,
  });
  if (dzB) {
    g.add(extrudeOsmFootprint(dzB.o, dzB.y - 1.6, 72, dzMat, roofMat, 0.028));
  }

  // C. President Hotel (프레지던트호텔, 90m — precast white ribbed hotel facade + subtle blue side wash + flush vertical red sign!)
  const presB = mapRt.raw.buildings.find((b) => b.id === 233593644);
  const presMat = new THREE.MeshStandardMaterial({
    map: presTex.map,
    emissive: 0xffffff,
    emissiveMap: presTex.emissiveMap,
    emissiveIntensity: 0.15,
    roughness: 0.56,
    metalness: 0.14,
  });
  if (presB) {
    g.add(extrudeOsmFootprint(presB.o, presB.y - 1.6, 90, presMat, roofMat, 0.022));
    // Flush on East wall (x = -121.6) cleanly OUTSIDE polygon so it shines toward Euljiro 1-ga (wiki_0.jpg!)
    const ps = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 19.5), presSignMat);
    ps.position.set(-121.1, presB.y + 66, -50.5);
    ps.rotation.y = Math.PI / 2;
    g.add(ps);
  }

  // =========================================================================
  // 4. REALISTIC LOTTE FORECOURT PINE GARDEN, MERGED STEPPED BASALT FOUNTAIN & AIRY FAIRY-LIT TREE PROMENADE
  // =========================================================================
  const fountain = buildTastefulPineFountain(g, mapRt, texKit);
  const goldenTrees = buildLotteGoldenAvenue(g, mapRt, texKit, isHoliday, isMobile, aniso);

  scene.add(g);

  return {
    waterfallPos: fountain.position,
    update(dt, snap) {
      const hPow = snap.rhythm.hotelFacadePower;
      const oPow = snap.rhythm.officeWindowPower;
      const rPow = snap.rhythm.retailSignPower;
      const night = snap.rhythm.darkness;

      pinstripeMat.emissiveIntensity = 0.08 + hPow * 1.15;
      loungeMat.emissiveIntensity = 0.12 + hPow * 1.10;
      sandstoneMat.emissiveIntensity = 0.05 + hPow * 0.72;
      deptMat.emissiveIntensity = 0.08 + rPow * (isHoliday ? 1.05 : 0.75);
      hanaMat.emissiveIntensity = 0.06 + oPow * 1.05;
      dzMat.emissiveIntensity = 0.06 + oPow * 1.12;
      presMat.emissiveIntensity = 0.06 + night * 0.85; // crisp precast windows + subtle cyan-blue edge glow!
      lobbyGlassMat.emissiveIntensity = 0.10 + hPow * 0.62; // warm interior lobby + chandeliers, ZERO nuclear blowout!
      canopySoffitMat.emissiveIntensity = 0.14 + hPow * 0.82; // dark coffered ceiling with crisp recessed downlights!
      if (g.userData.mediaMat) {
        g.userData.mediaMat.emissiveIntensity = (0.14 + rPow * 0.85) * (isHoliday ? 1.15 : 0.85);
      }

      fountain.update(dt, snap);
      goldenTrees.update(snap);
    },
  };
}

// Tasteful low stepped granite water garden (merged into 1 basalt mesh!) + granite monument plaque
function buildTastefulPineFountain(parent, mapRt, texKit) {
  const fx = 6.0, fz = -41.5;
  const fy = mapRt.groundY(fx, fz);
  const fg = new THREE.Group();
  fg.position.set(fx, fy, fz);

  const basaltMat = new THREE.MeshStandardMaterial({ map: texKit.plaza.map, color: 0x3b4048, roughness: 0.42, metalness: 0.15 });
  const basaltGeos = [];

  const rim = new THREE.BoxGeometry(16.0, 0.52, 7.4);
  rim.translate(0, 0.26, 0);
  basaltGeos.push(rim);

  for (const [w, h, d, y] of [
    [11.0, 0.55, 4.0, 0.68],
    [8.4, 0.55, 2.6, 1.15],
    [5.8, 0.50, 1.4, 1.62],
  ]) {
    const st = new THREE.BoxGeometry(w, h, d);
    st.translate(0, y, 0);
    basaltGeos.push(st);
  }
  // Roadside granite hotel monument body merged into the same single basalt draw call!
  const monBody = new THREE.BoxGeometry(3.8, 1.45, 0.42);
  monBody.translate(11.5, 0.75, -2.0);
  basaltGeos.push(monBody);

  const mergedBasalt = new THREE.Mesh(mergeGeometries(basaltGeos, false), basaltMat);
  mergedBasalt.castShadow = true;
  mergedBasalt.receiveShadow = true;
  fg.add(mergedBasalt);

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x164a62, roughness: 0.08, metalness: 0.35, emissive: 0x0a2c3e, emissiveIntensity: 0.22,
  });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(15.0, 6.4), waterMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.55;
  fg.add(pool);

  // Subtle warm underwater step accent
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xd9a85c });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.06, 4.12), glowMat);
  strip.position.y = 0.56;
  fg.add(strip);

  // Flush front monument plaque lettering
  const monTex = createSignTexture("THE GRAND LOTTE SEOUL", {
    w: 512, h: 192, bg: "#1c1f24", fg: "#f6d89c", accent: "#fbbf24", fontPx: 38,
  });
  const monFace = new THREE.Mesh(new THREE.PlaneGeometry(3.65, 1.32), new THREE.MeshBasicMaterial({ map: monTex }));
  monFace.position.set(11.5, 0.75, -2.23);
  monFace.rotation.y = Math.PI;
  fg.add(monFace);

  parent.add(fg);

  return {
    position: new THREE.Vector3(fx, fy, fz),
    update(dt, snap) {
      void dt;
      const p = snap.rhythm.hotelFacadePower;
      waterMat.emissiveIntensity = 0.14 + p * 0.38;
      glowMat.color.setRGB(0.55 + p * 0.55, 0.42 + p * 0.42, 0.22 + p * 0.22);
    },
  };
}

// Iconic sparkling fairy-lit branching tree promenade along Lotte Hotel & Lotte Dept Euljiro frontage (wiki_0.jpg!)
function buildLotteGoldenAvenue(parent, mapRt, texKit, isHoliday, isMobile, aniso) {
  const spots = [];
  for (let x = -84; x <= 96; x += (isMobile ? 12 : 9)) {
    if (x > -24 && x < -14) continue;
    if (x > 20 && x < 30) continue;
    spots.push([x, x > 32 ? -24 : -53]);
  }
  for (const [x, z] of [[-46, -42], [-34, -42], [24, -42], [38, -36], [56, -34], [74, -34], [92, -32]]) {
    spots.push([x, z]);
  }

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b312a, roughness: 0.9 });
  const fairyTex = isHoliday ? createHolidayFairyTreeTextures(isMobile, aniso) : null;
  const canopyMat = new THREE.MeshStandardMaterial({
    map: isHoliday ? fairyTex.map : texKit.foliage.map,
    color: isHoliday ? 0xffffff : 0x2f5a38,
    emissive: isHoliday ? 0xffd280 : 0x000000,
    emissiveMap: isHoliday ? fairyTex.emissiveMap : null,
    emissiveIntensity: 0.0,
    alphaTest: isHoliday ? 0.18 : 0.30,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });

  const trunkGeo = new THREE.CylinderGeometry(0.11, 0.19, 3.0, 6);
  trunkGeo.translate(0, 1.5, 0);

  // Crossed multi-plane organic crown
  const planes = [
    [0, 0, 0, 0, 0, 1.0],
    [0, 0.22, 0, 0, Math.PI / 3, 0.95],
    [0, -0.14, 0, 0, (2 * Math.PI) / 3, 0.95],
  ];
  const pos = [], norm = [], uv = [], idx = [];
  let vc = 0;
  const tmpM = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), v = new THREE.Vector3();
  for (const [ox, oy, oz, rx, ry, sc] of planes) {
    eu.set(rx, ry, 0); q.setFromEuler(eu);
    tmpM.compose(new THREE.Vector3(ox, oy, oz), q, new THREE.Vector3(sc, sc, sc));
    const hw = 2.35, hh = 2.25;
    for (const [px, py, pz, u, vv] of [[-hw, -hh, 0, 0, 0], [hw, -hh, 0, 1, 0], [hw, hh, 0, 1, 1], [-hw, hh, 0, 0, 1]]) {
      v.set(px, py, pz).applyMatrix4(tmpM);
      pos.push(v.x, v.y, v.z); norm.push(0, 1, 0); uv.push(u, vv);
    }
    idx.push(vc, vc + 1, vc + 2, vc, vc + 2, vc + 3);
    vc += 4;
  }
  const crownGeo = new THREE.BufferGeometry();
  crownGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  crownGeo.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  crownGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  crownGeo.setIndex(idx);

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
  const crowns = new THREE.InstancedMesh(crownGeo, canopyMat, spots.length);
  const dummy = new THREE.Object3D();

  spots.forEach(([x, z], i) => {
    const gy = mapRt.groundY(x, z);
    const sc = 0.92 + (i % 4) * 0.11;
    dummy.position.set(x, gy - 0.1, z);
    dummy.rotation.set(0, i * 1.17, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, gy + 3.6 * sc, z);
    dummy.scale.set(sc * 1.15, sc * 1.05, sc * 1.15);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  parent.add(trunks, crowns);

  return {
    update(snap) {
      if (isHoliday) {
        // Refined golden-champagne fairy lights along bare branches (sparkles cleanly with ZERO whiteout!)
        const p = snap.rhythm.hotelFacadePower;
        canopyMat.emissiveIntensity = p * 0.72;
      } else {
        canopyMat.emissiveIntensity = 0;
        canopyMat.color.setHex(snap.season.foliagePrimary);
      }
    },
  };
}
