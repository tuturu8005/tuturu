import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getDatabase, ref, set, get, onValue, update, child } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

// 사장님 Firebase 설정 (기존과 동일)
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

// DOM 요소들
const loginContainer = document.getElementById('login-container');
const loadingScreen = document.getElementById('loading-screen');
const gameContainer = document.getElementById('game-container');
const btnLogin = document.getElementById('btn-login');
const errorMsg = document.getElementById('error-msg');
const bgm = document.getElementById('plaza-bgm');

// 내 캐릭터 상태
let myNickname = "";
let isPlaying = false;
let myState = {
  x: window.innerWidth / 2 - 100, // 스폰 위치
  y: window.innerHeight / 2,
  angle: 0,
  mode: 'avatar', // 'avatar' (걷기) 또는 'kart' (탑승)
  speed: 0
};

// 광장 카트 고정 위치
const kartSpawnX = window.innerWidth / 2;
const kartSpawnY = window.innerHeight / 2;
document.getElementById('public-kart').style.left = kartSpawnX + 'px';
document.getElementById('public-kart').style.top = kartSpawnY + 'px';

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

  // 전체화면 및 가로모드 강제 적용 (클릭 이벤트 안에서 실행해야 브라우저가 허용함)
  try {
    if (document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    }
    if (screen.orientation && screen.orientation.lock) {
      await screen.orientation.lock('landscape');
    }
  } catch(e) { console.log("전체화면 지원 안 됨:", e); }

  // DB 확인 및 접속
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
    errorMsg.textContent = '서버 에러가 발생했습니다.';
    btnLogin.disabled = false;
  }
});

// 2. 로딩 및 광장 진입
function startLoading(nickname) {
  myNickname = nickname;
  loginContainer.style.display = 'none';
  loadingScreen.style.display = 'flex';
  
  setTimeout(() => {
    loadingScreen.style.display = 'none';
    gameContainer.style.display = 'block';
    bgm.volume = 0.5;
    bgm.play().catch(e=>console.log("BGM 재생 대기"));
    initGame();
  }, 2000); // 2초 로딩 연출
}

// 3. 게임 조작 로직 (조이스틱 & 카트 버튼)
let joyActive = false, joyX = 0, joyY = 0;
const joyZone = document.getElementById('joystick-zone');
const joyKnob = document.getElementById('joystick-knob');

joyZone.addEventListener('pointerdown', (e) => { joyActive = true; updateJoy(e); });
window.addEventListener('pointermove', (e) => { if(joyActive) updateJoy(e); });
window.addEventListener('pointerup', () => { 
  joyActive = false; joyX = 0; joyY = 0; 
  joyKnob.style.transform = `translate(-50%, -50%)`; 
});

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

// 상호작용 (타기/내리기)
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

// 4. 게임 메인 루프 & 멀티플레이 동기화
function initGame() {
  isPlaying = true;
  
  // 다른 유저 데이터 수신
  onValue(ref(db, 'game2/players'), (snapshot) => {
    renderPlayers(snapshot.val());
  });

  // 내 데이터 송신 (1초에 10번)
  setInterval(() => {
    update(ref(db, `game2/players/${myNickname}`), myState);
  }, 100);

  gameLoop();
}

function gameLoop() {
  if (!isPlaying) return;
  requestAnimationFrame(gameLoop);

  if (myState.mode === 'avatar') {
    // 조이스틱 걷기
    if (joyActive) {
      myState.x += joyX * 4;
      myState.y += joyY * 4;
    }
    // 카트 근처 판정
    const dist = Math.sqrt(Math.pow(myState.x - kartSpawnX, 2) + Math.pow(myState.y - kartSpawnY, 2));
    btnAction.style.display = (dist < 80) ? 'block' : 'none';

  } else if (myState.mode === 'kart') {
    // 카트 운전 (마찰력 및 가속)
    if (keys.left) myState.angle -= 0.05;
    if (keys.right) myState.angle += 0.05;
    if (keys.accel) myState.speed += 0.2;
    else if (keys.brake) myState.speed -= 0.3;
    
    myState.speed *= 0.95; // 마찰력
    if (myState.speed > 10) myState.speed = 10;
    if (myState.speed < -5) myState.speed = -5;

    myState.x += Math.cos(myState.angle) * myState.speed;
    myState.y += Math.sin(myState.angle) * myState.speed;
  }

  // 화면 이탈 방지
  if(myState.x < 30) myState.x = 30; if(myState.x > window.innerWidth-30) myState.x = window.innerWidth-30;
  if(myState.y < 30) myState.y = 30; if(myState.y > window.innerHeight-30) myState.y = window.innerHeight-30;
}

// 화면에 모든 유저 그리기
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
      // 카트는 바라보는 각도로 회전
      body.style.transform = `rotate(${p.angle}rad)`;
      div.appendChild(body);
    }
    layer.appendChild(div);
  });
}
