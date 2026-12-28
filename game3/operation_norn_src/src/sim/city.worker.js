// OPERATION NORN — Stage 4 / Dedicated Fixed-Timestep City Simulation Web Worker
// Runs off the main UI/WebGL thread at fixed 30Hz timestep!
// Drives real OSM vehicle navigation (signals, car-following, TOPIS 24h speed/density, player emergency brake + horn)
// and real OSM pedestrian navigation (sidewalks, crosswalks, player personal-space avoidance).

const DT = 1 / 30;
let nav = null;
let terrain = null;
let heights = null;
let vehicles = [];
let peds = [];
let maxVehicles = 56;
let maxPeds = 80;
let playerX = 16, playerZ = -54;
let simNowMs = Date.now();
let topisSpeedMps = 7.5;
let targetVehCount = 36;
let targetPedCount = 52;
let taxiRatio = 0.28;
let busRatio = 0.14;
let pedSpeedMul = 1.0;
let running = false;
let timer = null;
let rngState = 2463534242;

function rand() {
  let x = rngState;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  rngState = x >>> 0;
  return rngState / 4294967296;
}

function groundY(x, z) {
  if (!terrain || !heights) return 0;
  const fx = (x - terrain.x0) / terrain.cell;
  const fz = (z - terrain.z0) / terrain.cell;
  const n = terrain.n;
  const i0 = Math.max(0, Math.min(n - 2, Math.floor(fx)));
  const j0 = Math.max(0, Math.min(n - 2, Math.floor(fz)));
  const ax = Math.max(0, Math.min(1, fx - i0));
  const az = Math.max(0, Math.min(1, fz - j0));
  const r0 = j0 * n, r1 = r0 + n;
  const a = heights[r0 + i0] * (1 - ax) + heights[r0 + i0 + 1] * ax;
  const b = heights[r1 + i0] * (1 - ax) + heights[r1 + i0 + 1] * ax;
  return a * (1 - az) + b * az;
}

function getSignalAt(ms) {
  const sec = ((ms / 1000) % 90 + 90) % 90;
  const g0 = sec < 38 ? "green" : sec < 42 ? "yellow" : "red";
  const g1 = sec >= 45 && sec < 83 ? "green" : sec >= 83 && sec < 87 ? "yellow" : "red";
  return { g0, g1 };
}

function sampleEdgePos(edge, s, laneOffset) {
  const p = edge.p;
  let acc = 0;
  for (let i = 0; i < p.length - 2; i += 2) {
    const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3];
    const dx = bx - ax, dz = bz - az;
    const L = Math.hypot(dx, dz) || 1e-5;
    if (s <= acc + L || i === p.length - 4) {
      const t = Math.max(0, Math.min(1, (s - acc) / L));
      const ux = dx / L, uz = dz / L;
      // Right-hand side normal in (x,z) with +z=south: traveling +x, right is +z => (-uz, ux)
      const rx = -uz, rz = ux;
      return {
        x: ax + dx * t + rx * laneOffset,
        z: az + dz * t + rz * laneOffset,
        ux,
        uz,
        yaw: Math.atan2(ux, uz),
      };
    }
    acc += L;
  }
  return { x: p[0], z: p[1], ux: 1, uz: 0, yaw: Math.PI / 2 };
}

function laneOffsetFor(edge, laneIdx) {
  const laneCount = Math.max(1, edge.ln || 1);
  const idx = laneIdx % laneCount;
  if (edge.ow) {
    const lw = edge.w / laneCount;
    return -edge.w * 0.5 + (idx + 0.5) * lw;
  }
  // Two-way Korean right-hand driving: positive offset = right side of road centerline
  const half = edge.w * 0.5;
  const lw = half / laneCount;
  return (idx + 0.5) * lw;
}

const MAJOR_HW = new Set(["primary", "secondary", "tertiary", "busway", "primary_link", "secondary_link"]);
let majorEdges = [];
let playPedNodes = [];

