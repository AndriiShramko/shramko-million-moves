// A world that grows: the fields of a player besides the home (fields.js). node test/run.js "land:" runs the checks that need no server,
// node test/fields.js runs the others: over HTTP, with a restart, and with the server that came before fields (OLD_SERVER=its folder).
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { spawn } = require('child_process');
const { World } = require('../world.js'),
  { L } = require('../laws.js'),
  { Ground, WAYS } = require('../fields.js'),
  { ci } = require('../cells.js');
const box = (name, more = '', n = 1) =>
    `({name:'${name}'${more},things:{box:{${n > 1 ? `count:${n},` : ''}look:[[0,0,0,1,1,1,'#8a5a3c']]}}})`,
  ID = (r) => (r.move ? r.move.id : assert.fail(r.error));
const world = (coins = 5000) => {
  let clock = 1.9e12;
  const w = new World({ now: () => clock }),
    A = w.join({ name: 'Anna' }),
    B = w.join({ name: 'Boris' });
  A.coins = coins;
  return {
    w,
    A,
    B,
    tick: (ms) => {
      clock += ms;
    },
  };
};
const grow = (w, p, o = {}) => {
    const f = w.grow(p, o);
    assert(f, 'no field');
    return f;
  },
  step = (w, s) => {
    for (let i = 0; i < s / L.DT; i++) w.step();
  };

