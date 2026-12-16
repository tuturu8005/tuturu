import { createParadoxAvatar, animateParadoxAvatar } from "./paradox-timeloop.js?v=1";

const AI_ROUTES = [
  [ { x: 4.45, z: 4.95 }, { x: 2.35, z: 5.55 }, { x: 2.80, z: 2.45 }, { x: 2.85, z: -2.10 }, { x: 4.40, z: 0.90 }, { x: 6.90, z: 4.95 } ],
  [ { x: 4.45, z: 4.95 }, { x: 6.95, z: 4.95 }, { x: 9.48, z: 5.00 }, { x: 9.48, z: 12.0 }, { x: 9.48, z: 19.4 }, { x: 13.6, z: 19.4 } ],
  [ { x: 4.45, z: 4.95 }, { x: 1.50, z: 4.10 }, { x: 2.65, z: -2.30 }, { x: 6.85, z: -1.60 }, { x: 2.65, z: -2.10 }, { x: 3.10, z: 3.80 } ],
  [ { x: 4.45, z: 4.95 }, { x: 6.95, z: 4.95 }, { x: 9.48, z: 5.00 }, { x: 9.48, z: -8.50 }, { x: 9.48, z: 4.95 }, { x: 2.95, z: 4.95 } ]
];

const PIECE_CYCLE = ["hp", "timer", "nick"];

export function createSoloParadoxRival(scene) {
  const mesh = createParadoxAvatar({ colorHex: 0xf43f5e, isGhost: false });
  mesh.visible = false;
  scene.add(mesh);

  const ai = {
    active: false,
    nick: "AI 패러독스",
    score: 0,
    hp: 100,
    x: 4.45,
    y: 0,
    z: 4.95,
    yaw: Math.PI,
    pitch: -0.04,
    walkPhase: 0,
    routeIdx: 0,
    wpIdx: 1,
    throwCd: 3.4,
    hackCd: 12.0,
    frames: [],
    events: [],
    lastRecT: -1,
    mesh,

    startLoop(loopNum) {
      this.active = true;
      this.x = 4.45;
      this.y = 0;
      this.z = 4.95;
      this.yaw = Math.PI;
      this.hp = 100;
      this.routeIdx = (loopNum - 1) % AI_ROUTES.length;
      this.wpIdx = 1;
      this.throwCd = 3.2;
      this.hackCd = loopNum >= 2 ? 9.5 : 15.0;
      this.frames = [];
      this.events = [];
      this.lastRecT = -1;
      this.mesh.position.set(this.x, 0, this.z);
      this.mesh.visible = true;
    },

    stop() {
      this.active = false;
      this.mesh.visible = false;
    },

    exportRecording() {
      return { frames: this.frames, events: this.events };
    },

    update(dt, elapsed, loopSec, camFloor1F, playerPos, callbacks) {
      if (!this.active) return;
      this.throwCd = Math.max(0, this.throwCd - dt);
      this.hackCd = Math.max(0, this.hackCd - dt);

      // 1) 이동 (웨이포인트 순찰 + 플레이어가 가까우면 살짝 선회하며 조준)
      const route = AI_ROUTES[this.routeIdx];
      const wp = route[this.wpIdx] || route[0];
      const gx = wp.x - this.x, gz = wp.z - this.z;
      const gd = Math.hypot(gx, gz);
      const speed = 2.85;
      let moved = false;
      if (gd < 0.55) {
        this.wpIdx = (this.wpIdx + 1) % route.length;
      } else {
        const step = Math.min(gd, speed * dt);
        this.x += (gx / gd) * step;
        this.z += (gz / gd) * step;
        moved = true;
      }

      // 플레이어가 같은 층 12m 이내면 플레이어를 향해 고개를 돌리고 HUD를 뜯어 던짐!
      const sameFlPlayer = (playerPos.x > 80) === (this.x > 80);
      const dxP = playerPos.x - this.x, dzP = playerPos.z - this.z;
      const distP = sameFlPlayer ? Math.hypot(dxP, dzP) : 999;

      let targetYaw = moved ? Math.atan2(-gx, -gz) : this.yaw;
      if (distP < 12.5) targetYaw = Math.atan2(-dxP, -dzP);

      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 8.0);
      if (moved) this.walkPhase += dt * 10.5;

      // 2) AI 타임루프 녹화 (다음 루프에 AI 과거 잔상 클론으로 소환!)
      if (loopSec - this.lastRecT >= 0.14 || this.frames.length === 0) {
        this.lastRecT = loopSec;
        this.frames.push([+loopSec.toFixed(2), +this.x.toFixed(2), +this.y.toFixed(2), +this.z.toFixed(2), +this.yaw.toFixed(2)]);
      }

      // 3) AI HUD 투척 (과거 기록에도 남아서 다음 루프 AI 잔상도 똑같이 던짐!)
      if (distP < 11.5 && this.throwCd <= 0) {
        this.throwCd = 4.6 + Math.random() * 1.8;
        const pieceId = PIECE_CYCLE[Math.floor(Math.random() * PIECE_CYCLE.length)];
        const inv = 1 / Math.max(0.1, distP);
        const dirX = dxP * inv;
        const dirY = ((playerPos.y + 1.1) - 1.35) * inv;
        const dirZ = dzP * inv;
        const ev = { t: +loopSec.toFixed(2), type: "throw", pieceId, dx: +dirX.toFixed(3), dy: +dirY.toFixed(3), dz: +dirZ.toFixed(3) };
        this.events.push(ev);
        if (callbacks.onAiThrow) callbacks.onAiThrow(this, pieceId, dirX, dirY, dirZ);
      }

      // 4) AI 관제실 해킹 (가끔 전체 정전 or RB-Y1 투입!)
      if (this.hackCd <= 0) {
        this.hackCd = 16.0;
        if (callbacks.onAiHack) callbacks.onAiHack(Math.random() < 0.55 ? "blackout" : "rby1");
      }

      const sameFlCam = (this.x > 80) === camFloor1F;
      this.mesh.visible = sameFlCam;
      if (sameFlCam) {
        this.mesh.position.set(this.x, this.y, this.z);
        this.mesh.rotation.y = this.yaw;
        animateParadoxAvatar(this.mesh, this.walkPhase, moved, elapsed);
      }
    }
  };

  return ai;
}
