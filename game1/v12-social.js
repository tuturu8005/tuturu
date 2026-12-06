// v1.2 글로벌 접속상태(presence) · 비동기 도전장 · 도발편지 10종 · 생사결 검 걸기 서약서 & 친선전 확인서
import { rtdb } from "./firebase-config.js";
import { ref, set, update, remove, onValue, onDisconnect, push, get } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { getSwordInfo } from "./sword-data.js";
import { showAlert } from "./patch-notes.js";

export const TAUNT_PRESETS = [
  "🥊 야, 그 막대기 들고 낚시만 하지 말고 콜로세움 나와라.",
  "🍗 니 검 오늘 내 치킨값(판매가 1.5배)으로 좀 쓸게. 콜?",
  "🐔 도망치면 평생 꼬꼬댁 인정. 서약서에 도장 찍어라.",
  "🎣 우럭한테도 질 것 같은데 나랑 한 판 붙어볼래?",
  "🤡 1강짜리 들고 숨어있지 말고 강화 좀 해서 나와라.",
  "👑 고강화라고 쫄지 마라. 하극상 맛 좀 보여줄게.",
  "🔥 오늘 너 0강 만들어서 새 인생 살게 해준다.",
  "🪦 미리 고인의 명복을 빕니다. 유언은 콜로세움에서.",
  "💩 님 손가락 갯벌에 빠진 듯? 30초 컷 내줄게.",
  "🤝 부담 없이 친선 딱 한 판! 져도 안 놀릴게 (아마도)"
];

