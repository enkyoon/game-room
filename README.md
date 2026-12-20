# GAME ROOM

여러 브라우저 게임을 한 사이트에서 관리하는 게임 포털입니다.
현재 제공 게임: 룸배틀(기존 카메라·클레이 게임), 전술 명령(TACTICS ORDER, 2인 전략 대전).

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

## GitHub Pages로 배포 (프런트엔드)

GitHub Pages는 HTML, CSS, JS 정적 파일을 제공하지만 Node.js 게임 서버를 실행할 수 없습니다.
따라서 온라인 2인 대전은 **GitHub Pages + 별도 Node.js 백엔드** 구성이 필요합니다.

1. GitHub에 저장소를 생성합니다.
2. 이 폴더 **안의 모든 파일과 폴더**를 저장소 루트에 업로드합니다. 숨김 파일인 .nojekyll도 포함합니다.
3. GitHub 저장소 Settings → Pages에서 Deploy from a branch, main, /(root)로 설정합니다.
4. 생성된 Pages 주소를 열면 index.html 게임 선택 화면이 보입니다.
5. 이 시점에 백엔드 주소가 비어 있으면 전술 명령의 시작 버튼은 비활성화되고 서버 설정 안내가 나타납니다. 이는 정상이며 다음 단계를 수행해야 합니다.

공식 도움말: https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site

### 별도 백엔드 배포

Node.js 웹 서비스 호스팅(예: Render, Railway 등)을 선택하여 **동일한 GitHub 저장소**를 연결합니다.
- 루트 디렉터리: 저장소 루트
- 시작 명령: `npm start`
- 런타임: Node.js 20 이상
- 포트는 서비스의 PORT 환경 변수를 이용
- 권장: 단일 서버 인스턴스 (방 데이터는 서버 메모리에 저장됨)
- Dockerfile을 이용하는 호스팅도 가능

배포를 완료하고 발급된 HTTPS 주소에서 `/api/health` 를 열었을 때
`{"ok":true,"games":["room-battle","tactics-order"]}` 응답을 확인합니다.

이후 `js/config.js`의 API_BASE를 실제 HTTPS 주소로 변경합니다.

```js
export const API_BASE = 'https://your-actual-backend.example.com';
```

위 URL은 예시이므로 실제 발급된 주소로 교체하고 GitHub에 커밋합니다.
GitHub Pages에서 열린 게임이 이 외부 서버를 사용하게 됩니다.
초대 링크에도 GitHub Pages의 실제 게임 페이지 경로와 방 코드가 유지됩니다.

CORS는 기본적으로 공개 웹 클라이언트에서 연결 가능하도록 설정되어 있습니다.
특정 사이트로 제한하려면 백엔드 환경 변수 `ALLOWED_ORIGINS=https://YOUR-ID.github.io` 를 설정하세요.
여러 주소는 쉼표로 구분하며, 브라우저 origin에는 저장소 경로(/repo)를 붙이지 않습니다.

주의: 본 프로젝트는 공개 호스팅에 실제 배포된 상태가 아닙니다.
공개 서비스에 사용하기 전 접속 제한, 로그, 빈 방 정리, 영구 데이터 저장 등을 운영 요구에 맞게 검토하세요.
서버가 재시작하면 진행 중인 방이 초기화됩니다. 동일 탭 새로고침은 세션 복원이 가능하나 나가기/탭 닫기 후 재입장 기능은 없습니다.

## 새 게임 추가 (예: 배팅 오목)

배팅 오목은 아직 구현하지 않았습니다. 개발할 때 아래 파일을 추가합니다.

- html/betting-omok.html
- css/betting-omok.css
- js/betting-omok.js
- img/betting-omok/ (필요 시)
- server/betting-omok.mjs (멀티플레이일 경우)
- test/betting-omok.test.mjs

server/index.mjs에 게임별 API를 등록하고 index.html 게임 카드 목록에 해당 페이지 링크를 추가합니다.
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
실제 브라우저에서 두 사람의 전체 대전 및 외부 서버 배포는 미검증입니다.

## 기존 ROOM BATTLE
기존 게임은 html/room-battle.html, js/room-battle/, css/room-battle.css, img/room-battle/를 사용하며, MediaPipe 및 PeerJS 런타임은 public/vision, public/vendor에 그대로 유지합니다. GitHub Pages에서 기존 PeerJS 모드로 이용할 수 있습니다. 기존 선택형 WebSocket 서버는 npm --prefix server ci 및 npm --prefix server start로 별도 실행할 수 있습니다(기본 8080). 상세 게임 안내는 docs/README.md 참조.
저장소 이름을 game-room으로 변경하면 Pages 주소도 새 이름 기준으로 확인하세요.
