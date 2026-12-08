// 계정 로그인/자동가입 & 안전 저장 (game1_users_v4 · 출석 영구 저장 · 1기기 최대 5계정 제한)
import { db } from "./firebase-config.js";
import { doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export const USER_COLLECTION = "game1_users_v4";
const DEVICE_LIMIT_COL = "game1_device_limits_v4";
const MAX_ACCOUNTS_PER_DEVICE = 5;
const LS_DEV_KEY = "tuturu_dev_id_v1";
const LS_ACC_KEY = "tuturu_dev_accs_v1";
const IDB_NAME = "tuturu_device_guard_v1";
const IDB_STORE = "kv";

function hydrateUser(nickname, raw = {}) {
  const bs = raw.battleStats && typeof raw.battleStats === "object" ? raw.battleStats : {};
  const ad = raw.aiDaily && typeof raw.aiDaily === "object" ? raw.aiDaily : {};
  const at = raw.attendance && typeof raw.attendance === "object" ? raw.attendance : {};
  return {
    nickname,
    password: String(raw.password || ""),
    gold: Number.isFinite(raw.gold) ? raw.gold : 100000,
    rodLevel: Math.max(1, raw.rodLevel || 1),
    bagCap: Math.max(50, Math.min(100, raw.bagCap || 50)),
    swordLevel: raw.swordLevel || 0,
    maxSword: raw.maxSword || 0,
    sword: raw.sword || null,
    avatar: raw.avatar || null,
    basket: Array.isArray(raw.basket) ? raw.basket : [],
    fishCodex: raw.fishCodex && typeof raw.fishCodex === "object" ? raw.fishCodex : {},
    bigFish: raw.bigFish && typeof raw.bigFish === "object" ? raw.bigFish : null,
    swordCodex: raw.swordCodex && typeof raw.swordCodex === "object" ? raw.swordCodex : {},
    battleStats: {
      wins: Number(bs.wins || 0),
      losses: Number(bs.losses || 0),
      streak: Number(bs.streak || 0),
      bestStreak: Number(bs.bestStreak || 0),
      rating: Number.isFinite(bs.rating) ? bs.rating : 1000,
      realWins: Number(bs.realWins || 0),
      realLosses: Number(bs.realLosses || 0)
    },
    aiDaily: {
      date: String(ad.date || ""),
      count: Number(ad.count || 0)
    },
    attendance: {
      lastDate: String(at.lastDate || ""),
      streak: Number(at.streak || 0),
      maxStreak: Number(at.maxStreak || 0),
      totalDays: Number(at.totalDays || 0),
      milestoneAt: String(at.milestoneAt || "")
    },
    advMaxStage: Number(raw.advMaxStage || 0),
    advCleared: raw.advCleared && typeof raw.advCleared === "object" ? raw.advCleared : {},
    activeRealDuel: raw.activeRealDuel && typeof raw.activeRealDuel === "object" ? raw.activeRealDuel : null,
    createdAt: raw.createdAt || Date.now()
  };
}

function hashStr(str) {
  let h1 = 2166136261, h2 = 33554467;
  const s = String(str || "");
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 ^ (c + i), 2654435761);
  }
  return ((h1 >>> 0).toString(36) + (h2 >>> 0).toString(36)).slice(0, 14);
}

function idbOp(mode, fn) {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains(IDB_STORE)) d.createObjectStore(IDB_STORE);
      };
      req.onerror = () => resolve(null);
      req.onsuccess = () => {
        try {
          const tx = req.result.transaction(IDB_STORE, mode);
          const store = tx.objectStore(IDB_STORE);
          const r = fn(store);
          if (r && typeof r === "object" && "onsuccess" in r) {
            r.onsuccess = () => resolve(r.result ?? null);
            r.onerror = () => resolve(null);
          } else {
            tx.oncomplete = () => resolve(true);
            tx.onerror = () => resolve(null);
          }
        } catch (_) { resolve(null); }
      };
    } catch (_) { resolve(null); }
  });
}

async function getOrCreateDeviceId() {
  let lsId = "";
  try { lsId = localStorage.getItem(LS_DEV_KEY) || ""; } catch (_) {}
  const idbId = await idbOp("readonly", (s) => s.get("devId"));
  let devId = lsId || (typeof idbId === "string" ? idbId : "");
  if (!devId) {
    const rnd = (typeof crypto !== "undefined" && crypto.randomUUID)
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 20)
      : (Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 20);
    devId = "d_" + rnd;
  }
  try { localStorage.setItem(LS_DEV_KEY, devId); } catch (_) {}
  await idbOp("readwrite", (s) => s.put(devId, "devId"));
  return devId;
}

