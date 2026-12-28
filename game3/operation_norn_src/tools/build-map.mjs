// OPERATION NORN — Stage 1 / map builder
// raw OSM (ODbL) + heightmap  ->  src/data/map.json (compact, game-ready)
//
// Produces:
//   terrain     heightmap grid (dm, base64 Int16)
//   buildings   real footprints + height/levels/roof/use metadata (parts resolved)
//   roads       car roads with width/lanes/oneway, clipped to area
//   paths       footways / pedestrian / steps
//   areas       park, grass, water, parking, plaza polygons
//   markings    lane lines, center lines, stop lines (cut at junction zones)
//   crosswalks  oriented crosswalk rectangles (from crossing ways + nodes)
//   signals     vehicle signal heads (stop position, yaw, phase group) + pedestrian heads
//   props       street lamps, trees (OSM + procedural street trees), bus stops, subway exits
//   nav         directed vehicle graph (edges with stops) + pedestrian graph
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ORIGIN, BBOX, DATA_RADIUS_M, PLAY_RADIUS_M, project } from "./area.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const osm = JSON.parse(await readFile(join(root, "data/raw/osm.json"), "utf8"));
const hm = JSON.parse(await readFile(join(root, "data/raw/heightmap.json"), "utf8"));

// ---------------------------------------------------------------- utilities
const r1 = (v) => Math.round(v * 10) / 10;
const HALF = DATA_RADIUS_M + 20;
const hData = new Int16Array(Buffer.from(hm.data, "base64").buffer.slice(0));
function groundY(x, z) {
  const fx = (x - hm.x0) / hm.cell, fz = (z - hm.z0) / hm.cell;
  const i0 = Math.max(0, Math.min(hm.n - 2, Math.floor(fx))), j0 = Math.max(0, Math.min(hm.n - 2, Math.floor(fz)));
  const ax = Math.min(1, Math.max(0, fx - i0)), az = Math.min(1, Math.max(0, fz - j0));
  const g = (i, j) => hData[j * hm.n + i] / 10;
  return (g(i0, j0) * (1 - ax) + g(i0 + 1, j0) * ax) * (1 - az) + (g(i0, j0 + 1) * (1 - ax) + g(i0 + 1, j0 + 1) * ax) * az;
}
function hash(n) {
  let x = Number(BigInt(n) % 2147483647n) | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
const signedArea = (ring) => { let a = 0; for (let i = 0, n = ring.length; i < n; i++) { const p = ring[i], q = ring[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
const centroid = (ring) => { let x = 0, z = 0; for (const p of ring) { x += p[0]; z += p[1]; } return [x / ring.length, z / ring.length]; };
function pointInRing(pt, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > pt[1]) !== (zj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function simplify(pts, tol, closed) {
  // Douglas-Peucker; keeps ring closure semantics
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let md = 0, mi = -1;
    const [ax, az] = pts[a], [bx, bz] = pts[b], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1e-9;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i][0] - ax) * dz - (pts[i][1] - az) * dx) / L; if (d > md) { md = d; mi = i; } }
    if (md > tol && mi > 0) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  const out = pts.filter((_, i) => keep[i]);
  return closed && out.length < 3 ? pts : out;
}
const flat = (pts) => pts.flatMap((p) => [r1(p[0]), r1(p[1])]);
const num = (v) => { if (v == null) return null; const m = String(v).replace(",", ".").match(/-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : null; };
const inArea = (x, z, pad = 0) => Math.abs(x) <= HALF + pad && Math.abs(z) <= HALF + pad;

// ---------------------------------------------------------------- index OSM
const nodes = new Map(), ways = new Map(), rels = [];
for (const e of osm.elements) {
  if (e.type === "node") { if (!nodes.has(e.id) || e.tags) nodes.set(e.id, e); }
  else if (e.type === "way") ways.set(e.id, e);
  else rels.push(e);
}
const P = new Map(); // node id -> [x,z]
for (const [id, n] of nodes) P.set(id, project(n.lat, n.lon));
const wayPts = (w) => w.nodes.map((id) => P.get(id)).filter(Boolean);
function closedRing(w) {
  const pts = wayPts(w);
  if (pts.length < 4 || w.nodes[0] !== w.nodes[w.nodes.length - 1]) return null;
  pts.pop();
  return pts;
}
function assembleRings(memberWays) {
  const segs = memberWays.map((w) => w.nodes.slice()).filter((s) => s.length > 1);
  const rings = [];
  while (segs.length) {
    let cur = segs.shift();
    let guard = 0;
    while (cur[0] !== cur[cur.length - 1] && guard++ < 500) {
      const end = cur[cur.length - 1];
      const i = segs.findIndex((s) => s[0] === end || s[s.length - 1] === end);
      if (i < 0) break;
      let s = segs.splice(i, 1)[0];
      if (s[0] !== end) s = s.reverse();
      cur = cur.concat(s.slice(1));
    }
    if (cur[0] === cur[cur.length - 1] && cur.length >= 4) {
      const pts = cur.map((id) => P.get(id)).filter(Boolean);
      pts.pop();
      if (pts.length >= 3) rings.push(pts);
    }
  }
  return rings;
}
// polygons from ways + multipolygon relations: [{tags, outer, holes, id}]
function polygonsWhere(pred) {
  const out = [];
  for (const w of ways.values()) {
    if (!w.tags || !pred(w.tags)) continue;
    const ring = closedRing(w); if (!ring) continue;
    out.push({ id: w.id, tags: w.tags, outer: ring, holes: [] });
  }
  for (const r of rels) {
    if (!r.tags || r.tags.type !== "multipolygon" || !pred(r.tags)) continue;
    const ow = r.members.filter((m) => m.type === "way" && m.role !== "inner").map((m) => ways.get(m.ref)).filter(Boolean);
    const iw = r.members.filter((m) => m.type === "way" && m.role === "inner").map((m) => ways.get(m.ref)).filter(Boolean);
    const outers = assembleRings(ow), inners = assembleRings(iw);
    for (const o of outers) out.push({ id: r.id, tags: r.tags, outer: o, holes: inners.filter((h) => pointInRing(h[0], o)) });
  }
  for (const p of out) {
    if (signedArea(p.outer) < 0) p.outer.reverse();
    for (const h of p.holes) if (signedArea(h) > 0) h.reverse();
  }
  return out;
}

// ---------------------------------------------------------------- buildings
const isBuilding = (t) => (t.building && t.building !== "no") || t["building:part"];
let bpolys = polygonsWhere(isBuilding).filter((p) => {
  const c = centroid(p.outer);
  return Math.hypot(c[0], c[1]) <= DATA_RADIUS_M && !(p.tags.location === "underground") && !(+p.tags.layer < 0 && !p.tags.height);
});
const partsList = bpolys.filter((p) => p.tags["building:part"] && p.tags["building:part"] !== "no");
const outlines = bpolys.filter((p) => !(p.tags["building:part"] && p.tags["building:part"] !== "no"));
// Resolve OSM simple-3D rule: an outline fully represented by its parts is not rendered.
const keptOutlines = outlines.filter((o) => {
  const A = Math.abs(signedArea(o.outer));
  let cover = 0;
  for (const p of partsList) if (pointInRing(centroid(p.outer), o.outer)) cover += Math.abs(signedArea(p.outer));
  o._partCover = cover / A;
  return cover / A < 0.5;
});

const LANDMARK_BY_ID = {
  117914845: { lm: "lotte_main", k: "hotel", h: 150, lv: 38, n: "롯데호텔서울 본관" },
  400821755: { lm: "lotte_exec", k: "hotel", h: 138, lv: 35, n: "롯데호텔서울 이그제큐티브타워" },
  768393718: { lm: "lotte_podium", k: "hotel", h: 26, lv: 6, n: "롯데호텔서울 로비동" },
  233592424: { lm: "lotte_dept", k: "retail", h: 64, lv: 14, n: "롯데백화점 본점" },
  233592423: { lm: "lotte_avenuel", k: "retail", h: 52, lv: 11, n: "롯데 에비뉴엘" },
  233593621: { lm: "douzone", k: "office", h: 72, lv: 21, n: "더존을지타워" },
  223165015: { lm: "hana_hq", k: "office", h: 110, lv: 25, n: "하나은행 본점" },
  233593644: { lm: "president", k: "hotel", h: 90, lv: 28, n: "프레지던트호텔" },
  642595072: { lm: "westin", k: "hotel", h: 62, lv: 20, n: "웨스틴조선서울" },
  487584156: { lm: "hwangudan", k: "heritage", h: 14, lv: 3, rf: "octagonal", n: "환구단 황궁우" },
};
const LANDMARK_REGEX = [
  [/서울특별시청|시청 본관/, "cityhall"],
  [/페럼타워/, "ferrum"],
  [/SKT\s*타워|SK\s*서린/, "sktower"],
  [/서울파이낸스센터/, "sfc"],
  [/더플라자호텔/, "plaza"],
  [/을지한국빌딩/, "euljikorea"],
  [/한화빌딩|한화손해보험/, "hanwha"],
];

function classify(t) {
  const b = t.building || t["building:part"] || "yes";
  const name = t.name || "";
  if (/호텔|hotel/i.test(name) || t.tourism === "hotel" || b === "hotel") return "hotel";
  if (t.shop === "department_store" || /백화점|에비뉴엘|영플라자|면세/.test(name) || b === "retail") return "retail";
  if (["church", "cathedral", "chapel", "temple", "shrine", "religious"].includes(b) || t.amenity === "place_of_worship") return "church";
  if (["civic", "government", "public", "school", "university", "museum", "library"].includes(b) || /시청|도서관|은행|박물관|의회|청사/.test(name) || t.amenity === "townhall") return "civic";
  if (["traditional", "hanok", "palace", "gate", "pavilion"].includes(b) || t.historic || (/궁|문$|정$|각$|전$|당$/.test(name) && !/빌딩|센터|타워/.test(name))) return "heritage";
  if (["apartments", "residential", "house", "detached", "dormitory"].includes(b)) return "residential";
  if (["parking", "garage", "garages"].includes(b)) return "parking";
  if (["roof", "canopy", "carport"].includes(b)) return "canopy";
  if (b === "construction") return "construction";
  if (["office", "commercial", "industrial"].includes(b) || t.office || /빌딩|타워|센터|Tower|Building|Center/i.test(name)) return "office";
  return "shop"; // small downtown mixed-use / storefront blocks
}

const buildings = [];
for (const p of [...keptOutlines, ...partsList]) {
  const t = p.tags;
  const outer = simplify(p.outer.concat([p.outer[0]]), 0.12, true).slice(0, -1);
  if (outer.length < 3) continue;
  const area = Math.abs(signedArea(outer));
  if (area < 6) continue;
  const ov = LANDMARK_BY_ID[p.id];
  let kind = ov?.k || classify(t);
  const isPart = !!(t["building:part"] && t["building:part"] !== "no");
  let levels = ov?.lv ?? num(t["building:levels"]);
  let height = ov?.h ?? num(t.height);
  const roofH = num(t["roof:height"]) || 0;
  let minH = num(t.min_height);
  const minLv = num(t["building:min_level"]);
  if (minH == null && minLv != null) minH = minLv * 3.4;
  let estimated = false;
  if (height == null && levels != null) height = levels * (kind === "office" || kind === "hotel" ? 3.9 : kind === "retail" ? 4.6 : 3.3) + roofH + 0.8;
  if (height == null) {
    // deterministic estimate from footprint area + local context (Sogong/Myeongdong CBD)
    estimated = true;
    const h = hash(p.id);
    const d = Math.hypot(...centroid(outer));
    if (kind === "canopy") height = 4;
    else if (kind === "heritage") height = 7 + h * 4;
    else if (kind === "church") height = 14 + h * 8;
    else if (area < 80) height = 6 + h * 7;
    else if (area < 250) height = 9 + h * 15;
    else if (area < 700) height = 14 + h * 24;
    else height = 22 + h * (d < 350 ? 44 : 30);
    levels = Math.max(1, Math.round(height / 3.4));
  }
  if (levels == null) levels = Math.max(1, Math.round((height - (minH || 0)) / 3.6));
  if (!ov && kind === "shop" && (height >= 28 || levels >= 8)) kind = "office";
  const ys = outer.map(([x, z]) => groundY(x, z));
  const base = Math.min(...ys);
  const holes = p.holes.map((h) => simplify(h.concat([h[0]]), 0.12, true).slice(0, -1)).filter((h) => h.length >= 3);
  const c = centroid(outer);
  const b = {
    id: p.id,
    k: kind,
    h: r1(height),
    lv: levels,
    o: flat(outer),
    y: r1(base),
    c: [r1(c[0]), r1(c[1])],
    a: Math.round(area),
  };
  if (minH) b.mh = r1(minH);
  if (holes.length) b.hl = holes.map(flat);
  const name = ov?.n || t.name;
  if (name) b.n = name;
  let lm = ov?.lm || null;
  if (!lm && name) {
    for (const [re, tag] of LANDMARK_REGEX) if (re.test(name)) { lm = tag; break; }
  }
  if (lm) b.lm = lm;
  const rf = ov?.rf || t["roof:shape"];
  if (rf && rf !== "flat") b.rf = rf;
  if (t["building:colour"]) b.bc = t["building:colour"];
  if (t["roof:colour"]) b.rc = t["roof:colour"];
  if (t["building:material"]) b.bm = t["building:material"];
  if (isPart) b.part = 1;
  if (estimated && !ov) b.est = 1;
  if (Math.max(...ys) - base > 0.6) b.slope = r1(Math.max(...ys) - base);
  buildings.push(b);
}
const bRings = buildings.map((b) => { const r = []; for (let i = 0; i < b.o.length; i += 2) r.push([b.o[i], b.o[i + 1]]); return r; });
// spatial grid for point-in-building tests
const GRID = 24, bGrid = new Map();
buildings.forEach((b, i) => {
  const r = bRings[i]; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  for (let gx = Math.floor(x0 / GRID); gx <= Math.floor(x1 / GRID); gx++) for (let gz = Math.floor(z0 / GRID); gz <= Math.floor(z1 / GRID); gz++) {
    const k = gx + "," + gz; if (!bGrid.has(k)) bGrid.set(k, []); bGrid.get(k).push(i);
  }
});
function insideBuilding(x, z, margin = 0) {
  const k = Math.floor(x / GRID) + "," + Math.floor(z / GRID);
  for (const i of bGrid.get(k) || []) {
    if (buildings[i].mh > 3) continue; // elevated parts (bridges, overhangs) don't block ground
    if (pointInRing([x, z], bRings[i])) return true;
    if (margin > 0) {
      const r = bRings[i];
      for (let a = 0; a < r.length; a++) { const p = r[a], q = r[(a + 1) % r.length]; if (distSeg(x, z, p[0], p[1], q[0], q[1]) < margin) return true; }
    }
  }
  return false;
}
function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L2));
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}

