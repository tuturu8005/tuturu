====================================================================
[AI 뮤즈(Tuturu) 업로드 안내 — SUITE 3416 TURBO BOOT v28 (초고속 프로그레시브 로딩 · 순수 UTF-8)]
====================================================================

1. 업로드 위치 (기존 game3/suite3416/ 덮어쓰기)
   - 이 ZIP 안의 `suite3416/` 폴더 전체(18개 순수 UTF-8 텍스트 파일, 바이너리 0개)를
     저장소(`tuturu8005/tuturu`)의 `game3/suite3416/` 경로에 그대로 덮어쓰기 업로드해 주세요.
   - 기존 `game3/` 메인창 3번 버튼(`./suite3416/index.html`) 및 1번·2번 버튼은 건드리지 않습니다.

2. v28 초고속 프로그레시브 부트 완치 내역 (크리스티나 테스트 리포트 4대 요청 100% 반영)
   - [원인 해결 1 · 헤드리스/백그라운드 탭 rAF 데드락 제거 (`main.js`)]
     · 기존 `requestAnimationFrame` 단독 대기를 `yieldUI()`(rAF + `setTimeout` 이중 보장)로 교체해
       비활성 탭·자동화 브라우저·저전력 모바일에서도 절대 멈추지 않음
   - [원인 해결 2 · 전 구역 동기 `renderer.compile()` & 9-샷 워밍업 블로킹 폐기 (`main.js`, `textures.js`)]
     · 35장 전체 디코딩 + 7존 일괄 컴파일 + 9회 워밍업(거울 5기 포함)으로 1~4분 걸리던 구조를 전면 개편
     · `textures.js`를 Tier-1 핵심 12종(ZONE 1 전용)과 Tier-2 확장 23종(4장씩 분할 양보)으로 분리
   - [요청 반영 3 · 핵심 존(ZONE 1) 우선 준비 -> 즉시 입장 버튼 활성화 + ZONE 2~7 백그라운드 스트리밍]
     · 핵심 텍스처 12종 + ZONE 1(쉘→가구→소품 각 단계 `await yieldUI()` 양보) + 첫 프레임 1회 렌더 직후
       **입장 버튼 즉시 활성화** (기존 1~4분+ -> 수 초 내 입장!)
     · 입장 버튼 활성화 직후 ZONE 2 → ZONE 3·4 → ZONE 5 → ZONE 6 → ZONE 7을 비차단 백그라운드 스트리밍으로
       순차 연결(`interactMgr.attachZone()` + `flushPendingInteractables()` + 임시 문틈 가드 자동 해제)
   - [요청 반영 4 · 실시간 경과 시간 · 단계 로그 · 텔레메트리 화면 표시 (`index.html`, `style.css`, `main.js`)]
     · 로딩 카드에 실시간 `⏱️ 로딩 경과: X.XX초` -> 입장 버튼 활성화 시 `⏱️ 입장 준비 완료: X.XX초` 고정 표시
     · 단계별 소요 시간 로그(`#loading-steps-log`), 우측 상단 백그라운드 스트리밍 배지(`#bg-build-badge`),
       자동화 테스트 검증용 `window.__SUITE3416_BOOT__` 텔레메트리 객체 제공

3. 파일 목록 (18개, 모두 순수 UTF-8 텍스트)
   - suite3416/index.html, style.css, main.js, assets-data.js, textures.js,
     light-pool.js, mirror-reflector.js, room-shell.js, furniture-core.js,
     props-lab-clutter.js, zone2-bedroom.js, zone34-foyer-guest.js,
     zone5-bathroom.js, zone6-corridor.js, zone7-lobby.js,
     interactables.js, player-controls.js, MUSE_README.txt
