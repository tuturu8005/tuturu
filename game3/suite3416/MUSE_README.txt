====================================================================
[AI 뮤즈(Tuturu) 업로드 안내 — SUITE 3416 MASTER v16 (순수 UTF-8)]
====================================================================

1. 업로드 위치 (기존 game3/suite3416/ 덮어쓰기)
   - 이 ZIP 안의 `suite3416/` 폴더 전체(17개 순수 UTF-8 텍스트 파일, 바이너리 0개)를
     저장소(`tuturu8005/tuturu`)의 `game3/suite3416/` 경로에 그대로 덮어쓰기 업로드해 주세요.
   - 기존 `game3/` 메인창 3번 버튼(`./suite3416/index.html`) 및 1번·2번 버튼은 건드리지 않습니다.

2. v16 3가지 핵심 수정 내역
   - [수정 1 · Z-파이팅(면 겹침 떨림 "다르르르륵") 전 구역 0.000mm 완치]
     · 복도 카펫 ↔ 엘리베이터 홀 대리석 33cm 겹침 완전 제거: 복도 바닥/천장을 3개 비겹침 구역으로 분할해
       정확히 X=10.34에서 대리석과 0.000mm 맞대기 처리 + 경계선 3D 황동 메탈 트랜지션 바 추가
     · 현관 ↔ 게스트 화장실 ↔ 메인 욕실 ↔ 복도 바닥/천장 겹침 전부 0.000mm 맞대기 정리
     · 홀 천장 4면 소핏 모서리 · 복도 가로 보 · 입구 크림스톤/제브라우 기둥 · 남측 전환구간 벽 겹침 전부 제거
     · `camera.near = 0.14`(깊이 버퍼 정밀도 2배) + 모든 러그/그림자/테이프/시트 `polygonOffset` 적용
   - [수정 2 · 오른쪽(남쪽) 복도 실사 비율 대폭 확장 (`zone6-corridor.js`, `main.js`)]
     · 3416호 ↔ 엘리베이터 홀 접근 구간 +3.0m 확장 (3418호 알코브 Z=7.50..10.10 + 소화전/유도등 베이 Z=10.10..13.40)
     · 그랜드 엘리베이터 홀(Z=13.40..20.60, 8.0×7.2×3.12m) 이후 남쪽 복도를 Z=+64.00m(43.4m 연장 · 6쌍 룸 3420/17~3430/27 · 러너 러그 15장)까지 대폭 확장 + `camera.far = 115m`
   - [수정 3 · 메인룸 흰 큰 책상 북벽 밀착 (`furniture-core.js`, `props-lab-clutter.js`)]
     · 벨벳 의자 3개를 북벽 완전 밀착(Z=0.34, maxZ=0.58)시키고, 흰 큰 책상을 Z=1.56(minZ=1.10)으로 북벽 쪽에 바짝 당김
     · 위쪽 모니터·노트북·VR·태그·생수병 및 하단 방재과 PC 카트+철판 전부 Z=1.56 동기화
     · 의자 앞 ↔ 흰 책상 뒤 0.52m 보행 통로 & 큰 박스 옆 1.02m 직통 통로 2D BFS 통과 증명 완료

3. 파일 목록 (17개, 모두 순수 UTF-8 텍스트)
   - suite3416/index.html, style.css, main.js, assets-data.js, textures.js,
     light-pool.js, mirror-reflector.js, room-shell.js, furniture-core.js,
     props-lab-clutter.js, zone2-bedroom.js, zone34-foyer-guest.js,
     zone5-bathroom.js, zone6-corridor.js, interactables.js,
     player-controls.js, MUSE_README.txt
