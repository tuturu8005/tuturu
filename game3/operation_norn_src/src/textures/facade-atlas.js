// OPERATION NORN — Stage 2 / Procedural Seoul Architectural Facade Atlas
// Builds 8 distinct Seoul CBD architectural facade tiles in a 4x2 atlas (Diffuse + Roughness + Emissive)
// Zero solid-color boxes: every tile has mullions, spandrels, recessed interiors, curtains/blinds, and night lights.
import * as THREE from "three";

export const FACADE_COLS = 4;
export const FACADE_ROWS = 2;

// Tile indices (col + row * 4)
export const FACADE_ID = {
  LOTTE_MAIN: 0,    // Warm champagne limestone & bronze hotel bays (Lotte Hotel Main)
  LOTTE_EXEC: 1,    // Dark granite vertical fins & luxury suite glass (Executive / Westin / Luxury)
  OFFICE_GLASS: 2,  // Blue-silver curtain wall (Hana Bank HQ / DOUZONE / Ferrum / SKT)
  OFFICE_STONE: 3,  // Classic cream-gray granite corporate tower (President / Euljiro offices)
  DEPT_RETAIL: 4,   // Classical limestone pilasters + boutique glow (Lotte Dept / Avenuel)
  SEOUL_SHOP: 5,    // Myeongdong / Euljiro commercial mid-rise tile + storefront glass
  HERITAGE: 6,      // Hwangudan traditional Korean crimson columns + dancheong + hanji lattice
  MODERN_DARK: 7,   // Charcoal architectural curtain wall & louvered concrete/parking
};

