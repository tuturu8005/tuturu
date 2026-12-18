(function (global) {
  'use strict';

  function bindControls(app) {
    const AudioFX = global.CoopAudio;
    const ui = app.ui;
    const canvas = app.canvas;

    function startHold(e) {
      if (e) e.preventDefault();
      AudioFX.unlock();
      app.setHolding(true);
    }

    function endHold() {
      app.setHolding(false);
    }

    canvas.addEventListener('pointerdown', function (e) {
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      }
      startHold(e);
    });
    canvas.addEventListener('pointerup', endHold);
    canvas.addEventListener('pointercancel', endHold);
    canvas.addEventListener('lostpointercapture', endHold);

    window.addEventListener('keydown', function (e) {
      if (e.code === 'Space' && !e.repeat && app.isPlaying()) {
        e.preventDefault();
        startHold(null);
      }
    });
    window.addEventListener('keyup', function (e) {
      if (e.code === 'Space') endHold();
    });

    document.getElementById('btn-ai-2p').addEventListener('click', function () {
      AudioFX.unlock();
      app.startAI(1);
    });
    document.getElementById('btn-ai-4p').addEventListener('click', function () {
      AudioFX.unlock();
      app.startAI(3);
    });
    document.getElementById('btn-create-room').addEventListener('click', function () {
      AudioFX.unlock();
      app.createRoom();
    });
    document.getElementById('btn-join-room').addEventListener('click', function () {
      AudioFX.unlock();
      app.joinRoom(ui.el.codeInput.value);
    });
    document.getElementById('btn-room-start').addEventListener('click', function () {
      AudioFX.unlock();
      app.startRoomMatch();
    });

    document.getElementById('btn-room-leave').addEventListener('click', app.goMenu);
    document.getElementById('btn-home').addEventListener('click', app.goMenu);
    document.getElementById('btn-back-menu').addEventListener('click', app.goMenu);
    document.getElementById('btn-rematch').addEventListener('click', function () {
      AudioFX.unlock();
      app.rematch();
    });
    document.getElementById('btn-sound').addEventListener('click', function () {
      ui.updateSoundIcon(AudioFX.toggleMute());
    });

    ui.el.shoutBar.querySelectorAll('.shout-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        AudioFX.unlock();
        app.sendShout(btn.dataset.shout || '😱 어어어!');
      });
    });

    document.getElementById('btn-open-fb').addEventListener('click', function () {
      const existing = global.CoopConfig.getConfig();
      ui.el.fbInput.value = existing ? JSON.stringify(existing, null, 2) : '';
      ui.el.fbMsg.textContent = '';
      ui.el.fbModal.classList.remove('hidden');
    });
    document.getElementById('btn-fb-close').addEventListener('click', function () {
      ui.el.fbModal.classList.add('hidden');
    });
    document.getElementById('btn-fb-save').addEventListener('click', function () {
      const parsed = global.CoopConfig.parseConfigInput(ui.el.fbInput.value);
      if (parsed.error) {
        ui.el.fbMsg.textContent = parsed.error;
        return;
      }
      global.CoopConfig.saveConfig(parsed.config);
      app.refreshNetBadge();
      ui.el.fbModal.classList.add('hidden');
      ui.showTicker(parsed.config ? 'Firebase 익명인증·RTDB 설정 완료!' : '로컬 멀티 모드로 전환됨', false);
    });
  }

  global.CoopControls = { bind: bindControls };
})(window);
