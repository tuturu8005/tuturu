(function (global) {
  'use strict';

  const KEY_SUCCESS = 'game5_coop_delivery_success';
  const KEY_BEST_SCORE = 'game5_coop_delivery_best_score';
  const KEY_PROFILE = 'game5_coop_delivery_profile';
  const ASSETS = global.CoopAssets;

  function readInt(key) {
    try {
      const n = parseInt(localStorage.getItem(key), 10);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    } catch (e) { return 0; }
  }

  function writeInt(key, val) {
    try { localStorage.setItem(key, String(Math.floor(val))); } catch (e) {}
  }

  function loadProfile() {
    const names = ['열정배달', '진지배달', '패닉배달', '허당배달'];
    const av = Math.floor(Math.random() * 4);
    const fallback = { name: names[av] + String(Math.floor(10 + Math.random() * 89)), avatar: av };
    try {
      const raw = JSON.parse(localStorage.getItem(KEY_PROFILE) || 'null');
      if (raw && typeof raw.name === 'string') {
        return { name: global.CoopNet.sanitizeName(raw.name), avatar: Math.abs(Number(raw.avatar) || 0) % 4 };
      }
    } catch (e) {}
    return fallback;
  }

  function saveProfile(p) {
    try { localStorage.setItem(KEY_PROFILE, JSON.stringify(p)); } catch (e) {}
  }

  function createUI() {
    const el = {
      logoImg: document.getElementById('title-logo'),
      distBar: document.getElementById('hud-dist-bar'),
      distText: document.getElementById('hud-dist-text'),
      timerText: document.getElementById('hud-timer'),
      cargoText: document.getElementById('hud-cargo'),
      billText: document.getElementById('hud-bill'),
      soundBtn: document.getElementById('btn-sound'),
      ticker: document.getElementById('chaos-ticker'),
      countdown: document.getElementById('countdown-banner'),
      tapGuide: document.getElementById('tap-guide'),
      shoutBar: document.getElementById('shout-bar'),

      menuModal: document.getElementById('menu-modal'),
      nickInput: document.getElementById('input-nick'),
      avatarPicker: document.getElementById('avatar-picker'),
      statSuccess: document.getElementById('menu-success'),
      statBest: document.getElementById('menu-best-score'),
      netBadge: document.getElementById('net-mode-badge'),
      codeInput: document.getElementById('input-room-code'),
      menuErr: document.getElementById('menu-error'),

      roomModal: document.getElementById('room-modal'),
      roomCode: document.getElementById('room-code-disp'),
      roomStatus: document.getElementById('room-status-pill'),
      roomNote: document.getElementById('room-transport-note'),
      roomPlayers: document.getElementById('room-players-list'),
      btnRoomStart: document.getElementById('btn-room-start'),
      roomWaitMsg: document.getElementById('room-wait-msg'),

      resultModal: document.getElementById('result-modal'),
      resultTitle: document.getElementById('result-title'),
      resultSub: document.getElementById('result-sub'),
      resultScore: document.getElementById('result-score-val'),
      awardRow: document.getElementById('award-row'),
      receiptList: document.getElementById('receipt-list'),
      receiptTotal: document.getElementById('receipt-total'),
      btnRematch: document.getElementById('btn-rematch'),

      fbModal: document.getElementById('fb-modal'),
      fbInput: document.getElementById('input-fb-json'),
      fbMsg: document.getElementById('fb-msg')
    };

    let totalSuccess = readInt(KEY_SUCCESS);
    let bestScore = readInt(KEY_BEST_SCORE);
    let profile = loadProfile();
    let tickerTimer = null;

    el.logoImg.src = ASSETS.logoUri;
    el.nickInput.value = profile.name;

    function buildAvatarPicker() {
      el.avatarPicker.innerHTML = '';
      ASSETS.avatars.forEach(function (av) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'avatar-opt' + (av.id === profile.avatar ? ' active' : '');
        const img = document.createElement('img');
        img.src = av.uri;
        img.alt = av.label;
        btn.appendChild(img);
        btn.addEventListener('click', function () {
          profile.avatar = av.id;
          saveProfile(profile);
          buildAvatarPicker();
        });
        el.avatarPicker.appendChild(btn);
      });
    }

    function syncProfile() {
      profile.name = global.CoopNet.sanitizeName(el.nickInput.value);
      el.nickInput.value = profile.name;
      saveProfile(profile);
      return profile;
    }

    function updateMenuStats(hasFirebase) {
      el.statSuccess.textContent = totalSuccess + '회';
      el.statBest.textContent = bestScore.toLocaleString() + '점';
      el.netBadge.textContent = hasFirebase
        ? '🟢 Firebase 익명인증·RTDB 활성화'
        : '🟡 AI 협동 / 로컬 멀티 (Firebase 설정 가능)';
    }

    function updateHUD(dist, timeLeft, aliveCargo, totalCargo, bill) {
      const pct = Math.min(100, Math.round(dist));
      el.distBar.style.width = pct + '%';
      el.distText.textContent = pct + '%';
      el.timerText.textContent = Math.max(0, Math.ceil(timeLeft)) + 's';
      el.timerText.classList.toggle('urgent', timeLeft > 0 && timeLeft <= 10);
      el.cargoText.textContent = aliveCargo + '/' + totalCargo;
      el.billText.textContent = bill.toLocaleString() + '원';
    }

    function showTicker(text, isDanger) {
      el.ticker.textContent = text;
      el.ticker.classList.toggle('danger', Boolean(isDanger));
      el.ticker.classList.add('show');
      clearTimeout(tickerTimer);
      tickerTimer = setTimeout(function () { el.ticker.classList.remove('show'); }, 2200);
    }

    function renderLobby(room, players, myId, isHost, transport) {
      const meta = room.meta || {};
      el.roomCode.textContent = meta.code || '----';
      const st = meta.status || 'waiting';
      el.roomStatus.textContent = st === 'waiting' ? '상태: WAITING (입장 가능)' : '상태: ' + st.toUpperCase();
      el.roomNote.textContent = transport === 'firebase'
        ? 'Firebase 익명인증 방 (최대 4인 · 이탈 시 방장 자동 승계)'
        : '로컬 멀티 방 · 같은 브라우저 새 탭에서 코드 입력해 협동 테스트 가능';
      el.roomPlayers.innerHTML = '';
      players.forEach(function (p) {
        const row = document.createElement('div');
        row.className = 'lobby-row';
        const img = document.createElement('img');
        img.src = ASSETS.getAvatarUri(p.avatar);
        img.alt = p.name;
        const nm = document.createElement('span');
        nm.className = 'lobby-name';
        const crown = p.id === meta.hostId ? '👑 ' : '';
        nm.textContent = crown + p.name + (p.id === myId ? ' (나)' : '');
        const sideTag = document.createElement('span');
        sideTag.className = 'side-pill ' + (p.side === 'L' ? 'left' : 'right');
        sideTag.textContent = p.side === 'L' ? '⬅️ 왼쪽' : '➡️ 오른쪽';
        row.appendChild(img);
        row.appendChild(nm);
        row.appendChild(sideTag);
        el.roomPlayers.appendChild(row);
      });
      el.btnRoomStart.classList.toggle('hidden', !isHost);
      el.roomWaitMsg.classList.toggle('hidden', isHost);
    }

    function showResult(world, endReason, isHost, isRoomMode) {
      const aliveCount = world.items.filter(function (i) { return i.alive; }).length;
      if (world.success) {
        totalSuccess += 1;
        writeInt(KEY_SUCCESS, totalSuccess);
      }
      if (world.score > bestScore) {
        bestScore = world.score;
        writeInt(KEY_BEST_SCORE, bestScore);
      }

      if (world.success && world.damageCost === 0) {
        el.resultTitle.textContent = '✨ 전설의 완벽 배달 성공!';
        el.resultSub.textContent = '기적처럼 하나도 안 깼습니다! 환상의 호흡!';
      } else if (world.success) {
        el.resultTitle.textContent = '🎉 아슬아슬 반파 배달 성공!';
        el.resultSub.textContent = '화물 ' + aliveCount + '개만 살아남아 도착했습니다...';
      } else {
        el.resultTitle.textContent = '💀 역대급 배달 대참사!';
        el.resultSub.textContent = (endReason || world.endReason || '배달 실패') + ' (도착률 ' + Math.round(world.distance) + '%)';
      }

      el.resultScore.textContent = (world.score || 0).toLocaleString() + '점';

      const stats = Object.keys(world.blameStats || {}).map(function (k) { return world.blameStats[k]; });
      el.awardRow.innerHTML = '';
      if (stats.length > 0) {
        const troll = stats.slice().sort(function (a, b) { return b.chaos - a.chaos; })[0];
        const angel = stats.slice().sort(function (a, b) { return b.steady - a.steady; })[0];
        [
          { badge: '🤡 오늘의 트롤', name: troll.name, cls: 'troll' },
          { badge: '😇 유일한 정상인', name: angel.name, cls: 'angel' }
        ].forEach(function (c) {
          const box = document.createElement('div');
          box.className = 'award-card ' + c.cls;
          const b = document.createElement('span');
          b.className = 'award-badge';
          b.textContent = c.badge;
          const n = document.createElement('strong');
          n.textContent = c.name;
          box.appendChild(b);
          box.appendChild(n);
          el.awardRow.appendChild(box);
        });
      }

      el.receiptList.innerHTML = '';
      if (!world.receipt || world.receipt.length === 0) {
        const cleanRow = document.createElement('div');
        cleanRow.className = 'receipt-item';
        cleanRow.textContent = '파손 품목 없음 (배상금 0원!)';
        el.receiptList.appendChild(cleanRow);
      } else {
        world.receipt.forEach(function (r) {
          const row = document.createElement('div');
          row.className = 'receipt-item';
          const left = document.createElement('span');
          left.textContent = r.name + ' (' + r.dropMsg + ')';
          const right = document.createElement('strong');
          right.textContent = '-' + r.price.toLocaleString() + '원';
          row.appendChild(left);
          row.appendChild(right);
          el.receiptList.appendChild(row);
        });
      }
      el.receiptTotal.textContent = (world.damageCost || 0).toLocaleString() + '원';
      el.btnRematch.textContent = isRoomMode && !isHost ? '⏳ 방장 재시작 대기' : '🔄 다시 배달 도전!';
      el.btnRematch.disabled = Boolean(isRoomMode && !isHost);
      el.resultModal.classList.remove('hidden');
    }

    buildAvatarPicker();

    return {
      el: el,
      syncProfile: syncProfile,
      updateMenuStats: updateMenuStats,
      updateSoundIcon: function (m) { el.soundBtn.textContent = m ? '🔇' : '🔊'; },
      updateHUD: updateHUD,
      showTicker: showTicker,
      renderLobby: renderLobby,
      showResult: showResult,
      setCountdown: function (txt) {
        el.countdown.textContent = txt;
        el.countdown.classList.toggle('hidden', !txt);
      },
      setGuideVisible: function (vis) { el.tapGuide.classList.toggle('hidden', !vis); },
      setMenuError: function (msg) { el.menuErr.textContent = msg || ''; },
      showScreen: function (scr) {
        el.menuModal.classList.toggle('hidden', scr !== 'menu');
        el.roomModal.classList.toggle('hidden', scr !== 'room');
        el.resultModal.classList.toggle('hidden', scr !== 'result');
      }
    };
  }

  global.CoopUI = { create: createUI };
})(window);
