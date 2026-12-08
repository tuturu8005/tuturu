import { db, rtdb } from "./firebase-config.js";
import { collection, getDocs, doc, deleteDoc, writeBatch } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { ref, onValue, remove } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { USER_COLLECTION, loginOrRegister, saveUserData } from "./auth-rank.js";
import { MAX_SWORD_LV, AVATAR_CHANGE_COST, FAMILIES, ELEMENTS, rollNewSword, getSwordInfo, rollSwordEnhance } from "./sword-data.js";
import { renderSwordStage, flashSwordStage } from "./sword-art.js";
import { SPECIES_LIST, COLOR_PALETTE, HAT_LIST, DEFAULT_AVATAR, createStageViewer } from "./avatar-3d.js";
import { initKoreaMap } from "./korea-map.js";
import { startGlobalSocial, sendGlobalChat, broadcastSwordEvent } from "./global-social.js";
import { enterSea, leaveSea } from "./sea-controller.js";
import { SEA_FISH, MUD_FISH, EAST_SEA_FISH, EAST_PIER_FISH, EAST_BEACH_FISH } from "./fish-data.js";
import { ABYSS_LOOT, EAST_ABYSS_LOOT } from "./chaos-fever.js";
import { APP_VERSION, renderPatchNotes, showConfirm, showAlert, watchLiveVersion, publishLiveVersion } from "./patch-notes.js";
import { playHammerHit, playEnhanceResult, playRerollTick, toggleMute, syncMuteButtons, startBgm, stopBgm } from "./sound-engine.js";
import { initSocialSystem, setMyActivity } from "./v12-social.js";
import { openBattleHub, launchRealTimeMatch, refreshBattleLobbyIfOpen, checkPendingRealDuelPenalty } from "./v12-battle.js";

const ADMIN_CODE = "dh2026";
const $ = (id) => document.getElementById(id);
const viewer = createStageViewer();

(function injectV12Css() {
  if (document.getElementById("v12-arena-css-link")) return;
  const lk = document.createElement("link");
  lk.id = "v12-arena-css-link";
  lk.rel = "stylesheet";
  lk.href = "./v12-arena.css";
  document.head.appendChild(lk);
})();

let isFirstAvatar = false, isLoggedIn = false, busy = false, rankMode = "max", codexTab = "fish";
let rerollCdUntil = 0, rerollCdTimer = null;
let adminUnlocked = false, adminUsersCache = [];
let westSeaCnt = 0, eastSeaCnt = 0, southSeaCnt = 0;
let user = {
  nickname: "용사", gold: 100000, rodLevel: 1, bagCap: 50,
  swordLevel: 0, maxSword: 0, sword: null, avatar: null,
  basket: [], fishCodex: {}, bigFish: null, swordCodex: {},
  battleStats: { wins: 0, losses: 0, streak: 0, bestStreak: 0, rating: 1000, realWins: 0, realLosses: 0 },
  aiDaily: { date: "", count: 0 }, attendance: { lastDate: "", streak: 0, maxStreak: 0, totalDays: 0, milestoneAt: "" }, advMaxStage: 0, advCleared: {}, activeRealDuel: null
};
let draftAvatar = { ...DEFAULT_AVATAR };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const safeRtdbKey = (s) => String(s || "").replace(/[.#$\[\]\/]/g, "_");

function scrollChatsBottom() {
  ["home-chat-log", "sea-chat-log"].forEach((id) => {
    const b = $(id);
    if (b) b.scrollTop = b.scrollHeight;
  });
}

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  const target = $(id);
  if (target) target.classList.add("active");
  if (id === "screen-avatar") viewer.mountTo($("avatar-stage"));
  setTimeout(scrollChatsBottom, 40);
}

// === 🛡️ 관리자 도구 ===
async function deleteRefsInBatches(refs) {
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db);
    refs.slice(i, i + 400).forEach((r) => batch.delete(r));
    await batch.commit();
  }
}

async function wipeCollection(colName) {
  const snap = await getDocs(collection(db, colName));
  if (snap.empty) return 0;
  const refs = [];
  snap.forEach((d) => refs.push(d.ref));
  await deleteRefsInBatches(refs);
  return refs.length;
}

async function deleteTargetUserCompletely(targetNick) {
  const nick = String(targetNick || "").trim();
  if (!nick) return { deletedLogs: 0 };
  await deleteDoc(doc(db, USER_COLLECTION, nick));

  const sk = safeRtdbKey(nick);
  await remove(ref(rtdb, `rooms/west_sea/players/${sk}`)).catch(() => {});
  await remove(ref(rtdb, `rooms/east_sea/players/${sk}`)).catch(() => {});
  await remove(ref(rtdb, `presence/${sk}`)).catch(() => {});
  await remove(ref(rtdb, `duel_invites/${sk}`)).catch(() => {});
  await remove(ref(rtdb, `duel_alerts/${sk}`)).catch(() => {});

  let deletedLogs = 0;
  const targets = ["west_sea_chat", "game1_chat_v4", "sword_feed", "west_sea_feed", "east_sea_feed"];
  for (const colName of targets) {
    try {
      const snap = await getDocs(collection(db, colName));
      const refs = [];
      snap.forEach((d) => {
        const v = d.data() || {};
        const txt = String(v.text || "");
        if (v.nickname === nick || txt.includes(`[${nick}]`) || txt.includes(nick)) refs.push(d.ref);
      });
      if (refs.length) {
        await deleteRefsInBatches(refs);
        deletedLogs += refs.length;
      }
    } catch (_) {}
  }
  return { deletedLogs };
}