function spawnVehicle(v, initialSpread = false) {
  const pool = majorEdges.length ? majorEdges : nav.vEdges;
  const edge = pool[Math.floor(rand() * pool.length)];
  const r = rand();
  let kind = 0; // 0=sedan, 1=taxi, 2=bus
  if (r < busRatio && edge.w >= 7) kind = 2;
  else if (r < busRatio + taxiRatio) kind = 1;
  else kind = 0;

  v.edgeIdx = edge.i;
  v.lane = kind === 2 ? Math.max(0, (edge.ln || 1) - 1) : Math.floor(rand() * Math.max(1, edge.ln || 1));
  v.s = initialSpread ? rand() * Math.max(1, edge.L - 4) : 0.5;
  v.speed = topisSpeedMps * (0.75 + rand() * 0.35);
  v.prefSpeedMul = kind === 2 ? 0.84 : (0.88 + rand() * 0.28);
  v.kind = kind;
  v.colorIdx = kind === 2 ? (rand() < 0.72 ? 0 : 1) : kind === 1 ? (rand() < 0.68 ? 2 : 3) : 4 + Math.floor(rand() * 6);
  v.braking = 0;
  v.hornCooldown = 0;
  v.active = true;
  const sp = sampleEdgePos(edge, v.s, laneOffsetFor(edge, v.lane));
  v.x = sp.x; v.z = sp.z; v.yaw = sp.yaw; v.ux = sp.ux; v.uz = sp.uz;
}

function spawnPed(p) {
  if (!playPedNodes.length) { p.active = false; return; }
  const a = playPedNodes[Math.floor(rand() * playPedNodes.length)];
  if (!a.n || !a.n.length) { p.active = false; return; }
  const bIdx = a.n[Math.floor(rand() * a.n.length)];
  const b = nav.pNodes[bIdx];
  p.a = a.i;
  p.b = bIdx;
  p.t = rand();
  p.speed = (1.05 + rand() * 0.55);
  p.coatIdx = Math.floor(rand() * 8);
  p.scale = 0.90 + rand() * 0.16;
  p.phase = rand() * 6.28;
  p.latOff = (rand() - 0.5) * 1.4;
  p.x = a.x + (b.x - a.x) * p.t;
  p.z = a.z + (b.z - a.z) * p.t;
  p.yaw = Math.atan2(b.x - a.x, b.z - a.z);
  p.active = true;
}

function initSim(payload) {
  nav = payload.nav;
  terrain = payload.terrain;
  heights = new Float32Array(payload.heights);
  maxVehicles = payload.maxVehicles || 56;
  maxPeds = payload.maxPeds || 80;

  // Prefer edges intersecting the 270m play radius so traffic stays lush and lively around Lotte Hotel & Euljiro!
  majorEdges = nav.vEdges.filter((e) => {
    if (!MAJOR_HW.has(e.hw) || e.L < 8) return false;
    const mx = (e.p[0] + e.p[e.p.length - 2]) * 0.5;
    const mz = (e.p[1] + e.p[e.p.length - 1]) * 0.5;
    return Math.hypot(mx, mz) < 285;
  });

  playPedNodes = nav.pNodes.filter((n) => Math.hypot(n.x, n.z) < 165 && n.n && n.n.length > 0);

  vehicles = [];
  for (let i = 0; i < maxVehicles; i++) {
    const v = { active: false };
    spawnVehicle(v, true);
    vehicles.push(v);
  }
  peds = [];
  for (let i = 0; i < maxPeds; i++) {
    const p = { active: false };
    spawnPed(p);
    peds.push(p);
  }
}

