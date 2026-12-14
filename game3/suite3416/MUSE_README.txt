====================================================================
[AI 뮤즈(Tuturu) 업로드 안내 — SUITE 3416 스위트 내부 전 구역(ZONE 1~5) v6 (순수 UTF-8)]
====================================================================

1. 업로드 위치 (기존 game3/suite3416/ 덮어쓰기)
   - 이 ZIP 안의 `suite3416/` 폴더 전체(14개 순수 UTF-8 텍스트 파일, 바이너리 0개)를
     저장소(`tuturu8005/tuturu`)의 `game3/suite3416/` 경로에 그대로 덮어쓰기 업로드해 주세요.
   - 기존 `game3/` 메인창 3번 버튼(`./suite3416/index.html`) 및 1번(로또)·2번(소개팅)은 건드리지 않습니다.

2. v6 고퀄 리마스터 & 전 구역 개방 내역
   - [전면 리모델링] 메인룸 RB-Y1 휴머노이드: 3단 챔퍼 바퀴 베이스, 32° 경사 다관절 척추 & 허리 하모닉 드럼,
     슬로프형 흰색/실버 아머 흉부, 은색 원통 액추에이터 마디 + 5지 관절 핸드 7-DOF 양팔, 2축 짐벌 ZED-M 헤드
   - [리마스터] 메인 욕실(ZONE 5) 빌트인 욕조 42cm 깊이 실물 뚫기(사면 대리석 림·경사 내벽·배수구·수전)
     + 메인/게스트 세면대 16cm 오목 언더마운트 볼(LatheGeometry)
   - [리마스터] 전 구역 유리 MeshPhysicalMaterial 업그레이드:
     · 통창 ①·②·③ 고반사 클리어코트 유리 / 욕실·화장실 뽀얀 밀키 에칭 유리 + 청록 강화유리 절단면 테두리 & 크롬 경첩
   - [신규] `zone34-foyer-guest.js` 추가 — ZONE 3(현관 복도) + ZONE 4(게스트 화장실) 완전 개방!
     · 실사 현관문 & 세로 LOTTE×RLWRLD 현수막 Base64 2종 추가 (총 17장)
     · 현관장 양문 개폐 + 우하단 대형 철제 통신·배선함(단서 슬롯) 개폐
     · 침실 1+6 전화기 `DOOR` 버튼 ↔ 현관 세로 배너 뒤 벽거울 최상단 노란 라이트 실연동
     · 8단 반투명 격자 포켓 미닫이문(손잡이 ~13.5cm 한계) + 게스트 화장실 1구 스위치 · 세면대 · 유리 변기 부스

3. 파일 목록 (14개, 모두 순수 UTF-8 텍스트)
   - suite3416/index.html, style.css, main.js, assets-data.js, textures.js,
     room-shell.js, furniture-core.js, props-lab-clutter.js, zone2-bedroom.js,
     zone34-foyer-guest.js, zone5-bathroom.js, interactables.js,
     player-controls.js, MUSE_README.txt
