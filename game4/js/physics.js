(function (global) {
  'use strict';

  const FIXED_DT = 1 / 120;
  const GRAVITY = 1280;
  const RESTITUTION = 0.22;
  const WALL_RESTITUTION = 0.28;
  const LINEAR_DAMP = 0.996;
  const ANGULAR_DAMP = 0.985;
  const POSITION_ITERS = 7;

  function createWorld(width, height, dangerY) {
    let nextId = 1;
    let accumulator = 0;

    const world = {
      width: width,
      height: height,
      dangerY: dangerY,
      bodies: [],
      onMerge: null,
      onCollision: null,

      reset: function () {
        this.bodies = [];
        nextId = 1;
        accumulator = 0;
      },

      addBody: function (x, y, tier, radius, vx, vy) {
        const clampedX = Math.max(radius + 2, Math.min(this.width - radius - 2, x));
        const mass = radius * radius * 0.01;
        const body = {
          id: nextId++,
          x: clampedX,
          y: y,
          vx: vx || 0,
          vy: vy || 0,
          angle: (Math.random() - 0.5) * 0.35,
          angVel: (Math.random() - 0.5) * 0.6,
          tier: tier,
          r: radius,
          mass: mass,
          invMass: 1 / mass,
          age: 0,
          hasCollided: false,
          mergeLock: false,
          scaleAnim: 0.78,
          flashTimer: 0
        };
        this.bodies.push(body);
        return body;
      },

      step: function (dt) {
        const clamped = Math.min(dt, 0.05);
        accumulator += clamped;
        let subSteps = 0;
        while (accumulator >= FIXED_DT && subSteps < 8) {
          this._integrate(FIXED_DT);
          this._resolveCollisions();
          accumulator -= FIXED_DT;
          subSteps += 1;
        }
      },

      _integrate: function (dt) {
        const list = this.bodies;
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          b.age += dt;
          if (b.scaleAnim < 1) {
            b.scaleAnim = Math.min(1, b.scaleAnim + dt * 6.5);
          }
          if (b.flashTimer > 0) {
            b.flashTimer = Math.max(0, b.flashTimer - dt);
          }

          b.vy += GRAVITY * dt;
          b.vx *= LINEAR_DAMP;
          b.vy *= LINEAR_DAMP;
          b.angVel *= ANGULAR_DAMP;

          // Subtle micro-jitter sleep clamp near resting state
          if (Math.abs(b.vx) < 2.2 && Math.abs(b.vy) < 2.2 && b.hasCollided) {
            b.vx *= 0.9;
            b.angVel *= 0.85;
          }

          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.angle += b.angVel * dt;

          // Wall constraints
          if (b.x - b.r < 0) {
            b.x = b.r;
            if (b.vx < 0) b.vx = -b.vx * WALL_RESTITUTION;
            b.angVel += b.vy * 0.002;
          } else if (b.x + b.r > this.width) {
            b.x = this.width - b.r;
            if (b.vx > 0) b.vx = -b.vx * WALL_RESTITUTION;
            b.angVel -= b.vy * 0.002;
          }

          // Floor constraint
          if (b.y + b.r > this.height) {
            const impact = Math.abs(b.vy);
            b.y = this.height - b.r;
            if (b.vy > 0) {
              b.vy = -b.vy * RESTITUTION;
              if (Math.abs(b.vy) < 28) b.vy = 0;
            }
            b.vx *= 0.94;
            b.angVel = b.vx / Math.max(12, b.r);
            if (!b.hasCollided && impact > 90 && this.onCollision) {
              this.onCollision(impact);
            }
            b.hasCollided = true;
          }
        }
      },

      _resolveCollisions: function () {
        const list = this.bodies;
        const mergePairs = [];

        for (let iter = 0; iter < POSITION_ITERS; iter++) {
          const n = list.length;
          for (let i = 0; i < n; i++) {
            const a = list[i];
            if (a.mergeLock) continue;
            for (let j = i + 1; j < n; j++) {
              const b = list[j];
              if (b.mergeLock) continue;

              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const minDist = a.r + b.r;
              const distSq = dx * dx + dy * dy;

              if (distSq < minDist * minDist) {
                // Same-tier merge detection (check on first iteration only)
                if (iter === 0 && a.tier === b.tier) {
                  a.mergeLock = true;
                  b.mergeLock = true;
                  mergePairs.push([a, b]);
                  continue;
                }

                const dist = Math.sqrt(distSq) || 0.0001;
                const nx = dx / dist;
                const ny = dy / dist;
                const overlap = minDist - dist;

                // Positional separation proportional to inverse mass
                const totalInvMass = a.invMass + b.invMass;
                const correction = (overlap / totalInvMass) * 0.88;
                a.x -= nx * correction * a.invMass;
                a.y -= ny * correction * a.invMass;
                b.x += nx * correction * b.invMass;
                b.y += ny * correction * b.invMass;

                // Velocity impulse only on first solver iteration
                if (iter === 0) {
                  const rvx = b.vx - a.vx;
                  const rvy = b.vy - a.vy;
                  const velAlongNormal = rvx * nx + rvy * ny;

                  if (velAlongNormal < 0) {
                    const impulse = -(1 + RESTITUTION) * velAlongNormal / totalInvMass;
                    const ix = impulse * nx;
                    const iy = impulse * ny;
                    a.vx -= ix * a.invMass;
                    a.vy -= iy * a.invMass;
                    b.vx += ix * b.invMass;
                    b.vy += iy * b.invMass;

                    // Tangential rolling friction
                    const tx = -ny;
                    const ty = nx;
                    const vt = rvx * tx + rvy * ty;
                    const frictionImpulse = -vt * 0.16 / totalInvMass;
                    a.vx -= frictionImpulse * tx * a.invMass;
                    a.vy -= frictionImpulse * ty * a.invMass;
                    b.vx += frictionImpulse * tx * b.invMass;
                    b.vy += frictionImpulse * ty * b.invMass;

                    a.angVel -= vt * 0.0045;
                    b.angVel += vt * 0.0045;

                    const impactSpeed = -velAlongNormal;
                    if ((!a.hasCollided || !b.hasCollided) && impactSpeed > 110 && this.onCollision) {
                      this.onCollision(impactSpeed);
                    }
                  }
                  a.hasCollided = true;
                  b.hasCollided = true;
                }
              }
            }
          }

          // Re-clamp walls & floor inside solver to keep boundaries rock-solid
          for (let i = 0; i < n; i++) {
            const b = list[i];
            if (b.x - b.r < 0) b.x = b.r;
            else if (b.x + b.r > this.width) b.x = this.width - b.r;
            if (b.y + b.r > this.height) b.y = this.height - b.r;
          }
        }

        // Execute queued merges cleanly after solver loop
        if (mergePairs.length > 0) {
          const removeIds = new Set();
          for (let k = 0; k < mergePairs.length; k++) {
            removeIds.add(mergePairs[k][0].id);
            removeIds.add(mergePairs[k][1].id);
          }
          this.bodies = this.bodies.filter(function (item) {
            return !removeIds.has(item.id);
          });

          for (let k = 0; k < mergePairs.length; k++) {
            const pairA = mergePairs[k][0];
            const pairB = mergePairs[k][1];
            const mx = (pairA.x + pairB.x) * 0.5;
            const my = (pairA.y + pairB.y) * 0.5;
            if (this.onMerge) {
              this.onMerge(pairA.tier, mx, my, pairA, pairB);
            }
          }
        }
      },

      getDangerBodies: function () {
        const offending = [];
        for (let i = 0; i < this.bodies.length; i++) {
          const b = this.bodies[i];
          if ((b.hasCollided || b.age > 0.9) && (b.y - b.r < this.dangerY)) {
            offending.push(b);
          }
        }
        return offending;
      },

      nudgeNeighbors: function (cx, cy, radius, strength) {
        for (let i = 0; i < this.bodies.length; i++) {
          const b = this.bodies[i];
          const dx = b.x - cx;
          const dy = b.y - cy;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d > 1 && d < radius) {
            const push = (1 - d / radius) * strength;
            b.vx += (dx / d) * push;
            b.vy += (dy / d) * push - 20;
          }
        }
      }
    };

    return world;
  }

  global.ToastPhysics = {
    createWorld: createWorld
  };
})(window);
