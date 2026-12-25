// The places of the game next to each other: the common land and an inner world have the same people and nothing else in common.
// pure(test) needs no server.
'use strict';
const assert = require('assert');
const { Spaces } = require('../spaces.js');
const { WELL } = require('../laws.js').L;

const look = "look: [[0,0,0, 1,1,1, '#ffffff']]";
const BOX = `({ name: 'Box', words: 'a box', things: { box: { name: 'Box', at: [5, 5], ${look} } } })`;
const CAT = `({ name: 'Cat', words: 'a cat', things: { cat: { name: 'Cat', speed: 2, at: [6, 6], ${look},
  think(me, w) { return { go: [me.home[0] + 9, me.home[1]] }; } } } })`;
const made = (w, p, code, o) => {
  const r = w.make(p, code, o);
  assert(!r.error, r.error);
  return r.move;
};
const game = (o) => {
  const s = new Spaces(o),
    A = s.common.join({ name: 'Anna' }),
    B = s.common.join({ name: 'Boris' });
  return { s, A, B, w: s.open(A.id) };
};

async function pure(test) {
  await test('spaces: a thing stands in the place it was made in, and no number is given twice in the game', () => {
    const { s, A, w } = game();
    const a = made(s.common, A, BOX),
      b = made(w, A, BOX);
    assert.notEqual(a.id, b.id);
    assert.deepEqual([...w.moves.keys()], [b.id]);
    assert.deepEqual([...s.common.moves.keys()], [a.id]);
    for (const id of w.units.keys()) assert(!s.common.units.has(id), 'the same number in two places: ' + id);
    const u = [...b.us][0],
      [x, z] = w.home(A);
    assert.deepEqual([u.x, u.z], [x + 5, z + 5], 'the yard of an inner world is not the yard of the common land');
    assert.notDeepEqual(w.home(A), s.common.home(A));
    assert.equal(A.plot, s.common.homeOf(A).n, 'the number of a world is the one of the common land');
  });
  await test('spaces: who comes in stands there, who goes out leaves what they built, and the common land notices neither', () => {
    const { s, A, B, w } = game();
    const at = s.common.body(B);
    assert(!w.body(A) && !w.body(B), 'somebody is inside before they came');
    const u = w.come(B);
    assert.equal(w.come(B), u, 'the same person comes in twice');
    assert(u !== at && s.common.body(B) === at);
    assert(Math.hypot(u.x - w.home(A)[0], u.z - w.home(A)[1]) < 9, 'a visitor stands far from the one they visit');
    assert(Math.hypot(u.x - WELL[0], u.z - WELL[1]) > 1000, 'the well is not in here');
    made(s.common, B, CAT);
    w.go(B);
    assert(!w.body(B) && !w.units.has(u.id) && s.common.body(B) === at);
    assert.equal(s.common.moves.size, 1);
  });
  await test('spaces: what happens in one place is not heard in the other, the people hear of both', () => {
    const { s, A, w } = game();
    const n = s.common.events.length,
      heard = [];
    s.folk.heard = (e) => heard.push(e.place || '');
    w.news('make', { p: A.id, who: A.name, what: 'Box' });
    assert.equal(s.common.events.length, n);
    assert.equal(w.events.length, 1);
    s.common.news('make', { p: A.id, who: A.name, what: 'Box' });
    assert.equal(w.events.length, 1);
    assert.deepEqual(heard, [A.id, '']);
    assert.notEqual(w.events[0].n, s.common.events[n].n);
  });
  await test('spaces: treasures are hidden and shown on the common land only', () => {
    const { s, A, w } = game();
    const r = w.homeOf(A);
    assert(/common land/.test(w.hide(A, { x: r.x + 9, z: r.z + 9 }).error));
    assert(w.cash(A).error);
    assert.deepEqual(w.plot(r, -1, new Set()).match(/"loot":\[[^\]]*\]/)[0], '"loot":[]');
    assert(!/"loot":\[\]/.test(s.common.plot(s.common.homeOf(A), -1, new Set())), 'the chest at home is gone');
  });
  await test('spaces: all of them live at the same time, and a broken one stops no other', () => {
    const bad = [],
      { s, A, w } = game({ fault: (e, id) => bad.push(id + ': ' + e.message) });
    made(w, A, CAT);
    w.come(A);
    const cat = [...w.units.values()].find((u) => u.T.name === 'Cat'),
      x = cat.x;
    for (let i = 0; i < 25; i++) s.step();
    assert(cat.x > x + 1, 'the cat inside did not walk');
    assert.equal(s.common.tick, 25);
    assert.equal(w.tick, 25);
    s.common.step = () => {
      throw new Error('broken');
    };
    s.step();
    assert.deepEqual(bad, [': broken']);
    assert.equal(w.tick, 26);
  });
  await test('spaces: when the time is short the common land goes on and the others take turns', () => {
    const { s, A, B, w } = game({ room: 0 });
    for (let i = 0; i < 5; i++) s.step();
    assert.deepEqual([s.common.tick, w.tick], [5, 0]);
    s.opt.room = 3;
    const v = s.open(B.id),
      slow = (q) => {
        q.step = () => {
          q.tick++;
          for (const end = performance.now() + 4; performance.now() < end;);
        };
      };
    slow(v);
    slow(w);
    for (let i = 0; i < 6; i++) s.step();
    assert.deepEqual([s.common.tick, w.tick, v.tick], [11, 3, 3]);
    assert.equal(s.of(A.id), w);
  });
  await test('spaces: whoever leaves the game leaves every place, and their inner world with them', () => {
    const { s, A, B, w } = game();
    made(w, A, BOX);
    w.come(B);
    w.come(A);
    s.leave(B.id);
    assert(!w.body(B) && !s.common.body(B) && !s.folk.players.has(B.id));
    assert([...w.units.values()].every((u) => u.p === A.id));
    s.leave(A.id);
    assert.equal(s.of(A.id), undefined);
    assert.equal(s.common.units.size, 0);
    assert.equal(s.open(A.id), undefined, 'a world without an owner');
    assert.equal(s.open('p999'), undefined);
  });
  // nobody goes through all places to find one: the list of people knows it (folk.js). Here all of them are gone through, and both ways say the same
  await test('spaces: the list of people knows at any time where a move stands, where somebody has anything and how many people there are', () => {
    const { s, A, B, w } = game(),
      right = (when) => {
        const stands = [],
          books = [];
        for (const q of s) {
          for (const m of q.moves.keys()) stands.push(m + ' ' + q.id);
          for (const p of q.books.keys()) books.push(p + ' ' + q.id);
        }
        const l = [...s.folk.players.values()];
        assert.deepEqual([...s.folk.stands].map((e) => e.join(' ')).sort(), stands.sort(), when);
        assert.deepEqual(
          [...s.folk.books].flatMap(([p, at]) => [...at].map((q) => p + ' ' + q)).sort(),
          books.sort(),
          when,
        );
        assert.deepEqual(s.folk.people, [l.filter((p) => !p.guest).length, l.filter((p) => p.guest).length], when);
      };
    right('at the start');
    const a = made(s.common, A, BOX),
      b = made(w, A, BOX);
    assert.deepEqual([s.with(a.id), s.with(b.id), s.with('m999')], [s.common, w, undefined]);
    assert.deepEqual(s.living(A), [a, b]);
    const anew = made(w, A, BOX, { replace: b.id });
    right('after a move was made again');
    assert.equal(s.thing(anew.id), anew);
    const g = s.common.join({ name: 'Guest', guest: true });
    B.place = A.id;
    A.lets = 'all';
    s.at(B);
    assert.deepEqual(s.guests(A.id), [B]);
    right('with a guest and a visitor');
    s.leave(g.id);
    s.leave(A.id);
    assert.equal(s.at(B), s.common);
    right('after two have left');
    s.move(B, B.id);
    right('in an empty world');
    s.move(B, '');
    s.tidy();
    assert.equal(s.of(B.id), undefined);
    right('after it was closed');
  });
}
module.exports = { pure };
