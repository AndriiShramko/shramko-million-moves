// A crowd for the living world: node test/load.js [worlds 5000] [things 20] [awake 60] [viewers 40] [seconds 40]
// Starts its own server with an empty folder. Everybody comes through the real door, each from an address of their own (127.x.y.z);
// then the server is started anew with all that was built, the chats of some players look around, and pages watch.
// KEEP=folder keeps the world of the crowd in that folder (a second run with the same folder skips the building), PORT=8097 the port.
'use strict';
const http = require('http'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  zlib = require('zlib'),
  { spawn } = require('child_process');
const [WORLDS, THINGS, AWAKE, VIEWERS, SECONDS] = [5000, 20, 60, 40, 40].map(
    (d, i) => Number(process.argv[2 + i]) || d,
  ),
  PORT = Number(process.env.PORT) || 18000 + Math.floor(Math.random() * 900),
  dir = process.env.KEEP || fs.mkdtempSync(path.join(os.tmpdir(), 'mm-load-')),
  KEYS = path.join(dir, 'crowd-keys.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  addr = (n) => `127.${1 + (n >> 16)}.${(n >> 8) & 255}.${1 + (n & 127)}`,
  agents = new Map();
function ask(who, url, body) {
  let a = agents.get(who);
  if (!a) agents.set(who, (a = new http.Agent({ keepAlive: who < 1000, localAddress: addr(who), maxSockets: 2 })));
  const t = performance.now(),
    b = body === undefined ? null : typeof body === 'string' ? body : JSON.stringify(body);
  return new Promise((ok, no) => {
    const r = http.request(
      { host: '127.0.0.1', port: PORT, path: url, method: b === null ? 'GET' : 'POST', agent: a },
      (res) => {
        const l = [];
        res.on('data', (d) => l.push(d));
        res.on('end', () => {
          const s = Buffer.concat(l);
          ok({ s: res.statusCode, b: s, ms: performance.now() - t, j: () => JSON.parse(s.toString('utf8')) });
        });
      },
    );
    r.on('error', no);
    r.end(b || undefined);
  }).finally(() => {
    if (who >= 1000) agents.delete(who);
  });
}
let srv = null,
  log = '';
async function start() {
  const t = Date.now();
  srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: Object.assign({}, process.env, { PORT: String(PORT), DATA_DIR: dir, PUBLIC_URL: 'http://127.0.0.1:' + PORT }),
  });
  srv.stdout.on('data', (d) => {
    log += d;
  });
  srv.stderr.on('data', (d) => {
    log += d;
  });
  for (;;) {
    await sleep(150);
    if (srv.exitCode !== null) throw new Error('the server did not start: ' + log.slice(-600));
    try {
      await ask(1, '/api/world/health');
      return Date.now() - t;
    } catch (e) {
      if (Date.now() - t > 600000) throw e;
    }
  }
}
const health = async () => (await ask(1, '/api/world/health')).j();
async function saved() {
  const t = Date.now();
  for (;;) {
    if ((await health()).save.at > t) return;
    await sleep(250);
  }
}
const stop = () =>
  new Promise((r) => {
    srv.once('exit', r);
    srv.kill('SIGTERM');
  });
// walkers that think, still things, a floor and a wall: a small world as people make them
const thinkers = Math.max(1, Math.round(THINGS * 0.4)),
  CODE = (i) =>
    `({name:'Yard ${i}',say:'number ${i}',things:{cat:{count:${thinkers},speed:3,look:[[0,0,0,.4,.4,.7,'#cc8844','step'],[0,.4,.2,.3,.3,.3,'#dd9955']],think(me,w,mem){if(!mem.t||w.t>mem.t){mem.t=w.t+4+Math.random()*4;mem.x=me.home[0]+Math.random()*22-11;mem.z=me.home[1]+Math.random()*22-11}return{go:[mem.x,mem.z]}}},house:{count:${THINGS - thinkers},look:[[0,0,0,2,1.6,2,'#${((i * 7919) % 16777216).toString(16).padStart(6, '0')}'],[0,1.6,0,2.4,.6,2.4,'#993322']]}},build:[{floor:'#ccbb99',from:[-9,-9],to:[9,9],fill:true},{wall:'light',from:[-12,-12],to:[12,-12]}]${i % 5 ? '' : `,rules:{name:'Land ${i}',about:'a small land',let:{build:'friends'}}`}})`;
const pool = async (n, k, f) => {
    let i = 0;
    await Promise.all(
      Array.from({ length: k }, async () => {
        while (i < n) await f(i++);
      }),
    );
  },
  mb = (n) => (n / 1048576).toFixed(2) + ' MB',
  pct = (l, p) => {
    const s = l.slice().sort((a, b) => a - b);
    return s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(1) : 0;
  };