// World meters covered by one full tile repetition (width x height)
export const FACADE_WORLD_SPAN = [
  [14, 16], // LOTTE_MAIN (4 bays x 4 floors)
  [14, 16], // LOTTE_EXEC
  [16, 16], // OFFICE_GLASS
  [14, 15], // OFFICE_STONE
  [16, 18], // DEPT_RETAIL
  [12, 14], // SEOUL_SHOP
  [10, 10], // HERITAGE
  [14, 15], // MODERN_DARK
];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawInteriorWindow(dCtx, rCtx, eCtx, x, y, w, h, rand, opts) {
  const {
    glassTop = "#22344c",
    glassBot = "#3a5574",
    litProb = 0.48,
    warmColor = [255, 214, 150],
    coolColor = [195, 224, 255],
    warmBias = 0.65,
    curtain = false,
    officeCeiling = false,
    roughVal = 36,
  } = opts;

  // Recessed frame shadow
  dCtx.fillStyle = "rgba(12, 15, 20, 0.72)";
  dCtx.fillRect(x, y, w, h);

  const pad = Math.max(1.5, Math.min(w, h) * 0.06);
  const gx = x + pad, gy = y + pad, gw = w - pad * 2, gh = h - pad * 2;

  // Sky-reflecting architectural glass gradient
  const grad = dCtx.createLinearGradient(gx, gy, gx, gy + gh);
  grad.addColorStop(0, glassTop);
  grad.addColorStop(0.55, glassBot);
  grad.addColorStop(1, glassTop);
  dCtx.fillStyle = grad;
  dCtx.fillRect(gx, gy, gw, gh);

  // Subtle diagonal reflection sheen
  dCtx.fillStyle = "rgba(210, 232, 255, 0.11)";
  dCtx.beginPath();
  dCtx.moveTo(gx, gy);
  dCtx.lineTo(gx + gw * 0.55, gy);
  dCtx.lineTo(gx, gy + gh * 0.65);
  dCtx.closePath();
  dCtx.fill();

  // Roughness: smooth reflective glass
  rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
  rCtx.fillRect(gx, gy, gw, gh);

  // Interior blinds or curtains
  if (curtain && rand() < 0.72) {
    const cw = gw * (0.14 + rand() * 0.22);
    dCtx.fillStyle = "rgba(220, 208, 188, 0.28)";
    dCtx.fillRect(gx, gy, cw, gh);
    dCtx.fillRect(gx + gw - cw, gy, cw, gh);
  } else if (rand() < 0.45) {
    const bh = gh * (0.15 + rand() * 0.35);
    dCtx.fillStyle = "rgba(200, 206, 214, 0.22)";
    dCtx.fillRect(gx, gy, gw, bh);
  }

  // Night emissive interior glow (varied per room — never uniform!)
  const lit = rand() < litProb;
  if (lit) {
    const isWarm = rand() < warmBias;
    const base = isWarm ? warmColor : coolColor;
    const intensity = 0.42 + rand() * 0.58;
    const er = Math.round(base[0] * intensity);
    const eg = Math.round(base[1] * intensity);
    const eb = Math.round(base[2] * intensity);

    const eGrad = eCtx.createLinearGradient(gx, gy, gx, gy + gh);
    if (officeCeiling) {
      eGrad.addColorStop(0, `rgb(${Math.min(255, Math.round(er * 1.15))},${Math.min(255, Math.round(eg * 1.15))},${Math.min(255, Math.round(eb * 1.15))})`);
      eGrad.addColorStop(0.28, `rgb(${er},${eg},${eb})`);
      eGrad.addColorStop(1, `rgb(${Math.round(er * 0.45)},${Math.round(eg * 0.45)},${Math.round(eb * 0.48)})`);
    } else {
      eGrad.addColorStop(0, `rgb(${Math.round(er * 0.72)},${Math.round(eg * 0.7)},${Math.round(eb * 0.65)})`);
      eGrad.addColorStop(0.55, `rgb(${er},${eg},${eb})`);
      eGrad.addColorStop(1, `rgb(${Math.round(er * 0.6)},${Math.round(eg * 0.56)},${Math.round(eb * 0.5)})`);
    }
    eCtx.fillStyle = eGrad;
    eCtx.fillRect(gx, gy, gw, gh);

    // Subtle interior furniture/mullion silhouette inside lit window
    eCtx.fillStyle = "rgba(18, 16, 14, 0.35)";
    if (curtain) {
      const cw = gw * 0.16;
      eCtx.fillRect(gx, gy, cw, gh);
      eCtx.fillRect(gx + gw - cw, gy, cw, gh);
    } else if (officeCeiling) {
      eCtx.fillRect(gx, gy + gh * 0.68, gw, gh * 0.32);
    }
    // Slight warm tint in daytime diffuse too
    dCtx.fillStyle = `rgba(${base[0]},${base[1]},${base[2]},0.14)`;
    dCtx.fillRect(gx, gy, gw, gh);
  }
}

