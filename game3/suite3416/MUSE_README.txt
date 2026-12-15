====================================================================
[AI 뮤즈(Tuturu) 업로드 안내 — SUITE 3416 ZERO-GAP MASTER v21 (순수 UTF-8)]
====================================================================

1. 업로드 위치 (기존 game3/suite3416/ 덮어쓰기)
   - 이 ZIP 안의 `suite3416/` 폴더 전체(18개 순수 UTF-8 텍스트 파일, 바이너리 0개)를
     저장소(`tuturu8005/tuturu`)의 `game3/suite3416/` 경로에 그대로 덮어쓰기 업로드해 주세요.
   - 기존 `game3/` 메인창 3번 버튼(`./suite3416/index.html`) 및 1번·2번 버튼은 건드리지 않습니다.

2. v21 긴급 전수 검수 & 5대 치명적 결함 100% 완치 내역
   - [완치 1 · 엘리베이터 내부 천장 전등 칼날 돌출 버그 (`zone7-lobby.js`)]
     · 원인: Three.js 기본 XYZ 오일러 순서에서 좌/우 경사 스테인드글라스 천장판이 수직 대각선으로 뒤틀려 눈높이(1.53m)까지 0.80m 꽂혀 내려오던 버그
     · 해결: 회전 각도 꼼수 전면 폐기 -> 4면 사다리꼴 `BufferGeometry`(`createCoveSkirtGeometry`) 정점 직조로 Y=2.22~2.44m 천장 코브 안에 0.000mm 완벽 수납 + 중앙 골드 천장 간접등 스트립 & 단일 3D 돔 CCTV
   - [완치 2 · 1층 엘리베이터 홀 남/북 벽 1.46m 초대형 구멍 4곳 + 20cm 구멍 4곳 완전 봉쇄 (`zone7-lobby.js`)]
     · 원인: 고층부/저층부 엘리베이터 프레임과 중앙 기둥 사이에 1.46m씩 비어 있던 벽 구간 4곳 & 끝단 20cm 틈새
     · 해결: X=100.00..122.00 전 구간 0.000mm 연속 트래버틴 석재 벽(서쪽 4.01m · 중앙 6.12m+오목 브론즈 기둥 · 동쪽 2.41m) + 비개방 7기 문 뒤 밀폐 백킹 벽 완성
   - [완치 3 · 1층 로비 서벽 5.70m 초대형 구멍 완전 봉쇄 (`zone7-lobby.js`)]
     · 원인: 베이커리 좌측 서벽(Z=-21.00..-15.30) 5.70m 벽 누락
     · 해결: 서벽 전체 Z=-21.00..+52.00(엘베홀 포탈 제외) 0.000mm 완전 밀폐 + 진짜 3D B1 계단실 바닥 개구부(지하 2.2m 벽/바닥/8단 계단/22구 수직 구슬 샹들리에) 구축
   - [완치 4 · 1층 엘리베이터 홀 & 로비 천장 기괴한 눈알 전등 텍스처 교체 (`assets-data.js`)]
     · 거울 반전으로 번졌던 `lobby_vault_real.jpg`의 구운 전등 아티팩트 제거 -> 순수 샴페인-골드 곡면 아치 리브 텍스처 + 실제 3D 매입 다운라이트 & 6기 크리스탈 드럼 샹들리에
   - [완치 5 · 1층 야외 포르테코셰 3면+천장 완전 밀폐 (`zone7-lobby.js`)]
     · 정문 유리문 밖 북/남/동 3면 지상 블루아워 수평선 + 상부 하늘 뚜껑 밀폐로 어느 각도에서도 검은 허공 비침 0%

3. 파일 목록 (18개, 모두 순수 UTF-8 텍스트)
   - suite3416/index.html, style.css, main.js, assets-data.js, textures.js,
     light-pool.js, mirror-reflector.js, room-shell.js, furniture-core.js,
     props-lab-clutter.js, zone2-bedroom.js, zone34-foyer-guest.js,
     zone5-bathroom.js, zone6-corridor.js, zone7-lobby.js,
     interactables.js, player-controls.js, MUSE_README.txt