function mountAdminUI() {
  const sysModal = $("sys-modal");
  if (sysModal) sysModal.style.zIndex = "9999";

  const menuModal = $("home-menu-modal");
  if (menuModal && !$("btn-home-admin")) {
    const listBox = menuModal.querySelector(".menu-list");
    const btn = document.createElement("button");
    btn.id = "btn-home-admin";
    btn.type = "button";
    if (listBox) {
      btn.className = "menu-item";
      btn.style.cssText = "border-color:rgba(248,113,113,0.45);color:#fca5a5;";
      btn.innerHTML = `<span>🛡️ 관리자 도구</span><small>코드 인증</small>`;
      listBox.appendChild(btn);
    } else {
      btn.className = "btn ghost full";
      btn.style.cssText = "border-color:rgba(248,113,113,0.45);color:#fca5a5;margin-top:6px;";
      btn.textContent = "🛡️ 관리자 도구 (코드 입력)";
      const closeBtn = $("btn-close-menu");
      if (closeBtn && closeBtn.parentElement) closeBtn.parentElement.insertBefore(btn, closeBtn);
      else menuModal.appendChild(btn);
    }
    btn.onclick = () => openAdminModal();
  }

  if ($("admin-panel-modal")) return;
  const wrap = document.createElement("div");
  wrap.id = "admin-panel-modal";
  wrap.className = "hidden";
  wrap.style.cssText = "position:fixed;inset:0;z-index:9000;background:rgba(2,6,23,0.85);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:14px;";
  wrap.innerHTML = `
    <div style="width:100%;max-width:400px;max-height:88vh;overflow-y:auto;background:#0f172a;border:1.5px solid rgba(248,113,113,0.55);border-radius:16px;padding:16px;color:#f8fafc;box-shadow:0 20px 50px rgba(0,0,0,0.7);">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <h3 style="margin:0;font-size:16px;color:#fca5a5;">🛡️ 서버 관리자 도구</h3>
        <button id="btn-close-admin" type="button" style="background:#334155;color:#fff;border:none;border-radius:8px;padding:5px 10px;font-size:12px;font-weight:800;cursor:pointer;">닫기</button>
      </div>
      <div id="admin-lock-view">
        <div style="font-size:12px;color:#94a3b8;margin-bottom:8px;">관리자 코드를 입력하세요.</div>
        <input id="inp-admin-code" type="password" placeholder="관리자 코드 입력" autocomplete="off" style="width:100%;box-sizing:border-box;padding:11px 12px;border-radius:10px;border:1px solid #475569;background:#1e293b;color:#fff;font-size:14px;margin-bottom:8px;">
        <div id="admin-lock-err" style="font-size:12px;color:#fb7185;min-height:18px;margin-bottom:6px;"></div>
        <button id="btn-admin-unlock" type="button" style="width:100%;padding:11px;border-radius:10px;border:none;background:linear-gradient(135deg,#dc2626,#ea580c);color:#fff;font-size:14px;font-weight:900;cursor:pointer;">🔓 관리자 인증</button>
      </div>
      <div id="admin-body-view" class="hidden">
        <div id="admin-status-bar" style="font-size:12px;color:#fde047;background:rgba(30,41,59,0.9);border-radius:9px;padding:8px 10px;margin-bottom:10px;line-height:1.4;">관리자 모드 활성화됨</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-bottom:12px;">
          <button id="btn-admin-wipe-chat" type="button" style="padding:10px 8px;border-radius:10px;border:none;background:#b91c1c;color:#fff;font-size:12px;font-weight:900;cursor:pointer;">🧹 채팅 로그 리셋</button>
          <button id="btn-admin-wipe-feed" type="button" style="padding:10px 8px;border-radius:10px;border:none;background:#9a3412;color:#fff;font-size:12px;font-weight:900;cursor:pointer;">📢 전광판·피드 리셋</button>
        </div>
        <div style="font-size:12px;font-weight:800;color:#cbd5e1;margin-bottom:6px;">👤 유저 아이디 삭제</div>
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <input id="inp-admin-search" type="text" placeholder="닉네임 검색 또는 직접 입력..." style="flex:1;min-width:0;padding:8px 10px;border-radius:9px;border:1px solid #475569;background:#1e293b;color:#fff;font-size:12px;">
          <button id="btn-admin-direct-del" type="button" style="padding:8px 10px;border-radius:9px;border:none;background:#dc2626;color:#fff;font-size:12px;font-weight:900;cursor:pointer;flex-shrink:0;">직접삭제</button>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span id="admin-user-cnt" style="font-size:11px;color:#94a3b8;">유저 목록 불러오는 중...</span>
          <button id="btn-admin-reload" type="button" style="background:#334155;color:#e2e8f0;border:none;border-radius:7px;padding:4px 8px;font-size:11px;cursor:pointer;">🔄 새로고침</button>
        </div>
        <div id="admin-user-list" style="display:flex;flex-direction:column;gap:6px;max-height:42vh;overflow-y:auto;"></div>
      </div>
    </div>
  `;
  document.body.appendChild(wrap);

  $("btn-close-admin").onclick = () => wrap.classList.add("hidden");
  wrap.onclick = (e) => { if (e.target.id === "admin-panel-modal") wrap.classList.add("hidden"); };

  const tryUnlock = () => {
    if (String($("inp-admin-code").value || "").trim() === ADMIN_CODE) {
      adminUnlocked = true;
      $("admin-lock-err").textContent = "";
      $("inp-admin-code").value = "";
      $("admin-lock-view").classList.add("hidden");
      $("admin-body-view").classList.remove("hidden");
      loadAdminUsers();
    } else {
      $("admin-lock-err").textContent = "❌ 관리자 코드가 올바르지 않습니다.";
    }
  };
  $("btn-admin-unlock").onclick = tryUnlock;
  $("inp-admin-code").onkeydown = (e) => { if (e.key === "Enter") tryUnlock(); };
  $("inp-admin-search").oninput = () => renderAdminUserList($("inp-admin-search").value);
  $("btn-admin-reload").onclick = () => loadAdminUsers();
  $("btn-admin-direct-del").onclick = async () => {
    const target = String($("inp-admin-search").value || "").trim();
    if (target) await confirmAndDeleteUser(target);
  };

  $("btn-admin-wipe-chat").onclick = async () => {
    const ok = await showConfirm("🧹 전체 채팅 로그 리셋", "서버의 모든 전체 채팅 기록을 삭제할까요?", "전체 리셋", "취소");
    if (!ok) return;
    $("admin-status-bar").textContent = "⏳ 채팅 로그 삭제 중...";
    try {
      const c1 = await wipeCollection("west_sea_chat");
      const c2 = await wipeCollection("game1_chat_v4").catch(() => 0);
      ["home-chat-log", "sea-chat-log"].forEach((id) => { if ($(id)) $(id).innerHTML = ""; });
      $("admin-status-bar").textContent = `✅ 채팅 리셋 완료! (${c1 + c2}건)`;
    } catch (e) { $("admin-status-bar").textContent = `⚠️ 실패: ${e.message}`; }
  };

  $("btn-admin-wipe-feed").onclick = async () => {
    const ok = await showConfirm("📢 전광판·피드 리셋", "강화 전광판 및 서해/동해 낚시 피드를 모두 삭제할까요?", "리셋하기", "취소");
    if (!ok) return;
    $("admin-status-bar").textContent = "⏳ 피드 삭제 중...";
    try {
      const f1 = await wipeCollection("sword_feed");
      const f2 = await wipeCollection("west_sea_feed").catch(() => 0);
      const f3 = await wipeCollection("east_sea_feed").catch(() => 0);
      if ($("sword-ticker")) {
        $("sword-ticker").className = "sword-ticker";
        $("sword-ticker").textContent = "📢 실시간 강화 전광판 (+1강부터 모두 표시됩니다)";
      }
      $("admin-status-bar").textContent = `✅ 피드 리셋 완료! (${f1 + f2 + f3}건)`;
    } catch (e) { $("admin-status-bar").textContent = `⚠️ 실패: ${e.message}`; }
  };
}

function openAdminModal() {
  closeHomeMenu();
  mountAdminUI();
  $("admin-panel-modal").classList.remove("hidden");
  if (adminUnlocked) {
    $("admin-lock-view").classList.add("hidden");
    $("admin-body-view").classList.remove("hidden");
    loadAdminUsers();
  } else {
    $("admin-lock-view").classList.remove("hidden");
    $("admin-body-view").classList.add("hidden");
    $("admin-lock-err").textContent = "";
    setTimeout(() => { if ($("inp-admin-code")) $("inp-admin-code").focus(); }, 60);
  }
}

async function loadAdminUsers() {
  $("admin-user-cnt").textContent = "불러오는 중...";
  $("admin-user-list").innerHTML = "";
  try {
    const snap = await getDocs(collection(db, USER_COLLECTION));
    const list = [];
    snap.forEach((d) => list.push({ nick: d.id, ...d.data() }));
    list.sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
    adminUsersCache = list;
    renderAdminUserList($("inp-admin-search") ? $("inp-admin-search").value : "");
  } catch (e) { $("admin-user-cnt").textContent = `불러오기 실패: ${e.message}`; }
}

function renderAdminUserList(keyword = "") {
  const q = String(keyword || "").trim().toLowerCase();
  const filtered = q ? adminUsersCache.filter((u) => u.nick.toLowerCase().includes(q)) : adminUsersCache;
  $("admin-user-cnt").textContent = `총 ${filtered.length}명`;
  const box = $("admin-user-list");
  if (!filtered.length) {
    box.innerHTML = `<div style="text-align:center;color:#64748b;font-size:12px;padding:16px;">해당하는 유저가 없습니다.</div>`;
    return;
  }
  box.innerHTML = filtered.map((u) => `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:10px;background:#1e293b;border:1px solid rgba(148,163,184,0.18);">
      <div style="min-width:0;flex:1;">
        <div style="font-size:13px;font-weight:900;color:${u.nick === user.nickname ? "#fde047" : "#f8fafc"};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(u.nick)}</div>
        <div style="font-size:11px;color:#94a3b8;">현재 +${u.swordLevel || 0} · 최고 +${u.maxSword || 0} · ${(u.gold || 0).toLocaleString()}G</div>
      </div>
      <button type="button" data-del-nick="${esc(u.nick)}" style="padding:6px 10px;border-radius:8px;border:none;background:#dc2626;color:#fff;font-size:11px;font-weight:900;cursor:pointer;flex-shrink:0;">삭제</button>
    </div>
  `).join("");
  box.onclick = (e) => {
    const btn = e.target.closest("button[data-del-nick]");
    if (btn) confirmAndDeleteUser(btn.dataset.delNick);
  };
}

