// OPERATION NORN — area definition + local projection (shared by all pipeline tools)
// Origin: Lotte Hotel Seoul main entrance area (Euljiro 30, Sogong-dong).
export const ORIGIN = { lat: 37.5653, lon: 126.981 };

// Full data radius (skyline context). Play zone is much smaller (see PLAY_RADIUS).
export const DATA_RADIUS_M = 650;
export const PLAY_RADIUS_M = 220;

const M_PER_DEG_LAT = 110574;
const M_PER_DEG_LON = 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180);

export const BBOX = {
  south: ORIGIN.lat - DATA_RADIUS_M / M_PER_DEG_LAT,
  north: ORIGIN.lat + DATA_RADIUS_M / M_PER_DEG_LAT,
  west: ORIGIN.lon - DATA_RADIUS_M / M_PER_DEG_LON,
  east: ORIGIN.lon + DATA_RADIUS_M / M_PER_DEG_LON,
};

// Three.js convention: +x = east, +z = south, +y = up. Units: meters.
export function project(lat, lon) {
  return [(lon - ORIGIN.lon) * M_PER_DEG_LON, -(lat - ORIGIN.lat) * M_PER_DEG_LAT];
}
export function unproject(x, z) {
  return [ORIGIN.lat - z / M_PER_DEG_LAT, ORIGIN.lon + x / M_PER_DEG_LON];
}
