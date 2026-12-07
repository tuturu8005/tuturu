import { initAudio, toggleMute, setRainAudio, setTaxiAudio, SFX } from "./data-audio.js";
import { LOTTO_NUMS, resetPose, createOpeningScenes } from "./opening-scenes.js";

const SCRIPT = [
  { dur: 2.8, speaker: "나", nh: false, text: "오늘도 야근... 지갑은 텅텅..." },
  { dur: 2.5, speaker: "나", nh: false, text: "어...? 복권방이네... 로또나 하나 살까?" },
  { dur: 2.8, speaker: "나", nh: false, text: "사장님, 자동 한 장만 주세요!" },
  { dur: 4.4, speaker: "나", nh: false, text: "하나... 둘... 셋... 어? 다 맞아가는데?!", text2: "잠깐... 6개 전부 일치?! 1등이라고?!", splitT: 2.7 },
  { dur: 3.0, speaker: "나", nh: false, text: "으아아아!! 로또 1등이다!! 인생 역전이다!!" },
  { dur: 3.2, speaker: "나", nh: false, text: "기사님! 농협 본점으로 가주세요 ㅎㅎㅎ" },
  { dur: 3.8, speaker: "농협 직원", nh: true, text: "축하드립니다... 이번 회차 1등 30명, 세후 실수령액 3억 498만 원입니다." },
  { dur: 3.0, speaker: "나", nh: false, text: "평생 운 다 써서 1등인데 실수령 3억...? 서울 집도 못 사네..." },
  { dur: 3.6, speaker: "나", nh: false, text: "안 되겠다... 이 돈으로 로봇 사서 전투해서 돈 벌어야겠다!!" },
  { dur: 2.6, speaker: "나", nh: false, text: "음~ 레인보우로보틱스 RB-Y1... 이게 가장 합리적이네." }
];
const TOTAL_DUR = SCRIPT.reduce((s, x) => s + x.dur, 0);
const NO_LINES = [
  "아니 3억으로 이거 말고 답이 없는데...",
  "서울 집도 못 사는데 로봇이라도 사야지...",
  "고민할 시간이 없다. [예]를 눌러서 출고하자!"
];

