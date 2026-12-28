// OPERATION NORN — Real-Time KST (Asia/Seoul) Astronomy, Season & Urban Rhythm Engine
// Strictly synced to real South Korea (UTC+9) year, month, day, hour, minute, second.

const SEOUL_LAT_DEG = 37.5653; // Lotte Hotel Seoul (Euljiro 30, Sogong-dong)
const SEOUL_LON_DEG = 126.9810;
const KST_OFFSET_MS = 9 * 3600 * 1000;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const WEEKDAYS_KO = ["일", "월", "화", "수", "목", "금", "토"];
const WEEKDAYS_EN = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpHex(hexA, hexB, t) {
  const ct = clamp(t, 0, 1);
  const ar = (hexA >> 16) & 255, ag = (hexA >> 8) & 255, ab = hexA & 255;
  const br = (hexB >> 16) & 255, bg = (hexB >> 8) & 255, bb = hexB & 255;
  const r = Math.round(ar + (br - ar) * ct);
  const g = Math.round(ag + (bg - ag) * ct);
  const b = Math.round(ab + (bb - ab) * ct);
  return (r << 16) | (g << 8) | b;
}

function getDayOfYear(year, month, day) {
  const start = Date.UTC(year, 0, 0);
  const cur = Date.UTC(year, month - 1, day);
  return Math.floor((cur - start) / 86400000);
}

export function getKSTDateParts(nowMs = Date.now()) {
  const kst = new Date(nowMs + KST_OFFSET_MS);
  const year = kst.getUTCFullYear();
  const month = kst.getUTCMonth() + 1;
  const day = kst.getUTCDate();
  const weekday = kst.getUTCDay();
  const hour = kst.getUTCHours();
  const minute = kst.getUTCMinutes();
  const second = kst.getUTCSeconds();
  const ms = kst.getUTCMilliseconds();
  const hourDecimal = hour + minute / 60 + (second + ms / 1000) / 3600;
  const doy = getDayOfYear(year, month, day);
  const isWeekend = weekday === 0 || weekday === 6;

  const pad2 = (n) => (n < 10 ? "0" + n : "" + n);
  return {
    nowMs,
    year,
    month,
    day,
    weekday,
    weekdayKo: WEEKDAYS_KO[weekday],
    weekdayEn: WEEKDAYS_EN[weekday],
    isWeekend,
    hour,
    minute,
    second,
    ms,
    hourDecimal,
    doy,
    dateText: `${year}.${pad2(month)}.${pad2(day)} (${WEEKDAYS_KO[weekday]})`,
    dateEnText: `${year}.${pad2(month)}.${pad2(day)} ${WEEKDAYS_EN[weekday]}`,
    timeText: `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`,
    shortTimeText: `${pad2(hour)}:${pad2(minute)}`
  };
}

