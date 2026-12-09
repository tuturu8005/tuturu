import * as THREE from 'three';
import {
  loginUser,
  saveUserAvatar,
  updateUserProfile,
  adminDeleteData,
  adminGrantCoins
} from './firebase.js';
import { KART_CATALOG, getKartById, DEFAULT_KART_ID } from './kartData.js';
import { createLobbyWorld } from './lobby.js';
import { createQuizController } from './quiz.js';

// =========================================================
// 1. 렌더러 & 3D 로비 / 퀴즈 컨트롤러 초기화
// =========================================================
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('webgl-container').appendChild(renderer.domElement);

const world = createLobbyWorld(renderer);

// =========================================================
// 2. DOM & 앱 상태
// =========================================================
const layers = {
  login: document.getElementById('login-container'),
  admin: document.getElementById('admin-popup'),
  intro: document.getElementById('intro-screen'),
  avatar: document.getElementById('avatar-container'),
  game: document.getElementById('game-ui'),
  shop: document.getElementById('shop-modal'),
  garage: document.getElementById('garage-modal'),
  mode: document.getElementById('mode-modal'),
  exit: document.getElementById('exit-popup')
};

const btnLogin = document.getElementById('btn-login');
const errorMsg = document.getElementById('error-msg');
const bgm = document.getElementById('plaza-bgm');

const hudRoomTitle = document.getElementById('hud-room-title');
const hudMoney = document.getElementById('hud-money');
const lobbyDock = document.getElementById('lobby-dock');
const joystickZone = document.getElementById('joystick-zone');
const joystickKnob = document.getElementById('joystick-knob');
const oxJoystickZone = document.getElementById('ox-joystick-zone');
const oxJoystickKnob = document.getElementById('ox-joystick-knob');
const kartCtrlLeft = document.getElementById('kart-controls-left');
const kartCtrlRight = document.getElementById('kart-controls-right');
const speedometer = document.getElementById('speedometer');
const speedKartName = document.getElementById('speed-kart-name');
const speedValueEl = document.getElementById('speed-value');
const speedBarEl = document.getElementById('speed-bar');
const btnAction = document.getElementById('btn-action');
const btnActionText = document.getElementById('btn-action-text');
const btnActionSub = document.getElementById('btn-action-sub');
const myNameLabel = document.getElementById('my-name-label');

let currentScreen = 'login'; // 'login' | 'intro' | 'avatar' | 'game' | 'quiz'
let activeModal = null;      // null | 'shop' | 'garage' | 'mode'
let canStartGame = false;
let myNickname = '';
let userProfile = null;
let nearKartCache = null;

let avatarConfig = {
  style: 'round',
  species: 'bear',
  color: '#ef4444'
};

// 입력 상태 (로비 & 3D OX 공용)
const keys = { up: false, down: false, left: false, right: false, accel: false, brake: false };
let joyPointerId = null, joyX = 0, joyY = 0;
let oxJoyPointerId = null, oxJoyX = 0, oxJoyY = 0;

function resetAllInputs() {
  Object.keys(keys).forEach(k => { keys[k] = false; });
  joyPointerId = null;
  joyX = 0; joyY = 0;
  joystickKnob.style.transform = 'translate(-50%, -50%)';
  oxJoyPointerId = null;
  oxJoyX = 0; oxJoyY = 0;
  oxJoystickKnob.style.transform = 'translate(-50%, -50%)';
  document.querySelectorAll('.ctrl-btn.pressed').forEach(b => b.classList.remove('pressed'));
}

function getMoveInputVector(useOxJoy = false) {
  let moveX = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let moveZ = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (moveX === 0 && moveZ === 0) {
    if (useOxJoy && oxJoyPointerId !== null) {
      moveX = oxJoyX;
      moveZ = oxJoyY;
    } else if (!useOxJoy && joyPointerId !== null) {
      moveX = joyX;
      moveZ = joyY;
    }
  }
  return { moveX, moveZ };
}

function updateMoneyUI() {
  const formatted = (userProfile?.money ?? 0).toLocaleString();
  hudMoney.textContent = formatted;
  document.getElementById('shop-money').textContent = formatted;
}

