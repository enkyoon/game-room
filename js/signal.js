import { connectSignal } from "./signal-peer.mjs";
const main = document.querySelector("main"),
  keys = "0123456789+-×÷=^",
  GUESS_MS = 300000, // signal-engine.mjs의 추리 시간(5분)과 같다
  legend =
    "<div class=legend><div><i class=r></i>없음·초과</div><div><i class=y></i>위치 다름</div><div><i class=g></i>정확히 일치</div></div>";
const esc = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (m) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m],
  );
function tiles(s, c) {
  return (
    "<div class=row>" +
    [...s]
      .map((x, i) => '<span class="' + c[i] + '">' + x + "</span>")
      .join("") +
    "</div>"
  );
}
function show(html, below = "") {
  main.innerHTML = "<section>" + html + "</section>" + below;
  scrollTo(0, 0);
}
function go(label, fn) {
  return '<button class=go onclick="' + fn + '()">' + label + "</button>";
}
function edit() {
  let setup = state.phase === "setup";
  active = true;
  draft = Array(9).fill("");
  pos = 0;
  let btns = (s) =>
    [...s]
      .map((x) => "<button onclick=\"press('" + x + "')\">" + x + "</button>")
      .join("");
  show(
    "<small>" +
      esc(state.names[state.side]) +
      "　 /　" +
      (setup ? "정답 설정" : "ROUND " + (state.rows.length + 1)) +
      "</small><h2>" +
      (setup ? "나의 비밀 수식" : "상대 수식 추리") +
      "</h2><p>" +
      (setup
        ? "양쪽 값이 같은 등식을 9칸에 입력하세요.<br>기호는 붙여 쓸 수 없어요. 예시　3×6+7=5^2"
        : "숫자와 기호를 자유롭게 조합하세요.") +
      "</p><div class=row id=slots></div><div id=err role=status></div><div class=keys>" +
      btns(keys.slice(0, 10)) +
      '</div><div class="keys ops">' +
      btns(keys.slice(10)) +
      '<button onclick="press(\'Backspace\')">⌫</button><button onclick="clearDraft()">초기화</button></div>' +
      go(setup ? "정답 확정" : "답안 제출", "submitTurn") +
      (setup ? "" : legend),
    setup ? "" : record(),
  );
  draw();
  tick();
}
function draw() {
  slots.innerHTML = draft
    .map(
      (x, i) =>
        '<button aria-label="' +
        (i + 1) +
        '번째 칸" class="' +
        (i === pos ? "on" : "") +
        '" onclick="selectSlot(' +
        i +
        ')">' +
        x +
        "</button>",
    )
    .join("");
  err.textContent = "";
}
function press(x) {
  if (!active) return;
  if (end && Date.now() >= end) return tick();
  if (x === "Enter") return submitTurn();
  if (x === "Backspace") draft[(pos = Math.max(0, pos - 1))] = "";
  else if (x === "ArrowLeft") pos = Math.max(0, pos - 1);
  else if (x === "ArrowRight") pos = Math.min(9, pos + 1);
  else if (keys.includes(x) && pos < 9) draft[pos++] = x;
  draw();
}
document.onkeydown = (e) => {
  if (!active || rules.open || e.ctrlKey || e.metaKey || e.repeat) return;
  let x = { "*": "×", "/": "÷", x: "×", "−": "-" }[e.key] || e.key;
  if (
    keys.includes(x) ||
    ["Enter", "Backspace", "ArrowLeft", "ArrowRight"].includes(x)
  ) {
    e.preventDefault();
    press(x);
  }
};
let active = false,
  end = 0,
  pos,
  draft,
  state,
  client,
  busy = false;
