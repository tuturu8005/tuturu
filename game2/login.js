// Firebase SDK 로드 (Realtime Database 포함)
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getDatabase, ref, set, get, child } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

// 사장님의 게임 2 전용 Firebase Config
const firebaseConfig = {
  apiKey: "AIzaSyBuaJPiHSgszDEOruRYy_dna3HKDcr6maw",
  authDomain: "quizrace-8005.firebaseapp.com",
  projectId: "quizrace-8005",
  storageBucket: "quizrace-8005.firebasestorage.app",
  messagingSenderId: "1080529315267",
  appId: "1:1080529315267:web:7d661cf48a21d11861c976",
  measurementId: "G-7YFXRWZ8Z7" // (애널리틱스용, DB엔 영향 없음)
};

// Firebase 초기화
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// UI 요소 가져오기
const nicknameInput = document.getElementById('nickname');
const passwordInput = document.getElementById('password');
const btnLogin = document.getElementById('btn-login');
const errorMsg = document.getElementById('error-msg');
const loginContainer = document.getElementById('login-container');
const gameContainer = document.getElementById('game-container');

btnLogin.addEventListener('click', async () => {
  const nickname = nicknameInput.value.trim();
  const password = passwordInput.value.trim();

  // 1. 유효성 검사
  if (nickname.length < 2) {
    errorMsg.textContent = '닉네임은 최소 2글자 이상이어야 합니다.';
    return;
  }
  if (password.length < 4) {
    errorMsg.textContent = '비밀번호는 최소 4글자 이상이어야 합니다.';
    return;
  }
  
  errorMsg.textContent = '접속 중...';
  btnLogin.disabled = true;

  try {
    const dbRef = ref(db);
    // 2. 닉네임 중복 및 비밀번호 확인
    const snapshot = await get(child(dbRef, `users/${nickname}`));
    
    if (snapshot.exists()) {
      // 기존 유저인 경우 비밀번호 확인
      const userData = snapshot.val();
      if (userData.password === password) {
        enterGame(nickname, userData);
      } else {
        errorMsg.textContent = '비밀번호가 틀렸습니다.';
        btnLogin.disabled = false;
      }
    } else {
      // 3. 신규 유저인 경우 DB에 저장 (초기 자본금 0원 세팅)
      const newUser = {
        password: password,
        money: 0,
        winCount: 0
      };
      await set(ref(db, `users/${nickname}`), newUser);
      enterGame(nickname, newUser);
    }
  } catch (error) {
    console.error("DB 에러:", error);
    errorMsg.textContent = '서버 접속에 실패했습니다.';
    btnLogin.disabled = false;
  }
});

function enterGame(nickname, data) {
  // 로그인 성공 시 화면 전환
  loginContainer.style.display = 'none';
  gameContainer.style.display = 'block';
  
  // 성공 메시지 및 자본금 표시
  gameContainer.innerHTML = `
    <h2 style="color: #ef4444; font-style: italic;">환영합니다, ${nickname} 레이서!</h2>
    <p style="margin-top: 10px;">현재 보유 자금: ${data.money}원</p>
    <p style="color: #9ca3af; font-size: 14px; margin-top: 20px;">이제 레이싱 트랙과 퀴즈 시스템을 만들 차례입니다.</p>
  `;
}