// ---------------------------------------------------------------- roads
const CAR = new Set(["motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "service", "busway",
  "motorway_link", "trunk_link", "primary_link", "secondary_link", "tertiary_link"]);
const MAJOR = new Set(["motorway", "trunk", "primary", "secondary", "tertiary", "busway", "motorway_link", "trunk_link", "primary_link", "secondary_link", "tertiary_link"]);
const PATH = new Set(["footway", "pedestrian", "path", "steps", "cycleway", "corridor", "track"]);
function roadSpec(t) {
  const hw = t.highway, oneway = t.oneway === "yes" || t.oneway === "1" || t.junction === "roundabout" || /_link$/.test(hw) && t.oneway !== "no";
  let lanes = num(t.lanes);
  const lw = MAJOR.has(hw) ? 3.3 : 3.0;
  if (!lanes) lanes = { primary: oneway ? 3 : 4, secondary: oneway ? 2 : 4, tertiary: 2, busway: 1, residential: oneway ? 1 : 2, unclassified: 2, living_street: 1, service: 1 }[hw.replace("_link", "")] || 1;
  let width = num(t.width) || lanes * lw + (MAJOR.has(hw) ? 0.6 : 0);
  if (hw === "residential" && !t.lanes && !t.width) width = oneway ? 4.5 : 6;
  if (hw === "service" && !t.width) width = t.service === "parking_aisle" ? 5.5 : 4.2;
  if (hw === "living_street") width = num(t.width) || 4.5;
  return { oneway: oneway && t.oneway !== "-1" ? 1 : t.oneway === "-1" ? -1 : 0, lanes, width: r1(width) };
}
function clipPolyline(pts) {
  // Liang-Barsky against square [-HALF, HALF]^2, splitting into runs
  const runs = []; let cur = [];
  const inside = (p) => inArea(p[0], p[1]);
  for (let i = 0; i < pts.length - 1; i++) {
    let [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    let t0 = 0, t1 = 1; const dx = x1 - x0, dz = z1 - z0;
    let ok = true;
    for (const [p, q] of [[-dx, x0 + HALF], [dx, HALF - x0], [-dz, z0 + HALF], [dz, HALF - z0]]) {
      if (p === 0) { if (q < 0) { ok = false; break; } continue; }
      const r = q / p;
      if (p < 0) { if (r > t1) { ok = false; break; } if (r > t0) t0 = r; } else { if (r < t0) { ok = false; break; } if (r < t1) t1 = r; }
    }
    if (!ok) { if (cur.length > 1) runs.push(cur); cur = []; continue; }
    const a = [x0 + dx * t0, z0 + dz * t0], b = [x0 + dx * t1, z0 + dz * t1];
    if (!cur.length) cur.push(a);
    cur.push(b);
    if (t1 < 1) { runs.push(cur); cur = []; }
  }
  if (cur.length > 1) runs.push(cur);
  return runs.filter((r) => r.length > 1);
}

const roads = [], paths = [], carWays = [];
const nodeCarWays = new Map();
for (const w of ways.values()) {
  const t = w.tags; if (!t || !t.highway) continue;
  const underground = t.tunnel === "yes" || t.tunnel === "building_passage" && false || +t.layer < 0 || t.location === "underground" || t.indoor === "yes" || t.highway === "corridor";
  if (underground) continue;
  if (t.area === "yes" && t.highway === "pedestrian") continue; // handled as plaza area
  const pts = wayPts(w); if (pts.length < 2) continue;
  if (CAR.has(t.highway)) {
    const spec = roadSpec(t);
    carWays.push({ w, spec });
    for (const id of w.nodes) { if (!nodeCarWays.has(id)) nodeCarWays.set(id, []); nodeCarWays.get(id).push(carWays.length - 1); }
    for (const run of clipPolyline(pts)) {
      const r = { id: w.id, t: t.highway, w: spec.width, ln: spec.lanes, p: flat(run) };
      if (spec.oneway) r.ow = spec.oneway;
      if (t.name) r.n = t.name;
      if (t.bridge === "yes") r.br = 1;
      if (t.surface && !/asphalt|paved/.test(t.surface)) r.sf = t.surface;
      roads.push(r);
    }
  } else if (PATH.has(t.highway)) {
    const width = num(t.width) || { pedestrian: 5, footway: t.footway === "sidewalk" ? 3 : 2.2, steps: 2.5, path: 1.8, cycleway: 2, track: 3 }[t.highway] || 2;
    for (const run of clipPolyline(pts)) {
      const p = { id: w.id, t: t.highway, w: r1(width), p: flat(run) };
      if (t.footway) p.fw = t.footway;
      if (t.bridge === "yes") p.br = 1;
      paths.push(p);
    }
  }
}

// junction zones: nodes shared by >= 2 car ways where at least one is major
const junctions = new Map(); // nodeId -> {x,z,r}
for (const [id, list] of nodeCarWays) {
  const uniq = [...new Set(list)];
  if (uniq.length < 2) continue;
  const major = uniq.some((i) => MAJOR.has(carWays[i].w.tags.highway));
  const maxW = Math.max(...uniq.map((i) => carWays[i].spec.width));
  const p = P.get(id); if (!p) continue;
  junctions.set(id, { x: p[0], z: p[1], r: major ? maxW / 2 + 4 : maxW / 2 + 1.5, major });
}
const nearJunction = (x, z, extra = 0) => { for (const j of junctions.values()) if (Math.hypot(x - j.x, z - j.z) < j.r + extra) return j; return null; };

// polyline helpers
function resample(pts, step) {
  const out = []; let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az);
    let s = acc === 0 && i === 0 ? 0 : step - acc;
    while (s <= L) { const t = s / L; out.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx: (bx - ax) / L, dz: (bz - az) / L }); s += step; }
    acc = (acc + L) % step;
  }
  return out;
}
function offsetPolyline(pts, off) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    // right-hand normal in (x,z) with +z = south: travelling +x (east), right is +z (south)
    out.push([pts[i][0] - dz * off, pts[i][1] + dx * off]);
  }
  return out;
}
function cutByJunctions(pts, extra = 0) {
  // split polyline where it passes through junction zones
  const fine = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 1.0));
    for (let k = 0; k < n; k++) fine.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  fine.push(pts[pts.length - 1]);
  const runs = []; let cur = [];
  for (const p of fine) {
    if (nearJunction(p[0], p[1], extra)) { if (cur.length > 1) runs.push(cur); cur = []; } else cur.push(p);
  }
  if (cur.length > 1) runs.push(cur);
  return runs.map((r) => simplify(r, 0.05, false)).filter((r) => { let L = 0; for (let i = 1; i < r.length; i++) L += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); return L > 2; });
}