const who = (i) => (i === 0 ? "방장" : "참가자");
const invited = new URLSearchParams(location.search).get("room");
function home() {
  show(
    '<div class=lights><i class=r style="color:#f55552"></i><i class=y style="color:#f2c347"></i><i class=g style="color:#36cf99"></i></div><h1>수식 신호등</h1><small>ONLINE　 /　 1 VS 1</small><p>아홉 칸의 비밀 수식을 만들고<br>세 가지 색으로 상대의 수식을 추리하세요.</p>' +
      tiles("9^=3×16+8", "rryyyygrr") +
      legend +
      go("방 만들기", "create") +
      '<p><input id="code" aria-label="방 코드" inputmode="numeric" maxlength="6" placeholder="방 코드 6자리"> <button onclick="join()">참가하기</button></p><small>방장이 나가면 게임이 종료됩니다.</small>',
  );
  if (/^\d{6}$/.test(invited)) document.querySelector("#code").value = invited;
  document.querySelector("#code").onkeydown = (e) => {
    if (e.key === "Enter") join();
  };
}
async function connect(mode) {
  if (busy || client) return;
  busy = true;
  notice.textContent = "연결 중…";
  try {
    client = await connectSignal({
      mode,
      name: nickname.get() || "플레이어",
      code: document.querySelector("#code").value.trim(),
      onState: render,
      onDisconnect: (reason) => {
        active = false;
        end = 0;
        tick();
        bar.textContent = "";
        show("<h2>연결 종료</h2>" + go("대기실로", "reload"));
        notice.textContent = reason;
      },
    });
  } catch (e) {
    notice.textContent = e.message;
  } finally {
    busy = false;
  }
}
// 두 화면 모두 왼쪽은 방장, 오른쪽은 참가자. 최신 라운드가 맨 위에 온다.
function record() {
  if (!state.rows.length) return "";
  return (
    "<div class=history>" +
    [0, 1]
      .map(
        (i) =>
          '<div class="player' +
          (i === state.side ? " me" : "") +
          '"><h3><span>' +
          esc(state.names[i]) +
          "</span><small>" +
          who(i) +
          (i === state.side ? " · 나" : "") +
          "</small></h3><ol>" +
          state.rows
            .map(
              (row, k) =>
                "<li><b>" +
                (k + 1) +
                "R</b>" +
                (row[i]
                  ? tiles(row[i].text, row[i].colors)
                  : "<em>시간 초과 · 힌트 없음</em>") +
                "</li>",
            )
            .reverse()
            .join("") +
          "</ol></div>",
      )
      .join("") +
    "</div>"
  );
}
function render(s) {
  const same = state?.epoch === s.epoch;
  state = s;
  notice.textContent = "";
  bar.textContent =
    "방 " +
    s.code +
    "　·　" +
    s.names.join(" vs ") +
    (s.ready[1 - s.side] ? "　·　상대 완료" : "");
  if (s.phase === "waiting")
    return show(
      "<h2>친구를 초대하세요</h2><p>상대가 아래 코드를 입력하면 시작합니다.</p><h1>" +
        s.code +
        "</h1>" +
        go("초대 링크 복사", "copyLink"),
    );
  if (s.phase === "setup" || s.phase === "guess") {
    end = s.phase === "guess" ? Date.now() + s.remaining : 0;
    if (!s.ready[s.side]) {
      if (!same || !active) edit();
      tick();
      return;
    }
    active = false;
    tick();
    show(
      '<h2>제출 완료</h2><p>상대를 기다리고 있어요.</p>',
      record(),
    );
    return;
  }
  active = false;
  end = 0;
  tick();
  const last = s.rows.at(-1),
    win = last.map((v) => v?.colors === "ggggggggg");
  const title = win.every(Boolean)
    ? "두 사람 모두 정답!"
    : win[s.side]
      ? "승리!"
      : win.some(Boolean)
        ? "패배"
        : "라운드 " + s.rows.length + " 결과";
  show(
    "<h2>" +
      title +
      "</h2>" +
      s.answers
        .map((a, i) => "<p>" + esc(s.names[i]) + " 정답　<strong>" + a + "</strong></p>")
        .join("") +
      (s.ready[s.side]
        ? "<p>상대의 준비를 기다리고 있어요.</p>"
        : go(
            s.phase === "over" ? "다시 대결" : "다음 라운드 준비",
            "submitTurn",
          )) +
      legend,
    record(),
  );
}
async function submitTurn() {
  if (!client || busy || state.ready[state.side]) return;
  if (active && draft.join("").length !== 9) {
    err.textContent = "아홉 칸을 모두 채워주세요.";
    return;
  }
  busy = true;
  try {
    await client.act(state.phase, {
      epoch: state.epoch,
      text: active ? draft.join("") : undefined,
    });
  } catch (e) {
    notice.textContent = e.message;
  } finally {
    busy = false;
  }
}
function tick() {
  const $ = (id) => document.getElementById(id),
    ms = end ? Math.max(0, end - Date.now()) : 0,
    left = Math.ceil(ms / 1000),
    mine = Boolean(end) && active,
    hurry = Boolean(end) && left <= 10;
  $("timer").hidden = !end;
  $("timer").classList.toggle("mine", mine);
  $("timer").classList.toggle("hurry", hurry);
  // 내 시간이 10초 남으면 화면 가장자리도 붉게 깜빡인다.
  document.body.classList.toggle("time-alert", mine && hurry);
  $("timerBar").style.width = Math.min(100, (ms / GUESS_MS) * 100) + "%";
  $("clock").textContent = hurry
    ? left + "초"
    : Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
  $("timerLabel").textContent = hurry
    ? mine
      ? "서두르세요! 내 시간이 얼마 안 남았어요"
      : "상대 시간이 얼마 안 남았어요"
    : mine
      ? "내 남은 시간"
      : "상대 남은 시간";
}
async function copyLink() {
  const url = location.origin + location.pathname + "?room=" + state.code;
  try {
    await navigator.clipboard.writeText(url);
    notice.textContent = "초대 링크를 복사했어요.";
  } catch {
    prompt("초대 링크", url);
  }
}
const join = () => connect("join");
Object.assign(window, {
  join,
  create: () => connect("create"),
  reload: () => location.replace(location.pathname),
  press,
  submitTurn,
  copyLink,
  clearDraft() {
    draft.fill("");
    pos = 0;
    draw();
  },
  selectSlot(i) {
    pos = i;
    draw();
  },
});
setInterval(tick, 200);
nickname.require();
home();
