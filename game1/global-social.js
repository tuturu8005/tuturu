import { db } from "./firebase-config.js";
import { collection, addDoc, onSnapshot, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getSwordTier } from "./sword-data.js";

const $ = (id) => document.getElementById(id);
export const CHAT_COLLECTION = "game1_chat_v4";
let started = false, swordTimer = null, seaTimer = null;

function esc(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function getSuccessIcon(lv) {
  if (lv >= 25) return "🚨🌌";
  if (lv >= 20) return "🚨🔥";
  if (lv >= 15) return "🚨";
  if (lv >= 10) return "✨";
  return "⚒️";
}

export function showSeaNotice(text, cls = "t2", ms = 3200) {
  const el = $("sea-ticker");
  if (!el) return;
  clearTimeout(seaTimer);
  el.className = `sea-ticker ${cls}`;
  el.textContent = text;
  seaTimer = setTimeout(() => { el.className = "sea-ticker hidden"; }, ms);
}

function showSwordBanner(it) {
  const homeEl = $("sword-ticker");
  let cls = "t1", msg = "", ms = 3000;

  if (it.type === "break") {
    cls = "brk"; ms = it.lv >= 10 ? 5000 : 3200;
    msg = `💥 [${it.nickname}] +${it.lv} ${it.name} 파괴!`;
  } else if (it.type === "keep") {
    cls = "t1"; ms = 2600;
    msg = `🛡️ [${it.nickname}] +${it.lv} ${it.name} 강화 유지`;
  } else if (it.type === "sell") {
    const lv = it.lv || 0;
    cls = lv >= 25 ? "t5" : lv >= 20 ? "t4" : lv >= 15 ? "t3" : "t2";
    ms = lv >= 15 ? 6000 : 4200;
    const pTxt = it.price ? ` (+${Number(it.price).toLocaleString()}G)` : "";
    msg = `💰 [${it.nickname}] +${lv} ${it.name} 판매!${pTxt}`;
  } else {
    const tier = getSwordTier(it.lv || 0);
    cls = tier.code; ms = Math.max(2800, tier.ms);
    msg = `${getSuccessIcon(it.lv || 0)} [${it.nickname}] +${it.lv} ${it.name} 강화 성공!`;
  }

  if (homeEl) {
    clearTimeout(swordTimer);
    homeEl.className = `sword-ticker ${cls}`;
    homeEl.textContent = msg;
    swordTimer = setTimeout(() => {
      homeEl.className = "sword-ticker";
      homeEl.textContent = "📢 실시간 강화 전광판 (+1강부터 모두 표시됩니다)";
    }, ms);
  }
  showSeaNotice(msg, cls, Math.min(ms, 4500));
}

export function sendGlobalChat(nickname, text, isSystem = false) {
  const clean = String(text || "").trim().slice(0, 65);
  if (!clean) return;
  addDoc(collection(db, CHAT_COLLECTION), {
    nickname: isSystem ? "📢" : nickname,
    text: clean,
    sys: !!isSystem,
    createdAt: Date.now()
  }).catch(() => {});
}

export function broadcastSwordEvent(nickname, type, lv, fullName, extra = {}) {
  const payload = { nickname, type, lv, name: fullName, createdAt: Date.now() };
  if (extra && extra.price) payload.price = Math.round(extra.price);
  addDoc(collection(db, "sword_feed"), payload).catch(() => {});

  if (type === "ok" && lv >= 10) {
    sendGlobalChat("", `${getSuccessIcon(lv)} [${nickname}] +${lv} ${fullName} 강화 성공!`, true);
  } else if (type === "break" && lv >= 10) {
    sendGlobalChat("", `💥 [${nickname}] +${lv} ${fullName} 파괴...`, true);
  } else if (type === "sell" && lv >= 10) {
    const pTxt = payload.price ? ` (+${payload.price.toLocaleString()}G)` : "";
    sendGlobalChat("", `💰 [${nickname}] +${lv} ${fullName} 판매!${pTxt}`, true);
  }
}

export function startGlobalSocial() {
  if (started) return;
  started = true;
  let lastFeedId = null;

  onSnapshot(query(collection(db, "sword_feed"), orderBy("createdAt", "desc"), limit(1)), (snap) => {
    snap.forEach((d) => {
      if (d.id === lastFeedId) return;
      lastFeedId = d.id;
      const it = d.data();
      if (Date.now() - (it.createdAt || 0) < 15000) showSwordBanner(it);
    });
  });

  onSnapshot(query(collection(db, CHAT_COLLECTION), orderBy("createdAt", "desc"), limit(22)), (snap) => {
    const rows = [];
    snap.forEach((d) => rows.push(d.data()));
    rows.reverse();
    const html = rows.map((m) => m.sys
      ? `<div class="chat-line sys-line">${esc(m.text)}</div>`
      : `<div class="chat-line"><b>${esc(m.nickname)}</b>${esc(m.text)}</div>`
    ).join("");
    ["home-chat-log", "sea-chat-log"].forEach((id) => {
      const box = $(id);
      if (!box) return;
      box.innerHTML = html;
      box.scrollTop = box.scrollHeight;
    });
  });
}
