import { rtdb } from "./firebase-config.js";
import { ref, set, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

export const APP_VERSION = "v1.2.4";
const LIVE_VER_REF = "live_patch_version";

export const PATCH_NOTES = [
  {
    ver: "v1.2.4 핫픽스",
    date: "2026.12",
    title: "판매 전광판 · PvP 공정성 · 뒤로가기 & 편의성 개선",
    items: [
      "+10강 이상 무기 판매 시 상단 전광판 및 전체 시스템 채팅 실시간 송출 추가",
      "아바타 변경 비용 100,000 G 조정 · 1기기당 최대 5계정 생성 제한 도입",
      "내 정보 3D 아바타가 우하단으로 치우쳐 보이던 캔버스 정렬 버그 수정",
      "실시간 사람 대전(친선전·진검승부) 스킵 버튼 제거, 양측 동시 카운트다운 싱크 및 인트로 중 선타 방어 적용",
      "전 화면·모달 뒤로가기 시 직전 화면 복귀(낚시터 → 낚시터 지도), 메인 홈 뒤로가기 시 게임 내 종료 팝업 → 로비 이동",
      "모든 팝업 확인/수락 버튼 오른쪽 통일 및 단독 알림 확인 버튼 정렬 수정"
    ]
  },
  {
    ver: "v1.2.4",
    date: "2026.12",
    title: "내 정보(3D 검 포즈 · 5만G 출석) · BGM 4종 · 강화/속성 개편 & 낚시터 수정",
    items: [
      "신규 [🪪 내 정보] 오픈(🏆 랭킹 바로 오른쪽): 내 검을 손에 들고 폼 잡는 3D 아바타, 나의 최고 기록(강화·대어·도감·콜로세움), 매일 50,000G 일일 출석체크 & 연속 출석 현황",
      "BGM 4종 전면 추가·분리: 메인 홈 테마 · 콜로세움 웅장 전투 테마 · 서해 심연 테마 · 동해 백야 빙해구 테마",
      "강화 파괴율 직관화(1~10강 1~10% · 11~19강 +0.5%p씩), 초중반(+2~+20강) 검 판매가 대폭 상향, 8대 속성 장단점 리밸런싱(무속성 무결점 올라운더 · 암흑 리스크 보상 강화)",
      "낚시터 닉네임·말풍선이 화면 위로 뜨던 버그 수정, 혼돈 진입 3D 흡입 모션(본인·타인 시점 모두) 복구, 낚시터 채팅창 4~5줄 최적화, 메인 낚시터 접속자 총 인원 통합 표기"
    ]
  },
  {
    ver: "v1.2.3",
    date: "2026.12",
    title: "검 강화 확률 대개편(골드 소모·절제력 밸런스) & 낚시터 채팅·UI 개선",
    items: [
      "검 강화 확률 전면 개편: 0~4강 안전 쾌속 구간 유지, 5~19강 유지 확률 대폭 상향(38.5%~78.5%)으로 단판 파괴 스트레스를 줄이고 골드 소모·절제력 손맛 강화",
      "20~30강 고강화 구간 완화: 유지 79.5%~82% · 파괴 17%~17.5%로 고강화 도전 여지 확대",
      "낚시터(서해안·동해안) 전용 채팅창 접기/열기 토글 추가 (접힘 시 3D 바다 시야 확대)",
      "홈 모험/전투 버튼 짧은 화면 잘림 해소 · 등급 배지 겹침 제거 · 낚시터 접속자 표기 정리"
    ]
  },
  {
    ver: "v1.2.2",
    date: "2026.12",
    title: "3D 포아너식 콜로세움 전면 개편 · 동해안 낚시터(백야의 빙해구) 오픈",
    items: [
      "콜로세움 전투를 3D 3방향 가드·패링·페인트·가드브레이크 포아너식 아레나로 전면 리뉴얼",
      "신규 낚시터 [🌅 동해안 서버](방파제·모래해변·촛대바위) 및 히든 피버 [❄️ 백야의 빙해구](피지컬 시험 4종) + 전용 어종 도감 오픈",
      "검 강화 비용 소폭 조정 및 서버 관리 도구 안정화"
    ]
  },
  {
    ver: "v1.2.0",
    date: "2026.12",
    title: "콜로세움 오픈(AI/실시간 진검승부) & 검 판매가 대폭 상향",
    items: [
      "신규 콘텐츠 [⚔️ 전투 — 콜로세움]: AI 1:1 유령전 · 실시간 1:1 진검승부(패자 0강 리셋 / 승자 상대 검 판매가 1.5배)·친선전 · 오프라인 도발 편지 10종 오픈",
      "검 +11강~+30강 판매가 기하급수 대폭 상향 및 랭킹 [⚔️ 콜로세움] 탭 추가",
      "[핫픽스] 실시간 패치 배너 하단 슬림화·닫기(✕) 추가·버전 크기 비교 버그 수정, 모험 콘텐츠 추후 대규모 오픈 전환"
    ]
  },
  {
    ver: "v1.1.2",
    date: "2026.12",
    title: "혼돈 퀴즈 8종 확장 · 홈 UI 개편 & iOS 먹통 수정",
    items: [
      "혼돈 퀴즈 2종 추가(화면 전체 도형 흘려보내기 · 1초 잔상 기억 → 총 8종), 혼돈 골드 수급 소폭 너프 및 진입 확률(개인·공동) 소폭 상향",
      "검 강화 홈 UI 전면 개편(상단 3등분 · ☰ 메뉴 · 좌상단 대형 +강화수치 · 1줄 낚시터 바 · 채팅 5줄 고정) 및 로그인 로딩 화면 추가",
      "강화 템포 3단계 차등 적용(0~9강 쾌속 / 10~19강 기본 / 20~29강 묵직) 및 0강 즉시 교체 + 4초 쿨타임 개편",
      "[핫픽스] 0강 파괴 후 강화 버튼 먹통 버그(iOS 포함) 수정, 멀티 낚시 3D 낚싯줄·찌·물고기 모션 동기화 및 오터치 자동 거둬짐 방지"
    ]
  },
  {
    ver: "v1.1.1",
    date: "2026.12",
    title: "낚싯대 삭제 · 낮/밤 사운드·3D 갈매기 · 커스텀 UI & 패치 배너",
    items: [
      "낚싯대 강화 삭제 및 서해안 일반 낚시·혼돈 심연 골드 밸런스 대조정",
      "서해안 낮/밤 사운드 분리 및 낮 하늘 3D 로우폴리 갈매기 비행 추가",
      "브라우저 기본 팝업 제거 → 게임 내 커스텀 확인/알림 모달 통일, 단일 전체 채팅방 통일, 실시간 새 패치 알림 배너 도입"
    ]
  },
  {
    ver: "v1.1",
    date: "2026.12",
    title: "어망·도감 DB 영구 저장 · 무기 사운드 & 혼돈 대개편",
    items: [
      "어망 물고기·심연 전리품 DB 영구 저장, 물고기 도감·무기 도감(12종×8속성) 및 🏆 대어 랭킹 추가",
      "무기·속성별 강화 타격음 & 해안·혼돈 BGM + 음소거 토글, 로그인창 패치노트 모달 추가",
      "혼돈 퀴즈 시간 점진 단축(5.5초→2.5초)·숨 고르기 방치 추방 규칙 도입, +1강 전광판·+15강 🚨 경광등 적용",
      "[핫픽스] 혼돈 도형 퀴즈 정답 0개 시 무한루프 멈춤 버그 및 재입장 말풍선 누락 긴급 수정"
    ]
  },
  {
    ver: "v1.0",
    date: "2026.12",
    title: "3D 서해안 & 검 키우기 그랜드 오픈",
    items: [
      "12대 무기 계열 × 8대 속성 +30강 매 단계 외형 진화 시스템 오픈",
      "3D 로우폴리 서해안 낚시터(부둣가·갯벌·갯바위), 실시간 해·달·물때 및 히든 혼돈 심연 멀티플레이 구현"
    ]
  }
];

function escHtml(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// 서버 버전이 현재 앱 버전보다 실제로 높을 때만 true (예: v1.2.4 > v1.2.3)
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
    if (okBtn.parentElement) okBtn.parentElement.classList.toggle("single-btn", !cancelText);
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
  if (textEl) {
    textEl.style.fontSize = "12px";
    textEl.style.lineHeight = "1.3";
  }
  if (btn) {
    btn.style.padding = "6px 10px";
    btn.style.fontSize = "12px";
    btn.style.flexShrink = "0";
  }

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
