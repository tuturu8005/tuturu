import {
  rtdb, ref, set, update, remove, onValue, onChildAdded, onChildChanged, onChildRemoved, onDisconnect
} from "./firebase-paradox.js?v=4";

export function createParadoxMultiplayer({
  onPlayersChanged,
  onCaseStateChanged,
  onElevatorChanged,
  onEscapeShared,
  onBodiesChanged,
  onSabotageChanged,
  onMeetingChatAdded,
  onVotesChanged,
  onKilledEvent,
  onPingEvent,
  onOutcomeShared,
  onPingMs
}) {
  let roomCode = "";
  let myId = "";
  let myNick = "";
  let unsubs = [];
  let myPlayerRef = null;
  let stateRef = null;
  let elevRef = null;
  let escapeRef = null;
  let bodiesRef = null;
  let sabotageRef = null;
  let meetChatRef = null;
  let votesRef = null;
  let eventsRef = null;
  let lastSendAt = 0;
  let lastSig = "";
  let timeOffset = 0;
  let pingMeasured = 0;

  const players = new Map();
  let state = {
    phase: "LOBBY", // LOBBY | PLAY | MEETING | END
    hostId: "",
    seed: 0,
    scope: "RANDOM",
    aiCount: 0,
    impostorId: "",
    meeting: null,
    ejectResult: null,
    outcome: null
  };

  function safeKey(s) { return String(s || "p").replace(/[.#$\[\]\/]/g, "_"); }

  function joinRoom(code, nick) {
    leaveRoom();
    roomCode = String(code || "3416").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 12) || "3416";
    myNick = String(nick || "크루원").trim().slice(0, 12) || "크루원";
    myId = `${safeKey(myNick)}_${Math.random().toString(36).slice(2, 6)}`;

    const base = `rooms/paradox_3416/${roomCode}`;
    const playersRef = ref(rtdb, `${base}/players`);
    myPlayerRef = ref(rtdb, `${base}/players/${myId}`);
    stateRef = ref(rtdb, `${base}/state`);
    elevRef = ref(rtdb, `${base}/elevator`);
    escapeRef = ref(rtdb, `${base}/escape`);
    bodiesRef = ref(rtdb, `${base}/bodies`);
    sabotageRef = ref(rtdb, `${base}/sabotage`);
    meetChatRef = ref(rtdb, `${base}/meetingChat`);
    votesRef = ref(rtdb, `${base}/votes`);
    eventsRef = ref(rtdb, `${base}/events`);

    unsubs.push(onValue(ref(rtdb, ".info/serverTimeOffset"), (s) => { timeOffset = s.val() || 0; }));
    unsubs.push(onValue(ref(rtdb, ".info/connected"), (s) => {
      if (s.val() === true && myPlayerRef) onDisconnect(myPlayerRef).remove().catch(() => {});
    }));

    const upsert = (snap) => {
      const k = snap.key, d = snap.val();
      if (!k || !d) return;
      const prev = players.get(k);
      if (!prev) players.set(k, { id: k, ...d, curX: d.x || 3.2, curZ: d.z || 4.8 });
      else Object.assign(prev, d);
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

    unsubs.push(onValue(stateRef, (snap) => {
      if (snap.exists()) state = { ...state, ...snap.val() };
      else state = { phase: "LOBBY", hostId: getHostId(), seed: 0, scope: "RANDOM", aiCount: 0, impostorId: "", meeting: null, ejectResult: null, outcome: null };
      if (onCaseStateChanged) onCaseStateChanged(state);
      if (state.phase === "END" && state.outcome && onOutcomeShared) onOutcomeShared(state.outcome);
    }));

    unsubs.push(onValue(elevRef, (snap) => { if (snap.exists() && onElevatorChanged) onElevatorChanged(snap.val()); }));
    unsubs.push(onValue(escapeRef, (snap) => { if (onEscapeShared) onEscapeShared(snap.exists() ? snap.val() : {}); }));
    unsubs.push(onValue(bodiesRef, (snap) => { if (onBodiesChanged) onBodiesChanged(snap.exists() ? snap.val() : {}); }));
    unsubs.push(onValue(sabotageRef, (snap) => { if (onSabotageChanged) onSabotageChanged(snap.exists() ? snap.val() : null); }));
    unsubs.push(onChildAdded(meetChatRef, (snap) => { const d = snap.val(); if (d && onMeetingChatAdded) onMeetingChatAdded(d); }));
    unsubs.push(onValue(votesRef, (snap) => { if (onVotesChanged) onVotesChanged(snap.exists() ? snap.val() : {}); }));

    const joinedAt = Date.now();
    unsubs.push(onChildAdded(eventsRef, (snap) => {
      const ev = snap.val();
      if (!ev || (ev.at || 0) < joinedAt - 2000) return;
      if (ev.type === "kill" && ev.targetId === myId && onKilledEvent) onKilledEvent(ev);
      else if (ev.type === "ping" && onPingEvent) onPingEvent(ev);
    }));

    return { roomCode, myId, myNick };
  }

  function getHostId() {
    let oldest = null;
    players.forEach((p) => { if (!oldest || (p.joinedAt || 0) < (oldest.joinedAt || 0)) oldest = p; });
    return oldest ? oldest.id : myId;
  }

  function electHostIfNeeded() {
    const h = getHostId();
    if (h === myId && stateRef && state.hostId !== myId) update(stateRef, { hostId: myId }).catch(() => {});
  }

  function sendMyPos(x, z, yaw, alive, colorHex, joinedAt, force = false, inCctv = false) {
    if (!myPlayerRef) return;
    const now = performance.now();
    const rx = +Number(x).toFixed(2), rz = +Number(z).toFixed(2), ry = +Number(yaw).toFixed(2);
    const sig = `${rx}|${rz}|${ry}|${alive ? 1 : 0}|${inCctv ? 1 : 0}`;
    if (!force && now - lastSendAt < (sig === lastSig ? 1200 : 90)) return;
    lastSendAt = now; lastSig = sig;
    const t0 = performance.now();
    set(myPlayerRef, { nick: myNick, joinedAt, x: rx, z: rz, yaw: ry, alive: alive !== false, colorHex: colorHex || 0x38bdf8, inCctv: !!inCctv }).then(() => {
      if (!pingMeasured) { pingMeasured = Math.round(performance.now() - t0); if (onPingMs) onPingMs(pingMeasured); }
    }).catch(() => {});
  }

  function startNewMatch(seed, scope = "RANDOM", aiCount = 0, impostorId = "") {
    if (!stateRef) return;
    [escapeRef, bodiesRef, sabotageRef, meetChatRef, votesRef].forEach((r) => { if (r) remove(r).catch(() => {}); });
    const next = {
      phase: "PLAY", hostId: getHostId(), seed, scope, aiCount, impostorId,
      meeting: null, ejectResult: null, outcome: null,
      updatedAt: Date.now() + timeOffset
    };
    state = next;
    set(stateRef, next).catch(() => {});
  }

  function resetToLobby() {
    if (!stateRef) return;
    const next = { phase: "LOBBY", hostId: getHostId(), seed: 0, scope: "RANDOM", aiCount: 0, impostorId: "", meeting: null, ejectResult: null, outcome: null, updatedAt: Date.now() + timeOffset };
    state = next;
    set(stateRef, next).catch(() => {});
  }

  function patchState(patch) {
    if (!stateRef) return;
    state = { ...state, ...patch };
    update(stateRef, { ...patch, updatedAt: Date.now() + timeOffset }).catch(() => {});
  }

  function patchEscape(patch) { if (escapeRef) update(escapeRef, patch).catch(() => {}); }
  function setElevatorState(nextElev) { if (elevRef) set(elevRef, { ...nextElev, updatedAt: Date.now() + timeOffset }).catch(() => {}); }
  function addBody(bodyObj) { if (bodiesRef) set(ref(rtdb, `rooms/paradox_3416/${roomCode}/bodies/${bodyObj.id}`), bodyObj).catch(() => {}); }
  function clearBodies() { if (bodiesRef) remove(bodiesRef).catch(() => {}); }
  function setSabotage(sabObj) { if (sabotageRef) { if (sabObj) set(sabotageRef, sabObj).catch(() => {}); else remove(sabotageRef).catch(() => {}); } }
  function startMeeting(meetingInfo) {
    if (!stateRef) return;
    if (meetChatRef) remove(meetChatRef).catch(() => {});
    if (votesRef) remove(votesRef).catch(() => {});
    patchState({ phase: "MEETING", meeting: meetingInfo, ejectResult: null });
  }
  function sendMeetingChat(text) {
    if (!meetChatRef) return;
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    set(ref(rtdb, `rooms/paradox_3416/${roomCode}/meetingChat/${id}`), { who: myNick, fromId: myId, text: String(text).slice(0, 90), at: Date.now() + timeOffset }).catch(() => {});
  }
  function castVote(targetId) { if (votesRef) set(ref(rtdb, `rooms/paradox_3416/${roomCode}/votes/${myId}`), targetId).catch(() => {}); }
  function sendKillEvent(targetId) {
    if (!eventsRef) return;
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    set(ref(rtdb, `rooms/paradox_3416/${roomCode}/events/${id}`), { type: "kill", targetId, byId: myId, byNick: myNick, at: Date.now() + timeOffset }).catch(() => {});
  }
  function sendCoopPing(x, z, floor, label) {
    if (!eventsRef) return;
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    set(ref(rtdb, `rooms/paradox_3416/${roomCode}/events/${id}`), { type: "ping", byNick: myNick, x: +x.toFixed(2), z: +z.toFixed(2), floor, label, at: Date.now() + timeOffset }).catch(() => {});
  }
  function shareOutcome(outcome) {
    if (!stateRef) return;
    patchState({ phase: "END", outcome: { ...outcome, by: myNick, at: Date.now() + timeOffset } });
  }

  function leaveRoom() {
    unsubs.forEach((u) => { try { u(); } catch (_) {} });
    unsubs = [];
    if (myPlayerRef) { remove(myPlayerRef).catch(() => {}); myPlayerRef = null; }
    players.clear();
    roomCode = ""; lastSig = ""; pingMeasured = 0;
    state = { phase: "LOBBY", hostId: "", seed: 0, scope: "RANDOM", aiCount: 0, impostorId: "", meeting: null, ejectResult: null, outcome: null };
  }

  return {
    joinRoom, leaveRoom, sendMyPos, startNewMatch, resetToLobby, patchState, patchEscape, setElevatorState,
    addBody, clearBodies, setSabotage, startMeeting, sendMeetingChat, castVote, sendKillEvent, sendCoopPing, shareOutcome,
    getPlayers: () => players, getState: () => state, getMyId: () => myId, getMyNick: () => myNick,
    isHost: () => getHostId() === myId, serverNow: () => Date.now() + timeOffset
  };
}
