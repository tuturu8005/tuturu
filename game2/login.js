import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
// 핵심: remove 기능 추가
import { getDatabase, ref, set, get, onValue, update, child, remove } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";
import * as THREE from 'three';

const firebaseConfig = {
  apiKey: "AIzaSyBuaJPiHSgszDEOruRYy_dna3HKDcr6maw",
  authDomain: "quizrace-8005.firebaseapp.com",
  databaseURL: "https://quizrace-8005-default-rtdb.asia-southeast1.firebasedatabase.app", 
  projectId: "quizrace-8005",
  storageBucket: "quizrace-8005.firebasestorage.app"
};
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// DOM
const layers = {
  login: document.getElementById('login-container'),
  admin: document.getElementById('admin-popup'),
  intro: document.getElementById('intro-screen'),
  avatar: document.getElementById('avatar-container'),
  game: document.getElementById('game-ui')
};
const btnAction = document.getElementById('btn-action');
const bgm = document.getElementById('plaza-bgm');

// --- 관리자 모드 로직 ---
document.getElementById('btn-admin-open').addEventListener('click', () => {
  layers.admin.classList.add('active');
  document.getElementById('admin-msg').textContent = "";
});

document.getElementById('btn-admin-close').addEventListener('click', () => {
  layers.admin.classList.remove('active');
});

document.getElementById('btn-admin-delete').addEventListener('click', async () => {
  const pw = document.getElementById('admin-pw').value;
  const target = document.getElementById('admin-target').value.trim();
  const msg = document.getElementById('admin-msg');

  // 관리자 코드는 "tuturu"로 설정해두었습니다.
  if (pw !== "tuturu") {
    msg.style.color = "red"; msg.textContent = "관리자 코드가 일치하지 않습니다."; return;
  }
  if (!target) {
    msg.style.color = "red"; msg.textContent = "삭제할 닉네임을 입력해주세요."; return;
  }

  document.getElementById('btn-admin-delete').innerText = "삭제 중...";
  try {
    if (target === "ALL") {
      await remove(ref(db, 'users'));
      await remove(ref(db, 'game2'));
      msg.style.color = "#10b981"; msg.textContent = "DB 전체 초기화가 완료되었습니다!";
    } else {
      await remove(ref(db, `users/${target}`));
      await remove(ref(db, `game2/players/${target}`));
      msg.style.color = "#10b981"; msg.textContent = `[${target}] 유저 삭제 완료!`;
    }
  } catch (e) {
    msg.style.color = "red"; msg.textContent = "삭제 실패: " + e.message;
  }
  document.getElementById('btn-admin-delete').innerText = "데이터 삭제 실행";
});
// -------------------------

// State
let myNickname = "", myAvatarColor = "#3b82f6", isPlaying = false, canStartGame = false;
let myState = { x: 0, z: 0, angle: 0, mode: 'avatar', speed: 0, color: "#3b82f6", moving: false };
const otherPlayers = {}; 
const publicKartPos = { x: 50, z: 50 };

// --- Three.js Setup ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87CEEB); 
scene.fog = new THREE.Fog(0x87CEEB, 200, 600);

const aspect = window.innerWidth / window.innerHeight;
const d = 100; 
const camera = new THREE.OrthographicCamera(-d*aspect, d*aspect, d, -d, 1, 1000);
camera.position.set(100, 100, 100); 
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('webgl-container').appendChild(renderer.domElement);

const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);
const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
dirLight.position.set(100, 150, 50);
dirLight.castShadow = true;
dirLight.shadow.camera.left = -150; dirLight.shadow.camera.right = 150;
dirLight.shadow.camera.top = 150; dirLight.shadow.camera.bottom = -150;
scene.add(dirLight);

const planeGeo = new THREE.PlaneGeometry(1000, 1000);
const planeMat = new THREE.MeshLambertMaterial({ color: 0x7cfc00 });
const plane = new THREE.Mesh(planeGeo, planeMat);
plane.rotation.x = -Math.PI / 2;
plane.receiveShadow = true;
scene.add(plane);

const plazaKart = buildKartModel(0xf59e0b); 
plazaKart.position.set(publicKartPos.x, 0, publicKartPos.z);
scene.add(plazaKart);

