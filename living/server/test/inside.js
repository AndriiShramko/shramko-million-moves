// The way into an inner world and out again: who may, who sees whom, what a chat and a page get of a place, and that everything stands there after a
// restart. pure(test) needs no server; the rest goes over HTTP with a server of its own. Alone: node test/inside.js
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { spawn } = require('child_process');
const { Spaces } = require('../spaces.js'),
  { Fly } = require('../fly.js'),
  Laps = require('../lapboard.js'),
  { Race } = require('../race.js'),
  { Ride } = require('../ride.js'),
  { FAR } = require('../open.js'),
  { L } = require('../laws.js'),
  Inside = require('../inside.js'),
  { ci } = require('../cells.js'),
  { ready } = require('../cage.js'),
  { place } = require('../library.js'),
  { Store } = require('../store.js'),
  { Browser } = require('./entry.js'),
  { freePort, answers } = require('./own-server.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const look = "look: [[0,0,0, 1,1,1, '#ffffff']]",
  BOX = `({ name: 'Box', words: 'a box', things: { box: { name: 'Box', at: [5, 5], ${look} } } })`,
  RING = "({name:'Race',track:{name:'Ring',gates:[[-10,3,8,0],[-10,3,-8,0],[10,3,-8,180],[10,3,8,180]]}})",
  BOAT = `({ name: 'Harbour', things: { boat: { name: 'Boat', ride: 'boat', at: [5, 5], look: [[0,.2,0, 1.4,.8,3.2, '#c0392b']] } } })`;
const made = (w, p, code, o) => {
  const r = w.make(p, code, o);
  assert(!r.error, r.error);
  return r.move;
};
// two players, all places, and one sky over each of them, with a clock of its own
function game() {
  const c = { t: 1e12 },
    s = new Spaces({ now: () => c.t }),
    world = (id) => s.of(id),
    rides = new Ride({ world });
  s.each((w) => {
    w.rides = rides;
  });
  const fly = new Fly({ world, stays: (pid, id) => s.stays(pid, id), now: () => c.t, rides }),
    race = (fly.race = new Race({ world: () => s.common, now: () => c.t, fly }));
  const [A, B] = ['Anna', 'Boris'].map((name) => s.common.join({ name }));
  // one message of a page: it is at this point, and says which place it flies in
  const says = (go, w, at, more) => {
    c.t += 100;
    const point = at ? [[c.t, ...at, 1]] : [];
    return fly.tick({ k: go.k, w: w || undefined, p: point, q: [1, 0, 0, 0], v: [0, 0, 0], a: 1, ...more });
  };
  return { c, s, fly, race, rides, A, B, says };
}

async function pure(test) {
  await ready();
  await test('inside: a player is in one place at a time, and nobody but the owner gets in until the owner says so', () => {
    const { s, A, B } = game();
    assert.equal(s.at(A), s.common);
    assert(s.may(A, A.id) && !s.may(B, A.id), 'an inner world is open before its owner said so');
    const w = s.move(A, A.id);
    assert.equal(s.at(A), w);
    assert(w.body(A) && !s.common.body(A), 'the person stands in two places');
    assert(s.stays(A.id, A.id) && !s.stays(A.id, ''));
    A.lets = 'friends';
    assert(!s.may(B, A.id));
    A.friends.push(B.id);
    assert(s.may(B, A.id), 'a friend stays outside');
    A.lets = 'all';
    A.friends = [];
    assert(s.may(B, A.id));
    A.closed = [B.id];
    assert(!s.may(B, A.id), 'whoever was shut out comes in');
    const G = s.common.join({ guest: true });
    assert(!s.may(G, A.id) && !s.may(null, A.id) && !s.may(A, 'p999') && !s.may(A, G.id));
    s.move(A, '');
    assert(!A.place && s.common.body(A) && !w.body(A));
  });
  await test('inside: when the owner closes it, whoever is in there stands on the common land with the next question', () => {
    const { s, A, B } = game();
    A.lets = 'all';
    const w = s.move(B, A.id);
    assert(w.body(B));
    delete A.lets;
    assert(!s.stays(B.id, A.id) && s.stays(B.id, ''));
    assert.equal(s.at(B), s.common);
    assert(!B.place && !w.body(B) && s.common.body(B));
  });
  await test('inside: an empty one is there only while somebody is in it, one with a thing stays', () => {
    const { s, A } = game();
    const w = s.move(A, A.id);
    s.tidy();
    assert.equal(s.of(A.id), w, 'it went away under the feet of its owner');
    s.move(A, '');
    s.tidy();
    assert.equal(s.of(A.id), undefined);
    const v = s.move(A, A.id);
    assert.notEqual(v.run, w.run, 'a page can not see that the place was made anew');
    made(v, A, BOX);
    s.move(A, '');
    s.tidy();
    assert.equal(s.of(A.id), v);
    assert.equal(s.own(A), 1);
    assert.equal(s.living(A).length, 1);
    assert.equal(s.with([...v.moves.keys()][0]), v);
  });
  await test('inside: the ground is one, 4 km to every side, without roads; what is farther stands at the edge', () => {
    const { s, A } = game();
    const w = s.move(A, A.id),
      [x, z] = w.home(A);
    const at = (move) => {
      const u = [...move.us][0];
      return [Math.round(u.x - x), Math.round(u.z - z)];
    };
    const far = made(w, A, BOX.replace('[5, 5]', '[900, -700]'));
    assert.deepEqual(at(far), [900, -700]);
    const edge = at(made(w, A, BOX.replace('[5, 5]', '[90000, 0]')));
    assert(edge[0] > FAR - 40 && edge[0] <= FAR && edge[1] === 0, String(edge));
    // on the common land the 16th step is a road, here it is ground like any other
    const wall = made(w, A, "({name:'Wall',build:[{wall:'stone',from:[-40,16],to:[40,16]}]})");
    assert.equal(wall.builds[0].cells.length, 81);
    const sea = made(w, A, "({name:'Sea',build:[{floor:'#3a8fd0',from:[100,100],to:[355,355],fill:true}]})");
    assert.equal(sea.builds[0].cells.length, 256 * 256);
    const ocean = made(w, A, "({name:'Ocean',build:[{floor:'#3a8fd0',from:[-3000,500],to:[3000,3000],fill:true}]})");
    assert(ocean.builds[0].cells.length <= 65536 && ocean.builds[0].cells.length > 64000);
    assert.equal(w.ownerAt(x + 3000, z - 3000), A.id);
    assert(!w.beings && !w.peace(x, z));
  });
  await test('inside: a sea has no holes, only the middle of the world stays free, and nobody is caught at the stairs', () => {
    const { c, s, A } = game();
    const w = s.move(A, A.id),
      [x, z] = w.home(A);
    const sea = made(
      w,
      A,
      "({name:'Sea',build:[{wall:'hedge',from:[-80,-80],to:[80,80],fill:true,h:.4,color:'#3a8fd0'},{floor:'#ffffff',level:1,from:[-80,-80],to:[80,80],fill:true}]})",
    );
    assert.equal(sea.builds[0].left || 0, 0);
    const at = (i, j, lv) => ci(x + i, z + j, lv);
    assert(w.wallAt(at(32, 32, 0)) > 0 && w.wallAt(at(-31, 65, 0)) > 0, 'a hole where a stair would be');
    assert(w.wallAt(at(0, 0, 0)) <= 0, 'the middle is not free');
    const u = w.body(A);
    const go = (to, sec) => {
      u.queue.push({ k: 'go', at: to, id: 0 });
      w.touch(A, 999);
      for (let i = 0; i < sec * 5; i++) {
        c.t += 200;
        s.step();
      }
    };
    Object.assign(u, { x: x + 40, z: z + 40, lv: 1, path: null });
    w.settle(u);
    go([x + 0.5, z + 0.5, 0], 120);
    assert(u.lv === 0 && Math.hypot(u.x - x, u.z - z) < 4, `stands at ${u.x - x},${u.z - z} on ${u.lv}: ${u.last}`);
    // and whoever stands where a wall is laid, or comes in when one is there, stands in the middle too
    const mid = () => Math.max(Math.abs(w.body(A).x - x), Math.abs(w.body(A).z - z)) < 2;
    Object.assign(u, { x: x + 300, z: z + 300, path: null });
    w.settle(u);
    made(w, A, "({name:'Pond',build:[{wall:'water',from:[290,290],to:[310,310],fill:true}]})");
    assert(mid(), 'the owner is under water');
    s.move(A, '');
    s.move(A, A.id);
    assert(mid(), 'whoever comes in is caught in a wall');
  });
  await test('inside: two pilots at the same point in two places do not see, ask, find or count each other', () => {
    const { s, fly, A, B, says } = game();
    s.move(A, A.id);
    const at = [4112, 9, 4112],
      a = fly.go(A, { w: A.id }),
      b = fly.go(B);
    assert(a.k && b.k, JSON.stringify([a, b]));
    says(a, A.id, at);
    says(b, '', at);
    const ra = says(a, A.id, at, { ask: b.id }),
      rb = says(b, '', at);
    assert.deepEqual([ra.o.length, rb.o.length], [0, 0]);
    assert(!rb.ask, 'a call goes from one place into another');
    assert.deepEqual([fly.air(fly.byId.get(a.id)), fly.air(fly.byId.get(b.id))], [[], []]);
    const v = { x: 4112, z: 4112, r: 90 };
    assert.deepEqual(
      [fly.shown(v, null, A.id), fly.shown(v, null)].map((l) => l.map((e) => e[0])),
      [[a.id], [b.id]],
    );
    assert.deepEqual(ra.c, [], 'coins hang in an inner world');
    // the same two in one place see each other
    A.lets = 'all';
    fly.bye(b.k);
    s.move(B, A.id);
    const c = fly.go(B, { w: A.id });
    says(c, A.id, at);
    assert.deepEqual(
      says(a, A.id, at).o.map((e) => e[0]),
      [c.id],
    );
  });
  await test('inside: one flies only where the person is, and whoever went or was put out flies there no more', () => {
    const { s, fly, race, A, B, says } = game();
    assert.equal(fly.go(A, { w: A.id }).error, 'place', 'a pilot is where his person is not');
    assert.equal(fly.go(null, { w: A.id }).error, 'place', 'a guest flies in an inner world');
    s.move(A, A.id);
    assert.equal(fly.go(A).error, 'place');
    assert.equal(race.go(A, {}).error, 'place', 'somebody races from an inner world');
    const at = [4112, 9, 4112],
      a = fly.go(A, { w: A.id });
    assert(!says(a, A.id, at).error);
    s.move(A, '');
    assert.equal(says(a, A.id, at).error, 'gone');
    assert.equal(fly.byId.size, 0);
    A.lets = 'all';
    s.move(B, A.id);
    const b = fly.go(B, { w: A.id });
    assert(!says(b, A.id, at).error);
    assert.equal(says(b, '', at).error, 'gone', 'a page changes the place without asking');
    const c = fly.go(B, { w: A.id });
    A.closed = [B.id];
    assert.equal(says(c, A.id, at).error, 'gone', 'who was shut out flies on');
  });
  await test('inside: the same gates at the same point of two inner worlds have two tables of times', () => {
    const { s, fly, A, B } = game();
    const [a, b] = [A, B].map((p) => made(s.move(p, p.id), p, RING));
    made(s.common, A, RING);
    assert.equal(a.track.sig, b.track.sig);
    const tracks = (p) => fly.list(4112, 4112, p, '', p.id).tracks.map((e) => e.m);
    assert.deepEqual([tracks(A), tracks(B)], [[a.id], [b.id]], 'a track of another place is in the list');
    fly.laps.set(way(a.track.sig, A.id), { top: [{ p: A.id, name: 'Anna', ms: 9000 }] });
    assert.deepEqual(
      [A, B].map((p) => fly.best(a.track.sig, 'top', p.id).length),
      [1, 0],
    );
  });
  await test('inside: the board of a lap in there names only times of that place, and in the open none from inside', () => {
    const { c, s, fly, A } = game(),
      a = made(s.move(A, A.id), A, RING),
      open = made(s.common, A, RING),
      sig = a.track.sig;
    fly.laps.set(way(sig, A.id), { top: [['p777', 'Ida', 7000]] });
    fly.laps.set(way(sig), { top: [['p778', 'Zoe', 5000]] });
    const rest = (go, m) => {
      const P = fly.byId.get(go.id);
      P.lap = { m, sig, side: 'top', since: c.t, i: 1 };
      return Laps.board(fly, P, c.t)[2];
    };
    assert.deepEqual(rest(fly.go(A, { w: A.id }), a.id), [['Ida', 7000]]);
    s.move(A, '');
    assert.deepEqual(rest(fly.go(A), open.id), [['Zoe', 5000]]);
  });
  await test('inside: one address that fills all places keeps nobody out: it gives way to an owner and to a visitor, and drives no guests away', async () => {
    const s = new Spaces(),
      was = { ...L.AWAKE },
      join = (name) => Object.assign(s.common.join({ name }), { lets: 'all' }),
      [A, B, C, D] = ['Anna', 'Boris', 'Carl', 'Dora'].map(join),
      many = Array.from({ length: 24 }, (_, i) => join('Many' + i));
    Object.assign(L.AWAKE, { worlds: 20 });
    try {
      Inside.meet({ W: s.common, spaces: s, mark() {} });
      for (const p of many) await s.rouse(p, '203.0.113.7', true);
      for (const [i, p] of [A, B, C, D].entries()) await s.rouse(p, '198.51.100.' + i, true);
      // a guest in the world of somebody who is away
      assert.equal(await Inside.go(C, D.id), '');
      for (const p of many) await Inside.go(p, p.id);
      assert.equal(C.place, D.id, 'the many drove a guest away');
      assert.equal(s.turns.held().length, 20, 'the places are not full');
      assert.equal(await Inside.go(A, A.id), '', 'an owner stays outside');
      assert.equal(await Inside.go(B, A.id), '');
      assert.equal(await Inside.go(B, ''), '');
      assert.equal(await Inside.go(B, D.id), '', 'a visitor stays outside');
      const out = many.filter((p) => s.turns.line.has(p.id));
      assert(out.length >= 5 && !out.some((p) => p.place), 'whoever gave way does not wait');
      for (let i = 0; i < 5; i++) {
        s.tidy();
        await new Promise((ok) => setImmediate(ok));
      }
      assert(A.place === A.id && C.place === D.id && s.turns.held().length <= 20);
      // the word of a chat does not take somebody to the address of the chat while their page is open
      await s.rouse(A, '203.0.113.7');
      assert.equal(s.turns.home(A), '198.51.100.0');
    } finally {
      Object.assign(L.AWAKE, was);
    }
  });
  await test('inside: with no room for one more awake world a visitor waits in a line and goes in by themselves, and an owner always comes home', async () => {
    const s = new Spaces(),
      P = 'Anna Boris Carl Dora Emma'.split(' ').map((name) => s.common.join({ name })),
      [A, B, C, D, E] = P,
      was = { ...L.AWAKE };
    for (const p of P) p.lets = 'all';
    Object.assign(L.AWAKE, { worlds: 2 });
    try {
      Inside.meet({ W: s.common, spaces: s, mark() {} });
      const go = (p, id) => Inside.go(p, id);
      assert.equal(await go(A, A.id), '');
      assert.equal(await go(C, B.id), '');
      assert.equal(await go(D, D.id), '', 'an owner stays outside because of strangers');
      assert.deepEqual([C.place, D.place, s.turns.line.has(C.id)], [undefined, D.id, true]);
      assert.match(s.common.body(C).last, /came home to their own world.*by yourself/);
      s.tidy();
      assert.equal(s.inner.size, 2);
      assert.equal(await go(E, B.id), 'full');
      assert.equal(await go(E, A.id), '', 'a world that is awake lets its visitors in');
      assert.equal(await go(B, B.id), 'full', 'two owners are at home and there are two places');
      assert.match(await Inside.inside(B, 'k', { act: 'in' }), /^NOT DONE\. .*no room for one more.*by themselves/);
      assert(!B.place && s.common.body(B));
      // Dora goes out: whoever waited longest goes in, and so does Boris, because his world is awake again
      await go(D, '');
      for (let i = 0; i < 3; i++) {
        s.tidy();
        await new Promise((ok) => setImmediate(ok));
      }
      assert.deepEqual([C.place, B.place], [B.id, B.id]);
      assert(!s.turns.line.size && s.inner.size === 2);
      // the same ceiling in bytes: a place counts with its things
      Object.assign(L.AWAKE, { worlds: 100, bytes: 1e6 });
      const w = s.at(A),
        light = s.turns.weight(A.id);
      assert(!w.make(A, `({ name: 'Many', things: { t: { name: 'T', count: 300, spread: 90, ${look} } } })`).error);
      assert(s.turns.weight(A.id) > light + 300 * L.AWAKE.thing);
      assert.equal(await go(D, D.id), 'full');
      // whoever was inside when their world fell asleep hears the same no, and stands on the common land
      D.place = D.id;
      s.common.go(D);
      assert.equal(s.at(D), s.common);
      assert(s.common.body(D) && s.turns.line.has(D.id));
    } finally {
      Object.assign(L.AWAKE, was);
    }
  });
  await test("inside: put: 'inside' is a door on the home land: it lets in who may, and says to the others and to the owner why not", () => {
    const { s, A, B } = game(),
      gate = (to) =>
        `({ name: 'Gate', rules: { zones: { gate: [6, 6, 2] }, on(e) { if (e.type === 'zone') return { put: '${to}' }; } } })`,
      c = s.common,
      r = c.make(A, gate('inside'));
    assert(!r.error && !r.bad.length, r.error || r.bad.join());
    assert.match(r.notes.join(), /only your person goes through/);
    const step = (p) => {
      const u = c.body(p),
        h = c.home(A);
      u.putAt = -99;
      Object.assign(u, { x: h[0] + 0.5, z: h[1] + 9.5, lv: 0, path: null });
      c.settle(u);
      for (let i = 0; i < 15; i++) s.step();
      Object.assign(u, { x: h[0] + 6.5, z: h[1] + 6.5 });
      c.settle(u);
      c.touch(p, 99);
      for (let i = 0; i < 15; i++) s.step();
      return u;
    };
    const u = step(B);
    assert(!B.place && /not opened/.test(u.last), u.last);
    assert(
      A.inbox.some((e) => e.type === 'error' && /could not go in/.test(e.text)),
      'the owner does not hear of it',
    );
    step(A);
    assert.equal(A.place, A.id);
    assert(s.of(A.id).body(A) && !c.body(A));
    A.lets = 'all';
    step(B);
    assert.equal(B.place, A.id);
    assert(s.of(A.id).body(B));
    assert.match(c.make(B, gate('Nobody here')).bad.join(), /leads nowhere: there is no player/);
    assert.match(s.of(A.id).make(A, gate('inside')).bad.join(), /stands inside already/);
  });
  await test('inside: the more people fly anywhere, the longer every page waits between two messages', () => {
    const { fly } = game();
    const l = [];
    for (let i = 0; i < 81; i++) {
      const r = fly.go(null);
      assert(r.k);
      l.push(r.every);
    }
    assert.deepEqual([l[0], l[38], l[39], l[78], l[79]], [100, 100, 200, 200, 400]);
  });
  await test('inside: a thing is driven only by somebody who is in its place, and it stays in that place', () => {
    const { s, fly, A, B, says } = game();
    const w = s.move(A, A.id),
      u = [...made(w, A, BOAT).us][0],
      at = [u.x, 1, u.z];
    const b = fly.go(B);
    assert.equal(says(b, '', at, { n: u.id }).why, 'gone', 'somebody outside sits down in it');
    const a = fly.go(A, { w: A.id, n: u.id });
    assert(a.k && a.at, JSON.stringify(a));
    const x = u.x;
    for (let i = 1; i < 20; i++) says(a, A.id, null, { n: u.id, p: [[1e12 + i * 100, x + i * 0.5, 0, u.z]] });
    assert(u.x > x + 3 && w.units.has(u.id) && !s.common.units.has(u.id), 'it did not go: ' + (u.x - x));
    s.move(A, '');
    assert.equal(says(a, A.id, null, { n: u.id }).error, 'gone');
    assert(!fly.rides.drives(fly.byId.get(a.id) || { id: a.id }, u.id), 'the seat stays taken');
  });
}
const way = (sig, w) =>
  require('crypto').createHash('sha256').update(sig).digest('hex').slice(0, 20) + (w ? ':' + w : '');

// the whole way over HTTP, from an old save: Anna and Boris have things on the common land already
const ANNA = 'v1ZBrf1k62AdtHjn',
  BORIS = 'UOFymzeN5LzT2RqF';
// Every word of a chat that needs a world which sleeps wakes it in slices: a world of 40 programs in one piece stopped the server for all for a second (26.12.2026).
// A server that has just started has all of them asleep
async function waking(test) {
  await test('inside: no word of a chat and no page wakes a world in one piece while everybody else waits', async () => {
    const { ownServer, ANNA, BORIS } = require('./own-server.js'),
      O = await ownServer(),
      W = (k, u, b) => O.word(k, u, b),
      box = (name, more = '') => `({ name: '${name}', things: { a: { name: 'A', at: [5, 5], ${look} } }${more} })`,
      health = async () => JSON.parse((await W(ANNA, '../../api/world/health')).t).inner;
    try {
      const done = async (k, u, b) => {
        const r = await W(k, u, b);
        assert(/^DONE/.test(r.t), u + ': ' + r.t.slice(0, 200));
        return r.t;
      };
      await done(ANNA, 'inside', '');
      await done(ANNA, 'make', box('Lamp', ", rules: { name: 'Bay', let: { build: 'all' } }"));
      assert.match((await W(ANNA, 'make', box('Shed').replace('at:', 'at: oops, x:'))).t, /as d1/);
      // what Boris had in the world of Anna, and took away again
      const at = /world "(world\d+)"/.exec(await done(ANNA, 'inside/let/all', ''))[1];
      await done(ANNA, 'inside/out', '');
      await done(BORIS, `inside/in/${at}`, '');
      const mine = /\b(m\d+)\b/.exec(await done(BORIS, 'make', box('Guest')))[1];
      await done(BORIS, 'remove/' + mine, '');
      await W(BORIS, 'inside/out', '');
      const quiet = [['next'], ['me'], ['bin'], ['give'], ['save']];
      for (const [k, ...l] of [
        [ANNA, ['inside/let/all', ''], ...quiet],
        [ANNA, ['make?draft=1', '']],
        [ANNA, ['do', '[{"\\u0070aint":{"what":"A","color":"#ff0000"}}]']],
        [BORIS, ['back/' + mine, '']],
      ]) {
        await O.again();
        assert.equal((await health()).open, 0);
        for (const [u, b] of l) {
          await W(k, u, b);
          assert(!(await health()).whole, `${u} ${b || ''} stops the server`);
        }
      }
    } finally {
      await O.end();
    }
  });
}
// What the page says is done is on the disk, also when the server is killed the moment after; and to go back to a moment wakes in slices, too
async function killed(test) {
  await test('inside: a way back on the page wakes in slices, and a server killed the moment after it has kept it', async () => {
    const { ownServer, ANNA } = require('./own-server.js'),
      O = await ownServer(),
      health = async () => JSON.parse((await O.word(ANNA, '../../api/world/health')).t).inner;
    try {
      const me = await O.page(ANNA),
        done = async (u, b) => {
          const r = await O.word(ANNA, u, b);
          assert(/^DONE/.test(r.t), u + ': ' + r.t.slice(0, 200));
        },
        here = async () => /"Velvet"/.test((await O.word(ANNA, 'look?all=1')).t);
      await done('inside', '');
      await done('make', `({ name: 'Lamp', things: { a: { name: 'A', at: [5, 5], ${look} } } })`);
      await done('make', `({ name: 'Velvet', things: { a: { name: 'A', at: [9, 9], ${look} } } })`);
      const n = (await me.go('story')).j.groups.find((g) => g.n && g.lines.some((l) => l.name === 'Velvet')).n;
      let o = { n };
      for (let i = 0; i < 4; i++) {
        await done('inside/out', '');
        await O.again();
        assert.equal((await health()).open, 0);
        const r = await me.go('take', o);
        assert.equal(r.s, 200, r.t);
        await O.cut();
        assert(!(await health()).open);
        await done('inside', '');
        assert.equal(await here(), !!(i % 2), 'what the page had said is lost, turn ' + i);
        assert(!r.j.unsure);
        o = { b: r.j.b };
      }
      await done('inside/out', '');
      await O.again();
      for (const [u, b] of [
        ['story', {}],
        ['plan', o],
        ['take', o],
      ]) {
        assert.equal((await me.go(u, b)).s, 200);
        assert.equal((await health()).whole, 0, u + ' stops the server');
      }
    } finally {
      await O.end();
    }
  });
}
async function server(test) {
  let dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-inside-'));
  const port = await freePort(),
    base = 'http://localhost:' + port;
  const books = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-books-'));
  let srv = null,
    log = '';
  fs.copyFileSync(path.join(__dirname, 'saved-world.jsonl'), path.join(dir, 'world.jsonl'));
  const start = async () => {
    srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
      env: Object.assign({}, process.env, {
        PORT: String(port),
        DATA_DIR: dir,
        PUBLIC_URL: base,
        MEMO_SEC: '1',
        SAVE_SEC: '5', // as slow as the real one: what was promised with DONE must not come to the disk by the next save
        LIBRARY_DIR: books,
      }),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    for (const s of [srv.stdout, srv.stderr])
      s.on('data', (d) => {
        log += d;
      });
    await answers(base, srv, () => log);
  };
  // what was built is on the disk with the next save; then the server is killed as by a power cut
  const saved = async () => {
    const t = Date.now(),
      b = new Browser(base);
    while ((await b.ask('/api/world/health')).j.save.at <= t) await sleep(200);
  };
  const stop = async () => {
    await saved();
    srv.kill('SIGKILL');
    await sleep(400);
  };
  const again = async () => {
    await stop();
    await start();
  };
  const chat = new Browser(base, 'curl/8'),
    W = (k, u, b) => chat.ask(`/w/${k}/${u}`, b),
    done = async (k, u, b = '') => {
      const r = await W(k, u, b);
      assert(/^DONE/.test(r.t), u + ': ' + r.t);
      return r.t;
    },
    page = async (k) => {
      const b = new Browser(base);
      assert.equal((await b.go('move', { key: k })).s, 200);
      return b;
    },
    // everything a page gets of the place in front of it, as one text
    seen = async (b, x, z) => {
      const live = await b.ask(`/api/world/live?x=${x}&z=${z}&r=40`),
        map = await b.ask(`/api/world/map?x=${x}&z=${z}&r=40`);
      assert.deepEqual([live.s, map.s], [200, 200], live.t + map.t);
      return { live: live.j, map: map.j, text: live.t + map.t };
    };
  // the shapes that a page would fetch after such an answer
  const defs = async (b, s) => {
    const l = new Set([...JSON.stringify(s.live.u || s.live).matchAll(/\d+/g)].map((m) => m[0]));
    return (await b.ask('/api/world/defs?l=' + [...l].slice(0, 400).join(','))).t;
  };
  // what everybody may read about all moves
  const open = async (b) => (await b.ask('/api/world/export')).t;
  await start();
  const anna = await page(ANNA),
    boris = await page(BORIS);
  let box = '',
    mid = null;

  await test('inside: what stood on the common land before is still there after the start', async () => {
    const l = (await anna.ask('/api/world/list')).t + (await W(ANNA, 'look')).t;
    for (const n of ['House', 'Bench']) assert(l.includes(n), n + ' is gone');
  });
  await test('inside: the chat takes the person in, it is empty and says so, and the page is there at once', async () => {
    const about = (await W(ANNA, 'inside')).t;
    assert(/on the common land now/.test(about) && /nothing stands yet; only your person can go in/.test(about), about);
    const t = await done(ANNA, 'inside');
    assert(/in their own inner world now/.test(t) && /It is empty/.test(t), t);
    const me = (await anna.ask('/api/world/me')).j;
    assert.equal(me.w, me.id);
    assert(me.hero && Array.isArray(me.yard));
    mid = me.yard;
    const s = await seen(anna, ...mid);
    assert.equal(s.live.w, me.id);
    assert.equal(s.live.run, s.map.run);
    assert.deepEqual(
      [s.map.place.id, s.map.place.name, s.map.place.empty, s.map.well],
      [me.id, 'Anna', true, undefined],
      JSON.stringify(s.map).slice(0, 400),
    );
    // what the page draws the empty land with: how far it goes and its colour
    assert.equal(s.map.place.far, 4000);
    assert.match(s.map.place.soil, /^#[0-9a-f]{6}$/);
    assert.deepEqual(s.map.place.start, [mid[0], mid[1] + 3]);
    assert(/NOTHING STANDS HERE YET/.test((await W(ANNA, 'look')).t));
    assert(/What should it be\?/.test((await W(ANNA, 'next')).t));
  });
  await test('inside: what the chat makes stands there and nowhere else, and is seen, drawn and changed there', async () => {
    const t = await done(ANNA, 'make', BOX.replace(/Box/g, 'Lighthouse'));
    box = /\b(m\d+)\b/.exec(t)[1];
    assert(/stands in the inner world of your person/.test(t), t);
    const s = await seen(anna, ...mid);
    assert(!s.map.place.empty && /Lighthouse/.test(s.text + (await defs(anna, s))), 'the owner does not see it');
    const l = (await W(ANNA, 'look')).t;
    assert(new RegExp(`YOUR MOVES HERE:[^]*${box}`).test(l) && !/House/.test(l), l);
    assert(/Lighthouse/.test((await W(ANNA, `around?x=${mid[0]}&z=${mid[1]}`)).t));
    assert.equal((await W(ANNA, 'photo')).s, 200);
    assert(/Lighthouse/.test((await W(ANNA, 'code/' + box)).t));
    const about = (await W(ANNA, 'photo?about=1')).t;
    assert(about.includes(`around ${mid.map(Math.floor).join()}`) && !/treasure|stairs/.test(about), about);
    const anew = await done(ANNA, 'make?replace=' + box, BOX.replace(/Box/g, 'Lighthouse').replace('5, 5', '6, 6'));
    box = /\b(m\d+)\b/.exec(anew)[1];
    assert.match((await W(ANNA, 'hide', { x: 3, z: 3 })).t, /NOT DONE.*common land/);
    assert.match((await W(ANNA, 'do', { visit: 'world14' })).t, /common land/);
    assert.match((await W(ANNA, 'make?in=world14', BOX)).t, /^NOT DONE.*inner world/);
  });
  await test('inside: nobody else gets in, sees it, hears of it or reaches it, by the page or by the chat', async () => {
    const id = (await anna.ask('/api/world/me')).j.id;
    assert.match((await W(BORIS, 'inside/world10', '')).t, /^NOT DONE.*not open/);
    assert.deepEqual((await boris.ask('/api/world/inside', { in: id })).j.error, 'closed');
    const s = await seen(boris, ...mid);
    assert(!s.live.w && !s.map.place && !/Lighthouse/.test(s.text), 'the page of somebody else gets it');
    for (const u of [
      'look?all=1',
      `around?x=${mid[0]}&z=${mid[1]}`,
      'photo?about=1',
      'code/' + box,
      'next',
      'world?name=world10',
      'me',
    ])
      assert(!/Lighthouse/.test((await W(BORIS, u)).t), 'it stands in ' + u);
    for (const u of ['/api/world/log', '/api/world/list', '/api/world/export', '/api/world/fame'])
      assert(!/Lighthouse/.test((await boris.ask(u)).t), 'it stands in ' + u);
    assert.match((await W(BORIS, 'remove/' + box, '')).t, /^NOT DONE/);
    // a number of hers is to him like a number that nobody has
    const told = async (m) => (await W(BORIS, 'make?replace=' + m, BOX)).t.replaceAll(m, 'M');
    const no = await told('m99999');
    assert.match(no, /You have no move M/);
    assert.equal(await told(box), no);
    assert.equal((await boris.ask('/api/world/fly', { go: 1, w: id })).j.error, 'place');
    assert.equal((await new Browser(base).ask('/api/world/fly', { go: 1, w: id })).j.error, 'place');
    await done(ANNA, 'do', { say: 'nobody hears this' }).catch(() => 0);
    assert(!/nobody hears this/.test((await seen(boris, ...mid)).text + (await W(BORIS, 'look?all=1')).t));
  });
  await test('inside: a track in there gets no link, because a link leads to the common land', async () => {
    const t = await done(ANNA, 'make', RING);
    assert(/\nTRACK: "Ring" stands, 4 gates/.test(t) && /no link leads to it/.test(t), t);
    assert(!/[?]track=/.test(t + (await W(ANNA, 'next')).t), 'a link to the common land is given for it');
    await done(ANNA, 'remove/' + /\b(m\d+)\b/.exec(t)[1]);
  });
  await test('inside: the owner flies there from the same cockpit, and is seen by nobody outside', async () => {
    const id = (await anna.ask('/api/world/me')).j.id;
    assert.equal((await anna.ask('/api/world/fly', { go: 1 })).j.error, 'place');
    const go = (await anna.ask('/api/world/fly', { go: 1, w: id, d: 'five' })).j;
    assert(go.k, JSON.stringify(go));
    const say = (w) =>
      anna.ask('/api/world/fly', {
        k: go.k,
        w,
        p: [[1000, mid[0], 6, mid[1], 1]],
        q: [1, 0, 0, 0],
        v: [0, 0, 0],
        a: 1,
      });
    const r = (await say(id)).j;
    assert(!r.error && Array.isArray(r.o), JSON.stringify(r));
    assert.equal((await seen(anna, ...mid)).live.fly.length, 1);
    assert(!(await seen(boris, ...mid)).live.fly);
    // out with the button of the page, and the drone is out of the sky
    const out = (await anna.ask('/api/world/inside', { out: 1 })).j;
    assert(out.ok && !out.w, JSON.stringify(out));
    assert.equal((await say(id)).j.error, 'gone');
    assert(!(await seen(anna, ...mid)).live.w);
    assert(/In the inner world of your person stands 1 move/.test((await W(ANNA, 'look')).t));
  });
  await test('inside: after the server was killed everything stands where it stood, in both places', async () => {
    assert((await anna.ask('/api/world/inside', { in: (await anna.ask('/api/world/me')).j.id })).j.ok);
    await again();
    const me = (await anna.ask('/api/world/me')).j;
    assert.equal(me.w, me.id, 'the person is somewhere else after the restart');
    const l = (await W(ANNA, 'look')).t;
    assert(l.includes(box) && /Lighthouse/.test(l), l);
    const s = await seen(anna, ...me.yard);
    assert(s.live.w === me.id && !s.map.place.empty);
    await done(ANNA, 'inside/out');
    const o = (await W(ANNA, 'look')).t;
    assert(/House/.test(o) && !/YOUR MOVES HERE/.test(o), o.slice(0, 1500));
    assert(!log.split('\n').some((e) => /^(step|move|save) /.test(e)), log.slice(-800));
  });
  await test('inside: a server that is killed right after its DONE has kept what it said', async () => {
    await done(ANNA, 'inside');
    const m = /\b(m\d+)\b/.exec(await done(ANNA, 'make', BOX.replace(/Box/g, 'Lamp')))[1];
    srv.kill('SIGKILL');
    await sleep(400);
    await start();
    assert((await W(ANNA, 'look')).t.includes(m), 'it said DONE and lost it');
    await done(ANNA, 'remove/' + m);
    srv.kill('SIGKILL');
    await sleep(400);
    await start();
    const l = (await W(ANNA, 'look')).t;
    assert(!l.includes(m), 'it said DONE and brought it back: ' + l);
    await done(ANNA, 'inside/out');
  });
  await test('inside: a thing goes back to an earlier state with one word, and what stood until then can come back too', async () => {
    await done(ANNA, 'inside');
    const id = (t) => /\b(m\d+)\b/.exec(t)[1],
      name = async () => /"(Lamp \d)"/.exec((await W(ANNA, 'look')).t)[1];
    let m = id(await done(ANNA, 'make', BOX.replace(/Box/g, 'Lamp 1')));
    const first = await W(ANNA, 'back/' + m);
    assert.match(first.t, /no earlier state/);
    for (const n of [2, 3, 4]) m = id(await done(ANNA, 'make?replace=' + m, BOX.replace(/Box/g, 'Lamp ' + n)));
    assert.match((await W(ANNA, 'back/' + m)).t, /1: "Lamp 3"[^]*2: "Lamp 2"[^]*3: "Lamp 1"/);
    assert.match((await W(ANNA, `back/${m}/9`, '')).t, /^NOT DONE.*no 9 earlier/);
    m = id(await done(ANNA, `back/${m}/3`));
    assert.equal(await name(), 'Lamp 1');
    m = id(await done(ANNA, 'back/' + m));
    assert.equal(await name(), 'Lamp 4', 'what stood until then is lost');
    await done(ANNA, 'remove/' + m);
    m = id(await done(ANNA, 'back/' + m));
    assert.equal(await name(), 'Lamp 4');
    // and the whole land as files, over the address of the word
    const all = await W(ANNA, 'save/all');
    assert(JSON.parse(all.t)['world.json'] && !all.t.includes(ANNA), all.t.slice(0, 300));
    assert.match((await W(ANNA, 'save')).t, /moves\/\d+-lamp-4\.js/);
    assert.match(
      (await W(ANNA, 'save', JSON.parse(all.t)['moves/' + /\d+-lamp-4\.js/.exec(all.t)[0]])).t,
      /^DONE.*already/,
    );
    assert.equal((await W(ANNA, 'save/../x')).s, 404);
    // the lines of the page, as they are printed, in the shell of this system
    const dir1 = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-page-')),
      page1 = (await W(ANNA, 'save')).t,
      lines = /into the new folder[^\n]*\n```\n([^]*?)\n```/.exec(page1)[1].split('\n'),
      sh = (l) =>
        new Promise((ok) =>
          require('child_process').exec(l, { cwd: dir1 }, (e, out, err) => ok([e ? e.code : 0, String(out) + err])),
        ),
      runs = [];
    for (const l of [...lines, /`(node my-world\/bring\.mjs [^`]+)`/.exec(page1)[1]]) runs.push(await sh(l));
    assert.deepEqual(
      runs.map((r) => r[0]),
      [0, 0, 0],
      JSON.stringify(runs),
    );
    assert.match(runs[1][1], /all of them whole/);
    assert.match(runs[2][1], /lamp-4\.js: DONE.*already[^]*all of it stands/);
    assert.equal((await sh('node my-world/bring.mjs'))[0], 1);
    fs.rmSync(dir1, { recursive: true, force: true });
    // the public package has nothing of an inner world, and comes only once to who has it
    const pub = await fetch(base + '/api/world/public'),
      l = require('zlib')
        .gunzipSync(Buffer.from(await pub.arrayBuffer()))
        .toString();
    assert(/"t":"end"/.test(l) && !l.includes('Lamp 4') && !l.includes(ANNA));
    const again = await fetch(pub.url, { headers: { 'If-None-Match': pub.headers.get('etag') } });
    assert.equal(again.status, 304);
    await done(ANNA, 'remove/' + m);
    await done(ANNA, 'inside/out');
  });
  await test('inside: a refused move lies in the drafts, next names it and what is missing of a wish, and it is built from there where it was meant to stand', async () => {
    await done(ANNA, 'inside');
    const bad = await W(ANNA, 'make?words=a%20shed', BOX.replace('Box', 'Shed').replace('at:', 'at: oops, x:'));
    assert.match(bad.t, /^NOT DONE[^]*oops[^]*as d1\. Repair it.*draft=1/);
    await done(ANNA, 'inside/out');
    assert.match((await W(ANNA, 'next')).t, /YOU STOPPED HERE[^]*d1 "Shed", refused/);
    assert.match((await W(ANNA, 'bin')).t, /DRAFTS: 1 move[^]*d1 "Shed"/);
    const code = (await W(ANNA, 'bin/d1')).t;
    assert.match(code, /^\/\/ draft d1, refused[^\n]*oops[^\n]*\n\(/);
    assert.match((await W(ANNA, 'make?draft=1', '')).t, /^NOT DONE[^]*as d1/, 'it is tried as it was, and stays');
    assert.match((await W(BORIS, 'make?draft=77', '')).t, /no such draft/);
    await again();
    const t = await done(ANNA, 'make?draft=d1&left=its%20roof', code.replace('at: oops, x:', 'at:'));
    await done(ANNA, 'inside');
    assert.match((await W(ANNA, 'look')).t, /"Shed"/, 'it stands where the person was and not where it was meant to');
    const next = (await W(ANNA, 'next')).t;
    assert(/still missing[^\n]*"its roof"/.test(next) && !/Shed/.test(next), next.slice(0, 600));
    assert.doesNotMatch((await W(ANNA, 'next?done=1')).t, /STOPPED/);
    assert.doesNotMatch((await W(ANNA, 'bin')).t, /DRAFTS/);
    await done(ANNA, 'remove/' + /\b(m\d+)\b/.exec(t)[1]);
    await W(ANNA, 'make', '({ oops');
    assert.match(await done(ANNA, 'remove/d1'), /thrown away/);
    await done(ANNA, 'inside/out');
  });
  await test('inside: the owner lets friends in, they come and build only where they may, and are outside when it closes', async () => {
    const id = (await anna.ask('/api/world/me')).j.id;
    assert.match((await W(ANNA, 'inside/let/everybody', '')).t, /^NOT DONE/);
    await done(ANNA, 'inside/let/friends');
    assert.match((await W(BORIS, 'inside/world10', '')).t, /^NOT DONE/);
    await done(ANNA, 'do', { friend: 'Boris' }).catch(() => 0);
    // the page shows him the way in where he stands: on her land, and nowhere else
    const door = async () => (await boris.ask('/api/world/me')).j.inner.door;
    assert.equal(await door(), undefined);
    const [x, z] = /\{"go":\[(\d+),(\d+)\]\}/.exec((await W(BORIS, 'do', { visit: 'world10' })).t).slice(1);
    await W(BORIS, 'do', { go: [+x, +z] });
    for (let i = 0; i < 100 && !(await door()); i++) await sleep(300);
    assert.equal(await door(), id, 'he stands on her land and sees no way in');
    const t = await done(BORIS, 'inside/world10');
    assert(/inner world of "Anna"/.test(t), t);
    const s = await seen(boris, ...mid);
    assert.equal(s.live.w, id);
    assert(/Lighthouse/.test((await W(BORIS, 'look')).t));
    assert.match((await W(BORIS, 'remove/' + box, '')).t, /^NOT DONE/);
    await done(ANNA, 'inside/let/nobody');
    assert(!(await seen(boris, ...mid)).live.w, 'he is still inside');
    assert(!(await boris.ask('/api/world/me')).j.w);
    assert.equal(await door(), undefined, 'the way in is shown to somebody who may not go in');
  });
  await test('inside: a removed thing comes back from the bin into the place where it stood', async () => {
    await done(ANNA, 'inside');
    await done(ANNA, 'remove/' + box);
    assert(!(await W(ANNA, 'look')).t.includes('Lighthouse'));
    await done(ANNA, 'inside/out');
    const n = /(\d+)[.:)] [^\n]*Lighthouse/.exec((await W(ANNA, 'bin')).t);
    assert(n, (await W(ANNA, 'bin')).t);
    const t = await done(ANNA, 'back/' + n[1]);
    assert(/inner world/.test(t), t);
    assert(!/Lighthouse/.test(await open(anna)));
    await done(ANNA, 'inside');
    assert(/Lighthouse/.test((await W(ANNA, 'look')).t));
    await done(ANNA, 'inside/out');
  });
  await test('inside: whose friend is no friend any more brings nothing back into it, and what they built stands still', async () => {
    const LAMP = BOX.replace(/Box/g, 'Lamp').replace('5, 5', '-5, 9'),
      still = 'by "Boris", stands still, because "Boris" may not be here';
    await done(ANNA, 'inside');
    await done(ANNA, 'inside/let/friends');
    await done(BORIS, 'inside/world10');
    const lamp = /\b(m\d+)\b/.exec(await done(BORIS, 'make', LAMP))[1],
      gone = /\b(m\d+)\b/.exec(await done(BORIS, 'make', LAMP.replace(/Lamp/g, 'Lantern')))[1];
    await done(BORIS, 'remove/' + gone);
    const n = +/(\d+)[.:)] [^\n]*Lantern/.exec((await W(BORIS, 'bin')).t)[1],
      look = async () => (await W(ANNA, 'look')).t;
    assert(/"Lamp" by "Boris"/.test(await look()) && !(await look()).includes(still));
    await done(ANNA, 'inside/let/nobody');
    assert((await look()).includes(still), await look());
    assert.equal(
      (await boris.go('back', { e: n })).j.error,
      'gone',
      'the page of the maker builds behind the closed door',
    );
    // the closed door names a person by the number of their world: whoever stands inside can write to that name
    const to = 'world' + /world(\d+)/.exec((await W(BORIS, 'look')).t)[1];
    assert.match((await W(ANNA, 'do', { tell: { to, text: 'Your lamp stands here' } })).t, /told "Boris"/);
    const h = (await anna.ask('/api/world/health')).j.inner;
    assert(h.open >= 1 && h.things >= 2 && h.cells >= 0 && h.ms > 0, JSON.stringify(h));
    assert(!/Lantern/.test(await look()));
    await done(ANNA, 'inside/let/friends');
    assert.equal((await boris.go('back', { e: n })).j.name, 'Lantern');
    assert(/Lantern/.test(await look()));
    await done(ANNA, 'inside/let/nobody');
    // whoever built it takes it away from anywhere, and the owner of the place too
    await done(BORIS, 'remove/' + lamp);
    await done(ANNA, 'remove/' + gone);
    await done(ANNA, 'inside/out');
  });
  await test('inside: a thing out of the library tells its author only of the common land, never of an inner world', async () => {
    const id = (await anna.me()).id,
      m = /\b(m\d+)\b/.exec((await W(ANNA, 'look')).t)[1],
      head = (await W(ANNA, `give/${m}?file=1`)).t.split('\n').slice(0, 2).join('\n'),
      file = path.join(books, ...place(id, 'post').split('/').slice(1));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, head + '\n' + BOX.replace(/Box/g, 'Post') + '\n');
    await again();
    const told = async () => /"Boris" put your/.test((await W(ANNA, 'look')).t);
    await done(BORIS, 'inside');
    await done(BORIS, `make?use=${id}/post`);
    assert(!(await told()), 'the author hears what somebody does in their inner world');
    await done(BORIS, 'inside/out');
    await done(BORIS, `make?use=${id}/post`);
    assert(await told(), 'nobody hears of it at all');
  });
  await test('inside: a guest and a page of somebody else change nothing there', async () => {
    const g = new Browser(base);
    assert.equal((await g.ask('/api/world/inside', { in: 'p53' })).s, 403);
    assert.equal((await anna.ask('/api/world/inside', { in: 'p53' }, { origin: 'https://evil.example' })).s, 403);
    assert.equal((await anna.ask('/api/world/inside', { let: 'x' })).s, 400);
    assert.equal((await anna.ask('/api/world/inside', { in: 'p999' })).j.error, 'closed');
  });
  // another server gets the people of the game (folk.js), who are the same everywhere, and of all places only this one. Its rows are known by their names
  await test('inside: an inner world falls asleep on one server and wakes on another from its own rows: the same things at the same places', async () => {
    const id = (await anna.me()).id,
      CLOCK = `({ name: 'Clock', words: 'a clock', things: { clock: { name: 'Clock', at: [-6, 4], ${look},
        think(me, w, mem) { if (!mem.no) mem.no = 'No ' + Math.round(w.t * 1000); return { label: mem.no }; } } } })`,
      WALL = "({ name: 'Wall', words: 'a wall', build: [{ wall: 'stone', from: [-9, -8], to: [-5, -8] }] })";
    await done(ANNA, 'inside');
    await done(ANNA, 'make', CLOCK);
    await done(ANNA, 'make', WALL);
    assert.equal((await anna.ask('/api/world/health')).j.inner.cells, 128, 'the ground is not counted');
    // things and shapes get new numbers at every start, and a plot counts its changes anew: a thing is where it stands, its whole shape and what is written over it
    const stand = async () => {
      const hero = (await anna.me()).hero,
        s = await seen(anna, ...mid),
        shape = new Map(
          JSON.parse(await defs(anna, { live: s })).defs.map((d) => [d.n, Object.assign({}, d, { n: 0 })]),
        ),
        thing = ([, x, z, , , d, , , , p, lv, ...more]) => {
          assert(shape.has(d), 'a thing without a shape: ' + d);
          return JSON.stringify([x, z, shape.get(d), p, lv, more]);
        },
        all = (l) => l.map(thing).sort();
      assert.equal(s.live.w, id);
      return {
        things: all(s.live.u.filter((u) => u[0] !== hero)),
        ground: s.map.plots.map((q) => ({
          p: q.p,
          x: q.x,
          z: q.z,
          moves: q.moves,
          cells: q.cells,
          floor: q.floor,
          still: all(q.still),
        })),
        moves: (await W(ANNA, 'look')).t.match(/YOUR MOVES HERE:[^]*?\n\n/)[0].replace(/#\d+/g, '#'),
      };
    };
    // the clock thinks about once a second: it shows its number a moment after it was made, and after every start
    const ticks = async () => {
      for (let i = 0; i < 100; i++) {
        const no = /No \d+/.exec(JSON.stringify((await seen(anna, ...mid)).live));
        if (no) return no[0];
        await sleep(200);
      }
      throw new Error('the clock shows no number');
    };
    const no = await ticks();
    await saved(); // what things remember is written with the second save after it began
    const was = await stand();
    assert.equal(was.things.concat(...was.ground.map((q) => q.still)).length, 2, 'the lighthouse and the clock');
    assert(
      was.ground.some((q) => q.cells.length),
      'no wall',
    );
    await stop();
    const to = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-inside-')),
      a = new Store(path.join(dir, 'world.jsonl')).load(),
      b = new Store(path.join(to, 'world.jsonl')).load();
    const own = [...a.at.keys()].filter((k) => /^[lmqt]:/.test(k) && k.split(':')[2] === id);
    assert(own.filter((k) => k[0] === 'm').length === 3 && own.some((k) => k[0] === 'q'), own.join());
    // what happened in there: a list of its own that goes on counting after every start, and no line of it among those of the common land
    const line = (k) => a.get(k).what;
    assert.deepEqual(
      [...new Set(own.filter((k) => k[0] === 'l').map(line))].filter((n) => !/^(Lamp \d|Shed)/.test(n)).sort(),
      ['Clock', 'Lamp', 'Lantern', 'Lighthouse', 'Race', 'Wall'],
      'the lines of the inner world',
    );
    for (const k of a.keys('l:')) assert.equal(a.get(k).place, k.split(':')[2], k);
    for (const k of [...a.at.keys()].filter((e) => /^([hpoei]$|[poei]:)/.test(e)).concat(own))
      b.put(k, a.at.get(k).n, () => JSON.stringify(a.get(k)));
    await b.flush();
    for (const s of [a, b]) s.close();
    fs.rmSync(dir, { recursive: true, force: true });
    dir = to;
    await start();
    assert.equal(await ticks(), no, 'the clock has forgotten its number');
    assert.deepEqual(await stand(), was);
    await done(ANNA, 'inside/out');
    assert(!/House/.test((await W(ANNA, 'look')).t), 'the common land came along');
  });
  await test('inside: what is taken back or paid in there is no news outside, and of a "take back" that reaches both only the common land is named', async () => {
    const me = new Browser(base),
      key = (await me.ask('/api/world/invite', {})).j.key,
      box = (name) => BOX.replace(/Box/g, name).replace('5, 5', '-6, -6'),
      since = async (name) =>
        (await me.go('story')).j.groups.find((g) => g.n && g.lines.some((l) => l.name === name)).n,
      take = async (o) => {
        const r = await me.go('take', o);
        assert.equal(r.s, 200, r.t);
        return r.j;
      },
      news = async (type) => (await boris.ask('/api/world/log')).j.filter((e) => e.type === type && e.who === 'Weaver'),
      all = async () => (await boris.ask('/api/world/log')).t;
    assert.equal((await W(key, 'start', 'Weaver')).s, 200);
    const were = [(await news('turned')).length, (await news('pay')).length];
    await done(key, 'inside/in');
    await done(key, 'make', box('Velvet'));
    const t = await take({ n: await since('Velvet') });
    assert.deepEqual(t.gone, ['Velvet'], 'the owner does not read what is gone');
    await take({ b: t.b });
    assert(/Velvet/.test((await W(key, 'look?all=1')).t), 'it does not come back');
    assert.match((await W(key, 'do', { pay: { to: 'world11', coins: 1 } })).t, /paid 1 to/);
    assert.deepEqual([(await news('turned')).length, (await news('pay')).length], were, 'the others read of it');
    await done(key, 'make', box('Satin'));
    const n = await since('Satin');
    await done(key, 'inside/out');
    await done(key, 'make', box('Linen'));
    assert.match((await W(key, 'do', { pay: { to: 'world11', coins: 1 } })).t, /paid 1 to/);
    assert.equal((await news('pay')).length, were[1] + 1, 'a payment on the common land is no news any more');
    const u = await take({ n });
    assert.deepEqual([...u.gone].sort(), ['Linen', 'Satin']);
    assert.equal((await news('turned')).pop().gone, 'Linen');
    await take({ b: u.b });
    assert.equal((await news('turned')).pop().came, 'Linen');
    assert(!/Velvet|Satin/.test(await all()), 'a name from inside stands in the news');
  });
  await test('inside: the plan of a town comes packed to whoever is in there, and to nobody else', async () => {
    await done(ANNA, 'inside');
    const m = /\b(m\d+)\b/.exec(
        await done(
          ANNA,
          'make',
          "({ name: 'Old town', town: { houses: [[14, 'stone shops', '#e8dcc0', [10, -30, 40, -30, 40, -14, 10, -14]]] } })",
        ),
      )[1],
      [, sig] = (await anna.ask('/api/world/map?l=-1:0')).j.place.towns.find((t) => t[0] === m),
      plan = (cookie) =>
        fetch(`${base}/api/world/town?m=${m}&v=${sig}`, { headers: cookie ? { cookie: 'mm=' + cookie } : {} }),
      r = await plan(anna.cookie);
    assert.deepEqual([r.status, r.headers.get('content-encoding')], [200, 'gzip']);
    assert.match(await r.text(), /stone shops/);
    assert.equal((await plan()).status, 404, 'somebody who is not in there reads it');
    await done(ANNA, 'remove/' + m);
    assert.equal((await plan(anna.cookie)).status, 404, 'it was taken away and is still given out');
  });
  srv.kill();
  await sleep(300);
  for (const d of [dir, books]) fs.rmSync(d, { recursive: true, force: true });
  return log;
}
// Who pays inside an inner world: the rules of that place hear of the coins and answer, the rules of the same owner on the common land hear nothing.
// And a visitor is told the middle that moves, zones and the owner count from (a machine in a hall behind a door took no coins, 26.12.2026)
async function hall(test) {
  await test('inside: rules in there hear of a coin that a visitor pays and answer it, and a visitor is told the true middle', async () => {
    const { ownServer, ANNA, BORIS } = require('./own-server.js'),
      O = await ownServer(),
      done = async (k, u, b) => {
        const r = await O.word(k, u, b);
        assert(/^DONE/.test(r.t), u + ': ' + r.t.slice(0, 200));
        return r.t;
      },
      coins = async (k) => JSON.parse((await O.word(k, 'me')).t).coins,
      till = (name) =>
        `({ name: '${name}', things: { slot: { name: 'Slot', at: [0, 0], ${look} } }, rules: { name: '${name}', on(e, w, mem) {
          if (e.type !== 'pay') return;
          mem.n = (mem.n || 0) + e.coins;
          return [{ say: '${name} took ' + e.coins + ' of ' + e.who + ' at ' + e.x + ',' + e.z + ', in all ' + mem.n }, { pay: 1 }];
        } } })`,
      told = (t) => /middle is (\d+,\d+)/.exec(t)[1];
    try {
      await done(ANNA, 'make', till('Outer'));
      await done(ANNA, 'inside', '');
      await done(ANNA, 'make', till('Hall'));
      const at = /world "(world\d+)"/.exec(await done(ANNA, 'inside/let/all', ''))[1],
        middle = told((await O.word(ANNA, 'look')).t),
        [x, z] = middle.split(',').map(Number),
        came = await done(BORIS, 'inside/in/' + at, '');
      assert.equal(told(came), middle, 'who comes in hears of another middle');
      assert.equal(told((await O.word(BORIS, 'look')).t), middle, 'look tells a visitor of another middle');
      const had = [await coins(ANNA), await coins(BORIS)],
        pay = (await O.word(BORIS, 'do', JSON.stringify([{ go: [x + 4, z + 6] }, { pay: { to: at, coins: 2 } }]))).t;
      assert.match(pay, /paid 2 to/);
      for (let i = 0; i < 40 && (await coins(BORIS)) !== had[1] - 1; i++) await sleep(250);
      assert.deepEqual(
        [await coins(ANNA), await coins(BORIS)],
        [had[0] + 1, had[1] - 1],
        'the machine gave nothing back',
      );
      const heard = pay + (await O.word(BORIS, 'look')).t;
      assert(/Hall took 2 of Boris at /.test(heard), heard.slice(0, 900));
      assert(!/Outer took/.test(heard), 'the rules of the common land heard of a coin from inside');
      // the numbers of a zone and of a step are the same ones: he stands where he was sent
      await O.word(BORIS, 'do', JSON.stringify([{ go: [x + 4, z + 6] }]));
      const by = (await O.word(BORIS, 'do', JSON.stringify([{ pay: { to: at, coins: 1 } }]))).t,
        [, X, Z] = /Hall took 1 of Boris at (-?[\d.]+),(-?[\d.]+), in all 3/.exec(by) || assert.fail(by);
      assert(Math.hypot(X - 4, Z - 6) < 1.5, `he stands at ${X},${Z} from the middle, and was sent to 4,6`);
      // and on the common land the coin goes to the rules there, as before
      await done(BORIS, 'inside/out', '');
      const out = (await O.word(BORIS, 'do', JSON.stringify([{ pay: { to: at, coins: 1 } }]))).t;
      assert(/Outer took 1 of Boris/.test(out) && !/Hall took/.test(out), out);
    } finally {
      await O.end();
    }
  });
}
module.exports = {
  pure: async (test) => (await pure(test), await waking(test), await killed(test), await hall(test)),
  server,
};
if (require.main === module)
  (async () => {
    let bad = 0;
    const test = async (name, f) => {
      try {
        await f();
        console.log('ok  ', name);
      } catch (e) {
        bad++;
        console.log('FAIL', name, '\n     ', String(e.stack).slice(0, 1800));
      }
    };
    await pure(test);
    await waking(test);
    await hall(test);
    await killed(test);
    await server(test);
    process.exit(bad ? 1 : 0);
  })();
