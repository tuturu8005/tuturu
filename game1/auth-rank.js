// 계정 로그인/자동가입 & 안전 저장 (game1_users_v4 · v1.2.4 출석·연속기록 영구 저장 확장)
import { db } from "./firebase-config.js";
import { doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export const USER_COLLECTION = "game1_users_v4";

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

  const newUser = hydrateUser(nickname, { password, gold: 100000, createdAt: Date.now() });
  await setDoc(ref, newUser);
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
