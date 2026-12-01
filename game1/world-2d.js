import { getSeaEnvironment } from "./environment.js";

export let canvas, ctx;
export const WORLD = { width: 1500, height: 820 };

// WebGL2/WebGL1 오프스크린 셰이더 렌더러 (고품질 바다·모래·갯바위 실시간 생성)
let glCanvas, gl, glProgram, uLocs = {};
let glReady = false;

const VERT_SRC = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

const FRAG_SRC = `
  precision highp float;
  varying vec2 vUv;
  uniform vec2 uRes;
  uniform vec2 uCam;
  uniform float uTime;
  uniform float uTide;
  uniform float uDayPhase; // 0: 낮, 1: 노을, 2: 밤

  // 고품질 Value Noise & FBM
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 5; i++) {
      v += amp * noise(p);
      p = p * 2.03 + vec2(17.1, 31.4);
      amp *= 0.5;
    }
    return v;
  }

  // 지형 높이맵 (음수 = 바다, 0 = 해안선, 양수 = 모래/갯바위/언덕)
  float getTerrainHeight(vec2 wp) {
    float baseShore = 435.0 - uTide * 75.0;
    float shoreCurve = sin(wp.x * 0.0045) * 26.0 + cos(wp.x * 0.011) * 12.0;
    float h = (wp.y - (baseShore + shoreCurve)) / 140.0;

    // 오른쪽 바위치기 갯바위 지대 융기 (x: 960 ~ 1420, y: 200 ~ 460)
    vec2 rockCenter = vec2(1190.0, 325.0);
    vec2 dRock = (wp - rockCenter) / vec2(230.0, 130.0);
    float rockMask = smoothstep(1.15, 0.25, length(dRock));
    float jagged = fbm(wp * 0.022) * 0.85 + fbm(wp * 0.065) * 0.35;
    h += rockMask * (jagged * 1.45 - 0.15);

    return h;
  }

  void main() {
    // 화면 좌표를 월드 좌표(1500x820)로 변환
    vec2 screenPx = vec2(vUv.x * uRes.x, (1.0 - vUv.y) * uRes.y);
    vec2 wp = screenPx + uCam;

    float h = getTerrainHeight(wp);
    float grain = fbm(wp * 0.08);
    float micro = noise(wp * 0.45);

    // 시간대별 색조 팔레트
    vec3 deepSea = vec3(0.02, 0.24, 0.45);
    vec3 shallowSea = vec3(0.08, 0.62, 0.78);
    vec3 sandDry = vec3(0.94, 0.84, 0.60);
    vec3 sandWet = vec3(0.76, 0.63, 0.42);
    vec3 rockDark = vec3(0.16, 0.19, 0.24);
    vec3 rockLight = vec3(0.36, 0.40, 0.46);
    vec3 grassCol = vec3(0.20, 0.58, 0.30);
    vec3 sunTint = vec3(1.0, 0.98, 0.92);

    if (uDayPhase > 0.5 && uDayPhase < 1.5) {
      deepSea = vec3(0.18, 0.12, 0.28);
      shallowSea = vec3(0.75, 0.34, 0.22);
      sunTint = vec3(1.0, 0.68, 0.42);
    } else if (uDayPhase >= 1.5) {
      deepSea = vec3(0.02, 0.06, 0.14);
      shallowSea = vec3(0.05, 0.18, 0.32);
      sunTint = vec3(0.45, 0.58, 0.85);
    }

    vec3 col;
    if (h < 0.0) {
      // 바다 영역: 깊이 그라데이션 + 굴절 커스틱 + 태양 윤슬
      float depth = clamp(-h * 0.85, 0.0, 1.0);
      float w1 = fbm(wp * 0.018 + vec2(uTime * 0.35, uTime * 0.22));
      float w2 = fbm(wp * 0.042 - vec2(uTime * 0.28, -uTime * 0.4));
      float wave = (w1 + w2) * 0.5;

      col = mix(shallowSea, deepSea, depth);
      col += (wave - 0.5) * 0.14;

      // 반짝이는 수면 윤슬(Specular Sparkle)
      float sparkle = smoothstep(0.74, 0.86, wave + sin(wp.x * 0.05
