// Does the game still say the same after the code was moved? Starts the server of two checkouts on two copies of one saved world, lets the
// time stand still, asks both the same questions as the AIs of the players and as the page would, and compares the answers sign for sign.
//   node living/tools/same-answers.mjs <checkout before> <checkout after> <folder with the saved world> [folder for the second one]
// The second folder is for a save that has changed its form. Both checkouts need npm ci in living/server. The folders are copied first,
// nothing is written into them. A world of real people stays on your computer: only how many answers differ is said, --show prints where.
import { fork } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)),
  FROZEN = path.join(HERE, 'frozen.cjs');
const words = process.argv.slice(2).filter((a) => !a.startsWith('--')),
  show = process.argv.includes('--show');
if (words.length < 3) {
  console.log(
    'node living/tools/same-answers.mjs <checkout before> <checkout after> <folder with the saved world> [folder for the second]',
  );
  process.exit(2);
}
const [before, after, data, data2 = data] = words.map((w) => path.resolve(w));
const PORTS = [8871, 8872],
  KEY = (id) => `frozen${id}`.padEnd(24, 'x');
// what is new with every release and says nothing about the game
const plain = (s) => s.replace(/\d{4}-\d\d-\d\d-[0-9a-f]{7}\b/g, '<version>');

const hidden = (at) => at.replace(/frozen(p\d+)x*/, '<$1>').split('?')[0];
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

