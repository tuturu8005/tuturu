// v1.2 모험 《서해의 역습: 지구 수호편》 1~100 스테이지 멀티장르 & 10챕터 스토리 엔진
import { saveUserData } from "./auth-rank.js";
import { getSwordInfo } from "./sword-data.js";
import { DEFAULT_AVATAR } from "./avatar-3d.js";
import { drawFighter2D, drawSword2D, drawRevengeFish2D } from "./v12-weapon-2d.js";
import { setMyActivity } from "./v12-social.js";
import { sendGlobalChat } from "./global-social.js";

const CHAPTERS = [
  { ch: 1,  name: "피 묻은 부둣가",     icon: "⚓", bg1: "#0f2942", bg2: "#1e3a5f", fishCol: "#64748b", finCol: "#334155", boss: "🩸 미끼 문 대왕 우럭 「우럭킴」",      recLv: 1,
    story: [
      { who: "🩸 대왕 우럭 「우럭킴」", line: "어제 부둣가에서 날 낚아 올렸던 그 손가락... 잊지 않았다." },
      { who: "🩸 대왕 우럭 「우럭킴」", line: "내 입속에 아직도 지렁이가 꽂혀 있다... 네 녀석도 바늘 맛 좀 보거라!" }
    ] },
  { ch: 2,  name: "원한의 서해 갯벌",   icon: "🦀", bg1: "#291d14", bg2: "#4a3321", fishCol: "#b45309", finCol: "#78350f", boss: "🦀 집게 장군 「꽃게바르」",          recLv: 5,
    story: [
      { who: "🦀 집게 장군 「꽃게바르」", line: "어망 50칸도 모자라 100칸까지 확장했다고 들었지." },
      { who: "🦀 집게 장군 「꽃게바르」", line: "오늘 그 어망, 네 용사 뼈다귀로 꽉 채워주마!" }
    ] },
  { ch: 3,  name: "폭풍의 갯바위",      icon: "🪨", bg1: "#111827", bg2: "#334155", fishCol: "#eab308", finCol: "#a16207", boss: "🐟 복수의 황금 참돔 「골든돔」",      recLv: 9,
    story: [
      { who: "🐟 「골든돔」", line: "고급 어종은 가격이 아니라 분노로 증명한다!" },
      { who: "🐟 「골든돔」", line: "황금 입질에 눈이 멀어 날 낚은 죄, 파도로 갚아라!" }
    ] },
  { ch: 4,  name: "유령 원양어선",      icon: "🚢", bg1: "#0c1926", bg2: "#164e63", fishCol: "#0ea5e9", finCol: "#0369a1", boss: "⚓ 저주받은 선장 「아귀선장」",        recLv: 12,
    story: [
      { who: "⚓ 「아귀선장」", line: "입에 낡은 찌 12개가 걸린 채 30년을 떠돌았다..." },
      { who: "⚓ 「아귀선장」", line: "네 검도 내 녹슨 닻 앞에선 이쑤시개일 뿐이다!" }
    ] },
  { ch: 5,  name: "칠흑의 심해 해구",   icon: "🌊", bg1: "#050714", bg2: "#1e1b4b", fishCol: "#6366f1", finCol: "#312e81", boss: "🦑 심해의 폭군 「크라켄 대리」",      recLv: 15,
    story: [
      { who: "🦑 「크라켄 대리」", line: "왜 대리냐고? 위층 수산시장에 부장님이 계시니까!" },
      { who: "🦑 「크라켄 대리」", line: "야근 수당도 안 나오는데 너라도 빨리 처리하고 퇴근해야겠다!" }
    ] },
  { ch: 6,  name: "역전된 수산시장",    icon: "🏭", bg1: "#271019", bg2: "#581c31", fishCol: "#ec4899", finCol: "#9d174d", boss: "🔪 회칼 장인 「참치부장」",          recLv: 17,
    story: [
      { who: "🔪 「참치부장」", line: "어서 오십시오! 여긴 물고기가 인간을 경매에 올리는 시장입니다." },
      { who: "🔪 「참치부장」", line: "오늘의 특선 활어회는 바로... 용사 너다!" }
    ] },
  { ch: 7,  name: "심연의 균열",        icon: "🌀", bg1: "#140624", bg2: "#3b0764", fishCol: "#a855f7", finCol: "#581c87", boss: "👁️ 심연의 문지기 「아자토스 참치·진」", recLv: 20,
    story: [
      { who: "👁️ 「아자토스 참치·진」", line: "혼돈 심연에서 퀴즈 몇 개 맞혔다고 우쭐댔느냐." },
      { who: "👁️ 「아자토스 참치·진」", line: "이제 퀴즈는 없다. 순수한 심연의 공포를 받아라!" }
    ] },
  { ch: 8,  name: "침공당한 서울·한강", icon: "🏙️", bg1: "#1f0d0d", bg2: "#7f1d1d", fishCol: "#ef4444", finCol: "#991b1b", boss: "🐉 한강 괴수 「레비아탄 Mk-II」",     recLv: 23,
    story: [
      { who: "📢 긴급 속보", line: "서해 복수 어류 군단이 한강을 돌파해 서울에 상륙했습니다!" },
      { who: "🐉 「레비아탄 Mk-II」", line: "평범한 낚시꾼이 지구를 지키는 용사라고? 증명해 봐라!" }
    ] },
  { ch: 9,  name: "대기권 & 달 궤도",   icon: "🌌", bg1: "#020617", bg2: "#172554", fishCol: "#38bdf8", finCol: "#1d4ed8", boss: "🐋 성운의 포식자 「우주 대왕고래」",  recLv: 26,
    story: [
      { who: "🐋 「우주 대왕고래」", line: "낚싯줄을 타고 달 궤도까지 쫓아오다니, 지독한 인간이군." },
      { who: "🐋 「우주 대왕고래」", line: "은하의 별빛과 함께 가루로 만들어 주마!" }
    ] },
  { ch: 10, name: "혼돈의 옥좌",        icon: "👑", bg1: "#09040f", bg2: "#450a0a", fishCol: "#facc15", finCol: "#b45309", boss: "👁️‍🗨️ 「태초의 관측자: 미끼의 신」", recLv: 29,
    story: [
      { who: "👁️‍🗨️ 「태초의 관측자: 미끼의 신」", line: "기억하느냐? 네가 튜토리얼에서 맨 처음 낚아 팔아버린 +0 멸치를..." },
      { who: "👁️‍🗨️ 「태초의 관측자: 미끼의 신」", line: "그 원념이 신이 되어 돌아왔다! 지구의 운명을 건 최후의 결전이다!" }
    ] }
];

// 1~100층 장르 순환 패턴 (매 10층은 백뷰 거대 보스전 고정, 10층당 병맛 2회, 턴제·발도·리듬·무쌍·1인칭·런·탄막 순환!)
const GENRE_PATTERN = [
  "musou",     // x1: 쿼터뷰 무쌍
  "fps_slash", // x2: 1인칭 정면 절단
  "turn_rpg",  // x3: 클래식 JRPG 턴제
  "wario",     // x4: 메이드 인 와리오 병맛 1
  "runner",    // x5: 횡스크롤 러닝 액션
  "danmaku",   // x6: 탑뷰 탄막 생존
  "iaido",     // x7: 노을 실루엣 발도전
  "wario",     // x8: 메이드 인 와리오 병맛 2
  "rhythm",    // x9: 리듬 카운터 방어전
  "boss_3d"    // x0: 백뷰 거대 보스전
];

const GENRE_META = {
  musou:     { tag: "무쌍",   ico: "⚔️", cmd: "전부 썰어라!",        sub: "드래그 이동 + 화면 터치로 몰려오는 복수 물고기 떼 학살!" },
  fps_slash: { tag: "1인칭",  ico: "👁️", cmd: "날아오는 걸 베어라!",  sub: "좌·중·우 정면으로 돌진하는 미끼 물고기·바늘을 터치해 절단!" },
  turn_rpg:  { tag: "턴제",   ico: "📜", cmd: "지혜롭게 싸워라!",     sub: "클래식 턴제 RPG! 타이밍 게이지를 맞추면 초강력 크리티컬!" },
  runner:    { tag: "러닝",   ico: "🏃", cmd: "뛰면서 베어라!",       sub: "점프와 공중 베기(동시 입력 가능)로 튀어 오르는 갈치 돌파!" },
  danmaku:   { tag: "탄막",   ico: "🌀", cmd: "피하고 쳐라!",         sub: "드래그로 탄막을 피해 생존하며 자동 검기로 코어를 파괴하라!" },
  iaido:     { tag: "발도",   ico: "🌅", cmd: "느낌표에 베어라!",     sub: "갈매기 페이크에 속지 말고 ❗ 뜨는 찰나에 화면을 터치!" },
  rhythm:    { tag: "리듬",   ico: "🥁", cmd: "받아쳐라!",           sub: "날아오는 닻·운석이 노란 판정 링에 겹칠 때 터치해 역관광!" },
  wario:     { tag: "병맛",   ico: "🤪", cmd: "정신 차려라!",         sub: "메이드 인 와리오식 돌발 병맛 미션!" },
  boss_3d:   { tag: "보스",   ico: "👑", cmd: "거대 보스를 토벌하라!", sub: "붉은 바닥 장판을 좌/우 스텝으로 피하며 내 검으로 극딜!" }
};

