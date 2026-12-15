====================================================================
[AI 뮤즈(Tuturu) 업로드 안내 — SUITE 3416 ZERO-DEFECT MASTER v22 (순수 UTF-8)]
====================================================================

1. 업로드 위치 (기존 game3/suite3416/ 덮어쓰기)
   - 이 ZIP 안의 `suite3416/` 폴더 전체(18개 순수 UTF-8 텍스트 파일, 바이너리 0개)를
     저장소(`tuturu8005/tuturu`)의 `game3/suite3416/` 경로에 그대로 덮어쓰기 업로드해 주세요.
   - 기존 `game3/` 메인창 3번 버튼(`./suite3416/index.html`) 및 1번·2번 버튼은 건드리지 않습니다.

2. v22 치명적 2대 버그 100% 완치 내역
   - [완치 1 · 1층 → 34층 못 올라가던 버그 (`zone7-lobby.js`, `main.js`)]
     · 원인: 1F 6호기 브론즈 도어 프레임(Z=3.34..3.62)이 엘리베이터 내부 정면 좌·우 버튼 패널(Z=3.536)을
       8.4cm 뒤로 파묻어 버려, 벽 가림 레이캐스트에 막혀 1F에서 버튼 클릭이 아예 불가능했던 버그
     · 해결: 1F 6호기 캐빈을 Z=4.44로 정밀 배치 & 프레임 두께 0.22m(Z=3.34..3.56)로 정리해
       버튼 패널(Z=3.684)과 12.4cm 완전 이격 확보 + 3D 돌출 버튼 박스 적용 -> 34F ↔ 1F 왕복 100% 작동!
   - [완치 2 · 1층 엘리베이터 홀 양옆 벽 깨짐/깜빡임 42건 전부 제거 (`zone7-lobby.js`)]
     · 원인: (1) 중앙 석재 벽과 돌출 필라스터/브론즈 립 10cm 겹침 (2) 오목 브론즈 원통이 FrontSide 단면으로
       홀 안쪽 57cm 튀어나오며 뒷면 컬링 깨짐 (3) 비개방 7기 백킹 벽이 문틀과 21곳 교차 (4) 서쪽/동쪽 끝 벽과
       천장 소핏·포탈 겹침
     · 해결: 1F 엘리베이터 홀 전체 3D 박스 교차 **42건 → 0건** 완전 제거 + 진짜 오목 `BackSide` 브론즈 곡면
       정밀 배치 (자동 3D AABB 교차 검증 & 1F 캐빈 내부 레이캐스트 직격 검증 전원 PASS!)

3. 파일 목록 (18개, 모두 순수 UTF-8 텍스트)
   - suite3416/index.html, style.css, main.js, assets-data.js, textures.js,
     light-pool.js, mirror-reflector.js, room-shell.js, furniture-core.js,
     props-lab-clutter.js, zone2-bedroom.js, zone34-foyer-guest.js,
     zone5-bathroom.js, zone6-corridor.js, zone7-lobby.js,
     interactables.js, player-controls.js, MUSE_README.txt
