// What a find brings: to the one who found it, to those who looked at it, and what it does not bring to somebody who cheats (found-prize.js).
// pure(test) needs no server. All the pages named here are made up.
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { World } = require('../world.js');
const { L } = require('../laws.js');
const { Ground } = require('../fields.js');
const { Problems } = require('../problems.js');
const { Prizes } = require('../prizes.js');
const { FoundWay } = require('../found-way.js');
const { FoundPrize } = require('../found-prize.js');
const { Store } = require('../store.js');

const DAY = 864e5;
const F = L.PRIZE.find;
const ok = (r) => {
  assert(!r.error, r.error);
  return r;
};
const TEXT = [
  [
    'The smallest grid without a straight line',
    'For boards of eleven rows nobody has written down how many stones fit.',
  ],
  ['Which old bell rang at noon', 'Two parish books name different bells and no later page decides between them.'],
  ['A river that changed its bed', 'The maps of three centuries disagree and the year of the change is open.'],
  ['The missing page of a cookbook', 'Every known copy lacks the same leaf and its recipe is only quoted elsewhere.'],
  ['How snails find the way home', 'Marked animals return over a wall and the sign they follow was never named.'],
];
const find = (i, o) =>
  Object.assign(
    {
      title: TEXT[i][0],
      wrong: TEXT[i][1],
      who: 'people who are curious about it',
      solved: 'two people come to the same answer by themselves',
      by: 'count',
      found: { link: `https://forum.example.org/q/${4711 + i}`, since: '2014-05' },
      steps: [
        { what: 'Write down what is known already as a list', by: 'a person', min: 10, out: 'a list' },
        { what: 'Compare two sources with each other', by: 'a person', min: 20, out: 'a table' },
      ],
    },
    o,
  );

// a small world with real land, the problems, the way of a find and the table of the prizes. home: who lives with whom
function village(names, home = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-find-'));
  const t = { now: Date.UTC(2026, 11, 24, 12), letters: [], strange: new Set(), hand: new Set(), dir };
  const file = path.join(dir, 'found.json');
  const db = new Store(path.join(dir, 'w.jsonl'));
  db.load();
  const w = (t.w = new World({ now: () => t.now }));
  for (const name of names) {
    t[name] = w.join({ name });
    t[name].coins = 0;
  }
  const house = (id) => home[(w.players.get(id) || {}).name] || id;
  const near = (a, b) => a !== b && house(a) === house(b);
  const ground = new Ground({
    W: () => w,
    base: 'B',
    limit: () => true,
    mark() {},
    acts: () => ({ land() {} }),
    best: () => 0,
  });
  const mark = () => {};
  t.way = new FoundWay({
    P: () => t.P,
    W: () => w,
    file,
    now: () => t.now,
    hand: () => t.hand,
    placed: (id) => !t.strange.has(id),
  });
  t.P = new Problems({
    db,
    dir,
    W: () => w,
    now: () => t.now,
    home: near,
    hand: () => t.hand,
    judges: (s, l) => t.way.judges(s, l),
    mayFind: (id) => t.way.full(id),
    shut: (s, o) => t.way.shut(s, o),
    changed: (r) => t.way.changed(r),
    tell: (id, o) => t.letters.push(Object.assign({ to: id }, o)),
  });
  t.Z = t.P.prizes = new Prizes({
    W: () => w,
    TASKS: {},
    tasks: () => ({}),
    finds: () => null,
    P: () => t.P,
    near: (a, b) => t.P.near(a, b),
    mark,
    told: (p, f, q) => ground.told(p, f, q),
    dir,
  });
  t.F = t.way.prize = new FoundPrize({
    Z: t.Z,
    P: () => t.P,
    W: () => w,
    mark,
    placed: (id) => !t.strange.has(id),
    now: () => t.now,
  });

  let clock = 1.7e9;
  const write = (at, o) => {
    fs.writeFileSync(at, JSON.stringify(o));
    clock += 5;
    fs.utimesSync(at, clock, clock);
  };
  const files = {},
    words = {};
  t.fields = (p) => (p.fields || []).length;
  t.sweep = () => {
    t.P.hands();
    t.Z.sweep();
    t.way.sweep();
  };
  t.bring = (p, i, o) => ok(t.P.bring(p, find(i, o), 'k', 'ip' + i)).r.id;
  t.look = (p, id, o = { ok: true, why: 'I opened the page and it is open' }) => {
    t.now += 1000;
    return ok(t.P.look(p, id, o, 'k'));
  };
  t.result = (p, id, step = 1, kind = 'whole') =>
    ok(t.P.result(p, id, { step, kind, text: `${p.name} did step ${step}: here is what came out, in ten lines.` }, 'k'))
      .e.n;
  t.try = (p, id, n, same = true) => ok(t.P.check(p, id, n, { same, how: 'I did it anew at home, step by step' }, 'k'));
  // a keeper takes the file in, and the world reads it
  t.merge = (id) => {
    files[id + '.json'] = t.way.gift(t.P.W().players.get(t.P.state(t.P.get(id)).finder), t.P.state(t.P.get(id))).file;
    write(file, { at: 1, files });
    t.sweep();
  };
  t.word = (id, o) => {
    words[id] = o;
    write(path.join(dir, 'problems.json'), words);
    t.sweep();
  };
  t.got = (p, what) => t.letters.filter((l) => l.to === p.id && l.what === what);
  t.end = () => fs.rmSync(dir, { recursive: true, force: true });
  return t;
}

