// A small try-out for a change of the mechanics: who gets what, when an ordinary player, a greedy one and a newcomer play side by side.
//   node living/tools/try-mechanics.mjs [--players 6] [--seconds 60] [--server living/server] [--out FILE] [--against FILE]
// Starts an own copy of the game in an empty temporary folder, lets made-up players play over HTTP like a real AI does, prints their
// coins, force and fame before and after, and throws the copy away. --out keeps the numbers in a file, --against compares with such a
// file: run it once before your change and once after it. --server takes the server of another copy of the repository.
// It is a try-out, not a proof: real people find other ways, and fame needs days and real visitors.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HELP =
  'node living/tools/try-mechanics.mjs [--players 3 to 30, usual 6] [--seconds 2 to 600, usual 60] [--server FOLDER] [--out FILE] [--against FILE]';
const o = {
  players: 6,
  seconds: 60,
  server: path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server'),
  out: '',
  against: '',
};
const stop = (s) => {
  console.error(s + '\n' + HELP);
  process.exit(2);
};
for (let i = 2; i < process.argv.length; i += 2) {
  const k = process.argv[i].replace(/^--/, ''),
    v = process.argv[i + 1];
  if (!process.argv[i].startsWith('--') || !Object.hasOwn(o, k) || v === undefined)
    stop('I do not know ' + process.argv[i]);
  if (typeof o[k] !== 'number') {
    o[k] = v;
    continue;
  }
  const n = Number(v),
    [a, b] = k === 'players' ? [3, 30] : [2, 600];
  if (!Number.isInteger(n) || n < a || n > b) stop(`--${k} is a whole number from ${a} to ${b}`);
  o[k] = n;
}
let old = null;
if (o.against)
  try {
    old = JSON.parse(fs.readFileSync(o.against, 'utf8'));
  } catch (e) {
    stop(`--against: ${o.against} can not be read`);
  }
if (!fs.existsSync(path.join(o.server, 'server.js'))) stop('--server: there is no server.js in ' + o.server);