export function createOpeningController(renderer, camera, onPurchaseComplete) {
  const S = createOpeningScenes();
  const $ = (id) => document.getElementById(id);

  $("lo-balls").innerHTML = LOTTO_NUMS.map((b, i) => `
    <div class="lo-slot">
      <div class="lo-ball num" id="lo-b-${i}" style="background:${b.bg};color:${b.fg};">${b.n}</div>
      <div class="lo-check" id="lo-c-${i}">✓</div>
    </div>
  `).join("");

  let playing = false, waitingBuy = false;
  let curIdx = 0, sceneT = 0, totalT = 0, flags = {}, noCnt = 0;

  function cutFlash() {
    const el = $("cut-flash");
    el.classList.add("flash");
    setTimeout(() => el.classList.remove("flash"), 100);
  }

  function resetLottoUI() {
    for (let i = 0; i < 6; i++) {
      $(`lo-b-${i}`).classList.remove("pop");
      $(`lo-c-${i}`).classList.remove("on");
    }
    S.drawTVScreen(0, false);
  }

  function enterScene(idx) {
    curIdx = idx; sceneT = 0; flags = {};
    if (idx > 0) cutFlash();

    const sc = SCRIPT[idx];
    $("speaker-tag").textContent = sc.speaker;
    $("speaker-tag").className = "speaker-tag" + (sc.nh ? " nh" : "");
    $("subtitle-text").textContent = "";

    setRainAudio(false);
    setTaxiAudio(false);
    $("lotto-overlay").classList.toggle("show", idx === 3);
    $("payout-card").classList.toggle("show", idx === 6);

    if (idx === 0) {
      resetPose(S.sc1Hero); S.sc1Hero.position.set(-2.6, 0, 0.2); S.sc1Hero.rotation.y = Math.PI / 2;
    } else if (idx === 1) {
      resetPose(S.sc2Hero); S.sc2Hero.position.set(-2.3, 0, 0.15); S.sc2Hero.rotation.y = Math.PI / 2; S.sc2Bang.visible = false;
    } else if (idx === 2) {
      resetPose(S.sc3Hero); resetPose(S.sc3Keeper);
      S.sc3Hero.position.set(0.1, 0, 1.15); S.sc3Hero.rotation.y = Math.PI;
      S.sc3Keeper.position.set(0.1, 0.18, -0.95); S.sc3Slip.visible = false;
    } else if (idx === 3) {
      resetPose(S.homeHero); resetLottoUI();
      S.homeHemi.intensity = 0.65; S.homeLamp.intensity = 1.8;
      S.homeHero.position.set(0, -0.14, 0.65); S.homeHero.rotation.y = Math.PI;
      S.homeBigTicket.visible = true;
      S.confetti.forEach((c) => { c.mesh.visible = false; });
    } else if (idx === 4) {
      resetPose(S.homeHero);
      S.homeHemi.intensity = 1.15; S.homeLamp.intensity = 2.6;
      S.homeHero.position.set(0, 0, 0.55); S.homeHero.rotation.y = 0;
      S.homeHero.userData.propTicket.visible = true; S.homeBigTicket.visible = false;
      S.drawTVScreen(6, true); SFX.fanfare(); S.burstHomeConfetti();
    } else if (idx === 5) {
      resetPose(S.sc6Hero); resetPose(S.sc6Driver);
      S.sc6Driver.position.set(0.35, 0.42, -0.25); S.sc6Driver.rotation.y = Math.PI / 2;
      S.sc6Hero.position.set(-0.62, 0.42, 0.12); S.sc6Hero.rotation.y = Math.PI / 2;
      S.sc6Hero.userData.propTicket.visible = true;
      setTaxiAudio(true); SFX.taxiHappy();
    } else if (idx === 6) {
      resetPose(S.bankHero); resetPose(S.bankTeller);
      S.bankHero.position.set(0, 0, 1.15); S.bankHero.rotation.y = Math.PI;
      S.bankTeller.position.set(0, 0.18, -1.05);
      S.scBank.background.setHex(0xe6f7ed);
      S.bankHemi.intensity = 1.05; S.bankDir.intensity = 1.0;
      S.bankCloud.visible = false; S.raindrops.forEach((r) => { r.mesh.visible = false; });
      SFX.bankStamp();
    } else if (idx === 7) {
      SFX.gloom(); setRainAudio(true);
      S.bankCloud.visible = true; S.raindrops.forEach((r) => { r.mesh.visible = true; });
    } else if (idx === 8) {
      resetPose(S.sc9Hero); S.sc9Hero.position.set(0, 0, 0.65);
      S.rbyHolo.position.y = -2.0; SFX.powerup();
    } else if (idx === 9) {
      resetPose(S.sc10Hero); S.sc10Hero.position.set(0, 0, 0.58); S.sc10Hero.rotation.y = Math.PI;
      SFX.ding();
    }
  }

  $("btn-mute").onclick = () => {
    const m = toggleMute();
    $("btn-mute").textContent = m ? "🔇" : "🔊";
  };

  $("btn-play").onclick = () => {
    initAudio(); SFX.click();
    playing = true; waitingBuy = false; totalT = 0;
    $("progress-fill").style.width = "0%";
    $("start-overlay").classList.add("fade-out");
    setTimeout(() => $("start-overlay").classList.add("hidden"), 300);
    $("subtitle-wrap").classList.remove("hidden");
    enterScene(0);
  };

  $("btn-site-no").onclick = () => {
    initAudio(); SFX.click();
    const el = $("site-no-msg");
    el.textContent = NO_LINES[noCnt % NO_LINES.length];
    el.classList.remove("hidden");
    noCnt++;
  };

  $("btn-site-yes").onclick = () => {
    initAudio(); SFX.cash();
    setRainAudio(false); setTaxiAudio(false);
    $("rby1-site-overlay").classList.add("hidden");
    $("opening-layer").classList.add("hidden");
    playing = false; waitingBuy = false;
    onPurchaseComplete();
  };

  function update(dt) {
    if (!playing && !waitingBuy) {
      camera.position.set(-1.5, 2.0, 4.2); camera.lookAt(0, 1.1, -0.5);
      renderer.render(S.sc1, camera);
      return;
    }
    if (waitingBuy) {
      S.sc10Hero.userData.head.rotation.x = Math.sin(performance.now() * 0.003) * 0.06;
      camera.position.set(1.45, 1.65, 1.75); camera.lookAt(0, 1.12, -0.35);
      renderer.render(S.sc10, camera);
      return;
    }

    sceneT += dt; totalT += dt;
    $("progress-fill").style.width = `${Math.min(100, (totalT / TOTAL_DUR) * 100)}%`;

    const sc = SCRIPT[curIdx];
    const activeText = (sc.text2 && sceneT >= sc.splitT) ? sc.text2 : sc.text;
    const baseT = (sc.text2 && sceneT >= sc.splitT) ? (sceneT - sc.splitT) : sceneT;
    $("subtitle-text").textContent = activeText.slice(0, Math.min(activeText.length, Math.floor(baseT * 38)));

    if (sceneT >= sc.dur) {
      if (curIdx < SCRIPT.length - 1) { enterScene(curIdx + 1); return; }
      playing = false; waitingBuy = true;
      $("rby1-site-overlay").classList.remove("hidden");
      return;
    }

    if (curIdx === 0) {
      const u = S.sc1Hero.userData;
      S.sc1Hero.position.x = THREE.MathUtils.lerp(-2.6, 0.9, sceneT / sc.dur);
      const sw = Math.sin(sceneT * 5.2) * 0.42;
      u.leftLegPivot.rotation.x = sw; u.rightLegPivot.rotation.x = -sw;
      u.body.rotation.x = 0.24; u.head.rotation.x = 0.28;
      S.walletBub.position.set(S.sc1Hero.position.x, 1.75 + Math.sin(sceneT * 4) * 0.06, 0.35);
      if (Math.floor(sceneT * 2.6) !== Math.floor((sceneT - dt) * 2.6)) SFX.step();
      camera.position.set(S.sc1Hero.position.x + 1.4, 1.75, 3.6); camera.lookAt(S.sc1Hero.position.x, 1.05, 0);
      renderer.render(S.sc1, camera);
    } else if (curIdx === 1) {
      const u = S.sc2Hero.userData;
      if (sceneT < 0.9) {
        S.sc2Hero.position.x = THREE.MathUtils.lerp(-2.3, 0.4, sceneT / 0.9);
        const sw = Math.sin(sceneT * 7.5) * 0.45;
        u.leftLegPivot.rotation.x = sw; u.rightLegPivot.rotation.x = -sw;
      } else {
        u.leftLegPivot.rotation.x *= 0.8; u.rightLegPivot.rotation.x *= 0.8;
        S.sc2Hero.rotation.y = THREE.MathUtils.lerp(S.sc2Hero.rotation.y, Math.PI, dt * 12);
        if (!flags.ding) { flags.ding = true; SFX.ding(); S.sc2Bang.visible = true; }
        S.sc2Bang.scale.setScalar(Math.min(1, (sceneT - 0.9) * 6));
        S.sc2Bang.position.set(S.sc2Hero.position.x, 1.65 + Math.sin(sceneT * 10) * 0.06, S.sc2Hero.position.z);
      }
      camera.position.set(1.6, 1.9, 3.9); camera.lookAt(0.4, 1.25, -0.8);
      renderer.render(S.sc2, camera);
    } else if (curIdx === 2) {
      const hu = S.sc3Hero.userData, ku = S.sc3Keeper.userData;
      if (sceneT < 1.1) {
        ku.rightArmPivot.rotation.x = THREE.MathUtils.lerp(ku.rightArmPivot.rotation.x, -1.2, dt * 7);
      } else {
        if (!flags.paper) { flags.paper = true; SFX.paper(); }
        const sp = Math.min(1, (sceneT - 1.1) / 0.7);
        if (sp < 1) { S.sc3Slip.visible = true; S.sc3Slip.position.set(0.1, 1.2 + Math.sin(sp * Math.PI) * 0.22, THREE.MathUtils.lerp(-0.4, 0.85, sp)); }
        else { S.sc3Slip.visible = false; hu.propTicket.visible = true; hu.rightArmPivot.rotation.x = -1.0; }
      }
      camera.position.set(2.2, 1.95, 2.35); camera.lookAt(0, 1.12, 0);
      renderer.render(S.sc3, camera);
    } else if (curIdx === 3) {
      const u = S.homeHero.userData;
      u.leftArmPivot.rotation.x = -1.15; u.rightArmPivot.rotation.x = -1.15;
      const rev = Math.min(6, Math.max(0, Math.floor((sceneT - 0.35) / 0.55) + 1));
      if (rev > (flags.balls || 0)) {
        for (let b = (flags.balls || 0); b < rev; b++) { $(`lo-b-${b}`).classList.add("pop"); $(`lo-c-${b}`).classList.add("on"); SFX.ballDing(b); }
        flags.balls = rev; S.drawTVScreen(rev, false);
      }
      const intense = rev >= 5;
      u.eyeL.visible = !intense; u.eyeR.visible = !intense; u.wideL.visible = intense; u.wideR.visible = intense;
      const sh = intense ? (Math.random() - 0.5) * 0.05 : 0;
      S.homeBigTicket.position.set(sh, 0.62 + sh * 0.6, 0.22);
      S.homeBigTicket.rotation.z = intense ? Math.sin(sceneT * 55) * 0.14 : 0;
      const zZ = intense ? THREE.MathUtils.lerp(2.75, 2.1, Math.min(1, (sceneT - 2.55) * 1.4)) : 2.75;
      camera.position.set(1.35, 1.65, zZ); camera.lookAt(0, 0.92, -0.8);
      renderer.render(S.scHome, camera);
    } else if (curIdx === 4) {
      const u = S.homeHero.userData, b = Math.abs(Math.sin(sceneT * 11));
      S.homeHero.position.y = b * 0.82; S.homeHero.rotation.y = Math.sin(sceneT * 5.2) * 0.7;
      u.leftArmPivot.rotation.x = -2.9 + Math.sin(sceneT * 18) * 0.25; u.rightArmPivot.rotation.x = -2.9 - Math.sin(sceneT * 18) * 0.25;
      u.leftLegPivot.rotation.x = b * 0.5; u.rightLegPivot.rotation.x = -b * 0.5;
      if (Math.floor(sceneT * 3.5) !== Math.floor((sceneT - dt) * 3.5)) SFX.bounce();
      S.confetti.forEach((c) => {
        c.mesh.position.x += c.vx * dt; c.mesh.position.y += c.vy * dt; c.mesh.position.z += c.vz * dt; c.vy -= 5.0 * dt;
        if (c.mesh.position.y < 0.06) { c.mesh.position.y = 0.06; c.vx *= 0.8; c.vz *= 0.8; }
        c.mesh.rotation.x += c.rx * dt; c.mesh.rotation.y += c.ry * dt;
      });
      camera.position.set(0.3, 1.85, 3.6); camera.lookAt(0, 1.15, 0.1);
      renderer.render(S.scHome, camera);
    } else if (curIdx === 5) {
      S.scrollProps.forEach((p) => { p.mesh.position.x -= dt * 11.5; if (p.mesh.position.x < -19) p.mesh.position.x += p.span; });
      S.taxiWheels.forEach((w) => { w.rotation.z -= dt * 14; });
      S.taxi.position.y = Math.sin(sceneT * 18) * 0.03;
      const hu = S.sc6Hero.userData;
      S.sc6Hero.position.y = 0.42 + Math.abs(Math.sin(sceneT * 11)) * 0.2;
      hu.rightArmPivot.rotation.x = -2.4 + Math.sin(sceneT * 12) * 0.25; hu.leftArmPivot.rotation.x = -2.0 - Math.sin(sceneT * 12) * 0.25;
      S.notes.forEach((n, i) => { n.position.y = 1.75 + ((sceneT * 1.4 + i * 0.3) % 1.1); });
      camera.position.set(0.4, 2.05, 4.4); camera.lookAt(-0.1, 1.05, 0);
      renderer.render(S.sc6, camera);
    } else if (curIdx === 6) {
      S.bankTeller.userData.rightArmPivot.rotation.x = -0.8 + Math.sin(sceneT * 5) * 0.15;
      camera.position.set(2.05, 1.9, 2.7); camera.lookAt(0, 1.15, 0.1);
      renderer.render(S.scBank, camera);
    } else if (curIdx === 7) {
      const u = S.bankHero.userData;
      S.scBank.background.lerp(new THREE.Color(0x141e30), dt * 5);
      S.bankHemi.intensity = THREE.MathUtils.lerp(S.bankHemi.intensity, 0.34, dt * 5);
      S.bankDir.intensity = THREE.MathUtils.lerp(S.bankDir.intensity, 0.24, dt * 5);
      S.bankHero.position.y = THREE.MathUtils.lerp(S.bankHero.position.y, -0.24, dt * 6);
      u.body.rotation.x = THREE.MathUtils.lerp(u.body.rotation.x, 0.46, dt * 6);
      u.head.rotation.x = THREE.MathUtils.lerp(u.head.rotation.x, 0.65, dt * 6);
      u.browL.rotation.z = 0.36; u.browR.rotation.z = -0.36;
      S.bankCloud.position.y = 2.45 + Math.sin(sceneT * 3) * 0.05;
      S.raindrops.forEach((r) => { r.y -= dt * 5.2; if (r.y < 0.05) r.y = 2.38; r.mesh.position.set(S.bankCloud.position.x + r.ox, r.y, S.bankCloud.position.z + r.oz); });
      camera.position.set(1.65, 1.72, 2.35); camera.lookAt(0, 1.0, 0.95);
      renderer.render(S.scBank, camera);
    } else if (curIdx === 8) {
      const u = S.sc9Hero.userData;
      u.glowL.visible = true; u.glowR.visible = true; u.browL.rotation.z = -0.3; u.browR.rotation.z = 0.3;
      S.sc9Hero.position.y = sceneT < 0.4 ? Math.sin((sceneT / 0.4) * Math.PI) * 0.32 : 0;
      u.rightArmPivot.rotation.x = THREE.MathUtils.lerp(u.rightArmPivot.rotation.x, -1.65, dt * 9);
      u.leftArmPivot.rotation.x = THREE.MathUtils.lerp(u.leftArmPivot.rotation.x, -1.25, dt * 9);
      S.rbyHolo.position.y = THREE.MathUtils.lerp(S.rbyHolo.position.y, 0.15, dt * 3.8);
      S.rbyHolo.rotation.y = sceneT * 0.75; S.sc9Ring.rotation.z = sceneT * 1.1;
      camera.position.set(Math.sin(sceneT * 0.45) * 0.55, 1.62, 3.35); camera.lookAt(0, 1.2, -0.35);
      renderer.render(S.sc9, camera);
    } else if (curIdx === 9) {
      const u = S.sc10Hero.userData;
      u.rightArmPivot.rotation.x = -1.1 + Math.sin(sceneT * 8) * 0.12;
      u.leftArmPivot.rotation.x = -0.8;
      u.head.rotation.x = Math.sin(sceneT * 3.5) * 0.12;
      camera.position.set(THREE.MathUtils.lerp(2.1, 1.45, Math.min(1, sceneT * 0.6)), 1.65, 1.75);
      camera.lookAt(0, 1.12, -0.35);
      renderer.render(S.sc10, camera);
    }
  }

  return { update };
}
