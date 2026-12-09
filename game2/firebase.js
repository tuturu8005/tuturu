import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getDatabase, ref, set, get, update, child, remove, onValue
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";
import { DEFAULT_KART_ID } from './kartData.js';

const firebaseConfig = {
  apiKey: "AIzaSyBuaJPiHSgszDEOruRYy_dna3HKDcr6maw",
  authDomain: "quizrace-8005.firebaseapp.com",
  databaseURL: "https://quizrace-8005-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "quizrace-8005",
  storageBucket: "quizrace-8005.firebasestorage.app"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);

// 서버 시간 오프셋 동기화 (멀티플레이 타이머 오차 방지)
let serverTimeOffset = 0;
onValue(ref(db, '.info/serverTimeOffset'), snap => {
  serverTimeOffset = snap.val() || 0;
});
export function getServerNow() {
  return Date.now() + serverTimeOffset;
}

const INVALID_KEY_RE = /[.#$\[\]\/]/;

function normalizeUserData(raw) {
  const owned = Array.isArray(raw.ownedKarts) && raw.ownedKarts.length > 0
    ? [...new Set([DEFAULT_KART_ID, ...raw.ownedKarts])]
    : [DEFAULT_KART_ID];
  const equipped = owned.includes(raw.equippedKart) ? raw.equippedKart : DEFAULT_KART_ID;

  return {
    password: raw.password,
    money: typeof raw.money === 'number' ? raw.money : 0,
    winCount: typeof raw.winCount === 'number' ? raw.winCount : 0,
    quizSolved: typeof raw.quizSolved === 'number' ? raw.quizSolved : 0,
    quizCorrect: typeof raw.quizCorrect === 'number' ? raw.quizCorrect : 0,
    ownedKarts: owned,
    equippedKart: equipped,
    avatar: (raw.avatar && raw.avatar.species) ? raw.avatar : null
  };
}

export async function loginUser(nickname, password) {
  if (INVALID_KEY_RE.test(nickname)) {
    throw new Error('닉네임에 . # $ [ ] / 기호는 사용할 수 없습니다.');
  }
  const snap = await get(child(ref(db), `users/${nickname}`));

  if (snap.exists()) {
    const raw = snap.val();
    if (raw.password !== password) throw new Error('비밀번호가 틀렸습니다.');
    const normalized = normalizeUserData(raw);
    await update(ref(db, `users/${nickname}`), {
      ownedKarts: normalized.ownedKarts,
      equippedKart: normalized.equippedKart
    });
    return normalized;
  }

  const newUser = {
    password,
    money: 0,
    winCount: 0,
    quizSolved: 0,
    quizCorrect: 0,
    ownedKarts: [DEFAULT_KART_ID],
    equippedKart: DEFAULT_KART_ID
  };
  await set(ref(db, `users/${nickname}`), newUser);
  return { ...newUser, avatar: null };
}

export async function saveUserAvatar(nickname, avatarConfig) {
  await update(ref(db, `users/${nickname}`), { avatar: avatarConfig });
}

export async function updateUserProfile(nickname, patch) {
  await update(ref(db, `users/${nickname}`), patch);
}

export async function saveQuizResult(nickname, profile, { coins, solved, correct, isWin }) {
  const next = {
    money: (profile.money || 0) + coins,
    quizSolved: (profile.quizSolved || 0) + solved,
    quizCorrect: (profile.quizCorrect || 0) + correct,
    winCount: (profile.winCount || 0) + (isWin ? 1 : 0)
  };
  await update(ref(db, `users/${nickname}`), next);
  return { ...profile, ...next };
}

export async function adminDeleteData(pw, target) {
  if (pw !== 'tuturu') throw new Error('관리자 코드가 일치하지 않습니다.');
  if (!target) throw new Error('삭제할 닉네임 또는 ALL을 입력해주세요.');

  if (target === 'ALL') {
    await remove(ref(db, 'users'));
    await remove(ref(db, 'game2'));
    return '전체 DB 초기화 완료!';
  }
  await remove(ref(db, `users/${target}`));
  await remove(ref(db, `game2/players/${target}`));
  return `[${target}] 유저 데이터 삭제 완료!`;
}

export async function adminGrantCoins(pw, target, amount = 5000) {
  if (pw !== 'tuturu') throw new Error('관리자 코드가 일치하지 않습니다.');
  if (!target || target === 'ALL') throw new Error('지급할 특정 유저 닉네임을 입력해주세요.');

  const snap = await get(child(ref(db), `users/${target}`));
  if (!snap.exists()) throw new Error(`[${target}] 유저가 존재하지 않습니다.`);

  const curMoney = typeof snap.val().money === 'number' ? snap.val().money : 0;
  const nextMoney = curMoney + amount;
  await update(ref(db, `users/${target}`), { money: nextMoney });
  return `[${target}] +${amount.toLocaleString()} 코인 지급 (현재 ${nextMoney.toLocaleString()})`;
}