async function confirmAndDeleteUser(targetNick) {
  const ok = await showConfirm("🗑️ 유저 아이디 완전 삭제", `[${targetNick}] 계정을 삭제하고\n관련 채팅·전광판 흔적까지 전부 지울까요?`, "완전 삭제", "취소");
  if (!ok) return;
  $("admin-status-bar").textContent = `⏳ [${targetNick}] 삭제 중...`;
  try {
    const res = await deleteTargetUserCompletely(targetNick);
    $("admin-status-bar").textContent = `✅ [${targetNick}] 삭제 완료 (로그 ${res.deletedLogs}건 제거)`;
    if ($("inp-admin-search")) $("inp-admin-search").value = "";
    await loadAdminUsers();
  } catch (e) { $("admin-status-bar").textContent = `⚠️ 삭제 실패: ${e.message}`; }
}

function mountHomeStageButtons() {
  const stage = $("sword-stage");
  if (!stage || $("v12-stage-dock")) return;
  const host = stage.parentElement || stage;
  if (getComputedStyle(host).position === "static") host.style.position = "relative";

  const dock = document.createElement("div");
  dock.id = "v12-stage-dock";
  dock.className = "v12-stage-dock";
  dock.innerHTML = `
    <button id="btn-v12-adv" class="v12-gn-btn adv" type="button" style="opacity:0.82;">
      <span class="v12-soon-tag">추후</span>
      <span class="gn-ico">🗺️</span>
      <span class="gn-lbl">모험</span>
    </button>
    <button id="btn-v12-bat" class="v12-gn-btn bat" type="button">
      <span class="gn-ico">⚔️</span>
      <span class="gn-lbl">전투</span>
      <span id="v12-bat-dot" class="v12-badge-dot hidden">0</span>
    </button>
  `;
  host.appendChild(dock);

  $("btn-v12-adv").onclick = () => {
    if (busy) return;
    showAlert("🗺️ 모험 (추후 업데이트 예정)", "모험 콘텐츠는 완성도를 끌어올려\n추후 대규모 업데이트로 오픈될 예정입니다!\n\n지금은 [⚔️ 전투 — 3D 콜로세움]과 [🌅 동해안 낚시터]를 즐겨주세요.");
  };
  $("btn-v12-bat").onclick = () => {
    if (busy) return;
    openBattleHub(user, {
      onExit: () => openHome(),
      onUserMutated: () => { renderSwordStage($("sword-stage"), user.swordLevel || 0, user.sword); refreshHomeUI(); }
    });
  };
}

function mountExtraRankTabs() {
  const fishTab = $("tab-rank-fish");
  if (!fishTab || $("tab-rank-pvp")) return;
  const bar = fishTab.parentElement;
  if (!bar) return;
  bar.style.flexWrap = "wrap";

  const pvpTab = document.createElement("button");
  pvpTab.id = "tab-rank-pvp";
  pvpTab.className = fishTab.className.replace(/\bon\b/g, "").trim();
  pvpTab.textContent = "⚔️ 콜로세움";
  pvpTab.onclick = () => loadRanking("pvp");
  bar.appendChild(pvpTab);
}

function recordSwordCodex(lv, swMeta) {
  if (!swMeta || !swMeta.family) return;
  if (!user.swordCodex) user.swordCodex = {};
  const prev = user.swordCodex[swMeta.family] || { maxLv: 0, elements: {} };
  const els = { ...(prev.elements || {}) };
  if (swMeta.element) els[swMeta.element] = true;
  user.swordCodex[swMeta.family] = { maxLv: Math.max(prev.maxLv || 0, lv || 0), elements: els };
}

async function saveUser() { try { await saveUserData(user); } catch (_) {} }
function isAdminUser() { return isLoggedIn && user.nickname === "도헌"; }
function closeHomeMenu() { if ($("home-menu-modal")) $("home-menu-modal").classList.add("hidden"); }

function openPatchModal(fromHome = false) {
  closeHomeMenu();
  renderPatchNotes($("patch-list"));
  const pubBtn = $("btn-pub-patch");
  if (pubBtn) {
    pubBtn.textContent = `📢 ${APP_VERSION} 실시간 패치 알림 보내기`;
    pubBtn.classList.toggle("hidden", !(fromHome && isAdminUser()));
  }
  $("patch-modal").classList.remove("hidden");
}

function syncSellButton() {
  const btn = $("btn-sell-sword");
  if (!btn) return;
  const sw = getSwordInfo(user.swordLevel, user.sword);
  if (sw.lv > 0) {
    btn.style.opacity = "";
    btn.innerHTML = `💰 검 판매<small>${sw.sell.toLocaleString()} G</small>`;
    return;
  }
  const leftMs = rerollCdUntil - Date.now();
  if (leftMs > 0) {
    btn.style.opacity = "0.55";
    btn.innerHTML = `⏳ 쿨타임<small>${(leftMs / 1000).toFixed(1)}초 후 가능</small>`;
  } else {
    btn.style.opacity = "";
    btn.innerHTML = `🔄 0G 교체<small>새 검 뽑기 (쿨 4초)</small>`;
  }
}

function startRerollCooldown() {
  rerollCdUntil = Date.now() + 4000;
  clearInterval(rerollCdTimer);
  syncSellButton();
  rerollCdTimer = setInterval(() => {
    syncSellButton();
    if (Date.now() >= rerollCdUntil) { clearInterval(rerollCdTimer); rerollCdTimer = null; }
  }, 100);
}

function syncHomeSeaCount() {
  const el = $("home-sea-cnt");
  const total = westSeaCnt + eastSeaCnt + southSeaCnt;
  if (el) el.textContent = `현재 ${total}명 접속중`;
}

watchLiveVersion();
onValue(ref(rtdb, "rooms/west_sea/players"), (snap) => {
  westSeaCnt = snap.exists() ? Object.keys(snap.val()).length : 0;
  syncHomeSeaCount();
});
onValue(ref(rtdb, "rooms/east_sea/players"), (snap) => {
  eastSeaCnt = snap.exists() ? Object.keys(snap.val()).length : 0;
  syncHomeSeaCount();
});
onValue(ref(rtdb, "rooms/south_sea/players"), (snap) => {
  southSeaCnt = snap.exists() ? Object.keys(snap.val()).length : 0;
  syncHomeSeaCount();
});

if ($("btn-open-patch")) {
  $("btn-open-patch").textContent = `📋 ${APP_VERSION} 패치노트`;
  $("btn-open-patch").onclick = () => openPatchModal(false);
}
if ($("menu-ver-tag")) $("menu-ver-tag").textContent = APP_VERSION;
if ($("btn-home-patch")) $("btn-home-patch").onclick = () => openPatchModal(true);
if ($("btn-close-patch")) $("btn-close-patch").onclick = () => $("patch-modal").classList.add("hidden");
if ($("btn-home-menu")) $("btn-home-menu").onclick = () => { mountAdminUI(); $("home-menu-modal").classList.remove("hidden"); };
if ($("btn-close-menu")) $("btn-close-menu").onclick = closeHomeMenu;
if ($("home-menu-modal")) $("home-menu-modal").onclick = (e) => { if (e.target.id === "home-menu-modal") closeHomeMenu(); };
if ($("btn-home-mute")) $("btn-home-mute").onclick = () => toggleMute();

