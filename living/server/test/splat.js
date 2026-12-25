// Real places in an inner world: which links are taken, what the page of the owner may say about the ground, and what things and people do with it; how the
// page reads the files of a scene, good and broken ones. pure(test) needs no server; the rest goes over HTTP with a server of its own.
// Alone: node test/splat.js
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { spawn } = require('child_process');
const Splat = require('../splat.js'),
  Heights = require('../../client/heights.js'),
  { Spaces } = require('../spaces.js'),
  { ready } = require('../cage.js'),
  { shot } = require('../photo.js'),
  { Browser } = require('./entry.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LINK = 'https://superspl.at/scene/70b50d42',
  MOVE = `({ name: 'Old town', splat: { url: '${LINK}', name: 'Square', by: 'Ann <b>', licence: 'CC BY' } })`,
  BOX = "({ name: 'Box', things: { box: { name: 'Box', at: [5, 5], up: 1, look: [[0,0,0, 1,1,1, '#ffffff']] } } })";

// a street at height 3, and a house on it, 10 high, from 8 to 16 steps east of the middle
function ground(x, z, more) {
  const n = 40,
    h = [],
    open = [];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const roof = i >= 28 && i < 36 && j >= 10 && j < 30;
      h.push(roof ? 130 : 30);
      open.push(roof ? 0 : 1);
    }
  return { x: x - 20, z: z - 20, step: 1, n, k: n, h, open: open.join(''), start: [x - 10, z + 10, 90], ...more };
}
const made = (w, p, code, o) => {
  const r = w.make(p, code, o);
  assert(!r.error, r.error);
  return r.move;
};
function game() {
  const s = new Spaces({ now: () => 1e12 }),
    A = s.common.join({ name: 'Anna' }),
    w = s.move(A, A.id);
  return { s, A, w, at: w.home(A), hero: w.body(A) };
}

