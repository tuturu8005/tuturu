// OPERATION NORN — Stage 1 / offline data pipeline
// Downloads raw OpenStreetMap data (ODbL 1.0) around Lotte Hotel Seoul.
// Runs offline at build time only. The game never calls a map API at runtime.
import { writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { BBOX } from "./area.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "data", "raw", "osm.json");

const MIRRORS = [
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass-api.de/api/interpreter",
];

const b = `${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east}`;
const query = `[out:json][timeout:120][bbox:${b}];
(
  way["building"]; relation["building"];
  way["building:part"]; relation["building:part"];
  way["highway"];
  way["area:highway"];
  node["highway"~"traffic_signals|crossing|bus_stop|street_lamp|stop"];
  node["railway"~"subway_entrance|station|stop"];
  node["public_transport"];
  node["natural"="tree"];
  way["natural"]; relation["natural"];
  way["leisure"]; relation["leisure"];
  way["landuse"]; relation["landuse"];
  way["amenity"]; node["amenity"];
  way["waterway"]; way["water"];
  way["barrier"];
  way["man_made"];
  way["railway"];
  node["shop"]; node["tourism"]; node["office"];
);
out body;
>;
out skel qt;`;

async function tryMirror(url) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "operation-norn-pipeline/1.0" },
    body: "data=" + encodeURIComponent(query),
    signal: AbortSignal.timeout(150000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 160)}`);
  const json = JSON.parse(text);
  if (!json.elements?.length) throw new Error("empty result");
  return json;
}

let data = null;
for (let attempt = 0; attempt < 3 && !data; attempt++) {
  for (const m of MIRRORS) {
    try {
      console.log(`[osm] trying ${m} (attempt ${attempt + 1})`);
      data = await tryMirror(m);
      console.log(`[osm] ok from ${m}: ${data.elements.length} elements`);
      break;
    } catch (e) {
      console.warn(`[osm] ${m} failed: ${e.message}`);
    }
  }
  if (!data) await new Promise((r) => setTimeout(r, 12000));
}
if (!data) {
  console.error("[osm] all mirrors failed");
  process.exit(1);
}
await mkdir(dirname(out), { recursive: true });
await writeFile(out, JSON.stringify(data));
const counts = {};
for (const e of data.elements) counts[e.type] = (counts[e.type] || 0) + 1;
console.log("[osm] saved", out, counts);
