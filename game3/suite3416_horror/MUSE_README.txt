====================================================================
[AI 뮤즈(Tuturu) / 크리스티나 업로드 & game3 4번 버튼 연결 안내]
《3416: 프로토콜 카멜레온 — MECHA CHAMELEON × HORROR RB-Y1》 v1.0
====================================================================

1. 폴더 업로드 위치 (기존 game3/suite3416/ 절대 건드리지 않음!)
   - 이 ZIP 안의 `suite3416_horror/` 폴더 전체(8개 순수 UTF-8 텍스트 파일, 바이너리 0개)를
     저장소(`tuturu8005/tuturu`)의 `game3/suite3416_horror/` 경로에 신규 업로드해 주세요.
   - `suite3416_horror/`는 옆 폴더 `../suite3416/`의 3D 맵·텍스처 모듈을 ES Module 상대경로로
     직접 재사용하므로 중복 2.5MB 파일 없이 초경량(~45KB)으로 즉시 동작합니다.

2. `game3/index.html` 4번 메뉴 버튼 추가
   - 기존 1(로또) · 2(소개팅) · 3(3416 둘러보기: `./suite3416/index.html`)은 그대로 유지하고,
     4번 버튼 링크를 `./suite3416_horror/index.html`로 추가해 주세요.
   - 버튼 추천 라벨: `4. 🦎 3416 호러 카멜레온 (멀티/AI)`

3. 신규 Firebase Realtime Database 연결 내역 (`firebase-horror.js`)
   - 프로젝트 ID: `suite3416-horror` (기존 낚시 서버와 완전 분리)
   - 리전: `asia-southeast1` (싱가포르)
   - 경로: `rooms/chameleon_3416/<방코드>/{players, state, events}`
   - `onDisconnect().remove()` 유령 캐릭터 자동 제거 + 55ms(18~20Hz) 예측 보간 동기화

4. 플레이 모드 (3종 전부 즉시 플레이 가능!)
   - 🌐 실시간 멀티 방 (방 코드 기본 `3416`, 2명 이상 방장 시작 · 잡히면 감염 미니 RB-Y1 합류!)
   - 🦎 솔로 생존 (AI 공포 RB-Y1이 3416호·34층 복도·3418 화물실 순찰·추격!)
   - 🤖 솔로 술래 (내가 공포 RB-Y1이 되어 AI 카멜레온 4명 사냥!)

5. 파일 목록 (8개, 모두 순수 UTF-8 텍스트)
   - suite3416_horror/index.html
   - suite3416_horror/style.css
   - suite3416_horror/firebase-horror.js
   - suite3416_horror/horror-audio.js
   - suite3416_horror/horror-entities.js
   - suite3416_horror/horror-ai.js
   - suite3416_horror/horror-multiplayer.js
   - suite3416_horror/main-horror.js
   - suite3416_horror/MUSE_README.txt
