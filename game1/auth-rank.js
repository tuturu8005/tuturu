// 계정 로그인/자동가입 & 안전 저장 (game1_users_v4 · 초기자본 100,000G · 기본 어망 50칸)
import { db } from "./firebase-config.js";
import { doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export const USER_COLLECTION = "game1_users_v4";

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
    return { isNew: false, user: { nickname, ...data, bagCap: Math.max(50, data.bagCap || 50) } };
  }

  const newUser = {
    nickname,
    password,
    gold: 100000,
    rodLevel: 1,
    bagCap: 50,
    swordLevel: 0,
    maxSword: 0,
    sword: null,
    avatar: null,
    createdAt: Date.now()
  };
  await setDoc(ref, newUser);
  return { isNew: true, user: newUser };
}

export async function saveUserData(user) {
  if (!user || !user.nickname) return;
  const ref = doc(db, USER_COLLECTION, user.nickname);
  await setDoc(ref, {
    gold: user.gold,
    rodLevel: user.rodLevel || 1,
    bagCap: Math.max(50, Math.min(100, user.bagCap || 50)),
    swordLevel: user.swordLevel || 0,
    maxSword: user.maxSword || 0,
    sword: user.sword || null,
    avatar: user.avatar || null,
    updatedAt: Date.now()
  }, { merge: true });
}