// 퀴즈 컨트롤러 연결
const quiz = createQuizController({
  renderer,
  getNickname: () => myNickname,
  getProfile: () => userProfile,
  onProfileUpdated: updated => {
    userProfile = updated;
    updateMoneyUI();
  },
  onExitToLobby: () => {
    currentScreen = 'game';
    switchBaseLayer('game');
    updateMoneyUI();
    resetAllInputs();
    nearKartCache = null;
  },
  getMoveInput: () => getMoveInputVector(true)
});

// =========================================================
// 3. 화면 전환 & 뒤로가기 방어 (세로/PC 자연 비율, 무한루프 방지)
// =========================================================
let hasBackGuard = false;
let isExiting = false;

const cameFromLobby = (() => {
  if (!document.referrer) return false;
  try {
    const refUrl = new URL(document.referrer);
    return refUrl.origin === location.origin && !refUrl.pathname.includes('/game2');
  } catch {
    return false;
  }
})();

function armBackGuard() {
  if (!hasBackGuard && !isExiting) {
    history.pushState({ gameGuard: true }, '', location.href);
    hasBackGuard = true;
  }
}

function switchBaseLayer(name) {
  ['login', 'intro', 'avatar', 'game'].forEach(k => layers[k].classList.remove('active'));
  if (layers[name]) layers[name].classList.add('active');
  if (name === 'avatar' || name === 'game') {
    armBackGuard();
  }
}

function isProtectedScreen() {
  return currentScreen === 'game' || currentScreen === 'avatar' || currentScreen === 'quiz';
}

function showExitPopup() {
  if (!isExiting && isProtectedScreen()) {
    resetAllInputs();
    layers.exit.classList.add('active');
  }
}

window.addEventListener('popstate', () => {
  if (isExiting) {
    window.location.replace('../index.html');
    return;
  }
  hasBackGuard = false;
  if (isProtectedScreen()) {
    showExitPopup();
  }
});

document.getElementById('btn-exit-yes').addEventListener('click', async () => {
  isExiting = true;
  layers.exit.classList.remove('active');

  if (currentScreen === 'quiz') {
    await quiz.leaveRoom(true).catch(() => {});
  }

  if (cameFromLobby) {
    history.go(hasBackGuard ? -2 : -1);
    // 새 탭 진입 등으로 history.go가 무시될 경우 소프트락 방지 폴백
    setTimeout(() => window.location.replace('../index.html'), 300);
  } else if (hasBackGuard) {
    history.back();
    setTimeout(() => window.location.replace('../index.html'), 250);
  } else {
    window.location.replace('../index.html');
  }
});

document.getElementById('btn-exit-no').addEventListener('click', () => {
  layers.exit.classList.remove('active');
  armBackGuard();
});

// =========================================================
// 4. 관리자 팝업 (DB 초기화 & 테스트 코인 지급)
// =========================================================
document.getElementById('btn-admin-open').addEventListener('click', () => {
  layers.admin.classList.add('active');
  document.getElementById('admin-msg').textContent = '';
});
document.getElementById('btn-admin-close').addEventListener('click', () => {
  layers.admin.classList.remove('active');
});

document.getElementById('btn-admin-delete').addEventListener('click', async () => {
  const pw = document.getElementById('admin-pw').value;
  const target = document.getElementById('admin-target').value.trim();
  const msg = document.getElementById('admin-msg');
  try {
    const res = await adminDeleteData(pw, target);
    msg.style.color = '#10b981';
    msg.textContent = res;
  } catch (err) {
    msg.style.color = '#ef4444';
    msg.textContent = err.message;
  }
});

document.getElementById('btn-admin-coins').addEventListener('click', async () => {
  const pw = document.getElementById('admin-pw').value;
  const target = document.getElementById('admin-target').value.trim();
  const msg = document.getElementById('admin-msg');
  try {
    const res = await adminGrantCoins(pw, target, 5000);
    msg.style.color = '#10b981';
    msg.textContent = res;
  } catch (err) {
    msg.style.color = '#ef4444';
    msg.textContent = err.message;
  }
});

// =========================================================
// 5. 로그인 -> 인트로(고정 연출) -> 아바타 생성 / 마이룸
// =========================================================
async function submitLogin() {
  const nickname = document.getElementById('nickname').value.trim();
  const password = document.getElementById('password').value.trim();

  if (nickname.length < 2 || password.length < 4) {
    errorMsg.textContent = '닉네임 2자, 비밀번호 4자 이상 입력해주세요.';
    return;
  }

  errorMsg.textContent = '접속 중...';
  btnLogin.disabled = true;

  try {
    userProfile = await loginUser(nickname, password);
    myNickname = nickname;
    if (userProfile.avatar) {
      avatarConfig = { ...userProfile.avatar };
    }
    startIntro();
  } catch (err) {
    errorMsg.textContent = err.message || '서버 접속 실패';
    btnLogin.disabled = false;
  }
}

