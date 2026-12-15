====================================================================
[AI 뮤즈(Tuturu) 업로드 안내 — SUITE 3416 MASTER EDITION v26 (순수 UTF-8)]
====================================================================

1. 업로드 위치 (기존 game3/suite3416/ 덮어쓰기)
   - 이 ZIP 안의 `suite3416/` 폴더 전체(18개 순수 UTF-8 텍스트 파일, 바이너리 0개)를
     저장소(`tuturu8005/tuturu`)의 `game3/suite3416/` 경로에 그대로 덮어쓰기 업로드해 주세요.
   - 기존 `game3/` 메인창 3번 버튼(`./suite3416/index.html`) 및 1번·2번 버튼은 건드리지 않습니다.

2. v26 전면 개선 내역 (v24 에스컬레이터·자동문·실제 주행 시퀀스 전부 포함!)
   - [교체 1 · 엘리베이터 바닥 & 천장 텍스처 전면 재제작 (`assets-data.js`, `textures.js`)]
     · 바닥(`elev_floor_real.jpg`): 원근 왜곡·세로 늘어짐 0%의 1:1 대칭 인레이드 롯데 대리석 바닥 (768×768)
     · 천장(`elev_ceil_real.jpg`): 선명한 백라이트 블루·아쿠아·골드 스테인드글라스 다이아몬드 격자 (1024×256) + 코브 UV 비율 정밀 보정
   - [교체 2 · 앞 벽 맨 위 가로 빨간색 층수 표시바 (`zone7-lobby.js`, `index.html`, `main.js`)]
     · 왼쪽 패널의 파란 숫자 디스플레이 삭제 -> 엘리베이터 타고 뒤돌았을 때 앞 벽 맨 위(문 위쪽)에
       `B1 1 2 3 4 21 22 23 24 25 26 27 28 29 30 31 32 33 34 36 37 38` 전체가 가로 일렬 빨간색으로 표기됨
     · 주행 시 빨간 불빛이 가로로 실시간 이동 (`34→33→31→29→27→25→23→22→21→4→3→2→1`)
   - [교체 3 · 버튼 순서 및 진짜 1:1 정사각형 버튼 규격 교정 (`zone7-lobby.js`, `index.html`, `style.css`)]
     · 상단 가로 길쭉이 3개: `38`, `37`, `36` (35층 없음)
     · 중단 진짜 1:1 정사각형 2열 (순서대로): `[33][34]`, `[31][32]`, `[29][30]`, `[27][28]`, `[25][26]`, `[23][24]` (34가 우상단 마지막!)
     · 하단 가로 길쭉이 7개: `22`, `21`, `4`, `3`, `2`, `1`, `B1` (`21`, `22`도 가로 길쭉이!)
     · 최하단 1:1 정사각형 문 제어 버튼: `◀|▶ 열기`, `▶|◀ 닫기`
   - [유지 · v24 핵심 수리 전부 포함]
     · 2F 에스컬레이터 벽쪽 Z-파이팅("드를르르륵") 0.000mm 제거
     · 엘리베이터 6.5~7초 자동 문 닫힘 + 실제 문 100% 닫힘 후 주행 대기(모터 진동 · 가로 빨간불 카운트다운) -> 도착 차임 & 문 개방

3. 파일 목록 (18개, 모두 순수 UTF-8 텍스트)
   - suite3416/index.html, style.css, main.js, assets-data.js, textures.js,
     light-pool.js, mirror-reflector.js, room-shell.js, furniture-core.js,
     props-lab-clutter.js, zone2-bedroom.js, zone34-foyer-guest.js,
     zone5-bathroom.js, zone6-corridor.js, zone7-lobby.js,
     interactables.js, player-controls.js, MUSE_README.txt


[v26 긴급 핫픽스]
- zone7-lobby.js: makeBlueFloorSignTex() 내부에 오삽입되어 2/4 로딩을 멈추던 미정의 변수(botY/hRow) 코드 완전 제거
- interactables.js: 모달 열기/닫기 버튼 클릭이 층수 버튼 루프에 덮어씌워지던 버그 수정 (.elev-fl-btn[data-floor])
- main.js: boot() 전역 예외 표시 안전장치 추가
