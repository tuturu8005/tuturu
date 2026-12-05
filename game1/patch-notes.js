import { rtdb } from "./firebase-config.js";
import { ref, set, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

export const APP_VERSION = "v1.1.2";
const LIVE_VER_REF = "live_patch_version";

export const PATCH_NOTES = [
  {
    ver: "v1.1.2",
    date: "2026.12.06",
    title: "혼돈 퀴즈 8종 확장 · 혼돈 밸런스 · iOS 0강 버그 수정",
    items: [
      "🌀 혼돈 퀴즈 신규 2종 추가: 화면 전체 도형 흘려보내기 · ⚡ 1초 잔상 기억 (총 8종 체제)",
      "👁️ 혼돈 밸런스 조정: 심연 전리품·퀴즈 골드 소폭 너프 및 개인·공동 진입 확률 소폭 상승",
      "🔧 무기 파괴(0강) 직후 일부 아이폰에서 강화 버튼이 안 눌리던 버그 수정",
      "✨ 검 강화 홈 UI 개편, 강화 속도 3단계 차등 적용 & 0강 즉시 교체(4초 쿨타임)",
      "🌊 로그인 로딩 화면, 멀티 낚시터 동기화·말풍선·오터치 방지 및 채팅 자동 스크롤 개선"
    ]
  },
  {
    ver: "v1.1.1",
    date: "2026.12.05",
    title: "낚싯대 강화 삭제 · 서해안 밸런스 정상화",
    items: [
      "🎣 낚싯대 강화 시스템 제거 및 서해안 3구역 어종·골드 수급 정상화",
      "💬 전체 채팅창 경로 복구 및 혼돈 퀴즈 안정화"
    ]
  },
  {
    ver: "v1.1",
    date: "2026.12.04",
    title: "도감 · DB 영구저장 · 사운드 · 혼돈 대개편",
    items: [
      "🎒 어망 물고기·심연 전리품 DB 영구 저장 및 물고기·무기 도감 + 대어 랭킹 추가",
      "🔊 무기·속성별 강화 타격음 & 서해안·혼돈 BGM 추가"
    ]
  }
];

function escHtml(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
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

export function watchLiveVersion() {
  const banner = document.getElementById("update-banner");
  const textEl = document.getElementById("update-banner-text");
  const btn = document.getElementById("btn-reload-app");
  if (btn && !btn.dataset.bound) {
    btn.dataset.bound = "1";
    btn.onclick = () => {
      if ("caches" in window) {
        caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))).finally(() => location.reload(true));
      } else {
        location.reload(true);
      }
    };
  }
  onValue(ref(rtdb, LIVE_VER_REF), (snap) => {
    if (!snap.exists()) return;
    const data = snap.val() || {};
    if (data.version && data.version !== APP_VERSION && banner) {
      if (textEl) textEl.textContent = `✨ 새 패치 (${data.version})가 적용되었습니다! 새로고침해 주세요`;
      banner.classList.remove("hidden");
    }
  });
}
