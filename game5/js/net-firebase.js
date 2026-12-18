(function (global) {
  'use strict';

  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const FbSdk = global.CoopFbSdk;

  function randomCode() {
    let out = '';
    for (let i = 0; i < 4; i++) out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    return out;
  }

  function createFirebaseDriver(handlers) {
    let uid = '';
    let roomCode = '';
    let mySlot = -1;
    let myProfile = null;
    let isHost = false;
    let unsubRoom = null;
    let unsubConn = null;
    let sdkRef = null;
    let dbRef = null;
    let claimingHost = false;
    let lastStateWrite = 0;
    let lastInputWrite = 0;
    let inputTimer = null;
    let queuedInput = null;
    let lastInputObj = { holding: false, shout: '', shoutSeq: 0 };

    function roomPath(code, sub) {
      return global.CoopConfig.roomRoot + '/' + code + (sub ? '/' + sub : '');
    }

    function restorePresenceAfterReconnect() {
      if (!roomCode || !sdkRef || !dbRef || !uid || !myProfile) return;
      const db = sdkRef.db;
      const code = roomCode;
      db.get(db.ref(dbRef, roomPath(code))).then(function (snap) {
        const room = snap.val();
        if (!room || !room.meta || room.meta.expiresAt <= FbSdk.serverNow()) return;
        if (room.players && room.players[uid]) {
          db.set(db.ref(dbRef, roomPath(code, 'inputs/' + uid)),
            Object.assign({ updatedAt: db.serverTimestamp() }, lastInputObj)).catch(function () {});
          return;
        }
        if (room.meta.status === 'waiting') {
          tryClaimSlot(code, uid).then(function (slotIdx) {
            return writeSelfMember(code, myProfile, slotIdx % 2 === 1 ? 'R' : 'L', slotIdx);
          }).catch(function () {});
        }
      }).catch(function () {});
    }

    function bindConnectionWatcher() {
      if (unsubConn) { unsubConn(); unsubConn = null; }
      unsubConn = FbSdk.watchConnected(sdkRef, dbRef, function (isReconnect) {
        if (!roomCode || !uid) return;
        FbSdk.registerPresenceDisconnect(sdkRef, dbRef, roomPath(roomCode), uid, mySlot).then(function () {
          if (isReconnect) restorePresenceAfterReconnect();
        });
      });
    }

    function attemptHostMigration(code, oldHostId, remainingCount) {
      claimingHost = true;
      const db = sdkRef.db;
      db.runTransaction(db.ref(dbRef, roomPath(code, 'meta')), function (meta) {
        if (!meta || meta.hostId !== oldHostId) return;
        meta.hostId = uid;
        meta.updatedAt = db.serverTimestamp();
        meta.expiresAt = FbSdk.serverNow() + global.CoopConfig.roomTtlMs;
        if (meta.status === 'playing' && remainingCount < 2) {
          meta.status = 'finished';
          meta.endReason = '방장 이탈로 경기 종료';
        }
        return meta;
      }).then(function (res) {
        claimingHost = false;
        if (res.committed) {
          isHost = true;
          if (handlers.onHostMigrated) handlers.onHostMigrated(remainingCount < 2);
        }
      }).catch(function () { claimingHost = false; });
    }

    function subscribeRoom(code) {
      if (unsubRoom) { unsubRoom(); unsubRoom = null; }
      const db = sdkRef.db;
      unsubRoom = db.onValue(db.ref(dbRef, roomPath(code)), function (snap) {
        const room = snap.val();
        if (!room || !room.meta) {
          if (handlers.onRoomClosed) handlers.onRoomClosed('방이 종료되었습니다.');
          return;
        }
        const pMap = room.players || {};
        const iMap = room.inputs || {};
        const players = Object.keys(pMap).map(function (k) {
          const p = pMap[k];
          const inp = iMap[k] || {};
          return {
            id: p.id, name: p.name, avatar: p.avatar, side: p.side, slot: p.slot,
            joinedAt: p.joinedAt || 0,
            holding: Boolean(inp.holding), shout: inp.shout || '', shoutSeq: Number(inp.shoutSeq) || 0
          };
        });

        isHost = room.meta.hostId === uid;
        if (!pMap[room.meta.hostId] && players.length > 0 && !claimingHost) {
          const ordered = players.slice().sort(function (a, b) {
            return (a.joinedAt - b.joinedAt) || (a.id < b.id ? -1 : 1);
          });
          if (ordered[0].id === uid) attemptHostMigration(code, room.meta.hostId, players.length);
        }
        if (handlers.onSnapshot) handlers.onSnapshot(room, players, isHost);
      });
    }

    function tryClaimSlot(code, myUid) {
      const db = sdkRef.db;
      let idx = 0;
      function attempt() {
        if (idx > 3) return Promise.reject(new Error('방이 가득 찼습니다 (최대 4인).'));
        const cur = idx++;
        return db.runTransaction(db.ref(dbRef, roomPath(code, 'slots/' + cur)), function (val) {
          if (val === null || val === myUid) return myUid;
          return;
        }).then(function (res) { return res.committed ? cur : attempt(); });
      }
      return attempt();
    }

    function writeSelfMember(code, profile, side, slotIdx) {
      const db = sdkRef.db;
      roomCode = code;
      mySlot = slotIdx;
      myProfile = profile;
      lastInputObj = { holding: false, shout: '', shoutSeq: 0 };
      const pObj = { id: uid, name: profile.name, avatar: profile.avatar, side: side, slot: slotIdx, joinedAt: db.serverTimestamp() };
      const iObj = Object.assign({ updatedAt: db.serverTimestamp() }, lastInputObj);
      return FbSdk.registerPresenceDisconnect(sdkRef, dbRef, roomPath(code), uid, slotIdx).then(function () {
        return Promise.all([
          db.set(db.ref(dbRef, roomPath(code, 'players/' + uid)), pObj),
          db.set(db.ref(dbRef, roomPath(code, 'inputs/' + uid)), iObj)
        ]);
      });
    }

    function createRoom(cfg, profile) {
      return FbSdk.ensureAuth(cfg).then(function (ctx) {
        sdkRef = ctx.sdk; dbRef = ctx.db; uid = ctx.uid;
        const db = sdkRef.db;
        let tries = 0;

        function attemptCreate() {
          if (tries >= 5) return Promise.reject(new Error('방 코드 생성 실패. 다시 시도해 주세요.'));
          tries += 1;
          const code = randomCode();
          const now = FbSdk.serverNow();
          return db.runTransaction(db.ref(dbRef, roomPath(code, 'meta')), function (curr) {
            if (curr && curr.expiresAt > now) return;
            return {
              code: code, status: 'waiting', hostId: uid,
              createdAt: db.serverTimestamp(), updatedAt: db.serverTimestamp(),
              expiresAt: now + global.CoopConfig.roomTtlMs,
              startAt: 0, matchDuration: global.CoopPhysics.MATCH_DURATION, endReason: ''
            };
          }).then(function (res) {
            if (!res.committed) return attemptCreate();
            return Promise.all([
              db.remove(db.ref(dbRef, roomPath(code, 'players'))),
              db.remove(db.ref(dbRef, roomPath(code, 'inputs'))),
              db.remove(db.ref(dbRef, roomPath(code, 'slots'))),
              db.remove(db.ref(dbRef, roomPath(code, 'state')))
            ]).then(function () {
              return db.set(db.ref(dbRef, roomPath(code, 'slots/0')), uid);
            }).then(function () {
              isHost = true;
              return writeSelfMember(code, profile, 'L', 0);
            }).then(function () {
              bindConnectionWatcher();
              subscribeRoom(code);
              return { code: code, uid: uid, transport: 'firebase' };
            });
          });
        }
        return attemptCreate();
      });
    }

    function joinRoom(cfg, code, profile) {
      return FbSdk.ensureAuth(cfg).then(function (ctx) {
        sdkRef = ctx.sdk; dbRef = ctx.db; uid = ctx.uid;
        const db = sdkRef.db;
        return db.get(db.ref(dbRef, roomPath(code, 'meta'))).then(function (snap) {
          const meta = snap.val();
          if (!meta) throw new Error('존재하지 않는 방 코드입니다.');
          if (meta.expiresAt <= FbSdk.serverNow()) throw new Error('만료된 방입니다. 새 방을 만들어 주세요.');
          if (meta.status !== 'waiting') throw new Error('이미 배달 중이거나 종료된 방입니다.');
          return tryClaimSlot(code, uid);
        }).then(function (slotIdx) {
          isHost = false;
          return writeSelfMember(code, profile, slotIdx % 2 === 1 ? 'R' : 'L', slotIdx);
        }).then(function () {
          bindConnectionWatcher();
          subscribeRoom(code);
          return { code: code, uid: uid, transport: 'firebase' };
        });
      });
    }

    function startMatch() {
      if (!isHost || !roomCode || !sdkRef) return Promise.resolve();
      const db = sdkRef.db;
      const now = FbSdk.serverNow();
      return db.update(db.ref(dbRef, roomPath(roomCode, 'meta')), {
        status: 'playing', startAt: now + 2200, updatedAt: db.serverTimestamp(),
        expiresAt: now + global.CoopConfig.roomTtlMs, endReason: ''
      });
    }

    function finishMatch(snapshot, endReason) {
      if (!isHost || !roomCode || !sdkRef) return Promise.resolve();
      const db = sdkRef.db;
      snapshot.updatedAt = db.serverTimestamp();
      return Promise.all([
        db.set(db.ref(dbRef, roomPath(roomCode, 'state')), snapshot),
        db.update(db.ref(dbRef, roomPath(roomCode, 'meta')), {
          status: 'finished', updatedAt: db.serverTimestamp(),
          expiresAt: FbSdk.serverNow() + 5 * 60 * 1000,
          endReason: String(endReason || '').slice(0, 40)
        })
      ]).catch(function () {});
    }

    function pushHostState(snapshot) {
      if (!isHost || !roomCode || !sdkRef) return;
      const now = Date.now();
      if (now - lastStateWrite < global.CoopConfig.hostWriteMs) return;
      lastStateWrite = now;
      snapshot.updatedAt = sdkRef.db.serverTimestamp();
      sdkRef.db.set(sdkRef.db.ref(dbRef, roomPath(roomCode, 'state')), snapshot).catch(function () {});
    }

    function flushInput() {
      if (!queuedInput || !roomCode || !sdkRef) return;
      lastInputWrite = Date.now();
      const payload = queuedInput;
      queuedInput = null;
      sdkRef.db.set(sdkRef.db.ref(dbRef, roomPath(roomCode, 'inputs/' + uid)), payload).catch(function () {});
    }

    function writeGuestInput(patch) {
      if (!roomCode || !sdkRef || !uid) return;
      lastInputObj = Object.assign({}, lastInputObj, patch);
      queuedInput = Object.assign({ updatedAt: sdkRef.db.serverTimestamp() }, lastInputObj);
      const wait = Math.max(0, global.CoopConfig.inputWriteMs - (Date.now() - lastInputWrite));
      if (wait === 0 && !inputTimer) flushInput();
      else if (!inputTimer) inputTimer = setTimeout(function () { inputTimer = null; flushInput(); }, wait);
    }

    function leaveRoom() {
      clearTimeout(inputTimer);
      inputTimer = null; queuedInput = null;
      if (unsubRoom) { unsubRoom(); unsubRoom = null; }
      if (unsubConn) { unsubConn(); unsubConn = null; }
      if (roomCode && sdkRef && uid) {
        const db = sdkRef.db;
        FbSdk.cancelPresenceDisconnect(sdkRef, dbRef, roomPath(roomCode), uid, mySlot);
        db.remove(db.ref(dbRef, roomPath(roomCode, 'players/' + uid))).catch(function () {});
        db.remove(db.ref(dbRef, roomPath(roomCode, 'inputs/' + uid))).catch(function () {});
        if (mySlot >= 0) db.remove(db.ref(dbRef, roomPath(roomCode, 'slots/' + mySlot))).catch(function () {});
      }
      roomCode = ''; mySlot = -1; myProfile = null; isHost = false;
    }

    return {
      getUid: function () { return uid; },
      isHost: function () { return isHost; },
      serverNow: FbSdk.serverNow,
      createRoom: createRoom, joinRoom: joinRoom, startMatch: startMatch,
      finishMatch: finishMatch, pushHostState: pushHostState,
      writeInput: writeGuestInput, leaveRoom: leaveRoom
    };
  }

  global.CoopNetFirebase = { create: createFirebaseDriver };
})(window);
