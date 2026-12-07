import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getDatabase, ref, set, get, onValue, update, child } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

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

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

const loginContainer = document.getElementById('login-container');
const loadingScreen = document.getElementById('loading-screen');
const gameContainer = document.getElementById('game-container');
const btnLogin = document.getElementById('btn-login');
const errorMsg = document.getElementById('error-msg');
const bgm = document.getElementById('plaza-bgm');
const exitPopup = document.getElementById('exit-popup');

let myNickname = "";
let isPlaying = false;
let myState = { x: window.innerWidth / 2 - 100, y: window.innerHeight / 2, angle: 0, mode: 'avatar', speed: 0 };

const kartSpawnX = window.innerWidth / 2;
const kartSpawnY = window.innerHeight / 2;
document.getElementById('public-kart').style.left = kartSpawnX + 'px';
document.getElementById('public-kart').style.top = kartSpawnY + 'px';

// 강제 전체화면 및 가로모드 함수
function forceFullscreen() {
  try {
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(e => console.log(e));
    }
    if (screen.orientation && screen.orientation.lock) {
      screen.orientation.lock('landscape').catch(e => console.log(e));
    }
  } catch(e) {}
}

// 1. 로그인 이벤트
btnLogin.addEventListener('click', async () => {
  const nickname = document.getElementById('nickname').value.trim();
  const password = document.getElementById('password').value.trim();

  if (nickname.length < 2 || password.length < 4) {
    errorMsg.textContent = '닉네임 2자, 비밀번호 4자 이상 입력해주세요.';
    return;
  }
  
  errorMsg.textContent = '접속 중...';
  btnLogin.disabled = true;

  forceFullscreen();

  try {
    const dbRef = ref(db);
    const snapshot = await get(child(dbRef, `users/${nickname}`));
    if (snapshot.exists() && snapshot.val().password !== password) {
      errorMsg.textContent = '비밀번호가 틀렸습니다.';
      btnLogin.disabled = false;
      return;
    }
    if (!snapshot.exists()) {
      await set(ref(db, `users/${nickname}`), { password, money: 0, winCount: 0 });
    }
    startLoading(nickname);
  } catch (error) {
    errorMsg.textContent = '서버 접속 실패';
    btnLogin.disabled = false;
  }
});

// 2. 뒤로가기 및 전체화면 해제 감지 로직 (핵심 수정 부분)

// 브라우저가 전체화면 상태를 바꿀 때마다 실행됨 (뒤로가기를 눌러서 강제로 꺼졌을 때 감지)
document.addEventListener("fullscreenchange", () => {
  // 전체화면이 해제된 상태(null)이고, 게임 화면에 진입한 상태라면 팝업 띄움
  if (!document.fullscreenElement && gameContainer.style.display === 'block') {
    exitPopup.style.display = 'flex';
  }
});

// 일반적인 상태(전체화면이 아닐 때)에서 뒤로가기 누름 방지
history.pushState(null, null, location.href);
window.addEventListener('popstate', () => {
  history.pushState(null, null, location.href); // 뒤로 못가게 다시 히스토리 채움
  if (gameContainer.style.display === 'block') {
    exitPopup.style.display = 'flex'; // 팝업 띄움
  }
});

// 팝업 버튼 제어
document.getElementById('btn-exit-yes').addEventListener('click', () => {
  window.location.href = '../index.html'; // 오락실 로비로 탈출
});

document.getElementById('btn-exit-no').addEventListener('click', () => {
  exitPopup.style.display = 'none'; // 팝업 닫기
  forceFullscreen(); // 전체화면 다시 복구!
});

// 3. 로딩 및 광장 진입
function startLoading(nickname) {
  myNickname = nickname;
  loginContainer.style.display = 'none';
  loadingScreen.style.display = 'flex';
  
  setTimeout(() => {
    loadingScreen.style.display = 'none';
    gameContainer.style.display = 'block';
    bgm.volume = 0.5;
    bgm.play().catch(e=>console.log("BGM 대기"));
    initGame();
  }, 2000);
}

// 4. 조이스틱 및 카트 버튼
let joyActive = false, joyX = 0, joyY = 0;
const joyZone = document.getElementById('joystick-zone');
const joyKnob = document.getElementById('joystick-knob');

joyZone.addEventListener('pointerdown', (e) => { joyActive = true; updateJoy(e); });
window.addEventListener('pointermove', (e) => { if(joyActive) updateJoy(e); });
window.addEventListener('pointerup', () => { joyActive = false; joyX = 0; joyY = 0; joyKnob.style.transform = `translate(-50%, -50%)`; });