// ---------------------------------------------------------------- lane markings
// t: 'yc' yellow double center, 'wd' white dashed lane divider, 'we' white solid edge, 'sl' stop line
const markings = [];
for (const { w, spec } of carWays) {
  const hw = w.tags.highway; if (!MAJOR.has(hw) && !(hw === "residential" && spec.lanes >= 2 && spec.width >= 6)) continue;
  const pts = wayPts(w); if (pts.length < 2) continue;
  for (const run of clipPolyline(pts)) {
    for (const seg of cutByJunctions(run, 1)) {
      const half = spec.width / 2, lw = spec.width / spec.lanes;
      if (spec.oneway) {
        // divided carriageway: left edge = yellow center line (Korean convention), right edge white, dashed dividers
        markings.push({ t: "yc", p: flat(offsetPolyline(seg, -half + 0.35)) });
        markings.push({ t: "we", p: flat(offsetPolyline(seg, half - 0.25)) });
        for (let k = 1; k < spec.lanes; k++) markings.push({ t: "wd", p: flat(offsetPolyline(seg, -half + k * lw)) });
      } else {
        if (spec.lanes >= 2) markings.push({ t: "yc", p: flat(seg) });
        markings.push({ t: "we", p: flat(offsetPolyline(seg, half - 0.25)) });
        markings.push({ t: "we", p: flat(offsetPolyline(seg, -half + 0.25)) });
        const per = Math.floor(spec.lanes / 2);
        for (let k = 1; k < per; k++) { markings.push({ t: "wd", p: flat(offsetPolyline(seg, k * lw)) }); markings.push({ t: "wd", p: flat(offsetPolyline(seg, -k * lw)) }); }
      }
    }
  }
}

