// Does the game still say the same after the code was moved? Starts the server of two checkouts on two copies of one saved world, lets the
// time stand still, asks both the same questions as the AIs of the players and as the page would, and compares the answers sign for sign.
//   node living/tools/same-answers.mjs <checkout before> <checkout after> <folder with the saved world> [folder for the second one]
// At the end it compares what both have saved, row by row, starts both again from that, and asks once more.
// The second folder is for a save that has changed its form; the rows are not compared then. Both checkouts need npm ci in living/server. The folders are copied first,
// nothing is written into them. A world of real people stays on your computer: only how many answers differ is said, --show prints where.
import { fork } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { page } from './same-page.mjs';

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
const FIRST = Number(process.env.PORT) || 8871, // PORT=... when somebody else has these two
  PORTS = [FIRST, FIRST + 1],
  KEY = (id) => `frozen${id}`.padEnd(24, 'x');
// what is new with every release and says nothing about the game
const plain = (s) => s.replace(/\d{4}-\d\d-\d\d-[0-9a-f]{7}\b/g, '<version>').replace(/"rss":\d+/, '"rss":0');
// the heads of an answer that say something about the game
const heads = (h) =>
  Object.entries(h)
    .filter(([k]) => !['date', 'connection', 'keep-alive', 'transfer-encoding', 'content-length'].includes(k))
    .map(([k, v]) => `${k}: ${[].concat(v).join(' | ')}\n`)
    .sort()
    .join('');

const hidden = (at) => at.replace(/frozen(p\d+)x*/, '<$1>').split('?')[0];
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

class World {
  constructor(checkout, from, port, now) {
    this.port = port;
    this.checkout = checkout;
    this.dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-same-'));
    fs.cpSync(from, this.dir, { recursive: true });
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
        FROZEN_AT: String(now),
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
        ok(r.now);
      };
      this.child.on('message', hear);
      this.child.send({ ...m, n });
    });
  }
  // run: this answer waits for the world to go on (a photo), so the time goes on while it waits
  ask({ method = 'GET', at, body, type, run, headers: more }) {
    const answer = new Promise((ok, no) => {
      const headers = { host: 'localhost:8870', 'user-agent': 'same-answers', ...more };
      if (body !== undefined) headers['content-type'] = type || 'text/plain';
      const r = http.request({ port: this.port, path: at, method, headers }, (res) => {
        const l = [];
        res.on('data', (b) => l.push(b));
        res.on('end', () =>
          ok(`${res.statusCode}\n${heads(res.headers)}\n${plain(Buffer.concat(l).toString('utf8'))}`),
        );
      });
      r.setTimeout(20000, () => r.destroy(new Error(`no answer in 20 seconds: ${hidden(at)}`)));
      r.on('error', no);
      r.end(body);
    });
    return run ? Promise.all([answer, wait(150).then(() => this.tell({ run }))]).then((l) => l[0]) : answer;
  }
  // what lies on the disk: every row of the save as it counts after the last closing line, and every file beside it
  saved() {
    const all = new Map();
    for (const f of fs.readdirSync(this.dir, { recursive: true }).sort()) {
      if (!fs.statSync(path.join(this.dir, f)).isFile()) continue;
      const t = fs.readFileSync(path.join(this.dir, f), 'utf8');
      if (f !== 'world.jsonl') {
        all.set(f, plain(t));
        continue;
      }
      let last = [];
      for (const row of t.split('\n')) {
        const k = /^\{"k":"([^"]+)"/.exec(row);
        if (k) last.push([k[1], plain(row)]);
        if (!row.startsWith('{"c":')) continue;
        for (const [name, r] of last) all.set(name, r);
        last = [];
      }
    }
    return all;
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

