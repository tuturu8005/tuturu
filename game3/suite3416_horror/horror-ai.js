import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { PROP_CATALOG, createHorrorRby1Model, animateHorrorRby1, createPropModel } from "./horror-entities.js";

// ★ 3416호(ZONE 1~5) + 34층 복도·엘베홀·3418 화물실(ZONE 6) 연결 내비게이션 웨이포인트 그래프 ★
const NAV_NODES = [
  /* 0  */ { x: 4.55, z: 4.95, nbrs: [1, 2, 5] },      // Main Room entrance
  /* 1  */ { x: 2.20, z: 5.80, nbrs: [0, 2, 3] },      // Main Room south
  /* 2  */ { x: 2.86, z: 0.90, nbrs: [0, 1, 3, 4] },   // Main Room north
  /* 3  */ { x: 0.95, z: 0.50, nbrs: [1, 2, 4] },      // Main Room NW
  /* 4  */ { x: 2.75, z: -2.10, nbrs: [2, 3, 7] },     // Bedroom center
  /* 5  */ { x: 6.90, z: 4.95, nbrs: [0, 6, 8] },      // Foyer center
  /* 6  */ { x: 6.25, z: 6.45, nbrs: [5] },            // Guest Bath
  /* 7  */ { x: 6.85, z: -1.80, nbrs: [4, 15] },       // Main Bath Vanity
  /* 8  */ { x: 9.49, z: 5.00, nbrs: [5, 9, 10] },     // 34F Corridor outside 3416
  /* 9  */ { x: 9.49, z: -9.50, nbrs: [8, 13] },       // 34F North Corridor mid
  /* 10 */ { x: 9.49, z: 11.40, nbrs: [8, 11, 14] },   // 34F South Bay 1 (3418)
  /* 11 */ { x: 9.49, z: 19.80, nbrs: [10, 12] },       // 34F Corridor Hall Front
  /* 12 */ { x: 14.50, z: 19.80, nbrs: [11] },         // 34F Grand Elevator Hall
  /* 13 */ { x: 9.49, z: -22.80, nbrs: [9] },          // 34F North Dead-end (3401)
  /* 14 */ { x: 12.60, z: 11.40, nbrs: [10] },         // 3418-opposite Freight Hall
  /* 15 */ { x: 7.05, z: 1.50, nbrs: [7] }             // Main Bath Shower/Tub
];

export const HIDER_SPAWNS = [
  { x: 1.40, z: 6.20 },
  { x: 2.80, z: -2.60 },
  { x: 6.95, z: 4.95 },
  { x: 6.95, z: -1.80 },
  { x: 9.49, z: -9.70 },
  { x: 9.49, z: 11.40 },
  { x: 14.50, z: 19.80 },
  { x: 12.50, z: 11.40 }
];

