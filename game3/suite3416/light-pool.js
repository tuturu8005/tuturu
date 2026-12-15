import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const VIRTUAL_LIGHTS = [];
const REAL_POOL = [];
// ★ v29 초고속 6슬롯 GPU 조명 풀 (기존 16슬롯 -> 6슬롯 축소로 전 픽셀 PBR 프래그먼트 연산 ~60% 절감!) ★
const POOL_SIZE = 6;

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

// 부팅 시 6개 고정 PointLight 영구 등록 (visible 절대 변경 금지 -> 셰이더 재컴파일 0회!)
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

// ★ 플레이어 위치 기준 가장 가깝고 켜진 상위 6개 조명만 동적 할당 (복도/1F 로비에서는 0 부하로 자동 소등!) ★
export function updateLightPool(px = 2.8, pz = 4.0) {
  // 1F 로비(px > 80)나 34F 복도 깊숙이(px > 9.5)는 자체 발광 라이트맵이므로 스위트 포인트라이트 즉시 소등
  if (px > 80.0 || px > 9.8) {
    for (let i = 0; i < POOL_SIZE; i++) REAL_POOL[i].intensity = 0.0;
    return;
  }

  _scored.length = 0;
  for (let i = 0; i < VIRTUAL_LIGHTS.length; i++) {
    const vl = VIRTUAL_LIGHTS[i];
    if (!vl.visible || vl.intensity <= 0.005) continue;
    const dx = vl.position.x - px;
    const dz = vl.position.z - pz;
    const d2 = dx * dx + dz * dz;
    // 거리 제곱이 유효 반경 밖이면 우선순위 낮춤
    const maxR = (vl.distance || 8.0) + 2.5;
    if (d2 > maxR * maxR) continue;
    _scored.push({ vl, score: d2 / (vl.intensity + 0.35) });
  }
  if (_scored.length > POOL_SIZE) {
    _scored.sort((a, b) => a.score - b.score);
  }

  const useN = Math.min(_scored.length, POOL_SIZE);
  for (let i = 0; i < POOL_SIZE; i++) {
    const pl = REAL_POOL[i];
    if (i < useN) {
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
