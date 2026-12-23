import {
  createRoom,
  joinRoom,
  applyAction,
  checkTime,
  view,
  allowed,
} from "./signal-engine.mjs";
export const PEER_PREFIX = "game-room-signal-v1-";
const PROTOCOL = 1,
  TIMEOUT = 20000;
const message = (type, fields = {}) => ({ v: PROTOCOL, type, ...fields });
function errorMessage(err) {
  if (err?.type === "peer-unavailable")
    return "해당 방을 찾을 수 없습니다. 방 코드와 방장의 연결 상태를 확인하세요.";
  if (err?.type === "unavailable-id") return "방 코드가 이미 사용 중입니다.";
  return "연결 서비스에 접속할 수 없습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.";
}
function randomCode() {
  return String(
    100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000),
  );
}
function waitOpen(peer) {
  return new Promise((resolve, reject) => {
    let done = false;
    const finish = (err) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      peer.off?.("open", open);
      peer.off?.("error", fail);
      if (err) reject(err);
      else resolve();
    };
    const open = () => finish();
    const fail = (e) => finish(e);
    const timer = setTimeout(
      () => finish(new Error("연결 시간 초과")),
      TIMEOUT,
    );
    peer.on("open", open);
    peer.on("error", fail);
    if (peer.open) finish();
  });
}
function validSnapshot(s, code) {
  return (
    s?.code === code &&
    s.side === 1 &&
    Array.isArray(s.names) &&
    s.names.length === 2 &&
    s.names.every((n) => typeof n === "string" && n.length <= 12) &&
    ["setup", "guess", "result", "over"].includes(s.phase) &&
    Array.isArray(s.rows) &&
    s.rows.every(
      (r) =>
        Array.isArray(r) &&
        r.length === 2 &&
        r.every(
          (v) =>
            v === null || (allowed(v?.text) && /^[gry]{9}$/.test(v.colors)),
        ),
    ) &&
    Array.isArray(s.answers) &&
    s.answers.every(allowed) &&
    Array.isArray(s.ready) &&
    Number.isFinite(s.remaining)
  );
}
export async function connectSignal({
  mode,
  name,
  code,
  PeerClass = globalThis.Peer,
  onState = () => {},
  onDisconnect = () => {},
  onStatus = () => {},
}) {
  if (typeof PeerClass !== "function")
    throw new Error("PeerJS를 불러올 수 없습니다. 페이지를 새로고침하세요.");
  if (!["create", "join"].includes(mode))
    throw new Error("잘못된 입장 방식입니다.");
  const host = mode === "create";
  if (!host && !/^\d{6}$/.test(String(code)))
    throw new Error("6자리 방 코드를 입력하세요.");
  let peer,
    conn,
    active = true,
    game = null,
    lastState = null,
    revision = 0,
    sequence = 0,
    lastId = 0,
    interval,
    pending = null,
    helloTimer,
    guestResolve,
    guestReject,
    established = false;
  const newPeer = (id) =>
    id ? new PeerClass(id, { debug: 0 }) : new PeerClass({ debug: 0 });
  function close(reason, notify = true) {
    if (!active) return;
    active = false;
    clearInterval(interval);
    clearTimeout(helloTimer);
    if (pending) {
      clearTimeout(pending.timer);
      pending.reject(new Error(reason || "대전 연결이 종료되었습니다."));
      pending = null;
    }
    if (!established && guestReject)
      guestReject(new Error(reason || "연결이 종료되었습니다."));
    try {
      conn?.close();
    } catch {}
    try {
      peer?.destroy();
    } catch {}
    if (established && notify)
      onDisconnect(reason || "상대방과의 연결이 종료되었습니다.");
  }
  function send(packet) {
    if (!active || !conn?.open) return false;
    try {
      conn.send(packet);
      return true;
    } catch {
      close("데이터 전송에 실패했습니다.");
      return false;
    }
  }
  function emit(snapshot) {
    lastState = snapshot;
    onState(lastState);
  }
  function broadcast(id = null, error = null) {
    if (!game || !active) return;
    const local = view(game, 0);
    emit(local);
    if (conn?.open && game.players.length === 2)
      send(message("state", { revision, id, error, state: view(game, 1) }));
  }
  function receiveHost(packet, channel) {
    if (
      !active ||
      channel !== conn ||
      !packet ||
      packet.v !== PROTOCOL ||
      typeof packet.type !== "string"
    )
      return;
    if (packet.type === "hello" && game.players.length === 1) {
      if (typeof packet.name !== "string" || !packet.name.trim()) return;
      clearTimeout(helloTimer);
      joinRoom(game, packet.name);
      revision++;
      onStatus("connected");
      broadcast();
      return;
    }
    if (
      packet.type !== "action" ||
      game.players.length !== 2 ||
      !Number.isSafeInteger(packet.id) ||
      packet.id <= lastId
    )
      return;
    lastId = packet.id;
    if (!["setup", "guess", "result", "over"].includes(packet.action)) {
      broadcast(packet.id, "잘못된 명령입니다.");
      return;
    }
    try {
      applyAction(
        game,
        1,
        packet.action,
        packet.data && typeof packet.data === "object" ? packet.data : {},
      );
      revision++;
      broadcast(packet.id);
    } catch (e) {
      broadcast(packet.id, e.message);
    }
  }
  function attachHost(channel) {
    if (!active || conn || game.players.length !== 1) {
      channel.on("open", () => {
        try {
          channel.send(
            message("reject", { error: "이미 두 명이 입장했습니다." }),
          );
        } finally {
          setTimeout(() => channel.close(), 150);
        }
      });
      return;
    }
    conn = channel;
    channel.on("data", (p) => receiveHost(p, channel));
    const gone = () => {
      if (!active || conn !== channel) return;
      if (game.players.length === 1) {
        clearTimeout(helloTimer);
        conn = null;
        try {
          channel.close();
        } catch {}
        return;
      }
      close("상대방과의 연결이 끊겼습니다. 새 방을 만들어 다시 시작하세요.");
    };
    channel.on("close", gone);
    channel.on("error", gone);
    helloTimer = setTimeout(gone, TIMEOUT);
  }
  function attachGuest(channel) {
    conn = channel;
    channel.on("open", () => send(message("hello", { name })));
    channel.on("data", (packet) => {
      if (!active || !packet || packet.v !== PROTOCOL) return;
      if (packet.type === "reject") {
        close(packet.error || "방에 입장할 수 없습니다.");
        return;
      }
      if (
        packet.type !== "state" ||
        !Number.isSafeInteger(packet.revision) ||
        packet.revision < revision ||
        !validSnapshot(packet.state, code)
      )
        return;
      revision = packet.revision;
      emit(packet.state);
      if (!established) {
        established = true;
        clearTimeout(helloTimer);
        onStatus("connected");
        guestResolve();
      }
      if (pending && packet.id === pending.id) {
        const p = pending;
        pending = null;
        clearTimeout(p.timer);
        if (packet.error) p.reject(new Error(packet.error));
        else p.resolve(lastState);
      }
    });
    channel.on("close", () =>
      close("방장과의 연결이 종료되었습니다. 새 방에 다시 참가하세요."),
    );
    channel.on("error", () =>
      close(
        "방장과의 직접 연결에 실패했습니다. 같은 Wi-Fi에서 다시 시도해 보세요.",
      ),
    );
  }
  if (host) {
    let opened = false;
    for (let attempt = 0; attempt < 4; attempt++) {
      code = randomCode();
      peer = newPeer(PEER_PREFIX + code);
      try {
        await waitOpen(peer);
        opened = true;
        break;
      } catch (e) {
        peer.destroy();
        if (e?.type !== "unavailable-id") throw new Error(errorMessage(e));
      }
    }
    if (!opened)
      throw new Error(
        "사용 가능한 방 코드를 생성하지 못했습니다. 다시 시도하세요.",
      );
    game = createRoom(code, name);
    peer.on("connection", attachHost);
    established = true;
    peer.on("error", (e) => {
      if (!conn?.open && e?.type !== "peer-unavailable") close(errorMessage(e));
    });
    peer.on("disconnected", () => {
      if (active && !peer.destroyed)
        try {
          peer.reconnect();
        } catch {
          if (!conn?.open) close("방 연결 서비스가 종료되었습니다.");
        }
    });
    emit(view(game, 0));
    onStatus("waiting");
    interval = setInterval(() => {
      if (!active || game.players.length !== 2) return;
      if (checkTime(game)) {
        revision++;
        broadcast();
      }
    }, 250);
  } else {
    peer = newPeer();
    try {
      await waitOpen(peer);
    } catch (e) {
      peer.destroy();
      throw new Error(errorMessage(e));
    }
    peer.on("error", (e) => {
      if (!established || !conn?.open) close(errorMessage(e));
    });
    peer.on("connection", (c) => c.close());
    await new Promise((resolve, reject) => {
      guestResolve = resolve;
      guestReject = reject;
      helloTimer = setTimeout(
        () =>
          close(
            "방 연결 시간이 초과되었습니다. 방 코드와 인터넷 연결을 확인하세요.",
          ),
        TIMEOUT,
      );
      try {
        attachGuest(
          peer.connect(PEER_PREFIX + code, {
            reliable: true,
            serialization: "json",
          }),
        );
      } catch (e) {
        close(errorMessage(e));
      }
    });
  }
  return {
    code,
    side: host ? 0 : 1,
    getState: () => lastState,
    act(action, data = {}) {
      if (!active)
        return Promise.reject(new Error("대전 연결이 종료되었습니다."));
      if (host) {
        try {
          applyAction(game, 0, action, data);
          revision++;
          broadcast();
          return Promise.resolve(lastState);
        } catch (e) {
          broadcast();
          return Promise.reject(e);
        }
      }
      if (pending)
        return Promise.reject(new Error("이전 명령을 처리 중입니다."));
      return new Promise((resolve, reject) => {
        const id = ++sequence;
        pending = {
          id,
          resolve,
          reject,
          timer: setTimeout(
            () => close("응답이 늦어 연결을 종료했습니다. 다시 참가하세요."),
            TIMEOUT,
          ),
        };
        if (!send(message("action", { id, action, data })))
          close("상대방 연결이 종료되었습니다.");
      });
    },
    close() {
      close("방에서 나갔습니다.", false);
    },
  };
}
