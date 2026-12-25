// The door to the cages of player code (cage-thread.js). They live in a separate thread: code that hangs inside
// one long native call cannot be interrupted from within, so here a watch is held over every question, and a
// thread that does not answer in time is ended and started anew. The world waits for it under a second, once.
'use strict';
const { Worker, MessageChannel, receiveMessageOnPort } = require('worker_threads'),
  path = require('path');
const GRACE = 700;
let worker = null,
  port = null,
  flag = null,
  gen = 0,
  n = 0,
  ids = 0,
  froze = 0;
function start() {
  const ch = new MessageChannel();
  flag = new Int32Array(new SharedArrayBuffer(4));
  n = 0;
  gen++;
  port = ch.port1;
  worker = new Worker(path.join(__dirname, 'cage-thread.js'), {
    workerData: { flag, port: ch.port2 },
    transferList: [ch.port2],
    env: {},
    resourceLimits: { maxOldGenerationSizeMb: 96 },
  });
  worker.on('error', (e) => console.log('cage thread', e && e.message));
  worker.unref();
  port.unref();
}
function ask(op, id, a, b, ms, grace) {
  const k = ++n,
    end = Date.now() + (ms || 0) + (grace || GRACE);
  port.postMessage([k, op, id, a, b, ms]);
  for (let v = Atomics.load(flag, 0); v !== k; v = Atomics.load(flag, 0)) {
    const left = end - Date.now();
    if (left <= 0 || Atomics.wait(flag, 0, v, left) === 'timed-out') {
      if (Atomics.load(flag, 0) === k) break;
      const w = worker;
      froze++;
      start();
      w.terminate();
      throw Object.assign(new Error('it froze the world and was stopped'), { froze: true });
    }
  }
  const m = receiveMessageOnPort(port);
  if (!m) throw new Error('no answer from the cage');
  if (!m.message[0]) throw new Error(m.message[1]);
  return m.message[1];
}
async function ready() {
  if (!worker) start();
}
class Cage {
  constructor() {
    this.id = ++ids;
    this.gen = gen;
    this.over = false;
    this.hits = 0;
    ask('new', this.id, 0, 0, 200, 8000);
    this.gen = gen;
  }
  get dead() {
    return this.over || this.gen !== gen;
  }
  run(code, ms) {
    if (this.dead) throw new Error('cage is gone');
    return ask('run', this.id, code, 0, ms);
  }
  call(fn, arg, ms) {
    if (this.dead) throw new Error('cage is gone');
    return ask('call', this.id, fn, arg, ms);
  }
  kill() {
    if (this.dead) return;
    try {
      ask('kill', this.id, 0, 0, 100);
    } catch (e) {
      void e;
    }
    this.over = true;
  }
}
module.exports = { ready, Cage, frozen: () => froze };
