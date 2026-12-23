import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { connectSignal } from "../js/signal-peer.mjs";
const peers = new Map();
let id = 0;
class Channel extends EventEmitter {
  open = false;
  paired = null;
  send(value) {
    if (!this.open) throw Error("closed");
    const payload = structuredClone(value);
    queueMicrotask(() => {
      if (this.paired?.open) this.paired.emit("data", payload);
    });
  }
  close() {
    if (!this.open) return;
    this.open = false;
    this.emit("close");
    if (this.paired?.open) {
      this.paired.open = false;
      this.paired.emit("close");
    }
  }
}
class FakePeer extends EventEmitter {
  open = false;
  destroyed = false;
  channels = [];
  constructor(key) {
    super();
    this.id = typeof key === "string" ? key : "fake-" + ++id;
    queueMicrotask(() => {
      if (peers.has(this.id)) {
        this.emit("error", { type: "unavailable-id" });
        return;
      }
      peers.set(this.id, this);
      this.open = true;
      this.emit("open", this.id);
    });
  }
  connect(target) {
    const c = new Channel(),
      other = new Channel();
    c.paired = other;
    other.paired = c;
    this.channels.push(c);
    const p = peers.get(target);
    queueMicrotask(() => {
      if (!p) {
        this.emit("error", { type: "peer-unavailable" });
        return;
      }
      p.channels.push(other);
      p.emit("connection", other);
      c.open = other.open = true;
      other.emit("open");
      c.emit("open");
    });
    return c;
  }
  destroy() {
    this.destroyed = true;
    this.open = false;
    if (peers.get(this.id) === this) peers.delete(this.id);
    for (const c of this.channels) c.close();
  }
}
const flush = () => new Promise((r) => setImmediate(r));
import {
  grade,
  valid,
  checkTime,
  createRoom,
  joinRoom,
  applyAction,
} from "../js/signal-engine.mjs";
const a = "7×1-3=6-2",
  b = "3×6+7=5^2";
test("방송 예시 및 중복 판정", () => {
  assert.equal(grade(a, "9^=3×16+8"), "rryyyygrr");
  assert.equal(grade(a, "8^=4976+7"), "rryrrygrr");
  assert.equal(grade(a, "7×2+4=6×3"), "ggyrrggry");
  assert.ok(!valid("2^-2=1÷4") && !valid("1÷0=1÷0"));
});
test("5분 만료 및 미제출 힌트 없음", () => {
  const g = createRoom("123456");
  joinRoom(g);
  for (const [i, text] of [a, b].entries())
    applyAction(g, i, "setup", { epoch: 1, text }, 0);
  assert.equal(checkTime(g, 299999), false);
  assert.equal(checkTime(g, 300000), true);
  assert.deepEqual(g.rows, [[null, null]]);
});
test("두 피어 비밀 유지, 동시 판정, 재대결", async () => {
  const open = (mode, code) =>
    connectSignal({ PeerClass: FakePeer, mode, name: mode, code });
  const h = await open("create");
  try {
    const g = await open("join", h.code);
    await assert.rejects(open("join", h.code));
    assert.deepEqual(h.getState().names, ["create", "join"]);
    assert.deepEqual(g.getState().names, ["create", "join"]);
    await h.act("setup", { epoch: 1, text: a });
    assert.ok(!JSON.stringify(g.getState()).includes(a));
    await g.act("setup", { epoch: 1, text: b });
    await g.act("guess", { epoch: 2, text: a });
    assert.deepEqual(h.getState().rows, []);
    await assert.rejects(g.act("guess", { epoch: 2, text: b }));
    await h.act("guess", { epoch: 2, text: b });
    await flush();
    assert.deepEqual(g.getState().rows, h.getState().rows);
    assert.equal(g.getState().phase, "over");
    await h.act("over", { epoch: 3 });
    await g.act("over", { epoch: 3 });
    assert.equal(g.getState().phase, "setup");
  } finally {
    h.close();
  }
});