export function createAiSeeker(scene) {
  const model = createHorrorRby1Model(1.06);
  model.visible = false;
  scene.add(model);

  const ai = {
    active: false,
    x: 4.55,
    z: 4.95,
    yaw: 0,
    nodeIdx: 0,
    targetNode: 5,
    chaseTimer: 0,
    investigatePos: null,
    attackCd: 0,
    attackAnim: 0,
    spottedCooldown: 0,
    model,

    spawn(x = 4.55, z = 4.95) {
      this.active = true;
      this.x = x;
      this.z = z;
      this.nodeIdx = 0;
      this.targetNode = 5;
      this.chaseTimer = 0;
      this.investigatePos = null;
      this.attackCd = 0;
      this.attackAnim = 0;
      this.model.position.set(x, 0, z);
      this.model.visible = true;
    },

    despawn() {
      this.active = false;
      this.model.visible = false;
    },

    alertPing(px, pz) {
      if (!this.active) return;
      this.investigatePos = { x: px, z: pz, ttl: 11.0 };
    },

    update(dt, elapsed, playerState, callbacks) {
      if (!this.active) return;
      this.attackCd = Math.max(0, this.attackCd - dt);
      this.attackAnim = Math.max(0, this.attackAnim - dt);
      this.spottedCooldown = Math.max(0, this.spottedCooldown - dt);

      const dxP = playerState.x - this.x;
      const dzP = playerState.z - this.z;
      const distP = Math.hypot(dxP, dzP);

      // 1) 감지 판정: 플레이어가 움직이고 있거나(가장 위험!) 2.6m 이내로 너무 가까이 있으면 발각!
      const playerMoving = playerState.moving && !playerState.locked;
      const detectRange = playerMoving ? 10.5 : (playerState.morphed ? 2.1 : 8.5);
      if (playerState.alive && distP < detectRange) {
        if (this.chaseTimer <= 0 && this.spottedCooldown <= 0 && callbacks.onSpotted) {
          callbacks.onSpotted();
          this.spottedCooldown = 7.5;
        }
        this.chaseTimer = playerMoving ? 4.8 : 2.2;
      } else {
        this.chaseTimer = Math.max(0, this.chaseTimer - dt);
      }

      // 2) 이동 목표 결정: 추격 > 핑 수색 > 웨이포인트 순찰
      let goalX, goalZ, speed;
      if (this.chaseTimer > 0 && playerState.alive) {
        goalX = playerState.x;
        goalZ = playerState.z;
        speed = 3.25;
      } else if (this.investigatePos) {
        this.investigatePos.ttl -= dt;
        goalX = this.investigatePos.x;
        goalZ = this.investigatePos.z;
        speed = 2.65;
        if (this.investigatePos.ttl <= 0 || Math.hypot(goalX - this.x, goalZ - this.z) < 0.85) {
          this.investigatePos = null;
        }
      } else {
        const tgt = NAV_NODES[this.targetNode] || NAV_NODES[0];
        goalX = tgt.x;
        goalZ = tgt.z;
        speed = 2.30;
        if (Math.hypot(goalX - this.x, goalZ - this.z) < 0.55) {
          const prev = this.nodeIdx;
          this.nodeIdx = this.targetNode;
          const nbrs = NAV_NODES[this.nodeIdx].nbrs;
          const choices = nbrs.length > 1 ? nbrs.filter((n) => n !== prev) : nbrs;
          this.targetNode = choices[Math.floor(Math.random() * choices.length)];
        }
      }

      // 3) 부드러운 회전 및 이동
      const gx = goalX - this.x;
      const gz = goalZ - this.z;
      const gd = Math.hypot(gx, gz);
      let movedSpd = 0;
      if (gd > 0.12) {
        const desiredYaw = Math.atan2(gx, gz);
        let diff = desiredYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * Math.min(1, dt * 8.0);
        const step = Math.min(gd, speed * dt);
        this.x += (gx / gd) * step;
        this.z += (gz / gd) * step;
        movedSpd = speed;
      }

      // 4) 근접 포획 공격!
      if (playerState.alive && distP < 1.38 && this.attackCd <= 0) {
        this.attackCd = 1.65;
        this.attackAnim = 0.55;
        if (callbacks.onAttackHit) callbacks.onAttackHit(42);
      }

      this.model.position.set(this.x, 0, this.z);
      this.model.rotation.y = this.yaw;
      animateHorrorRby1(this.model, elapsed, movedSpd, this.attackAnim > 0);
    }
  };
  return ai;
}

// ★ 솔로 술래 연습용 AI 카멜레온 봇 4명 생성 (실제 3416호·복도 곳곳에 소품으로 숨어있고 25초마다 핑 발생!) ★
export function createSoloAiHiders(scene) {
  const bots = [];
  const spots = [
    { x: 1.15, z: 6.80, prop: "suitcase" },
    { x: 3.90, z: -3.20, prop: "barstool" },
    { x: 6.75, z: 6.60, prop: "trash_bin" },
    { x: 7.40, z: -1.10, prop: "extinguisher" },
    { x: 9.20, z: -9.80, prop: "orange_crate" },
    { x: 14.80, z: 18.20, prop: "amber_lamp" },
    { x: 12.10, z: 12.30, prop: "cardboard" }
  ];

  return {
    bots,
    spawn(count = 4) {
      this.clear();
      const shuffled = [...spots].sort(() => Math.random() - 0.5).slice(0, count);
      shuffled.forEach((sp, i) => {
        const mesh = createPropModel(sp.prop);
        mesh.position.set(sp.x, 0, sp.z);
        mesh.rotation.y = Math.random() * Math.PI * 2;
        scene.add(mesh);
        bots.push({
          id: `ai_hider_${i}`,
          name: `AI 카멜레온 #${i + 1}`,
          propId: sp.prop,
          x: sp.x,
          z: sp.z,
          hp: 100,
          alive: true,
          mesh
        });
      });
    },
    clear() {
      bots.forEach((b) => scene.remove(b.mesh));
      bots.length = 0;
    },
    revealScan(sx, sz, range = 9.0) {
      let found = 0;
      bots.forEach((b) => {
        if (!b.alive) return;
        if (Math.hypot(b.x - sx, b.z - sz) <= range) {
          if (b.mesh.userData.scanWire) b.mesh.userData.scanWire.visible = true;
          found++;
        }
      });
      return found;
    },
    hideScan() {
      bots.forEach((b) => {
        if (b.mesh.userData.scanWire) b.mesh.userData.scanWire.visible = false;
      });
    }
  };
}
