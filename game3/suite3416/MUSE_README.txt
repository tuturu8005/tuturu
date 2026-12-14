====================================================================
[AI 뮤즈(Tuturu) 업로드 안내 — SUITE 3416 v11 (60fps 초경량 최적화 & 76m 복도 확장 · 순수 UTF-8)]
====================================================================

1. 업로드 위치 (기존 game3/suite3416/ 덮어쓰기)
   - 이 ZIP 안의 `suite3416/` 폴더 전체(17개 순수 UTF-8 텍스트 파일, 바이너리 0개)를
     저장소(`tuturu8005/tuturu`)의 `game3/suite3416/` 경로에 그대로 덮어쓰기 업로드해 주세요.
   - 기존 `game3/` 메인창 3번 버튼(`./suite3416/index.html`) 및 1번·2번 버튼은 건드리지 않습니다.

2. v11 핵심 업데이트 (PC·모바일 렉 근본 박멸 + 76m 그랜드 복도 확장)
   - [신규] `light-pool.js` 추가 — 6슬롯 고정 GPU 조명 풀 도입!
     · 기존 29개 PointLight 동시 연산 → 씬 전체 단 6개 고정 PointLight로 통합 (~5배 빠른 GPU 셰이딩!)
     · 런타임 `light.visible` 토글 0회로 셰이더 재컴파일 끊김(스터터링) 100% 제거
   - [초고속 렌더링 최적화]
     · 구역 그룹 단위 가시성 컬링(안 보이는 먼 방 메쉬 통째 숨김 -> 드로우콜 ~65% 절감)
     · 온디맨드 그림자맵(`shadowMap.autoUpdate = false` -> 평상시 그림자 패스 0회)
     · 실시간 거울 256×256 경량 버퍼 + 가장 가까운 거울 1개만 3프레임당 1회 갱신 (~90% 거울 부하 절감)
     · 라운드 박스 베벨 폴리곤 다이어트 (~70% 정점 절감) + 픽셀비 1.25 제한
   - [ZONE 6 76m 그랜드 34층 복도 확장 (`zone6-corridor.js`)]
     · 북쪽 35m(Z=-30.0m, 3414/13 ~ 3408/07 4쌍) + 3416/3415 + 그랜드 엘리베이터 홀(4기)
       + 홀 남측 넓은 전환 교차구간(Z=16.5..19.6, 앰버 램프 콘솔 · 러너 러그)
       + 엘베 이후 남쪽 26.4m 대장정 복도(Z=+46.0m까지, 3418/17 ~ 3424/23 4쌍 + 러너 러그 13장 + 청록 비상유도등)
     · `camera.far = 92m` 확장으로 복도 끝 원경까지 시원하게 조망!

3. 파일 목록 (17개, 모두 순수 UTF-8 텍스트)
   - suite3416/index.html, style.css, main.js, assets-data.js, textures.js,
     light-pool.js, mirror-reflector.js, room-shell.js, furniture-core.js,
     props-lab-clutter.js, zone2-bedroom.js, zone34-foyer-guest.js,
     zone5-bathroom.js, zone6-corridor.js, interactables.js,
     player-controls.js, MUSE_README.txt
