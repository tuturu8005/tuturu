// OPERATION NORN — Stage 3 / Real-Time KST Sky Dome, Stars, Moon, Seasonal Particles,
// Texel-Snapped Sun/Moon Shadow Light & Procedural PMREM Environment Reflections
import * as THREE from "three";

export function createSkyAndAtmosphere(scene, renderer, initialSnap, { isMobile = false } = {}) {
  // 1. Procedural Atmospheric Sky Dome (Rayleigh + Mie + Horizon Urban Glow + Moon Disc + Cloud Band)
  const skyUniforms = {
    uZenith: { value: new THREE.Color(initialSnap.atmo.zenithHex) },
    uHorizon: { value: new THREE.Color(initialSnap.atmo.horizonHex) },
    uSunGlow: { value: new THREE.Color(initialSnap.atmo.sunGlowHex) },
    uCloudTint: { value: new THREE.Color(initialSnap.atmo.cloudTintHex) },
    uSunDir: { value: new THREE.Vector3(...initialSnap.solar.sunDir).normalize() },
    uMoonDir: { value: new THREE.Vector3(...initialSnap.solar.moonDir).normalize() },
    uMoonIllum: { value: initialSnap.solar.moonIllum },
    uNight: { value: initialSnap.rhythm.darkness },
    uTime: { value: 0 },
  };

  const skyGeo = new THREE.SphereGeometry(820, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uSunGlow;
      uniform vec3 uCloudTint;
      uniform vec3 uSunDir;
      uniform vec3 uMoonDir;
      uniform float uMoonIllum;
      uniform float uNight;
      uniform float uTime;

      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453123); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
      }
      float fbm(vec2 p){
        float v = 0.0, a = 0.5;
        for(int i=0;i<4;i++){ v += a*noise(p); p *= 2.04; a *= 0.5; }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uZenith, pow(h, 0.52));

        // Mie solar forward scattering + crisp solar disc
        float sDot = max(dot(d, normalize(uSunDir)), 0.0);
        float sunVis = smoothstep(-0.08, 0.06, uSunDir.y);
        col += uSunGlow * (pow(sDot, 7.0) * 0.45 + pow(sDot, 80.0) * 1.1) * sunVis;
        col += vec3(3.2, 2.8, 2.2) * smoothstep(0.9991, 0.9997, sDot) * sunVis;

        // Real lunar disc + soft night halo
        float mDot = max(dot(d, normalize(uMoonDir)), 0.0);
        float moonVis = smoothstep(-0.02, 0.08, uMoonDir.y) * smoothstep(0.1, 0.6, uNight);
        col += vec3(0.45, 0.56, 0.78) * pow(mDot, 22.0) * 0.25 * moonVis;
        col += vec3(1.4, 1.45, 1.55) * smoothstep(0.9992, 0.99965, mDot) * (0.45 + 0.55 * uMoonIllum) * moonVis;

        // Subtle warm Seoul urban skyglow near horizon at night
        col += vec3(0.14, 0.09, 0.05) * pow(1.0 - h, 4.5) * uNight;

        // High drifting wispy Seoul clouds
        if (d.y > 0.02) {
          vec2 cuv = d.xz / (d.y + 0.18) * 1.35 + vec2(uTime * 0.006, -uTime * 0.003);
          float cl = smoothstep(0.47, 0.80, fbm(cuv)) * smoothstep(0.02, 0.22, d.y) * (1.0 - smoothstep(0.75, 0.98, d.y));
          float sunEdge = pow(sDot, 4.0) * 0.55 * sunVis;
          vec3 cCol = mix(uCloudTint, uSunGlow * 1.3, sunEdge);
          col = mix(col, cCol, cl * 0.46);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.frustumCulled = false;
  skyDome.name = "SkyDome";
  scene.add(skyDome);

  // 2. Round Twinkling Starfield (visible at dusk/night)
  const starCount = isMobile ? 220 : 420;
  const sPos = new Float32Array(starCount * 3);
  const sCol = new Float32Array(starCount * 3);
  const sPhase = new Float32Array(starCount);
  let seed = 8821;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < starCount; i++) {
    const theta = rnd() * Math.PI * 2;
    const phi = Math.acos(0.12 + rnd() * 0.88);
    const R = 760;
    sPos[i * 3] = R * Math.sin(phi) * Math.cos(theta);
    sPos[i * 3 + 1] = R * Math.cos(phi);
    sPos[i * 3 + 2] = R * Math.sin(phi) * Math.sin(theta);
    const warm = rnd();
    sCol[i * 3] = 0.82 + warm * 0.18;
    sCol[i * 3 + 1] = 0.86 + warm * 0.10;
    sCol[i * 3 + 2] = 0.98 - warm * 0.14;
    sPhase[i] = rnd() * 6.28;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
  starGeo.setAttribute("color", new THREE.BufferAttribute(sCol, 3));
  starGeo.setAttribute("aPhase", new THREE.BufferAttribute(sPhase, 1));
  const starUniforms = { uAlpha: { value: initialSnap.atmo.starAlpha }, uTime: { value: 0 } };
  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: starUniforms,
    vertexShader: `
      attribute vec3 color;
      attribute float aPhase;
      varying vec3 vCol;
      varying float vTw;
      uniform float uTime;
      void main() {
        vCol = color;
        vTw = 0.65 + 0.35 * sin(uTime * 1.9 + aPhase);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = ${isMobile ? "2.4" : "3.1"};
      }
    `,
    fragmentShader: `
      varying vec3 vCol;
      varying float vTw;
      uniform float uAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.08, d) * uAlpha * vTw;
        gl_FragColor = vec4(vCol, a);
      }
    `,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  scene.add(stars);

  // 3. Seasonal Weather Particles (Winter Snow / Spring Cherry Petals / Autumn Ginkgo Leaves)
  const pCount = isMobile ? 220 : 480;
  const pPos = new Float32Array(pCount * 3);
  const pVel = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (rnd() - 0.5) * 90;
    pPos[i * 3 + 1] = rnd() * 34;
    pPos[i * 3 + 2] = (rnd() - 0.5) * 90;
    pVel[i * 3] = (rnd() - 0.5) * 1.2;
    pVel[i * 3 + 1] = -(1.1 + rnd() * 1.4);
    pVel[i * 3 + 2] = (rnd() - 0.5) * 1.2;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: initialSnap.season.particleColor,
    size: initialSnap.season.particleMode === "snow" ? 0.22 : 0.28,
    transparent: true,
    opacity: initialSnap.season.particleRate > 0 ? 0.72 : 0.0,
    depthWrite: false,
  });
  const particles = new THREE.Points(pGeo, pMat);
  particles.frustumCulled = false;
  particles.visible = initialSnap.season.particleRate > 0;
  scene.add(particles);

  // 4. Lighting: Hemisphere + Texel-Snapped Directional Sun/Moon Shadow Light
  const hemiLight = new THREE.HemisphereLight(
    initialSnap.atmo.hemiSkyHex,
    initialSnap.atmo.hemiGroundHex,
    initialSnap.atmo.hemiIntensity
  );
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(initialSnap.atmo.sunColorHex, initialSnap.atmo.dirIntensity);
  dirLight.castShadow = true;
  const shadowRes = isMobile ? 1024 : 2048;
  dirLight.shadow.mapSize.set(shadowRes, shadowRes);
  const sRad = isMobile ? 85 : 125;
  dirLight.shadow.camera.left = -sRad;
  dirLight.shadow.camera.right = sRad;
  dirLight.shadow.camera.top = sRad;
  dirLight.shadow.camera.bottom = -sRad;
  dirLight.shadow.camera.near = 10;
  dirLight.shadow.camera.far = 420;
  dirLight.shadow.bias = -0.0005;
  dirLight.shadow.normalBias = 0.06;
  scene.add(dirLight, dirLight.target);

  // 5. Exponential Atmospheric Fog (KST-driven)
  const fog = new THREE.FogExp2(initialSnap.atmo.fogHex, initialSnap.atmo.fogDensity * 0.72);
  scene.fog = fog;

  // 6. Lightweight Procedural PMREM Sky Environment Map (gives glass skyscrapers & wet roads realistic sky reflections!)
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(new THREE.SphereGeometry(20, 16, 10), skyMat);
  envScene.add(envSky);
  let envRT = null;
  let lastEnvAlt = 999;

  function refreshEnvMap(altDeg) {
    if (Math.abs(altDeg - lastEnvAlt) < 4.5 && envRT) return;
    lastEnvAlt = altDeg;
    const next = pmrem.fromScene(envScene, 0.04);
    if (envRT) envRT.dispose();
    envRT = next;
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.55;
  }

  return {
    skyUniforms,
    dirLight,
    hemiLight,
    refreshEnvMap,
    update(dt, snap, camPos) {
      skyUniforms.uTime.value += dt;
      starUniforms.uTime.value += dt;

      const atmo = snap.atmo;
      skyUniforms.uZenith.value.setHex(atmo.zenithHex);
      skyUniforms.uHorizon.value.setHex(atmo.horizonHex);
      skyUniforms.uSunGlow.value.setHex(atmo.sunGlowHex);
      skyUniforms.uCloudTint.value.setHex(atmo.cloudTintHex);
      skyUniforms.uSunDir.value.set(...snap.solar.sunDir).normalize();
      skyUniforms.uMoonDir.value.set(...snap.solar.moonDir).normalize();
      skyUniforms.uMoonIllum.value = snap.solar.moonIllum;
      skyUniforms.uNight.value = snap.rhythm.darkness;
      starUniforms.uAlpha.value = atmo.starAlpha;

      hemiLight.color.setHex(atmo.hemiSkyHex);
      hemiLight.groundColor.setHex(atmo.hemiGroundHex);
      hemiLight.intensity = atmo.hemiIntensity;

      dirLight.color.setHex(atmo.sunColorHex);
      dirLight.intensity = atmo.dirIntensity;

      // Texel-snap shadow camera around player position so shadows never shimmer when walking!
      const rawDir = atmo.useMoonDir ? snap.solar.moonDir : snap.solar.sunDir;
      const sx = rawDir[0], sy = Math.max(0.18, rawDir[1]), sz = rawDir[2];
      const len = Math.hypot(sx, sy, sz) || 1;
      const cx = camPos ? Math.round(camPos.x / 2) * 2 : 0;
      const cz = camPos ? Math.round(camPos.z / 2) * 2 : 0;
      dirLight.target.position.set(cx, 0, cz);
      dirLight.position.set(cx + (sx / len) * 210, (sy / len) * 210, cz + (sz / len) * 210);

      fog.color.setHex(atmo.fogHex);
      fog.density = atmo.fogDensity * 0.68;

      if (camPos) {
        skyDome.position.set(camPos.x, 0, camPos.z);
        stars.position.set(camPos.x, 0, camPos.z);
      }

      // Refresh PMREM reflection probe only when sun altitude shifts > 4.5 deg (zero per-frame cost!)
      refreshEnvMap(snap.solar.altDeg);
      scene.environmentIntensity = THREE.MathUtils.lerp(0.68, 0.34, snap.rhythm.darkness);

      // Update seasonal weather particles around player
      const rate = snap.season.particleRate;
      particles.visible = rate > 0.05;
      if (particles.visible && camPos) {
        pMat.color.setHex(snap.season.particleColor);
        pMat.opacity = 0.68 * rate;
        const arr = pGeo.attributes.position.array;
        const windX = Math.sin(skyUniforms.uTime.value * 0.45) * 0.8;
        for (let i = 0; i < pCount; i++) {
          let x = arr[i * 3] + (pVel[i * 3] + windX) * dt;
          let y = arr[i * 3 + 1] + pVel[i * 3 + 1] * dt;
          let z = arr[i * 3 + 2] + pVel[i * 3 + 2] * dt;
          if (y < camPos.y - 3) y = camPos.y + 26 + (i % 7);
          if (x - camPos.x > 45) x -= 90; else if (x - camPos.x < -45) x += 90;
          if (z - camPos.z > 45) z -= 90; else if (z - camPos.z < -45) z += 90;
          arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
        }
        pGeo.attributes.position.needsUpdate = true;
      }
    },
  };
}