function stepSim() {
  if (!nav) return;
  simNowMs += DT * 1000;
  const sig = getSignalAt(simNowMs);
  const events = [];

  // 1. Step Vehicles (real OSM lane routing, signal stops, car-following, player emergency braking)
  const activeV = Math.min(vehicles.length, targetVehCount);
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    if (i >= activeV) { v.active = false; continue; }
    if (!v.active) spawnVehicle(v, false);

    const edge = nav.vEdges[v.edgeIdx];
    const desiredSpeed = Math.max(2.6, topisSpeedMps * v.prefSpeedMul);
    let targetSpeed = desiredSpeed;
    let emergencyPlayer = false;

    // A. Signal stop-line check on current edge
    if (edge.st) {
      for (let k = 0; k < edge.st.length; k++) {
        const st = edge.st[k];
        const phase = st.g === 0 ? sig.g0 : sig.g1;
        if (phase !== "green") {
          const dist = st.s - v.s - (v.kind === 2 ? 5.2 : 2.6);
          if (dist > -1.0 && dist < 24) {
            if (dist < 2.2) targetSpeed = 0;
            else targetSpeed = Math.min(targetSpeed, desiredSpeed * ((dist - 1.5) / 22));
          }
        }
      }
    }

    // B. Car-following distance check (same or nearby vehicle directly ahead)
    const minGap = v.kind === 2 ? 12.5 : 8.2;
    for (let j = 0; j < activeV; j++) {
      if (j === i) continue;
      const o = vehicles[j];
      if (!o.active) continue;
      const dx = o.x - v.x, dz = o.z - v.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 480) continue;
      // Check alignment in front of vehicle
      const fwd = dx * v.ux + dz * v.uz;
      if (fwd <= 0.5 || fwd > 22) continue;
      const lat = Math.abs(-dx * v.uz + dz * v.ux);
      if (lat > 2.2) continue;
      const gap = fwd - (o.kind === 2 ? 5.5 : 2.5) - (v.kind === 2 ? 5.2 : 2.3);
      if (gap < 2.2) {
        targetSpeed = 0;
      } else if (gap < minGap) {
        targetSpeed = Math.min(targetSpeed, Math.min(o.speed, desiredSpeed * ((gap - 1.8) / minGap)));
      }
    }

    // C. Real-time Player Road Interaction (emergency brake + Korean dual-tone horn!)
    {
      const dx = playerX - v.x, dz = playerZ - v.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 320) {
        const fwd = dx * v.ux + dz * v.uz;
        const lat = Math.abs(-dx * v.uz + dz * v.ux);
        if (fwd > 1.2 && fwd < 16.5 && lat < 2.35) {
          emergencyPlayer = true;
          targetSpeed = fwd < 6.5 ? 0 : Math.min(targetSpeed, 1.5);
          if (v.hornCooldown <= 0 && v.speed > 1.5) {
            v.hornCooldown = 4.2;
            events.push({ type: "horn", x: v.x, z: v.z, pitch: v.kind === 2 ? 0.72 : (0.95 + rand() * 0.14) });
          }
        }
      }
    }
    if (v.hornCooldown > 0) v.hornCooldown -= DT;

    // Smooth acceleration / firm braking
    const accel = targetSpeed < v.speed ? (emergencyPlayer ? 11.5 : 6.2) : 2.8;
    const prevSpeed = v.speed;
    if (v.speed < targetSpeed) v.speed = Math.min(targetSpeed, v.speed + accel * DT);
    else v.speed = Math.max(targetSpeed, v.speed - accel * DT);

    v.braking = (targetSpeed < prevSpeed - 0.35 || v.speed < 0.45 || emergencyPlayer) ? 1 : 0;
    v.s += v.speed * DT;

    // Edge transition to next connected OSM road edge
    if (v.s >= edge.L) {
      const endNode = nav.vNodes[edge.b];
      const outs = endNode?.o || [];
      let nextEdgeIdx = -1;
      if (outs.length) {
        // Prefer continuing roughly forward on major roads inside 310m
        let bestScore = -999;
        for (let k = 0; k < outs.length; k++) {
          const cand = nav.vEdges[outs[k]];
          if (!cand || cand.L < 4) continue;
          const dx = cand.p[2] - cand.p[0], dz = cand.p[3] - cand.p[1];
          const L = Math.hypot(dx, dz) || 1;
          const dot = (dx / L) * v.ux + (dz / L) * v.uz;
          const dist = Math.hypot(cand.p[cand.p.length - 2], cand.p[cand.p.length - 1]);
          let sc = dot * 2.0 + (MAJOR_HW.has(cand.hw) ? 1.2 : -0.6) + (dist < 300 ? 0.8 : -2.5) + rand() * 0.45;
          if (dot < -0.5) sc -= 5; // no U-turns
          if (sc > bestScore) { bestScore = sc; nextEdgeIdx = cand.i; }
        }
      }
      if (nextEdgeIdx >= 0 && bestScoreCheck(nav.vEdges[nextEdgeIdx])) {
        v.edgeIdx = nextEdgeIdx;
        v.s = 0.2;
        const ne = nav.vEdges[nextEdgeIdx];
        v.lane = Math.min(v.lane, Math.max(0, (ne.ln || 1) - 1));
      } else {
        spawnVehicle(v, false);
      }
    }

    const curEdge = nav.vEdges[v.edgeIdx];
    const sp = sampleEdgePos(curEdge, v.s, laneOffsetFor(curEdge, v.lane));
    v.x = sp.x; v.z = sp.z; v.yaw = sp.yaw; v.ux = sp.ux; v.uz = sp.uz;
  }

  // 2. Step Pedestrians along real OSM sidewalks & crosswalks
  const activeP = Math.min(peds.length, targetPedCount);
  for (let i = 0; i < peds.length; i++) {
    const p = peds[i];
    if (i >= activeP) { p.active = false; continue; }
    if (!p.active) spawnPed(p);
    if (!p.active) continue;

    const na = nav.pNodes[p.a], nb = nav.pNodes[p.b];
    const dx = nb.x - na.x, dz = nb.z - na.z;
    const segLen = Math.hypot(dx, dz) || 1;
    const ux = dx / segLen, uz = dz / segLen;

    // Gentle speed adjustment if very close to player
    const pdx = playerX - p.x, pdz = playerZ - p.z;
    const pDist = Math.hypot(pdx, pdz);
    let spd = p.speed * pedSpeedMul;
    if (pDist < 1.35) spd *= 0.35;

    p.t += (spd * DT) / segLen;
    p.phase += spd * DT * 4.8;

    if (p.t >= 1.0) {
      const prevA = p.a;
      p.a = p.b;
      const curNode = nav.pNodes[p.a];
      const nbrs = curNode?.n || [];
      if (nbrs.length && Math.hypot(curNode.x, curNode.z) < 225) {
        const forward = nbrs.filter((id) => id !== prevA);
        const pick = forward.length ? forward[Math.floor(rand() * forward.length)] : nbrs[0];
        p.b = pick;
        p.t = 0;
      } else {
        spawnPed(p);
        continue;
      }
    }

    const a2 = nav.pNodes[p.a], b2 = nav.pNodes[p.b];
    const dx2 = b2.x - a2.x, dz2 = b2.z - a2.z;
    const L2 = Math.hypot(dx2, dz2) || 1;
    const rx = -dz2 / L2, rz = dx2 / L2;
    p.x = a2.x + dx2 * p.t + rx * p.latOff;
    p.z = a2.z + dz2 * p.t + rz * p.latOff;
    p.yaw = Math.atan2(dx2, dz2);
  }

  // Pack zero-copy transferable Float32Arrays
  const vBuf = new Float32Array(activeV * 8);
  for (let i = 0; i < activeV; i++) {
    const v = vehicles[i];
    const o = i * 8;
    vBuf[o] = v.x;
    vBuf[o + 1] = groundY(v.x, v.z);
    vBuf[o + 2] = v.z;
    vBuf[o + 3] = v.yaw;
    vBuf[o + 4] = v.speed;
    vBuf[o + 5] = v.braking;
    vBuf[o + 6] = v.kind;
    vBuf[o + 7] = v.colorIdx;
  }

  const pBuf = new Float32Array(activeP * 7);
  for (let i = 0; i < activeP; i++) {
    const p = peds[i];
    const o = i * 7;
    pBuf[o] = p.x;
    pBuf[o + 1] = groundY(p.x, p.z);
    pBuf[o + 2] = p.z;
    pBuf[o + 3] = p.yaw;
    pBuf[o + 4] = p.phase;
    pBuf[o + 5] = p.coatIdx;
    pBuf[o + 6] = p.scale;
  }

  self.postMessage(
    { type: "state", vCount: activeV, pCount: activeP, vBuf, pBuf, events },
    [vBuf.buffer, pBuf.buffer]
  );
}