function buildAvatarModel(colorHex) {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: colorHex });
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x222222 });

  const bodyGeo = new THREE.BoxGeometry(10, 12, 10);
  const body = new THREE.Mesh(bodyGeo, mat);
  body.position.y = 12;
  body.castShadow = true; group.add(body);

  const headGroup = new THREE.Group();
  headGroup.position.y = 23;
  const headGeo = new THREE.BoxGeometry(14, 12, 14);
  const head = new THREE.Mesh(headGeo, mat); head.castShadow = true; headGroup.add(head);
  const earGeo = new THREE.BoxGeometry(3, 4, 3);
  const earL = new THREE.Mesh(earGeo, mat); earL.position.set(-4, 8, 0); headGroup.add(earL);
  const earR = new THREE.Mesh(earGeo, mat); earR.position.set(4, 8, 0); headGroup.add(earR);
  const eyeGeo = new THREE.BoxGeometry(2, 2, 2);
  const eyeL = new THREE.Mesh(eyeGeo, darkMat); eyeL.position.set(-3, 2, 7.5); headGroup.add(eyeL);
  const eyeR = new THREE.Mesh(eyeGeo, darkMat); eyeR.position.set(3, 2, 7.5); headGroup.add(eyeR);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 3), darkMat); snout.position.set(0, -2, 7.5); headGroup.add(snout);
  group.add(headGroup);

  const limbGeo = new THREE.BoxGeometry(4, 8, 4);
  limbGeo.translate(0, -4, 0); 
  const armL = new THREE.Mesh(limbGeo, mat); armL.position.set(-7, 17, 0); armL.castShadow = true; group.add(armL);
  const armR = new THREE.Mesh(limbGeo, mat); armR.position.set(7, 17, 0); armR.castShadow = true; group.add(armR);
  const legL = new THREE.Mesh(limbGeo, mat); legL.position.set(-2.5, 6, 0); legL.castShadow = true; group.add(legL);
  const legR = new THREE.Mesh(limbGeo, mat); legR.position.set(2.5, 6, 0); legR.castShadow = true; group.add(legR);

  group.userData = { armL, armR, legL, legR, head: headGroup };
  return group;
}

function buildKartModel(colorHex) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color: colorHex });
  const blackMat = new THREE.MeshLambertMaterial({ color: 0x111111 });
  
  const bodyGeo = new THREE.BoxGeometry(20, 8, 30);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 6; body.castShadow = true; group.add(body);
  
  const bump = new THREE.Mesh(new THREE.BoxGeometry(22, 4, 6), new THREE.MeshLambertMaterial({color: 0xcccccc}));
  bump.position.set(0, 4, 16); bump.castShadow = true; group.add(bump);

  const wGeo = new THREE.CylinderGeometry(4, 4, 4, 16);
  wGeo.rotateZ(Math.PI/2);
  const positions = [ [-11, 4, 10], [11, 4, 10], [-11, 4, -10], [11, 4, -10] ];
  positions.forEach(p => {
    const w = new THREE.Mesh(wGeo, blackMat);
    w.position.set(...p); w.castShadow = true; group.add(w);
  });
  return group;
}

function createPlayerEntity(colorHex) {
  const container = new THREE.Group();
  
  const avatar = buildAvatarModel(colorHex);
  container.add(avatar);

  const kart = buildKartModel(0xef4444); 
  const rider = buildAvatarModel(colorHex);
  rider.position.set(0, 8, -5); 
  rider.userData.legL.rotation.x = -Math.PI/2; 
  rider.userData.legR.rotation.x = -Math.PI/2;
  rider.userData.armL.rotation.x = Math.PI/4; 
  rider.userData.armR.rotation.x = Math.PI/4;
  kart.add(rider);
  kart.visible = false; 
  container.add(kart);

  container.userData = { avatar, kart, limbs: avatar.userData };
  scene.add(container);
  return container;
}

let myPlayerObj = null;

function switchLayer(id) {
  Object.values(layers).forEach(el => el.classList.remove('active'));
  if(layers[id]) layers[id].classList.add('active');
}

function forceFullscreen() {
  try {
    if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(()=>{});
    if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(()=>{});
  } catch(e) {}
}

