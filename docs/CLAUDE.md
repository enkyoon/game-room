# 개발 및 실행
server 폴더에서 Node.js 20 이상에서 npm ci 후 node server.js 실행. PC는 http://localhost:8080 에서 연습한다. 두 스마트폰은 동일 서버 앞에 HTTPS와 WebSocket 업그레이드를 지원하는 프록시가 필요하다. 단일 프로세스 전용이다.
PRD.md 규칙 → UI.md 화면 → public 카메라와 조작 → server.js 상태 검증 → 두 단말 QA 순으로 확인한다. 영상과 토큰을 기록하지 않는다. 운영 비밀은 브라우저에 포함하지 않는다.
테스트는 npm install --no-save playwright 후 node test.cjs로 실행한다. /usr/bin/chromium과 실행 중인 서버가 필요하다.
node reconnect.cjs 로 인원 제한, 중복 입력 무시, 연결 복구와 시간 보존을 검증한다.

GitHub Pages용 테스트는 server 폴더에서 node pages.cjs로 실행한다. 실제 카메라 대신 합성 B 카드를 쓰고 연습 종료 후 영상 해제와 공개 방 생성을 확인한다. 두 브라우저가 WebRTC를 지원하면 GAME_URL=https://enkyoon.github.io/room-battle/ node test.cjs 로 직접 연결을 검사한다. public/match.js를 방장 브라우저와 Node 서버가 공유한다. public/vendor에는 PeerJS 1.5.5와 js-aruco2 2.0.0 및 라이선스가 있다.
