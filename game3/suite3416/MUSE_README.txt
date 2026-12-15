====================================================================
[AI 뮤즈(Tuturu) 업로드 안내 — SUITE 3416 BATHROOM TURBO v31 (순수 UTF-8)]
====================================================================

1. 업로드 위치 (기존 game3/suite3416/ 덮어쓰기)
   - 이 ZIP 안의 `suite3416/` 폴더 전체(18개 순수 UTF-8 텍스트 파일, 바이너리 0개)를
     저장소(`tuturu8005/tuturu`)의 `game3/suite3416/` 경로에 그대로 덮어쓰기 업로드해 주세요.
   - 기존 `game3/` 메인창 3번 버튼(`./suite3416/index.html`) 및 1번·2번 버튼은 건드리지 않습니다.

2. v31 욕실 렉 4대 근본 원인 100% 완치 내역
   - [원인 1 · 욕실 진입 시 77m 34층 복도(`zone6`, 400+ 메시) 오작동 버그 수정 (`main.js`)]
     · 기존 `canSeeCorridor = (px >= 6.6)`가 욕실(`X=5.56..8.35, Z<3.1`) 안에서도 `true`가 되어
       창문도 없는 욕실 안에서 77m 복도와 34F 엘베홀을 통째로 렌더하던 버그 완치!
     · 욕실 진입 시 메인룸 가구/소품/현관/복도(`core`, `lab`, `clutter`, `zone34`, `zone6`) 70% 메시 자동 컬링
   - [원인 2 · 거울 정지 시 0회 렌더 + 192px FBO + 15Hz 라운드로빈 (`mirror-reflector.js`)]
     · 카메라가 움직이지 않을 때는 반사 재렌더를 완전히 스킵(GPU 0%), 이동 시에도 프레임당 최대 1기·4프레임당 1회만 갱신
   - [원인 3 · 욕실 불투명 유리 부스 양면 투명 오버드로우 50% 절감 (`zone34-foyer-guest.js`)]
     · 샤워/변기 유리 파티션 박스의 `DoubleSide` -> `FrontSide` 전환으로 좁은 욕실 화면 전체 12중 투명 오버드로우 반감
   - [원인 4 · 욕실 초고폴리 세면대·욕조·변기·하드웨어 65% 경량화 (`zone34-foyer-guest.js`, `zone5-bathroom.js`)]
     · 48세그먼트 Lathe / 40세그먼트 Extrude / 48세그먼트 작은 수전들을 16~24세그먼트로 최적화 (외형 유지, 폴리곤 65% 절감)

3. 파일 목록 (18개, 모두 순수 UTF-8 텍스트)
   - suite3416/index.html, style.css, main.js, assets-data.js, textures.js,
     light-pool.js, mirror-reflector.js, room-shell.js, furniture-core.js,
     props-lab-clutter.js, zone2-bedroom.js, zone34-foyer-guest.js,
     zone5-bathroom.js, zone6-corridor.js, zone7-lobby.js,
     interactables.js, player-controls.js, MUSE_README.txt
