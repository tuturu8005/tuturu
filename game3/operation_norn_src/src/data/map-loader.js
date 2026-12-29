// OPERATION NORN — Stage 3 / Gzipped Map Data Loader, Heightmap Sampler & Real-Polygon Spatial Index
// Loads ./data/map.json.gz (0 external API calls), decodes Int16 heightmap, and indexes real OSM footprints.

export async function loadMapData(url = "./data/map.json.gz") {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Map load failed (${res.status}): ${url}`);

  let map;
  if (url.endsWith(".gz") && typeof DecompressionStream !== "undefined") {
    // Check if the server already transparently decompressed it
    const buf = await res.arrayBuffer();
    const u8 = new Uint8Array(buf);
    const isGzip = u8.length >= 2 && u8[0] === 0x1f && u8[1] === 0x8b;
    if (isGzip) {
      const ds = new DecompressionStream("gzip");
      const stream = new Response(u8).body.pipeThrough(ds);
      const text = await new Response(stream).text();
      map = JSON.parse(text);
    } else {
      map = JSON.parse(new TextDecoder().decode(u8));
    }
  } else {
    map = await res.json();
  }

  return createMapRuntime(map);
}

function decodeBase64Int16(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Int16Array(bytes.buffer);
}

function distToSegSq(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz || 1e-9;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  const rx = px - (ax + dx * t), rz = pz - (az + dz * t);
  return { d2: rx * rx + rz * rz, cx: ax + dx * t, cz: az + dz * t };
}

function pointInFlatRing(px, pz, flat) {
  let inside = false;
  const n = flat.length >> 1;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = flat[i * 2], zi = flat[i * 2 + 1];
    const xj = flat[j * 2], zj = flat[j * 2 + 1];
    if ((zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export function createMapRuntime(map) {
  const t = map.terrain;
  const rawH = decodeBase64Int16(t.data);
  const heights = new Float32Array(rawH.length);
  for (let i = 0; i < rawH.length; i++) heights[i] = rawH[i] * 0.1; // decimeters -> meters

  const n = t.n, cell = t.cell, x0 = t.x0, z0 = t.z0;

  function groundY(x, z) {
    const fx = (x - x0) / cell;
    const fz = (z - z0) / cell;
    const i0 = Math.max(0, Math.min(n - 2, Math.floor(fx)));
    const j0 = Math.max(0, Math.min(n - 2, Math.floor(fz)));
    const ax = Math.max(0, Math.min(1, fx - i0));
    const az = Math.max(0, Math.min(1, fz - j0));
    const row0 = j0 * n;
    const row1 = row0 + n;
    const a = heights[row0 + i0] * (1 - ax) + heights[row0 + i0 + 1] * ax;
    const b = heights[row1 + i0] * (1 - ax) + heights[row1 + i0 + 1] * ax;
    return a * (1 - az) + b * az;
  }

  // Spatial hash of building polygons for fast O(1) player collision (no invisible fake boxes!)
  const GRID = 24;
  const bGrid = new Map();
  const collidable = [];

  for (const b of map.buildings) {
    if (b.mh && b.mh > 2.4) continue; // elevated overhangs/bridges don't block pedestrians
    if (b.k === "canopy") continue;   // porte-cochere / canopies are walkable underneath
    if (b.id === 400821755 || b.id === 117914845 || b.id === 768397081 || b.id === 1556516944) continue; // replaced by exact stepped Lotte podium collider / open subway shelters
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const o = b.o;
    for (let i = 0; i < o.length; i += 2) {
      const x = o[i], z = o[i + 1];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const idx = collidable.length;
    collidable.push({ o, minX, maxX, minZ, maxZ, id: b.id, n: b.n || "" });
    const gx0 = Math.floor((minX - 1) / GRID), gx1 = Math.floor((maxX + 1) / GRID);
    const gz0 = Math.floor((minZ - 1) / GRID), gz1 = Math.floor((maxZ + 1) / GRID);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const key = `${gx},${gz}`;
        let list = bGrid.get(key);
        if (!list) { list = []; bGrid.set(key, list); }
        list.push(idx);
      }
    }
  }
  // Exact Lotte Hotel stepped podium collider (leaves the Euljiro driveway & Porte-Cochère open to walk!)
  {
    const o = [-97, -27.5, 29, -27.5, 29, 21.5, -97, 21.5];
    const idx = collidable.length;
    collidable.push({ o, minX: -97, maxX: 29, minZ: -27.5, maxZ: 21.5, id: 117914845, n: "더그랜드롯데 서울" });
    for (let gx = Math.floor(-98 / GRID); gx <= Math.floor(30 / GRID); gx++) {
      for (let gz = Math.floor(-28.5 / GRID); gz <= Math.floor(22.5 / GRID); gz++) {
        const key = `${gx},${gz}`;
        let list = bGrid.get(key);
        if (!list) { list = []; bGrid.set(key, list); }
        list.push(idx);
      }
    }
  }

  // Smooth circle-vs-real-OSM-polygon collision resolution
  function resolvePlayerCollision(pos, radius = 0.55) {
    const playR = (map.meta.playRadius || 220) + 18;
    const dist = Math.hypot(pos.x, pos.z);
    if (dist > playR) {
      const k = playR / dist;
      pos.x *= k;
      pos.z *= k;
    }

    const r2 = radius * radius;
    const key = `${Math.floor(pos.x / GRID)},${Math.floor(pos.z / GRID)}`;
    const list = bGrid.get(key);
    if (!list) return;

    for (let pass = 0; pass < 2; pass++) {
      for (let li = 0; li < list.length; li++) {
        const b = collidable[list[li]];
        if (pos.x < b.minX - radius || pos.x > b.maxX + radius || pos.z < b.minZ - radius || pos.z > b.maxZ + radius) continue;
        const o = b.o;
        const count = o.length >> 1;
        const inside = pointInFlatRing(pos.x, pos.z, o);
        let bestD2 = Infinity, bestCx = pos.x, bestCz = pos.z;
        for (let i = 0; i < count; i++) {
          const j = (i + 1) % count;
          const res = distToSegSq(pos.x, pos.z, o[i * 2], o[i * 2 + 1], o[j * 2], o[j * 2 + 1]);
          if (res.d2 < bestD2) {
            bestD2 = res.d2;
            bestCx = res.cx;
            bestCz = res.cz;
          }
        }
        if (inside) {
          // Push out toward nearest edge + radius
          const dx = bestCx - pos.x, dz = bestCz - pos.z;
          const d = Math.hypot(dx, dz) || 1e-5;
          pos.x = bestCx + (dx / d) * radius;
          pos.z = bestCz + (dz / d) * radius;
        } else if (bestD2 < r2) {
          const d = Math.sqrt(bestD2) || 1e-5;
          const push = radius - d;
          pos.x += ((pos.x - bestCx) / d) * push;
          pos.z += ((pos.z - bestCz) / d) * push;
        }
      }
    }
  }

  // Fast check whether a world point is on a car road (for footstep audio & jaywalk alerts)
  const majorRoads = map.roads.filter((r) => ["primary", "secondary", "tertiary", "busway", "primary_link", "secondary_link"].includes(r.t));
  function getSurfaceTypeAt(x, z) {
    for (let i = 0; i < majorRoads.length; i++) {
      const r = majorRoads[i];
      const half = r.w * 0.5;
      const h2 = half * half;
      const p = r.p;
      for (let k = 0; k < p.length - 2; k += 2) {
        if (distToSegSq(x, z, p[k], p[k + 1], p[k + 2], p[k + 3]).d2 <= h2) return "asphalt";
      }
    }
    // Near Lotte Hotel forecourt / granite plaza
    if (x > -90 && x < 70 && z > -55 && z < 35) return "marble";
    return "granite";
  }

  // TOPIS baked 24h lookup (smooth linear interpolation across KST hourDecimal)
  function sampleTopis(hourDecimal, isWeekend) {
    const tp = map.topis;
    if (!tp) return { speedKmh: 24, trafficVol: 0.6, pedVol: 0.6 };
    const h0 = ((Math.floor(hourDecimal) % 24) + 24) % 24;
    const h1 = (h0 + 1) % 24;
    const f = hourDecimal - Math.floor(hourDecimal);
    const sp = isWeekend ? tp.speedWeekend : tp.speedWeekday;
    const vo = isWeekend ? tp.volWeekend : tp.volWeekday;
    const pe = isWeekend ? tp.pedWeekend : tp.pedWeekday;
    return {
      speedKmh: sp[h0] * (1 - f) + sp[h1] * f,
      trafficVol: vo[h0] * (1 - f) + vo[h1] * f,
      pedVol: pe[h0] * (1 - f) + pe[h1] * f,
    };
  }

  // Locate real hero landmarks for camera viewpoints & waterfall placement
  const findLandmark = (lm) => map.buildings.find((b) => b.lm === lm) || null;

  return {
    raw: map,
    terrain: { n, cell, x0, z0, heights, originElevation: t.originElevation },
    groundY,
    resolvePlayerCollision,
    getSurfaceTypeAt,
    sampleTopis,
    findLandmark,
  };
}
