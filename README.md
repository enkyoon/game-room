# GAME ROOM

여러 브라우저 게임을 한 사이트에서 관리하는 게임 포털입니다.
현재 제공 게임: 룸배틀(기존 카메라·클레이 게임), 전술 명령(TACTICS ORDER, 2인 전략 대전), 배팅 오목(BIDDING GOMOKU, 2인 포인트 전략 게임), 수식 신호등(2인 수식 추리).

## 구조

```text
game-room/
├── index.html                 # 게임 선택 메인
├── html/
│   ├── room-battle.html      # 기존 룸배틀
│   └── tactics-order.html     # 게임 화면
├── css/
│   ├── main.css              # 메인 스타일
│   ├── room-battle.css
│   └── tactics-order.css
├── js/
│   ├── main.js               # 메인 스크립트
│   ├── config.js             # 공통 백엔드 URL
│   ├── room-battle/          # 기존 게임 스크립트
│   └── tactics-order.js
├── img/                      # 이미지/게임별 하위 폴더
├── public/                   # 기존 PeerJS·MediaPipe 라이브러리
├── server/
│   ├── index.mjs             # 공통 서버 라우터
│   ├── server.js             # 기존 룸배틀 선택형 서버
│   └── tactics-order.mjs     # 전술 명령의 서버 엔진
├── test/
│   └── tactics-order.test.mjs
├── .nojekyll
├── AGENTS.md                 # 이후 게임 추가 관리 규칙
├── Dockerfile
├── package.json
└── README.md
```

## 로컬에서 실행

Node.js 20 이상 설치 후 VS Code에서 이 폴더를 열고 터미널에서 `npm start` 실행.
프로젝트는 Node.js 표준 라이브러리만 사용하여 npm install이 필요 없습니다.

- PC에서 http://localhost:3000 접속
- 같은 와이파이의 스마트폰에서 서버 PC의 IPv4 주소:3000 접속
- 예: http://192.168.0.10:3000 (실제 PC IP 주소로 변경)
- 신뢰할 수 있는 개인 네트워크에서 방화벽을 허용하고 PC 서버를 실행 중인 상태로 유지해야 합니다.

## GitHub Pages로 배포

룸배틀, 전술 명령, 배팅 오목 모두 기존 PeerJS(WebRTC) 연결 방식을 이용하므로
GitHub Pages에 정적 파일을 배포하면 별도 게임 백엔드 없이 2인 대전을 이용할 수 있습니다.

1. 저장소 Settings → Pages에서 Deploy from a branch, main, /(root)로 설정합니다.
2. https://enkyoon.github.io/game-room/ 에 접속합니다.
3. 전술 명령을 선택하고 두 사람 중 한 명이 방 만들기를 누릅니다.
4. 화면의 6자리 방 코드 또는 초대 링크를 상대에게 공유합니다.
5. 상대방이 참가하면 카드 편성과 대전을 시작합니다.

통신은 PeerJS의 외부 연결 중개 서비스 및 WebRTC를 이용합니다. 인터넷 연결이 필요하며,
공유망, VPN, 방화벽 등의 네트워크 환경에 따라 기기 간 직접 연결에 실패할 수 있습니다.
문제가 있다면 같은 일반 Wi-Fi에서 두 기기를 연결해 테스트해 보세요.
브라우저 방장이 방 상태와 승패를 관리하며, 방장이 페이지를 닫거나 새로고침하면 대전이 종료됩니다.
접속자에게는 상대의 비공개 카드가 보내지지 않지만, 방장은 로컬 게임 상태를 관리하기 때문에
개발자 도구 등을 통한 조작 가능성을 배제할 수 없습니다. 친구끼리 즐기는 게임을 위한 방식입니다.

### 선택 사항 · Node.js API

기존 전술 명령 HTTP API와 자동화 테스트는 유지되어 있습니다.
단, 현재 브라우저 UI는 PeerJS 연결 방식이 기본이며 API_BASE 설정이 필요하지 않습니다.
외부 백엔드는 공용 서버 권한 기반 경쟁 서비스를 개발할 때 선택적으로 확장할 수 있습니다.
룸배틀의 기존 선택형 WebSocket 서버는 별개로 유지됩니다.

## 새 게임 추가 (배팅 오목 구조 예시)

배팅 오목은 다음과 같이 게임별 파일을 분리해 구현했습니다. 이후 게임도 같은 구조를 사용합니다.

