// Many people at one place: the picture of it is made and packed once for all of them, and nobody gets what belongs to another one.
// pure(test) starts one server for the last check; people.js counts by hand how many people one server carries
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  path = require('path'),
  zlib = require('zlib'),
  { World } = require('../world.js'),
  { Fly } = require('../fly.js'),
  { Race } = require('../race.js'),
  { Piece, pack } = require('../doors/pack.js'),
  live = require('../doors/live.js'),
  { GUESTS } = require('../limit.js'),
  { ownServer } = require('./own-server.js');
const CAT = `({name:'Cat',things:{cat:{speed:2,look:[[0,0,0,1,1,1,'#ffffff']],think(me){return{go:[me.home[0]+5,me.home[1]]}}}}})`;
// Anna, Boris and Cleo on the common land, all three around the well; Anna's cat runs at her home
function village() {
  const w = new World({}),
    fly = new Fly({ world: () => w }),
    race = (fly.race = new Race({ world: () => w, fly }));
  fly.load();
  race.load();
  live.meet({ spaces: null, entry: null, stats: null, fly, race });
  const [A, B, C] = ['Anna', 'Boris', 'Cleo'].map((name) => w.join({ name }));
  assert(!w.make(A, CAT).error);
  const step = (n = 1) => {
    for (; n--;) w.step();
  };
  step();
  // what one person gets, as the page reads it: plain, and the same out of the packed bytes
  const get = (me, since = 0, v = w.view(96, 96, 54)) => {
    const a = live.made(w, v, since, me),
      text = a.l.map((p) => (p instanceof Piece ? p.text : p)).join('');
    assert.equal(zlib.gunzipSync(live.packed(a)).toString(), text, 'packed it says something else');
    return { a, text, j: JSON.parse(text), shared: a.l.filter((p) => p instanceof Piece).map((p) => p.text) };
  };
  return { w, fly, A, B, C, step, get };
}
async function pure(test) {
  await test('many: pieces that were packed alone are one whole gzip when they are laid together', () => {
    for (let i = 0; i < 120; i++) {
      const text = () => 'aЖ"x7'.repeat(Math.floor(Math.random() * [1, 40, 9000][i % 3])) + Math.random(),
        l = [text(), new Piece(text()), i % 2 ? '' : text(), new Piece(i % 5 ? text() : ''), text()],
        said = l.map((p) => (p instanceof Piece ? p.text : p)).join('');
      // gunzip looks at the sum and the length at the end too
      assert.equal(zlib.gunzipSync(pack(l)).toString(), said);
    }
  });
  await test('many: whoever says that they take nothing packed gets it as it is', () => {
    const { takes } = require('../doors/pack.js'),
      of = (s) => takes({ headers: { 'accept-encoding': s } });
    assert.deepEqual(['gzip', 'br, gzip', 'gzip;q=0.5, br', 'GZIP'].map(of), [true, true, true, true]);
    assert.deepEqual(['gzip;q=0', 'gzip; q=0.000, br', 'identity', '', undefined].map(of), [
      false,
      false,
      false,
      false,
      false,
    ]);
  });
  await test('many: who looks at the same plots in the same step gets the same picture, made once', () => {
    const { w, A, B, step, get } = village();
    let made = 0;
    const rows = w.rows;
    w.rows = function (r) {
      made++;
      return rows.call(this, r);
    };
    const a = get(A, 0, w.view(96, 96, 54));
    const once = made;
    assert(once > 0 && a.j.u.length >= 3, 'the picture is empty');
    for (let i = 0; i < 50; i++) {
      const b = get(i % 2 ? B : null, 0, w.view(97 + (i % 5), 95, 54));
      assert.equal(b.a.pic, a.a.pic);
      assert.equal(live.packed(b.a), live.packed(get(null).a), 'the same bytes were packed again');
    }
    assert.equal(made, once, 'the picture was made again for somebody else');
    step();
    assert.notEqual(get(B).a.pic, a.a.pic, 'the next step still shows the old picture');
    // a plot that changes between two steps is told at once, not at the next step
    const before = get(B).j.v,
      home = w.homeOf(A);
    w.stir(home, true);
    assert.notDeepEqual(get(B).j.v, before);
  });
  await test('many: two people never get what belongs to the other one, and it is never in the part that is kept', () => {
    const { w, A, B, C, get } = village();
    // far away, where neither of them stands: their own person comes to its owner alone
    const far = w.view(3000, 3000, 20),
      body = (p) => w.body(p).id;
    for (const [me, other] of [
      [A, B],
      [B, A],
    ]) {
      const r = get(me, 0, far);
      assert(
        r.j.u.some((u) => u[0] === body(me)),
        'the own person is lost from sight',
      );
      assert(!r.j.u.some((u) => u[0] === body(other)), 'the person of somebody else came along');
      assert(!r.shared.join('').includes(`[${body(me)},`), 'somebody is in the part for all');
    }
    assert.equal(get(null, 0, far).j.u.length, 0);
    // news about the things of one person, far from the eye of both
    w.news('robbed', { p: C.id, who: 'Cleo', owner: 'Anna', coins: 7 });
    w.events[w.events.length - 1][Symbol.for('mm.at')] = [900, 900];
    const [a, b, c, none] = [A, B, C, null].map((p) => get(p));
    const heard = (r) => r.j.ev.filter((e) => e.type === 'robbed').length;
    assert.deepEqual([a, b, c, none].map(heard), [1, 0, 1, 0]);
    for (const r of [a, b, c, none])
      assert(!r.shared.join('').includes('robbed'), 'a private line is in the part for all');
    assert.deepEqual(
      a.j.ev.map((e) => e.n),
      a.j.ev.map((e) => e.n).sort((x, y) => x - y),
      'the page skips what comes out of its order',
    );
    // who asks first does not matter
    assert.equal(heard(get(B)), 0);
    assert.equal(heard(get(A)), 1);
  });
  await test('many: who has shut somebody out does not see them fly, and all the others still do', () => {
    const { w, fly, A, B, C, get } = village();
    for (const p of [A, B]) {
      const g = fly.go(p, { d: 'five' });
      assert(g.k, JSON.stringify(g));
      fly.tick({ k: g.k, p: [[10, 96, 5, 96]], q: [1, 0, 0, 0], v: [0, 0, 0] });
    }
    const names = (r) => (r.j.fly || []).map((f) => f[1]).sort();
    assert.deepEqual(names(get(C)), ['Anna', 'Boris']);
    A.closed = [B.id];
    for (const order of [
      [C, A, B, null],
      [B, A, null, C],
    ]) {
      w.mv++; // a new picture, asked for by somebody else first
      const by = new Map(order.map((p) => [p, get(p)]));
      assert.deepEqual(names(by.get(A)), ['Anna']);
      assert.deepEqual(names(by.get(B)), ['Boris']);
      assert.deepEqual(names(by.get(C)), ['Anna', 'Boris']);
      assert.deepEqual(names(by.get(null)), ['Anna', 'Boris']);
    }
  });
  await test('many: nothing that happens is lost between two questions, however many ask in the same step', () => {
    const { w, A, B, step, get } = village(),
      u = w.body(A),
      page = { A: { p: A, n: 0, had: [] }, B: { p: B, n: 0, had: [] } },
      ask = (o) => {
        const r = get(o.p, o.n);
        for (const e of r.j.ev) if (e.n > o.n && e.type === 'say') o.had.push(e.text);
        o.n = Math.max(o.n, r.j.seq);
      };
    const said = [];
    for (let i = 0; i < 60; i++) {
      if (i % 3 === 0) step();
      ask(i % 2 ? page.A : page.B);
      // after the first one has asked, in the middle of a step
      w.ev('say', { id: u.id, text: 's' + i });
      said.push('s' + i);
      ask(page.B);
      if (i % 7 === 0) ask(page.A);
    }
    step();
    ask(page.A);
    ask(page.B);
    assert.deepEqual(page.A.had, said);
    assert.deepEqual(page.B.had, said);
  });
  await test('many: no question of a page goes through all players, and the number of worlds is right all the same', () => {
    const { w, A, B, C, get } = village(),
      worlds = () => [...w.players.values()].filter((p) => w.homeOf(p)).length;
    assert.equal(w.homes, worlds());
    w.leave(C.id);
    const g = w.join({ name: 'Guest', guest: true });
    w.leave(B.id);
    w.leave(g.id);
    w.join({ name: 'Dora' });
    assert.equal(w.homes, 2);
    assert.equal(w.homes, worlds());
    const v = w.view(96, 96, 54);
    w.popular(12); // counted anew three times a minute, for everybody
    const all = w.folk.players.values;
    w.folk.players.values = () => {
      throw new Error('it went through all players');
    };
    try {
      get(A);
      get(null);
      w.chart(v);
      assert.equal(w.list(v, '').all, 2);
    } finally {
      w.folk.players.values = all;
    }
    // who asks for a guest or for the list of worlds hears sums as well
    const code = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    for (const f of ['doors/pages.js', 'doors/live.js', 'look.js'])
      assert(!/players\.values\(\)/.test(code(f)), f + ' goes through all players');
  });
  await test('many: the ceiling for guests is the one that was measured and written down', () => {
    const said = fs.readFileSync(path.join(__dirname, '../../../docs/limits.md'), 'utf8');
    assert.equal(Number((/`limit\.js:GUESTS` is (\d+)/.exec(said) || [])[1]), GUESTS);
  });
  await test('many: after a release no file of the page goes out before the store in front has forgotten the old ones', async () => {
    const at = Date.now(),
      O = await ownServer({ env: { PUBLIC_URL: 'https://moves.example' } });
    try {
      const get = async (u, o) => {
        const r = await fetch(O.base + u, o);
        return [r.status, (await r.text()).length, Date.now() - at, r.headers.get('etag')];
      };
      const [ask, file, none] = await Promise.all(
        ['/api/world/health', '/world/live.js', '/world/no.js'].map((u) => get(u)),
      );
      assert(ask[0] === 200 && none[0] === 404 && file[0] === 200 && file[1] > 1000, [ask, file, none].join(' '));
      // nginx uses what it keeps for less than five seconds (deploy/nginx.conf: proxy_cache_valid 200 4s, counted in whole seconds)
      assert(file[2] >= 5900, `the first file went out ${file[2]} ms after the start`);
      const again = Date.now();
      assert.equal((await get('/world/live.js', { headers: { 'If-None-Match': file[3] } }))[0], 304);
      assert(Date.now() - again < 1500, 'it waits every time');
    } finally {
      await O.end();
    }
    const conf = fs.readFileSync(path.join(__dirname, '../../../deploy/nginx.conf'), 'utf8');
    assert(
      /proxy_cache_valid 200 4s;/.test(conf) && !/proxy_cache_use_stale/.test(conf),
      'nginx keeps files for longer',
    );
  });
}
module.exports = { pure };
