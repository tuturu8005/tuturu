import { rtdb } from "./firebase-config.js";
import {
  ref, set, remove, onDisconnect, onValue,
  onChildAdded, onChildChanged, onChildRemoved
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// 전 게임 공용 초저지연 실시간 멀티 동기화 엔진 (50ms 델타 + 60fps 예측 보간)
export function createRealtimeSync(roomName, myNick, playersMap, onCountChange) {
  const safeKey = String(myNick).replace(/[.#$\[\]\/]/g, "_");
  const roomRef = ref(rtdb, `rooms/${roomName}/players`);
  const myRef = ref(rtdb, `rooms/${roomName}/players/${safeKey}`);

  let timeOffset = 0;
  let pingMs = 0;
  let lastSendAt = 0;
  let lastPayload = null;
  let sendingPing = false;

  // 1. 서버 시각 오차 보정 (기기 간 시계 차이 제거)
  onValue(ref(rtdb, ".info/serverTimeOffset"), (snap) => {
    timeOffset = snap.val() || 0;
  });

  // 2. 연결 시 즉시 퇴장 예약(onDisconnect) 재등록
  onValue(ref(rtdb, ".info/connected"), (snap) => {
    if (snap.val() === true) {
      onDisconnect(myRef).remove().catch(() => {});
      if (lastPayload) pushNow(lastPayload);
    }
  });

  const emitCount = () => {
    if (onCountChange) onCountChange(playersMap.size + 1, pingMs);
  };

  // 3. 개별 유저 델타 수신 (움직인 사람 패킷만 초경량 수신)
  const upsertRemote = (snap) => {
    const key = snap.key;
    if (!key || key === safeKey) return;
    const d = snap.val();
    if (!d) return;

    const nick = d.n || key;
    const prev = playersMap.get(nick);
    const rx = Number(d.x) || 0;
    const ry = Number(d.y) || 0;

    if (!prev) {
      playersMap.set(nick, {
        x: rx, y: ry, tx: rx, ty: ry,
        rx, ry, vx: d.vx || 0, vy: d.vy || 0,
        dir: d.d || 1, state: d.s || "normal",
        fever: d.s === "fever", walk: 0,
        t: d.t || (Date.now() + timeOffset)
      });
    } else {
      prev.rx = rx; prev.ry = ry;
      prev.vx = d.vx || 0; prev.vy = d.vy || 0;
      prev.dir = d.d || 1;
      prev.state = d.s || "normal";
      prev.fever = d.s === "fever";
      prev.t = d.t || (Date.now() + timeOffset);
    }
    emitCount();
  };

  const removeRemote = (snap) => {
    const d = snap.val();
    const nick = (d && d.n) || snap.key;
    playersMap.delete(nick);
    emitCount();
  };

  onChildAdded(roomRef, upsertRemote);
  onChildChanged(roomRef, upsertRemote);
  onChildRemoved(roomRef, removeRemote);

  function pushNow(p) {
    lastSendAt = performance.now();
    const packet = {
      n: myNick,
      x: Math.round(p.x),
      y: Math.round(p.y || 0),
      vx: Math.round(p.vx || 0),
      vy: Math.round(p.vy || 0),
      d: p.dir || 1,
      s: p.state || "normal",
      t: Date.now() + timeOffset
    };

    if (!sendingPing) {
      sendingPing = true;
      const t0 = performance.now();
      set(myRef, packet)
        .then(() => {
          pingMs = Math.round(performance.now() - t0);
          emitCount();
        })
        .catch(() => {})
        .finally(() => { sendingPing = false; });
    } else {
      set(myRef, packet).catch(() => {});
    }
  }

  // 4. 이동/상태 변경 시에만 50ms(20Hz) 전송, 정지·상태전환은 지연 없이 즉시 전송
  function send(p, force = false) {
    const now = performance.now();
    const prev = lastPayload;
    const stoppedNow = prev && (Math.abs(prev.vx) > 5 || Math.abs(prev.vy) > 5) && Math.abs(p.vx) < 2 && Math.abs(p.vy) < 2;
    const stateChanged = !prev || prev.state !== p.state || prev.dir !== p.dir;
    const moved = !prev || Math.abs(p.x - prev.x) >= 2 || Math.abs((p.y || 0) - (prev.y || 0)) >= 2;

    if (!force && !stoppedNow && !stateChanged) {
      if (!moved || now - lastSendAt < 50) return;
    }
    lastPayload = { ...p };
    pushNow(p);
  }

  // 5. 매 프레임 60fps 속도 예측 보간 (Dead Reckoning)
  function tick(dt) {
    const serverNow = Date.now() + timeOffset;
    const alpha = 1 - Math.exp(-20 * dt); // 프레임 독립 고속 추종

    playersMap.forEach((p) => {
      const age = Math.max(0, Math.min(0.22, (serverNow - p.t) / 1000));
      const predX = p.rx + p.vx * age;
      const predY = p.ry + p.vy * age;

      p.x += (predX - p.x) * alpha;
      p.y += (predY - p.y) * alpha;
      p.tx = p.x;
      p.ty = p.y;

      const moving = Math.abs(p.vx) > 5 || Math.abs(p.vy) > 5 || Math.abs(predX - p.x) > 1.5;
      p.walk = moving ? (p.walk || 0) + dt * 11 : 0;
    });
  }

  window.addEventListener("beforeunload", () => remove(myRef).catch(() => {}));

  return {
    send,
    tick,
    getPing: () => pingMs,
    getCount: () => playersMap.size + 1
  };
}
