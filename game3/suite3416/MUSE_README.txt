====================================================================
[AI 뮤즈(Tuturu) 업로드 안내 — SUITE 3416 MASTER v14 (순수 UTF-8)]
====================================================================

1. 업로드 위치 (기존 game3/suite3416/ 덮어쓰기)
   - 이 ZIP 안의 `suite3416/` 폴더 전체(17개 순수 UTF-8 텍스트 파일, 바이너리 0개)를
     저장소(`tuturu8005/tuturu`)의 `game3/suite3416/` 경로에 그대로 덮어쓰기 업로드해 주세요.
   - 기존 `game3/` 메인창 3번 버튼(`./suite3416/index.html`) 및 1번·2번 버튼은 건드리지 않습니다.

2. v14 핵심 수정 내역 (4가지 전면 완치)
   - [수정 1 · 왼쪽(북쪽) 복도 룸 대칭 확장 (`zone6-corridor.js`)]
     · 일반 복도 폭 1.70m(X=8.64..10.34) 그대로 유지하면서 북쪽 복도를 Z=-29.0m까지 확장
     · 오른쪽 복도와 동일하게 4쌍의 객실 알코브(3414/13 · 3412/11 · 3410/09 · 3408/07) + 러너 러그 + 우물천장 보 + 청록 유도등 + 북쪽 비상구 구현
   - [수정 2 · 실시간 거울 구역 경계 멈춤/깨짐 0% (`mirror-reflector.js`, `main.js`)]
     · 구역별 강제 잠금 & 3프레임 스킵 제거 -> 화면(프러스텀)에 들어온 정면 거울을 매 프레임 즉시 갱신(320×320 HalfFloat, maxDist 15~24m)
     · 어느 구역 경계를 넘거나 문 너머로 거울을 봐도 멈추거나 왜곡되지 않고 실시간 반사 유지
   - [수정 3 · 벽 가림(Occlusion) 정밀 레이캐스트 (`interactables.js` · 전 구역)]
     · 상호작용 레이캐스트를 씬 전체 고체(벽·기둥·닫힌 문·가구) 대상으로 확장
     · 가장 먼저 맞은 보이는 고체가 벽이나 닫힌 문이면 뒤쪽 문/스위치 상호작용 100% 차단 (반대쪽 벽이나 겹친 문 오작동 완전 제거)
     · 모든 문 손잡이·서랍 손잡이·비상벨/초인종/엘베 LED도 부모 상호작용에 통합해 정조준 미스 0%
   - [수정 4 · 복도 이동 시 불 켜지는 현상 제거 & 75m 전 구간 항시 점등 (`zone6-corridor.js`)]
     · 복도에서 이동 따라 켜졌다 꺼지던 동적 PointLight 전부 제거
     · 벽지·카펫·러그·문·제브라우·크림스톤·대리석 전체에 2800K `emissiveMap` 항시 점등 적용 -> 복도 끝에서 끝까지 항상 균일하게 불 켜짐

3. 파일 목록 (17개, 모두 순수 UTF-8 텍스트)
   - suite3416/index.html, style.css, main.js, assets-data.js, textures.js,
     light-pool.js, mirror-reflector.js, room-shell.js, furniture-core.js,
     props-lab-clutter.js, zone2-bedroom.js, zone34-foyer-guest.js,
     zone5-bathroom.js, zone6-corridor.js, interactables.js,
     player-controls.js, MUSE_README.txt
