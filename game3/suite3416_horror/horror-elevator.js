// ★ v2 실시간 공유 엘리베이터 엔진 (34F 북측 1호기 <-> 1F 고층부 6호기) ★
//   - 모든 플레이어가 단 1대의 실제 엘리베이터 카를 공유!
//   - 문이 열릴 때 안에 술래나 숨는 사람이 타고 있으면 그대로 정면으로 마주침!

export const CABIN_34F = { x: 12.64, z: 15.18, minX: 11.65, maxX: 13.63, minZ: 14.20, maxZ: 16.22, callX: 14.19, callZ: 16.45 };
export const CABIN_1F  = { x: 115.65, z: 4.44, minX: 114.65, maxX: 116.65, minZ: 3.38, maxZ: 5.42, callX: 117.22, callZ: 3.15 };

const RIDE_SEQ_DOWN = [34, 31, 27, 23, 21, 12, 4, 2, 1];
const RIDE_SEQ_UP   = [1, 2, 4, 12, 21, 23, 27, 31, 34];
const TRANSIT_MS    = 6200; // 6.2초 밀실 동승 공포 시간!
const DWELL_MS      = 5200; // 문 열림 유지 5.2초 (급하면 닫기 버튼으로 바로 쾅!)

export function isInsideCabin34(x, z) {
  return x >= CABIN_34F.minX && x <= CABIN_34F.maxX && z >= CABIN_34F.minZ && z <= CABIN_34F.maxZ;
}

export function isInsideCabin1F(x, z) {
  return x >= CABIN_1F.minX && x <= CABIN_1F.maxX && z >= CABIN_1F.minZ && z <= CABIN_1F.maxZ;
}

export function isNearCall34(x, z) {
  return Math.hypot(x - CABIN_34F.callX, z - CABIN_34F.callZ) < 2.6 || Math.hypot(x - CABIN_34F.x, z - 16.8) < 2.2;
}

export function isNearCall1F(x, z) {
  return Math.hypot(x - CABIN_1F.callX, z - CABIN_1F.callZ) < 2.6 || Math.hypot(x - CABIN_1F.x, z - 2.8) < 2.2;
}

