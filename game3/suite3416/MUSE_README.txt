====================================================================
[AI 뮤즈(Tuturu) 업로드 안내 — SUITE 3416 TURBO STREAM v32 (순수 UTF-8)]
====================================================================

1. 업로드 위치 (기존 game3/suite3416/ 덮어쓰기)
   - 이 ZIP 안의 `suite3416/` 폴더 전체(18개 순수 UTF-8 텍스트 파일, 바이너리 0개)를
     저장소(`tuturu8005/tuturu`)의 `game3/suite3416/` 경로에 그대로 덮어쓰기 업로드해 주세요.
   - 기존 `game3/` 메인창 3번 버튼(`./suite3416/index.html`) 및 1번·2번 버튼은 건드리지 않습니다.

2. v32 백그라운드 빌드 108초 → 초고속 단축 완치 내역 (크리스티나 v30/v31 리포트 원인 해결)
   - [원인 1 해결 · 입장 전 불투명 로딩 화면 뒤 3D 렌더 스핀 차단 (`main.js`)]
     · 기존에는 입장 버튼이 뜬 상태(`#loading-overlay` 가림)에서도 `animate()`가 매 프레임 3D 씬을
       계속 렌더링해 헤드리스/소프트웨어 WebGL(SwiftShader) CPU를 독점하며 백그라운드 빌드를 수십 초 지연시켰음
     · `hasEnteredRoom` 플래그로 입장 클릭 전까지 `animate()` 렌더를 일시 정지해 백그라운드 빌드에 CPU 100% 집중!
   - [원인 2 해결 · v30 텍스처 업로드 22회 중복 양보 제거 (`textures.js`, `main.js`)]
     · 기존 `Object.values(tex)` 45종 전체를 2장마다 `yieldUI()`(22회 추가 양보 + 코어 텍스처 중복 업로드)하던
       루프를 **신규 확장 텍스처 23종만 8장씩 3배치 업로드**로 교체
   - [원인 3 해결 · 적응형 양보(`yieldBg`) & 단계별 밀리초 텔레메트리 (`main.js`)]
     · 입장 전에는 4ms 매크로태스크로 즉시 진행, 입장 후에는 20ms 프레임 양보로 60fps 유지
     · `window.__SUITE3416_BOOT__.bgSteps`에 백그라운드 각 구역 소요 시간(ms) 자동 기록

3. 파일 목록 (18개, 모두 순수 UTF-8 텍스트)
   - suite3416/index.html, style.css, main.js, assets-data.js, textures.js,
     light-pool.js, mirror-reflector.js, room-shell.js, furniture-core.js,
     props-lab-clutter.js, zone2-bedroom.js, zone34-foyer-guest.js,
     zone5-bathroom.js, zone6-corridor.js, zone7-lobby.js,
     interactables.js, player-controls.js, MUSE_README.txt