document.getElementById('btn-login').addEventListener('click', async () => {
  const nickname = document.getElementById('nickname').value.trim();
  const password = document.getElementById('password').value.trim();
  if (nickname.length < 2 || password.length < 4) { document.getElementById('error-msg').textContent = '닉네임 2, 비번 4 이상'; return; }
  
  document.getElementById('btn-login').disabled = true;
  forceFullscreen();

  try {
    const snap = await get(child(ref(db), `users/${nickname}`));
    const userData = snap.val();
    if (snap.exists() && userData.password !== password) {
      document.getElementById('error-msg').textContent = '비밀번호 틀림';
      document.getElementById('btn-login').disabled = false;
      return;
    }
    if (!snap.exists()) await set(ref(db, `users/${nickname}`), { password, money: 0, winCount: 0 });
    
    myNickname = nickname;
    myAvatarColor = (userData && userData.avatar) ? userData.avatar.color : null;
    startIntro();
  } catch (error) { document.getElementById('btn-login').disabled = false; }
});

function startIntro() {
  switchLayer('intro');
  const pub = document.getElementById('intro-publisher');
  const game = document.getElementById('intro-game');
  setTimeout(() => pub.classList.add('fade-in'), 100);
  setTimeout(() => {
    pub.classList.remove('fade-in');
    setTimeout(() => { pub.style.display = 'none'; game.style.display = 'flex'; setTimeout(() => game.classList.add('fade-in'), 50); }, 800);
  }, 2000);

  setTimeout(() => {
    document.getElementById('loading-indicator').style.display = 'none';
    document.getElementById('touch-to-start').style.display = 'block';
    canStartGame = true;
  }, 5000);
}

layers.intro.addEventListener('pointerdown', () => {
  if (!canStartGame) return;
  canStartGame = false;
  bgm.volume = 0.5; bgm.play().catch(()=>{});

  if (!myAvatarColor) {
    myAvatarColor = "#3b82f6";
    myPlayerObj = createPlayerEntity(myAvatarColor);
    myPlayerObj.position.set(0,0,0);
    camera.position.set(0, 20, 60);
    camera.lookAt(0, 10, 0);
    camera.zoom = 2; camera.updateProjectionMatrix();
    switchLayer('avatar');
  } else {
    enterPlaza();
  }
});

document.querySelectorAll('.color-btn').forEach(btn => {
  btn.addEventListener('pointerdown', (e) => {
    document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');
    myAvatarColor = e.target.getAttribute('data-color');
    
    myPlayerObj.userData.avatar.traverse(child => {
      if(child.isMesh && child.material.color.getHex() !== 0x222222) child.material.color.set(myAvatarColor);
    });
    myPlayerObj.userData.kart.traverse(child => {
      if(child.isMesh && child.material.color.getHex() !== 0x111111 && child.material.color.getHex() !== 0xcccccc) child.material.color.set(myAvatarColor);
    });
  });
});

let isDragging = false, prevMouseX = 0;
layers.avatar.addEventListener('pointerdown', e => { isDragging = true; prevMouseX = e.clientX; });
window.addEventListener('pointermove', e => {
  if (isDragging && myPlayerObj && layers.avatar.classList.contains('active')) {
    myPlayerObj.rotation.y += (e.clientX - prevMouseX) * 0.01;
    prevMouseX = e.clientX;
  }
});
window.addEventListener('pointerup', () => isDragging = false);

document.getElementById('btn-create-avatar').addEventListener('click', async () => {
  await update(ref(db, `users/${myNickname}`), { avatar: { color: myAvatarColor, type: '3d-lowpoly' } });
  enterPlaza();
});

function enterPlaza() {
  switchLayer('game');
  if(!myPlayerObj) myPlayerObj = createPlayerEntity(myAvatarColor);
  myState.color = myAvatarColor;
  myPlayerObj.rotation.y = 0; 
  
  camera.zoom = 1; camera.updateProjectionMatrix();
  initGame();
}

const keys = { up: false, down: false, left: false, right: false, accel: false, brake: false };
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (canStartGame && (k === ' ' || k === 'enter')) { e.preventDefault(); layers.intro.dispatchEvent(new Event('pointerdown')); }
  if(k==='w'||k==='arrowup') keys.up = true; if(k==='s'||k==='arrowdown') keys.down = true;
  if(k==='a'||k==='arrowleft') keys.left = true; if(k==='d'||k==='arrowright') keys.right = true;
  if(myState.mode === 'kart') {
    if(k==='arrowleft') keys.left = true; if(k==='arrowright') keys.right = true;
    if(k==='arrowup') keys.accel = true; if(k==='arrowdown') keys.brake = true;
  }
  if(k===' ' && btnAction.style.display !== 'none' && layers.game.classList.contains('active')) { e.preventDefault(); toggleKart(); }
});
window.addEventListener('keyup', e => {
  const k = e.key.toLowerCase();
  if(k==='w'||k==='arrowup') keys.up = false; if(k==='s'||k==='arrowdown') keys.down = false;
  if(k==='a'||k==='arrowleft') keys.left = false; if(k==='d'||k==='arrowright') keys.right = false;
  if(myState.mode === 'kart') {
    if(k==='arrowleft') keys.left = false; if(k==='arrowright') keys.right = false;
    if(k==='arrowup') keys.accel = false; if(k==='arrowdown') keys.brake = false;
  }
});

