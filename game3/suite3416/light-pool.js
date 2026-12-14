import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const VIRTUAL_LIGHTS = [];
const REAL_POOL = [];
const POOL_SIZE = 6;

// Three.js PointLight와 100% 호환되는 경량 가상 조명 프록시 (scene에 추가되지 않아 셰이더 부하 0!)
export function createVirtualPointLight(colorHex, intensity = 1.0, distance = 8.0, decay = 1.35) {
  const vl = {
    isVirtualLight: true,
    color: new THREE.Color(colorHex),
    intensity,
    distance,
    decay,
    position: new THREE.Vector3(),
    visible: true
  };
  VIRTUAL_LIGHTS.push(vl);
  return vl;
}

// 부팅 시 딱 6개의 고정 PointLight만 scene에 영구 등록 (visible 절대 변경 금지 -> 셰이더 재컴파일 0회!)
export function initLightPool(scene) {
  REAL_POOL.length = 0;
  for (let i = 0; i < POOL_SIZE; i++) {
    const pl = new THREE.PointLight(0xffcf88, 0.0, 9.0, 1.35);
    pl.visible = true;
    pl.position.set(0, -50, 0);
    scene.add(pl);
    REAL_POOL.push(pl);
  }
  return REAL_POOL;
}

const _scored = [];

// 매 프레임/2프레임마다 플레이어 주변 가장 가깝고 영향력 큰 상위 6개 가상 조명만 6개 슬롯에 매핑!
export function updateLightPool(px, pz) {
  _scored.length = 0;
  for (let i = 0; i < VIRTUAL_LIGHTS.length; i++) {
    const vl = VIRTUAL_LIGHTS[i];
    if (!vl.visible || vl.intensity <= 0.01) continue;
    const dx = vl.position.x - px;
    const dz = vl.position.z - pz;
    const d2 = dx * dx + dz * dz;
    const maxR = (vl.distance || 8.0) + 6.5;
    if (d2 > maxR * maxR) continue;
    // 가까울수록 + 밝을수록 높은 우선순위
    const score = (vl.intensity * 18.0) / (1.0 + d2 * 0.14);
    _scored.push({ vl, score });
  }

  _scored.sort((a, b) => b.score - a.score);

  for (let i = 0; i < POOL_SIZE; i++) {
    const pl = REAL_POOL[i];
    if (i < _scored.length) {
      const vl = _scored[i].vl;
      pl.position.copy(vl.position);
      pl.color.copy(vl.color);
      pl.intensity = vl.intensity;
      pl.distance = vl.distance;
      pl.decay = vl.decay;
    } else {
      pl.intensity = 0.0;
    }
  }
}

export function getVirtualLightCount() {
  return VIRTUAL_LIGHTS.length;
}
