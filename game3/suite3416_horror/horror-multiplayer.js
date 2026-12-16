import {
  rtdb, ref, set, update, remove, onValue, onChildAdded, onChildChanged, onChildRemoved, onDisconnect
} from "./firebase-horror.js?v=5";

export function createHorrorMultiplayer({
  onPlayersChanged,
  onStateChanged,
  onElevatorChanged,
  onHitReceived,
  onPingReceived,
  onPingMs
}) {
  let roomCode = "";
  let myId = "";
  let myNick = "";
  let unsubs = [];
  let myPlayerRef = null;
  let roomStateRef = null;
  let elevStateRef = null;
  let eventsRef = null;
  let lastSendAt = 0;
  let timeOffset = 0;
  let pingMeasured = 0;

  const players = new Map();
  let roomState = {
    phase: "LOBBY", // LOBBY | HIDE | HUNT | END
    hostId: "",
    seekerId: "",
    phaseEndsAt: 0,
    winner: "",
    round: 0,
    roundSeed: 0
  };

  function safeKey(s) {
    return String(s || "p").replace(/[.#$\[\]\/]/g, "_");
  }

  function joinRoom(code, nick) {
    leaveRoom();
    roomCode = String(code || "3416").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 12) || "3416";
    myNick = String(nick || "생존자").trim().slice(0, 12) || "생존자";
    myId = `${safeKey(myNick)}_${Math.random().toString(36).slice(2, 6)}`;

    const base = `rooms/chameleon_3416/${roomCode}`;
    const playersRef = ref(rtdb, `${base}/players`);
    myPlayerRef = ref(rtdb, `${base}/players/${myId}`);
    roomStateRef = ref(rtdb, `${base}/state`);
    elevStateRef = ref(rtdb, `${base}/elevator`);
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
        players.set(k, {
          id: k,
          ...d,
          curX: d.x || 4.5,
          curY: d.y || 0,
          curZ: d.z || 4.9,
          walkPhase: 0,
          lastAtkSeq: d.attackSeq || 0,
          atkStartMs: 0
        });
      } else {
        if ((d.attackSeq || 0) > (prev.lastAtkSeq || 0)) {
          prev.lastAtkSeq = d.attackSeq;
          prev.atkStartMs = performance.now();
        }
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
        roomState = { phase: "LOBBY", hostId: getHostId(), seekerId: "", phaseEndsAt: 0, winner: "", round: 0, roundSeed: 0 };
      }
      if (onStateChanged) onStateChanged(roomState);
    }));

    unsubs.push(onValue(elevStateRef, (snap) => {
      if (snap.exists() && onElevatorChanged) onElevatorChanged(snap.val());
    }));

    const joinedAt = Date.now();
    unsubs.push(onChildAdded(eventsRef, (snap) => {
      const ev = snap.val();
      if (!ev || (ev.at || 0) < joinedAt - 2000) return;
      if (ev.type === "hit" && ev.targetId === myId && onHitReceived) {
        onHitReceived(ev);
      } else if (ev.type === "ping" && ev.fromId !== myId && onPingReceived) {
        onPingReceived(ev);
      }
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
    if (!force && now - lastSendAt < 55) return;
    lastSendAt = now;
    const t0 = performance.now();
    const payload = {
      nick: myNick,
      joinedAt: pkt.joinedAt || Date.now(),
      x: +Number(pkt.x || 0).toFixed(2),
      y: +Number(pkt.y || 0).toFixed(2),
      z: +Number(pkt.z || 0).toFixed(2),
      vx: +Number(pkt.vx || 0).toFixed(2),
      vz: +Number(pkt.vz || 0).toFixed(2),
      yaw: +Number(pkt.yaw || 0).toFixed(2),
      pitch: +Number(pkt.pitch || 0).toFixed(2),
      role: pkt.role || "hider", // hider | seeker | spectator
      pose: pkt.pose || "stand",
      scale: +Number(pkt.scale || 1.0).toFixed(2),
      paint: pkt.paint || "",
      locked: !!pkt.locked,
      alive: pkt.alive !== false,
      hp: Math.round(pkt.hp ?? 100),
      attackSeq: pkt.attackSeq || 0,
      t: Date.now() + timeOffset
    };
    set(myPlayerRef, payload).then(() => {
      if (!pingMeasured) {
        pingMeasured = Math.round(performance.now() - t0);
        if (onPingMs) onPingMs(pingMeasured);
      }
    }).catch(() => {});
  }

  function setRoomState(nextState) {
    if (!roomStateRef) return;
    set(roomStateRef, { ...roomState, ...nextState, updatedAt: Date.now() + timeOffset }).catch(() => {});
  }

  function setElevatorState(nextElev) {
    if (!elevStateRef) return;
    set(elevStateRef, { ...nextElev, updatedAt: Date.now() + timeOffset }).catch(() => {});
  }

  function sendEvent(ev) {
    if (!eventsRef) return;
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    set(ref(rtdb, `rooms/chameleon_3416/${roomCode}/events/${id}`), {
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
    pingMeasured = 0;
  }

  return {
    joinRoom,
    leaveRoom,
    sendMyState,
    setRoomState,
    setElevatorState,
    sendEvent,
    getPlayers: () => players,
    getState: () => roomState,
    getMyId: () => myId,
    getRoomCode: () => roomCode,
    isHost: () => getHostId() === myId,
    serverNow: () => Date.now() + timeOffset
  };
}
