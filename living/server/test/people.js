// How many people does one server carry at once? By hand, never against the live server: node test/people.js [stages 100,200,400] [seconds 8]
// Starts its own server on a folder of its own (KEEP=folder keeps the world, PORT=8102). Every stage has that many open pages, each asking like the
// page does (client/live.js): "live" 380 ms after the last answer. Of these people
//   WALK=0.4  so many walk about, a new way every three seconds   FLY=0.1  so many fly a drone, writing as often as the server asks them to
//   AI=6      so many chats build beside them, each a new version of its move every five seconds
//   SPREAD=1  the pages look at the whole village instead of one place   FRONT=8103  the pages go through a web server on this port
//   PROF=folder  a profile of the server's time is written there
//   SERVER=folder  another copy of living/server is measured, for a before and an after with the same crowd
// The numbers are of this computer: "core" is the share of one of its cores that the server used, with all threads of the program.
'use strict';
const http = require('http'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  zlib = require('zlib'),
  { spawn } = require('child_process'),
  { isMainThread } = require('worker_threads');
if (process.env.MM_GAUGE) {
  // the same file is loaded into the server before it starts, and only tells what the server uses
  process.on('message', (m) => m === 1 && process.send({ cpu: process.cpuUsage(), rss: process.memoryUsage().rss }));
  process.channel.unref();
  delete process.env.MM_GAUGE;
  if (process.env.PROF) {
    const s = new (require('inspector').Session)();
    s.connect();
    s.post('Profiler.enable');
    process.on('message', (m) => {
      if (m === 'begin') s.post('Profiler.start');
      if (m === 'end')
        s.post('Profiler.stop', (e, r) =>
          fs.writeFileSync(path.join(process.env.PROF, 'server.cpuprofile'), JSON.stringify(r.profile)),
        );
    });
  }
} else if (isMainThread) main(); // the threads of the server load this file as well: there it does nothing

function main() {
  const E = process.env,
    share = (k, d) => (E[k] === undefined ? d : Number(E[k])),
    STAGES = (process.argv[2] || '100,200,400').split(',').map(Number),
    SECONDS = Number(process.argv[3]) || 8,
    PORT = Number(E.PORT) || 8102,
    FRONT = Number(E.FRONT) || PORT,
    WALK = share('WALK', 0.4),
    FLY = share('FLY', 0.1),
    AIS = share('AI', 0),
    dir = E.KEEP || fs.mkdtempSync(path.join(os.tmpdir(), 'mm-people-')),
    ORIGIN = `http://127.0.0.1:${PORT}`;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
    addr = (n) => `127.${1 + (n >> 14)}.${(n >> 7) & 127}.${1 + (n & 127)}`,
    agents = new Map(),
    pct = (l, p) => {
      const s = [...l].sort((a, b) => a - b);
      return s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(1) : 0;
    };
  // like a browser: a connection that the server has closed in the meantime is opened once more
  function ask(who, url, body, key, port = FRONT, again) {
    let a = agents.get(who);
    if (!a) agents.set(who, (a = new http.Agent({ keepAlive: true, localAddress: addr(who), maxSockets: 2 })));
    const headers = { Origin: ORIGIN, 'Accept-Encoding': 'gzip', 'X-Real-IP': addr(who) };
    if (key) headers['X-MM-Guest'] = key;
    const at = performance.now(),
      method = body === undefined ? 'GET' : 'POST';
    return new Promise((ok, no) => {
      const r = http.request({ host: '127.0.0.1', port, path: url, method, agent: a, headers }, (res) => {
        const l = [];
        res.on('data', (d) => l.push(d));
        res.on('error', no);
        res.on('end', () => {
          const b = Buffer.concat(l),
            ms = performance.now() - at;
          ok({ s: res.statusCode, ms, sent: b.length, b: res.headers['content-encoding'] ? zlib.gunzipSync(b) : b });
        });
      });
      r.on('error', no);
      r.end(body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body));
    }).catch((e) => {
      if (again || e.code !== 'ECONNRESET') throw e;
      return ask(who, url, body, key, port, true);
    });
  }
  const own = async (who, url, body) => JSON.parse((await ask(who, url, body, undefined, PORT)).b);
  let srv = null,
    log = '',
    going = true;
  async function start() {
    const at = path.resolve(E.SERVER || path.join(__dirname, '..'));
    srv = spawn(process.execPath, ['-r', __filename, 'server.js'], {
      cwd: at,
      env: { ...E, PORT: String(PORT), DATA_DIR: path.resolve(dir), PUBLIC_URL: ORIGIN, MM_GAUGE: '1' },
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    });
    for (const s of [srv.stdout, srv.stderr]) s.on('data', (d) => (log += d));
    for (let i = 0; ; i++) {
      await sleep(200);
      if (srv.exitCode !== null || i > 300) throw new Error('the server did not start: ' + log.slice(-600));
      const up = await ask(1, '/api/world/health', undefined, undefined, PORT).catch(() => null);
      if (up) return;
    }
  }
  const gauge = () =>
    new Promise((ok) => {
      srv.once('message', (m) => ok({ ...m, at: performance.now() }));
      srv.send(1);
    });
  // a village of small worlds: walkers that think, houses, floors. The first of them get a chat that builds
  const YARD = (n, v) =>
    `({name:'Yard ${n}',say:'number ${v}',things:{cat:{count:4,speed:3,look:[[0,0,0,.4,.4,.7,'#cc8844','step']],think(me,w,mem){if(!mem.t||w.t>mem.t){mem.t=w.t+5;mem.x=me.home[0]+w.t%9-4}return{go:[mem.x,me.home[1]]}}},house:{count:${10 + (v % 5)},look:[[0,0,0,2,1.6,2,'#cc9933'],[0,1.6,0,2.4,.6,2.4,'#993322']]}},build:[{floor:'#ccbb99',from:[-9,-9],to:[9,9],fill:true}]})`;
  let village = [];
  const moveOf = (b) => (/ as move (m\d+)/.exec(b) || ['', ''])[1],
    KEYS = path.join(dir, 'people-keys.json');
  async function settle() {
    if (fs.existsSync(KEYS)) return JSON.parse(fs.readFileSync(KEYS, 'utf8'));
    const l = [];
    for (let i = 0; i < 60; i++) {
      const p = await own(20000 + i, '/api/world/join', { name: 'Villager ' + i }),
        r = await ask(20000 + i, `/w/${p.key}/make`, YARD(i, 0), undefined, PORT);
      if (r.s !== 200) throw new Error('make: ' + r.b.toString().slice(0, 300));
      l.push({ move: moveOf(r.b), key: p.key, id: p.id, x: p.yard[0], z: p.yard[1] });
    }
    return l;
  }
  let full = 0;
  let S; // what is counted in the stage that runs now
  const fresh = () => ({ live: [], fly: [], order: [], make: [], bytes: 0, bad: new Map() }),
    note = (kind, r) => {
      if (r.s === 200) S[kind].push(r.ms);
      else {
        const why = `${kind} ${r.s} ${r.b.toString().slice(0, 90)}`;
        S.bad.set(why, (S.bad.get(why) || 0) + 1);
      }
      return r;
    },
    lost = (e) => S.bad.set(e.code || e.message, (S.bad.get(e.code || e.message) || 0) + 1);
  const spin = async (every, f) => {
    while (going) {
      const ms = await f().catch((e) => (lost(e), 0));
      await sleep(ms || every);
    }
  };
  // one person: a page that looks, and hands on the keys for some of them
  async function person(i) {
    const who = 10 + i,
      part = ((i * 61) % 100) / 100,
      flies = part < FLY,
      walks = !flies && part < FLY + WALK,
      spot = share('SPREAD', 0) ? village[(i * 7) % village.length] : { x: 96, z: 96 };
    let key = '',
      seq = 0,
      x = spot.x + ((i * 13) % 21) - 10,
      z = spot.z + ((i * 29) % 21) - 10;
    if (walks || flies) {
      const g = await ask(who, '/api/world/guest', { name: 'Guest ' + i });
      if (g.s === 200) key = JSON.parse(g.b).key;
      else full++; // the village is full: they look on
    }
    if (walks && key)
      spin(3000, async () => {
        x = Math.round(spot.x + Math.random() * 24 - 12);
        z = Math.round(spot.z + Math.random() * 24 - 12);
        note('order', await ask(who, '/api/world/order', { orders: [{ go: [x, z] }], now: 1 }, key));
      });
    if (flies && key) {
      const go = JSON.parse((await ask(who, '/api/world/fly', { go: 1, d: 'five' }, key)).b),
        from = performance.now();
      if (!go.k) lost(new Error('no flight'));
      else
        spin(100, async () => {
          const ms = Math.round(performance.now() - from),
            a = ms / 1500 + i,
            p = [ms, spot.x + Math.cos(a) * 14, 6 + (i % 9), spot.z + Math.sin(a) * 14].map((n) => +n.toFixed(2)),
            r = note('fly', await ask(who, '/api/world/fly', { k: go.k, p: [p], q: [1, 0, 0, 0], v: [9, 0, 0] }, key));
          return r.s === 200 ? JSON.parse(r.b).every : 0;
        });
    }
    spin(380, async () => {
      const r = note('live', await ask(who, `/api/world/live?since=${seq}&x=${x}&z=${z}&r=54`, undefined, key));
      S.bytes += r.sent;
      const m = /"seq":(\d+)/.exec(r.b);
      if (m) seq = +m[1];
    });
  }
  const chat = (i) => {
    let v = 0;
    return spin(5000, async () => {
      const p = village[i],
        id = p.move,
        r = note('make', await ask(15000 + i, `/w/${p.key}/make${id ? '?replace=' + id : ''}`, YARD(i, ++v)));
      if (r.s === 200) p.move = moveOf(r.b);
    });
  };
  async function stage(n) {
    S = fresh();
    const [a, h] = [await gauge(), await own(1, '/api/world/health')];
    if (E.PROF) srv.send('begin');
    await sleep(SECONDS * 1000);
    if (E.PROF) srv.send('end');
    const [b, k] = [await gauge(), await own(1, '/api/world/health')],
      s = (b.at - a.at) / 1000,
      three = (l) => [pct(l, 0.5), pct(l, 0.95), pct(l, 1)];
    return {
      pages: n,
      guests: k.guests,
      full,
      asked: Math.round((S.live.length + S.fly.length + S.order.length + S.make.length) / s),
      core: +((b.cpu.user + b.cpu.system - a.cpu.user - a.cpu.system) / 1e6 / s).toFixed(2),
      msStep: +((k.stepMs - h.stepMs) / (k.tick - h.tick)).toFixed(1),
      steps: +((k.tick - h.tick) / s).toFixed(1),
      liveMs: three(S.live),
      flyMs: three(S.fly),
      makeMs: three(S.make),
      made: S.make.length,
      kb: +(S.bytes / S.live.length / 1024).toFixed(1),
      mbit: +((S.bytes * 8) / 1e6 / s).toFixed(1),
      rss: Math.round(b.rss / 1048576),
      bad: Object.fromEntries(S.bad),
    };
  }
  (async () => {
    S = fresh();
    await start();
    village = await settle();
    for (let i = 0; i < AIS; i++) setTimeout(() => chat(i), Math.random() * 5000);
    let there = 0;
    for (const n of STAGES) {
      for (; there < n; there++) {
        person(there).catch(lost);
        if (there % 20 === 0) await sleep(60);
      }
      await sleep(3000);
      console.log(JSON.stringify(await stage(n)));
    }
    going = false;
    await sleep(6000); // until the server has saved
    fs.writeFileSync(KEYS, JSON.stringify(village));
  })()
    .catch((e) => {
      console.log(e.stack);
      process.exitCode = 1;
    })
    .finally(async () => {
      const bad = log.split('\n').filter((s) => /^(step|route|save|sweep)/.test(s));
      if (bad.length) console.log('the server said:', bad.slice(0, 5).join('\n'));
      if (srv && srv.exitCode === null) {
        srv.kill();
        await new Promise((r) => srv.once('exit', r));
      }
      if (!E.KEEP) fs.rmSync(dir, { recursive: true, force: true });
      process.exit();
    });
}
