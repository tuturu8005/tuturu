import { db } from "./firebase-config.js";
import {
  doc, getDoc, setDoc, collection, query, orderBy, limit, getDocs
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// 현재 로그인한 유저 데이터 전역 보관
export let currentUser = null;

// 닉네임 + 비밀번호 로그인 (없으면 자동 신규 가입)
export async function loginOrRegister(nickname, password) {
  const cleanName = nickname.trim();
  const cleanPw = password.trim();

  if (cleanName.length < 2 || cleanName.length > 10) {
    throw new Error("닉네임은 2~10글자로 입력하세요.");
  }
  if (cleanPw.length < 4) {
    throw new Error("비밀번호는 4자리 이상 입력하세요.");
  }

  const userRef = doc(db, "game1_users", cleanName);
  const snap = await getDoc(userRef);

  if (snap.exists()) {
    const data = snap.data();
    if (data.password !== cleanPw) {
      throw new Error("이미 존재하는 닉네임입니다. 비밀번호가 틀렸습니다.");
    }
    currentUser = data;
    return { isNew: false, user: currentUser };
  } else {
    // 신규 용사 초기 데이터 생성
    const newUser = {
      nickname: cleanName,
      password: cleanPw,
      gold: 1000,
      swordLevel: 0,
      maxSwordLevel: 0,
      rodLevel: 1,
      updatedAt: Date.now()
    };
    await setDoc(userRef, newUser);
    currentUser = newUser;
    return { isNew: true, user: currentUser };
  }
}

// 실시간 랭킹 TOP 20 조회 (최고 검 강화 단계 -> 보유 골드 순)
export async function fetchTopRankings() {
  const q = query(
    collection(db, "game1_users"),
    orderBy("maxSwordLevel", "desc"),
    limit(20)
  );
  const snapshot = await getDocs(q);
  const list = [];
  snapshot.forEach((docSnap) => {
    const d = docSnap.data();
    list.push({
      nickname: d.nickname,
      maxSwordLevel: d.maxSwordLevel || 0,
      gold: d.gold || 0
    });
  });
  return list;
}