// ---------------------------------------------------------------- crosswalks
const crosswalks = [];
function roadAt(x, z) {
  // nearest car road segment: returns {dx,dz,width,dist,way}
  let best = null;
  for (const cw of carWays) {
    const pts = wayPts(cw.w);
    for (let i = 0; i < pts.length - 1; i++) {
      const d = distSeg(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (!best || d < best.dist) {
        const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1], L = Math.hypot(dx, dz) || 1;
        best = { dist: d, dx: dx / L, dz: dz / L, width: cw.spec.width, cw };
      }
    }
  }
  return best;
}
for (const w of ways.values()) {
  const t = w.tags; if (!t || t.highway !== "footway" || t.footway !== "crossing") continue;
  if (t.crossing === "unmarked" || t["crossing:markings"] === "no") continue;
  const pts = wayPts(w); if (pts.length < 2) continue;
  const a = pts[0], b = pts[pts.length - 1];
  if (!inArea(a[0], a[1]) || !inArea(b[0], b[1])) continue;
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 3) continue;
  crosswalks.push({ a: [r1(a[0]), r1(a[1])], b: [r1(b[0]), r1(b[1])], w: 5, sig: t.crossing === "traffic_signals" || t["crossing:signals"] === "yes" ? 1 : 0, src: "way" });
}
for (const n of nodes.values()) {
  const t = n.tags; if (!t || t.highway !== "crossing" || t.crossing === "unmarked" || t["crossing:markings"] === "no") continue;
  const [x, z] = P.get(n.id); if (!inArea(x, z)) continue;
  if (!nodeCarWays.has(n.id)) continue;
  if (crosswalks.some((c) => distSeg(x, z, c.a[0], c.a[1], c.b[0], c.b[1]) < 7)) continue;
  const ra = roadAt(x, z); if (!ra) continue;
  const half = ra.width / 2 + 0.3;
  const nx = -ra.dz, nz = ra.dx;
  crosswalks.push({ a: [r1(x - nx * half), r1(z - nz * half)], b: [r1(x + nx * half), r1(z + nz * half)], w: 5, sig: t.crossing === "traffic_signals" || t["crossing:signals"] === "yes" ? 1 : 0, src: "node" });
}

