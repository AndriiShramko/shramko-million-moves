// A server of a check's own, on a free port, with a folder of its own that begins with an old save: Anna and Boris live there already.
// const O = await ownServer({ env }); O.base, O.dir, O.log(), O.again() kills it as a power cut does and starts it anew, O.end() stops it for good
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  net = require('net'),
  os = require('os'),
  path = require('path'),
  { spawn } = require('child_process');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ANNA = 'v1ZBrf1k62AdtHjn',
  BORIS = 'UOFymzeN5LzT2RqF';
// A port that nobody else has, and waiting until the server answers. No check rolls dice for a port or gives up after a few seconds: many servers start
// at the same time in a run of the whole suite, and on a busy computer that takes a while.
const part = Number((/^(\d+)\/\d+$/.exec(process.argv[2] || '') || [])[1]) || 0,
  FROM = 20000 + part * 2000; // every part of the suite has its own 2000, so two of them never look at the same one
let nth = Math.floor(Math.random() * 1500);

const isFree = (port) =>
  new Promise((done) => {
    const s = net.createServer();
    s.once('error', () => done(false));
    s.listen(port, () => s.close(() => done(true)));
  });
async function freePort() {
  for (;;) {
    const port = FROM + (nth++ % 2000);
    if (await isFree(port)) return port;
  }
}

// srv: the process, log: gives what it has said until now. A dead one is told at once, so the clock may be patient: beside a whole suite
// and the work of others a world has taken more than a minute to wake up
async function answers(base, srv, log = () => '') {
  const t = Date.now();
  for (;;) {
    try {
      if ((await fetch(base + '/api/world/health')).ok) return;
    } catch (e) {
      void e; // not yet
    }
    const gone = srv && (srv.exitCode !== null || srv.signalCode !== null);
    if (gone || Date.now() - t > 180000)
      throw new Error(
        `the server ${gone ? 'went down at its start' : 'did not start in three minutes'}: ${log().slice(-900)}`,
      );
    await new Promise((r) => setTimeout(r, 100));
  }
}

// what stands in the world now is on the disk when this comes back. A write that was on its way already may have begun before, the one after it has not.
// It asks for a change and not for an hour: the clock of the server may be put forward (clock.js)
async function saved(base) {
  const end = Date.now() + 120000,
    at = async () => (await (await fetch(base + '/api/world/health')).json()).save.at;
  let last = await at();
  for (let n = 0; n < 2;) {
    if (Date.now() > end) throw new Error('the server has not written its world for two minutes');
    await sleep(50);
    const now = await at();
    if (now !== last) n++;
    last = now;
  }
}
// ends a server and comes back when it is gone, so that its port is free and its files are closed
const ended = (srv, signal) =>
  new Promise((ok) => {
    if (!srv || srv.exitCode !== null || srv.signalCode !== null) return ok();
    srv.once('exit', ok);
    srv.kill(signal);
  });

async function ownServer({ env } = {}) {
  const { Browser } = require('./entry.js'); // it asks this file for a port itself
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-own-')),
    port = await freePort(),
    base = 'http://localhost:' + port;
  let srv = null,
    log = '';
  fs.copyFileSync(path.join(__dirname, 'saved-world.jsonl'), path.join(dir, 'world.jsonl'));
  const start = async () => {
    srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
      env: { ...process.env, PORT: String(port), DATA_DIR: dir, PUBLIC_URL: base, LIBRARY_DIR: dir, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    for (const s of [srv.stdout, srv.stderr]) s.on('data', (d) => (log += d));
    await answers(base, srv, () => log);
  };
  await start();
  return {
    base,
    dir,
    log: () => log,
    // one word of an AI, and the page of somebody whose old key moves into it
    word: (k, u, b) => new Browser(base, 'curl/8').ask(`/w/${k}/${u}`, b),
    page: async (k) => {
      const b = new Browser(base);
      assert.equal((await b.go('move', { key: k })).s, 200);
      return b;
    },
    // the power goes this moment, whether anything is on the disk or not
    cut: async () => {
      await ended(srv, 'SIGKILL');
      await start();
    },
    again: async () => {
      await saved(base);
      await ended(srv, 'SIGKILL');
      await start();
    },
    end: async () => {
      await ended(srv, 'SIGKILL');
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
}
module.exports = { freePort, answers, saved, ended, ownServer, ANNA, BORIS };