function bestScoreCheck(edge) {
  if (!edge) return false;
  const mx = (edge.p[0] + edge.p[edge.p.length - 2]) * 0.5;
  const mz = (edge.p[1] + edge.p[edge.p.length - 1]) * 0.5;
  return Math.hypot(mx, mz) < 330;
}

self.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === "init") {
    initSim(msg);
    running = true;
    if (timer) clearInterval(timer);
    timer = setInterval(() => { if (running) stepSim(); }, Math.round(DT * 1000));
    stepSim(); // immediate initial frame!
  } else if (msg.type === "update") {
    playerX = msg.px;
    playerZ = msg.pz;
    simNowMs = msg.nowMs;
    topisSpeedMps = Math.max(2.5, (msg.speedKmh || 24) / 3.6);
    targetVehCount = Math.max(4, Math.min(maxVehicles, Math.round(maxVehicles * (0.25 + (msg.trafficVol || 0.5) * 0.75))));
    targetPedCount = Math.max(4, Math.min(maxPeds, Math.round(maxPeds * (0.18 + (msg.pedVol || 0.5) * 0.82))));
    taxiRatio = msg.taxiRatio ?? 0.28;
    busRatio = msg.busRatio ?? 0.14;
    pedSpeedMul = msg.pedSpeedMul ?? 1.0;
  } else if (msg.type === "pause") {
    running = !msg.paused;
  }
};
