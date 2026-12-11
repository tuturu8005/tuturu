import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

// 가벼운 Web Audio 효과음 엔진
function createSfx() {
  let ctx = null;
  const ac = () => {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  };
  return {
    play(type = "click") {
      try {
        const c = ac(), t = c.currentTime;
        const o = c.createOscillator(), g = c.createGain();
        if (type === "click") {
          o.type = "triangle";
          o.frequency.setValueAtTime(520, t);
          o.frequency.exponentialRampToValueAtTime(190, t + 0.055);
          g.gain.setValueAtTime(0.11, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
          o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.07);
        } else if (type === "beep") {
          o.type = "sine";
          o.frequency.setValueAtTime(880, t);
          o.frequency.setValueAtTime(1180, t + 0.06);
          g.gain.setValueAtTime(0.09, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
          o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.16);
        } else if (type === "slide") {
          o.type = "sawtooth";
          o.frequency.setValueAtTime(125, t);
          o.frequency.linearRampToValueAtTime(92, t + 0.24);
          g.gain.setValueAtTime(0.055, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
          o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.28);
        } else if (type === "motor") {
          o.type = "sine";
          o.frequency.setValueAtTime(155, t);
          o.frequency.linearRampToValueAtTime(165, t + 0.22);
          g.gain.setValueAtTime(0.045, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
          o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.26);
        }
      } catch (_) {}
    }
  };
}

// 7단계 무한 순환 전동 커튼 채널 정의 (실측 규칙 그대로: 1 -> 2 -> 3 -> 4 -> 12 -> 34 -> 1234)
const CURTAIN_CHANNELS = [
  { code: "1",    dots: [1],          desc: "CH 1 · 메인룸 겉커튼 (샴페인 베이지 암막)" },
  { code: "2",    dots: [2],          desc: "CH 2 · 메인룸 속커튼 (반투명 흰색 쉬어)" },
  { code: "3",    dots: [3],          desc: "CH 3 · 침실 겉커튼 (ZONE 2 · 다음 단계)" },
  { code: "4",    dots: [4],          desc: "CH 4 · 침실 속커튼 (ZONE 2 · 다음 단계)" },
  { code: "12",   dots: [1, 2],       desc: "CH 1+2 · 메인룸 이중 커튼 전체" },
  { code: "34",   dots: [3, 4],       desc: "CH 3+4 · 침실 이중 커튼 전체 (ZONE 2)" },
  { code: "1234", dots: [1, 2, 3, 4], desc: "CH 1+2+3+4 · 3416호 전체 커튼 동시 제어" }
];

