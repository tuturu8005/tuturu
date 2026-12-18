(function (global) {
  'use strict';

  const CODE_RE = /^[A-Z0-9]{4,6}$/;

  function sanitizeName(raw) {
    const clean = String(raw || '').replace(/[\r\n\t<>]/g, '').trim().slice(0, 10);
    return clean || '배달원';
  }

  function createNetClient(handlers) {
    let driver = null;
    let activeTransport = 'local';
    let seenShouts = {};

    const wrappedHandlers = {
      onSnapshot: function (room, players, isHost) {
        const myUid = driver ? driver.getUid() : '';
        for (let i = 0; i < players.length; i++) {
          const p = players[i];
          if (!p || p.id === myUid) continue;
          const seq = Number(p.shoutSeq) || 0;
          if (seenShouts[p.id] !== undefined && seq > seenShouts[p.id] && handlers.onShout) {
            handlers.onShout(p);
          }
          seenShouts[p.id] = seq;
        }
        if (handlers.onRoomUpdate) handlers.onRoomUpdate(room, players, isHost);
      },
      onHostMigrated: function (endedSolo) {
        if (handlers.onHostMigrated) handlers.onHostMigrated(endedSolo);
      },
      onRoomClosed: function (reason) {
        if (handlers.onRoomClosed) handlers.onRoomClosed(reason);
      }
    };

    const fbDriver = global.CoopNetFirebase.create(wrappedHandlers);
    const localDriver = global.CoopNetLocal.create(wrappedHandlers);
    driver = localDriver;

    function selectDriver() {
      const cfg = global.CoopConfig.getConfig();
      if (cfg) {
        driver = fbDriver;
        activeTransport = 'firebase';
        return cfg;
      }
      driver = localDriver;
      activeTransport = 'local';
      return null;
    }

    function createRoom(profile) {
      leaveRoom();
      seenShouts = {};
      const clean = { name: sanitizeName(profile.name), avatar: Math.abs(Number(profile.avatar) || 0) % 4 };
      const cfg = selectDriver();
      return cfg ? fbDriver.createRoom(cfg, clean) : localDriver.createRoom(clean);
    }

    function joinRoom(rawCode, profile) {
      const code = String(rawCode || '').trim().toUpperCase();
      if (!CODE_RE.test(code)) return Promise.reject(new Error('방 코드는 영문/숫자 4자리입니다.'));
      leaveRoom();
      seenShouts = {};
      const clean = { name: sanitizeName(profile.name), avatar: Math.abs(Number(profile.avatar) || 0) % 4 };
      const cfg = selectDriver();
      return cfg ? fbDriver.joinRoom(cfg, code, clean) : localDriver.joinRoom(code, clean);
    }

    function leaveRoom() {
      if (driver) driver.leaveRoom();
    }

    return {
      getUid: function () { return driver ? driver.getUid() : 'solo_me'; },
      isHost: function () { return driver ? driver.isHost() : true; },
      hasFirebase: function () { return global.CoopConfig.hasFirebase(); },
      getTransport: function () { return activeTransport; },
      serverNow: function () { return driver ? driver.serverNow() : Date.now(); },
      createRoom: createRoom,
      joinRoom: joinRoom,
      startMatch: function () { return driver ? driver.startMatch() : Promise.resolve(); },
      finishMatch: function (snap, reason) { return driver ? driver.finishMatch(snap, reason) : Promise.resolve(); },
      pushHostState: function (snap) { if (driver) driver.pushHostState(snap); },
      writeInput: function (patch) { if (driver) driver.writeInput(patch); },
      leaveRoom: leaveRoom
    };
  }

  global.CoopNet = { create: createNetClient, sanitizeName: sanitizeName };
})(window);
