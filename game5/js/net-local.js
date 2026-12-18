(function (global) {
  'use strict';

  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const MAX_PLAYERS = 4;

  function randomCode() {
    let out = '';
    for (let i = 0; i < 4; i++) out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    return out;
  }

  function findFreeSlot(playersMap) {
    const used = {};
    Object.keys(playersMap || {}).forEach(function (k) {
      const p = playersMap[k];
      if (p && typeof p.slot === 'number') used[p.slot] = true;
    });
    for (let s = 0; s < MAX_PLAYERS; s++) {
      if (!used[s]) return s;
    }
    return -1;
  }

  function createLocalDriver(handlers) {
    const uid = 'local_' + Math.random().toString(36).slice(2, 10);
    let roomCode = '';
    let isHost = false;
    let room = null;
    let ch = null;
    let lastStateWrite = 0;
    let pendingJoin = null;

    function playersList(r) {
      const pMap = r.players || {};
      const iMap = r.inputs || {};
      return Object.keys(pMap).map(function (k) {
        const p = pMap[k];
        const inp = iMap[k] || {};
        return {
          id: p.id, name: p.name, avatar: p.avatar, side: p.side, slot: p.slot,
          joinedAt: p.joinedAt || 0,
          holding: Boolean(inp.holding), shout: inp.shout || '', shoutSeq: Number(inp.shoutSeq) || 0
        };
      });
    }

    function clearPendingJoin() {
      if (pendingJoin) {
        clearTimeout(pendingJoin.timer);
        pendingJoin = null;
      }
    }

    function broadcast() {
      if (!room) return;
      if (handlers.onSnapshot) handlers.onSnapshot(room, playersList(room), isHost);
      if (ch) ch.postMessage({ type: 'room_sync', roomCode: roomCode, room: room });
    }

    function ensureBus() {
      if (ch || typeof BroadcastChannel === 'undefined') return;
      ch = new BroadcastChannel('game5_coop_delivery_local_v4');
      ch.onmessage = function (ev) {
        const msg = ev.data || {};
        if (msg.roomCode !== roomCode) return;
        if (isHost && room) {
          if (msg.type === 'join_req') {
            if (room.meta.status !== 'waiting') return;
            const slot = findFreeSlot(room.players);
            if (slot < 0) return;
            msg.player.slot = slot;
            msg.player.side = slot % 2 === 1 ? 'R' : 'L';
            room.players[msg.player.id] = msg.player;
            room.inputs[msg.player.id] = { holding: false, shout: '', shoutSeq: 0, updatedAt: Date.now() };
            broadcast();
          } else if (msg.type === 'input_put' && room.inputs[msg.uid]) {
            Object.assign(room.inputs[msg.uid], msg.patch);
            broadcast();
          } else if (msg.type === 'leave') {
            delete room.players[msg.uid];
            delete room.inputs[msg.uid];
            broadcast();
          }
        } else if (msg.type === 'room_sync') {
          room = msg.room;
          if (!room || !room.meta) return;
          const pList = playersList(room);
          if (pendingJoin && room.players && room.players[uid]) {
            const done = pendingJoin;
            clearPendingJoin();
            done.resolve({ code: roomCode, uid: uid, transport: 'local' });
          }
          if (!room.players[room.meta.hostId] && pList.length > 0) {
            const first = pList.slice().sort(function (a, b) {
              return (a.joinedAt - b.joinedAt) || (a.id < b.id ? -1 : 1);
            })[0];
            if (first.id === uid) {
              isHost = true;
              room.meta.hostId = uid;
              if (room.meta.status === 'playing' && pList.length < 2) {
                room.meta.status = 'finished';
                room.meta.endReason = '방장 이탈로 경기 종료';
              }
              if (handlers.onHostMigrated) handlers.onHostMigrated(pList.length < 2);
              broadcast();
              return;
            }
          }
          if (handlers.onSnapshot) handlers.onSnapshot(room, pList, isHost);
        }
      };
    }

    function createRoom(profile) {
      leaveRoom();
      roomCode = randomCode();
      isHost = true;
      const now = Date.now();
      room = {
        meta: {
          code: roomCode, status: 'waiting', hostId: uid,
          createdAt: now, updatedAt: now, expiresAt: now + global.CoopConfig.roomTtlMs,
          startAt: 0, matchDuration: global.CoopPhysics.MATCH_DURATION, endReason: ''
        },
        players: {},
        inputs: {},
        state: null
      };
      room.players[uid] = { id: uid, name: profile.name, avatar: profile.avatar, side: 'L', slot: 0, joinedAt: now };
      room.inputs[uid] = { holding: false, shout: '', shoutSeq: 0, updatedAt: now };
      ensureBus();
      broadcast();
      return Promise.resolve({ code: roomCode, uid: uid, transport: 'local' });
    }

    function joinRoom(code, profile) {
      leaveRoom();
      roomCode = code;
      isHost = false;
      ensureBus();
      const player = { id: uid, name: profile.name, avatar: profile.avatar, side: 'R', slot: -1, joinedAt: Date.now() };
      return new Promise(function (resolve, reject) {
        const timer = setTimeout(function () {
          if (!pendingJoin) return;
          clearPendingJoin();
          leaveRoom();
          reject(new Error('로컬 방을 찾지 못했습니다. (다른 탭에서 방 생성 또는 Firebase 설정)'));
        }, 1600);
        pendingJoin = { timer: timer, resolve: resolve, reject: reject };
        if (ch) ch.postMessage({ type: 'join_req', roomCode: code, player: player });
      });
    }

    function startMatch() {
      if (!isHost || !room) return Promise.resolve();
      room.meta.status = 'playing';
      room.meta.startAt = Date.now() + 2200;
      room.meta.endReason = '';
      room.state = null;
      broadcast();
      return Promise.resolve();
    }

    function finishMatch(snapshot, endReason) {
      if (!isHost || !room) return Promise.resolve();
      room.state = snapshot;
      room.meta.status = 'finished';
      room.meta.endReason = endReason || '';
      broadcast();
      return Promise.resolve();
    }

    function pushHostState(snapshot) {
      if (!isHost || !room) return;
      const now = Date.now();
      if (now - lastStateWrite < global.CoopConfig.hostWriteMs) return;
      lastStateWrite = now;
      room.state = snapshot;
      broadcast();
    }

    function writeInput(patch) {
      if (!roomCode) return;
      patch.updatedAt = Date.now();
      if (isHost && room && room.inputs[uid]) {
        Object.assign(room.inputs[uid], patch);
        broadcast();
      } else if (ch) {
        ch.postMessage({ type: 'input_put', roomCode: roomCode, uid: uid, patch: patch });
      }
    }

    function leaveRoom() {
      clearPendingJoin();
      if (roomCode && ch) {
        if (isHost && room) {
          delete room.players[uid];
          delete room.inputs[uid];
          broadcast();
        } else {
          ch.postMessage({ type: 'leave', roomCode: roomCode, uid: uid });
        }
      }
      roomCode = '';
      isHost = false;
      room = null;
    }

    window.addEventListener('beforeunload', leaveRoom);

    return {
      getUid: function () { return uid; },
      isHost: function () { return isHost; },
      serverNow: function () { return Date.now(); },
      createRoom: createRoom,
      joinRoom: joinRoom,
      startMatch: startMatch,
      finishMatch: finishMatch,
      pushHostState: pushHostState,
      writeInput: writeInput,
      leaveRoom: leaveRoom
    };
  }

  global.CoopNetLocal = { create: createLocalDriver };
})(window);