// Accurate NOAA-style solar elevation & azimuth for Seoul (37.5653°N, 126.9810°E, KST = UTC+9)
// World convention: +X = East, -X = West, -Z = North, +Z = South, +Y = Up
export function computeSeoulSolar(kst) {
  const fractionalYear =
    ((2 * Math.PI) / 365) * (kst.doy - 1 + (kst.hourDecimal - 12) / 24);

  // Equation of time (minutes)
  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(fractionalYear) -
      0.032077 * Math.sin(fractionalYear) -
      0.014615 * Math.cos(2 * fractionalYear) -
      0.040849 * Math.sin(2 * fractionalYear));

  // Solar declination (radians)
  const decl =
    0.006918 -
    0.399912 * Math.cos(fractionalYear) +
    0.070257 * Math.sin(fractionalYear) -
    0.006758 * Math.cos(2 * fractionalYear) +
    0.000907 * Math.sin(2 * fractionalYear) -
    0.002697 * Math.cos(3 * fractionalYear) +
    0.00148 * Math.sin(3 * fractionalYear);

  // True solar time in minutes (KST meridian = 135°E, Seoul = 126.981°E -> -32.08 min offset)
  const timeOffset = eqTime + 4 * (SEOUL_LON_DEG - 135);
  const trueSolarTimeMin = kst.hourDecimal * 60 + timeOffset;
  const hourAngleDeg = trueSolarTimeMin / 4 - 180;
  const haRad = hourAngleDeg * DEG2RAD;
  const latRad = SEOUL_LAT_DEG * DEG2RAD;

  const sinAlt =
    Math.sin(latRad) * Math.sin(decl) +
    Math.cos(latRad) * Math.cos(decl) * Math.cos(haRad);
  const altRad = Math.asin(clamp(sinAlt, -1, 1));
  const altDeg = altRad * RAD2DEG;

  const cosAz = clamp(
    (Math.sin(decl) - Math.sin(latRad) * sinAlt) /
      Math.max(0.0001, Math.cos(latRad) * Math.cos(altRad)),
    -1,
    1
  );
  let azRad = Math.acos(cosAz);
  if (Math.sin(haRad) > 0) {
    azRad = 2 * Math.PI - azRad; // Afternoon: West of North
  }

  // Convert compass azimuth (0=N, PI/2=E, PI=S, 3PI/2=W) to world vector (+X=E, -Z=N)
  const cosA = Math.cos(altRad);
  const sunX = Math.sin(azRad) * cosA;
  const sunY = Math.sin(altRad);
  const sunZ = -Math.cos(azRad) * cosA;

  // Approximate real lunar phase & opposite-arc moon position from known new moon (2024-01-11 11:57 UTC)
  const synodicDays = 29.53058867;
  const knownNewMoonMs = Date.UTC(2024, 0, 11, 11, 57, 0);
  const lunarAge = (((kst.nowMs - knownNewMoonMs) / 86400000) % synodicDays + synodicDays) % synodicDays;
  const lunarPhase = lunarAge / synodicDays; // 0 = new, 0.5 = full
  const moonIllum = 0.5 * (1 - Math.cos(lunarPhase * 2 * Math.PI));

  // Moon trails sun by lunarPhase * 24h in right ascension (approx)
  const moonHourAngle = haRad - lunarPhase * 2 * Math.PI;
  const moonDecl = -decl * 0.65 + 0.09 * Math.sin(lunarPhase * 2 * Math.PI);
  const sinMoonAlt =
    Math.sin(latRad) * Math.sin(moonDecl) +
    Math.cos(latRad) * Math.cos(moonDecl) * Math.cos(moonHourAngle);
  const moonAltRad = Math.asin(clamp(sinMoonAlt, -1, 1));
  const cosMoonAz = clamp(
    (Math.sin(moonDecl) - Math.sin(latRad) * sinMoonAlt) /
      Math.max(0.0001, Math.cos(latRad) * Math.cos(moonAltRad)),
    -1,
    1
  );
  let moonAzRad = Math.acos(cosMoonAz);
  if (Math.sin(moonHourAngle) > 0) moonAzRad = 2 * Math.PI - moonAzRad;
  const moonCosA = Math.cos(moonAltRad);

  // Estimate sunrise & sunset in KST for HUD/telemetry
  const cosHaSet = clamp(
    (Math.sin(-0.833 * DEG2RAD) - Math.sin(latRad) * Math.sin(decl)) /
      Math.max(0.0001, Math.cos(latRad) * Math.cos(decl)),
    -1,
    1
  );
  const haSetMin = (Math.acos(cosHaSet) * RAD2DEG) * 4;
  const solarNoonMin = 720 - timeOffset;
  const sunriseH = (solarNoonMin - haSetMin) / 60;
  const sunsetH = (solarNoonMin + haSetMin) / 60;

  return {
    altDeg,
    altRad,
    azRad,
    azDeg: azRad * RAD2DEG,
    sunDir: [sunX, sunY, sunZ],
    moonAltDeg: moonAltRad * RAD2DEG,
    moonDir: [
      Math.sin(moonAzRad) * moonCosA,
      Math.sin(moonAltRad),
      -Math.cos(moonAzRad) * moonCosA
    ],
    lunarPhase,
    moonIllum,
    sunriseH,
    sunsetH
  };
}

