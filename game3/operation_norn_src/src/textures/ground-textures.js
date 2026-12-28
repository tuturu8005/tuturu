// OPERATION NORN — Stage 2 / Procedural Ground & Road Material Textures
// Generates tileable diffuse + roughness + bump textures via Canvas (no external image downloads).
// Mobile gets compact 512px textures; Desktop gets crisp 1024px textures.
import * as THREE from "three";

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

// Fast deterministic PRNG (Mulberry32) so textures look identical and crisp every load
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function toTex(canvas, { srgb = true, repeat = [1, 1], aniso = 4 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = aniso;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// 1. Seoul Euljiro Asphalt (aggregate grain, subtle tire wear, hairline tar cracks)
export function createAsphaltTextures(size = 512, aniso = 4) {
  const diffC = makeCanvas(size, size);
  const roughC = makeCanvas(size, size);
  const dCtx = diffC.getContext("2d");
  const rCtx = roughC.getContext("2d");
  const rand = rng(1013);

  const dImg = dCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const dd = dImg.data;
  const rd = rImg.data;

  // Tileable value noise helper (period N) so puddles & wear look completely organic
  const gridVal = (N, seedOff) => {
    const g = new Float32Array(N * N);
    const rr = rng(seedOff);
    for (let i = 0; i < g.length; i++) g[i] = rr();
    return (u, v) => {
      const fx = u * N, fy = v * N;
      const x0 = Math.floor(fx) % N, y0 = Math.floor(fy) % N;
      const x1 = (x0 + 1) % N, y1 = (y0 + 1) % N;
      const ax = fx - Math.floor(fx), ay = fy - Math.floor(fy);
      const sx = ax * ax * (3 - 2 * ax), sy = ay * ay * (3 - 2 * ay);
      const a = g[y0 * N + x0] * (1 - sx) + g[y0 * N + x1] * sx;
      const b = g[y1 * N + x0] * (1 - sx) + g[y1 * N + x1] * sx;
      return a * (1 - sy) + b * sy;
    };
  };
  const n1 = gridVal(6, 1117);
  const n2 = gridVal(14, 2237);
  const n3 = gridVal(32, 3347);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const patch = n1(u, v) * 0.55 + n2(u, v) * 0.30 + n3(u, v) * 0.15;
      const grain = (rand() - 0.5) * 24;
      const pebble = rand() > 0.962 ? (rand() > 0.5 ? 24 : -18) : 0;
      const base = 42 + patch * 22 + grain + pebble;
      const idx = (y * size + x) * 4;
      dd[idx] = Math.max(20, Math.min(115, base * 0.97));
      dd[idx + 1] = Math.max(20, Math.min(118, base * 0.99));
      dd[idx + 2] = Math.max(22, Math.min(126, base * 1.05));
      dd[idx + 3] = 255;

      // Roughness: organic puddles/oil spots range 0.52..0.95
      const rv = Math.max(128, Math.min(246, 226 - patch * 72 + grain * 0.5));
      rd[idx] = rd[idx + 1] = rd[idx + 2] = rv;
      rd[idx + 3] = 255;
    }
  }
  dCtx.putImageData(dImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Subtle tar-sealed cracks (wrapped across edges for tileability)
  dCtx.strokeStyle = "rgba(18, 20, 24, 0.58)";
  rCtx.strokeStyle = "rgba(110, 110, 110, 0.7)";
  for (let k = 0; k < 5; k++) {
    let cx = rand() * size;
    let cy = rand() * size;
    const steps = 14;
    const lw = Math.max(1, size / 340);
    dCtx.lineWidth = lw;
    rCtx.lineWidth = lw * 1.6;
    dCtx.beginPath();
    rCtx.beginPath();
    dCtx.moveTo(cx, cy);
    rCtx.moveTo(cx, cy);
    for (let s = 0; s < steps; s++) {
      cx += (rand() - 0.45) * (size * 0.08);
      cy += (rand() - 0.45) * (size * 0.08);
      dCtx.lineTo(cx, cy);
      rCtx.lineTo(cx, cy);
    }
    dCtx.stroke();
    rCtx.stroke();
  }

  return {
    map: toTex(diffC, { srgb: true, aniso }),
    roughnessMap: toTex(roughC, { srgb: false, aniso }),
    canvases: { diff: diffC, rough: roughC },
  };
}

// 2. Korean 20x10cm Interlocking Sidewalk Paving Blocks (보도블록, 2m x 2m tile = 10x20 blocks)
export function createPavingBlockTextures(size = 512, aniso = 4) {
  const diffC = makeCanvas(size, size);
  const roughC = makeCanvas(size, size);
  const dCtx = diffC.getContext("2d");
  const rCtx = roughC.getContext("2d");
  const rand = rng(2029);

  // Mortar / sand joints background
  dCtx.fillStyle = "#524f4a";
  dCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#e8e8e8";
  rCtx.fillRect(0, 0, size, size);

  const cols = 10; // 20cm wide => 2.0m tile
  const rows = 20; // 10cm tall => 2.0m tile
  const bw = size / cols;
  const bh = size / rows;
  const gap = Math.max(1.2, size / 280);

  for (let r = 0; r < rows; r++) {
    const xOff = (r & 1) ? bw * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const bx = c * bw + xOff;
      const by = r * bh;
      // Wrap tile color deterministically so horizontal wrap is seamless
      const wc = ((c % cols) + cols) % cols;
      const h = Math.sin(wc * 127.1 + r * 311.7) * 43758.5453;
      const v = h - Math.floor(h);
      const warm = (v - 0.5) * 18;
      // Authentic Seoul Jung-gu warm-cool granite paving block tones
      const toneR = Math.round(166 + warm + (v > 0.82 ? 12 : 0));
      const toneG = Math.round(163 + warm * 0.92 + (v > 0.82 ? 8 : 0));
      const toneB = Math.round(158 + warm * 0.78);

      const rx = bx + gap;
      const ry = by + gap;
      const rw = bw - gap * 2;
      const rh = bh - gap * 2;

      dCtx.fillStyle = `rgb(${toneR},${toneG},${toneB})`;
      dCtx.fillRect(rx, ry, rw, rh);

      // Subtle bevel highlight (top/left) and chamfer shadow (bottom/right)
      dCtx.fillStyle = "rgba(255,255,255,0.14)";
      dCtx.fillRect(rx, ry, rw, Math.max(1, gap * 0.8));
      dCtx.fillRect(rx, ry, Math.max(1, gap * 0.8), rh);
      dCtx.fillStyle = "rgba(0,0,0,0.16)";
      dCtx.fillRect(rx, ry + rh - Math.max(1, gap * 0.8), rw, Math.max(1, gap * 0.8));

      // Granite mineral speckles inside block
      for (let s = 0; s < 6; s++) {
        dCtx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.11)" : "rgba(40,38,36,0.15)";
        dCtx.fillRect(rx + rand() * rw, ry + rand() * rh, Math.max(1, size / 256), Math.max(1, size / 256));
      }

      // Roughness per block (0.65..0.85, joints stay high roughness)
      const rv = Math.round(170 + v * 46);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(rx, ry, rw, rh);
    }
  }

  return {
    map: toTex(diffC, { srgb: true, aniso }),
    roughnessMap: toTex(roughC, { srgb: false, aniso }),
    canvases: { diff: diffC, rough: roughC },
  };
}

