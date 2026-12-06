import { rtdb } from "./firebase-config.js";
import { ref, set, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

export const APP_VERSION = "v1.2.2";
const LIVE_VER_REF = "live_patch_version";

export const PATCH_NOTES = [
  {
    ver: "v1.2.2",
    date: "2026.12",
    title: "3D 포아너 콜로세움 전면 개편 · 동해안 서버 & 백야의 빙해구 오픈",
    items: [
      "⚔️ 콜로세움 3D 포아너 검술 전면 리메이크: 3방향 가드(상/좌/우)·퍼펙트 패링·강공 캔슬·가드브레이크·회피 + 5단계 시네마틱 인트로(오빗 → 맞절 → 12종 종족별 발도 포즈 & 스펙 카드 → 3·2·1 카운트)",
      "⚔️ 콜로세움 밸런스 & 안내: AI 대전 일일 10회 골드 보상(이후 무제한 연습전), AI 보상 하향 조정, 1:1 진검승부/친선전 안내 정리",
      "🌅 동해안 서버 신규 오픈: 🧱 테트라포드 방파제 · 🏖️ 에메랄드 모래해변 · ⛰️ 촛대바위 3구역 + 동해 신규 어종 18종(대게·홍게·산오징어·대방어·산갈치·청새치 등) & 도감 반영",
      "❄️ 동해 전용 혼돈 《백야의 빙해구》: 오로라·빙산·눈보라 3D 공간 + 빙결 전리품 6종 + 피지컬·순발력 4종 시험(타이밍 컷·동상 연타·폭풍 방향·정적 버티기)",
      "🔨 무기 강화비용 조정: +0→+1강 100G 유지, +1강 이상 전 구간 강화비용 소폭 상향",
      "🗺️ 모험 콘텐츠는 추후 완성도를 높여 재오픈 예정 (준비 중)"
    ]
  },
  {
    ver: "v1.2.0",
    date: "2026.12",
    title: "콜로세움 오픈 · 검 판매가 기하급수 상향 · 관리자 도구",
    items: [
      "검 +11강~+30강 판매가 기하급수 상향 및 콜로세움 랭킹 추가",
      "패치 배너 하단 슬림화 · 버전 크기 비교 · 닫기 버튼 추가"
    ]
  },
  {
    ver: "v1.1.2",
    date: "2026.12",
    title: "혼돈 도형 흘려보내기 · 혼돈 골드 밸런스 & UI 마감",
    items: [
      "혼돈 퀴즈 8종 체제(화면 전체 도형 흘려보내기·1초 잔상 기억 추가)",
      "검 강화 홈 UI 개편 및 멀티 낚시 동기화 안정화"
    ]
  }
];

function escHtml(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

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
  banner.style.top = "auto";
  banner.style.bottom = "12px";
  banner.style.left = "10px";
  banner.style.right = "10px";
  banner.style.padding = "8px 10px";
  banner.style.borderRadius = "12px";
  banner.style.gap = "8px";
  banner.style.boxShadow = "0 8px 24px rgba(0, 0, 0, 0.55)";
  if (textEl) { textEl.style.fontSize = "12px"; textEl.style.lineHeight = "1.3"; }
  if (btn) { btn.style.padding = "6px 10px"; btn.style.fontSize = "12px"; btn.style.flexShrink = "0"; }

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
