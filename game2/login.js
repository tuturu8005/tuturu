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

// DOM Elements
const loginContainer = document.getElementById('login-container');
const avatarContainer = document.getElementById('avatar-container');
const introScreen = document.getElementById('intro-screen');
const pubLogo = document.getElementById('intro-publisher');
const gameLogo = document.getElementById('intro-game');
const loadingIndicator = document.getElementById('loading-indicator');
const touchToStart = document.getElementById('touch-to-start');
const gameContainer = document.getElementById('game-container');
const btnLogin = document.getElementById('btn-login');
const errorMsg = document.getElementById('error-msg');
const bgm = document.getElementById('plaza-bgm');
const exitPopup = document.getElementById('exit-popup');

let myNickname = "";
let myAvatarColor = "#3b82f6"; // 기본색
let isPlaying = false;
let canStartGame = false;
let myState = { x: window.innerWidth / 2 - 100, y: window.innerHeight / 2, angle: 0, mode: 'avatar', speed: 0, color: myAvatarColor };

const kartSpawnX = window.innerWidth / 2;
const kartSpawnY = window.innerHeight / 2;
document.getElementById('public-kart').style.left = kartSpawnX + 'px';
document.getElementById('public-kart').style.top = kartSpawnY + 'px';

function forceFullscreen() {
  try {
    if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(e => {});
    if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(e => {});
  } catch(e) {}
}

// 1. 로그인 로직 (아바타 유무 체크)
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
    const userData = snapshot.val();

    // 1) 패스워드 검증
    if (snapshot.exists() && userData.password !== password) {
      errorMsg.textContent = '비밀번호가 틀렸습니다.';
      btnLogin.disabled = false;
      return;
    }

    // 2) 신규 유저 데이터 생성
    if (!snapshot.exists()) {
      await set(ref(db, `users/${nickname}`), { password, money: 0, winCount: 0 });
    }

    // 3) 아바타 보유 여부 확인하여 분기 처리
    myNickname = nickname;
    if (!snapshot.exists() || !userData || !userData.avatar) {
      // 아바타 생성 화면으로 이동
      loginContainer.style.display = 'none';
      avatarContainer.style.display = 'flex';
    } else {
      // 이미 아바타가 있는 기존 유저 -> 바로 인트로 진입
      myAvatarColor = userData.avatar.color;
      myState.color = myAvatarColor;
      startLoading();
    }
  } catch (error) {
    errorMsg.textContent = '서버 접속 실패';
    btnLogin.disabled = false;
  }
});

// 1.5 아바타 커스터마이징 로직
let selectedColor = '#3b82f6';
document.querySelectorAll('.color-btn').forEach(btn => {
  btn.addEventListener('pointerdown', (e) => {
    // 활성화 효과 변경
    document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');
    
    // 프리뷰 색상 변경
    selectedColor = e.target.getAttribute('data-color');
    document.getElementById('avatar-preview').style.backgroundColor = selectedColor;
  });
});

document.getElementById('btn-create-avatar').addEventListener('pointerdown', async () => {
  document.getElementById('btn-create-avatar').innerText = "저장 중...";
  myAvatarColor = selectedColor;
  myState.color = myAvatarColor;

  // DB에 아바타 데이터 업데이트
  await update(ref(db, `users/${myNickname}`), { 
    avatar: { color: selectedColor, type: '3d-lowpoly' } 
  });

  avatarContainer.style.display = 'none';
  startLoading();
});

// 뒤로가기 가로채기
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && gameContainer.style.display === 'block') exitPopup.style.display = 'flex';
});
history.pushState(null, null, location.href);
window.addEventListener('popstate', () => {
  history.pushState(null, null, location.href);
  if (gameContainer.style.display === 'block') exitPopup.style.display = 'flex';
});
document.getElementById('btn-exit-yes').addEventListener('click', () => { window.location.href = '../index.html'; });
document.getElementById('btn-exit-no').addEventListener('click', () => { exitPopup.style.display = 'none'; forceFullscreen(); });

// 2. 인트로 연출
function startLoading() {
  loginContainer.style.display = 'none';
  introScreen.style.display = 'flex';
  canStartGame = false;
  loadingIndicator.style.display = 'flex';
  touchToStart.style.display = 'none';
  
  setTimeout(() => { pubLogo.classList.add('fade-in'); }, 100);
  
  setTimeout(() => {
    pubLogo.classList.remove('fade-in');
    setTimeout(() => {
      pubLogo.style.display = 'none';
      gameLogo.style.display = 'flex';
      setTimeout(() => { gameLogo.classList.add('fade-in'); }, 50);
    }, 800);
  }, 2000);

  setTimeout(() => {
    loadingIndicator.style.display = 'none';
    touchToStart.style.display = 'block';
    canStartGame = true;
  }, 5000);
}

