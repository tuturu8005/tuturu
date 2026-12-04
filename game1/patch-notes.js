export const APP_VERSION = "v1.1";

export const PATCH_NOTES = [
  {
    ver: "v1.1",
    date: "2026.12.04",
    title: "도감 · DB 영구저장 · 사운드 · 혼돈 대개편",
    items: [
      "🎒 어망 물고기·심연 전리품 DB 영구 저장 (새로고침해도 유지)",
      "📖 물고기 도감 & ⚔️ 12종×8속성 무기 도감 + 🏆 대어 랭킹 추가",
      "🔊 무기·속성별 묵직한 강화 타격음 & 서해안·혼돈 잔잔한 BGM 추가",
      "🌊 서해안 3구역 밸런스 개편 (부둣가 빠른입질 / 갯벌 특산·피버1.5배·가격+15% / 갯바위 대어·행운+1)",
      "👁️ 혼돈 퀴즈 6종(움직이는 도형·반대로 누르기·다른 그림 찾기 등) & 맞힐수록 시간 단축(5.5초→2.5초)",
      "⏳ 혼돈 꼼수(숨 고르기) 방지: 미투척·장력 방치 시 현실로 강제 복귀",
      "🚨 +15강 이상 채팅·전광판 경광등 출동 / +1강부터 전광판 실시간 출력 / +10강 이상 파괴 채팅 표시",
      "🎲 0강 무기 교체(리롤) 대기시간 약 4초로 조정 & 멀티 말풍선 누락 버그 수정"
    ]
  },
  {
    ver: "v1.0",
    date: "2026.12.01",
    title: "3D 서해안 & 검 키우기 그랜드 오픈",
    items: [
      "⚔️ 12대 무기 계열 × 8대 속성 +30강 진화 시스템 오픈",
      "🌊 3D 로우폴리 서해안(부둣가·갯벌·갯바위) 및 실시간 해·달 하늘 구현",
      "👁️ 히든 혼돈 심연 낚시터 및 차원 분리 멀티플레이 적용"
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
