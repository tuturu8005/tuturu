import { PROP_CATALOG, createHorrorRby1Model, animateHorrorRby1, createPropModel } from "./horror-entities.js";
import { CABIN_34F, CABIN_1F, isInsideCabin34, isInsideCabin1F } from "./horror-elevator.js";

const NAV_34F = [
  /* 0  */ { x: 4.55, z: 4.95, nbrs: [1, 2, 5] },
  /* 1  */ { x: 2.20, z: 5.80, nbrs: [0, 2, 3] },
  /* 2  */ { x: 2.86, z: 0.90, nbrs: [0, 1, 3, 4] },
  /* 3  */ { x: 0.95, z: 0.50, nbrs: [1, 2, 4] },
  /* 4  */ { x: 2.75, z: -2.10, nbrs: [2, 3, 7] },
  /* 5  */ { x: 6.90, z: 4.95, nbrs: [0, 6, 8] },
  /* 6  */ { x: 6.25, z: 6.45, nbrs: [5] },
  /* 7  */ { x: 6.85, z: -1.80, nbrs: [4, 15] },
  /* 8  */ { x: 9.49, z: 5.00, nbrs: [5, 9, 10] },
  /* 9  */ { x: 9.49, z: -9.50, nbrs: [8, 13] },
  /* 10 */ { x: 9.49, z: 11.40, nbrs: [8, 11, 14] },
  /* 11 */ { x: 9.49, z: 19.80, nbrs: [10, 12] },
  /* 12 */ { x: 13.80, z: 18.20, nbrs: [11] }, // 34F 엘베 홀 1호기 앞!
  /* 13 */ { x: 9.49, z: -22.80, nbrs: [9] },
  /* 14 */ { x: 12.60, z: 11.40, nbrs: [10] },
  /* 15 */ { x: 7.05, z: 1.50, nbrs: [7] }
];

