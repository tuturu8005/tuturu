(function (global) {
  'use strict';

  const AI_CAST = [
    { name: '힘조절실패', avatar: 1, bias: 0.14, delay: 0.24, panicRate: 0.08 },
    { name: '덜렁이배달', avatar: 2, bias: -0.1, delay: 0.34, panicRate: 0.11 },
    { name: '쫄보허당', avatar: 3, bias: 0.06, delay: 0.28, panicRate: 0.09 }
  ];

  const SHOUTS = ['😱 어어어!', '🙏 살살!', '🤣 내탓아님', '💦 손미끄러!', '🔥 가즈아!'];

  function createBots(count, excludeAvatar) {
    const pool = AI_CAST.filter(function (c) { return c.avatar !== excludeAvatar; });
    const bots = [];
    for (let i = 0; i < count; i++) {
      const c = pool[i % pool.length];
      // First bot always balances opposite of player (Right side)
      const side = i === 0 ? 'R' : (i % 2 === 1 ? 'L' : 'R');
      bots.push({
        id: 'bot_' + i,
        name: c.name,
        avatar: c.avatar,
        side: side,
        holding: false,
        shout: '',
        shoutTimer: 0,
        bias: c.bias,
        delay: c.delay,
        panicRate: c.panicRate,
        thinkTimer: 0.2 + Math.random() * 0.2,
        panicTimer: 0
      });
    }
    return bots;
  }

  function stepBots(bots, world, dt, onShout) {
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i];
      if (b.shoutTimer > 0) b.shoutTimer = Math.max(0, b.shoutTimer - dt);
      if (b.panicTimer > 0) {
        b.panicTimer = Math.max(0, b.panicTimer - dt);
        continue;
      }

      b.thinkTimer -= dt;
      if (b.thinkTimer > 0) continue;
      b.thinkTimer = b.delay + Math.random() * 0.18;

      // Occasional hilarious overreaction panic!
      if (Math.abs(world.angle) > 0.26 && Math.random() < b.panicRate) {
        b.holding = !b.holding;
        b.panicTimer = 0.55;
        b.shout = SHOUTS[Math.floor(Math.random() * SHOUTS.length)];
        b.shoutTimer = 1.6;
        if (onShout) onShout(b);
        continue;
      }

      // Otherwise genuinely try to help keep the tray level (with slight human imperfection)
      const targetAngle = world.angle + b.bias;
      if (b.side === 'R') {
        b.holding = targetAngle > 0.04;
      } else {
        b.holding = targetAngle < -0.04;
      }

      if (world.event && Math.random() < 0.12 && b.shoutTimer <= 0) {
        b.shout = world.event.type === 'cat' ? '🐱 뚱냥이 비켜!' : '😱 어어어!';
        b.shoutTimer = 1.5;
        if (onShout) onShout(b);
      }
    }
  }

  global.CoopAI = {
    createBots: createBots,
    stepBots: stepBots
  };
})(window);
