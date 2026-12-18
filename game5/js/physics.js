(function (global) {
  'use strict';

  const STAGE_W = 360;
  const STAGE_H = 490;
  const TRAY_HALF_W = 112;
  const TARGET_DIST = 100;
  const MATCH_DURATION = 60;
  const MAX_TILT = 0.72;

  function createWorld() {
    const cargoDefs = global.CoopAssets.cargoDefs;
    const Chaos = global.CoopChaos;

    const world = {
      stageW: STAGE_W,
      stageH: STAGE_H,
      trayHalfW: TRAY_HALF_W,
      matchDuration: MATCH_DURATION,
      angle: 0,
      angVel: 0,
      leftLift: 0.45,
      rightLift: 0.45,
      distance: 0,
      timeLeft: MATCH_DURATION,
      scrollX: 0,
      damageCost: 0,
      score: 0,
      items: [],
      falling: [],
      receipt: [],
      event: null,
      nextEventIn: 4.5,
      shakeTimer: 0,
      syncBurst: 0,
      finished: false,
      success: false,
      endReason: '',
      lastLog: '',
      blameStats: {},

      reset: function (participants) {
        this.angle = 0;
        this.angVel = 0;
        this.leftLift = 0.45;
        this.rightLift = 0.45;
        this.distance = 0;
        this.timeLeft = MATCH_DURATION;
        this.scrollX = 0;
        this.damageCost = 0;
        this.score = 0;
        this.falling = [];
        this.receipt = [];
        this.event = null;
        this.nextEventIn = 4.2;
        this.shakeTimer = 0;
        this.syncBurst = 0;
        this.finished = false;
        this.success = false;
        this.endReason = '';
        this.lastLog = '';
        this.blameStats = {};

        (participants || []).forEach(function (p) {
          world.blameStats[p.id] = { id: p.id, name: p.name, avatar: p.avatar, side: p.side, chaos: 0, steady: 0 };
        });

        const slots = [-72, -24, 24, 72];
        this.items = cargoDefs.map(function (def, idx) {
          return {
            uid: idx,
            id: def.id,
            name: def.name,
            price: def.price,
            size: def.size,
            mass: def.mass,
            dropMsg: def.dropMsg,
            x: slots[idx],
            vx: 0,
            alive: true
          };
        });
      },

      ensureStat: function (p) {
        if (!this.blameStats[p.id]) {
          this.blameStats[p.id] = { id: p.id, name: p.name, avatar: p.avatar, side: p.side, chaos: 0, steady: 0 };
        }
        this.blameStats[p.id].name = p.name;
        this.blameStats[p.id].side = p.side;
      },

      computeScore: function (aliveCount) {
        const distPts = Math.round(this.distance * 15);
        const cargoPts = aliveCount * 500;
        const timePts = this.success ? Math.round(this.timeLeft * 25) : 0;
        const penalty = Math.round(this.damageCost * 0.01);
        return Math.max(0, Math.min(100000, distPts + cargoPts + timePts - penalty));
      },

      step: function (dt, participants, callbacks) {
        const c = Math.min(dt, 0.05);
        if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - c);

        for (let i = this.falling.length - 1; i >= 0; i--) {
          const f = this.falling[i];
          f.vy += 860 * c;
          f.x += f.vx * c;
          f.y += f.vy * c;
          f.rot += f.vrot * c;
          f.life -= c;
          if (f.life <= 0) this.falling.splice(i, 1);
        }

        if (this.finished) return;
        this.timeLeft = Math.max(0, this.timeLeft - c);

        let leftSum = 0; let leftCount = 0;
        let rightSum = 0; let rightCount = 0;
        const bananaVictim = this.event && this.event.type === 'banana' ? this.event.victimId : '';

        for (let i = 0; i < participants.length; i++) {
          const p = participants[i];
          this.ensureStat(p);
          const force = p.id === bananaVictim ? 1.35 : (p.holding ? 1.0 : 0.0);
          if (p.side === 'L') { leftSum += force; leftCount += 1; }
          else { rightSum += force; rightCount += 1; }

          if (Math.abs(this.angle) < 0.16) this.blameStats[p.id].steady += c * 10;
          else if ((this.angle > 0.2 && p.side === 'L' && p.holding) || (this.angle < -0.2 && p.side === 'R' && p.holding)) {
            this.blameStats[p.id].chaos += c * 22;
          }
        }

        const targetL = leftCount > 0 ? leftSum / leftCount : 0.45;
        const targetR = rightCount > 0 ? rightSum / rightCount : 0.45;
        this.leftLift += (targetL - this.leftLift) * Math.min(1, c * 8.5);
        this.rightLift += (targetR - this.rightLift) * Math.min(1, c * 8.5);

        if (this.event) {
          this.event.timer -= c;
          if (this.event.timer <= 0) this.event = null;
        } else {
          this.nextEventIn -= c;
          if (this.nextEventIn <= 0) {
            this.event = Chaos.pickDisaster(participants);
            this.nextEventIn = 5.4 + Math.random() * 2.2;
            if (callbacks && callbacks.onEvent) callbacks.onEvent(this.event);
          }
        }

        let torque = (this.leftLift - this.rightLift) * 4.9;
        for (let i = 0; i < this.items.length; i++) {
          const it = this.items[i];
          if (it.alive) torque += (it.x / TRAY_HALF_W) * it.mass * 0.92;
        }
        if (this.event) {
          if (this.event.type === 'cat') torque += this.event.dir * 1.45;
          if (this.event.type === 'bee') torque += Math.sin(performance.now() * 0.032) * 1.65;
        }

        torque -= this.angle * 1.6;
        this.angVel += torque * c;
        this.angVel *= Math.pow(0.18, c);
        this.angle = Math.max(-MAX_TILT, Math.min(MAX_TILT, this.angle + this.angVel * c));

        const tiltRatio = Math.abs(this.angle) / MAX_TILT;
        const levelFactor = Math.max(0.28, 1.15 - tiltRatio * 1.1);
        this.syncBurst = tiltRatio < 0.2 ? Math.min(1, this.syncBurst + c * 2) : Math.max(0, this.syncBurst - c * 3);
        const speed = (3.4 + this.syncBurst * 1.1) * levelFactor;
        this.distance = Math.min(TARGET_DIST, this.distance + speed * c);
        this.scrollX += speed * 42 * c;

        const windForce = this.event && this.event.type === 'wind' ? this.event.dir * 82 : 0;
        let aliveCount = 0;

        for (let i = 0; i < this.items.length; i++) {
          const it = this.items[i];
          if (!it.alive) continue;
          it.vx += (Math.sin(this.angle) * 280 + windForce) * c;
          it.vx *= Math.pow(0.26, c);
          it.x += it.vx * c;

          if (Math.abs(it.x) > TRAY_HALF_W + 6) {
            it.alive = false;
            const fallDir = it.x > 0 ? 1 : -1;
            const culprit = Chaos.findCulprit(this, participants, fallDir);
            const reason = culprit === '난입한 뚱냥이'
              ? '🐱 뚱냥이 무게에 ' + it.name + ' ' + it.dropMsg
              : '💥 [' + culprit + '] 과잉 들기! ' + it.name + ' ' + it.dropMsg;
            this.lastLog = reason;
            this.damageCost += it.price;
            this.shakeTimer = 0.28;
            this.receipt.push({ name: it.name, price: it.price, dropMsg: it.dropMsg, culprit: culprit });
            this.falling.push({
              id: it.id,
              size: it.size,
              x: STAGE_W / 2 + Math.cos(this.angle) * it.x,
              y: 268 + Math.sin(this.angle) * it.x - 16,
              vx: fallDir * (95 + Math.random() * 55),
              vy: -135,
              rot: this.angle,
              vrot: fallDir * 6.5,
              life: 1.4
            });
            if (callbacks && callbacks.onDrop) callbacks.onDrop(it, reason);
          } else {
            aliveCount += 1;
          }
        }

        for (let i = 0; i < this.items.length; i++) {
          const a = this.items[i];
          if (!a.alive) continue;
          for (let j = i + 1; j < this.items.length; j++) {
            const b = this.items[j];
            if (!b.alive) continue;
            const minGap = (a.size + b.size) * 0.42;
            const dx = b.x - a.x;
            if (Math.abs(dx) < minGap) {
              const push = (minGap - Math.abs(dx)) * 0.5 * (dx >= 0 ? 1 : -1);
              a.x -= push;
              b.x += push;
            }
          }
        }

        this.score = this.computeScore(aliveCount);

        if (aliveCount === 0) {
          this.finished = true;
          this.success = false;
          this.endReason = '전 품목 박살!';
          if (callbacks && callbacks.onFinish) callbacks.onFinish(false);
        } else if (this.distance >= TARGET_DIST) {
          this.finished = true;
          this.success = true;
          this.score = this.computeScore(aliveCount);
          this.endReason = '배달 완료!';
          if (callbacks && callbacks.onFinish) callbacks.onFinish(true);
        } else if (this.timeLeft <= 0) {
          this.finished = true;
          this.success = false;
          this.endReason = '배달 시간 초과!';
          if (callbacks && callbacks.onFinish) callbacks.onFinish(false);
        }
      },

      exportSnapshot: function (ts) { return Chaos.exportSnapshot(this, ts); },
      applySnapshot: function (snap, cb, imm) { Chaos.applySnapshot(this, snap, cb, imm); }
    };

    world.reset([]);
    return world;
  }

  global.CoopPhysics = { create: createWorld, STAGE_W: STAGE_W, STAGE_H: STAGE_H, MATCH_DURATION: MATCH_DURATION };
})(window);
