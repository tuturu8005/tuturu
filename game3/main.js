import { CATALOG, game, fmtKRW, initAudio, SFX } from "./data-audio.js";
import { createOpeningController } from "./opening-story.js";
import { createWorkshopScene } from "./room-3416.js";
import { createRobotMesh } from "./robot-mesh.js";
import { createArenaController } from "./arena-combat.js";

const $ = (id) => document.getElementById(id);
const wrap = $("canvas-wrap");

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
wrap.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 100);
function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener("resize", onResize);

let toastTimer = null;
function showToast(msg) {
  const el = $("toast"); el.textContent = msg; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2300);
}
function openModal(title, html) { $("modal-title").textContent = title; $("modal-body").innerHTML = html; $("modal-backdrop").classList.remove("hidden"); }
function closeModal() { $("modal-backdrop").classList.add("hidden"); }
$("modal-close").onclick = () => { SFX.click(); closeModal(); };
$("modal-backdrop").onclick = (e) => { if (e.target.id === "modal-backdrop") closeModal(); };

// --- 3416호 작업실 & 로봇 전시 ---
const { workshopScene, applyWorkshopLighting } = createWorkshopScene(renderer);
let wsRobotRig = null, wsOrbitYaw = 0.45, wsDrag = null;

function rebuildWorkshopRobot() {
  if (wsRobotRig) workshopScene.remove(wsRobotRig.root);
  wsRobotRig = createRobotMesh({
    model: game.activeRobot, base: game.activeBase, hand: game.activeHand, charred: game.destroyed
  });
  wsRobotRig.root.position.set(0.25, 0, 0.25);
  workshopScene.add(wsRobotRig.root);
  refreshWorkshopHUD();
}

function getRepairCostBreakdown() {
  const d = game.damageState, rData = CATALOG.robots[game.activeRobot];
  if (game.destroyed || !rData) return { total: 0, lines: [] };
  const lines = []; let total = 0;
  if (d.chassisPct < 100) { const c = Math.round(((100 - d.chassisPct) / 100) * rData.price * 0.14); total += c; lines.push(["외장·관절 프레임 정비", c]); }
  const brkCnt = d.brokenFingersL + d.brokenFingersR;
  if (brkCnt > 0) { const c = brkCnt * 4200000; total += c; lines.push([`우지1 파손 손가락 교체 (${brkCnt}개)`, c]); }
  if (d.fireDamaged) { const c = 8500000; total += c; lines.push(["내부 배선·커넥터 화재 복구", c]); }
  if (d.repairBill > 0 && total === 0) { total = d.repairBill; lines.push(["전투 누적 파손 견적", d.repairBill]); }
  return { total, lines };
}

function refreshWorkshopHUD() {
  const rData = CATALOG.robots[game.activeRobot], bData = CATALOG.bases[game.activeBase], hData = CATALOG.hands[game.activeHand];
  const rep = getRepairCostBreakdown();
  $("ws-cash").textContent = fmtKRW(game.cash);
  $("ws-debt").classList.toggle("hidden", game.debt <= 0);
  $("ws-debt").textContent = `리스 부채: ${fmtKRW(game.debt)}`;
  $("ws-r-name").textContent = game.destroyed ? `${rData.name} (전소 폐기)` : rData.name;
  const tag = $("ws-r-batt");
  if (game.destroyed) { tag.className = "ws-tag-risk"; tag.textContent = "열폭주 전소"; }
  else if (bData.thermalSafe) { tag.className = "ws-tag-safe"; tag.textContent = "열폭주 면역"; }
  else { tag.className = "ws-tag-risk"; tag.textContent = "리튬배터리 주의"; }
  $("ws-r-spec").innerHTML = `베이스: <b>${bData.name}</b><br/>핸드: <b>${hData.name}</b>`;
  const warn = $("ws-r-warn"), repBtn = $("btn-open-repair");
  if (game.destroyed) { warn.classList.remove("hidden"); warn.textContent = "⚠️ 열폭주 전소! 새 로봇을 구매하세요."; repBtn.classList.remove("repair-need"); }
  else if (rep.total > 0) { warn.classList.remove("hidden"); warn.textContent = `🔧 파손·수리 필요: ${fmtKRW(rep.total)}`; repBtn.classList.add("repair-need"); }
  else { warn.classList.add("hidden"); repBtn.classList.remove("repair-need"); }
}

