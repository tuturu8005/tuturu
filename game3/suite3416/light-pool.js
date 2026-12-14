import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const VIRTUAL_LIGHTS = [];
const REAL_POOL = [];
const POOL_SIZE = 16;

// Three.js PointLight 호환 경량 프록시 — 15개 이하 스위트 조명 전원이 자기 영구 슬롯에 고정 배정됨!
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

// 부팅 시 16개 고정 PointLight 영구 등록 (visible 절대 변경 금지 -> 셰이더 재컴파일 0회!)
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

// ★ v15 거리 기반 스와핑 완전 폐지: 모든 스위트 조명을 자기 고정 슬롯에 1:1 상시 동기화! ★
// -> 방을 돌아다닐 때 가까이 가면 불이 갑자기 켜지거나 꺼지는 현상 100% 박멸!
export function updateLightPool() {
  const count = Math.min(VIRTUAL_LIGHTS.length, POOL_SIZE);
  for (let i = 0; i < POOL_SIZE; i++) {
    const pl = REAL_POOL[i];
    if (i < count) {
      const vl = VIRTUAL_LIGHTS[i];
      pl.position.copy(vl.position);
      pl.color.copy(vl.color);
      pl.intensity = vl.visible ? vl.intensity : 0.0;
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
