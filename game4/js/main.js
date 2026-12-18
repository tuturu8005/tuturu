(function (global) {
  'use strict';

  const BOARD_W = 360;
  const BOARD_H = 470;
  const DANGER_Y = 82;
  const SPAWN_Y = 36;
  const DROP_COOLDOWN = 0.36;
  const DANGER_LIMIT = 2.2;
  const STORAGE_BEST_SCORE = 'game4_toast_merge_best_score';
  const STORAGE_BEST_ORDERS = 'game4_toast_merge_best_orders';

  const TIERS = global.ToastAssets.TIERS;
  const sprites = global.ToastAssets.sprites;
  const AudioFX = global.ToastAudio;

  // DOM references
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score-val');
  const bestEl = document.getElementById('best-val');
  const orderCountEl = document.getElementById('order-count-val');
  const ordersWrap = document.getElementById('orders-wrap');
  const nextIconEl = document.getElementById('next-icon');
  const nextNameEl = document.getElementById('next-name');
  const evoStripEl = document.getElementById('evo-strip');
  const hintBannerEl = document.getElementById('tap-hint');
  const comboBadgeEl = document.getElementById('combo-badge');
  const soundBtn = document.getElementById('btn-sound');
  const restartBtn = document.getElementById('btn-restart');

  // Modal references
  const modalEl = document.getElementById('gameover-modal');
  const modalNewBestEl = document.getElementById('modal-new-best');
  const finalScoreEl = document.getElementById('final-score');
  const finalBestEl = document.getElementById('final-best');
  const finalOrdersEl = document.getElementById('final-orders');
  const finalMaxToastImg = document.getElementById('final-max-img');
  const finalMaxToastName = document.getElementById('final-max-name');
  const modalRestartBtn = document.getElementById('btn-modal-restart');

  // Game state
  const world = global.ToastPhysics.createWorld(BOARD_W, BOARD_H, DANGER_Y);

  let score = 0;
  let bestScore = readStorageInt(STORAGE_BEST_SCORE, 0);
  let bestAtRunStart = bestScore;
  let bestOrders = readStorageInt(STORAGE_BEST_ORDERS, 0);
  let ordersCompleted = 0;
  let maxTierReached = 0;
  let dropCount = 0;

  let currentTier = 0;
  let nextTier = 1;
  let aimX = BOARD_W / 2;
  let isPointerDown = false;
  let cooldown = 0;
  let gameOver = false;
  let dangerTimer = 0;
  let shakeTimer = 0;
  let shakeIntensity = 0;
  let hasDroppedOnce = false;

  // Combo state
  let mergeCombo = 0;
  let comboTimer = 0;
  let orderStreak = 0;

  // Active orders (2 slots)
  let orders = [];
  let orderIdSeq = 1;

  // Visual effects
  let particles = [];
  let floatingTexts = [];
  let flyingToasts = [];

  let lastTimestamp = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function readStorageInt(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = parseInt(raw, 10);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeStorageInt(key, value) {
    try {
      localStorage.setItem(key, String(Math.floor(value)));
    } catch (e) {}
  }

  function setupCanvasResolution() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(BOARD_W * dpr);
    canvas.height = Math.round(BOARD_H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function pickSpawnTier() {
    // Weighted early-friendly spawn distribution
    const r = Math.random();
    if (dropCount < 4) {
      return r < 0.55 ? 0 : 1;
    }
    if (maxTierReached < 4) {
      if (r < 0.42) return 0;
      if (r < 0.76) return 1;
      return 2;
    }
    if (r < 0.34) return 0;
    if (r < 0.64) return 1;
    if (r < 0.86) return 2;
    return 3;
  }

  function pickOrderTier(otherTier) {
    // Choose achievable, fun targets that ramp up smoothly with player skill
    let pool;
    if (ordersCompleted === 0) {
      pool = [2, 3]; // Fast first order win within seconds!
    } else if (ordersCompleted < 3) {
      pool = [3, 4, 5];
    } else if (ordersCompleted < 7) {
      pool = [4, 5, 5, 6];
    } else if (ordersCompleted < 12) {
      pool = [5, 6, 6, 7];
    } else {
      pool = [5, 6, 7, 7, 8];
    }

    // Filter out duplicate of the other active slot when possible
    const filtered = pool.filter(function (t) { return t !== otherTier; });
    const source = filtered.length > 0 ? filtered : pool;
    return source[Math.floor(Math.random() * source.length)];
  }

  function createOrder(otherTier) {
    const tier = pickOrderTier(otherTier);
    const meta = TIERS[tier];
    return {
      id: orderIdSeq++,
      tier: tier,
      bonus: meta.orderBonus,
      justSpawned: true
    };
  }

  function initOrders() {
    orders = [];
    const first = createOrder(-1);
    // Guarantee the second initial order is slightly higher (e.g. Cheese or Plain Toast)
    const secondTier = first.tier === 2 ? 4 : 5;
    const second = {
      id: orderIdSeq++,
      tier: secondTier,
      bonus: TIERS[secondTier].orderBonus,
      justSpawned: true
    };
    orders.push(first, second);
    renderOrdersDOM();
  }

  function renderOrdersDOM(completedSlotIndex) {
    ordersWrap.innerHTML = '';
    orders.forEach(function (ord, idx) {
      const meta = TIERS[ord.tier];
      const card = document.createElement('div');
      card.className = 'order-card' + (ord.justSpawned ? ' pop-in' : '') + (completedSlotIndex === idx ? ' flash-win' : '');
      card.dataset.slot = String(idx);
      ord.justSpawned = false;

      const img = document.createElement('img');
      img.src = meta.uri;
      img.alt = meta.name;
      img.className = 'order-icon';

      const info = document.createElement('div');
      info.className = 'order-info';

      const title = document.createElement('div');
      title.className = 'order-name';
      title.textContent = meta.shortName;

      const bonus = document.createElement('div');
      bonus.className = 'order-bonus';
      bonus.textContent = '+' + ord.bonus;

      info.appendChild(title);
      info.appendChild(bonus);
      card.appendChild(img);
      card.appendChild(info);
      ordersWrap.appendChild(card);
    });

    updateEvolutionHighlights();
  }

  function buildEvolutionStrip() {
    evoStripEl.innerHTML = '';
    TIERS.forEach(function (meta, idx) {
      const item = document.createElement('div');
      item.className = 'evo-item';
      item.dataset.tier = String(idx);
      item.title = meta.name;

      const img = document.createElement('img');
      img.src = meta.uri;
      img.alt = meta.name;
      item.appendChild(img);

      evoStripEl.appendChild(item);

      if (idx < TIERS.length - 1) {
        const arrow = document.createElement('span');
        arrow.className = 'evo-arrow';
        arrow.textContent = '›';
        evoStripEl.appendChild(arrow);
      }
    });
  }

  function updateEvolutionHighlights() {
    const orderedTiers = new Set(orders.map(function (o) { return o.tier; }));
    const nodes = evoStripEl.querySelectorAll('.evo-item');
    nodes.forEach(function (node) {
      const t = parseInt(node.dataset.tier, 10);
      if (orderedTiers.has(t)) {
        node.classList.add('is-ordered');
      } else {
        node.classList.remove('is-ordered');
      }
    });
  }

  function updateNextPreview() {
    const meta = TIERS[nextTier];
    nextIconEl.src = meta.uri;
    nextIconEl.alt = meta.name;
    nextNameEl.textContent = meta.shortName;
  }

  function updateHUD() {
    scoreEl.textContent = score.toLocaleString();
    if (score > bestScore) {
      bestScore = score;
      writeStorageInt(STORAGE_BEST_SCORE, bestScore);
    }
    bestEl.textContent = bestScore.toLocaleString();
    orderCountEl.textContent = String(ordersCompleted);
  }

  function updateSoundButton() {
    const muted = AudioFX.isMuted();
    soundBtn.textContent = muted ? '🔇' : '🔊';
    soundBtn.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
  }

  function addScore(amount) {
    score += Math.round(amount);
    updateHUD();
  }

  function triggerShake(duration, intensity) {
    shakeTimer = Math.max(shakeTimer, duration);
    shakeIntensity = Math.max(shakeIntensity, intensity);
  }

  function spawnParticles(x, y, color, accent, count) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = 75 + Math.random() * 170;
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        size: 3 + Math.random() * 4.5,
        color: i % 2 === 0 ? color : accent,
        life: 0.45 + Math.random() * 0.3,
        maxLife: 0.75
      });
    }
  }

  function spawnFloatingText(x, y, text, color, scale) {
    floatingTexts.push({
      x: Math.max(46, Math.min(BOARD_W - 46, x)),
      y: Math.max(42, y),
      text: text,
      color: color || '#5C3A21',
      scale: scale || 1,
      life: 1.0,
      maxLife: 1.0
    });
  }

  function spawnFlyingToast(x, y, tier, slotIndex) {
    const targetX = slotIndex === 0 ? BOARD_W * 0.28 : BOARD_W * 0.72;
    flyingToasts.push({
      startX: x,
      startY: y,
      x: x,
      y: y,
      targetX: targetX,
      targetY: 16,
      tier: tier,
      progress: 0
    });
  }

  function showComboBadge(text) {
    comboBadgeEl.textContent = text;
    comboBadgeEl.classList.remove('visible');
    void comboBadgeEl.offsetWidth;
    comboBadgeEl.classList.add('visible');
  }

  function checkOrderMatch(createdTier, x, y) {
    for (let i = 0; i < orders.length; i++) {
      if (orders[i].tier === createdTier) {
        const matched = orders[i];
        ordersCompleted += 1;
        orderStreak += 1;
        if (ordersCompleted > bestOrders) {
          bestOrders = ordersCompleted;
          writeStorageInt(STORAGE_BEST_ORDERS, bestOrders);
        }

        const streakMult = 1 + Math.min(orderStreak - 1, 4) * 0.2;
        const totalBonus = Math.round(matched.bonus * streakMult);
        addScore(totalBonus);

        AudioFX.playOrderComplete();
        triggerShake(0.2, 5);
        spawnParticles(x, y, '#FFD43B', '#FFF9DB', 20);
        spawnFlyingToast(x, y, createdTier, i);

        const label = orderStreak >= 2
          ? '주문 완료! +' + totalBonus + ' (x' + streakMult.toFixed(1) + ')'
          : '주문 완료! +' + totalBonus;
        spawnFloatingText(x, y - 28, label, '#E8590C', 1.18);
        showComboBadge('🛎️ 주문 완료! ' + TIERS[createdTier].shortName + ' +' + totalBonus);

        // Replace completed order with a fresh order
        const otherIndex = i === 0 ? 1 : 0;
        const otherTier = orders[otherIndex] ? orders[otherIndex].tier : -1;
        orders[i] = createOrder(otherTier);
        renderOrdersDOM(i);
        return true;
      }
    }
    return false;
  }

  // Physics callbacks
  world.onCollision = function (impact) {
    AudioFX.playHit(impact);
  };

  world.onMerge = function (oldTier, mx, my) {
    // Chain combo tracking
    if (comboTimer > 0) {
      mergeCombo += 1;
    } else {
      mergeCombo = 1;
    }
    comboTimer = 1.25;

    // Special Grand Feast when two max-tier Royal King Toasts merge!
    if (oldTier >= TIERS.length - 1) {
      const feastScore = 5000;
      addScore(feastScore);
      AudioFX.playRoyalFeast();
      triggerShake(0.35, 8);
      spawnParticles(mx, my, '#FFD43B', '#FF6B6B', 34);
      spawnFloatingText(mx, my, '👑 로열 그랜드 피스트! +' + feastScore, '#D9480F', 1.3);
      showComboBadge('👑 로열 킹 더블 완성! +5,000');
      world.nudgeNeighbors(mx, my, 180, 140);
      return;
    }

    const newTier = oldTier + 1;
    const meta = TIERS[newTier];
    if (newTier > maxTierReached) {
      maxTierReached = newTier;
    }

    const clampedY = Math.min(BOARD_H - meta.radius - 2, my);
    const mergedBody = world.addBody(mx, clampedY, newTier, meta.radius, 0, -55);
    mergedBody.hasCollided = true;
    mergedBody.flashTimer = 0.25;
    world.nudgeNeighbors(mx, clampedY, meta.radius * 2.1, 75);

    const comboMult = mergeCombo > 1 ? 1 + (mergeCombo - 1) * 0.25 : 1;
    const gained = Math.round(meta.score * comboMult);
    addScore(gained);

    AudioFX.playMerge(newTier, mergeCombo);
    spawnParticles(mx, clampedY, meta.color, meta.accent, 10 + newTier * 2);

    if (mergeCombo >= 2) {
      spawnFloatingText(mx, clampedY - meta.radius * 0.5, mergeCombo + '연쇄! +' + gained, '#D9480F', 1.12);
      showComboBadge('🔥 ' + mergeCombo + ' COMBO!');
    } else {
      spawnFloatingText(mx, clampedY - meta.radius * 0.4, '+' + gained, '#5C3A21', 0.96);
    }

    if (newTier >= 5) {
      triggerShake(0.14, 3.2);
    }

    // Check if the newly forged toast completes an active customer order
    checkOrderMatch(newTier, mx, clampedY);
  };

  // Input handling (One-tap drop & smooth drag-aim)
  function getCanvasX(clientX) {
    const rect = canvas.getBoundingClientRect();
    const ratio = (clientX - rect.left) / Math.max(1, rect.width);
    const r = TIERS[currentTier].radius;
    return Math.max(r + 4, Math.min(BOARD_W - r - 4, ratio * BOARD_W));
  }

  function performDrop() {
    if (gameOver || cooldown > 0) return;

    const meta = TIERS[currentTier];
    const x = Math.max(meta.radius + 4, Math.min(BOARD_W - meta.radius - 4, aimX));
    world.addBody(x, SPAWN_Y, currentTier, meta.radius, 0, 20);
    AudioFX.playDrop();

    dropCount += 1;
    cooldown = DROP_COOLDOWN;

    if (!hasDroppedOnce) {
      hasDroppedOnce = true;
      hintBannerEl.classList.add('hidden');
    }

    currentTier = nextTier;
    nextTier = pickSpawnTier();
    updateNextPreview();
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (gameOver) return;
    e.preventDefault();
    AudioFX.unlock();
    isPointerDown = true;
    aimX = getCanvasX(e.clientX);
    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    }
  });

  canvas.addEventListener('pointermove', function (e) {
    if (gameOver) return;
    if (isPointerDown || e.pointerType === 'mouse') {
      aimX = getCanvasX(e.clientX);
    }
  });

  canvas.addEventListener('pointerup', function (e) {
    if (!isPointerDown || gameOver) return;
    e.preventDefault();
    isPointerDown = false;
    aimX = getCanvasX(e.clientX);
    performDrop();
  });

  canvas.addEventListener('pointercancel', function () {
    isPointerDown = false;
  });

  // Keyboard accessibility for desktop testing (Left/Right + Space)
  window.addEventListener('keydown', function (e) {
    if (gameOver) {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        resetGame();
      }
      return;
    }
    const r = TIERS[currentTier].radius;
    if (e.code === 'ArrowLeft') {
      aimX = Math.max(r + 4, aimX - 24);
    } else if (e.code === 'ArrowRight') {
      aimX = Math.min(BOARD_W - r - 4, aimX + 24);
    } else if (e.code === 'Space' || e.code === 'ArrowDown') {
      e.preventDefault();
      AudioFX.unlock();
      performDrop();
    }
  });

  function triggerGameOver() {
    if (gameOver) return;
    gameOver = true;
    isPointerDown = false;
    AudioFX.playGameOver();

    const isNewRecord = score > 0 && score > bestAtRunStart;
    if (score > bestScore) {
      bestScore = score;
      writeStorageInt(STORAGE_BEST_SCORE, bestScore);
    }
    updateHUD();

    finalScoreEl.textContent = score.toLocaleString();
    finalBestEl.textContent = bestScore.toLocaleString();
    finalOrdersEl.textContent = ordersCompleted + '건';
    finalMaxToastImg.src = TIERS[maxTierReached].uri;
    finalMaxToastImg.alt = TIERS[maxTierReached].name;
    finalMaxToastName.textContent = TIERS[maxTierReached].name;
    modalNewBestEl.classList.toggle('hidden', !isNewRecord);
    modalEl.classList.remove('hidden');
  }

  function resetGame() {
    world.reset();
    score = 0;
    bestAtRunStart = bestScore;
    ordersCompleted = 0;
    maxTierReached = 0;
    dropCount = 0;
    mergeCombo = 0;
    comboTimer = 0;
    orderStreak = 0;
    cooldown = 0.15;
    dangerTimer = 0;
    shakeTimer = 0;
    shakeIntensity = 0;
    gameOver = false;
    isPointerDown = false;
    particles = [];
    floatingTexts = [];
    flyingToasts = [];

    currentTier = 0;
    nextTier = 1;
    aimX = BOARD_W / 2;

    modalEl.classList.add('hidden');
    comboBadgeEl.classList.remove('visible');
    if (!hasDroppedOnce) {
      hintBannerEl.classList.remove('hidden');
    }

    initOrders();
    updateNextPreview();
    updateHUD();
  }

  soundBtn.addEventListener('click', function () {
    AudioFX.toggleMute();
    updateSoundButton();
  });

  restartBtn.addEventListener('click', function () {
    AudioFX.unlock();
    resetGame();
  });

  modalRestartBtn.addEventListener('click', function () {
    AudioFX.unlock();
    resetGame();
  });

  // Update visual animations & danger timer
  function updateEffects(dt) {
    if (cooldown > 0) cooldown = Math.max(0, cooldown - dt);
    if (comboTimer > 0) {
      comboTimer = Math.max(0, comboTimer - dt);
      if (comboTimer === 0) mergeCombo = 0;
    }
    if (shakeTimer > 0) {
      shakeTimer = Math.max(0, shakeTimer - dt);
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += 420 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // Floating score popups
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        floatingTexts.splice(i, 1);
        continue;
      }
      ft.y -= 42 * dt;
    }

    // Flying completed order toasts
    for (let i = flyingToasts.length - 1; i >= 0; i--) {
      const fl = flyingToasts[i];
      fl.progress += dt * 2.1;
      if (fl.progress >= 1) {
        flyingToasts.splice(i, 1);
        continue;
      }
      const ease = 1 - Math.pow(1 - fl.progress, 3);
      fl.x = fl.startX + (fl.targetX - fl.startX) * ease;
      fl.y = fl.startY + (fl.targetY - fl.startY) * ease - Math.sin(fl.progress * Math.PI) * 36;
    }

    // Danger line check
    if (!gameOver) {
      const dangerBodies = world.getDangerBodies();
      if (dangerBodies.length > 0) {
        dangerTimer += dt;
        if (dangerTimer >= DANGER_LIMIT) {
          triggerGameOver();
        }
      } else {
        dangerTimer = Math.max(0, dangerTimer - dt * 1.8);
      }
    }
  }

  // Rendering
  function drawSpriteCircle(tier, x, y, r, angle, scale) {
    const img = sprites[tier];
    const drawR = r * (scale || 1);
    ctx.save();
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -drawR, -drawR, drawR * 2, drawR * 2);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, drawR, 0, Math.PI * 2);
      ctx.fillStyle = TIERS[tier].color;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#5C3A21';
      ctx.stroke();
    }
    ctx.restore();
  }

  function render() {
    ctx.save();
    if (shakeTimer > 0) {
      const sx = (Math.random() - 0.5) * shakeIntensity * 2;
      const sy = (Math.random() - 0.5) * shakeIntensity * 2;
      ctx.translate(sx, sy);
    }

    // Warm bakery toaster interior backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, BOARD_H);
    bgGrad.addColorStop(0, '#FFF9EF');
    bgGrad.addColorStop(0.75, '#FFF1D9');
    bgGrad.addColorStop(1, '#F6DFBC');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);

    // Subtle vertical toaster grill lines for cozy depth
    ctx.strokeStyle = 'rgba(184, 115, 51, 0.08)';
    ctx.lineWidth = 2;
    for (let gx = 45; gx < BOARD_W; gx += 45) {
      ctx.beginPath();
      ctx.moveTo(gx, DANGER_Y);
      ctx.lineTo(gx, BOARD_H);
      ctx.stroke();
    }

    // Danger zone subtle tint when warning active
    if (dangerTimer > 0.15) {
      const warnAlpha = Math.min(0.24, (dangerTimer / DANGER_LIMIT) * 0.28) * (0.7 + 0.3 * Math.sin(performance.now() * 0.015));
      ctx.fillStyle = 'rgba(224, 49, 49, ' + warnAlpha.toFixed(3) + ')';
      ctx.fillRect(0, 0, BOARD_W, DANGER_Y);
    }

    // Danger dashed line
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = dangerTimer > 0.1 ? 3 : 2;
    ctx.strokeStyle = dangerTimer > 0.1 ? '#E03131' : 'rgba(184, 115, 51, 0.45)';
    ctx.beginPath();
    ctx.moveTo(8, DANGER_Y);
    ctx.lineTo(BOARD_W - 8, DANGER_Y);
    ctx.stroke();
    ctx.restore();

    // Vertical drop guide & current item preview
    if (!gameOver && cooldown <= 0) {
      const meta = TIERS[currentTier];
      const clampedAim = Math.max(meta.radius + 4, Math.min(BOARD_W - meta.radius - 4, aimX));

      ctx.save();
      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = 'rgba(92, 58, 33, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(clampedAim, SPAWN_Y + meta.radius);
      ctx.lineTo(clampedAim, BOARD_H - 4);
      ctx.stroke();
      ctx.restore();

      // Subtle shadow halo under dropper
      ctx.beginPath();
      ctx.arc(clampedAim, SPAWN_Y, meta.radius + 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 212, 59, 0.22)';
      ctx.fill();

      drawSpriteCircle(currentTier, clampedAim, SPAWN_Y, meta.radius, 0, 1);
    }

    // Danger bodies lookup for subtle warning highlight
    const dangerSet = new Set();
    if (dangerTimer > 0.2) {
      world.getDangerBodies().forEach(function (b) { dangerSet.add(b.id); });
    }

    // Active ordered tiers lookup (subtle golden shimmer on matching toasts)
    const orderedTiers = new Set(orders.map(function (o) { return o.tier; }));

    // Render physics bodies
    for (let i = 0; i < world.bodies.length; i++) {
      const b = world.bodies[i];
      if (dangerSet.has(b.id)) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 4, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(224, 49, 49, 0.75)';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (b.flashTimer > 0) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 6 * (b.flashTimer / 0.25), 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 212, 59, ' + (b.flashTimer * 3).toFixed(2) + ')';
        ctx.lineWidth = 4;
        ctx.stroke();
      } else if (orderedTiers.has(b.tier)) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 2.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(250, 176, 5, 0.45)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Soft ground/contact drop shadow
      ctx.beginPath();
      ctx.arc(b.x + 1.5, b.y + 3, b.r * b.scaleAnim, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(92, 58, 33, 0.12)';
      ctx.fill();

      drawSpriteCircle(b.tier, b.x, b.y, b.r, b.angle, b.scaleAnim);
    }

    // Render flying order-delivery toasts
    for (let i = 0; i < flyingToasts.length; i++) {
      const fl = flyingToasts[i];
      const sc = 1 - fl.progress * 0.45;
      ctx.save();
      ctx.globalAlpha = 1 - fl.progress * 0.25;
      drawSpriteCircle(fl.tier, fl.x, fl.y, 26, fl.progress * 2.5, sc);
      ctx.restore();
    }

    // Render particles
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Render floating text popups
    for (let i = 0; i < floatingTexts.length; i++) {
      const ft = floatingTexts[i];
      const alpha = Math.min(1, ft.life / 0.35);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 ' + Math.round(16 * ft.scale) + 'px "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#FFFDF7';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // Render danger countdown badge when close to overflow
    if (dangerTimer > 0.45 && !gameOver) {
      const ratio = Math.min(1, dangerTimer / DANGER_LIMIT);
      const remain = Math.max(0, DANGER_LIMIT - dangerTimer).toFixed(1);
      const cx = BOARD_W - 34;
      const cy = DANGER_Y - 22;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#FFE3E3';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.strokeStyle = '#E03131';
      ctx.stroke();

      ctx.fillStyle = '#C92A2A';
      ctx.font = '800 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(remain, cx, cy + 0.5);
      ctx.restore();
    }

    ctx.restore();
  }

  function loop(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;

    if (!gameOver) {
      world.step(dt);
    }
    updateEffects(dt);
    render();

    requestAnimationFrame(loop);
  }

  // Bootstrap
  function init() {
    setupCanvasResolution();
    buildEvolutionStrip();
    updateSoundButton();
    global.ToastAssets.preloadSprites(function () {
      resetGame();
      requestAnimationFrame(loop);
    });
  }

  window.addEventListener('resize', setupCanvasResolution);
  init();
})(window);
