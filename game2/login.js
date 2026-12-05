// Firebase SDK 로드 (Realtime Database 포함)
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getDatabase, ref, set, get, child } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

// 사장님의 게임 2 전용 Firebase Config (DB 주소 완벽 추가됨)
const firebaseConfig = {
  apiKey: "AIzaSyBuaJPiHSgszDEOruRYy_dna3HKDcr6maw",
  authDomain: "quizrace-8005.firebaseapp.com",
  databaseURL: "https://quizrace-8005-default-rtdb.asia-southeast1.firebasedatabase.app", 
  projectId: "quizrace-8005",
  storageBucket: "quizrace-8005.firebasestorage.app",
  messagingSenderId: "1080529315267",
  appId: "1:1080529315267:web:7d661cf48a21d11861c976",
  measurementId: "G-7YFXRWZ8Z7"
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

// 테스트 브금 객체 생성 (전역)
const testBgm = new Audio('test_bgm.mp3');
testBgm.loop = true;

// 로그인/회원가입 버튼 클릭 이벤트
btnLogin.addEventListener('click', async () => {
  const nickname = nicknameInput.value.trim();
  const password = passwordInput.value.trim();

  // 1. 유효성 검사 (닉네임 2자 이상, 비번 4자 이상)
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
    // 2. 닉네임 중복 및 비밀번호 확인 (DB 조회)
    const snapshot = await get(child(dbRef, `users/${nickname}`));
    
    if (snapshot.exists()) {
      // 기존 유저인 경우 비밀번호 일치 여부 확인
      const userData = snapshot.val();
      if (userData.password === password) {
        enterGame(nickname, userData);
      } else {
        errorMsg.textContent = '비밀번호가 틀렸습니다.';
        btnLogin.disabled = false;
      }
    } else {
      // 3. 신규 유저인 경우 DB에 새로 가입 처리 (초기 자본금 0원)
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

// 로그인 성공 시 실행되는 함수
function enterGame(nickname, data) {
  // 로그인 화면 숨기고 게임 컨테이너 띄우기
  loginContainer.style.display = 'none';
  gameContainer.style.display = 'block';
  
  // 성공 메시지 및 자본금 표시 (임시)
  gameContainer.innerHTML = `
    <h2 style="color: #ef4444; font-style: italic;">환영합니다, ${nickname} 레이서!</h2>
    <p style="margin-top: 10px;">현재 보유 자금: <span style="font-weight: bold; color: #fbbf24;">${data.money}원</span></p>
    <p style="color: #9ca3af; font-size: 14px; margin-top: 20px;">서버 접속 완료! 이제 본격적으로 레이싱 트랙을 구축할 차례입니다.</p>
  `;

  // 🎵 로그인 성공 화면 진입 즉시 테스트 브금 재생
  testBgm.volume = 0.5; // 볼륨 50%
  testBgm.play().catch(e => console.log("BGM 재생 에러:", e));
}