export function createSharedElevatorController({
  getZone6,
  getZone7,
  getNow,
  isAuthority,
  publishState,
  onFloorArrivedForRider,
  onToast,
  audio
}) {
  let state = {
    floor: 34,            // 현재(또는 출발) 층: 34 | 1
    targetFloor: 34,      // 목적지 층: 34 | 1
    phase: "IDLE",        // IDLE | DOOR_OPEN | CLOSING | MOVING
    doorOpenUntil: 0,     // DOOR_OPEN 자동 닫힘 시각
    closeStartAt: 0,      // CLOSING 시작 시각
    moveStartAt: 0,       // MOVING 시작 시각
    pendingFloor: 0,      // 문 닫힌 뒤 이동할 예약 층 (0=없음, 1 or 34)
    seq: 0
  };

  let lastAppliedSeq = -1;
  let lastShownFloor = 34;
  let lastMoveChimeSeq = -1;
  let transportedMoveSeq = -1;

  function applyRemoteState(remote) {
    if (!remote || typeof remote !== "object") return;
    if ((remote.seq || 0) < lastAppliedSeq) return;
    lastAppliedSeq = remote.seq || 0;
    state = { ...state, ...remote };
  }

  function commit(patch) {
    state = { ...state, ...patch, seq: (state.seq || 0) + 1 };
    lastAppliedSeq = state.seq;
    if (publishState) publishState(state);
  }

  // 외부 호출 버튼 (34F 또는 1F 홀에서 [E] / 버튼)
  function requestCallFromHall(hallFloor, callerNick = "") {
    const now = getNow();
    if (state.phase === "MOVING") {
      if (state.targetFloor === hallFloor) {
        onToast(`🛗 엘리베이터가 이미 ${hallFloor}F로 오고 있습니다!`);
      } else {
        commit({ pendingFloor: hallFloor });
        onToast(`🛗 ${hallFloor}F 호출 예약됨! (${state.targetFloor}F 정차 후 올라/내려옵니다)`);
      }
      return;
    }
    if (state.floor === hallFloor) {
      // 이미 이 층에 있음 -> 문 즉시 열기!
      audio.play("door");
      commit({ phase: "DOOR_OPEN", targetFloor: hallFloor, doorOpenUntil: now + DWELL_MS });
      onToast(`🛗 [${hallFloor}F] 띵— ♪ 엘리베이터 문이 열립니다!`);
    } else {
      // 반대 층에 있음 -> 거기 문 닫고 이 층으로 호출!
      audio.play("click");
      if (state.phase === "DOOR_OPEN") {
        commit({ phase: "CLOSING", targetFloor: hallFloor, pendingFloor: hallFloor, closeStartAt: now });
      } else {
        commit({ phase: "MOVING", targetFloor: hallFloor, pendingFloor: 0, moveStartAt: now });
      }
      onToast(`🛗 [${hallFloor}F 호출] ${state.floor}F에서 엘리베이터가 출발합니다! (약 6초)`);
    }
  }

  // 캐빈 내부에서 목적지 층(1F / 34F) 누르기
  function requestFloorInside(destFloor) {
    const now = getNow();
    if (state.phase === "MOVING") return onToast("🛗 현재 운행 중입니다!");
    if (state.floor === destFloor) return onToast(`🛗 이미 ${destFloor}F에 있습니다.`);
    audio.play("click");
    if (state.phase === "DOOR_OPEN") {
      // 문 바로 안 닫고 예약 + 4.8초 자동 닫힘 대기 (급하면 닫기 버튼!)
      const nextUntil = Math.min(state.doorOpenUntil || (now + DWELL_MS), now + DWELL_MS);
      commit({ pendingFloor: destFloor, targetFloor: destFloor, doorOpenUntil: nextUntil });
      onToast(`🛗 [${destFloor}F 버튼 점등] 잠시 후 닫히고 출발합니다 (급하면 ▶|◀ 닫기!)`);
    } else {
      commit({ phase: "MOVING", targetFloor: destFloor, pendingFloor: 0, moveStartAt: now });
      onToast(`🛗 ${destFloor}F로 출발합니다!`);
    }
  }

  // 캐빈 내부에서 ▶|◀ 닫기 강제 입력 (술래 코앞에서 문 쾅 닫기!)
  function requestForceClose() {
    const now = getNow();
    if (state.phase !== "DOOR_OPEN") return;
    audio.play("door");
    commit({ phase: "CLOSING", closeStartAt: now, doorOpenUntil: 0 });
    onToast("▶|◀ 엘리베이터 문을 즉시 닫습니다!");
  }

  // 캐빈 내부에서 ◀|▶ 열기 입력
  function requestForceOpen() {
    const now = getNow();
    if (state.phase === "MOVING") return onToast("🛗 운행 중에는 문을 열 수 없습니다!");
    audio.play("door");
    commit({ phase: "DOOR_OPEN", doorOpenUntil: now + DWELL_MS });
    onToast("◀|▶ 엘리베이터 문을 엽니다!");
  }

  function update(dt, playerX, playerZ, on1F) {
    const now = getNow();
    const z6 = getZone6();
    const z7 = getZone7();

    // 1) 권한자(솔로 또는 멀티 방장)가 상태 머신 시간 전이 진행!
    if (isAuthority()) {
      if (state.phase === "DOOR_OPEN" && state.doorOpenUntil > 0 && now >= state.doorOpenUntil) {
        commit({ phase: "CLOSING", closeStartAt: now, doorOpenUntil: 0 });
      } else if (state.phase === "CLOSING" && now >= (state.closeStartAt || 0) + 1250) {
        if (state.pendingFloor && state.pendingFloor !== state.floor) {
          commit({ phase: "MOVING", targetFloor: state.pendingFloor, pendingFloor: 0, moveStartAt: now });
        } else {
          commit({ phase: "IDLE", pendingFloor: 0 });
        }
      } else if (state.phase === "MOVING" && now >= (state.moveStartAt || 0) + TRANSIT_MS) {
        const arrived = state.targetFloor;
        commit({
          floor: arrived,
          targetFloor: arrived,
          phase: "DOOR_OPEN",
          doorOpenUntil: now + DWELL_MS,
          moveStartAt: 0
        });
      }
    }

    // 2) 현재 3D 문 개폐 목표값 동기화 (34F #1 & 1F #6)
    const open34 = state.phase === "DOOR_OPEN" && state.floor === 34;
    const open1F = state.phase === "DOOR_OPEN" && state.floor === 1;

    const animDoor = (ed, wantOpen) => {
      if (!ed) return;
      ed.target = wantOpen ? 0.88 : 0.0;
      const diff = ed.target - ed.open;
      if (Math.abs(diff) > 0.001) {
        ed.open = Math.abs(diff) < 0.01 ? ed.target : ed.open + diff * Math.min(1, dt * 4.5);
        const vis = Math.max(0.06, 1.0 - ed.open);
        const curW = ed.leafW * vis;
        ed.lMesh.scale.x = vis;
        ed.rMesh.scale.x = vis;
        ed.lMesh.position.x = (ed.ex - ed.leafW) + curW / 2;
        ed.rMesh.position.x = (ed.ex + ed.leafW) - curW / 2;
      }
      if (ed.colBox) ed.colBox.disabled = ed.open > 0.58;
    };

    if (z6 && z6.elevatorDoors && z6.elevatorDoors[0]) {
      animDoor(z6.elevatorDoors[0], open34);
      // 2호기는 호러 모드에서 항상 닫힘 유지
      if (z6.elevatorDoors[1]) animDoor(z6.elevatorDoors[1], false);
    }
    if (z7 && z7.lobbyElevDoors && z7.lobbyElevDoors[0]) {
      animDoor(z7.lobbyElevDoors[0], open1F);
    }

    // 3) 주행 중 상단 가로 빨간색 층수바 실시간 갱신!
    let dispFloor = state.floor;
    let dirArrow = "";
    if (state.phase === "MOVING") {
      const p = Math.max(0, Math.min(1, (now - (state.moveStartAt || now)) / TRANSIT_MS));
      const arr = state.targetFloor === 1 ? RIDE_SEQ_DOWN : RIDE_SEQ_UP;
      dispFloor = arr[Math.min(arr.length - 1, Math.floor(p * arr.length))];
      dirArrow = state.targetFloor === 1 ? "▼ " : "▲ ";
    }
    if (dispFloor !== lastShownFloor) {
      lastShownFloor = dispFloor;
      if (z6 && z6.setCabinDisplay) z6.setCabinDisplay(dispFloor, dirArrow, state.pendingFloor || null);
      if (z7 && z7.setCabinDisplay) z7.setCabinDisplay(dispFloor, dirArrow, state.pendingFloor || null);
    }

    // 4) ★ 핵심: 플레이어가 엘리베이터 캐빈 안에 타고 있고 운행이 도착해 DOOR_OPEN이 되면 목적지 층으로 자동 동승 이동! ★
    const riding34 = !on1F && isInsideCabin34(playerX, playerZ);
    const riding1F = on1F && isInsideCabin1F(playerX, playerZ);
    const inAnyCabin = riding34 || riding1F;

    if (state.phase === "DOOR_OPEN" && state.seq !== transportedMoveSeq) {
      if (riding34 && state.floor === 1) {
        transportedMoveSeq = state.seq;
        // 34F 캐빈 내 상대 위치 그대로 1F 6호기 캐빈(180° 회전!)으로 이동!
        const relX = playerX - CABIN_34F.x;
        const relZ = playerZ - CABIN_34F.z;
        const nx = CABIN_1F.x - relX;
        const nz = CABIN_1F.z - relZ;
        if (onFloorArrivedForRider) onFloorArrivedForRider(1, nx, nz);
      } else if (riding1F && state.floor === 34) {
        transportedMoveSeq = state.seq;
        const relX = playerX - CABIN_1F.x;
        const relZ = playerZ - CABIN_1F.z;
        const nx = CABIN_34F.x - relX;
        const nz = CABIN_34F.z - relZ;
        if (onFloorArrivedForRider) onFloorArrivedForRider(34, nx, nz);
      }
    }

    // 도착 차임 사운드 (근처에 있을 때)
    if (state.phase === "DOOR_OPEN" && state.seq !== lastMoveChimeSeq) {
      lastMoveChimeSeq = state.seq;
      const near = inAnyCabin || (!on1F && isNearCall34(playerX, playerZ)) || (on1F && isNearCall1F(playerX, playerZ));
      if (near) audio.play("ping");
    }

    return {
      state,
      dispFloor,
      dirArrow,
      inCabin: inAnyCabin,
      isMoving: state.phase === "MOVING"
    };
  }

  return {
    applyRemoteState,
    requestCallFromHall,
    requestFloorInside,
    requestForceClose,
    requestForceOpen,
    update,
    getState: () => state
  };
}