async function pure(test) {
  await ready();
  await test('splat: only the link of a scene on SuperSplat is taken, whoever sends another one reads the four steps', () => {
    for (const l of [
      LINK,
      'superspl.at/scene/70B50D42/',
      'https://superspl.at/scene/70b50d42?budget=8&stochastic#x',
      'https://www.superspl.at/s?id=70b50d42',
      'https://superspl.at/view?id=70b50d42&x=1',
      ' 70b50d42 ',
    ])
      assert.equal(Splat.sceneOf(l), '70b50d42', l);
    for (const l of [
      '',
      null,
      {},
      'https://evil.example/scene/70b50d42',
      'https://superspl.at.evil.example/scene/70b50d42',
      'https://superspl.at@evil.example/scene/70b50d42',
      'https://user:pw@superspl.at/scene/70b50d42',
      'https://superspl.at:8443/scene/70b50d42',
      'file://superspl.at/scene/70b50d42',
      'https://superspl.at/scene/../70b50d42',
      'https://superspl.at/scene/xyz',
      'https://superspl.at/scene/12345',
      'https://superspl.at/scene/' + 'a'.repeat(33),
      'https://superspl.at/scene/70b50d42/v1/x',
      'x'.repeat(9999),
    ]) {
      assert.equal(Splat.sceneOf(l), '', String(l).slice(0, 80));
      const r = Splat.read({ url: l }, [0, 0]);
      assert(!r.splat && /1\. make a free account.*4\. copy the link/.test(r.notes[0]), String(l).slice(0, 80));
    }
    const { splat } = Splat.read({ url: LINK, at: [9e9, 'x'], up: 1e9, turn: -90, size: 0, name: 'a\nb' }, [100, 200]);
    assert.deepEqual([splat.at, splat.up, splat.turn, splat.size], [[4000, 200], 200, 270, 0.02]);
    assert(!/\n/.test(splat.name));
    const again = Splat.read({ url: LINK, at: [9e9, 'x'], up: 1e9, turn: -90, size: 0, name: 'other' }, [100, 200]);
    assert.equal(again.splat.sig, splat.sig, 'a new name moves no wall');
    assert.notEqual(Splat.read({ url: LINK, up: 1 }, [0, 0]).splat.sig, Splat.read({ url: LINK }, [0, 0]).splat.sig);
  });

  await test('splat: it stands only in an inner world, the newest one counts, a town may stand beside it, and it goes with its move', () => {
    const { s, A, w } = game(),
      out = s.common.make(A, MOVE);
    assert.match(out.error || '', /nothing in it/, 'a real place stands on the common land');
    assert.match(w.make(A, "({ name: 'x', splat: { url: 'https://evil.example/a' } })").error, /four steps/);
    const a = made(w, A, MOVE);
    assert.equal(Splat.shown(w).id, '70b50d42');
    assert.equal(Splat.shown(w).maker, 'Anna');
    const b = made(
      w,
      A,
      `({ name: 'Two', splat: '0230d903', town: { houses: [[9, 'brick', '#aabbcc', [0,0, 9,0, 9,9]]] } })`,
      { at: 2e12 },
    );
    assert.equal(Splat.shown(w).id, '0230d903');
    assert(b.town, 'a town and a real place at once');
    w.remove(b.id);
    assert.equal(Splat.shown(w).m, a.id);
    w.remove(a.id);
    assert.equal(Splat.shown(w), undefined);
  });

  await test('splat: heights are taken only as a whole and only for the scene that stands there now', () => {
    const { A, w, at } = game();
    assert.equal(Splat.measured(w, ground(...at)), 'none');
    const m = made(w, A, MOVE),
      good = ground(...at, { m: m.id, sig: m.splat.sig });
    for (const [bad, why] of [
      [{ sig: 'x' }, 'old'],
      [{ m: 'm999' }, 'old'],
      [{ n: 129 }, 'size'],
      [{ n: 1.5 }, 'size'],
      [{ step: 0 }, 'place'],
      [{ step: 1e9 }, 'place'],
      [{ x: at[0] - 5000 }, 'place'],
      [{ x: '5' }, 'place'],
      [{ h: good.h.slice(1) }, 'heights'],
      [{ h: good.h.map((v, i) => (i ? v : 1.5)) }, 'heights'],
      [{ h: good.h.map((v, i) => (i ? v : 2001)) }, 'heights'],
      [{ h: good.h.map((v, i) => (i ? v : null)) }, 'heights'],
      [{ h: 'x'.repeat(1600) }, 'heights'],
      [{ open: good.open.slice(1) + 'x' }, 'open'],
      [{ open: good.open + '1' }, 'open'],
      [{ start: [1, 2, 3] }, 'start'],
      [{ start: [at[0], at[1]] }, 'start'],
    ])
      assert.equal(Splat.measured(w, { ...good, ...bad }), why, JSON.stringify(bad).slice(0, 80));
    assert.equal(w.scan.g, null, 'a bad one has left something behind');
    assert.equal(Splat.measured(w, good), '');
    // a new name keeps them, another place forgets them
    const n = made(w, A, MOVE.replace('Square', 'Old square'), { replace: m.id });
    assert(w.scan.m === n && w.scan.g, 'a new name has forgotten the heights');
    made(w, A, MOVE.replace("name: 'Square'", 'up: 2'), { replace: n.id });
    assert.equal(w.scan.g, null, 'heights of another place are still used');
  });

  await test('splat: things and people use the ground: how high, where one walks, where one arrives, and what the AI reads', () => {
    const { s, A, w, at, hero } = game(),
      m = made(w, A, MOVE);
    assert.match(Splat.words(w), /not known yet/);
    assert.equal(Splat.measured(w, ground(...at, { m: m.id, sig: m.splat.sig })), '');
    assert.deepEqual(
      [Math.round(hero.x), Math.round(hero.z)],
      [at[0] - 10, at[1] + 10],
      'arrives where the scene begins',
    );
    assert.equal(Splat.rise(w, at[0], at[1]), 3);
    assert.equal(Splat.rise(w, at[0] + 12, at[1]), 13);
    assert.equal(Splat.rise(w, at[0] + 7.9, at[1]), 3, 'the roof pulls the street up');
    assert.equal(Splat.rise(w, at[0], at[1], 1), 0, 'the other levels are where they were');
    assert.equal(Splat.rise(w, at[0] + 500, at[1]), 0);
    // from one side of the house to the other: around it, never through it
    Object.assign(hero, { x: at[0] + 4.5, z: at[1] + 0.5, path: null });
    hero.queue = [{ k: 'go', at: [at[0] + 18.5, at[1] + 0.5, 0], id: 0 }];
    let through = 0;
    for (let i = 0; i < 400 && Math.hypot(hero.x - at[0] - 18.5, hero.z - at[1] - 0.5) > 1; i++) {
      s.step();
      if (Splat.shut(w, hero.x, hero.z)) through++;
    }
    assert.equal(through, 0, 'a person has walked through a house');
    assert(Math.hypot(hero.x - at[0] - 18.5, hero.z - at[1] - 0.5) <= 1, 'the way around the house was not found');
    const text = Splat.words(w);
    assert.match(text, /"Square"/);
    assert.match(text, /Open and flat[^:]*: -?\d+,-?\d+ at height 3\.0/);
    assert.match(text, /Roofs[^:]*: 1\d,-?\d+ at height 13\.0/);
    assert(text.length < 1500, 'few words: ' + text.length);
    assert.match(Splat.spot(w, at[0] + 12, at[1]), /13\.0 high there, a roof/);
    // a picture is higher where a house stands
    made(w, A, BOX);
    const flat = shot(w, 0, { x: at[0], z: at[1], r: 6 }),
      house = shot(w, 0, { x: at[0] + 12, z: at[1], r: 6 });
    assert(house.h > flat.h, 'the photo does not know the roof');
  });

  await test('splat: what a car or a drone of a player is on, is counted from the street, not from height 0', () => {
    const { A, w, at } = game(),
      m = made(w, A, MOVE);
    assert.equal(Splat.measured(w, ground(...at, { m: m.id, sig: m.splat.sig, h: Array(1600).fill(130) })), '');
    const close = (a, b) => a.forEach((v, i) => assert(Math.abs(v - b[i]) < 1e-6, a + ' is not ' + b));
    close(Splat.storey(w, at[0], 13, at[1]), [0, 0]);
    close(Splat.storey(w, at[0], 15.5, at[1]), [0, 2.5]);
    close(Splat.storey(w, at[0], 26, at[1]), [2, 2]);
    close(Splat.storey(w, at[0] + 300, 13, at[1]), [1, 1]);
  });

  await test('splat: the heights lie in the save in few signs, and a spoiled row is forgotten', () => {
    const { A, w, at } = game(),
      m = made(w, A, MOVE);
    Splat.measured(w, ground(...at, { m: m.id, sig: m.splat.sig }));
    const row = JSON.parse(JSON.stringify(Splat.kept(m)));
    assert(row[1].length < 4000, 'long: ' + row[1].length);
    assert.deepEqual(Splat.back(row).g, m.earth.g);
    for (const bad of [[], ['a'], ['a', 'zzzz'], ['a', row[1].slice(9)], 5, null])
      assert.equal(Splat.back(bad), undefined);
  });

  await test('splat: a world keeps the heights of one place only, however many have stood there', () => {
    const { s, A } = game(),
      w = s.move(A, A.id),
      [x, z] = w.home(A),
      all = [];
    for (let i = 0; i < 5; i++) {
      const m = made(w, A, `({ name: 'S${i}', splat: { url: '7000000${i}' } })`);
      assert.equal(Splat.measured(w, ground(x, z, { m: m.id, sig: m.splat.sig })), '');
      all.push(m);
    }
    assert.equal([...w.moves.values()].filter((m) => m.earth).length, 1);
    assert.equal(w.scan.m, all[4]);
    assert(w.scan.g);
  });

  await test('splat: a height between two squares is smooth on a slope', () => {
    const g = { x: 0, z: 0, step: 2, n: 2, k: 2, h: [0, 20, 0, 20], open: '1111' };
    assert.equal(Heights.wrong(g, 0, 0, 9, 9), '');
    assert.equal(Heights.rise(g, 2, 2), 1);
    assert.equal(Heights.rise(g, 1, 1), 0);
    assert.equal(Heights.rise(g, 5, 1), 0);
  });
  for (const f of ['splat-files', 'splat-ask'])
    if (fs.existsSync(path.join(__dirname, f + '.js'))) await require(`./${f}.js`).pure(test);
}

