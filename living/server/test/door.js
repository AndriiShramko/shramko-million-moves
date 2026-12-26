// What the door of an inner world means for things: whose maker may not come in stands still, and nothing in there writes, pays or counts outside.
// pure(test) needs no server; the same over HTTP is in inside.js
'use strict';
const assert = require('assert');
const { Spaces } = require('../spaces.js'),
  { L } = require('../laws.js'),
  { ready } = require('../cage.js');

const look = "look: [[0,0,0, 1,1,1, '#ffffff']]";
// it does all at once what a thing can do to reach somebody: it walks, speaks, makes others, writes a letter and pays
const SCOUT = `({ name: 'Scout', words: 'a scout', things: {
  scout: { name: 'Scout', speed: 2, at: [6, 6], ${look}, makes: { kind: 'chick', every: 5, max: 3 },
    think(me, w) { const to = me.n || !w.now ? 'Carl' : (Math.floor(w.t / 7) % 2 ? 'Carl' : 'Anna');
      return { go: [me.home[0] + 9, me.home[1]], say: 'here I am', tell: { to, text: 'what I see' }, give: { to, coins: 1 } }; } },
  chick: { name: 'Chick', max: 0, ${look} } } })`;
const made = (w, p, code, o) => {
  const r = w.make(p, code, o);
  assert(!r.error, r.error);
  return r.move;
};
// Anna has an inner world, Boris is her friend and may come in, Carl may not
const game = (o) => {
  const s = new Spaces(o),
    [A, B, C] = ['Anna', 'Boris', 'Carl'].map((name) => s.common.join({ name }));
  A.lets = 'friends';
  A.friends.push(B.id);
  for (const p of [A, B, C]) p.coins = 50;
  const w = s.open(A.id);
  return { s, A, B, C, w };
};
const run = (s, sec) => {
  for (let i = 0; i < sec * 10; i++) s.step();
};
const letters = (p, type) => p.inbox.filter((e) => !type || e.type === type);

