// OPERATION NORN — Sogong-dong / Euljiro 30 3D City Builder (Ultra-High Visual Craft + Low Draw-Call Batching)
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
import {
  WORLD,
  CROSSWALKS,
  STREETLIGHT_POSITIONS,
  STREET_TREES,
  SUBWAY_EXITS,
  BUS_STOPS,
  SKYLINE_TOWERS
} from "./map-data.js";
import { createLiveBusBITTexture } from "./textures.js";

function addBoxMesh(parent, w, h, d, mat, x, y, z, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (opts.rotY) m.rotation.y = opts.rotY;
  if (opts.rotX) m.rotation.x = opts.rotX;
  if (opts.castShadow) m.castShadow = true;
  if (opts.receiveShadow) m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function buildSogongCity(scene, tex, initialSnap, isMobile) {
  const cityGroup = new THREE.Group();
  scene.add(cityGroup);

  const colliders = [];
  const addCollider = (minX, maxX, minZ, maxZ) => {
    colliders.push({ minX, maxX, minZ, maxZ });
  };

  // Dynamic materials adjusted smoothly with KST solar altitude & season
  const dyn = {
    hotelMats: [],
    officeMats: [],
    retailMats: [],
    signMats: [],
    streetLampHeadMat: null,
    streetGlowMat: null,
    streetPoolMat: null,
    holidayBulbMat: null,
    canopyGlowMat: null,
    waterfallTex: tex.waterfall,
    revolvingWings: [],
    busBITs: [],
    seasonalParticles: null,
    namsanBeaconMat: null
  };

  const { season } = initialSnap;

  // =========================================================================
  // 1. EULJIRO BOULEVARD ASPHALT, SIDEWALKS, HOTEL PLAZA & ROAD MARKINGS
  // =========================================================================
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: tex.asphalt.map,
    roughnessMap: tex.asphalt.roughnessMap,
    roughness: 0.72 - season.roadWetBase * 0.35,
    metalness: 0.08,
    envMapIntensity: 0.95 + season.roadWetBase * 0.75
  });
  const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(310, 24.4), asphaltMat);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, 0.0, 0);
  roadMesh.receiveShadow = true;
  cityGroup.add(roadMesh);

  // Far ground apron under skyline so horizon never reveals a void
  const farGroundMat = new THREE.MeshStandardMaterial({
    color: 0x1c2128,
    roughness: 0.92,
    metalness: 0.02
  });
  const farGround = new THREE.Mesh(new THREE.PlaneGeometry(580, 580), farGroundMat);
  farGround.rotation.x = -Math.PI / 2;
  farGround.position.set(0, -0.06, 0);
  cityGroup.add(farGround);

  // Granite Sidewalks (North & South) + Lotte Hotel Forecourt Plaza
  const graniteMat = new THREE.MeshStandardMaterial({
    map: tex.granite.map,
    roughnessMap: tex.granite.roughnessMap,
    roughness: 0.68,
    metalness: 0.05,
    envMapIntensity: 0.7
  });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x777d87, roughness: 0.74, metalness: 0.04 });
  const tactileMat = new THREE.MeshStandardMaterial({ color: 0xd9a726, roughness: 0.62, metalness: 0.02 });

  // South sidewalk + deep hotel plaza apron
  addBoxMesh(cityGroup, 260, WORLD.sidewalkY, 34.0, graniteMat, 0, WORLD.sidewalkY / 2, 29.0, { receiveShadow: true });
  // North sidewalk + building entrance plazas
  addBoxMesh(cityGroup, 260, WORLD.sidewalkY, 16.0, graniteMat, 0, WORLD.sidewalkY / 2, -20.0, { receiveShadow: true });

  // Curbstones along Euljiro North & South edges (slightly brighter chamfered look)
  addBoxMesh(cityGroup, 260, 0.19, 0.34, curbMat, 0, 0.095, 12.12);
  addBoxMesh(cityGroup, 260, 0.19, 0.34, curbMat, 0, 0.095, -12.12);

  // Iconic Korean yellow tactile paving (점자블록) along both sidewalks
  addBoxMesh(cityGroup, 168, 0.015, 0.34, tactileMat, 0, WORLD.sidewalkY + 0.008, 12.85);
  addBoxMesh(cityGroup, 168, 0.015, 0.34, tactileMat, 0, WORLD.sidewalkY + 0.008, -12.85);

  // Hotel Porte-Cochère dark stone driveway loop apron (slightly recessed sheen!)
  const drivewayMat = new THREE.MeshStandardMaterial({
    map: tex.asphalt.map,
    roughnessMap: tex.asphalt.roughnessMap,
    color: 0x454a54,
    roughness: 0.44,
    metalness: 0.12,
    envMapIntensity: 1.15
  });
  // Driveway west entry ramp, central drop-off strip, east exit ramp
  addBoxMesh(cityGroup, 36.0, 0.025, 6.2, drivewayMat, -1.0, WORLD.sidewalkY + 0.012, 36.8);
  addBoxMesh(cityGroup, 6.0, 0.025, 24.5, drivewayMat, -18.5, WORLD.sidewalkY + 0.012, 24.2, { rotY: -0.28 });
  addBoxMesh(cityGroup, 6.0, 0.025, 24.5, drivewayMat, 15.8, WORLD.sidewalkY + 0.012, 24.2, { rotY: 0.14 });

  // Marble Porte-Cochère VIP carpet apron right in front of hotel revolving doors
  const marbleApronMat = new THREE.MeshStandardMaterial({
    color: 0xbdaea0,
    roughness: 0.24,
    metalness: 0.08,
    envMapIntensity: 1.35
  });
  addBoxMesh(cityGroup, 25.0, 0.032, 4.6, marbleApronMat, 2.0, WORLD.sidewalkY + 0.016, 42.6);

  // Road Markings (All lane dashes, yellow centerlines, stop lines & crosswalk stripes in 2 InstancedMeshes!)
  const whiteMarkMat = new THREE.MeshStandardMaterial({
    color: 0xe8edf3,
    roughness: 0.62,
    metalness: 0.0,
    emissive: 0x161a20,
    emissiveIntensity: 0.15
  });
  const yellowMarkMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.58,
    metalness: 0.0
  });
  const whiteMarks = [];
  const yellowMarks = [];
  const pushMark = (arr, x, z, sx, sz) => arr.push([x, 0.016, z, sx, sz]);

  // Dashed lane lines along Euljiro (skipping crosswalk zones)
  const inCrosswalk = (x) => CROSSWALKS.some((cw) => x > cw.minX - 2.6 && x < cw.maxX + 2.6);
  for (let x = -126; x <= 126; x += 6.5) {
    if (inCrosswalk(x)) continue;
    pushMark(whiteMarks, x, -4.55, 3.0, 0.16);
    pushMark(whiteMarks, x, -8.0,  3.0, 0.16);
    pushMark(whiteMarks, x,  4.55, 3.0, 0.16);
    pushMark(whiteMarks, x,  8.0,  3.0, 0.16);
    // Double yellow median line edges
    pushMark(yellowMarks, x, -1.12, 6.5, 0.14);
    pushMark(yellowMarks, x,  1.12, 6.5, 0.14);
  }
  // Crosswalk zebra bars & vehicle stop bars
  CROSSWALKS.forEach((cw) => {
    for (let z = -10.8; z <= 10.8; z += 1.35) {
      if (Math.abs(z) < 1.05) continue; // Median gap
      pushMark(whiteMarks, cw.xCenter, z, cw.width - 0.6, 0.62);
    }
    // Stop lines
    pushMark(whiteMarks, cw.stopWestX, -6.5, 0.55, 10.4);
    pushMark(whiteMarks, cw.stopEastX,  6.5, 0.55, 10.4);
    // Curbside bus-lane blue/yellow lines near bus stops
    pushMark(yellowMarks, cw.xCenter - 15, 11.75, 22, 0.16);
    pushMark(yellowMarks, cw.xCenter - 15, -11.75, 22, 0.16);
  });

  const dummy = new THREE.Object3D();
  const unitPlane = new THREE.PlaneGeometry(1, 1);
  unitPlane.rotateX(-Math.PI / 2);

  const buildMarkInst = (arr, mat) => {
    const im = new THREE.InstancedMesh(unitPlane, mat, arr.length);
    for (let i = 0; i < arr.length; i++) {
      const [mx, my, mz, sx, sz] = arr[i];
      dummy.position.set(mx, my, mz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(sx, 1, sz);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    cityGroup.add(im);
  };
  buildMarkInst(whiteMarks, whiteMarkMat);
  buildMarkInst(yellowMarks, yellowMarkMat);

  // Central Median Concrete Planters (3 clean segments broken at crosswalks)
  const medianSegments = [
    [-108, -50],
    [-36, 19],
    [33, 108]
  ];
  const medianShrubMat = new THREE.MeshStandardMaterial({
    color: season.id === "winter" ? 0x2c4034 : 0x2d5e37,
    roughness: 0.85
  });
  medianSegments.forEach(([x1, x2]) => {
    const len = x2 - x1;
    const cx = (x1 + x2) / 2;
    addBoxMesh(cityGroup, len, 0.24, 1.55, curbMat, cx, 0.12, 0);
    addBoxMesh(cityGroup, len - 1.2, 0.42, 0.96, medianShrubMat, cx, 0.42, 0);
    // Low median collision prevents walking straight through median shrubs (except crosswalks!)
    addCollider(x1, x2, -0.92, 0.92);
  });

  // =========================================================================
  // 2. HERO LANDMARK: THE GRAND LOTTE SEOUL (MAIN + EXECUTIVE TOWERS & PORTE-COCHÈRE)
  // =========================================================================
  const hotelMainMat = new THREE.MeshStandardMaterial({
    map: tex.hotelMain.map,
    emissiveMap: tex.hotelMain.emissiveMap,
    roughnessMap: tex.hotelMain.roughnessMap,
    emissive: new THREE.Color(0xffd296),
    emissiveIntensity: 0.95,
    roughness: 0.65,
    metalness: 0.18
  });
  const hotelExecMat = new THREE.MeshStandardMaterial({
    map: tex.hotelExec.map,
    emissiveMap: tex.hotelExec.emissiveMap,
    roughnessMap: tex.hotelExec.roughnessMap,
    emissive: new THREE.Color(0xffcb88),
    emissiveIntensity: 0.85,
    roughness: 0.58,
    metalness: 0.22
  });
  dyn.hotelMats.push(hotelMainMat, hotelExecMat);

  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.34, metalness: 0.78 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x202630, roughness: 0.42, metalness: 0.72 });
  const hotelStoneMat = new THREE.MeshStandardMaterial({ color: 0xc2b29b, roughness: 0.62, metalness: 0.06 });
  const warmGlassMat = new THREE.MeshStandardMaterial({
    color: 0x2b333d,
    emissive: new THREE.Color(0xffc982),
    emissiveIntensity: 0.55,
    roughness: 0.12,
    metalness: 0.45,
    transparent: true,
    opacity: 0.76
  });
  dyn.hotelMats.push(warmGlassMat);

  const canopyGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe4b5 });
  dyn.canopyGlowMat = canopyGlowMat;

  // Main Tower Upper Body (38F silhouette, stepped crown!)
  addBoxMesh(cityGroup, 46, 102, 28, hotelMainMat, 2.0, 58.5, 59.0, { castShadow: true });
  addBoxMesh(cityGroup, 38, 10, 22, hotelMainMat, 2.0, 114.5, 60.0);
  addBoxMesh(cityGroup, 47.2, 2.0, 29.2, hotelStoneMat, 2.0, 109.5, 59.0); // Crown cornice
  // Main Tower Ground Lobby Podium (Double-height glass + warm lit interior depth!)
  addBoxMesh(cityGroup, 48, 7.6, 28, hotelStoneMat, 2.0, 3.8, 59.0);
  // Warm interior lobby backdrop with detailed marble columns & crystal chandeliers!
  const lobbyGlowBackMat = new THREE.MeshStandardMaterial({
    map: tex.storefrontLobby,
    emissiveMap: tex.storefrontLobby,
    emissive: new THREE.Color(0xffe0b2),
    emissiveIntensity: 0.85,
    roughness: 0.35
  });
  const cafeWindowMat = new THREE.MeshStandardMaterial({
    map: tex.storefrontCafe,
    emissiveMap: tex.storefrontCafe,
    emissive: new THREE.Color(0xffdca8),
    emissiveIntensity: 0.95,
    roughness: 0.25
  });
  const convWindowMat = new THREE.MeshStandardMaterial({
    map: tex.storefrontConv,
    emissiveMap: tex.storefrontConv,
    emissive: new THREE.Color(0xeaf5ff),
    emissiveIntensity: 1.05,
    roughness: 0.2
  });
  dyn.hotelMats.push(lobbyGlowBackMat);
  dyn.retailMats.push(cafeWindowMat);

  addBoxMesh(cityGroup, 26, 6.2, 0.4, lobbyGlowBackMat, 2.0, 3.3, 45.35);
  // Batched bronze facade mullions (11 bars -> 1 InstancedMesh!)
  const mullionXs = [-10.5, -8, -5.5, -3, -0.5, 2, 4.5, 7, 9.5, 12, 14.5];
  const mullionInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 6.6, 0.28), bronzeMat, mullionXs.length);
  mullionXs.forEach((mx, i) => {
    dummy.position.set(mx, 3.45, 45.05);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    mullionInst.setMatrixAt(i, dummy.matrix);
  });
  mullionInst.instanceMatrix.needsUpdate = true;
  cityGroup.add(mullionInst);
  addCollider(-22, 26, 44.6, 74);

  // Twin Bronze Revolving Doors (slowly rotating!)
  [-2.6, 6.6].forEach((rx) => {
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(1.52, 1.52, 3.1, 16, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x3b4859, roughness: 0.1, metalness: 0.5, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
    );
    drum.position.set(rx, 1.72, 44.85);
    cityGroup.add(drum);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.58, 1.58, 0.28, 16), bronzeMat);
    cap.position.set(rx, 3.38, 44.85);
    cityGroup.add(cap);
    const wingG = new THREE.Group();
    wingG.position.set(rx, 1.72, 44.85);
    addBoxMesh(wingG, 2.86, 2.95, 0.06, bronzeMat, 0, 0, 0);
    addBoxMesh(wingG, 0.06, 2.95, 2.86, bronzeMat, 0, 0, 0);
    cityGroup.add(wingG);
    dyn.revolvingWings.push(wingG);
  });

  // Grand Cantilevered Porte-Cochère Canopy (overhanging the drop-off driveway!)
  addBoxMesh(cityGroup, 25.4, 0.95, 11.4, bronzeMat, 2.0, 5.55, 39.4, { castShadow: true });
  addBoxMesh(cityGroup, 24.4, 0.12, 10.2, canopyGlowMat, 2.0, 5.04, 39.4); // Recessed luminous ceiling!
  // 4 Clad Stone+Bronze Porte-Cochère Pillars (batched into 2 InstancedMeshes!)
  const pillarCoords = [[-9.2, 34.4], [13.2, 34.4], [-9.2, 42.8], [13.2, 42.8]];
  const pillarShaftInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.88, 5.1, 0.88), hotelStoneMat, 4);
  const pillarTrimInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.96, 0.22, 0.96), bronzeMat, 8);
  pillarCoords.forEach(([px, pz], i) => {
    dummy.position.set(px, 2.7, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pillarShaftInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(px, 0.35, pz);
    dummy.updateMatrix();
    pillarTrimInst.setMatrixAt(i * 2, dummy.matrix);
    dummy.position.set(px, 4.95, pz);
    dummy.updateMatrix();
    pillarTrimInst.setMatrixAt(i * 2 + 1, dummy.matrix);
    addCollider(px - 0.65, px + 0.65, pz - 0.65, pz + 0.65);
  });
  pillarShaftInst.instanceMatrix.needsUpdate = true;
  pillarTrimInst.instanceMatrix.needsUpdate = true;
  cityGroup.add(pillarShaftInst, pillarTrimInst);

  // Golden Birdcage Luggage Carts flanking hotel entrance (signature Lotte touch!)
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a84e, roughness: 0.25, metalness: 0.88 });
  const velvetRedMat = new THREE.MeshStandardMaterial({ color: 0x7c1d24, roughness: 0.78 });
  [-6.8, 10.6].forEach((cx) => {
    addBoxMesh(cityGroup, 1.12, 0.18, 0.66, velvetRedMat, cx, 0.36, 43.3);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.032, 8, 16, Math.PI), brassMat);
    arch.position.set(cx, 1.48, 43.3);
    cityGroup.add(arch);
  });

  // Illuminated "THE GRAND LOTTE" Signage (Canopy Fascia + Rooftop Crown!)
  const lotteSignMat = new THREE.MeshStandardMaterial({
    map: tex.signs.lotte,
    emissiveMap: tex.signs.lotte,
    emissive: new THREE.Color(0xffe6b3),
    emissiveIntensity: 1.1,
    roughness: 0.35
  });
  dyn.signMats.push(lotteSignMat);
  const canopySign = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 1.85), lotteSignMat);
  canopySign.position.set(2.0, 5.56, 33.66);
  canopySign.rotation.y = Math.PI; // Faces North (-Z) toward Euljiro!
  cityGroup.add(canopySign);

  const roofSignLotte = new THREE.Mesh(new THREE.PlaneGeometry(24, 5.2), lotteSignMat);
  roofSignLotte.position.set(2.0, 114.8, 48.9);
  roofSignLotte.rotation.y = Math.PI;
  cityGroup.add(roofSignLotte);

  // Warm Porte-Cochère Ground Reflection Light Pool Decal
  const canopyPool = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 14),
    new THREE.MeshBasicMaterial({
      map: tex.poolWarm,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  canopyPool.rotation.x = -Math.PI / 2;
  canopyPool.position.set(2.0, WORLD.sidewalkY + 0.04, 38.2);
  cityGroup.add(canopyPool);

  // Executive Tower (West Wing, sleek dark bronze stone)
  addBoxMesh(cityGroup, 42, 96, 30, hotelExecMat, -54.0, 48.0, 56.0, { castShadow: true });
  addBoxMesh(cityGroup, 43.2, 2.2, 31.2, bronzeMat, -54.0, 96.4, 56.0);
  addCollider(-76, -32, 40.5, 72);

  // =========================================================================
  // 3. WATERFALL GARDEN & SEASONAL HOLIDAY ILLUMINATION PLAZA (X = -34 .. -12, Z = 22 .. 36)
  // =========================================================================
  const basaltMat = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.72, metalness: 0.12 });
  const waterPoolMat = new THREE.MeshStandardMaterial({
    color: 0x0e2a3d,
    emissive: new THREE.Color(0x164a66),
    emissiveIntensity: 0.45,
    roughness: 0.08,
    metalness: 0.35,
    envMapIntensity: 1.5
  });
  dyn.hotelMats.push(waterPoolMat);

  // Granite basin rim & illuminated water pool
  addBoxMesh(cityGroup, 19.6, 0.56, 10.6, curbMat, -24.5, 0.42, 30.2);
  const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(18.4, 9.4), waterPoolMat);
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(-24.5, 0.66, 30.2);
  cityGroup.add(poolWater);

  // Multi-tier Stepped Basalt Waterfall Wall
  addBoxMesh(cityGroup, 14.5, 4.6, 2.4, basaltMat, -24.5, 2.45, 34.4, { castShadow: true });
  addBoxMesh(cityGroup, 11.2, 2.6, 2.0, basaltMat, -24.5, 1.5, 32.8);
  const waterfallSheetMat = new THREE.MeshStandardMaterial({
    map: tex.waterfall,
    emissiveMap: tex.waterfall,
    emissive: new THREE.Color(0x9bd7ff),
    emissiveIntensity: 0.55,
    roughness: 0.16,
    transparent: true,
    opacity: 0.88
  });
  const wfUpper = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 2.6), waterfallSheetMat);
  wfUpper.position.set(-24.5, 3.6, 33.15);
  wfUpper.rotation.y = Math.PI;
  cityGroup.add(wfUpper);
  const wfLower = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 2.2), waterfallSheetMat);
  wfLower.position.set(-24.5, 1.75, 31.76);
  wfLower.rotation.y = Math.PI;
  cityGroup.add(wfLower);

  addCollider(-34.6, -14.4, 24.6, 36.2);

  // SEASONAL CENTERPIECE: Iconic Lotte Year-End 11.5m Christmas Tree (Nov 12 – Jan 12) OR Modernist Plaza Sculpture
  const holidayBulbs = [];
  if (season.isHolidaySeason) {
    const treeX = -24.5;
    const treeZ = 22.8;
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x133822, roughness: 0.82 });
    const tierSpecs = [
      [3.3, 3.4, 2.2],
      [2.7, 3.0, 4.2],
      [2.1, 2.7, 6.0],
      [1.5, 2.4, 7.6],
      [0.95, 2.1, 9.1]
    ];
    tierSpecs.forEach(([r, h, y]) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 14), pineMat);
      cone.position.set(treeX, y, treeZ);
      cone.castShadow = !isMobile;
      cityGroup.add(cone);
    });
    const baseCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 0.72, 16), bronzeMat);
    baseCyl.position.set(treeX, 0.52, treeZ);
    cityGroup.add(baseCyl);

    // Radiant Star Topper + Additive Glow Halo
    const starMat = new THREE.MeshBasicMaterial({ color: 0xfff2b2 });
    const starOct = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), starMat);
    starOct.position.set(treeX, 10.65, treeZ);
    cityGroup.add(starOct);
    const starGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex.glowWarm, color: 0xffd782, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false })
    );
    starGlow.position.set(treeX, 10.65, treeZ);
    starGlow.scale.set(4.5, 4.5, 1);
    cityGroup.add(starGlow);

    // Collect 220 spiral fairy-light bulbs for 1 single InstancedMesh!
    for (let i = 0; i < 220; i++) {
      const t = i / 220;
      const y = 1.1 + t * 9.0;
      const r = (1 - t) * 3.15 + 0.16;
      const ang = t * Math.PI * 22;
      holidayBulbs.push([treeX + Math.cos(ang) * r, y, treeZ + Math.sin(ang) * r, 0.095]);
    }
    addCollider(treeX - 2.3, treeX + 2.3, treeZ - 2.3, treeZ + 2.3);
  } else {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 0.8, 16), basaltMat);
    ped.position.set(-24.5, 0.56, 22.8);
    cityGroup.add(ped);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.22, 12, 28), brassMat);
    ring.position.set(-24.5, 2.75, 22.8);
    ring.rotation.y = 0.4;
    cityGroup.add(ring);
    addCollider(-26.3, -22.7, 21.0, 24.6);
  }

  // =========================================================================
  // 4. LOTTE DEPARTMENT STORE MAIN & AVENUEL (East of Hotel, X = +38 .. +98, Z = +22 .. +76)
  // =========================================================================
  const deptMat = new THREE.MeshStandardMaterial({
    map: tex.dept.map,
    emissiveMap: tex.dept.emissiveMap,
    emissive: new THREE.Color(season.isHolidaySeason ? 0xffd080 : 0xffe4b8),
    emissiveIntensity: season.isHolidaySeason ? 1.18 : 0.72,
    roughness: 0.58,
    metalness: 0.08
  });
  dyn.retailMats.push(deptMat);
  addBoxMesh(cityGroup, 58, 46, 52, deptMat, 68.0, 23.0, 48.0, { castShadow: true });
  addBoxMesh(cityGroup, 59.2, 2.2, 53.2, hotelStoneMat, 68.0, 46.8, 48.0);
  const deptSignMat = new THREE.MeshStandardMaterial({
    map: tex.signs.lotteDept,
    emissiveMap: tex.signs.lotteDept,
    emissive: new THREE.Color(0xfde68a),
    emissiveIntensity: 1.0,
    roughness: 0.3
  });
  dyn.signMats.push(deptSignMat);
  const deptSign = new THREE.Mesh(new THREE.PlaneGeometry(16, 3.6), deptSignMat);
  deptSign.position.set(56.0, 12.2, 21.9);
  deptSign.rotation.y = Math.PI;
  cityGroup.add(deptSign);
  addCollider(38.5, 98, 21.6, 76);

  // =========================================================================
  // 5. NORTH SIDE OF EULJIRO: DOUZONE TOWER, HANA PLAZA & SOGONG CENTRAL
  // =========================================================================
  // (A) DOUZONE EULJI TOWER (Directly North across Euljiro!)
  const douzoneMat = new THREE.MeshStandardMaterial({
    map: tex.douzone.map,
    emissiveMap: tex.douzone.emissiveMap,
    roughnessMap: tex.douzone.roughnessMap,
    emissive: new THREE.Color(0xdbeeff),
    emissiveIntensity: 0.92,
    roughness: 0.24,
    metalness: 0.58,
    envMapIntensity: 1.4
  });
  dyn.officeMats.push(douzoneMat);
  addBoxMesh(cityGroup, 42, 108, 32, douzoneMat, 3.0, 54.0, -40.5, { castShadow: true });
  addBoxMesh(cityGroup, 43.0, 3.0, 33.0, darkMetalMat, 3.0, 108.5, -40.5);
  // DOUZONE Ground Double-Height Interior Lobby Window
  addBoxMesh(cityGroup, 36, 6.8, 0.3, lobbyGlowBackMat, 3.0, 3.6, -24.45);
  const dzSignMat = new THREE.MeshStandardMaterial({
    map: tex.signs.douzone,
    emissiveMap: tex.signs.douzone,
    emissive: new THREE.Color(0x7dd3fc),
    emissiveIntensity: 1.25,
    roughness: 0.25
  });
  dyn.signMats.push(dzSignMat);
  const dzRoof = new THREE.Mesh(new THREE.PlaneGeometry(21, 5.2), dzSignMat);
  dzRoof.position.set(3.0, 104.0, -24.3);
  cityGroup.add(dzRoof);
  const dzEntrance = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 2.0), dzSignMat);
  dzEntrance.position.set(3.0, 8.2, -24.2);
  cityGroup.add(dzEntrance);
  addCollider(-18.5, 24.5, -57, -24.0);

  // (B) HANA PLAZA / EULJIRO FINANCE TOWER (North-East)
  const hanaMat = new THREE.MeshStandardMaterial({
    map: tex.hana.map,
    emissiveMap: tex.hana.emissiveMap,
    roughnessMap: tex.hana.roughnessMap,
    emissive: new THREE.Color(0xe6fff5),
    emissiveIntensity: 0.85,
    roughness: 0.28,
    metalness: 0.52,
    envMapIntensity: 1.3
  });
  dyn.officeMats.push(hanaMat);
  addBoxMesh(cityGroup, 48, 100, 34, hanaMat, 62.0, 50.0, -41.0, { castShadow: true });
  addBoxMesh(cityGroup, 49.0, 2.4, 35.0, darkMetalMat, 62.0, 100.5, -41.0);
  const makeShopSign = (signTex, x, y, z, w, h, rotY = 0, emHex = 0xffffff) => {
    const m = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: new THREE.Color(emHex),
      emissiveIntensity: 1.1,
      roughness: 0.3
    });
    dyn.signMats.push(m);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    p.position.set(x, y, z);
    p.rotation.y = rotY;
    cityGroup.add(p);
  };
  makeShopSign(tex.signs.hana, 58.0, 10.5, -23.85, 13.0, 3.0, 0, 0x6ee7b7);
  makeShopSign(tex.signs.cafe, 46.0, 4.4, -23.85, 7.6, 1.9, 0, 0xfde68a);
  addBoxMesh(cityGroup, 14, 3.2, 0.3, cafeWindowMat, 46.0, 1.8, -24.05);
  addCollider(37.5, 86.5, -58, -23.5);

  // (C) SOGONG CENTRAL TOWER + VIRTUAL SEOUL STOREFRONTS (North-West)
  const cbdMat = new THREE.MeshStandardMaterial({
    map: tex.cbdStone.map,
    emissiveMap: tex.cbdStone.emissiveMap,
    roughnessMap: tex.cbdStone.roughnessMap,
    emissive: new THREE.Color(0xfff0d4),
    emissiveIntensity: 0.8,
    roughness: 0.42,
    metalness: 0.35
  });
  dyn.officeMats.push(cbdMat);
  addBoxMesh(cityGroup, 48, 88, 32, cbdMat, -52.0, 44.0, -40.0, { castShadow: true });
  addBoxMesh(cityGroup, 49.0, 2.2, 33.0, darkMetalMat, -52.0, 88.5, -40.0);
  makeShopSign(tex.signs.norn24, -36.0, 4.3, -23.85, 7.8, 2.0, 0, 0xffedd5);
  makeShopSign(tex.signs.pharmacy, -49.0, 4.3, -23.85, 7.8, 2.0, 0, 0xa7f3d0);
  makeShopSign(tex.signs.bakery, -62.0, 4.3, -23.85, 8.2, 2.0, 0, 0xfef3c7);
  // Crisp illuminated Convenience Store & Cafe/Bakery interior vitrines!
  addBoxMesh(cityGroup, 8.4, 3.0, 0.3, convWindowMat, -36.0, 1.7, -23.95);
  addBoxMesh(cityGroup, 21.0, 3.0, 0.3, cafeWindowMat, -55.0, 1.7, -23.95);
  addCollider(-76.5, -27.5, -56.5, -23.5);

  // =========================================================================
  // 6. SEOUL SUBWAY EXITS (LINE 2 EULJIRO 1-GA), BUS STOPS & OVERHEAD ROAD GANTRY
  // =========================================================================
  const metroGreenMat = new THREE.MeshStandardMaterial({ color: 0x009944, roughness: 0.38, metalness: 0.25 });
  const glassCanopyMat = new THREE.MeshStandardMaterial({
    color: 0x89b4d8,
    roughness: 0.14,
    metalness: 0.25,
    transparent: true,
    opacity: 0.42
  });

  SUBWAY_EXITS.forEach((ex) => {
    const g = new THREE.Group();
    g.position.set(ex.x, WORLD.sidewalkY, ex.z);
    cityGroup.add(g);

    addBoxMesh(g, 5.6, 0.18, 2.6, darkMetalMat, 0, 2.72, 0);
    addBoxMesh(g, 5.6, 0.24, 0.14, metroGreenMat, 0, 2.68, ex.facing * 1.28);
    addBoxMesh(g, 5.4, 1.15, 2.45, glassCanopyMat, 0, 0.58, 0);
    addBoxMesh(g, 0.14, 2.7, 2.6, darkMetalMat, 2.75, 1.35, 0);
    const stairGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 2.1),
      new THREE.MeshBasicMaterial({ color: 0xdbeafe })
    );
    stairGlow.rotation.x = Math.PI / 2;
    stairGlow.position.set(0, 2.60, 0);
    g.add(stairGlow);

    const poleX = -3.4;
    addBoxMesh(g, 0.16, 4.4, 0.16, darkMetalMat, poleX, 2.2, 0);
    const poleTex = ex.num === "7" ? tex.subwayExit7 : tex.subwayExit2;
    const poleSignMat = new THREE.MeshStandardMaterial({
      map: poleTex,
      emissiveMap: poleTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.95,
      roughness: 0.25
    });
    dyn.signMats.push(poleSignMat);
    const poleBox = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.38, 0.24), [
      darkMetalMat, darkMetalMat, darkMetalMat, darkMetalMat, poleSignMat, poleSignMat
    ]);
    poleBox.position.set(poleX, 3.85, 0);
    g.add(poleBox);

    addCollider(ex.x - 3.9, ex.x + 3.0, ex.z - 1.5, ex.z + 1.5);
  });

  // Seoul Bus Stops with Live KST BIT Screens
  BUS_STOPS.forEach((bs) => {
    const g = new THREE.Group();
    g.position.set(bs.x, WORLD.sidewalkY, bs.z);
    cityGroup.add(g);

    addBoxMesh(g, 6.2, 0.18, 2.1, darkMetalMat, 0, 2.68, 0);
    addBoxMesh(g, 5.8, 2.35, 0.08, glassCanopyMat, 0, 1.38, -bs.facing * 0.85);
    addBoxMesh(g, 3.4, 0.08, 0.48, bronzeMat, -0.8, 0.48, -bs.facing * 0.42);
    const bit = createLiveBusBITTexture(bs.name);
    bit.redraw(initialSnap.kst);
    dyn.busBITs.push(bit);
    const bitMat = new THREE.MeshStandardMaterial({
      map: bit.tex,
      emissiveMap: bit.tex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.92,
      roughness: 0.2
    });
    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.85, 0.22), darkMetalMat);
    kiosk.position.set(2.4, 1.12, 0);
    g.add(kiosk);
    const screenF = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.02), bitMat);
    screenF.position.set(2.4, 1.42, 0.12);
    g.add(screenF);
    const screenB = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.02), bitMat);
    screenB.position.set(2.4, 1.42, -0.12);
    screenB.rotation.y = Math.PI;
    g.add(screenB);

    addCollider(bs.x - 3.2, bs.x + 3.1, bs.z - 1.15, bs.z + 1.15);
  });

  // Overhead Korean Blue Road Sign Gantry spanning Euljiro at X = -28
  addBoxMesh(cityGroup, 0.42, 7.6, 0.42, darkMetalMat, -28, 3.8, -12.6);
  addBoxMesh(cityGroup, 0.42, 7.6, 0.42, darkMetalMat, -28, 3.8,  12.6);
  addBoxMesh(cityGroup, 0.34, 0.34, 25.6, darkMetalMat, -28, 7.4, 0);
  const gantryMat = new THREE.MeshStandardMaterial({
    map: tex.roadGantry,
    emissiveMap: tex.roadGantry,
    emissive: new THREE.Color(0x93c5fd),
    emissiveIntensity: 0.35,
    roughness: 0.38
  });
  dyn.signMats.push(gantryMat);
  const gantrySignE = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 2.65), gantryMat);
  gantrySignE.position.set(-27.8, 7.35, 3.2);
  gantrySignE.rotation.y = Math.PI / 2;
  cityGroup.add(gantrySignE);
  const gantrySignW = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 2.65), gantryMat);
  gantrySignW.position.set(-28.2, 7.35, -3.2);
  gantrySignW.rotation.y = -Math.PI / 2;
  cityGroup.add(gantrySignW);

  // =========================================================================
  // 7. INSTANCED STREETLIGHTS (Poles + Heads + 1 Single Points Halo Mesh + Ground Pools = 4 Draw Calls!)
  // =========================================================================
  const poleCount = STREETLIGHT_POSITIONS.length;
  const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.10, 0.14, 7.6, 8), darkMetalMat, poleCount);
  const armInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.12, 2.2), darkMetalMat, poleCount);
  const lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xffdf9e });
  dyn.streetLampHeadMat = lampHeadMat;
  const headInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.10, 0.72), lampHeadMat, poleCount);

  // Batch ALL 16 streetlight glow halos into ONE single THREE.Points draw call!
  const streetGlowMat = new THREE.PointsMaterial({
    map: tex.glowWarm,
    color: 0xffd58a,
    size: 5.2,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  dyn.streetGlowMat = streetGlowMat;
  const glowPositions = new Float32Array(poleCount * 3);

  const streetPoolMat = new THREE.MeshBasicMaterial({
    map: tex.poolWarm,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  dyn.streetPoolMat = streetPoolMat;
  const poolInst = new THREE.InstancedMesh(unitPlane, streetPoolMat, poleCount);

  STREETLIGHT_POSITIONS.forEach((p, i) => {
    const dirZ = Math.cos(p.rotY);
    dummy.position.set(p.x, 3.9, p.z);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, 7.62, p.z + dirZ * 1.05);
    dummy.updateMatrix();
    armInst.setMatrixAt(i, dummy.matrix);

    const lx = p.x;
    const lz = p.z + dirZ * 2.05;
    dummy.position.set(lx, 7.52, lz);
    dummy.updateMatrix();
    headInst.setMatrixAt(i, dummy.matrix);

    glowPositions[i * 3] = lx;
    glowPositions[i * 3 + 1] = 7.45;
    glowPositions[i * 3 + 2] = lz;

    dummy.position.set(lx, 0.035, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(14.5, 1, 14.5);
    dummy.updateMatrix();
    poolInst.setMatrixAt(i, dummy.matrix);
  });
  poleInst.instanceMatrix.needsUpdate = true;
  armInst.instanceMatrix.needsUpdate = true;
  headInst.instanceMatrix.needsUpdate = true;
  poolInst.instanceMatrix.needsUpdate = true;

  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute("position", new THREE.BufferAttribute(glowPositions, 3));
  const haloPoints = new THREE.Points(haloGeo, streetGlowMat);
  cityGroup.add(poleInst, armInst, headInst, poolInst, haloPoints);

  // =========================================================================
  // 8. ORGANIC BRANCHED SEASONAL STREET & PLAZA TREES (InstancedMesh + Alpha Foliage!)
  // =========================================================================
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x3b312a, roughness: 0.92 });
  const evergreenMat = new THREE.MeshStandardMaterial({ color: 0x1b4228, roughness: 0.85 });

  const decTrees = STREET_TREES.filter((t) => t.type === "deciduous");
  const evTrees = STREET_TREES.filter((t) => t.type === "evergreen");

  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.11, 0.21, 3.4, 7),
    barkMat,
    STREET_TREES.length
  );
  const planterInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.45, 0.14, 1.45), curbMat, STREET_TREES.length);
  // 4 organic angled boughs per deciduous tree (looks sculptural & realistic in winter!)
  const branchInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.035, 0.085, 2.35, 6),
    barkMat,
    decTrees.length * 4
  );

  STREET_TREES.forEach((t, i) => {
    dummy.position.set(t.x, WORLD.sidewalkY + 1.65 * t.scale, t.z);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, WORLD.sidewalkY + 0.07, t.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    planterInst.setMatrixAt(i, dummy.matrix);
  });

  decTrees.forEach((t, i) => {
    for (let b = 0; b < 4; b++) {
      const ang = (b * Math.PI) / 2 + i * 0.65;
      const tilt = 0.54 + (b % 2) * 0.16;
      const by = WORLD.sidewalkY + (3.1 + (b % 2) * 0.35) * t.scale;
      dummy.position.set(t.x + Math.cos(ang) * 0.55 * t.scale, by + 0.55 * t.scale, t.z + Math.sin(ang) * 0.55 * t.scale);
      dummy.rotation.set(Math.sin(ang) * tilt, ang, -Math.cos(ang) * tilt);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      branchInst.setMatrixAt(i * 4 + b, dummy.matrix);
    }

    // Wrap Euljiro deciduous trunks & branches with warm holiday fairy lights in Nov 12 – Jan 12!
    if (season.isHolidaySeason) {
      for (let b = 0; b < 16; b++) {
        const ang = b * 1.45 + i;
        const y = 1.2 + b * 0.27;
        const rad = y < 3.1 ? 0.22 : 0.65 + (b % 4) * 0.36;
        holidayBulbs.push([t.x + Math.cos(ang) * rad, y, t.z + Math.sin(ang) * rad, 0.068]);
      }
    }
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  planterInst.instanceMatrix.needsUpdate = true;
  branchInst.instanceMatrix.needsUpdate = true;
  cityGroup.add(trunkInst, planterInst, branchInst);

  // Organic Crossed Alpha-Cutout Foliage Canopies (Spring Cherry / Summer Lush / Autumn Ginkgo — Bare sculptural winter branches!)
  if (season.id !== "winter") {
    const foliageMat = new THREE.MeshStandardMaterial({
      map: tex.foliageCard,
      alphaTest: 0.22,
      side: THREE.DoubleSide,
      roughness: 0.78,
      metalness: 0.02
    });
    const cardGeo = new THREE.PlaneGeometry(3.8, 3.6);
    const foliageInst = new THREE.InstancedMesh(cardGeo, foliageMat, decTrees.length * 4);
    decTrees.forEach((t, i) => {
      const s = t.scale * (0.85 + season.leafDensity * 0.25);
      const cy = 4.65 * t.scale;
      for (let k = 0; k < 4; k++) {
        const rotY = (k * Math.PI) / 4 + i * 0.3;
        const offR = k < 2 ? 0.0 : 0.65;
        dummy.position.set(
          t.x + Math.cos(rotY * 2) * offR,
          cy + (k % 2 === 0 ? 0.15 : -0.35),
          t.z + Math.sin(rotY * 2) * offR
        );
        dummy.rotation.set(k === 3 ? 0.35 : 0, rotY, 0);
        dummy.scale.set(s, s * season.foliageScaleY, s);
        dummy.updateMatrix();
        foliageInst.setMatrixAt(i * 4 + k, dummy.matrix);
      }
    });
    foliageInst.instanceMatrix.needsUpdate = true;
    cityGroup.add(foliageInst);
  }

  // Evergreen plaza conifers (stay deep green all year)
  const evCone = new THREE.InstancedMesh(new THREE.ConeGeometry(1.25, 3.6, 9), evergreenMat, evTrees.length);
  evTrees.forEach((t, i) => {
    dummy.position.set(t.x, 3.1 * t.scale, t.z);
    dummy.rotation.set(0, i, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    evCone.setMatrixAt(i, dummy.matrix);
  });
  evCone.instanceMatrix.needsUpdate = true;
  cityGroup.add(evCone);

  // Flush ALL Holiday Fairy-Light Bulbs (Christmas Tree + Street Trees) into ONE single InstancedMesh!
  if (holidayBulbs.length > 0) {
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffdf8e });
    dyn.holidayBulbMat = bulbMat;
    const bulbInst = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), bulbMat, holidayBulbs.length);
    for (let i = 0; i < holidayBulbs.length; i++) {
      const [bx, by, bz, br] = holidayBulbs[i];
      dummy.position.set(bx, by, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(br, br, br);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(i, dummy.matrix);
    }
    bulbInst.instanceMatrix.needsUpdate = true;
    cityGroup.add(bulbInst);
  }

  // =========================================================================
  // 9. OUTER SEOUL CBD SKYLINE RING (3 InstancedMeshes) + NAMSAN & N SEOUL TOWER!
  // =========================================================================
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const byStyle = { glass: [], silver: [], stone: [] };
  SKYLINE_TOWERS.forEach((tw) => byStyle[tw.style].push(tw));
  const styleMatMap = { glass: douzoneMat, silver: hanaMat, stone: hotelMainMat };

  Object.entries(byStyle).forEach(([st, list]) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(unitBox, styleMatMap[st], list.length);
    list.forEach((tw, i) => {
      dummy.position.set(tw.x, tw.h / 2, tw.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(tw.w, tw.h, tw.d);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    cityGroup.add(im);
  });

  // Distant Namsan Mountain Silhouette + N Seoul Tower (South-Southeast skyline icon!)
  const namsanMat = new THREE.MeshStandardMaterial({
    color: season.id === "autumn" ? 0x3b2f24 : season.id === "winter" ? 0x1e252e : 0x1f3526,
    roughness: 0.96
  });
  const namsanHill = new THREE.Mesh(new THREE.ConeGeometry(145, 76, 14), namsanMat);
  namsanHill.position.set(92, 34, 245);
  namsanHill.scale.set(1.6, 1.0, 0.9);
  cityGroup.add(namsanHill);

  const nTowerX = 96;
  const nTowerZ = 236;
  addBoxMesh(cityGroup, 4.2, 62, 4.2, darkMetalMat, nTowerX, 100, nTowerZ);
  const nPod = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 6.2, 11, 12), darkMetalMat);
  nPod.position.set(nTowerX, 131, nTowerZ);
  cityGroup.add(nPod);
  const nBeaconMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 }); // Seoul fine-dust blue/green/red tower light!
  dyn.namsanBeaconMat = nBeaconMat;
  const nGlowBand = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.5, 3.4, 12), nBeaconMat);
  nGlowBand.position.set(nTowerX, 131.5, nTowerZ);
  cityGroup.add(nGlowBand);
  addBoxMesh(cityGroup, 1.4, 28, 1.4, darkMetalMat, nTowerX, 150, nTowerZ);
  const nRedTip = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex.glowRed, color: 0xff4040, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })
  );
  nRedTip.position.set(nTowerX, 165, nTowerZ);
  nRedTip.scale.set(9, 9, 1);
  cityGroup.add(nRedTip);

  // =========================================================================
  // 10. SEASONAL MICRO-PARTICLES (1 Draw Call: Snow / Cherry Petals / Autumn Leaves)
  // =========================================================================
  let particleData = null;
  if (season.particleRate > 0) {
    const pCount = isMobile ? 110 : 180;
    const positions = new Float32Array(pCount * 3);
    const speeds = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = Math.random() * 24 + 0.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 70 + 8;
      speeds[i * 3] = (Math.random() - 0.5) * 0.9;
      speeds[i * 3 + 1] = -(0.85 + Math.random() * 1.15);
      speeds[i * 3 + 2] = (Math.random() - 0.5) * 0.7;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      color: season.particleColor,
      map: tex.glowWarm,
      size: season.particleMode === "snow" ? 0.24 : 0.32,
      transparent: true,
      opacity: season.particleMode === "snow" ? 0.72 : 0.85,
      depthWrite: false
    });
    const points = new THREE.Points(pGeo, pMat);
    points.frustumCulled = false;
    cityGroup.add(points);
    particleData = { points, positions, speeds, pCount };
    dyn.seasonalParticles = points;
  }

  // Real-time KST lighting & animation updater
  let lastBitMinute = -1;
  function updateCity(dt, elapsedSec, snap, camPos) {
    const { kst, rhythm } = snap;

    // 1) Waterfall animation & hotel revolving doors
    tex.waterfall.offset.y = (elapsedSec * 0.62) % 1;
    dyn.revolvingWings.forEach((w) => {
      w.rotation.y = elapsedSec * 0.48;
    });

    // 2) Smoothly drive all emissive intensities from real KST solar curve
    const hPow = 0.08 + rhythm.hotelFacadePower * 1.05;
    dyn.hotelMats.forEach((m) => { m.emissiveIntensity = hPow; });

    const oPow = 0.04 + rhythm.officeWindowPower * 1.08;
    dyn.officeMats.forEach((m) => { m.emissiveIntensity = oPow; });

    const rPow = 0.12 + rhythm.retailSignPower * (season.isHolidaySeason ? 1.25 : 0.85);
    dyn.retailMats.forEach((m) => { m.emissiveIntensity = rPow; });

    const sPow = 0.22 + rhythm.retailSignPower * 1.05;
    dyn.signMats.forEach((m) => { m.emissiveIntensity = sPow; });

    // 3) Streetlights, light pools & holiday bulbs
    const sl = rhythm.streetLightPower;
    dyn.streetLampHeadMat.color.setHex(sl > 0.15 ? 0xffe4a8 : 0x5c636e);
    dyn.streetGlowMat.opacity = sl * 0.88;
    dyn.streetPoolMat.opacity = sl * 0.52;
    canopyPool.material.opacity = 0.14 + rhythm.hotelFacadePower * 0.56;
    if (dyn.holidayBulbMat) {
      const shimmer = 0.88 + 0.12 * Math.sin(elapsedSec * 3.2);
      dyn.holidayBulbMat.color.setRGB(
        (0.32 + sl * 0.68) * shimmer,
        (0.28 + sl * 0.60) * shimmer,
        (0.18 + sl * 0.36) * shimmer
      );
    }

    // 4) Update live Seoul Bus BIT displays once per real KST minute
    if (kst.minute !== lastBitMinute) {
      lastBitMinute = kst.minute;
      dyn.busBITs.forEach((b) => b.redraw(kst));
    }

    // 5) Seasonal micro-particles orbiting loosely around camera
    if (particleData && dyn.seasonalParticles.visible) {
      const { positions, speeds, pCount, points } = particleData;
      for (let i = 0; i < pCount; i++) {
        const ix = i * 3;
        positions[ix] += (speeds[ix] + Math.sin(elapsedSec + i) * 0.28) * dt;
        positions[ix + 1] += speeds[ix + 1] * dt;
        positions[ix + 2] += speeds[ix + 2] * dt;
        if (positions[ix + 1] < 0.2) {
          positions[ix] = camPos.x + (Math.random() - 0.5) * 62;
          positions[ix + 1] = 18 + Math.random() * 8;
          positions[ix + 2] = camPos.z + (Math.random() - 0.5) * 56;
        }
      }
      points.geometry.attributes.position.needsUpdate = true;
    }
  }

  return {
    cityGroup,
    colliders,
    updateCity,
    setParticlesVisible(vis) {
      if (dyn.seasonalParticles) dyn.seasonalParticles.visible = vis;
    }
  };
}
