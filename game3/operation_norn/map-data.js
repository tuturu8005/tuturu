// OPERATION NORN — Real-Scale Sogong-dong / Euljiro 30 (Lotte Hotel Seoul) Spatial Layout
// 1 unit = 1 meter. +X = East (Euljiro 1-ga / Myeongdong), -X = West (Seoul Plaza / City Hall)
// -Z = North (DOUZONE Tower / Cheonggyecheon), +Z = South (Lotte Hotel Seoul Main Tower / Namsan)

export const WORLD = {
  // Walkable player bounds
  walkMinX: -72,
  walkMaxX: 72,
  walkMinZ: -22.8,
  walkMaxZ: 43.8,

  // Euljiro roadway extents
  roadMinX: -145,
  roadMaxX: 145,
  roadHalfW: 12.0, // Z = -12.0 .. +12.0 (24m wide 6-lane Seoul boulevard)
  medianHalfW: 1.05,
  sidewalkY: 0.16,
  sidewalkSouthEnd: 19.5,
  sidewalkNorthEnd: -19.5,

  // Hero spawn point: Cinematic 2-point diagonal street view down Euljiro framing sky, Lotte Hotel, Porte-Cochère, Waterfall & Tree, and Lotte Dept!
  spawn: {
    x: -24.0,
    y: 1.72,
    z: -15.2,
    yaw: Math.PI + 0.50,
    pitch: 0.14
  }
};

// 6 Traffic lanes along Euljiro (3 Westbound, 3 Eastbound)
export const TRAFFIC_LANES = [
  { id: "W0", dir: -1, z: -2.85, speedBase: 12.8, busAllowed: false },
  { id: "W1", dir: -1, z: -6.25, speedBase: 11.2, busAllowed: false },
  { id: "W2", dir: -1, z: -9.75, speedBase: 9.4,  busAllowed: true, busStopX: -4.0 },
  { id: "E0", dir:  1, z:  2.85, speedBase: 12.8, busAllowed: false },
  { id: "E1", dir:  1, z:  6.25, speedBase: 11.2, busAllowed: false },
  { id: "E2", dir:  1, z:  9.75, speedBase: 9.4,  busAllowed: true, busStopX: -3.0 }
];

// Two synchronized Seoul crosswalks across Euljiro
export const CROSSWALKS = [
  {
    id: "CW_EAST",
    xCenter: 26.0,
    width: 8.2,
    minX: 21.9,
    maxX: 30.1,
    stopWestX: 32.0, // Westbound (-X) stops before entering east side of crosswalk
    stopEastX: 20.0  // Eastbound (+X) stops before entering west side of crosswalk
  },
  {
    id: "CW_WEST",
    xCenter: -43.0,
    width: 7.2,
    minX: -46.6,
    maxX: -39.4,
    stopWestX: -37.5,
    stopEastX: -48.5
  }
];

// Lotte Hotel Porte-Cochère Valet Driveway Spline (curves in from Eastbound Euljiro -> drops off -> exits back)
export const VALET_LOOP_POINTS = [
  [-52.0, 9.75],
  [-32.0, 10.1],
  [-24.0, 14.5],
  [-17.5, 24.5],
  [-12.5, 34.8],
  [-5.0,  37.2],
  [3.0,   37.2], // Drop-off pause zone directly under Porte-Cochère canopy!
  [10.5,  36.4],
  [14.8,  27.5],
  [16.2,  16.0],
  [19.5,  10.3],
  [48.0,  9.75]
];

// Streetlight pole coordinates along both curbs + hotel plaza (used for InstancedMesh)
export const STREETLIGHT_POSITIONS = [
  // North curb (facing south into Euljiro)
  { x: -64, z: -12.75, rotY: 0 },
  { x: -34, z: -12.75, rotY: 0 },
  { x: -12, z: -12.75, rotY: 0 },
  { x: 10,  z: -12.75, rotY: 0 },
  { x: 42,  z: -12.75, rotY: 0 },
  { x: 66,  z: -12.75, rotY: 0 },
  // South curb (facing north into Euljiro)
  { x: -64, z: 12.75, rotY: Math.PI },
  { x: -34, z: 12.75, rotY: Math.PI },
  { x: -12, z: 12.75, rotY: Math.PI },
  { x: 10,  z: 12.75, rotY: Math.PI },
  { x: 42,  z: 12.75, rotY: Math.PI },
  { x: 66,  z: 12.75, rotY: Math.PI },
  // Hotel plaza warm architectural light bollards/posts
  { x: -35, z: 21.5, rotY: Math.PI },
  { x: -9,  z: 21.5, rotY: Math.PI },
  { x: 18,  z: 21.5, rotY: Math.PI },
  { x: 31,  z: 24.0, rotY: Math.PI * 0.5 }
];