async function pure(test) {
  await ready();
  await test('door: a thing whose maker may not be in this inner world stands still, and goes on when they may again', () => {
    const { s, A, B, w } = game(),
      m = made(w, B, SCOUT, { in: A.id }),
      u = [...m.us].find((e) => e.T.name === 'Scout'),
      x = u.x;
    s.move(A, A.id);
    run(s, 12);
    const at = u.x;
    assert(at > x + 1, 'the scout of a friend does not walk');
    assert(m.us.size > 1, 'it makes nothing');
    assert(letters(A, 'letter').length, 'it does not write to the owner');
    assert(w.said.length, 'it says nothing');
    const all = () => [m.us.size, w.said.length, A.inbox.length, B.inbox.length, B.coins, u.x, u.z, w.events.length];
    A.friends = [];
    s.step();
    const was = all();
    run(s, 30);
    assert.deepEqual(all(), was, 'it goes on while its maker is shut out');
    assert.equal(u.sp, 0, 'its legs move');
    assert(w.moves.has(m.id), 'what somebody has built is gone');
    A.friends.push(B.id);
    run(s, 12);
    assert(A.inbox.length > was[2] && w.said.length > was[1], 'it stands still for ever');
  });
  await test('door: a mistake of a thing goes to its maker only while they may be there', () => {
    const { s, A, B, w } = game(),
      BAD = `({ name: 'Bad', words: 'x', things: { bad: { name: 'Bad', at: [6, 6], ${look},
        think(me, w) { if (w.t > 20) throw new Error('I saw something'); return {}; } } } })`;
    made(w, B, BAD, { in: A.id });
    s.move(A, A.id);
    run(s, 3);
    A.friends = [];
    run(s, 30);
    assert.deepEqual(letters(B, 'error'), []);
    A.friends.push(B.id);
    run(s, 3);
    assert.equal(letters(B, 'error').length, 1);
  });
  await test('door: the field of a thing whose maker may not be there is off', () => {
    const { s, A, B, w } = game();
    made(
      w,
      B,
      `({ name: 'Wind', words: 'x', things: { wind: { name: 'Wind', at: [0, 6], ${look}, field: { r: 9, lift: true } } } })`,
      {
        in: A.id,
      },
    );
    const h = s.move(A, A.id).body(A);
    [h.x, h.z] = [w.home(A)[0], w.home(A)[1] + 5];
    run(s, 2);
    const on = h.lift;
    A.friends = [];
    run(s, 2);
    assert.deepEqual([on, h.lift], [1, 0]);
  });
  await test('door: a thing in an inner world writes and gives only to people who may be there, a person writes to anybody', () => {
    const { s, A, B, C, w } = game();
    const inner = [made(w, B, SCOUT, { in: A.id }), made(w, A, SCOUT)];
    s.move(A, A.id);
    run(s, 40);
    assert(letters(A, 'letter').length, 'nothing comes to somebody who may be there');
    assert.deepEqual([C.inbox, C.coins], [[], 50], 'somebody who may not be there hears of it');
    // the same things on the common land reach him
    const outer = made(s.common, B, SCOUT);
    run(s, 20);
    assert(letters(C, 'letter').length && C.coins > 50);
    for (const m of [...inner, outer]) s.with(m.id).remove(m.id);
    run(s, 61); // twelve letters a minute, and the things have used them up
    const n = letters(C, 'letter').length,
      coins = C.coins;
    const h = w.body(A);
    h.tellAt = -99;
    assert.match(w.tell(h, 'Carl', 'come in, I open the door'), /^told/);
    w.pay(A, C, 5, '');
    assert.deepEqual([letters(C, 'letter').length, C.coins], [n + 1, coins + 5]);
    // and the rules of the place are no person either
    w.pay(A, C, 5, 'the rules of this world');
    assert.equal(C.coins, coins + 5);
  });
  await test('door: twelve letters a minute are for the person with all their things, not for every place anew', () => {
    const { s, A, B, w } = game(),
      write = (at, p) => {
        const h = at.body(p) || at.come(p);
        h.tellAt = -99;
        return at.tell(h, 'Anna', 'letter');
      };
    for (let i = 0; i < 12; i++) assert.match(write(s.common, B), /^told/, 'letter ' + i);
    s.move(B, A.id);
    assert.match(write(w, B), /^wait: 12 letters/);
    assert.match(write(s.common, A), /./);
    assert.equal(letters(A, 'letter').length, 12);
    run(s, 61);
    assert.match(write(w, B), /^told/);
  });
  await test('door: a visit and a ride in an inner world count for no list of the common land', () => {
    const { s, A, B, w } = game(),
      rode = [];
    s.folk.kind = { rode: (u, e) => rode.push(e.p), rough() {} };
    A.friends = B.friends = [A.id, B.id];
    s.move(A, A.id);
    s.move(B, A.id);
    run(s, 2);
    assert.equal(A.visits, undefined, 'a friend in an inner world makes its owner popular');
    const ride = (at) => {
      const a = at.body(A) || at.come(A),
        b = at.body(B) || at.come(B);
      [b.x, b.z, b.lv] = [a.x, a.z, a.lv];
      b.queue = [{ k: 'ride', at: null, id: a.id }];
      for (let i = 0; i < 20 && !b.ride; i++) s.step();
      assert(b.ride, 'nobody rides');
    };
    ride(w);
    assert.deepEqual(rode, []);
    for (const p of [A, B]) s.move(p, '');
    ride(s.common);
    assert.deepEqual(rode, [A.id]);
  });
  await test('door: what happens in an inner world stands in a list of its own, however much it is', () => {
    const { s, A, B, w } = game(),
      v = s.open(B.id);
    s.common.news('make', { p: B.id, who: 'Boris', what: 'Bridge' });
    v.news('make', { p: B.id, who: 'Boris', what: 'Cellar' });
    for (let i = 0; i < 5000; i++) w.news('make', { p: A.id, who: 'Anna', what: 'Box ' + i });
    const names = (l) => l.filter((e) => e.type === 'make').map((e) => e.what);
    assert.deepEqual(names(s.folk.log), ['Bridge'], 'the news of the common land');
    assert.deepEqual(names(s.folk.list(B.id)), ['Cellar']);
    const l = names(s.folk.list(A.id));
    assert(l.length >= 100 && l.length <= 200 && l.pop() === 'Box 4999', String(l.length));
    // a new name goes into all of them, and whoever leaves takes the list of their world along
    assert.equal(s.folk.renamed(B.id, 'Boris', 'Bob').length, s.folk.log.filter((e) => e.p === B.id).length + 1);
    s.leave(A.id);
    assert(!s.folk.logs.has(A.id));
  });
  await test('door: the ground of one inner world has a ceiling, and nothing that stands is lost by it', () => {
    const { s, A, B, w } = game(),
      sea = (i, name = 'Sea') =>
        `({ name: '${name}', build: [{ wall: 'water', from: [${i * 256}, 101], to: [${i * 256 + 255}, 356], fill: true }] })`,
      house = `({ name: 'House', build: [{ wall: 'stone', h: 2, from: [-20, -20], to: [-12, -12] }] })`,
      own = { in: undefined };
    A.force = B.force = 1e6;
    const l = [0, 1, 2, 3].map((i) => made(w, A, sea(i), own));
    assert(w.laid() >= 4 * 65536 && w.laid() <= L.GROUND.world, String(w.laid()));
    const no = w.make(A, sea(4), own).error || '';
    assert(
      /this inner world has room for \d+ more/.test(no) && /remove ground/.test(no) && !/undefined|NaN/.test(no),
      no,
    );
    assert(w.make(B, sea(4), { in: A.id }).error, 'a friend lays what the owner may not');
    assert.equal(w.moves.size, 4);
    made(w, A, house, own); // there is room for a house beside four seas
    made(w, A, sea(3, 'Lake'), { replace: l[3].id }); // and what stands can be made anew
    // out of the bin it comes only while there is room, after a start of the server always
    w.remove(l[0].id, true);
    const next = made(w, A, sea(5), own);
    assert(w.make(A, sea(0), { built: true }).error, 'what comes out of the bin goes past the ceiling');
    made(w, A, sea(0), { built: true, stood: true });
    w.remove(next.id, true);
    // the common land knows no such number, its worlds are small
    assert.equal(made(s.common, A, house, own).ground, 0);
  });
  await test('door: a thin line over the whole land weighs by the pieces of land it begins, not by its cells', () => {
    const { A, w } = game(),
      lines = (i) =>
        `({ name: 'Lines', build: Array.from({ length: 2 }, (_, k) => ({ floor: '#3a8fd0', from: [-4000, 100 + 32 * (k + ${i * 2})], to: [4000, 100 + 32 * (k + ${i * 2})] })) })`;
    A.force = 1e6;
    let n = 0;
    while (n < 40 && !w.make(A, lines(n), {}).error) n++;
    assert(n >= 2 && n < 6, n + ' moves with two lines of 8 km each');
    assert(w.blocks.size * L.GROUND.piece <= L.GROUND.world, w.blocks.size + ' blocks');
    // and none of them stays when its move goes
    for (const m of [...w.moves.keys()]) w.remove(m, true);
    assert.equal(w.laid(), 0);
  });
  await test('door: all inner worlds together have a ceiling, and the common land goes on without it', () => {
    const { s, A, B, w } = game(),
      floor = (n) =>
        `({ name: 'Floor', build: [{ floor: '#3a8fd0', from: [20, 20], to: [${19 + n}, ${19 + n}], fill: true }] })`,
      was = L.GROUND.all;
    try {
      L.GROUND.all = 12000;
      made(w, A, floor(100), {});
      const no = s.open(B.id).make(B, floor(60), {}).error || '';
      assert(/all inner worlds together have room for \d+ more now/.test(no) && /another day/.test(no), no);
      made(s.open(B.id), B, floor(20), {});
      made(
        s.common,
        B,
        floor(20)
          .replace(/20, 20/, '-8, -8')
          .replace(/39, 39/, '8, 8'),
        {},
      );
      const h = s.health();
      assert.deepEqual([h.open, h.things, h.cells], [2, 0, w.laid() + s.open(B.id).laid()]);
      s.step();
      assert(s.ms > 0 && typeof s.health().ms === 'number');
    } finally {
      L.GROUND.all = was;
    }
  });
  await test('door: whoever fills the ground of all takes it from no newcomer, and a world that sleeps takes none', async () => {
    const s = new Spaces(),
      join = (name) => s.common.join({ name }),
      many = Array.from({ length: 10 }, (_, i) => join('Many' + i)),
      [N, B] = ['Nora', 'Boris'].map(join),
      was = { ...L.GROUND },
      sea = `({ name: 'Sea', build: [{ floor: '#3a8fd0', from: [-50, -50], to: [49, 49], fill: true }] })`;
    Object.assign(L.GROUND, { world: 14000, all: 100000 });
    for (const p of many) p.since -= 10 * 864e5;
    try {
      for (const p of many) await s.rouse(p, '203.0.113.7', true);
      await s.rouse(N, '198.51.100.1', true);
      await s.rouse(B, '198.51.100.2', true);
      let full = '';
      for (const p of many) full = s.move(p, p.id).make(p, sea).error || full;
      assert(s.laid() > 80000 && s.laid() <= 100000, 'the ground is not full: ' + s.laid());
      assert.match(full, /all inner worlds together|first 3 days/, 'one address has no ceiling');
      const w = s.move(N, N.id),
        r = w.make(N, sea, { dry: true });
      assert(!r.error && many.every((p) => p.place), 'a question for the price drives somebody out');
      made(w, N, sea, {});
      assert(s.laid() <= 100000, 'more is laid than the server carries: ' + s.laid());
      assert(many.some((p) => !p.place) && many.some((p) => p.place) && N.place === N.id);
      // nobody else is touched, and Boris has room as well
      made(s.move(B, B.id), B, sea, {});
      assert(N.place === N.id && s.laid() <= 100000);
    } finally {
      Object.assign(L.GROUND, was);
    }
  });
  await test('door: fifteen full players asleep take no memory from a newcomer, and those who are awake give way', async () => {
    const s = new Spaces(),
      was = { ...L.HELD },
      many = `(() => { const look = Array(1200).fill([1,1,1,1,1,1]), things = {}; for (let i = 0; i < 35; i++) things['a' + i] = { look }; return { name: 'B', things }; })()`,
      go = async (name, i) => {
        const p = s.common.join({ name });
        p.since -= 10 * 864e5;
        await s.rouse(p, '203.0.113.' + i, true);
        return p;
      };
    Object.assign(L.HELD, { awake: 2.4e7 });
    try {
      const bed = new Map([['x', { id: 'x', p: 'z', ord: 1, size: 100, held: 2e7, ground: 0, things: 5000 }]]);
      for (let i = 0; i < 15; i++) s.lay('z' + i, { moves: bed, cells: 0, things: 5000 });
      const l = [];
      for (let i = 0; i < 4; i++) {
        l.push(await go('Many' + i, i));
        made(s.move(l[i], l[i].id), l[i], many, {});
        assert(s.held() <= 2.4e7, String(s.held()));
      }
      const N = await go('Nora', 99);
      made(s.move(N, N.id), N, many.replace('< 35', '< 25'), {});
      assert(N.place === N.id && s.held() <= 2.4e7, String(s.held()));
      assert(l.some((p) => !p.place) && l.some((p) => p.place));
    } finally {
      Object.assign(L.HELD, was);
    }
  });
  await test('door: the ground is full from many addresses, and somebody new has their fair part of it at once', async () => {
    const s = new Spaces(),
      was = { ...L.GROUND },
      floor = (n) =>
        `({ name: 'Floor', build: [{ floor: '#3a8fd0', from: [-${n}, -${n}], to: [${n - 1}, ${n - 1}], fill: true }] })`,
      go = async (name, i) => {
        const p = s.common.join({ name });
        p.since -= 10 * 864e5;
        await s.rouse(p, '203.0.113.' + i, true);
        return p;
      };
    Object.assign(L.GROUND, { world: 14000, all: 100000 });
    try {
      for (let i = 0; i < 16; i++) {
        const p = await go('Many' + i, i);
        s.move(p, p.id).make(p, floor(40));
      }
      assert(s.laid() > 90000, String(s.laid()));
      const N = await go('Nora', 99);
      made(s.move(N, N.id), N, floor(35), {});
      assert(N.place === N.id && s.laid() <= 100000, String(s.laid()));
    } finally {
      Object.assign(L.GROUND, was);
    }
  });
  await test('door: the number of a world on the common land is a name inside too', () => {
    const { s, A, B, w } = game();
    for (const q of [s.common, w])
      assert.deepEqual([q.who('world' + (B.plot + 1)), q.who('w' + (A.plot + 1)), q.who('Boris')], [B, A, B]);
    const [x, z] = s.common.home(B);
    assert.equal(w.who(`${x},${z}`), B);
  });
}
module.exports = { pure };
