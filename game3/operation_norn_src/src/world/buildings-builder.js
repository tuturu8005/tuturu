// OPERATION NORN — Stage 3 / Real-Footprint Extruded Buildings, TextureGrad Atlas Shader,
// Architectural Landmarks (Lotte Hotel, Dept Store, Hwangudan, DOUZONE, Hana HQ), Rooftops & Korean Neon Signs
// Renders all 1,308 real OSM buildings in just 3–4 batched/instanced draw calls!
import * as THREE from "three";
import { FACADE_COLS, FACADE_ROWS, FACADE_ID, FACADE_WORLD_SPAN } from "../textures/facade-atlas.js";
import { SIGN_COLS, SIGN_ROWS, SIGN_CATALOG } from "../textures/sign-atlas.js";

const SPLAT_EXTENT = 512.0;

function hashNum(n) {
  let x = (n | 0) * 1664525 + 1013904223;
  x = Math.imul(x ^ (x >>> 15), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function pickFacadeTile(b) {
  if (b.lm === "lotte_main" || b.lm === "lotte_podium") return FACADE_ID.LOTTE_MAIN;
  if (b.lm === "lotte_exec" || b.lm === "westin") return FACADE_ID.LOTTE_EXEC;
  if (b.lm === "lotte_dept" || b.lm === "lotte_avenuel") return FACADE_ID.DEPT_RETAIL;
  if (b.lm === "hana_hq" || b.lm === "douzone" || b.lm === "ferrum" || b.lm === "sktower" || b.lm === "sfc") {
    return FACADE_ID.OFFICE_GLASS;
  }
  if (b.lm === "president" || b.lm === "plaza" || b.lm === "euljikorea") return FACADE_ID.OFFICE_STONE;
  if (b.lm === "hwangudan" || b.k === "heritage") return FACADE_ID.HERITAGE;
  if (b.k === "hotel") return hashNum(b.id) > 0.45 ? FACADE_ID.LOTTE_EXEC : FACADE_ID.OFFICE_STONE;
  if (b.k === "retail") return FACADE_ID.DEPT_RETAIL;
  if (b.k === "office" || b.k === "civic") {
    const r = hashNum(b.id + 7);
    if (r < 0.48) return FACADE_ID.OFFICE_GLASS;
    if (r < 0.80) return FACADE_ID.OFFICE_STONE;
    return FACADE_ID.MODERN_DARK;
  }
  if (b.k === "parking" || b.k === "construction") return FACADE_ID.MODERN_DARK;
  return hashNum(b.id + 3) < 0.78 ? FACADE_ID.SEOUL_SHOP : FACADE_ID.OFFICE_STONE;
}

function litCategory(b) {
  // 0 = hotel/warm, 1 = office (dims late night), 2 = retail/shop (bright evening)
  if (b.k === "hotel" || b.lm === "lotte_main" || b.lm === "lotte_exec") return 0.0;
  if (b.k === "office" || b.k === "civic") return 1.0;
  return 2.0;
}

function buildingTint(b, tileId) {
  const c = new THREE.Color(0xffffff);
  if (b.bc && /^#[0-9a-f]{6}$/i.test(b.bc)) {
    c.set(b.bc).lerp(new THREE.Color(0xffffff), 0.52);
    return c;
  }
  const h = hashNum(b.id + 19);
  if (tileId === FACADE_ID.LOTTE_MAIN) c.setRGB(1.03, 0.99, 0.93);
  else if (tileId === FACADE_ID.OFFICE_GLASS) {
    if (b.lm === "hana_hq") c.setRGB(0.84, 0.96, 1.08);
    else if (b.lm === "douzone") c.setRGB(0.92, 0.96, 1.04);
    else c.setRGB(0.86 + h * 0.18, 0.92 + h * 0.12, 0.98 + h * 0.08);
  } else if (tileId === FACADE_ID.SEOUL_SHOP) {
    // Subtle real Seoul brick/beige/cool-gray commercial variation
    const palettes = [
      [1.04, 0.98, 0.91],
      [0.94, 0.95, 0.98],
      [1.05, 0.91, 0.85],
      [0.90, 0.90, 0.89],
      [0.98, 0.95, 0.87],
    ];
    const p = palettes[Math.floor(h * palettes.length)];
    c.setRGB(p[0], p[1], p[2]);
  } else {
    const v = 0.90 + h * 0.16;
    c.setRGB(v, v * (0.98 + h * 0.03), v * (0.96 + h * 0.05));
  }
  return c;
}

export function buildCityBuildings(scene, mapRt, texKit, skyAoTex, { isMobile = false, isHoliday = false } = {}) {
  const map = mapRt.raw;

  // Batched geometry buffers for ALL building walls (1 draw call!)
  const wPos = [], wNorm = [], wUv = [], wTile = [], wCol = [], wMeta = [], wIdx = [];
  let wVerts = 0;

  // Batched geometry buffers for ALL roofs + parapet lips (1 draw call!)
  const rPos = [], rNorm = [], rUv = [], rCol = [], rIdx = [];
  let rVerts = 0;

  // Rooftop HVAC / penthouses & red aviation warning beacons
  const penthouses = [];
  const beacons = [];
  // Korean neon shop signs attached to street-facing walls inside the play zone
  const signPlacements = [];

  for (const b of map.buildings) {
    const o = b.o;
    const nPts = o.length >> 1;
    if (nPts < 3) continue;

    // Heritage Hwangudan gets its own authentic octagonal 3-tier Korean roof pavilion!
    if (b.lm === "hwangudan") {
      buildHwangudanPavilion(scene, b, mapRt, texKit);
      continue;
    }

    const tileId = pickFacadeTile(b);
    const tileCol = tileId % FACADE_COLS;
    const tileRow = Math.floor(tileId / FACADE_COLS);
    const [spanW, spanH] = FACADE_WORLD_SPAN[tileId];
    const tint = buildingTint(b, tileId);
    const cat = litCategory(b);
    const seed = hashNum(b.id + 53);

    // Seat building 1.6m below minimum footprint elevation so zero gaps ever appear on slopes
    const yBot = b.y + (b.mh || 0) - (b.mh ? 0 : 1.6);
    const yTop = b.y + b.h;
    const wallH = yTop - yBot;
    if (wallH < 0.8) continue;

    const distCenter = Math.hypot(b.c[0], b.c[1]);
    const allowSigns =
      distCenter < 235 &&
      !b.part &&
      b.h >= 7 &&
      b.k !== "heritage" &&
      b.k !== "canopy" &&
      b.k !== "parking" &&
      b.lm !== "lotte_main" &&
      b.lm !== "lotte_exec" &&
      b.lm !== "lotte_dept" &&
      b.lm !== "lotte_avenuel" &&
      b.lm !== "westin";

    // Build vertical walls around outer ring (and inner courtyard holes if present)
    const rings = [o];
    if (b.hl) for (const h of b.hl) rings.push(h);

    for (let ri = 0; ri < rings.length; ri++) {
      const ring = rings[ri];
      const rc = ring.length >> 1;
      for (let i = 0; i < rc; i++) {
        const j = (i + 1) % rc;
        const ax = ring[i * 2], az = ring[i * 2 + 1];
        const bx = ring[j * 2], bz = ring[j * 2 + 1];
        const dx = bx - ax, dz = bz - az;
        const segLen = Math.hypot(dx, dz);
        if (segLen < 0.2) continue;

        // Outer ring is CCW in (x,z) with +z south (signedArea > 0):
        // outward normal for edge (dx,dz) is (dz, -dx) normalized? Let's verify:
        // Square: (0,0)->(1,0)->(1,1)->(0,1). signedArea = +1.
        // Edge (0,0)->(1,0): dx=1, dz=0. Interior is z>0, exterior is z<0 => outward normal = (0, -1) = (dz, -dx)!
        // Wait: Three.js right-handed +Y up: cross((bx-ax,0,bz-az), (0,1,0)) = (-dz, 0, dx) -> points inward!
        // So outward normal = (dz/L, 0, -dx/L), and front-face CCW winding looking from outside is (aBot, aTop, bTop, bBot).
        const nx = dz / segLen;
        const nz = -dx / segLen;
        const uSpan = segLen / spanW;
        const vSpan = wallH / spanH;

        // 4 vertices per wall quad (sharp architectural corners)
        wPos.push(
          ax, yBot, az,
          ax, yTop, az,
          bx, yTop, bz,
          bx, yBot, bz
        );
        for (let k = 0; k < 4; k++) {
          wNorm.push(nx, 0, nz);
          wTile.push(tileCol, tileRow);
          wCol.push(tint.r, tint.g, tint.b);
          wMeta.push(cat, seed, b.h);
        }
        // Notice: Canvas y=0 is top of tile, WebGL flipY=true means v=1 is top of image.
        // In our fragment shader we map tileRow 0 = top row of canvas, localUv.y=0 at bottom, 1 at top.
        wUv.push(
          0, 0,
          0, vSpan,
          uSpan, vSpan,
          uSpan, 0
        );
        // Front face CCW looking against outward normal (nx, 0, nz):
        // Check edge (0,0)->(1,0), outward normal (0,0,-1): looking from -Z toward +Z,
        // ax=0 is to the RIGHT, bx=1 is to the LEFT. So CCW from -Z is: aBot -> aTop -> bTop, aBot -> bTop -> bBot!
        // Verify cross(aTop-aBot, bTop-aBot) = cross((0,H,0), (1,H,0)) = (0,0,-H) -> matches outward normal (0,0,-1)!
        wIdx.push(wVerts, wVerts + 1, wVerts + 2, wVerts, wVerts + 2, wVerts + 3);
        wVerts += 4;

        // Place fictional Korean shop signs on long street-facing walls in play zone
        if (allowSigns && ri === 0 && segLen >= 6.0 && signPlacements.length < (isMobile ? 130 : 260)) {
          const wallMidX = (ax + bx) * 0.5;
          const wallMidZ = (az + bz) * 0.5;
          const groundHere = mapRt.groundY(wallMidX, wallMidZ);
          const yaw = Math.atan2(nx, nz);
          const count = Math.min(3, Math.floor(segLen / 7.5));
          for (let s = 0; s < count; s++) {
            const f = (s + 0.5) / count;
            const sx = ax + dx * f + nx * 0.16;
            const sz = az + dz * f + nz * 0.16;
            const sh = hashNum(b.id * 31 + i * 17 + s * 7);
            const signIdx = Math.floor(sh * SIGN_CATALOG.length);
            const signW = Math.min(5.2, Math.max(2.8, segLen / count - 1.4));
            const signH = 1.15 + (sh * 0.35);
            const floorY = groundHere + 3.6 + (sh > 0.6 && b.h > 12 ? 3.4 : 0);
            if (floorY + signH < yTop - 0.6) {
              signPlacements.push({ x: sx, y: floorY, z: sz, yaw, w: signW, h: signH, idx: signIdx, vertical: false });
            }
            // Occasional Korean vertical protruding neon sign (돌출간판) on commercial Euljiro corners!
            if (s === 0 && b.k === "shop" && b.h > 11 && sh > 0.42) {
              const vx = ax + dx * 0.12 + nx * 0.68;
              const vz = az + dz * 0.12 + nz * 0.68;
              signPlacements.push({
                x: vx,
                y: groundHere + 6.2 + (sh * 2.4),
                z: vz,
                yaw: yaw + Math.PI * 0.5,
                w: 0.95,
                h: 3.1,
                idx: (signIdx + 5) % SIGN_CATALOG.length,
                vertical: true,
              });
            }
          }
        }
      }
    }

    // Triangulate roof polygon using THREE.ShapeUtils (handles concave footprints & courtyard holes!)
    const contour = [];
    for (let i = 0; i < nPts; i++) contour.push(new THREE.Vector2(o[i * 2], o[i * 2 + 1]));
    const holeVecs = (b.hl || []).map((h) => {
      const hv = [];
      for (let i = 0; i < h.length; i += 2) hv.push(new THREE.Vector2(h[i], h[i + 1]));
      return hv;
    });
    const tris = THREE.ShapeUtils.triangulateShape(contour, holeVecs);
    const allPts = contour.concat(...holeVecs);
    const rShade = 0.72 + seed * 0.25;
    const baseRoofIdx = rVerts;
    for (let i = 0; i < allPts.length; i++) {
      const p = allPts[i];
      rPos.push(p.x, yTop, p.y);
      rNorm.push(0, 1, 0);
      rUv.push(p.x * 0.08, p.y * 0.08);
      rCol.push(rShade, rShade, rShade);
      rVerts++;
    }
    for (let i = 0; i < tris.length; i++) {
      // contour is CCW in (x,z), which is CW when viewed from +Y, so reverse winding for +Y normal!
      const [a, c2, c3] = tris[i];
      rIdx.push(baseRoofIdx + a, baseRoofIdx + c3, baseRoofIdx + c2);
    }

    // Add mechanical penthouse + aviation warning beacon on taller towers
    if (b.h >= 24 && b.a >= 240 && !b.part) {
      const pw = Math.min(18, Math.sqrt(b.a) * 0.36);
      const pd = Math.min(16, Math.sqrt(b.a) * 0.32);
      const ph = Math.min(6.5, 2.6 + b.h * 0.032);
      penthouses.push({ x: b.c[0], y: yTop + ph * 0.5, z: b.c[1], w: pw, h: ph, d: pd, yaw: seed * Math.PI });
      if (b.h >= 75) {
        beacons.push({ x: b.c[0], y: yTop + ph + 1.2, z: b.c[1] });
      }
    }
  }

  // ---- Build Single Merged Wall Mesh with textureGrad Facade Atlas Shader ----
  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute("position", new THREE.Float32BufferAttribute(wPos, 3));
  wallGeo.setAttribute("normal", new THREE.Float32BufferAttribute(wNorm, 3));
  wallGeo.setAttribute("uv", new THREE.Float32BufferAttribute(wUv, 2));
  wallGeo.setAttribute("aTile", new THREE.Float32BufferAttribute(wTile, 2));
  wallGeo.setAttribute("color", new THREE.Float32BufferAttribute(wCol, 3));
  wallGeo.setAttribute("aMeta", new THREE.Float32BufferAttribute(wMeta, 3));
  wallGeo.setIndex(wIdx);

  const wallUniforms = {
    uFacadeDiff: { value: texKit.facade.map },
    uFacadeRough: { value: texKit.facade.roughnessMap },
    uFacadeEmis: { value: texKit.facade.emissiveMap },
    uSkyAO: { value: skyAoTex },
    uHotelGlow: { value: 0.0 },
    uOfficeGlow: { value: 0.0 },
    uRetailGlow: { value: 0.0 },
    uWet: { value: 0.2 },
    uNight: { value: 0.0 },
  };

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.14,
  });

  wallMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wallUniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec2 aTile;
        attribute vec3 aMeta;
        varying vec2 vTileUv;
        varying vec2 vTileCell;
        varying vec3 vMeta;
        varying vec3 vWPos;`
      )
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
        vTileUv = uv;
        vTileCell = aTile;
        vMeta = aMeta;
        vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec2 vTileUv;
        varying vec2 vTileCell;
        varying vec3 vMeta;
        varying vec3 vWPos;
        uniform sampler2D uFacadeDiff;
        uniform sampler2D uFacadeRough;
        uniform sampler2D uFacadeEmis;
        uniform sampler2D uSkyAO;
        uniform float uHotelGlow;
        uniform float uOfficeGlow;
        uniform float uRetailGlow;
        uniform float uWet;
        uniform float uNight;

        vec2 nornAtlasUv(vec2 local, vec2 cell) {
          // Canvas row 0 is top of texture; Three.js CanvasTexture flipY=true puts top at v=1.
          vec2 pad = mix(vec2(0.005), vec2(0.995), local);
          float u = (cell.x + pad.x) / ${FACADE_COLS.toFixed(1)};
          float v = 1.0 - (cell.y + (1.0 - pad.y)) / ${FACADE_ROWS.toFixed(1)};
          return vec2(u, v);
        }
        vec4 sampleFacade(sampler2D tex, vec2 tiledUv, vec2 cell) {
          vec2 local = fract(tiledUv);
          vec2 uvA = nornAtlasUv(local, cell);
          // Analytic screen-space derivatives across atlas scale (prevents mipmap seams on fract!)
          vec2 scale = vec2(1.0 / ${FACADE_COLS.toFixed(1)}, 1.0 / ${FACADE_ROWS.toFixed(1)});
          vec2 dx = dFdx(tiledUv) * scale;
          vec2 dy = dFdy(tiledUv) * scale;
          return textureGrad(tex, uvA, dx, dy);
        }`
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        // Per-building horizontal phase shift so adjacent towers never have identical window grids
        vec2 shiftedUv = vTileUv + vec2(vMeta.y * 3.7, 0.0);
        vec3 fDiff = sampleFacade(uFacadeDiff, shiftedUv, vTileCell).rgb;

        // Ground-floor architectural stone plinth / ambient contact darkening
        float hFrac = clamp(vTileUv.y * 15.0 / max(8.0, vMeta.z), 0.0, 1.0);
        float groundShade = mix(0.82, 1.0, smoothstep(0.0, 0.14, hFrac));
        vec2 aoUvB = clamp((vWPos.xz + ${SPLAT_EXTENT.toFixed(1)}) / ${(SPLAT_EXTENT * 2).toFixed(1)}, 0.001, 0.999);
        float sAO = mix(texture2D(uSkyAO, aoUvB).r, 1.0, smoothstep(0.0, 0.40, hFrac));
        diffuseColor.rgb *= fDiff * groundShade * mix(0.74, 1.06, sAO);`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        vec2 shiftedUvR = vTileUv + vec2(vMeta.y * 3.7, 0.0);
        float fRough = sampleFacade(uFacadeRough, shiftedUvR, vTileCell).r;
        roughnessFactor = clamp(mix(fRough, fRough * 0.62, uWet * 0.6), 0.08, 0.96);`
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        vec2 shiftedUvE = vTileUv + vec2(vMeta.y * 3.7, 0.0);
        vec3 fEmis = sampleFacade(uFacadeEmis, shiftedUvE, vTileCell).rgb;
        float power = vMeta.x < 0.5 ? uHotelGlow : (vMeta.x < 1.5 ? uOfficeGlow : uRetailGlow);
        // Per-window world-space hash using quantized integer seed (zero varying interpolation jitter!)
        float bSeedInt = floor(vMeta.y * 255.0 + 0.5);
        vec2 winCell = floor(shiftedUvE * vec2(4.0, 4.0));
        float winHash = fract(sin(dot(winCell + vec2(bSeedInt * 0.13, bSeedInt * 0.37), vec2(12.9898, 78.233))) * 43758.5453);
        float winMask = smoothstep(0.22, 0.30, winHash) * (0.58 + 0.72 * fract(winHash * 7.13));
        vec3 tempShift = mix(vec3(1.10, 0.92, 0.76), vec3(0.86, 0.96, 1.12), fract(winHash * 17.3));
        // Architectural crown LED glow on tall Seoul towers (>= 55m) at night
        float hFracE = clamp(vTileUv.y * 15.5 / max(8.0, vMeta.z), 0.0, 1.0);
        float crownBand = smoothstep(0.955, 0.992, hFracE) * step(55.0, vMeta.z);
        vec3 crownCol = vMeta.x < 0.5 ? vec3(0.95, 0.72, 0.36) : vec3(0.38, 0.65, 1.0);
        totalEmissiveRadiance += fEmis * tempShift * power * winMask * 1.45 + crownCol * crownBand * uNight * 0.65;`
      );
  };

  const wallMesh = new THREE.Mesh(wallGeo, wallMat);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  wallMesh.name = "CityBuildingWalls";
  scene.add(wallMesh);

  // ---- Single Merged Roof Mesh (1 draw call!) ----
  const roofGeo = new THREE.BufferGeometry();
  roofGeo.setAttribute("position", new THREE.Float32BufferAttribute(rPos, 3));
  roofGeo.setAttribute("normal", new THREE.Float32BufferAttribute(rNorm, 3));
  roofGeo.setAttribute("uv", new THREE.Float32BufferAttribute(rUv, 2));
  roofGeo.setAttribute("color", new THREE.Float32BufferAttribute(rCol, 3));
  roofGeo.setIndex(rIdx);
  const roofMat = new THREE.MeshStandardMaterial({
    map: texKit.roof.map,
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.05,
  });
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.receiveShadow = true;
  roofMesh.name = "CityBuildingRoofs";
  scene.add(roofMesh);

  // ---- Instanced Rooftop Mechanical Penthouses (1 draw call!) ----
  if (penthouses.length > 0) {
    const pMat = new THREE.MeshStandardMaterial({ color: 0x626770, roughness: 0.85, metalness: 0.15 });
    const pMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), pMat, penthouses.length);
    const dummy = new THREE.Object3D();
    penthouses.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.set(p.w, p.h, p.d);
      dummy.updateMatrix();
      pMesh.setMatrixAt(i, dummy.matrix);
    });
    pMesh.instanceMatrix.needsUpdate = true;
    pMesh.name = "RooftopPenthouses";
    scene.add(pMesh);
  }

  // ---- Instanced Red Aviation Warning Beacons on Skyscrapers >= 75m (1 draw call!) ----
  let beaconMat = null;
  if (beacons.length > 0) {
    beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2820 });
    const bMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.45, 6, 6), beaconMat, beacons.length);
    const dummy = new THREE.Object3D();
    beacons.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bMesh.setMatrixAt(i, dummy.matrix);
    });
    bMesh.instanceMatrix.needsUpdate = true;
    bMesh.name = "AviationBeacons";
    scene.add(bMesh);
  }

  // ---- Instanced Fictional Korean Neon Signboards (1 draw call for all ~260 signs!) ----
  const signUniforms = { uSignGlow: { value: 0.4 } };
  if (signPlacements.length > 0) {
    const signGeo = new THREE.BoxGeometry(1, 1, 0.22);
    const tileAttr = new Float32Array(signPlacements.length * 2);
    signPlacements.forEach((s, i) => {
      tileAttr[i * 2] = s.idx % SIGN_COLS;
      tileAttr[i * 2 + 1] = Math.floor(s.idx / SIGN_COLS);
    });
    signGeo.setAttribute("aSignCell", new THREE.InstancedBufferAttribute(tileAttr, 2));

    const signMat = new THREE.MeshStandardMaterial({
      map: texKit.signs.map,
      emissive: 0xffffff,
      emissiveMap: texKit.signs.emissiveMap,
      emissiveIntensity: 1.0,
      roughness: 0.35,
      metalness: 0.2,
    });
    signMat.onBeforeCompile = (shader) => {
      shader.uniforms.uSignGlow = signUniforms.uSignGlow;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          attribute vec2 aSignCell;
          varying vec2 vSignUv;`
        )
        .replace(
          "#include <uv_vertex>",
          `#include <uv_vertex>
          float su = (aSignCell.x + mix(0.015, 0.985, uv.x)) / ${SIGN_COLS.toFixed(1)};
          float sv = 1.0 - (aSignCell.y + mix(0.015, 0.985, 1.0 - uv.y)) / ${SIGN_ROWS.toFixed(1)};
          vSignUv = vec2(su, sv);`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vSignUv;\nuniform float uSignGlow;")
        .replace("#include <map_fragment>", "diffuseColor *= texture2D(map, vSignUv);")
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance *= texture2D(emissiveMap, vSignUv).rgb * uSignGlow;");
    };

    const signMesh = new THREE.InstancedMesh(signGeo, signMat, signPlacements.length);
    const dummy = new THREE.Object3D();
    signPlacements.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.yaw, 0);
      dummy.scale.set(s.w, s.h, 1);
      dummy.updateMatrix();
      signMesh.setMatrixAt(i, dummy.matrix);
    });
    signMesh.instanceMatrix.needsUpdate = true;
    signMesh.name = "KoreanNeonSigns";
    scene.add(signMesh);
  }

  // ---- Hero Architectural Accents (Lotte Porte-Cochère Canopy + Lotte Dept Media Facade) ----
  const heroLights = buildHeroLandmarks(scene, mapRt, texKit, isHoliday);

  return {
    wallUniforms,
    signCount: signPlacements.length,
    buildingCount: map.buildings.length,
    update(nowSec, snap, wetOverride) {
      wallUniforms.uHotelGlow.value = 0.08 + snap.rhythm.hotelFacadePower * 1.15;
      wallUniforms.uOfficeGlow.value = 0.05 + snap.rhythm.officeWindowPower * 1.15;
      wallUniforms.uRetailGlow.value = 0.12 + snap.rhythm.retailSignPower * 1.25;
      wallUniforms.uNight.value = snap.rhythm.darkness;
      wallUniforms.uWet.value = wetOverride != null ? wetOverride : snap.season.roadWetBase;
      signUniforms.uSignGlow.value = 0.22 + snap.rhythm.retailSignPower * 2.25;
      if (beaconMat) {
        const pulse = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(nowSec * 3.1), 3);
        const vis = 0.15 + snap.rhythm.darkness * 0.85;
        beaconMat.color.setRGB(1.8 * pulse * vis, 0.16 * pulse * vis, 0.12 * pulse * vis);
      }
      heroLights.update(snap);
    },
  };
}