(async () => {
  const out = {};
  let people = [];
  await start();
  if (fs.existsSync(KEYS)) people = JSON.parse(fs.readFileSync(KEYS, 'utf8'));
  else {
    const t = Date.now(),
      late = [];
    let refused = 0;
    await pool(WORLDS, 16, async (i) => {
      const r = await ask(1000 + i, '/api/world/join', { name: 'Crowd ' + i });
      if (r.s !== 200) {
        refused++;
        return;
      }
      const j = r.j(),
        m = await ask(1000 + i, `/w/${j.key}/make`, CODE(i));
      if (m.s !== 200) refused++;
      late.push(m.ms);
      people.push({ key: j.key, x: j.yard[0], z: j.yard[1] });
      if (people.length % 1000 === 0) console.log(people.length, 'worlds,', Math.round((Date.now() - t) / 1000), 's');
    });
    out.wave = {
      worlds: people.length,
      refused,
      seconds: Math.round((Date.now() - t) / 1000),
      makeMs: { median: pct(late, 0.5), p95: pct(late, 0.95), max: pct(late, 1) },
    };
    const h = await health();
    out.afterWave = { rssMB: h.rss, awake: h.awake, msPerTick: h.msPerTick, msMax: h.msMax };
    await saved();
    fs.writeFileSync(KEYS, JSON.stringify(people));
    await stop();
    out.startMs = await start();
  }
  await sleep(1500);
  const h0 = await health();
  out.asleep = {
    rssMB: h0.rss,
    things: h0.things,
    awake: h0.awake,
    moving: h0.moving,
    fileMB: +(h0.save.file / 1048576).toFixed(1),
  };
  // the chats of the awake worlds come from one corner of the land and keep playing; the pages look at their worlds
  const mid = people[Math.floor(people.length / 2)],
    near = people
      .slice()
      .sort((a, b) => Math.hypot(a.x - mid.x, a.z - mid.z) - Math.hypot(b.x - mid.x, b.z - mid.z))
      .slice(0, AWAKE);
  let go = true,
    bytes = 0;
  const live = [],
    errors = [];
  const chat = async (p, i) => {
      while (go) {
        const r = await ask(100 + i, `/w/${p.key}/look`);
        if (r.s !== 200) errors.push('look ' + r.s);
        for (let k = 0; k < 20 && go; k++) await sleep(1000);
      }
    },
    page = async (i) => {
      const p = near[i % near.length],
        q = `x=${p.x}&z=${p.z}&r=54`;
      let seq = 0;
      await ask(200 + i, '/api/world/map?' + q);
      while (go) {
        const r = await ask(200 + i, `/api/world/live?since=${seq}&${q}`);
        if (r.s !== 200) errors.push('live ' + r.s);
        else {
          seq = r.j().seq;
          live.push(r.ms);
          bytes += r.b.length;
        }
        await sleep(380);
      }
    };
  const all = [...near.map(chat), ...Array.from({ length: VIEWERS }, (_, i) => page(i))];
  await sleep(8000);
  live.length = 0;
  bytes = 0;
  const a = await health();
  let max = 0,
    hold = 0,
    saveMs = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < SECONDS * 1000) {
    await sleep(1000);
    const h = await health();
    max = Math.max(max, h.msLate);
    hold = Math.max(hold, h.save.hold);
    saveMs = Math.max(saveMs, h.save.ms);
  }
  const b = await health();
  out.busy = {
    awake: b.awake,
    moving: b.moving,
    msPerTick: +((b.stepMs - a.stepMs) / (b.tick - a.tick)).toFixed(1),
    msSlowestTick: max,
    ticksPerSecond: +(((b.tick - a.tick) / (Date.now() - t0)) * 1000).toFixed(2),
    rssMB: b.rss,
    liveMs: { median: pct(live, 0.5), p95: pct(live, 0.95), max: pct(live, 1) },
    liveKB: +(bytes / live.length / 1024).toFixed(1),
    errors: errors.length,
    serverErrors: b.errors,
  };
  out.save = { ms: saveMs, longestHoldMs: hold, bytes: b.save.bytes, records: b.save.n };
  // what a new page loads: its files, the first live and the plots around a player in the middle of the crowd, the looks of the things there
  const parts = {};
  const first = await ask(1, '/world/index.html');
  for (const f of [
    'index.html',
    'app.css',
    'three.min.js',
    ...[...first.b.toString().matchAll(/modulepreload" href="([^"]+)"/g)].map((m) => m[1]),
  ])
    parts[f] = (await ask(1, '/world/' + f)).b;
  const q = `x=${near[0].x}&z=${near[0].z}&r=54`;
  parts.live = (await ask(1, '/api/world/live?since=0&' + q)).b;
  const m = await ask(1, '/api/world/map?' + q);
  parts.map = m.b;
  const need = new Set(
    m
      .j()
      .plots.flatMap((g) => g.still.map((u) => u[5]))
      .concat(JSON.parse(parts.live).u.map((u) => u[5])),
  );
  parts.defs = (await ask(1, '/api/world/defs?l=' + [...need].slice(0, 400).join(','))).b;
  parts.list = (await ask(1, '/api/world/list?' + q)).b;
  const sum = (f) => Object.values(parts).reduce((n, s) => n + f(s), 0);
  out.firstLoad = {
    raw: mb(sum((s) => s.length)),
    gzip: mb(sum((s) => zlib.gzipSync(s).length)),
    kb: Object.fromEntries(Object.entries(parts).map(([k, s]) => [k, Math.round(s.length / 1024)])),
  };
  const look = await ask(100, `/w/${near[0].key}/look`),
    find = await ask(100, `/w/${near[0].key}/worlds?find=crowd%2049`);
  out.lists = {
    lookKB: +(look.b.length / 1024).toFixed(1),
    lookMs: Math.round(look.ms),
    findKB: +(find.b.length / 1024).toFixed(1),
    findMs: Math.round(find.ms),
  };
  go = false;
  await Promise.all(all);
  console.log(JSON.stringify(out, null, 1));
  const bad = log.split('\n').filter((s) => /^(step|route|save|sweep|store)/.test(s));
  if (bad.length) console.log('server log:', bad.slice(0, 5).join('\n'));
  if (!process.env.STAY) {
    await stop();
    if (!process.env.KEEP) {
      await sleep(300);
      fs.rmSync(dir, { recursive: true, force: true });
    }
    process.exit(0);
  }
  console.log('the server stays on', PORT);
})().catch((e) => {
  console.log(e.stack, log.slice(-800));
  if (srv) srv.kill();
  process.exit(1);
});