export function createInteractionManager({
  camera,
  shell,
  core,
  lights,
  showToast
}) {
  const sfx = createSfx();
  const raycaster = new THREE.Raycaster();
  const centerNDC = new THREE.Vector2(0, 0);
  const targets = [];
  let hovered = null;

  // 조명 회로 상태 (호텔 2800K 웜화이트)
  const lightState = {
    topBtn: true,    // 샹들리에 + 대리석 하부장 2구 스포트라이트
    bottomBtn: true, // 메인룸 우물천장 ①·② 주광원
    slitLight: true, // 침실 ROOM 연동 — 대리석 위 천장 5cm 틈빛
    swLamp: true     // 남서 크리스탈 플로어 램프
  };

  // 커튼 채널 상태
  let chIdx = 0;

  // RB-Y1 패널 버튼 상태
  const rbyState = { rpc: false, upc: true, hotspot: false, alarm: false };

  function register(object3d, meta) {
    object3d.traverse((child) => {
      if (child.isMesh) {
        child.userData.interactable = meta;
        targets.push(child);
      }
    });
  }

  function applyLighting() {
    // 1. 입구 아래 버튼: 우물천장 ①·② 메인 간접등
    const mainOn = lightState.bottomBtn;
    shell.coveEmissiveMat.emissiveIntensity = mainOn ? 1.55 : 0.0;
    shell.cofferUpperMat.emissiveIntensity = mainOn ? 0.24 : 0.0;
    shell.downlightBulbMat.emissiveIntensity = mainOn ? 1.1 : 0.0;
    lights.coffer1.intensity = mainOn ? 1.65 : 0.0;
    lights.coffer2.intensity = mainOn ? 1.75 : 0.0;

    // 2. 입구 위 버튼: 샹들리에 + 대리석 붙박이장 2구 스포트라이트
    const topOn = lightState.topBtn;
    shell.chandBulbMat.emissiveIntensity = topOn ? 1.9 : 0.0;
    shell.plumShadeMat.emissiveIntensity = topOn ? 0.55 : 0.0;
    shell.alcoveSpotMat.emissiveIntensity = topOn ? 1.8 : 0.0;
    lights.chandelier.intensity = topOn ? 1.25 : 0.0;
    lights.alcoveSpot.intensity = topOn ? 0.85 : 0.0;

    // 3. 침실 ROOM 연동: 대리석 위 천장 5cm 숨겨진 틈빛
    const slitOn = lightState.slitLight;
    shell.slitEmissiveMat.emissiveIntensity = slitOn ? 1.7 : 0.0;
    lights.slitGlow.intensity = slitOn ? 0.55 : 0.0;

    // 4. 남서 크리스탈 플로어 램프
    const lampOn = lightState.swLamp;
    core.lampShadeMat.emissiveIntensity = lampOn ? 0.95 : 0.0;
    lights.swLamp.intensity = lampOn ? 0.85 : 0.0;

    // 5. 전체 환경광(웜화이트 실내 + 커튼 개방도에 따른 블루아워 창빛 보정)
    const winFactor = 0.08 + shell.curtainSystem.blackoutOpen * (0.45 + shell.curtainSystem.sheerOpen * 0.47);
    lights.windowBlue1.intensity = 1.15 * winFactor;
    lights.windowBlue2.intensity = 1.35 * winFactor;

    const warmSum = (mainOn ? 0.52 : 0) + (topOn ? 0.24 : 0) + (slitOn ? 0.08 : 0) + (lampOn ? 0.12 : 0);
    lights.hemi.intensity = 0.26 + warmSum * 0.58 + winFactor * 0.22;

    // 조명 모달 버튼 동기화
    syncLightModalUI();
  }

  function syncLightModalUI() {
    const map = [
      ["sw-top", lightState.topBtn],
      ["sw-bottom", lightState.bottomBtn],
      ["sw-slit", lightState.slitLight],
      ["sw-lamp", lightState.swLamp]
    ];
    map.forEach(([id, isOn]) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.toggle("on", isOn);
      el.textContent = isOn ? "ON" : "OFF";
    });
  }

  function toggleTopLight() {
    lightState.topBtn = !lightState.topBtn;
    applyLighting();
    return {
      sfx: "click",
      toast: lightState.topBtn
        ? "💡 입구 위 버튼 ON: 샹들리에 & 붙박이장 2구 점등"
        : "🌑 입구 위 버튼 OFF: 샹들리에 & 붙박이장 2구 소등"
    };
  }

  function toggleBottomLight() {
    lightState.bottomBtn = !lightState.bottomBtn;
    applyLighting();
    return {
      sfx: "click",
      toast: lightState.bottomBtn
        ? "💡 입구 아래 버튼 ON: 우물천장 ①·② 메인등 점등"
        : "🌑 입구 아래 버튼 OFF: 우물천장 ①·② 메인등 소등"
    };
  }

  function syncCurtainUI() {
    const cur = CURTAIN_CHANNELS[chIdx];
    document.querySelectorAll(".lcd-dot").forEach((dot) => {
      const n = Number(dot.dataset.ch);
      dot.classList.toggle("on", cur.dots.includes(n));
    });
    const descEl = document.getElementById("curtain-ch-desc");
    if (descEl) descEl.textContent = cur.desc;
    const stEl = document.getElementById("curtain-status-line");
    if (stEl) {
      const bo = Math.round(shell.curtainSystem.blackoutOpen * 100);
      const sh = Math.round(shell.curtainSystem.sheerOpen * 100);
      stEl.textContent = `메인 겉커튼: ${bo}% 열림 · 속커튼: ${sh}% 열림`;
    }
  }

  function commandCurtain(cmd) {
    const cur = CURTAIN_CHANNELS[chIdx];
    const cs = shell.curtainSystem;
    if (cmd === "stop") {
      cs.blackoutTarget = cs.blackoutOpen;
      cs.sheerTarget = cs.sheerOpen;
      sfx.play("click");
      showToast("🪟 전동 커튼 정지");
      return;
    }
    const targetVal = cmd === "open" ? 1.0 : 0.0;
    const affects1 = cur.dots.includes(1);
    const affects2 = cur.dots.includes(2);
    if (!affects1 && !affects2) {
      sfx.play("click");
      showToast(`🪟 ${cur.code}번 채널은 침실(ZONE 2 · 다음 단계) 전용 커튼입니다.`);
      return;
    }
    if (affects1) cs.blackoutTarget = targetVal;
    if (affects2) cs.sheerTarget = targetVal;
    sfx.play("motor");
    showToast(
      cmd === "open"
        ? `🪟 [${cur.code}] 커튼 열기 작동 중...`
        : `🪟 [${cur.code}] 커튼 닫기 작동 중... (겉커튼은 중앙에 미세한 푸른 틈 유지)`
    );
  }

  // 모달 UI 이벤트 연결
  function bindUI(props) {
    // 커튼 리모컨
    const btnCh = document.getElementById("btn-curtain-ch");
    if (btnCh) {
      btnCh.onclick = () => {
        chIdx = (chIdx + 1) % CURTAIN_CHANNELS.length;
        sfx.play("click");
        syncCurtainUI();
      };
    }
    const btnOpen = document.getElementById("btn-curtain-open");
    if (btnOpen) btnOpen.onclick = () => commandCurtain("open");
    const btnClose = document.getElementById("btn-curtain-close");
    if (btnClose) btnClose.onclick = () => commandCurtain("close");
    const btnStop = document.getElementById("btn-curtain-stop");
    if (btnStop) btnStop.onclick = () => commandCurtain("stop");

    // 조명 제어판
    const swTop = document.getElementById("sw-top");
    if (swTop) swTop.onclick = () => { const r = toggleTopLight(); sfx.play(r.sfx); showToast(r.toast); };
    const swBot = document.getElementById("sw-bottom");
    if (swBot) swBot.onclick = () => { const r = toggleBottomLight(); sfx.play(r.sfx); showToast(r.toast); };
    const swSlit = document.getElementById("sw-slit");
    if (swSlit) {
      swSlit.onclick = () => {
        lightState.slitLight = !lightState.slitLight;
        applyLighting();
        sfx.play("click");
        showToast(lightState.slitLight ? "✨ 대리석 위 천장 5cm 숨겨진 틈빛 ON" : "🌑 천장 5cm 틈빛 OFF");
      };
    }
    const swLamp = document.getElementById("sw-lamp");
    if (swLamp) {
      swLamp.onclick = () => {
        lightState.swLamp = !lightState.swLamp;
        applyLighting();
        sfx.play("click");
        showToast(lightState.swLamp ? "💡 남서 크리스탈 램프 ON" : "🌑 남서 크리스탈 램프 OFF");
      };
    }
    const btnAllOn = document.getElementById("btn-lights-all-on");
    if (btnAllOn) {
      btnAllOn.onclick = () => {
        lightState.topBtn = lightState.bottomBtn = lightState.slitLight = lightState.swLamp = true;
        applyLighting(); sfx.play("click"); showToast("💡 모든 메인룸 웜화이트 조명 점등");
      };
    }
    const btnMood = document.getElementById("btn-lights-mood");
    if (btnMood) {
      btnMood.onclick = () => {
        lightState.bottomBtn = false;
        lightState.topBtn = false;
        lightState.slitLight = true;
        lightState.swLamp = true;
        applyLighting(); sfx.play("click"); showToast("🕯️ 무드 모드: 천장 5cm 틈빛 & 크리스탈 램프만 점등");
      };
    }
    const btnDark = document.getElementById("btn-lights-dark");
    if (btnDark) {
      btnDark.onclick = () => {
        lightState.topBtn = lightState.bottomBtn = lightState.slitLight = lightState.swLamp = false;
        applyLighting(); sfx.play("click"); showToast("🌑 전체 소등: 16:56 블루아워 창밖 빛만 남습니다.");
      };
    }

    // RB-Y1 상단 메탈 버튼 4개
    const consoleEl = document.getElementById("rby1-console");
    document.querySelectorAll(".metal-btn").forEach((btn) => {
      btn.onclick = () => {
        const key = btn.dataset.rby;
        rbyState[key] = !rbyState[key];
        sfx.play("beep");
        const led = document.getElementById(`led-${key}`);
        const txt = document.getElementById(`txt-${key}`);
        if (key === "rpc") {
          led.classList.toggle("on", rbyState.rpc);
          txt.textContent = rbyState.rpc ? "BOOTED" : "STANDBY";
          if (consoleEl) consoleEl.textContent = rbyState.rpc
            ? "[R-PC] Real-time Controller 부팅 완료 (500Hz Servo Ready)"
            : "[R-PC] 대기 모드로 전환되었습니다.";
        } else if (key === "upc") {
          led.classList.toggle("on", rbyState.upc);
          txt.textContent = rbyState.upc ? "ONLINE" : "OFF";
          if (consoleEl) consoleEl.textContent = rbyState.upc
            ? "[U-PC] Ubuntu User-PC 온라인 · ROS2 노드 활성"
            : "[U-PC] User-PC 전원 차단됨";
        } else if (key === "hotspot") {
          led.classList.toggle("on", rbyState.hotspot);
          txt.textContent = rbyState.hotspot ? "SSID: RB-Y1" : "OFF";
          if (consoleEl) consoleEl.textContent = rbyState.hotspot
            ? "[HOTSPOT] 로컬 Wi-Fi 브릿지 활성화 (192.168.30.1)"
            : "[HOTSPOT] 비활성화";
        } else if (key === "alarm") {
          led.classList.toggle("danger", rbyState.alarm);
          led.classList.toggle("warn", !rbyState.alarm);
          txt.textContent = rbyState.alarm ? "ALARM ON" : "READY";
          if (props && props.rbyStatusLedMat) {
            props.rbyStatusLedMat.color.setHex(rbyState.alarm ? 0xef4444 : 0x2dd4bf);
            props.rbyStatusLedMat.emissive.setHex(rbyState.alarm ? 0xef4444 : 0x2dd4bf);
          }
          if (consoleEl) consoleEl.textContent = rbyState.alarm
            ? "[ALARM] R-ARM BYPASS 경고등 점등 · 비상 정지 대기!"
            : "[ALARM] 정상 상태 복구";
        }
      };
    });

    syncCurtainUI();
    applyLighting();
  }

  function updateRaycast() {
    raycaster.setFromCamera(centerNDC, camera);
    raycaster.far = 3.6;
    const hits = raycaster.intersectObjects(targets, false);
    hovered = hits.length > 0 ? hits[0].object.userData.interactable : null;

    const ch = document.getElementById("crosshair");
    const promptBox = document.getElementById("interact-prompt");
    const promptLbl = document.getElementById("interact-label");
    const actBtn = document.getElementById("btn-action-interact");

    if (hovered) {
      if (ch) ch.classList.add("hover");
      if (promptBox) promptBox.classList.remove("hidden");
      if (promptLbl) promptLbl.textContent = hovered.getPrompt();
      if (actBtn) actBtn.classList.remove("hidden");
    } else {
      if (ch) ch.classList.remove("hover");
      if (promptBox) promptBox.classList.add("hidden");
      if (actBtn) actBtn.classList.add("hidden");
    }
  }

  function triggerHovered() {
    if (!hovered) return false;
    const res = hovered.onInteract();
    if (res && res.sfx) sfx.play(res.sfx);
    if (res && res.toast) showToast(res.toast);
    return true;
  }

  function updateAnimations(dt, elapsed, props) {
    // 1. 포켓 슬라이딩 도어 ①·② 부드러운 슬라이드
    shell.pocketDoors.forEach((d) => {
      const diff = d.targetRatio - d.openRatio;
      if (Math.abs(diff) > 0.002) {
        d.openRatio += diff * Math.min(1, dt * 6.5);
        d.group.position.x = d.baseX + d.slideDir * d.maxTravel * d.openRatio;
      }
    });

    // 2. 이중 전동 커튼 부드러운 개폐 + 창빛 실시간 보정
    const cs = shell.curtainSystem;
    let curtMoved = false;
    if (Math.abs(cs.blackoutTarget - cs.blackoutOpen) > 0.002) {
      cs.blackoutOpen += Math.sign(cs.blackoutTarget - cs.blackoutOpen) * Math.min(Math.abs(cs.blackoutTarget - cs.blackoutOpen), dt * 0.48);
      curtMoved = true;
    }
    if (Math.abs(cs.sheerTarget - cs.sheerOpen) > 0.002) {
      cs.sheerOpen += Math.sign(cs.sheerTarget - cs.sheerOpen) * Math.min(Math.abs(cs.sheerTarget - cs.sheerOpen), dt * 0.55);
      curtMoved = true;
    }
    if (curtMoved) {
      cs.applyCurtainMeshes();
      applyLighting();
      syncCurtainUI();
    }

    // 3. 대리석 붙박이 하부장 도어 & 서랍장 애니메이션
    core.cabinetDoors.forEach((cd) => {
      const diff = cd.targetAngle - cd.openAngle;
      if (Math.abs(diff) > 0.005) {
        cd.openAngle += diff * Math.min(1, dt * 7.0);
        cd.pivot.rotation.y = cd.openAngle;
      }
    });
    if (core.drawerState) {
      const ds = core.drawerState;
      const dx = ds.targetX - ds.x;
      if (Math.abs(dx) > 0.002) {
        ds.x += dx * Math.min(1, dt * 7.5);
        ds.group.position.x = ds.x;
      }
    }

    // 4. 미세 디테일 생동감 (홈캠 녹화 LED 점멸 + RB-Y1 아주 미세한 헤드 대기 호흡)
    if (props && props.camRecLed) {
      props.camRecLed.visible = Math.sin(elapsed * 3.8) > -0.2;
    }
    if (props && props.rby1Head) {
      props.rby1Head.rotation.y = Math.sin(elapsed * 0.45) * 0.08;
    }
  }

  return {
    register,
    bindUI,
    toggleTopLight,
    toggleBottomLight,
    updateRaycast,
    triggerHovered,
    updateAnimations,
    sfx
  };
}