// 터치 / PC 키보드로 메인 진입
introScreen.addEventListener('pointerdown', () => enterPlaza());
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (canStartGame && (k === ' ' || k === 'enter')) {
    e.preventDefault();
    enterPlaza();
  }
});

function enterPlaza() {
  if (!canStartGame) return;
  canStartGame = false;
  introScreen.style.display = 'none';
  gameContainer.style.display = 'block';
  bgm.volume = 0.5;
  bgm.play().catch(e=>console.log("BGM 대기"));
  initGame();
}

// 3. 조작계
const keys = { up: false, down: false, left: false, right: false, accel: false, brake: false };
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if(k==='w' || k==='arrowup') keys.up = true;
  if(k==='s' || k==='arrowdown') keys.down = true;
  if(k==='a' || k==='arrowleft') keys.left = true;
  if(k==='d' || k==='arrowright') keys.right = true;
  if(myState.mode === 'kart') {
    if(k==='arrowleft') keys.left = true;
    if(k==='arrowright') keys.right = true;
    if(k==='arrowup') keys.accel = true;
    if(k==='arrowdown') keys.brake = true;
  }
  if(k===' ' && btnAction.style.display !== 'none' && gameContainer.style.display === 'block') {
    e.preventDefault(); toggleKart();
  }
});
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if(k==='w' || k==='arrowup') keys.up = false;
  if(k==='s' || k==='arrowdown') keys.down = false;
  if(k==='a' || k==='arrowleft') keys.left = false;
  if(k==='d' || k==='arrowright') keys.right = false;
  if(myState.mode === 'kart') {
    if(k==='arrowleft') keys.left = false;
    if(k==='arrowright') keys.right = false;
    if(k==='arrowup') keys.accel = false;
    if(k==='arrowdown') keys.brake = false;
  }
});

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

const addBtnEvent = (id, key) => {
  const btn = document.getElementById(id);
  btn.addEventListener('pointerdown', (e)=>{ e.preventDefault(); keys[key]=true; });
  btn.addEventListener('pointerup', (e)=>{ e.preventDefault(); keys[key]=false; });
  btn.addEventListener('pointerleave', (e)=>{ keys[key]=false; });
};
addBtnEvent('btn-left', 'left'); addBtnEvent('btn-right', 'right');
addBtnEvent('btn-accel', 'accel'); addBtnEvent('btn-brake', 'brake');

const btnAction = document.getElementById('btn-action');
btnAction.addEventListener('pointerdown', () => toggleKart());

function toggleKart() {
  if (myState.mode === 'avatar') {
    myState.mode = 'kart'; myState.speed = 0; myState.angle = 0;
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
}

// 4. 게임 루프 & 렌더링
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
    let moveX = 0, moveY = 0;
    if (keys.left) moveX -= 1; if (keys.right) moveX += 1;
    if (keys.up) moveY -= 1; if (keys.down) moveY += 1;
    if (moveX !== 0 && moveY !== 0) { const len = Math.sqrt(moveX*moveX + moveY*moveY); moveX /= len; moveY /= len; }

    if (moveX !== 0 || moveY !== 0) { myState.x += moveX * 4; myState.y += moveY * 4; } 
    else if (joyActive) { myState.x += joyX * 4; myState.y += joyY * 4; }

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
    btnAction.style.display = 'block'; 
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
      // 유저가 선택한 고유 색상 적용 (없으면 기본 파란색)
      body.style.backgroundColor = p.color || '#3b82f6';
      
      const eyes = document.createElement('div');
      eyes.className = 'avatar-eyes';
      body.appendChild(eyes);
      
      div.appendChild(body);
    } else {
      const body = document.createElement('div');
      body.className = 'kart-body';
      body.style.transform = `rotate(${p.angle}rad)`;
      // 카트 색상에 탑승자의 색상이 살짝 반영되도록 스타일 적용 (후속 디테일용)
      body.style.setProperty('--rider-color', p.color || '#3b82f6');
      div.appendChild(body);
    }
    layer.appendChild(div);
  });
}