function drawTile(id, dCtx, rCtx, eCtx, ox, oy, ts) {
  const rand = rng(7001 + id * 397);

  // Clear emissive to black
  eCtx.fillStyle = "#000000";
  eCtx.fillRect(ox, oy, ts, ts);

  if (id === FACADE_ID.LOTTE_MAIN) {
    // Classic 5-star grand hotel: warm champagne travertine limestone + bronze horizontal ledges
    dCtx.fillStyle = "#cec2ae";
    dCtx.fillRect(ox, oy, ts, ts);
    rCtx.fillStyle = "#c8c8c8";
    rCtx.fillRect(ox, oy, ts, ts);

    // Subtle stone coursing lines
    dCtx.strokeStyle = "rgba(86, 74, 58, 0.18)";
    dCtx.lineWidth = Math.max(1, ts / 340);
    for (let y = 0; y < ts; y += ts / 24) {
      dCtx.beginPath(); dCtx.moveTo(ox, oy + y); dCtx.lineTo(ox + ts, oy + y); dCtx.stroke();
    }

    const cols = 4, rows = 4;
    const cw = ts / cols, rh = ts / rows;
    for (let r = 0; r < rows; r++) {
      // Architectural bronze/stone cornice band
      dCtx.fillStyle = "#b5a68e";
      dCtx.fillRect(ox, oy + r * rh, ts, rh * 0.14);
      dCtx.fillStyle = "#7a6852";
      dCtx.fillRect(ox, oy + r * rh + rh * 0.14, ts, rh * 0.04);
      // Warm champagne hotel facade cornice & pilaster up-light accent
      eCtx.fillStyle = "rgba(210, 155, 82, 0.22)";
      eCtx.fillRect(ox, oy + r * rh + rh * 0.12, ts, rh * 0.045);

      for (let c = 0; c < cols; c++) {
        // Fluted stone pier shadow
        dCtx.fillStyle = "rgba(95, 82, 65, 0.18)";
        dCtx.fillRect(ox + c * cw, oy + r * rh, cw * 0.09, rh);
        const upG = eCtx.createLinearGradient(0, oy + (r + 1) * rh, 0, oy + r * rh + rh * 0.2);
        upG.addColorStop(0, "rgba(220, 162, 92, 0.16)");
        upG.addColorStop(1, "rgba(220, 162, 92, 0.0)");
        eCtx.fillStyle = upG;
        eCtx.fillRect(ox + c * cw, oy + r * rh + rh * 0.2, cw * 0.11, rh * 0.8);
        drawInteriorWindow(dCtx, rCtx, eCtx, ox + c * cw + cw * 0.14, oy + r * rh + rh * 0.22, cw * 0.72, rh * 0.68, rand, {
          glassTop: "#283644", glassBot: "#485d72", litProb: 0.64,
          warmColor: [255, 206, 132], coolColor: [235, 224, 198], warmBias: 0.88, curtain: true, roughVal: 32,
        });
      }
    }
  } else if (id === FACADE_ID.LOTTE_EXEC) {
    // Luxury stone-and-glass Executive Tower: refined warm granite piers + tall bronze-tinted glass
    dCtx.fillStyle = "#9d9489";
    dCtx.fillRect(ox, oy, ts, ts);
    rCtx.fillStyle = "#a8a8a8";
    rCtx.fillRect(ox, oy, ts, ts);

    const cols = 4, rows = 4;
    const cw = ts / cols, rh = ts / rows;
    for (let r = 0; r < rows; r++) {
      dCtx.fillStyle = "#6c645c";
      dCtx.fillRect(ox, oy + r * rh, ts, rh * 0.18);
      for (let c = 0; c < cols; c++) {
        dCtx.fillStyle = "#b5aca0";
        dCtx.fillRect(ox + c * cw, oy + r * rh, cw * 0.12, rh);
        drawInteriorWindow(dCtx, rCtx, eCtx, ox + c * cw + cw * 0.12, oy + r * rh + rh * 0.18, cw * 0.78, rh * 0.76, rand, {
          glassTop: "#1f2b38", glassBot: "#3a4d60", litProb: 0.52,
          warmColor: [255, 210, 142], coolColor: [216, 228, 240], warmBias: 0.82, curtain: true, roughVal: 26,
        });
      }
    }
  } else if (id === FACADE_ID.OFFICE_GLASS) {
    // High-rise Seoul curtain wall (Hana Bank HQ / DOUZONE / Ferrum / SKT)
    dCtx.fillStyle = "#2b3d52";
    dCtx.fillRect(ox, oy, ts, ts);
    rCtx.fillStyle = "#363636";
    rCtx.fillRect(ox, oy, ts, ts);

    const cols = 6, rows = 4;
    const cw = ts / cols, rh = ts / rows;
    for (let r = 0; r < rows; r++) {
      // Floor-level illuminated coherence (real Seoul offices light up whole floors or suites)
      const floorLitBoost = rand() > 0.38 ? 0.65 : 0.12;
      // Anodized aluminum spandrel panel
      const sg = dCtx.createLinearGradient(ox, oy + r * rh, ox, oy + r * rh + rh * 0.28);
      sg.addColorStop(0, "#465c73");
      sg.addColorStop(1, "#2a3b4e");
      dCtx.fillStyle = sg;
      dCtx.fillRect(ox, oy + r * rh, ts, rh * 0.28);
      rCtx.fillStyle = "#525252";
      rCtx.fillRect(ox, oy + r * rh, ts, rh * 0.28);

      for (let c = 0; c < cols; c++) {
        drawInteriorWindow(dCtx, rCtx, eCtx, ox + c * cw + cw * 0.06, oy + r * rh + rh * 0.28, cw * 0.88, rh * 0.68, rand, {
          glassTop: "#253e5c", glassBot: "#4b7196", litProb: floorLitBoost,
          warmColor: [255, 232, 185], coolColor: [188, 224, 255], warmBias: 0.32, officeCeiling: true, roughVal: 20,
        });
      }
      // Crisp silver metallic mullions
      dCtx.fillStyle = "#8aa0b5";
      dCtx.fillRect(ox, oy + r * rh + rh * 0.26, ts, Math.max(1.5, ts / 240));
    }
    for (let c = 0; c < cols; c++) {
      dCtx.fillStyle = "#7a90a6";
      dCtx.fillRect(ox + c * cw, oy, Math.max(1.5, ts / 220), ts);
    }
  } else if (id === FACADE_ID.OFFICE_STONE) {
    // Classic Seoul granite/concrete office tower (President Hotel / Euljiro towers)
    dCtx.fillStyle = "#b8b4ac";
    dCtx.fillRect(ox, oy, ts, ts);
    rCtx.fillStyle = "#cfcfcf";
    rCtx.fillRect(ox, oy, ts, ts);

    // Subtle stone tile grid
    dCtx.strokeStyle = "rgba(70, 68, 65, 0.2)";
    dCtx.lineWidth = Math.max(1, ts / 360);
    for (let i = 0; i < ts; i += ts / 16) {
      dCtx.beginPath(); dCtx.moveTo(ox + i, oy); dCtx.lineTo(ox + i, oy + ts); dCtx.stroke();
      dCtx.beginPath(); dCtx.moveTo(ox, oy + i); dCtx.lineTo(ox + ts, oy + i); dCtx.stroke();
    }

    const cols = 5, rows = 4;
    const cw = ts / cols, rh = ts / rows;
    for (let r = 0; r < rows; r++) {
      const floorBoost = rand() > 0.4 ? 0.55 : 0.18;
      // Spandrel shadow lip
      dCtx.fillStyle = "#8e8a82";
      dCtx.fillRect(ox, oy + r * rh, ts, rh * 0.14);
      for (let c = 0; c < cols; c++) {
        drawInteriorWindow(dCtx, rCtx, eCtx, ox + c * cw + cw * 0.12, oy + r * rh + rh * 0.22, cw * 0.76, rh * 0.64, rand, {
          glassTop: "#24303d", glassBot: "#3f5368", litProb: floorBoost,
          warmColor: [255, 224, 168], coolColor: [204, 228, 255], warmBias: 0.45, officeCeiling: true, roughVal: 34,
        });
      }
    }
  } else if (id === FACADE_ID.DEPT_RETAIL) {
    // Lotte Department Store & Avenuel: grand neoclassical warm limestone + gold-lit showcase arches
    dCtx.fillStyle = "#d5c7b2";
    dCtx.fillRect(ox, oy, ts, ts);
    rCtx.fillStyle = "#bebebe";
    rCtx.fillRect(ox, oy, ts, ts);

    const cols = 4, rows = 3;
    const cw = ts / cols, rh = ts / rows;
    for (let r = 0; r < rows; r++) {
      // Grand cornice molding with warm architectural LED strip
      dCtx.fillStyle = "#b9a68b";
      dCtx.fillRect(ox, oy + r * rh, ts, rh * 0.15);
      dCtx.fillStyle = "#e6d9c4";
      dCtx.fillRect(ox, oy + r * rh + rh * 0.15, ts, rh * 0.04);
      eCtx.fillStyle = "rgba(255, 205, 130, 0.32)";
      eCtx.fillRect(ox, oy + r * rh + rh * 0.16, ts, rh * 0.04);

      for (let c = 0; c < cols; c++) {
        // Vertical fluted pilaster
        dCtx.fillStyle = "#c4b49a";
        dCtx.fillRect(ox + c * cw, oy + r * rh, cw * 0.18, rh);
        dCtx.fillStyle = "rgba(255, 248, 232, 0.24)";
        dCtx.fillRect(ox + c * cw + cw * 0.03, oy + r * rh, cw * 0.04, rh);
        // Brass-trimmed luxury display window
        drawInteriorWindow(dCtx, rCtx, eCtx, ox + c * cw + cw * 0.20, oy + r * rh + rh * 0.23, cw * 0.62, rh * 0.68, rand, {
          glassTop: "#362f29", glassBot: "#584c40", litProb: 0.78,
          warmColor: [255, 214, 148], coolColor: [255, 236, 204], warmBias: 0.92, curtain: false, roughVal: 28,
        });
      }
    }
  } else if (id === FACADE_ID.SEOUL_SHOP) {
    // Authentic Euljiro / Myeongdong commercial building: warm ceramic tile, dense retail windows, AC louvers
    dCtx.fillStyle = "#b5a694";
    dCtx.fillRect(ox, oy, ts, ts);
    rCtx.fillStyle = "#c4c4c4";
    rCtx.fillRect(ox, oy, ts, ts);

    // Small ceramic brick/tile texture
    const tileS = ts / 24;
    for (let ty = 0; ty < 24; ty++) {
      for (let tx = 0; tx < 24; tx++) {
        const v = (rand() - 0.5) * 14;
        dCtx.fillStyle = `rgb(${Math.round(176 + v)},${Math.round(160 + v)},${Math.round(142 + v)})`;
        dCtx.fillRect(ox + tx * tileS + 1, oy + ty * tileS + 1, tileS - 1.5, tileS - 1.5);
      }
    }
    const cols = 4, rows = 4;
    const cw = ts / cols, rh = ts / rows;
    for (let r = 0; r < rows; r++) {
      // Concrete floor band
      dCtx.fillStyle = "#8a7f74";
      dCtx.fillRect(ox, oy + r * rh, ts, rh * 0.16);
      for (let c = 0; c < cols; c++) {
        drawInteriorWindow(dCtx, rCtx, eCtx, ox + c * cw + cw * 0.09, oy + r * rh + rh * 0.20, cw * 0.82, rh * 0.68, rand, {
          glassTop: "#272e36", glassBot: "#47515c", litProb: 0.64,
          warmColor: [255, 206, 138], coolColor: [195, 234, 255], warmBias: 0.6, officeCeiling: true, roughVal: 40,
        });
      }
    }
  } else if (id === FACADE_ID.HERITAGE) {
    // Hwangudan Altar (환구단 황궁우): Korean palace dancheong eaves, crimson timber pillars, hanji lattice
    dCtx.fillStyle = "#dfd6c5"; // warm plaster wall
    dCtx.fillRect(ox, oy, ts, ts);
    rCtx.fillStyle = "#d4d4d4";
    rCtx.fillRect(ox, oy, ts, ts);

    // Granite foundation plinth (기단)
    dCtx.fillStyle = "#9c988f";
    dCtx.fillRect(ox, oy + ts * 0.78, ts, ts * 0.22);
    // Dancheong upper eaves band (green + teal + crimson + gold)
    dCtx.fillStyle = "#2d6b56";
    dCtx.fillRect(ox, oy, ts, ts * 0.14);
    dCtx.fillStyle = "#a32a24";
    dCtx.fillRect(ox, oy + ts * 0.14, ts, ts * 0.06);
    dCtx.fillStyle = "#d9a94e";
    dCtx.fillRect(ox, oy + ts * 0.19, ts, ts * 0.025);

    const cols = 3;
    const cw = ts / cols;
    for (let c = 0; c < cols; c++) {
      // Crimson wooden column (단청 기둥)
      dCtx.fillStyle = "#8f2622";
      dCtx.fillRect(ox + c * cw, oy + ts * 0.2, cw * 0.16, ts * 0.58);
      // Hanji lattice window (창호지 격자)
      const wx = ox + c * cw + cw * 0.22, wy = oy + ts * 0.28, ww = cw * 0.62, wh = ts * 0.42;
      dCtx.fillStyle = "#efe5cf";
      dCtx.fillRect(wx, wy, ww, wh);
      eCtx.fillStyle = "rgba(255, 192, 108, 0.52)";
      eCtx.fillRect(wx, wy, ww, wh);
      dCtx.strokeStyle = "#6e3824";
      dCtx.lineWidth = Math.max(1.5, ts / 180);
      dCtx.strokeRect(wx, wy, ww, wh);
      for (let gx = 1; gx < 4; gx++) {
        dCtx.beginPath(); dCtx.moveTo(wx + (ww * gx) / 4, wy); dCtx.lineTo(wx + (ww * gx) / 4, wy + wh); dCtx.stroke();
      }
      for (let gy = 1; gy < 5; gy++) {
        dCtx.beginPath(); dCtx.moveTo(wx, wy + (wh * gy) / 5); dCtx.lineTo(wx + ww, wy + (wh * gy) / 5); dCtx.stroke();
      }
    }
  } else {
    // MODERN_DARK: charcoal metal + glass sleek tower / parking louvers
    dCtx.fillStyle = "#3c4048";
    dCtx.fillRect(ox, oy, ts, ts);
    rCtx.fillStyle = "#787878";
    rCtx.fillRect(ox, oy, ts, ts);

    const cols = 5, rows = 4;
    const cw = ts / cols, rh = ts / rows;
    for (let r = 0; r < rows; r++) {
      dCtx.fillStyle = "#292d34";
      dCtx.fillRect(ox, oy + r * rh, ts, rh * 0.22);
      for (let c = 0; c < cols; c++) {
        drawInteriorWindow(dCtx, rCtx, eCtx, ox + c * cw + cw * 0.08, oy + r * rh + rh * 0.24, cw * 0.84, rh * 0.68, rand, {
          glassTop: "#1a222c", glassBot: "#2f3d4d", litProb: 0.42,
          warmColor: [255, 210, 148], coolColor: [185, 215, 250], warmBias: 0.48, officeCeiling: true, roughVal: 24,
        });
      }
    }
  }
}

export function createFacadeAtlas(tileSize = 512, aniso = 4) {
  const W = tileSize * FACADE_COLS;
  const H = tileSize * FACADE_ROWS;
  const diffC = document.createElement("canvas");
  const roughC = document.createElement("canvas");
  const emisC = document.createElement("canvas");
  diffC.width = roughC.width = emisC.width = W;
  diffC.height = roughC.height = emisC.height = H;

  const dCtx = diffC.getContext("2d");
  const rCtx = roughC.getContext("2d");
  const eCtx = emisC.getContext("2d");

  for (let id = 0; id < FACADE_COLS * FACADE_ROWS; id++) {
    const col = id % FACADE_COLS;
    const row = Math.floor(id / FACADE_COLS);
    drawTile(id, dCtx, rCtx, eCtx, col * tileSize, row * tileSize, tileSize);
  }

  const wrap = (c, srgb) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = aniso;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };

  return {
    map: wrap(diffC, true),
    roughnessMap: wrap(roughC, false),
    emissiveMap: wrap(emisC, true),
    canvases: { diff: diffC, rough: roughC, emis: emisC },
  };
}