btnLogin.addEventListener('click', submitLogin);
['nickname', 'password'].forEach(id => {
  document.getElementById(id).addEventListener('keydown', e => {
    if (e.key === 'Enter' && !btnLogin.disabled) submitLogin();
  });
});

function startIntro() {
  currentScreen = 'intro';
  switchBaseLayer('intro');
  canStartGame = false;

  const pub = document.getElementById('intro-publisher');
  const game = document.getElementById('intro-game');
  const loader = document.getElementById('loading-indicator');
  const touchText = document.getElementById('touch-to-start');

  pub.style.display = 'flex';
  game.style.display = 'none';
  loader.style.display = 'flex';
  touchText.style.display = 'none';

  setTimeout(() => pub.classList.add('fade-in'), 100);

  setTimeout(() => {
    pub.classList.remove('fade-in');
    setTimeout(() => {
      pub.style.display = 'none';
      game.style.display = 'flex';
      setTimeout(() => game.classList.add('fade-in'), 50);
    }, 800);
  }, 2000);

  setTimeout(() => {
    loader.style.display = 'none';
    touchText.style.display = 'block';
    canStartGame = true;
  }, 4800);
}

function proceedAfterIntro() {
  if (!canStartGame) return;
  canStartGame = false;

  bgm.volume = 0.5;
  bgm.play().catch(() => {});

  if (!userProfile.avatar) {
    openAvatarCreator();
  } else {
    enterMyRoomLobby();
  }
}

layers.intro.addEventListener('pointerdown', proceedAfterIntro);

// =========================================================
// 6. 아바타 생성창
// =========================================================
function openAvatarCreator() {
  currentScreen = 'avatar';
  switchBaseLayer('avatar');
  world.rebuildPreviewAvatar(avatarConfig);
}

document.querySelectorAll('.style-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.style-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    avatarConfig.style = btn.dataset.style;
    world.rebuildPreviewAvatar(avatarConfig);
  });
});

document.querySelectorAll('.species-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.species-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    avatarConfig.species = btn.dataset.species;
    world.rebuildPreviewAvatar(avatarConfig);
  });
});

document.querySelectorAll('.color-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    avatarConfig.color = btn.dataset.color;
    world.rebuildPreviewAvatar(avatarConfig);
  });
});

let dragActive = false, dragLastX = 0;
renderer.domElement.addEventListener('pointerdown', e => {
  if (currentScreen === 'avatar') {
    dragActive = true;
    dragLastX = e.clientX;
  }
});
window.addEventListener('pointermove', e => {
  if (dragActive && currentScreen === 'avatar') {
    world.rotatePreview(e.clientX - dragLastX);
    dragLastX = e.clientX;
  }
});
window.addEventListener('pointerup', () => { dragActive = false; });

document.getElementById('btn-create-avatar').addEventListener('click', async () => {
  const btn = document.getElementById('btn-create-avatar');
  btn.disabled = true;
  btn.textContent = '저장 중...';
  try {
    await saveUserAvatar(myNickname, avatarConfig);
    userProfile.avatar = { ...avatarConfig };
    enterMyRoomLobby();
  } catch (e) {
    btn.disabled = false;
    btn.textContent = '이 아바타로 마이룸 입장!';
  }
});

// =========================================================
// 7. 개인 마이룸 로비 진입 & 탑승 UI 전환
// =========================================================
function enterMyRoomLobby() {
  currentScreen = 'game';
  switchBaseLayer('game');

  hudRoomTitle.textContent = `${myNickname}의 마이룸`;
  myNameLabel.textContent = myNickname;
  updateMoneyUI();

  const owned = userProfile.ownedKarts || [DEFAULT_KART_ID];
  world.initLobby(avatarConfig, owned);
  nearKartCache = null;
  setRidingUI(false);
}