// Authentic 3-tier octagonal Korean heritage pavilion for Hwangudan (환구단 황궁우)
function buildHwangudanPavilion(scene, b, mapRt, texKit) {
  const cx = b.c[0], cz = b.c[1];
  const baseY = mapRt.groundY(cx, cz);
  const g = new THREE.Group();
  g.position.set(cx, baseY, cz);
  g.name = "HwangudanAltar";

  // Dedicated high-detail Korean Hanji lattice + crimson pillar + dancheong texture
  const c = document.createElement("canvas");
  c.width = 512; c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#dfd5c3"; ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = "#2b6250"; ctx.fillRect(0, 0, 512, 34); // dancheong green
  ctx.fillStyle = "#9c2822"; ctx.fillRect(0, 34, 512, 16); // crimson beam
  ctx.fillStyle = "#d9a94e"; ctx.fillRect(0, 48, 512, 6);  // gold trim
  ctx.fillStyle = "#7a746c"; ctx.fillRect(0, 224, 512, 32); // lower stone kickplate
  for (let i = 0; i < 8; i++) {
    const x = i * 64;
    ctx.fillStyle = "#8a221e"; ctx.fillRect(x, 48, 12, 178); // timber column
    ctx.fillStyle = "#efe6d2"; ctx.fillRect(x + 16, 68, 42, 134); // hanji lattice door
    ctx.strokeStyle = "#683320"; ctx.lineWidth = 2; ctx.strokeRect(x + 16, 68, 42, 134);
    for (let gx = 1; gx < 3; gx++) { ctx.beginPath(); ctx.moveTo(x + 16 + gx * 14, 68); ctx.lineTo(x + 16 + gx * 14, 202); ctx.stroke(); }
    for (let gy = 1; gy < 6; gy++) { ctx.beginPath(); ctx.moveTo(x + 16, 68 + gy * 22); ctx.lineTo(x + 58, 68 + gy * 22); ctx.stroke(); }
  }
  const hTex = new THREE.CanvasTexture(c);
  hTex.wrapS = THREE.RepeatWrapping;
  hTex.repeat.set(2, 1);
  hTex.colorSpace = THREE.SRGBColorSpace;

  // Textured granite podium (기단)
  const stoneMat = new THREE.MeshStandardMaterial({ map: texKit.plaza.map, color: 0xd0cac0, roughness: 0.82 });
  const podium = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.8, 1.8, 8), stoneMat);
  podium.position.y = 0.9;
  podium.receiveShadow = true;
  podium.castShadow = true;
  g.add(podium);

  // 3 octagonal tiers with hanji lattice walls + dancheong + dark ribbed giwa roofs
  const wallMat = new THREE.MeshStandardMaterial({ map: hTex, roughness: 0.72 });
  const eaveMat = new THREE.MeshStandardMaterial({ color: 0x2a5f4e, roughness: 0.76 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x343942, roughness: 0.62, metalness: 0.16 });
  const tiers = [
    { r: 6.4, h: 3.4, y: 1.8, rr: 8.5, rh: 2.1 },
    { r: 5.0, h: 2.8, y: 5.5, rr: 7.0, rh: 1.9 },
    { r: 3.7, h: 2.4, y: 8.6, rr: 5.6, rh: 2.8 },
  ];
  for (const t of tiers) {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(t.r, t.r, t.h, 8), wallMat);
    body.position.y = t.y + t.h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const eave = new THREE.Mesh(new THREE.CylinderGeometry(t.r * 1.09, t.r * 1.05, 0.52, 8), eaveMat);
    eave.position.y = t.y + t.h - 0.15;
    g.add(eave);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(t.rr, t.rh, 8), roofMat);
    roof.position.y = t.y + t.h + t.rh * 0.45;
    roof.castShadow = true;
    g.add(roof);
  }
  const finial = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 1.35, 8),
    new THREE.MeshStandardMaterial({ color: 0xe3b352, roughness: 0.28, metalness: 0.75 })
  );
  finial.position.y = 14.35;
  g.add(finial);

  scene.add(g);
}

