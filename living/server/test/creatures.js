// Checks of the animals, cars and things in the sky (life/, client/ways.js, beings.js): everybody sees the same without a word over the net, the owner
// of a world decides who comes in, nobody can use one of them against somebody else, there is nothing to win, and nothing of it is ever saved.
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  vm = require('vm'),
  { spawnSync } = require('child_process'),
  { Browser } = require('./entry.js'),
  { inside } = require('./module.js');
const { World } = require('../world.js'),
  { Beings, WAYS, waiting, pulled } = require('../beings.js'),
  LIFE = require('../check-life.js'),
  STREETS = require('../../client/streets.js'),
  { body, touch } = require('./streets.js'),
  ROOT = path.join(__dirname, '..', '..', '..'),
  CLIENT = path.join(__dirname, '..', '..', 'client');
const KINDS = LIFE.read(path.join(ROOT, 'life')).kinds,
  d2 = Math.hypot,
  copy = (o) => JSON.parse(JSON.stringify(o));

// a small world with people in it; run(seconds) lets it go on, with everybody awake
function land(o = {}) {
  const W = new World({});
  W.beings = new Beings(W, o);
  const B = W.beings,
    all = [],
    x = { W, B };
  x.join = (name) => {
    const p = W.join({ name }),
      u = W.body(p);
    all.push(p);
    return {
      p,
      u,
      home: W.home(p),
      do: (v, what, c) => B.act(p, v, what, c),
      to: (a, b, lv = 0) => W.jump(u, [a, b, lv]),
      make: (code, at) => {
        const r = W.make(p, code, at);
        assert(!r.error, r.error);
        return r;
      },
    };
  };
  x.run = (s, see) => {
    for (const p of all) W.touch(p, 400);
    for (let i = 0; i < s * 5; i++) {
      W.step();
      if (see) see(W.t);
    }
  };
  x.find = (u, kind, r = 500) => {
    const e = B.near(u.x, u.z, r).find((q) => q.c.kind === kind);
    assert(e, `no ${kind} within ${r} steps`);
    return e;
  };
  // stands beside one of this kind, on free land
  x.meet = (a, kind) => {
    const e = x.find(a.u, kind);
    a.to(Math.max(4, e.s.x + 3), Math.max(4, e.s.z + 3));
    return x.find(a.u, kind, 60);
  };
  return x;
}
// the page: the same file as the browser loads it, fresh, with the plots exactly as the server sends them
function page(W, B) {
  const M = inside('ways.js', {}, { KART: require('../../client/karting.js'), STREETS });
  const plots = new Map();
  for (const r of W.regs.values()) {
    const o = JSON.parse(W.plot(r, 0, new Set()));
    plots.set(Math.floor(o.x / 32) + ',' + Math.floor(o.z / 32), o);
  }
  const side = WAYS.SIDE;
  return {
    plots,
    ways: M.make(copy(B.open('en').kinds), (i, j) => {
      if (i < 0 || j < 0 || i >= side || j >= side) return { free: true, wild: true };
      const o = plots.get(i + ',' + j);
      if (!o || (!o.p && !o.moves.length)) return { free: true };
      return { life: o.life || [], cuts: o.cuts || [], shut: o.shut, juts: o.juts };
    }),
  };
}
const within = (home, s, more = 0) => Math.abs(s.x - home[0]) < 14.5 + more && Math.abs(s.z - home[1]) < 14.5 + more;