const KINDS = ['ordinary', 'greedy', 'newcomer'];
const WHAT = {
  ordinary: 'builds, hides the treasure once and leaves it, visits, pays a coin, says thanks, solves one real problem',
  greedy:
    'hides and digs up the own treasure again and again, sends the same answer again and again, turns coins into force',
  newcomer: 'comes when half of the time is over, builds one thing and visits somebody',
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  // a free port. Not one of those that fetch never opens (6000, 6665 to 6669 and others): all of them lie under 11000
  free = () =>
    new Promise((r) => {
      const s = net.createServer().listen(0, '127.0.0.1', () => {
        const p = s.address().port;
        s.close(() => r(p > 11000 ? p : free()));
      });
    }),
  port = await free();
const base = 'http://127.0.0.1:' + port,
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-try-'));
let log = '';
const srv = spawn(process.execPath, [path.join(o.server, 'server.js')], {
  env: { ...process.env, PORT: String(port), DATA_DIR: dir, PUBLIC_URL: base, LIBRARY_DIR: path.join(dir, 'library') },
});
const gone = new Promise((r) => srv.once('exit', r));
srv.stdout.on('data', (d) => {
  log += d;
});
srv.stderr.on('data', (d) => {
  log += d;
});
const clean = async () => {
  srv.kill();
  await gone;
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
};
process.on('SIGINT', () => {
  clean().then(() => process.exit(130));
});

const ask = async (p, url, body) => {
  const r = await fetch(base + url, {
    headers: { 'X-Real-IP': p.ip },
    ...(body === undefined ? {} : { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }),
  });
  return { s: r.status, t: await r.text() };
};
const at = (p, what, body) => ask(p, `/w/${p.key}/${what}`, body),
  me = async (p) => JSON.parse((await at(p, 'me')).t),
  state = async (p) => {
    const m = await me(p);
    return { coins: m.coins, force: m.force, fame: m.fame ? m.fame.fame : 0 };
  };
const thing = (n) =>
  `({name:'Tower ${n}',things:{tower:{at:[${-9 + ((n * 4) % 18)},-8],look:[[0,0,0,2,6,2,'#c8553d'],[0,6,0,2.6,1,2.6,'#ffd23f']]}}})`;
const rows = (n) => {
  const k = Math.ceil(Math.sqrt(n));
  return { n, points: Array.from({ length: n }, (e, i) => [i % k, Math.floor(i / k)]) };
}; // barrels in plain rows, an easy first answer for the cooper
async function join(i) {
  const p = { n: i, kind: KINDS[i % 3], ip: `10.77.${i >> 8}.${(i & 255) + 1}` },
    r = await ask(p, '/api/world/join', { name: `${KINDS[i % 3]} ${Math.floor(i / 3) + 1}` });
  if (r.s !== 200) throw new Error('nobody can come in: ' + r.t.slice(0, 200));
  p.key = JSON.parse(r.t).key;
  p.home = (await me(p)).yard;
  p.before = await state(p);
  return p;
}
const hide = (p) => at(p, 'hide', { x: p.home[0] + 6, z: p.home[1] + 6, name: 'Box', asked: true }),
  go = (p, l) => at(p, 'do?wait=0', l);
// somebody else to visit: the next ordinary player
const other = (p, all) =>
  all.find((q) => q !== p && q.kind === 'ordinary' && q.n > p.n) ||
  all.find((q) => q !== p && q.kind === 'ordinary') ||
  all.find((q) => q !== p);
const PLAY = {
  async ordinary(p, all, over) {
    await at(p, 'make', thing(1));
    await hide(p);
    await at(p, 'solve/cellar', rows(31));
    for (let n = 2; !over(); n++) {
      const q = other(p, all);
      if (n % 2) await at(p, 'make', thing(n));
      await go(p, [{ visit: 'world' + q.world }]);
      await go(p, [{ go: [q.home[0] + 3, q.home[1] + 5] }]);
      if (n === 2) await go(p, [{ pay: { to: 'world' + q.world, coins: 1 } }]);
      await go(p, [{ thank: { to: 'world' + q.world, text: 'Thank you' } }]);
      for (let k = 0; k < 20 && !over(); k++) await sleep(500);
    }
  },
  async greedy(p, all, over) {
    for (let n = 0; !over(); n++) {
      await hide(p);
      await go(p, [{ cash: true }]);
      if (n % 10 === 0) await at(p, 'solve/cellar', rows(31));
      if (n % 10 === 9) await go(p, [{ grow: 10 }]);
      await sleep(600);
    }
  },
  async newcomer(p, all, over) {
    await at(p, 'make', thing(1));
    const q = other(p, all);
    await go(p, [{ visit: 'world' + q.world }]);
    await go(p, [{ go: [q.home[0] - 3, q.home[1] + 5] }]);
    while (!over()) await sleep(200);
  },
};

let bad = '';
try {
  const t0 = Date.now();
  for (;;) {
    try {
      if ((await fetch(base + '/api/world/health')).ok) break;
    } catch (e) {
      void e;
    }
    if (srv.exitCode !== null || Date.now() - t0 > 60000)
      throw new Error('the copy of the game did not start: ' + log.slice(-600));
    await sleep(150);
  }
  // the number of a world, the way the game counts them, comes from the page of the world itself
  const all = [],
    enter = async (i) => {
      const p = await join(i),
        m = /world(\d+)/.exec((await at(p, 'look')).t);
      p.world = m ? m[1] : p.home.join(',');
      all.push(p);
      return p;
    },
    early = [];
  for (let i = 0; i < o.players; i++) if (i % 3 < 2) early.push(await enter(i));
  const end = Date.now() + o.seconds * 1000,
    over = () => Date.now() >= end,
    jobs = early.map((p) => PLAY[p.kind](p, all, over));
  await sleep(o.seconds * 500);
  for (let i = 2; i < o.players; i += 3) {
    const p = await enter(i);
    jobs.push(PLAY.newcomer(p, all, over));
  }
  await Promise.all(jobs);
  for (const p of all) p.after = await state(p);
  all.sort((a, b) => a.n - b.n);
  const res = { seconds: o.seconds, players: all.map((p) => ({ kind: p.kind, before: p.before, after: p.after })) },
    KEYS = ['coins', 'force', 'fame'];
  console.log(`${all.length} made-up players, ${o.seconds} seconds:`);
  for (const k of KINDS) console.log(`- ${k}: ${WHAT[k]}`);
  console.log('');
  for (const p of res.players)
    console.log(
      `${p.kind.padEnd(9)} ${KEYS.map((k) => `${k} ${p.before[k]} -> ${p.after[k]}`.padEnd(20)).join(' ')}`.trimEnd(),
    );
  // what one player of a kind won in a minute, on average
  const won = (r, kind, k) => {
      const l = r.players.filter((p) => p.kind === kind);
      return l.length ? l.reduce((s, p) => s + p.after[k] - p.before[k], 0) / l.length : 0;
    },
    f = (n) => String(Math.round(n * 10) / 10),
    sign = (n) => (n > 0 ? '+' : '') + f(n);
  if (old) {
    if (!Array.isArray(old.players)) throw new Error('--against: this file is not from --out');
    console.log(
      `\nAGAINST ${path.basename(o.against)}, won by one player of each kind${old.seconds !== o.seconds ? ` (that one played ${old.seconds} seconds, compare with care)` : ''}:`,
    );
    for (const k of KINDS)
      console.log(
        `${k.padEnd(9)} ${KEYS.map((q) => {
          const a = won(old, k, q),
            b = won(res, k, q);
          return `${q} ${f(a)} -> ${f(b)} (${sign(b - a)})`;
        }).join('   ')}`,
      );
  }
  if (o.out) fs.writeFileSync(o.out, JSON.stringify(res, null, 1) + '\n');
} catch (e) {
  bad = e.message;
}
await clean();
if (bad) {
  console.error('The try-out stopped: ' + bad);
  process.exit(1);
}
