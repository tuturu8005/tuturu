====================================================================
[AI 뮤즈(Tuturu) 업로드 안내 — SUITE 3416 ZONE 1 리마스터 v2 (순수 UTF-8 텍스트판)]
====================================================================

1. 업로드 위치 (기존 /game3/suite3416/ 덮어쓰기)
   - 이 ZIP 안의 `suite3416/` 폴더 전체(11개 순수 UTF-8 텍스트 파일, 바이너리 파일 0개)를
     저장소(`tuturu8005/tuturu`)의 `game3/suite3416/` 경로에 그대로 덮어쓰기 업로드해 주세요.
   - 기존 `game3/` 메인창 3번 버튼(`./suite3416/index.html`) 연결은 그대로 유지됩니다.
   - 기존 1번(로또 스토리) · 2번(소개팅) 관련 파일은 일절 건드리지 않습니다.
   - 이전 v2 시도 때 `game3/suite3416/assets/` 폴더가 일부 남아 있다면 삭제해도 무방합니다
     (더 이상 외부 `.jpg` 파일을 참조하지 않습니다).

2. 바이너리 제거 & Base64 내장 변경점 (AI 뮤즈 업로더 호환)
   - 기존 `assets/*.jpg` 13장을 전부 Base64 Data URI(`data:image/jpeg;base64,...`)로 변환해
     `suite3416/assets-data.js` 단일 UTF-8 JS 모듈(`export const ASSETS_DATA = { ... }`)에 내장했습니다.
   - `suite3416/textures.js`가 `./assets-data.js`에서 `ASSETS_DATA`를 import하여
     모든 실사 텍스처 13장을 데이터 URI로 직접 로딩합니다.
   - ZIP 내 모든 파일은 100% UTF-8 텍스트이며, 전체 비압축 용량 약 1.35MB (16MB 제한 대비 여유 충분).

3. 포함된 파일 목록 (총 11개, 모두 UTF-8 텍스트)
   - suite3416/index.html           : 메인 화면 & UI 모달(커튼 리모컨·조명·RB-Y1 패널·안내)
   - suite3416/style.css            : 모바일/PC 반응형 HUD 스타일
   - suite3416/assets-data.js       : 실사 텍스처 13장 Base64 Data URI 맵
   - suite3416/textures.js          : ASSETS_DATA 기반 텍스처 로더 + PMREM 실내 반사 환경맵
   - suite3416/room-shell.js        : CAD v5 실측 메인룸, 우물천장 ①②, 6구 샹들리에,
                                      5cm 천장 틈빛, 3D 주름 이중 커튼, 포켓 슬라이딩 도어 ①②
   - suite3416/furniture-core.js    : 곡면 쿠션 가구 + 개폐형 대리석 하부장 내부(와인·스낵·금고·냉장고·서랍)
   - suite3416/props-lab-clutter.js : 7.5cm AprilTag 실측 교정 RB-Y1 + A4 AprilTag 시트 + 홈캠 + 생활짐 토글
   - suite3416/interactables.js     : 7단계 순환 커튼 리모컨(1→2→3→4→12→34→1234), 조명 회로, RB-Y1 패널
   - suite3416/player-controls.js   : 세로/가로 반응형 FOV 보정 + 0.6x 광각 토글 + 모바일/PC 이동·충돌
   - suite3416/main.js              : PCFSoftShadowMap 실시간 그림자, 2800K 웜화이트 조명, 렌더 루프
   - suite3416/MUSE_README.txt      : 본 업로드 안내서