// Deeds as addresses, [word, body], pages with something behind the word, and deeds as tools, [word, arguments]. ID is the newest move of
// the player. What they do only happens in the copies
const DEEDS = [
  ['name', 'Trial Name'],
  ['name', '{"name":"Trial Name Two"}'],
  ['hide', '{"x":5,"z":5,"name":"Trial pie"}'],
  ['hide', 'nonsense('],
  ['do', '[{"wave":"world2"},{"say":"hello"},{"nothing":1}]'],
  ['do', 'nonsense('],
  ['task/cellar', ''],
  ['task/nobody/take', ''],
  ['task/drop', ''],
  ['solve', '{"n":2,"points":[[0,0],[1,0]]}'],
  ['solve/cellar', '{"n":2,"points":[[0,0],[1,0]]}'],
  ['solve', '7'],
  ['solve', '{"a":1}'],
  ['problem', '{"title":"Trial problem","text":"The water of the trial does not run up the hill","done":"It runs"}'],
  ['problem/r1/take', ''],
  ['problem/r1/result', '{"text":"trial"}'],
  ['problem/r99999/look', ''],
  ['problem', 'nonsense('],
  ['wish', 'I want a trial moon'],
  ['wish', ''],
  ['tell/praise', 'The trial is good'],
  ['tell/1', 'one more word'],
  ['tell/99', 'one more word'],
  ['broken', 'The trial does not open'],
  ['words/de', '{"title":"Probe"}'],
  ['mechanics', 'never'],
  ['field/buy/2', ''],
  ['field/1/back', ''],
  ['find/cellar/no', ''],
  ['give', 'no'],
  ['door', ''],
  ['back/m0', ''],
  ['news', ''],
  ['rules', ''],
  ['look', ''],
  ['world', ''],
  ['me', ''],
  ['photo', ''],
  ['nothing', ''],
  ['remove/ID?level=5', ''],
  ['remove/ID', ''],
  ['back/ID', ''],
  ['remove', 'm0'],
];
const PAGES = [
  'around?x=80&z=80&r=9',
  'photo?about=1',
  'photo?view=top&r=9',
  'code/ID',
  'code/m0',
  'give/ID',
  'give/ID?file=1',
  'give/ID?json=1',
  'give/m0',
  'library/nothing',
  'library?find=boat',
  'world?name=nobodyhere',
  'world/%D0%BC%D0%B8%D1%80',
  'worlds?find=a',
  'worlds/a',
  'tell/help',
  'tell/99',
  'tell/1?file=1',
  'wish/1',
  'wish/99',
  'wish/1?file=1',
  'words/ru',
  'words/ru?file=1',
  'words/xx?file=1',
  'mechanics/coins',
  'mechanics/nothing',
  'problem/r1/take',
  'problem/r1/give?file=1',
  'news?since=nothing',
  'next?again=1',
  'look?x=70&z=70&r=12&level=0&all=1',
  'task/drop',
  'do',
  'remove/m0',
  'solve/cellar',
  'name',
  'back',
  'hide',
  'door',
  'nothing',
  '%ff',
  'world/%ff',
];
const CALLS = [
  ['look', { x: 70, z: 70, r: 12 }],
  ['photo', { view: 'top' }],
  ['world', { name: 'nobodyhere' }],
  ['world', { name: '1' }],
  ['worlds', { find: 'a' }],
  ['library', { id: 'nothing' }],
  ['library', { find: 'boat' }],
  ['mechanics', { part: 'nothing' }],
  ['mechanics', { part: 'coins' }],
  ['mechanics', { answer: 'no' }],
  ['give', { move: 'm0' }],
  ['give', { move: 'ID' }],
  ['give', { answer: 'no' }],
  ['tell', { help: 'any' }],
  ['tell', { note: 99 }],
  ['tell', { note: 1, text: 'one more word' }],
  ['tell', { kind: 'praise', text: 'The trial is good' }],
  ['broken', { text: 'It does not open' }],
  ['wish', { title: 'A trial moon', text: 'Please' }],
  ['wish', { idea: 99 }],
  ['words', { language: 'de', words: '{"title":"Probe"}' }],
  ['task', { task: 'cellar', act: 'take' }],
  [
    'solve',
    {
      n: 2,
      points: [
        [0, 0],
        [1, 0],
      ],
    },
  ],
  [
    'solve',
    {
      task: 'cellar',
      answer: {
        n: 2,
        points: [
          [0, 0],
          [1, 0],
        ],
      },
    },
  ],
  ['problem', { problem: 'r1', act: 'look' }],
  ['find', { task: 'cellar', no: true }],
  ['field', { act: 'buy', field: 2 }],
  ['make', { code: "({ name: 'Trial lamp', glow: 3, draw: [['ball', 0, 1, 0, .4, '#ff8']] })", words: 'a lamp' }],
  ['do', { orders: [{ go: [4, 4] }] }],
  ['hide', { x: 4, z: 4, name: 'Trial cake' }],
  ['remove', { move: 'm0' }],
  ['back', { move: 'm0' }],
  ['name', { name: 'Trial Name' }],
  ['nothing', {}],
  ['toString', {}],
];
// these answer only when the world goes on
const WAITS = { photo: 6000, do: 45000 };

