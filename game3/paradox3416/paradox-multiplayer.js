import {
  rtdb, ref, set, update, remove, onValue, onChildAdded, onChildChanged, onChildRemoved, onDisconnect
} from "./firebase-paradox.js?v=3";

export function createParadoxMultiplayer({
  onPlayersChanged,
  onStateChanged,
  onCloneAdded,
  onElevatorChanged,
  onEventReceived,
  onPingMs
}) {
  let roomCode = "";
  let myId = "";
  let myNick = "";
  let unsubs = [];
  let myPlayerRef = null;
  let roomStateRef = null;
  let clonesRef = null;
  let elevRef = null;
  let eventsRef = null;
  let lastSendAt = 0;
  let lastSig = "";
  let timeOffset = 0;
  let pingMeasured = 0;

  const players = new Map();
  let roomState = {
    phase: "LOBBY", // LOBBY | PLAY | END
    hostId: "",
    loopNum: 1,
    loopEndsAt: 0,
    matchId: 0,
    winnerNick: "",
    winnerScore: 0
  };

  function safeKey(s) {
    return String(s || "p").replace(/[.#$\[\]\/]/g, "_");
  }

  function joinRoom(code, nick) {
    leaveRoom();
    roomCode = String(code || "3416").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 12) || "3416";
    myNick = String(nick || "요원").trim().slice(0, 12) || "요원";
    myId = `${safeKey(myNick)}_${Math.random().toString(36).slice(2, 6)}`;

    const base = `rooms/paradox_3416/${roomCode}`;
    const playersRef = ref(rtdb, `${base}/players`);
    myPlayerRef = ref(rtdb, `${base}/players/${myId}`);
    roomStateRef = ref(rtdb, `${base}/state`);
    clonesRef = ref(rtdb, `${base}/clones`);
    elevRef = ref(rtdb, `${base}/elevator`);
    eventsRef = ref(rtdb, `${base}/events`);

    unsubs.push(onValue(ref(rtdb, ".info/serverTimeOffset"), (s) => {
      timeOffset = s.val() || 0;
    }));

    unsubs.push(onValue(ref(rtdb, ".info/connected"), (s) => {
      if (s.val() === true && myPlayerRef) {
        onDisconnect(myPlayerRef).remove().catch(() => {});
      }
    }));

    const upsert = (snap) => {
      const k = snap.key;
      const d = snap.val();
      if (!k || !d) return;
      const prev = players.get(k);
      if (!prev) {
        players.set(k, { id: k, ...d, curX: d.x || 3.0, curY: d.y || 0, curZ: d.z || 4.0, walkPhase: 0 });
      } else {
        Object.assign(prev, d);
      }
      electHostIfNeeded();
      if (onPlayersChanged) onPlayersChanged(players, getHostId());
    };

    unsubs.push(onChildAdded(playersRef, upsert));
    unsubs.push(onChildChanged(playersRef, upsert));
    unsubs.push(onChildRemoved(playersRef, (snap) => {
      players.delete(snap.key);
      electHostIfNeeded();
      if (onPlayersChanged) onPlayersChanged(players, getHostId());
    }));

    unsubs.push(onValue(roomStateRef, (snap) => {
      if (snap.exists()) {
        roomState = { ...roomState, ...snap.val() };
      } else {
        roomState = { phase: "LOBBY", hostId: getHostId(), loopNum: 1, loopEndsAt: 0, matchId: 0, winnerNick: "", winnerScore: 0 };
      }
      if (onStateChanged) onStateChanged(roomState);
    }));

    unsubs.push(onChildAdded(clonesRef, (snap) => {
      const d = snap.val();
      if (d && onCloneAdded) onCloneAdded(snap.key, d);
    }));

    unsubs.push(onValue(elevRef, (snap) => {
      if (snap.exists() && onElevatorChanged) onElevatorChanged(snap.val());
    }));

    const joinedAt = Date.now();
    unsubs.push(onChildAdded(eventsRef, (snap) => {
      const ev = snap.val();
      if (!ev || (ev.at || 0) < joinedAt - 2000) return;
      if (ev.fromId !== myId && onEventReceived) onEventReceived(ev);
    }));

    return { roomCode, myId, myNick };
  }

  function getHostId() {
    let oldest = null;
    players.forEach((p) => {
      if (!oldest || (p.joinedAt || 0) < (oldest.joinedAt || 0)) oldest = p;
    });
    return oldest ? oldest.id : myId;
  }

  function electHostIfNeeded() {
    const h = getHostId();
    if (h === myId && roomStateRef && roomState.hostId !== myId) {
      update(roomStateRef, { hostId: myId }).catch(() => {});
    }
  }

  function sendMyState(pkt, force = false) {
    if (!myPlayerRef) return;
    const now = performance.now();
    const x = +Number(pkt.x || 0).toFixed(2);
    const y = +Number(pkt.y || 0).toFixed(2);
    const z = +Number(pkt.z || 0).toFixed(2);
    const yaw = +Number(pkt.yaw || 0).toFixed(2);
    const pitch = +Number(pkt.pitch || 0).toFixed(2);
    const score = Math.round(pkt.score || 0);
    const hp = Math.round(pkt.hp ?? 100);
    const sig = `${x}|${y}|${z}|${yaw}|${score}|${hp}|${pkt.inCctv ? 1 : 0}`;
    const minInt = sig === lastSig ? 1200 : 85;
    if (!force && now - lastSendAt < minInt) return;
    lastSendAt = now;
    lastSig = sig;
    const t0 = performance.now();
    set(myPlayerRef, {
      nick: myNick,
      joinedAt: pkt.joinedAt || Date.now(),
      x, y, z,
      vx: +Number(pkt.vx || 0).toFixed(2),
      vz: +Number(pkt.vz || 0).toFixed(2),
      yaw, pitch,
      score, hp,
      inCctv: !!pkt.inCctv,
      t: Date.now() + timeOffset
    }).then(() => {
      if (!pingMeasured) {
        pingMeasured = Math.round(performance.now() - t0);
        if (onPingMs) onPingMs(pingMeasured);
      }
    }).catch(() => {});
  }

  function uploadClone(matchId, loopIdx, rec) {
    if (!clonesRef || !rec || !rec.frames || rec.frames.length < 2) return;
    const cid = `${matchId}_L${loopIdx}_${myId}`;
    set(ref(rtdb, `rooms/paradox_3416/${roomCode}/clones/${cid}`), {
      id: cid,
      matchId,
      ownerId: myId,
      nick: myNick,
      loopIdx,
      frames: rec.frames,
      events: rec.events || []
    }).catch(() => {});
  }

  function clearClonesNode() {
    if (!clonesRef) return;
    remove(clonesRef).catch(() => {});
  }

  function setRoomState(nextState) {
    if (!roomStateRef) return;
    const merged = { ...roomState, ...nextState, updatedAt: Date.now() + timeOffset };
    roomState = merged;
    set(roomStateRef, merged).catch(() => {});
  }

  function setElevatorState(nextElev) {
    if (!elevRef) return;
    set(elevRef, { ...nextElev, updatedAt: Date.now() + timeOffset }).catch(() => {});
  }

  function sendEvent(ev) {
    if (!eventsRef) return;
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    set(ref(rtdb, `rooms/paradox_3416/${roomCode}/events/${id}`), {
      ...ev,
      fromId: myId,
      fromNick: myNick,
      at: Date.now() + timeOffset
    }).catch(() => {});
  }

  function leaveRoom() {
    unsubs.forEach((u) => { try { u(); } catch (_) {} });
    unsubs = [];
    if (myPlayerRef) { remove(myPlayerRef).catch(() => {}); myPlayerRef = null; }
    players.clear();
    roomCode = "";
    lastSig = "";
    pingMeasured = 0;
    roomState = { phase: "LOBBY", hostId: "", loopNum: 1, loopEndsAt: 0, matchId: 0, winnerNick: "", winnerScore: 0 };
  }

  return {
    joinRoom,
    leaveRoom,
    sendMyState,
    uploadClone,
    clearClonesNode,
    setRoomState,
    setElevatorState,
    sendEvent,
    getPlayers: () => players,
    getState: () => roomState,
    getMyId: () => myId,
    getMyNick: () => myNick,
    getRoomCode: () => roomCode,
    isHost: () => getHostId() === myId,
    serverNow: () => Date.now() + timeOffset
  };
}