// ---------------------------------------------------------------- signals
// Vehicle heads at stop positions on each approach to a signalized node.
const sigNodes = [...nodes.values()].filter((n) => n.tags && n.tags.highway === "traffic_signals").map((n) => ({ id: n.id, p: P.get(n.id) })).filter((s) => s.p && inArea(s.p[0], s.p[1]));
// clusters (one intersection controller per cluster)
const clusters = [];
for (const s of sigNodes) {
  let c = clusters.find((c) => Math.hypot(c.x - s.p[0], c.z - s.p[1]) < 45);
  if (!c) { c = { x: s.p[0], z: s.p[1], members: [] }; clusters.push(c); }
  c.members.push(s);
  c.x = c.members.reduce((a, m) => a + m.p[0], 0) / c.members.length;
  c.z = c.members.reduce((a, m) => a + m.p[1], 0) / c.members.length;
}
const vsignals = [], stopLines = [];
clusters.forEach((c, ci) => {
  c.id = ci;
  const approaches = [];
  for (const s of c.members) {
    for (const wi of new Set(nodeCarWays.get(s.id) || [])) {
      const { w, spec } = carWays[wi];
      const idx = w.nodes.indexOf(s.id);
      const dirs = spec.oneway === 1 ? [1] : spec.oneway === -1 ? [-1] : [1, -1];
      for (const dir of dirs) {
        // travel direction arriving at node: previous node index = idx - dir
        const prevIdx = idx - dir; if (prevIdx < 0 || prevIdx >= w.nodes.length) continue;
        const pn = P.get(w.nodes[prevIdx]), sn = s.p; if (!pn) continue;
        let dx = sn[0] - pn[0], dz = sn[1] - pn[1]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
        const isJ = junctions.has(s.id);
        // stop position: before the junction box (or at the signal node for divided-road stop nodes)
        const back = isJ ? Math.min(L - 0.5, junctions.get(s.id).r + 2.5) : 1.0;
        const sx = sn[0] - dx * back, sz = sn[1] - dz * back;
        const half = spec.oneway ? spec.width / 2 : spec.width / 2;
        approaches.push({ x: sx, z: sz, dx, dz, half, oneway: !!spec.oneway, way: w.id, lanes: spec.lanes, width: spec.width, hw: w.tags.highway });
      }
    }
  }
  // dedupe approaches with similar heading within 25 m
  const kept = [];
  for (const a of approaches) {
    if (kept.some((k) => k.dx * a.dx + k.dz * a.dz > 0.85 && Math.hypot(k.x - a.x, k.z - a.z) < 25)) continue;
    kept.push(a);
  }
  // phase axis: principal heading of the first major approach
  const ref = kept.find((a) => MAJOR.has(a.hw)) || kept[0];
  for (const a of kept) {
    const g = ref ? (Math.abs(a.dx * ref.dx + a.dz * ref.dz) > 0.6 ? 0 : 1) : 0;
    const yaw = Math.atan2(a.dx, a.dz);
    // right edge of the approaching carriageway
    const rx = -a.dz, rz = a.dx; // right normal
    const off = a.oneway ? a.half : a.half;
    const laneSpan = a.oneway ? a.width : a.width / 2;
    vsignals.push({ c: ci, g, x: r1(a.x + rx * (off + 0.9)), z: r1(a.z + rz * (off + 0.9)), yaw: +yaw.toFixed(3), arm: r1(Math.min(laneSpan * 0.7 + 1.2, 9)), way: a.way });
    // stop line spans the lanes in this travel direction
    const l0 = a.oneway ? -a.half : 0, l1 = a.half;
    stopLines.push({ c: ci, g, a: [r1(a.x + rx * l0), r1(a.z + rz * l0)], b: [r1(a.x + rx * l1), r1(a.z + rz * l1)], way: a.way, dx: +a.dx.toFixed(3), dz: +a.dz.toFixed(3) });
  }
});
for (const s of stopLines) markings.push({ t: "sl", p: [s.a[0], s.a[1], s.b[0], s.b[1]] });
// pedestrian heads at both ends of signalized crosswalks near clusters
const psignals = [];
for (const cwk of crosswalks) {
  const mx = (cwk.a[0] + cwk.b[0]) / 2, mz = (cwk.a[1] + cwk.b[1]) / 2;
  const cl = clusters.find((c) => Math.hypot(c.x - mx, c.z - mz) < 60);
  if (!cl && !cwk.sig) continue;
  cwk.sig = 1;
  const dx = cwk.b[0] - cwk.a[0], dz = cwk.b[1] - cwk.a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
  // pedestrians crossing perpendicular to the vehicle phase that runs along this crosswalk
  let g = 1;
  if (cl) {
    const rd = roadAt(mx, mz);
    const across = rd ? Math.abs(ux * rd.dx + uz * rd.dz) < 0.5 : true;
    const ref = vsignals.find((v) => v.c === cl.id && v.g === 0);
    if (ref && rd) { const along0 = Math.abs(Math.sin(ref.yaw) * rd.dx + Math.cos(ref.yaw) * rd.dz) > 0.6; g = along0 ? 1 : 0; }
    cwk.c = cl.id; cwk.g = g; void across;
  }
  psignals.push({ c: cwk.c ?? -1, g, x: r1(cwk.a[0] - ux * 0.8), z: r1(cwk.a[1] - uz * 0.8), yaw: +Math.atan2(ux, uz).toFixed(3) });
  psignals.push({ c: cwk.c ?? -1, g, x: r1(cwk.b[0] + ux * 0.8), z: r1(cwk.b[1] + uz * 0.8), yaw: +Math.atan2(-ux, -uz).toFixed(3) });
}

