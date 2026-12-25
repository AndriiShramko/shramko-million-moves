// A server of a check's own, on a free port, with a folder of its own that begins with an old save: Anna and Boris live there already.
// const O = await ownServer({ env }); O.base, O.dir, O.log(), O.again() kills it as a power cut does and starts it anew, O.end() stops it for good
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  net = require('net'),
  os = require('os'),
  path = require('path'),
  { spawn } = require('child_process');
const { Browser } = require('./entry.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ANNA = 'v1ZBrf1k62AdtHjn',
  BORIS = 'UOFymzeN5LzT2RqF';
const free = () =>
  new Promise((ok, no) => {
    const s = net.createServer();
    s.on('error', no);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });

async function ownServer({ env } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-own-')),
    port = await free(),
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
    for (let i = 0; i < 100; i++) {
      await sleep(100);
      const r = await new Browser(base).ask('/api/world/health').catch(() => null);
      if (r && r.s === 200) return;
    }
    srv.kill('SIGKILL');
    throw new Error('the server did not start: ' + log.slice(-600));
  };
  const kill = () =>
    new Promise((ok) => {
      if (srv.exitCode !== null || srv.signalCode) return ok();
      srv.once('exit', ok);
      srv.kill('SIGKILL');
    });
  // what was built is on the disk with the next save
  const saved = async () => {
    const t = Date.now(),
      b = new Browser(base);
    while ((await b.ask('/api/world/health')).j.save.at <= t) await sleep(200);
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
    again: async () => {
      await saved();
      await kill();
      await start();
    },
    end: async () => {
      await kill();
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
}
module.exports = { ownServer, ANNA, BORIS };
