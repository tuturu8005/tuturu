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
const introScreen = document.getElementById('intro-screen');
const pubLogo = document.getElementById('intro-publisher');
const gameLogo = document.getElementById('intro-game');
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

// 뒤로가기 방어 로직
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && gameContainer.style.display === 'block') {
    exitPopup.style.display = 'flex';
  }
});

history.pushState(null, null, location.href);
window.addEventListener('popstate', () => {
  history.pushState(null, null, location.href);
  if (gameContainer.style.display === 'block') exitPopup.style.display = 'flex';
});

document.getElementById('btn-exit-yes').addEventListener('click', () => { window.location.href = '../index.html'; });
document.getElementById('btn-exit-no').addEventListener('click', () => { exitPopup.style.display = 'none'; forceFullscreen(); });

// 2. 인트로 (로고 페이드 연출)
function startLoading(nickname) {
  myNickname = nickname;
  loginContainer.style.display = 'none';
  introScreen.style.display = 'flex';
  
  // 1) TUTURU 등장
  setTimeout(() => { pubLogo.classList.add('fade-in'); }, 100);
  
  // 2) TUTURU 퇴장 및 QUIZ RACING 등장
  setTimeout(() => {
    pubLogo.classList.remove('fade-in');
    setTimeout(() => {
      pubLogo.style.display = 'none';
      gameLogo.style.display = 'flex';
      setTimeout(() => { gameLogo.classList.add('fade-in'); }, 50);
    }, 800); // 페이드아웃 대기
  }, 2000);

  // 3) 광장 진입
  setTimeout(() => {
    introScreen.style.display = 'none';
    gameContainer.style.display = 'block';
    bgm.volume = 0.5;
    bgm.play().catch(e=>console.log("BGM 대기"));
    initGame();
  }, 4500); // 총 4.5초 연출
}

// 3. 조작계 (PC 키보드 & 모바일 터치 통합)
const keys = { up: false, down: false, left: false, right: false, accel: false, brake: false };

// PC 키보드 입력 감지
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if(k==='w' || k==='arrowup') keys.up = true;
  if(k==='s' || k==='arrowdown') keys.down = true;
  if(k==='a' || k==='arrowleft') keys.left = true;
  if(k==='d' || k==='arrowright') keys.right = true;
  
  // PC 키보드 조작일 때 카트 버튼과 연동
  if(myState.mode === 'kart') {
    if(k==='arrowleft') keys.left = true;
    if(k==='arrowright') keys.right = true;
    if(k==='arrowup') keys.accel = true;
    if(k==='arrowdown') keys.brake = true;
  }

  // 스페이스바로 타기/내리기
  if(k===' ' && btnAction.style.display !== 'none') {
    e.preventDefault();
    toggleKart();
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

// 모바일 터치 조이스틱 (기존과 동일)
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

// 모바일 카트 버튼
const addBtnEvent = (id, key) => {
  const btn = document.getElementById(id);
  btn.addEventListener('pointerdown', (e)=>{ e.preventDefault(); keys[key]=true; });
  btn.addEventListener('pointerup', (e)=>{ e.preventDefault(); keys[key]=false; });
  btn.addEventListener('pointerleave', (e)=>{ keys[key]=false; });
};
addBtnEvent('btn-left', 'left'); addBtnEvent('btn-right', 'right');
addBtnEvent('btn-accel', 'accel'); addBtnEvent('btn-brake', 'brake');

// 상호작용 (타기/내리기) 함수화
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
    btnAction.style.display = 'none'; // 내리면 버튼 잠시 숨김
  }
}

// 4. 게임 루프 & 멀티플레이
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
    // 키보드(PC) 우선, 없으면 조이스틱(모바일) 반영
    let moveX = 0, moveY = 0;
    if (keys.left) moveX -= 1; if (keys.right) moveX += 1;
    if (keys.up) moveY -= 1; if (keys.down) moveY += 1;
    
    // 대각선 속도 보정
    if (moveX !== 0 && moveY !== 0) { const len = Math.sqrt(moveX*moveX + moveY*moveY); moveX /= len; moveY /= len; }

    if (moveX !== 0 || moveY !== 0) {
      myState.x += moveX * 4; myState.y += moveY * 4;
    } else if (joyActive) {
      myState.x += joyX * 4; myState.y += joyY * 4;
    }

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
    
    // 카트 탑승 중에도 상호작용(내리기) 버튼 상시 활성화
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
