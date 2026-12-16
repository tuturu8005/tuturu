import { animateSuspectNpc } from "./paradox-entities.js?v=4";

// 34F 실내 + 복도 + 1F 로비 연결 보행 웨이포인트 (안전한 통로 좌표!)
const NAV_SUITE = [
  { id: 0, x: 4.35, z: 4.90, room: "메인룸 입구",    nbrs: [1, 2, 5] },
  { id: 1, x: 2.15, z: 5.75, room: "메인룸 소파",    nbrs: [0, 2, 3] },
  { id: 2, x: 2.85, z: 2.55, room: "메인룸 작업대",  nbrs: [0, 1, 3, 4] },
  { id: 3, x: 1.45, z: 0.70, room: "메인룸 북서",    nbrs: [1, 2, 4] },
  { id: 4, x: 2.55, z: -2.10, room: "침실",          nbrs: [2, 3, 6] },
  { id: 5, x: 6.75, z: 4.95, room: "현관 복도",      nbrs: [0, 7] },
  { id: 6, x: 6.85, z: -1.65, room: "메인 욕실",     nbrs: [4] },
  { id: 7, x: 6.25, z: 6.25, room: "게스트 화장실",  nbrs: [5] }
];

const NAV_CORR_EXTRA = [
  { id: 8,  x: 9.48,  z: 5.00,  room: "34층 중앙 복도",     nbrs: [5, 9, 10] },
  { id: 9,  x: 9.48,  z: -9.50, room: "34층 북측 복도",     nbrs: [8] },
  { id: 10, x: 9.48,  z: 11.40, room: "3418 앞 복도",       nbrs: [8, 11, 12] },
  { id: 11, x: 12.60, z: 11.40, room: "3418 화물·쓰레기실", nbrs: [10] },
  { id: 12, x: 14.20, z: 19.60, room: "34F 엘리베이터 홀",  nbrs: [10] }
];

const NAV_LOBBY = [
  { id: 0, x: 112.0, z: 0.50,  room: "1F 엘리베이터 홀",   nbrs: [1, 2] },
  { id: 1, x: 128.5, z: -8.50, room: "1F 로비 북측",       nbrs: [0, 2] },
  { id: 2, x: 132.5, z: 3.50,  room: "1F 그랜드 로비 중앙", nbrs: [0, 1, 3] },
  { id: 3, x: 132.8, z: 24.50, room: "1F 로비 남측 라운지", nbrs: [2] }
];

