// OPERATION NORN — Stage 3 / Real-Elevation Terrain, Multi-Material Ground Shader, Road Markings & Water
// Uses onBeforeCompile to blend 5 physical surfaces (asphalt, 20x10cm paving blocks, Lotte granite plaza,
// alley paving, park turf) from our baked splat map + baked 32-dir Sky-Visibility AO + dynamic uWet & uNight.
import * as THREE from "three";

const SPLAT_EXTENT = 512.0; // matches bake_ground.py EXTENT

export async function buildTerrainAndRoads(scene, mapRt, texKit, { isMobile = false } = {}) {
  const map = mapRt.raw;
  const loader = new THREE.TextureLoader();

  const loadTex = (path, { srgb = false, linear = true } = {}) =>
    new Promise((resolve, reject) => {
      loader.load(
        path,
        (tex) => {
          tex.wrapS = THREE.ClampToEdgeWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.flipY = false; // PNG y=0 is -EXTENT (north, -z), matches (z + EXTENT)/(2*EXTENT) directly!
          tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          tex.minFilter = linear ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.needsUpdate = true;
          resolve(tex);
        },
        undefined,
        reject
      );
    });

  const [splatTex, skyAoTex] = await Promise.all([
    loadTex(isMobile ? "./ground/splat_lo.png" : "./ground/splat_hi.png"),
    loadTex("./ground/sky_ao.png"),
  ]);

  // 1. Contoured Terrain Mesh (real Mapzen DTM elevation, 1 draw call)
  const segs = isMobile ? 160 : 256;
  const size = SPLAT_EXTENT * 2;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, mapRt.groundY(x, z));
  }
  geo.computeVertexNormals();

  // Shared shader uniforms updated every frame from real KST time/season
  const uniforms = {
    uSplat: { value: splatTex },
    uSkyAO: { value: skyAoTex },
    uAsphaltDiff: { value: texKit.asphalt.map },
    uAsphaltRough: { value: texKit.asphalt.roughnessMap },
    uPavingDiff: { value: texKit.paving.map },
    uPavingRough: { value: texKit.paving.roughnessMap },
    uPlazaDiff: { value: texKit.plaza.map },
    uPlazaRough: { value: texKit.plaza.roughnessMap },
    uGrassDiff: { value: texKit.grass.map },
    uWet: { value: 0.25 },
    uNight: { value: 0.0 },
    uTime: { value: 0.0 },
    uGrassTint: { value: new THREE.Color(0x7ca665) },
  };

  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1.0,
    metalness: 0.04,
  });

  groundMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWorldPos;`
      )
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWorldPos;
        uniform sampler2D uSplat;
        uniform sampler2D uSkyAO;
        uniform sampler2D uAsphaltDiff;
        uniform sampler2D uAsphaltRough;
        uniform sampler2D uPavingDiff;
        uniform sampler2D uPavingRough;
        uniform sampler2D uPlazaDiff;
        uniform sampler2D uPlazaRough;
        uniform sampler2D uGrassDiff;
        uniform float uWet;
        uniform float uNight;
        uniform float uTime;
        uniform vec3 uGrassTint;

        float nornHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float nornNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(nornHash(i), nornHash(i + vec2(1.0, 0.0)), f.x),
            mix(nornHash(i + vec2(0.0, 1.0)), nornHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }`
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        vec2 splatUv = clamp((vWorldPos.xz + ${SPLAT_EXTENT.toFixed(1)}) / ${(SPLAT_EXTENT * 2).toFixed(1)}, 0.001, 0.999);
        vec4 sp = texture2D(uSplat, splatUv);
        float wAsph = sp.r;
        float wGrass = sp.g;
        float wPlaza = sp.b;
        float wAlley = sp.a;
        float wPave = max(0.0, 1.0 - (wAsph + wGrass + wPlaza + wAlley));

        vec2 uvAsph = vWorldPos.xz * 0.19;
        vec2 uvPave = vWorldPos.xz * 0.50; // exact 20x10cm Korean paving block scale!
        vec2 uvPlaza = vWorldPos.xz * 0.25; // 4m x 4m granite slabs
        vec2 uvGrass = vWorldPos.xz * 0.16;

        vec3 cAsph = texture2D(uAsphaltDiff, uvAsph).rgb;
        vec3 cPave = texture2D(uPavingDiff, uvPave).rgb;
        vec3 cPlaza = texture2D(uPlazaDiff, uvPlaza).rgb;
        vec3 cGrass = texture2D(uGrassDiff, uvGrass).rgb * uGrassTint;
        vec3 cAlley = mix(cAsph * 1.48, cPave * 0.84, 0.45);

        // Subtle large-scale urban weathering variation so large roads never look tiled
        float macroWear = 0.88 + 0.24 * nornNoise(vWorldPos.xz * 0.045);
        cAsph *= macroWear;

        vec3 groundCol = cAsph * wAsph + cPave * wPave + cPlaza * wPlaza + cGrass * wGrass + cAlley * wAlley;

        // Subtle curb/gutter shadow transition right where road meets sidewalk
        float curbEdge = 4.0 * wAsph * (1.0 - wAsph);
        groundCol *= (1.0 - 0.20 * curbEdge);

        // Crisp world-space micro-grid overlay for grazing angles (keeps 20x10cm blocks & granite joints sharp on mobile!)
        vec2 pCell = fract(vWorldPos.xz * vec2(5.0, 10.0));
        float pMortar = (1.0 - smoothstep(0.0, 0.09, min(pCell.x, 1.0 - pCell.x)) * smoothstep(0.0, 0.14, min(pCell.y, 1.0 - pCell.y)));
        vec2 gCell = fract(vWorldPos.xz * 1.0);
        float gMortar = (1.0 - smoothstep(0.0, 0.035, min(gCell.x, 1.0 - gCell.x)) * smoothstep(0.0, 0.035, min(gCell.y, 1.0 - gCell.y)));
        float detailFade = 1.0 - smoothstep(14.0, 55.0, length(vWorldPos.xz - cameraPosition.xz));
        groundCol *= (1.0 - (pMortar * 0.16 * wPave + gMortar * 0.14 * (wPlaza + wAlley * 0.7)) * detailFade);

        // Wet darkening (porous asphalt & granite darken noticeably when damp/rainy)
        float puddleNoise = nornNoise(vWorldPos.xz * 0.14) * 0.65 + nornNoise(vWorldPos.xz * 0.42) * 0.35;
        float puddle = smoothstep(0.62 - uWet * 0.42, 0.84 - uWet * 0.36, puddleNoise) * uWet * (1.0 - wGrass);
        float wetDark = mix(1.0, 0.62, clamp(uWet * 0.60 + puddle * 0.42, 0.0, 0.88) * (1.0 - wGrass * 0.7));
        groundCol *= wetDark;

        // Baked 32-direction Sky-Visibility AO from real 1,308 Seoul building heights (balanced for bright daylight!)
        float skyAO = texture2D(uSkyAO, splatUv).r;
        diffuseColor.rgb *= groundCol * mix(0.62, 1.04, skyAO);`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        float rAsph = texture2D(uAsphaltRough, vWorldPos.xz * 0.19).r;
        float rPave = texture2D(uPavingRough, vWorldPos.xz * 0.50).r;
        float rPlaza = texture2D(uPlazaRough, vWorldPos.xz * 0.25).r;
        vec2 spUvR = clamp((vWorldPos.xz + ${SPLAT_EXTENT.toFixed(1)}) / ${(SPLAT_EXTENT * 2).toFixed(1)}, 0.001, 0.999);
        vec4 spR = texture2D(uSplat, spUvR);
        float wPaveR = max(0.0, 1.0 - (spR.r + spR.g + spR.b + spR.a));
        float baseRough = rAsph * spR.r + rPave * wPaveR + rPlaza * spR.b + 0.95 * spR.g + 0.72 * spR.a;
        float pN = nornNoise(vWorldPos.xz * 0.14) * 0.65 + nornNoise(vWorldPos.xz * 0.42) * 0.35;
        float wetPuddle = smoothstep(0.62 - uWet * 0.42, 0.84 - uWet * 0.36, pN) * uWet * (1.0 - spR.g);
        roughnessFactor = clamp(mix(baseRough, 0.09, clamp(uWet * 0.52 + wetPuddle * 0.78, 0.0, 0.94) * (1.0 - spR.g)), 0.07, 0.98);`
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        // Warm Seoul streetlamp & neon wet-pavement bounce glow at night (zero extra lights!)
        vec2 spUvE = clamp((vWorldPos.xz + ${SPLAT_EXTENT.toFixed(1)}) / ${(SPLAT_EXTENT * 2).toFixed(1)}, 0.001, 0.999);
        vec4 spE = texture2D(uSplat, spUvE);
        float aoE = texture2D(uSkyAO, spUvE).r;
        float pNE = nornNoise(vWorldPos.xz * 0.14) * 0.65 + nornNoise(vWorldPos.xz * 0.42) * 0.35;
        float wetShimmer = clamp(uWet * 0.55 + smoothstep(0.55 - uWet * 0.35, 0.80, pNE) * uWet, 0.0, 1.0);
        float canyonFactor = 1.0 - aoE;
        // Linear HDR values (0.01-0.03 linear = rich dark wet asphalt with subtle amber/neon reflections, never washed out!)
        vec3 warmLampBounce = vec3(0.016, 0.010, 0.004) * (spE.r + spE.b * 0.9 + spE.a * 0.75);
        vec3 neonBounce = mix(vec3(0.006, 0.013, 0.024), vec3(0.022, 0.008, 0.015), nornNoise(vWorldPos.xz * 0.08)) * canyonFactor;
        totalEmissiveRadiance += (warmLampBounce + neonBounce * (0.45 + 0.85 * wetShimmer)) * uNight * (1.0 - spE.g) * (0.45 + 0.75 * wetShimmer);`
      );
  };

  const terrainMesh = new THREE.Mesh(geo, groundMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.name = "TerrainSurface";
  scene.add(terrainMesh);

  // 2. Merged Road Markings & Zebra Crosswalks (ALL 1,999 lines + 118 crosswalks in 1 draw call!)
  const markingsMesh = buildRoadMarkingsMesh(map, mapRt);
  scene.add(markingsMesh);

  // 3. Waterways (Cheonggyecheon stream + Hwangudan / water polygons)
  const waterMesh = buildWaterMesh(map, mapRt, uniforms);
  if (waterMesh) scene.add(waterMesh);

  // 4. Lotte Hotel Iconic Waterfall Plaza feature (positioned cleanly in the real Lotte forecourt)
  const waterfall = buildLotteWaterfall(scene, mapRt);

  return {
    terrainMesh,
    splatTex,
    skyAoTex,
    uniforms,
    waterfall,
    update(dt, snap, wetOverride) {
      uniforms.uTime.value += dt;
      const wet = wetOverride != null ? wetOverride : snap.season.roadWetBase + (snap.rhythm.darkness * 0.14);
      uniforms.uWet.value = Math.max(0, Math.min(1, wet));
      uniforms.uNight.value = snap.rhythm.darkness;

      const sid = snap.season.id;
      if (sid === "winter") uniforms.uGrassTint.value.setHex(0x6d6a58);
      else if (sid === "autumn") uniforms.uGrassTint.value.setHex(0x8c8754);
      else if (sid === "spring") uniforms.uGrassTint.value.setHex(0x88b468);
      else uniforms.uGrassTint.value.setHex(0x6ea05a);

      if (waterfall) waterfall.update(dt, snap);
    },
  };
}

function buildRoadMarkingsMesh(map, mapRt) {
  const pos = [];
  const col = [];
  const idx = [];
  let vc = 0;

  const pushQuad = (ax, az, bx, bz, halfW, r, g, b, lift = 0.045) => {
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) return;
    const nx = (-dz / len) * halfW;
    const nz = (dx / len) * halfW;
    const x0 = ax + nx, z0 = az + nz, x1 = ax - nx, z1 = az - nz;
    const x2 = bx - nx, z2 = bz - nz, x3 = bx + nx, z3 = bz + nz;
    pos.push(
      x0, mapRt.groundY(x0, z0) + lift, z0,
      x1, mapRt.groundY(x1, z1) + lift, z1,
      x2, mapRt.groundY(x2, z2) + lift, z2,
      x3, mapRt.groundY(x3, z3) + lift, z3
    );
    for (let k = 0; k < 4; k++) col.push(r, g, b);
    idx.push(vc, vc + 2, vc + 1, vc, vc + 3, vc + 2);
    vc += 4;
  };

  for (const m of map.markings) {
    const p = m.p;
    if (p.length < 4) continue;
    if (m.t === "yc") {
      for (let i = 0; i < p.length - 2; i += 2) {
        const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3];
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
        const nx = (-dz / L) * 0.14, nz = (dx / L) * 0.14;
        pushQuad(ax + nx, az + nz, bx + nx, bz + nz, 0.075, 0.94, 0.72, 0.14, 0.048);
        pushQuad(ax - nx, az - nz, bx - nx, bz - nz, 0.075, 0.94, 0.72, 0.14, 0.048);
      }
    } else if (m.t === "we") {
      for (let i = 0; i < p.length - 2; i += 2) {
        pushQuad(p[i], p[i + 1], p[i + 2], p[i + 3], 0.08, 0.84, 0.85, 0.87, 0.044);
      }
    } else if (m.t === "sl") {
      pushQuad(p[0], p[1], p[2], p[3], 0.28, 0.92, 0.93, 0.95, 0.052);
    } else if (m.t === "wd") {
      let acc = 0;
      for (let i = 0; i < p.length - 2; i += 2) {
        const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 0.1) continue;
        const ux = (bx - ax) / L, uz = (bz - az) / L;
        let s = 0;
        while (s < L) {
          const cycle = acc % 8.0;
          if (cycle < 3.0) {
            const take = Math.min(3.0 - cycle, L - s);
            if (take > 0.25) {
              pushQuad(ax + ux * s, az + uz * s, ax + ux * (s + take), az + uz * (s + take), 0.075, 0.86, 0.87, 0.89, 0.046);
            }
            s += take; acc += take;
          } else {
            const skip = Math.min(8.0 - cycle, L - s);
            s += skip; acc += skip;
          }
        }
      }
    }
  }

  for (const c of map.crosswalks) {
    const ax = c.a[0], az = c.a[1], bx = c.b[0], bz = c.b[1];
    const dx = bx - ax, dz = bz - az;
    const L = Math.hypot(dx, dz);
    if (L < 2.2) continue;
    const ux = dx / L, uz = dz / L;
    const nx = -uz, nz = ux;
    const halfStripeLen = (c.w || 4.8) * 0.45;
    const step = 1.05;
    for (let s = 0.7; s <= L - 0.7; s += step) {
      const mx = ax + ux * s, mz = az + uz * s;
      pushQuad(
        mx - nx * halfStripeLen, mz - nz * halfStripeLen,
        mx + nx * halfStripeLen, mz + nz * halfStripeLen,
        0.24, 0.90, 0.91, 0.93, 0.055
      );
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = "RoadMarkings";
  return mesh;
}

function buildWaterMesh(map, mapRt, sharedUniforms) {
  const pos = [];
  const idx = [];
  let vc = 0;

  for (const w of map.waterways || []) {
    const p = w.p;
    const hw = (w.w || 8) * 0.5;
    for (let i = 0; i < p.length - 2; i += 2) {
      const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3];
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
      const nx = (-dz / L) * hw, nz = (dx / L) * hw;
      const yA = mapRt.groundY(ax, az) + 0.08;
      const yB = mapRt.groundY(bx, bz) + 0.08;
      pos.push(
        ax + nx, yA, az + nz,
        ax - nx, yA, az - nz,
        bx - nx, yB, bz - nz,
        bx + nx, yB, bz + nz
      );
      idx.push(vc, vc + 2, vc + 1, vc, vc + 3, vc + 2);
      vc += 4;
    }
  }

  if (vc === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color: 0x16384d,
    roughness: 0.12,
    metalness: 0.35,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = 0.08 + 0.07 * sin(gl_FragCoord.x * 0.15 + uTime * 2.4) * cos(gl_FragCoord.y * 0.15 - uTime * 1.9);`
      );
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "CheonggyecheonWater";
  return mesh;
}