// 3. Sogong-dong / Lotte Hotel Forecourt Granite Plaza Slabs (4m x 4m tile = 4x4 large polished granite slabs)
export function createPlazaGraniteTextures(size = 512, aniso = 4) {
  const diffC = makeCanvas(size, size);
  const roughC = makeCanvas(size, size);
  const dCtx = diffC.getContext("2d");
  const rCtx = roughC.getContext("2d");
  const rand = rng(3041);

  dCtx.fillStyle = "#5f5b55";
  dCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#d8d8d8";
  rCtx.fillRect(0, 0, size, size);

  const cells = 4;
  const sw = size / cells;
  const gap = Math.max(1.5, size / 240);

  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const alt = ((r + c) & 1) === 0;
      const base = alt ? 186 : 168;
      const jit = (rand() - 0.5) * 12;
      const cr = Math.round(base + jit + 4);
      const cg = Math.round(base + jit + 1);
      const cb = Math.round(base + jit - 5);
      const x = c * sw + gap;
      const y = r * sw + gap;
      const w = sw - gap * 2;
      const h = sw - gap * 2;
      dCtx.fillStyle = `rgb(${cr},${cg},${cb})`;
      dCtx.fillRect(x, y, w, h);

      // Fine polished granite crystalline speckles
      for (let i = 0; i < 65; i++) {
        const bright = rand() > 0.45;
        dCtx.fillStyle = bright ? "rgba(255,252,245,0.16)" : "rgba(48,45,42,0.16)";
        dCtx.fillRect(x + rand() * w, y + rand() * h, Math.max(1, size / 220), Math.max(1, size / 220));
      }

      // Semi-polished granite roughness (0.38..0.55) so hotel lights shimmer cleanly
      const rv = Math.round((alt ? 105 : 132) + (rand() - 0.5) * 16);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x, y, w, h);
    }
  }

  return {
    map: toTex(diffC, { srgb: true, aniso }),
    roughnessMap: toTex(roughC, { srgb: false, aniso }),
    canvases: { diff: diffC, rough: roughC },
  };
}

// 4. Urban Park Turf / Grass (Hwangudan garden & Seoul Plaza lawns)
export function createGrassTexture(size = 256, aniso = 2) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d");
  const rand = rng(4099);
  ctx.fillStyle = "#48633b";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < size * 16; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const g = Math.round(80 + rand() * 54);
    const r = Math.round(g * (0.62 + rand() * 0.22));
    const b = Math.round(g * (0.44 + rand() * 0.16));
    ctx.fillStyle = `rgba(${r},${g},${b},0.65)`;
    ctx.fillRect(x, y, 2, 4 + rand() * 4);
  }
  return { map: toTex(c, { srgb: true, aniso }), canvas: c };
}

// 5. Roof Concrete / Tar Gravel Texture (visible from elevated viewpoints / tall neighbors)
export function createRoofTexture(size = 256, aniso = 2) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext("2d");
  const rand = rng(5107);
  ctx.fillStyle = "#5f6266";
  ctx.fillRect(0, 0, size, size);
  // Expansion joints
  ctx.strokeStyle = "rgba(32,34,38,0.45)";
  ctx.lineWidth = 2;
  for (let i = 0; i < size; i += size / 4) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
  }
  // Gravel & grime noise
  for (let i = 0; i < size * 18; i++) {
    const v = Math.round(68 + rand() * 52);
    ctx.fillStyle = `rgba(${v},${v},${v + 3},0.35)`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }
  // Subtle green waterproofing coat hint (classic Korean rooftop!)
  ctx.fillStyle = "rgba(44, 98, 72, 0.14)";
  ctx.fillRect(0, 0, size, size);
  return { map: toTex(c, { srgb: true, aniso }), canvas: c };
}
