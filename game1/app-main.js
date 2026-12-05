import { db, rtdb } from "./firebase-config.js";
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { ref, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { USER_COLLECTION, loginOrRegister, saveUserData } from "./auth-rank.js";
import { MAX_SWORD_LV, AVATAR_CHANGE_COST, FAMILIES, ELEMENTS, rollNewSword, getSwordInfo, rollSwordEnhance } from "./sword-data.js";
import { renderSwordStage, flashSwordStage } from "./sword-art.js";
import { SPECIES_LIST, COLOR_PALETTE, HAT_LIST, DEFAULT_AVATAR, createStageViewer } from "./avatar-3d.js";
import { initKoreaMap } from "./korea-map.js";
import { startGlobalSocial, sendGlobalChat, broadcastSwordEvent } from "./global-social.js";
import { enterWestSea, leaveWestSea } from "./sea-controller.js";
import { SEA_FISH, MUD_FISH } from "./fish-data.js";
import { ABYSS_LOOT } from "./chaos-fever.js";
import { APP_VERSION, renderPatchNotes, showConfirm, showAlert, watchLiveVersion, publishLiveVersion } from "./patch-notes.js";
import { playHammerHit, playEnhanceResult, playRerollTick, toggleMute, syncMuteButtons } from "./sound-engine.js";

const $ = (id) => document.getElementById(id);
const viewer = createStageViewer();

let isFirstAvatar = false, isLoggedIn = false, loggingIn = false, busy = false, rankMode = "max", codexTab = "fish";
let rerollCdUntil = 0, rerollCdTimer = null;
let user = { nickname: "용사", gold: 100000, rodLevel: 1, bagCap: 50, swordLevel: 0, maxSword: 0, sword: null, avatar: null, basket: [], fishCodex: {}, bigFish: null, swordCodex: {} };
let draftAvatar = { ...DEFAULT_AVATAR };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;");

function scrollChatsBottom() {
  const go = () => {
    ["home-chat-log", "sea-chat-log"].forEach((cid) => {
      const box = $(cid);
      if (box) box.scrollTop = box.scrollHeight;
    });
  };
  requestAnimationFrame(() => { go(); requestAnimationFrame(go); });
  setTimeout(go, 120);
}

function setLoginLoading(on, subText = "용사 정보를 불러오고 있습니다") {
  const ov = $("login-loading");
  if ($("login-loading-sub")) $("login-loading-sub").textContent = subText;
  if (ov) ov.classList.toggle("hidden", !on);
  if ($("btn-login")) $("btn-login").disabled = on;
}

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $(id).classList.add("active");
  if (id === "screen-avatar") viewer.mountTo($("avatar-stage"));
  if (id === "screen-home" || id === "screen-sea") scrollChatsBottom();
}

function recordSwordCodex(lv, swMeta) {
  if (!swMeta || !swMeta.family) return;
  if (!user.swordCodex) user.swordCodex = {};
  const prev = user.swordCodex[swMeta.family] || { maxLv: 0, elements: {} };
  const els = { ...(prev.elements || {}) };
  if (swMeta.element) els[swMeta.element] = true;
  user.swordCodex[swMeta.family] = { maxLv: Math.max(prev.maxLv || 0, lv || 0), elements: els };
}

async function saveUser() {
  try { await saveUserData(user); } catch (_) {}
}

function isAdminUser() {
  return isLoggedIn && user.nickname === "도헌";
}

function closeHomeMenu() {
  if ($("home-menu-modal")) $("home-menu-modal").classList.add("hidden");
}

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
    if (Date.now() >= rerollCdUntil) {
      clearInterval(rerollCdTimer);
      rerollCdTimer = null;
    }
  }, 100);
}

// iOS 터치/레이아웃 안정화 (0강 파괴 후 버튼 먹통 방지)
function stabilizeHomeButtons() {
  const logEl = $("enhance-log");
  if (logEl) {
    logEl.style.whiteSpace = "nowrap";
    logEl.style.overflow = "hidden";
    logEl.style.textOverflow = "ellipsis";
  }
  ["btn-enhance", "btn-sell-sword"].forEach((id) => {
    const b = $(id);
    if (b) {
      b.style.touchAction = "manipulation";
      b.style.pointerEvents = "auto";
      b.disabled = false;
    }
  });
  const ov = $("sword-fx-ov");
  if (ov) ov.style.pointerEvents = "none";
}

