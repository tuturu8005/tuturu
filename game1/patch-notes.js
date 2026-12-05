import { rtdb } from "./firebase-config.js";
import { ref, set, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

export const APP_VERSION = "v1.1.1";

export const PATCH_NOTES = [
  {
    ver: "v1.1.1",
    date: "2026.12.05",
    title: "밸런스 정상화 · 갈매기 · 커스텀 UI · 실시간 패치 알림",
    items: [
      "⚖️ 낚싯대 강화 삭제 및 서해안 3구역 골드·확률 밸런스 정상화",
      "🌀 혼돈 심연 전리품 & 관측자 퀴즈 보너스 골드 대폭 상향",
      "🕊️ 낮/노을 하늘에 3D 갈매기 추가 및 원거리 갈매기 소리 적용 (밤에는 잔잔한 파도만 유지)",
      "🔨 무기 강화 타격 딜레이 소폭 증가 (더 묵직한 손맛)",
      "🪟 검 판매·어망 확장·아바타 변경·로비 나가기를 게임 내 커스텀 팝업 UI로 전면 교체",
      "💬 전체 채팅창 최신 통합 방(game1_chat_v4)으로 단일화",
      "📢 실시간 새 패치 새로고침 알림 배너 탑재"
    ]
  },
  {
    ver: "v1.1",
    date: "2026.12.04",
    title: "도감 · DB 영구저장 · 사운드 · 혼돈 대개편",
    items: [
      "🎒 어망·물고기 도감·무기 도감·대어 랭킹 DB 영구 저장",
      "🔊 무기·속성별 강화 타격음 & 서해안·혼돈 BGM 추가",
      "🌊 서해안 3구역 장단점 분리 및 혼돈 퀴즈 6종(시간 단축)·꼼수 방지 적용",
      "🚨 +15강 이상 경광등 알림 / +1강부터 전광판 실시간 출력 / 0강 교체 4초 조정"
    ]
  },
  {
    ver: "v1.0",
    date: "2026.12.01",
    title: "3D 서해안 & 검 키우기 그랜드 오픈",
    items: [
      "⚔️ 12대 무기 계열 × 8대 속성 +30강 진화 시스템 오픈",
      "🌊 3D 로우폴리 서해안 및 실시간 해·달 하늘 구현"
    ]
  }
];

export function renderPatchNotes(containerEl) {
  if (!containerEl) return;
  containerEl.innerHTML = PATCH_NOTES.map((p) => `
    <div class="pn-block">
      <div class="pn-head"><b>${p.ver}</b><span>${p.title}</span><small>${p.date}</small></div>
      <ul class="pn-list">${p.items.map((t) => `<li>${t}</li>`).join("")}</ul>
    </div>
  `).join("");
}

// 게임 내 커스텀 확인/알림 모달 (브라우저 기본 confirm/alert 대체)
function openSysDialog({ title, message, okText = "확인", cancelText = "취소", showCancel = true }) {
  return new Promise((resolve) => {
    const modal = document.getElementById("sys-modal");
    const tEl = document.getElementById("sys-modal-title");
    const mEl = document.getElementById("sys-modal-msg");
    const okBtn = document.getElementById("btn-sys-ok");
    const cancelBtn = document.getElementById("btn-sys-cancel");
    if (!modal || !tEl || !mEl || !okBtn || !cancelBtn) return resolve(true);

    tEl.textContent = title || "알림";
    mEl.textContent = message || "";
    okBtn.textContent = okText;
    cancelBtn.textContent = cancelText;
    cancelBtn.classList.toggle("hidden", !showCancel);
    modal.classList.remove("hidden");

    const close = (val) => {
      modal.classList.add("hidden");
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      resolve(val);
    };
    okBtn.onclick = () => close(true);
    cancelBtn.onclick = () => close(false);
  });
}

export function showConfirm(title, message, okText = "확인", cancelText = "취소") {
  return openSysDialog({ title, message, okText, cancelText, showCancel: true });
}

export function showAlert(title, message, okText = "확인") {
  return openSysDialog({ title, message, okText, showCancel: false });
}

// 버전 비교 (예: v1.1.2 > v1.1.1)
function isNewerVersion(serverVer, localVer) {
  const parse = (v) => String(v || "").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
  const a = parse(serverVer), b = parse(localVer);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    if ((a[i] || 0) > (b[i] || 0)) return true;
    if ((a[i] || 0) < (b[i] || 0)) return false;
  }
  return false;
}

// 실시간 패치 알림 구독 (구버전 접속자에게만 새로고침 배너 표시)
let watchingVer = false;
export function watchLiveVersion() {
  if (watchingVer) return;
  watchingVer = true;
  const banner = document.getElementById("update-banner");
  const txt = document.getElementById("update-banner-text");
  const btn = document.getElementById("btn-reload-app");
  if (btn) btn.onclick = () => location.reload();

  onValue(ref(rtdb, "meta/liveVersion"), (snap) => {
    const d = snap.val();
    if (!d || !d.ver || !banner || !txt) return;
    if (isNewerVersion(d.ver, APP_VERSION)) {
      txt.textContent = `✨ 새 패치(${d.ver}) 적용 완료! 새로고침해 주세요`;
      banner.classList.remove("hidden");
    } else {
      banner.classList.add("hidden");
    }
  });
}

// 운영자(도헌) 전용: 현재 버전을 서버에 등록해 접속 중인 구버전 유저에게 알림 발송
export async function publishLiveVersion(nick = "도헌") {
  await set(ref(rtdb, "meta/liveVersion"), {
    ver: APP_VERSION,
    by: nick,
    at: Date.now()
  });
}