if ($("btn-pub-patch")) {
  $("btn-pub-patch").onclick = async () => {
    if (!isAdminUser()) return;
    const ok = await showConfirm("📢 실시간 패치 알림", `접속 중인 구버전 유저들에게 [${APP_VERSION}] 새로고침 알림 배너를 보낼까요?`, "발송하기", "취소");
    if (!ok) return;
    try {
      await publishLiveVersion(user.nickname);
      await showAlert("✅ 발송 완료", `[${APP_VERSION}] 패치 알림이 전송되었습니다!`);
    } catch (_) { await showAlert("⚠️ 전송 실패", "네트워크 상태를 확인한 뒤 다시 시도해 주세요."); }
  };
}

document.querySelectorAll("button.btn-mute").forEach((b) => { b.onclick = () => toggleMute(); });
syncMuteButtons();

// 1. 로그인
let loginBusy = false;
$("inp-nick").value = localStorage.getItem("tuturu_nick_v4") || "";
$("btn-login").onclick = async () => {
  if (loginBusy) return;
  loginBusy = true;
  $("login-err").textContent = "";
  const btn = $("btn-login");
  const prevTxt = btn.textContent;
  btn.disabled = true; btn.textContent = "접속 중...";
  const loadOv = $("login-loading");
  if (loadOv) loadOv.classList.remove("hidden");

  try {
    const res = await loginOrRegister($("inp-nick").value, $("inp-pw").value);
    isLoggedIn = true;
    user = { ...user, ...res.user };
    if (!user.sword) user.sword = rollNewSword();
    recordSwordCodex(user.swordLevel || 0, user.sword);
    localStorage.setItem("tuturu_nick_v4", user.nickname);
    await saveUser();
    startGlobalSocial();
    await checkPendingRealDuelPenalty(user);

    initSocialSystem(user, {
      onPresence: () => refreshBattleLobbyIfOpen(),
      onInbox: (invites) => {
        const dot = $("v12-bat-dot");
        if (dot) { dot.textContent = String(invites.length); dot.classList.toggle("hidden", invites.length === 0); }
        refreshBattleLobbyIfOpen();
      },
      onMatchReady: (matchInfo) => {
        leaveSea();
        launchRealTimeMatch(user, matchInfo, {
          onExit: () => openHome(),
          onUserMutated: () => { renderSwordStage($("sword-stage"), user.swordLevel || 0, user.sword); refreshHomeUI(); }
        });
      }
    });

    if (!user.avatar) { draftAvatar = { ...DEFAULT_AVATAR }; openAvatarEditor(true); }
    else openHome();
  } catch (e) {
    $("login-err").textContent = e.message;
  } finally {
    loginBusy = false; btn.disabled = false; btn.textContent = prevTxt;
    if (loadOv) loadOv.classList.add("hidden");
  }
};
$("inp-pw").onkeydown = (e) => { if (e.key === "Enter") $("btn-login").click(); };

// 2. 아바타 설정
function buildAvatarUI() {
  $("species-grid").innerHTML = SPECIES_LIST.map((s) => `<button class="sp-btn" data-id="${s.id}"><span>${s.emoji}</span>${s.name}</button>`).join("");
  $("color-row").innerHTML = COLOR_PALETTE.map((c) => `<button class="col-dot" data-col="${c}" style="background:${c}"></button>`).join("");
  $("hat-row").innerHTML = HAT_LIST.map((h) => `<button class="hat-chip" data-hat="${h.id}">${h.emoji} ${h.name}</button>`).join("");
  $("species-grid").onclick = (e) => {
    const b = e.target.closest(".sp-btn"); if (!b) return;
    const sp = SPECIES_LIST.find((s) => s.id === b.dataset.id);
    draftAvatar.species = sp.id; draftAvatar.color = sp.def; syncAvatarUI();
  };
  $("color-row").onclick = (e) => { const b = e.target.closest(".col-dot"); if (b) { draftAvatar.color = b.dataset.col; syncAvatarUI(); } };
  $("hat-row").onclick = (e) => { const b = e.target.closest(".hat-chip"); if (b) { draftAvatar.hat = b.dataset.hat; syncAvatarUI(); } };
}
function syncAvatarUI() {
  document.querySelectorAll(".sp-btn").forEach((b) => b.classList.toggle("on", b.dataset.id === draftAvatar.species));
  document.querySelectorAll(".col-dot").forEach((b) => b.classList.toggle("on", b.dataset.col === draftAvatar.color));
  document.querySelectorAll(".hat-chip").forEach((b) => b.classList.toggle("on", b.dataset.hat === draftAvatar.hat));
  viewer.setAvatar(draftAvatar, user.swordLevel || 0, user.sword || null, "default");
}
function openAvatarEditor(isFirst) {
  closeHomeMenu();
  isFirstAvatar = isFirst; $("avatar-err").textContent = "";
  $("avatar-gold").textContent = `${user.gold.toLocaleString()} G`;
  $("btn-cancel-avatar").classList.toggle("hidden", isFirst);
  $("btn-save-avatar").textContent = isFirst ? "이 아바타로 시작하기 (최초 무료)" : `아바타 변경하기 (${AVATAR_CHANGE_COST.toLocaleString()} G)`;
  showScreen("screen-avatar"); syncAvatarUI();
}
$("btn-save-avatar").onclick = async () => {
  if (!isFirstAvatar) {
    if (user.gold < AVATAR_CHANGE_COST) {
      playEnhanceResult("keep");
      return ($("avatar-err").textContent = `골드 부족! 변경에 ${AVATAR_CHANGE_COST.toLocaleString()}G 필요`);
    }
    const ok = await showConfirm("🎭 아바타 변경", `${AVATAR_CHANGE_COST.toLocaleString()}G를 사용해\n아바타를 변경할까요?`, "변경하기", "취소");
    if (!ok) return;
    user.gold -= AVATAR_CHANGE_COST;
  }
  user.avatar = { ...draftAvatar }; await saveUser(); openHome();
};
$("btn-cancel-avatar").onclick = () => openHome();

// 3. 검 키우기 홈
function openHome() {
  if (!user.sword) user.sword = rollNewSword();
  showScreen("screen-home");
  mountAdminUI();
  mountHomeStageButtons();
  renderSwordStage($("sword-stage"), user.swordLevel || 0, user.sword);
  refreshHomeUI();
  syncProfileRedDot();
  setMyActivity("검 강화 중");
  startBgm("home");
}
function setLog(msg, cls = "") {
  const el = $("enhance-log");
  el.className = `log-bar ${cls}`;
  el.style.whiteSpace = "nowrap"; el.style.overflow = "hidden"; el.style.textOverflow = "ellipsis";
  el.textContent = msg;
}
function refreshHomeUI() {
  const sw = getSwordInfo(user.swordLevel, user.sword);
  $("home-nick").textContent = user.nickname;
  $("home-gold").textContent = `${user.gold.toLocaleString()} G`;
  $("map-gold").textContent = `${user.gold.toLocaleString()} G`;
  $("sword-badge").textContent = sw.fullName;
  $("sword-sub").textContent = `${sw.familyName} 계열 · ${sw.elName} (${sw.elDesc})`;
  $("sword-stats").textContent = sw.lv >= MAX_SWORD_LV
    ? `공격력 ${sw.atk.toLocaleString()} · 최강 +30강! (최고 +${user.maxSword})`
    : `공격력 ${sw.atk.toLocaleString()} · 성공 ${sw.ok}% · 유지 ${sw.keep}% · 파괴 ${sw.brk}%`;

  const lvBig = $("sword-lv-big");
  if (lvBig) {
    lvBig.textContent = `+${sw.lv}`;
    const cls = sw.lv >= 25 ? "lv-t4" : sw.lv >= 18 ? "lv-t3" : sw.lv >= 12 ? "lv-t2" : sw.lv >= 6 ? "lv-t1" : "";
    lvBig.className = `sword-lv-big ${cls}`;
  }
  $("enh-cost").textContent = sw.lv >= MAX_SWORD_LV ? "MAX" : `${sw.cost.toLocaleString()} G`;
  syncSellButton();
}