// every word of an AI, as a tool and as an address
function questions(ids, W, mine) {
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
    const own = (s) => s.replace('ID', mine[id]),
      waits = (s) => WAITS[/^[a-z]*/.exec(s)[0]] || 0;
    for (const s of PAGES) l.push({ at: `${at}/${own(s)}`, run: waits(s) });
    for (const [s, body] of DEEDS) l.push({ method: 'POST', at: `${at}/${own(s)}`, body, run: waits(s) });
    for (const [name, a] of CALLS)
      l.push(mcp(id, 'tools/call', { name, arguments: JSON.parse(own(JSON.stringify(a))) }, waits(name)));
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

// both begin a minute after the first save was written, also when the second one was turned over later
const start = Math.ceil(Math.max(...fs.readdirSync(data).map((f) => fs.statSync(path.join(data, f)).mtimeMs))) + 60000;
let W = [new World(before, data, PORTS[0], start), new World(after, data2, PORTS[1], start)];
let asked = 0,
  bad = 0,
  signs = 0;
const both = async (f) => Promise.all(W.map(f));
// one question to both; the answer of the first one, for whoever wants to go on from it
const same = async (name, q) => {
  const [a, b] = await both((w) => w.ask(q));
  asked++;
  signs += a.length;
  if (a === b) return a;
  bad++;
  let i = 0;
  while (a[i] === b[i]) i++;
  console.log(`DIFFERENT ${name}: ${q.method || 'GET'} ${hidden(q.at)}, from sign ${i} of ${a.length} and ${b.length}`);
  if (show)
    console.log(
      `   before: ${JSON.stringify(a.slice(Math.max(0, i - 60), i + 120))}\n   after:  ${JSON.stringify(b.slice(Math.max(0, i - 60), i + 120))}`,
    );
  return a;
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
  const mine = {};
  for (const id of who) {
    const [a] = await both((w) => w.ask({ at: `/w/${KEY(id)}/look` }));
    mine[id] = (/\bm\d+/.exec(a) || ['m0'])[0];
  }
  // one player after the other, and the clock goes on between them: nobody may ask too often within a minute
  for (const when of ['at the start', 'later'])
    for (const id of who) {
      for (const q of questions([id], doors, mine)) await same(when, q);
      await both((w) => w.tell({ run: 61000 }));
    }
  await page((q) => same('a page', q));
  // the time goes on until everything is written, the memory of the things too (every two minutes)
  const [now] = await both((w) => w.tell({ run: 190000 }));
  await wait(500);
  let rows = 0;
  if (data === data2) {
    const [a, b] = W.map((w) => w.saved());
    for (const k of new Set([...a.keys(), ...b.keys()])) {
      rows++;
      if (a.get(k) === b.get(k)) continue;
      bad++;
      const [x, y] = [a.get(k) || '', b.get(k) || ''];
      let i = 0;
      while (i < x.length && x[i] === y[i]) i++;
      console.log(`DIFFERENT on the disk: ${k}, from sign ${i} of ${x.length} and ${y.length}`);
      if (show)
        console.log(
          `   before: ${x.slice(Math.max(0, i - 60), i + 120)}\n   after:  ${y.slice(Math.max(0, i - 60), i + 120)}`,
        );
    }
  }
  const old = W;
  W = old.map((w, i) => new World(w.checkout, w.dir, PORTS[i] + 2, now + 60000));
  await Promise.all(old.map((w) => w.end()));
  await both((w) => w.up);
  for (const id of who) await both((w) => w.tell({ key: [id, KEY(id)] }));
  for (const id of who)
    for (const w of ['look?all=1', 'next', 'me', 'problem', 'fame', 'photo?r=14'])
      await same('after a new start', { at: `/w/${KEY(id)}/${w}`, run: w.startsWith('photo') ? 6000 : 0 });
  for (const p of ['live', 'map', 'list', 'log', 'export', 'fame', 'tasks', 'words'])
    await same('after a new start', { at: `/api/world/${p}` });
  console.log(
    `${who.length} players, ${asked} questions, ${Math.round(signs / 1024)} KB of answers, ${rows} rows on the disk, ${bad} different`,
  );
} finally {
  await both((w) => w.end());
}
process.exitCode = bad ? 1 : 0;
