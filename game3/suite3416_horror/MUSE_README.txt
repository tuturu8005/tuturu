====================================================================
[AI 뮤즈(Tuturu) / 크리스티나 업로드 안내 — 메카 카멜레온 (suite3416_horror v4)]
====================================================================

1. 업로드 위치
   - 이 ZIP 안의 `suite3416_horror/` 폴더 전체(12개 순수 UTF-8 텍스트 파일, 바이너리 0개)를
     저장소(`tuturu8005/tuturu`)의 `game3/suite3416_horror/` 경로에 덮어쓰기 업로드해 주세요.
   - `game3/index.html` 4번 버튼(`메카 카멜레온` -> `./suite3416_horror/index.html`)과
     `game3/suite3416/`(3번 둘러보기)은 건드리지 않습니다.

2. v4 핵심 수정 & 추가 내역
   - [긴급 완치 · v3 `[0%] 준비 중...` 로딩 멈춤 해결]
     · 구버전 v2 캐시 모듈(`horror-entities.js`)과 v3 `main-horror.js`의 export 충돌로 링크 단계에서
       조용히 멈추던 문제 -> 전체 로컬 ES 모듈 import + CSS/JS에 `?v=4` 캐시 버스팅 적용
     · `index.html` 최상단 전역 `error`/`unhandledrejection` 캐처 & 15초 워치독 추가
   - [신규 1 · 숨는 사람 7종 포즈 (`horror-paint.js`)]
     · `1` 🧍 서기 · `2` 🧎 웅크림 · `3` 🪑 앉기 · `4` 🛌 눕기 · `5` 🎱 공말기 · `6` 🧱 벽밀착 · `7` 🗿 동상
     · 하단 포즈 바 & 키보드 `1~7`로 이동/점프 중에도 즉시 전환 + RTDB 실시간 동기화
   - [신규 2 · 3D 점프 & 오브젝트·가구 밟고 점프 (`main-horror.js`, `horror-props-chaos.js`, `horror-multiplayer.js`)]
     · `Space` / `⬆️ 점프` 버튼으로 최대 ~1.08m 점프 + 코요테 타임(110ms) + 점프 입력 버퍼(145ms)
     · 3416호 소파·의자·책상·침대·욕조·벤치·1F 프론트/라운지/러기지카트 + 82개 랜덤 미끼 소품 전부
       3D 높이 충돌(`maxY`) 적용 -> 밟고 올라서고 그 위에서 또 점프 가능 + `y` 높이 RTDB 실시간 동기화!
   - [신규 3 · 이동·점프·시점·모든 상호작용 100% 동시 입력]
     · PC: `WASD` 이동 + `Space` 점프 + 마우스 시점 회전과 동시에 `E`(문/엘베), `1~7`(포즈), `P`(칠하기),
       `G`(주변색 흡수), `F`(고정), `Q`(회전), `T`(핑), `Tab`(관전), 좌클릭/`V`(술래 뻗어 치기), `R`(스캔) 전부 동시 입력
     · 모바일: 모든 액션/포즈/점프 버튼에 `pointerdown` 멀티터치 직결(`bindInstantBtn`) -> 조이스틱 + 드래그 + 점프 + 상호작용 동시 터치 씹힘 0%

3. 파일 목록 (12개, 모두 순수 UTF-8 텍스트)
   - suite3416_horror/index.html, style.css, firebase-horror.js, horror-audio.js,
     horror-paint.js, horror-entities.js, horror-props-chaos.js, horror-elevator.js,
     horror-ai.js, horror-multiplayer.js, main-horror.js, MUSE_README.txt