$("btn-enhance").onclick = async () => {
  if (busy) return;
  const sw = getSwordInfo(user.swordLevel, user.sword);
  if (sw.lv >= MAX_SWORD_LV) return setLog("👑 이미 우주 최강 +30강 신검입니다!", "ok");
  if (user.gold < sw.cost) {
    playEnhanceResult("keep");
    return setLog(`💸 골드 부족! (${sw.cost.toLocaleString()}G 필요) → 낚시터로!`, "fail");
  }
  busy = true;
  const enhBtn = $("btn-enhance");
  try {
    user.gold -= sw.cost;
    refreshHomeUI();
    const ov = $("sword-fx-ov"), icon = $("sword-fx-icon"), txt = $("sword-fx-text"), bar = $("sword-fx-bar");
    ov.classList.remove("hidden"); icon.textContent = "🔨"; txt.textContent = `${sw.familyName} 담금질 중...`; bar.style.width = "0%";
    const hitDelay = sw.lv < 10 ? 220 : sw.lv < 20 ? 450 : 650;
    for (let i = 1; i <= 3; i++) {
      playHammerHit(sw.family, sw.element, sw.lv, i);
      bar.style.width = `${i * 33}%`;
      await sleep(hitDelay);
    }
    ov.classList.add("hidden");

    const prevLv = user.swordLevel, prevFull = sw.fullName;
    const res = rollSwordEnhance(prevLv, user.sword);
    user.swordLevel = res.nextLv;

    if (res.result === "success") {
      const next = getSwordInfo(user.swordLevel, user.sword);
      user.maxSword = Math.max(user.maxSword || 0, user.swordLevel);
      recordSwordCodex(user.swordLevel, user.sword);
      playEnhanceResult("success", next.family, next.element, next.lv);
      flashSwordStage($("sword-stage"), "ok");
      setLog(`✨ +${next.lv}강 성공! [${next.visualTag}] 외형 진화!`, "ok");
      broadcastSwordEvent(user.nickname, "ok", next.lv, next.fullName);
    } else if (res.result === "break") {
      user.gold += res.bonus;
      user.sword = rollNewSword();
      recordSwordCodex(0, user.sword);
      const fresh = getSwordInfo(0, user.sword);
      playEnhanceResult("break", sw.family, sw.element, prevLv);
      flashSwordStage($("sword-stage"), "fail");
      setLog(`💥 +${prevLv} 파괴(+${res.bonus.toLocaleString()}G) → ${fresh.fullName}`, "fail");
      if (prevLv >= 1) broadcastSwordEvent(user.nickname, "break", prevLv, prevFull);
      if (enhBtn) { enhBtn.blur(); void enhBtn.offsetHeight; }
    } else {
      playEnhanceResult("keep", sw.family, sw.element, prevLv);
      setLog(`🛡️ 강화 실패... 천만다행으로 +${user.swordLevel}강 유지!`);
      if (prevLv >= 1) broadcastSwordEvent(user.nickname, "keep", prevLv, prevFull);
    }

    renderSwordStage($("sword-stage"), user.swordLevel, user.sword);
    refreshHomeUI();
    setMyActivity("검 강화 중");
    saveUser();
  } finally {
    const ov = $("sword-fx-ov");
    if (ov) ov.classList.add("hidden");
    busy = false;
  }
};

$("btn-sell-sword").onclick = async () => {
  if (busy) return;
  const sw = getSwordInfo(user.swordLevel, user.sword);
  const wasZero = sw.lv === 0;
  if (wasZero) {
    const leftMs = rerollCdUntil - Date.now();
    if (leftMs > 0) {
      playRerollTick(1, 3);
      return setLog(`⏳ 0강 교체 쿨타임 중! (${(leftMs / 1000).toFixed(1)}초 남음)`);
    }
  } else {
    const ok = await showConfirm("💰 무기 판매", `[+${sw.lv} ${sw.fullName}]\n${sw.sell.toLocaleString()}G에 판매하고 새 0강 무기를 뽑을까요?`, "판매하기", "취소");
    if (!ok) return;
  }
  user.gold += sw.sell; user.swordLevel = 0; user.sword = rollNewSword();
  if (!wasZero && sw.lv >= 10) broadcastSwordEvent(user.nickname, "sell", sw.lv, sw.fullName, { price: sw.sell });
  recordSwordCodex(0, user.sword);
  const fresh = getSwordInfo(0, user.sword);
  playEnhanceResult("success", fresh.family, fresh.element, fresh.element === "sun" ? 15 : 3);
  setLog(wasZero
    ? `🎲 새 무기 [${fresh.fullName}] 즉시 획득! (${fresh.elDesc})`
    : `💰 +${sw.sell.toLocaleString()}G 판매! 새 무기 [${fresh.fullName}] 획득!`, fresh.element === "sun" ? "ok" : "");
  renderSwordStage($("sword-stage"), 0, user.sword);
  if (wasZero) startRerollCooldown();
  refreshHomeUI();
  setMyActivity("검 강화 중");
  saveUser();
};

// 4. 랭킹 모달
async function loadRanking(mode = rankMode) {
  mountExtraRankTabs();
  rankMode = mode;
  ["max", "cur", "fish", "pvp"].forEach((m) => {
    const el = $(`tab-rank-${m}`);
    if (el) el.classList.toggle("on", mode === m);
  });
  $("rank-list").innerHTML = `<div class="rank-empty">불러오는 중...</div>`;
  try {
    const snap = await getDocs(collection(db, USER_COLLECTION));
    const list = []; snap.forEach((d) => list.push({ nick: d.id, ...d.data() }));

    if (mode === "fish") {
      const fishers = list.filter((u) => u.bigFish && u.bigFish.sizeCm > 0)
        .sort((a, b) => (b.bigFish.sizeCm || 0) - (a.bigFish.sizeCm || 0)).slice(0, 20);
      $("rank-list").innerHTML = fishers.length
        ? fishers.map((u, i) => `<div class="rank-row ${u.nick === user.nickname ? "me" : ""}">
            <span class="rk-num">${i + 1}</span>
            <div class="rk-info"><b>${esc(u.nick)}</b><small>${u.bigFish.emoji} ${esc(u.bigFish.name)} (${u.bigFish.grade})</small></div>
            <span class="rk-lv">${u.bigFish.sizeCm}cm</span></div>`).join("")
        : `<div class="rank-empty">아직 대어 기록이 없습니다!</div>`;
      return;
    }

    if (mode === "pvp") {
      const fighters = list.filter((u) => u.battleStats && ((u.battleStats.wins || 0) + (u.battleStats.losses || 0) > 0))
        .sort((a, b) => ((b.battleStats && b.battleStats.rating) || 1000) - ((a.battleStats && a.battleStats.rating) || 1000)).slice(0, 20);
      $("rank-list").innerHTML = fighters.length
        ? fighters.map((u, i) => {
            const bs = u.battleStats || {};
            return `<div class="rank-row ${u.nick === user.nickname ? "me" : ""}">
              <span class="rk-num">${i + 1}</span>
              <div class="rk-info"><b>${esc(u.nick)}</b><small>${bs.wins || 0}승 ${bs.losses || 0}패 · 진검 ${bs.realWins || 0}승 · 최고 ${bs.bestStreak || 0}연승</small></div>
              <span class="rk-lv">${bs.rating || 1000}pt</span></div>`;
          }).join("")
        : `<div class="rank-empty">아직 콜로세움 전적이 없습니다!</div>`;
      return;
    }

    list.sort((a, b) => mode === "max"
      ? (b.maxSword || 0) - (a.maxSword || 0) || (b.swordLevel || 0) - (a.swordLevel || 0)
      : (b.swordLevel || 0) - (a.swordLevel || 0) || (b.maxSword || 0) - (a.maxSword || 0));
    $("rank-list").innerHTML = list.slice(0, 20).map((u, i) => {
      const lv = mode === "max" ? (u.maxSword || 0) : (u.swordLevel || 0);
      const sw = getSwordInfo(u.swordLevel || 0, u.sword);
      return `<div class="rank-row ${u.nick === user.nickname ? "me" : ""}">
        <span class="rk-num">${i + 1}</span>
        <div class="rk-info"><b>${esc(u.nick)}</b><small>${sw.elEmoji} ${sw.familyName} · 현재 +${u.swordLevel || 0}</small></div>
        <span class="rk-lv">+${lv}</span></div>`;
    }).join("") || `<div class="rank-empty">랭킹 기록이 없습니다.</div>`;
  } catch (_) { $("rank-list").innerHTML = `<div class="rank-empty">랭킹을 불러오지 못했습니다.</div>`; }
}