function setCamPreset(p) {
  game.wsCamPreset = p;
  ["full", "hand", "base"].forEach((k) => $(`btn-cam-${k}`).classList.toggle("active", k === p));
}
$("btn-cam-full").onclick = () => { SFX.click(); setCamPreset("full"); };
$("btn-cam-hand").onclick = () => { SFX.click(); setCamPreset("hand"); };
$("btn-cam-base").onclick = () => { SFX.click(); setCamPreset("base"); };
$("btn-ws-light").onclick = () => { SFX.click(); game.wsBright = !game.wsBright; applyWorkshopLighting(game.wsBright); };

// --- 상점 & 정비 모달 ---
function renderShopTab(tab) {
  let html = `<div class="tab-row">
    <button class="tab-btn ${tab === "robots" ? "active" : ""}" id="tab-robots">기체 (${Object.keys(CATALOG.robots).length})</button>
    <button class="tab-btn ${tab === "bases" ? "active" : ""}" id="tab-bases">베이스</button>
    <button class="tab-btn ${tab === "hands" ? "active" : ""}" id="tab-hands">핸드</button>
  </div>`;
  if (tab === "robots") {
    html += Object.values(CATALOG.robots).map((r) => {
      const owned = game.ownedRobots.includes(r.id), active = game.activeRobot === r.id && !game.destroyed;
      return `<div class="item-card ${active ? "equipped" : ""}">
        <div class="item-top"><span class="item-name">${r.name}</span><span class="item-price num">${fmtKRW(r.price)}</span></div>
        <div class="item-desc">${r.desc}</div>
        <button class="item-btn ${active ? "disabled" : (owned ? "equip" : "")}" data-buy-robot="${r.id}">${active ? "탑승 중" : (owned ? "기체 탑승" : "구매하기")}</button>
      </div>`;
    }).join("");
  } else if (tab === "bases") {
    html += Object.values(CATALOG.bases).map((b) => {
      const owned = game.ownedBases.includes(b.id), eq = game.activeBase === b.id;
      return `<div class="item-card ${eq ? "equipped" : ""}">
        <div class="item-top"><span class="item-name">${b.name}</span><span class="item-price num">${b.price === 0 ? "기본 지급" : fmtKRW(b.price)}</span></div>
        <div class="item-pros">✓ ${b.pros}</div><div class="item-cons">! ${b.cons}</div>
        <button class="item-btn ${eq ? "disabled" : (owned ? "equip" : "")}" data-buy-base="${b.id}">${eq ? "장착 중" : (owned ? "장착하기" : "구매하기")}</button>
      </div>`;
    }).join("");
  } else {
    html += Object.values(CATALOG.hands).map((h) => {
      const owned = game.ownedHands.includes(h.id), eq = game.activeHand === h.id;
      return `<div class="item-card ${eq ? "equipped" : ""}">
        <div class="item-top"><span class="item-name">${h.name}</span><span class="item-price num">${h.price === 0 ? "기본 지급" : fmtKRW(h.price)}</span></div>
        <div class="item-pros">✓ ${h.pros}</div><div class="item-cons">! ${h.cons}</div>
        <button class="item-btn ${eq ? "disabled" : (owned ? "equip" : "")}" data-buy-hand="${h.id}">${eq ? "장착 중" : (owned ? "장착하기" : "구매하기")}</button>
      </div>`;
    }).join("");
  }
  $("modal-body").innerHTML = html;
  $("tab-robots").onclick = () => renderShopTab("robots");
  $("tab-bases").onclick = () => renderShopTab("bases");
  $("tab-hands").onclick = () => renderShopTab("hands");

  $("modal-body").querySelectorAll("[data-buy-robot]").forEach((btn) => {
    btn.onclick = () => {
      const r = CATALOG.robots[btn.dataset.buyRobot];
      if (game.ownedRobots.includes(r.id)) { game.activeRobot = r.id; game.destroyed = false; SFX.click(); rebuildWorkshopRobot(); renderShopTab("robots"); return; }
      if (game.cash < r.price) return showToast("현금이 부족합니다!");
      game.cash -= r.price; game.ownedRobots.push(r.id); game.activeRobot = r.id; game.destroyed = false;
      game.damageState = { chassisPct: 100, brokenFingersL: 0, brokenFingersR: 0, fireDamaged: false, repairBill: 0 };
      SFX.cash(); showToast(`${r.name} 출고 완료!`); rebuildWorkshopRobot(); renderShopTab("robots");
    };
  });
  $("modal-body").querySelectorAll("[data-buy-base]").forEach((btn) => {
    btn.onclick = () => {
      const b = CATALOG.bases[btn.dataset.buyBase];
      if (!game.ownedBases.includes(b.id)) { if (game.cash < b.price) return showToast("현금이 부족합니다!"); game.cash -= b.price; game.ownedBases.push(b.id); SFX.cash(); }
      else SFX.click();
      game.activeBase = b.id; rebuildWorkshopRobot(); renderShopTab("bases");
    };
  });
  $("modal-body").querySelectorAll("[data-buy-hand]").forEach((btn) => {
    btn.onclick = () => {
      const h = CATALOG.hands[btn.dataset.buyHand];
      if (!game.ownedHands.includes(h.id)) { if (game.cash < h.price) return showToast("현금이 부족합니다!"); game.cash -= h.price; game.ownedHands.push(h.id); SFX.cash(); }
      else SFX.click();
      game.activeHand = h.id; rebuildWorkshopRobot(); renderShopTab("hands");
    };
  });
}

