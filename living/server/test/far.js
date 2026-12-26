// Checks of the land without an edge: places for any number of players, old worlds, sleep, fair turns, small answers, search, the store.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  http = require('http'),
  crypto = require('crypto'),
  { spawn } = require('child_process');
const { freePort, answers } = require('./own-server.js');
const { World } = require('../world.js'),
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  run = (w, s) => {
    for (let i = 0; i < Math.round(s * 5); i++) w.step();
  };
const CAT =
  "({name:'Cat',things:{cat:{speed:3,look:[[0,0,0,.4,.4,.7,'#cc8844']],think(me,w,m){m.n=(m.n||0)+1;return{go:[me.home[0]+Math.cos(w.t/3)*9,me.home[1]+Math.sin(w.t/3)*9],label:'n'+m.n}}},house:{at:[5,5],look:[[0,0,0,2,2,2,'#aa3333']]}},build:[{floor:'#ccbb99',from:[-4,-4],to:[4,4],fill:true}]})";
const count = (u) => Number(String(u.label || 'n0').slice(1)),
  of = (w, p, k) => [...w.units.values()].find((u) => u.p === p.id && u.T.kind === k);

module.exports = async (test) => {
  await test('the 37th and the 2000th player get a world, the nearest free place first; the first 36 places are the old map', () => {
    const { plotXY, plotNo } = require('../cells.js');
    for (let n = 0; n < 6000; n++) {
      const [i, j] = plotXY(n);
      assert.equal(plotNo(i, j), n);
      if (n < 36) assert.deepEqual([i, j], [n % 6, Math.floor(n / 6)]);
      else {
        const s = Math.floor(Math.sqrt(n));
        assert.equal(Math.max(i, j), s, 'place ' + n + ' is not in its shell');
      }
    }
    const w = new World({}),
      l = [];
    for (let i = 0; i < 2000; i++) l.push(w.join({ name: 'P' + i }));
    assert(
      l.every((p) => p && p.plot >= 0),
      'somebody was refused',
    );
    assert.equal(new Set(l.map((p) => p.plot)).size, 2000, 'two players in one place');
    assert.equal(new Set(l.map((p) => w.home(p).join())).size, 2000);
    assert(
      l.slice(0, 32).every((p) => p.plot < 36),
      'the old map is not filled first',
    );
    assert(l[36].plot >= 36 && l[36].plot < 64, 'the 37th lives far away: ' + l[36].plot);
    assert(l[1999].plot < 45 * 45, 'the land has holes: ' + l[1999].plot);
    assert.equal(w.blocks.size, 0, 'empty worlds take memory');
    const A = l[40],
      n = A.plot;
    w.leave(A.id);
    w.folk.gone(A);
    assert.equal(w.join({ name: 'New' }).plot, n, 'a free place is not given again');
    const B = l[1999];
    assert(!w.make(B, CAT).error);
    assert(!w.hide(B, { x: w.home(B)[0] + 8, z: w.home(B)[1] + 8 }).error);
    run(w, 3);
    assert(count(of(w, B, 'cat')) > 2, 'nothing lives in the last world');
  });
  await test('a world without people sleeps, costs nothing and wakes where it was; clock values go on', () => {
    let clock = 1e12;
    const w = new World({ now: () => clock }),
      A = w.join({ name: 'Anna' }),
      B = w.join({ name: 'Boris' });
    assert(!w.make(A, CAT).error);
    const cat = of(w, A, 'cat'),
      at = () => [cat.x, cat.z, count(cat)].join();
    assert(!w.hide(A, { x: w.home(A)[0] + 9, z: w.home(A)[1] + 9 }).error);
    run(w, 20);
    assert(count(cat) > 10, 'it never lived');
    const worth = w.worth(A.treasure);
    run(w, 330);
    assert.equal(w.awake.size, 0, 'somebody is awake after five minutes');
    const was = at();
    run(w, 30);
    assert.equal(at(), was, 'it moves in its sleep');
    clock += 3600e3;
    assert(w.worth(A.treasure) > worth, 'the treasure slept too');
    // each of these wakes it: a page that looks, a visitor, the own chat
    w.watch(w.view(w.home(A)[0], w.home(A)[1], 48));
    run(w, 4);
    assert.notEqual(at(), was, 'a page that looks does not wake it');
    assert(Math.hypot(cat.x - +was.split(',')[0], cat.z - +was.split(',')[1]) < 14, 'it woke elsewhere');
    assert(count(cat) > +was.split(',')[2], 'it forgot everything');
    run(w, 30);
    const two = at();
    run(w, 5);
    assert.equal(at(), two, 'a page that went away keeps it awake');
    w.touch(B);
    w.jump(w.body(B), w.front(A));
    run(w, 4);
    assert.notEqual(at(), two, 'a visitor does not wake it');
    run(w, 330);
    const three = at();
    run(w, 5);
    assert.equal(at(), three);
    w.touch(A);
    run(w, 4);
    assert.notEqual(at(), three, 'the chat of the owner does not wake it');
  });
  await test('a thing that left a world with people stays awake where it stands, a world awake only through it wakes nobody more', () => {
    const w = new World({}),
      A = w.join({ name: 'Anna' }),
      l = Array.from({ length: 8 }, (_, i) => w.join({ name: 'N' + i })),
      [x, z] = w.home(A),
      B = l
        .slice()
        .sort(
          (p, q) => Math.hypot(w.home(p)[0] - x, w.home(p)[1] - z) - Math.hypot(w.home(q)[0] - x, w.home(q)[1] - z),
        )[0],
      [X, Z] = w.home(B);
    assert(!w.make(B, CAT).error);
    assert(
      !w.make(
        A,
        `({name:'Bird',things:{bird:{speed:8,flies:true,look:[[0,0,0,.4,.2,.4,'#ffffff']],think(){return{go:[${X},${Z}]}}}}})`,
      ).error,
    );
    w.touch(A);
    for (let i = 0; i < 380; i++) {
      if (i % 60 === 0) w.touch(A);
      run(w, 1);
    }
    const bird = of(w, A, 'bird'),
      n = count(of(w, B, 'cat'));
    assert(Math.hypot(bird.x - X, bird.z - Z) < 6, 'the bird did not arrive');
    run(w, 5);
    assert(count(of(w, B, 'cat')) > n, 'the guards sleep while a stranger is among them');
    const near = [...w.awake].length;
    assert(near <= 2, near + ' plots awake');
    run(w, 340);
    assert.equal(w.awake.size, 0, 'it never sleeps again');
  });
  await test('a heavy world does not starve a light one', () => {
    const light = (heavy) => {
      const w = new World({}),
        B = w.join({ name: 'Boris' });
      if (heavy)
        for (let k = 0; k < 3; k++) {
          const A = w.join({ name: 'Anna' + k }),
            r = w.make(
              A,
              "({name:'Heavy',things:{ox:{count:140,speed:1,look:[[0,0,0,1,1,1,'#333333']],think(me,w,m){let s=0;for(let i=0;i<9000;i++)s+=Math.sqrt(i);m.s=s;return{go:[me.x+Math.sin(w.t),me.z]}}}}})",
            );
          assert(!r.error, r.error);
        }
      assert(!w.make(B, CAT).error);
      run(w, 2);
      const cat = of(w, B, 'cat'),
        n = count(cat);
      let slow = 0;
      for (let i = 0; i < 150; i++) {
        const t = performance.now();
        w.step();
        slow = Math.max(slow, performance.now() - t);
      }
      return [count(cat) - n, slow];
    };
    const [alone] = light(false),
      [among, slow] = light(true);
    assert(alone > 20, 'alone it thinks ' + alone);
    assert(among >= alone * 0.7, `alone it thinks ${alone} times, among heavy worlds ${among}`);
    assert(slow < 700, 'a tick took ' + Math.round(slow) + ' ms');
  });
  await test('the page gets only what is near, however many worlds there are; a far world opens the same way', () => {
    const size = (n) => {
      const w = new World({}),
        l = [];
      for (let i = 0; i < n; i++) {
        const p = w.join({ name: 'P' + i });
        l.push(p);
        assert(!w.make(p, CAT.replace("'Cat'", `'Cat ${i}'`)).error);
      }
      const p = l[20],
        [x, z] = w.home(p),
        v = w.view(x, z, 54);
      run(w, 1);
      return { w, l, map: w.chart(v).length, live: w.frame(v, 0, p).length };
    };
    const a = size(60),
      b = size(700);
    assert(b.map < a.map * 1.6 && b.map < 60000, `the map: ${a.map} with 60 worlds, ${b.map} with 700`);
    assert(b.live < 30000, 'live ' + b.live);
    const far = b.l[699],
      [x, z] = b.w.home(far),
      m = JSON.parse(b.w.chart(b.w.view(x, z, 20))),
      g = m.plots.find((q) => q.p === far.id);
    assert(
      g && g.floor.length && g.still.length === 1 && m.players.some((p) => p.id === far.id),
      'the far world is empty',
    );
    assert(!m.plots.some((q) => q.p === b.l[0].id), 'it tells of worlds that are far');
    const same = JSON.parse(b.w.chart(b.w.view(x, z, 20), new Map([[g.k, g.cv]])));
    assert(same.plots.length === 1 && !same.plots[0].floor, 'what the page has is sent again');
    const f = JSON.parse(b.w.frame(b.w.view(x, z, 20), 0, b.l[0]));
    assert(
      f.u.some((u) => u[0] === b.w.body(b.l[0]).id),
      'the own person is lost from sight',
    );
    assert(f.u.length < 20);
  });
  await test('worlds are found by a part of the name, the lists stay short', () => {
    const w = new World({}),
      l = [];
    for (let i = 0; i < 400; i++) l.push(w.join({ name: 'Player ' + i }));
    w.make(l[333], "({name:'Laws',rules:{name:'Moon School',about:'we learn'}})");
    let r = w.search('moon', 10, 96, 96);
    assert.equal(r[0], l[333]);
    assert.equal(r.all, 1);
    r = w.search('player 39', 5, 96, 96);
    assert.equal(r.length, 5);
    assert.equal(r[0], l[39], 'the exact name is not first');
    assert.equal(r.all, 11);
    assert.equal(w.search('world' + (l[77].plot + 1), 5, 0, 0)[0], l[77]);
    assert.equal(w.search('nobody here', 5, 0, 0).length, 0);
    const [x, z] = w.home(l[200]),
      near = w.neighbours(l[200], x, z, 12);
    assert.equal(near.length, 12);
    assert(
      near.every((p) => Math.hypot(w.home(p)[0] - x, w.home(p)[1] - z) < 100),
      'neighbours are far',
    );
    const b = w.body(l[5]);
    w.jump(b, w.front(l[333]));
    b.queue.push({ k: 'go', at: [w.home(l[333])[0], w.home(l[333])[1] + 5], id: 0 });
    run(w, 8);
    assert.equal(w.popular(5)[0], l[333], 'a visited world is not in the list of the most visited');
    const q = w.list(w.view(x, z), '');
    assert(q.near.length <= 12 && q.top.length <= 12 && q.all === 400);
  });
  await test('a save that is cut in the middle loses nothing of the one before; the file does not grow without end', async () => {
    const { Store } = require('../store.js'),
      d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-store-')),
      f = path.join(d, 'w.jsonl'),
      val = (s, k) => JSON.stringify(s.get(k));
    let s = new Store(f).load();
    s.put('p:a', 1, () => '{"n":1}');
    s.put('p:b', 0, () => '{"n":"два"}');
    s.put('p:c', 2, () => '{"n":3}');
    await s.flush();
    s.put('p:a', 1, () => '{"n":10}');
    s.del('p:c');
    await s.flush();
    s.close();
    const good = fs.statSync(f).size;
    fs.appendFileSync(f, '{"k":"p:a","o":1,"v":{"n":666}}\n{"k":"p:b","o":0,"v":null}\n{"k":"p:x","o"');
    const say = console.log;
    console.log = () => {};
    try {
      s = new Store(f).load();
    } finally {
      console.log = say;
    }
    assert.deepEqual(
      [val(s, 'p:a'), val(s, 'p:b'), val(s, 'p:c'), val(s, 'p:x')],
      ['{"n":10}', '{"n":"два"}', 'null', 'null'],
    );
    assert.deepEqual(s.keys('p:'), ['p:b', 'p:a']);
    assert.equal(fs.statSync(f).size, good, 'the tail was not cut off');
    // what would stand there the same is not written again, and what never was there needs no line that it is gone
    s.put('p:a', 1, () => '{"n":10}');
    s.put('p:b', 0, () => '{"n":"дво"}');
    s.put('p:y', 0, () => null);
    await s.flush();
    assert.equal(s.last.n, 1, 'an equal line was written again');
    const size = s.end;
    s.put('p:b', 0, () => '{"n":"дво"}');
    await s.flush();
    assert.deepEqual([s.end, s.last.n], [size, 0], 'a save without a change makes the file longer');
    // the server is told to stop while a save is on its way: all of it is there at the next start
    const big = 'x'.repeat(200000);
    for (let i = 0; i < 40; i++) s.put('m:' + i, i, () => JSON.stringify({ i, big }));
    const p = s.flush();
    s.put('p:b', 0, () => '{"n":"last"}');
    s.close();
    await p;
    await sleep(300);
    s = new Store(f).load();
    assert.equal(s.keys('m:').length, 40);
    assert.equal(s.get('m:39').i, 39);
    assert.equal(val(s, 'p:b'), '{"n":"last"}');
    for (let r = 0; r < 6; r++) {
      for (let i = 0; i < 40; i++) s.put('m:' + i, i, () => JSON.stringify({ i: i + r, big }));
      await s.flush();
    }
    assert(s.packs >= 1, 'it was never packed');
    assert(s.end < 30e6, 'the file has ' + s.end);
    s.close();
    assert(fs.statSync(f).size < 30e6, 'the packed file did not take the place of the long one');
    s = new Store(f).load();
    for (let i = 0; i < 40; i++) assert.equal(s.get('m:' + i).i, i + 5);
    assert.equal(val(s, 'p:a'), '{"n":10}');
    s.close();
    fs.rmSync(d, { recursive: true, force: true });
  });

  // ---------- through the door: a world that was saved, and a wave of newcomers ----------
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-far-')),
    port = await freePort();
  let srv = null,
    log = '';
  const old = fs.readFileSync(path.join(__dirname, 'saved-world.jsonl'), 'utf8'),
    MINE = new Set([...old.matchAll(/^\{"k":"p:(p\d+)"/gm)].map((m) => m[1]));
  /* only the worlds of the players of the file: the characters of living/seed may be more or other ones now */ fs.writeFileSync(
    path.join(dir, 'world.jsonl'),
    old,
  );
  const req = (u, b, from, headers = {}) =>
    new Promise((ok, no) => {
      const r = http.request(
        {
          agent: false,
          host: '127.0.0.1',
          port,
          path: u,
          method: b === undefined ? 'GET' : 'POST',
          localAddress: from,
          headers,
        },
        (res) => {
          const l = [];
          res.on('data', (d) => l.push(d));
          res.on('end', () => {
            const t = Buffer.concat(l).toString('utf8');
            let j = null;
            try {
              j = JSON.parse(t);
            } catch (e) {
              void e;
            }
            ok({ s: res.statusCode, t, j });
          });
        },
      );
      r.on('error', no);
      r.end(b === undefined ? undefined : typeof b === 'string' ? b : JSON.stringify(b));
    });
  const start = async () => {
    srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
      env: Object.assign({}, process.env, {
        PORT: String(port),
        DATA_DIR: dir,
        PUBLIC_URL: 'http://127.0.0.1:' + port,
      }),
    });
    srv.stdout.on('data', (d) => {
      log += d;
    });
    srv.stderr.on('data', (d) => {
      log += d;
    });
    await answers('http://127.0.0.1:' + port, srv, () => log);
  };
  // made-up players of the fixture: their keys open nothing but this test
  const ANNA = 'v1ZBrf1k62AdtHjn',
    BORIS = 'UOFymzeN5LzT2RqF',
    CLARA = 'n8mfI6ohdFwIplPM',
    saved = async () => {
      const t = Date.now();
      while ((await req('/api/world/health')).j.save.at <= t) await sleep(200);
    };
  // every floor and wall of the old map with its cell, level and colour, and the sum of the same list from the server that saved the file
  const sheets = async () => {
    const m = (await req('/api/world/map?x=96&z=96&r=112')).j,
      f = [],
      k = [],
      put = (o, q, runs, lv, rest) => {
        for (let i = 0; i < runs.length; i += 2)
          for (let n = runs[i]; n < runs[i] + runs[i + 1]; n++)
            o.push([lv, q.x - 16 + (n & 31), q.z - 16 + (n >> 5), ...rest].join());
      },
      sum = (l) => crypto.createHash('sha1').update(l.sort().join('\n')).digest('hex').slice(0, 16);
    for (const q of m.plots) {
      if (!MINE.has(q.p)) continue;
      for (const [lv, c, r] of q.floor) put(f, q, r, lv, [c]);
      for (const [lv, kind, h, c, r] of q.cells) put(k, q, r, lv, [kind, h, c]);
    }
    return [f.length, sum(f), k.length, sum(k)];
  };
  const same = async () => {
    const me = async (k) => (await req('/api/world/me?k=' + k)).j,
      a = await me(ANNA),
      b = await me(BORIS),
      c = await me(CLARA);
    assert.deepEqual(
      [a.yard, b.yard, c.yard],
      [
        [112, 48],
        [48, 80],
        [144, 80],
      ],
      'the worlds moved',
    );
    assert(a.coins >= 10 && b.coins >= 10 && c.coins >= 10, 'the coins are gone');
    assert.deepEqual(
      [b.treasure.state, b.treasure.at, c.treasure.at],
      ['hidden', [103, 57, 0], [149, 86, 0]],
      'the treasures moved',
    );
    assert(b.treasure.in > 0, 'the treasure fell out of the box');
    const m = (await req('/api/world/map?x=112&z=48&r=10')).j,
      g = m.plots.find((q) => q.p === a.id);
    assert(g, 'the world of Anna is not there');
    assert.deepEqual(
      g.still.map((u) => [u[1] / 20, u[2] / 20]).sort(),
      [
        [103, 57],
        [116, 43],
        [121, 57],
      ],
      'the houses moved',
    );
    const sh = await sheets();
    assert.deepEqual(
      sh,
      [225, '02f57634f063c3ee', 7, '951c9e6e86f6fb81'],
      'floors and walls are other ones: ' + JSON.stringify(sh),
    );
    assert.equal(g.world.name, 'Anna land');
    assert.deepEqual(
      g.moves.map((q) => q.id),
      ['m59', 'm63', 'm64', 'm66'],
    );
  };
  await test('a saved world is read, every player and thing in the same place, and stays so', async () => {
    await start();
    await same();
    await saved();
    srv.kill('SIGTERM');
    await new Promise((r) => srv.once('exit', r));
    await start();
    await same();
  });
  await test('a word to the game writes one small row of the player, a letter is a row of its own, and both are there after a restart', async () => {
    const file = path.join(dir, 'world.jsonl'),
      look = () => req(`/w/${ANNA}/look`),
      A1 = MINE.values().next().value,
      since = (n) =>
        fs
          .readFileSync(file)
          .subarray(n)
          .toString('utf8')
          .split('\n')
          .map((s) => (/^\{"k":"([^"]+)"/.exec(s) || [])[1])
          .filter((k) => k && k.split(':')[1] === A1 && k[0] !== 'l' && k[0] !== 'd');
    await look();
    await saved();
    await look();
    await saved();
    let at = fs.statSync(file).size;
    await look();
    await saved();
    assert.deepEqual([...new Set(since(at))], ['o:' + A1], 'a look writes more than the small row');
    const box = async () => (await req('/api/world/me?k=' + ANNA)).j.inbox,
      had = (await box()).length;
    at = fs.statSync(file).size;
    const told = await req(`/w/${BORIS}/do?wait=1`, [{ tell: { to: 'Anna', text: 'Your bench is ready' } }]);
    assert.equal(told.s, 200, told.t);
    for (let i = 0; i < 30 && (await box()).length === had; i++) await sleep(200);
    const l = await box();
    assert.equal(l.length, had + 1, 'no letter came: ' + told.t.slice(0, 400));
    await saved();
    assert(!since(at).includes('p:' + A1), 'a letter writes the whole player: ' + since(at));
    assert.equal(since(at).filter((k) => k[0] === 'e').length, 1, 'more than the new letter was written: ' + since(at));
    srv.kill('SIGTERM');
    await new Promise((r) => srv.once('exit', r));
    await start();
    assert.deepEqual(await box(), l, 'the letters are other ones after a restart');
  });
  await test('the open list shows the moves that stand, without keys and without what a person said; what is taken away is gone from it', async () => {
    const all = async () => {
        let l = [],
          at = 0;
        for (;;) {
          const e = await req('/api/world/export?from=' + at);
          assert(!e.t.includes(ANNA), 'a key stands in the open list');
          if (!e.j.rows.length) return l;
          assert(e.j.next > at, 'the list does not go on');
          l = l.concat(e.j.rows);
          at = e.j.next;
        }
      },
      code = (n) => `({name:'Open ${n}',things:{box:{at:[-13,13],look:[[0,0,0,1,1,1,'#ddaa33']]}}})`,
      id = /as move (m\d+)/.exec((await req(`/w/${ANNA}/make?words=my%20secret%20sentence`, code(1))).t)[1],
      one = await all();
    assert(one.find((r) => r.id === id).code.includes('Open 1'));
    assert.equal(new Set(one.map((r) => r.id)).size, one.length, 'a move stands there twice');
    assert(one.every((r) => !('words' in r)) && !JSON.stringify(one).includes('my secret sentence'));
    const next = /as move (m\d+)/.exec((await req(`/w/${ANNA}/make?replace=${id}`, code(2))).t)[1],
      two = await all();
    assert(!JSON.stringify(two).includes('Open 1'), 'what was replaced is still open');
    assert(two.find((r) => r.id === next).code.includes('Open 2'));
    assert((await req(`/w/${ANNA}/remove/${next}`, '')).t.startsWith('DONE'));
    assert(!JSON.stringify(await all()).includes('Open 2'), 'what was taken away is still open');
  });
  await test('a save of another form stops the server, and nothing in it is touched', async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-form-')),
      f = path.join(d, 'world.jsonl'),
      t = old.replace(/"v":\{"v":3,/, '"v":{"v":2,');
    assert.notEqual(t, old);
    fs.writeFileSync(f, t);
    let said = '';
    const it = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
      env: Object.assign({}, process.env, { PORT: String(await freePort()), DATA_DIR: d }),
    });
    it.stderr.on('data', (b) => {
      said += b;
    });
    const code = await Promise.race([new Promise((r) => it.once('exit', r)), sleep(15000).then(() => 'it runs')]);
    it.kill();
    assert(code && code !== 'it runs', 'the server started with a save that it can not read');
    assert(/the save has the form 2, this server reads the form 3/.test(said), said.slice(0, 600));
    assert.equal(fs.readFileSync(f, 'utf8'), t);
    fs.rmSync(d, { recursive: true, force: true });
  });
  await test('a wave of 300 newcomers in a minute, each from an own address, is let in; the answers for a chat stay short', async () => {
    let bad = 0;
    await Promise.all(
      Array.from({ length: 300 }, (_, i) =>
        req('/api/world/join', { name: 'Wave ' + i }, `127.0.${1 + (i >> 7)}.${1 + (i & 127)}`).then((r) => {
          if (r.s !== 200) bad++;
        }),
      ),
    );
    assert.equal(bad, 0, bad + ' were refused');
    const l = await req(`/w/${ANNA}/look`);
    assert.equal(l.s, 200);
    assert(l.t.length < 9000, 'look has ' + l.t.length + ' letters');
    assert(/There are \d{3} worlds in all/.test(l.t), l.t.slice(-900));
    const f = await req(`/w/${ANNA}/worlds?find=wave%20299`);
    assert(/world\d+ "Wave 299"/.test(f.t) && f.t.length < 1200, f.t);
    const n = await req(`/w/${ANNA}/worlds?find=qqqq`);
    assert(/There is no world with the name/.test(n.t) && n.t.length < 3000, n.t);
    const all = await req(`/w/${ANNA}/worlds`);
    assert(all.t.length < 4000 && /NEAREST TO YOU/.test(all.t));
    const p = (await req('/api/world/list?find=wave%20299&x=96&z=96')).j;
    assert(p.all === 1 && p.found[0].by === 'Wave 299');
    const v = await req(`/w/${ANNA}/do?wait=1`, [{ visit: 'Wave 299' }]);
    assert(/in front of the world of "Wave 299"/.test(v.t), v.t);
    assert.equal((await req('/api/world/health')).j.errors, 0);
  });
  await test('a whole school behind one internet address comes in within an hour, and the first page says who may carry things off', async () => {
    const r = [];
    for (let i = 0; i < 60; i++) r.push(await req('/api/world/join', { name: 'Pupil ' + i }, '127.0.9.9'));
    assert.equal(r.filter((x) => x.s !== 200).length, 0, 'pupils were refused');
    assert.equal(require('../lands.js').DEF.take, 'all');
    const t = fs.readFileSync(path.join(__dirname, '..', 'path.js'), 'utf8');
    assert(
      /may be carried off by a visitor, unless you tell me to forbid it/.test(t) &&
        !/Nobody else can delete or take away/.test(t),
    );
  });
  await test('more than 200 new players an hour from one address are refused, a made-up address in a header does not help, and the next address is let in', async () => {
    const from = '127.0.9.8',
      join = async (i, h) => (await req('/api/world/join', { name: 'Bot ' + i }, from, h)).s,
      l = [];
    for (let i = 0; i < 200; i += 20)
      l.push(...(await Promise.all([...Array(20)].map((_, j) => join(i + j, { 'X-Real-IP': '9.9.' + i + '.' + j })))));
    assert.equal(l.filter((s) => s !== 200).length, 0, 'refused too early');
    assert.equal(await join(200, { 'X-Real-IP': '9.9.9.9' }), 429);
    assert.equal(await join(201), 429);
    assert.equal((await req('/api/world/join', { name: 'Neighbour' }, '127.0.9.7')).s, 200);
  });
  if (srv) srv.kill();
  await sleep(300);
  fs.rmSync(dir, { recursive: true, force: true });
  return log;
};
if (require.main === module)
  (async () => {
    await require('../cage.js').ready();
    let bad = 0;
    await module.exports(async (name, f) => {
      const t = Date.now();
      try {
        await f();
        console.log('ok  ', name, Date.now() - t + ' ms');
      } catch (e) {
        bad++;
        console.log('FAIL', name, '\n     ', e && e.message);
      }
    });
    console.log(bad ? bad + ' FAILED' : 'all checks passed');
    process.exit(bad ? 1 : 0);
  })();
