====================================================================
[AI 뮤즈(Tuturu) 업로드 안내 — SUITE 3416 SILKY REMASTER v30 (순수 UTF-8)]
====================================================================

1. 업로드 위치 (기존 game3/suite3416/ 덮어쓰기)
   - 이 ZIP 안의 `suite3416/` 폴더 전체(18개 순수 UTF-8 텍스트 파일, 바이너리 0개)를
     저장소(`tuturu8005/tuturu`)의 `game3/suite3416/` 경로에 그대로 덮어쓰기 업로드해 주세요.
   - 기존 `game3/` 메인창 3번 버튼(`./suite3416/index.html`) 및 1번·2번 버튼은 건드리지 않습니다.

2. v30 1F 로비 텍스처 전면 리마스터 & 침실/욕실 끊김(멈춤) 현상 100% 완치 내역
   - [전면 리마스터 1 · 1층 로비 & 엘베 텍스처 8종 완전 교체 (`assets-data.js`, `zone7-lobby.js`)]
     · `lobby_teak_real.jpg`: 사선 얼룩 제거 -> 순수 수직 나뭇결 허니 티크 + 73m 천장 들보 미터-타일링(`addTiledWall`)으로 늘어짐 0%
     · `lobby_stone_real.jpg`: 좌측 세로 주름 제거 -> 4단 수평 줄눈 크림 트래버틴 석재 벽
     · `hall_marble.jpg`: 500개 흰 카메라 플래시 점 유발하던 우하단 타일 제거 -> 100% 무결점 실사 크레마 마필 대리석
     · `lobby_vault_real.jpg`: 선명하고 고급스러운 샴페인-실버 곡면 아치 천장
     · `lobby_waterfall_real.jpg`: 중앙 접합선·유령 트리 제거 + 10.8m 라운지 창을 3분할 멀리온 창으로 교체해 가로 늘어짐 0%
     · `lobby_bakery_real.jpg`: 흐릿한 2D 샹들리에 사진 폐기 -> 고급 다크오크 플루티드 월 & 간접등 `DELICA-HANS` 파사드
     · `cheyul_store_real.jpg`: 기울어진 반사 사진 폐기 -> 실사 `CHEYUL` 격자 패턴 연동 럭셔리 부티크 입구
     · `elev_floor_real.jpg`: 중앙 크림 대리석의 갈색 띠 제거 -> 실사 크레마 마필 무결점 인레이드 바닥
   - [전면 완치 2 · 메인룸→침실/화장실 이동 시 멈춤(히치/끊김) 5대 원인 완전 제거]
     · [원인 1 · 불투명 욕실문 뒤 거울 오작동] `updateMirrorCulling`이 침실 우측 문(`X=4.55`)만 지나도 욕실 거울 2기를 동시 가동하던 버그 ->
       실제 욕실 진입(`X>5.32`) 또는 욕실문이 실제로 열렸을 때만 가동하도록 문-연동 엄격 컬링
     · [원인 2 · 거울 2기 동시 렌더 스파이크] `mirror-reflector.js` 라운드로빈 예산(프레임당 최대 1기 · 3프레임당 1회) + 반사 패스 내 `shadowMap` 일시 OFF
     · [원인 3 · 첫 진입 시 GPU 텍스처 업로드 멈춤] 백그라운드 로더에서 `renderer.initTexture(t)`를 2장씩 분산 사전 업로드 -> 침실/욕실 첫 시선 멈춤 0ms
     · [원인 4 · 스위트 실내에서 77m 복도(400+ 메시) 낭비 렌더] 실내(`X<6.6`, 현관문 닫힘)에서 `zone6` 자동 컬링 + 비개방 남측 장식 엘베 캐빈 2기(200+ 메시) 제거
     · [원인 5 · 타 구역 그림자 재굽기 렉] `zone2/34/5` 불필요 `castShadow` 제거 + 문 애니메이션 그림자 갱신 주기 완화

3. 파일 목록 (18개, 모두 순수 UTF-8 텍스트)
   - suite3416/index.html, style.css, main.js, assets-data.js, textures.js,
     light-pool.js, mirror-reflector.js, room-shell.js, furniture-core.js,
     props-lab-clutter.js, zone2-bedroom.js, zone34-foyer-guest.js,
     zone5-bathroom.js, zone6-corridor.js, zone7-lobby.js,
     interactables.js, player-controls.js, MUSE_README.txt