- html/betting-omok.html
- css/betting-omok.css
- js/betting-omok.js
- img/betting-omok/ (필요 시)
- js/betting-omok-peer.mjs (PeerJS 연결 로직 필요 시)
- js/betting-omok-engine.mjs (게임 규칙 필요 시)
- test/betting-omok.test.mjs

새 게임은 독립적인 PeerJS 방 ID 접두사를 정하고 index.html 게임 카드 목록에 해당 페이지 링크를 추가합니다. 선택형 API 서버가 필요한 경우에만 server/index.mjs에 게임별 API를 등록합니다.
기존 전술 명령은 독립된 파일을 유지합니다.
게임 추가 운영 규칙은 AGENTS.md를 참고하세요.

## 전술 명령 규칙

- 7×7 게임판, 진영별 지휘관 1개와 병사 4개.
- 6종 이동 카드 중 서로 다른 3장의 순서를 예약합니다.
- 매 턴 첫 카드를 사용해 아군 말 한 개를 이동합니다. 상대는 다음 카드 한 장만 볼 수 있습니다.
- 예약 카드를 모두 사용하면 다음 내 차례에 재편성합니다.
- 아군이 있는 칸으로 이동 불가. 상대 말이 있는 칸에 도착하면 포획. 돌진은 경로에 말이 있으면 통과할 수 없고, 도약/갈고리/장벽은 통과할 수 있습니다.
- 상대 지휘관을 잡거나 중앙 거점을 자신의 차례 종료 기준 연속 3턴 점령하면 승리.
- 초기 편성 제한 없음. 재편성/이동 각 60초. 편성 초과 시 자동 편성, 이동 시간 초과 시 카드 소모 후 차례 종료.
- 합법적인 이동이 없는 경우에만 패스 가능. 100턴 종료 시 남은 말 수 × 10 + 거점 점수로 판정.
- 양측 모두 재대전을 누르면 같은 방에서 다시 시작합니다.
- AI 대전 미포함. 2명 대전에 집중한 버전입니다.

## 검증

`npm test`
두 명의 독립 API 세션, 카드 비공개 처리, 이동/턴 방어, 방 인원 제한, 경로 판정, 메인 및 게임 페이지, 정적 리소스, CORS, 서버 코드 비공개 제공을 검사합니다.
PeerJS 테스트는 가상 데이터 채널로 방 생성·참가·비공개 카드·턴 검증·이동 동기화·연결 종료를 검증합니다. 실제 스마트폰 2대 및 외부 연결 중개 서비스의 접속은 미검증입니다.

## 기존 ROOM BATTLE
기존 게임은 html/room-battle.html, js/room-battle/, css/room-battle.css, img/room-battle/를 사용하며, MediaPipe 및 PeerJS 런타임은 public/vision, public/vendor에 그대로 유지합니다. GitHub Pages에서 기존 PeerJS 모드로 이용할 수 있습니다. 기존 선택형 WebSocket 서버는 npm --prefix server ci 및 npm --prefix server start로 별도 실행할 수 있습니다(기본 8080). 상세 게임 안내는 docs/README.md 참조.
저장소 이름을 game-room으로 변경하면 Pages 주소도 새 이름 기준으로 확인하세요.

## 배팅 오목

15×15 게임판, 2×2 구역의 ㄱ자 세 칸, 12P 신규 지급과 최대 4P 이월, 세 칸 동시 배치, B 동점은 선택자/A·C 동점은 반대편. 5개 이상 연속 승리, 동시 오목/45라운드/선택 불가 시 무승부입니다. 게임 내 가상 포인트로만 경쟁하며 현금 기능 없음. 상세 기획은 docs/betting-omok.md를 참고하세요.

## 수식 신호등

[게임 열기](html/signal.html)에서 방을 만들고 친구에게 초대 링크나 6자리 코드를 전달하세요. 두 PC에서 각각 9칸의 등식을 정하면 매 라운드 동시에 5분간 추리합니다. 시간 안에 제출 버튼을 눌러야 힌트가 제공됩니다. 같은 라운드에 모두 맞히면 두 사람 모두 정답으로 표시합니다.

PeerJS 방 접두사는 `game-room-signal-v1-`입니다. 방장이 판정하며 정답과 미공개 답안은 진행 중 상대 화면용 상태에 포함되지 않습니다. 참가자의 입력은 방장에게 전송되므로 방장 측 개발자 도구를 통한 부정행위를 막을 수 없습니다. 신뢰하는 사람과 플레이하세요. 방화벽이나 NAT 환경에 따라 직접 연결이 제한될 수 있고 어느 한쪽이 나가면 대전이 종료됩니다.