// 실시간 패치 알림 구독 + 낚시터 실시간 인원 구독
watchLiveVersion();
onValue(ref(rtdb, "rooms/west_sea/players"), (snap) => {
  const cnt = snap.exists() ? Object.keys(snap.val()).length : 0;
  const el = $("home-sea-cnt");
  if (el) el.textContent = `현재 ${cnt}명 접속중`;
});

$("btn-open-patch").textContent = `📋 ${APP_VERSION} 패치노트`;
if ($("menu-ver-tag")) $("menu-ver-tag").textContent = APP_VERSION;
$("btn-open-patch").onclick = () => openPatchModal(false);
if ($("btn-home-patch")) $("btn-home-patch").onclick = () => openPatchModal(true);
$("btn-close-patch").onclick = () => $("patch-modal").classList.add("hidden");

if ($("btn-home-menu")) $("btn-home-menu").onclick = () => $("home-menu-modal").classList.remove("hidden");
if ($("btn-close-menu")) $("btn-close-menu").onclick = closeHomeMenu;
if ($("home-menu-modal")) {
  $("home-menu-modal").onclick = (e) => { if (e.target.id === "home-menu-modal") closeHomeMenu(); };
}
if ($("btn-home-mute")) $("btn-home-mute").onclick = () => toggleMute();

if ($("btn-pub-patch")) {
  $("btn-pub-patch").onclick = async () => {
    if (!isAdminUser()) return;
    const ok = await showConfirm("📢 실시간 패치 알림", `접속 중인 구버전 유저들에게 [${APP_VERSION}] 새로고침 알림 배너를 보낼까요?`, "발송하기", "취소");
    if (!ok) return;
    try {
      await publishLiveVersion(user.nickname);
      await showAlert("✅ 발송 완료", `[${APP_VERSION}] 패치 알림이 전송되었습니다!\n구버전 유저 화면 상단에 새로고침 배너가 뜹니다.`);
    } catch (_) {
      await showAlert("⚠️ 전송 실패", "네트워크 상태를 확인한 뒤 다시 시도해 주세요.");
    }
  };
}

document.querySelectorAll("button.btn-mute").forEach((b) => { b.onclick = () => toggleMute(); });
syncMuteButtons();

