====================================================================
[AI 뮤즈(Tuturu) / 크리스티나 업로드 안내 — game3 6번 《데드락 3416》 v1]
====================================================================

1. 폴더 업로드 위치 (기존 game3/suite3416/, suite3416_horror/, paradox3416/ 건드리지 않음!)
   - 이 ZIP 안의 `deadlock3416/` 폴더 전체(11개 순수 UTF-8 텍스트 파일, 바이너리 0개)를
     저장소(`tuturu8005/tuturu`)의 `game3/deadlock3416/` 경로에 신규 업로드해 주세요.
   - 옆 폴더 `../suite3416/` 3D 스위트룸(ZONE 1~5)을 직접 재사용하므로 초경량(~90KB)으로 빠르게 로드됩니다.

2. `game3/index.html` 6번 메뉴 버튼 추가
   - 기존 1~5번 버튼은 그대로 유지하고, 6번 메뉴 버튼으로 `./deadlock3416/index.html` 연결 추가
   - 버튼 라벨: `데드락 3416`

3. 핵심 구현 내역
   - [매 판 무한 신작 사건 생성 (`deadlock-case.js`)]
     · 시드 하나로 [진범 4명 × 살해 수법 4종 × 동기 4종 × 범행 시각 5종 × 동적 ROS2/금고 PIN]을 논리적으로 역산 생성
     · 뽑힌 사건에 맞춰 3416호 3D 현장 단서 6종 · VR 녹화본 · 용의자 모순 알리바이가 매 판 통째로 변경
   - [3D 방탈출 × VR 타임라인 리와인드 (`deadlock-vr.js`, `main-deadlock.js`)]
     · 잠긴 3416호 현관문(DEADLOCK) 탈출을 위해 ① ROS2 터미널 PIN 해독 ② 동쪽 대리석 금고 PIN 해독
       ③ VR 헤드셋 ZED-M 스테레오 녹화(02:00~03:16 오디오 파형 스파이크 추적) ④ 최종 [진범·수법·동기] 제출
     · 관측자 역설 공포 기믹: VR을 볼수록 꺼져 있던 실제 RB-Y1 헤드가 등 뒤에서 플레이어를 따라 돌아감
   - [하이브리드 AI 심문 (`deadlock-ai-chat.js`)]
     · API 키 없이 100% 작동하는 무료 내장 한국어 모순 추궁 AI + 실시간 심박수(BPM) 폭등 시스템
     · 상단 `🧠 내장 추리AI` 버튼에 본인 Gemini API 키를 넣으면(세션 메모리 전용, 서버/GitHub 미저장)
       실시간 Gemini 2.5 Flash 생성형 자유 심문 모드로 즉시 업그레이드!
   - [실시간 협동 멀티 (`deadlock-multiplayer.js`)]
     · `suite3416-horror` 싱가포르 RTDB (`rooms/deadlock_3416/<코드>`)로 동일 사건 시드 · 단서 · 퍼즐 · 동료 아바타 실시간 공유

4. 파일 목록 (11개, 모두 순수 UTF-8 텍스트)
   - deadlock3416/index.html, style.css, firebase-deadlock.js, deadlock-audio.js,
     deadlock-case.js, deadlock-vr.js, deadlock-ai-chat.js, deadlock-entities.js,
     deadlock-multiplayer.js, main-deadlock.js, MUSE_README.txt
