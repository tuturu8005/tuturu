// OPERATION NORN — Custom GLSL Atmospheric Sky Dome, Dynamic Lighting & Cached PMREM EnvMap
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  precision mediump float;
  varying vec3 vWorldDir;

  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uSunGlow;
  uniform vec3 uCloudTint;
  uniform vec3 uSunDir;
  uniform vec3 uMoonDir;
  uniform float uStarAlpha;
  uniform float uTime;
  uniform float uNightFactor;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.52;
    for (int i = 0; i < 3; i++) {
      v += amp * vnoise(p);
      p = p * 2.07 + vec2(17.1, 31.7);
      amp *= 0.48;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = max(dir.y, 0.0);

    // Rayleigh-like zenith-to-horizon gradient
    float horizonPow = pow(1.0 - h, 2.35);
    vec3 col = mix(uZenith, uHorizon, horizonPow);

    // Subtle warm Seoul urban skyglow near horizon at night
    float urbanGlow = pow(1.0 - clamp(h * 2.4, 0.0, 1.0), 2.0) * uNightFactor;
    col += vec3(0.14, 0.09, 0.07) * urbanGlow;

    // Mie forward-scattering halo + sun disc
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float sunAbove = smoothstep(-0.14, 0.05, uSunDir.y);
    float mieHalo = pow(sunDot, 7.0) * 0.42 + pow(sunDot, 48.0) * 0.55;
    col += uSunGlow * mieHalo * (0.25 + 0.75 * sunAbove);
    float sunDisc = smoothstep(0.9987, 0.99945, sunDot) * smoothstep(-0.02, 0.03, uSunDir.y);
    col += vec3(1.8, 1.55, 1.2) * sunDisc;

    // Moon disc & soft halo when visible
    float moonDot = max(dot(dir, normalize(uMoonDir)), 0.0);
    float moonVis = smoothstep(0.02, 0.12, uMoonDir.y) * uNightFactor;
    col += vec3(0.42, 0.52, 0.72) * pow(moonDot, 36.0) * 0.35 * moonVis;
    col += vec3(1.15, 1.2, 1.32) * smoothstep(0.9991, 0.99955, moonDot) * moonVis;

    // Procedural lightweight sky clouds (projected onto flat cloud plane above horizon)
    if (dir.y > 0.035) {
      vec2 cloudUV = dir.xz / (dir.y + 0.14) * 1.15 + vec2(uTime * 0.0055, uTime * 0.0022);
      float n = fbm(cloudUV);
      float cloudMask = smoothstep(0.48, 0.80, n) * smoothstep(0.035, 0.24, dir.y) * (1.0 - smoothstep(0.75, 1.0, dir.y) * 0.35);
      // Sunlit rim on clouds
      vec3 cCol = uCloudTint + uSunGlow * pow(sunDot, 4.0) * 0.35 * (1.0 - uNightFactor * 0.7);
      col = mix(col, cCol, cloudMask * (0.46 - uNightFactor * 0.18));
    }

    // Crisp circular pinpoint zenith stars on clear Seoul nights
    if (uStarAlpha > 0.02 && dir.y > 0.12) {
      vec2 starUV = (dir.xz / (dir.y + 0.45)) * 165.0;
      vec2 starGrid = floor(starUV);
      vec2 starCell = fract(starUV) - 0.5;
      float sHash = hash21(starGrid);
      if (sHash > 0.990) {
        float dotMask = smoothstep(0.22, 0.04, length(starCell));
        float twinkle = 0.65 + 0.35 * sin(uTime * 2.1 + sHash * 90.0);
        float starBright = dotMask * smoothstep(0.12, 0.45, dir.y) * twinkle * uStarAlpha;
        col += vec3(0.88, 0.93, 1.0) * starBright * 0.85;
      }
    }

    // Below horizon blend cleanly to dark ground bounce
    if (dir.y < 0.0) {
      col = mix(uHorizon, uHorizon * 0.35, smoothstep(0.0, -0.25, dir.y));
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createSkyAndLighting(scene, renderer, isMobile) {
  const skyUniforms = {
    uZenith: { value: new THREE.Color(0x050914) },
    uHorizon: { value: new THREE.Color(0x141c2e) },
    uSunGlow: { value: new THREE.Color(0x242c44) },
    uCloudTint: { value: new THREE.Color(0x1a2238) },
    uSunDir: { value: new THREE.Vector3(0, -1, 0) },
    uMoonDir: { value: new THREE.Vector3(0.3, 0.7, 0.6) },
    uStarAlpha: { value: 0.8 },
    uTime: { value: 0 },
    uNightFactor: { value: 1.0 }
  };

  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false
  });
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(340, 28, 18), skyMat);
  skyMesh.frustumCulled = false;
  skyMesh.renderOrder = -10;
  scene.add(skyMesh);

  // Exponential atmospheric fog (matches horizon seamlessly)
  const fog = new THREE.FogExp2(0x0d1424, 0.0038);
  scene.fog = fog;

  // Primary directional light (Sun by day, soft Moon/skylight by night)
  const mainLight = new THREE.DirectionalLight(0xfff5e4, 1.5);
  mainLight.position.set(45, 70, 35);
  mainLight.castShadow = !isMobile; // Mobile defaults to ultra-cool no shadow pass, toggleable on high quality
  mainLight.shadow.mapSize.set(isMobile ? 512 : 1024, isMobile ? 512 : 1024);
  mainLight.shadow.camera.near = 10;
  mainLight.shadow.camera.far = 220;
  const sCam = 74;
  mainLight.shadow.camera.left = -sCam;
  mainLight.shadow.camera.right = sCam;
  mainLight.shadow.camera.top = sCam;
  mainLight.shadow.camera.bottom = -sCam;
  mainLight.shadow.bias = -0.0006;
  scene.add(mainLight);
  scene.add(mainLight.target);

  // Hemisphere ambient light (sky zenith <-> warm street bounce)
  const hemiLight = new THREE.HemisphereLight(0x8ec2f5, 0x261e17, 0.7);
  scene.add(hemiLight);

  // Offscreen mini-scene for zero-jank cached PMREM Environment Map (reflections on glass & cars!)
  const pmremGen = new THREE.PMREMGenerator(renderer);
  pmremGen.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  const envDomeMat = skyMat.clone();
  envDomeMat.uniforms = {
    uZenith: skyUniforms.uZenith,
    uHorizon: skyUniforms.uHorizon,
    uSunGlow: skyUniforms.uSunGlow,
    uCloudTint: skyUniforms.uCloudTint,
    uSunDir: skyUniforms.uSunDir,
    uMoonDir: skyUniforms.uMoonDir,
    uStarAlpha: skyUniforms.uStarAlpha,
    uTime: { value: 0 },
    uNightFactor: skyUniforms.uNightFactor
  };
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), envDomeMat));
  // Add warm urban building glow ring inside envScene so glass & wet asphalt catch city reflections!
  const cityRingMat = new THREE.MeshBasicMaterial({
    color: 0xffc680,
    side: THREE.BackSide
  });
  const cityRing = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 5.2, 24, 1, true), cityRingMat);
  cityRing.position.y = -0.8;
  envScene.add(cityRing);

  let currentEnvRT = null;
  let lastEnvUpdateMs = -Infinity;
  let lastAltBucket = -999;

  function refreshEnvMap(nightFactor) {
    // Warm golden city bounce at night, cool glass reflections by day
    cityRingMat.color.setHex(nightFactor > 0.4 ? 0xd99b56 : 0x7ea2c9);
    cityRingMat.color.multiplyScalar(0.35 + nightFactor * 0.55);
    const nextRT = pmremGen.fromScene(envScene, 0.04);
    if (currentEnvRT) currentEnvRT.dispose();
    currentEnvRT = nextRT;
    scene.environment = currentEnvRT.texture;
  }

  function applySnapshot(snap, elapsedSec, forceEnv = false) {
    const { solar, rhythm, atmo } = snap;
    skyUniforms.uZenith.value.setHex(atmo.zenithHex);
    skyUniforms.uHorizon.value.setHex(atmo.horizonHex);
    skyUniforms.uSunGlow.value.setHex(atmo.sunGlowHex);
    skyUniforms.uCloudTint.value.setHex(atmo.cloudTintHex);
    skyUniforms.uSunDir.value.set(solar.sunDir[0], solar.sunDir[1], solar.sunDir[2]);
    skyUniforms.uMoonDir.value.set(solar.moonDir[0], solar.moonDir[1], solar.moonDir[2]);
    skyUniforms.uStarAlpha.value = atmo.starAlpha;
    skyUniforms.uNightFactor.value = rhythm.darkness;
    skyUniforms.uTime.value = elapsedSec;

    fog.color.setHex(atmo.fogHex);
    fog.density = atmo.fogDensity;

    const dirSrc = atmo.useMoonDir ? solar.moonDir : solar.sunDir;
    // Keep directional elevation >= 0.22 so shadows never stretch infinitely flat
    const dy = Math.max(0.24, Math.abs(dirSrc[1]) + 0.18);
    mainLight.position.set(dirSrc[0] * 110, dy * 110, dirSrc[2] * 110);
    mainLight.color.setHex(atmo.sunColorHex);
    mainLight.intensity = atmo.dirIntensity;

    hemiLight.color.setHex(atmo.hemiSkyHex);
    hemiLight.groundColor.setHex(atmo.hemiGroundHex);
    hemiLight.intensity = atmo.hemiIntensity;

    // Refresh PMREM only on boot or when solar altitude moves >= 1.5° (or every 90s)
    const altBucket = Math.round(solar.altDeg * 0.7);
    const now = performance.now();
    if (forceEnv || altBucket !== lastAltBucket || now - lastEnvUpdateMs > 90000) {
      lastAltBucket = altBucket;
      lastEnvUpdateMs = now;
      refreshEnvMap(rhythm.darkness);
    }
  }

  function followCamera(camPos) {
    skyMesh.position.set(camPos.x, 0, camPos.z);
  }

  function setShadowsEnabled(enabled) {
    mainLight.castShadow = enabled;
    renderer.shadowMap.enabled = enabled;
    if (enabled) renderer.shadowMap.needsUpdate = true;
  }

  return {
    skyMesh,
    mainLight,
    hemiLight,
    fog,
    applySnapshot,
    followCamera,
    setShadowsEnabled
  };
}
