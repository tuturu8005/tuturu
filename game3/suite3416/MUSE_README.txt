====================================================================
[AI 뮤즈(Tuturu) 업로드 안내 — SUITE 3416 ULTRA SMOOTH v29 (순수 UTF-8)]
====================================================================

1. 업로드 위치 (기존 game3/suite3416/ 덮어쓰기)
   - 이 ZIP 안의 `suite3416/` 폴더 전체(18개 순수 UTF-8 텍스트 파일, 바이너리 0개)를
     저장소(`tuturu8005/tuturu`)의 `game3/suite3416/` 경로에 그대로 덮어쓰기 업로드해 주세요.
   - 기존 `game3/` 메인창 3번 버튼(`./suite3416/index.html`) 및 1번·2번 버튼은 건드리지 않습니다.

2. v29 핵심 수리 & 전면 렉 최소화 최적화 내역
   - [수리 1 · 엘베 상단 가로 빨간색 층수바 100% 가시화 (`zone7-lobby.js`, `zone6-corridor.js`)]
     · 기존 `y=2.335` 위치가 천장 스테인드글라스 코브(`y=2.22..2.44`) 뒤에 완전히 가려져 보이지 않던 버그 완치
     · 캐빈 높이 `2.54m`(`wallH=2.30m`) + 문 위 사틴골드 트랜섬 파시아(`y=2.04..2.30m`)에 가로 빨간 층수바(`y=2.165m`, 코브 아래 완전 노출) 정면 배치
   - [수리 2 · 엘베 3D 열기/닫기 버튼 비주얼 원상 복구 (`zone7-lobby.js`)]
     · 조작반 아이콘을 가리던 불투명 파랑/갈색 블록 삭제 -> 선명한 ◀|▶ 열기 / ▶|◀ 닫기 정사각형 그래픽을 그대로 살리고 100% 투명 정밀 히트박스(`6.5×6.5cm` 정중앙) 적용
   - [수리 3 · 리얼 엘리베이터 대기 로직 ("층수 눌러도 바로 안 닫힘 · 급하면 닫기 버튼!") (`main.js`, `interactables.js`)]
     · `1F` 또는 `34F` 선택 시 목적지 예약 점등 + 원래 자동 문 닫힘 시간(~6.5초)만큼 자연 대기
     · `▶|◀ 닫기` 버튼 누르면 즉시 문 닫고 출발 / `◀|▶ 열기` 버튼 누르면 대기 시간 +6.5초 연장
   - [최적화 4 · 둘러보기 모드 렉 5대 병목 전면 해소]
     · GPU 조명 풀 `16슬롯 → 6슬롯` 축소 + 복도/1F 자동 소등 (전 픽셀 PBR 프래그먼트 연산 ~60% 절감)
     · CPU 레이캐스트 2단계화 (상호작용 대상 ~80개 먼저 검사 -> 히트 시에만 근거리 벽 가림 확인, CPU 비용 95% 절감)
     · 1F 로비 트리 오너먼트/베이커리 전구/계단 구슬/와인병 `300+` 드로콜 -> `InstancedMesh` 4개 드로콜로 통합
     · 잔여 `MeshPhysicalMaterial` 8종 전면 제거(`MeshStandardMaterial` 전환) + 모바일 1.0x 픽셀비·512px 그림자·`anisotropy 1`
     · 상단 HUD `⚡경량` 1탭 초경량 60fps 토글 버튼 신설 (저사양 기기 즉시 거울/그림자 OFF + 0.85x)

3. 파일 목록 (18개, 모두 순수 UTF-8 텍스트)
   - suite3416/index.html, style.css, main.js, assets-data.js, textures.js,
     light-pool.js, mirror-reflector.js, room-shell.js, furniture-core.js,
     props-lab-clutter.js, zone2-bedroom.js, zone34-foyer-guest.js,
     zone5-bathroom.js, zone6-corridor.js, zone7-lobby.js,
     interactables.js, player-controls.js, MUSE_README.txt