async function getLocalAccounts() {
  const merged = new Set();
  try {
    const raw = JSON.parse(localStorage.getItem(LS_ACC_KEY) || "[]");
    if (Array.isArray(raw)) raw.forEach((n) => { if (n) merged.add(String(n)); });
  } catch (_) {}
  const idbArr = await idbOp("readonly", (s) => s.get("accs"));
  if (Array.isArray(idbArr)) idbArr.forEach((n) => { if (n) merged.add(String(n)); });
  return [...merged];
}

async function saveLocalAccounts(list) {
  const clean = [...new Set((list || []).filter(Boolean).map(String))];
  try { localStorage.setItem(LS_ACC_KEY, JSON.stringify(clean)); } catch (_) {}
  await idbOp("readwrite", (s) => s.put(clean, "accs"));
}

function getHardwareFpHash() {
  let gpu = "";
  try {
    const cv = document.createElement("canvas");
    const gl = cv.getContext("webgl") || cv.getContext("experimental-webgl");
    if (gl) {
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "") : "";
    }
  } catch (_) {}
  const sw = Math.min(screen.width || 0, screen.height || 0);
  const sh = Math.max(screen.width || 0, screen.height || 0);
  const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (_) { return ""; } })();
  const raw = [
    sw, sh, Math.round((window.devicePixelRatio || 1) * 10),
    navigator.hardwareConcurrency || 0,
    navigator.maxTouchPoints || 0,
    navigator.language || "",
    tz, gpu
  ].join("|");
  return hashStr(raw);
}

let cachedIpHash = null;
async function getPublicIpHash() {
  if (cachedIpHash !== null) return cachedIpHash;
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 1600);
    const res = await fetch("https://api.ipify.org?format=json", { signal: ctrl.signal });
    clearTimeout(tid);
    if (res.ok) {
      const data = await res.json();
      if (data && data.ip) {
        cachedIpHash = hashStr("ip:" + String(data.ip));
        return cachedIpHash;
      }
    }
  } catch (_) {}
  cachedIpHash = "";
  return "";
}

async function readLimitDoc(docId) {
  try {
    const snap = await getDoc(doc(db, DEVICE_LIMIT_COL, docId));
    if (!snap.exists()) return [];
    const arr = snap.data()?.accounts;
    return Array.isArray(arr) ? arr.filter(Boolean).map(String) : [];
  } catch (_) {
    return [];
  }
}

async function filterAliveAccounts(nickList) {
  const unique = [...new Set((nickList || []).filter(Boolean).map(String))];
  if (!unique.length) return [];
  const checks = await Promise.all(unique.map(async (n) => {
    try {
      const s = await getDoc(doc(db, USER_COLLECTION, n));
      return s.exists() ? n : null;
    } catch (_) {
      return n; // 네트워크 오류 시 보수적으로 유지
    }
  }));
  return checks.filter(Boolean);
}