export function createLivingNpcSimulator() {
  const npcStates = new Map(); // susId -> { x, z, floor, yaw, curNode, nextNode, pauseT, walkPhase, roomName, killCd, sabCd, witnessedKillerId }

  function initFromCase(caseData) {
    npcStates.clear();
    if (!caseData) return;
    caseData.suspects.forEach((sp, i) => {
      const fl = sp.pos.floor || 34;
      const nav = fl === 1 ? NAV_LOBBY : (caseData.scope.allowCorridor ? [...NAV_SUITE, ...NAV_CORR_EXTRA] : NAV_SUITE);
      let bestN = 0, bestD = 999;
      nav.forEach((n, idx) => {
        const d = Math.hypot(n.x - sp.pos.x, n.z - sp.pos.z);
        if (d < bestD) { bestD = d; bestN = idx; }
      });
      npcStates.set(sp.id, {
        x: sp.pos.x,
        z: sp.pos.z,
        floor: fl,
        yaw: sp.pos.yaw || 0,
        curNode: bestN,
        nextNode: bestN,
        pauseT: 1.5 + i * 1.1,
        walkPhase: 0,
        roomName: sp.locLabel,
        killCd: 18.0 + Math.random() * 8.0, // 첫 암살 전 18~26초 여유
        sabCd: 26.0 + Math.random() * 10.0,
        witnessedKillerId: null,
        lastSeenWith: null
      });
    });
  }

  function update({
    dt, elapsed, caseData, suspectMeshes, playerPos, playerRole, playerAlive,
    bodies, sabotage, callbacks
  }) {
    if (!caseData) return;
    const on1FCam = playerPos.x > 80;
    const allowCorr = caseData.scope.allowCorridor;
    const nav34 = allowCorr
      ? NAV_SUITE.map((n, i) => (i === 5 ? { ...n, nbrs: [0, 7, 8] } : n)).concat(NAV_CORR_EXTRA)
      : NAV_SUITE;

    // 1) 모든 살아있는 NPC 보행 + 목격 메모리 업데이트
    caseData.suspects.forEach((sp) => {
      const m = suspectMeshes.get(sp.id);
      const st = npcStates.get(sp.id);
      if (!m || !st) return;
      if (!sp.alive) { m.visible = false; return; }

      st.killCd = Math.max(0, st.killCd - dt);
      st.sabCd = Math.max(0, st.sabCd - dt);

      const nav = st.floor === 1 ? NAV_LOBBY : nav34;
      let isMoving = false;

      if (st.pauseT > 0) {
        st.pauseT -= dt;
        if (st.pauseT <= 0) {
          const node = nav[st.curNode] || nav[0];
          const nbrs = node.nbrs || [0];
          // 사보타지가 켜져 있으면 크루원들이 수리 쪽으로 몰림!
          let pickId = nbrs[Math.floor(Math.random() * nbrs.length)];
          if (sabotage && sabotage.type === "lights" && st.floor === 34 && nbrs.includes(5)) pickId = 5;
          if (sabotage && sabotage.type === "meltdown" && st.floor === 34 && nbrs.includes(2)) pickId = 2;
          const idxFound = nav.findIndex((x) => x.id === pickId);
          st.nextNode = idxFound >= 0 ? idxFound : 0;
        }
      } else {
        const tgt = nav[st.nextNode] || nav[0];
        const dx = tgt.x - st.x, dz = tgt.z - st.z;
        const dist = Math.hypot(dx, dz);
        const speed = (sp.isCulprit && playerRole === "crewmate") ? 2.15 : 1.75;
        if (dist < 0.28) {
          st.curNode = st.nextNode;
          st.roomName = tgt.room;
          st.pauseT = 2.2 + Math.random() * 3.4;
          // 착한 AI 크루원이 태스크를 조금씩 진행!
          if (!sp.isCulprit && Math.random() < 0.22 && callbacks.onAiTaskTick) {
            callbacks.onAiTaskTick(sp);
          }
        } else {
          const desiredYaw = Math.atan2(dx, dz);
          let diff = desiredYaw - st.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          st.yaw += diff * Math.min(1, dt * 6.5);
          const step = Math.min(dist, speed * dt);
          st.x += (dx / dist) * step;
          st.z += (dz / dist) * step;
          st.walkPhase += dt * 8.5;
          isMoving = true;
        }
      }

      // sp.pos 실시간 동기화 (심문/이름표/충돌 일치!)
      sp.pos.x = st.x;
      sp.pos.z = st.z;
      sp.pos.yaw = st.yaw;
      sp.pos.floor = st.floor;
      sp.locLabel = st.roomName;

      // 근처 사람 목격 기록 (회의에서 진술용!)
      caseData.suspects.forEach((other) => {
        if (other.id === sp.id || !other.alive) return;
        const ost = npcStates.get(other.id);
        if (ost && ost.floor === st.floor && Math.hypot(ost.x - st.x, ost.z - st.z) < 4.5) {
          st.lastSeenWith = `${other.name} (${st.roomName})`;
        }
      });

      // ★ 2) 내가 크루원일 때: AI 임포스터(진범)가 실제로 암살 + 벤트 도주 + 사보타지 실행! ★
      if (playerRole === "crewmate" && sp.isCulprit && sp.alive) {
        // 2-A) 사보타지 발동 (아무 사보타지도 없을 때)
        if (!sabotage && st.sabCd <= 0) {
          st.sabCd = 38.0 + Math.random() * 14.0;
          const rSab = Math.random(); const sabType = rSab < 0.35 ? "lights" : (rSab < 0.62 ? "meltdown" : (rSab < 0.82 ? "invert" : "doors"));
          if (callbacks.onAiSabotage) callbacks.onAiSabotage(sabType);
        }

        // 2-B) 고립된 타겟(다른 AI 크루원 또는 플레이어!) 실시간 암살!
        if (st.killCd <= 0) {
          // 같은 층 2.3m 이내에 있고 다른 목격자가 5m 안에 없을 때 암살!
          const victims = [];
          caseData.suspects.forEach((v) => {
            if (v.id === sp.id || !v.alive) return;
            const vst = npcStates.get(v.id);
            if (vst && vst.floor === st.floor && Math.hypot(vst.x - st.x, vst.z - st.z) < 2.25) {
              victims.push({ kind: "npc", target: v, x: vst.x, z: vst.z });
            }
          });
          if (playerAlive && (playerPos.x > 80 ? 1 : 34) === st.floor && Math.hypot(playerPos.x - st.x, playerPos.z - st.z) < 2.05) {
            victims.push({ kind: "player", target: null, x: playerPos.x, z: playerPos.z });
          }

          if (victims.length > 0) {
            const pickV = victims[0];
            // 플레이어가 바로 옆에서 보고 있는지 체크 (목격자 기억!)
            const witnesses = [];
            caseData.suspects.forEach((w) => {
              if (w.id === sp.id || !w.alive || (pickV.kind === "npc" && w.id === pickV.target.id)) return;
              const wst = npcStates.get(w.id);
              if (wst && wst.floor === st.floor && Math.hypot(wst.x - st.x, wst.z - st.z) < 5.5) {
                witnesses.push(w);
                wst.witnessedKillerId = sp.id;
              }
            });
            // 목격자가 없을 때만 살해 (플레이어가 직접 볼 때는 가끔 대담하게 살해!)
            if (witnesses.length === 0 || pickV.kind === "player") {
              st.killCd = 24.0;
              if (pickV.kind === "npc") {
                if (callbacks.onAiKillNpc) callbacks.onAiKillNpc(sp, pickV.target, pickV.x, pickV.z, st.floor);
                // 암살 후 근처 벤트로 텔레포트 도주!
                const ventsSame = (caseData.vents || []).filter((v) => v.floor === st.floor);
                if (ventsSame.length >= 2) {
                  const farVent = ventsSame[Math.floor(Math.random() * ventsSame.length)];
                  st.x = farVent.x; st.z = farVent.z;
                  st.pauseT = 1.2;
                }
              } else {
                if (callbacks.onAiKillPlayer) callbacks.onAiKillPlayer(sp);
              }
            }
          }
        }
      }

      // ★ 3) 내가 임포스터일 때: AI 크루원이 내 시체를 발견하면 시체 신고 -> 긴급 회의 소집! ★
      if (playerRole === "impostor" && !sp.isCulprit && sp.alive && bodies && bodies.length > 0) {
        for (const bd of bodies) {
          if (bd.reported || bd.isOpeningVictim || bd.floor !== st.floor) continue;
          if (Math.hypot(bd.x - st.x, bd.z - st.z) < 2.2) {
            bd.reported = true;
            if (callbacks.onAiReportBody) callbacks.onAiReportBody(sp, bd);
            break;
          }
        }
      }

      const sameFlCam = (st.floor === 1) === on1FCam;
      m.visible = sameFlCam;
      if (sameFlCam) {
        m.position.set(st.x, 0, st.z);
        m.rotation.y = st.yaw;
        animateSuspectNpc(m, elapsed, sp.bpm, playerPos, isMoving, st.walkPhase);
      }
    });
  }

  // ★ 긴급 회의 시 AI 용의자들 자동 발언 생성 (목격자 증언 · 알리바이 · 임포스터 거짓 선동!) ★
  function buildAiMeetingStatements(caseData, reporterName, reportedBody, playerRole, playerNick) {
    const lines = [];
    const aliveList = caseData.suspects.filter((s) => s.alive);
    aliveList.forEach((sp) => {
      const st = npcStates.get(sp.id);
      if (playerRole === "impostor") {
        // 내가 임포스터일 때: AI 크루원들이 나를 의심하거나 딴 사람을 의심함!
        if (st && Math.random() < 0.42) {
          lines.push({ who: `${sp.badge} ${sp.name}`, text: `${playerNick}, 아까 ${reportedBody ? "시체 근처" : st.roomName} 쪽에서 너 지나가는 거 본 것 같은데? 알리바이 말해봐!` });
        } else {
          const rndOther = aliveList.find((x) => x.id !== sp.id);
          lines.push({ who: `${sp.badge} ${sp.name}`, text: `난 방금 ${st ? st.roomName : sp.locLabel}에서 미션 중이었어. ${rndOther ? `${rndOther.name}이(가) 좀 수상한데?` : "일단 스킵할까?"}` });
        }
      } else {
        // 내가 크루원일 때: 목격자는 진범을 직격 지목, 진범은 거짓말로 남에게 덮어씌움!
        if (st && st.witnessedKillerId) {
          const k = caseData.suspects.find((x) => x.id === st.witnessedKillerId);
          lines.push({ who: `${sp.badge} ${sp.name}`, text: `🚨 내가 똑똑히 봤어! [${k ? k.name : "범인"}]이(가) 방금 범행을 저지르고 도망갔어! 다들 투표해!` });
        } else if (sp.isCulprit) {
          const innocent = aliveList.find((x) => !x.isCulprit);
          lines.push({ who: `${sp.badge} ${sp.name}`, text: `난 계속 ${sp.innocentLocShort} 쪽에 혼자 있었어. 오히려 ${innocent ? `${innocent.name}이(가) 시체 근처에서 얼쩡거리던데?` : "증거도 없으니 스킵하자."}` });
        } else {
          lines.push({ who: `${sp.badge} ${sp.name}`, text: `방금 ${st ? st.roomName : sp.locLabel}에 있었어.${st && st.lastSeenWith ? ` 직전에 ${st.lastSeenWith} 같이 지나쳤고.` : ""} ${sp.alibi}` });
        }
      }
    });
    return lines;
  }

  // ★ AI 투표 계산 (목격 증거 · 심문 BPM · 의심도 반영!) ★
  function computeAiVotes(caseData, playerVoteTarget, playerRole, playerId = "__player__") {
    const votes = {}; // voterId -> targetId ("SKIP" | susId | "__player__")
    const aliveList = caseData.suspects.filter((s) => s.alive);
    aliveList.forEach((sp) => {
      const st = npcStates.get(sp.id);
      if (playerRole === "impostor") {
        // 내가 임포스터일 때: 45% 확률로 나를 의심, 35% 다른 AI, 20% 스킵
        const r = Math.random();
        if (r < 0.44) votes[sp.id] = playerId;
        else if (r < 0.78) {
          const others = aliveList.filter((x) => x.id !== sp.id);
          votes[sp.id] = others.length ? others[Math.floor(Math.random() * others.length)].id : "SKIP";
        } else votes[sp.id] = "SKIP";
      } else {
        if (st && st.witnessedKillerId) {
          votes[sp.id] = st.witnessedKillerId;
        } else if (sp.isCulprit) {
          const inno = aliveList.filter((x) => !x.isCulprit);
          votes[sp.id] = inno.length ? inno[Math.floor(Math.random() * inno.length)].id : "SKIP";
        } else {
          // 심문으로 심박수가 폭발한 용의자나 플레이어가 지목한 대상에 높은 가중치!
          const hotSus = aliveList.find((x) => x.id !== sp.id && x.bpm >= 120);
          if (hotSus && Math.random() < 0.75) votes[sp.id] = hotSus.id;
          else if (playerVoteTarget && playerVoteTarget !== "SKIP" && playerVoteTarget !== sp.id && Math.random() < 0.58) votes[sp.id] = playerVoteTarget;
          else votes[sp.id] = "SKIP";
        }
      }
    });
    return votes;
  }

  return { initFromCase, update, buildAiMeetingStatements, computeAiVotes };
}