const NAV_1F = [
  /* 0 */ { x: 115.65, z: 1.40, nbrs: [1, 2] }, // 1F 엘베 6호기 앞!
  /* 1 */ { x: 106.50, z: 0.00, nbrs: [0] },    // 1F 폭포 트리 쪽
  /* 2 */ { x: 125.00, z: 0.00, nbrs: [0, 3, 4, 5] }, // 1F 로비 포탈
  /* 3 */ { x: 133.20, z: -10.50, nbrs: [2] },  // 델리카한스·채율 북측
  /* 4 */ { x: 133.40, z: 12.00, nbrs: [2, 6] }, // 트리·프론트
  /* 5 */ { x: 135.50, z: 0.00, nbrs: [2, 4] }, // 정문 회전문 앞
  /* 6 */ { x: 133.40, z: 32.00, nbrs: [4, 7] }, // 남측 아케이드 중반
  /* 7 */ { x: 133.40, z: 47.00, nbrs: [6] }     // 남측 아케이드 끝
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
    floor: 34,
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
    elevCd: 0,
    model,

    spawn(x = 4.55, z = 4.95) {
      this.active = true;
      this.floor = x > 80 ? 1 : 34;
      this.x = x;
      this.z = z;
      this.nodeIdx = 0;
      this.targetNode = this.floor === 34 ? 5 : 2;
      this.chaseTimer = 0;
      this.investigatePos = null;
      this.attackCd = 0;
      this.attackAnim = 0;
      this.elevCd = 0;
      this.model.position.set(x, 0, z);
      this.model.visible = true;
    },

    despawn() {
      this.active = false;
      this.model.visible = false;
    },

    alertPing(px, pz) {
      if (!this.active) return;
      this.investigatePos = { x: px, z: pz, floor: px > 80 ? 1 : 34, ttl: 12.0 };
    },

    update(dt, elapsed, playerState, elevCtrl, callbacks) {
      if (!this.active) return;
      this.attackCd = Math.max(0, this.attackCd - dt);
      this.attackAnim = Math.max(0, this.attackAnim - dt);
      this.spottedCooldown = Math.max(0, this.spottedCooldown - dt);
      this.elevCd = Math.max(0, this.elevCd - dt);

      const playerFloor = playerState.x > 80 ? 1 : 34;
      const sameFloor = playerFloor === this.floor;
      const elevSt = elevCtrl ? elevCtrl.getState() : null;

      // ★ 1) AI 공포 RB-Y1도 엘리베이터가 자기 층에 도착·탑승 완료되면 층 이동! ★
      const aiInCab34 = this.floor === 34 && isInsideCabin34(this.x, this.z);
      const aiInCab1F = this.floor === 1 && isInsideCabin1F(this.x, this.z);
      if (elevSt && elevSt.phase === "DOOR_OPEN") {
        if (aiInCab34 && elevSt.floor === 1) {
          this.floor = 1;
          this.x = CABIN_1F.x; this.z = CABIN_1F.z;
          this.nodeIdx = 0; this.targetNode = 2;
          if (callbacks.onAiChangedFloor) callbacks.onAiChangedFloor(1);
        } else if (aiInCab1F && elevSt.floor === 34) {
          this.floor = 34;
          this.x = CABIN_34F.x; this.z = CABIN_34F.z;
          this.nodeIdx = 12; this.targetNode = 11;
          if (callbacks.onAiChangedFloor) callbacks.onAiChangedFloor(34);
        }
      }

      const dxP = playerState.x - this.x;
      const dzP = playerState.z - this.z;
      const distP = sameFloor ? Math.hypot(dxP, dzP) : 999;

      // 플레이어와 같은 층일 때만 모델 표시 (엘베 동승 중에도 보임!)
      this.model.visible = sameFloor;

      const playerMoving = playerState.moving && !playerState.locked;
      const detectRange = playerMoving ? 10.5 : (playerState.morphed ? 2.15 : 8.5);
      if (sameFloor && playerState.alive && distP < detectRange) {
        if (this.chaseTimer <= 0 && this.spottedCooldown <= 0 && callbacks.onSpotted) {
          callbacks.onSpotted();
          this.spottedCooldown = 7.5;
        }
        this.chaseTimer = playerMoving ? 5.0 : 2.3;
      } else {
        this.chaseTimer = Math.max(0, this.chaseTimer - dt);
      }

      // ★ 2) 플레이어가 다른 층(1F↔34F)으로 도망쳤으면 AI가 실제로 엘리베이터를 타고 추적! ★
      let goalX, goalZ, speed;
      if (!sameFloor && playerState.alive && elevCtrl && elevSt) {
        const cab = this.floor === 34 ? CABIN_34F : CABIN_1F;
        const waitX = this.floor === 34 ? 12.64 : 115.65;
        const waitZ = this.floor === 34 ? 17.10 : 2.30;
        const inMyCab = this.floor === 34 ? aiInCab34 : aiInCab1F;

        if (inMyCab) {
          goalX = cab.x; goalZ = cab.z; speed = 1.6;
          if (elevSt.phase === "DOOR_OPEN" && elevSt.floor === this.floor && !elevSt.pendingFloor && this.elevCd <= 0) {
            this.elevCd = 4.0;
            elevCtrl.requestFloorInside(playerFloor);
          }
        } else if (elevSt.phase === "DOOR_OPEN" && elevSt.floor === this.floor) {
          goalX = cab.x; goalZ = cab.z; speed = 2.85;
        } else {
          goalX = waitX; goalZ = waitZ; speed = 2.70;
          if (Math.hypot(waitX - this.x, waitZ - this.z) < 1.2 && elevSt.phase !== "MOVING" && this.elevCd <= 0) {
            this.elevCd = 5.0;
            elevCtrl.requestCallFromHall(this.floor, "공포 RB-Y1");
          }
        }
      } else if (this.chaseTimer > 0 && playerState.alive && sameFloor) {
        goalX = playerState.x; goalZ = playerState.z; speed = 3.20;
      } else if (this.investigatePos && this.investigatePos.floor === this.floor) {
        this.investigatePos.ttl -= dt;
        goalX = this.investigatePos.x; goalZ = this.investigatePos.z; speed = 2.65;
        if (this.investigatePos.ttl <= 0 || Math.hypot(goalX - this.x, goalZ - this.z) < 0.85) {
          this.investigatePos = null;
        }
      } else {
        const nav = this.floor === 34 ? NAV_34F : NAV_1F;
        const tgt = nav[this.targetNode] || nav[0];
        goalX = tgt.x; goalZ = tgt.z; speed = 2.35;
        if (Math.hypot(goalX - this.x, goalZ - this.z) < 0.65) {
          const prev = this.nodeIdx;
          this.nodeIdx = this.targetNode;
          const nbrs = nav[this.nodeIdx].nbrs;
          const choices = nbrs.length > 1 ? nbrs.filter((n) => n !== prev) : nbrs;
          this.targetNode = choices[Math.floor(Math.random() * choices.length)];
        }
      }

      const gx = goalX - this.x, gz = goalZ - this.z;
      const gd = Math.hypot(gx, gz);
      let movedSpd = 0;
      if (gd > 0.14) {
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

      if (sameFloor && playerState.alive && distP < 1.38 && this.attackCd <= 0) {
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

// ★ 솔로 술래 연습용 AI 카멜레온 봇 (34F + 1F 랜덤 위치 & 랜덤 소품!) ★
export function createSoloAiHiders(scene) {
  const bots = [];
  const spots34 = [
    { x: 1.15, z: 6.80 }, { x: 3.90, z: -3.20 }, { x: 6.75, z: 6.60 },
    { x: 7.40, z: -1.10 }, { x: 9.20, z: -9.80 }, { x: 14.80, z: 18.20 },
    { x: 12.10, z: 12.30 }, { x: 9.30, z: 35.20 }
  ];
  const spots1F = [
    { x: 105.5, z: 1.8 }, { x: 128.2, z: -9.5 }, { x: 135.4, z: 6.8 }, { x: 131.5, z: 34.0 }
  ];

  return {
    bots,
    spawn(count = 5, include1F = true) {
      this.clear();
      const pool = include1F
        ? [...spots34.map((s) => ({ ...s, floor: 34 })), ...spots1F.map((s) => ({ ...s, floor: 1 }))]
        : spots34.map((s) => ({ ...s, floor: 34 }));
      const picked = pool.sort(() => Math.random() - 0.5).slice(0, count);
      picked.forEach((sp, i) => {
        const propDef = PROP_CATALOG[Math.floor(Math.random() * PROP_CATALOG.length)];
        const mesh = createPropModel(propDef.id);
        mesh.position.set(sp.x, 0, sp.z);
        mesh.rotation.y = Math.random() * Math.PI * 2;
        scene.add(mesh);
        bots.push({
          id: `ai_hider_${i}`,
          name: `AI 카멜레온 #${i + 1}`,
          floor: sp.floor,
          propId: propDef.id,
          x: sp.x,
          z: sp.z,
          hp: propDef.hp,
          alive: true,
          mesh
        });
      });
    },
    clear() {
      bots.forEach((b) => scene.remove(b.mesh));
      bots.length = 0;
    },
    syncVisibility(on1F) {
      bots.forEach((b) => { b.mesh.visible = b.alive && ((b.floor === 1) === on1F); });
    },
    checkScanCount(sx, sz, floorNum, range = 6.5) {
      let found = 0;
      bots.forEach((b) => {
        if (!b.alive || b.floor !== floorNum) return;
        if (Math.hypot(b.x - sx, b.z - sz) <= range) {
          // 1.5초 미세 글리치 점멸 (정확한 월핵 X -> 잠깐 틱! 떨림!)
          b.mesh.rotation.y += 0.22;
          if (b.mesh.userData.scanWire) b.mesh.userData.scanWire.visible = true;
          setTimeout(() => { if (b.mesh.userData.scanWire) b.mesh.userData.scanWire.visible = false; }, 1400);
          found++;
        }
      });
      return found;
    }
  };
}
