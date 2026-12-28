// OPERATION NORN — Real-Time Seoul Traffic Signals, Instanced Vehicle Fleet & Hotel Valet Loop
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
import { TRAFFIC_LANES, CROSSWALKS, VALET_LOOP_POINTS, WORLD } from "./map-data.js";
import { createPedSignalCanvas } from "./textures.js";

const CYCLE_SEC = 52; // Authentic Seoul arterial signal cycle (28s veh green, 3s yellow, 2s clearance, 17s ped green+blink, 2s clearance)

export function getSignalPhaseAtMs(nowMs) {
  const t = ((nowMs / 1000) % CYCLE_SEC + CYCLE_SEC) % CYCLE_SEC;
  if (t < 28) {
    return { veh: "green", ped: "red", pedSec: 33 - t, vehSec: 28 - t };
  }
  if (t < 31) {
    return { veh: "yellow", ped: "red", pedSec: 33 - t, vehSec: 31 - t };
  }
  if (t < 33) {
    return { veh: "red", ped: "red", pedSec: 33 - t, vehSec: 52 - t };
  }
  if (t < 45) {
    return { veh: "red", ped: "green", pedSec: 50 - t, vehSec: 52 - t };
  }
  if (t < 50) {
    return { veh: "red", ped: "blink", pedSec: 50 - t, vehSec: 52 - t };
  }
  return { veh: "red", ped: "red", pedSec: 33 + (52 - t), vehSec: 52 - t };
}