// Iconic Lotte Hotel Seoul Sogong-dong Waterfall Plaza (silky multi-octave cascading illuminated water!)
function buildLotteWaterfall(scene, mapRt) {
  const wx = 8.0, wz = -36.5;
  const baseY = mapRt.groundY(wx, wz);

  const group = new THREE.Group();
  group.position.set(wx, baseY, wz);
  group.name = "LotteWaterfallPlaza";

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.38, metalness: 0.18 });
  const rim = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.58, 6.8), stoneMat);
  rim.position.y = 0.29;
  rim.receiveShadow = true;
  rim.castShadow = true;
  group.add(rim);

  const wall = new THREE.Mesh(new THREE.BoxGeometry(11.6, 3.6, 1.35), stoneMat);
  wall.position.set(0, 2.0, 0);
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.28, 1.7), stoneMat);
  cap.position.set(0, 3.85, 0);
  group.add(cap);

  const poolMat = new THREE.MeshStandardMaterial({
    color: 0x154d69,
    roughness: 0.08,
    metalness: 0.28,
    emissive: 0x092c40,
    emissiveIntensity: 0.3,
  });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(14.2, 5.8), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.60;
  group.add(pool);

  // Silky smooth flowing water curtain (zero blocky quantization!)
  const curtainUniforms = {
    uTime: { value: 0 },
    uNight: { value: 0 },
  };
  const curtainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: curtainUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uNight;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
      }
      void main() {
        // Silky vertical cascading filaments scrolling continuously downward
        float n1 = noise(vec2(vUv.x * 26.0, vUv.y * 5.0 + uTime * 2.4));
        float n2 = noise(vec2(vUv.x * 58.0 + 3.1, vUv.y * 11.0 + uTime * 3.8));
        float n3 = noise(vec2(vUv.x * 110.0, vUv.y * 20.0 + uTime * 5.2));
        float flow = n1 * 0.50 + n2 * 0.32 + n3 * 0.18;
        float veil = smoothstep(0.32, 0.78, flow);
        float splash = exp(-vUv.y * 5.5) * (0.65 + 0.35 * n2);
        float crest = smoothstep(0.88, 1.0, vUv.y) * 0.45;
        float foam = clamp(veil * 0.65 + splash * 0.85 + crest, 0.0, 1.0);
        // Subtle architectural vertical edge fade
        float edgeX = smoothstep(0.0, 0.04, vUv.x) * smoothstep(1.0, 0.96, vUv.x);
        vec3 dayCol = mix(vec3(0.30, 0.58, 0.74), vec3(0.92, 0.97, 1.0), foam);
        vec3 nightCol = mix(vec3(0.08, 0.26, 0.40), vec3(0.95, 0.78, 0.52), clamp(splash * 0.9 + veil * 0.45, 0.0, 1.0));
        vec3 colOut = mix(dayCol, nightCol, uNight);
        float alpha = clamp((0.35 + foam * 0.56) * edgeX, 0.0, 0.92);
        gl_FragColor = vec4(colOut, alpha);
      }
    `,
  });
  const curtainN = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 3.25), curtainMat);
  curtainN.position.set(0, 2.22, -0.74);
  const curtainS = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 3.25), curtainMat);
  curtainS.position.set(0, 2.22, 0.74);
  group.add(curtainN, curtainS);

  const ledBarMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b5,
    emissive: 0xffb85c,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });
  for (const dz of [-0.92, 0.92]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.14, 0.22), ledBarMat);
    bar.position.set(0, 0.65, dz);
    group.add(bar);
  }

  scene.add(group);

  return {
    position: new THREE.Vector3(wx, baseY, wz),
    update(dt, snap) {
      curtainUniforms.uTime.value += dt;
      curtainUniforms.uNight.value = snap.rhythm.darkness;
      ledBarMat.emissiveIntensity = 0.25 + snap.rhythm.hotelFacadePower * 1.45;
      poolMat.emissiveIntensity = 0.18 + snap.rhythm.hotelFacadePower * 0.45;
    },
  };
}
