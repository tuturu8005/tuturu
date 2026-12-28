// OPERATION NORN — Stage 1 / terrain pipeline
// Source: Mapzen Terrain Tiles (Terrarium encoding) on AWS Open Data.
// elevation(m) = R*256 + G + B/256 - 32768
//
// The Korean coverage of these tiles is SRTM-derived, i.e. a *surface* model:
// dense downtown blocks leak into it as bumps. We convert it to an approximate
// bare-earth model with a morphological opening (min filter -> max filter)
// followed by a gaussian low-pass, then resample onto the game grid.
import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { BBOX, ORIGIN, project, unproject, DATA_RADIUS_M } from "./area.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const tileDir = join(here, "..", "data", "raw", "terrain_tiles");
const outFile = join(here, "..", "data", "raw", "heightmap.json");
const Z = 15;
const CELL = 4; // meters per heightmap cell in game space

const lon2tile = (lon, z) => ((lon + 180) / 360) * 2 ** z;
const lat2tile = (lat, z) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z;
};

const pad = 0.002;
const tx0 = Math.floor(lon2tile(BBOX.west - pad, Z));
const tx1 = Math.floor(lon2tile(BBOX.east + pad, Z));
const ty0 = Math.floor(lat2tile(BBOX.north + pad, Z));
const ty1 = Math.floor(lat2tile(BBOX.south - pad, Z));

await mkdir(tileDir, { recursive: true });
const tiles = new Map();
for (let tx = tx0; tx <= tx1; tx++) {
  for (let ty = ty0; ty <= ty1; ty++) {
    const f = join(tileDir, `${Z}_${tx}_${ty}.png`);
    let buf;
    try {
      await access(f);
      buf = await readFile(f);
    } catch {
      const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${tx}/${ty}.png`;
      const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`tile ${url} -> ${res.status}`);
      buf = Buffer.from(await res.arrayBuffer());
      await writeFile(f, buf);
      console.log("[terrain] downloaded", url);
    }
    tiles.set(`${tx}_${ty}`, PNG.sync.read(buf));
  }
}

// Mosaic into one float grid (tile pixel space).
const W = (tx1 - tx0 + 1) * 256;
const H = (ty1 - ty0 + 1) * 256;
let src = new Float32Array(W * H);
for (const [k, png] of tiles) {
  const [tx, ty] = k.split("_").map(Number);
  const ox = (tx - tx0) * 256, oy = (ty - ty0) * 256;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4;
      const e = png.data[i] * 256 + png.data[i + 1] + png.data[i + 2] / 256 - 32768;
      src[(oy + y) * W + ox + x] = e;
    }
  }
}

// Pixel size in meters at this latitude (~3.8 m at z15).
const pxM = (40075016.686 * Math.cos((ORIGIN.lat * Math.PI) / 180)) / (256 * 2 ** Z);

function filter(grid, radiusPx, op) {
  // separable min/max
  const tmp = new Float32Array(grid.length), out = new Float32Array(grid.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = op === "min" ? Infinity : -Infinity;
    for (let d = -radiusPx; d <= radiusPx; d++) {
      const xx = Math.min(W - 1, Math.max(0, x + d));
      const s = grid[y * W + xx];
      v = op === "min" ? Math.min(v, s) : Math.max(v, s);
    }
    tmp[y * W + x] = v;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = op === "min" ? Infinity : -Infinity;
    for (let d = -radiusPx; d <= radiusPx; d++) {
      const yy = Math.min(H - 1, Math.max(0, y + d));
      const s = tmp[yy * W + x];
      v = op === "min" ? Math.min(v, s) : Math.max(v, s);
    }
    out[y * W + x] = v;
  }
  return out;
}
function gaussian(grid, sigmaPx) {
  const r = Math.ceil(sigmaPx * 3), k = [];
  let sum = 0;
  for (let i = -r; i <= r; i++) { const w = Math.exp(-(i * i) / (2 * sigmaPx * sigmaPx)); k.push(w); sum += w; }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const tmp = new Float32Array(grid.length), out = new Float32Array(grid.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 0;
    for (let i = -r; i <= r; i++) v += k[i + r] * grid[y * W + Math.min(W - 1, Math.max(0, x + i))];
    tmp[y * W + x] = v;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 0;
    for (let i = -r; i <= r; i++) v += k[i + r] * tmp[Math.min(H - 1, Math.max(0, y + i)) * W + x];
    out[y * W + x] = v;
  }
  return out;
}

const openR = Math.round(140 / pxM); // ~140 m opening removes skyscraper superblocks (e.g. Lotte complex)
let dtm = filter(filter(src, openR, "min"), openR, "max");
dtm = gaussian(dtm, 55 / pxM);

function sampleTile(lat, lon) {
  const fx = (lon2tile(lon, Z) - tx0) * 256 - 0.5;
  const fy = (lat2tile(lat, Z) - ty0) * 256 - 0.5;
  const x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0;
  const g = (x, y) => dtm[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
  return (g(x0, y0) * (1 - ax) + g(x0 + 1, y0) * ax) * (1 - ay) + (g(x0, y0 + 1) * (1 - ax) + g(x0 + 1, y0 + 1) * ax) * ay;
}

// Resample onto the game grid (square, centered on origin).
const half = DATA_RADIUS_M + 40;
const n = Math.ceil((half * 2) / CELL) + 1;
const base = sampleTile(ORIGIN.lat, ORIGIN.lon);
const heights = new Int16Array(n * n); // decimeters relative to origin elevation
let minH = Infinity, maxH = -Infinity;
for (let j = 0; j < n; j++) {
  for (let i = 0; i < n; i++) {
    const x = -half + i * CELL, z = -half + j * CELL;
    const [lat, lon] = unproject(x, z);
    const h = sampleTile(lat, lon) - base;
    heights[j * n + i] = Math.round(h * 10);
    minH = Math.min(minH, h); maxH = Math.max(maxH, h);
  }
}
await writeFile(outFile, JSON.stringify({
  source: "Mapzen Terrain Tiles (Terrarium, AWS Open Data), z15, opened+blurred to approx. bare earth",
  originElevation: +base.toFixed(2),
  cell: CELL, n, x0: -half, z0: -half,
  unit: "dm",
  data: Buffer.from(heights.buffer).toString("base64"),
}));
console.log(`[terrain] ${n}x${n} grid @${CELL}m, origin elev ${base.toFixed(1)} m, relative range ${minH.toFixed(1)}..${maxH.toFixed(1)} m`);
console.log("[terrain] check: project(origin) =", project(ORIGIN.lat, ORIGIN.lon));
