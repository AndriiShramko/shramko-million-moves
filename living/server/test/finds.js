// A checked answer stands in the world as a thing. node test/finds.js : the laws, then a server that is started for it
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { spawn } = require('child_process');
const { World } = require('../world.js'),
  { looks, L } = require('../laws.js'),
  { Finds, DRAW, code } = require('../finds.js'),
  { Tasks, TASKS } = require('../tasks.js'),
  C = require('../checks.js'),
  F = require('./answers.json');

// answers of every problem: real ones from the lists where we have them, honest small ones of our own for the rest
const ball = (n) =>
  Array.from({ length: n }, (_, i) => {
    const y = 1 - (2 * i + 1) / n,
      r = Math.sqrt(1 - y * y),
      a = i * Math.PI * (3 - Math.sqrt(5));
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
// the charges push each other a little further apart
const push = (l, times, step) => {
  let q = l.map((e) => e.slice());
  for (let t = 0; t < times; t++) {
    q = q.map((a, i) => {
      const f = [0, 0, 0];
      q.forEach((b, j) => {
        if (i === j) return;
        const d = [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
          r = Math.hypot(...d) ** 3;
        for (let k = 0; k < 3; k++) f[k] += d[k] / r;
      });
      const v = a.map((x, k) => x + f[k] * step),
        m = Math.hypot(...v);
      return v.map((x) => x / m);
    });
  }
  return q;
};
const ico = () => {
  const g = (1 + Math.sqrt(5)) / 2,
    l = [[0, 0, 0]];
  for (const a of [-1, 1]) for (const b of [-g, g]) l.push([0, a, b], [a, b, 0], [b, 0, a]);
  const k = 1.0846 / Math.hypot(1, g);
  return l.map((e) => e.map((v) => v * k));
};
const batcher = (n) => {
  const out = [],
    t = Math.ceil(Math.log2(n));
  for (let p = 2 ** (t - 1); p > 0; p = Math.floor(p / 2)) {
    let q = 2 ** (t - 1),
      r = 0,
      d = p;
    while (d > 0) {
      for (let i = 0; i < n - d; i++) if ((i & p) === r) out.push([i, i + d]);
      d = q - p;
      q = Math.floor(q / 2);
      r = p;
      if (q < p) break;
    }
  }
  return out;
};
const snake = (n) => {
  const seen = new Set([0]),
    p = [0];
  for (;;) {
    const e = p[p.length - 1];
    let to = -1;
    for (let k = 0; k < n && to < 0; k++) {
      const c = e ^ (1 << k);
      if (seen.has(c)) continue;
      let touch = 0;
      for (let j = 0; j < n; j++) if (seen.has(c ^ (1 << j))) touch++;
      if (touch === 1) to = c;
    }
    if (to < 0) return p;
    seen.add(to);
    p.push(to);
  }
};
const paley = () => {
  const q = 667 + 1,
    s = [];
  for (let i = 0; i < q; i++)
    s.push(Array.from({ length: q }, (_, j) => (((i & j).toString(2).split('1').length - 1) % 2 ? '-' : '+')).join(''));
  return s;
};
const samples = () => ({
  cellar: { n: 37, points: Array.from({ length: 37 }, (_, i) => [i % 7, Math.floor(i / 7)]) },
  labs: { s: F.labs['101'] },
  thomson: { points: ball(100) },
  argon: { points: ico() },
  fold: { id: 'S1-1', moves: F.hp['S1-1'] },
  snake: { n: 9, path: snake(9) },
  kissing: { points: F.kissing593 },
  recipe: F.tensor333,
  sorting: { n: 17, comparators: batcher(17) },
  season: { games: F.nl16.games },
  ramsey: { r: 3, s: 13, rows: F.ramsey313 },
  hadamard: { rows: paley() },
  'enigma-claim': {
    message: 'MVUEH',
    key: { reflector: 'B', wheels: [2, 5, 3], rings: 'AAA', start: 'AAA', plugs: ['AC'] },
  },
});
const world = () => {
  let clock = 1.9e12;
  const w = new World({ now: () => clock }),
    A = w.join({ name: 'Anna' }),
    B = w.join({ name: 'Boris' }),
    tasks = new Tasks(),
    stirred = [],
    f = new Finds({
      W: () => w,
      TASKS,
      now: () => clock,
      redraw: (m) => stirred.push(m.id),
      make: (p, c, o) => w.make(p, c, o),
    });
  return {
    w,
    A,
    B,
    f,
    stirred,
    say: (p, id, b) => {
      const r = tasks.solve(p, id, b);
      assert(!r.error, r.error);
      if (r.first) f.outdone(p, r);
      return [r, f.saw(p, id, b, r)];
    },
    tick: (ms) => {
      clock += ms;
    },
  };
};

module.exports.samples = samples;
module.exports.pure = async (test) => {
  await test('answers: every problem that arithmetic checks draws its answer, whole, no wider than ten steps and no higher than ten', () => {
    const l = Object.entries(TASKS)
        .filter(([, T]) => T.judge === 'number' || T.judge === 'claim')
        .map(([id]) => id),
      S = samples();
    assert.deepEqual(Object.keys(DRAW).sort(), l.sort());
    const f = new Finds({ W: () => null, TASKS });
    for (const id of l) {
      const r = id === 'hadamard' || id === 'enigma-claim' ? {} : TASKS[id].check(S[id]);
      assert(!r.error, id + ': ' + r.error);
      const b = f.boxes(id, S[id], r);
      assert(b && b.length > 8, id + ' draws nothing');
      let x = 0,
        y = 0;
      for (const e of b) {
        x = Math.max(x, Math.abs(e[0]) + e[3] / 2, Math.abs(e[2]) + e[5] / 2);
        y = Math.max(y, e[1] + e[4]);
      }
      assert(x <= 5.4 && y <= 10.4, `${id} is ${x} wide and ${y} high`);
      const seen = looks(b.slice(0, L.BOXES));
      assert.equal(seen.length, Math.min(b.length, L.BOXES));
      assert(!seen.cut, id + ' is cut');
      assert(code(TASKS[id].title, b, [0, 0]).length < L.CODE, id + ' is too long for a move');
    }
    // two answers draw two things: it is drawn from the answer and is no picture of the problem
    const a = f.boxes('fold', S.fold, {}),
      q = f.boxes('fold', { id: 'S1-1', moves: 'R'.repeat(19) }, {});
    assert.notDeepEqual(a, q);
  });
  await test('answers: from 0.9 of the best known on it may stand, it is an ordinary move, and what the page shows by itself is none', () => {
    const { w, A, f, say } = world(),
      [r, k] = say(A, 'thomson', { points: ball(100) });
    assert(r.share > 0.9 && r.share < 1);
    assert.deepEqual(k, { ask: 1 });
    assert.equal(w.mine(A.id).length, 0, 'nobody said yes yet');
    const e = f.put(A, 'thomson');
    assert(e.move, e.error);
    assert.equal(e.move.find, 'thomson');
    assert.equal(w.mine(A.id)[0], e.move);
    assert.equal(e.move.cost, 0);
    assert.deepEqual(f.facts(e.move), {
      task: 'thomson',
      n: 100,
      share: Math.floor(r.share * 1000) / 10,
      at: w.now(),
      until: undefined,
      top: 1,
      sure: undefined,
    });
    assert.equal(
      say(A, 'cellar', { n: 37, points: samples().cellar.points })[1],
      null,
      'plain rows are no answer to put up',
    );
    assert(f.put(A, 'cellar').error);
    assert(f.put(A, 'nothing').error);
    // the spot is free: nothing of theirs stands in it, and the middle stays open
    const u = [...e.move.us][0],
      h = w.home(A);
    assert(Math.max(Math.abs(u.x - h[0]) - u.T.ex, Math.abs(u.z - h[1]) - u.T.ez) >= 1, 'it stands on the middle');
    const s = say(A, 'fold', samples().fold);
    assert(s[1].ask);
    const g = f.put(A, 'fold').move,
      v = [...g.us][0];
    assert(
      Math.abs(u.x - v.x) >= u.T.ex + v.T.ex || Math.abs(u.z - v.z) >= u.T.ez + v.T.ez,
      'two answers stand in each other',
    );
    f.no(A, 'argon');
    w.leave(A.id);
    w.folk.gone(A);
  });
  await test('answers: a better one of the same player builds it anew at the same spot, a worse one and the same one change nothing', () => {
    const { w, A, f, say } = world();
    say(A, 'thomson', { points: ball(100) });
    const m = f.put(A, 'thomson').move,
      u = [...m.us][0];
    u.x += 3;
    const at = [u.x, u.z],
      n = w.mine(A.id).length;
    assert.equal(say(A, 'thomson', { points: ball(100) })[1], null);
    assert.equal(f.stands(A, 'thomson'), m);
    const [r, k] = say(A, 'thomson', { points: push(ball(100), 60, 0.0015) });
    assert.deepEqual(k, { anew: 1 });
    const q = f.stands(A, 'thomson'),
      v = [...q.us][0];
    assert.notEqual(q, m);
    assert.equal(w.mine(A.id).length, n);
    assert(Math.abs(v.x - at[0]) < 0.02 && Math.abs(v.z - at[1]) < 0.02, 'it has jumped');
    assert.equal(f.facts(q).share, Math.floor(r.share * 1000) / 10);
    assert(r.share > 0.9999 * 0.99);
  });
  await test('answers: when somebody else does better the thing stays and says until when it was the best; whoever said no is not asked again', () => {
    const { w, A, B, f, say, tick, stirred } = world();
    say(A, 'thomson', { points: ball(100) });
    const m = f.put(A, 'thomson').move;
    tick(3 * 864e5);
    stirred.length = 0;
    const at = w.now();
    assert(say(B, 'thomson', { points: push(ball(100), 60, 0.0015) })[1].ask);
    assert.equal(f.facts(m).until, at);
    assert.equal(f.facts(m).top, undefined);
    assert.deepEqual(stirred, [m.id]);
    assert(w.moves.has(m.id));
    tick(864e5);
    say(B, 'thomson', { points: push(ball(100), 200, 0.0015) });
    assert.equal(f.facts(m).until, at, 'the day has moved');
    f.no(B, 'thomson');
    assert.equal(say(B, 'thomson', { points: push(ball(100), 400, 0.0015) })[1], null);
    assert(f.put(B, 'thomson').move, 'they may still want it later');
  });
  await test('answers: no free spot is said in plain words, a field makes room, and a checked result on a problem of people may light a lantern', () => {
    const { w, A, f, say } = world();
    say(A, 'fold', samples().fold);
    const wall = w.make(A, "({name:'Full',build:[{wall:'light',from:[-14,-14],to:[14,14],fill:true,gap:[0,0,2]}]})");
    assert(wall.move, wall.error);
    const e = f.put(A, 'fold');
    assert(e.full && /no free spot of \d+ by \d+ steps/.test(e.error), e.error || 'it stands in the walls');
    const g = w.grow(A, {});
    const r = f.put(A, 'fold');
    assert(r.move, r.error);
    assert.equal(r.field, g.no);
    assert.equal(r.move.fd, g.id);
    assert.match(f.put(A, 'fold', { field: 9 }).error || '', /^$/, 'it stands already and is built where it stands');
    assert.deepEqual(f.lit(A, { id: 'r12', title: 'Which streets have no kerb ramps', did: 'Looked at 40 photos' }), {
      ask: 1,
    });
    const l = f.put(A, 'r12', { field: g.no });
    assert(l.move, l.error);
    assert.deepEqual(f.facts(l.move), {
      problem: 'r12',
      title: 'Which streets have no kerb ramps',
      did: 'Looked at 40 photos',
      at: w.now(),
    });
    assert.equal(f.lit(A, { id: '../x', title: 'a' }), null);
  });
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports.server = async (test) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-finds-')),
    PORT = 28100 + Math.floor(Math.random() * 900),
    base = 'http://localhost:' + PORT;
  let srv = null,
    log = '';
  const start = async () => {
    srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
      env: Object.assign({}, process.env, { PORT: String(PORT), DATA_DIR: dir, PUBLIC_URL: base }),
    });
    srv.stdout.on('data', (d) => {
      log += d;
    });
    srv.stderr.on('data', (d) => {
      log += d;
    });
    for (let i = 0; i < 200; i++) {
      await sleep(100);
      try {
        if ((await fetch(base + '/api/world/health')).ok) return;
      } catch (e) {
        /* not yet */
      }
    }
    throw new Error('the server did not start: ' + log.slice(-800));
  };
  const stop = async () => {
    const s = srv;
    if (!s) return;
    srv = null;
    if (s.exitCode !== null) throw new Error('the server had ended by itself: ' + log.slice(-1500));
    const end = new Promise((r) => s.once('exit', r));
    s.kill('SIGTERM');
    const t = setTimeout(() => s.kill('SIGKILL'), 4000);
    await end;
    clearTimeout(t);
  };
  const q = async (u, b) => {
      const r = await fetch(
        base + u,
        b === undefined ? {} : { method: 'POST', body: typeof b === 'string' ? b : JSON.stringify(b) },
      );
      return await r.text();
    },
    join = async (name) => JSON.parse(await q('/api/world/join', { name })).key;
  const W = (k, u, b) => q('/w/' + k + '/' + u, b),
    moves = async (k) => {
      const l = /middle (\d+),(\d+)/.exec(await W(k, 'look')),
        c = JSON.parse(await q(`/api/world/map?x=${l[1]}&z=${l[2]}&d=40`));
      return c;
    };
  try {
    await test('answers on a server: one question after the answer, one word puts it up, the page gets what it needs, and a restart keeps it', async () => {
      await start();
      const a = await join('Anna'),
        b = await join('Boris'),
        one = { points: ball(100) };
      const t = await W(a, 'solve/thomson', one);
      assert.match(t, /ONE QUESTION/);
      assert.match(t, /This is your answer\. Shall it stand in your world, on the new field\?/);
      assert.equal((t.match(/ONE THING|ONE QUESTION/gi) || []).length, 1, 'two questions at once: ' + t);
      assert(!/THEIR PART IS DONE/.test(t));
      const at = /POST \S+(\/find\/thomson\/2)/.exec(t);
      assert(at, t);
      const y = await W(a, at[1].slice(1), '');
      assert.match(y, /^DONE\. "Charges on a ball" stands in their world now as move m\d+, on field 2/);
      assert.match(await W(a, 'find'), /it stands as move m\d+/);
      const c = JSON.stringify(await moves(a));
      assert.match(c, /"find":\{"task":"thomson","n":100,"share":9\d\.\d/);
      const g = await W(b, 'solve/thomson', { points: push(ball(100), 60, 0.0015) });
      assert.match(g, /ONE QUESTION/);
      assert.match(await W(b, 'find/thomson/no', ''), /stays out of their world/);
      assert(!/ONE QUESTION/.test(await W(b, 'solve/thomson', { points: push(ball(100), 90, 0.0015) })));
      assert.match(await W(a, 'look'), /Your answer stays where it stands in your world/);
      assert.match(JSON.stringify(await moves(a)), /"until":\d+/);
      const n = await W(a, 'solve/thomson', { points: push(ball(100), 300, 0.0015) });
      assert.match(n, /built anew from this better answer/);
      assert.match(n, /THEIR PART IS DONE/);
      // taken away and brought back it is still the answer; with a code of one's own it is an ordinary thing
      const id = () => W(a, 'find').then((s) => (/move (m\d+)/.exec(s) || [])[1]);
      const m = await id();
      await W(a, 'remove/' + m, '');
      assert.equal(await id(), undefined);
      await W(a, 'back/' + m, '');
      assert.equal(await id(), m);
      await sleep(5600);
      await stop();
      await start();
      assert.equal(await id(), m, 'the restart has lost the mark');
      assert.match(JSON.stringify(await moves(a)), /"find":\{"task":"thomson"/);
      await W(a, 'make/' + m, "({name:'My ball',things:{ball:{look:[[0,0,0,1,1,1,'#ff0000']]}}})");
      assert.equal(await id(), undefined);
      assert(!/"find":/.test(JSON.stringify(await moves(a))));
      await stop();
    });
  } finally {
    try {
      await stop();
    } catch (e) {
      /* the check above has said it */
    }
    await sleep(200);
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch (e) {
      /* a temporary folder may stay */
    }
  }
};
void C;

if (require.main === module)
  (async () => {
    await require('../cage.js').ready();
    let bad = 0;
    const only = process.argv[2] || '',
      test = async (name, f) => {
        if (only && !name.includes(only)) return;
        const t = Date.now();
        try {
          await f();
          console.log('ok  ', name, Date.now() - t, 'ms');
        } catch (e) {
          bad++;
          console.log('FAIL', name, '\n    ', String((e && e.stack) || e).slice(0, 1600));
        }
      };
    await module.exports.pure(test);
    await module.exports.server(test);
    console.log(bad ? `${bad} FAILED` : 'all checks passed');
    process.exit(bad ? 1 : 0);
  })();