$("btn-open-rank").onclick = () => { $("rank-modal").classList.remove("hidden"); loadRanking(rankMode); };
$("btn-close-rank").onclick = () => $("rank-modal").classList.add("hidden");
$("tab-rank-max").onclick = () => loadRanking("max");
$("tab-rank-cur").onclick = () => loadRanking("cur");
$("tab-rank-fish").onclick = () => loadRanking("fish");

// 5. 도감 모달 (서해 + 갯벌 + 심연 + 동해 18종 + 빙해구 6종)
function renderCodex(tab = codexTab) {
  codexTab = tab;
  $("tab-codex-fish").classList.toggle("on", tab === "fish");
  $("tab-codex-sword").classList.toggle("on", tab === "sword");
  const box = $("codex-body");

  if (tab === "fish") {
    const fc = user.fishCodex || {};
    const all = [
      ...SEA_FISH.map((f) => ({ ...f, tag: "서해" })),
      ...MUD_FISH.map((f) => ({ ...f, tag: "갯벌" })),
      ...ABYSS_LOOT.map((f) => ({ name: f.name, emoji: f.icon, grade: "심연", tag: "심연" })),
      ...EAST_SEA_FISH.map((f) => ({ ...f, tag: "동해" })),
      ...EAST_PIER_FISH.map((f) => ({ ...f, tag: "방파제" })),
      ...EAST_BEACH_FISH.map((f) => ({ ...f, tag: "백사장" })),
      ...EAST_ABYSS_LOOT.map((f) => ({ name: f.name, emoji: f.icon, grade: "빙해", tag: "빙해구" }))
    ];
    const got = all.filter((f) => fc[f.name]).length;
    const bigTxt = user.bigFish ? `🏆 내 최고 대어: ${user.bigFish.emoji} ${user.bigFish.name} (${user.bigFish.sizeCm}cm)` : "아직 잡은 대어가 없습니다";
    box.innerHTML = `<div class="codex-sum">수집률 ${got}/${all.length}종 · ${bigTxt}</div>
      <div class="codex-grid">${all.map((f) => {
        const rec = fc[f.name];
        return `<div class="codex-card ${rec ? "got" : "lock"}">
          <div class="cx-top"><span>${rec ? f.emoji : "❓"}</span><small>${f.tag}</small></div>
          <b>${rec ? f.name : "???"}</b>
          <small>${rec ? `${rec.maxCm}cm · ${rec.count}마리` : `${f.grade} 어종`}</small>
        </div>`;
      }).join("")}</div>`;
  } else {
    const sc = user.swordCodex || {};
    const gotFam = FAMILIES.filter((f) => sc[f.id]).length;
    box.innerHTML = `<div class="codex-sum">무기 계열 수집 ${gotFam}/${FAMILIES.length}종 (8속성 수집 현황)</div>
      <div class="codex-sword-list">${FAMILIES.map((f) => {
        const rec = sc[f.id], els = (rec && rec.elements) || {};
        return `<div class="cx-sw-row ${rec ? "got" : "lock"}">
          <div><b>${f.name}</b> <small>${rec ? `최고 +${rec.maxLv || 0}강` : "미획득"}</small></div>
          <div class="cx-els">${ELEMENTS.map((e) => `<span class="${els[e.id] ? "on" : "off"}" title="${e.name}">${e.emoji}</span>`).join("")}</div>
        </div>`;
      }).join("")}</div>`;
  }
}

$("btn-open-codex").onclick = () => { closeHomeMenu(); renderCodex(codexTab); $("codex-modal").classList.remove("hidden"); };
$("btn-close-codex").onclick = () => $("codex-modal").classList.add("hidden");
$("tab-codex-fish").onclick = () => renderCodex("fish");
$("tab-codex-sword").onclick = () => renderCodex("sword");

const sendHomeChat = () => {
  const t = $("home-chat-inp").value.trim(); if (!t) return;
  $("home-chat-inp").value = ""; sendGlobalChat(user.nickname, t.slice(0, 45));
};
$("btn-home-chat").onclick = sendHomeChat;
$("home-chat-inp").onkeydown = (e) => { if (e.key === "Enter") sendHomeChat(); };

$("btn-open-avatar").onclick = () => { draftAvatar = { ...(user.avatar || DEFAULT_AVATAR) }; openAvatarEditor(false); };
$("btn-open-map").onclick = () => { refreshHomeUI(); showScreen("screen-map"); };
$("btn-map-back").onclick = () => openHome();

buildAvatarUI();
initKoreaMap((region = "west") => {
  showScreen("screen-sea");
  setMyActivity(region === "east" ? "🌅 동해안 낚시터" : "🎣 서해안 낚시터");
  enterSea(user, () => {
    leaveSea();
    refreshHomeUI();
    showScreen("screen-map");
    setMyActivity("🗺️ 낚시터 선택");
    startBgm("home");
  }, region);
});


// =========================================================================
// 6. 내 정보 (3D 검 든 아바타 · 최고 기록 · 매일 50,000G 출석체크 · 히든 연속 기록)
// =========================================================================
const DAILY_ATT_REWARD = 50000;
const _M100_K = [73, 19, 107, 42, 211, 88, 155];
const _M100_P = "pbPvxlf8d9SLSxvjaHfUr0vGROh3z55LxmXEd82OS8FY9HfNokogP8Uvaf7yvjjxL6WO7wo/0j+kksfBdeh3yqRLxmPVd9+nh65PUqt4I0YS4W+rZCpYEuJ4cOiPS8Fg7HDLp4eJb7QQ1fjCntmyK9X427Y/xgujo+sKOeArpIfvx1jod/SLh7dXeHD6p4CoZ7MI1fjNlzjTE6KYzws=";

function _decodeMilestoneText() {
  try {
    const bin = atob(_M100_P);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) ^ _M100_K[i % _M100_K.length];
    return new TextDecoder("utf-8").decode(out);
  } catch (_) { return ""; }
}

function _makeMilestoneCode(nick, dateStr) {
  const s = `${nick}|${dateStr}|v124`;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return "TR-" + ((h >>> 0).toString(36).toUpperCase().padStart(7, "0"));
}

function getKstDateStr(offsetDays = 0) {
  return new Date(Date.now() + 9 * 3600000 + offsetDays * 86400000).toISOString().slice(0, 10);
}

