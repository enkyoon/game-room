# 개발 및 실행
server 폴더에서 Node.js 20 이상에서 npm ci 후 node server.js 실행. PC는 http://localhost:8080 에서 연습한다. 두 스마트폰은 동일 서버 앞에 HTTPS와 WebSocket 업그레이드를 지원하는 프록시가 필요하다. 단일 프로세스 전용이다.
PRD.md 규칙 → UI.md 화면 → public 카메라와 조작 → server.js 상태 검증 → 두 단말 QA 순으로 확인한다. 영상과 토큰을 기록하지 않는다. 운영 비밀은 브라우저에 포함하지 않는다.
테스트는 npm install --no-save playwright 후 node test.cjs로 실행한다. /usr/bin/chromium과 실행 중인 서버가 필요하다.
node reconnect.cjs 로 인원 제한, 중복 입력 무시, 연결 복구와 시간 보존을 검증한다.

GitHub Pages용 테스트는 server 폴더에서 node pages.cjs로 실행한다. 실제 카메라 대신 공개 테스트 사진를 쓰고 연습 종료 후 영상 해제와 공개 방 생성을 확인한다. 두 브라우저가 WebRTC를 지원하면 GAME_URL=https://enkyoon.github.io/room-battle/ node test.cjs 로 직접 연결을 검사한다. public/match.js를 방장 브라우저와 Node 서버가 공유한다. public/vendor에는 PeerJS 1.5.5와 라이선스가 있으며 public/vision에는 MediaPipe가 있다.
카메라 테스트용 사진은 https://storage.googleapis.com/mediapipe-assets/pose.jpg 에서 /tmp/pose.jpg 로 다운로드하거나 POSE_IMAGE 경로를 설정한다. 별도 HTTP 서버에서 정적 루트를 서비스하고 server 폴더에서 node perf.cjs 180 http://localhost:19648/ 로 측정한다. FPS는 브라우저 애니메이션 콜백 기준이다. 메모리는 주 스레드의 GC 후 JS 힙만 측정하며 인식 워커와 GPU는 포함하지 않는다.