// Month + Day accurate Seoul seasonal calendar (Lotte Hotel Sogong-dong / Euljiro)
export function getSeasonProfile(kst) {
  const md = kst.month * 100 + kst.day; // e.g., 1228 for Dec 28, 405 for Apr 5
  const isHolidaySeason = md >= 1112 || md <= 112; // Lotte Myeongdong/Sogong-dong Year-End Illumination!
  const isCherryBlossom = md >= 327 && md <= 419;
  const isAutumnPeak = md >= 1015 && md <= 1118;
  const isDeepWinter = md >= 1205 || md <= 222;

  let id = "winter";
  let label = "겨울";
  let subLabel = "서울 도심";
  let foliagePrimary = 0x3b4d3e;
  let foliageSecondary = 0x526351;
  let foliageScaleY = 0.85;
  let leafDensity = 0.42; // Winter deciduous sparse branches + evergreens
  let particleMode = "none"; // "snow" | "petal" | "leaf" | "none"
  let particleColor = 0xe8f2ff;
  let particleRate = 0;
  let coatPalette = [0x1c212b, 0x2c303a, 0x4b3f35, 0x1e2d3d, 0x5c2c2c, 0x3b424c, 0x73695e, 0x161920];
  let tempRangeC = [-4, 4];
  let roadWetBase = 0.24;

  if (md >= 301 && md <= 531) {
    id = "spring";
    label = isCherryBlossom ? "봄 · 벚꽃" : "봄";
    subLabel = isCherryBlossom ? "소공동 벚꽃 개화" : "봄빛 을지로";
    foliagePrimary = isCherryBlossom ? 0xf6c1d3 : 0x569c49;
    foliageSecondary = isCherryBlossom ? 0xfce4ec : 0x7bc264;
    foliageScaleY = 1.05;
    leafDensity = 0.92;
    particleMode = isCherryBlossom ? "petal" : "none";
    particleColor = 0xffd7e5;
    particleRate = isCherryBlossom ? 1.0 : 0.0;
    coatPalette = [0x4a5568, 0xb89f82, 0x2b4560, 0x8f99a3, 0xd4c8b8, 0x3d5446, 0xc98a98, 0x262d38];
    tempRangeC = [8, 19];
    roadWetBase = 0.14;
  } else if (md >= 601 && md <= 831) {
    id = "summer";
    label = "여름";
    subLabel = md >= 625 && md <= 725 ? "장마철 젖은 을지로" : "한여름 도심";
    foliagePrimary = 0x226330;
    foliageSecondary = 0x348241;
    foliageScaleY = 1.16;
    leafDensity = 1.0;
    particleMode = "none";
    coatPalette = [0xe8edf2, 0xc7d8eb, 0x364a63, 0x222933, 0xd9cbb8, 0x5a7d72, 0x7c8ea3, 0xf2e8da];
    tempRangeC = [23, 33];
    roadWetBase = md >= 625 && md <= 725 ? 0.45 : 0.12;
  } else if (md >= 901 && md <= 1120) {
    id = "autumn";
    label = isAutumnPeak ? "가을 · 은행단풍" : "가을";
    subLabel = isHolidaySeason
      ? "은행단풍 & 연말 점등"
      : isAutumnPeak
        ? "을지로 황금 은행잎"
        : "청명한 가을 도심";
    foliagePrimary = isAutumnPeak ? 0xe3b124 : 0x8ea339;
    foliageSecondary = isAutumnPeak ? 0xd6741e : 0xc4a431;
    foliageScaleY = 1.02;
    leafDensity = isAutumnPeak ? 0.88 : 0.94;
    particleMode = isAutumnPeak ? "leaf" : "none";
    particleColor = 0xf2c238;
    particleRate = isAutumnPeak ? 0.85 : 0.0;
    coatPalette = [0x7a593d, 0x3b3532, 0x5e342d, 0x2e3b47, 0xa88d70, 0x454f44, 0x22262e, 0x8c6d52];
    tempRangeC = [9, 20];
    roadWetBase = 0.16;
  } else {
    id = "winter";
    label = isHolidaySeason ? "겨울 · 연말" : "겨울";
    subLabel = isHolidaySeason ? "롯데 연말 일루미네이션" : "겨울 소공동";
    foliagePrimary = isHolidaySeason ? 0x2a3b34 : 0x3c4347;
    foliageSecondary = isHolidaySeason ? 0x3f5449 : 0x52585e;
    foliageScaleY = 0.86;
    leafDensity = 0.45;
    particleMode = isDeepWinter ? "snow" : "none";
    particleColor = 0xeaf4ff;
    particleRate = isDeepWinter ? 0.72 : 0.0;
    coatPalette = [0x151921, 0x252b36, 0x38322c, 0x1b293b, 0x522528, 0x484d57, 0x6b5d4f, 0x11141a];
    tempRangeC = [-5, 3];
    roadWetBase = 0.28;
  }

  // Approximate realistic diurnal Seoul temperature from KST hour + season range
  const diurnal = Math.sin(((kst.hourDecimal - 8.5) / 24) * Math.PI * 2);
  const estTempC = Math.round(lerp(tempRangeC[0], tempRangeC[1], 0.5 + 0.5 * diurnal));

  return {
    id,
    label,
    subLabel,
    isHolidaySeason,
    isCherryBlossom,
    isAutumnPeak,
    isDeepWinter,
    foliagePrimary,
    foliageSecondary,
    foliageScaleY,
    leafDensity,
    particleMode,
    particleColor,
    particleRate,
    coatPalette,
    estTempC,
    roadWetBase
  };
}