function ensureAttendanceObj() {
  if (!user.attendance || typeof user.attendance !== "object") {
    user.attendance = { lastDate: "", streak: 0, maxStreak: 0, totalDays: 0, milestoneAt: "" };
  }
  return user.attendance;
}

function getAttendanceStatus() {
  const at = ensureAttendanceObj();
  const today = getKstDateStr(0);
  const yesterday = getKstDateStr(-1);
  const checkedToday = at.lastDate === today;
  const activeStreak = checkedToday || at.lastDate === yesterday ? (at.streak || 0) : 0;
  const unlocked100 = (at.streak || 0) >= 100 || (at.maxStreak || 0) >= 100;
  return { at, today, yesterday, checkedToday, activeStreak, unlocked100 };
}

function syncProfileRedDot() {
  const dot = $("profile-red-dot");
  if (!dot) return;
  const { checkedToday } = getAttendanceStatus();
  dot.classList.toggle("hidden", !isLoggedIn || checkedToday);
}

function openMilestoneCert() {
  const { at, today, unlocked100 } = getAttendanceStatus();
  if (!unlocked100) return;
  const modal = $("milestone-modal");
  if (!modal) return;
  const dt = at.milestoneAt || today;
  const code = _makeMilestoneCode(user.nickname, dt);
  if ($("ms-nick")) $("ms-nick").textContent = user.nickname;
  if ($("ms-date")) $("ms-date").textContent = dt;
  if ($("ms-code")) $("ms-code").textContent = code;
  if ($("ms-body")) $("ms-body").textContent = _decodeMilestoneText();
  modal.classList.remove("hidden");
}

function renderProfileModal() {
  const sw = getSwordInfo(user.swordLevel || 0, user.sword);
  const bs = user.battleStats || { wins: 0, losses: 0, bestStreak: 0, rating: 1000 };
  const fc = user.fishCodex || {};
  const sc = user.swordCodex || {};
  const allFishTotal = SEA_FISH.length + MUD_FISH.length + ABYSS_LOOT.length + EAST_SEA_FISH.length + EAST_PIER_FISH.length + EAST_BEACH_FISH.length + EAST_ABYSS_LOOT.length;
  const gotFish = Object.keys(fc).length;
  const gotFam = FAMILIES.filter((f) => sc[f.id]).length;
  const { at, checkedToday, activeStreak, unlocked100 } = getAttendanceStatus();

  if ($("prof-nick")) $("prof-nick").textContent = user.nickname;
  if ($("prof-sword-tag")) $("prof-sword-tag").textContent = `+${sw.lv} ${sw.fullName}`;

  if ($("prof-records")) {
    const bigFishVal = user.bigFish ? `${user.bigFish.emoji} ${user.bigFish.name}` : "기록 없음";
    const bigFishSub = user.bigFish ? `${user.bigFish.sizeCm}cm (${user.bigFish.grade})` : "낚시터에서 도전!";
    $("prof-records").innerHTML = `
      <div class="prof-stat">
        <span>⚔️ 최고 강화</span>
        <b>+${user.maxSword || 0}강</b>
        <small>현재 +${user.swordLevel || 0}강</small>
      </div>
      <div class="prof-stat">
        <span>🐟 최고 대어</span>
        <b>${esc(bigFishVal)}</b>
        <small>${esc(bigFishSub)}</small>
      </div>
      <div class="prof-stat">
        <span>🥊 콜로세움</span>
        <b>${bs.rating || 1000}pt</b>
        <small>${bs.wins || 0}승 ${bs.losses || 0}패 · 최고 ${bs.bestStreak || 0}연승</small>
      </div>
      <div class="prof-stat">
        <span>📖 도감 수집</span>
        <b>물고기 ${gotFish}/${allFishTotal}</b>
        <small>무기 계열 ${gotFam}/${FAMILIES.length}종</small>
      </div>
    `;
  }

  if ($("prof-att-streak")) {
    $("prof-att-streak").textContent = activeStreak > 0 ? `🔥 연속 ${activeStreak}일째` : "🔥 연속 0일 (오늘 1일차 시작!)";
  }
  if ($("prof-att-meta")) {
    $("prof-att-meta").textContent = `최고 연속 ${at.maxStreak || 0}일 · 누적 ${at.totalDays || 0}일`;
  }

  if ($("prof-att-stamps")) {
    const weekCycle = activeStreak === 0 ? 0 : ((activeStreak - 1) % 7) + 1;
    const baseDay = activeStreak === 0 ? 0 : activeStreak - weekCycle;
    $("prof-att-stamps").innerHTML = Array.from({ length: 7 }, (_, idx) => {
      const num = idx + 1;
      const done = num <= weekCycle;
      const next = !checkedToday && num === (weekCycle % 7) + 1;
      const dayLabel = baseDay + num;
      return `<div class="att-stamp ${done ? "done" : ""} ${next ? "next" : ""}">
        <span>${done ? "✅" : "🪙"}</span>
        <small>${dayLabel}일</small>
      </div>`;
    }).join("");
  }

  const btn = $("btn-claim-att");
  if (btn) {
    btn.disabled = checkedToday;
    btn.className = checkedToday ? "btn ghost full att-btn done" : "btn primary full att-btn";
    btn.textContent = checkedToday
      ? "✅ 오늘 출석 완료! (내일 자정 이후 다시 받기)"
      : `🎁 일일 출석체크 받기 (+${DAILY_ATT_REWARD.toLocaleString()} G)`;
  }

  const msBtn = $("btn-open-milestone");
  if (msBtn) msBtn.classList.toggle("hidden", !unlocked100);
}

function openProfileModal() {
  if (!isLoggedIn) return;
  closeHomeMenu();
  const modal = $("profile-modal");
  if (!modal) return;
  modal.classList.remove("hidden");
  renderProfileModal();
  viewer.mountTo($("profile-stage"));
  viewer.setAvatar(user.avatar || DEFAULT_AVATAR, user.swordLevel || 0, user.sword || null, "hero");
}

async function claimDailyAttendance() {
  const { at, today, yesterday, checkedToday } = getAttendanceStatus();
  if (checkedToday) return;
  const nextStreak = at.lastDate === yesterday ? (at.streak || 0) + 1 : 1;
  at.lastDate = today;
  at.streak = nextStreak;
  at.maxStreak = Math.max(at.maxStreak || 0, nextStreak);
  at.totalDays = (at.totalDays || 0) + 1;
  const justHit100 = nextStreak === 100 && !at.milestoneAt;
  if (nextStreak >= 100 && !at.milestoneAt) at.milestoneAt = today;

  user.gold = Math.round((user.gold || 0) + DAILY_ATT_REWARD);
  const sw = getSwordInfo(user.swordLevel || 0, user.sword);
  playEnhanceResult("success", sw.family, sw.element, 12);
  viewer.triggerFx("ok");
  refreshHomeUI();
  syncProfileRedDot();
  renderProfileModal();
  await saveUser();
  setLog(`🎁 출석 완료! +${DAILY_ATT_REWARD.toLocaleString()}G 획득 (연속 ${nextStreak}일째)`, "ok");
  if (justHit100) {
    setTimeout(() => openMilestoneCert(), 450);
  }
}

if ($("btn-open-profile")) $("btn-open-profile").onclick = openProfileModal;
if ($("btn-close-profile")) $("btn-close-profile").onclick = () => $("profile-modal").classList.add("hidden");
if ($("profile-modal")) $("profile-modal").onclick = (e) => { if (e.target.id === "profile-modal") $("profile-modal").classList.add("hidden"); };
if ($("btn-claim-att")) $("btn-claim-att").onclick = claimDailyAttendance;
if ($("btn-open-milestone")) $("btn-open-milestone").onclick = openMilestoneCert;
if ($("btn-close-milestone")) $("btn-close-milestone").onclick = () => $("milestone-modal").classList.add("hidden");
if ($("milestone-modal")) $("milestone-modal").onclick = (e) => { if (e.target.id === "milestone-modal") $("milestone-modal").classList.add("hidden"); };