// ---------------------------------------------------------------- areas
const areaKind = (t) => {
  if (t.natural === "water" || t.waterway === "riverbank" || t.water) return "water";
  if (t.leisure === "park" || t.leisure === "garden" || t.landuse === "grass" || t.landuse === "recreation_ground" || t.landuse === "meadow" || t.natural === "grassland" || t.natural === "heath") return "grass";
  if (t.natural === "wood" || t.landuse === "forest" || t.natural === "scrub") return "wood";
  if (t.amenity === "parking" && t.parking !== "underground" && t.parking !== "multi-storey") return "parking";
  if (t.highway === "pedestrian" && t.area === "yes" || t.place === "square" || t["area:highway"] === "pedestrian" || t.leisure === "outdoor_seating") return "plaza";
  if (t["area:highway"] === "traffic_island") return "island";
  if (t.natural === "sand" || t.leisure === "pitch" || t.leisure === "playground") return "sand";
  return null;
};
const areas = [];
for (const p of polygonsWhere((t) => !!areaKind(t) && !isBuilding(t))) {
  const c = centroid(p.outer);
  if (!p.outer.some(([x, z]) => inArea(x, z, 60)) && !inArea(c[0], c[1])) continue;
  const o = simplify(p.outer.concat([p.outer[0]]), 0.2, true).slice(0, -1);
  if (o.length < 3) continue;
  const a = { k: areaKind(p.tags), o: flat(o) };
  if (p.holes.length) a.hl = p.holes.map((h) => flat(h));
  if (p.tags.name) a.n = p.tags.name;
  areas.push(a);
}
// waterways as lines (Cheonggyecheon)
const waterways = [];
for (const w of ways.values()) {
  const t = w.tags; if (!t || !t.waterway || t.tunnel === "culvert" || t.tunnel === "yes") continue;
  for (const run of clipPolyline(wayPts(w))) waterways.push({ t: t.waterway, w: num(t.width) || (t.waterway === "river" ? 12 : 5), p: flat(run), n: t.name });
}

// ---------------------------------------------------------------- props
const nearCrosswalk = (x, z, d) => crosswalks.some((c) => distSeg(x, z, c.a[0], c.a[1], c.b[0], c.b[1]) < d);
const onCarRoad = (x, z, pad = 0) => {
  for (const cw of carWays) {
    const pts = wayPts(cw.w);
    for (let i = 0; i < pts.length - 1; i++) if (distSeg(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) < cw.spec.width / 2 + pad) return true;
  }
  return false;
};
// trees: OSM nodes + tree rows
const trees = [];
for (const n of nodes.values()) {
  if (!n.tags || n.tags.natural !== "tree") continue;
  const [x, z] = P.get(n.id); if (!inArea(x, z)) continue;
  trees.push({ x: r1(x), z: r1(z), s: +(0.85 + hash(n.id) * 0.4).toFixed(2), sp: /ginkgo|은행/i.test(n.tags.species || n.tags.genus || "") ? "g" : n.tags.leaf_type === "needleleaved" ? "p" : "z", src: "osm" });
}
for (const w of ways.values()) {
  if (!w.tags || w.tags.natural !== "tree_row") continue;
  for (const run of clipPolyline(wayPts(w))) for (const s of resample(run, 8)) trees.push({ x: r1(s.x), z: r1(s.z), s: +(0.85 + hash(w.id + Math.round(s.x * 10)) * 0.35).toFixed(2), sp: "z", src: "row" });
}
// procedural street trees (ginkgo / zelkova, typical for Jung-gu boulevards) where OSM has none
const lamps = [];
for (const { w, spec } of carWays) {
  const hw = w.tags.highway;
  const major = MAJOR.has(hw);
  const pts = wayPts(w); if (pts.length < 2) continue;
  for (const run of clipPolyline(pts)) {
    const sides = spec.oneway ? [1] : [1, -1];
    for (const side of sides) {
      // lamps
      const lampStep = major ? 30 : 24;
      const lampOff = (spec.width / 2 + (major ? 0.7 : 0.4)) * side;
      for (const s of resample(run, lampStep)) {
        const x = s.x - s.dz * lampOff, z = s.z + s.dx * lampOff;
        if (!inArea(x, z) || nearJunction(x, z, 2) || nearCrosswalk(x, z, 4) || insideBuilding(x, z, 0.6) || onCarRoad(x, z, 0.3)) continue;
        if (lamps.some((l) => Math.hypot(l.x - x, l.z - z) < 12)) continue;
        lamps.push({ x: r1(x), z: r1(z), yaw: +Math.atan2(-s.dz * side * -1, s.dx * side * -1).toFixed(3), t: major ? "b" : "a" });
      }
      if (!major || hw === "busway") continue;
      // street trees between lamps
      const treeOff = (spec.width / 2 + 1.7) * side;
      for (const s of resample(run, 9)) {
        const x = s.x - s.dz * treeOff, z = s.z + s.dx * treeOff;
        if (!inArea(x, z) || nearJunction(x, z, 5) || nearCrosswalk(x, z, 5) || insideBuilding(x, z, 1.4) || onCarRoad(x, z, 0.8)) continue;
        if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 6.5) || lamps.some((l) => Math.hypot(l.x - x, l.z - z) < 3)) continue;
        const h = hash(Math.round((x + 1000) * 7 + (z + 1000) * 13));
        trees.push({ x: r1(x), z: r1(z), s: +(0.9 + h * 0.3).toFixed(2), sp: hw === "primary" ? "g" : "z", src: "gen" });
      }
    }
  }
}
const busStops = [];
for (const n of nodes.values()) {
  const t = n.tags; if (!t || !(t.highway === "bus_stop" || t.public_transport === "platform" && t.bus === "yes")) continue;
  const [x, z] = P.get(n.id); if (!inArea(x, z)) continue;
  if (busStops.some((b) => Math.hypot(b.x - x, b.z - z) < 8)) continue;
  const ra = roadAt(x, z); if (!ra) continue;
  busStops.push({ x: r1(x), z: r1(z), yaw: +Math.atan2(ra.dx, ra.dz).toFixed(3), n: t.name || "", ref: t["local_ref"] || t.ref || "" });
}
const subway = [];
for (const n of nodes.values()) {
  const t = n.tags; if (!t || t.railway !== "subway_entrance") continue;
  const [x, z] = P.get(n.id); if (!inArea(x, z)) continue;
  const ra = roadAt(x, z);
  subway.push({ x: r1(x), z: r1(z), yaw: ra ? +Math.atan2(ra.dx, ra.dz).toFixed(3) : 0, ref: t.ref || "", n: t.name || "" });
}

