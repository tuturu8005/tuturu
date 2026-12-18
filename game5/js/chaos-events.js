(function (global) {
  'use strict';

  function pickDisaster(participants) {
    const types = ['cat', 'wind', 'banana', 'bee'];
    const type = types[Math.floor(Math.random() * types.length)];
    const dir = Math.random() < 0.5 ? -1 : 1;

    if (type === 'cat') {
      return { type: 'cat', dir: dir, timer: 3.6, maxTimer: 3.6, label: '🐱 길고양이 뚱냥이 쟁반 난입!' };
    }
    if (type === 'wind') {
      const arrow = dir > 0 ? '➡️' : '⬅️';
      return { type: 'wind', dir: dir, timer: 3.4, maxTimer: 3.4, label: '💨 돌풍 경보! 바람 ' + arrow };
    }
    if (type === 'banana' && participants && participants.length > 0) {
      const v = participants[Math.floor(Math.random() * participants.length)];
      return { type: 'banana', dir: dir, victimId: v.id, timer: 1.9, maxTimer: 1.9, label: '🍌 ' + v.name + ' 바나나 밟고 미끄덩!' };
    }
    return { type: 'bee', dir: dir, timer: 2.8, maxTimer: 2.8, label: '🐝 왕벌 출몰! 쟁반 덜덜덜!' };
  }

  function findCulprit(world, participants, fallDir) {
    if (!participants || participants.length === 0) return '알 수 없는 힘';
    if (world.event && world.event.type === 'cat') return '난입한 뚱냥이';
    const pushingSide = fallDir > 0 ? 'L' : 'R';
    const suspects = participants.filter(function (p) { return p.side === pushingSide && p.holding; });
    const pool = suspects.length > 0 ? suspects : participants;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    if (world.blameStats[chosen.id]) {
      world.blameStats[chosen.id].chaos = Math.min(10000, Math.round(world.blameStats[chosen.id].chaos + 35));
    }
    return chosen.name;
  }

  function clampNum(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function exportSnapshot(world, updatedAt) {
    const cleanBlame = {};
    Object.keys(world.blameStats || {}).forEach(function (k) {
      const s = world.blameStats[k];
      cleanBlame[k] = {
        id: String(s.id).slice(0, 128),
        name: String(s.name || '배달원').slice(0, 10),
        avatar: clampNum(Number(s.avatar) || 0, 0, 3),
        side: s.side === 'R' ? 'R' : 'L',
        chaos: clampNum(Math.round(s.chaos || 0), 0, 10000),
        steady: clampNum(Math.round(s.steady || 0), 0, 10000)
      };
    });

    return {
      angle: clampNum(Math.round(world.angle * 1000) / 1000, -1, 1),
      leftLift: clampNum(Math.round(world.leftLift * 100) / 100, 0, 1.5),
      rightLift: clampNum(Math.round(world.rightLift * 100) / 100, 0, 1.5),
      distance: clampNum(Math.round(world.distance * 10) / 10, 0, 100),
      timeLeft: clampNum(Math.round(world.timeLeft * 10) / 10, 0, 120),
      damageCost: clampNum(Math.round(world.damageCost || 0), 0, 500000),
      score: clampNum(Math.round(world.score || 0), 0, 100000),
      finished: Boolean(world.finished),
      success: Boolean(world.success),
      lastLog: String(world.lastLog || '').slice(0, 80),
      updatedAt: updatedAt || Date.now(),
      event: world.event ? {
        type: world.event.type,
        dir: world.event.dir >= 0 ? 1 : -1,
        label: String(world.event.label || '').slice(0, 50),
        timer: clampNum(Math.round(world.event.timer * 10) / 10, 0, 10)
      } : null,
      items: world.items.map(function (it) {
        return { x: clampNum(Math.round(it.x), -200, 200), alive: Boolean(it.alive) };
      }),
      receipt: world.receipt.slice(0, 8),
      blameStats: cleanBlame
    };
  }

  function applySnapshot(world, snap, callbacks, immediate) {
    if (!snap) return;
    const blend = immediate ? 1.0 : 0.55;
    world.angle += (snap.angle - world.angle) * blend;
    world.leftLift += (snap.leftLift - world.leftLift) * blend;
    world.rightLift += (snap.rightLift - world.rightLift) * blend;
    world.scrollX += Math.max(0, snap.distance - world.distance) * 35;
    world.distance = snap.distance;
    world.timeLeft = typeof snap.timeLeft === 'number' ? snap.timeLeft : world.timeLeft;
    world.damageCost = snap.damageCost || 0;
    world.score = snap.score || 0;
    world.lastLog = snap.lastLog || world.lastLog;
    world.event = snap.event || null;
    world.receipt = Array.isArray(snap.receipt) ? snap.receipt : [];
    if (snap.blameStats) world.blameStats = snap.blameStats;

    if (Array.isArray(snap.items)) {
      for (let i = 0; i < world.items.length && i < snap.items.length; i++) {
        const wasAlive = world.items[i].alive;
        world.items[i].x += (snap.items[i].x - world.items[i].x) * blend;
        world.items[i].alive = Boolean(snap.items[i].alive);
        if (wasAlive && !world.items[i].alive) {
          world.shakeTimer = 0.25;
          if (callbacks && callbacks.onDrop) callbacks.onDrop(world.items[i], snap.lastLog || '💥 화물 추락!');
        }
      }
    }
    if (snap.finished && !world.finished) {
      world.finished = true;
      world.success = Boolean(snap.success);
      if (callbacks && callbacks.onFinish) callbacks.onFinish(world.success);
    }
  }

  global.CoopChaos = {
    pickDisaster: pickDisaster,
    findCulprit: findCulprit,
    exportSnapshot: exportSnapshot,
    applySnapshot: applySnapshot
  };
})(window);
