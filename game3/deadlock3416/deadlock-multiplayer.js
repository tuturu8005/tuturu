import {
  rtdb, ref, set, update, remove, onValue, onChildAdded, onChildChanged, onChildRemoved, onDisconnect
} from "./firebase-deadlock.js?v=2";

export function createDeadlockMultiplayer({
  onPlayersChanged,
  onCaseStateChanged,
  onClueShared,
  onPuzzleShared,
  onOutcomeShared,
  onPingMs
}) {
  let roomCode = "";
  let myId = "";
  let myNick = "";
  let unsubs = [];
  let myPlayerRef = null;
  let stateRef = null;
  let cluesRef = null;
  let puzzlesRef = null;
  let lastSendAt = 0;
  let lastSig = "";
  let pingMeasured = 0;

  const players = new Map();
  let state = { hostId: "", seed: 0, outcome: null };

  function safeKey(s) { return String(s || "p").replace(/[.#$\[\]\/]/g, "_"); }

  function joinRoom(code, nick) {
    leaveRoom();
    roomCode = String(code || "3416").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 12) || "3416";
    myNick = String(nick || "수사관").trim().slice(0, 12) || "수사관";
    myId = `${safeKey(myNick)}_${Math.random().toString(36).slice(2, 6)}`;

    const base = `rooms/deadlock_3416/${roomCode}`;
    const playersRef = ref(rtdb, `${base}/players`);
    myPlayerRef = ref(rtdb, `${base}/players/${myId}`);
    stateRef = ref(rtdb, `${base}/state`);
    cluesRef = ref(rtdb, `${base}/clues`);
    puzzlesRef = ref(rtdb, `${base}/puzzles`);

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
      if (snap.exists()) {
        state = { ...state, ...snap.val() };
        if (onCaseStateChanged) onCaseStateChanged(state);
        if (state.outcome && onOutcomeShared) onOutcomeShared(state.outcome);
      } else if (getHostId() === myId) {
        // 첫 입장 방장이 즉시 새 사건 시드 발급!
        const newSeed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
        setCaseSeed(newSeed);
      }
    }));

    unsubs.push(onChildAdded(cluesRef, (snap) => {
      const d = snap.val();
      if (snap.key && d && onClueShared) onClueShared(snap.key, d);
    }));

    unsubs.push(onValue(puzzlesRef, (snap) => {
      if (snap.exists() && onPuzzleShared) onPuzzleShared(snap.val());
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
    if (h === myId && stateRef && state.hostId !== myId) {
      update(stateRef, { hostId: myId }).catch(() => {});
    }
  }

  function sendMyPos(x, z, yaw, joinedAt, force = false) {
    if (!myPlayerRef) return;
    const now = performance.now();
    const rx = +Number(x).toFixed(2), rz = +Number(z).toFixed(2), ry = +Number(yaw).toFixed(2);
    const sig = `${rx}|${rz}|${ry}`;
    if (!force && now - lastSendAt < (sig === lastSig ? 1200 : 95)) return;
    lastSendAt = now; lastSig = sig;
    const t0 = performance.now();
    set(myPlayerRef, { nick: myNick, joinedAt, x: rx, z: rz, yaw: ry }).then(() => {
      if (!pingMeasured) {
        pingMeasured = Math.round(performance.now() - t0);
        if (onPingMs) onPingMs(pingMeasured);
      }
    }).catch(() => {});
  }

  function setCaseSeed(seed) {
    if (!stateRef) return;
    remove(cluesRef).catch(() => {});
    remove(puzzlesRef).catch(() => {});
    const next = { hostId: getHostId(), seed, outcome: null, updatedAt: Date.now() };
    state = next;
    set(stateRef, next).catch(() => {});
  }

  function shareClue(clueId) {
    if (!cluesRef) return;
    set(ref(rtdb, `rooms/deadlock_3416/${roomCode}/clues/${clueId}`), { by: myNick, at: Date.now() }).catch(() => {});
  }

  function sharePuzzle(patch) {
    if (!puzzlesRef) return;
    update(puzzlesRef, patch).catch(() => {});
  }

  function shareOutcome(outcome) {
    if (!stateRef) return;
    update(stateRef, { outcome: { ...outcome, by: myNick, at: Date.now() } }).catch(() => {});
  }

  function leaveRoom() {
    unsubs.forEach((u) => { try { u(); } catch (_) {} });
    unsubs = [];
    if (myPlayerRef) { remove(myPlayerRef).catch(() => {}); myPlayerRef = null; }
    players.clear();
    roomCode = ""; lastSig = ""; pingMeasured = 0;
    state = { hostId: "", seed: 0, outcome: null };
  }

  return {
    joinRoom, leaveRoom, sendMyPos, setCaseSeed, shareClue, sharePuzzle, shareOutcome,
    getPlayers: () => players, getMyId: () => myId, getMyNick: () => myNick,
    isHost: () => getHostId() === myId
  };
}
