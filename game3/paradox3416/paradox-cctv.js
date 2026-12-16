import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { createHorrorRby1Model, animateHorrorRby1 } from "../suite3416_horror/horror-entities.js";

// ★ 3416호 ~ 34F 복도 ~ 1F 그랜드 로비 실제 6개 천장 CCTV 카메라 좌표! ★
export const CCTV_CAMS = [
  { id: "CAM-01", name: "3416호 메인룸 (남서 홈캠)", floor: 34, x: 0.42,   y: 2.28, z: 7.45,  yaw: -2.42, pitch: -0.34, spawnX: 3.10,   spawnZ: 4.40 },
  { id: "CAM-02", name: "3416호 침실",               floor: 34, x: 0.55,   y: 2.38, z: -4.15, yaw: -2.35, pitch: -0.38, spawnX: 2.75,   spawnZ: -2.20 },
  { id: "CAM-03", name: "34층 중앙 복도",            floor: 34, x: 9.48,   y: 2.48, z: 12.20, yaw: 0.0,   pitch: -0.22, spawnX: 9.48,   spawnZ: 5.50 },
  { id: "CAM-04", name: "34F 엘리베이터 홀",         floor: 34, x: 17.20,  y: 2.48, z: 22.80, yaw: 0.72,  pitch: -0.28, spawnX: 13.80,  spawnZ: 18.80 },
  { id: "CAM-05", name: "1F 엘리베이터 홀",          floor: 1,  x: 103.80, y: 3.25, z: -2.60, yaw: -1.78, pitch: -0.24, spawnX: 114.50, spawnZ: 0.80 },
  { id: "CAM-06", name: "1F 그랜드 로비",            floor: 1,  x: 139.20, y: 3.65, z: -12.0, yaw: 2.75,  pitch: -0.26, spawnX: 132.40, spawnZ: 2.00 }
];

// 관제실 원격 투입용 RB-Y1 센티넬 (호출된 CCTV 구역에 8초간 강림해 적을 쫓아 넉백 & 감각 강탈!)
export function createSentinelRby1(scene) {
  const model = createHorrorRby1Model(1.06);
  model.visible = false;
  scene.add(model);

  const st = {
    active: false,
    ownerId: "",
    floor: 34,
    x: 3.1,
    z: 4.4,
    yaw: 0,
    ttl: 0,
    hitCd: 0,
    atkStartMs: 0,
    model,

    deploy(ownerId, x, z, duration = 8.5) {
      this.active = true;
      this.ownerId = ownerId;
      this.floor = x > 80 ? 1 : 34;
      this.x = x;
      this.z = z;
      this.ttl = duration;
      this.hitCd = 0;
      this.atkStartMs = 0;
      this.model.position.set(x, 0, z);
      this.model.visible = true;
    },

    stop() {
      this.active = false;
      this.model.visible = false;
    },

    update(dt, elapsed, camFloor1F, targetPos, onHitTarget) {
      if (!this.active) return;
      this.ttl -= dt;
      this.hitCd = Math.max(0, this.hitCd - dt);
      if (this.ttl <= 0) { this.stop(); return; }

      const sameFlCam = (this.floor === 1) === camFloor1F;
      this.model.visible = sameFlCam;

      let spd = 0;
      if (targetPos && ((targetPos.x > 80 ? 1 : 34) === this.floor)) {
        const dx = targetPos.x - this.x;
        const dz = targetPos.z - this.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.4) {
          const desiredYaw = Math.atan2(dx, dz);
          let diff = desiredYaw - this.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.yaw += diff * Math.min(1, dt * 8.0);
          spd = 3.85;
          const step = Math.min(d, spd * dt);
          this.x += (dx / d) * step;
          this.z += (dz / d) * step;
        }
        if (d < 1.95 && this.hitCd <= 0) {
          this.hitCd = 2.0;
          this.atkStartMs = performance.now();
          if (onHitTarget) onHitTarget(this.ownerId);
        }
      }

      const atkProg = this.atkStartMs > 0 ? Math.max(0, Math.min(1, (performance.now() - this.atkStartMs) / 650)) : 0;
      this.model.position.set(this.x, 0, this.z);
      this.model.rotation.y = this.yaw;
      animateHorrorRby1(this.model, elapsed, spd, atkProg < 1 ? atkProg : 0);
    }
  };

  return st;
}
