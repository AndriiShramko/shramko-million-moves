// node -r ./frozen.cjs server.js: a world whose clock stands still until it is told to go on, and whose luck is always the same.
// Two servers that start from the same save and get the same questions then give the same answers, sign for sign (same-answers.mjs).
// process.send({ run: ms }) lets the time run, { key: [player, word] } gives an AI of that player a key. Only for trials on copies.
'use strict';
const { isMainThread } = require('worker_threads');
if (isMainThread) {
  const crypto = require('crypto'),
    Module = require('module'),
    RealDate = Date;
  let now = Number(process.env.FROZEN_AT) || RealDate.now(),
    ids = 0,
    access = null;
  const born = now;
  const lucky = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  global.Date = class extends RealDate {
    constructor(...a) {
      super(...(a.length ? a : [now]));
    }
    static now() {
      return now;
    }
  };
  // how long the work took must not decide either: some work of the world stops when it was too slow
  performance.now = () => now - born;
  process.hrtime.bigint = () => BigInt(now - born) * 1000000n;
  // the luck starts anew with every moment: one question more to it does not move all that comes later
  let luck = lucky(7),
    drawn = now;
  Math.random = () => {
    if (drawn !== now) luck = lucky((drawn = now) - born + 7);
    return luck();
  };
  const secret = lucky(11);
  crypto.randomBytes = (n, f) => {
    const b = Buffer.from(Array.from({ length: n }, () => Math.floor(secret() * 256)));
    return f ? void setImmediate(f, null, b) : b;
  };

  // timers go off when the time is let run, in their order
  const timers = new Map();
  const later =
    (every) =>
    (f, ms, ...a) => {
      const t = { id: ++ids, at: now + Math.max(1, Number(ms) || 0), every: every ? Math.max(1, Number(ms) || 0) : 0 };
      t.go = () => f(...a);
      t.unref = t.ref = () => t;
      t.hasRef = () => true;
      t[Symbol.toPrimitive] = () => t.id;
      timers.set(t.id, t);
      return t;
    };
  const real = { wait: setImmediate };
  global.setTimeout = later(false);
  global.setInterval = later(true);
  global.clearTimeout = global.clearInterval = (t) => timers.delete(typeof t === 'object' && t ? t.id : Number(t));
  const rest = async () => {
    for (let i = 0; i < 3; i++) await new Promise((ok) => real.wait(ok));
  };
  async function run(ms) {
    const end = now + ms;
    for (;;) {
      const t = [...timers.values()].filter((x) => x.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0];
      if (!t) break;
      now = Math.max(now, t.at);
      if (t.every) t.at += t.every;
      else timers.delete(t.id);
      t.go();
      await rest();
    }
    now = end;
  }

  const load = Module._load;
  Module._load = function (name, ...a) {
    const m = load.call(this, name, ...a);
    if (name !== './access.js' || m.frozen) return m;
    const create = m.create;
    m.frozen = true;
    m.create = (...x) => (access = create(...x));
    return m;
  };
  process.on('disconnect', () => process.exit(0));
  process.on('message', async (m) => {
    if (m.key) access.born(m.key[0], m.key[1], 'chat');
    if (m.run) await run(m.run);
    process.send({ done: m.n, now });
  });
}
