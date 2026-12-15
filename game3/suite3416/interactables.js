import { updateLightPool } from "./light-pool.js";
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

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
        } else if (type === "chime") {
          o.type = "sine";
          o.frequency.setValueAtTime(784, t);
          o.frequency.setValueAtTime(659, t + 0.16);
          g.gain.setValueAtTime(0.11, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
          o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.58);
        }
      } catch (_) {}
    }
  };
}

const CURTAIN_CHANNELS = [
  { code: "1",    dots: [1],          desc: "CH 1 · 메인룸 겉커튼 (샴페인 베이지 암막)" },
  { code: "2",    dots: [2],          desc: "CH 2 · 메인룸 속커튼 (반투명 흰색 쉬어)" },
  { code: "3",    dots: [3],          desc: "CH 3 · 침실 겉커튼 (샴페인 베이지 암막)" },
  { code: "4",    dots: [4],          desc: "CH 4 · 침실 속커튼 (반투명 흰색 쉬어)" },
  { code: "12",   dots: [1, 2],       desc: "CH 1+2 · 메인룸 이중 커튼 전체" },
  { code: "34",   dots: [3, 4],       desc: "CH 3+4 · 침실 이중 커튼 전체" },
  { code: "1234", dots: [1, 2, 3, 4], desc: "CH 1+2+3+4 · 3416호 전체 커튼 동시 제어" }
];

