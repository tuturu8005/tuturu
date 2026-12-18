(function (global) {
  'use strict';

  const AudioFX = global.CoopAudio;
  const canvas = document.getElementById('game-canvas');
  const world = global.CoopPhysics.create();
  const renderer = global.CoopRenderer.create(canvas);
  const ui = global.CoopUI.create();

  let phase = 'menu'; // 'menu' | 'room' | 'countdown' | 'playing' | 'result'
  let matchType = 'ai';
  let aiCount = 1;
  let bots = [];
  let roomPlayers = [];
  let mySide = 'L';
  let myHolding = false;
  let myShout = '';
  let myShoutTimer = 0;
  let myShoutSeq = 0;
  let startAtMs = 0;
  let lastRoomStartAt = 0;
  let lastCountdown = -1;
  let lastFrame = 0;
  let hasHeldOnce = false;
  let lastEndReason = '';

  const worldCallbacks = {
    onEvent: function (ev) {
      ui.showTicker(ev.label, true);
      if (ev.type === 'cat') AudioFX.playCatMeow();
      else if (ev.type === 'banana') AudioFX.playSlip();
      else AudioFX.playWind();
    },
    onDrop: function (item, reason) {
      AudioFX.playCrash();
      ui.showTicker(reason, true);
    },
    onFinish: function (success) {
      if (matchType === 'room' && net.isHost()) {
        net.finishMatch(world.exportSnapshot(net.serverNow()), world.endReason);
      }
      enterResult(success, world.endReason);
    }
  };

  function enterResult(success, reason) {
    if (phase === 'result') return;
    phase = 'result';
    myHolding = false;
    lastEndReason = reason || world.endReason || '';
    ui.setCountdown('');
    ui.setGuideVisible(false);
    AudioFX.playFinish(success);
    ui.showResult(world, lastEndReason, net.isHost(), matchType === 'room');
    ui.updateMenuStats(net.hasFirebase());
  }

  const net = global.CoopNet.create({
    onRoomUpdate: function (room, players, isHostNow) {
      roomPlayers = players;
      const myUid = net.getUid();
      const me = players.find(function (p) { return p.id === myUid; });
      if (me && me.side) mySide = me.side;

      const meta = room.meta || {};
      if (phase === 'room') {
        ui.renderLobby(room, players, myUid, isHostNow, net.getTransport());
      }

      if ((phase === 'room' || phase === 'result') && meta.status === 'playing' && meta.startAt && meta.startAt !== lastRoomStartAt) {
        lastRoomStartAt = meta.startAt;
        beginRoomMatch(meta.startAt);
        return;
      }

      if (phase === 'playing' || phase === 'countdown') {
        if (!isHostNow && room.state) {
          world.applySnapshot(room.state, worldCallbacks, false);
        }
        if (meta.status === 'finished') {
          if (room.state) world.applySnapshot(room.state, null, true);
          world.finished = true;
          enterResult(Boolean(world.success), meta.endReason || '경기 종료');
        }
      } else if (phase === 'result' && matchType === 'room') {
        ui.el.btnRematch.textContent = isHostNow ? '🔄 다시 배달 도전!' : '⏳ 방장 재시작 대기';
        ui.el.btnRematch.disabled = !isHostNow;
      }
    },
    onHostMigrated: function (endedSolo) {
      if (endedSolo && (phase === 'playing' || phase === 'countdown')) {
        world.finished = true;
        world.success = false;
        world.endReason = '방장 이탈로 경기 종료';
        net.finishMatch(world.exportSnapshot(net.serverNow()), world.endReason);
        enterResult(false, world.endReason);
      } else {
        ui.showTicker('👑 방장 이탈! 내가 새 방장을 승계했습니다!', true);
      }
    },
    onRoomClosed: function (reason) {
      if (matchType === 'room' && phase !== 'menu') {
        returnToMenu();
        ui.setMenuError(reason || '방이 종료되었습니다.');
      }
    },
    onShout: function (sender) {
      if (sender && sender.shout) {
        AudioFX.playShout();
        ui.showTicker(sender.name + ': ' + sender.shout, false);
      }
    }
  });

  function getParticipants() {
    const prof = ui.syncProfile();
    const myUid = net.getUid();
    const self = {
      id: myUid,
      name: prof.name,
      avatar: prof.avatar,
      side: mySide,
      holding: myHolding,
      shout: myShout,
      shoutTimer: myShoutTimer
    };
    if (matchType === 'ai') return [self].concat(bots);
    const others = roomPlayers
      .filter(function (p) { return p.id !== myUid; })
      .map(function (p) { return Object.assign({ shoutTimer: p.shout ? 1.5 : 0 }, p); });
    return [self].concat(others);
  }

  function startCountdown(targetServerMs) {
    phase = 'countdown';
    startAtMs = targetServerMs;
    lastCountdown = -1;
    myHolding = false;
    hasHeldOnce = false;
    world.reset(getParticipants());
    ui.showScreen('game');
    ui.setGuideVisible(true);
    ui.updateHUD(0, world.timeLeft, world.items.length, world.items.length, 0);
  }

  function beginAIMatch(count) {
    net.leaveRoom();
    matchType = 'ai';
    aiCount = count;
    mySide = 'L';
    const prof = ui.syncProfile();
    bots = global.CoopAI.createBots(count, prof.avatar);
    startCountdown(Date.now() + 2000);
  }

  function beginRoomMatch(targetServerMs) {
    matchType = 'room';
    net.writeInput({ holding: false });
    startCountdown(targetServerMs);
  }

  function returnToMenu() {
    net.leaveRoom();
    lastRoomStartAt = 0;
    phase = 'menu';
    myHolding = false;
    ui.setCountdown('');
    ui.setGuideVisible(false);
    ui.setMenuError('');
    ui.updateMenuStats(net.hasFirebase());
    ui.showScreen('menu');
  }

  function setHolding(active) {
    if (phase !== 'playing') {
      myHolding = false;
      return;
    }
    if (active === myHolding) return;
    myHolding = active;
    if (active) {
      AudioFX.playLift();
      if (!hasHeldOnce) {
        hasHeldOnce = true;
        ui.setGuideVisible(false);
      }
    }
    if (matchType === 'room') net.writeInput({ holding: myHolding });
  }

  function sendShout(text) {
    myShout = text;
    myShoutTimer = 1.6;
    myShoutSeq += 1;
    AudioFX.playShout();
    ui.showTicker('나: ' + text, false);
    if (matchType === 'room') net.writeInput({ shout: text, shoutSeq: myShoutSeq });
  }

  function tick(now) {
    if (!lastFrame) lastFrame = now;
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    if (myShoutTimer > 0) myShoutTimer = Math.max(0, myShoutTimer - dt);

    if (phase === 'countdown') {
      const refNow = matchType === 'room' ? net.serverNow() : Date.now();
      const leftMs = startAtMs - refNow;
      if (leftMs <= 0) {
        phase = 'playing';
        AudioFX.playBeep(true);
        ui.setCountdown('배달 출발!');
        setTimeout(function () { if (phase === 'playing') ui.setCountdown(''); }, 480);
      } else {
        const num = Math.ceil(leftMs / 700);
        if (num !== lastCountdown) {
          lastCountdown = num;
          AudioFX.playBeep(false);
          ui.setCountdown(String(Math.min(3, Math.max(1, num))));
        }
      }
    } else if (phase === 'playing') {
      const participants = getParticipants();
      if (matchType === 'ai') {
        global.CoopAI.stepBots(bots, world, dt, function (b) {
          AudioFX.playShout();
          ui.showTicker(b.name + ': ' + b.shout, false);
        });
        world.step(dt, participants, worldCallbacks);
      } else if (net.isHost()) {
        // Host-only physics, timer, score & judgment (12.5Hz throttled sync)
        world.step(dt, participants, worldCallbacks);
        if (!world.finished) {
          net.pushHostState(world.exportSnapshot(net.serverNow()));
        }
      } else {
        world.scrollX += 60 * dt;
        if (world.shakeTimer > 0) world.shakeTimer = Math.max(0, world.shakeTimer - dt);
      }

      const alive = world.items.filter(function (i) { return i.alive; }).length;
      ui.updateHUD(world.distance, world.timeLeft, alive, world.items.length, world.damageCost);
    }

    const renderCrew = phase === 'menu' || phase === 'room'
      ? [{ id: 'd1', name: '나', avatar: 0, side: 'L', holding: false }, { id: 'd2', name: '친구', avatar: 1, side: 'R', holding: false }]
      : getParticipants();
    renderer.render(world, renderCrew, net.getUid(), myHolding, now);
    requestAnimationFrame(tick);
  }

  global.CoopControls.bind({
    canvas: canvas,
    ui: ui,
    isPlaying: function () { return phase === 'playing'; },
    setHolding: setHolding,
    startAI: beginAIMatch,
    createRoom: function () {
      ui.setMenuError('');
      net.createRoom(ui.syncProfile()).then(function () {
        mySide = 'L';
        phase = 'room';
        ui.showScreen('room');
      }).catch(function (err) { ui.setMenuError(err.message || '방 생성 실패'); });
    },
    joinRoom: function (code) {
      ui.setMenuError('');
      net.joinRoom(code, ui.syncProfile()).then(function () {
        phase = 'room';
        ui.showScreen('room');
      }).catch(function (err) { ui.setMenuError(err.message || '방 참가 실패'); });
    },
    startRoomMatch: function () { net.startMatch(); },
    goMenu: returnToMenu,
    rematch: function () {
      if (matchType === 'ai') beginAIMatch(aiCount);
      else if (net.isHost()) net.startMatch();
    },
    sendShout: sendShout,
    refreshNetBadge: function () { ui.updateMenuStats(net.hasFirebase()); }
  });

  window.addEventListener('resize', renderer.resize);
  ui.updateSoundIcon(AudioFX.isMuted());
  ui.updateMenuStats(net.hasFirebase());
  ui.showScreen('menu');
  requestAnimationFrame(tick);
})(window);