// =========================================================================
// 7. 전역 뒤로가기 네비게이션 (크롬 History Intervention 우회 · 직전 화면 복귀 · 로비 복귀 시 히스토리 정리)
// =========================================================================
let exitingToLobby = false;
let pendingReplaceToLobby = false;
let exitConfirmOpen = false;
let guardDepth = 0;
let lastGuardPushAt = 0;
const MAX_GUARD_DEPTH = 8;

const cameFromLobby = (() => {
  try {
    if (!document.referrer) return false;
    const u = new URL(document.referrer);
    return u.origin === location.origin && !u.pathname.includes("/game1");
  } catch (_) {
    return false;
  }
})();

const NAV_PUSH_IDS = new Set([
  "btn-login", "btn-open-map", "btn-enter-sea", "btn-open-avatar",
  "btn-v12-bat", "btn-open-rank", "btn-open-profile", "btn-home-menu",
  "btn-open-codex", "btn-open-patch", "btn-home-patch",
  "pin-west", "pin-east", "btn-home-admin"
]);

try {
  history.replaceState({ tuturuGuard: "base", depth: 0 }, "");
} catch (_) {}

function pushUserActivatedGuard(forceDepthPush = false) {
  if (exitingToLobby) return;
  const now = Date.now();
  if (!forceDepthPush && guardDepth >= 1) return;
  if (guardDepth >= MAX_GUARD_DEPTH) return;
  if (forceDepthPush && now - lastGuardPushAt < 220 && guardDepth >= 1) return;
  try {
    const nextDepth = guardDepth + 1;
    history.pushState({ tuturuGuard: "armed", depth: nextDepth }, "");
    guardDepth = nextDepth;
    lastGuardPushAt = now;
  } catch (_) {}
}

function isVisibleEl(id) {
  const el = $(id);
  return !!(el && !el.classList.contains("hidden"));
}

function isActiveScreen(id) {
  const el = $(id);
  return !!(el && el.classList.contains("active"));
}

function navigateCleanlyToLobby() {
  exitingToLobby = true;
  try { leaveSea(); } catch (_) {}
  try { stopBgm(); } catch (_) {}

  const curDepth = (history.state && typeof history.state.depth === "number")
    ? history.state.depth
    : guardDepth;

  let leftPage = false;
  window.addEventListener("pagehide", () => { leftPage = true; }, { once: true });

  if (cameFromLobby) {
    // 게임 안에서 쌓은 모든 히스토리 칸을 건너뛰어 원래 로비 엔트리로 정확히 복귀
    const stepsBack = Math.max(1, curDepth + 1);
    try { history.go(-stepsBack); } catch (_) {}
    setTimeout(() => {
      if (!leftPage && !document.hidden) window.location.replace("../index.html");
    }, 550);
    return;
  }

  // 북마크/직접 접속 시에도 게임 내부 기록을 base(0)까지 되감은 뒤 로비로 교체
  if (curDepth > 0) {
    pendingReplaceToLobby = true;
    try { history.go(-curDepth); } catch (_) {}
    setTimeout(() => {
      if (!leftPage && !document.hidden) window.location.replace("../index.html");
    }, 450);
  } else {
    window.location.replace("../index.html");
  }
}

async function promptExitToLobby() {
  if (exitConfirmOpen || exitingToLobby) return;
  exitConfirmOpen = true;
  try {
    const ok = await showConfirm("🚪 게임 종료", "게임을 종료하고 로비로 이동하시겠습니까?", "예", "취소");
    if (ok) {
      navigateCleanlyToLobby();
    }
  } finally {
    exitConfirmOpen = false;
  }
}

function handleHardwareBack(e) {
  if (exitingToLobby) {
    if (pendingReplaceToLobby) {
      pendingReplaceToLobby = false;
      window.location.replace("../index.html");
    }
    return;
  }
  guardDepth = (e && e.state && typeof e.state.depth === "number") ? e.state.depth : 0;

  // 1) 최상위 시스템 모달(확인/알림) 열려 있으면 닫기
  if (isVisibleEl("sys-modal")) {
    const cBtn = $("btn-sys-cancel");
    const okBtn = $("btn-sys-ok");
    if (cBtn && !cBtn.classList.contains("hidden")) cBtn.click();
    else if (okBtn) okBtn.click();
    return;
  }

  // 2) 혼돈 퀴즈 중에는 뒤로가기 무시(치트 방지)
  if (isVisibleEl("chaos-quiz-modal")) return;

  // 3) 서약서 모달은 정식 거절 처리
  if (isVisibleEl("v12-oath-modal")) {
    const noBtn = $("v12-oath-no");
    if (noBtn) noBtn.click();
    return;
  }

  // 4) 일반 모달/팝업 우선 닫기
  const closableModals = [
    "admin-panel-modal",
    "milestone-modal",
    "profile-modal",
    "codex-modal",
    "rank-modal",
    "patch-modal",
    "home-menu-modal",
    "server-modal",
    "v12-taunt-modal",
    "v12-duel-toast"
  ];
  for (const mId of closableModals) {
    if (isVisibleEl(mId)) {
      $(mId).classList.add("hidden");
      return;
    }
  }

  // 5) 콜로세움 오버레이 (결과창 -> 로비 / 전투중 -> 나가기 / 로비 -> 홈)
  if (isVisibleEl("screen-v12-battle")) {
    if (isVisibleEl("v12-bat-result")) {
      if ($("v12-res-ok")) $("v12-res-ok").click();
      return;
    }
    if (isVisibleEl("v12-arena-wrap")) {
      if ($("fh-btn-quit")) $("fh-btn-quit").click();
      return;
    }
    if ($("v12-bat-back")) $("v12-bat-back").click();
    return;
  }

  // 6) 각 화면별 직전 화면으로 이동 (낚시터 -> 지도 -> 메인 홈)
  if (isActiveScreen("screen-sea")) {
    if ($("btn-sea-back")) $("btn-sea-back").click();
    return;
  }
  if (isActiveScreen("screen-map")) {
    if ($("btn-map-back")) $("btn-map-back").click();
    return;
  }
  if (isActiveScreen("screen-avatar")) {
    if (!isFirstAvatar && $("btn-cancel-avatar")) {
      $("btn-cancel-avatar").click();
    } else {
      promptExitToLobby();
    }
    return;
  }

  // 7) 메인 홈 / 로그인 화면 -> 게임 UI 종료 팝업 → [예] 로비(../index.html) 이동
  promptExitToLobby();
}

// 반드시 실제 유저 터치/클릭 이벤트 내부에서만 pushState 실행
// 단, 종료 팝업의 [예] 버튼 클릭 시에는 가드를 새로 쌓지 않아 히스토리 잔여 버그 차단
window.addEventListener("click", (e) => {
  if (exitingToLobby) return;
  const hit = e.target && e.target.closest ? e.target.closest("button, [id]") : null;
  if (exitConfirmOpen && hit && hit.id === "btn-sys-ok") return;
  const isNavPush = !!(hit && hit.id && NAV_PUSH_IDS.has(hit.id));
  pushUserActivatedGuard(isNavPush);
}, { capture: true, passive: true });
window.addEventListener("touchend", (e) => {
  if (exitingToLobby || exitConfirmOpen) return;
  pushUserActivatedGuard(false);
}, { capture: true, passive: true });
window.addEventListener("keydown", () => {
  if (exitingToLobby || exitConfirmOpen) return;
  pushUserActivatedGuard(false);
}, { capture: true, passive: true });
window.addEventListener("popstate", handleHardwareBack);