export function createInteractionManager(opts) {
  const { scene, camera, shell, core, lights, showToast, onElevatorRide, onDoorOpen, onDoorClose, onDoorFullyClosed, isElevRiding } = opts;
  let zone2 = opts.zone2 || null;
  let zone34 = opts.zone34 || null;
  let zone5 = opts.zone5 || null;
  let zone6 = opts.zone6 || null;
  let zone7 = opts.zone7 || null;
  const sfx = createSfx();
  const raycaster = new THREE.Raycaster();
  const centerNDC = new THREE.Vector2(0, 0);
  const targets = [];
  let hovered = null;

  // 메인룸 스위치 상태
  const lightState = { topBtn: true, bottomBtn: true, swLamp: true, bathVanity: true, bathShower: true, guestBath: true };

  // 침실 1+6 터치 전화기 6개 서브 버튼 상태 (DOOR는 평소 소등! ROOM은 침실 우물천장 ③ + 메인룸 5cm 천장 틈빛 동시 연동!)
  const phoneState = {
    door: false,
    room: true,
    bedside: true,
    lamp: true,
    reading: true,
    night: true
  };

  let chIdx = 0;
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
    // 1. 메인룸 조명
    const mainOn = lightState.bottomBtn;
    shell.coveEmissiveMat.emissiveIntensity = mainOn ? 1.55 : 0.0;
    shell.cofferUpperMat.emissiveIntensity = mainOn ? 0.24 : 0.0;
    shell.downlightBulbMat.emissiveIntensity = mainOn ? 1.15 : 0.0;
    if (shell.reflectOverlayMat) shell.reflectOverlayMat.opacity = mainOn ? 0.85 : 0.18;
    lights.coffer1.intensity = mainOn ? 1.55 : 0.0;
    lights.coffer2.intensity = mainOn ? 1.65 : 0.0;
    if (lights.keyShadow) {
      lights.keyShadow.intensity = mainOn ? 0.95 : (lightState.topBtn || phoneState.room ? 0.45 : 0.14);
    }

    const topOn = lightState.topBtn;
    shell.chandBulbMat.emissiveIntensity = topOn ? 1.95 : 0.0;
    shell.plumShadeMat.emissiveIntensity = topOn ? 0.55 : 0.0;
    shell.alcoveSpotMat.emissiveIntensity = topOn ? 1.8 : 0.0;
    lights.chandelier.intensity = topOn ? 1.20 : 0.0;
    lights.alcoveSpot.intensity = topOn ? 0.85 : 0.0;

    // 2. ★ 침실 ROOM 버튼 연동: 메인룸 대리석 위 5cm 천장 틈빛 + 침실 우물천장 ③ 동시 제어!
    const roomOn = phoneState.room;
    shell.slitEmissiveMat.emissiveIntensity = roomOn ? 1.7 : 0.0;
    lights.slitGlow.intensity = roomOn ? 0.55 : 0.0;

    // 3. ★ 침실 DOOR 버튼 연동: ZONE 3 현관 복도 벽거울 최상단 노란 라이트(세로 배너 뒤 투과!) ★
    const doorOn = phoneState.door;
    if (zone34) {
      if (zone34.foyerDoorLightMat) zone34.foyerDoorLightMat.emissiveIntensity = doorOn ? 2.1 : 0.0;
      if (zone34.foyerMirrorLight) zone34.foyerMirrorLight.intensity = doorOn ? 1.45 : 0.0;
      const gOn = lightState.guestBath;
      if (zone34.guestBulbMat) zone34.guestBulbMat.emissiveIntensity = gOn ? 1.7 : 0.0;
      zone34.lights.guestVanityLight.intensity = gOn ? 1.35 : 0.0;
      zone34.lights.guestToiletLight.intensity = gOn ? 1.15 : 0.0;
    }

    // 4. 남서 플로어 램프
    const lampOn = lightState.swLamp;
    core.lampShadeMat.emissiveIntensity = lampOn ? 0.95 : 0.0;
    lights.swLamp.intensity = lampOn ? 0.85 : 0.0;

    // 5. ZONE 2 침실 조명 회로 (1+6 터치 전화기)
    if (zone2) {
      zone2.bedCoveMat.emissiveIntensity = roomOn ? 1.45 : 0.0;
      zone2.bedCofferUpperMat.emissiveIntensity = roomOn ? 0.22 : 0.0;
      zone2.bedDownlightMat.emissiveIntensity = roomOn ? 1.1 : 0.0;
      zone2.lights.bedRoomLight.intensity = roomOn ? 1.45 : 0.0;

      zone2.headboardGlowMat.emissiveIntensity = phoneState.bedside ? 1.2 : 0.0;
      zone2.bedLampMat.emissiveIntensity = phoneState.bedside ? 0.95 : 0.0;
      zone2.lights.bedSideLight.intensity = phoneState.bedside ? 0.85 : 0.0;

      zone2.nwLampShadeMat.emissiveIntensity = phoneState.lamp ? 0.95 : 0.0;
      zone2.lights.bedNwLampLight.intensity = phoneState.lamp ? 0.85 : 0.0;

      zone2.readingBulbMat.emissiveIntensity = phoneState.reading ? 1.2 : 0.0;
      zone2.lights.bedReadingLight.intensity = phoneState.reading ? 0.55 : 0.0;

      zone2.lights.bedNightLight.intensity = phoneState.night ? 0.28 : 0.0;
      if (zone2.frostedGlassMat) {
        zone2.frostedGlassMat.emissiveIntensity = lightState.bathVanity ? 0.36 : 0.04;
      }
    }

    // 5.5 ZONE 5 메인 욕실 2구 회로 (세면대·거울·변기 / 샤워·욕조 부스)
    if (zone5) {
      const bv = lightState.bathVanity;
      const bs = lightState.bathShower;
      zone5.vanityBulbMat.emissiveIntensity = bv ? 1.75 : 0.0;
      zone5.mirrorLedMat.emissiveIntensity = bv ? 2.0 : 0.0;
      zone5.shelfGlowMat.emissiveIntensity = bv ? 1.15 : 0.0;
      zone5.lights.vanityLight.intensity = bv ? 1.55 : 0.0;
      zone5.lights.toiletLight.intensity = bv ? 1.15 : 0.0;

      zone5.showerBulbMat.emissiveIntensity = bs ? 1.75 : 0.0;
      zone5.lights.showerLight.intensity = bs ? 1.45 : 0.0;
    }

    // 6. 이중 전동 커튼 투과 블루아워 창빛 (메인룸 CH 1·2 / 침실 CH 3·4 독립 계산!)
    const cs = shell.curtainSystem;
    const mainWinFactor = 0.08 + cs.mainBlackoutOpen * (0.45 + cs.mainSheerOpen * 0.47);
    const bedWinFactor = 0.08 + cs.bedBlackoutOpen * (0.45 + cs.bedSheerOpen * 0.47);
    lights.windowBlue1.intensity = 1.05 * mainWinFactor;
    lights.windowBlue2.intensity = 1.25 * mainWinFactor;
    if (zone2) zone2.lights.windowBlue3.intensity = 1.15 * bedWinFactor;

    const warmSum = (mainOn ? 0.45 : 0) + (topOn ? 0.20 : 0) + (roomOn ? 0.20 : 0) + (lampOn ? 0.08 : 0) + (phoneState.bedside ? 0.07 : 0);
    lights.hemi.intensity = 0.26 + warmSum * 0.54 + Math.max(mainWinFactor, bedWinFactor) * 0.22;

    syncLightModalUI();
    syncPhoneModalUI();
  }

  function syncLightModalUI() {
    [
      ["sw-top", lightState.topBtn],
      ["sw-bottom", lightState.bottomBtn],
      ["sw-slit", phoneState.room],
      ["sw-lamp", lightState.swLamp],
      ["sw-bath-vanity", lightState.bathVanity],
      ["sw-bath-shower", lightState.bathShower],
      ["sw-guest-bath", lightState.guestBath]
    ].forEach(([id, isOn]) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.toggle("on", isOn);
      el.textContent = isOn ? "ON" : "OFF";
    });
  }

  // ★ 1+6 터치 전화기 반전 LED 로직 동기화 ★
  // MASTER LIGHT: 6개 서브 조명이 전부 OFF일 때만 MASTER 테두리 LED 점등! (하나라도 켜지면 MASTER 테두리는 소등!)
  function syncPhoneModalUI() {
    const subKeys = ["door", "room", "bedside", "lamp", "reading", "night"];
    const anyOn = subKeys.some((k) => phoneState[k]);
    const masterBtn = document.getElementById("ph-master");
    if (masterBtn) {
      masterBtn.classList.toggle("lit", !anyOn);
      const sm = masterBtn.querySelector("small");
      if (sm) sm.textContent = !anyOn ? "ALL OFF · LED ON" : "TAP TO ALL OFF";
    }
    subKeys.forEach((k) => {
      const el = document.getElementById(`ph-${k}`);
      if (el) el.classList.toggle("lit", phoneState[k]);
    });
    const st = document.getElementById("phone-status-line");
    if (st) {
      st.textContent = !anyOn
        ? "[MASTER LED ON] 침실 전체 소등 상태 · 누르면 6개 전체 점등"
        : `[ONLINE] ROOM(5cm틈빛): ${phoneState.room ? "ON" : "OFF"} · DOOR(현관거울등): ${phoneState.door ? "ON" : "OFF"}`;
    }
  }

  function toggleTopLight() {
    lightState.topBtn = !lightState.topBtn;
    applyLighting();
    return {
      sfx: "click",
      toast: lightState.topBtn ? "💡 입구 위 버튼 ON: 샹들리에 & 붙박이장 2구 점등" : "🌑 입구 위 버튼 OFF: 샹들리에 & 붙박이장 2구 소등"
    };
  }

  function toggleBottomLight() {
    lightState.bottomBtn = !lightState.bottomBtn;
    applyLighting();
    return {
      sfx: "click",
      toast: lightState.bottomBtn ? "💡 입구 아래 버튼 ON: 우물천장 ①·② 메인등 점등" : "🌑 입구 아래 버튼 OFF: 우물천장 ①·② 메인등 소등"
    };
  }

  function toggleBathVanity() {
    lightState.bathVanity = !lightState.bathVanity;
    applyLighting();
    return {
      sfx: "click",
      toast: lightState.bathVanity ? "💡 욕실 위 버튼 ON: 세면대 · 거울 LED · 북쪽 변기 부스 점등" : "🌑 욕실 위 버튼 OFF: 세면대 · 변기 부스 소등"
    };
  }

  function toggleBathShower() {
    lightState.bathShower = !lightState.bathShower;
    applyLighting();
    return {
      sfx: "click",
      toast: lightState.bathShower ? "💡 욕실 아래 버튼 ON: 남쪽 습식 샤워 · 욕조 부스 점등" : "🌑 욕실 아래 버튼 OFF: 샤워 · 욕조 부스 소등"
    };
  }

  function toggleGuestLight() {
    lightState.guestBath = !lightState.guestBath;
    applyLighting();
    return {
      sfx: "click",
      toast: lightState.guestBath ? "💡 게스트 화장실(ZONE 4) 조명 ON" : "🌑 게스트 화장실(ZONE 4) 조명 OFF"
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
      const cs = shell.curtainSystem;
      stEl.textContent = `메인(1·2): ${Math.round(cs.mainBlackoutOpen * 100)}%/${Math.round(cs.mainSheerOpen * 100)}% · 침실(3·4): ${Math.round(cs.bedBlackoutOpen * 100)}%/${Math.round(cs.bedSheerOpen * 100)}%`;
    }
  }

  function commandCurtain(cmd) {
    const cur = CURTAIN_CHANNELS[chIdx];
    const cs = shell.curtainSystem;
    if (cmd === "stop") {
      cs.mainBlackoutTarget = cs.mainBlackoutOpen;
      cs.mainSheerTarget = cs.mainSheerOpen;
      cs.bedBlackoutTarget = cs.bedBlackoutOpen;
      cs.bedSheerTarget = cs.bedSheerOpen;
      sfx.play("click");
      showToast("🪟 전동 커튼 정지");
      return;
    }
    const targetVal = cmd === "open" ? 1.0 : 0.0;
    if (cur.dots.includes(1)) cs.mainBlackoutTarget = targetVal;
    if (cur.dots.includes(2)) cs.mainSheerTarget = targetVal;
    if (cur.dots.includes(3)) cs.bedBlackoutTarget = targetVal;
    if (cur.dots.includes(4)) cs.bedSheerTarget = targetVal;
    sfx.play("motor");
    showToast(
      cmd === "open"
        ? `🪟 [${cur.code}] 커튼 열기 작동 중...`
        : `🪟 [${cur.code}] 커튼 닫기 작동 중... (겉커튼은 중앙에 푸른 틈 유지)`
    );
  }

  function bindUI(props) {
    const btnCh = document.getElementById("btn-curtain-ch");
    if (btnCh) btnCh.onclick = () => { chIdx = (chIdx + 1) % CURTAIN_CHANNELS.length; sfx.play("click"); syncCurtainUI(); };
    const btnOpen = document.getElementById("btn-curtain-open");
    if (btnOpen) btnOpen.onclick = () => commandCurtain("open");
    const btnClose = document.getElementById("btn-curtain-close");
    if (btnClose) btnClose.onclick = () => commandCurtain("close");
    const btnStop = document.getElementById("btn-curtain-stop");
    if (btnStop) btnStop.onclick = () => commandCurtain("stop");

    const swTop = document.getElementById("sw-top");
    if (swTop) swTop.onclick = () => { const r = toggleTopLight(); sfx.play(r.sfx); showToast(r.toast); };
    const swBot = document.getElementById("sw-bottom");
    if (swBot) swBot.onclick = () => { const r = toggleBottomLight(); sfx.play(r.sfx); showToast(r.toast); };
    const swSlit = document.getElementById("sw-slit");
    if (swSlit) swSlit.onclick = () => {
      phoneState.room = !phoneState.room;
      applyLighting();
      sfx.play("click");
      showToast(phoneState.room ? "✨ ROOM ON: 침실 우물천장 ③ & 메인룸 천장 5cm 틈빛 동시 점등" : "🌑 ROOM OFF: 침실 우물천장 ③ & 천장 5cm 틈빛 소등");
    };
    const swLamp = document.getElementById("sw-lamp");
    if (swLamp) swLamp.onclick = () => { lightState.swLamp = !lightState.swLamp; applyLighting(); sfx.play("click"); showToast(lightState.swLamp ? "💡 남서 크리스탈 램프 ON" : "🌑 남서 크리스탈 램프 OFF"); };
    const swBV = document.getElementById("sw-bath-vanity");
    if (swBV) swBV.onclick = () => { const r = toggleBathVanity(); sfx.play(r.sfx); showToast(r.toast); };
    const swBS = document.getElementById("sw-bath-shower");
    if (swBS) swBS.onclick = () => { const r = toggleBathShower(); sfx.play(r.sfx); showToast(r.toast); };
    const swGB = document.getElementById("sw-guest-bath");
    if (swGB) swGB.onclick = () => { const r = toggleGuestLight(); sfx.play(r.sfx); showToast(r.toast); };

    const btnAllOn = document.getElementById("btn-lights-all-on");
    if (btnAllOn) btnAllOn.onclick = () => {
      lightState.topBtn = lightState.bottomBtn = lightState.swLamp = lightState.bathVanity = lightState.bathShower = lightState.guestBath = true;
      phoneState.room = phoneState.bedside = phoneState.lamp = phoneState.reading = phoneState.night = true;
      applyLighting(); sfx.play("click"); showToast("💡 메인룸 & 침실 모든 웜화이트 조명 점등");
    };
    const btnMood = document.getElementById("btn-lights-mood");
    if (btnMood) btnMood.onclick = () => {
      lightState.bottomBtn = false; lightState.topBtn = false; lightState.swLamp = true;
      phoneState.room = true; phoneState.bedside = true; phoneState.lamp = true; phoneState.reading = false; phoneState.night = true;
      applyLighting(); sfx.play("click"); showToast("🕯️ 무드 모드: 천장 5cm 틈빛 · 헤드보드 · 플로어 램프만 점등");
    };
    const btnDark = document.getElementById("btn-lights-dark");
    if (btnDark) btnDark.onclick = () => {
      lightState.topBtn = lightState.bottomBtn = lightState.swLamp = lightState.bathVanity = lightState.bathShower = lightState.guestBath = false;
      phoneState.door = phoneState.room = phoneState.bedside = phoneState.lamp = phoneState.reading = phoneState.night = false;
      applyLighting(); sfx.play("click"); showToast("🌑 전체 소등: 16:56 블루아워 창밖 빛만 남습니다.");
    };

    // ★ 침실 1+6 터치 전화기 버튼 바인딩 ★
    const phMaster = document.getElementById("ph-master");
    if (phMaster) {
      phMaster.onclick = () => {
        const subKeys = ["door", "room", "bedside", "lamp", "reading", "night"];
        const anyOn = subKeys.some((k) => phoneState[k]);
        const nextVal = !anyOn; // 전부 꺼져있었으면 전체 점등(MASTER LED 꺼짐), 켜져있었으면 전체 소등(MASTER LED 켜짐)!
        subKeys.forEach((k) => { phoneState[k] = nextVal; });
        applyLighting();
        sfx.play("beep");
        showToast(nextVal
          ? "☎️ MASTER LIGHT: 침실 6개 전체 점등 (MASTER 테두리 LED 소등 · 아래 6개 점등)"
          : "☎️ MASTER LIGHT: 침실 전체 소등 (MASTER 테두리 LED 점등)");
      };
    }

    const phoneMsgs = {
      door:    ["🚪 DOOR ON: 현관 복도(ZONE 3) 벽거울 최상단 노란 라이트 점등!", "🚪 DOOR OFF: 현관 벽거울 라이트 소등"],
      room:    ["✨ ROOM ON: 침실 우물천장 ③ + 메인룸 대리석 위 5cm 틈빛 동시 점등!", "🌑 ROOM OFF: 침실 우물천장 ③ + 5cm 틈빛 소등"],
      bedside: ["🛏️ BEDSIDE ON: 헤드보드 간접등 & 머리맡 스탠드 점등", "🌑 BEDSIDE OFF"],
      lamp:    ["💡 LAMP ON: 북서 코너 크리스탈 플로어 램프 점등", "🌑 LAMP OFF"],
      reading: ["📖 READING ON: 헤드보드 벽부 독서등 점등", "🌑 READING OFF"],
      night:   ["🌙 NIGHT ON: 침실 은은한 하단 무드등 점등", "🌑 NIGHT OFF"]
    };
    Object.keys(phoneMsgs).forEach((k) => {
      const el = document.getElementById(`ph-${k}`);
      if (el) {
        el.onclick = () => {
          phoneState[k] = !phoneState[k];
          applyLighting();
          sfx.play("click");
          showToast(phoneState[k] ? phoneMsgs[k][0] : phoneMsgs[k][1]);
        };
      }
    });

    // RB-Y1 상단 패널 버튼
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
          if (consoleEl) consoleEl.textContent = rbyState.rpc ? "[R-PC] Real-time Controller 부팅 완료 (500Hz Servo Ready)" : "[R-PC] 대기 모드로 전환되었습니다.";
        } else if (key === "upc") {
          led.classList.toggle("on", rbyState.upc);
          txt.textContent = rbyState.upc ? "ONLINE" : "OFF";
          if (consoleEl) consoleEl.textContent = rbyState.upc ? "[U-PC] Ubuntu User-PC 온라인 · ROS2 노드 활성" : "[U-PC] User-PC 전원 차단됨";
        } else if (key === "hotspot") {
          led.classList.toggle("on", rbyState.hotspot);
          txt.textContent = rbyState.hotspot ? "SSID: RB-Y1" : "OFF";
          if (consoleEl) consoleEl.textContent = rbyState.hotspot ? "[HOTSPOT] 로컬 Wi-Fi 브릿지 활성화 (192.168.30.1)" : "[HOTSPOT] 비활성화";
        } else if (key === "alarm") {
          led.classList.toggle("danger", rbyState.alarm);
          led.classList.toggle("warn", !rbyState.alarm);
          txt.textContent = rbyState.alarm ? "ALARM ON" : "READY";
          if (props && props.rbyStatusLedMat) {
            props.rbyStatusLedMat.color.setHex(rbyState.alarm ? 0xef4444 : 0x2dd4bf);
            props.rbyStatusLedMat.emissive.setHex(rbyState.alarm ? 0xef4444 : 0x2dd4bf);
          }
          if (consoleEl) consoleEl.textContent = rbyState.alarm ? "[ALARM] R-ARM BYPASS 경고등 점등 · 비상 정지 대기!" : "[ALARM] 정상 상태 복구";
        }
      };
    });

    // ★ v24 엘리베이터 모달 열기(◀|▶) & 닫기(▶|◀) 버튼 바인딩 ★
    const btnElevOpen = document.getElementById("btn-elev-open");
    if (btnElevOpen) {
      btnElevOpen.onclick = () => {
        sfx.play("chime");
        const m = document.getElementById("modal-elevator");
        if (m) m.classList.add("hidden");
        if (onDoorOpen) onDoorOpen();
        showToast("◀|▶ 엘리베이터 문을 엽니다 (7초 후 자동 닫힘).");
      };
    }
    const btnElevClose = document.getElementById("btn-elev-close");
    if (btnElevClose) {
      btnElevClose.onclick = () => {
        sfx.play("click");
        const m = document.getElementById("modal-elevator");
        if (m) m.classList.add("hidden");
        if (onDoorClose) onDoorClose();
        showToast("▶|◀ 엘리베이터 문을 닫습니다.");
      };
    }

    // ★ v19 롯데호텔 서울 미쓰비시 엘리베이터 층수 버튼 모달 바인딩 ★
    document.querySelectorAll(".elev-fl-btn[data-floor]").forEach((btn) => {
      btn.onclick = () => {
        const fl = btn.dataset.floor;
        if (fl === "1" || fl === "34") {
          sfx.play("beep");
          if (onElevatorRide) onElevatorRide(Number(fl));
        } else {
          sfx.play("click");
          const infoMap = {
            "38": "🍽️ [38F 무궁화 · 모모야마] 한식/일식 파인다이닝 — 사전 예약 투숙객 전용 층입니다.",
            "37": "🥢 [37F 도림 · 연회장] 중식당 도림 & 스위트 연회장 — 현재 영업 준비 중입니다.",
            "36": "🏛️ [36F 벨뷰 · 아스터 스위트] 프라이빗 연회장 — 행사 관계자 외 출입 제한.",
            "4":  "🏋️ [4F 피트니스 · 사우나] 투숙객 전용 웰니스 층 (추후 개방 가능).",
            "3":  "✨ [3F 사파이어 볼룸] 행사 진행 중으로 출입이 제한됩니다.",
            "2":  "✨ [2F 크리스탈 볼룸] 대형 연회장 — 현재 비공개 행사 중.",
            "B1": "🅿️ [B1 아케이드 · 지하 주차장] 현재는 1F 로비와 34F 스위트만 운행 중입니다."
          };
          showToast(infoMap[fl] || `🔒 [${fl}F 객실층] 3416호 카드키로는 34층과 1층 로비만 이동할 수 있습니다.`);
        }
      };
    });

    syncCurtainUI();
    applyLighting();
  }

  let occluderList = null;
  const _tmpBoxPos = new THREE.Vector3();

  function buildOccluderList() {
    const list = [];
    if (!scene) return list;
    scene.traverse((obj) => {
      if (!obj.isMesh || obj.userData.ignoreRaycast || obj.userData.interactable) return;
      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (!mat || mat.visible === false || mat.depthWrite === false) return;
      if (obj.geometry && !obj.geometry.boundingSphere) obj.geometry.computeBoundingSphere();
      list.push(obj);
    });
    return list;
  }

  function isEffectivelyVisible(obj) {
    let cur = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  }

  // ★ v29 초고속 2단계 가림(Occlusion) 레이캐스트: 1) 상호작용 대상(~80개)만 먼저 검사 -> 2) 맞았을 때만 근거리 벽 가림 확인 (CPU 비용 95% 절감!) ★
  function updateRaycast() {
    raycaster.setFromCamera(centerNDC, camera);
    raycaster.far = 3.2;
    const tHits = raycaster.intersectObjects(targets, false);

    hovered = null;
    let firstTarget = null;
    let firstDist = 999;
    for (let i = 0; i < tHits.length; i++) {
      const obj = tHits[i].object;
      if (!isEffectivelyVisible(obj)) continue;
      firstTarget = obj;
      firstDist = tHits[i].distance;
      break;
    }

    if (firstTarget) {
      if (!occluderList) occluderList = buildOccluderList();
      let blocked = false;
      const camPos = camera.position;
      raycaster.far = Math.max(0.05, firstDist - 0.015);
      for (let i = 0; i < occluderList.length; i++) {
        const occ = occluderList[i];
        if (!isEffectivelyVisible(occ)) continue;
        // 바운딩 스피어 고속 사전 필터 (카메라에서 멀리 있는 메시는 삼각형 검사 스킵!)
        const bs = occ.geometry && occ.geometry.boundingSphere;
        if (bs) {
          _tmpBoxPos.copy(bs.center).applyMatrix4(occ.matrixWorld);
          const maxReach = bs.radius + firstDist + 0.5;
          if (_tmpBoxPos.distanceToSquared(camPos) > maxReach * maxReach) continue;
        }
        const oHits = raycaster.intersectObject(occ, false);
        if (oHits.length > 0 && oHits[0].distance < firstDist - 0.015) {
          blocked = true;
          break;
        }
      }
      if (!blocked) hovered = firstTarget.userData.interactable || null;
    }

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
    let moved = false;
    // 포켓 도어 ①·② 슬라이딩 & 동적 충돌체 실시간 갱신
    shell.pocketDoors.forEach((d) => {
      const diff = d.targetRatio - d.openRatio;
      if (Math.abs(diff) > 0.002) {
        d.openRatio += diff * Math.min(1, dt * 6.5);
        d.syncCollider(); moved = true;
      }
    });

    // 메인룸(1·2) + 침실(3·4) 이중 전동 커튼 부드러운 구동
    const cs = shell.curtainSystem;
    let curtMoved = false;
    const stepCurt = (curKey, tgtKey, spd) => {
      const diff = cs[tgtKey] - cs[curKey];
      if (Math.abs(diff) > 0.002) {
        cs[curKey] += Math.sign(diff) * Math.min(Math.abs(diff), dt * spd);
        curtMoved = true;
      }
    };
    stepCurt("mainBlackoutOpen", "mainBlackoutTarget", 0.48);
    stepCurt("mainSheerOpen", "mainSheerTarget", 0.55);
    stepCurt("bedBlackoutOpen", "bedBlackoutTarget", 0.48);
    stepCurt("bedSheerOpen", "bedSheerTarget", 0.55);
    if (curtMoved) { moved = true;
      cs.applyCurtainMeshes();
      applyLighting();
      syncCurtainUI();
    }

    // 대리석 하부장 문 & 서랍
    core.cabinetDoors.forEach((cd) => {
      const diff = cd.targetAngle - cd.openAngle;
      if (Math.abs(diff) > 0.005) {
        cd.openAngle += diff * Math.min(1, dt * 7.0);
        cd.pivot.rotation.y = cd.openAngle; moved = true;
      }
    });
    if (core.drawerStates) {
      core.drawerStates.forEach((ds) => {
        const dx = ds.targetX - ds.x;
        if (Math.abs(dx) > 0.002) {
          ds.x += dx * Math.min(1, dt * 8.0);
          ds.group.position.x = ds.x; moved = true;
        }
      });
    }

    // ★ v10 ZONE 2 욕실 반투명 유리 양문: 각 문짝 독립 충돌체 동기화 (닫힌 문짝 절대 통과 불가!) ★
    if (zone2) {
      zone2.bathDoors.forEach((d) => {
        const diff = d.target - d.angle;
        if (Math.abs(diff) > 0.005) {
          d.angle += diff * Math.min(1, dt * 6.5);
          d.pivot.rotation.y = d.angle;
        }
        if (d.colBox) d.colBox.disabled = Math.abs(d.angle) > 0.85;
      });
    }

    // ZONE 5 내부 유리 부스 여닫이문 2곳 (샤워·욕조 부스 / 북쪽 변기 부스)
    if (zone5) {
      [zone5.showerDoor, zone5.toiletDoor].forEach((d) => {
        if (!d) return;
        const diff = d.target - d.angle;
        if (Math.abs(diff) > 0.005) {
          d.angle += diff * Math.min(1, dt * 7.0);
          d.pivot.rotation.y = d.angle;
        }
        if (d.colBox) d.colBox.disabled = Math.abs(d.angle) > 0.75;
      });
    }

    // ZONE 3 & ZONE 4 동적 문 애니메이션 (격자 포켓문 · 현관장 양문 · 철제 통신배선함 · 게스트 변기 유리문)
    if (zone34) {
      if (zone34.latticeDoor) {
        const ld = zone34.latticeDoor;
        const diff = ld.targetRatio - ld.openRatio;
        if (Math.abs(diff) > 0.002) {
          ld.openRatio += diff * Math.min(1, dt * 6.5);
          ld.syncCollider(); moved = true;
        }
      }
      zone34.foyerClosetDoors.forEach((d) => {
        const diff = d.target - d.angle;
        if (Math.abs(diff) > 0.005) {
          d.angle += diff * Math.min(1, dt * 7.0);
          d.pivot.rotation.y = d.angle;
        }
      });
      if (zone34.telecomDoor) {
        const td = zone34.telecomDoor;
        const diff = td.target - td.angle;
        if (Math.abs(diff) > 0.005) {
          td.angle += diff * Math.min(1, dt * 7.5);
          td.pivot.rotation.y = td.angle;
        }
      }
      if (zone34.guestToiletDoor) {
        const gd = zone34.guestToiletDoor;
        const diff = gd.target - gd.angle;
        if (Math.abs(diff) > 0.005) {
          gd.angle += diff * Math.min(1, dt * 7.0);
          gd.pivot.rotation.y = gd.angle;
        }
        if (gd.colBox) gd.colBox.disabled = Math.abs(gd.angle) > 0.72;
      }
      if (zone34.mainEntryDoor) {
        const ed = zone34.mainEntryDoor;
        const diff = ed.target - ed.angle;
        if (Math.abs(diff) > 0.005) {
          ed.angle += diff * Math.min(1, dt * 6.0);
          ed.pivot.rotation.y = ed.angle;
        }
        if (ed.colBox) ed.colBox.disabled = Math.abs(ed.angle) > 0.78;
      }
    }

    // ZONE 6 & ZONE 7(1F) 승객용 엘리베이터 문 포켓 마스킹 슬라이딩 + 동적 탑승 충돌체 연동!
    const allPassElevs = [
      ...(zone6 && zone6.elevatorDoors ? zone6.elevatorDoors : []),
      ...(zone7 && zone7.lobbyElevDoors ? zone7.lobbyElevDoors : [])
    ];
    const nowMs = performance.now();
    const ridingNow = isElevRiding ? isElevRiding() : false;
    allPassElevs.forEach((ed) => {
      // ★ v24 엘리베이터 문 자동 닫힘 타이머 (열린 뒤 6.5초 경과 시 자동으로 스르륵 닫힘!) ★
      if (ed.target > 0.1 && !ridingNow) {
        if (!ed.autoCloseAt) ed.autoCloseAt = nowMs + 6500;
        else if (nowMs >= ed.autoCloseAt) {
          ed.target = 0.0;
          ed.autoCloseAt = 0;
          if (ed.id === "elev_1f_6" && zone7 && zone7.setLobbyElev6Open) zone7.setLobbyElev6Open(false);
          if (ed.id === "north_0" && zone6 && zone6.setNorthElevOpen) zone6.setNorthElevOpen(0, false);
          if (ed.id === "north_1" && zone6 && zone6.setNorthElevOpen) zone6.setNorthElevOpen(1, false);
        }
      } else if (ed.target <= 0.1) {
        ed.autoCloseAt = 0;
      }

      const prevOpen = ed.open;
      const diff = ed.target - ed.open;
      if (Math.abs(diff) > 0.001) {
        ed.open = Math.abs(diff) < 0.008 ? ed.target : ed.open + diff * Math.min(1, dt * 4.6);
        const vis = Math.max(0.06, 1.0 - ed.open);
        const curW = ed.leafW * vis;
        ed.lMesh.scale.x = vis;
        ed.rMesh.scale.x = vis;
        ed.lMesh.position.x = (ed.ex - ed.leafW) + curW / 2;
        ed.rMesh.position.x = (ed.ex + ed.leafW) - curW / 2;
      }
      if (ed.colBox) ed.colBox.disabled = ed.open > 0.62;
      // 문이 방금 완전히 닫혔으면 예약된 층 출발 트리거!
      if (prevOpen > 0.005 && ed.open <= 0.005 && ed.target <= 0.005 && onDoorFullyClosed) {
        onDoorFullyClosed(ed);
      }
    });
    // ZONE 7 1층 로비 메인 회전문 부드러운 회전
    if (zone7 && zone7.revWings && zone7.z7Group.visible) {
      if (Array.isArray(zone7.revWings)) {
        zone7.revWings.forEach((rw) => { rw.rotation.y += dt * 0.32; });
      } else {
        zone7.revWings.rotation.y += dt * 0.32;
      }
    }
    // ZONE 6 북·남 서비스 양문 & 화물/비상 엘리베이터 애니메이션
    if (zone6 && zone6.serviceDoors) {
      zone6.serviceDoors.forEach((sd) => {
        const diff = sd.target - sd.angle;
        if (Math.abs(diff) > 0.005) {
          sd.angle += diff * Math.min(1, dt * 6.5);
          sd.pivot.rotation.y = sd.angle;
        }
        if (sd.colBox) sd.colBox.disabled = Math.abs(sd.angle) > 0.78;
      });
    }
    if (zone6 && zone6.serviceElevators) {
      zone6.serviceElevators.forEach((se) => {
        const diff = se.target - se.open;
        if (Math.abs(diff) > 0.002) {
          se.open += diff * Math.min(1, dt * 3.6);
          const vis = Math.max(0.06, 1.0 - se.open);
          const curW = se.leafW * vis;
          se.lMesh.scale.z = vis;
          se.rMesh.scale.z = vis;
          se.lMesh.position.z = (se.ez - se.leafW) + curW / 2;
          se.rMesh.position.z = (se.ez + se.leafW) - curW / 2;
        }
      });
    }

    if (props && props.camRecLed) props.camRecLed.visible = Math.sin(elapsed * 3.8) > -0.2;
    if (props && props.rby1Head) props.rby1Head.rotation.y = Math.sin(elapsed * 0.45) * 0.08;
    return moved;
  }

    // ★ v11 6슬롯 고정 GPU 조명 풀 갱신 (실제 PointLight.visible 변경 0회 -> 셰이더 재컴파일 0회!) ★
  function updateZoneLightCulling(px, pz) {
    updateLightPool(px, pz);
  }

  function attachZone(key, obj) {
    if (key === "zone2") zone2 = obj;
    else if (key === "zone34") zone34 = obj;
    else if (key === "zone5") zone5 = obj;
    else if (key === "zone6") zone6 = obj;
    else if (key === "zone7") zone7 = obj;
    occluderList = null;
    applyLighting();
  }

  function invalidateRaycast() {
    occluderList = null;
  }

  return { register, attachZone, invalidateRaycast, bindUI, toggleTopLight, toggleBottomLight, toggleBathVanity, toggleBathShower, toggleGuestLight, updateRaycast, triggerHovered, updateAnimations, updateZoneLightCulling, sfx };
}