// 1. 로그인 (로딩 화면 + 중복 클릭 차단)
$("inp-nick").value = localStorage.getItem("tuturu_nick_v4") || "";
$("btn-login").onclick = async () => {
  if (loggingIn) return;
  $("login-err").textContent = "";
  loggingIn = true;
  setLoginLoading(true, "계정 확인 중...");
  try {
    const res = await loginOrRegister($("inp-nick").value, $("inp-pw").value);
    setLoginLoading(true, "메인 화면을 준비하는 중...");
    isLoggedIn = true;
    user = { ...user, ...res.user };
    if (!user.sword) user.sword = rollNewSword();
    recordSwordCodex(user.swordLevel || 0, user.sword);
    localStorage.setItem("tuturu_nick_v4", user.nickname);
    await saveUser();
    startGlobalSocial();
    if (!user.avatar) { draftAvatar = { ...DEFAULT_AVATAR }; openAvatarEditor(true); }
    else openHome();
  } catch (e) {
    $("login-err").textContent = e.message;
  } finally {
    loggingIn = false;
    setLoginLoading(false);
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
  viewer.setAvatar(draftAvatar, user.swordLevel || 0);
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
  stabilizeHomeButtons();
  renderSwordStage($("sword-stage"), user.swordLevel || 0, user.sword);
  refreshHomeUI();
  scrollChatsBottom();
}
function setLog(msg, cls = "") {
  const el = $("enhance-log");
  if (!el) return;
  el.className = `log-bar ${cls}`;
  el.style.whiteSpace = "nowrap";
  el.style.overflow = "hidden";
  el.style.textOverflow = "ellipsis";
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

// 무기 강화 (0~9강 빠르게 / 10~19강 기본 / 20~29강 묵직하게 + iOS 0강 먹통 원천 차단)
$("btn-enhance").onclick = async () => {
  if (busy) return;
  const sw = getSwordInfo(user.swordLevel, user.sword);
  if (sw.lv >= MAX_SWORD_LV) return setLog("👑 이미 우주 최강 +30강 신검입니다!", "ok");
  if (user.gold < sw.cost) {
    playEnhanceResult("keep");
    return setLog(`💸 골드 부족! (${sw.cost.toLocaleString()}G 필요) → 낚시터로!`, "fail");
  }

  busy = true;
  const ov = $("sword-fx-ov"), icon = $("sword-fx-icon"), txt = $("sword-fx-text"), bar = $("sword-fx-bar");
  try {
    user.gold -= sw.cost;
    refreshHomeUI();

    if (ov) {
      ov.style.pointerEvents = "none";
      ov.classList.remove("hidden");
    }
    if (icon) icon.textContent = "🔨";
    if (txt) txt.textContent = `${sw.familyName} 담금질 중...`;
    if (bar) bar.style.width = "0%";

    const hitDelay = sw.lv < 10 ? 220 : sw.lv < 20 ? 450 : 650;
    for (let i = 1; i <= 3; i++) {
      playHammerHit(sw.family, sw.element, sw.lv, i);
      if (bar) bar.style.width = `${i * 33}%`;
      await sleep(hitDelay);
    }
    if (ov) ov.classList.add("hidden");

    const prevLv = user.swordLevel, prevFull = sw.fullName;
    const res = rollSwordEnhance(prevLv, user.sword);
    user.swordLevel = res.nextLv;

    if (res.result === "success") {
      const next = getSwordInfo(user.swordLevel, user.sword);
      user.maxSword = Math.max(user.maxSword || 0, user.swordLevel);
      recordSwordCodex(user.swordLevel, user.sword);
      playEnhanceResult("success", next.family, next.element, next.lv);
      flashSwordStage($("sword-stage"), "ok");
      setLog(`✨ +${next.lv}강 성공! [${next.visualTag}] 진화`, "ok");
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
    } else {
      playEnhanceResult("keep", sw.family, sw.element, prevLv);
      setLog(`🛡️ 강화 실패 — +${user.swordLevel}강 유지!`);
      if (prevLv >= 1) broadcastSwordEvent(user.nickname, "keep", prevLv, prevFull);
    }

    renderSwordStage($("sword-stage"), user.swordLevel, user.sword);
    refreshHomeUI();
    saveUser(); // 비동기 저장 분리 (통신 지연 시 버튼 잠김 차단)
  } finally {
    if (ov) ov.classList.add("hidden");
    busy = false;
    stabilizeHomeButtons();
    // iOS Safari 파괴 직후 터치 히트박스 재계산 강제
    const btn = $("btn-enhance");
    if (btn) {
      if (document.activeElement === btn) btn.blur();
      void btn.offsetHeight;
    }
  }
};

// 검 판매(커스텀 팝업) & 0강 즉시 교체 (4초 쿨타임)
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
  recordSwordCodex(0, user.sword);
  const fresh = getSwordInfo(0, user.sword);
  playEnhanceResult("success", fresh.family, fresh.element, fresh.element === "sun" ? 15 : 3);
  setLog(wasZero
    ? `🎲 새 무기 [${fresh.fullName}] 획득! (${fresh.elDesc})`
    : `💰 +${sw.sell.toLocaleString()}G 판매! 새 무기 [${fresh.fullName}]`, fresh.element === "sun" ? "ok" : "");
  renderSwordStage($("sword-stage"), 0, user.sword);
  if (wasZero) startRerollCooldown();
  refreshHomeUI();
  stabilizeHomeButtons();
  saveUser();
};

// 4. 랭킹 모달 (최고 강화 / 현재 검 / 대어 랭킹)
async function loadRanking(mode = rankMode) {
  rankMode = mode;
  $("tab-rank-max").classList.toggle("on", mode === "max");
  $("tab-rank-cur").classList.toggle("on", mode === "cur");
  $("tab-rank-fish").classList.toggle("on", mode === "fish");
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

// 5. 도감 모달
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
      ...ABYSS_LOOT.map((f) => ({ name: f.name, emoji: f.icon, grade: "심연", tag: "혼돈" }))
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

// 홈 채팅 & 네비게이션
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
initKoreaMap(() => {
  showScreen("screen-sea");
  enterWestSea(user, () => { leaveWestSea(); openHome(); });
  scrollChatsBottom();
});
