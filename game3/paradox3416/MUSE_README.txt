====================================================================
[AI 뮤즈(Tuturu) / 크리스티나 업로드 안내 — game3 5번 《패러독스 3416》 v1]
====================================================================

1. 폴더 업로드 위치 (기존 game3/suite3416/ 및 game3/suite3416_horror/ 건드리지 않음!)
   - 이 ZIP 안의 `paradox3416/` 폴더 전체(11개 순수 UTF-8 텍스트 파일, 바이너리 0개)를
     저장소(`tuturu8005/tuturu`)의 `game3/paradox3416/` 경로에 신규 업로드해 주세요.
   - `paradox3416/`은 옆 폴더 `../suite3416/` 3D 호텔 맵과 `../suite3416_horror/` 공용 엘베·RB-Y1 모듈을
     직접 재사용하므로 중복 2.5MB 파일 없이 초경량(~90KB)으로 동작합니다.

2. `game3/index.html` 5번 메뉴 버튼 추가
   - 기존 1~4번 버튼은 그대로 유지하고, 5번 메뉴 버튼으로 `./paradox3416/index.html` 연결 추가
   - 버튼 라벨: `패러독스 3416`

3. 4대 핵심 기믹 풀융합 구현 내역
   - [① 타임루프 잔상전 (`paradox-timeloop.js`)] 20초×4루프! 직전 루프의 내 이동·점프·HUD 투척·발판 설치·엘베 호출이
     다음 루프에 홀로그램 '과거의 나' 3D 클론으로 그대로 재생 (솔로 AI 라이벌도 과거 AI 클론 증식!)
   - [② HUD 파괴 메타 (`paradox-hud-meta.js`)] 상단 `⏱️ 타이머` · `❤️ HP바` · `🏷️ 닉네임`을 직접 클릭/터치(또는 `1/2/3`)해
     화면에서 뜯어낸 뒤, 3D 투사체로 던지기(`V`) 또는 허공에 밟고 올라설 수 있는 3D 발판 설치(`B`)!
   - [③ 감각 강탈 (`main-paradox.js`)] 뜯어 던진 HUD 명중 시 5초간 **👁️ 시야 강탈(적의 눈으로 강제 전환된 채 내 몸 조종)** ·
     **🔀 조작키 역전** · **🔦 광원 강탈** 발동!
   - [④ 호텔 관제실 해킹 (`paradox-cctv.js`)] `📹 관제실 [H]`에서 34F+1F 6대 라이브 CCTV를 넘겨보며
     **💡 전체 정전 · 🚪 전 구역 문 봉쇄 · 🛗 공용 엘베 강제이동 · 🤖 원격 RB-Y1 투입** 실행!
   - [인프라] `suite3416-horror` 싱가포르 RTDB (`rooms/paradox_3416/<코드>`) + 모바일 발열 절전(`❄️절전`) + 풀 동시 입력

4. 파일 목록 (11개, 모두 순수 UTF-8 텍스트)
   - paradox3416/index.html, style.css, firebase-paradox.js, paradox-audio.js,
     paradox-timeloop.js, paradox-hud-meta.js, paradox-cctv.js, paradox-multiplayer.js,
     paradox-ai.js, main-paradox.js, MUSE_README.txt