async function checkAndReserveDeviceSlot(newNick) {
  const devId = await getOrCreateDeviceId();
  const fpHash = getHardwareFpHash();
  const ipHash = await getPublicIpHash();
  const devDocId = `dev_${devId}`;
  const fpDocId = ipHash ? `fp_${ipHash}_${fpHash}` : "";

  const [localAccs, devAccs, fpAccs] = await Promise.all([
    getLocalAccounts(),
    readLimitDoc(devDocId),
    fpDocId ? readLimitDoc(fpDocId) : Promise.resolve([])
  ]);

  const combined = [...new Set([...localAccs, ...devAccs, ...fpAccs])].filter((n) => n !== newNick);
  let activeAccs = combined;
  if (combined.length >= MAX_ACCOUNTS_PER_DEVICE) {
    // 관리자 도구로 삭제된 계정은 자동 제외해 오탐 방지
    activeAccs = await filterAliveAccounts(combined);
    if (activeAccs.length !== combined.length) {
      await saveLocalAccounts(activeAccs);
      setDoc(doc(db, DEVICE_LIMIT_COL, devDocId), { accounts: activeAccs, updatedAt: Date.now() }, { merge: true }).catch(() => {});
      if (fpDocId) setDoc(doc(db, DEVICE_LIMIT_COL, fpDocId), { accounts: activeAccs, updatedAt: Date.now() }, { merge: true }).catch(() => {});
    }
  }

  if (activeAccs.length >= MAX_ACCOUNTS_PER_DEVICE) {
    throw new Error(`한 기기당 최대 ${MAX_ACCOUNTS_PER_DEVICE}개 계정까지만 생성할 수 있습니다.\n기존 계정으로 로그인해 주세요.`);
  }

  const nextAccs = [...new Set([...activeAccs, newNick])];
  return {
    devId,
    commit: async () => {
      await saveLocalAccounts(nextAccs);
      await setDoc(doc(db, DEVICE_LIMIT_COL, devDocId), { accounts: nextAccs, updatedAt: Date.now() }, { merge: true }).catch(() => {});
      if (fpDocId) {
        await setDoc(doc(db, DEVICE_LIMIT_COL, fpDocId), { accounts: nextAccs, updatedAt: Date.now() }, { merge: true }).catch(() => {});
      }
    }
  };
}

export async function loginOrRegister(rawNick, rawPw) {
  const nickname = String(rawNick || "").trim();
  const password = String(rawPw || "").trim();

  if (nickname.length < 2 || nickname.length > 10) {
    throw new Error("닉네임은 2~10자로 입력해 주세요.");
  }
  if (/[.#$\[\]\/]/.test(nickname)) {
    throw new Error("닉네임에 특수문자(. # $ [ ] /)는 쓸 수 없습니다.");
  }
  if (password.length < 4) {
    throw new Error("비밀번호는 4자 이상 입력해 주세요.");
  }

  const ref = doc(db, USER_COLLECTION, nickname);
  const snap = await getDoc(ref);

  if (snap.exists()) {
    const data = snap.data();
    if (String(data.password || "") !== password) {
      throw new Error("이미 있는 닉네임입니다. 비밀번호를 확인해 주세요.");
    }
    return { isNew: false, user: hydrateUser(nickname, data) };
  }

  // 신규 가입 시에만 1기기 최대 5계정 제한 검사
  const slot = await checkAndReserveDeviceSlot(nickname);
  const newUser = hydrateUser(nickname, { password, gold: 100000, createdAt: Date.now() });
  await setDoc(ref, { ...newUser, createdByDev: slot.devId });
  await slot.commit();
  return { isNew: true, user: newUser };
}

export async function saveUserData(user) {
  if (!user || !user.nickname) return;
  const ref = doc(db, USER_COLLECTION, user.nickname);
  const cleanBasket = Array.isArray(user.basket)
    ? user.basket.slice(0, 100).map((f) => ({
        emoji: f.emoji || "🐟",
        name: f.name || "물고기",
        price: Math.round(f.price || 0),
        grade: f.grade || "일반",
        sizeCm: Number(f.sizeCm || 0)
      }))
    : [];

  const at = user.attendance && typeof user.attendance === "object" ? user.attendance : {};
  await setDoc(ref, {
    gold: Math.round(user.gold || 0),
    rodLevel: Math.max(1, user.rodLevel || 1),
    bagCap: Math.max(50, Math.min(100, user.bagCap || 50)),
    swordLevel: user.swordLevel || 0,
    maxSword: user.maxSword || 0,
    sword: user.sword || null,
    avatar: user.avatar || null,
    basket: cleanBasket,
    fishCodex: user.fishCodex || {},
    bigFish: user.bigFish || null,
    swordCodex: user.swordCodex || {},
    battleStats: user.battleStats || { wins: 0, losses: 0, streak: 0, bestStreak: 0, rating: 1000, realWins: 0, realLosses: 0 },
    aiDaily: user.aiDaily || { date: "", count: 0 },
    attendance: {
      lastDate: String(at.lastDate || ""),
      streak: Number(at.streak || 0),
      maxStreak: Number(at.maxStreak || 0),
      totalDays: Number(at.totalDays || 0),
      milestoneAt: String(at.milestoneAt || "")
    },
    advMaxStage: Number(user.advMaxStage || 0),
    advCleared: user.advCleared || {},
    activeRealDuel: user.activeRealDuel || null,
    updatedAt: Date.now()
  }, { merge: true });
}