$("btn-open-shop").onclick = () => { SFX.click(); openModal("3416호 상점 & 파츠 장착", ""); renderShopTab("robots"); };
$("btn-open-repair").onclick = () => {
  SFX.click();
  if (game.destroyed) {
    openModal("정비 불가 (열폭주 전소)", `<div class="item-card"><div class="item-name">리튬배터리 열폭주 전소</div><div class="item-desc">전소된 기체는 수리할 수 없습니다. 상점에서 새 로봇을 구매하세요.</div></div>`);
    return;
  }
  const rep = getRepairCostBreakdown();
  if (rep.total <= 0) {
    openModal("정비 / 수리", `<div class="item-card"><div class="item-name">✓ 기체 컨디션 최상</div><div class="item-desc">현재 수리할 파손 부위가 없습니다.</div></div>`);
    return;
  }
  openModal("3416호 정비소 견적서", `
    <div class="item-card">${rep.lines.map(([k, v]) => `<div class="intro-money-row"><span>${k}</span><span class="num">${fmtKRW(v)}</span></div>`).join("")}
      <div class="intro-money-row big num"><span>총 수리 비용</span><span>${fmtKRW(rep.total)}</span></div>
    </div>
    <button class="btn-primary" id="btn-do-repair">수리 결제하기 (${fmtKRW(rep.total)})</button>
  `);
  $("btn-do-repair").onclick = () => {
    if (game.cash < rep.total) return showToast("수리비가 부족합니다!");
    game.cash -= rep.total;
    game.damageState = { chassisPct: 100, brokenFingersL: 0, brokenFingersR: 0, fireDamaged: false, repairBill: 0 };
    SFX.cash(); showToast("정비 완료!"); rebuildWorkshopRobot(); closeModal();
  };
};

// --- 격투장 매치 선택 & 입력 ---
const arena = createArenaController(renderer, camera, {
  showToast, openModal, closeModal,
  onReturnWorkshop: () => {
    game.mode = "workshop"; onResize();
    $("arena-hud").classList.add("hidden"); $("workshop-hud").classList.remove("hidden");
    rebuildWorkshopRobot();
  }
});

$("btn-open-fight").onclick = () => {
  SFX.click();
  if (game.destroyed) return showToast("전소된 기체는 출전할 수 없습니다. 새 로봇을 구매하세요!");
  openModal("지하 격투장 대전 선택", CATALOG.matches.map((m) => `
    <div class="item-card">
      <div class="item-top"><span class="item-name">${m.title}</span><span class="item-price num">상금 ${fmtKRW(m.prize)}</span></div>
      <div class="item-desc">${m.sub} · 참가비 ${m.entryFee === 0 ? "무료" : fmtKRW(m.entryFee)}</div>
      <button class="item-btn" data-match="${m.id}">출전하기</button>
    </div>
  `).join(""));
  $("modal-body").querySelectorAll("[data-match]").forEach((b) => {
    b.onclick = () => { const m = CATALOG.matches.find((x) => x.id === b.dataset.match); if (m) arena.startMatch(m, onResize); };
  });
};