// Seasonal street trees (Ginkgo/Cherry/Winter illumination along Euljiro + Hotel plaza)
export const STREET_TREES = [
  // South sidewalk (Euljiro hotel frontage)
  { x: -68, z: 13.8, scale: 1.08, type: "deciduous" },
  { x: -55, z: 13.8, scale: 1.00, type: "deciduous" },
  { x: -29, z: 13.8, scale: 1.12, type: "deciduous" },
  { x: -17, z: 13.8, scale: 0.96, type: "deciduous" },
  { x: 5.5, z: 13.8, scale: 1.04, type: "deciduous" },
  { x: 14.2, z: 13.8, scale: 0.98, type: "deciduous" },
  { x: 46, z: 13.8, scale: 1.10, type: "deciduous" },
  { x: 58, z: 13.8, scale: 1.02, type: "deciduous" },
  { x: 70, z: 13.8, scale: 1.06, type: "deciduous" },
  // North sidewalk (DOUZONE / Hana side)
  { x: -68, z: -13.8, scale: 1.04, type: "deciduous" },
  { x: -55, z: -13.8, scale: 1.08, type: "deciduous" },
  { x: -28, z: -13.8, scale: 1.02, type: "deciduous" },
  { x: -16, z: -13.8, scale: 0.96, type: "deciduous" },
  { x: 6.0, z: -13.8, scale: 1.06, type: "deciduous" },
  { x: 17.5, z: -13.8, scale: 1.00, type: "deciduous" },
  { x: 46, z: -13.8, scale: 1.12, type: "deciduous" },
  { x: 58, z: -13.8, scale: 1.04, type: "deciduous" },
  { x: 70, z: -13.8, scale: 0.98, type: "deciduous" },
  // Lotte Hotel waterfall garden & plaza evergreens (stay green year-round!)
  { x: -35.5, z: 25.0, scale: 0.88, type: "evergreen" },
  { x: -35.5, z: 32.5, scale: 0.96, type: "evergreen" },
  { x: -12.5, z: 24.5, scale: 0.85, type: "evergreen" },
  { x: -25.0, z: 36.2, scale: 1.05, type: "evergreen" },
  { x: 18.8, z: 28.5, scale: 0.84, type: "evergreen" },
  { x: 18.8, z: 36.5, scale: 0.90, type: "evergreen" }
];

// Subway Exits (Seoul Metro Line 2 — Euljiro 1(il)-ga Station)
export const SUBWAY_EXITS = [
  { id: "EXIT_7", num: "7", side: "south", x: 35.2, z: 16.0, facing: -1 },
  { id: "EXIT_2", num: "2", side: "north", x: 35.2, z: -16.0, facing: 1 }
];

// Seoul Bus Stops (South: Lotte Dept/Hotel, North: DOUZONE/Euljiro 1-ga)
export const BUS_STOPS = [
  { id: "BUS_S", name: "롯데백화점 · 을지로입구", x: -3.2, z: 13.5, facing: -1 },
  { id: "BUS_N", name: "을지로입구 · 광교방면", x: -4.2, z: -13.5, facing: 1 }
];

// Outer Seoul CBD Skyline Ring (low-poly atmospheric perimeter towers, 125m..240m away)
export const SKYLINE_TOWERS = [
  // North-West (City Hall / Gwanghwamun / Press Center)
  { x: -122, z: -48, w: 32, d: 28, h: 96, style: "glass" },
  { x: -108, z: -96, w: 36, d: 30, h: 118, style: "stone" },
  { x: -64,  z: -102, w: 30, d: 26, h: 126, style: "glass" },
  { x: -20,  z: -108, w: 38, d: 28, h: 138, style: "glass" },
  { x: 28,   z: -106, w: 34, d: 30, h: 132, style: "silver" },
  { x: 76,   z: -100, w: 32, d: 28, h: 114, style: "glass" },
  { x: 118,  z: -56, w: 34, d: 30, h: 122, style: "silver" },
  { x: 132,  z: -14, w: 28, d: 24, h: 86,  style: "stone" },
  // East (Euljiro 2-ga / Ferrum Tower / Pine Avenue / Signature)
  { x: 136,  z: 36,  w: 36, d: 32, h: 116, style: "glass" },
  { x: 146,  z: 84,  w: 38, d: 34, h: 128, style: "silver" },
  { x: 112,  z: 116, w: 34, d: 30, h: 102, style: "stone" },
  // South (Myeongdong / Hoehyeon / Bank of Korea / Namsan foreground)
  { x: 64,   z: 118, w: 38, d: 32, h: 98,  style: "stone" },
  { x: 12,   z: 122, w: 40, d: 32, h: 108, style: "glass" },
  { x: -42,  z: 120, w: 34, d: 30, h: 94,  style: "stone" },
  { x: -94,  z: 112, w: 36, d: 30, h: 112, style: "glass" },
  // West (The Plaza Hotel / Seoul City Hall / Sogong-ro)
  { x: -124, z: 58,  w: 34, d: 30, h: 92,  style: "glass" },
  { x: -132, z: 16,  w: 30, d: 24, h: 78,  style: "stone" },
  // Far dramatic ring (170m..220m)
  { x: -172, z: -90, w: 42, d: 36, h: 146, style: "glass" },
  { x: -92,  z: -168, w: 44, d: 36, h: 158, style: "silver" },
  { x: 10,   z: -175, w: 46, d: 36, h: 164, style: "glass" },
  { x: 105,  z: -162, w: 40, d: 34, h: 148, style: "glass" },
  { x: 185,  z: -74, w: 42, d: 36, h: 140, style: "silver" },
  { x: 186,  z: 48,  w: 44, d: 36, h: 136, style: "glass" },
  { x: -176, z: 92,  w: 40, d: 34, h: 124, style: "stone" }
];

// Ground surface material lookup for surface-aware footsteps!
export function getSurfaceTypeAt(x, z) {
  if (Math.abs(z) < WORLD.roadHalfW) return "asphalt";
  if (z > 32.5 && x > -13 && x < 16) return "marble"; // Hotel porte-cochère marble apron
  return "granite"; // Seoul granite sidewalk & plaza
}