// Lotte Hotel Porte-Cochère Grand Entrance Canopy + Lotte Department Store Illuminated Media Facade
function buildHeroLandmarks(scene, mapRt, texKit, isHoliday) {
  const g = new THREE.Group();
  g.name = "HeroLandmarkAccents";

  // 1. Lotte Hotel Main Entrance Porte-Cochère Canopy (flush on real OSM north wall z=-8.4)
  const px = -12.0, pz = -12.1;
  const py = mapRt.groundY(px, pz);
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x3b3126, roughness: 0.32, metalness: 0.72 });
  const warmLedMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d4,
    emissive: 0xffc670,
    emissiveIntensity: 0.8,
    roughness: 0.25,
  });

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(22, 0.78, 7.6), bronzeMat);
  canopy.position.set(px, py + 5.3, pz);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  g.add(canopy);

  const canopyStrip = new THREE.Mesh(new THREE.BoxGeometry(21.4, 0.14, 7.2), warmLedMat);
  canopyStrip.position.set(px, py + 4.86, pz);
  g.add(canopyStrip);

  for (const cx of [-9.0, 9.0]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 5.3, 12), bronzeMat);
    col.position.set(px + cx, py + 2.65, pz - 3.1);
    col.castShadow = true;
    g.add(col);
  }

  // 2. Lotte Department Store Grand Illuminated Media Facade (flush on real OSM north wall x=31..81.7, z=-16.2)
  const dept = mapRt.findLandmark("lotte_dept");
  const mediaMat = new THREE.MeshStandardMaterial({
    map: texKit.mediaFacade,
    emissive: 0xffffff,
    emissiveMap: texKit.mediaFacade,
    emissiveIntensity: 0.4,
    roughness: 0.25,
  });
  if (dept) {
    const mx = 58.0, mz = -16.65;
    const my = mapRt.groundY(mx, mz);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(36, 16), mediaMat);
    panel.position.set(mx, my + 24, mz);
    panel.rotation.y = Math.PI; // facing north (-Z) toward Euljiro 1-ga!
    g.add(panel);
  }

  scene.add(g);

  return {
    update(snap) {
      warmLedMat.emissiveIntensity = 0.25 + snap.rhythm.hotelFacadePower * 2.2;
      const holidayMul = isHoliday ? 1.55 : 0.95;
      mediaMat.emissiveIntensity = (0.18 + snap.rhythm.retailSignPower * 1.45) * holidayMul;
    },
  };
}