function setRidingUI(isRiding, kartData = null) {
  resetAllInputs();
  if (isRiding && kartData) {
    lobbyDock.style.display = 'none';
    joystickZone.style.display = 'none';
    kartCtrlLeft.style.display = 'flex';
    kartCtrlRight.style.display = 'flex';
    speedometer.style.display = 'block';
    speedKartName.textContent = kartData.name;
    speedValueEl.textContent = '000';
    speedBarEl.style.width = '0%';

    btnAction.classList.add('riding-pos');
    btnActionText.textContent = '내리기';
    btnActionSub.textContent = '';
    btnAction.style.display = 'flex';
  } else {
    lobbyDock.style.display = 'flex';
    joystickZone.style.display = 'block';
    kartCtrlLeft.style.display = 'none';
    kartCtrlRight.style.display = 'none';
    speedometer.style.display = 'none';

    btnAction.classList.remove('riding-pos');
    btnActionText.textContent = '타기';
    btnActionSub.textContent = '';
    btnAction.style.display = 'none';
  }
}

function toggleMount() {
  if (activeModal) return;
  if (world.playerState.mode === 'avatar') {
    const target = world.findNearestKart(25);
    if (!target) return;
    const mounted = world.mountKart(target);
    if (mounted) {
      nearKartCache = null;
      setRidingUI(true, mounted.kartData);
    }
  } else {
    world.dismountKart();
    // 하차 직후에도 바로 근처 카트의 타기 버튼이 재감지되도록 캐시 초기화
    nearKartCache = null;
    setRidingUI(false);
  }
}

btnAction.addEventListener('pointerdown', e => {
  e.preventDefault();
  toggleMount();
});

// =========================================================
// 8. 하단 4개 아이콘 (퀴즈 / 레이스 / 상점 / 차고)
// =========================================================
function openModal(name) {
  activeModal = name;
  ['shop', 'garage', 'mode'].forEach(k => layers[k].classList.remove('active'));
  layers[name].classList.add('active');
  resetAllInputs();
}

function closeModals() {
  ['shop', 'garage', 'mode'].forEach(k => layers[k].classList.remove('active'));
  activeModal = null;
}

document.querySelectorAll('.modal-close').forEach(btn => {
  btn.addEventListener('click', closeModals);
});

// 1) 퀴즈 아이콘 -> 올랜덤 퀴즈 방 목록 진입
document.getElementById('btn-dock-quiz').addEventListener('click', () => {
  closeModals();
  resetAllInputs();
  currentScreen = 'quiz';
  switchBaseLayer('none');
  quiz.openBrowser();
});

// 2) 레이스 아이콘
document.getElementById('btn-dock-race').addEventListener('click', () => {
  const eq = getKartById(userProfile.equippedKart);
  document.getElementById('mode-modal-title').textContent = '🏁 멀티플레이 레이스';
  document.getElementById('mode-modal-desc').textContent =
    `레이싱 서킷은 퀴즈 시스템 완성 후 확장 예정입니다! 현재 대표 카트는 [${eq.name}] 입니다.`;
  openModal('mode');
});

// 3) 상점 아이콘
document.getElementById('btn-dock-shop').addEventListener('click', () => {
  renderShop();
  openModal('shop');
});

function renderShop() {
  updateMoneyUI();
  const list = document.getElementById('shop-list');
  list.innerHTML = '';

  const ownedSet = new Set(userProfile.ownedKarts);

  KART_CATALOG.forEach(k => {
    const isOwned = ownedSet.has(k.id);
    const canAfford = userProfile.money >= k.price;

    const card = document.createElement('div');
    card.className = 'kart-card';
    card.innerHTML = `
      <div class="kart-card-top">
        <div class="kart-swatch" style="background:${k.color};"></div>
        <div class="kart-title-wrap">
          <div class="kart-name">${k.name}</div>
          <div class="kart-tier">${k.tier} · 최고 ${Math.round(k.maxSpeed * 55)} km/h</div>
        </div>
      </div>
      <div class="kart-desc">${k.desc}</div>
      <div class="stat-row"><span>속도</span><div class="stat-track"><div class="stat-fill" style="width:${k.statSpeed}%"></div></div></div>
      <div class="stat-row"><span>가속</span><div class="stat-track"><div class="stat-fill" style="width:${k.statAccel}%"></div></div></div>
      <div class="stat-row"><span>조향</span><div class="stat-track"><div class="stat-fill" style="width:${k.statHandle}%"></div></div></div>
    `;

    const btn = document.createElement('button');
    if (isOwned) {
      btn.className = 'card-btn owned';
      btn.textContent = '보유 중';
      btn.disabled = true;
    } else {
      btn.className = 'card-btn buy';
      btn.textContent = `💰 ${k.price.toLocaleString()} 코인 구매`;
      btn.disabled = !canAfford;
      btn.addEventListener('click', async () => {
        if (userProfile.money < k.price) return;
        btn.disabled = true;
        btn.textContent = '구매 중...';

        const nextMoney = userProfile.money - k.price;
        const nextOwned = [...userProfile.ownedKarts, k.id];
        await updateUserProfile(myNickname, { money: nextMoney, ownedKarts: nextOwned });

        userProfile.money = nextMoney;
        userProfile.ownedKarts = nextOwned;
        world.syncOwnedKarts(userProfile.ownedKarts);
        renderShop();
      });
    }

    card.appendChild(btn);
    list.appendChild(card);
  });
}