let joyActive = false, joyX = 0, joyY = 0;
const joyZone = document.getElementById('joystick-zone'), joyKnob = document.getElementById('joystick-knob');
joyZone.addEventListener('pointerdown', e => { joyActive = true; updateJoy(e); });
window.addEventListener('pointermove', e => { if(joyActive) updateJoy(e); });
window.addEventListener('pointerup', () => { joyActive = false; joyX = 0; joyY = 0; joyKnob.style.transform = `translate(-50%, -50%)`; });
function updateJoy(e) {
  const rect = joyZone.getBoundingClientRect();
  let dx = e.clientX - rect.left - rect.width/2, dy = e.clientY - rect.top - rect.height/2;
  const dist = Math.sqrt(dx*dx + dy*dy), maxDist = rect.width/2;
  if (dist > maxDist) { dx = (dx/dist)*maxDist; dy = (dy/dist)*maxDist; }
  joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  joyX = dx / maxDist; joyY = dy / maxDist;
}

const addBtnEvent = (id, key) => {
  const b = document.getElementById(id);
  b.addEventListener('pointerdown', e=>{ e.preventDefault(); keys[key]=true; });
  b.addEventListener('pointerup', e=>{ e.preventDefault(); keys[key]=false; });
  b.addEventListener('pointerleave', e=>{ keys[key]=false; });
};
addBtnEvent('btn-left', 'left'); addBtnEvent('btn-right', 'right'); addBtnEvent('btn-accel', 'accel'); addBtnEvent('btn-brake', 'brake');

btnAction.addEventListener('pointerdown', () => toggleKart());
function toggleKart() {
  if (myState.mode === 'avatar') {
    myState.mode = 'kart'; myState.speed = 0;
    document.getElementById('joystick-zone').style.display = 'none';
    document.getElementById('kart-controls-left').style.display = 'flex';
    document.getElementById('kart-controls-right').style.display = 'flex';
    btnAction.textContent = '내리기';
  } else {
    myState.mode = 'avatar'; myState.x += 15; 
    document.getElementById('joystick-zone').style.display = 'block';
    document.getElementById('kart-controls-left').style.display = 'none';
    document.getElementById('kart-controls-right').style.display = 'none';
    btnAction.textContent = '타기'; btnAction.style.display = 'none';
  }
}

