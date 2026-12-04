import { db } from "./firebase-config.js";
import { collection, addDoc, onSnapshot, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getSwordTier } from "./sword-data.js";

const $ = (id) => document.getElementById(id);
let started = false, homeTickerT = null, seaTickerT = null;

function esc(str) {
  return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function renderChatList(rows) {
  const html = rows.map((m) =>
    m.sys
      ? `<div class="chat-line sys">${esc(m.text)}</div>`
      : `<div class="chat-line"><b>${esc(m.nickname)}</b>${esc(m.text)}</div>`
  ).join("");
  ["home-chat-log", "sea-chat-log"].forEach((id) => {
    const box = $(id);
    if (!box) return;
    box.innerHTML = html;
    box.scrollTop = box.scrollHeight;
  });
}

function showSwordBanner(item) {
  const isBreak = item.type === "break";
  const tier = getSwordTier(item.lv || 0);
  const icon = isBreak ? "💥" : item.lv >= 25 ? "🌌" : item.lv >= 20 ? "🔥" : item.lv >= 15 ? "👑" : "⚒️";
  const cls = isBreak ? "brk" : tier.code;
  const dur = isBreak ? 4500 : tier.ms;
  const text = isBreak
    ? `💥 [${item.nickname}] +${item.lv} ${item.name} 파괴!`
    : `${icon} [${item.nickname}] +${item.lv} ${item.name} 강화 성공!`;

  const hEl = $("sword-ticker");
  if (hEl) {
    clearTimeout(homeTickerT);
    hEl.className = `sword-ticker ${cls}`;
    hEl.textContent = text;
    homeTickerT = setTimeout(() => {
      hEl.className = "sword-ticker";
      hEl.textContent = "📢 누군가 전설의 검을 띄우면 여기에 표시됩니다";
    }, dur);
  }

  const sEl = $("sea-ticker");
  if (sEl) {
    clearTimeout(seaTickerT);
    sEl.className = `sea-ticker ${cls}`;
    sEl.textContent = text;
    seaTickerT = setTimeout(() => sEl.classList.add("hidden"), dur);
  }
}

export function showSeaNotice(text, cls = "t2", ms = 3200) {
  const sEl = $("sea-ticker");
  if (!sEl) return;
  clearTimeout(seaTickerT);
  sEl.className = `sea-ticker ${cls}`;
  sEl.textContent = text;
  seaTickerT = setTimeout(() => sEl.classList.add("hidden"), ms);
}

export function startGlobalSocial() {
  if (started) return;
  started = true;

  onSnapshot(query(collection(db, "global_chat"), orderBy("createdAt", "desc"), limit(24)), (snap) => {
    const rows = [];
    snap.forEach((d) => rows.push(d.data()));
    rows.reverse();
    renderChatList(rows);
  });

  let lastSwordId = null;
  onSnapshot(query(collection(db, "sword_feed"), orderBy("createdAt", "desc"), limit(1)), (snap) => {
    snap.forEach((d) => {
      if (d.id === lastSwordId) return;
      lastSwordId = d.id;
      const it = d.data();
      if (Date.now() - (it.createdAt || 0) < 15000) showSwordBanner(it);
    });
  });
}

export function sendGlobalChat(nickname, text, isSys = false) {
  const clean = String(text || "").trim().slice(0, 60);
  if (!clean) return;
  addDoc(collection(db, "global_chat"), {
    nickname: isSys ? "SYSTEM" : nickname,
    text: clean,
    sys: !!isSys,
    createdAt: Date.now()
  }).catch(() => {});
}

export function broadcastSwordEvent(nickname, type, lv, fullName) {
  addDoc(collection(db, "sword_feed"), {
    nickname, type, lv, name: fullName, createdAt: Date.now()
  }).catch(() => {});

  if (type === "ok" && lv >= 10) {
    const icon = lv >= 25 ? "🌌" : lv >= 20 ? "🔥" : lv >= 15 ? "👑" : "✨";
    sendGlobalChat("SYSTEM", `${icon} [${nickname}] +${lv} ${fullName} 강화 성공!`, true);
  } else if (type === "break" && lv >= 12) {
    sendGlobalChat("SYSTEM", `💥 [${nickname}] +${lv} ${fullName} 파괴...`, true);
  }
}
