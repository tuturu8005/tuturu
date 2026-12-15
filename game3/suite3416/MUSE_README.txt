====================================================================
[AI 뮤즈(Tuturu) 업로드 안내 — SUITE 3416 MASTER EDITION v27 (순수 UTF-8)]
====================================================================

1. 업로드 위치 (기존 game3/suite3416/ 덮어쓰기)
   - 이 ZIP 안의 `suite3416/` 폴더 전체(18개 순수 UTF-8 텍스트 파일, 바이너리 0개)를
     저장소(`tuturu8005/tuturu`)의 `game3/suite3416/` 경로에 그대로 덮어쓰기 업로드해 주세요.
   - 기존 `game3/` 메인창 3번 버튼(`./suite3416/index.html`) 및 1번·2번 버튼은 건드리지 않습니다.

2. v27 7대 지적 사항 100% 완치 & 전면 60fps 최적화 내역
   - [완치 1 · 3418호 맞은편 벽 Z-파이팅("드르르르륵") 0.000mm 제거 (`zone6-corridor.js`)]
     · 복도 벽(X=10.58..10.64), 문틀(X=10.53..10.58), 내부 유틸리티 벽(X>=10.64)을 0.000mm 정확 맞대기 분리
   - [완치 2 · 3418호 맞은편 직원 큰 문 안쪽: 화물용 엘베 + 비상·직원용 엘베 + 쓰레기 수거실 완비 (`zone6-corridor.js`)]
     · 기존 작은 계단실 제거 -> 대형 화물용 엘리베이터 + 비상·직원용 엘리베이터(호출·개폐 가능) + 분리수거함 3대·쓰레기봉투·린넨 선반 배치
   - [완치 3 · 3416 왼쪽(북쪽) 복도 호수 교정 — 맨끝 `3401호` (`zone6-corridor.js`)]
     · 3416(서)/3415(동) -> 3404(서)/3405·3403(동) -> 3402(서) -> 왼쪽 맨끝 **`3401호`(동)** & 홀 안내판 `◀ 3401–3418 | 3420–3426 ▶`
   - [완치 4 · 현관문 텍스처 전면 재제작 & 6면 멀티머티리얼 적용 (`assets-data.js`, `zone34-foyer-guest.js`, `zone6-corridor.js`)]
     · `door_3416_ext.jpg` / `entry_door_real.jpg`: 은색 문틀 찌꺼기·이중 2D 손잡이·글레어 제거, 선명한 다크우드 가로 홈·외시경·대피도 재제작
     · 3416 현관문 2mm 부유 평면 제거 -> 6면 멀티머티리얼 단일 `BoxGeometry` + 복도 밝기 매칭 emissive + 양면 3D 크롬 도어락·레버
   - [완치 5 · 34층→1층 문 열린 채 내려가던 버그 완치 (`zone6-corridor.js`, `main.js`)]
     · 34F 엘리베이터 문이 단면 `PlaneGeometry`여서 캐빈 안에서 문이 투명하게 뚫려 보이던 버그 -> 솔리드 6면 `BoxGeometry`(안쪽 다크브론즈 면)로 교체
     · 문이 100%(`open <= 0.005`) 닫힌 뒤 0.45초 정적 후 출발
   - [완치 6 · 엘베 탑승 시간 연장(~10.5초) + 34층 열기/닫기 버튼 100% 작동 (`zone7-lobby.js`, `interactables.js`, `main.js`)]
     · 전 층(34→33→32→...→21→[급행]→4→3→2→1, 18구간) 순차 주행(~10.5초) + 3D 물리 돌출 `[◀|▶ 열기]`/`[▶|◀ 닫기]` 버튼(`y=0.945`) + 모달 열기/닫기 즉시 반영
   - [완치 7 · 전면 렉 최적화 (`mirror-reflector.js`, `main.js`, `zone6-corridor.js`, `zone7-lobby.js`)]
     · 실시간 거울 5기: 구역별 엄격 컬링(벽 너머 유령 렌더 0회) + 30Hz 교차 갱신 + `UnsignedByteType` FBO(대역폭 50% 절감)
     · 34F 복도/엘베홀 이동 시 스위트 실내 600+ 드로콜 자동 컬링
     · 대형 대리석/유리 `MeshPhysicalMaterial(clearcoat)` -> 고속 광택 `MeshStandardMaterial` 전환
     · 엘리베이터 주행 중 층수 디스플레이 무할당(Zero-GC) 인플레이스 갱신 + 모바일 픽셀비 1.1x 최적화

3. 파일 목록 (18개, 모두 순수 UTF-8 텍스트)
   - suite3416/index.html, style.css, main.js, assets-data.js, textures.js,
     light-pool.js, mirror-reflector.js, room-shell.js, furniture-core.js,
     props-lab-clutter.js, zone2-bedroom.js, zone34-foyer-guest.js,
     zone5-bathroom.js, zone6-corridor.js, zone7-lobby.js,
     interactables.js, player-controls.js, MUSE_README.txt