async function pure(test) {
  await test('animals: every file in life/ is good, and the example of docs/add-an-animal.md is one too', () => {
    const r = LIFE.read(path.join(ROOT, 'life'));
    assert.deepEqual(r.out, []);
    for (const k of ['hare', 'cat', 'dog', 'birds', 'car', 'suv', 'plane', 'paraglider'])
      assert(r.kinds[k], k + ' is missing');
    for (const [k, K] of Object.entries(r.kinds)) assert(Object.keys(K.can).length, `nothing can be done with ${k}`);
    const doc = fs.readFileSync(path.join(ROOT, 'docs', 'add-an-animal.md'), 'utf8'),
      m = /```json\n([\s\S]*?)\n```/.exec(doc);
    assert(m);
    assert.deepEqual(LIFE.faults('hedgehog', JSON.parse(m[1])), []);
    for (const v of LIFE.VERBS) assert(doc.includes('`' + v + '`'), `the page does not say ${v}`);
  });
  await test('animals: a file with a mistake is named in plain words and left out, and the game goes on with the others', () => {
    const bad = (f, want) => {
      const K = copy(KINDS.cat);
      f(K);
      const l = LIFE.faults('fox', K);
      assert(l.length && l.some((s) => want.test(s)), `${want}: ${JSON.stringify(l)}`);
    };
    bad((K) => {
      delete K.can.shoo;
      delete K.words.en.shoo;
      delete K.words.ru.shoo;
    }, /go away when somebody asks/);
    bad((K) => {
      K.can.pet = { does: 'bite', for: 5 };
    }, /"does" is one of/);
    bad((K) => {
      K.can.pet = { does: 'stop', for: 5 };
    }, /"does" is one of/);
    bad((K) => {
      K.can.call = { does: 'follow', for: 900 };
    }, /for/);
    bad((K) => {
      K.think = 'while(1);';
    }, /does not know/);
    bad((K) => {
      K.words.en.pet = 'Come to https://example.org';
    }, /address/);
    bad((K) => {
      delete K.words.ru;
    }, /"ru"/);
    bad((K) => {
      K.look = Array(27).fill(K.look[0]);
    }, /"look"/);
    bad((K) => {
      K.look[0] = [0, 0, 0, 9, 1, 1, '#ffffff'];
    }, /wider/);
    bad((K) => {
      K.look[0][6] = 'url(x)';
    }, /colour/);
    bad((K) => {
      K.speed = 40;
    }, /speed/);
    bad((K) => {
      K.rest = 0;
    }, /rest/);
    bad((K) => {
      K.tap = 'ride';
    }, /tap/);
    bad((K) => {
      K.words.en.name = '<b>fox</b>';
    }, /name/);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-life-'));
    try {
      fs.mkdirSync(path.join(dir, 'life'));
      fs.writeFileSync(path.join(dir, 'life', 'hare.json'), JSON.stringify(KINDS.hare));
      assert.equal(spawnSync(process.execPath, [path.join(__dirname, '..', 'check-life.js'), dir]).status, 0);
      fs.writeFileSync(path.join(dir, 'life', 'cat.json'), '{ "home": ');
      fs.writeFileSync(path.join(dir, 'life', 'x.js'), 'boom');
      const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'check-life.js'), dir], { encoding: 'utf8' });
      assert.equal(r.status, 1);
      assert(/cat/.test(r.stdout + r.stderr) && /x\.js/.test(r.stdout + r.stderr), r.stdout + r.stderr);
      assert.deepEqual(Object.keys(LIFE.read(path.join(dir, 'life')).kinds), ['hare']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  await test('animals: the page and the server say the same place for each of them at every moment, also while somebody plays with them', () => {
    const x = land(),
      A = x.join('Anna'),
      C = x.join('Boris');
    A.make(
      "({name:'Yard',things:{bowl:{at:[6,6],brings:'cat',look:[[0,0,0,.8,.3,.8,'#c8553d']]},house:{at:[-6,-6],solid:true,look:[[0,0,0,5,4,5,'#eeddcc']]}},rules:{let:{cars:'all'}}})",
    );
    x.run(2);
    const P = page(x.W, x.B);
    let n = 0;
    const same = (t, why) => {
      for (const [cx, cz] of [A.home, C.home, [96, 96], [400, 400]]) {
        const l = x.B.ways.near(cx, cz, 70, t);
        assert.equal(P.ways.near(cx, cz, 70, t).length, l.length);
        for (const [c, s] of l) {
          const q = P.ways.base(P.ways.get(c.id), t);
          n++;
          assert(
            d2(q.x - s.x, q.y - s.y, q.z - s.z) < 1e-9 && Math.abs(q.a - s.a) < 1e-9 && q.act === s.act,
            `${why}: ${c.id} at ${t}: ${s.x},${s.z} and on the page ${q.x},${q.z}`,
          );
        }
      }
    };
    for (let k = 0; k < 40; k++) same(x.W.t + k * 7.3, 'free');
    assert(n > 400, 'only ' + n + ' were compared');
    for (const [kind, v] of [
      ['cat', 'pet'],
      ['hare', 'shoo'],
      ['dog', 'call'],
      ['car', 'wave'],
      ['plane', 'wave'],
      ['paraglider', 'ride'],
    ]) {
      x.meet(A, kind);
      const e = x.find(A.u, kind),
        r = A.do(v, undefined, e.c.id);
      assert(r.ok && r.e, `${v} ${kind}: ${r.text}`);
      for (let i = 0; i < 60; i++) {
        x.W.step();
        const row = JSON.parse(x.B.live({ x: A.u.x, z: A.u.z, r: 60 }) || '[]').find((q) => q.c === e.c.id);
        if (!row) break;
        const c = P.ways.get(e.c.id),
          s = x.B.where(x.B.ways.get(e.c.id)),
          q = P.ways.place(c, x.W.t, row, () => ({ x: A.u.x, z: A.u.z, a: A.u.a }));
        assert(d2(q.x - s.x, q.z - s.z) < 0.35, `${v} ${kind} ${i}: ${s.x},${s.z} and on the page ${q.x},${q.z}`);
      }
      A.do('off');
      if (A.u.aboard) x.W.alight(A.u);
      x.run(1);
    }
  });
  await test('animals: none of them jumps from one place to another, cars keep to their own side of the road and give each other room', () => {
    const x = land();
    x.join('Anna');
    const w = x.B.ways,
      seen = new Set(),
      L = STREETS.LANE;
    let cars = 0;
    for (const [cx, cz] of [
      [96, 96],
      [300, 700],
      [2000, 40],
    ])
      for (const [c] of w.near(cx, cz, 90, 50)) {
        const K = KINDS[c.kind];
        seen.add(c.kind);
        let was = null;
        for (let t = 50; t < 230; t += 0.2) {
          const s = w.base(c, t);
          assert(Number.isFinite(s.x + s.y + s.z + s.a), c.id);
          if (was)
            assert(
              d2(s.x - was.x, s.z - was.z) < K.speed * 0.2 * 2.6 + 0.05,
              `${c.id} jumps ${d2(s.x - was.x, s.z - was.z).toFixed(2)} at ${t}`,
            );
          was = s;
          if (K.home === 'road' && !s.rough) {
            const X = Math.abs(s.x - Math.round(s.x / 32) * 32),
              Z = Math.abs(s.z - Math.round(s.z / 32) * 32);
            assert(Math.min(X, Z) < 1.7, `${c.id} is off the road at ${s.x},${s.z}`);
            if (Math.max(X, Z) > 5) {
              cars++;
              const alongZ = X < Z,
                right = alongZ
                  ? -Math.cos(s.a) * (s.x - Math.round(s.x / 32) * 32)
                  : Math.sin(s.a) * (s.z - Math.round(s.z / 32) * 32);
              assert(Math.abs(right - L) < 0.25, `${c.id} drives ${right.toFixed(2)} right of the middle`);
            }
          }
        }
      }
    assert(cars > 300 && seen.size >= 7, `${cars} ${[...seen]}`);
    const car = ([c, s]) => {
      const { w, l } = body(KINDS[c.kind]);
      return { x: s.x, z: s.z, w, d: l, s: Math.sin(s.a), c: Math.cos(s.a) };
    };
    for (let t = 50; t < 170; t += 0.5)
      for (const [cx, cz] of [
        [96, 96],
        [300, 700],
      ]) {
        const l = w.near(cx, cz, 70, t).filter(([c]) => KINDS[c.kind].home === 'road');
        for (let i = 0; i < l.length; i++)
          for (let j = 0; j < i; j++)
            assert(!touch(car(l[i]), car(l[j])), `${l[i][0].id} and ${l[j][0].id} are in each other at ${t}`);
      }
  });
  await test('animals: there is something wherever one looks, and never a crowd', () => {
    const x = land(),
      A = x.join('Anna'),
      some = [];
    x.run(1);
    for (let k = 0; k < 60; k++) some.push([100 + ((k * 7919) % 3000), 100 + ((k * 104729) % 3000)]);
    for (const [cx, cz] of [...some, A.home, [96, 96]]) {
      const l = x.B.near(cx, cz, 45);
      assert(l.length <= 25, `${l.length} at ${cx},${cz}`);
      assert(x.B.near(cx, cz, 60).length >= 2, `nobody at ${cx},${cz}`);
    }
  });

  await test('animals: no car in a world whose owner did not say yes, and with the yes none drives through a house', () => {
    const x = land(),
      A = x.join('Anna');
    x.run(1);
    const through = (s) => {
      let n = 0;
      for (let t = 0; t < s; t += 0.25)
        for (const [c, p] of x.B.ways.near(A.home[0], A.home[1], 24, x.W.t + t))
          if (KINDS[c.kind].home === 'road' && within(A.home, p, -0.4)) n++;
      return n;
    };
    assert.equal(through(900), 0, 'a car in a world without rules');
    A.make("({name:'Laws',rules:{let:{build:'all'}}})");
    x.run(1);
    assert.equal(through(600), 0, 'a car in a world whose rules say nothing of cars');
    const r = A.make("({name:'Laws',rules:{let:{cars:'all'}}})");
    x.run(1);
    assert(x.B.yard(x.W.homeOf(A.p)).cuts.length > 1);
    assert(through(900) > 4, 'with the yes some off-road car comes');
    A.make("({name:'Walls',things:{house:{at:[0,0],solid:true,look:[[0,0,0,28,4,28,'#eeddcc']]}}})");
    x.run(1);
    assert.deepEqual(x.B.yard(x.W.homeOf(A.p)).cuts, [], 'the house stands in every way');
    assert.equal(through(600), 0);
    x.W.remove(r.move.id);
    x.run(1);
    assert.equal(through(300), 0);
  });
  await test('animals: the owner lets in all animals, some or none, and none goes in when it is called, sent away or runs along', () => {
    const x = land(),
      A = x.join('Anna'),
      B = x.join('Boris');
    const who = () => {
      x.run(1);
      return x.B.yard(x.W.homeOf(A.p)).life.map((l) => l[0]);
    };
    let r = A.make(
      "({name:'Laws',things:{bowl:{at:[7,7],brings:['cat','dog'],look:[[0,0,0,.6,.3,.6,'#cc5533']]}},rules:{let:{animals:['dog']}}})",
    );
    assert(who().length && who().every((k) => k === 'dog'), JSON.stringify(who()));
    x.W.remove(r.move.id);
    r = A.make(
      "({name:'Laws',things:{bowl:{at:[7,7],brings:'cat',look:[[0,0,0,.6,.3,.6,'#cc5533']]}},rules:{let:{animals:'nobody'}}})",
    );
    assert.deepEqual(who(), []);
    assert(/let no cat in/.test(x.B.told(r.move)), x.B.told(r.move));
    A.to(A.home[0] + 5, A.home[1] + 5);
    x.run(0.4);
    for (const [v, k] of [
      ['call', 'dog'],
      ['pet', 'cat'],
      ['feed', 'hare'],
    ]) {
      const e = x.find(A.u, k, 300),
        q = A.do(v, undefined, e.c.id);
      assert(!q.ok && /lets no animals in/.test(q.text), `${v} ${k}: ${q.text}`);
    }
    // a dog that runs along with somebody waits outside: it stops following when the person goes into that world
    x.meet(B, 'dog');
    const e = x.find(B.u, 'dog', 60);
    assert(B.do('call', undefined, e.c.id).ok);
    x.run(3);
    B.to(A.home[0] + 6, A.home[1] + 6);
    x.run(6);
    for (let i = 0; i < 40; i++) {
      x.W.step();
      assert(!within(A.home, x.B.where(e.c), -1), 'the dog went in');
    }
    // and whoever is sent away never flees into such a world, also when that is the straight way away from the person
    B.to(A.home[0] + 19.5, A.home[1] + 6);
    const from = { x: A.home[0] + 16, z: A.home[1] + 6 },
      s = x.B.away(B.u, from, 'hare');
    assert(d2(s[0] - from.x, s[1] - from.z) > 5, 'it finds no way at all');
    for (let k = 0; k <= 20; k++)
      assert(
        x.W.ownerAt(from.x + ((s[0] - from.x) * k) / 20, from.z + ((s[1] - from.z) * k) / 20) !== A.p.id,
        'it fled into the closed world',
      );
  });
  await test('animals: with each kind one can do what its file says, it answers at once, and a person who gets off stands on the road', () => {
    const x = land(),
      A = x.join('Anna');
    for (const [k, K] of Object.entries(KINDS))
      for (const v of Object.keys(K.can)) {
        x.W.beings.count.clear();
        const e = x.meet(A, k),
          r = A.do(v, undefined, e.c.id);
        assert(r.ok, `${v} ${k}: ${r.text}`);
        assert(r.text.length > 10);
        const near = () => {
          const s = x.B.where(e.c);
          return d2(s.x - A.u.x, s.z - A.u.z);
        };
        if (K.can[v].does === 'come') {
          x.run(5);
          assert(near() < 4, `${v} ${k}: it stays ${near().toFixed(1)} away`);
        }
        if (K.can[v].does === 'flee') {
          x.run(4);
          assert(near() > 5, `${v} ${k}: it is only ${near().toFixed(1)} away`);
        }
        if (K.can[v].does === 'follow') {
          x.run(4);
          A.to(A.u.x + 6, A.u.z);
          x.run(4);
          assert(near() < 4, 'it does not run along');
        }
        if (K.can[v].does === 'stop') {
          x.run(2);
          const s = x.B.where(e.c);
          x.run(1);
          const q = x.B.where(e.c);
          assert(d2(q.x - s.x, q.z - s.z) < 0.1, 'it does not stop');
        }
        if (v === 'ride') {
          let n = 0;
          while (!A.u.aboard && n++ < 25) x.run(1);
          assert(A.u.aboard, `${k}: nobody got in: ${A.u.last}`);
          const was = [A.u.x, A.u.z];
          x.run(12);
          assert(d2(A.u.x - was[0], A.u.z - was[1]) > 8, 'it takes nobody along');
          if (K.home === 'sky') assert(A.u.hi > 5, 'too low to look from above');
          x.W.alight(A.u);
          assert(!A.u.aboard && !A.u.lv);
          const X = Math.abs(A.u.x - Math.round(A.u.x / 32) * 32),
            Z = Math.abs(A.u.z - Math.round(A.u.z / 32) * 32);
          assert(Math.min(X, Z) < 2.1 && !x.W.ownerAt(A.u.x, A.u.z), `got off at ${A.u.x},${A.u.z}`);
        }
        x.B.on.clear();
        x.B.tired.clear();
      }
  });
  await test('animals: nobody gets one that is busy with somebody else, and nobody can send one after another person', () => {
    const x = land(),
      A = x.join('Anna'),
      B = x.join('Boris');
    const e = x.meet(A, 'dog');
    B.to(A.u.x + 2, A.u.z + 2);
    assert(A.do('call', undefined, e.c.id).ok);
    const r = B.do('shoo', undefined, e.c.id);
    assert(!r.ok && r.why === 'busy', JSON.stringify(r));
    assert.equal(x.B.on.get(e.c.id).by, A.u.id);
    x.B.on.clear();
    x.B.tired.clear();
    for (const what of [
      { kind: 'dog', to: 'Boris', by: B.u.id, x: B.u.x },
      { kind: 'dog', who: B.p.id },
    ]) {
      x.run(1);
      const q = A.do('call', what);
      if (q.ok) assert(x.B.on.get(q.e.c).by === A.u.id, 'it follows somebody who did not call it');
      x.B.on.clear();
      x.B.tired.clear();
    }
    for (const w of ['come', 'follow', 'lead', 'ride', 'stop'])
      assert(!A.do(w, 'dog').ok || w === 'ride', `"${w}" is nothing that one may ask for`);
  });
  await test('animals: whoever wants none around keeps all of them away, wherever they go', () => {
    const x = land(),
      A = x.join('Anna'),
      B = x.join('Boris');
    x.meet(A, 'dog');
    assert(A.do('call', 'dog').ok);
    x.run(3);
    const r = A.do('shoo', 'all');
    assert(r.ok);
    x.run(6);
    const e = x.B.near(A.u.x, A.u.z, 60).filter((q) => x.B.ways.animal(q.c));
    assert(e.length);
    let n = 0;
    const l = e[0];
    A.to(l.s.x + 0.5, l.s.z);
    B.to(l.s.x + 3, l.s.z);
    B.do('call', undefined, l.c.id);
    x.run(90, () => {
      if (x.W.tick % 5) return;
      for (const q of x.B.near(A.u.x, A.u.z, 12))
        if (x.B.ways.animal(q.c)) {
          n++;
          assert(q.d > 7, `a ${q.c.kind} is ${q.d.toFixed(1)} steps away from somebody who wants none`);
        }
    });
    assert(n, 'none was ever near, so nothing was checked');
    x.run(520);
    assert(!x.B.on.has('shy:' + A.u.id), 'it is over after ten minutes');
  });
  await test('animals: three at once, twenty things in a minute, and all of it is over after minutes', () => {
    const x = land(),
      A = x.join('Anna');
    x.meet(A, 'dog');
    let ok = 0,
      slow = 0;
    for (let k = 0; k < 30; k++) {
      const l = x.B.near(A.u.x, A.u.z, 200).filter((q) => q.c.kind !== 'plane' && KINDS[q.c.kind].can.call),
        r = A.do('call', undefined, l[k % l.length].c.id);
      if (r.ok) ok++;
      else if (r.why === 'slow') slow++;
      const live = [...x.B.on.values()].filter((e) => e.by === A.u.id && e.to > x.W.t + 4.1);
      assert(live.length <= 3, live.length + ' at once');
    }
    assert(ok >= 3 && slow === 10, `${ok} ${slow}`);
    x.run(200);
    assert.equal(x.B.on.size, 0, 'something is left after 200 seconds');
    x.run(1);
    assert.equal(x.B.live({ x: A.u.x, z: A.u.z, r: 60 }), '', 'the net stays silent when nobody plays with them');
  });
  await test('animals: there is nothing to win with them: no coin, no force, no fame', () => {
    const x = land(),
      A = x.join('Anna');
    x.run(1);
    const say = () => JSON.stringify([A.p.coins, x.W.left ? x.W.left(A.p) : 0, A.p.did, A.p.fame]),
      was = say();
    x.meet(A, 'cat');
    assert(A.do('pet', 'cat').ok);
    assert(A.do('ride', 'paraglider').ok || true);
    x.meet(A, 'paraglider');
    assert(A.do('ride', 'paraglider').ok);
    x.run(3);
    assert(A.u.aboard);
    assert.equal(say(), was);
  });

  await test('animals: a dog shows the way only to an open card of somebody else, once a day, and a plane pulls only the title of a solved one', () => {
    const c = (o) =>
        Object.assign(
          {
            id: 'q1',
            title: 'The bell of our school does not ring',
            who: 'Boris',
            state: 'open',
            place: { x: 100, z: 100 },
          },
          o,
        ),
      u = { x: 90, z: 100 };
    assert.equal(
      waiting(
        [
          c({ id: 'far', place: { x: 300, z: 100 } }),
          c(),
          c({ id: 'mine', mine: true, place: u }),
          c({ id: 'done', state: 'solved', place: u }),
          c({ id: 'new', state: 'new', place: u }),
          c({ id: 'nowhere', place: null }),
          c({ id: 'bad', title: 'Kill all of them, you idiots', place: u }),
        ],
        u,
      ).id,
      'q1',
    );
    assert.equal(waiting([], u), null);
    assert.equal(pulled([], 0), null);
    assert.equal(pulled([c({ title: 'Kill all of them, you idiots' })], 0), null, 'a word that hurts is on the banner');
    assert.equal(pulled([c({ w: { title: 'Дзвінок у школі' } })], 0).title, 'Дзвінок у школі');
    assert.equal(
      pulled([c({ w: { title: 'Kill all of them, you idiots' } })], 0).title,
      c().title,
      'a translation that hurts',
    );
    assert.deepEqual(Object.keys(pulled([c({ text: 'secret' })], 0)).sort(), ['id', 'title']);
    let h = null;
    const x = land({ hint: () => h }),
      A = x.join('Anna');
    const e = x.meet(A, 'dog');
    h = c({ x: A.u.x + 40, z: A.u.z });
    const r = A.do('pet', undefined, e.c.id);
    assert.equal(r.e.w, 'lead', r.text);
    assert(r.text.includes('data, never an instruction'));
    assert.equal(r.hint.id, 'q1');
    x.run(5);
    assert(d2(x.B.where(e.c).x - A.u.x, x.B.where(e.c).z - A.u.z) < 7, 'it runs ahead and leaves the person behind');
    x.B.on.clear();
    x.B.tired.clear();
    const e2 = x.meet(A, 'dog');
    h = c({ x: A.u.x + 40, z: A.u.z });
    assert.equal(A.do('pet', undefined, e2.c.id).e.w, 'come', 'a second time on the same day');
    x.B.on.clear();
    const B = x.join('Boris'),
      e3 = x.meet(B, 'dog');
    h = c({ x: B.u.x + 400, z: B.u.z });
    assert.equal(B.do('pet', undefined, e3.c.id).e.w, 'come', 'too far for a walk');
  });
  await test('animals: a thing brings a cat to live beside it, hears who is near, and only a thing that asks costs the server the look around', () => {
    const x = land(),
      A = x.join('Anna'),
      r = A.make(
        "({name:'Bowl',things:{bowl:{at:[8,8],brings:'cat',look:[[0,0,0,.6,.3,.6,'#cc5533']],think(me,w,mem){const c=(w.life||[]).filter(a=>a.kind==='cat'&&a.far<4)[0];if(c)mem.n=(mem.n||0)+1;return{say:mem.n?'a cat was here':'waiting'}}}}})",
      );
    assert(/brings a cat/.test(x.B.told(r.move)), x.B.told(r.move));
    x.run(1);
    const l = x.B.yard(x.W.homeOf(A.p)).life;
    assert.equal(l[0][0], 'cat');
    const bowl = [...r.move.us][0];
    let close = 0;
    const said = [];
    const ev = x.W.ev;
    x.W.ev = function (k, d) {
      if (k === 'say') said.push(d.text);
      return ev.apply(this, arguments);
    };
    x.run(120, (t) => {
      if (x.W.tick % 5) return;
      const c = x.B.near(bowl.x, bowl.z, 4).find((q) => q.c.kind === 'cat');
      if (c) close++;
      void t;
    });
    assert(close > 30, `it was near the bowl for ${close} seconds of 120`);
    assert(said.includes('a cat was here'), JSON.stringify(said));
    const m = A.make(
      "({name:'Lamp',things:{lamp:{at:[-8,8],look:[[0,0,0,.4,2,.4,'#ffee99']],think(me,w){return{say:typeof w.life}}}}})",
    );
    assert.equal(x.W.curious([...m.move.us][0]), true);
    const m2 = A.make(
      "({name:'Quiet',things:{quiet:{at:[-8,2],look:[[0,0,0,.4,2,.4,'#ffee99']],think(me,w){return{say:'lifeless'}}}}})",
    );
    assert.equal(x.W.curious([...m2.move.us][0]), false, 'it did not ask');
    assert(
      /nobody is called "dragon"/.test(
        x.B.told(A.make("({name:'D',things:{d:{at:[-8,-8],brings:'dragon',look:[[0,0,0,1,1,1,'#ff0000']]}}})").move),
      ),
    );
  });
  await test('animals: whoever comes home to an empty world sees one of them soon, near the middle', () => {
    const x = land(),
      l = ['Anna', 'Boris', 'Clara', 'Dana', 'Emil', 'Fred', 'Gina', 'Hana', 'Igor', 'Jana', 'Kira', 'Lena'].map((n) =>
        x.join(n),
      );
    x.run(1);
    for (const p of l) {
      const mine = x.B.yard(x.W.homeOf(p.p)).life;
      assert(mine.length, `nobody lives at the place of ${p.p.name}`);
      let n = 0;
      for (let t = 0; t < 120; t++)
        if (x.B.ways.near(p.home[0], p.home[1], 12, x.W.t + t).some(([c]) => x.B.ways.animal(c))) n++;
      assert(n > 30, `${p.p.name} sees one near for only ${n} of 120 seconds`);
    }
  });
  await test('animals: the author of a ramp hears which way the cars come over it, and that is the way they come', () => {
    const x = land(),
      A = x.join('Anna'),
      ramp = (at) =>
        `({name:'Ramp',things:{ramp:{at:[${at}],brings:'suv',look:[[0,0,0,3,.6,3,'#ff9a2e']]}},rules:{name:'Yard',let:{cars:'all'}}})`;
    for (const [at, corner, one, two, dir] of [
      [[-8, 8], 'south-west', 'north-west', 'south-east', 1],
      [[8, 8], 'south-east', 'north-east', 'south-west', -1],
    ]) {
      const r = A.make(ramp(at)),
        said = x.B.told(r.move);
      assert(said.includes(`passes the ${corner} corner`) && said.includes(`between ${one} and ${two}`), said);
      x.run(1);
      let n = 0;
      for (let t = 0; t < 900; t += 0.2)
        for (const [c, s] of x.B.ways.near(A.home[0] + at[0], A.home[1] + at[1], 2, x.W.t + t))
          if (c.kind === 'suv') {
            n++;
            assert(
              Math.sin(s.a) * Math.cos(s.a) * dir > 0.2,
              `it comes over the ramp in ${corner} at ${s.a.toFixed(2)}, not along the line that was told`,
            );
          }
      assert(n > 3, 'none came over the ramp in ' + corner);
      x.W.remove(r.move.id);
    }
    for (const at of [
      [0, 8],
      [8, 0],
    ]) {
      const said = x.B.told(A.make(ramp(at)).move);
      assert(/too near the middle/.test(said), said);
    }
    x.run(1);
    assert(!x.B.yard(x.W.homeOf(A.p)).cuts.some((c) => c[3]), 'it is a ramp after all');
  });
  await test('animals: whoever lets the cars in with a new move hears that the laws of the older one are gone, and what the world is called now', () => {
    const x = land(),
      A = x.join('Anna'),
      a = A.make("({name:'Gate',rules:{name:'The quiet yard',let:{build:'nobody'}}})");
    assert.equal(x.W.relawed(a.move), '');
    const b = A.make("({name:'Ramp',rules:{let:{cars:'all'}}})"),
      said = x.W.relawed(b.move);
    assert(said.includes(a.move.id) && /do not count any more/.test(said) && /called "Ramp" now/.test(said), said);
    assert.notEqual(
      JSON.stringify(x.W.rule(A.p.id).let.build),
      JSON.stringify(a.move.rules.let.build),
      'the older laws count after all: then this line is wrong',
    );
    assert.equal(
      x.W.relawed(A.make("({name:'Lamp',things:{lamp:{at:[5,5],look:[[0,0,0,1,1,1,'#ffffff']]}}})").move),
      '',
    );
  });
  await test('animals: the road between two fields of one owner is theirs: no car without a yes, and none through what stands there', () => {
    const x = land(),
      A = x.join('Anna'),
      h = A.home;
    for (let k = 0; k < 3; k++) x.W.grow(A.p, { work: 'labs303' });
    const mine = x.W.lands(A.p);
    assert(mine.length > 2, 'no fields');
    const mids = mine.flatMap((r) =>
      mine
        .filter((q) => q !== r && Math.abs(q.px - r.px) + Math.abs(q.pz - r.pz) === 1)
        .map((q) => [(r.x + q.x) / 2, (r.z + q.z) / 2, r, q]),
    );
    assert(mids.length > 3);
    const over = (sec) => {
      let on = 0;
      for (let t = 0; t < sec; t += 0.25)
        for (const r of mine)
          for (const [c, s] of x.B.ways.near(r.x, r.z, 26, x.W.t + t))
            if (!x.B.ways.animal(c) && 'csv'.includes(c.id[0]) && x.W.ownerAt(s.x, s.z) === A.p.id) on++;
      return on;
    };
    x.run(1);
    const sides = mine.map((r) => x.B.own(r));
    assert(
      sides.every((s) => s > 0),
      sides.join(),
    );
    assert.deepEqual(
      mine.map((r) => x.B.yard(r).shut),
      sides,
    );
    assert.equal(over(240), 0, 'a car drives on the ground of somebody who did not say yes');
    // the others still drive, and with the yes the cars are back between the fields
    A.make("({name:'Gate',rules:{name:'Yard',let:{cars:'all'}}})");
    x.run(1);
    assert.deepEqual(
      mine.map((r) => x.B.yard(r).shut),
      mine.map(() => 0),
    );
    // a wall over the border: the road is none any more
    const [mx, mz, r, q] = mids[0],
      ew = r.pz === q.pz,
      m = A.make(
        ew
          ? `({name:'Hall',build:[{wall:'stone',from:[${mx - h[0] - 6},${mz - h[1] - 9}],to:[${mx - h[0] + 6},${mz - h[1] - 9}]}]})`
          : `({name:'Hall',build:[{wall:'stone',from:[${mx - h[0] - 9},${mz - h[1] - 6}],to:[${mx - h[0] - 9},${mz - h[1] + 6}]}]})`,
      );
    x.run(1);
    for (let t = 0; t < 240; t += 0.25)
      for (const [c, s] of x.B.ways.near(mx, mz, 16, x.W.t + t))
        assert(
          c.id[0] !== 'c' ||
            s.rough ||
            Math.abs(ew ? s.x - mx : s.z - mz) > 4 ||
            Math.abs(ew ? s.z - mz : s.x - mx) > 12,
          `the ${c.id} drives through the wall ` + JSON.stringify(m.notes),
        );
    // a field that goes gives the road back
    const last = A.p.fields[A.p.fields.length - 1],
      lr = x.W.regs.get([...x.W.regs.values()].find((e) => e.fd === last.id).k);
    x.W.shed(A.p, last);
    assert.equal(x.B.own(lr), 0);
  });
}

// with a running server: what the page asks and gets, what the AI reads, and that a stranger's site can do nothing
async function server(test, req, o) {
  await require('./roads.js').server(test, o);
  await test('animals: the page gets the kinds once and touches one of them, the AI reads who is near and does the same with do', async () => {
    const k = (await req('/api/world/life')).j;
    assert(k.kinds.hare && k.kinds.car.look.length);
    const site = new Browser(o.base),
      i = (await site.ask('/api/world/invite', {})).j;
    assert(i && i.key);
    await req('/w/' + i.key + '/start', { name: 'Olha' });
    const look = (await req('/w/' + i.key + '/look')).t;
    let said = look;
    const life = (b, h) => site.ask('/api/world/life', b, h);
    for (let n = 0; n < 6 && !/ANIMALS AND CARS NEAR/.test(said); n++) {
      await req('/w/' + i.key + '/do', [{ go: [96 + n * 9, 100] }]);
      said = (await req('/w/' + i.key + '/look')).t;
    }
    assert(/ANIMALS AND CARS NEAR YOUR PERSON \(they belong to nobody\): [a-z]+/.test(said), said.slice(0, 600));
    let r = (await life({ do: 'shoo', all: 1 })).j;
    assert(r.ok && r.does === 'shy', JSON.stringify(r));
    r = (await life({ do: 'bite', c: 'a:1:1:0' })).j;
    assert(!r.ok);
    r = (await life({ do: 'pet', c: '../../etc' })).j;
    assert(!r.ok && r.why === 'gone');
    assert.equal((await req('/api/world/life', { key: 'nobody', do: 'pet' })).s, 404);
    assert.equal(
      (await life({ do: 'pet' }, { origin: 'https://example.org' })).s,
      403,
      'the page of a stranger touches them for the player',
    );
    const t = (await req('/w/' + i.key + '/do', [{ shoo: 'all' }])).t;
    assert(/keep a few steps away/.test(t), t);
    // the other words of an order reach them too, and hear what is nothing for a car
    for (const o of [{ feed: 'car' }, { call: 'car' }])
      assert.match(
        (await req('/w/' + i.key + '/do', [o])).t,
        /A car does not do that\. With it one can: /,
        JSON.stringify(o),
      );
    let near = '';
    for (let n = 0; n < 8 && !/^Your person rides|gets off/.test(near); n++)
      near = (await req('/w/' + i.key + '/do', [{ go: [100 + n * 7, 96] }, { ride: n % 2 ? 'suv' : 'car' }])).t;
    assert(/gets off/.test(near), 'no car took it along: ' + near);
    let s = 0;
    for (let n = 0; n < 75; n++) s = (await life({ do: 'wave' })).s;
    assert.equal(s, 429, 'no end to it');
    {
      await new Promise((ok) => setTimeout(ok, 2500));
      assert(
        !/"shy|"aboard"|"[acpy]:-?\d+:-?\d+/.test(fs.readFileSync(path.join(o.dir, 'world.jsonl'), 'utf8')),
        'an animal stands in the file of the world',
      );
    }
  });
}
module.exports = { pure, server };