export const safeKey = (nick) => String(nick || "").replace(/[.#$\[\]\/]/g, "_");
const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

let myUser = null;
let myActivity = "검 강화 중";
let presenceMap = {};
let inboxInvites = [];
let onPresenceCb = null;
let onInboxCb = null;
let onMatchReadyCb = null;
let oathUnsub = null;
let oathTimer = null;
let activeOathId = null;
let modalMounted = false;
let lastNotifiedInviteIds = new Set();

export function getPresenceMap() { return presenceMap; }
export function getInboxInvites() { return inboxInvites; }

export function formatPresence(nick) {
  const p = presenceMap[safeKey(nick)];
  if (!p) return { online: false, text: "오프라인" };
  if (p.online) return { online: true, text: `온라인 · ${p.activity || "접속중"}` };
  const diffMin = Math.max(1, Math.floor((Date.now() - (p.lastSeen || 0)) / 60000));
  const t = diffMin < 60 ? `${diffMin}분 전` : diffMin < 1440 ? `${Math.floor(diffMin / 60)}시간 전` : `${Math.floor(diffMin / 1440)}일 전`;
  return { online: false, text: `오프라인 (${t})` };
}

export function setMyActivity(act) {
  myActivity = act || "검 강화 중";
  if (!myUser) return;
  const pRef = ref(rtdb, `presence/${safeKey(myUser.nickname)}`);
  update(pRef, {
    nick: myUser.nickname,
    online: true,
    activity: myActivity,
    swordLv: myUser.swordLevel || 0,
    sword: myUser.sword || null,
    lastSeen: Date.now()
  }).catch(() => {});
}

function mountSocialDOM() {
  if (modalMounted) return;
  modalMounted = true;
  const wrap = document.createElement("div");
  wrap.innerHTML = `
    <div id="v12-duel-toast" class="v12-toast hidden">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
        <b id="v12-toast-title" style="font-size:13px;color:#fda4af;">⚔️ 도전장이 도착했습니다!</b>
        <button id="v12-toast-close" class="v12-mini-btn cancel" style="padding:3px 7px;">닫기</button>
      </div>
      <div id="v12-toast-msg" style="font-size:12px;color:#f1f5f9;line-height:1.4;margin-bottom:9px;"></div>
      <div style="display:flex;gap:6px;">
        <button id="v12-toast-accept" class="v12-mini-btn real" style="flex:1;padding:9px;">수락하고 서약서 보기</button>
        <button id="v12-toast-reject" class="v12-mini-btn cancel" style="padding:9px 12px;">거절</button>
      </div>
    </div>

    <div id="v12-taunt-modal" class="v12-modal-bg hidden">
      <div class="v12-modal-box">
        <h3 id="v12-taunt-head" style="margin:0 0 4px;font-size:15px;">✉️ 도발 편지 보내기</h3>
        <div id="v12-taunt-sub" style="font-size:12px;color:#94a3b8;margin-bottom:8px;"></div>
        <div id="v12-taunt-list" class="v12-taunt-list"></div>
        <div style="display:flex;gap:8px;margin-top:10px;">
          <button id="v12-taunt-cancel" class="v12-btn-big gray" style="flex:1;">취소</button>
          <button id="v12-taunt-send" class="v12-btn-big red" style="flex:1.6;">도전장 발송</button>
        </div>
      </div>
    </div>

    <div id="v12-oath-modal" class="v12-modal-bg hidden">
      <div id="v12-oath-box" class="v12-modal-box danger">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h3 id="v12-oath-title" style="margin:0;font-size:16px;color:#fca5a5;">🩸 생사결 검 걸기 서약서</h3>
          <span id="v12-oath-timer" class="v12-pill red">30초</span>
        </div>
        <div id="v12-oath-vs" class="v12-oath-vs"></div>
        <div id="v12-oath-warn" style="font-size:12px;color:#fecaca;line-height:1.48;background:rgba(15,23,42,0.7);padding:9px;border-radius:10px;"></div>
        <label id="v12-oath-check-wrap" class="v12-oath-check">
          <input type="checkbox" id="v12-oath-chk">
          <span id="v12-oath-chk-txt"></span>
        </label>
        <div id="v12-oath-status" style="font-size:12px;color:#fde047;text-align:center;min-height:18px;margin-bottom:8px;"></div>
        <div style="display:flex;gap:8px;">
          <button id="v12-oath-no" class="v12-btn-big gray" style="flex:1;">아니요 (무산)</button>
          <button id="v12-oath-yes" class="v12-btn-big red" style="flex:1.5;" disabled>서명 및 입장</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(wrap);
  document.getElementById("v12-toast-close").onclick = () => document.getElementById("v12-duel-toast").classList.add("hidden");
}

export function initSocialSystem(user, { onPresence, onInbox, onMatchReady }) {
  myUser = user;
  onPresenceCb = onPresence;
  onInboxCb = onInbox;
  onMatchReadyCb = onMatchReady;
  mountSocialDOM();

  const myKey = safeKey(user.nickname);
  const myPresRef = ref(rtdb, `presence/${myKey}`);

  onValue(ref(rtdb, ".info/connected"), (snap) => {
    if (snap.val() === true) {
      onDisconnect(myPresRef).set({
        nick: user.nickname,
        online: false,
        activity: "오프라인",
        swordLv: user.swordLevel || 0,
        sword: user.sword || null,
        lastSeen: Date.now()
      }).catch(() => {});
      setMyActivity(myActivity);
    }
  });

  // 전체 유저 온라인 상태 구독
  onValue(ref(rtdb, "presence"), (snap) => {
    presenceMap = snap.val() || {};
    if (onPresenceCb) onPresenceCb(presenceMap);
  });

  // 내게 도착한 비동기 도전장함 구독
  onValue(ref(rtdb, `duel_invites/${myKey}`), (snap) => {
    const raw = snap.val() || {};
    const now = Date.now();
    const list = [];
    Object.entries(raw).forEach(([id, inv]) => {
      if (!inv) return;
      if (now - (inv.createdAt || 0) > 1000 * 60 * 60 * 24) {
        remove(ref(rtdb, `duel_invites/${myKey}/${id}`)).catch(() => {});
        return;
      }
      list.push({ id, ...inv });
    });
    list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    inboxInvites = list;
    if (onInboxCb) onInboxCb(inboxInvites);

    // 신규 도전장 토스트 알림 (혼돈 심연 퀴즈 중엔 방해 안 함)
    const quizOpen = document.getElementById("chaos-quiz-modal") && !document.getElementById("chaos-quiz-modal").classList.contains("hidden");
    const newest = list.find((it) => !lastNotifiedInviteIds.has(it.id) && (now - (it.createdAt || 0) < 30000));
    if (newest && !quizOpen && !activeOathId) {
      lastNotifiedInviteIds.add(newest.id);
      showInviteToast(newest);
    }
  });

  // 내가 보낸 도전장이 상대에게 수락되었을 때 실시간 서약서 팝업 수신
  onValue(ref(rtdb, `duel_alerts/${myKey}`), (snap) => {
    const data = snap.val();
    if (!data || !data.oathId) return;
    if (Date.now() - (data.createdAt || 0) > 45000) {
      remove(ref(rtdb, `duel_alerts/${myKey}`)).catch(() => {});
      return;
    }
    remove(ref(rtdb, `duel_alerts/${myKey}`)).catch(() => {});
    openOathModal(data.oathId);
  });
}

function showInviteToast(inv) {
  const toast = document.getElementById("v12-duel-toast");
  const isReal = inv.mode === "real";
  document.getElementById("v12-toast-title").textContent = isReal
    ? `🔥 [${inv.fromNick}] 생사결 진검승부 도전장!`
    : `🤝 [${inv.fromNick}] 친선전 도전장!`;
  document.getElementById("v12-toast-msg").innerHTML =
    `<div>상대 검: <b>+${inv.fromLv} ${esc(inv.fromSwordName || "무기")}</b></div>` +
    `<div style="margin-top:4px;color:#fde047;">"${esc(inv.taunt)}"</div>`;
  toast.classList.remove("hidden");

  document.getElementById("v12-toast-accept").onclick = () => {
    toast.classList.add("hidden");
    acceptDuelInvite(inv);
  };
  document.getElementById("v12-toast-reject").onclick = () => {
    toast.classList.add("hidden");
    rejectDuelInvite(inv.id);
  };
}

// 도발 편지 선택 모달 열기 -> 비동기 도전장 발송 (온라인/오프라인 모두 가능)
export function openSendInviteModal(targetUser, mode = "real") {
  if (!myUser) return;
  if ((myUser.swordLevel || 0) < 1) {
    return showAlert("⚔️ 참가 불가", "0강 무기로는 콜로세움에 도전할 수 없습니다!\n최소 +1강 이상 강화 후 도전해 주세요.");
  }
  const isReal = mode === "real";
  const pres = formatPresence(targetUser.nick);
  const modal = document.getElementById("v12-taunt-modal");
  document.getElementById("v12-taunt-head").textContent = isReal
    ? `🔥 [${targetUser.nick}]에게 진검승부 신청`
    : `🤝 [${targetUser.nick}]에게 친선전 신청`;
  document.getElementById("v12-taunt-sub").textContent =
    `${pres.online ? "🟢" : "⚫"} ${pres.text} · 신청 후 나와서 낚시/강화 가능!`;

  let selectedIdx = isReal ? 0 : TAUNT_PRESETS.length - 1;
  const listEl = document.getElementById("v12-taunt-list");
  const renderList = () => {
    listEl.innerHTML = TAUNT_PRESETS.map((txt, i) =>
      `<button class="v12-taunt-item ${i === selectedIdx ? "on" : ""}" data-idx="${i}">${esc(txt)}</button>`
    ).join("");
  };
  renderList();
  listEl.onclick = (e) => {
    const btn = e.target.closest(".v12-taunt-item");
    if (!btn) return;
    selectedIdx = Number(btn.dataset.idx);
    renderList();
  };

  modal.classList.remove("hidden");
  document.getElementById("v12-taunt-cancel").onclick = () => modal.classList.add("hidden");
  document.getElementById("v12-taunt-send").onclick = async () => {
    modal.classList.add("hidden");
    const mySw = getSwordInfo(myUser.swordLevel || 0, myUser.sword);
    const invRef = push(ref(rtdb, `duel_invites/${safeKey(targetUser.nick)}`));
    await set(invRef, {
      fromNick: myUser.nickname,
      fromLv: mySw.lv,
      fromSword: myUser.sword || null,
      fromSwordName: mySw.fullName,
      fromAvatar: myUser.avatar || null,
      toNick: targetUser.nick,
      mode,
      taunt: TAUNT_PRESETS[selectedIdx],
      createdAt: Date.now()
    });
    await showAlert(
      "✉️ 도전장 발송 완료",
      `[${targetUser.nick}]에게 ${isReal ? "🔥 진검승부" : "🤝 친선전"} 도전장과 도발 편지를 보냈습니다!\n\n상대가 수락하면 어디서든(낚시/강화 중) 즉시 서약서가 팝업됩니다.`
    );
  };
}

export async function rejectDuelInvite(invId) {
  if (!myUser) return;
  await remove(ref(rtdb, `duel_invites/${safeKey(myUser.nickname)}/${invId}`)).catch(() => {});
}

// 도전장 수락 -> 양측 실시간 서약서 방 생성 + 신청자에게 알림 푸시
export async function acceptDuelInvite(inv) {
  if (!myUser) return;
  if ((myUser.swordLevel || 0) < 1) {
    return showAlert("⚔️ 참가 불가", "0강 무기로는 수락할 수 없습니다! 최소 +1강 이상 강화해 주세요.");
  }
  const pres = formatPresence(inv.fromNick);
  if (!pres.online) {
    return showAlert("⚫ 상대 오프라인", `[${inv.fromNick}]님이 현재 오프라인입니다.\n상대가 접속 중일 때 수락하거나, 반대로 도발 편지를 보내두세요!`);
  }

  await remove(ref(rtdb, `duel_invites/${safeKey(myUser.nickname)}/${inv.id}`)).catch(() => {});

  const oathRef = push(ref(rtdb, "duel_oaths"));
  const oathId = oathRef.key;
  const fromKey = safeKey(inv.fromNick);
  const toKey = safeKey(myUser.nickname);

  // 신청자의 최신 접속 검 스펙 조회
  const fromPresSnap = await get(ref(rtdb, `presence/${fromKey}`)).catch(() => null);
  const fromPres = fromPresSnap && fromPresSnap.exists() ? fromPresSnap.val() : {};
  const hostLv = Number.isFinite(fromPres.swordLv) ? fromPres.swordLv : (inv.fromLv || 1);
  const hostSword = fromPres.sword || inv.fromSword || null;

  await set(oathRef, {
    oathId,
    mode: inv.mode || "real",
    hostNick: inv.fromNick,
    guestNick: myUser.nickname,
    taunt: inv.taunt || "",
    status: "pending", // pending -> start / cancelled
    createdAt: Date.now(),
    players: {
      [fromKey]: {
        nick: inv.fromNick,
        lv: hostLv,
        sword: hostSword,
        avatar: inv.fromAvatar || null,
        agreed: false,
        rejected: false
      },
      [toKey]: {
        nick: myUser.nickname,
        lv: myUser.swordLevel || 0,
        sword: myUser.sword || null,
        avatar: myUser.avatar || null,
        agreed: false,
        rejected: false
      }
    }
  });

  // 신청자 화면에 서약서 즉시 팝업 알림
  await set(ref(rtdb, `duel_alerts/${fromKey}`), {
    oathId,
    fromNick: myUser.nickname,
    mode: inv.mode || "real",
    createdAt: Date.now()
  });

  openOathModal(oathId);
}

function cleanupOathModal() {
  if (oathUnsub) { oathUnsub(); oathUnsub = null; }
  clearInterval(oathTimer);
  oathTimer = null;
  activeOathId = null;
  const m = document.getElementById("v12-oath-modal");
  if (m) m.classList.add("hidden");
}

// 양쪽 동시 팝업 서약서 (진검승부: 검 걸기 동의서 / 친선전: 친선 확인서)
export function openOathModal(oathId) {
  if (!myUser) return;
  cleanupOathModal();
  activeOathId = oathId;

  const myKey = safeKey(myUser.nickname);
  const oRef = ref(rtdb, `duel_oaths/${oathId}`);

  // 입장 시 내 최신 검 스펙 즉시 업데이트 (신청 후 1강 바꿔치기 사기 방지)
  update(ref(rtdb, `duel_oaths/${oathId}/players/${myKey}`), {
    lv: myUser.swordLevel || 0,
    sword: myUser.sword || null,
    avatar: myUser.avatar || null
  }).catch(() => {});

  const modal = document.getElementById("v12-oath-modal");
  const box = document.getElementById("v12-oath-box");
  const titleEl = document.getElementById("v12-oath-title");
  const vsEl = document.getElementById("v12-oath-vs");
  const warnEl = document.getElementById("v12-oath-warn");
  const chkWrap = document.getElementById("v12-oath-check-wrap");
  const chk = document.getElementById("v12-oath-chk");
  const chkTxt = document.getElementById("v12-oath-chk-txt");
  const statusEl = document.getElementById("v12-oath-status");
  const timerEl = document.getElementById("v12-oath-timer");
  const btnYes = document.getElementById("v12-oath-yes");
  const btnNo = document.getElementById("v12-oath-no");

  chk.checked = false;
  btnYes.disabled = true;
  modal.classList.remove("hidden");

  let latestData = null;
  let started = false;

  chk.onchange = () => {
    const me = latestData && latestData.players && latestData.players[myKey];
    btnYes.disabled = !chk.checked || !!(me && me.agreed);
  };

  btnNo.onclick = async () => {
    await update(oRef, { status: "cancelled", cancelBy: myUser.nickname }).catch(() => {});
  };

  btnYes.onclick = async () => {
    if (!chk.checked) return;
    if ((myUser.swordLevel || 0) < 1) {
      await update(oRef, { status: "cancelled", cancelBy: myUser.nickname }).catch(() => {});
      return;
    }
    btnYes.disabled = true;
    await update(ref(rtdb, `duel_oaths/${oathId}/players/${myKey}`), {
      lv: myUser.swordLevel || 0,
      sword: myUser.sword || null,
      agreed: true
    }).catch(() => {});
  };

  // 30초 카운트다운
  let left = 30;
  timerEl.textContent = `${left}초`;
  oathTimer = setInterval(() => {
    left--;
    timerEl.textContent = `${Math.max(0, left)}초`;
    if (left <= 0) {
      clearInterval(oathTimer);
      update(oRef, { status: "cancelled", cancelBy: "시간초과" }).catch(() => {});
    }
  }, 1000);

  oathUnsub = onValue(oRef, (snap) => {
    const d = snap.val();
    if (!d) { cleanupOathModal(); return; }
    latestData = d;
    const isReal = d.mode === "real";
    const hostKey = safeKey(d.hostNick);
    const guestKey = safeKey(d.guestNick);
    const pHost = (d.players && d.players[hostKey]) || {};
    const pGuest = (d.players && d.players[guestKey]) || {};
    const swHost = getSwordInfo(pHost.lv || 0, pHost.sword);
    const swGuest = getSwordInfo(pGuest.lv || 0, pGuest.sword);

    box.className = isReal ? "v12-modal-box danger" : "v12-modal-box";
    titleEl.textContent = isReal ? "🩸 생사결 검 걸기 서약서" : "🤝 콜로세움 친선 대전 확인서";
    titleEl.style.color = isReal ? "#fca5a5" : "#7dd3fc";
    chkWrap.className = isReal ? "v12-oath-check" : "v12-oath-check friendly";
    btnYes.className = isReal ? "v12-btn-big red" : "v12-btn-big blue";

    vsEl.innerHTML = `
      <div>
        <div style="font-weight:900;font-size:13px;">${esc(d.hostNick)}</div>
        <div style="font-size:12px;color:#fde047;font-weight:800;">+${swHost.lv} ${esc(swHost.familyName)}</div>
        <div style="font-size:10px;color:#94a3b8;">${swHost.elEmoji} 판매 ${swHost.sell.toLocaleString()}G</div>
        <div style="font-size:11px;margin-top:3px;color:${pHost.agreed ? "#4ade80" : "#94a3b8"};">${pHost.agreed ? "✅ 서명 완료" : "⏳ 확인 중..."}</div>
      </div>
      <div style="font-size:18px;font-weight:900;color:#fb7185;">VS</div>
      <div>
        <div style="font-weight:900;font-size:13px;">${esc(d.guestNick)}</div>
        <div style="font-size:12px;color:#fde047;font-weight:800;">+${swGuest.lv} ${esc(swGuest.familyName)}</div>
        <div style="font-size:10px;color:#94a3b8;">${swGuest.elEmoji} 판매 ${swGuest.sell.toLocaleString()}G</div>
        <div style="font-size:11px;margin-top:3px;color:${pGuest.agreed ? "#4ade80" : "#94a3b8"};">${pGuest.agreed ? "✅ 서명 완료" : "⏳ 확인 중..."}</div>
      </div>
    `;

    if (isReal) {
      const oppSw = myKey === hostKey ? swGuest : swHost;
      const winGold = Math.round(oppSw.sell * 1.5);
      warnEl.innerHTML =
        `⚠️ <b>패배하거나 경기 중 강제종료·이탈 시 본인의 검은 즉시 0강으로 초기화</b>됩니다.<br>` +
        `💰 승리 시 상대 검 판매가의 <b style="color:#fde047;">1.5배 (+${winGold.toLocaleString()} G)</b>를 획득합니다!`;
      chkTxt.textContent = "위 검 걸기 서약 내용을 모두 숙지했으며, 패배·이탈 시 0강 초기화에 이의를 제기하지 않습니다.";
    } else {
      warnEl.innerHTML =
        `🤝 본 경기는 <b>친선전</b>입니다. 패배해도 검이 초기화되지 않으며 골드 변동이 없습니다.<br>` +
        `🏆 순수 자존심과 콜로세움 실력을 겨루는 단판 승부입니다.`;
      chkTxt.textContent = "친선전 규칙을 숙지했으며, 져도 핑 탓·손 미끄러짐 탓을 하지 않겠습니다.";
    }

    const me = d.players && d.players[myKey];
    if (me && me.agreed) {
      btnYes.disabled = true;
      btnYes.textContent = "상대 서명 대기중...";
      statusEl.textContent = "상대방의 서명을 기다리고 있습니다...";
    } else {
      btnYes.textContent = isReal ? "🩸 서명 및 생사결 입장" : "🤝 확인 및 입장";
      statusEl.textContent = "체크박스에 동의해야 입장할 수 있습니다.";
    }

    if (d.status === "cancelled") {
      cleanupOathModal();
      showAlert("💨 대결 무산", d.cancelBy === "시간초과"
        ? "서약 제한시간(30초)이 초과되어 대결이 무산되었습니다."
        : `[${d.cancelBy}]님이 서약서를 찢고 도망쳐 대결이 무산되었습니다!`);
      return;
    }

    // 양측 모두 체크·서명 완료 -> 즉시 경기 시작!
    if (pHost.agreed && pGuest.agreed && !started) {
      started = true;
      if (myKey === hostKey) {
        update(oRef, { status: "start" }).catch(() => {});
      }
      cleanupOathModal();
      if (onMatchReadyCb) {
        onMatchReadyCb({
          matchId: oathId,
          mode: d.mode,
          isHost: myKey === hostKey,
          host: pHost,
          guest: pGuest
        });
      }
    }
  });
}