// 4) 차고 아이콘
document.getElementById('btn-dock-garage').addEventListener('click', () => {
  renderGarage();
  openModal('garage');
});

document.getElementById('btn-repark-karts').addEventListener('click', () => {
  world.resetKartPositions();
  nearKartCache = null;
  setRidingUI(false);
  closeModals();
});

function renderGarage() {
  const list = document.getElementById('garage-list');
  list.innerHTML = '';

  userProfile.ownedKarts.forEach(id => {
    const k = getKartById(id);
    const isEquipped = userProfile.equippedKart === id;

    const card = document.createElement('div');
    card.className = 'kart-card' + (isEquipped ? ' equipped' : '');
    card.innerHTML = `
      <div class="kart-card-top">
        <div class="kart-swatch" style="background:${k.color};"></div>
        <div class="kart-title-wrap">
          <div class="kart-name">${k.name}</div>
          <div class="kart-tier">${k.tier} · 최고 ${Math.round(k.maxSpeed * 55)} km/h</div>
        </div>
      </div>
      <div class="kart-desc">${k.desc}</div>
      <div class="stat-row"><span>속도</span><div class="stat-track"><div class="stat-fill" style="width:${k.statSpeed}%"></div></div></div>
      <div class="stat-row"><span>가속</span><div class="stat-track"><div class="stat-fill" style="width:${k.statAccel}%"></div></div></div>
      <div class="stat-row"><span>조향</span><div class="stat-track"><div class="stat-fill" style="width:${k.statHandle}%"></div></div></div>
    `;

    const btn = document.createElement('button');
    if (isEquipped) {
      btn.className = 'card-btn equipped-btn';
      btn.textContent = '★ 대표 카트 장착 중';
      btn.disabled = true;
    } else {
      btn.className = 'card-btn equip';
      btn.textContent = '대표 카트로 설정';
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        await updateUserProfile(myNickname, { equippedKart: id });
        userProfile.equippedKart = id;
        renderGarage();
      });
    }

    card.appendChild(btn);
    list.appendChild(card);
  });
}

// =========================================================
// 9. 입력 컨트롤러 (PC 키보드 + 로비/OX 모바일 멀티터치)
// =========================================================
window.addEventListener('keydown', e => {
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  const k = e.key.toLowerCase();
  if (currentScreen === 'intro' && canStartGame && (k === ' ' || k === 'enter')) {
    e.preventDefault();
    proceedAfterIntro();
    return;
  }

  const canMove = (currentScreen === 'game' && !activeModal) || (currentScreen === 'quiz' && quiz.isOxActive());
  if (!canMove) return;

  if (k === 'w' || k === 'arrowup') { keys.up = true; keys.accel = true; }
  if (k === 's' || k === 'arrowdown') { keys.down = true; keys.brake = true; }
  if (k === 'a' || k === 'arrowleft') keys.left = true;
  if (k === 'd' || k === 'arrowright') keys.right = true;

  if (currentScreen === 'game' && k === ' ' && btnAction.style.display !== 'none') {
    e.preventDefault();
    toggleMount();
  }
});

window.addEventListener('keyup', e => {
  const k = e.key.toLowerCase();
  if (k === 'w' || k === 'arrowup') { keys.up = false; keys.accel = false; }
  if (k === 's' || k === 'arrowdown') { keys.down = false; keys.brake = false; }
  if (k === 'a' || k === 'arrowleft') keys.left = false;
  if (k === 'd' || k === 'arrowright') keys.right = false;
});