// KST Urban Rhythm (Traffic density, pedestrian count/speed, office vs retail window lighting)
export function getUrbanRhythm(kst, solar) {
  const h = kst.hourDecimal;
  const wknd = kst.isWeekend;

  // Smooth Gaussian bump helper
  const bump = (center, width, amp) => {
    const d = (h - center) / width;
    return amp * Math.exp(-0.5 * d * d);
  };

  let trafficDensity;
  let crowdDensity;
  let crowdSpeed;
  let busFrequency;
  let taxiRatio;
  let phaseLabel;

  if (!wknd) {
    trafficDensity = clamp(
      0.16 +
        bump(8.4, 1.15, 0.82) +
        bump(12.6, 1.4, 0.44) +
        bump(18.3, 1.35, 0.86) +
        bump(21.2, 1.5, 0.28),
      0.14,
      1.0
    );
    crowdDensity = clamp(
      0.10 +
        bump(8.35, 0.95, 0.88) +
        bump(12.45, 0.95, 0.92) +
        bump(18.25, 1.15, 0.86) +
        bump(20.6, 1.45, 0.44),
      0.08,
      1.0
    );
    crowdSpeed =
      1.0 + bump(8.35, 0.9, 0.34) + bump(18.2, 0.95, 0.22) - bump(22.5, 2.0, 0.16);
    busFrequency = clamp(0.18 + bump(8.3, 1.4, 0.72) + bump(18.3, 1.6, 0.68), 0.08, 0.95);
    taxiRatio = clamp(0.24 + bump(23.5, 2.5, 0.52) + bump(1.5, 2.0, 0.56), 0.22, 0.82);
  } else {
    trafficDensity = clamp(
      0.14 + bump(14.5, 3.2, 0.68) + bump(19.0, 2.2, 0.42),
      0.12,
      0.88
    );
    crowdDensity = clamp(
      0.10 + bump(15.0, 3.0, 0.88) + bump(19.5, 2.1, 0.54),
      0.08,
      0.95
    );
    crowdSpeed = 0.88 + bump(14.0, 3.0, 0.08) - bump(22.5, 2.0, 0.12);
    busFrequency = clamp(0.15 + bump(14.0, 3.5, 0.45), 0.08, 0.65);
    taxiRatio = clamp(0.28 + bump(23.5, 2.4, 0.48) + bump(1.5, 2.2, 0.54), 0.25, 0.80);
  }

  // Human-friendly Seoul time-of-day label
  if (solar.altDeg < -12) {
    phaseLabel = h < 5 ? "심야 · 적막한 을지로" : "서울 야경";
  } else if (solar.altDeg < -2.5) {
    phaseLabel = h < 12 ? "여명 · 새벽 블루아워" : "블루아워 · 야경 점등";
  } else if (solar.altDeg < 9) {
    phaseLabel = h < 12 ? "아침 햇살" : "골든아워 · 노을";
  } else if (h >= 7.5 && h < 10.0 && !wknd) {
    phaseLabel = "출근 러시";
  } else if (h >= 11.4 && h < 13.8) {
    phaseLabel = wknd ? "주말 도심 산책" : "점심 인파";
  } else if (h >= 17.2 && h < 19.8 && !wknd) {
    phaseLabel = "퇴근 러시";
  } else {
    phaseLabel = "서울 오후";
  }

  // Lighting schedules driven by real solar altitude + Seoul business hours
  const darkness = smoothstep(5.5, -6.5, solar.altDeg);
  const streetLightPower = smoothstep(2.5, -3.5, solar.altDeg);
  const hotelFacadePower = smoothstep(3.5, -2.5, solar.altDeg);

  // Office towers (DOUZONE, Hana) light up at dusk, dim after 21:00, leave ~16% overtime lights past midnight
  const lateDim = h >= 21 ? smoothstep(21.0, 24.0, h) * 0.72 : h < 6 ? 0.78 : 0.0;
  const officeWindowPower = clamp(
    smoothstep(4.5, -4.0, solar.altDeg) * (1.0 - lateDim) * (wknd ? 0.38 : 1.0),
    0.04,
    1.0
  );

  // Retail & Lotte Dept holiday facade stay vibrant through 22:30, then gently soften
  const retailLate = h >= 22.5 ? smoothstep(22.5, 24.0, h) * 0.45 : h < 6 ? 0.55 : 0.0;
  const retailSignPower = clamp(
    smoothstep(6.0, -3.0, solar.altDeg) * (1.0 - retailLate),
    0.08,
    1.0
  );

  // Noise level (0.22 quiet late night -> 1.0 peak rush)
  const cityAmbientLevel = clamp(0.20 + trafficDensity * 0.55 + crowdDensity * 0.25, 0.2, 1.0);

  return {
    phaseLabel,
    trafficDensity,
    crowdDensity,
    crowdSpeed,
    busFrequency,
    taxiRatio,
    darkness,
    streetLightPower,
    hotelFacadePower,
    officeWindowPower,
    retailSignPower,
    cityAmbientLevel
  };
}