function updateJoy(e) {
  const rect = joyZone.getBoundingClientRect();
  let dx = e.clientX - rect.left - rect.width/2;
  let dy = e.clientY - rect.top - rect.height/2;
  const dist = Math.sqrt(dx*dx + dy*dy);
  const maxDist = rect.width/2;
  if (dist > maxDist) { dx = (dx/dist)*maxDist; dy = (dy/dist)*maxDist; }
  joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  joyX = dx / maxDist; joyY = dy / maxDist;
}

const keys = { left: false, right: false, accel: false, brake: false };
const addBtnEvent = (id, key) => {
  const btn = document.getElementById(id);
  btn.addEventListener('pointerdown', (e)=>{ e.preventDefault(); keys[key]=true; });
  btn.addEventListener('pointerup', (e)=>{ e.preventDefault(); keys[key]=false; });
  btn.addEventListener('pointerleave', (e)=>{ keys[key]=false; });
};
addBtnEvent('btn-left', 'left'); addBtnEvent('btn-right', 'right');
addBtnEvent('btn-accel', 'accel'); addBtnEvent('btn-brake', 'brake');

const btnAction = document.getElementById('btn-action');
btnAction.addEventListener('pointerdown', () => {
  if (myState.mode === 'avatar') {
    myState.mode = 'kart'; myState.speed = 0;
    document.getElementById('joystick-zone').style.display = 'none';
    document.getElementById('kart-controls-left').style.display = 'flex';
    document.getElementById('kart-controls-right').style.display = 'flex';
    btnAction.textContent = '내리기';
  } else {
    myState.mode = 'avatar';
    document.getElementById('joystick-zone').style.display = 'block';
    document.getElementById('kart-controls-left').style.display = 'none';
    document.getElementById('kart-controls-right').style.display = 'none';
    btnAction.textContent = '타기';
    btnAction.style.display = 'none';
  }
});

// 5. 게임 루프 & 멀티플레이
function initGame() {
  isPlaying = true;
  onValue(ref(db, 'game2/players'), (snapshot) => { renderPlayers(snapshot.val()); });
  setInterval(() => { update(ref(db, `game2/players/${myNickname}`), myState); }, 100);
  gameLoop();
}

function gameLoop() {
  if (!isPlaying) return;
  requestAnimationFrame(gameLoop);

  if (myState.mode === 'avatar') {
    if (joyActive) { myState.x += joyX * 4; myState.y += joyY * 4; }
    const dist = Math.sqrt(Math.pow(myState.x - kartSpawnX, 2) + Math.pow(myState.y - kartSpawnY, 2));
    btnAction.style.display = (dist < 80) ? 'block' : 'none';
  } else if (myState.mode === 'kart') {
    if (keys.left) myState.angle -= 0.05;
    if (keys.right) myState.angle += 0.05;
    if (keys.accel) myState.speed += 0.2;
    else if (keys.brake) myState.speed -= 0.3;
    
    myState.speed *= 0.95; 
    if (myState.speed > 10) myState.speed = 10;
    if (myState.speed < -5) myState.speed = -5;
    myState.x += Math.cos(myState.angle) * myState.speed;
    myState.y += Math.sin(myState.angle) * myState.speed;
  }

  if(myState.x < 30) myState.x = 30; if(myState.x > window.innerWidth-30) myState.x = window.innerWidth-30;
  if(myState.y < 30) myState.y = 30; if(myState.y > window.innerHeight-30) myState.y = window.innerHeight-30;
}

function renderPlayers(players) {
  const layer = document.getElementById('players-layer');
  layer.innerHTML = '';
  if (!players) return;

  Object.keys(players).forEach(nick => {
    const p = players[nick];
    const div = document.createElement('div');
    div.className = 'player-entity';
    div.style.left = p.x + 'px';
    div.style.top = p.y + 'px';
    
    const nameTag = document.createElement('div');
    nameTag.className = 'nickname-tag';
    nameTag.innerText = nick;
    div.appendChild(nameTag);

    if (p.mode === 'avatar') {
      const body = document.createElement('div');
      body.className = 'avatar-body';
      div.appendChild(body);
    } else {
      const body = document.createElement('div');
      body.className = 'kart-body';
      body.style.transform = `rotate(${p.angle}rad)`;
      div.appendChild(body);
    }
    layer.appendChild(div);
  });
}