// ---------------------------------------------------------------- nav graph (vehicles)
// Split car ways at junction nodes into edges; directed edges per allowed direction.
const vNodes = new Map(); let vnId = 0;
const vNodeOf = (osmId) => { if (!vNodes.has(osmId)) vNodes.set(osmId, { i: vnId++, osm: osmId, p: P.get(osmId), out: [] }); return vNodes.get(osmId); };
const vEdges = [];
for (const { w, spec } of carWays) {
  const hw = w.tags.highway;
  if (hw === "service" && (w.tags.service === "parking_aisle" || w.tags.service === "driveway")) continue;
  const ids = w.nodes.filter((id) => P.get(id));
  let start = 0;
  for (let i = 1; i < ids.length; i++) {
    const split = i === ids.length - 1 || junctions.has(ids[i]) || (nodeCarWays.get(ids[i]) || []).length > 1;
    if (!split) continue;
    const seg = ids.slice(start, i + 1);
    const pts = seg.map((id) => P.get(id));
    if (pts.some(([x, z]) => !inArea(x, z, 40))) { start = i; continue; }
    let L = 0; for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    const dirs = spec.oneway === 1 ? [1] : spec.oneway === -1 ? [-1] : [1, -1];
    for (const d of dirs) {
      const P2 = d === 1 ? pts : pts.slice().reverse();
      const a = vNodeOf(d === 1 ? seg[0] : seg[seg.length - 1]), b = vNodeOf(d === 1 ? seg[seg.length - 1] : seg[0]);
      const lanes = spec.oneway ? spec.lanes : Math.max(1, Math.floor(spec.lanes / 2));
      const e = { i: vEdges.length, a: a.i, b: b.i, way: w.id, hw, ln: lanes, w: spec.width, ow: spec.oneway ? 1 : 0, L: r1(L), p: flat(P2), st: [] };
      vEdges.push(e); a.out.push(e.i);
    }
    start = i;
  }
}
// attach stop lines to edges (distance along edge)
function projectOnPolyline(flatPts, x, z) {
  let best = { d: Infinity, s: 0 }, acc = 0;
  for (let i = 0; i < flatPts.length - 2; i += 2) {
    const ax = flatPts[i], az = flatPts[i + 1], bx = flatPts[i + 2], bz = flatPts[i + 3];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9, L = Math.sqrt(L2);
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best.d) best = { d, s: acc + L * t, tx: dx / L, tz: dz / L };
    acc += L;
  }
  return best;
}
for (const s of stopLines) {
  const mx = (s.a[0] + s.b[0]) / 2, mz = (s.a[1] + s.b[1]) / 2;
  for (const e of vEdges) {
    if (e.way !== s.way) continue;
    const pr = projectOnPolyline(e.p, mx, mz);
    if (pr.d < e.w + 2 && pr.tx * s.dx + pr.tz * s.dz > 0.7) e.st.push({ s: r1(pr.s), c: s.c, g: s.g });
  }
}
// pedestrian crosswalk conflicts on edges (cars yield at unsignalized crosswalks)
for (const e of vEdges) {
  e.cw = [];
  crosswalks.forEach((c, ci) => {
    const mx = (c.a[0] + c.b[0]) / 2, mz = (c.a[1] + c.b[1]) / 2;
    const pr = projectOnPolyline(e.p, mx, mz);
    if (pr.d < e.w / 2 + 3) e.cw.push({ s: r1(pr.s), i: ci });
  });
  if (!e.cw.length) delete e.cw;
  if (!e.st.length) delete e.st;
}