// Continuous sky, fog, sun/moon & bounce color palette computed from real solar altitude
export function computeAtmosphereColors(solar, season) {
  const alt = solar.altDeg;

  // Weight curves across solar altitude bands
  const dayW = smoothstep(2, 18, alt);
  const goldenW = smoothstep(-5, 3, alt) * (1 - smoothstep(4, 18, alt));
  const blueW = smoothstep(-13, -4.5, alt) * (1 - smoothstep(-3.5, 3.5, alt));
  const nightW = smoothstep(-5.5, -14, alt);

  // Normalize weights safely
  const sumW = Math.max(0.0001, dayW + goldenW + blueW + nightW);
  const wD = dayW / sumW;
  const wG = goldenW / sumW;
  const wB = blueW / sumW;
  const wN = nightW / sumW;

  const mix4 = (cD, cG, cB, cN) => {
    const r =
      (((cD >> 16) & 255) * wD +
        ((cG >> 16) & 255) * wG +
        ((cB >> 16) & 255) * wB +
        ((cN >> 16) & 255) * wN) | 0;
    const g =
      (((cD >> 8) & 255) * wD +
        ((cG >> 8) & 255) * wG +
        ((cB >> 8) & 255) * wB +
        ((cN >> 8) & 255) * wN) | 0;
    const b =
      ((cD & 255) * wD + (cG & 255) * wG + (cB & 255) * wB + (cN & 255) * wN) | 0;
    return (clamp(r, 0, 255) << 16) | (clamp(g, 0, 255) << 8) | clamp(b, 0, 255);
  };

  // Slightly cooler crisp winter sky vs warmer humid summer sky
  const dayZenith = season.id === "winter" ? 0x1e5ca8 : season.id === "summer" ? 0x246cc2 : 0x2264b8;
  const dayHorizon = season.id === "winter" ? 0xa9c9e8 : season.id === "summer" ? 0xc0daf0 : 0xb5d3ec;

  const zenithHex = mix4(dayZenith, 0x26447a, 0x0d1b3d, 0x050914);
  const horizonHex = mix4(dayHorizon, 0xf29f66, 0x2b3e68, 0x141c2e);
  const sunGlowHex = mix4(0xfff6e0, 0xff7b38, 0x73597a, 0x242c44);
  // Subtle warm urban light-pollution tint on night fog
  const fogHex = mix4(dayHorizon, 0xd89c78, 0x1e2c49, 0x0d1424);

  const sunColorHex = mix4(0xfff5e4, 0xff9f54, 0x6d7aa8, 0x90b4e8);
  const hemiSkyHex = mix4(0x8ec2f5, 0xf4b68c, 0x3b588f, 0x1c2b4a);
  const hemiGroundHex = mix4(0x525864, 0x453b37, 0x2b2520, 0x261e17); // Warm streetlamp bounce at night

  // Directional light acts as Sun above -2°, transitions to Moon/urban skylight at night
  const sunStrength = smoothstep(-2.0, 12.0, alt) * 3.05 + goldenW * 1.15;
  const moonStrength = nightW * (0.34 + solar.moonIllum * 0.28) + blueW * 0.48;
  const useMoonDir = alt < -3.5;

  const hemiIntensity = lerp(0.58, 1.24, wD) + wG * 0.22 + wB * 0.12;
  const fogDensity = lerp(0.0024, 0.0040, wN + wB * 0.5) * (season.id === "summer" ? 1.15 : 1.0);
  const exposure = lerp(1.14, 1.28, wN + wB * 0.65);

  return {
    zenithHex,
    horizonHex,
    sunGlowHex,
    fogHex,
    sunColorHex,
    hemiSkyHex,
    hemiGroundHex,
    sunStrength,
    moonStrength,
    dirIntensity: useMoonDir ? moonStrength : Math.max(0.32, sunStrength),
    useMoonDir,
    hemiIntensity,
    fogDensity,
    exposure,
    starAlpha: clamp(nightW * 0.92 + blueW * 0.25, 0, 1),
    cloudTintHex: mix4(0xf4f8ff, 0xffb380, 0x3b4970, 0x1a2238),
    weights: { day: wD, golden: wG, blue: wB, night: wN }
  };
}

export function getFullKSTSnapshot(nowMs = Date.now()) {
  const kst = getKSTDateParts(nowMs);
  const solar = computeSeoulSolar(kst);
  const season = getSeasonProfile(kst);
  const rhythm = getUrbanRhythm(kst, solar);
  const atmo = computeAtmosphereColors(solar, season);
  return { kst, solar, season, rhythm, atmo };
}