function bindJoystick(zoneEl, knobEl, onUpdate) {
  let activeId = null;

  function calc(e) {
    const rect = zoneEl.getBoundingClientRect();
    let dx = e.clientX - rect.left - rect.width / 2;
    let dy = e.clientY - rect.top - rect.height / 2;
    const dist = Math.hypot(dx, dy);
    const maxDist = rect.width / 2 - 12;
    if (dist > maxDist) {
      dx = (dx / dist) * maxDist;
      dy = (dy / dist) * maxDist;
    }
    knobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    onUpdate(activeId, dx / maxDist, dy / maxDist);
  }

  zoneEl.addEventListener('pointerdown', e => {
    e.preventDefault();
    activeId = e.pointerId;
    zoneEl.setPointerCapture(e.pointerId);
    calc(e);
  });
  zoneEl.addEventListener('pointermove', e => {
    if (e.pointerId === activeId) calc(e);
  });
  function release(e) {
    if (e.pointerId === activeId) {
      activeId = null;
      knobEl.style.transform = 'translate(-50%, -50%)';
      onUpdate(null, 0, 0);
    }
  }
  zoneEl.addEventListener('pointerup', release);
  zoneEl.addEventListener('pointercancel', release);
}

bindJoystick(joystickZone, joystickKnob, (id, x, y) => {
  joyPointerId = id; joyX = x; joyY = y;
});
bindJoystick(oxJoystickZone, oxJoystickKnob, (id, x, y) => {
  oxJoyPointerId = id; oxJoyX = x; oxJoyY = y;
});

function bindTouchBtn(id, keyName) {
  const btn = document.getElementById(id);
  btn.addEventListener('pointerdown', e => {
    e.preventDefault();
    btn.setPointerCapture(e.pointerId);
    btn.classList.add('pressed');
    keys[keyName] = true;
  });
  const release = e => {
    e.preventDefault();
    btn.classList.remove('pressed');
    keys[keyName] = false;
  };
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
}
bindTouchBtn('btn-left', 'left');
bindTouchBtn('btn-right', 'right');
bindTouchBtn('btn-accel', 'accel');
bindTouchBtn('btn-brake', 'brake');

// =========================================================
// 10. 메인 통합 루프 (dt 기반)
// =========================================================
let lastTime = performance.now();

function mainLoop(nowMs) {
  const dt = (nowMs - lastTime) * 0.001;
  lastTime = nowMs;
  const timeSec = nowMs * 0.001;

  if (currentScreen === 'avatar') {
    world.renderStudio(timeSec);
    return;
  }

  if (currentScreen === 'quiz') {
    quiz.tick(dt, timeSec);
    return;
  }

  if (currentScreen === 'game') {
    const { moveX, moveZ } = getMoveInputVector(false);
    const inputState = activeModal
      ? { moveX: 0, moveZ: 0, left: false, right: false, accel: false, brake: false }
      : { moveX, moveZ, left: keys.left, right: keys.right, accel: keys.accel, brake: keys.brake };

    world.updateLobby(dt, timeSec, inputState, {
      onNearKartChange(nearKart) {
        if (nearKart !== nearKartCache) {
          nearKartCache = nearKart;
          if (nearKart) {
            btnActionText.textContent = '타기';
            btnActionSub.textContent = nearKart.kartData.name;
            btnAction.style.display = 'flex';
          } else {
            btnAction.style.display = 'none';
          }
        }
      },
      onSpeedUpdate(kmh, maxKmh) {
        speedValueEl.textContent = String(kmh).padStart(3, '0');
        speedBarEl.style.width = `${Math.min(100, (kmh / Math.max(1, maxKmh)) * 100)}%`;
      },
      onNameTagPosition(projected) {
        if (projected.z < 1 && projected.z > -1) {
          myNameLabel.style.display = 'block';
          myNameLabel.style.left = `${(projected.x * 0.5 + 0.5) * window.innerWidth}px`;
          myNameLabel.style.top = `${(-projected.y * 0.5 + 0.5) * window.innerHeight}px`;
        } else {
          myNameLabel.style.display = 'none';
        }
      }
    });
  }
}

renderer.setAnimationLoop(mainLoop);

function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  world.handleResize(w, h);
  quiz.handleResize(w, h);
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 200));