// the whole way over HTTP, from an old save: Anna has an inner world, Boris is somebody else
const ANNA = 'v1ZBrf1k62AdtHjn',
  BORIS = 'UOFymzeN5LzT2RqF';
async function server(test) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-splat-')),
    books = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-books-')),
    port = 29600 + Math.floor(Math.random() * 300),
    base = 'http://localhost:' + port;
  let srv = null,
    log = '';
  fs.copyFileSync(path.join(__dirname, 'saved-world.jsonl'), path.join(dir, 'world.jsonl'));
  const start = async () => {
    srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
      env: { ...process.env, PORT: String(port), DATA_DIR: dir, PUBLIC_URL: base, MEMO_SEC: '1', LIBRARY_DIR: books },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    for (const s of [srv.stdout, srv.stderr]) s.on('data', (d) => (log += d));
    for (let i = 0; i < 100; i++) {
      await sleep(100);
      const r = await new Browser(base).ask('/api/world/health').catch(() => null);
      if (r && r.s === 200) return;
    }
    throw new Error('the server did not start: ' + log.slice(-600));
  };
  const stop = () =>
    new Promise((ok) => {
      srv.once('exit', ok);
      srv.kill('SIGTERM');
    });
  const page = async (key) => {
    const b = new Browser(base);
    assert.equal((await b.go('move', { key })).s, 200);
    return b;
  };
  try {
    await start();
    await test('splat: over HTTP only the page of the owner says how high the ground is, everybody inside reads it, and it is there after a restart', async () => {
      const make = (await new Browser(base, 'curl/8').ask(`/w/${ANNA}/inside`, '')).t;
      assert.match(make, /DONE/);
      const r = await new Browser(base, 'curl/8').ask(`/w/${ANNA}/make`, MOVE);
      assert.match(r.t, /a real place stands here now/);
      const anna = await page(ANNA),
        boris = await page(BORIS),
        place = async () => (await anna.ask('/api/world/map?l=-1:0')).j.place,
        p = await place();
      assert.equal(p.splat.id, '70b50d42');
      assert.equal(p.splat.earth, null);
      const g = ground(p.start[0], p.start[1] - 3, { m: p.splat.m, sig: p.splat.sig });
      assert.equal((await boris.ask('/api/world/splat', g)).s, 403, 'a stranger has said how high it is');
      assert.equal((await new Browser(base).ask('/api/world/splat', g)).s, 403, 'somebody without a key');
      assert.equal((await anna.ask('/api/world/splat', g, { origin: 'https://evil.example' })).s, 403);
      assert.equal((await anna.ask('/api/world/splat', { ...g, h: [] })).s, 400);
      const ok = await anna.ask('/api/world/splat', g);
      assert.equal(ok.s, 200, ok.t);
      const tag = (await place()).splat.earth;
      assert.equal(tag, ok.j.earth);
      assert.match((await new Browser(base).ask(`/w/${ANNA}/look`)).t, /A REAL PLACE STANDS HERE.*at height 3\.0/);
      await sleep(6500);
      await stop();
      await start();
      const q = await place();
      assert.equal(q.splat.earth, tag, 'the heights are gone after a restart');
      const http = await fetch(`${base}/api/world/splat?v=${tag}`, { headers: { cookie: 'mm=' + anna.cookie } });
      assert.deepEqual((await http.json()).h, g.h);
    });
  } finally {
    if (srv && srv.exitCode === null) await stop();
    for (const d of [dir, books]) fs.rmSync(d, { recursive: true, force: true });
  }
}
module.exports = { pure, server };

if (require.main === module)
  (async () => {
    let bad = 0;
    const test = async (name, f) => {
      try {
        await f();
        console.log('ok  ', name);
      } catch (e) {
        bad++;
        console.log('FAIL', name, '\n', e.stack);
      }
    };
    await pure(test);
    await server(test);
    process.exit(bad ? 1 : 0);
  })();
