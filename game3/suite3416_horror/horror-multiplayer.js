import {
  rtdb, ref, set, update, remove, onValue, onChildAdded, onChildChanged, onChildRemoved, onDisconnect
} from "./firebase-horror.js?v=10";

export function createHorrorMultiplayer({
  onPlayersChanged,
  onPaintChanged,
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
  let myPaintRef = null;
  let roomStateRef = null;
  let elevStateRef = null;
  let eventsRef = null;
  let lastSendAt = 0;
  let lastSig = "";
  let timeOffset = 0;
  let pingMeasured = 0;

  const players = new Map();
  const paints = new Map();
  let roomState = {
    phase: "LOBBY",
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
    const paintsRef = ref(rtdb, `${base}/paints`);
    myPlayerRef = ref(rtdb, `${base}/players/${myId}`);
    myPaintRef = ref(rtdb, `${base}/paints/${myId}`);
    roomStateRef = ref(rtdb, `${base}/state`);
    elevStateRef = ref(rtdb, `${base}/elevator`);
    eventsRef = ref(rtdb, `${base}/events`);

    unsubs.push(onValue(ref(rtdb, ".info/serverTimeOffset"), (s) => {
      timeOffset = s.val() || 0;
    }));

    unsubs.push(onValue(ref(rtdb, ".info/connected"), (s) => {
      if (s.val() === true) {
        if (myPlayerRef) onDisconnect(myPlayerRef).remove().catch(() => {});
        if (myPaintRef) onDisconnect(myPaintRef).remove().catch(() => {});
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
      paints.delete(snap.key);
      electHostIfNeeded();
      if (onPlayersChanged) onPlayersChanged(players, getHostId());
    }));

    // ★ v6 페인트 전용 채널: 칠할 때만 전송·수신 -> 평소 이동 패킷 90% 경량화 & 폰 발열 절감! ★
    const upsertPaint = (snap) => {
      const k = snap.key;
      const v = snap.val();
      if (!k) return;
      paints.set(k, typeof v === "string" ? v : "");
      if (onPaintChanged) onPaintChanged(k, paints.get(k));
    };
    unsubs.push(onChildAdded(paintsRef, upsertPaint));
    unsubs.push(onChildChanged(paintsRef, upsertPaint));
    unsubs.push(onChildRemoved(paintsRef, (snap) => {
      paints.delete(snap.key);
      if (onPaintChanged) onPaintChanged(snap.key, "");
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
      if (ev.type === "hit" && ev.targetId === myId && onHitReceived) onHitReceived(ev);
      else if (ev.type === "ping" && ev.fromId !== myId && onPingReceived) onPingReceived(ev);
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
    const sig = `${x}|${y}|${z}|${yaw}|${pkt.role}|${pkt.pose}|${pkt.scale}|${pkt.locked}|${pkt.alive}|${pkt.hp}|${pkt.attackSeq}`;
    // 정지 상태일 때는 1.2초 하트비트만 전송, 이동 중엔 85ms(12Hz) 전송 -> 발열/배터리 대폭 절감!
    const minInterval = sig === lastSig ? 1200 : 85;
    if (!force && now - lastSendAt < minInterval) return;
    lastSendAt = now;
    lastSig = sig;
    const t0 = performance.now();
    const payload = {
      nick: myNick,
      joinedAt: pkt.joinedAt || Date.now(),
      x, y, z,
      vx: +Number(pkt.vx || 0).toFixed(2),
      vz: +Number(pkt.vz || 0).toFixed(2),
      yaw, pitch,
      role: pkt.role || "hider",
      pose: pkt.pose || "stand",
      scale: +Number(pkt.scale || 1.0).toFixed(2),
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

  function sendMyPaint(dataUrl) {
    if (!myPaintRef) return;
    set(myPaintRef, dataUrl || "").catch(() => {});
  }

  function setRoomState(nextState) {
    if (!roomStateRef) return;
    const merged = { ...roomState, ...nextState, updatedAt: Date.now() + timeOffset };
    roomState = merged;
    set(roomStateRef, merged).catch(() => {});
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
    if (myPaintRef) { remove(myPaintRef).catch(() => {}); myPaintRef = null; }
    players.clear();
    paints.clear();
    roomCode = "";
    lastSig = "";
    pingMeasured = 0;
    roomState = { phase: "LOBBY", hostId: "", seekerId: "", phaseEndsAt: 0, winner: "", round: 0, roundSeed: 0 };
  }

  return {
    joinRoom,
    leaveRoom,
    sendMyState,
    sendMyPaint,
    setRoomState,
    setElevatorState,
    sendEvent,
    getPlayers: () => players,
    getPaint: (id) => paints.get(id) || "",
    getState: () => roomState,
    getMyId: () => myId,
    getRoomCode: () => roomCode,
    isHost: () => getHostId() === myId,
    serverNow: () => Date.now() + timeOffset
  };
}
