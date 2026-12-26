// Moves that were refused, and what next says of them (drafts.js). pure(test) needs no server; the way over the addresses is checked in test/inside.js
'use strict';
const assert = require('assert');
const { Drafts, AGE, MOST } = require('../drafts.js'),
  { Stock } = require('../stock.js'),
  { L } = require('../laws.js');

function game() {
  const rows = new Map(),
    db = {
      at: { get: (k) => ({ l: rows.get(k).length }) },
      put: (k, n, f) => rows.set(k, f()),
      del: (k) => rows.delete(k),
      get: (k) => JSON.parse(rows.get(k) || 'null'),
      keys: (a) => [...rows.keys()].filter((k) => k.startsWith(a)),
    },
    at = { t: 1e12 },
    stock = new Stock(() => 1e12),
    open = () => new Drafts({ db, stock, now: () => at.t }).load();
  return { rows, stock, at, open, d: open() };
}
const P = { id: 'p1' },
  move = (name, more = '') => `({ name: '${name}', things: { a: { look: ${more} } } })`;

async function pure(test) {
  await test('drafts: a refused move is kept with its reason, comes back after a restart, and is gone when it was built', () => {
    const { d, open, rows } = game();
    assert.equal(d.page(P) + d.stopped(P), '');
    const n = d.keep('p1', { code: move('Castle', 'oops'), why: 'oops is not defined', w: 'p1', words: 'a castle' });
    assert.equal(n, 1);
    assert.match(d.said(n), /draft=1/);
    assert.equal(d.keep('p1', { code: '  ', why: 'x' }), 0, 'nothing at all is a draft');
    assert.equal(d.keep('p1', { code: 'x'.repeat(130000), why: 'x' }), 0);
    assert.match(d.said(0), /no room/);
    const e = open(); // another server
    assert.equal(e.get('p1', 'd1').code, move('Castle', 'oops'));
    assert.deepEqual([e.get('p1', 1).w, e.get('p1', 1).words, e.get('p2', 1)], ['p1', 'a castle', null]);
    assert.match(e.page(P), /d1 "Castle", refused .*oops is not defined/);
    assert.match(e.stopped(P), /^YOU STOPPED HERE.*\n- d1 "Castle"/);
    assert.match(e.code(P, 'd1'), /^\/\/ draft d1, refused: oops is not defined\n\(/);
    // the same move again is the same draft, with the newer reason
    assert.equal(e.keep('p1', { code: move('Castle', 'oops'), why: 'still not' }), 1);
    assert.equal(e.list('p1').length, 1);
    assert.equal(e.keep('p1', { code: move('Tower', '1'), why: 'no', replace: 'm5' }), 2);
    assert.equal(
      e.keep('p1', { code: move('Tall tower', '2'), why: 'no', replace: 'm5' }),
      2,
      'two tries at one thing are two drafts',
    );
    e.built('p1', { name: 'castle', code: 'other' });
    assert.deepEqual(
      e.list('p1').map((x) => x.n),
      [2],
    );
    e.built('p1', { name: 'Else', code: 'other', replace: 'm5' });
    assert.deepEqual([e.list('p1').length, e.all, rows.size], [0, 0, 0]);
  });
  await test('drafts: they have a number, an age and share the ceiling of the text of their player, and never stand before what is built', () => {
    const { d, stock, at, rows } = game();
    for (let i = 1; i <= MOST + 3; i++) assert(d.keep('p1', { code: move('N' + i, i), why: 'no' }));
    assert.deepEqual([d.list('p1').length, d.list('p1')[0].name], [MOST, 'N4']);
    stock.add({ p: 'p1', size: L.TEXT.player - 50000 });
    d.built('p1', { name: 'X', code: 'x' });
    assert.equal(d.list('p1').length, MOST);
    assert(d.keep('p1', { code: move('Big', `'${'x'.repeat(49000)}'`), why: 'no' }));
    assert(d.list('p1').length < MOST && d.list('p1').some((e) => e.name === 'Big'));
    assert.equal(d.keep('p1', { code: move('Huge', `'${'x'.repeat(60000)}'`), why: 'no' }), 0);
    stock.add({ p: 'p1', size: 49900 });
    d.built('p1', { name: 'X', code: 'x' });
    assert(!d.list('p1').some((e) => e.name === 'Big'), 'a draft takes the room of what is built');
    assert(d.keep('p2', { code: move('Old', 1), why: 'no' }));
    at.t += AGE + 1;
    d.sweep();
    assert.deepEqual([d.of.size, d.all, rows.size], [0, 0, 0]);
  });
  await test('drafts: whoever fills the shelf of all loses their own drafts and never those of somebody else', () => {
    const { d } = game(),
      big = (i) => move('Big' + i, `'${'x'.repeat(120000)}'`);
    const mine = d.keep('p1', { code: move('Castle', 1), why: 'no' });
    for (let p = 0; p < 20; p++) for (let i = 0; i < MOST; i++) d.keep('x' + p, { code: big(p + '-' + i), why: 'no' });
    assert(d.all > 1.9e7 && d.all <= 2e7, 'the shelf is not full: ' + d.all);
    assert(d.get('p1', mine), 'the draft of somebody else went');
    assert(d.keep('p1', { code: move('Tower', 2), why: 'no' }), 'there is no room for a small one');
    assert(d.keep('p2', { code: big('p2'), why: 'no' }), 'there is no room for a big one');
    assert.deepEqual([d.list('p1').length, d.list('p2').length, d.all <= 2e7], [2, 1, true]);
  });
}
module.exports = { pure };
