import * as THREE from 'three';
import {
  ref, set, update, remove, push, onValue, off, onDisconnect, get
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";
import { db, getServerNow, saveQuizResult } from './firebase.js';
import { buildAvatarModel, animateLimbs, createToonMat, addOutlinedMesh } from './models.js';
import { renderAvatarSVG } from './avatar2d.js';
import { pickRandomQuestion, normalizeAnswer } from './quizData.js';

const MODE_META = {
  ox:         { label: '3D OX 생존 퀴즈',   duration: 13000, icon: '⭕' },
  mc:         { label: '스피드 4지선다',     duration: 14000, icon: '🔢' },
  subjective: { label: '선착순 주관식',      duration: 18000, icon: '⌨️' },
  ai_draw:    { label: 'AI 그림 맞추기',     duration: 24000, icon: '🤖' },
  catchmind:  { label: '유저 캐치마인드',    duration: 30000, icon: '🎨' }
};

export function createQuizController(deps) {
  const { renderer, getNickname, getProfile, onProfileUpdated, onExitToLobby, getMoveInput } = deps;

  // DOM 요소
  const elBrowser = document.getElementById('quiz-browser-layer');
  const elWaiting = document.getElementById('quiz-waiting-layer');
  const elStage   = document.getElementById('quiz-stage-layer');
  const elResult  = document.getElementById('quiz-result-layer');

  const roomListEl   = document.getElementById('quiz-room-list');
  const waitTitleEl  = document.getElementById('wait-room-title');
  const waitInfoEl   = document.getElementById('wait-room-info');
  const waitSlotsEl  = document.getElementById('wait-slots');
  const btnWaitStart = document.getElementById('btn-wait-start');
  const btnWaitReady = document.getElementById('btn-wait-ready');

  const stageRoundEl = document.getElementById('q-round-badge');
  const stageModeEl  = document.getElementById('q-mode-badge');
  const stageTimerEl = document.getElementById('q-timer-badge');
  const stage2dWrap  = document.getElementById('q-2d-stage');
  const stageOxHud   = document.getElementById('q-ox-hud');
  const oxQuestionEl = document.getElementById('q-ox-question');
  const oxBannerEl   = document.getElementById('q-ox-banner');
  const oxLabelsEl   = document.getElementById('q-ox-labels');

  const qCatEl       = document.getElementById('q-cat-pill');
  const qPromptEl    = document.getElementById('q-prompt-text');
  const qHintEl      = document.getElementById('q-hint-text');
  const qRevealEl    = document.getElementById('q-reveal-banner');
  const qPlayersEl   = document.getElementById('q-players-strip');
  const qMcWrap      = document.getElementById('q-mc-options');
  const qDrawWrap    = document.getElementById('q-canvas-wrap');
  const qCanvas      = document.getElementById('q-draw-canvas');
  const qCtx         = qCanvas.getContext('2d');
  const qDrawTools   = document.getElementById('q-draw-tools');
  const qInputBar    = document.getElementById('q-input-bar');
  const qInputEl     = document.getElementById('q-answer-input');
  const qSendBtn     = document.getElementById('q-answer-send');

  const resultListEl = document.getElementById('q-result-list');
  const resultCoinEl = document.getElementById('q-result-coins');

  // 상태
  let activeView = 'none'; // 'none' | 'browser' | 'waiting' | 'playing' | 'result'
  let roomsRef = null;
  let currentRoomId = null;
  let roomRef = null;
  let roomData = null;
  let hostTimerId = null;
  let oxSyncTimerId = null;
  let mySolvedRound = -1;
  let myMcChoice = -1;
  let rewardedMatchKey = '';
  let recentBubbles = {}; // { nick: { text, correct, expireAt } }
  let seenChatIds = new Set();

  // =========================================================
  // 1. 3D OX 아레나 씬 (스타 유즈맵 스타일 처형 연출)
  // =========================================================
  const oxScene = new THREE.Scene();
  oxScene.background = new THREE.Color(0x0f172a);
  oxScene.fog = new THREE.Fog(0x0f172a, 180, 420);

  const oxCamera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 1, 600);
  oxCamera.position.set(0, 76, 92);
  oxCamera.lookAt(0, 0, 4);

  oxScene.add(new THREE.AmbientLight(0xffffff, 0.78));
  const oxDir = new THREE.DirectionalLight(0xfffbeb, 0.95);
  oxDir.position.set(50, 120, 60);
  oxDir.castShadow = true;
  oxScene.add(oxDir);

  function makePadTex(symbol, bg, border) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = border; ctx.lineWidth = 18; ctx.strokeRect(9, 9, 238, 238);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 165px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(symbol, 128, 138);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // O 발판 (왼쪽: x = -30), X 발판 (오른쪽: x = +30), 중앙 다리
  const padO = new THREE.Mesh(
    new THREE.BoxGeometry(50, 6, 70),
    new THREE.MeshToonMaterial({ map: makePadTex('O', '#2563eb', '#93c5fd') })
  );
  padO.position.set(-30, -3, 0);
  padO.receiveShadow = true;
  oxScene.add(padO);

  const padX = new THREE.Mesh(
    new THREE.BoxGeometry(50, 6, 70),
    new THREE.MeshToonMaterial({ map: makePadTex('X', '#dc2626', '#fca5a5') })
  );
  padX.position.set(30, -3, 0);
  padX.receiveShadow = true;
  oxScene.add(padX);

  const padMid = addOutlinedMesh(oxScene, new THREE.BoxGeometry(10, 6, 70), createToonMat('#facc15'), 0.25);
  padMid.position.set(0, -3, 0);

  // 아레나 3D 아바타 풀 & 폭발 파티클
  const oxAvatars = {}; // { nick: { mesh, x, z, y, vy, angle, moving, alive, cfgKey } }
  const oxParticles = [];
  const oxMyPos = { x: 0, z: 12, angle: 0, moving: false };
  let oxFallTriggeredRound = -1;

  function spawnOxExplosion(cx) {
    const geo = new THREE.BoxGeometry(2.6, 2.6, 2.6);
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xf97316 : 0xfef08a });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(cx + (Math.random() - 0.5) * 42, 4, (Math.random() - 0.5) * 55);
      oxScene.add(m);
      oxParticles.push({
        m,
        vx: (Math.random() - 0.5) * 1.4,
        vy: 1.0 + Math.random() * 1.8,
        vz: (Math.random() - 0.5) * 1.4,
        life: 1.0
      });
    }
  }

  function resetOxArena() {
    padO.position.set(-30, -3, 0); padO.rotation.set(0, 0, 0);
    padX.position.set(30, -3, 0); padX.rotation.set(0, 0, 0);
    oxMyPos.x = (Math.random() - 0.5) * 8;
    oxMyPos.z = (Math.random() - 0.5) * 24;
    oxMyPos.angle = 0;
    oxMyPos.moving = false;
    Object.values(oxAvatars).forEach(a => { a.y = 0; a.vy = 0; a.alive = true; a.mesh.rotation.x = 0; });
  }

  function clearOxAvatars() {
    Object.values(oxAvatars).forEach(a => oxScene.remove(a.mesh));
    Object.keys(oxAvatars).forEach(k => delete oxAvatars[k]);
    oxLabelsEl.innerHTML = '';
  }

  // =========================================================
  // 2. 방 목록 브라우저 & 방 생성/입장
  // =========================================================
  function showQuizView(view) {
    activeView = view;
    [elBrowser, elWaiting, elStage, elResult].forEach(el => el.classList.remove('active'));
    if (view === 'browser') elBrowser.classList.add('active');
    if (view === 'waiting') elWaiting.classList.add('active');
    if (view === 'playing') elStage.classList.add('active');
    if (view === 'result')  elResult.classList.add('active');
  }

  function openBrowser() {
    showQuizView('browser');
    if (roomsRef) off(roomsRef);
    roomsRef = ref(db, 'game2/quizRooms');
    onValue(roomsRef, snap => renderRoomList(snap.val() || {}));
  }

  function renderRoomList(rooms) {
    roomListEl.innerHTML = '';
    const entries = Object.entries(rooms).filter(([, r]) => r && r.meta && r.players && Object.keys(r.players).length > 0);
    if (entries.length === 0) {
      roomListEl.innerHTML = `<div class="empty-room-msg">열려 있는 퀴즈 방이 없습니다.<br>직접 방을 만들어 혼자 또는 친구들과 바로 시작해보세요!</div>`;
      return;
    }

    entries.forEach(([id, r]) => {
      const pCount = Object.keys(r.players || {}).length;
      const maxP = r.meta.maxPlayers || 6;
      const isPlaying = r.meta.status === 'playing';
      const card = document.createElement('div');
      card.className = 'room-card';
      card.innerHTML = `
        <div class="room-card-info">
          <div class="room-card-title">${escapeHtml(r.meta.title || '올랜덤 퀴즈방')}</div>
          <div class="room-card-sub">방장: ${escapeHtml(r.meta.host)} · ${r.meta.totalRounds || 5}라운드 · ${pCount}/${maxP}명</div>
        </div>
        <button class="room-join-btn ${isPlaying || pCount >= maxP ? 'disabled' : ''}" ${isPlaying || pCount >= maxP ? 'disabled' : ''}>
          ${isPlaying ? '진행 중' : (pCount >= maxP ? '만원' : '참가')}
        </button>
      `;
      if (!isPlaying && pCount < maxP) {
        card.querySelector('.room-join-btn').addEventListener('click', () => joinRoom(id));
      }
      roomListEl.appendChild(card);
    });
  }

  async function createRoom() {
    const nick = getNickname();
    const profile = getProfile();
    const titleInput = document.getElementById('input-room-title').value.trim();
    const rounds = Number(document.getElementById('select-room-rounds').value) || 5;
    const roomId = 'r_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

    const payload = {
      meta: {
        title: titleInput || `${nick}의 올랜덤 퀴즈방`,
        host: nick,
        status: 'waiting',
        maxPlayers: 6,
        totalRounds: rounds,
        matchId: Date.now(),
        createdAt: getServerNow()
      },
      players: {
        [nick]: {
          avatar: profile.avatar || { style: 'round', species: 'bear', color: '#ef4444' },
          ready: true,
          score: 0,
          correct: 0,
          x: 0, z: 10, angle: 0, moving: false,
          joinedAt: getServerNow()
        }
      }
    };
    await set(ref(db, `game2/quizRooms/${roomId}`), payload);
    await enterRoom(roomId);
  }

  async function joinRoom(roomId) {
    const nick = getNickname();
    const profile = getProfile();
    const snap = await get(ref(db, `game2/quizRooms/${roomId}`));
    if (!snap.exists()) return;
    const r = snap.val();
    if (r.meta?.status === 'playing' || Object.keys(r.players || {}).length >= (r.meta?.maxPlayers || 6)) return;

    await set(ref(db, `game2/quizRooms/${roomId}/players/${nick}`), {
      avatar: profile.avatar || { style: 'round', species: 'bear', color: '#3b82f6' },
      ready: false,
      score: 0,
      correct: 0,
      x: 0, z: 10, angle: 0, moving: false,
      joinedAt: getServerNow()
    });
    await enterRoom(roomId);
  }

  async function enterRoom(roomId) {
    if (roomsRef) { off(roomsRef); roomsRef = null; }
    currentRoomId = roomId;
    roomRef = ref(db, `game2/quizRooms/${roomId}`);
    seenChatIds.clear();
    recentBubbles = {};
    mySolvedRound = -1;
    myMcChoice = -1;
    oxFallTriggeredRound = -1;

    const nick = getNickname();
    onDisconnect(ref(db, `game2/quizRooms/${roomId}/players/${nick}`)).remove();

    onValue(roomRef, snap => {
      if (!snap.exists()) {
        cleanupRoomLocally();
        openBrowser();
        return;
      }
      roomData = snap.val();
      handleRoomSnapshot();
    });
  }

  async function leaveRoom(goLobby = false) {
    const nick = getNickname();
    if (currentRoomId) {
      const rId = currentRoomId;
      const players = roomData?.players || {};
      const others = Object.keys(players).filter(k => k !== nick);

      if (others.length === 0) {
        await remove(ref(db, `game2/quizRooms/${rId}`)).catch(() => {});
      } else {
        await remove(ref(db, `game2/quizRooms/${rId}/players/${nick}`)).catch(() => {});
        if (roomData?.meta?.host === nick) {
          await update(ref(db, `game2/quizRooms/${rId}/meta`), { host: others[0] }).catch(() => {});
          await update(ref(db, `game2/quizRooms/${rId}/players/${others[0]}`), { ready: true }).catch(() => {});
        }
      }
    }
    cleanupRoomLocally();
    if (goLobby) {
      showQuizView('none');
      onExitToLobby();
    } else {
      openBrowser();
    }
  }

  function cleanupRoomLocally() {
    if (roomRef) { off(roomRef); roomRef = null; }
    if (roomsRef) { off(roomsRef); roomsRef = null; }
    if (hostTimerId) { clearInterval(hostTimerId); hostTimerId = null; }
    if (oxSyncTimerId) { clearInterval(oxSyncTimerId); oxSyncTimerId = null; }
    currentRoomId = null;
    roomData = null;
    clearOxAvatars();
  }

  // =========================================================
  // 3. 방 상태 변화 처리 (대기실 / 게임 중 / 결과)
  // =========================================================
  function handleRoomSnapshot() {
    const nick = getNickname();
    const meta = roomData.meta || {};
    const players = roomData.players || {};
    const playerNames = Object.keys(players);

    // 방장 이탈 시 자동 승계
    if (playerNames.length > 0 && !players[meta.host] && playerNames[0] === nick) {
      update(ref(db, `game2/quizRooms/${currentRoomId}/meta`), { host: nick });
      update(ref(db, `game2/quizRooms/${currentRoomId}/players/${nick}`), { ready: true });
    }

    // 채팅 말풍선 갱신
    const chat = roomData.chat || {};
    Object.entries(chat).forEach(([cid, msg]) => {
      if (seenChatIds.has(cid)) return;
      seenChatIds.add(cid);
      recentBubbles[msg.nick] = {
        text: msg.text,
        correct: !!msg.correct,
        expireAt: Date.now() + 3200
      };
    });

    if (meta.status === 'waiting') {
      stopGameLoops();
      showQuizView('waiting');
      renderWaitingRoom();
    } else if (meta.status === 'playing') {
      showQuizView('playing');
      renderPlayingStage();
      ensureHostLoop();
      ensureOxSyncLoop();
    } else if (meta.status === 'finished') {
      stopGameLoops();
      showQuizView('result');
      renderResultScreen();
    }
  }

  function stopGameLoops() {
    if (hostTimerId) { clearInterval(hostTimerId); hostTimerId = null; }
    if (oxSyncTimerId) { clearInterval(oxSyncTimerId); oxSyncTimerId = null; }
  }

  function renderWaitingRoom() {
    const nick = getNickname();
    const meta = roomData.meta;
    const players = roomData.players || {};
    const isHost = meta.host === nick;
    const entries = Object.entries(players);
    const maxP = meta.maxPlayers || 6;

    waitTitleEl.textContent = meta.title;
    waitInfoEl.textContent = `${meta.totalRounds}라운드 올랜덤 · ${entries.length}/${maxP}명`;

    waitSlotsEl.innerHTML = '';
    for (let i = 0; i < maxP; i++) {
      const slot = document.createElement('div');
      if (entries[i]) {
        const [pNick, p] = entries[i];
        const pIsHost = pNick === meta.host;
        slot.className = 'wait-slot filled' + (p.ready || pIsHost ? ' ready' : '');
        slot.innerHTML = `
          <div class="wait-badge ${pIsHost ? 'host' : (p.ready ? 'ok' : 'wait')}">
            ${pIsHost ? '👑 방장' : (p.ready ? 'READY' : '대기중')}
          </div>
          <div class="wait-avatar-box">${renderAvatarSVG(p.avatar, p.ready || pIsHost ? 'happy' : 'idle')}</div>
          <div class="wait-nick">${escapeHtml(pNick)}</div>
        `;
      } else {
        slot.className = 'wait-slot empty';
        slot.innerHTML = `<span class="empty-plus">빈 자리</span>`;
      }
      waitSlotsEl.appendChild(slot);
    }

    const othersAllReady = entries.every(([pNick, p]) => pNick === meta.host || p.ready);
    if (isHost) {
      btnWaitStart.style.display = 'block';
      btnWaitReady.style.display = 'none';
      btnWaitStart.disabled = !othersAllReady;
      btnWaitStart.textContent = entries.length === 1
        ? '혼자 시작하기!'
        : (othersAllReady ? '모두 준비 완료! 게임 시작' : '다른 유저 READY 대기 중...');
    } else {
      btnWaitStart.style.display = 'none';
      btnWaitReady.style.display = 'block';
      const myReady = !!players[nick]?.ready;
      btnWaitReady.textContent = myReady ? '준비 취소' : '준비 완료 (READY)';
      btnWaitReady.classList.toggle('is-ready', myReady);
    }
  }

  // =========================================================
  // 4. 방장 주도 라운드 진행 엔진
  // =========================================================
  async function startMatch() {
    if (!roomData || roomData.meta.host !== getNickname()) return;
    const players = roomData.players || {};
    const updates = {};
    Object.keys(players).forEach(p => {
      updates[`players/${p}/score`] = 0;
      updates[`players/${p}/correct`] = 0;
    });
    updates['meta/status'] = 'playing';
    updates['meta/matchId'] = Date.now();
    updates['chat'] = null;
    updates['game'] = buildNextRoundState(1, [], players);
    await update(roomRef, updates);
  }

  function buildNextRoundState(roundIndex, usedIds, players) {
    const names = Object.keys(players || {});
    const isSolo = names.length <= 1;
    // 솔로일 때는 유저 캐치마인드 제외, 멀티일 때는 5종 전부 올랜덤
    const modes = isSolo
      ? ['ox', 'mc', 'subjective', 'ai_draw']
      : ['ox', 'mc', 'subjective', 'ai_draw', 'catchmind'];

    const mode = modes[Math.floor(Math.random() * modes.length)];
    const question = pickRandomQuestion(mode, usedIds);
    const nextUsed = [...usedIds, question.id];
    const drawer = mode === 'catchmind' ? names[(roundIndex - 1) % names.length] : '';

    return {
      roundIndex,
      mode,
      phase: 'intro',
      phaseEndAt: getServerNow() + 2300,
      phaseDuration: 2300,
      question,
      usedIds: nextUsed,
      drawer,
      solvedBy: {},
      mcChoices: {},
      drawStrokes: {}
    };
  }

  function ensureHostLoop() {
    if (hostTimerId) return;
    hostTimerId = setInterval(async () => {
      if (!roomData || !currentRoomId || roomData.meta.status !== 'playing') return;
      if (roomData.meta.host !== getNickname()) return;

      const g = roomData.game;
      if (!g) return;
      const now = getServerNow();
      const players = roomData.players || {};
      const playerCount = Object.keys(players).length;

      // 조기 종료 체크 (모든 대상자가 답을 맞히거나 선택 완료)
      if (g.phase === 'active') {
        const solvedCount = Object.keys(g.solvedBy || {}).length;
        const mcCount = Object.keys(g.mcChoices || {}).length;
        const targetGuessers = g.mode === 'catchmind' ? Math.max(1, playerCount - 1) : playerCount;

        if ((g.mode === 'mc' && mcCount >= playerCount) ||
            ((g.mode === 'subjective' || g.mode === 'ai_draw' || g.mode === 'catchmind') && solvedCount >= targetGuessers)) {
          await transitionToReveal(g, players);
          return;
        }
      }

      if (now < g.phaseEndAt) return;

      if (g.phase === 'intro') {
        const dur = MODE_META[g.mode]?.duration || 15000;
        await update(ref(db, `game2/quizRooms/${currentRoomId}/game`), {
          phase: 'active',
          phaseEndAt: now + dur,
          phaseDuration: dur
        });
      } else if (g.phase === 'active') {
        await transitionToReveal(g, players);
      } else if (g.phase === 'reveal') {
        const total = roomData.meta.totalRounds || 5;
        if (g.roundIndex >= total) {
          await update(ref(db, `game2/quizRooms/${currentRoomId}/meta`), { status: 'finished' });
        } else {
          const nextG = buildNextRoundState(g.roundIndex + 1, g.usedIds || [], players);
          await update(roomRef, { game: nextG, chat: null });
        }
      }
    }, 350);
  }

  async function transitionToReveal(g, players) {
    const updates = {};
    // 3D OX 판정: 왼쪽(x < -4) = O, 오른쪽(x > 4) = X, 중앙 = 오답(탈락)
    if (g.mode === 'ox') {
      const correctSide = g.question.answer;
      Object.entries(players).forEach(([pNick, p]) => {
        const picked = (p.x || 0) < -4 ? 'O' : ((p.x || 0) > 4 ? 'X' : 'NONE');
        if (picked === correctSide) {
          updates[`players/${pNick}/score`] = (p.score || 0) + 120;
          updates[`players/${pNick}/correct`] = (p.correct || 0) + 1;
          updates[`game/solvedBy/${pNick}`] = 120;
        }
      });
    } else if (g.mode === 'mc') {
      const ansIdx = g.question.answerIndex;
      const choices = g.mcChoices || {};
      Object.entries(choices).forEach(([pNick, ch]) => {
        if (ch && ch.idx === ansIdx) {
          const pts = 100 + Math.min(40, Math.round((ch.remMs || 0) / 350));
          const cur = players[pNick] || {};
          updates[`players/${pNick}/score`] = (cur.score || 0) + pts;
          updates[`players/${pNick}/correct`] = (cur.correct || 0) + 1;
          updates[`game/solvedBy/${pNick}`] = pts;
        }
      });
    }

    updates['game/phase'] = 'reveal';
    updates['game/phaseEndAt'] = getServerNow() + 4200;
    updates['game/phaseDuration'] = 4200;
    await update(roomRef, updates);
  }

  // =========================================================
  // 5. 플레이 화면 렌더링 (3D OX vs 2D 퀴즈/그림)
  // =========================================================
  let lastRenderedRound = -1;
  let lastRenderedPhase = '';

  function renderPlayingStage() {
    const nick = getNickname();
    const g = roomData.game;
    if (!g) return;

    const total = roomData.meta.totalRounds || 5;
    const meta = MODE_META[g.mode] || { label: g.mode, icon: '❓' };
    stageRoundEl.textContent = `R${g.roundIndex}/${total}`;
    stageModeEl.textContent = `${meta.icon} ${meta.label}`;

    // 라운드 전환 시 초기화
    if (g.roundIndex !== lastRenderedRound) {
      lastRenderedRound = g.roundIndex;
      mySolvedRound = -1;
      myMcChoice = -1;
      qInputEl.value = '';
      if (g.mode === 'ox') {
        resetOxArena();
        oxFallTriggeredRound = -1;
      }
    }

    const isOx = g.mode === 'ox';
    stageOxHud.style.display = isOx ? 'flex' : 'none';
    stage2dWrap.style.display = isOx ? 'none' : 'flex';

    if (isOx) {
      renderOxHud(g);
    } else {
      render2dStage(g, nick);
    }
    lastRenderedPhase = g.phase;
  }

  function renderOxHud(g) {
    if (g.phase === 'intro') {
      oxQuestionEl.textContent = `라운드 ${g.roundIndex}: ⭕ 3D OX 생존 퀴즈 준비!`;
      oxBannerEl.style.display = 'none';
    } else if (g.phase === 'active') {
      oxQuestionEl.textContent = `[${g.question.cat}] ${g.question.q}`;
      oxBannerEl.style.display = 'none';
    } else if (g.phase === 'reveal') {
      oxQuestionEl.textContent = `[${g.question.cat}] ${g.question.q}`;
      const ans = g.question.answer;
      oxBannerEl.style.display = 'block';
      oxBannerEl.innerHTML = `<b>정답은 ${ans}!</b><br><span>${escapeHtml(g.question.exp || '')}</span>`;
      if (oxFallTriggeredRound !== g.roundIndex) {
        oxFallTriggeredRound = g.roundIndex;
        spawnOxExplosion(ans === 'O' ? 30 : -30);
      }
    }
  }

  function render2dStage(g, nick) {
    const q = g.question;
    const isDrawer = g.mode === 'catchmind' && g.drawer === nick;
    const isDrawMode = g.mode === 'ai_draw' || g.mode === 'catchmind';

    qCatEl.textContent = q.cat || MODE_META[g.mode].label;
    qRevealEl.style.display = 'none';
    qMcWrap.style.display = 'none';
    qDrawWrap.style.display = 'none';
    qDrawTools.style.display = 'none';
    qInputBar.style.display = 'none';
    qHintEl.textContent = '';

    if (g.phase === 'intro') {
      qPromptEl.textContent = `${MODE_META[g.mode].icon} ${MODE_META[g.mode].label} 시작합니다!`;
    } else {
      if (g.mode === 'mc' || g.mode === 'subjective') {
        qPromptEl.textContent = q.q;
      } else if (g.mode === 'ai_draw') {
        qPromptEl.textContent = 'AI가 그리는 그림은 무엇일까요?';
      } else if (g.mode === 'catchmind') {
        qPromptEl.textContent = isDrawer
          ? `🎨 제시어: [ ${q.word} ] — 그림으로 설명하세요!`
          : `🎨 ${g.drawer}님이 그리는 그림을 맞혀보세요!`;
      }

      if (g.mode === 'mc') {
        qMcWrap.style.display = 'grid';
        qMcWrap.innerHTML = '';
        (q.options || []).forEach((opt, idx) => {
          const b = document.createElement('button');
          b.className = 'mc-opt-btn';
          if (myMcChoice === idx) b.classList.add('selected');
          if (g.phase === 'reveal') {
            if (idx === q.answerIndex) b.classList.add('correct');
            else if (myMcChoice === idx) b.classList.add('wrong');
          }
          b.textContent = `${idx + 1}. ${opt}`;
          b.disabled = g.phase !== 'active' || myMcChoice !== -1;
          b.addEventListener('click', () => submitMcChoice(idx));
          qMcWrap.appendChild(b);
        });
      }

      if (isDrawMode) {
        qDrawWrap.style.display = 'flex';
        if (isDrawer && g.phase === 'active') qDrawTools.style.display = 'flex';
        if (g.mode === 'catchmind') renderCatchmindCanvas(g.drawStrokes || {});
      }

      if ((g.mode === 'subjective' || g.mode === 'ai_draw' || (g.mode === 'catchmind' && !isDrawer)) && g.phase === 'active') {
        qInputBar.style.display = 'flex';
        const alreadySolved = !!(g.solvedBy && g.solvedBy[nick]);
        qInputEl.disabled = alreadySolved;
        qSendBtn.disabled = alreadySolved;
        qInputEl.placeholder = alreadySolved ? '정답을 맞혔습니다! 잠시 대기...' : '정답을 입력하세요...';
      }

      if (g.phase === 'reveal') {
        const answerLabel = q.answerText || q.answer || q.word || '';
        qRevealEl.style.display = 'block';
        qRevealEl.innerHTML = `정답: <b>${escapeHtml(answerLabel)}</b>`;
      }
    }

    render2dPlayerStrip(g);
  }

  function render2dPlayerStrip(g) {
    const players = roomData.players || {};
    const solvedBy = g.solvedBy || {};
    const mcChoices = g.mcChoices || {};
    const now = Date.now();
    qPlayersEl.innerHTML = '';

    Object.entries(players).forEach(([pNick, p]) => {
      const isSolved = !!solvedBy[pNick];
      let mood = 'idle';
      if (isSolved) mood = 'happy';
      else if (g.phase === 'reveal') mood = 'sad';

      const bubble = recentBubbles[pNick];
      const showBubble = bubble && bubble.expireAt > now;
      const lockedMc = g.mode === 'mc' && g.phase === 'active' && mcChoices[pNick];
      const isDrawer = g.mode === 'catchmind' && g.drawer === pNick;

      const card = document.createElement('div');
      card.className = 'q-p-card' + (isSolved ? ' solved' : '') + (isDrawer ? ' drawer' : '');
      card.innerHTML = `
        ${showBubble ? `<div class="q-bubble ${bubble.correct ? 'ok' : ''}">${escapeHtml(bubble.text)}</div>` : ''}
        ${isDrawer ? `<div class="q-mini-tag">🎨출제</div>` : (lockedMc ? `<div class="q-mini-tag">✔선택</div>` : '')}
        <div class="q-p-avatar">${renderAvatarSVG(p.avatar, mood)}</div>
        <div class="q-p-nick">${escapeHtml(pNick)}</div>
        <div class="q-p-score">${p.score || 0}점</div>
      `;
      qPlayersEl.appendChild(card);
    });
  }

  // =========================================================
  // 6. 정답 제출 (4지선다 / 주관식 / 그림 맞추기)
  // =========================================================
  async function submitMcChoice(idx) {
    if (!roomData || roomData.game?.phase !== 'active' || myMcChoice !== -1) return;
    myMcChoice = idx;
    const nick = getNickname();
    const remMs = Math.max(0, roomData.game.phaseEndAt - getServerNow());
    await set(ref(db, `game2/quizRooms/${currentRoomId}/game/mcChoices/${nick}`), { idx, remMs });
  }

  async function submitTextAnswer() {
    const text = qInputEl.value.trim();
    if (!text || !roomData || roomData.game?.phase !== 'active') return;
    const nick = getNickname();
    const g = roomData.game;
    if (g.solvedBy && g.solvedBy[nick]) return;
    qInputEl.value = '';

    const norm = normalizeAnswer(text);
    const aliases = (g.question.aliases || [g.question.answer || g.question.word]).map(normalizeAnswer);
    const isCorrect = aliases.includes(norm);

    if (isCorrect && mySolvedRound !== g.roundIndex) {
      mySolvedRound = g.roundIndex;
      const rankOrder = Object.keys(g.solvedBy || {}).length;
      const pts = Math.max(70, 150 - rankOrder * 30);
      const curPlayer = roomData.players[nick] || {};
      const updates = {
        [`game/solvedBy/${nick}`]: pts,
        [`players/${nick}/score`]: (curPlayer.score || 0) + pts,
        [`players/${nick}/correct`]: (curPlayer.correct || 0) + 1
      };
      // 캐치마인드 출제자도 첫 정답자가 나오면 보너스 획득
      if (g.mode === 'catchmind' && g.drawer && rankOrder === 0 && roomData.players[g.drawer]) {
        const dPlayer = roomData.players[g.drawer];
        updates[`players/${g.drawer}/score`] = (dPlayer.score || 0) + 100;
        updates[`players/${g.drawer}/correct`] = (dPlayer.correct || 0) + 1;
      }
      await update(roomRef, updates);
      await push(ref(db, `game2/quizRooms/${currentRoomId}/chat`), {
        nick, text: `정답! (+${pts}점)`, correct: true, ts: getServerNow()
      });
    } else {
      await push(ref(db, `game2/quizRooms/${currentRoomId}/chat`), {
        nick, text: text.slice(0, 18), correct: false, ts: getServerNow()
      });
    }
  }

  // =========================================================
  // 7. 캔버스 그리기 (AI 실시간 애니메이션 + 유저 캐치마인드 동기화)
  // =========================================================
  let drawColor = '#111827';
  let drawSize = 5;
  let isDrawing = false;
  let activeStrokePts = [];

  function clearCanvasWhite() {
    qCtx.fillStyle = '#ffffff';
    qCtx.fillRect(0, 0, qCanvas.width, qCanvas.height);
  }

  function renderCatchmindCanvas(strokesObj) {
    clearCanvasWhite();
    Object.values(strokesObj).forEach(st => {
      if (!st || !st.pts || st.pts.length < 2) return;
      qCtx.strokeStyle = st.color || '#111827';
      qCtx.lineWidth = st.size || 5;
      qCtx.lineCap = 'round';
      qCtx.lineJoin = 'round';
      qCtx.beginPath();
      st.pts.forEach(([nx, ny], i) => {
        const x = nx * qCanvas.width;
        const y = ny * qCanvas.height;
        if (i === 0) qCtx.moveTo(x, y); else qCtx.lineTo(x, y);
      });
      qCtx.stroke();
    });
  }

  function renderAiDrawingProgress(g) {
    const strokes = g.question?.strokes || [];
    const totalDur = g.phaseDuration || 24000;
    const elapsed = Math.max(0, totalDur - Math.max(0, g.phaseEndAt - getServerNow()));
    const progress = g.phase === 'reveal' ? 1 : Math.min(1, elapsed / (totalDur * 0.72));

    clearCanvasWhite();
    // 총 세그먼트 수 계산
    let totalSegs = 0;
    strokes.forEach(s => { totalSegs += Math.max(1, s.length - 1); });
    const drawLimit = progress * totalSegs;

    let drawn = 0;
    qCtx.strokeStyle = '#1e293b';
    qCtx.lineWidth = 6;
    qCtx.lineCap = 'round';
    qCtx.lineJoin = 'round';

    for (const s of strokes) {
      if (drawn >= drawLimit) break;
      qCtx.beginPath();
      for (let i = 0; i < s.length - 1; i++) {
        if (drawn >= drawLimit) break;
        const t = Math.min(1, drawLimit - drawn);
        const [x1, y1] = s[i];
        const [x2, y2] = s[i + 1];
        const px1 = (x1 / 100) * qCanvas.width;
        const py1 = (y1 / 100) * qCanvas.height;
        const px2 = ((x1 + (x2 - x1) * t) / 100) * qCanvas.width;
        const py2 = ((y1 + (y2 - y1) * t) / 100) * qCanvas.height;
        if (i === 0) qCtx.moveTo(px1, py1);
        qCtx.lineTo(px2, py2);
        drawn += 1;
      }
      qCtx.stroke();
    }
  }

  function getCanvasNormPos(e) {
    const rect = qCanvas.getBoundingClientRect();
    return [
      Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
    ];
  }

  qCanvas.addEventListener('pointerdown', e => {
    const g = roomData?.game;
    if (!g || g.mode !== 'catchmind' || g.phase !== 'active' || g.drawer !== getNickname()) return;
    e.preventDefault();
    qCanvas.setPointerCapture(e.pointerId);
    isDrawing = true;
    activeStrokePts = [getCanvasNormPos(e)];
  });

  qCanvas.addEventListener('pointermove', e => {
    if (!isDrawing) return;
    const pt = getCanvasNormPos(e);
    const prev = activeStrokePts[activeStrokePts.length - 1];
    if (Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) < 0.008) return;
    activeStrokePts.push(pt);

    // 로컬 즉시 미리보기 선 그리기
    qCtx.strokeStyle = drawColor;
    qCtx.lineWidth = drawSize;
    qCtx.lineCap = 'round';
    qCtx.beginPath();
    qCtx.moveTo(prev[0] * qCanvas.width, prev[1] * qCanvas.height);
    qCtx.lineTo(pt[0] * qCanvas.width, pt[1] * qCanvas.height);
    qCtx.stroke();
  });

  function finishStroke() {
    if (!isDrawing) return;
    isDrawing = false;
    if (activeStrokePts.length >= 2 && currentRoomId) {
      push(ref(db, `game2/quizRooms/${currentRoomId}/game/drawStrokes`), {
        color: drawColor,
        size: drawSize,
        pts: activeStrokePts.map(([x, y]) => [Number(x.toFixed(3)), Number(y.toFixed(3))])
      });
    }
    activeStrokePts = [];
  }
  qCanvas.addEventListener('pointerup', finishStroke);
  qCanvas.addEventListener('pointercancel', finishStroke);

  document.querySelectorAll('.draw-color-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.draw-color-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      drawColor = btn.dataset.color;
    });
  });
  document.getElementById('btn-draw-clear').addEventListener('click', () => {
    if (currentRoomId && roomData?.game?.drawer === getNickname()) {
      set(ref(db, `game2/quizRooms/${currentRoomId}/game/drawStrokes`), null);
    }
  });

  // =========================================================
  // 8. 3D OX 위치 동기화 & 매 프레임 틱
  // =========================================================
  function ensureOxSyncLoop() {
    if (oxSyncTimerId) return;
    oxSyncTimerId = setInterval(() => {
      if (activeView !== 'playing' || !roomData || roomData.game?.mode !== 'ox') return;
      const nick = getNickname();
      update(ref(db, `game2/quizRooms/${currentRoomId}/players/${nick}`), {
        x: Number(oxMyPos.x.toFixed(2)),
        z: Number(oxMyPos.z.toFixed(2)),
        angle: Number(oxMyPos.angle.toFixed(2)),
        moving: oxMyPos.moving
      });
    }, 65);
  }

  function tick(dt, timeSec) {
    if (activeView !== 'playing' || !roomData || !roomData.game) return;
    const g = roomData.game;
    const remMs = Math.max(0, g.phaseEndAt - getServerNow());
    const remSec = Math.ceil(remMs / 1000);
    stageTimerEl.textContent = g.phase === 'active' ? `⏱ ${remSec}초` : (g.phase === 'intro' ? '준비' : '정답 공개');

    // 진행도 기반 힌트 (AI 그림 / 캐치마인드)
    if ((g.mode === 'ai_draw' || g.mode === 'catchmind') && g.phase === 'active') {
      const ratio = 1 - remMs / (g.phaseDuration || 24000);
      if (ratio > 0.72) qHintEl.textContent = `💡 초성 힌트: ${g.question.hintChosung}`;
      else if (ratio > 0.45) qHintEl.textContent = `💡 글자 수: ${g.question.hintLen}`;
    }

    if (g.mode === 'ai_draw') {
      renderAiDrawingProgress(g);
      return;
    }

    if (g.mode !== 'ox') return;

    // --- 3D OX 아레나 업데이트 ---
    const step = Math.min(dt, 0.05) * 60;
    const nick = getNickname();
    const players = roomData.players || {};

    if (g.phase === 'active') {
      const inp = getMoveInput();
      const mag = Math.hypot(inp.moveX, inp.moveZ);
      if (mag > 0.08) {
        const nx = inp.moveX / Math.max(1, mag);
        const nz = inp.moveZ / Math.max(1, mag);
        oxMyPos.x = Math.max(-52, Math.min(52, oxMyPos.x + nx * 0.72 * step));
        oxMyPos.z = Math.max(-31, Math.min(31, oxMyPos.z + nz * 0.72 * step));
        oxMyPos.angle = Math.atan2(nx, nz);
        oxMyPos.moving = true;
      } else {
        oxMyPos.moving = false;
      }
    } else {
      oxMyPos.moving = false;
    }

    // 오답 발판 붕괴 연출
    if (g.phase === 'reveal') {
      const wrongPad = g.question.answer === 'O' ? padX : padO;
      wrongPad.position.y -= 0.75 * step;
      wrongPad.rotation.z += (g.question.answer === 'O' ? -0.025 : 0.025) * step;
    }

    // 플레이어 3D 아바타 동기화
    const activeNames = new Set(Object.keys(players));
    Object.keys(oxAvatars).forEach(k => {
      if (!activeNames.has(k)) {
        oxScene.remove(oxAvatars[k].mesh);
        delete oxAvatars[k];
      }
    });

    oxLabelsEl.innerHTML = '';
    Object.entries(players).forEach(([pNick, p]) => {
      const avCfg = p.avatar || { style: 'round', species: 'bear', color: '#3b82f6' };
      const cfgKey = `${avCfg.style}_${avCfg.species}_${avCfg.color}`;
      if (!oxAvatars[pNick] || oxAvatars[pNick].cfgKey !== cfgKey) {
        if (oxAvatars[pNick]) oxScene.remove(oxAvatars[pNick].mesh);
        const mesh = buildAvatarModel(avCfg);
        mesh.scale.setScalar(0.82);
        oxScene.add(mesh);
        oxAvatars[pNick] = { mesh, x: p.x || 0, z: p.z || 0, y: 0, vy: 0, angle: 0, moving: false, cfgKey };
      }

      const a = oxAvatars[pNick];
      if (pNick === nick) {
        a.x = oxMyPos.x; a.z = oxMyPos.z; a.angle = oxMyPos.angle; a.moving = oxMyPos.moving;
      } else {
        a.x += ((p.x || 0) - a.x) * Math.min(1, 0.22 * step);
        a.z += ((p.z || 0) - a.z) * Math.min(1, 0.22 * step);
        a.angle = p.angle || 0;
        a.moving = !!p.moving;
      }

      // 공개 페이즈에서 오답자 추락 / 정답자 점프 환호
      if (g.phase === 'reveal') {
        const solved = !!(g.solvedBy && g.solvedBy[pNick]);
        if (!solved) {
          a.vy -= 0.14 * step;
          a.y += a.vy * step;
          a.mesh.rotation.x += 0.12 * step;
        } else {
          a.y = Math.abs(Math.sin(timeSec * 9)) * 7;
        }
      } else {
        a.y = 0; a.vy = 0; a.mesh.rotation.x = 0;
      }

      a.mesh.position.set(a.x, a.y, a.z);
      a.mesh.rotation.y = a.angle;
      animateLimbs(a.mesh.userData, a.moving, timeSec);

      // 닉네임 투영
      const pos = new THREE.Vector3(a.x, a.y + 22, a.z);
      pos.project(oxCamera);
      if (pos.z < 1 && pos.z > -1) {
        const tag = document.createElement('div');
        tag.className = 'name-label' + (pNick === nick ? ' is-me' : '');
        tag.textContent = pNick;
        tag.style.left = `${(pos.x * 0.5 + 0.5) * window.innerWidth}px`;
        tag.style.top = `${(-pos.y * 0.5 + 0.5) * window.innerHeight}px`;
        oxLabelsEl.appendChild(tag);
      }
    });

    // 폭발 파티클
    for (let i = oxParticles.length - 1; i >= 0; i--) {
      const p = oxParticles[i];
      p.life -= 0.025 * step;
      p.m.position.x += p.vx * step;
      p.m.position.y += p.vy * step;
      p.m.position.z += p.vz * step;
      p.vy -= 0.09 * step;
      p.m.rotation.x += 0.15 * step;
      if (p.life <= 0) { oxScene.remove(p.m); p.m.material.dispose(); oxParticles.splice(i, 1); }
    }

    renderer.render(oxScene, oxCamera);
  }

  // =========================================================
  // 9. 최종 결과 & 코인 정산
  // =========================================================
  async function renderResultScreen() {
    const nick = getNickname();
    const meta = roomData.meta || {};
    const players = roomData.players || {};
    const ranked = Object.entries(players).sort((a, b) => (b[1].score || 0) - (a[1].score || 0));

    resultListEl.innerHTML = '';
    ranked.forEach(([pNick, p], idx) => {
      const row = document.createElement('div');
      row.className = 'res-row' + (pNick === nick ? ' is-me' : '');
      const medal = idx === 0 ? '🥇' : (idx === 1 ? '🥈' : (idx === 2 ? '🥉' : `${idx + 1}위`));
      row.innerHTML = `
        <span class="res-rank">${medal}</span>
        <div class="res-avatar">${renderAvatarSVG(p.avatar, idx === 0 ? 'happy' : 'idle')}</div>
        <span class="res-nick">${escapeHtml(pNick)}</span>
        <span class="res-score">${p.score || 0}점 (${p.correct || 0}정답)</span>
      `;
      resultListEl.appendChild(row);
    });

    const myRank = ranked.findIndex(([n]) => n === nick);
    const myData = players[nick] || { score: 0, correct: 0 };
    const rankBonus = myRank === 0 ? 80 : (myRank === 1 ? 45 : 20);
    const earnedCoins = Math.max(30, Math.round((myData.score || 0) * 0.45) + rankBonus);
    resultCoinEl.textContent = `+${earnedCoins.toLocaleString()} 코인 획득!`;

    const matchKey = `${currentRoomId}_${meta.matchId}`;
    if (rewardedMatchKey !== matchKey) {
      rewardedMatchKey = matchKey;
      const totalRounds = meta.totalRounds || 5;
      const isWin = ranked.length > 1 ? myRank === 0 : (myData.correct || 0) >= Math.ceil(totalRounds * 0.6);
      const updated = await saveQuizResult(nick, getProfile(), {
        coins: earnedCoins,
        solved: totalRounds,
        correct: myData.correct || 0,
        isWin
      });
      onProfileUpdated(updated);
    }

    const btnAgain = document.getElementById('btn-result-again');
    btnAgain.style.display = meta.host === nick ? 'block' : 'none';
  }

  // =========================================================
  // 10. UI 이벤트 바인딩
  // =========================================================
  document.getElementById('btn-quiz-back-lobby').addEventListener('click', () => {
    cleanupRoomLocally();
    showQuizView('none');
    onExitToLobby();
  });
  document.getElementById('btn-create-room').addEventListener('click', createRoom);
  document.getElementById('btn-wait-leave').addEventListener('click', () => leaveRoom(false));
  document.getElementById('btn-stage-leave').addEventListener('click', () => leaveRoom(false));
  document.getElementById('btn-result-lobby').addEventListener('click', () => leaveRoom(true));

  document.getElementById('btn-result-again').addEventListener('click', async () => {
    if (!roomData || roomData.meta.host !== getNickname()) return;
    await update(ref(db, `game2/quizRooms/${currentRoomId}/meta`), { status: 'waiting' });
  });

  btnWaitStart.addEventListener('click', startMatch);
  btnWaitReady.addEventListener('click', async () => {
    const nick = getNickname();
    if (!roomData || !currentRoomId) return;
    const cur = !!roomData.players?.[nick]?.ready;
    await update(ref(db, `game2/quizRooms/${currentRoomId}/players/${nick}`), { ready: !cur });
  });

  qSendBtn.addEventListener('click', submitTextAnswer);
  qInputEl.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); submitTextAnswer(); }
  });

  function handleResize(w, h) {
    const aspect = w / h;
    oxCamera.aspect = aspect;
    oxCamera.fov = aspect < 1 ? Math.min(78, 52 / Math.pow(aspect, 0.5)) : 52;
    oxCamera.position.set(0, aspect < 1 ? 88 : 74, aspect < 1 ? 105 : 90);
    oxCamera.lookAt(0, 0, 2);
    oxCamera.updateProjectionMatrix();
  }
  handleResize(window.innerWidth, window.innerHeight);

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
  }

  return {
    openBrowser,
    leaveRoom,
    tick,
    handleResize,
    isOxActive: () => activeView === 'playing' && roomData?.game?.mode === 'ox'
  };
}
