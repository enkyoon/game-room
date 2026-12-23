export function grade(a, b) {
  let left = [...a],
    c = [...b].map((v, i) => {
      if (v === a[i]) {
        left[i] = "";
        return "g";
      }
      return "r";
    });
  return c
    .map((v, i) => {
      let j = left.indexOf(b[i]);
      if (v === "r" && j >= 0) {
        left[j] = "";
        return "y";
      }
      return v;
    })
    .join("");
}
export function valid(s) {
  if (!/^\d+([+×÷^-]\d+)*=\d+([+×÷^-]\d+)*$/.test(s)) return false;
  function calc(x) {
    let t = x.match(/\d+|./g),
      i = 0;
    function power() {
      let n = BigInt(t[i++]);
      if (t[i] !== "^") return n;
      i++;
      let k = power();
      if (k > 100000n && n > 1n) throw Error();
      return n ** k;
    }
    function term() {
      let a = power(),
        b = 1n;
      while (["×", "÷"].includes(t[i])) {
        if (t[i++] === "×") a *= power();
        else b *= power();
        if (!b) throw Error();
      }
      return [a, b];
    }
    let [a, b] = term();
    while (i < t.length) {
      let sign = t[i++] === "+" ? 1n : -1n,
        [c, d] = term();
      a = a * d + sign * b * c;
      b *= d;
    }
    return [a, b];
  }
  try {
    let [[a, b], [c, d]] = s.split("=").map(calc);
    return a * d === b * c;
  } catch {
    return false;
  }
}

export const allowed = (s) =>
  typeof s === "string" && s.length === 9 && /^[0-9+×÷=^-]+$/.test(s);
const playerName = (v) =>
  String(v ?? "").trim().slice(0, 12) || "플레이어";
export const createRoom = (code, name) => ({
  code,
  players: [playerName(name)],
  phase: "waiting",
  rows: [],
  answers: [],
  pending: [null, null],
  deadline: 0,
  epoch: 0,
});
export function joinRoom(g, name) {
  if (g.players.length !== 1) throw Error("이미 찬 방입니다.");
  g.players.push(playerName(name));
  next(g, "setup");
}
function next(g, phase, now = Date.now()) {
  g.epoch++;
  g.phase = phase;
  g.pending = [null, null];
  g.deadline = phase === "guess" ? now + 300000 : 0;
}
function finish(g) {
  const row = g.pending.map((text, i) =>
    text ? { text, colors: grade(g.answers[1 - i], text) } : null,
  );
  g.rows.push(row);
  next(g, row.some((v) => v?.colors === "ggggggggg") ? "over" : "result");
}
export function checkTime(g, now = Date.now()) {
  if (!g.deadline || now < g.deadline) return false;
  finish(g);
  return true;
}
export function applyAction(g, i, phase, { text, epoch }, now = Date.now()) {
  if (
    ![0, 1].includes(i) ||
    phase === "waiting" ||
    phase !== g.phase ||
    epoch !== g.epoch ||
    g.pending[i] ||
    (g.deadline && now >= g.deadline)
  )
    throw Error("제출할 수 없는 차례입니다.");
  if (phase === "setup" || phase === "guess") {
    if (!allowed(text) || (phase === "setup" && !valid(text)))
      throw Error("기호 위치와 등식의 양쪽 값을 확인하세요.");
    g.pending[i] = text;
  } else g.pending[i] = true;
  if (!g.pending.every(Boolean)) return;
  if (phase === "guess") return finish(g);
  if (phase === "over") {
    g.answers = [];
    g.rows = [];
    return next(g, "setup");
  }
  if (phase === "setup") g.answers = g.pending;
  next(g, "guess", now);
}
export function view(g, side) {
  return {
    side,
    code: g.code,
    names: g.players.slice(),
    phase: g.phase,
    epoch: g.epoch,
    ready: g.pending.map(Boolean),
    remaining: Math.max(0, g.deadline - Date.now()),
    rows: g.rows.slice(),
    answers: g.phase === "over" ? g.answers.slice() : [],
  };
}
