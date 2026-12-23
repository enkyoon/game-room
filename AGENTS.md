# GAME ROOM 프로젝트 관리 규칙

이 저장소는 여러 개의 독립적인 웹 게임을 한 사이트에서 관리하는 게임 포털이다.

## 폴더 및 파일 규칙
- 루트의 index.html은 게임 선택 화면으로 유지한다. 개별 게임 화면을 index.html에 직접 넣지 않는다.
- html/<game-id>.html: 게임 페이지 한 개.
- css/<game-id>.css: 해당 게임 전용 스타일.
- js/<game-id>.js: 해당 게임 전용 클라이언트 로직.
- img/<game-id>/: 해당 게임 전용 이미지/리소스 폴더. 필요할 때 생성한다.
- css/main.css, js/main.js: 포털(메인) 전용 파일.
- js/config.js: 선택형 HTTP 서버 URL 설정(현재 게임 UI는 필요 없음). 개인 토큰, API 키, 서버 비밀키는 커밋하지 않는다.
- server/index.mjs: 공통 HTTP 라우터 및 정적 파일 제공, CORS, 상태 확인.
- server/<game-id>.mjs: 게임 전용 서버 엔진/라우트 핸들러. 서버가 이동/턴/승패를 검증한다.
- test/<game-id>.test.mjs: 게임별 자동화 테스트.
- 파일명은 소문자 영문과 하이픈(kebab-case)을 사용한다.
- GitHub Pages의 프로젝트 경로를 고려해 HTML/CSS/JS와 이미지 참조는 상대 경로로 작성한다. 서버 주소는 config.js에서 관리한다.
- 각 게임의 시작 페이지에는 메인으로 돌아가는 링크를 유지한다.
- 닉네임은 index.html에서만 입력받는다. 게임 화면에는 닉네임 입력칸을 만들지 않고 js/nickname.js의 nickname.get()으로 읽어 대전 화면에 표시한다. 화면에 넣을 때는 HTML 이스케이프한다.
- 신규 게임은 메뉴 카드 및 독립 파일로 추가한다. 기존 게임의 규칙이나 화면은 요청 없이 변경하지 않는다.
- 신규 멀티플레이 게임은 GitHub Pages에서 PeerJS(WebRTC) 방식으로 실행하는 것을 기본으로 한다. 게임별 고유한 방 ID 접두사 및 독립적인 연결/게임 규칙 모듈을 사용한다. 별도 API가 필요한 경우에만 /api/<game-id>/<action> 경로를 사용한다.
- 상대의 비공개 카드, 접속 토큰 등은 네트워크 스냅샷에 포함하지 않는다. PeerJS에서는 방장이 턴/이동/승패를 검증한다. 별도 권한 서버가 없는 구조의 부정행위 한계를 명시한다.
- 메인 화면에는 실제 이용 가능한 게임만 등록한다. 준비 중인 게임의 메뉴를 임의로 추가하지 않는다.
- 신규 게임 추가 후 npm test 및 상대 경로/폴더 참조를 검사한다.

## 현재 게임
- room-battle: 기존 카메라 대결·연습·클레이. js/room-battle/ 및 css/room-battle.css 사용, public/vision 및 public/vendor 런타임은 원래 위치 유지. server/server.js는 기존 선택형 WebSocket 서버.
- tactics-order: 전술 명령. 2인 카드 전략 게임. 5×6 판, 동물 카드 5장, 본인은 항상 아래쪽 파란색. js/tactics-peer.mjs 연결 모듈과 js/tactics-engine.mjs 공통 규칙 엔진 사용. PeerJS 접두사: game-room-tactics-v2-. 기존 HTTP API는 선택용으로 유지.

- betting-omok: 15×15 배팅 오목. 한 라운드당 직선 3칸(가로·세로·대각선) 경쟁, 매 라운드 가상 포인트 10P + 남은 포인트 절반 이월, 칸마다 최소 1P, 동점은 다음 턴 플레이어, 정확히 5목만 승리, 배팅 숫자·보유 포인트는 상대에게 비공개. PeerJS 접두사 game-room-betting-omok-v2-. 파일은 betting-omok 이름으로 분리.

## 추후 추가 예정
- 향후 칩 또는 배팅 요소를 도입할 경우 실제 현금, 충전, 환전, 출금과 연결하지 않는 게임용 가상 점수를 기준으로 설계한다.
