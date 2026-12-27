// The checks that need a server, file by file. Each of these groups has a server and a folder of its own, so any part of the suite can run it and none
// waits for another; run.js asks share.js which part runs which. A new file with a server: its name into WITH or OWN, that is all.
'use strict';
const fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { spawn } = require('child_process');
const { freePort, answers, ended } = require('./own-server.js');

// these get a server that runs, those start one themselves
const WITH = 'window life fly race pilots creatures tell mechanics doors'.split(' '),
  OWN =
    'access far entry story after fields finds names problems jobs time found house stake prizes stats news inside models splat'.split(
      ' ',
    );

const { AT_ONCE } = require('./share.js');

// a file whose row is longer than all others is run in several groups: the checks with such a name on a server of their own, the rest in the group of the file
const HALF = {
  'after-take': ['after', /^a whole take back: (what was built|a treasure|the first offer)/],
  'after-back': ['after', /^a whole take back: (?!what was built|a treasure|the first offer)/],
};
const fileOf = (name) => (HALF[name] || [name])[0];
// the checks of this group alone; every check of a file belongs to exactly one of its groups
function only(name, test) {
  const own = HALF[name] && HALF[name][1],
    others = Object.values(HALF).flatMap(([file, words]) => (file === name ? [words] : []));
  return (n, f) => ((own ? own.test(n) : !others.some((w) => w.test(n))) ? test(n, f) : undefined);
}

// an empty world on a free port. start(), stop(signal), fresh(): the same folder with a new server, req(): what comes back, as text and as JSON
async function world() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-')),
    port = await freePort(),
    base = 'http://127.0.0.1:' + port;
  let srv = null,
    log = '';
  const start = async () => {
    const known = path.join(dir, 'known.json');
    srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
      env: {
        ...process.env,
        PORT: String(port),
        DATA_DIR: dir,
        PUBLIC_URL: base,
        LIBRARY_DIR: path.join(dir, 'library'),
        MEMO_SEC: '1',
        ...(fs.existsSync(known) ? { KNOWN_FILE: known } : {}),
      },
    });
    for (const s of [srv.stdout, srv.stderr]) s.on('data', (d) => (log += d));
    await answers(base, srv, () => log);
  };
  const stop = (signal) => ended(srv, signal);
  // what the page asks about its player, a chat asks at /w/KEY/me
  const req = async (u, b, h) => {
    u = u.replace(/^\/api\/world\/me\?k=(\w+)$/, '/w/$1/me');
    const r = await fetch(
      base + u,
      b === undefined
        ? { headers: { connection: 'close', ...h } } // a new line each time: the server may be closing the old one at this very moment
        : {
            method: 'POST',
            body: typeof b === 'string' ? b : JSON.stringify(b),
            headers: { connection: 'close', origin: base, ...h },
          },
    );
    const t = await r.text();
    let j = null;
    try {
      j = JSON.parse(t);
    } catch (e) {
      void e;
    }
    return { s: r.status, t, j };
  };
  // hides the treasure of a player. A thing of somebody may have it in its mouth just now (the dogs of run.js never rest): then it waits until it is home
  const hide = async (k, o) => {
    for (let i = 0; ; i++) {
      const r = await req(`/w/${k}/hide`, o);
      if (/^DONE/.test(r.t)) return r;
      if (i > 150 || !/its state is: (hand|ground)/.test(r.t)) throw new Error('it is not hidden: ' + r.t);
      await new Promise((ok) => setTimeout(ok, 1000));
    }
  };
  const fresh = async () => {
    await stop();
    await start();
  };
  return { dir, base, req, hide, start, stop, fresh, log: () => log };
}

// one group with everything it needs; gives what its server has said
async function one(name, all) {
  const f = require(`./${fileOf(name)}.js`),
    test = only(name, all);
  if (OWN.includes(fileOf(name))) return (f.server || f)(test);
  const w = await world();
  try {
    await w.start();
    if (f.server) await f.server(test, Object.assign(w.req, { base: w.base }), w);
    else await f(test, w.req, w.base);
    if (f.tried) await f.tried(test);
  } finally {
    await w.stop();
    fs.rmSync(w.dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  return w.log();
}

// all of them, in this order, a few at a time. A red check is made again with its whole group, and a group that breaks off is red itself
async function run(names, report) {
  const logs = [],
    left = [...names];
  const next = async () => {
    while (left.length) {
      const name = left.shift(),
        again = (t) => one(name, t),
        t = Date.now();
      try {
        logs.push(await one(name, (n, f) => report.one(n, f, again)));
      } catch (e) {
        const n = `the group ${name} came to its end`,
          whole = async (test) => {
            await again(() => {});
            await test(n, () => {});
          };
        await report.one(n, () => Promise.reject(e), whole);
      }
      console.log('group', name, Date.now() - t, 'ms');
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, next));
  return logs.join('\n');
}

module.exports = { NAMES: [...WITH, ...OWN, ...Object.keys(HALF)], fileOf, world, run };
