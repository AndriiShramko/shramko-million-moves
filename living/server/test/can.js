// What can be built, and how much: the limits of the code are the ones that are told, nothing is lost in silence, one player can not fill the disk, the
// sky of an inner world, and the page `can` with its examples. pure(test) needs no server. Alone: node test/run.js "can:"
'use strict';
const assert = require('assert');
const { L } = require('../laws.js'),
  Sky = require('../sky.js'),
  { Stock } = require('../stock.js'),
  { Spaces } = require('../spaces.js'),
  { ready } = require('../cage.js');

const BOX = "[0,0,0, 1,1,1, '#ffffff']",
  boxes = (n) => `Array.from({ length: ${n} }, () => ${BOX})`,
  spots = (n) => `Array.from({ length: ${n} }, (_, i) => [i % 40 - 20, Math.floor(i / 40) + 5])`;
function game() {
  const s = new Spaces({ now: () => 1e12 }),
    A = s.common.join({ name: 'Anna' });
  return { s, A, out: s.common, inn: s.move(A, A.id) };
}
const made = (w, p, code, o) => {
  const r = w.make(p, code, o);
  assert(!r.error, r.error);
  return r;
};

async function pure(test) {
  await ready();
  await test('can: an inner world holds more in one kind and one move than a plot, and says what it left out', () => {
    const { A, out, inn } = game(),
      I = L.INNER,
      kind = (look, at) => `({ name: 'K', things: { a: { name: 'A', look: ${look}, at: ${at} } } })`;
    assert.equal(made(inn, A, kind(boxes(I.boxes), '[5, 5]')).move.types.a.look.length, I.boxes);
    assert.equal(made(inn, A, kind(boxes(1), spots(I.count))).move.us.size, I.count);
    const far = made(inn, A, kind(boxes(I.boxes + 1), '[5, 5]'));
    assert.match(far.notes.join(), new RegExp(`only ${I.boxes} of its ${I.boxes + 1} boxes stand`));
    const home = made(out, A, kind(boxes(L.BOXES + 5), spots(L.COUNT + 7)));
    assert.equal(home.move.types.a.look.length, L.BOXES);
    assert.match(home.notes.join(), new RegExp(`only ${L.BOXES} of its .*${L.COUNT} of its ${L.COUNT + 7} pieces`));
    assert.match(home.notes.join(), /inner world .*inside/, 'the wider way is not named');
    const kinds = made(
      out,
      A,
      `(() => { const things = {}; for (let i = 0; i < ${L.KINDS + 3}; i++) things['k' + i] = { look: [${BOX}] }; return { name: 'M', things }; })()`,
    );
    assert.match(kinds.notes.join(), new RegExp(`the first ${L.KINDS} of ${L.KINDS + 3} kinds`));
    const pad = `({ name: 'P', things: { a: { look: [${BOX}] } } /*${'x '.repeat(L.CODE / 2)}*/ })`;
    assert.match(out.make(A, pad).error, new RegExp(`longer than ${L.CODE} .*inner world .* ${L.INNER.code}`));
    made(inn, A, pad);
  });

  await test('can: a thing and a law of an inner world send people as far as its land goes, and marked places lie anywhere on it', () => {
    const { A, inn } = game(),
      m = made(
        inn,
        A,
        `({ name: 'L', rules: { name: 'L', zones: { far: [900, -700, 40] } }, things: { a: { name: 'A', look: [${BOX}], at: [0, 6], think(me) { return { to: [me.home[0] + 500, me.home[1]] }; } } } })`,
      ).move;
    assert.deepEqual([m.rules.zones[0].x, m.rules.zones[0].z, m.rules.zones[0].r], [900, -700, 40]);
    const u = [...m.us][0],
      x = u.x;
    for (let i = 0; i < 40; i++) {
      inn.touch(A, 15);
      inn.wake(u.reg);
      inn.step();
    }
    assert(u.x - x > 400, `it went only ${u.x - x} steps`);
  });

  await test('can: 150 things of one player think in an inner world, and more may move', () => {
    const { A, inn } = game(),
      some = (n, what) =>
        `({ name: 'T', things: { a: { name: 'A', count: ${n}, spread: 60, speed: 2, look: [${BOX}] ${what} } } })`;
    made(inn, A, some(L.INNER.thinking, ', think() { return {}; }'));
    assert.match(inn.make(A, some(1, ', think() { return {}; }')).error, /151|think, and with this move/);
    made(inn, A, some(100, ''));
  });

  await test('can: the text of one player has a ceiling, what is not longer than before still comes in, and what goes makes room', () => {
    const { s, A, out } = game(),
      T = L.TEXT,
      big = (n) => `({ name: 'B${n}', things: { a: { look: [${BOX}] } } /*${'x '.repeat(29000)}*/ })`;
    let n = 0,
      r = null,
      last = null;
    for (; n < 200; n++) {
      r = out.make(A, big(n));
      if (r.error) break;
      last = r.move;
    }
    assert(n > 50 && n < 80, 'after ' + n + ' moves of 58 KB');
    assert.match(r.error, /All moves of one player together/);
    assert(s.folk.stock.of.get(A.id) <= T.player && s.folk.stock.all === s.folk.stock.of.get(A.id));
    last = made(out, A, big('y'), { replace: last.id }).move; // a repair of the same length
    out.remove(last.id);
    made(out, A, big('z'));
    for (const m of [...out.moves.values()]) out.remove(m.id);
    assert.equal(s.folk.stock.all, 0);
    // a move that stood before the server was started comes back even when the ceiling was made smaller
    made(out, A, big('w'), { id: 'm900', built: true, stood: true, size: T.player + 1 });
  });

  await test('can: nobody new comes onto a disk that is nearly full, and everybody together have a ceiling', () => {
    const full = new Stock(() => L.TEXT.free - 1);
    assert.match(full.refuse('p1', 10), /disk of the server is nearly full/);
    assert.equal(full.refuse('p1', 10, { size: 10 }), '', 'a repair is refused');
    const s = new Stock(() => Infinity);
    for (let i = 0; i * T1 < L.TEXT.all; i++) s.add({ p: 'p' + i, size: T1 });
    assert.match(s.refuse('new', T1), /all players together/);
  });

  await test('can: a sky keeps what can be read, inside its limits, and only in an inner world', () => {
    const r = Sky.read({ top: '#112233', high: 900, fog: 1, sun: 'red', stars: true, evil: 1 });
    assert.deepEqual(r.sky, { top: '#112233', high: 90, fog: 15, stars: 1 });
    assert.match(r.notes.join(), /high became 90, fog became 15.*"sun" could not be read.*"evil" could not be read/);
    assert.equal(Sky.read(null).sky, null);
    const { A, out, inn } = game(),
      code = "({ name: 'S', rules: { name: 'S', feel: { sky: { top: '#112233' } } } })";
    assert.deepEqual(made(inn, A, code).move.rules.feel.sky, { top: '#112233' });
    const home = made(out, A, code);
    assert.equal(home.move.rules.feel.sky, undefined);
    assert.match(home.notes.join(), /only an inner world/);
  });
}
const T1 = 4e6;
module.exports = { pure };
