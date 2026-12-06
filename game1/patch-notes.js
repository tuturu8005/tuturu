import { rtdb } from "./firebase-config.js";
import { ref, set, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

export const APP_VERSION = "v1.2.0";
const LIVE_VER_REF = "live_patch_version";

export const PATCH_NOTES = [
  {
    ver: "v1.2.0",
    date: "2026.12",
    title: "대형 확장팩: 콜로세움 펜싱(AI/실시간 진검승부) & 100층 모험 《서해의 역습》",
    items: [
      "신규 콘텐츠 [⚔️ 전투 — 콜로세움]: 2D 사이드뷰 실시간 펜싱 단판(30초) 오픈! 이동·점프 중 찌르기/패링/페이크 동시 입력 지원",
      "AI 1:1 유령전(실제 유저 DB 매칭 · 일일 12회 · 상대 강화별 기하급수 상금 & 하극상 잭팟) 구현",
      "실시간 1:1 대전: 온라인 상태 표시 · 오프라인 도발 편지 10종 · 비동기 신청 · 진검승부(패자 0강 리셋 / 승자 상대 검 판매가 1.5배 획득 · 검 걸기 서약서 필수) & 친선전",
      "신규 콘텐츠 [🗺️ 모험 — 서해의 역습 1~100층]: 피 흘리며 복수하는 로우폴리 물고기 10챕터 스토리 + 매 층 뷰·장르가 바뀌는 9대 멀티장르 & 병맛 스테이지",
      "검 +11강~+30강 판매가 기하급수 대폭 상향 (강화 확률·비용은 기존 유지)",
      "랭킹에 [⚔️ 콜로세움] · [🗺️ 모험] 탭 추가 및 패치 배너 UI/버전 비교 개선"
    ]
  },
  {
    ver: "v1.1.2",
    date: "2026.12",
    title: "혼돈 도형 흘려보내기 · 혼돈 골드 밸런스 & UI 마감",
    items: [
      "혼돈 퀴즈에 화면 전체 도형 흘려보내기 추가(살짝 느린 템포)",
      "혼돈 심연 전리품 및 관측자 퀴즈 골드 수급 ~20% 너프",
      "검 강화 홈 UI 개편 및 로그인 로딩 화면 · 멀티 동기화 안정화"
    ]
  },
  {
    ver: "v1.1.1",
    date: "2026.12",
    title: "검 30강·12종·8속성 · 3D 서해안 & 혼돈 심연",
    items: [
      "12종 무기 × 8대 속성 + +30강 확장 및 0강 리롤 쿨타임 도입",
      "3D 서해안 낚시터(부둣가·갯벌·갯바위) 및 혼돈 심연 피버 구현",
      "물고기 도감·무기 도감·대어 랭킹 및 실시간 패치 배너 추가"
    ]
  }
];

function escHtml(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// 서버 버전이 현재 앱 버전보다 실제로 높을 때만 true (예: v1.2.0 > v1.1.2)
function parseVer(v) {
  return String(v || "").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
}
function isNewerVersion(remoteVer, localVer) {
  const r = parseVer(remoteVer);
  const l = parseVer(localVer);
  const len = Math.max(r.length, l.length);
  for (let i = 0; i < len; i++) {
    const rv = r[i] || 0, lv = l[i] || 0;
    if (rv > lv) return true;
    if (rv < lv) return false;
  }
  return false;
}

export function renderPatchNotes(container) {
  if (!container) return;
  container.innerHTML = PATCH_NOTES.map((p, idx) => `
    <div class="pn-block ${idx === 0 ? "latest" : ""}">
      <div class="pn-head">
        <b>${escHtml(p.ver)}</b>
        <span>${escHtml(p.title)}</span>
        <small>${escHtml(p.date)}</small>
      </div>
      <ul class="pn-list">${p.items.map((it) => `<li>${escHtml(it)}</li>`).join("")}</ul>
    </div>
  `).join("");
}

function openSysModal({ title, msg, okText = "확인", cancelText = null }) {
  return new Promise((resolve) => {
    const modal = document.getElementById("sys-modal");
    const tEl = document.getElementById("sys-modal-title");
    const mEl = document.getElementById("sys-modal-msg");
    const okBtn = document.getElementById("btn-sys-ok");
    const cBtn = document.getElementById("btn-sys-cancel");
    if (!modal || !tEl || !mEl || !okBtn || !cBtn) return resolve(true);
    tEl.textContent = title || "알림";
    mEl.textContent = msg || "";
    okBtn.textContent = okText;
    cBtn.classList.toggle("hidden", !cancelText);
    if (cancelText) cBtn.textContent = cancelText;
    modal.classList.remove("hidden");
    const cleanup = (val) => { modal.classList.add("hidden"); okBtn.onclick = null; cBtn.onclick = null; resolve(val); };
    okBtn.onclick = () => cleanup(true);
    cBtn.onclick = () => cleanup(false);
  });
}

export const showConfirm = (title, msg, okText = "확인", cancelText = "취소") => openSysModal({ title, msg, okText, cancelText });
export const showAlert = (title, msg, okText = "확인") => openSysModal({ title, msg, okText, cancelText: null });

export async function publishLiveVersion(byNick = "admin") {
  await set(ref(rtdb, LIVE_VER_REF), { version: APP_VERSION, by: byNick, at: Date.now() });
}

let dismissedVer = "";

function enhanceBannerUI(banner, textEl, btn) {
  if (!banner || banner.dataset.v12Styled) return;
  banner.dataset.v12Styled = "1";

  // 상단바(🏆 랭킹 · 골드 · ☰ 메뉴)를 절대 가리지 않도록 화면 최하단 슬림 플로팅 배치
  banner.style.top = "auto";
  banner.style.bottom = "12px";
  banner.style.left = "10px";
  banner.style.right = "10px";
  banner.style.padding = "8px 10px";
  banner.style.borderRadius = "12px";
  banner.style.gap = "8px";
  banner.style.boxShadow = "0 8px 24px rgba(0, 0, 0, 0.55)";
  if (textEl) {
    textEl.style.fontSize = "12px";
    textEl.style.lineHeight = "1.3";
  }
  if (btn) {
    btn.style.padding = "6px 10px";
    btn.style.fontSize = "12px";
    btn.style.flexShrink = "0";
  }

  // 닫기(✕) 버튼 추가
  if (!document.getElementById("btn-close-update-banner")) {
    const xBtn = document.createElement("button");
    xBtn.id = "btn-close-update-banner";
    xBtn.type = "button";
    xBtn.textContent = "✕";
    xBtn.title = "닫기";
    xBtn.style.cssText = "background:rgba(15,23,42,0.45);color:#fff;border:1px solid rgba(255,255,255,0.28);border-radius:8px;width:28px;height:28px;font-size:13px;font-weight:900;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center;";
    xBtn.onclick = () => {
      dismissedVer = banner.dataset.ver || "";
      banner.classList.add("hidden");
    };
    banner.appendChild(xBtn);
  }
}

export function watchLiveVersion() {
  const banner = document.getElementById("update-banner");
  const textEl = document.getElementById("update-banner-text");
  const btn = document.getElementById("btn-reload-app");
  enhanceBannerUI(banner, textEl, btn);

  if (btn && !btn.dataset.bound) {
    btn.dataset.bound = "1";
    btn.onclick = () => {
      const goReload = () => {
        try {
          const u = new URL(location.href);
          u.searchParams.set("v", String(Date.now()));
          location.replace(u.toString());
        } catch (_) {
          location.reload(true);
        }
      };
      if ("caches" in window) {
        caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))).finally(goReload);
      } else {
        goReload();
      }
    };
  }

  onValue(ref(rtdb, LIVE_VER_REF), (snap) => {
    if (!snap.exists() || !banner) return;
    const data = snap.val() || {};
    const remoteVer = data.version || "";

    // 서버 버전이 내 버전보다 '진짜 높을 때만' 표시 (구버전 v1.1.2 알림에 v1.2.0이 뜨는 버그 해결!)
    if (remoteVer && isNewerVersion(remoteVer, APP_VERSION)) {
      if (dismissedVer === remoteVer) return;
      banner.dataset.ver = remoteVer;
      if (textEl) textEl.textContent = `✨ 새 패치 (${remoteVer}) 적용됨!`;
      banner.classList.remove("hidden");
    } else {
      banner.classList.add("hidden");
    }
  });
}