function getStageSpec(stage) {
  const chIdx = Math.min(9, Math.floor((stage - 1) / 10));
  const ch = CHAPTERS[chIdx];
  const sub = (stage - 1) % 10;
  const genre = GENRE_PATTERN[sub];
  const meta = GENRE_META[genre];
  // 난이도 벽: 1~20층(+1~10강), 21~50층(+11~16강), 51~80층(+17~22강), 81~100층(+23~30강 절대영역!)
  const reqAtk = Math.round(14 * Math.pow(1.132, stage - 1));
  const firstReward = Math.round(600 * Math.pow(1.095, stage - 1));
  const warioType = (chIdx * 2 + (sub === 7 ? 1 : 0)) % 6; // 6종 병맛 로테이션
  return {
    stage,
    chapter: ch,
    genre,
    meta,
    reqAtk,
    firstReward: Math.min(500000000, firstReward),
    isBoss: sub === 9,
    warioType
  };
}

const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

let mounted = false;
let curUser = null;
let onExitCb = null;
let onUserMutatedCb = null;
let selectedChapter = 0;
let playing = false;
let advRaf = 0;
let advCleanup = null;

function mountAdvDOM() {
  if (mounted) return;
  mounted = true;
  const el = document.createElement("div");
  el.id = "screen-v12-adv";
  el.className = "v12-screen hidden";
  el.innerHTML = `
    <div id="v12-adv-map" style="display:flex;flex-direction:column;height:100%;">
      <div class="v12-topbar">
        <button id="v12-adv-back" class="v12-pill">← 홈으로</button>
        <h3>🗺️ 모험: 서해의 역습</h3>
        <span id="v12-adv-prog" class="v12-pill blue">0/100층</span>
      </div>
      <div id="v12-adv-body" class="v12-scroll"></div>
    </div>

    <div id="v12-adv-play" class="hidden">
      <div class="v12-topbar" style="z-index:20;">
        <button id="v12-adv-quit" class="v12-pill red">포기</button>
        <h3 id="v12-adv-stage-title">1층</h3>
        <span id="v12-adv-hud-stat" class="v12-pill gold">HP 100%</span>
      </div>
      <canvas id="v12-adv-canvas"></canvas>
      <div id="v12-adv-overlay" class="adv-overlay-ui hidden"></div>
      <div id="v12-adv-cutin" class="adv-cutin hidden">
        <div id="v12-cut-sub" style="font-size:13px;color:#fecaca;font-weight:800;margin-bottom:6px;"></div>
        <div id="v12-cut-cmd" class="adv-cutin-cmd">썰어라!</div>
        <div id="v12-cut-tip" style="font-size:12px;color:#f8fafc;margin-top:10px;max-width:300px;line-height:1.45;"></div>
      </div>
      <div id="v12-adv-story" class="adv-story-box hidden">
        <div class="adv-story-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <b id="v12-st-who" style="color:#fde047;font-size:14px;"></b>
            <button id="v12-st-skip" class="v12-mini-btn cancel">스킵 ⏭</button>
          </div>
          <div id="v12-st-line" style="font-size:14px;line-height:1.55;min-height:48px;color:#f8fafc;"></div>
          <button id="v12-st-next" class="v12-btn-big red" style="margin-top:10px;">다음 ▶</button>
        </div>
      </div>
    </div>

    <div id="v12-adv-res" class="v12-modal-bg hidden">
      <div class="v12-modal-box" style="text-align:center;">
        <div id="v12-ar-ico" style="font-size:48px;margin-bottom:6px;">🎉</div>
        <h3 id="v12-ar-title" style="margin:0 0 6px;font-size:20px;">클리어!</h3>
        <div id="v12-ar-desc" style="font-size:13px;color:#cbd5e1;line-height:1.55;margin-bottom:14px;"></div>
        <div style="display:flex;gap:8px;">
          <button id="v12-ar-map" class="v12-btn-big gray" style="flex:1;">맵으로</button>
          <button id="v12-ar-next" class="v12-btn-big blue" style="flex:1.4;">다음 층 도전 ▶</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(el);

  document.getElementById("v12-adv-back").onclick = () => closeAdventureHub();
  document.getElementById("v12-adv-quit").onclick = () => stopStageToMap();
}

export function openAdventureHub(user, { onExit, onUserMutated }) {
  curUser = user;
  onExitCb = onExit;
  onUserMutatedCb = onUserMutated;
  mountAdvDOM();
  setMyActivity("🗺️ 모험 100층");
  selectedChapter = Math.min(9, Math.floor((curUser.advMaxStage || 0) / 10));
  document.getElementById("screen-v12-adv").classList.remove("hidden");
  document.getElementById("v12-adv-map").classList.remove("hidden");
  document.getElementById("v12-adv-play").classList.add("hidden");
  document.getElementById("v12-adv-res").classList.add("hidden");
  renderAdvMap();
}

export function closeAdventureHub() {
  cleanupAdvStage();
  const el = document.getElementById("screen-v12-adv");
  if (el) el.classList.add("hidden");
  setMyActivity("검 강화 중");
  if (onExitCb) onExitCb();
}

function cleanupAdvStage() {
  playing = false;
  cancelAnimationFrame(advRaf);
  if (advCleanup) { try { advCleanup(); } catch (_) {} advCleanup = null; }
  const ov = document.getElementById("v12-adv-overlay");
  if (ov) { ov.innerHTML = ""; ov.classList.add("hidden"); }
  const cut = document.getElementById("v12-adv-cutin");
  if (cut) cut.classList.add("hidden");
  const st = document.getElementById("v12-adv-story");
  if (st) st.classList.add("hidden");
}

function stopStageToMap() {
  cleanupAdvStage();
  document.getElementById("v12-adv-play").classList.add("hidden");
  document.getElementById("v12-adv-res").classList.add("hidden");
  document.getElementById("v12-adv-map").classList.remove("hidden");
  renderAdvMap();
}

function renderAdvMap() {
  if (!curUser) return;
  const maxSt = curUser.advMaxStage || 0;
  const sw = getSwordInfo(curUser.swordLevel || 0, curUser.sword);
  document.getElementById("v12-adv-prog").textContent = `${maxSt}/100층`;

  const ch = CHAPTERS[selectedChapter];
  const baseSt = selectedChapter * 10 + 1;
  const body = document.getElementById("v12-adv-body");

  body.innerHTML = `
    <div class="v12-card sky">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <b style="font-size:14px;">⚔️ 내 출전 검: +${sw.lv} ${esc(sw.familyName)}</b>
        <span class="v12-pill gold">공격력 ${sw.atk.toLocaleString()}</span>
      </div>
      <div style="font-size:11px;color:#bae6fd;margin-top:4px;">
        속성 시너지: ${sw.elEmoji} ${sw.elName} · 실패해도 검 파괴 없음 · 층별 최초 클리어 골드 지급!
      </div>
    </div>

    <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:2px;">
      ${CHAPTERS.map((c, idx) => `
        <button class="v12-pill ${idx === selectedChapter ? "blue" : ""}" data-ch="${idx}" style="flex-shrink:0;">
          ${c.icon} Ch.${c.ch}
        </button>
      `).join("")}
    </div>

    <div class="v12-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <b style="font-size:15px;">${ch.icon} Ch.${ch.ch} ${ch.name}</b>
        <span style="font-size:11px;color:#fde047;">권장 +${ch.recLv}강↑</span>
      </div>
      <div style="font-size:11px;color:#94a3b8;margin-bottom:6px;">
        챕터 보스 (${baseSt + 9}층): <b style="color:#fda4af;">${ch.boss}</b>
      </div>
      <div class="adv-chapter-grid">
        ${Array.from({ length: 10 }, (_, i) => {
          const stNum = baseSt + i;
          const sp = getStageSpec(stNum);
          const cleared = stNum <= maxSt;
          const unlocked = stNum <= maxSt + 1;
          const cls = !unlocked ? "locked" : stNum === maxSt + 1 ? "next" : sp.isBoss ? "boss" : cleared ? "cleared" : "";
          return `
            <button class="adv-stage-btn ${cls}" data-stage="${stNum}" ${unlocked ? "" : "disabled"}>
              <span>${sp.meta.ico} ${stNum}</span>
              <small>${cleared ? "✔" : sp.meta.tag}</small>
            </button>
          `;
        }).join("")}
      </div>
    </div>

    ${maxSt < 100 ? `
      <button id="v12-adv-quick" class="v12-btn-big blue">
        🚀 다음 미클리어 층 (${maxSt + 1}층) 바로 도전!
      </button>
    ` : `<div class="v12-card hot" style="text-align:center;">👑 100층 지구 수호 완전 정복 달성!!</div>`}
  `;

  body.querySelectorAll("[data-ch]").forEach((b) => {
    b.onclick = () => { selectedChapter = Number(b.dataset.ch); renderAdvMap(); };
  });
  body.querySelectorAll("[data-stage]").forEach((b) => {
    b.onclick = () => startAdventureStage(Number(b.dataset.stage));
  });
  const qb = document.getElementById("v12-adv-quick");
  if (qb) qb.onclick = () => startAdventureStage(maxSt + 1);
}

// === 스테이지 진입 (스토리 컷신 -> 메이드 인 와리오 1초 커맨드 컷인 -> 9대 장르 실행) ===
function startAdventureStage(stageNum) {
  cleanupAdvStage();
  const spec = getStageSpec(stageNum);
  const sw = getSwordInfo(curUser.swordLevel || 0, curUser.sword);
  // 내 검 파워 비율 (권장 공격력 대비 — 너무 약하면 진짜 빡셈, +30강 벽 구현)
  const powerRatio = Math.max(0.08, Math.min(4.5, sw.atk / spec.reqAtk));

  document.getElementById("v12-adv-map").classList.add("hidden");
  document.getElementById("v12-adv-res").classList.add("hidden");
  document.getElementById("v12-adv-play").classList.remove("hidden");
  document.getElementById("v12-adv-stage-title").textContent = `${stageNum}층 · ${spec.chapter.icon} ${spec.meta.tag}`;

  const runAfterStory = () => {
    const cut = document.getElementById("v12-adv-cutin");
    const warioCmds = ["미끼를 뽑아라!", "화면을 닦고 베어라!", "뻔뻔하게 변명하라!", "절대 누르지 마라!", "가짜 패치 무시하라!", "우럭과 협상하라!"];
    document.getElementById("v12-cut-sub").textContent = `STAGE ${stageNum} · ${spec.chapter.name} (${spec.meta.tag})`;
    document.getElementById("v12-cut-cmd").textContent = spec.genre === "wario" ? warioCmds[spec.warioType] : spec.meta.cmd;
    document.getElementById("v12-cut-tip").textContent = spec.meta.sub;
    cut.classList.remove("hidden");
    setTimeout(() => {
      cut.classList.add("hidden");
      launchGenreEngine(spec, sw, powerRatio);
    }, 1150);
  };

  // 매 10층 보스전 또는 1층 첫 진입 시 스토리 대사 컷신!
  if (spec.isBoss || stageNum === 1) {
    const lines = stageNum === 1
      ? [
          { who: "📢 긴급 경보", line: "평화롭던 서해안 물고기들이 입에 미끼를 문 채 피를 흘리며 육지로 올라오고 있습니다!" },
          { who: "🩸 피 흘리는 우럭 떼", line: "어제 우리 가족을 어망에 팔아넘긴 낚시꾼... 지금 복수하러 간다!!" }
        ]
      : spec.chapter.story;
    const stBox = document.getElementById("v12-adv-story");
    let idx = 0;
    const showLine = () => {
      document.getElementById("v12-st-who").textContent = lines[idx].who;
      document.getElementById("v12-st-line").textContent = lines[idx].line;
      document.getElementById("v12-st-next").textContent = idx === lines.length - 1 ? "⚔️ 전투 개시!" : "다음 ▶";
    };
    showLine();
    stBox.classList.remove("hidden");
    document.getElementById("v12-st-skip").onclick = () => { stBox.classList.add("hidden"); runAfterStory(); };
    document.getElementById("v12-st-next").onclick = () => {
      idx++;
      if (idx >= lines.length) { stBox.classList.add("hidden"); runAfterStory(); }
      else showLine();
    };
  } else {
    runAfterStory();
  }
}

async function finishStage(spec, won, detailMsg = "") {
  if (!playing) return;
  cleanupAdvStage();
  let rewardTxt = "";
  if (won) {
    const firstClear = !(curUser.advCleared && curUser.advCleared[String(spec.stage)]);
    if (!curUser.advCleared) curUser.advCleared = {};
    if (firstClear) {
      curUser.advCleared[String(spec.stage)] = true;
      curUser.gold += spec.firstReward;
      rewardTxt = `<br><b style="color:#fde047;font-size:17px;">💰 최초 클리어 보상 +${spec.firstReward.toLocaleString()} G!</b>`;
    } else {
      rewardTxt = `<br><small style="color:#94a3b8;">(이미 최초 클리어 보상을 수령한 층입니다)</small>`;
    }
    if (spec.stage > (curUser.advMaxStage || 0)) {
      curUser.advMaxStage = spec.stage;
      if (spec.isBoss) {
        sendGlobalChat("", `🗺️ [모험 돌파] ${curUser.nickname}님이 ${spec.stage}층 보스 ${spec.chapter.boss}을(를) 토벌했습니다!`, true);
      }
    }
    await saveUserData(curUser).catch(() => {});
    if (onUserMutatedCb) onUserMutatedCb();
  }

  document.getElementById("v12-ar-ico").textContent = won ? (spec.isBoss ? "👑" : "🎉") : "💀";
  document.getElementById("v12-ar-title").textContent = won ? `${spec.stage}층 돌파 성공!` : `${spec.stage}층 도전 실패...`;
  document.getElementById("v12-ar-desc").innerHTML = `${detailMsg}${rewardTxt}` +
    (won ? "" : `<br><small style="color:#94a3b8;">검 손실 없음! 검을 더 강화(+${spec.chapter.recLv}강 권장)하거나 패턴을 익혀 재도전하세요.</small>`);

  const nextBtn = document.getElementById("v12-ar-next");
  if (won && spec.stage < 100) {
    nextBtn.textContent = `${spec.stage + 1}층 바로 도전 ▶`;
    nextBtn.onclick = () => startAdventureStage(spec.stage + 1);
  } else {
    nextBtn.textContent = "🔄 다시 도전";
    nextBtn.onclick = () => startAdventureStage(spec.stage);
  }
  document.getElementById("v12-ar-map").onclick = () => stopStageToMap();
  document.getElementById("v12-adv-res").classList.remove("hidden");
}

// === 9대 멀티 뷰·장르 엔진 구현 ===
function launchGenreEngine(spec, sw, power) {
  playing = true;
  const canvas = document.getElementById("v12-adv-canvas");
  const ctx = canvas.getContext("2d");
  const ov = document.getElementById("v12-adv-overlay");
  const hud = document.getElementById("v12-adv-hud-stat");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(320, Math.floor(canvas.clientWidth * dpr));
  canvas.height = Math.max(360, Math.floor(canvas.clientHeight * dpr));
  const W = 380, H = 540;
  const sx = canvas.width / W, sy = canvas.height / H;

  const setHud = (t) => { hud.textContent = t; };
  const beginFrame = () => {
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, spec.chapter.bg1);
    g.addColorStop(1, spec.chapter.bg2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };

  // --- 1) 쿼터뷰 무쌍 ("전부 썰어라!") ---
  if (spec.genre === "musou") {
    const targetKills = 10 + Math.min(18, Math.floor(spec.stage / 4));
    let kills = 0, hp = 100, px = W / 2, py = H * 0.56, slashT = 0, atkCd = 0, spawnT = 0.2;
    let drag = false, tx = px, ty = py;
    const mobs = [];
    const onDown = (e) => {
      drag = true;
      const r = canvas.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width) * W;
      ty = ((e.clientY - r.top) / r.height) * H;
      if (atkCd <= 0) triggerSlash();
    };
    const onMove = (e) => {
      if (!drag) return;
      const r = canvas.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width) * W;
      ty = ((e.clientY - r.top) / r.height) * H;
    };
    const onUp = () => { drag = false; };
    canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    advCleanup = () => {
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    const triggerSlash = () => {
      slashT = 0.2;
      atkCd = sw.element === "thunder" ? 0.24 : 0.32;
      const rad = 94;
      const dmg = 46 * power * (sw.element === "sun" ? 1.25 : 1);
      mobs.forEach((m) => {
        if (Math.hypot(m.x - px, m.y - py) <= rad + m.r) {
          m.hp -= dmg;
          m.hurt = 0.18;
          const a = Math.atan2(m.y - py, m.x - px);
          m.x += Math.cos(a) * 28; m.y += Math.sin(a) * 28;
          if (sw.element === "water") hp = Math.min(100, hp + 2.5);
        }
      });
    };

    let last = performance.now();
    const loop = (now) => {
      if (!playing) return;
      advRaf = requestAnimationFrame(loop);
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      const sec = now / 1000;

      slashT = Math.max(0, slashT - dt);
      atkCd = Math.max(0, atkCd - dt);
      if (atkCd <= 0 && mobs.some((m) => Math.hypot(m.x - px, m.y - py) < 95)) triggerSlash();

      const dx = tx - px, dy = ty - py, d = Math.hypot(dx, dy);
      if (d > 6) { const sp = 240; px += (dx / d) * Math.min(d, sp * dt); py += (dy / d) * Math.min(d, sp * dt); }
      px = Math.max(24, Math.min(W - 24, px)); py = Math.max(40, Math.min(H - 28, py));

      spawnT -= dt;
      if (spawnT <= 0 && mobs.length < 14 && kills + mobs.length < targetKills + 4) {
        spawnT = Math.max(0.32, 0.85 - spec.stage * 0.005);
        const side = Math.floor(Math.random() * 4);
        const mx = side === 0 ? -20 : side === 1 ? W + 20 : Math.random() * W;
        const my = side === 2 ? -20 : side === 3 ? H + 20 : Math.random() * H;
        mobs.push({ x: mx, y: my, r: 20, hp: 100, maxHp: 100, spd: (78 + spec.stage * 0.9) * (sw.element === "ice" ? 0.72 : 1), hurt: 0 });
      }

      for (let i = mobs.length - 1; i >= 0; i--) {
        const m = mobs[i];
        m.hurt = Math.max(0, m.hurt - dt);
        if (m.hp <= 0) { mobs.splice(i, 1); kills++; continue; }
        const a = Math.atan2(py - m.y, px - m.x);
        m.x += Math.cos(a) * m.spd * dt; m.y += Math.sin(a) * m.spd * dt;
        if (Math.hypot(m.x - px, m.y - py) < m.r + 18) {
          hp -= (24 / Math.max(0.45, Math.min(1.6, power))) * dt;
        }
      }

      setHud(`처치 ${kills}/${targetKills} · HP ${Math.ceil(hp)}%`);
      if (kills >= targetKills) return finishStage(spec, true, `복수 물고기 무리 ${kills}마리를 검으로 싹 쓸어버렸습니다!`);
      if (hp <= 0) return finishStage(spec, false, `입에 미끼 문 물고기 떼에 포위당했습니다...`);

      beginFrame();
      // 쿼터뷰 격자 바닥
      ctx.strokeStyle = "rgba(255,255,255,0.07)";
      for (let gx = 0; gx < W; gx += 38) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      for (let gy = 0; gy < H; gy += 38) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }

      // 검기 360도 베기 이펙트
      if (slashT > 0) {
        ctx.save();
        ctx.strokeStyle = sw.glow || "#38bdf8";
        ctx.lineWidth = 10; ctx.globalAlpha = slashT * 4;
        ctx.beginPath(); ctx.arc(px, py - 24, 86, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      mobs.forEach((m) => {
        drawRevengeFish2D(ctx, m.x, m.y, m.r, { bodyCol: spec.chapter.fishCol, finCol: spec.chapter.finCol, dir: px >= m.x ? 1 : -1, hurt: m.hurt }, sec);
      });
      drawFighter2D(ctx, { x: px, y: py + 12, dir: tx >= px ? 1 : -1, swordLevel: sw.lv, sword: curUser.sword, avatar: curUser.avatar, state: slashT > 0 ? "thrust" : "idle", stateT: 0.08, walk: d > 6 ? sec * 14 : 0 }, sec);
    };
    advRaf = requestAnimationFrame(loop);
    return;
  }

  // --- 2) 1인칭 정면 시점 ("날아오는 걸 베어라!") ---
  if (spec.genre === "fps_slash") {
    const need = 10 + Math.min(12, Math.floor(spec.stage / 6));
    let sliced = 0, hp = 100, spawnT = 0.5, slashLane = -1, slashFx = 0;
    const laneX = [W * 0.2, W * 0.5, W * 0.8];
    const flyers = [];

    const onDown = (e) => {
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * W;
      const lane = x < W / 3 ? 0 : x < (W * 2) / 3 ? 1 : 2;
      slashLane = lane; slashFx = 0.22;
      let hitAny = false;
      for (let i = flyers.length - 1; i >= 0; i--) {
        const f = flyers[i];
        if (f.lane === lane && f.z > 0.35) {
          f.hp -= 100 * power;
          hitAny = true;
          if (f.hp <= 0) { flyers.splice(i, 1); sliced++; }
          break;
        }
      }
      if (!hitAny) hp = Math.max(1, hp - 3);
    };
    canvas.addEventListener("pointerdown", onDown);
    advCleanup = () => canvas.removeEventListener("pointerdown", onDown);

    let last = performance.now();
    const loop = (now) => {
      if (!playing) return;
      advRaf = requestAnimationFrame(loop);
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      const sec = now / 1000;
      slashFx = Math.max(0, slashFx - dt);
      spawnT -= dt;
      if (spawnT <= 0 && flyers.length < 5) {
        spawnT = Math.max(0.42, 0.95 - spec.stage * 0.005);
        flyers.push({ lane: Math.floor(Math.random() * 3), z: 0.05, spd: (0.48 + spec.stage * 0.004) * (sw.element === "ice" ? 0.8 : 1), hp: 90 });
      }
      for (let i = flyers.length - 1; i >= 0; i--) {
        const f = flyers[i];
        f.z += f.spd * dt;
        if (f.z >= 1.05) { flyers.splice(i, 1); hp -= 22 / Math.max(0.5, Math.min(1.5, power)); }
      }
      setHud(`절단 ${sliced}/${need} · HP ${Math.ceil(hp)}%`);
      if (sliced >= need) return finishStage(spec, true, `얼굴로 날아드는 피 흘리는 물고기 ${sliced}마리를 정면에서 싹둑 절단했습니다!`);
      if (hp <= 0) return finishStage(spec, false, `정면으로 날아온 낚싯바늘에 안면을 직격당했습니다...`);

      beginFrame();
      // 3레인 원근 소실점 가이드
      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      [0, 1, 2].forEach((i) => {
        ctx.beginPath(); ctx.moveTo(W / 2, 110); ctx.lineTo(laneX[i], H); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.fillRect(i * (W / 3) + 6, H - 96, W / 3 - 12, 82);
        ctx.fillStyle = "#94a3b8"; ctx.font = "900 13px sans-serif"; ctx.textAlign = "center";
        ctx.fillText(i === 0 ? "◀ 좌 터치" : i === 1 ? "● 중 터치" : "우 터치 ▶", laneX[i], H - 50);
      });
      flyers.sort((a, b) => a.z - b.z).forEach((f) => {
        const x = W / 2 + (laneX[f.lane] - W / 2) * f.z;
        const y = 110 + (H - 180) * f.z;
        const r = 10 + f.z * 42;
        drawRevengeFish2D(ctx, x, y, r, { bodyCol: spec.chapter.fishCol, finCol: spec.chapter.finCol, dir: f.lane === 2 ? -1 : 1 }, sec);
      });
      if (slashFx > 0 && slashLane >= 0) {
        const cx = laneX[slashLane];
        ctx.strokeStyle = sw.col; ctx.lineWidth = 8; ctx.globalAlpha = slashFx * 4;
        ctx.beginPath(); ctx.moveTo(cx - 48, H - 180); ctx.lineTo(cx + 48, H - 70); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      // 1인칭 하단 내 검 시점
      ctx.save();
      ctx.translate(W / 2, H - 22);
      ctx.rotate(-Math.PI / 2 + (slashFx > 0 ? (slashLane - 1) * 0.45 : Math.sin(sec * 3) * 0.08));
      drawSword2D(ctx, sw.lv, curUser.sword, sec, 1.35);
      ctx.restore();
    };
    advRaf = requestAnimationFrame(loop);
    return;
  }

  // --- 3) 클래식 JRPG 턴제 ("지혜롭게 싸워라!") ---
  if (spec.genre === "turn_rpg") {
    let myHp = 100, enemyHp = 100, turnBusy = false, guarding = false, skillCd = 0;
    let gaugePos = 0.5, gaugeDir = 1, timingMode = false, pendingAct = null;
    let logMsg = `야생의 [피 흘리는 ${spec.chapter.name} 원혼 물고기]가 나타났다!`;
    const enemySkills = [
      { name: "지렁이 뱉기", dmg: 18 },
      { name: "어업조합 신고", dmg: 22 },
      { name: "변호사 선임(정신공격)", dmg: 20 },
      { name: "바늘 들이박기", dmg: 25 }
    ];

    ov.classList.remove("hidden");
    const renderTurnUI = () => {
      ov.innerHTML = `
        <div style="padding:10px;display:flex;justify-content:space-between;font-size:12px;font-weight:900;">
          <span class="v12-pill blue">내 HP ${Math.ceil(myHp)}%</span>
          <span class="v12-pill red">적 HP ${Math.ceil(enemyHp)}%</span>
        </div>
        <div class="adv-turn-panel">
          <div style="font-size:12px;color:#fef08a;min-height:34px;line-height:1.45;">${esc(logMsg)}</div>
          ${timingMode ? `
            <div style="margin:8px 0;">
              <div style="font-size:11px;color:#7dd3fc;text-align:center;margin-bottom:4px;">⚡ 중앙 초록 구간에 맞춰 탭! (크리티컬 1.7배)</div>
              <div style="position:relative;height:20px;background:#1e293b;border-radius:10px;overflow:hidden;border:1px solid #475569;">
                <div style="position:absolute;left:38%;width:24%;top:0;bottom:0;background:rgba(34,197,94,0.55);"></div>
                <div id="adv-tg-pin" style="position:absolute;left:${gaugePos * 100}%;top:0;bottom:0;width:6px;background:#fde047;transform:translateX(-50%);"></div>
              </div>
              <button id="adv-tg-hit" class="v12-btn-big red" style="margin-top:8px;">💥 지금 타격!</button>
            </div>
          ` : `
            <div class="adv-turn-grid">
              <button class="adv-turn-btn atk" data-t="atk" ${turnBusy ? "disabled" : ""}>⚔️ 베기</button>
              <button class="adv-turn-btn skill" data-t="skill" ${turnBusy || skillCd > 0 ? "disabled" : ""}>${sw.elEmoji} 속성기 ${skillCd > 0 ? `(${skillCd}턴)` : ""}</button>
              <button class="adv-turn-btn guard" data-t="guard" ${turnBusy ? "disabled" : ""}>🛡️ 가드+회복</button>
              <button class="adv-turn-btn taunt" data-t="taunt" ${turnBusy ? "disabled" : ""}>🤡 뻔뻔한 도발</button>
            </div>
          `}
        </div>
      `;
      const hitBtn = document.getElementById("adv-tg-hit");
      if (hitBtn) hitBtn.onclick = () => resolvePlayerAttack();
      ov.querySelectorAll("[data-t]").forEach((b) => {
        b.onclick = () => {
          if (turnBusy) return;
          const t = b.dataset.t;
          if (t === "atk" || t === "skill") {
            pendingAct = t; timingMode = true; gaugePos = 0.1; gaugeDir = 1; renderTurnUI();
          } else if (t === "guard") {
            guarding = true; myHp = Math.min(100, myHp + 16);
            logMsg = "🛡️ 철벽 방어 자세! HP +16% 회복 & 다음 피해 60% 감소!";
            enemyTurn();
          } else {
            // 뻔뻔한 도발: 50% 적 방심(피해+회복), 50% 적 극대노
            if (Math.random() < 0.55) {
              const d = 18 * power;
              enemyHp = Math.max(0, enemyHp - d);
              logMsg = `🤡 "야 넌 원래 매운탕감이야" → 적 멘탈 붕괴! -${Math.round(d)}%`;
            } else {
              logMsg = `🤡 도발 실패! 적이 "이 녀석 반성할 기미가 없다!"며 분노했다!`;
            }
            if (enemyHp <= 0) return finishStage(spec, true, "뻔뻔한 입담으로 복수 물고기를 제압했습니다!");
            enemyTurn();
          }
        };
      });
    };

    const resolvePlayerAttack = () => {
      timingMode = false; turnBusy = true;
      const crit = gaugePos >= 0.36 && gaugePos <= 0.64;
      const base = pendingAct === "skill" ? 38 : 24;
      if (pendingAct === "skill") skillCd = 2;
      const dmg = base * power * (crit ? 1.7 : 1.0);
      enemyHp = Math.max(0, enemyHp - dmg);
      if (sw.element === "water") myHp = Math.min(100, myHp + 8);
      logMsg = `${crit ? "💥 PERFECT CRITICAL! " : "⚔️ "}${pendingAct === "skill" ? sw.elName + " 속성기" : "베기"} 적중! (-${Math.round(dmg)}%)`;
      renderTurnUI();
      if (enemyHp <= 0) return setTimeout(() => finishStage(spec, true, `턴제 승부에서 완벽한 크리티컬로 승리했습니다!`), 450);
      enemyTurn();
    };

    const enemyTurn = () => {
      turnBusy = true;
      renderTurnUI();
      setTimeout(() => {
        if (!playing) return;
        const sk = enemySkills[Math.floor(Math.random() * enemySkills.length)];
        let d = (sk.dmg / Math.max(0.45, Math.min(1.5, power))) * (guarding ? 0.4 : 1);
        guarding = false;
        if (skillCd > 0) skillCd--;
        myHp = Math.max(0, myHp - d);
        logMsg = `🐟 적의 [${sk.name}]! 내 HP -${Math.round(d)}%`;
        turnBusy = false;
        if (myHp <= 0) return finishStage(spec, false, `적의 [${sk.name}]에 당해 쓰러졌습니다...`);
        renderTurnUI();
      }, 750);
    };

    renderTurnUI();
    let last = performance.now();
    const loop = (now) => {
      if (!playing) return;
      advRaf = requestAnimationFrame(loop);
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      const sec = now / 1000;
      if (timingMode) {
        gaugePos += gaugeDir * 1.45 * dt;
        if (gaugePos >= 0.96) { gaugePos = 0.96; gaugeDir = -1; }
        if (gaugePos <= 0.04) { gaugePos = 0.04; gaugeDir = 1; }
        const pin = document.getElementById("adv-tg-pin");
        if (pin) pin.style.left = `${gaugePos * 100}%`;
      }
      setHud(`턴제 · 적 ${Math.ceil(enemyHp)}%`);
      beginFrame();
      // 레트로 턴제 배틀 배경
      ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(0, 260, W, 110);
      drawFighter2D(ctx, { x: 96, y: 292, dir: 1, swordLevel: sw.lv, sword: curUser.sword, avatar: curUser.avatar, state: turnBusy ? "thrust" : "idle", stateT: 0.08, walk: 0 }, sec);
      drawRevengeFish2D(ctx, 278, 224 + Math.sin(sec * 4) * 8, 46, { bodyCol: spec.chapter.fishCol, finCol: spec.chapter.finCol, dir: -1, boss: true }, sec);
    };
    advRaf = requestAnimationFrame(loop);
    return;
  }

  // --- 4) 횡스크롤 러닝 액션 ("뛰면서 베어라!" — 점프+공중베기 동시 입력) ---
  if (spec.genre === "runner") {
    const goalDist = 100;
    let dist = 0, hp = 100, py = 330, vy = 0, slashT = 0, spawnT = 0.6;
    const obs = [];
    ov.classList.remove("hidden");
    ov.innerHTML = `
      <div></div>
      <div style="display:flex;gap:10px;padding:12px;">
        <button id="adv-run-jump" class="v12-btn-big blue" style="flex:1;height:62px;">⬆️ 점프</button>
        <button id="adv-run-slash" class="v12-btn-big red" style="flex:1;height:62px;">⚔️ 공중 베기</button>
      </div>
    `;
    const doJump = (e) => { e.preventDefault(); if (py >= 329) vy = -590; };
    const doSlash = (e) => {
      e.preventDefault();
      slashT = 0.24;
      for (let i = obs.length - 1; i >= 0; i--) {
        const o = obs[i];
        if (o.x > 55 && o.x < 195 && Math.abs(o.y - (py - 28)) < 68) {
          o.hp -= 100 * power;
          if (o.hp <= 0) obs.splice(i, 1);
        }
      }
    };
    document.getElementById("adv-run-jump").addEventListener("pointerdown", doJump, { passive: false });
    document.getElementById("adv-run-slash").addEventListener("pointerdown", doSlash, { passive: false });

    let last = performance.now();
    const loop = (now) => {
      if (!playing) return;
      advRaf = requestAnimationFrame(loop);
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      const sec = now / 1000;
      dist += 11.5 * dt;
      slashT = Math.max(0, slashT - dt);
      vy += 1550 * dt; py += vy * dt;
      if (py >= 330) { py = 330; vy = 0; }
      spawnT -= dt;
      if (spawnT <= 0) {
        spawnT = Math.max(0.55, 1.08 - spec.stage * 0.004);
        obs.push({ x: W + 30, y: Math.random() < 0.5 ? 305 : 230, hp: 85 });
      }
      for (let i = obs.length - 1; i >= 0; i--) {
        const o = obs[i];
        o.x -= (240 + spec.stage * 1.4) * dt;
        if (o.x < -30) { obs.splice(i, 1); continue; }
        if (Math.abs(o.x - 86) < 28 && Math.abs(o.y - (py - 28)) < 34) {
          obs.splice(i, 1);
          hp -= 24 / Math.max(0.5, Math.min(1.5, power));
        }
      }
      setHud(`돌파 ${Math.min(100, Math.floor(dist))}% · HP ${Math.ceil(hp)}%`);
      if (dist >= goalDist) return finishStage(spec, true, `${spec.chapter.name} 구간을 전속력으로 베어 돌파했습니다!`);
      if (hp <= 0) return finishStage(spec, false, `튀어 오르는 복수 갈치 떼에 걸려 넘어졌습니다...`);

      beginFrame();
      ctx.fillStyle = "#334155"; ctx.fillRect(0, 330, W, 210);
      ctx.fillStyle = "#facc15"; ctx.fillRect(0, 330, W, 4);
      obs.forEach((o) => drawRevengeFish2D(ctx, o.x, o.y, 20, { bodyCol: spec.chapter.fishCol, finCol: spec.chapter.finCol, dir: -1 }, sec));
      drawFighter2D(ctx, { x: 86, y: py, dir: 1, swordLevel: sw.lv, sword: curUser.sword, avatar: curUser.avatar, state: slashT > 0 ? "thrust" : "idle", stateT: 0.08, walk: sec * 18 }, sec);
    };
    advRaf = requestAnimationFrame(loop);
    return;
  }

  // --- 5) 탑뷰 탄막 생존 ("피하고 쳐라!") ---
  if (spec.genre === "danmaku") {
    let hp = 100, bossHp = 100, px = W / 2, py = H * 0.78, drag = false, fireT = 0, bShotT = 0.5;
    const bullets = [], myShots = [];
    const onDown = (e) => { drag = true; onMove(e); };
    const onMove = (e) => {
      if (!drag) return;
      const r = canvas.getBoundingClientRect();
      px = Math.max(22, Math.min(W - 22, ((e.clientX - r.left) / r.width) * W));
      py = Math.max(150, Math.min(H - 26, ((e.clientY - r.top) / r.height) * H));
    };
    const onUp = () => { drag = false; };
    canvas.addEventListener("pointerdown", onDown); window.addEventListener("pointermove", onMove); window.addEventListener("pointerup", onUp);
    advCleanup = () => { canvas.removeEventListener("pointerdown", onDown); window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp); };

    let last = performance.now();
    const loop = (now) => {
      if (!playing) return;
      advRaf = requestAnimationFrame(loop);
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      const sec = now / 1000;
      const bx = W / 2 + Math.sin(sec * 1.4) * 110, by = 92;

      fireT -= dt;
      if (fireT <= 0) { fireT = 0.19; myShots.push({ x: px, y: py - 20 }); }
      bShotT -= dt;
      if (bShotT <= 0) {
        bShotT = Math.max(0.32, 0.78 - spec.stage * 0.004);
        const cnt = 5 + Math.min(6, Math.floor(spec.stage / 16));
        for (let i = 0; i < cnt; i++) {
          const a = (Math.PI * 0.15) + (i / (cnt - 1)) * (Math.PI * 0.7) + Math.sin(sec * 2) * 0.12;
          const sp = (145 + spec.stage * 1.1) * (sw.element === "ice" ? 0.78 : 1);
          bullets.push({ x: bx, y: by + 18, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp });
        }
      }

      for (let i = myShots.length - 1; i >= 0; i--) {
        const s = myShots[i]; s.y -= 420 * dt;
        if (s.y < -10) { myShots.splice(i, 1); continue; }
        if (Math.hypot(s.x - bx, s.y - by) < 38) {
          myShots.splice(i, 1);
          bossHp -= 3.6 * power;
        }
      }
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i]; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.y > H + 20 || b.x < -20 || b.x > W + 20) { bullets.splice(i, 1); continue; }
        if (Math.hypot(b.x - px, b.y - py) < 15) {
          bullets.splice(i, 1);
          hp -= 20 / Math.max(0.5, Math.min(1.4, power));
        }
      }

      setHud(`코어 ${Math.ceil(Math.max(0, bossHp))}% · HP ${Math.ceil(hp)}%`);
      if (bossHp <= 0) return finishStage(spec, true, `탄막 지옥을 뚫고 심해 코어를 완벽히 박살냈습니다!`);
      if (hp <= 0) return finishStage(spec, false, `보라색 심연 탄막에 피격당했습니다...`);

      beginFrame();
      drawRevengeFish2D(ctx, bx, by, 34, { bodyCol: spec.chapter.fishCol, finCol: spec.chapter.finCol, boss: true }, sec);
      ctx.fillStyle = sw.col;
      myShots.forEach((s) => { ctx.fillRect(s.x - 3, s.y - 10, 6, 16); });
      bullets.forEach((b) => {
        ctx.fillStyle = "#f43f5e"; ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.arc(px, py, 12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5; ctx.stroke();
    };
    advRaf = requestAnimationFrame(loop);
    return;
  }

  // --- 6) 노을 실루엣 발도전 ("느낌표에 베어라!") ---
  if (spec.genre === "iaido") {
    let phase = "wait", timer = 1.6 + Math.random() * 2.2, fakeDone = false, fakeShow = 0;
    const reactLimit = Math.max(0.28, (0.58 - spec.stage * 0.0028) * Math.min(1.45, Math.max(0.65, power)));
    let reactElapsed = 0;
    const onTap = () => {
      if (phase === "wait") {
        finishStage(spec, false, `부정출발! 갈매기 페이크에 속아 너무 일찍 검을 뽑았습니다!`);
      } else if (phase === "go") {
        finishStage(spec, true, `⚡ 반응속도 ${Math.round(reactElapsed * 1000)}ms! 완벽한 일도양단!`);
      }
    };
    canvas.addEventListener("pointerdown", onTap);
    advCleanup = () => canvas.removeEventListener("pointerdown", onTap);

    let last = performance.now();
    const loop = (now) => {
      if (!playing) return;
      advRaf = requestAnimationFrame(loop);
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      const sec = now / 1000;
      if (phase === "wait") {
        timer -= dt;
        if (!fakeDone && timer < 1.1 && Math.random() < 0.04) { fakeDone = true; fakeShow = 0.55; }
        if (fakeShow > 0) fakeShow -= dt;
        if (timer <= 0) { phase = "go"; reactElapsed = 0; }
      } else if (phase === "go") {
        reactElapsed += dt;
        if (reactElapsed > reactLimit) return finishStage(spec, false, `반응이 늦어 적의 발도술에 베였습니다! (제한 ${Math.round(reactLimit * 1000)}ms)`);
      }
      setHud(phase === "go" ? "❗ 지금 터치!!" : "집중...");
      ctx.setTransform(sx, 0, 0, sy, 0, 0);
      const sg = ctx.createLinearGradient(0, 0, 0, H);
      sg.addColorStop(0, "#450a0a"); sg.addColorStop(0.55, "#ea580c"); sg.addColorStop(1, "#090d16");
      ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#fef08a"; ctx.beginPath(); ctx.arc(W / 2, 230, 88, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#090d16"; ctx.fillRect(0, 355, W, 185);
      drawFighter2D(ctx, { x: 90, y: 355, dir: 1, swordLevel: sw.lv, sword: curUser.sword, avatar: curUser.avatar, state: "idle", walk: 0 }, sec);
      drawRevengeFish2D(ctx, 290, 315, 34, { bodyCol: "#0f172a", finCol: "#020617", eyeCol: "#ef4444", dir: -1, boss: true }, sec);

      ctx.textAlign = "center";
      if (phase === "go") {
        ctx.font = "900 84px sans-serif"; ctx.fillStyle = "#fef08a"; ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 8;
        ctx.strokeText("❗", W / 2, 210); ctx.fillText("❗", W / 2, 210);
      } else if (fakeShow > 0) {
        ctx.font = "900 40px sans-serif"; ctx.fillStyle = "#cbd5e1";
        ctx.fillText("🐦 끼룩...", W / 2, 180);
      } else {
        ctx.font = "800 16px sans-serif"; ctx.fillStyle = "#fecaca";
        ctx.fillText("❗ 뜰 때까지 절대 누르지 마세요...", W / 2, 110);
      }
    };
    advRaf = requestAnimationFrame(loop);
    return;
  }

  // --- 7) 리듬 카운터 방어전 ("받아쳐라!") ---
  if (spec.genre === "rhythm") {
    const need = 6 + Math.min(8, Math.floor(spec.stage / 12));
    let hitCnt = 0, hp = 100, spawnT = 0.5, flashT = 0;
    const notes = [];
    const targetY = 390;
    const onTap = () => {
      flashT = 0.16;
      const idx = notes.findIndex((n) => Math.abs(n.y - targetY) < 42);
      if (idx >= 0) { notes.splice(idx, 1); hitCnt++; }
      else { hp -= 14; }
    };
    canvas.addEventListener("pointerdown", onTap);
    advCleanup = () => canvas.removeEventListener("pointerdown", onTap);

    let last = performance.now();
    const loop = (now) => {
      if (!playing) return;
      advRaf = requestAnimationFrame(loop);
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      const sec = now / 1000;
      flashT = Math.max(0, flashT - dt);
      spawnT -= dt;
      if (spawnT <= 0 && notes.length < 4) {
        spawnT = Math.max(0.5, 1.05 - spec.stage * 0.004);
        notes.push({ y: 95, spd: (230 + spec.stage * 2.1) * (sw.element === "ice" ? 0.82 : 1) });
      }
      for (let i = notes.length - 1; i >= 0; i--) {
        notes[i].y += notes[i].spd * dt;
        if (notes[i].y > targetY + 46) { notes.splice(i, 1); hp -= 25 / Math.max(0.5, Math.min(1.5, power)); }
      }
      setHud(`반사 ${hitCnt}/${need} · HP ${Math.ceil(hp)}%`);
      if (hitCnt >= need) return finishStage(spec, true, `보스가 던진 닻 ${hitCnt}개를 완벽한 박자로 되받아쳐 역관광했습니다!`);
      if (hp <= 0) return finishStage(spec, false, `박자를 놓쳐 거대 닻에 깔렸습니다...`);

      beginFrame();
      drawRevengeFish2D(ctx, W / 2, 85, 36, { bodyCol: spec.chapter.fishCol, finCol: spec.chapter.finCol, boss: true }, sec);
      ctx.strokeStyle = flashT > 0 ? "#4ade80" : "#facc15";
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(W / 2, targetY, 34, 0, Math.PI * 2); ctx.stroke();
      ctx.font = "900 13px sans-serif"; ctx.fillStyle = "#fef08a"; ctx.textAlign = "center";
      ctx.fillText("링에 겹칠 때 화면 터치!", W / 2, targetY + 62);
      notes.forEach((n) => {
        ctx.font = "34px sans-serif"; ctx.fillText("⚓", W / 2, n.y + 12);
      });
    };
    advRaf = requestAnimationFrame(loop);
    return;
  }

  // --- 8) 메이드 인 와리오 병맛 6종! ---
  if (spec.genre === "wario") {
    ov.classList.remove("hidden");
    const wt = spec.warioType;
    let tLeft = 5.0;

    // 0: 미끼 뽑기 (천천히 꾹 눌러 안전구간 유지)
    if (wt === 0) {
      let prog = 0, anger = 0, pulling = false;
      ov.innerHTML = `
        <div style="padding:12px;text-align:center;">
          <div class="v12-card hot">
            <b style="color:#fde047;">🎣 미끼 뽑기!</b>
            <div style="font-size:12px;margin-top:4px;">우는 우럭 입에서 바늘을 뽑아라!<br>너무 오래 꾹 누르면 아파서 흑화함 (끊어서 당기기!)</div>
            <div style="margin-top:8px;font-size:11px;">진행도 <span id="w-p">0%</span> · 우럭 분노 <span id="w-a" style="color:#fb7185;">0%</span></div>
          </div>
        </div>
        <div style="padding:14px;"><button id="w-pull" class="v12-btn-big blue" style="height:64px;">🪝 바늘 살살 당기기 (길게/끊어 누르기)</button></div>
      `;
      const btn = document.getElementById("w-pull");
      btn.addEventListener("pointerdown", (e) => { e.preventDefault(); pulling = true; });
      window.addEventListener("pointerup", () => { pulling = false; });
      tLeft = 7.0;
      let last = performance.now();
      const loop = (now) => {
        if (!playing) return;
        advRaf = requestAnimationFrame(loop);
        const dt = Math.min(0.04, (now - last) / 1000); last = now;
        tLeft -= dt;
        if (pulling) { prog += 38 * dt; anger += 58 * dt; }
        else { anger = Math.max(0, anger - 65 * dt); }
        setHud(`${tLeft.toFixed(1)}초`);
        const pe = document.getElementById("w-p"), ae = document.getElementById("w-a");
        if (pe) pe.textContent = `${Math.min(100, Math.floor(prog))}%`;
        if (ae) ae.textContent = `${Math.min(100, Math.floor(anger))}%`;
        beginFrame();
        drawRevengeFish2D(ctx, W / 2, H / 2, 58, { bodyCol: anger > 60 ? "#dc2626" : spec.chapter.fishCol, finCol: spec.chapter.finCol, hurt: pulling ? 0.1 : 0 }, now / 1000);
        if (prog >= 100) return finishStage(spec, true, "우럭 입속 바늘을 깔끔하게 뽑아 감동시키고 통과했습니다!");
        if (anger >= 100) return finishStage(spec, false, "너무 세게 당겨서 우럭이 흑화 폭주했습니다!");
        if (tLeft <= 0) return finishStage(spec, false, "시간 초과! 우럭이 참다못해 물었습니다!");
      };
      advRaf = requestAnimationFrame(loop);
      return;
    }

    // 1: 피 묻은 물고기 얼굴 화면 닦고 베기
    if (wt === 1) {
      let dirt = 100;
      ov.innerHTML = `<div style="padding:12px;text-align:center;"><div class="v12-card hot"><b>🧼 시야 차단! 손가락으로 빡빡 문질러 닦아라!</b></div></div><div></div>`;
      const wipe = () => { dirt = Math.max(0, dirt - 3.2); };
      canvas.addEventListener("pointermove", wipe);
      canvas.addEventListener("pointerdown", wipe);
      advCleanup = () => { canvas.removeEventListener("pointermove", wipe); canvas.removeEventListener("pointerdown", wipe); };
      tLeft = 5.5;
      let last = performance.now();
      const loop = (now) => {
        if (!playing) return;
        advRaf = requestAnimationFrame(loop);
        const dt = Math.min(0.04, (now - last) / 1000); last = now;
        tLeft -= dt;
        setHud(`닦기 ${Math.ceil(100 - dirt)}% · ${tLeft.toFixed(1)}초`);
        beginFrame();
        ctx.save();
        ctx.globalAlpha = Math.max(0.05, dirt / 100);
        drawRevengeFish2D(ctx, W / 2, H / 2, 128, { bodyCol: "#991b1b", finCol: "#450a0a", boss: true }, now / 1000);
        ctx.restore();
        if (dirt <= 0) return finishStage(spec, true, "화면에 쩍 달라붙은 피 묻은 물고기를 닦아내고 일격에 날려버렸습니다!");
        if (tLeft <= 0) return finishStage(spec, false, "시야가 막힌 채 물고기 비린내에 기절했습니다...");
      };
      advRaf = requestAnimationFrame(loop);
      return;
    }

    // 2: 물고기 청문회 (3.5초 안에 뻔뻔한 변명 고르기)
    if (wt === 2) {
      const qs = [
        { q: '판사 광어: "어제 서해안에서 우럭 47마리 잡은 거 맞지?!"', ok: "전 채식주의자입니다", bad: ["맛있던데요?", "50마리인데요?"] },
        { q: '판사 꽃게: "내 집게발을 어망에 쑤셔 넣은 이유를 대라!"', ok: "손이 미끄러졌습니다", bad: ["간장게장 담그려고요", "돈이 급했습니다"] },
        { q: '판사 참돔: "황금 입질 떴다고 눈 뒤집힌 거 다 봤다!"', ok: "방생하려고 잡았습니다", bad: ["개꿀이던데요", "한 번만 더 잡을게요"] }
      ];
      const item = qs[spec.stage % qs.length];
      const opts = [item.ok, ...item.bad].sort(() => Math.random() - 0.5);
      ov.innerHTML = `
        <div style="padding:14px;margin-top:40px;">
          <div class="v12-card hot">
            <b style="color:#fde047;">⚖️ 서해안 물고기 청문회</b>
            <div style="font-size:14px;margin:10px 0;line-height:1.5;">${item.q}</div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${opts.map((o) => `<button class="v12-btn-big blue" data-ans="${esc(o)}">${esc(o)}</button>`).join("")}
            </div>
          </div>
        </div><div></div>
      `;
      ov.querySelectorAll("[data-ans]").forEach((b) => {
        b.onclick = () => {
          if (b.dataset.ans === item.ok) finishStage(spec, true, `"${item.ok}" — 뻔뻔한 변명이 먹혀 무죄 석방되었습니다!`);
          else finishStage(spec, false, `판사 광어: "괘씸죄 추가! 어망 감옥 100년형!"`);
        };
      });
      tLeft = 4.2;
      let last = performance.now();
      const loop = (now) => {
        if (!playing) return;
        advRaf = requestAnimationFrame(loop);
        tLeft -= Math.min(0.04, (now - last) / 1000); last = now;
        setHud(`청문회 ${tLeft.toFixed(1)}초`);
        beginFrame();
        drawRevengeFish2D(ctx, W / 2, 430, 48, { bodyCol: "#64748b", finCol: "#1e293b", boss: true }, now / 1000);
        if (tLeft <= 0) return finishStage(spec, false, `묵비권 행사로 유죄 판결!`);
      };
      advRaf = requestAnimationFrame(loop);
      return;
    }

    // 3: 가짜 +29→+30강(성공 99.9%) 유혹 5초 참기!
    if (wt === 3) {
      ov.innerHTML = `
        <div style="padding:18px;margin-top:80px;text-align:center;">
          <div class="v12-card hot">
            <div style="font-size:12px;color:#fda4af;">🚨 긴급 버그 발견! 무료 강화 찬스!</div>
            <div style="font-size:22px;font-weight:900;color:#fde047;margin:8px 0;">+29 → +30강 (성공 99.9%!)</div>
            <div style="font-size:12px;color:#cbd5e1;margin-bottom:12px;">지금 안 누르면 평생 후회합니다!!</div>
            <button id="w-trap-enh" class="v12-btn-big red" style="height:64px;font-size:18px;">🔨 공짜 +30강 지금 누르기!!</button>
          </div>
        </div><div></div>
      `;
      document.getElementById("w-trap-enh").onclick = () => finishStage(spec, false, "ㅋㅋㅋ 가짜 +30강 유혹 버튼에 속아 함정이 폭발했습니다!");
      tLeft = 5.0;
      let last = performance.now();
      const loop = (now) => {
        if (!playing) return;
        advRaf = requestAnimationFrame(loop);
        tLeft -= Math.min(0.04, (now - last) / 1000); last = now;
        setHud(`참기 ${tLeft.toFixed(1)}초`);
        beginFrame();
        if (tLeft <= 0) return finishStage(spec, true, "강화 유혹을 5초간 완벽히 참아내며 멘탈 승리!");
      };
      advRaf = requestAnimationFrame(loop);
      return;
    }

    // 4: 가짜 패치 알림 배너(v9.9.9) 무시하기!
    if (wt === 4) {
      ov.innerHTML = `
        <div style="padding:10px;">
          <div id="w-fake-patch" style="background:linear-gradient(90deg,#0284c7,#7c3aed);padding:12px;border-radius:12px;display:flex;justify-content:space-between;align-items:center;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,0.5);">
            <span style="font-size:12px;font-weight:900;">✨ 새 패치 (v9.9.9)가 적용되었습니다!</span>
            <button class="v12-mini-btn real">새로고침</button>
          </div>
          <div class="v12-card" style="margin-top:20px;text-align:center;">
            <div style="font-size:13px;color:#94a3b8;">화면 어딘가에 함정이 숨어있습니다...<br>가짜 알림을 무시하고 4.5초 버티거나 진짜 탈출구를 찾으세요!</div>
          </div>
        </div>
        <div style="padding:10px;text-align:right;"><button id="w-real-exit" style="background:none;border:none;color:rgba(148,163,184,0.35);font-size:11px;">[진짜 통과]</button></div>
      `;
      document.getElementById("w-fake-patch").onclick = () => finishStage(spec, false, "우리 게임 UI랑 똑같은 가짜 v9.9.9 패치 배너에 낚였습니다! 😂");
      document.getElementById("w-real-exit").onclick = () => finishStage(spec, true, "숨겨진 진짜 통과 버튼을 찾아 가짜 패치를 간파했습니다!");
      tLeft = 4.5;
      let last = performance.now();
      const loop = (now) => {
        if (!playing) return;
        advRaf = requestAnimationFrame(loop);
        tLeft -= Math.min(0.04, (now - last) / 1000); last = now;
        setHud(`버티기 ${tLeft.toFixed(1)}초`);
        beginFrame();
        if (tLeft <= 0) return finishStage(spec, true, "가짜 v9.9.9 패치 알림에 안 속고 쿨하게 무시했습니다!");
      };
      advRaf = requestAnimationFrame(loop);
      return;
    }

    // 5: 미끼 협상 (우럭과의 3초 심리전)
    ov.innerHTML = `
      <div style="padding:14px;margin-top:36px;">
        <div class="v12-card hot">
          <b style="color:#fde047;">🪱 분노한 우럭의 미끼 클레임</b>
          <div style="font-size:13px;margin:8px 0;">우럭: "이 지렁이 퍽퍽해서 못 먹겠다! 당장 한우 떡밥으로 바꿔와!"</div>
          <div style="display:flex;flex-direction:column;gap:7px;">
            <button id="w-n1" class="v12-btn-big red">🔪 그냥 회 떠먹는다 (검으로 승부)</button>
            <button id="w-n2" class="v12-btn-big blue">🙇 정중히 사과한다 (70% 통과)</button>
          </div>
        </div>
      </div><div></div>
    `;
    document.getElementById("w-n1").onclick = () => {
      if (power >= 0.7) finishStage(spec, true, "협상 결렬! 검 한 방에 신선한 우럭회로 만들어 돌파했습니다!");
      else finishStage(spec, false, "공격력이 부족해 오히려 우럭에게 회 떠였습니다...");
    };
    document.getElementById("w-n2").onclick = () => {
      if (Math.random() < 0.72) finishStage(spec, true, "우럭이 진심 어린 사과에 감동해 길을 비켜주었습니다!");
      else finishStage(spec, false, '우럭: "진정성이 없다!"며 뒤통수를 후려쳤습니다!');
    };
    tLeft = 4.5;
    let last = performance.now();
    const loop = (now) => {
      if (!playing) return;
      advRaf = requestAnimationFrame(loop);
      tLeft -= Math.min(0.04, (now - last) / 1000); last = now;
      setHud(`협상 ${tLeft.toFixed(1)}초`);
      beginFrame();
      drawRevengeFish2D(ctx, W / 2, 420, 48, { bodyCol: spec.chapter.fishCol, finCol: spec.chapter.finCol }, now / 1000);
      if (tLeft <= 0) return finishStage(spec, false, "우럭의 인내심이 바닥나 물어뜯겼습니다!");
    };
    advRaf = requestAnimationFrame(loop);
    return;
  }

  // --- 9) 백뷰 거대 보스전 (매 10층 고정!) ---
  let myHp = 100, bossHp = 100, myLane = 1, atkCd = 0, slashT = 0;
  let warnLanes = [], warnT = 0, nextWarnT = 1.4, groggyT = 0, timeLeft = 35;
  const lanesX = [78, W / 2, W - 78];

  ov.classList.remove("hidden");
  ov.innerHTML = `
    <div style="padding:8px 12px;">
      <div style="font-size:12px;font-weight:900;color:#fde047;text-align:center;margin-bottom:4px;">${spec.chapter.boss}</div>
      <div class="v12-hp-bar-bg"><div id="adv-boss-hp" class="v12-hp-fill" style="background:linear-gradient(90deg,#ef4444,#f59e0b);"></div></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1.4fr 1fr;gap:8px;padding:12px;">
      <button id="adv-b-left" class="v12-btn-big gray" style="height:60px;">◀ 좌회피</button>
      <button id="adv-b-atk" class="v12-btn-big red" style="height:60px;">⚔️ 극딜 베기</button>
      <button id="adv-b-right" class="v12-btn-big gray" style="height:60px;">우회피 ▶</button>
    </div>
  `;
  document.getElementById("adv-b-left").addEventListener("pointerdown", (e) => { e.preventDefault(); myLane = Math.max(0, myLane - 1); }, { passive: false });
  document.getElementById("adv-b-right").addEventListener("pointerdown", (e) => { e.preventDefault(); myLane = Math.min(2, myLane + 1); }, { passive: false });
  document.getElementById("adv-b-atk").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (atkCd > 0) return;
    atkCd = sw.element === "thunder" ? 0.22 : 0.30;
    slashT = 0.2;
    const dmg = (groggyT > 0 ? 11.5 : 5.8) * power * (sw.element === "sun" ? 1.25 : 1);
    bossHp = Math.max(0, bossHp - dmg);
    if (sw.element === "water") myHp = Math.min(100, myHp + 2);
  }, { passive: false });

  let last = performance.now();
  const loop = (now) => {
    if (!playing) return;
    advRaf = requestAnimationFrame(loop);
    const dt = Math.min(0.04, (now - last) / 1000); last = now;
    const sec = now / 1000;
    timeLeft = Math.max(0, timeLeft - dt);
    atkCd = Math.max(0, atkCd - dt);
    slashT = Math.max(0, slashT - dt);
    groggyT = Math.max(0, groggyT - dt);

    if (sw.element === "fire" || sw.element === "poison") {
      bossHp = Math.max(0, bossHp - 1.5 * power * dt);
    }

    // 붉은 장판 패턴 (2개 레인 예고 -> 터짐 -> 회피 성공 시 가끔 그로기 찬스!)
    if (warnT > 0) {
      warnT -= dt;
      if (warnT <= 0) {
        if (warnLanes.includes(myLane)) {
          myHp -= 28 / Math.max(0.45, Math.min(1.5, power));
        } else if (Math.random() < 0.45) {
          groggyT = 2.4;
        }
        warnLanes = [];
        nextWarnT = Math.max(0.85, 1.65 - spec.stage * 0.006);
      }
    } else if (groggyT <= 0) {
      nextWarnT -= dt;
      if (nextWarnT <= 0) {
        const safe = Math.floor(Math.random() * 3);
        warnLanes = [0, 1, 2].filter((l) => l !== safe);
        warnT = Math.max(0.68, 1.15 - spec.stage * 0.004);
      }
    }

    const hpBar = document.getElementById("adv-boss-hp");
    if (hpBar) hpBar.style.width = `${Math.max(0, bossHp)}%`;
    setHud(`HP ${Math.ceil(myHp)}% · ${Math.ceil(timeLeft)}초`);

    if (bossHp <= 0) return finishStage(spec, true, `👑 ${spec.chapter.boss}을(를) 완벽히 토벌했습니다!`);
    if (myHp <= 0) return finishStage(spec, false, `${spec.chapter.boss}의 붉은 장판 강타에 쓰러졌습니다...`);
    if (timeLeft <= 0) return finishStage(spec, false, `시간 초과! 보스 HP가 ${Math.ceil(bossHp)}% 남았습니다. 검을 더 강화하세요!`);

    beginFrame();
    // 3D 백뷰 원근 바닥 3레인
    [0, 1, 2].forEach((l) => {
      const isWarn = warnLanes.includes(l);
      ctx.fillStyle = isWarn ? `rgba(239, 68, 68, ${0.35 + Math.sin(sec * 24) * 0.2})` : "rgba(255,255,255,0.06)";
      ctx.fillRect(l * (W / 3) + 8, 250, W / 3 - 16, 190);
      if (isWarn) {
        ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 3;
        ctx.strokeRect(l * (W / 3) + 8, 250, W / 3 - 16, 190);
      }
    });

    // 거대 보스 (화면 상단 정면 압도!)
    drawRevengeFish2D(ctx, W / 2, 165 + Math.sin(sec * 3) * 8, groggyT > 0 ? 64 : 74, {
      bodyCol: groggyT > 0 ? "#94a3b8" : spec.chapter.fishCol,
      finCol: spec.chapter.finCol,
      boss: true,
      hurt: slashT > 0 ? 0.2 : 0
    }, sec);
    if (groggyT > 0) {
      ctx.font = "900 18px sans-serif"; ctx.fillStyle = "#fde047"; ctx.textAlign = "center";
      ctx.fillText("⚡ 그로기! 극딜 연타 찬스!!", W / 2, 244);
    }

    // 내 아바타 (등 뒤 백뷰)
    const px = lanesX[myLane];
    drawFighter2D(ctx, { x: px, y: 412, dir: 1, swordLevel: sw.lv, sword: curUser.sword, avatar: curUser.avatar, state: slashT > 0 ? "thrust" : "idle", stateT: 0.08, walk: 0 }, sec);
    if (slashT > 0) {
      ctx.strokeStyle = sw.col; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(px - 36, 210); ctx.lineTo(px + 36, 140); ctx.stroke();
    }
  };
  advRaf = requestAnimationFrame(loop);
}