const input = { mx: 0, mz: 0, turn: 0 };
let joyId = null;
const joyZone = $("joy-zone"), joyKnob = $("joy-knob");
joyZone.addEventListener("pointerdown", (e) => { e.preventDefault(); joyId = e.pointerId; updateJoy(e.clientX, e.clientY); });
window.addEventListener("pointermove", (e) => { if (e.pointerId === joyId) updateJoy(e.clientX, e.clientY); });
window.addEventListener("pointerup", (e) => { if (e.pointerId === joyId) { joyId = null; input.mx = 0; input.mz = 0; joyKnob.style.transform = "translate(0px,0px)"; } });
function updateJoy(cx, cy) {
  const r = joyZone.getBoundingClientRect(), maxR = r.width * 0.36;
  let dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
  const d = Math.hypot(dx, dy); if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
  joyKnob.style.transform = `translate(${dx}px,${dy}px)`;
  input.mx = dx / maxR; input.mz = dy / maxR;
}
const bindHold = (id, fn) => {
  const el = $(id);
  el.addEventListener("pointerdown", (e) => { e.preventDefault(); fn(true); });
  ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => el.addEventListener(ev, () => fn(false)));
};
bindHold("btn-turn-l", (on) => { input.turn = on ? 1 : (input.turn === 1 ? 0 : input.turn); });
bindHold("btn-turn-r", (on) => { input.turn = on ? -1 : (input.turn === -1 ? 0 : input.turn); });
$("btn-punch-l").addEventListener("pointerdown", (e) => { e.preventDefault(); arena.triggerPlayerPunch("L"); });
$("btn-punch-r").addEventListener("pointerdown", (e) => { e.preventDefault(); arena.triggerPlayerPunch("R"); });
bindHold("btn-guard", (on) => { $("btn-guard").classList.toggle("holding", on); arena.setPlayerGuard(on); });
$("btn-bail").onclick = () => arena.bailOut();

// 3416호 360° 드래그 회전
renderer.domElement.addEventListener("pointerdown", (e) => {
  if (game.mode !== "workshop" || e.target !== renderer.domElement) return;
  wsDrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
window.addEventListener("pointermove", (e) => {
  if (!wsDrag || e.pointerId !== wsDrag.id) return;
  wsOrbitYaw -= (e.clientX - wsDrag.x) * 0.008; wsDrag.x = e.clientX; wsDrag.y = e.clientY;
});
window.addEventListener("pointerup", (e) => { if (wsDrag && e.pointerId === wsDrag.id) wsDrag = null; });

const opening = createOpeningController(renderer, camera, () => {
  game.cash = 304980000 - CATALOG.robots.rby1.price;
  game.ownedRobots = ["rby1"]; game.activeRobot = "rby1";
  game.mode = "workshop"; onResize();
  $("workshop-hud").classList.remove("hidden");
  rebuildWorkshopRobot();
  showToast("RB-Y1 출고! 3416호 작업실에 도착했습니다.");
});

let lastT = performance.now();
(function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  if (game.mode === "opening") { opening.update(dt); return; }
  if (game.mode === "workshop") {
    if (wsRobotRig) wsRobotRig.root.rotation.y = wsOrbitYaw;
    const tgt = game.wsCamPreset === "hand"
      ? new THREE.Vector3(0.25 + Math.sin(wsOrbitYaw) * 1.15, 1.52, 0.25 + Math.cos(wsOrbitYaw) * 1.15)
      : (game.wsCamPreset === "base"
        ? new THREE.Vector3(0.25 + Math.sin(wsOrbitYaw) * 1.35, 0.55, 0.25 + Math.cos(wsOrbitYaw) * 1.35)
        : new THREE.Vector3(0.25 + Math.sin(wsOrbitYaw) * 2.55, 1.48, 0.25 + Math.cos(wsOrbitYaw) * 2.55));
    const lookY = game.wsCamPreset === "base" ? 0.25 : 1.05;
    camera.position.lerp(tgt, Math.min(1, dt * 8));
    camera.lookAt(0.25, lookY, 0.25);
    renderer.render(workshopScene, camera);
  } else if (game.mode === "arena") {
    arena.update(dt, input);
  }
})(lastT);