// ---------------------------------------------------------------- nav graph (pedestrians)
// footways + pedestrian streets + alleys + crossings, joined by shared OSM nodes
const pNodes = new Map(); let pnId = 0;
const pNodeOf = (osmId) => { if (!pNodes.has(osmId)) { const p = P.get(osmId); pNodes.set(osmId, { i: pnId++, x: r1(p[0]), z: r1(p[1]), n: [] }); } return pNodes.get(osmId); };
const walkable = (t) => (PATH.has(t.highway) && t.highway !== "cycleway") || ["residential", "living_street", "service", "unclassified"].includes(t.highway);
for (const w of ways.values()) {
  const t = w.tags; if (!t || !t.highway || !walkable(t)) continue;
  if (t.tunnel === "yes" || +t.layer < 0 || t.indoor === "yes" || t.highway === "corridor") continue;
  const ids = w.nodes.filter((id) => { const p = P.get(id); return p && inArea(p[0], p[1], -20); });
  for (let i = 0; i < ids.length - 1; i++) {
    const a = pNodeOf(ids[i]), b = pNodeOf(ids[i + 1]);
    if (a === b) continue;
    if (!a.n.includes(b.i)) a.n.push(b.i);
    if (!b.n.includes(a.i)) b.n.push(a.i);
  }
}
const pList = [...pNodes.values()].sort((a, b) => a.i - b.i);

// ---------------------------------------------------------------- TOPIS offline stats (Seoul CBD / Euljiro & Namdaemun-ro 24h curves)
// Baked offline from Seoul TOPIS downtown speed & traffic volume statistics (no runtime API calls).
const topis = {
  source: "Offline-baked Seoul CBD (Euljiro / Namdaemun-ro / Sogong-ro) 24-hour TOPIS statistical profile",
  // Average corridor speed (km/h) by KST hour 0..23
  speedWeekday: [42, 45, 47, 48, 46, 41, 34, 24, 17, 19, 21, 20, 18, 20, 19, 18, 17, 15, 13, 16, 22, 27, 32, 37],
  speedWeekend: [41, 44, 46, 48, 47, 45, 42, 38, 33, 28, 24, 20, 18, 17, 16, 16, 17, 18, 19, 22, 26, 30, 35, 39],
  // Relative traffic volume (0..1) by KST hour 0..23
  volWeekday: [0.22, 0.14, 0.09, 0.08, 0.11, 0.24, 0.48, 0.78, 0.96, 0.88, 0.76, 0.79, 0.85, 0.80, 0.82, 0.86, 0.91, 0.98, 1.00, 0.89, 0.72, 0.58, 0.44, 0.31],
  volWeekend: [0.26, 0.17, 0.11, 0.09, 0.10, 0.15, 0.24, 0.36, 0.50, 0.64, 0.76, 0.86, 0.92, 0.95, 0.96, 0.94, 0.90, 0.85, 0.78, 0.70, 0.60, 0.48, 0.38, 0.30],
  // Pedestrian density (0..1) by KST hour 0..23 (Sogong-dong / Myeongdong office+shopping rhythm)
  pedWeekday: [0.14, 0.07, 0.04, 0.03, 0.05, 0.12, 0.32, 0.72, 0.96, 0.68, 0.58, 0.84, 1.00, 0.82, 0.64, 0.66, 0.74, 0.92, 0.98, 0.82, 0.64, 0.48, 0.32, 0.20],
  pedWeekend: [0.18, 0.10, 0.06, 0.04, 0.04, 0.07, 0.14, 0.24, 0.36, 0.54, 0.74, 0.88, 0.95, 0.98, 1.00, 0.98, 0.95, 0.90, 0.84, 0.74, 0.60, 0.44, 0.30, 0.22],
};

// ---------------------------------------------------------------- write
const landmarkNames = buildings.filter((b) => b.n && b.h > 40).map((b) => `${b.n} (${b.h}m)`);
const map = {
  meta: {
    name: "OPERATION NORN — Sogong-dong / Euljiro 1-ga",
    origin: ORIGIN, bbox: BBOX, radius: DATA_RADIUS_M, playRadius: PLAY_RADIUS_M,
    attribution: "Map data © OpenStreetMap contributors (ODbL 1.0). Elevation: Mapzen Terrain Tiles / AWS Open Data. Traffic curves: offline-baked Seoul TOPIS stats. Shop names and signage are fictional.",
    osmTimestamp: osm.osm3s?.timestamp_osm_base,
    builtAt: new Date().toISOString(),
  },
  terrain: { cell: hm.cell, n: hm.n, x0: hm.x0, z0: hm.z0, unit: "dm", data: hm.data, originElevation: hm.originElevation },
  topis,
  buildings, roads, paths, areas, waterways, markings, crosswalks,
  signals: { clusters: clusters.map((c) => ({ x: r1(c.x), z: r1(c.z) })), vehicle: vsignals, ped: psignals },
  props: { lamps, trees, busStops, subway },
  nav: { vNodes: [...vNodes.values()].sort((a, b) => a.i - b.i).map((n) => ({ x: r1(n.p[0]), z: r1(n.p[1]), o: n.out })), vEdges, pNodes: pList },
};
await mkdir(join(root, "src/data"), { recursive: true });
await mkdir(join(root, "public/data"), { recursive: true });
const json = JSON.stringify(map);
await writeFile(join(root, "src/data/map.json"), json);
const { gzipSync } = await import("node:zlib");
const gz = gzipSync(Buffer.from(json), { level: 9 });
await writeFile(join(root, "public/data/map.json.gz"), gz);
console.log(`[map] wrote src/data/map.json (${(json.length / 1024).toFixed(0)} KB) + public/data/map.json.gz (${(gz.length / 1024).toFixed(0)} KB)`);
console.table({
  buildings: buildings.length, "  estimatedHeight": buildings.filter((b) => b.est).length, "  parts": buildings.filter((b) => b.part).length,
  roads: roads.length, paths: paths.length, areas: areas.length, waterways: waterways.length, markings: markings.length,
  crosswalks: crosswalks.length, signalClusters: clusters.length, vehicleSignals: vsignals.length, pedSignals: psignals.length,
  lamps: lamps.length, trees: trees.length, "  treesOSM": trees.filter((t) => t.src !== "gen").length, busStops: busStops.length, subwayExits: subway.length,
  vNodes: vNodes.size, vEdges: vEdges.length, pNodes: pList.length,
});
console.log("[map] landmarks:", landmarkNames.slice(0, 30).join(", "));