async function pure(test) {
  await test('finder: a keeper sends a find back: they hear why, once, and with other words two look anew, but the first coins do not come a second time', () => {
    const t = village(['Vera', 'Emil', 'Sato', 'Lena']),
      id = t.bring(t.Vera, 0),
      state = () => t.P.state(t.P.get(id)).state,
      stage = () => t.way.stage(t.P.state(t.P.get(id)));
    t.look(t.Emil, id);
    t.look(t.Sato, id);
    assert.equal(stage(), 'ready');
    t.now += 1000;
    const why = 'The table on that page has the answer in its last row',
      at = new Date(t.now).toISOString();
    t.word(id, { do: 'back', why, at });
    assert.deepEqual([state(), stage()], ['back', 'back']);
    const heard = () => t.got(t.Vera, 'back').map((l) => l.text);
    assert.deepEqual(heard(), [why]);
    t.word(id, { do: 'back', why, at, note: 'the list was saved once more' });
    assert.deepEqual(heard(), [why], 'said twice');
    t.now += 1000;
    ok(
      t.P.change(t.Vera, id, {
        wrong: 'The table goes up to ten, and for eleven nobody has written down a number so far.',
      }),
    );
    assert.deepEqual([state(), stage()], ['new', 'look'], 'the old looks were for other words');
    t.look(t.Emil, id);
    t.look(t.Lena, id);
    t.sweep();
    assert.equal(stage(), 'ready');
    assert.equal(t.Vera.coins, F.ready, 'paid twice');
  });
  await test('finder: a little when two others say yes, the rest when it is taken in, and each of it once', () => {
    const t = village(['Vera', 'Emil', 'Sato', 'Lena']),
      id = t.bring(t.Vera, 0);
    t.look(t.Emil, id);
    assert.equal(t.Vera.coins, 0, 'one yes is no yes');
    t.look(t.Sato, id);
    assert.equal(t.Vera.coins, F.ready);
    t.sweep();
    t.look(t.Lena, id);
    t.sweep();
    assert.equal(t.Vera.coins, F.ready, 'paid twice');
    t.merge(id);
    t.sweep();
    t.sweep();
    assert.equal(t.Vera.coins, F.coins);
    const l = t.got(t.Vera, 'main');
    assert.equal(l.length, 1);
    assert.equal(l[0].coins, F.coins - F.ready, 'the letter names another number');
    assert.equal(t.fields(t.Vera), 0, 'land for finding alone');
    t.end();
  });

  await test('finder: whoever looked has three coins when it turns out that they were right, and never before', () => {
    const t = village(['Vera', 'Emil', 'Sato', 'Lena', 'Omar']),
      a = t.bring(t.Vera, 0),
      b = t.bring(t.Vera, 1);
    t.look(t.Emil, a);
    t.look(t.Lena, a, { ok: false, why: 'I did not like the title' });
    t.look(t.Sato, a);
    t.sweep();
    assert.deepEqual([t.Emil.coins, t.Sato.coins, t.Lena.coins], [0, 0, 0], 'a yes alone brings nothing');
    t.look(t.Omar, a);
    t.merge(a);
    t.sweep();
    assert.deepEqual([t.Emil.coins, t.Sato.coins, t.Lena.coins], [F.look, F.look, 0]);
    assert.equal(t.Omar.coins, 0, 'it was ready already, so nobody needed this yes');
    assert.equal(t.got(t.Emil, 'eyes').length, 1);
    // two say what is missing: it counts when the finder mends it
    t.look(t.Emil, b, { ok: false, why: 'The page says 1820 and not 1920' });
    t.look(t.Sato, b, { ok: false, why: 'The year is wrong' });
    t.sweep();
    assert.equal(t.P.state(t.P.get(b)).state, 'back');
    assert.equal(t.Emil.coins, F.look, 'two who say no to everything would live from it');
    t.now += 60e3;
    ok(
      t.P.change(t.Vera, b, { wrong: 'Two parish books of 1820 name different bells and no later page decides.' }, 'k'),
    );
    t.sweep();
    t.sweep();
    assert.deepEqual([t.Emil.coins, t.Sato.coins], [2 * F.look, 2 * F.look]);
    t.end();
  });

  await test('finder: a yes to something that comes back brings nothing, and five looks a day at most are paid', () => {
    const names = ['Emil', 'Sato', ...Array.from({ length: 7 }, (_, i) => 'Finder' + 'ABCDEFG'[i])],
      t = village(names),
      ids = [];
    for (let i = 0; i < 5; i++) ids.push(t.bring(t[names[2 + i]], i));
    ids.push(
      t.bring(t.FinderF, 0, {
        title: 'Counting the steps of a tower',
        wrong: 'Visitors report different numbers for one staircase.',
        found: { link: 'https://forum.example.org/q/9001', since: '2015' },
      }),
    );
    for (const id of ids) {
      t.look(t.Emil, id);
      t.look(t.Sato, id);
    }
    for (const id of ids) t.merge(id);
    t.sweep();
    assert.equal(t.Emil.coins, F.looks * F.look);
    t.now += DAY;
    t.sweep();
    assert.equal(t.Emil.coins, (F.looks + 1) * F.look, 'the sixth is not lost, it comes on the next day');
    const c = t.bring(t.FinderG, 1, {
      title: 'Why the clock stops at four',
      wrong: 'Three repairs found no fault in the works of it.',
      found: { link: 'https://forum.example.org/q/9002', since: '2016' },
    });
    t.look(t.Emil, c);
    t.look(t.Sato, c);
    t.word(c, { do: 'back', why: 'The page is empty', at: new Date(t.now + 1000).toISOString() });
    t.now += DAY;
    t.sweep();
    assert.equal(t.Emil.coins, (F.looks + 1) * F.look, 'a keeper sent it back, and the yes was paid');
    t.end();
  });

  await test('finder: a first result from another house that somebody else got too is one field, three such fields for ever, and only once it is taken in', () => {
    const t = village(['Vera', 'Emil', 'Sato', 'Lena', 'Omar'], { Vera: 'v', Lena: 'v' }),
      ids = [];
    for (let i = 0; i < 4; i++) {
      const id = t.bring(t.Vera, i);
      ids.push(id);
      t.look(t.Emil, id);
      t.look(t.Sato, id);
      if (i) t.merge(id);
    }
    // from the house of the finder: no; nobody has tried it: no; tried by the house of the finder only: no; it does not work: no
    const [a, b, c, d] = ids;
    t.try(t.Emil, b, t.result(t.Lena, b));
    t.sweep();
    assert.equal(t.fields(t.Vera), 0, 'the house of the finder');
    const n = t.result(t.Emil, b);
    t.sweep();
    assert.equal(t.fields(t.Vera), 0, 'nobody has tried it');
    t.try(t.Vera, b, n);
    t.sweep();
    assert.equal(t.fields(t.Vera), 0, 'the finder says so');
    t.try(t.Sato, b, n);
    t.sweep();
    t.sweep();
    assert.equal(t.fields(t.Vera), 1);
    assert.equal(t.got(t.Vera, 'alive').length, 1);
    t.try(t.Omar, b, t.result(t.Sato, b, 2));
    t.sweep();
    assert.equal(t.fields(t.Vera), 1, 'one problem, two fields');
    // not taken in yet: it waits, and comes with the file
    t.try(t.Sato, a, t.result(t.Emil, a));
    t.sweep();
    assert.equal(t.fields(t.Vera), 1, 'the big part waits until it is in');
    t.merge(a);
    assert.equal(t.fields(t.Vera), 2);
    t.try(t.Sato, c, t.result(t.Emil, c));
    t.sweep();
    assert.equal(t.fields(t.Vera), 3);
    t.try(t.Sato, d, t.result(t.Emil, d));
    t.sweep();
    assert.equal(t.fields(t.Vera), F.alive, 'three of them for ever');
    t.end();
  });

  await test('finder: somebody whose house the game does not know makes no find alive, nor does a step that a helper added', () => {
    const t = village(['Vera', 'Emil', 'Sato', 'Omar']),
      id = t.bring(t.Vera, 0);
    t.look(t.Emil, id);
    t.look(t.Sato, id);
    t.merge(id);
    t.strange.add(t.Omar.id);
    t.try(t.Omar, id, t.result(t.Emil, id));
    t.sweep();
    assert.equal(t.fields(t.Vera), 0, 'tried by somebody without a house');
    const s = ok(
      t.P.step(t.Emil, id, { what: 'Say hello to the river', by: 'a person', min: 5, out: 'a hello' }, 'k'),
    ).n;
    t.try(t.Sato, id, t.result(t.Emil, id, s));
    t.sweep();
    assert.equal(t.fields(t.Vera), 0, 'a step that nobody had looked at');
    t.strange.delete(t.Omar.id);
    t.sweep();
    assert.equal(t.fields(t.Vera), 1, 'they opened the page, so now it counts');
    t.end();
  });

  // solved by Emil, tried by Sato
  const solved = (t, id, by = t.Emil, other = t.Sato) => {
    const n = t.result(by, id);
    t.try(other, id, n);
    ok(t.P.solved(by, id, { result: n, text: 'It is counted.' }, 'k'));
    t.sweep();
    t.now += 60e3;
  };
  const done = (t, o) => Object.assign({ do: 'pay', why: 'Good work.', at: new Date(t.now).toISOString() }, o);

  await test('finder: solved and seen by a keeper is two fields, four for a big one or an answer that nobody had, on top of what the solvers get', () => {
    for (const [o, finder, solver] of [
      [{ class: 'small' }, F.field, L.PRIZE.small],
      [{ class: 'small', new: 1 }, F.field, L.PRIZE.small],
      [{ class: 'middle' }, F.field, L.PRIZE.middle],
      [{ class: 'big' }, F.big, L.PRIZE.big],
      [{ class: 'middle', new: 1 }, F.big, L.PRIZE.middle],
    ]) {
      const t = village(['Vera', 'Emil', 'Sato']),
        id = t.bring(t.Vera, 0);
      t.look(t.Emil, id);
      t.look(t.Sato, id);
      t.merge(id);
      solved(t, id);
      const was = t.fields(t.Vera);
      assert.equal(was, 1, 'only the one for being alive, before a keeper has looked');
      assert(
        t.Z.open().some((e) => e.key === id && e.find),
        'the keeper does not see it',
      );
      t.word(id, done(t, o));
      t.sweep();
      assert.equal(t.fields(t.Vera) - was, finder, JSON.stringify(o));
      assert.equal(t.fields(t.Emil), solver, JSON.stringify(o));
      assert.equal(t.got(t.Vera, 'paid').length, 1);
      assert(!t.Z.open().some((e) => e.key === id), 'it still waits for the keeper');
      t.end();
    }
  });

  await test('finder: a no of the keeper, a find that is not taken in, or one that was known already brings no land', () => {
    const t = village(['Vera', 'Emil', 'Sato']),
      [a, b] = [t.bring(t.Vera, 0), t.bring(t.Vera, 1)];
    for (const id of [a, b]) {
      t.look(t.Emil, id);
      t.look(t.Sato, id);
    }
    t.merge(a);
    solved(t, a);
    solved(t, b);
    t.word(a, done(t, { do: 'nopay', class: undefined }));
    t.word(b, done(t, { class: 'middle' }));
    assert.equal(t.fields(t.Vera), 1);
    assert.equal(t.got(t.Vera, 'paid').length, 0);
    t.merge(b);
    t.sweep();
    assert.equal(t.fields(t.Vera), 2 + F.field, 'it came in later, and now it counts');
    t.end();
  });

  await test('finder: who found it and solved it alone has the prize for solving and nothing on top, also through a second account at home', () => {
    for (const who of ['Vera', 'Lena']) {
      const t = village(['Vera', 'Lena', 'Emil', 'Sato'], { Vera: 'v', Lena: 'v' }),
        id = t.bring(t.Vera, 0);
      t.look(t.Emil, id);
      t.look(t.Sato, id);
      t.merge(id);
      solved(t, id, t[who], t.Sato);
      t.word(id, done(t, { class: 'middle' }));
      assert.equal(t.fields(t[who]), L.PRIZE.middle, who);
      assert.equal(t.fields(t.Vera) + t.fields(t.Lena), L.PRIZE.middle, who);
      t.end();
    }
  });

  await test('finder: seven fields at most without anything new, whichever way they came, and what found no place comes when there is room', () => {
    const t = village(['Vera', 'Emil', 'Sato']),
      v = t.Vera,
      W = t.w;
    v.coins = 1e4;
    for (let i = 0; i < L.FIELD.bought; i++) assert(W.grow(v, { paid: W.price(v) }));
    assert(W.grow(v, { gift: 1 }));
    v.gifted = 1;
    t.Z.won(v).four = { n: 1, got: 0 };
    t.Z.won(v).folk = { n: 1, got: 0 };
    t.Z.give(v);
    assert.equal(t.fields(v), 6);
    for (let i = 0; i < 2; i++) {
      const id = t.bring(v, i);
      t.look(t.Emil, id);
      t.look(t.Sato, id);
      t.merge(id);
      t.try(t.Sato, id, t.result(t.Emil, id));
    }
    t.sweep();
    assert.equal(t.fields(v), L.PRIZE.plain);
    assert.equal(W.price(v), 0);
    // the other way round: with land from finds and from help, coins buy less
    const u = village(['Vera', 'Emil', 'Sato']),
      x = u.Vera;
    x.coins = 1e4;
    x.won = { four: { n: 1, got: 0 }, folk: { n: 1, got: 0 }, alive: { n: 3, got: 0 } };
    u.Z.give(x);
    u.w.grow(x, { gift: 1 });
    assert(u.w.grow(x, { paid: u.w.price(x) }));
    assert.equal(u.w.price(x), 0);
    assert.equal(u.w.grow(x, { paid: 1 }), null);
    assert.equal(u.fields(x), L.PRIZE.plain);
    // a field from a real answer never counts among them
    x.won.r9 = { n: 8, got: 0 };
    u.Z.give(x);
    assert.equal(u.fields(x), L.PRIZE.plain + 8);
    t.end();
    u.end();
  });

  await test('finder: every letter about a find has a sentence for the chat and one for the page, with what it brought', () => {
    const { Desk } = require('../desk.js');
    const q = (s) => JSON.stringify(String(s));
    const page = Object.fromEntries(
      ['en', 'ru'].map((l) => [
        l,
        JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'client', 'lang', `${l}.json`), 'utf8')),
      ]),
    );
    const o = { id: 'r7', title: 'A river' };
    for (const [what, more, said] of [
      ['ready', { coins: 3 }, /3 coins.*GET problem\/r7\/give/],
      ['ready', {}, /say yes.*coins come when.*GET problem\/r7\/give/],
      ['main', { coins: 7 }, /open collection.*7 coins/],
      ['main', {}, /open collection/],
      ['eyes', { coins: 3 }, /right: 3 coins/],
      ['alive', { n: 1, nos: [4] }, /ALIVE.*1 field more for their world: 4/],
      ['alive', { n: 0, nos: [] }, /waits until there is room/],
      [
        'paid',
        { n: 2, nos: [4, 5], text: 'Fine "work"' },
        /IS SOLVED.*2 fields more for their world: 4, 5.*Fine \\"work\\"/,
      ],
    ]) {
      const s = Desk.line({ what, ...o, ...more }, q);
      assert.match(s, said);
      assert(!/undefined|something new at/.test(s), s);
      for (const l of ['en', 'ru']) {
        assert(page[l]['mp_' + what], `${l} has no mp_${what}`);
        assert(
          page[l]['mp_' + what].includes('{what}') && page[l]['mp_' + what].includes('{gain}'),
          `${l}: mp_${what}`,
        );
      }
    }
    for (const l of ['en', 'ru'])
      for (const k of ['mp_got', 'mp_land', 'mp_wait']) assert(page[l][k], `${l} has no ${k}`);
  });
}
module.exports = { pure, village, find };
