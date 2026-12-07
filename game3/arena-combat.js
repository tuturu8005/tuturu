import { CATALOG, game, fmtKRW, makeCanvasTex, SFX } from "./data-audio.js";
import { createRobotMesh } from "./robot-mesh.js";

const ARENA_R = 5.8;

export function createArenaController(renderer, camera, { showToast, openModal, closeModal, onReturnWorkshop }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090b10);
  scene.fog = new THREE.FogExp2(0x090b10, 0.036);

  // --- 1. 지하 격투장 무대 ---
  const floorTex = makeCanvasTex(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = "#242830"; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 12000; i++) {
      const g = 28 + Math.floor(Math.random() * 26);
      ctx.fillStyle = `rgb(${g},${g + 2},${g + 5})`; ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    ctx.strokeStyle = "rgba(250,204,21,0.65)"; ctx.lineWidth = 16;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, w * 0.44, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(56,189,248,0.35)"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, w * 0.2, 0, Math.PI * 2); ctx.stroke();
  });
  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(ARENA_R + 0.5, ARENA_R + 0.7, 0.2, 48),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85, metalness: 0.1 })
  );
  floor.position.y = -0.1; floor.receiveShadow = true; scene.add(floor);

  const matCol = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.45, metalness: 0.65 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.4, 0.28), matCol);
    col.position.set(Math.cos(a) * (ARENA_R + 0.35), 2.2, Math.sin(a) * (ARENA_R + 0.35)); scene.add(col);
  }
  [0.65, 1.25].forEach((ry) => {
    const rope = new THREE.Mesh(
      new THREE.TorusGeometry(ARENA_R + 0.25, 0.025, 8, 48),
      new THREE.MeshBasicMaterial({ color: ry > 1 ? 0xef4444 : 0xfacc15 })
    );
    rope.rotation.x = Math.PI / 2; rope.position.y = ry; scene.add(rope);
  });

  scene.add(new THREE.HemisphereLight(0x94a3b8, 0x11131a, 0.55));
  const spot = new THREE.SpotLight(0xfff4e0, 2.1, 24, Math.PI / 3.2, 0.45, 1.1);
  spot.position.set(0, 9.5, 2.5); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); scene.add(spot);
  const rim = new THREE.DirectionalLight(0x38bdf8, 0.65); rim.position.set(-6, 5, -6); scene.add(rim);

  // --- 2. 파티클 시스템 ---
  const particles = [], partGeo = new THREE.BoxGeometry(0.07, 0.07, 0.07);
  function spawnParticles(pos, count, colorHex, speed = 3.2, life = 0.55, rise = 1.5) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(partGeo, mat);
      m.position.set(pos.x + (Math.random() - 0.5) * 0.3, pos.y + (Math.random() - 0.5) * 0.3, pos.z + (Math.random() - 0.5) * 0.3);
      const a = Math.random() * Math.PI * 2, sp = (0.3 + Math.random() * 0.7) * speed;
      scene.add(m);
      particles.push({ mesh: m, life, maxLife: life, vx: Math.cos(a) * sp, vy: rise + Math.random() * speed * 0.7, vz: Math.sin(a) * sp });
    }
  }

  // --- 3. 전투 상태 ---
  let combat = null, hitStop = 0, camShake = 0;
  const $ = (id) => document.getElementById(id);

  function pushFeed(text, cls = "") {
    const box = $("combat-feed"), el = document.createElement("div");
    el.className = "feed-item " + cls; el.textContent = text;
    box.appendChild(el);
    if (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 2500);
  }

  function addRepairCost(amount, reason) {
    if (!combat) return;
    combat.repairAdded += amount;
    pushFeed(`${reason} +${fmtKRW(amount)}`);
    $("live-repair-val").textContent = fmtKRW(combat.repairAdded);
  }

  function createFighter(cfg, isPlayer, startZ) {
    const rData = CATALOG.robots[cfg.model];
    const bData = CATALOG.bases[cfg.model === "g2" ? "custom3416" : cfg.base];
    const hData = CATALOG.hands[cfg.hand];
    const rig = createRobotMesh({ model: cfg.model, base: bData.id, hand: cfg.hand, isEnemy: !isPlayer });
    rig.root.position.set(0, 0, startZ);
    rig.root.rotation.y = isPlayer ? Math.PI : 0;
    if (isPlayer && !bData.omni) rig.arrowGroup.visible = true;
    scene.add(rig.root);

    return {
      isPlayer, name: cfg.name || rData.name, model: cfg.model, base: bData, hand: hData, rig,
      x: 0, z: startZ, yaw: isPlayer ? Math.PI : 0,
      hp: cfg.hp || rData.maxHp, maxHp: cfg.hp || rData.maxHp,
      bal: rData.stability, maxBal: rData.stability, heat: 0,
      guarding: false, attack: null, knockdownT: 0, onFire: false,
      brokenL: isPlayer ? game.damageState.brokenFingersL : 0,
      brokenR: isPlayer ? game.damageState.brokenFingersR : 0,
      glitchL: 0, glitchR: 0, aiCd: 0.7, aiAggro: cfg.aiAggro || 0.6
    };
  }

  function startMatch(match, onResize) {
    if (game.destroyed) return showToast("전소된 기체는 출전할 수 없습니다. 새 로봇을 구매하세요!");
    if (game.cash < match.entryFee) return showToast("참가비가 부족합니다!");
    game.cash -= match.entryFee; SFX.click(); closeModal();

    if (combat) { scene.remove(combat.p.rig.root); scene.remove(combat.e.rig.root); }
    particles.forEach((p) => scene.remove(p.mesh)); particles.length = 0;

    const p = createFighter({ model: game.activeRobot, base: game.activeBase, hand: game.activeHand, name: CATALOG.robots[game.activeRobot].name }, true, 2.6);
    const e = createFighter(match.enemy, false, -2.6);
    combat = { match, p, e, ended: false, repairAdded: 0, fireTick: 0 };

    game.mode = "arena"; onResize();
    $("workshop-hud").classList.add("hidden");
    $("arena-hud").classList.remove("hidden");
    $("combat-feed").innerHTML = "";
    $("p-hud-name").textContent = p.name;
    $("e-hud-name").textContent = e.name;
    $("live-repair-val").textContent = "₩0";
    $("base-mode-tag").textContent = p.base.omni ? "4륜 축고정 무빙" : "각도 종속 이동";
    $("turn-row").style.display = p.base.omni ? "none" : "flex";
    updateHUD();
    pushFeed(`🥊 ${match.title} 시작!`, "safe");
  }

  function triggerPunch(f, side) {
    if (!combat || combat.ended || f.knockdownT > 0 || f.attack) return;
    const speedMul = f.hand.speed * (f.heat >= 85 ? 0.62 : 1.0);
    f.attack = { side, t: 0, dur: 0.36 / speedMul, hitDone: false };
    f.guarding = false;
    f.heat = Math.min(100, f.heat + f.hand.heatPerHit);
    if (f.isPlayer && f.heat >= 85 && f.hand.id === "wuji1") { SFX.overheat(); pushFeed("🔥 우지1 과열 경고! 타격 속도 저하", "warn"); }
    if (f.hand.glitchChance > 0 && Math.random() < f.hand.glitchChance) {
      if (side === "L" && f.glitchL <= 0) { f.glitchL = 4.0; if (f.isPlayer) pushFeed("⚠️ 우지2 좌측 손가락 일시 먹통 (4초)", "warn"); }
      else if (side === "R" && f.glitchR <= 0) { f.glitchR = 4.0; if (f.isPlayer) pushFeed("⚠️ 우지2 우측 손가락 일시 먹통 (4초)", "warn"); }
    }
  }

  function igniteFire(f) {
    f.onFire = true;
    if (f.isPlayer) addRepairCost(8500000, "🔥 내부 배선 화재 발생");
    else pushFeed("🔥 상대 로봇에 화재 발생!", "warn");
  }

  function resolveStrike(att, def, side) {
    const dist = Math.hypot(def.x - att.x, def.z - att.z);
    if (dist > 1.85) return;
    const toDef = Math.atan2(def.x - att.x, def.z - att.z);
    let diff = toDef - att.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 1.05) return;

    const broken = side === "L" ? att.brokenL : att.brokenR;
    const glitched = side === "L" ? att.glitchL > 0 : att.glitchR > 0;
    let dmg = att.hand.dmg * CATALOG.robots[att.model].baseAtk * Math.max(0.45, 1 - broken * 0.12) * (glitched ? 0.78 : 1.0);
    let balDmg = att.hand.balDmg;

    if (att.hand.breakChance > 0 && Math.random() < att.hand.breakChance * (def.guarding ? 1.55 : 1.0)) {
      if (side === "L" && att.brokenL < 4) { att.brokenL++; SFX.snap(); if (att.isPlayer) addRepairCost(4200000, "우지1 좌측 손가락 파손"); }
      else if (side === "R" && att.brokenR < 4) { att.brokenR++; SFX.snap(); if (att.isPlayer) addRepairCost(4200000, "우지1 우측 손가락 파손"); }
    }

    const hitPos = new THREE.Vector3(def.x, 1.25, def.z);
    if (def.guarding) {
      dmg *= 0.28; balDmg *= 0.45; SFX.guard();
      spawnParticles(hitPos, 10, 0x38bdf8, 2.8, 0.35, 1.0);
      att.x -= Math.sin(toDef) * 0.25; att.z -= Math.cos(toDef) * 0.25;
    } else {
      SFX.punch(att.hand.id === "wuji1");
      hitStop = att.hand.id === "wuji1" ? 0.055 : 0.025;
      camShake = att.hand.id === "wuji1" ? 0.22 : 0.11;
      spawnParticles(hitPos, 14, 0xfacc15, 3.8, 0.42, 1.4);
      def.x += Math.sin(toDef) * 0.32; def.z += Math.cos(toDef) * 0.32;
    }

    def.hp = Math.max(0, def.hp - dmg);
    def.bal = Math.max(0, def.bal - balDmg);
    if (def.isPlayer && !def.guarding && dmg > 30) addRepairCost(Math.round(dmg * 34000), dmg > 80 ? "어깨 액추에이터 강타" : "외장 프레임 충격");

    if (def.bal <= 0 && def.knockdownT <= 0) {
      def.knockdownT = 2.2; def.bal = def.maxBal; SFX.knockdown(); camShake = 0.28;
      spawnParticles(new THREE.Vector3(def.x, 0.4, def.z), 18, 0xf97316, 3.5, 0.55, 1.2);
      if (def.isPlayer) { addRepairCost(5800000, "기체 전복(쓰러짐)"); if (def.hp / def.maxHp < 0.45 && !def.onFire) igniteFire(def); }
      else pushFeed("💥 상대 로봇 전복(쓰러짐)!", "safe");
    }
    if (def.hp > 0 && def.hp / def.maxHp < 0.3 && !def.onFire && Math.random() < 0.38) igniteFire(def);
    if (def.hp <= 0) handleKO(att, def);
  }

  function handleKO(winner, loser) {
    combat.ended = true;
    if (loser.isPlayer) {
      if (!loser.base.thermalSafe && (loser.onFire || Math.random() < 0.65)) {
        SFX.thermal(); camShake = 0.65;
        const fl = $("screen-flash"); fl.style.opacity = "0.85"; setTimeout(() => { fl.style.opacity = "0"; }, 260);
        spawnParticles(new THREE.Vector3(loser.x, 0.6, loser.z), 55, 0xff5500, 6.5, 1.1, 4.2);
        pushFeed("☢️ 리튬배터리 열폭주!! 기체 전소 폐기!");
        setTimeout(() => finishMatch("thermal"), 1350);
      } else {
        if (loser.onFire && loser.base.thermalSafe) pushFeed("🛡️ 무배터리 커스텀: 열폭주 차단!", "safe");
        SFX.knockdown(); setTimeout(() => finishMatch("lose"), 1100);
      }
    } else {
      SFX.win(); spawnParticles(new THREE.Vector3(loser.x, 1.0, loser.z), 28, 0x38bdf8, 4.5, 0.8, 2.5);
      setTimeout(() => finishMatch("win"), 1100);
    }
  }

  function finishMatch(outcome) {
    const m = combat.match, p = combat.p;
    let prize = 0, title = "", summary = "";
    if (outcome === "win") { prize = m.prize; game.cash += prize; title = "🏆 KO 승리!"; summary = `${combat.e.name}를 격파했습니다!`; }
    else if (outcome === "bail") { title = "🏳️ 기권 (손절 성공)"; summary = "열폭주 전소 전에 기체를 안전하게 회수했습니다."; }
    else if (outcome === "thermal") { game.destroyed = true; title = "☢️ 리튬배터리 열폭주 전소!"; summary = "내장 리튬배터리가 폭발해 기체가 수리 불가 상태로 전소 폐기되었습니다."; }
    else { title = "💥 KO 패배"; summary = p.base.thermalSafe ? "무배터리 커스텀 덕분에 열폭주 없이 회수됐습니다." : "기체가 대파되어 긴급 회수됐습니다."; }

    if (!game.destroyed) {
      game.damageState.chassisPct = Math.max(10, Math.round((p.hp / p.maxHp) * 100));
      game.damageState.brokenFingersL = p.brokenL;
      game.damageState.brokenFingersR = p.brokenR;
      game.damageState.fireDamaged = p.onFire;
      game.damageState.repairBill += combat.repairAdded;
    } else { game.damageState.chassisPct = 0; game.damageState.repairBill = 0; }

    openModal("전투 정산 리포트", `
      <div class="item-card"><div class="item-name" style="font-size:16px;">${title}</div><div class="item-desc">${summary}</div></div>
      <div class="intro-money-box num" style="margin:0;">
        <div class="intro-money-row"><span>우승 상금</span><span style="color:#34d399;">+${fmtKRW(prize)}</span></div>
        <div class="intro-money-row"><span>참가비</span><span style="color:#f87171;">-${fmtKRW(m.entryFee)}</span></div>
        <div class="intro-money-row"><span>이번 전투 수리비</span><span style="color:#fb923c;">${game.destroyed ? "전소 폐기" : fmtKRW(combat.repairAdded)}</span></div>
        <div class="intro-money-row big"><span>현재 보유 현금</span><span>${fmtKRW(game.cash)}</span></div>
      </div>
      <button class="btn-primary" id="btn-back-ws">3416호 작업실로 복귀</button>
    `);
    $("btn-back-ws").onclick = () => { closeModal(); onReturnWorkshop(); };
  }

  function updateHUD() {
    if (!combat) return;
    const { p, e } = combat;
    $("p-hp-txt").textContent = Math.ceil(p.hp);
    $("p-hp-bar").style.width = `${(p.hp / p.maxHp) * 100}%`;
    $("p-bal-txt").textContent = Math.ceil(p.bal);
    $("p-bal-bar").style.width = `${(p.bal / p.maxBal) * 100}%`;
    $("p-heat-txt").textContent = `${Math.round(p.heat)}%`;
    $("p-heat-bar").style.width = `${p.heat}%`;

    $("e-hp-txt").textContent = Math.ceil(e.hp);
    $("e-hp-bar").style.width = `${(e.hp / e.maxHp) * 100}%`;
    $("e-bal-txt").textContent = Math.ceil(e.bal);
    $("e-bal-bar").style.width = `${(e.bal / e.maxBal) * 100}%`;
    $("e-state-txt").textContent = e.onFire ? "🔥화재" : (e.knockdownT > 0 ? "전복" : "정상");
    $("e-heat-bar").style.width = `${e.heat}%`;

    $("btn-bail").classList.toggle("urgent", !p.base.thermalSafe && (p.onFire || p.hp / p.maxHp < 0.32));
  }

  function animateRig(f, dt, nowSec) {
    const r = f.rig;
    f.heat = Math.max(0, f.heat - dt * 11);
    f.bal = Math.min(f.maxBal, f.bal + dt * 7);
    if (f.glitchL > 0) f.glitchL = Math.max(0, f.glitchL - dt);
    if (f.glitchR > 0) f.glitchR = Math.max(0, f.glitchR - dt);
    if (f.knockdownT > 0) f.knockdownT = Math.max(0, f.knockdownT - dt);

    const tgtTilt = f.knockdownT > 0 ? 1.28 : (f.guarding ? -0.08 : 0);
    r.bodyTilt.rotation.x = THREE.MathUtils.lerp(r.bodyTilt.rotation.x, tgtTilt, dt * 10);
    r.root.position.set(f.x, 0, f.z);
    r.root.rotation.y = f.yaw;

    // 펀치 & 가드 애니메이션
    let lSwing = 0, rSwing = 0;
    if (f.attack) {
      f.attack.t += dt;
      const p = f.attack.t / f.attack.dur;
      if (p >= 0.45 && !f.attack.hitDone) {
        f.attack.hitDone = true;
        resolveStrike(f, f.isPlayer ? combat.e : combat.p, f.attack.side);
      }
      const ext = Math.sin(Math.min(1, p) * Math.PI);
      if (f.attack.side === "L") lSwing = ext; else rSwing = ext;
      if (p >= 1) f.attack = null;
    }
    const gOff = f.guarding ? -0.75 : 0;
    r.armL.shoulder.rotation.x = gOff - lSwing * 1.15;
    r.armR.shoulder.rotation.x = gOff - rSwing * 1.15;
    r.armL.elbowPivot.position.z = 0.14 + lSwing * 0.28;
    r.armR.elbowPivot.position.z = 0.14 + rSwing * 0.28;

    // 우지1 손가락 대롱대롱 / 발열 발광 / 우지2 먹통
    [[r.armL, f.brokenL, f.glitchL], [r.armR, f.brokenR, f.glitchR]].forEach(([arm, brk, gl]) => {
      if (arm.handMat) {
        const hi = Math.max(0, (f.heat - 40) / 60);
        arm.handMat.emissive.setRGB(hi * 0.9, hi * 0.22, 0);
        arm.handMat.emissiveIntensity = hi;
      }
      arm.fingers.forEach((fg, idx) => {
        if (idx < brk) fg.rotation.x = 1.2 + Math.sin(nowSec * 14 + idx) * 0.45;
        else if (gl > 0 && idx % 2 === 0) fg.rotation.x = -0.55;
        else fg.rotation.x = THREE.MathUtils.lerp(fg.rotation.x, 0, dt * 10);
      });
    });
  }

  function update(dt, input) {
    // 파티클 업데이트
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i]; pt.life -= dt;
      if (pt.life <= 0) { scene.remove(pt.mesh); particles.splice(i, 1); continue; }
      pt.mesh.position.x += pt.vx * dt; pt.mesh.position.y += pt.vy * dt; pt.mesh.position.z += pt.vz * dt;
      pt.vy -= 4.2 * dt; pt.mesh.scale.setScalar(Math.max(0.05, pt.life / pt.maxLife));
    }
    if (!combat) return;
    if (hitStop > 0) { hitStop -= dt; renderer.render(scene, camera); return; }

    const { p, e } = combat, nowSec = performance.now() * 0.001;
    if (!combat.ended) {
      // 플레이어 이동 (순정: 각도 종속 / 3416 커스텀: 4륜 전방향 축 고정)
      if (p.knockdownT <= 0) {
        const spd = CATALOG.robots[p.model].speed * p.base.speedMul * (p.guarding ? 0.45 : 1.0);
        if (p.base.omni) {
          p.x += input.mx * spd * dt; p.z += input.mz * spd * dt;
          const targetYaw = Math.atan2(e.x - p.x, e.z - p.z);
          let dy = targetYaw - p.yaw;
          while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
          p.yaw += dy * Math.min(1, dt * 9);
        } else {
          p.yaw += input.turn * 2.4 * dt;
          const fwd = -input.mz, str = input.mx;
          p.x += (Math.sin(p.yaw) * fwd + Math.cos(p.yaw) * str * 0.45) * spd * dt;
          p.z += (Math.cos(p.yaw) * fwd - Math.sin(p.yaw) * str * 0.45) * spd * dt;
        }
      }

      // AI 전투 로직
      if (e.knockdownT <= 0) {
        const dx = p.x - e.x, dz = p.z - e.z, dist = Math.hypot(dx, dz);
        const toP = Math.atan2(dx, dz);
        let dy = toP - e.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
        e.yaw += dy * Math.min(1, dt * (e.base.omni ? 8 : 4));
        const eSpd = CATALOG.robots[e.model].speed * e.base.speedMul * 0.78;
        if (dist > 1.55) { e.x += Math.sin(toP) * eSpd * dt; e.z += Math.cos(toP) * eSpd * dt; }
        e.aiCd -= dt;
        if (e.aiCd <= 0 && dist < 1.8) {
          if (Math.random() < e.aiAggro) { triggerPunch(e, Math.random() < 0.5 ? "L" : "R"); e.aiCd = 0.65 + Math.random() * 0.55; }
          else { e.guarding = true; setTimeout(() => { e.guarding = false; }, 550); e.aiCd = 0.7; }
        }
      }

      // 충돌 & 링 경계 처리
      const ddx = e.x - p.x, ddz = e.z - p.z, dd = Math.hypot(ddx, ddz);
      if (dd < 1.05 && dd > 0.001) {
        const push = (1.05 - dd) * 0.5;
        p.x -= (ddx / dd) * push; p.z -= (ddz / dd) * push;
        e.x += (ddx / dd) * push; e.z += (ddz / dd) * push;
      }
      [p, e].forEach((f) => {
        const r = Math.hypot(f.x, f.z);
        if (r > ARENA_R - 0.6) { f.x *= (ARENA_R - 0.6) / r; f.z *= (ARENA_R - 0.6) / r; }
      });

      // 화재 도트 & 연기 파티클
      combat.fireTick += dt;
      if (combat.fireTick >= 0.35) {
        combat.fireTick = 0;
        [p, e].forEach((f) => {
          if (f.onFire) {
            f.hp = Math.max(1, f.hp - 6);
            spawnParticles(new THREE.Vector3(f.x, 0.9, f.z), 4, 0xf97316, 1.2, 0.5, 2.2);
          }
        });
      }
    }

    animateRig(p, dt, nowSec);
    animateRig(e, dt, nowSec);
    updateHUD();

    // 3인칭 백뷰 카메라 + 타격 쉐이크
    const sh = camShake > 0 ? (camShake = Math.max(0, camShake - dt * 1.4), (Math.random() - 0.5) * camShake) : 0;
    const camX = p.x * 0.65 + sh, camZ = p.z + 4.2 + sh;
    camera.position.lerp(new THREE.Vector3(camX, 2.75, camZ), Math.min(1, dt * 6));
    camera.lookAt((p.x + e.x) * 0.5, 1.15, (p.z + e.z) * 0.5);
    renderer.render(scene, camera);
  }

  return {
    arenaScene: scene,
    startMatch,
    triggerPlayerPunch: (side) => combat && triggerPunch(combat.p, side),
    setPlayerGuard: (on) => { if (combat && !combat.ended) combat.p.guarding = on; },
    bailOut: () => { if (combat && !combat.ended) { combat.ended = true; SFX.click(); finishMatch("bail"); } },
    update
  };
}