function initGame() {
  isPlaying = true;
  onValue(ref(db, 'game2/players'), snap => updateOtherPlayers(snap.val()));
  setInterval(() => update(ref(db, `game2/players/${myNickname}`), myState), 50);
  
  window.addEventListener('resize', () => {
    const aspect = window.innerWidth / window.innerHeight;
    camera.left = -d * aspect; camera.right = d * aspect;
    camera.top = d; camera.bottom = -d;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
  
  renderer.setAnimationLoop(gameLoop);
}

function gameLoop() {
  if (!isPlaying) { renderer.render(scene, camera); return; }

  if (myState.mode === 'avatar') {
    let moveX = 0, moveY = 0;
    if (keys.left) moveX -= 1; if (keys.right) moveX += 1;
    if (keys.up) moveY -= 1; if (keys.down) moveY += 1;
    if (moveX===0 && moveY===0 && joyActive) { moveX = joyX; moveY = joyY; }
    
    if (moveX !== 0 || moveY !== 0) {
      const isoX = moveX * Math.cos(Math.PI/4) - moveY * Math.sin(Math.PI/4);
      const isoZ = moveX * Math.sin(Math.PI/4) + moveY * Math.cos(Math.PI/4);
      
      myState.x += isoX * 1.5; myState.z += isoZ * 1.5;
      myState.angle = Math.atan2(isoX, isoZ);
      myState.moving = true;
    } else myState.moving = false;

    const dist = Math.sqrt(Math.pow(myState.x - publicKartPos.x, 2) + Math.pow(myState.z - publicKartPos.z, 2));
    btnAction.style.display = (dist < 30) ? 'block' : 'none';

  } else if (myState.mode === 'kart') {
    myState.moving = Math.abs(myState.speed) > 0.1;
    if (keys.left) myState.angle += 0.05;
    if (keys.right) myState.angle -= 0.05;
    if (keys.accel) myState.speed += 0.3; else if (keys.brake) myState.speed -= 0.5;
    myState.speed *= 0.96; 
    
    myState.x += Math.sin(myState.angle) * myState.speed;
    myState.z += Math.cos(myState.angle) * myState.speed;
    btnAction.style.display = 'block'; 
  }

  if(myState.x < -400) myState.x = -400; if(myState.x > 400) myState.x = 400;
  if(myState.z < -400) myState.z = -400; if(myState.z > 400) myState.z = 400;

  myPlayerObj.position.set(myState.x, 0, myState.z);
  myPlayerObj.rotation.y = myState.angle;
  myPlayerObj.userData.avatar.visible = (myState.mode === 'avatar');
  myPlayerObj.userData.kart.visible = (myState.mode === 'kart');

  animateLimbs(myPlayerObj.userData.limbs, myState.moving);

  camera.position.x += ((myState.x + 100) - camera.position.x) * 0.1;
  camera.position.z += ((myState.z + 100) - camera.position.z) * 0.1;
  
  updateNameTags();
  renderer.render(scene, camera);
}

function animateLimbs(limbs, isMoving) {
  if (isMoving) {
    const t = Date.now() * 0.015;
    limbs.armL.rotation.x = Math.sin(t) * 0.8;
    limbs.armR.rotation.x = -Math.sin(t) * 0.8;
    limbs.legL.rotation.x = -Math.sin(t) * 0.8;
    limbs.legR.rotation.x = Math.sin(t) * 0.8;
    limbs.head.rotation.y = Math.sin(t*0.5) * 0.2; 
  } else {
    limbs.armL.rotation.x = 0; limbs.armR.rotation.x = 0;
    limbs.legL.rotation.x = 0; limbs.legR.rotation.x = 0;
    limbs.head.rotation.y = 0;
  }
}

function updateOtherPlayers(playersData) {
  if (!playersData) return;
  Object.keys(playersData).forEach(nick => {
    if (nick === myNickname) return;
    const p = playersData[nick];
    
    if (!otherPlayers[nick]) {
      otherPlayers[nick] = createPlayerEntity(p.color || '#ffffff');
    }
    const obj = otherPlayers[nick];
    obj.position.x += (p.x - obj.position.x) * 0.2;
    obj.position.z += (p.z - obj.position.z) * 0.2;
    obj.rotation.y = p.angle;
    
    obj.userData.avatar.visible = (p.mode === 'avatar');
    obj.userData.kart.visible = (p.mode === 'kart');
    animateLimbs(obj.userData.limbs, p.moving);
  });
  
  Object.keys(otherPlayers).forEach(nick => {
    if (!playersData[nick]) {
      scene.remove(otherPlayers[nick]);
      delete otherPlayers[nick];
    }
  });
}

function updateNameTags() {
  const container = document.getElementById('nickname-labels');
  container.innerHTML = '';
  
  const allPlayers = { [myNickname]: myPlayerObj, ...otherPlayers };
  
  Object.keys(allPlayers).forEach(nick => {
    const obj = allPlayers[nick];
    if(!obj) return;
    
    const pos = obj.position.clone();
    pos.y += 35; 
    pos.project(camera);
    
    const x = (pos.x * .5 + .5) * window.innerWidth;
    const y = (pos.y * -.5 + .5) * window.innerHeight;
    
    if (pos.z < 1) {
      const el = document.createElement('div');
      el.className = 'name-label';
      el.innerText = nick;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      container.appendChild(el);
    }
  });
}

document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && layers.game.classList.contains('active')) {
    Object.values(layers).forEach(el => el.classList.remove('active'));
    document.getElementById('exit-popup').classList.add('active');
  }
});
history.pushState(null, null, location.href);
window.addEventListener('popstate', () => {
  history.pushState(null, null, location.href);
  if (layers.game.classList.contains('active')) {
    Object.values(layers).forEach(el => el.classList.remove('active'));
    document.getElementById('exit-popup').classList.add('active');
  }
});
document.getElementById('btn-exit-yes').addEventListener('click', () => window.location.href = '../index.html');
document.getElementById('btn-exit-no').addEventListener('click', () => { 
  document.getElementById('exit-popup').classList.remove('active'); 
  layers.game.classList.add('active');
  forceFullscreen(); 
});