export function createTrafficAndSignals(scene, tex, isMobile, { onHorn, onJaywalkAlert } = {}) {
  const group = new THREE.Group();
  scene.add(group);

  // =========================================================================
  // 1. SEOUL TRAFFIC SIGNAL GANTRIES & PEDESTRIAN COUNTDOWN BOXES
  // =========================================================================
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.45, metalness: 0.65 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x11151b, roughness: 0.5 });

  // Shared emissive vehicle signal lens materials (Red / Yellow / Green)
  const vehRedMat = new THREE.MeshBasicMaterial({ color: 0x331012 });
  const vehYelMat = new THREE.MeshBasicMaterial({ color: 0x332810 });
  const vehGrnMat = new THREE.MeshBasicMaterial({ color: 0x10e881 });

  const pedCanvas = createPedSignalCanvas();
  const pedMat = new THREE.MeshBasicMaterial({ map: pedCanvas.tex });

  CROSSWALKS.forEach((cw) => {
    const buildGantry = (xPos, zPole, armDirZ, facingX) => {
      const g = new THREE.Group();
      g.position.set(xPos, WORLD.sidewalkY, zPole);
      group.add(g);

      // Vertical mast & cantilevered arm over Euljiro
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 6.4, 8), poleMat);
      mast.position.y = 3.2;
      g.add(mast);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 5.4), poleMat);
      arm.position.set(0, 6.1, armDirZ * 2.65);
      g.add(arm);

      // Horizontal 3-lens vehicle signal head facing approaching drivers
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.46, 1.48), housingMat);
      head.position.set(0, 5.95, armDirZ * 4.4);
      g.add(head);

      const lensGeo = new THREE.CircleGeometry(0.14, 12);
      const offsets = [-0.42, 0, 0.42];
      const mats = [vehRedMat, vehYelMat, vehGrnMat];
      offsets.forEach((oz, idx) => {
        const l = new THREE.Mesh(lensGeo, mats[idx]);
        l.position.set(facingX * 0.15, 5.95, armDirZ * 4.4 + oz);
        l.rotation.y = facingX > 0 ? Math.PI / 2 : -Math.PI / 2;
        g.add(l);
      });

      // Pedestrian signal box facing across the crosswalk
      const pedBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.24), housingMat);
      pedBox.position.set(0, 3.1, armDirZ * 0.22);
      g.add(pedBox);
      const pedFace = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.66), pedMat);
      pedFace.position.set(0, 3.1, armDirZ * 0.35);
      if (armDirZ < 0) pedFace.rotation.y = Math.PI;
      g.add(pedFace);

      // Yellow Korean tactile acoustic button box at waist height
      const btnBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.28, 0.14),
        new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45 })
      );
      btnBox.position.set(0, 1.25, armDirZ * 0.18);
      g.add(btnBox);
    };

    // Place signal poles at NW and SE corners of each crosswalk
    buildGantry(cw.maxX + 1.0, -12.6, 1, 1);  // Controls Westbound vehicles (-X) & North->South peds
    buildGantry(cw.minX - 1.0,  12.6, -1, -1); // Controls Eastbound vehicles (+X) & South->North peds
  });

  // =========================================================================
  // 2. INSTANCED VEHICLE FLEET (Sedans, Taxis, Seoul Buses + Hotel Valet Limos!)
  // =========================================================================
  const MAX_CARS = isMobile ? 22 : 30;
  const MAX_BUSES = isMobile ? 4 : 6;
  const MAX_VALET = 2;
  const TOTAL_SMALL = MAX_CARS + MAX_VALET;

  // Vehicle color palettes (realistic Seoul streets: black/silver/white sedans + orange/silver taxis!)
  const SEDAN_COLORS = [0x171b22, 0x2a313c, 0xcbd5e1, 0xe2e8f0, 0x1e2d44, 0x4b5563, 0x3b2427, 0x0f131a];
  const TAXI_COLOR = 0xe86c1c; // Seoul Haechi orange taxi
  const TAXI_SILVER = 0xcfd6de;
  const BUS_BLUE = 0x1d4ed8;  // Seoul Trunk Blue Bus (간선)
  const BUS_GREEN = 0x15803d; // Seoul Branch Green Bus (지선)

  const carBodyMat = new THREE.MeshStandardMaterial({ roughness: 0.18, metalness: 0.72, envMapIntensity: 1.5 });
  const carCabinMat = new THREE.MeshStandardMaterial({ color: 0x101824, roughness: 0.08, metalness: 0.62, envMapIntensity: 1.6 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.85 });
  const headLampMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const tailLampMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const taxiCapMat = new THREE.MeshBasicMaterial({ color: 0x22e58b }); // Lit green '빈차' / orange taxi sign!

  // Aerodynamic beveled Korean executive sedan body profile (ExtrudeGeometry along Z, centered!)
  const sedanShape = new THREE.Shape();
  sedanShape.moveTo(-2.25, 0.24);
  sedanShape.lineTo(2.22, 0.24);
  sedanShape.lineTo(2.30, 0.50);
  sedanShape.lineTo(2.14, 0.84);  // Sleek front bumper + low hood nose
  sedanShape.lineTo(1.02, 0.94);  // Hood line
  sedanShape.lineTo(0.42, 1.44);  // Sloped windshield!
  sedanShape.lineTo(-0.88, 1.44); // Roofline
  sedanShape.lineTo(-1.58, 0.98); // Fastback rear glass
  sedanShape.lineTo(-2.22, 0.90); // Trunk deck
  sedanShape.lineTo(-2.30, 0.48); // Rear bumper
  sedanShape.closePath();
  const sedanGeo = new THREE.ExtrudeGeometry(sedanShape, {
    depth: 1.76,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2
  });
  sedanGeo.translate(0, -0.64, -0.88);

  // Dark tinted greenhouse glass wrap slightly inset around sedan cabin
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(0.96, 0.94);
  cabinShape.lineTo(0.40, 1.41);
  cabinShape.lineTo(-0.86, 1.41);
  cabinShape.lineTo(-1.52, 0.96);
  cabinShape.closePath();
  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, { depth: 1.84, bevelEnabled: false });
  cabinGeo.translate(0, -0.64, -0.92);

  const carBodyInst = new THREE.InstancedMesh(sedanGeo, carBodyMat, TOTAL_SMALL);
  const carCabinInst = new THREE.InstancedMesh(cabinGeo, carCabinMat, TOTAL_SMALL);
  const carWheelInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.35, 1.96, 12), wheelMat, TOTAL_SMALL * 2);
  const carHeadInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.10, 0.16, 1.56), headLampMat, TOTAL_SMALL);
  const carTailInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.10, 0.16, 1.62), tailLampMat, TOTAL_SMALL);
  const taxiCapInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.48, 0.19, 0.72), taxiCapMat, TOTAL_SMALL);

  // Rotate wheel cylinder geometry once so it aligns along Z axle
  carWheelInst.geometry.rotateX(Math.PI / 2);

  // Seoul Buses with authentic Seoul wavy livery + framed warm interior windows & LED route board!
  const busBodyMat = new THREE.MeshStandardMaterial({
    map: tex.seoulBus.map,
    emissiveMap: tex.seoulBus.emissiveMap,
    emissive: new THREE.Color(0xfff1d6),
    emissiveIntensity: 0.85,
    roughness: 0.28,
    metalness: 0.32,
    envMapIntensity: 1.15
  });
  const busWinMat = busBodyMat; // Shared reference for dynamic KST emissive scaling!
  const busBodyInst = new THREE.InstancedMesh(new THREE.BoxGeometry(10.6, 2.75, 2.46), busBodyMat, MAX_BUSES);
  const busRoofInst = new THREE.InstancedMesh(new THREE.BoxGeometry(8.4, 0.24, 1.92), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.55 }), MAX_BUSES);
  const busHeadInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.24, 1.98), headLampMat, MAX_BUSES);
  const busTailInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.28, 1.98), tailLampMat, MAX_BUSES);

  // Soft Ground Contact Shadow Plane under ALL vehicles (grounds cars on Euljiro asphalt even in Eco mode!)
  const shadowPlane = new THREE.PlaneGeometry(5.2, 2.5);
  shadowPlane.rotateX(-Math.PI / 2);
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: tex.shadowSoft,
    transparent: true,
    opacity: 0.75,
    depthWrite: false
  });
  const contactShadowInst = new THREE.InstancedMesh(shadowPlane, contactShadowMat, TOTAL_SMALL + MAX_BUSES);

  // Ground headlight beam projection decals (1 InstancedMesh for ALL active vehicles!)
  const beamPlane = new THREE.PlaneGeometry(6.4, 3.0);
  beamPlane.rotateX(-Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    map: tex.poolWarm,
    color: 0xfff1cf,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const headBeamInst = new THREE.InstancedMesh(beamPlane, beamMat, TOTAL_SMALL + MAX_BUSES);

  group.add(
    carBodyInst, carCabinInst, carWheelInst, carHeadInst, carTailInst, taxiCapInst,
    busBodyInst, busRoofInst, busHeadInst, busTailInst, contactShadowInst, headBeamInst
  );

  // Precompute smooth Valet Spline for Hotel Porte-Cochère Drop-off Vehicles
  const valetCurve = new THREE.CatmullRomCurve3(
    VALET_LOOP_POINTS.map(([vx, vz]) => new THREE.Vector3(vx, 0, vz))
  );

  // Initialize Euljiro Lane Vehicles
  const cars = [];
  const tmpColor = new THREE.Color();
  for (let i = 0; i < MAX_CARS; i++) {
    const laneIdx = i % TRAFFIC_LANES.length;
    const lane = TRAFFIC_LANES[laneIdx];
    const isTaxi = i % 3 === 0;
    const xStart = -125 + ((i * 39) % 250);
    const colHex = isTaxi
      ? (i % 6 === 0 ? TAXI_COLOR : TAXI_SILVER)
      : SEDAN_COLORS[i % SEDAN_COLORS.length];
    tmpColor.setHex(colHex);
    carBodyInst.setColorAt(i, tmpColor);

    cars.push({
      slot: i,
      laneIdx,
      dir: lane.dir,
      x: xStart,
      z: lane.z,
      speed: lane.speedBase * (0.86 + ((i * 19) % 28) / 100),
      curSpeed: lane.speedBase * 0.7,
      isTaxi,
      braking: false,
      hazardUntil: 0,
      lastHornAt: 0,
      active: true
    });
  }

  // Initialize 2 Executive Hotel Valet Sedans (looping into Lotte Hotel Porte-Cochère!)
  const valetCars = [];
  for (let v = 0; v < MAX_VALET; v++) {
    const slot = MAX_CARS + v;
    tmpColor.setHex(v === 0 ? 0x0c1017 : 0xe86c1c); // Black VIP limo + Seoul taxi!
    carBodyInst.setColorAt(slot, tmpColor);
    valetCars.push({
      slot,
      isTaxi: v === 1,
      u: v * 0.52, // Progress along curve [0..1]
      pauseTimer: 0,
      pausedOnce: false,
      x: 0,
      z: 37,
      yaw: 0,
      braking: false,
      hazardUntil: 0,
      lastHornAt: 0
    });
  }
  carBodyInst.instanceColor.needsUpdate = true;

  // Initialize Seoul City Buses (Blue & Green on curb lanes W2 & E2)
  const buses = [];
  const busLanes = [2, 5]; // W2, E2
  for (let b = 0; b < MAX_BUSES; b++) {
    const laneIdx = busLanes[b % 2];
    const lane = TRAFFIC_LANES[laneIdx];
    const isBlue = b % 3 !== 2;
    tmpColor.setHex(isBlue ? BUS_BLUE : BUS_GREEN);
    busBodyInst.setColorAt(b, tmpColor);
    buses.push({
      slot: b,
      laneIdx,
      dir: lane.dir,
      x: -110 + b * 42,
      z: lane.z,
      speed: lane.speedBase,
      curSpeed: lane.speedBase * 0.6,
      stopTimer: 0,
      stoppedThisPass: false,
      braking: false,
      lastHornAt: 0,
      active: true
    });
  }
  busBodyInst.instanceColor.needsUpdate = true;

  const dummy = new THREE.Object3D();
  const hideMat = new THREE.Matrix4().makeScale(0, 0, 0);
  const brightTail = new THREE.Color(0xff1e26);
  const dimTail = new THREE.Color(0x6e1014);
  const hazardCol = new THREE.Color(0xffaa14);
  const headOn = new THREE.Color(0xfff5d6);
  const headDay = new THREE.Color(0xdbe3ee);
  const vPos = new THREE.Vector3();
  const vTan = new THREE.Vector3();

  let lastPedKey = "";
  let lastSignalState = getSignalPhaseAtMs(Date.now());
  let lastJaywalkToastMs = 0;

  function placeSmallVehicle(slot, x, z, yaw, isTaxi, braking, hazardOn, nightPow, active, yBase = 0) {
    if (!active) {
      carBodyInst.setMatrixAt(slot, hideMat);
      carCabinInst.setMatrixAt(slot, hideMat);
      carWheelInst.setMatrixAt(slot * 2, hideMat);
      carWheelInst.setMatrixAt(slot * 2 + 1, hideMat);
      carHeadInst.setMatrixAt(slot, hideMat);
      carTailInst.setMatrixAt(slot, hideMat);
      taxiCapInst.setMatrixAt(slot, hideMat);
      contactShadowInst.setMatrixAt(slot, hideMat);
      headBeamInst.setMatrixAt(slot, hideMat);
      return;
    }

    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);

    // Sleek beveled body + matching greenhouse glass cabin (same origin!)
    dummy.position.set(x, yBase + 0.64, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    carBodyInst.setMatrixAt(slot, dummy.matrix);
    carCabinInst.setMatrixAt(slot, dummy.matrix);

    // Contact shadow plane grounded on asphalt
    dummy.position.set(x, yBase + 0.028, z);
    dummy.updateMatrix();
    contactShadowInst.setMatrixAt(slot, dummy.matrix);

    // Front & rear axle wheels
    dummy.position.set(x + cosY * 1.42, yBase + 0.35, z - sinY * 1.42);
    dummy.updateMatrix();
    carWheelInst.setMatrixAt(slot * 2, dummy.matrix);
    dummy.position.set(x - cosY * 1.38, yBase + 0.35, z + sinY * 1.38);
    dummy.updateMatrix();
    carWheelInst.setMatrixAt(slot * 2 + 1, dummy.matrix);

    // Headlights (front = +X local)
    dummy.position.set(x + cosY * 2.28, yBase + 0.68, z - sinY * 2.28);
    dummy.updateMatrix();
    carHeadInst.setMatrixAt(slot, dummy.matrix);
    carHeadInst.setColorAt(slot, nightPow > 0.2 ? headOn : headDay);

    // Taillights / Brake lights / Hazard flashers (rear = -X local)
    dummy.position.set(x - cosY * 2.28, yBase + 0.72, z + sinY * 2.28);
    dummy.updateMatrix();
    carTailInst.setMatrixAt(slot, dummy.matrix);
    const tCol = hazardOn ? hazardCol : braking ? brightTail : dimTail;
    carTailInst.setColorAt(slot, tCol);

    // Taxi glowing roof sign ('빈차')
    if (isTaxi) {
      dummy.position.set(x - cosY * 0.2, yBase + 1.55, z + sinY * 0.2);
      dummy.updateMatrix();
      taxiCapInst.setMatrixAt(slot, dummy.matrix);
    } else {
      taxiCapInst.setMatrixAt(slot, hideMat);
    }

    // Headlight ground projection decal at dusk/night
    if (nightPow > 0.18) {
      dummy.position.set(x + cosY * 5.6, yBase + 0.045, z - sinY * 5.6);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      headBeamInst.setMatrixAt(slot, dummy.matrix);
    } else {
      headBeamInst.setMatrixAt(slot, hideMat);
    }
  }

  function updateTraffic(dt, nowMs, snap, playerPos) {
    const { rhythm } = snap;
    const sig = getSignalPhaseAtMs(nowMs);
    lastSignalState = sig;
    const nightPow = rhythm.streetLightPower;

    // Update vehicle signal lenses
    vehRedMat.color.setHex(sig.veh === "red" ? 0xff2832 : 0x2b0e10);
    vehYelMat.color.setHex(sig.veh === "yellow" ? 0xffbf1a : 0x2e230d);
    vehGrnMat.color.setHex(sig.veh === "green" ? 0x10e881 : 0x0b2619);

    // Redraw pedestrian countdown signal canvas only when second or blink toggles
    const blinkTick = sig.ped === "blink" ? Math.floor(nowMs / 240) % 2 : 0;
    const pedKey = `${sig.ped}_${Math.ceil(sig.pedSec)}_${blinkTick}`;
    if (pedKey !== lastPedKey) {
      lastPedKey = pedKey;
      pedCanvas.redraw(sig.ped, sig.pedSec);
    }

    // Headlight beam & bus window intensity follow KST dusk/night
    beamMat.opacity = nightPow * 0.44;
    busWinMat.emissiveIntensity = 0.06 + nightPow * 0.92;
    taxiCapMat.color.setHex(nightPow > 0.2 ? 0x22f592 : 0xd97706);

    // Active car & bus counts scale cleanly with real KST traffic density!
    const activeCarTarget = Math.max(6, Math.round(MAX_CARS * rhythm.trafficDensity));
    const activeBusTarget = Math.max(1, Math.round(MAX_BUSES * rhythm.busFrequency));
    const hazardBlink = Math.floor(nowMs / 280) % 2 === 0;
    const playerOnRoad = Math.abs(playerPos.z) < WORLD.roadHalfW - 0.3;

    // Group active cars by lane for safe lead-vehicle headway checks
    const laneMembers = Array.from({ length: TRAFFIC_LANES.length }, () => []);
    for (let i = 0; i < MAX_CARS; i++) {
      const c = cars[i];
      c.active = i < activeCarTarget;
      if (c.active) laneMembers[c.laneIdx].push({ x: c.x, len: 4.8 });
    }
    for (let b = 0; b < MAX_BUSES; b++) {
      const bus = buses[b];
      bus.active = b < activeBusTarget;
      if (bus.active) laneMembers[bus.laneIdx].push({ x: bus.x, len: 11.2 });
    }

    const computeObstacleTargetSpeed = (veh, vehHalfLen, wantStop) => {
      let targetV = wantStop ? 0 : veh.speed;
      let emergencyPlayer = false;

      // 1) Crosswalk stop line check when vehicle light is RED or YELLOW
      if (sig.veh !== "green") {
        for (let k = 0; k < CROSSWALKS.length; k++) {
          const cw = CROSSWALKS[k];
          const stopX = veh.dir > 0 ? cw.stopEastX : cw.stopWestX;
          const distToLine = (stopX - veh.x) * veh.dir - vehHalfLen;
          if (distToLine > -1.0 && distToLine < 18.0) {
            if (distToLine < 2.4) targetV = 0;
            else targetV = Math.min(targetV, veh.speed * (distToLine / 18.0));
          }
        }
      }

      // 2) Lead vehicle distance check in same lane
      const peers = laneMembers[veh.laneIdx];
      for (let p = 0; p < peers.length; p++) {
        const other = peers[p];
        const gap = (other.x - veh.x) * veh.dir - (vehHalfLen + other.len * 0.5);
        if (gap > -0.5 && gap < 16.0) {
          if (gap < 2.6) targetV = 0;
          else targetV = Math.min(targetV, veh.speed * ((gap - 2.0) / 14.0));
        }
      }

      // 3) Player Jaywalk / Road Crossing Emergency Brake & Horn!
      if (playerOnRoad && Math.abs(playerPos.z - veh.z) < 2.15) {
        const aheadDist = (playerPos.x - veh.x) * veh.dir - vehHalfLen;
        if (aheadDist > -0.6 && aheadDist < 15.0) {
          targetV = 0;
          emergencyPlayer = true;
        }
      }

      return { targetV, emergencyPlayer };
    };

    // Update Euljiro lane cars
    for (let i = 0; i < MAX_CARS; i++) {
      const c = cars[i];
      if (!c.active) {
        placeSmallVehicle(c.slot, 0, 0, 0, false, false, false, nightPow, false);
        continue;
      }

      const { targetV, emergencyPlayer } = computeObstacleTargetSpeed(c, 2.3, false);
      if (emergencyPlayer) {
        c.curSpeed = Math.max(0, c.curSpeed - 26 * dt);
        c.braking = true;
        c.hazardUntil = nowMs + 2400;
        if (nowMs - c.lastHornAt > 3600) {
          c.lastHornAt = nowMs;
          if (onHorn) onHorn(c.x, c.z, c.isTaxi ? 1.08 : 0.96);
          if (onJaywalkAlert && nowMs - lastJaywalkToastMs > 4500) {
            lastJaywalkToastMs = nowMs;
            onJaywalkAlert();
          }
        }
      } else {
        const accel = targetV < c.curSpeed ? 14.0 : 5.4;
        c.curSpeed += Math.sign(targetV - c.curSpeed) * Math.min(Math.abs(targetV - c.curSpeed), accel * dt);
        c.braking = targetV < c.curSpeed - 0.6 || c.curSpeed < 0.8;
      }

      c.x += c.dir * c.curSpeed * dt;
      if (c.dir > 0 && c.x > 136) c.x = -136;
      if (c.dir < 0 && c.x < -136) c.x = 136;

      const yaw = c.dir > 0 ? 0 : Math.PI;
      placeSmallVehicle(c.slot, c.x, c.z, yaw, c.isTaxi, c.braking, c.hazardUntil > nowMs && hazardBlink, nightPow, true);
    }

    // Update Hotel Valet Loop Sedans (gliding gracefully under Lotte Hotel Porte-Cochère!)
    for (let v = 0; v < MAX_VALET; v++) {
      const vc = valetCars[v];
      let targetRate = 0.026; // ~38s serene loop around hotel plaza
      if (vc.u > 0.48 && vc.u < 0.56 && !vc.pausedOnce) {
        vc.pauseTimer = 4.6; // Guest drop-off pause right under Porte-Cochère!
        vc.pausedOnce = true;
      }
      if (vc.pauseTimer > 0) {
        vc.pauseTimer -= dt;
        targetRate = 0;
        vc.braking = true;
        vc.hazardUntil = nowMs + 400;
      } else {
        vc.braking = false;
      }

      // Check player proximity on hotel driveway
      const dxP = playerPos.x - vc.x;
      const dzP = playerPos.z - vc.z;
      if (dxP * dxP + dzP * dzP < 24.0) {
        targetRate = 0;
        vc.braking = true;
      }

      vc.u += targetRate * dt;
      if (vc.u >= 1.0) {
        vc.u -= 1.0;
        vc.pausedOnce = false;
      }
      valetCurve.getPointAt(vc.u, vPos);
      valetCurve.getTangentAt(vc.u, vTan);
      vc.x = vPos.x;
      vc.z = vPos.z;
      vc.yaw = Math.atan2(-vTan.z, vTan.x);
      const yLift = vc.z > 12.2 ? WORLD.sidewalkY : 0;
      placeSmallVehicle(vc.slot, vc.x, vc.z, vc.yaw, vc.isTaxi, vc.braking, vc.hazardUntil > nowMs && hazardBlink, nightPow, true, yLift);
    }

    // Update Seoul City Buses (stopping at Lotte Dept / DOUZONE bus stops!)
    for (let b = 0; b < MAX_BUSES; b++) {
      const bus = buses[b];
      const beamIdx = TOTAL_SMALL + b;
      if (!bus.active) {
        busBodyInst.setMatrixAt(b, hideMat);
        busRoofInst.setMatrixAt(b, hideMat);
        busHeadInst.setMatrixAt(b, hideMat);
        busTailInst.setMatrixAt(b, hideMat);
        contactShadowInst.setMatrixAt(beamIdx, hideMat);
        headBeamInst.setMatrixAt(beamIdx, hideMat);
        continue;
      }

      const lane = TRAFFIC_LANES[bus.laneIdx];
      let wantStop = false;
      if (lane.busStopX !== undefined) {
        const dStop = (lane.busStopX - bus.x) * bus.dir;
        if (dStop > -2.5 && dStop < 4.5 && !bus.stoppedThisPass) {
          bus.stopTimer = 5.2;
          bus.stoppedThisPass = true;
        }
        if (Math.abs(bus.x - lane.busStopX) > 40) bus.stoppedThisPass = false;
      }
      if (bus.stopTimer > 0) {
        bus.stopTimer -= dt;
        wantStop = true;
      }

      const { targetV, emergencyPlayer } = computeObstacleTargetSpeed(bus, 5.4, wantStop);
      if (emergencyPlayer) {
        bus.curSpeed = Math.max(0, bus.curSpeed - 18 * dt);
        bus.braking = true;
        if (nowMs - bus.lastHornAt > 4200) {
          bus.lastHornAt = nowMs;
          if (onHorn) onHorn(bus.x, bus.z, 0.72); // Deeper bus horn!
        }
      } else {
        const accel = targetV < bus.curSpeed ? 8.5 : 3.6;
        bus.curSpeed += Math.sign(targetV - bus.curSpeed) * Math.min(Math.abs(targetV - bus.curSpeed), accel * dt);
        bus.braking = targetV < bus.curSpeed - 0.5 || bus.curSpeed < 0.7;
      }

      bus.x += bus.dir * bus.curSpeed * dt;
      if (bus.dir > 0 && bus.x > 138) bus.x = -138;
      if (bus.dir < 0 && bus.x < -138) bus.x = 138;

      const yaw = bus.dir > 0 ? 0 : Math.PI;
      dummy.position.set(bus.x, 1.56, bus.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      busBodyInst.setMatrixAt(b, dummy.matrix);

      dummy.position.set(bus.x, 3.04, bus.z);
      dummy.updateMatrix();
      busRoofInst.setMatrixAt(b, dummy.matrix);

      dummy.position.set(bus.x, 0.03, bus.z);
      dummy.scale.set(2.2, 1, 1.25);
      dummy.updateMatrix();
      contactShadowInst.setMatrixAt(beamIdx, dummy.matrix);

      dummy.scale.set(1, 1, 1);
      dummy.position.set(bus.x + bus.dir * 5.34, 0.78, bus.z);
      dummy.updateMatrix();
      busHeadInst.setMatrixAt(b, dummy.matrix);

      dummy.position.set(bus.x - bus.dir * 5.34, 0.88, bus.z);
      dummy.updateMatrix();
      busTailInst.setMatrixAt(b, dummy.matrix);
      busTailInst.setColorAt(b, bus.braking ? brightTail : dimTail);

      if (nightPow > 0.18) {
        dummy.position.set(bus.x + bus.dir * 8.4, 0.05, bus.z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1.25, 1, 1.25);
        dummy.updateMatrix();
        headBeamInst.setMatrixAt(beamIdx, dummy.matrix);
      } else {
        headBeamInst.setMatrixAt(beamIdx, hideMat);
      }
    }

    carBodyInst.instanceMatrix.needsUpdate = true;
    carCabinInst.instanceMatrix.needsUpdate = true;
    carWheelInst.instanceMatrix.needsUpdate = true;
    carHeadInst.instanceMatrix.needsUpdate = true;
    if (carHeadInst.instanceColor) carHeadInst.instanceColor.needsUpdate = true;
    carTailInst.instanceMatrix.needsUpdate = true;
    if (carTailInst.instanceColor) carTailInst.instanceColor.needsUpdate = true;
    taxiCapInst.instanceMatrix.needsUpdate = true;
    busBodyInst.instanceMatrix.needsUpdate = true;
    busRoofInst.instanceMatrix.needsUpdate = true;
    busHeadInst.instanceMatrix.needsUpdate = true;
    busTailInst.instanceMatrix.needsUpdate = true;
    if (busTailInst.instanceColor) busTailInst.instanceColor.needsUpdate = true;
    contactShadowInst.instanceMatrix.needsUpdate = true;
    headBeamInst.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    updateTraffic,
    getSignalState: () => lastSignalState,
    getActiveVehicleStats() {
      const c = cars.filter((x) => x.active).length + MAX_VALET;
      const b = buses.filter((x) => x.active).length;
      return { cars: c, buses: b };
    }
  };
}
