// OPERATION NORN — Stage 3 / Filmic Post-Processing Pipeline (PC Ultra + Mobile Balanced/Eco)
// Features: ACES Filmic Tone Mapping, UnrealBloomPass (neon/headlight/hotel halation),
// custom Cinematic Finish Pass (sun-aligned warm god-ray glow + subtle vignette + RGB dithering to kill banding).
// ECO mode bypasses EffectComposer completely for minimal mobile battery/heat drain!
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

const NornAtmosphereShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSunScreen: { value: new THREE.Vector2(0.5, 0.5) },
    uSunGlowStrength: { value: 0.0 },
    uSunTint: { value: new THREE.Color(0xffb46e) },
    uVignette: { value: 0.24 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uSunScreen;
    uniform float uSunGlowStrength;
    uniform vec3 uSunTint;
    uniform float uVignette;
    varying vec2 vUv;

    float ditherHash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      // Subtle screen-space solar veil / god-ray bloom when looking toward the real KST sun
      if (uSunGlowStrength > 0.005) {
        vec2 delta = (vUv - uSunScreen) * vec2(1.4, 1.0);
        float d = length(delta);
        float halo = exp(-d * 3.1) * 0.34 + exp(-d * 8.5) * 0.24;
        col += uSunTint * halo * uSunGlowStrength;
      }

      // Gentle photographic lens vignette
      vec2 centered = vUv - 0.5;
      float vig = 1.0 - dot(centered, centered) * uVignette * 2.1;
      col *= clamp(vig, 0.62, 1.0);

      // Subtle RGB dithering prevents 8-bit sky/fog gradient banding
      col += ditherHash(gl_FragCoord.xy) / 255.0;

      gl_FragColor = vec4(col, tex.a);
    }
  `,
};

export function createPostPipeline(renderer, scene, camera, { isMobile = false } = {}) {
  const initialTier = isMobile ? "balanced" : "ultra";
  let tier = initialTier;

  // WebGL2 MSAA RenderTarget eliminates jagged building silhouettes at lower cost than FXAA!
  const size = new THREE.Vector2();
  renderer.getSize(size);
  const pr = renderer.getPixelRatio();
  const rt = new THREE.WebGLRenderTarget(Math.max(1, size.x * pr), Math.max(1, size.y * pr), {
    type: THREE.HalfFloatType,
    samples: isMobile ? 2 : 4,
  });

  const composer = new EffectComposer(renderer, rt);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, size.x / 2), Math.max(1, size.y / 2)),
    0.26, // strength (dynamically scaled day->night)
    0.42, // radius (crisp lens halation without milky washout)
    0.90  // threshold
  );
  const atmoPass = new ShaderPass(NornAtmosphereShader);
  const outputPass = new OutputPass();

  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(atmoPass);
  composer.addPass(outputPass);

  const tmpSun = new THREE.Vector3();
  const camDir = new THREE.Vector3();

  function setTier(nextTier) {
    tier = nextTier;
    bloomPass.enabled = tier !== "eco";
    atmoPass.enabled = tier === "ultra";
  }
  setTier(initialTier);

  function setSize(w, h, pixelRatio) {
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(w, h);
  }

  let lastSceneDrawCalls = 0;
  let lastSceneTriangles = 0;

  // Hook into RenderPass so we capture actual 3D scene draw calls before post-fx fullscreen quads reset renderer.info
  const origRender = renderPass.render.bind(renderPass);
  renderPass.render = (rend, writeBuf, readBuf, delta, mask) => {
    origRender(rend, writeBuf, readBuf, delta, mask);
    lastSceneDrawCalls = rend.info.render.calls;
    lastSceneTriangles = rend.info.render.triangles;
  };

  function render(snap) {
    renderer.toneMappingExposure = snap.atmo.exposure;

    if (tier === "eco") {
      renderer.render(scene, camera);
      lastSceneDrawCalls = renderer.info.render.calls;
      lastSceneTriangles = renderer.info.render.triangles;
      return;
    }

    const night = snap.rhythm.darkness;
    const golden = snap.atmo.weights.golden;
    bloomPass.strength = tier === "ultra"
      ? 0.12 + golden * 0.11 + night * 0.25
      : 0.08 + night * 0.18;
    bloomPass.threshold = THREE.MathUtils.lerp(0.98, 0.86, night);

    if (atmoPass.enabled) {
      const sunDir = snap.solar.sunDir;
      tmpSun.set(sunDir[0], sunDir[1], sunDir[2]).normalize();
      camera.getWorldDirection(camDir);
      const facing = camDir.dot(tmpSun);
      const sunAbove = THREE.MathUtils.smoothstep(snap.solar.altDeg, -2, 12);
      if (facing > 0.2 && sunAbove > 0.01) {
        const proj = camera.position.clone().addScaledVector(tmpSun, 400).project(camera);
        atmoPass.uniforms.uSunScreen.value.set(proj.x * 0.5 + 0.5, proj.y * 0.5 + 0.5);
        atmoPass.uniforms.uSunGlowStrength.value = Math.pow(facing, 2.2) * sunAbove * (0.28 + golden * 0.52);
        atmoPass.uniforms.uSunTint.value.setHex(snap.atmo.sunGlowHex);
      } else {
        atmoPass.uniforms.uSunGlowStrength.value = 0;
      }
      atmoPass.uniforms.uVignette.value = 0.18 + night * 0.14;
    }

    composer.render();
  }

  return {
    render,
    setSize,
    setTier,
    getTier: () => tier,
    getStats: () => ({ drawCalls: lastSceneDrawCalls, triangles: lastSceneTriangles }),
  };
}