module.exports.pure = async (test) => {
  await test('land: the card of the own world counts the home as field 1, as the names over the fields do', async () => {
    const S = { say: (k, v) => k + JSON.stringify(v || {}) },
      C = require('../../client/cards.js').cards(S),
      text = (fields) =>
        C.world(
          { p: 'p1', by: 'Anna', own: true, let: 'all' },
          { id: 'p1' },
          { land: { fields, things: 3, coins: 9, next: 50, gift: 0 } },
        ).text.join('\n');
    assert(!text(0).includes('w_fields'), 'a home alone needs no number');
    assert(text(1).includes('w_fields{"n":2}'), text(1));
    assert(text(2).includes('w_fields{"n":3}'), text(2));
  });
  await test('land: a new field lies side by side with the land one has, on the side one names, coins pay for three of them, 50 more each time, and work brings as many as it is worth', () => {
    const { w, A, B } = world(),
      h = w.home(A),
      price = [],
      open = () => w.beside(A) >= 0;
    for (let i = 0; i < 30; i++) {
      price.push(w.price(A));
      const f = grow(w, A, i < L.FIELD.bought ? { paid: w.price(A) } : { work: 'labs303' }),
        at = w.mid(A, f.id);
      assert.equal(f.no, i + 2);
      assert(w.joins(A, f), 'field ' + f.no + ' lies apart');
      assert.equal(w.ownerAt(at[0], at[1]), A.id, 'whose land is it');
      assert(open());
    }
    assert.deepEqual(price.slice(0, 5), [50, 100, 150, 0, 0]);
    assert.equal(w.grow(A, { paid: 200 }), null, 'a fourth one for coins');
    assert.equal(new Set([A.plot, B.plot, ...A.fields.map((e) => e.plot)]).size, 32, 'two lie on one plot');
    assert.deepEqual(w.home(A), h, 'the home has moved');
    const C = w.join({ name: 'Clara' });
    assert(!A.fields.some((e) => e.plot === C.plot), 'somebody new was put on a field');
    assert.deepEqual(w.bounds(A), { things: L.FIELD.total, alive: L.FIELD.moving });
    // by its side: the north is where z gets smaller; what is taken is not given
    const q = world(),
      c = q.w.home(q.A);
    for (const [k, x, z] of [
      ['north', 0, -32],
      ['south', 0, 32],
      ['west', -32, 0],
    ])
      if (q.w.sides(q.A).includes(k)) {
        const f = grow(q.w, q.A, { way: WAYS[k] }),
          m = q.w.mid(q.A, f.id);
        assert.deepEqual([m[0] - c[0], m[1] - c[1]], [x, z], k);
      }
    // no side is free: the nearest free plot, and one hears that it lies apart
    const n = world(),
      P = n.A,
      r = n.w.homeOf(P);
    for (const [a, b] of [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ]) {
      const e = n.w.reg1((r.pz + b) * L.SIDE + r.px + a);
      if (!e.owner) e.owner = 'px';
    }
    assert.equal(n.w.sides(P).length, 0);
    const g = new Ground({
      W: () => n.w,
      base: 'B',
      limit: () => true,
      mark() {},
      acts: () => ({ land() {} }),
      best: () => 0,
    });
    assert(/^NOT DONE, and no coins were taken/.test(g.order(P, 'k', 'buy', 'north')));
    assert.equal(P.coins, 5000);
    assert(/it is the nearest free one and lies apart/.test(g.order(P, 'k', 'buy')));
    assert(!n.w.joins(P, P.fields[0]));
    assert(/^NOT DONE. A side is/.test(g.order(P, 'k', 'buy', 'up')));
  });
  // a player with a field east of the home, and what stands where
  const two = () => {
    const o = world(),
      side = ['east', 'south', 'west', 'north'].find((k) => o.w.sides(o.A).includes(k)),
      f = grow(o.w, o.A, { way: WAYS[side] }),
      h = o.w.home(o.A),
      m = o.w.mid(o.A, f.id),
      e = WAYS[side],
      at = (a, b) => (e[0] ? [a * e[0], b] : [b, a * e[1]]);
    return Object.assign(o, {
      f,
      h,
      m,
      at,
      cell: (a, b, lv = 0) => ci(h[0] + at(a, b)[0], h[1] + at(a, b)[1], lv),
      us: (id) => [...o.w.units.values()].filter((u) => u.m === id),
    });
  };
  await test('land: two fields side by side are one ground: a floor, a house and a wall go over the border and the road, as one move, and leave a way through', () => {
    const { w, A, B, f, h, at, cell, us } = two(),
      J = JSON.stringify,
      tower = "tower:{hit:{power:1},hp:50,solid:true,look:[[0,0,0,6,4,6,'#888888']]}",
      house = "house:{solid:true,look:[[0,0,0,8,5,8,'#cc8844']]}";
    let code = `({name:'Bridge town',things:{lamp:{at:${J([at(5, 3), at(16, 3), at(40, 3)])},count:3,look:[[0,0,0,.4,2,.4,'#ffcc00']]},${house.replace('{', `{at:${J(at(16, -8))},`)}},build:[{floor:'#aabbcc',from:${J(at(-4, 6))},to:${J(at(40, 8))},fill:true},{wall:'light',from:${J(at(0, 10))},to:${J(at(36, 10))}}]})`;
    const r = w.make(A, code),
      id = ID(r),
      m = w.moves.get(id);
    for (const a of [-4, 14, 15, 16, 17, 18, 40]) assert(w.floor.get(cell(a, 7)), 'no floor at ' + a);
    for (const a of [0, 15, 16, 17, 36]) assert(w.cellOf.get(cell(a, 10)), 'no light wall at ' + a);
    assert(!r.notes.some((s) => /past the edge/.test(s)), r.notes.join());
    const l = us(id);
    assert.equal(l.length, 4);
    for (const u of l.filter((e) => e.T.kind === 'lamp')) assert(!u.why, u.why);
    const big = l.find((u) => u.T.kind === 'house');
    assert(
      !big.why && Math.hypot(big.x - h[0] - at(16, -8)[0], big.z - h[1] - at(16, -8)[1]) < 0.8,
      'the house is not over the border: ' + [big.x - h[0], big.z - h[1], big.why],
    );
    assert.equal(
      w.ownerAt(h[0] + at(16, 0)[0] + 0.5, h[1] + at(16, 0)[1] + 0.5),
      A.id,
      'the road between belongs to nobody',
    );
    assert.equal(
      w.ownerAt(h[0] - at(16, 0)[0] + 0.5, h[1] - at(16, 0)[1] + 0.5),
      '',
      'the road on the other side is not theirs',
    );
    assert(!w.empty(f), 'a field under a thing counts as empty');
    assert.deepEqual(w.stands(f), ['Bridge town']);
    // what shuts the way leaves the middle of the road open, and the chat hears it
    A.force = 900;
    const s = w.make(
        A,
        `({name:'Wall',things:{${tower.replace('{', `{at:${J(at(16, -11))},`)}},build:[{wall:'stone',from:${J(at(4, 12))},to:${J(at(30, 12))}}]})`,
      ),
      n = ID(s);
    assert(
      w.wallAt(cell(15, 12)) > 0 && w.wallAt(cell(17, 12)) > 0 && !(w.wallAt(cell(16, 12)) > 0),
      'the way is shut',
    );
    assert(
      s.notes.some((e) => /leave the middle of the road between two fields open/.test(e)),
      s.notes.join(),
    );
    const t = us(n)[0];
    assert.equal(t.why, 'way');
    for (let b = -14; b <= 14; b++) assert(!w.hard(cell(16, b)), 'a tower stands on the way');
    // past the land it ends, and it is said
    const o = w.make(A, `({name:'Long floor',build:[{floor:'#ffffff',from:${J(at(-30, -13))},to:${J(at(80, -13))}}]})`);
    assert(
      o.notes.some((e) => /past the edge of the land/.test(e)),
      o.notes.join(),
    );
    assert(!w.floor.get(cell(-15, -13)) && w.floor.get(cell(46, -13)) && !w.floor.get(cell(47, -13)));
    // taken away: nothing is left on either side, and what lay under it is there again
    const u = ID(w.make(A, `({name:'Carpet',build:[{floor:'#111111',from:${J(at(20, 7))},to:${J(at(24, 7))}}]})`));
    assert.equal(w.floor.get(cell(22, 7))[1], u);
    w.remove(u);
    assert.equal(w.floor.get(cell(22, 7))[1], id, 'the floor under the carpet is gone');
    w.remove(id);
    for (const a of [-4, 16, 40]) assert(!w.floor.get(cell(a, 7)), 'a rest at ' + a);
    assert(w.wallAt(cell(15, 12)) > 0, 'the wall of another move went too');
    w.remove(n);
    w.remove(ID(o));
    assert(w.empty(f));
    // a neighbour of somebody else is not joined
    assert.equal(w.soil(B, w.homeOf(B)), null);
  });
  await test('land: a move from before the field stays as it was, and one over two fields comes back the same out of its data', () => {
    const o = world(),
      J = JSON.stringify,
      long = (a) =>
        `({name:'Long',build:[{floor:'#ffffff',from:${J([-40, 0])},to:${J([40, 0])}},{floor:'#ffffff',from:${J([0, -40])},to:${J([0, 40])}}]})`,
      count = (w, id) => {
        let n = 0;
        for (const [, v] of w.floor) if (v[1] === id) n++;
        return n;
      };
    const a = ID(o.w.make(o.A, long())),
      n = count(o.w, a);
    grow(o.w, o.A);
    const m = o.w.moves.get(a),
      again = { id: a, ord: m.ord, data: JSON.parse(m.json), quiet: true, built: true, on: m.on };
    o.w.remove(a, true);
    assert(!o.w.make(o.A, m.code, again).error);
    assert.equal(count(o.w, a), n, 'an old move grew over the new field at the next start');
    const b = ID(o.w.make(o.A, long(), { replace: a })),
      k = count(o.w, b),
      t = o.w.moves.get(b);
    assert(k > n, 'made anew it does not reach the field');
    o.w.remove(b, true);
    assert(
      !o.w.make(o.A, t.code, { id: b, ord: t.ord, data: JSON.parse(t.json), quiet: true, built: true, on: t.on }).error,
    );
    assert.equal(count(o.w, b), k);
    // builders lay it cell by cell, over the border too
    const q = two(),
      c = ID(
        q.w.make(
          ((q.A.force = 600), q.A),
          `({name:'Masons',things:{mason:{count:3,speed:6,work:9,at:${J(q.at(12, 2))},look:[[0,0,0,.6,1.5,.6,'#777777']]}},build:[{wall:'wood',by:'mason',from:${J(q.at(12, 4))},to:${J(q.at(21, 4))}}]})`,
        ),
      );
    step(q.w, 60);
    assert.equal(q.w.moves.get(c).todo, 0, 'not finished: ' + q.w.moves.get(c).todo);
    assert(q.w.wallAt(q.cell(20, 4)) > 0 && q.w.wallAt(q.cell(13, 4)) > 0);
  });
  await test('land: a move stands on the field it was made for, with the same laws, and goes from one field to the other', () => {
    const { w, A, B } = world(),
      f = grow(w, A),
      h = w.home(A),
      m = w.mid(A, f.id),
      on = (id) => [...w.units.values()].filter((u) => u.m === id).map((u) => [Math.round(u.x), Math.round(u.z)]),
      near = (id, at) => on(id).every(([x, z]) => Math.abs(x - at[0]) < 16 && Math.abs(z - at[1]) < 16);
    const a = ID(w.make(A, box('Bench'), { field: 2 }));
    assert(on(a).length && near(a, m), JSON.stringify(on(a)));
    const b = ID(w.make(A, box('Lamp')));
    assert(near(b, h));
    const c = ID(w.make(A, box('Lamp'), { replace: b, field: 2 }));
    assert(near(c, m), 'the thing stayed at home');
    assert(!on(b).length || c === b);
    const d = ID(w.make(A, box('Lamp'), { replace: c, field: 1 }));
    assert(near(d, h), 'it does not come home');
    const e = ID(w.make(A, box('Bench two'), { replace: a }));
    assert(near(e, m), 'a changed thing leaves its field when nobody names the field');
    assert(/no field/i.test(w.make(A, box('Bench'), { field: 7 }).error || ''), 'field 7 is not there');
    assert(w.make(B, box('Gift'), { in: A.id, field: 2 }).error, 'a stranger builds on a field');
    A.friends = [B.id];
    B.friends = [A.id];
    const g = ID(w.make(B, box('Gift'), { in: A.id, field: 2 }));
    assert(near(g, m));
    assert.equal(w.moves.get(g).in, A.id);
    // the laws of the world hold on all of its land
    ID(w.make(A, "({name:'Rules',rules:{let:{build:'all'}}})"));
    const C = w.join({ name: 'Clara' });
    ID(w.make(C, box('Tent'), { in: A.id, field: 2 }));
    const u = w.units.get(C.hero);
    w.jump(u, [m[0] + 4, m[1] + 4, 0]);
    step(w, 1);
    assert.equal(u.land, A.id, 'a visitor on a field is not in the world of its owner');
    ID(w.make(A, "({name:'Rules two',rules:{let:{build:'nobody'}}})"));
    assert(w.make(C, box('Tent two'), { in: A.id, field: 2 }).error, 'the law does not hold on the field');
  });
  await test('land: a field with something on it stays, an empty one goes, and its plot is free again', () => {
    const { w, A } = world(),
      f = grow(w, A, { paid: 50 }),
      m = ID(w.make(A, box('Bench'), { field: 2 }));
    assert(!w.empty(f));
    w.remove(m);
    assert(w.empty(f));
    const at = w.mid(A, f.id);
    w.shed(A, f);
    assert.equal(w.ownerAt(at[0], at[1]), '');
    assert.equal(A.fields.length, 0);
    assert.equal(w.price(A), 50);
    const g = grow(w, A);
    assert.equal(g.plot, f.plot, 'the free plot is not used again');
    assert.notEqual(g.id, f.id);
  });
  await test('land: whoever goes for good leaves nothing on the fields either', () => {
    const { w, A } = world(),
      f = grow(w, A),
      at = w.mid(A, f.id);
    ID(w.make(A, box('Bench'), { field: 2 }));
    w.leave(A.id);
    assert.equal(w.ownerAt(at[0], at[1]), '');
    assert(!w.acres.size && ![...w.moves.values()].some((m) => m.p === A.id));
  });
  await test('land: 300 more things have room with one field, and not 301', () => {
    const { w, A } = world(),
      room = L.MAX_PER_PLAYER,
      many = (n, o) => {
        let r,
          left = n;
        while (left > 0) {
          const k = Math.min(left, 100);
          r = w.make(A, box('Row ' + left, '', k), o);
          if (r.error) return r;
          left -= k;
        }
        return r;
      };
    const a = many(room - 1);
    /* the own person is one of them */ assert(!a.error, a.error);
    assert(w.make(A, box('One more')).error, 'more than the home has room for');
    grow(w, A);
    const r = many(L.FIELD.things, { field: 2 });
    assert(!r.error, r.error);
    assert(w.make(A, box('One more'), { field: 2 }).error);
  });
  await test('land: greedy players get no coin out of fields, whatever they do with them', () => {
    const { w, A } = world(1000);
    let seed = 7;
    const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
    const acts = { land() {} },
      { Ground } = require('../fields.js'),
      g = new Ground({ W: () => w, base: 'B', limit: () => true, mark() {}, acts: () => acts, best: () => 1 });
    let top = A.coins,
      gifts = 0;
    for (let i = 0; i < 1000; i++) {
      const k = rnd(5),
        had = A.coins,
        n = (A.fields || []).length;
      if (k < 2) g.order(A, 'k', 'buy');
      else if (k < 4) g.order(A, 'k', 'back', String(2 + rnd(9)));
      else if (g.step(A)) gifts++;
      assert(A.coins <= Math.max(top, had) && A.coins <= 1000, `round ${i}: ${had} -> ${A.coins}`);
      assert(Math.abs((A.fields || []).length - n) <= 1);
      assert(A.coins >= 0);
    }
    assert.equal(gifts, 1, 'the gift came ' + gifts + ' times');
    assert(A.coins < 1000);
  });
  await test('land: the gift comes for a real step, once, and to those who took it before there were fields', () => {
    const { w, A, B } = world(0),
      { Ground } = require('../fields.js'),
      best = new Map([
        [A.id, 0.95],
        [B.id, 0.5],
      ]),
      g = new Ground({
        W: () => w,
        base: 'B',
        limit: () => true,
        mark() {},
        acts: () => ({ land() {} }),
        best: (p) => best.get(p.id) || 0,
      });
    const s = g.late(A);
    assert(/gift/.test(s) && /field 2/.test(s) && /some time ago/.test(s), s);
    assert.equal(g.late(A), '');
    assert.equal(g.step(A), '');
    assert(A.fields[0].gift && A.gifted);
    assert.equal(g.late(B), '', 'half as good is no step');
    assert(/^DONE/.test(g.order(A, 'k', 'back', '2')) && A.coins === 0, 'a gift became coins');
    assert.equal(g.step(A), '', 'given back and given again');
    const page = g.page(B, 'k');
    assert(/THE FIRST FIELD IS A GIFT/.test(page) && /COSTS 50 COINS/.test(page) && !/[Pp]lease buy/.test(page), page);
    assert(!/THE FIRST FIELD IS A GIFT/.test(g.page(A, 'k')));
  });
  await test('land: the first rows of a problem are no real step', () => {
    const { Tasks, TASKS } = require('../tasks.js'),
      t = new Tasks(),
      T = TASKS.cellar,
      r = t.solve({ id: 'p9', name: 'Nina' }, 'cellar', { n: 61, points: T.start(61) });
    assert(!r.error, r.error);
    assert(r.share >= L.FIELD.step && r.plainly, 'the rows that everybody sees count as a step: ' + r.share);
  });
};

module.exports.server = async (test) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-land-')),
    port = 27600 + Math.floor(Math.random() * 300),
    base = 'http://localhost:' + port,
    HERE = path.join(__dirname, '..'),
    sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let srv = null,
    log = '';
  const old = process.env.OLD_SERVER,
    start = async (folder = HERE) => {
      srv = spawn(process.execPath, [path.join(folder, 'server.js')], {
        env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, PUBLIC_URL: base }),
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const add = (d) => {
        log += d;
      };
      srv.stdout.on('data', add);
      srv.stderr.on('data', add);
      for (let i = 0; ; i++) {
        await sleep(100);
        try {
          if ((await fetch(base + '/api/world/health')).ok) break;
        } catch (e) {
          void e;
        }
        if (i > 150) throw new Error('the server did not start: ' + log.slice(-900));
      }
    };
  const stop = () => {
      const it = srv;
      if (it.exitCode !== null || it.signalCode) throw new Error('the server ended by itself: ' + log.slice(-1500));
      return new Promise((ok) => {
        it.once('exit', ok);
        it.kill('SIGTERM');
      });
    },
    save = () => sleep(5600);
  const req = async (u, b) => {
    const r = await fetch(
        base + u,
        b === undefined ? {} : { method: 'POST', body: typeof b === 'string' ? b : JSON.stringify(b) },
      ),
      t = await r.text();
    let j = null;
    try {
      j = JSON.parse(t);
    } catch (e) {
      void e;
    }
    return { s: r.status, t, j };
  };
  const join = async (name) => {
      const j = (await req('/api/world/join', { name })).j;
      return { k: j.key, id: j.id || (j.me && j.me.id), name };
    },
    W = (p, u, b) => req(`/w/${p.k}/${u}`, b),
    ok = async (p, u, b = '') => {
      const r = await W(p, u, b);
      assert(/^DONE/.test(r.t), u + ': ' + r.t);
      return r.t;
    },
    coins = async (p) => (await W(p, 'me')).j.coins;
  try {
    if (old)
      await test('land: whoever took a real step before there were fields gets the field at the first next, once, with one sentence why', async () => {
        await start(old);
        const P = await join('Pavel'),
          N = await join('Nina');
        assert(/^COUNTED/.test((await W(P, 'solve/' + ANSWERS[1].id, ANSWERS[1].body)).t));
        await save();
        await stop();
        await start();
        const t = (await W(P, 'next')).t;
        assert(
          /^THE WORLD OF YOUR PERSON HAS GROWN: field 2/.test(t) &&
            /they took it some time ago/.test(t) &&
            /side by side/.test(t),
          t.slice(0, 700),
        );
        assert(!/HAS GROWN/.test((await W(P, 'next')).t));
        assert(!/HAS GROWN/.test((await W(N, 'next')).t), 'a gift without a step');
        await save();
        await stop();
      });
    if (srv && srv.exitCode === null && !srv.signalCode) await stop();
    await start();
    const A = await join('Anna'),
      B = await join('Boris');
    let bench = '';
    await test('land: the first real step brings a field, one hears it first, and it is there for the page, the picture and the way', async () => {
      const poor = await W(A, 'field/buy', '');
      assert(poor.s === 400 && /costs 50 coins/.test(poor.t) && /only the one that fits/.test(poor.t), poor.t);
      const page = (await W(A, 'field')).t;
      assert(/THE FIRST FIELD IS A GIFT/.test(page), page);
      assert(
        /they have 10\. Once they have them: POST \S+\/field\/buy\. Ways to coins/.test(page),
        'how to buy is not said: ' + page,
      );
      assert.match(
        (await W(A, 'make?field=2', box('Bench', '', 1))).t,
        /There is no field 2 in your world.*what it costs: GET field/,
      );
      assert.match((await W(A, 'task/cellar')).t, /They add up: an answer of 97 % brings 15\./);
      const ans = ANSWERS[0],
        r = await W(A, 'solve/' + ans.id, ans.body);
      assert(r.s === 200 && /THE WORLD OF YOUR PERSON HAS GROWN: field 2/.test(r.t), r.t.slice(0, 900));
      const told = (await W(A, 'next')).t;
      assert(
        /THEIR WORLD GREW by a whole field for it \(field 2\)/.test(told),
        'next keeps silent about the field: ' + told.slice(0, 900),
      );
      assert(!/HAS GROWN/.test((await W(A, 'solve/' + ans.id, ans.body)).t), 'twice');
      const t = await ok(A, 'make?field=2', box('Bench', '', 1).replace('box:{', 'box:{at:[3,4],'));
      bench = /\b(m\d+)\b/.exec(t)[1];
      const l = (await W(A, 'look')).t;
      assert(
        /Your world is bigger than its home: field 2, middle \d+,\d+, 1 move/.test(l) && /on field 2/.test(l),
        l.slice(0, 1500),
      );
      const mid = /field 2, middle (\d+),(\d+)/.exec(l).slice(1).map(Number);
      const d = (await W(A, 'do', [{ field: 2 }])).t;
      assert(d.includes(`your person stands on field 2 of your world, its middle is ${mid.join(',')}`), d);
      const me = (await W(A, 'me')).j;
      assert(Math.abs(me.at[0] - mid[0]) < 4 && Math.abs(me.at[1] - mid[1]) < 4, JSON.stringify(me.at));
      const v = (await W(B, 'do', [{ visit: 'Anna', field: 2 }])).t;
      assert(/in front of field 2 of the world of "Anna"/.test(v), v);
      const nine = (await W(A, 'do', [{ field: 9 }])).t;
      assert(/no field "9" in your world. There are: 2/.test(nine), nine);
      assert(/your person is at home/.test((await W(A, 'do', [{ home: true }])).t));
      const ph = (await W(A, 'photo?field=2&about=1')).t;
      assert(ph.includes(mid.join(',')) || ph.includes(String(mid[0])), ph.slice(0, 300));
      assert(/field 2, middle/.test((await W(B, 'world/Anna')).t));
      const no = await W(A, 'field/2/back', '');
      assert(no.s === 400 && /Something stands on field 2: "Bench"/.test(no.t), no.t);
    });
    await test('land: it is all there after a restart, and the server before fields opens the save too, with everything where it stood', async () => {
      await save();
      const mid = /field 2, middle (\d+),(\d+)/.exec((await W(A, 'look')).t)[0],
        place = async () => /"Bench"[^\n]*/.exec((await W(A, 'look?all=1')).t)[0].replace(/#\d+ /, ''),
        seen = await place();
      await stop();
      await start();
      assert((await W(A, 'look')).t.includes(mid), 'the field is gone after a restart');
      assert.equal(await place(), seen);
      await save();
      await stop();
      if (old) {
        await start(old);
        const h = (await req('/api/world/health')).j;
        assert(h && !h.error);
        const g = (await W(A, 'look?all=1')).t;
        assert(/"Bench"/.test(g), 'the older server lost the bench: ' + g.slice(0, 1200));
        const [, x, z] = /middle (\d+),(\d+)/.exec(mid),
          near = (await W(A, `around?x=${x}&z=${z}&r=14`)).t;
        assert(/Bench|box/.test(near), 'it stands somewhere else: ' + near.slice(0, 900));
        await ok(A, 'make', box('New lamp'));
        await save();
        await stop();
        await start();
        const l = (await W(A, 'look?all=1')).t;
        assert(l.includes(mid) && /"Bench"[^\n]*on field 2/.test(l) && /"New lamp"/.test(l), l.slice(0, 1800));
        console.log('      (with the older server)');
      } else {
        console.log('      (without the older server: OLD_SERVER is not set)');
        await start();
      }
      assert.equal(await place(), seen);
    });
    await test('land: the answer of another day gives no second field, and the land is bought with coins', async () => {
      let n = 0;
      for (const a of ANSWERS) {
        const r = await W(A, 'solve/' + a.id, a.body);
        assert(!/HAS GROWN/.test(r.t));
        n++;
      }
      assert(n);
      const had = await coins(A);
      assert(had >= 50, 'the answers brought only ' + had);
      const t = await ok(A, 'field/buy');
      assert(/field 3/.test(t) && /took 50 coins/.test(t), t);
      assert.equal(await coins(A), had - 50);
      const free = /free now: ([a-z, ]+)/.exec((await W(A, 'field')).t);
      assert(!free || /north|east|south|west/.test(free[1]));
      const b = await ok(A, 'field/3/back');
      assert(/25 coins came back/.test(b), b);
      assert.equal(await coins(A), had - 25);
      assert(/^NOT DONE. The home stays/.test((await W(A, 'field/1/back', '')).t));
      const tools = (await req('/mcp/' + A.k, { jsonrpc: '2.0', id: 1, method: 'tools/list' })).j.result.tools;
      assert(tools.some((e) => e.name === 'field'));
      const mcp = async (name, a) =>
        (await req('/mcp/' + A.k, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: a } })).j
          .result.content[0].text;
      assert(/# The land of your person/.test(await mcp('field', {})));
      assert(/^DONE/.test(await mcp('make', { code: box('Tool lamp'), field: '2' })));
      assert(/"Tool lamp"[^\n]*on field 2/.test((await W(A, 'look?all=1')).t));
    });
  } finally {
    if (srv && srv.exitCode === null && !srv.signalCode) await stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
  return log;
};
// answers that arithmetic accepts: better than the rows a problem shows by itself
const F = require('./answers.json'),
  ANSWERS = [
    { id: 'fold', body: { id: 'S1-1', moves: F.hp['S1-1'] } },
    { id: 'labs', body: { s: F.labs['101'] } },
  ];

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
          console.log('FAIL', name, '\n    ', String((e && e.stack) || e).slice(0, 2600));
        }
      };
    if (process.env.PURE !== '0') await module.exports.pure(test);
    await module.exports.server(test);
    console.log(bad ? `${bad} FAILED` : 'all checks passed');
    process.exit(bad ? 1 : 0);
  })();
