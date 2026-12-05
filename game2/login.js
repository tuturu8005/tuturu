// 나중에 Firebase 설정값을 여기에 넣을 예정입니다.
// import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
// import { getDatabase, ref, set, get } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";
/*
const firebaseConfig = {
  apiKey: "게임2용_API_KEY",
  authDomain: "게임2용_AUTH_DOMAIN",
  databaseURL: "게임2용_DB_URL",
  projectId: "게임2용_PROJECT_ID",
};
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
*/

const nicknameInput = document.getElementById('nickname');
const passwordInput = document.getElementById('password');
const btnLogin = document.getElementById('btn-login');
const errorMsg = document.getElementById('error-msg');
const loginContainer = document.getElementById('login-container');
const gameContainer = document.getElementById('game-container');

btnLogin.addEventListener('click', () => {
  const nickname = nicknameInput.value.trim();
  const password = passwordInput.value.trim();

  // 1. 유효성 검사 (닉네임 2자 이상, 비밀번호 4자 이상)
  if (nickname.length < 2) {
    errorMsg.textContent = '닉네임은 최소 2글자 이상이어야 합니다.';
    return;
  }
  if (password.length < 4) {
    errorMsg.textContent = '비밀번호는 최소 4글자 이상이어야 합니다.';
    return;
  }

  // 에러 메시지 초기화
  errorMsg.textContent = '';
  
  // 임시: 검증 통과 시 로그인 컨테이너를 숨기고 게임 화면을 띄움
  // (추후 여기에 Firebase DB에 유저가 있는지 조회하고, 없으면 새로 저장하는 로직이 들어갑니다.)
  enterGame(nickname);
});

function enterGame(nickname) {
  loginContainer.style.display = 'none';
  gameContainer.style.display = 'block';
  
  // 임시 게임 화면 구성 (추후 삭제 및 교체)
  gameContainer.innerHTML = `
    <h2 style="color: #ef4444; font-style: italic;">환영합니다, ${nickname} 레이서!</h2>
    <p style="margin-top: 10px;">데이터베이스 연동 후 트랙이 열립니다.</p>
  `;
}