class World {
  constructor(checkout, from, port) {
    this.port = port;
    this.dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-same-'));
    fs.cpSync(from, this.dir, { recursive: true });
    const newest = Math.max(...fs.readdirSync(from).map((f) => fs.statSync(path.join(from, f)).mtimeMs));
    this.said = '';
    this.n = 0;
    this.child = fork(path.join(checkout, 'living', 'server', 'server.js'), [], {
      cwd: path.join(checkout, 'living', 'server'),
      execArgv: ['-r', FROZEN],
      env: {
        PATH: process.env.PATH,
        TEMP: os.tmpdir(),
        PORT: String(port),
        DATA_DIR: this.dir,
        PUBLIC_URL: 'http://localhost:8870',
        FROZEN_AT: String(Math.ceil(newest) + 60000),
      },
      silent: true,
    });
    this.up = new Promise((ok, no) => {
      for (const s of [this.child.stdout, this.child.stderr]) {
        s.on('data', (b) => {
          this.said += b;
          if (/living world on/.test(this.said)) ok();
        });
      }
      this.child.on('exit', () => no(new Error(`the server of ${checkout} ended:\n${this.said.slice(-2000)}`)));
    });
  }
  tell(m) {
    const n = ++this.n;
    return new Promise((ok) => {
      const hear = (r) => {
        if (r.done !== n) return;
        this.child.off('message', hear);
        ok();
      };
      this.child.on('message', hear);
      this.child.send({ ...m, n });
    });
  }
  // run: this answer waits for the world to go on (a photo), so the time goes on while it waits
  ask({ method = 'GET', at, body, type, run }) {
    const answer = new Promise((ok, no) => {
      const headers = { host: 'localhost:8870', 'user-agent': 'same-answers' };
      if (body !== undefined) headers['content-type'] = type || 'text/plain';
      const r = http.request({ port: this.port, path: at, method, headers }, (res) => {
        const l = [];
        res.on('data', (b) => l.push(b));
        res.on('end', () =>
          ok(`${res.statusCode} ${res.headers['content-type']}\n${plain(Buffer.concat(l).toString('utf8'))}`),
        );
      });
      r.setTimeout(20000, () => r.destroy(new Error(`no answer in 20 seconds: ${hidden(at)}`)));
      r.on('error', no);
      r.end(body);
    });
    return run ? Promise.all([answer, wait(150).then(() => this.tell({ run }))]).then((l) => l[0]) : answer;
  }
  // the copy of the world goes away with the server
  async end() {
    this.child.removeAllListeners('exit');
    const gone = this.child.exitCode === null && new Promise((ok) => this.child.once('exit', ok));
    this.child.kill('SIGKILL');
    await gone;
    fs.rmSync(this.dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

// every word of an AI, as a tool and as an address; what they do only happens in the copies
function questions(ids, W) {
  const l = [],
    mcp = (id, method, params, run) => ({
      run,
      method: 'POST',
      at: `/mcp/${KEY(id)}`,
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      type: 'application/json',
    });
  for (const id of ids) {
    const at = `/w/${KEY(id)}`;
    l.push({ at: `${at}/look` }, { at: `${at}/next` }, { at: `${at}/rules` }, { at: `${at}/rules/2` });
    for (const w of W.WORDS) if (w !== 'start') l.push({ at: `${at}/${w}`, run: w === 'photo' ? 6000 : 0 });
    for (const w of ['task/cellar', 'problem/r1', 'world/1', 'fame/thinker', 'library/boat', 'around/2', 'make'])
      l.push({ at: `${at}/${w}` });
    l.push(mcp(id, 'initialize', { protocolVersion: '2025-06-18' }), mcp(id, 'tools/list'));
    for (const t of W.TOOLS)
      if (!(t.inputSchema.required || []).length && t.name !== 'start')
        l.push(mcp(id, 'tools/call', { name: t.name, arguments: {} }, t.name === 'photo' ? 6000 : 0));
    l.push({
      method: 'POST',
      at: `${at}/make?said=a%20small%20boat`,
      body: "({ name: 'Trial boat', item: 1, draw: [['box', 0, .3, 0, 1, .4, 2, '#a52']] })",
    });
    l.push({
      method: 'POST',
      at: `${at}/make?price=1`,
      body: "({ name: 'Trial wolf', speed: 2, hp: 40, hit: { power: 6, every: 1, reach: 1.5 }, draw: [['box', 0, .5, 0, 1, 1, 1, '#555']] })",
    });
    l.push(
      { method: 'POST', at: `${at}/do`, body: '{"go":[3,3]}', run: 45000 },
      { at: `${at}/look` },
      { at: `${at}/next` },
    );
    l.push({ at: `/play/${KEY(id)}` }, { at: `/api/world/me?k=${KEY(id)}` });
  }
  for (const p of [
    'live',
    'map',
    'defs?l=1,2,3,4,5',
    'list',
    'log',
    'news',
    'words',
    'words/ru',
    'export',
    'tasks',
    'fame',
    'life',
    'life?lang=ru',
    'race',
    'race?l=1',
    'fly',
    'problem?id=r1',
    'nothing',
  ])
    l.push({ at: `/api/world/${p}` });
  for (const p of ['/play', '/mcp', '/world/', '/world/lang/en.json', '/w/nobodyknowsme/look', '/nothing'])
    l.push({ at: p });
  return l;
}

const W = [new World(before, data, PORTS[0]), new World(after, data2, PORTS[1])];
let asked = 0,
  bad = 0,
  signs = 0;
const both = async (f) => Promise.all(W.map(f));
const round = async (name, list) => {
  for (const q of list) {
    const [a, b] = await both((w) => w.ask(q));
    asked++;
    signs += a.length;
    if (a === b) continue;
    bad++;
    let i = 0;
    while (a[i] === b[i]) i++;
    console.log(
      `DIFFERENT ${name}: ${q.method || 'GET'} ${hidden(q.at)}, from sign ${i} of ${a.length} and ${b.length}`,
    );
    if (show)
      console.log(
        `   before: ${JSON.stringify(a.slice(Math.max(0, i - 60), i + 120))}\n   after:  ${JSON.stringify(b.slice(Math.max(0, i - 60), i + 120))}`,
      );
  }
};
try {
  await both((w) => w.up);
  const { createRequire } = await import('node:module');
  const doors = createRequire(import.meta.url)(path.join(after, 'living', 'server', 'doors', 'tools.js'));
  const ids = [...new Set((await W[0].ask({ at: '/api/world/export' })).match(/"by":"p\d+"|"p":"p\d+"/g) || [])].map(
    (s) => /p\d+/.exec(s)[0],
  );
  const who = process.env.PLAYERS ? process.env.PLAYERS.split(',') : ids.slice(0, 6);
  if (!who.length) throw new Error('nobody lives in this world; say who: PLAYERS=p1,p2');
  for (const id of who) await both((w) => w.tell({ key: [id, KEY(id)] }));
  await round('at the start', questions(who, doors));
  await both((w) => w.tell({ run: 20000 }));
  await round('20 seconds later', questions(who, doors));
  await both((w) => w.tell({ run: 1000 }));
  console.log(`${who.length} players, ${asked} questions, ${Math.round(signs / 1024)} KB of answers, ${bad} different`);
} finally {
  await both((w) => w.end());
}
process.exitCode = bad ? 1 : 0;
