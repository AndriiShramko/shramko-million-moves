// A copy of the game at home: nobody else in the network gets in, and an old Node is told in words. pure(test) starts its servers itself
'use strict';
const assert = require('assert'),
  net = require('net'),
  os = require('os'),
  path = require('path'),
  { execFileSync, spawn } = require('child_process');
const { freePort, ownServer } = require('./own-server.js'),
  { old } = require('../where.js');

const listens = (env) => {
  const { PUBLIC_URL, LISTEN, ...rest } = process.env;
  (void PUBLIC_URL, LISTEN);
  return execFileSync(process.execPath, ['-p', "String(require('./where.js').LISTEN)"], {
    cwd: path.join(__dirname, '..'),
    env: { ...rest, ...env },
    encoding: 'utf8',
  }).trim();
};
// does anybody answer there?
const door = (host, port) =>
  new Promise((ok) => {
    const s = net.connect({ host, port, timeout: 3000 });
    const end = (v) => {
      s.destroy();
      ok(v);
    };
    s.on('connect', () => end(true));
    s.on('error', () => end(false));
    s.on('timeout', () => end(false));
  });

async function pure(test) {
  await test('own copy: only a server with an address for people, or with the word LISTEN, is open to others', () => {
    assert.equal(listens({}), '127.0.0.1');
    assert.equal(listens({ PUBLIC_URL: 'http://localhost:8091/' }), '127.0.0.1');
    assert.equal(listens({ PUBLIC_URL: 'https://moves.flyreelstudio.eu' }), 'undefined', 'the real game is shut');
    assert.equal(listens({ PUBLIC_URL: 'http://localhost.example' }), 'undefined');
    assert.equal(listens({ LISTEN: '0.0.0.0' }), '0.0.0.0');
  });
  await test('own copy: another computer of the network finds no door, and this one does', async () => {
    const mine = Object.values(os.networkInterfaces())
        .flat()
        .filter((a) => a.family === 'IPv4' && !a.internal)
        .map((a) => a.address),
      O = await ownServer();
    try {
      const port = new URL(O.base).port;
      assert(await door('127.0.0.1', port));
      for (const a of mine) assert(!(await door(a, port)), 'open to the network');
    } finally {
      await O.end();
    }
  });
  await test('own copy: a port that another program has is told in words, whichever way that one listens', async () => {
    for (const host of [undefined, '127.0.0.1']) {
      const other = net.createServer((s) => s.end()),
        port = await freePort();
      await new Promise((ok) => other.listen(port, host, ok));
      const { LISTEN, PUBLIC_URL, ...rest } = process.env;
      (void LISTEN, PUBLIC_URL);
      const r = await new Promise((ok) => {
        const p = spawn(process.execPath, ['server.js'], {
          cwd: path.join(__dirname, '..'),
          env: { ...rest, PORT: String(port), DATA_DIR: path.join(os.tmpdir(), 'mm-never-made-' + port) },
        });
        let said = '';
        for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (said += d));
        const late = setTimeout(() => p.kill(), 60000);
        p.on('close', (code) => {
          clearTimeout(late);
          ok({ code, said });
        });
      });
      await new Promise((ok) => other.close(ok));
      assert(r.code === 1 && r.said.includes(`Another program already uses the port ${port}`), JSON.stringify(r));
    }
  });
  await test('own copy: a Node that is too old is told in words, and one that is new enough is not', () => {
    for (const v of ['18.20.4', '20.9.0', '20.18.3']) assert(old(v).includes(v) && /20\.19/.test(old(v)), v);
    for (const v of ['20.19.0', '20.20.1', '22.0.0', '24.3.0']) assert.equal(old(v), '', v);
    assert.equal(require('../package.json').engines.node, '>=20.19');
  });
}
module.exports = { pure };
