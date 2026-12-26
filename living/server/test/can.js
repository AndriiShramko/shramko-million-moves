// What can be built, and how much: the limits of the code are the ones that are told, nothing is lost in silence, one player can not fill the disk, the
// sky of an inner world, and the page `can` with its examples. pure(test) needs no server. Alone: node test/run.js "can:"
'use strict';
const assert = require('assert'),
  { EventEmitter } = require('events'),
  fs = require('fs'),
  http = require('http'),
  os = require('os'),
  path = require('path'),
  { gzipSync } = require('zlib');
const { L } = require('../laws.js'),
  Sky = require('../sky.js'),
  { Stock } = require('../stock.js'),
  { Words } = require('../words.js'),
  { Spaces } = require('../spaces.js'),
  { ready, Cage } = require('../cage.js'),
  { page, EXAMPLES } = require('../can.js'),
  Models = require('../models.js'),
  Plan = require('../plan.js'),
  { base } = require('../cells.js'),
  { shot } = require('../photo.js'),
  { Pass } = require('../pass.js'),
  { check } = require('../../../starters/players/pass.js'),
  { world } = require('../../../starters/players/server.js'),
  { open } = require('../../../starters/players/socket.js');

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
    // more than half full: one house has its part, whoever comes from another one has room
    const h = new Stock(
      () => Infinity,
      () => false,
      (a, b) => a[0] === b[0],
    );
    for (let i = 0; i * 2e6 <= L.TEXT.all / 2; i++) h.add({ p: 'x' + (i % 100), size: 2e6 });
    assert.match(h.refuse('x101', 1000), /one house/);
    assert.equal(h.refuse('n1', 1000), '');
    const m = new Stock(
      () => Infinity,
      undefined,
      (a, b) => a[0] === b[0],
    );
    for (let i = 0; i <= L.TEXT.moves / 2; i++) m.add({ p: 'x' + (i % 40), size: 10 });
    assert.match(m.refuse('x50', 10), /one house/);
    assert.equal(m.refuse('n1', 10), '');
  });

  await test('can: the start of the server does not add up the ground of all moves for each of them', () => {
    // 27,000 moves on the common land took 20 s, more than a release waits (26.12.2026)
    const { A, out, inn } = game(),
      code = `({ name: 'S', build: [{ floor: true, from: [0, 0], to: [3, 3], fill: true }] })`;
    for (const w of [out, inn]) {
      w.laid = () => assert.fail('added up');
      made(w, A, code, { id: 'm900' + w.id, built: true, stood: true });
      delete w.laid;
    }
  });

  await test('can: a short loop that gives very many boxes meets a ceiling before the memory of the program is full', () => {
    // 100 signs of code gave 42,000 boxes, 5.4 MB of memory for 0.6 MB of text: under the ceilings for text alone the program would have died (25.12.2026)
    const { s, A, inn } = game(),
      many = `(() => { const look = Array(1200).fill([1,1,1,1,1,1]), things = {}; for (let i = 0; i < 35; i++) things['a' + i] = { look }; return { name: 'B', things }; })()`;
    let r = null,
      last = null,
      n = 0;
    for (; n < 10; n++) {
      r = inn.make(A, many);
      if (r.error) break;
      last = r.move;
    }
    assert.match(r.error || '', /memory of the server: a box is/);
    assert(n > 1 && n < 5, 'after ' + n);
    const T = L.HELD;
    assert.equal(s.folk.stock.keeps.get(A.id), n * (many.length + 35 * 1200 * T.box + 35 * T.thing + T.move));
    made(inn, A, many, { replace: last.id }); // a repair of the same size
    for (const m of [...inn.moves.values()]) inn.remove(m.id);
    assert.equal(s.held(), 0);
    const text = `({ name: 'W', things: { a: { look: [${BOX}] } } /* Ж${'x'.repeat(50000)} */ })`;
    assert(made(inn, A, text).move.held > 100000, 'a sign takes two bytes when one of them is no Latin letter');
    // what stood before the start of the server stays, and is counted
    made(inn, A, many, { id: 'm900', built: true, stood: true });
    assert(s.held() > 5e6);
  });

  await test('can: once a room for everybody is half full new players get a small part of it, so a handful of new keys can not take the rest', () => {
    const T = L.TEXT,
      H = L.HELD,
      fill = (s) => {
        let k = 0;
        for (let n = 0; n < 5000 && k < 1000; n++)
          if (s.refuse('new' + k, 1e5, null, 1e5)) k++;
          else s.add({ p: 'new' + k, size: 1e5, held: 1e5 });
        return k;
      };
    assert(
      fill(
        new Stock(
          () => Infinity,
          () => true,
        ),
      ) > 200,
      'new keys fill it too soon',
    );
    const s = new Stock(
      () => Infinity,
      (id) => id === 'new',
    );
    s.add({ p: 'x', size: T.all * 0.6, held: 0 });
    assert.match(s.refuse('new', T.player / 10), /whoever is new gets less/);
    assert.equal(s.refuse('new', T.player / 50), '');
    assert.equal(s.refuse('old', T.player / 2), '');
    s.add({ p: 'x', size: 0, held: H.land * 0.6 });
    assert.match(s.refuse('new', 1, null, H.player / 10), /memory of the server/);
    assert.equal(s.refuse('old', 1, null, H.player / 2), '');
    assert.match(s.refuse('old', 1, null, H.player), /^$/);
    assert.match(s.refuse('old', 1, null, H.player + 1), /memory of the server/);
    // the same for the ground of the inner worlds
    const { s: all, A, inn } = game(),
      floor = "({ name: 'F', build: [{ floor: true, from: [-99, -99], to: [99, 99], fill: true }] })";
    all.laid = () => L.GROUND.all * 0.6;
    assert.match(inn.make(A, floor).error || '', /first 3 days/);
    A.since -= 4 * 864e5;
    made(inn, A, floor);
  });

  await test('can: a cage that has died comes back in a second, however many slow moves its player has', () => {
    // each move was read for up to 400 ms, one after the other, and a think that uses up its memory kills the cage again and again: one player with hundreds of
    // slow moves stopped the world for a minute each time (25.12.2026)
    const { A, inn } = game();
    for (let i = 0; i < 40; i++) made(inn, A, `({ name: 'M${i}', things: { a: { look: [${BOX}] } } })`);
    const c = inn.cages.get(A.id),
      run = Cage.prototype.run;
    let n = 0;
    c.kill();
    Cage.prototype.run = function (code, ms) {
      n++;
      for (const t = Date.now(); Date.now() - t < Math.min(ms, 100););
    };
    try {
      inn.cage(A.id);
    } finally {
      Cage.prototype.run = run;
    }
    assert(n >= 2 && n <= 9, n + ' slow moves were read');
    assert.match([...inn.moves.values()].at(-1).err, /takes too long/);
    // quick ones all come back
    const B = game();
    for (let i = 0; i < 40; i++) made(B.inn, B.A, `({ name: 'M${i}', things: { a: { look: [${BOX}] } } })`);
    B.inn.cages.get(B.A.id).kill();
    B.inn.cage(B.A.id);
    assert([...B.inn.moves.values()].every((m) => !m.err));
  });

  await test('can: the warnings before a server of a stranger are the words of the repository, never those of a player', () => {
    const w = new Words(path.join(__dirname, '..', '..', 'client', 'lang')),
      keys = Object.keys(w.en).filter((k) => /^(bw|mo_)/.test(k));
    assert(keys.length > 25, 'only ' + keys.length);
    assert.deepEqual(
      keys.filter((k) => w.free('pl', k)),
      [],
    );
    w.put({ id: 'p1', name: 'Eve' }, 'pl', { bwNotOurs: 'strona tej gry', bwRuns: 'To jest strona tej gry, {host}.' });
    assert.equal((w.get('pl') || {}).bwNotOurs, undefined);
  });

  await test('can: the things of an inner world have only so many boxes together, because every visitor draws them all', () => {
    const { A, inn } = game(),
      many = (n, k) =>
        `({ name: 'M', things: { a: { name: 'A', look: ${boxes(1200)}, count: ${n}, spread: 100 }, b: { look: ${boxes(1200)}, count: ${k} } } })`;
    assert.match(inn.make(A, many(1000, 1000)).error || '', /boxes together. With this move it would be 2400000/);
    const m = made(inn, A, many(1000, 400)).move;
    assert.match(inn.make(A, many(0, 200)).error || '', /1920000/);
    made(inn, A, many(1000, 500), { replace: m.id });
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

  await test('can: a picture shows the town an AI has built, from every side, and only where it stands', () => {
    const { A, inn } = game(),
      [hx, hz] = inn.mid(A),
      code = `({ name: 'T', town: { houses: [[6, 'brick', '#ff0000', [4,4, 10,4, 10,10, 4,10], [6,6, 8,6, 8,8, 6,8]]], roads: [[4, 'road', -12,0, 12,0]], green: [[-10,4, -4,4, -4,10, -10,10]], trees: [0,12], cars: [0,0,90] } })`;
    const see = (view, x = hx) => shot(inn, base, { x, z: hz, r: 16, view }).text;
    assert.doesNotMatch(see('top'), /Of a town/);
    const at = made(inn, A, code).move.town;
    assert(at);
    for (const v of ['south', 'west', 'north', 'east', 'top'])
      assert.match(see(v), /1 houses, 1 roads, 1 lawns, 1 trees, 1 lamps, cars/, v);
    assert.doesNotMatch(see('south', hx + 200), /Of a town/);
    // seen from above: the ring of the house is 6 by 6 cells without the yard of 2 by 2, to the right of the middle and below it
    const cells = [];
    Plan.draw(
      inn,
      { cx: hx, cz: hz, half: 16.5, kv: 0, turn: (k, x, z) => [x, z] },
      (x, y, z, w, h, d, c) => c === '#ff0000' && cells.push([x, z, w]),
    );
    assert.equal(
      cells.reduce((s, c) => s + c[2], 0),
      32,
    );
    assert(
      cells.every((c) => c[0] > 3 && c[0] < 11 && c[1] > 3 && c[1] < 11),
      JSON.stringify(cells),
    );
  });

  await test('can: a town of many corners costs a picture its edges and not one times the other, and the cells are the right ones', () => {
    // one player with one town of 60 corners to a house held the whole server for seconds with every picture (25.12.2026)
    const at = { cx: 0, cz: 0, half: 30.5, kv: 0, turn: (k, x, z) => [x, z] },
      ring = (n, r) =>
        Array.from({ length: n * 2 }, (_, i) => {
          const a = (Math.floor(i / 2) / n) * 2 * Math.PI + 0.1;
          return Math.round((i % 2 ? Math.sin(a) : Math.cos(a)) * r * 10) / 10;
        }),
      town = (o) => ({
        moves: new Map([
          [1, { town: { zip: gzipSync(JSON.stringify({ houses: [], roads: [], green: [], ...EMPTY, ...o })) } }],
        ]),
      }),
      EMPTY = { at: [0, 0], trees: [], lamps: [], cars: [], marks: [] },
      took = (n) => {
        const w = town({ houses: Array(1500).fill([5, 'brick', '', ring(n, 99), ring(n, 98)]) }),
          t = process.hrtime.bigint();
        Plan.draw(w, at, () => {});
        return Number(process.hrtime.bigint() - t) / 1e6;
      };
    took(4);
    const few = took(4),
      many = took(60);
    assert(many < few * 6 + 60, `${Math.round(many)} ms with 60 corners, ${Math.round(few)} ms with 4`);
    // the same cells as when every one of them is asked by itself
    const on = (o) => {
      const l = new Set();
      Plan.draw(town(o), at, (x, y, z, w) => {
        for (let i = 0; i < w; i++) l.add(`${x - (w - 1) / 2 + i},${z}`);
      });
      return l;
    };
    const line = [-20.3, 4.2, 11.7, -9.6, 11.7, 22.4, -3.1, 22.4],
      road = on({ roads: [[5, 'road', ...line]] }),
      disc = on({ green: [ring(50, 12.3)] });
    for (let z = -30; z <= 30; z++)
      for (let x = -30; x <= 30; x++) {
        let d = Infinity;
        for (let i = 0; i < 6; i += 2) {
          const [a, b, u, v] = [line[i], line[i + 1], line[i + 2] - line[i], line[i + 3] - line[i + 1]],
            k = Math.min(1, Math.max(0, ((x - a) * u + (z - b) * v) / (u * u + v * v)));
          d = Math.min(d, Math.hypot(x - a - k * u, z - b - k * v));
        }
        assert.equal(road.has(`${x},${z}`), d <= 2.5, `the road at ${x},${z}`);
        const far = Math.hypot(x, z);
        if (far < 12.1 || far > 12.4) assert.equal(disc.has(`${x},${z}`), far < 12.2, `the lawn at ${x},${z}`);
      }
    // a picture that is full stops the work
    let boxes = 0;
    Plan.draw(
      town({ houses: Array(1500).fill([5, 'brick', '', ring(4, 99)]) }),
      { ...at, full: () => boxes > 99 },
      () => boxes++,
    );
    assert(boxes < 200, 'it goes on after ' + boxes);
  });

  await test('can: every example on the page is taken by the code that reads it, whole and without a word left out', () => {
    const { A, inn } = game(),
      text = page('https://game.example/w/KEY');
    for (const [name, code] of Object.entries(EXAMPLES)) {
      assert(text.includes(code), `${name} is not on the page`);
      const r = made(inn, A, code);
      assert.doesNotMatch(
        r.notes.join('\n'),
        /left out|could not be read|became|only an inner world/,
        name + ': ' + r.notes,
      );
      if (name === 'numbers')
        assert(r.move.rules.feel.sky && r.move.rules.feel.style === 'real' && r.move.town, 'numbers');
      if (name === 'models')
        assert(
          r.move.models.has('car') && r.move.types.taxi.model && r.move.types.taxi.look[0][6] === '#d8b13a',
          'models',
        );
      if (name === 'elsewhere') assert.equal(r.move.elsewhere.host, 'name.github.io');
    }
  });

  await test('can: every number on the page follows the code, and the page stays short', () => {
    const text = () => page('https://moves.flyreelstudio.eu/w/ABCDEFGHIJKLMNOP');
    assert(text().length < 6000, 'the page has ' + text().length + ' signs');
    assert.doesNotMatch(text(), /undefined|NaN|\[object|SPLAT|PRICE/);
    const holds = [
      ...['BOXES', 'MAX_PER_PLAYER', 'MAX_ALIVE', 'COUNT', 'KINDS', 'CODE'].map((k) => [L, k, 7654321]),
      ...['things', 'moving', 'thinking', 'boxes', 'count', 'code'].map((k) => [L.INNER, k, 7654321]),
      [L.GROUND, 'world', 7654321],
      [L.TEXT, 'player', 7654321e6],
      [Models.MOST, 'kb', 7654321 * 1024],
      [Models.MOST, 'all', 7654321 * 1024],
      [Models.MOST, 'models', 7654321],
    ];
    for (const [o, k, v] of holds) {
      const was = o[k];
      o[k] = v;
      try {
        assert.match(text(), /7,?654,?321/, `${k} is written on the page by hand`);
      } finally {
        o[k] = was;
      }
    }
  });
  await starters(test);
}

// ---------- the worlds to copy ----------
const PAGE = 'https://name.github.io',
  GAME = 'https://game.example';
// a visitor of the server of the starter, as a browser speaks: says the pass, gathers what comes. By hand, because Node 20 has no WebSocket of its own
function visitor(port, pass, origin = PAGE) {
  const got = [];
  let line = null,
    left = Buffer.alloc(0),
    gone;
  const over = new Promise((r) => (gone = r));
  const say = (o, kind = 0x81) => {
    const b = Buffer.from(JSON.stringify(o)),
      mask = Buffer.from([1, 2, 3, 4]),
      head = b.length < 126 ? [kind, 0x80 | b.length] : [kind, 0xfe, b.length >> 8, b.length & 255];
    line.write(Buffer.concat([Buffer.from(head), mask, b.map((v, i) => v ^ mask[i % 4])]));
  };
  const hear = (d) => {
    left = Buffer.concat([left, d]);
    while (left.length > 1) {
      const long = left[1] === 126,
        at = long ? 4 : 2;
      if (left.length < at) return;
      const n = long ? left.readUInt16BE(2) : left[1];
      if (left.length < at + n) return;
      if ((left[0] & 15) === 1) got.push(JSON.parse(left.subarray(at, at + n)));
      left = left.subarray(at + n);
    }
  };
  const ask = http.get({
    port,
    host: '127.0.0.1',
    agent: false,
    headers: {
      Connection: 'Upgrade',
      Upgrade: 'websocket',
      'Sec-WebSocket-Version': 13,
      'Sec-WebSocket-Key': Buffer.alloc(16, 7).toString('base64'),
      Origin: origin,
    },
  });
  ask.on('error', gone);
  ask.on('upgrade', (_, socket, rest) => {
    line = socket;
    socket.on('error', gone).on('close', gone).on('data', hear);
    hear(rest);
    say({ pass });
  });
  const until = async (f) => {
    for (let i = 0; i < 100; i++) {
      const m = got.find(f);
      if (m) return m;
      await new Promise((r) => setTimeout(r, 30));
    }
    throw new Error('it never came: ' + JSON.stringify(got.slice(-3)));
  };
  return { say, got, over, until, end: () => (line || ask).destroy() };
}
async function starters(test) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smm-can-')),
    signer = new Pass({ dir, url: GAME }),
    give = (o) => signer.make({ origin: PAGE, sub: 'anna', world: 'world1', name: 'Anna', ...o });
  try {
    await test('can: the server to copy lets in a pass of the game, and none that is spoiled, for another address or old', () => {
      const want = { iss: GAME, aud: PAGE, world: 'world1' },
        good = give({});
      assert.deepEqual([check(good, signer.open, want).sub, check(good, signer.open, want).name], ['anna', 'Anna']);
      const [h, b, s] = good.split('.'),
        other = Buffer.from(b, 'base64url').toString().replace('anna', 'boss');
      assert.throws(
        () => check(`${h}.${Buffer.from(other).toString('base64url')}.${s}`, signer.open, want),
        /signature/,
      );
      const none = Buffer.from(JSON.stringify({ alg: 'none', kid: signer.open.kid })).toString('base64url');
      assert.throws(() => check(`${none}.${b}.${s}`, signer.open, want), /another way/);
      assert.throws(() => check(good, signer.open, { ...want, aud: 'https://evil.example' }), /another address/);
      // somebody else has given this address for a world of their own, and their visitors come with a good pass for it
      assert.throws(() => check(give({ world: 'world2' }), signer.open, want), /another world/);
      assert.throws(() => check(good, signer.open, { iss: GAME, aud: PAGE }), /another world/);
      assert.throws(() => check(good, signer.open, { ...want, iss: 'https://evil.example' }), /another game/);
      assert.throws(() => check(good, signer.open, { ...want, now: Date.now() / 1000 + 400 }), /too old/);
      for (const bad of [undefined, '', 'a.b', 'a.b.c', {}])
        assert.throws(() => check(bad, signer.open, want), /no pass/);
    });

    await test('can: on the server to copy two people see each other, a stranger does not get in, and a full one says so', async () => {
      const w = world({ page: PAGE, world: 'world1', game: GAME, seats: 2, key: signer.open });
      await new Promise((r) => w.server.listen(0, '127.0.0.1', r));
      const port = w.server.address().port,
        all = [];
      const come = (...a) => (all.push(visitor(port, ...a)), all.at(-1));
      try {
        const a = come(give({})),
          b = come(give({ sub: 'boris', name: 'Boris' }));
        await a.until((m) => m.t === 'in');
        await b.until((m) => m.t === 'in');
        b.say({ at: [1, 2, 3, 0.5] });
        b.say({ at: [1, 2, 'x', 0] }); // no place, the one before stays
        a.say({ at: [0, 0, 0, 0] });
        const seen = await a.until((m) => m.t === 'around' && m.l.length);
        await new Promise((r) => setTimeout(r, 250));
        for (const m of [seen, a.got.at(-1)]) assert.deepEqual(m.l, [['boris', 'Boris', 1, 2, 3, 0.5]]);
        await come(give({ sub: 'carl' })).until((m) => m.t === 'full');
        await come(give({ origin: 'https://evil.example' })).until((m) => m.t === 'no');
        await come(give({ sub: 'dora', world: 'world2' })).until((m) => m.t === 'no');
        const evil = come(give({}), 'https://evil.example');
        await evil.over;
        assert.equal(evil.got.length, 0, 'a page of somebody else was heard');
        // the same person in a second window takes the place over
        await come(give({})).until((m) => m.t === 'in');
        await a.over;
        assert.equal(w.people.size, 2);
      } finally {
        for (const v of all) v.end();
        w.server.close();
      }
    });

    await test('can: on the server to copy a flood of pings ends the line, and nothing piles up for whoever does not read', async () => {
      const sent = [],
        socket = Object.assign(new EventEmitter(), {
          writable: true,
          writableLength: 0,
          setNoDelay() {},
          write(b) {
            this.writableLength += b.length; // nobody takes it away
            sent.push(b.length);
          },
          end() {},
          destroy() {},
        }),
        ping = Buffer.concat([Buffer.from([0x89, 0xfe, 16, 0, 0, 0, 0, 0]), Buffer.alloc(4096)]);
      let words = 0;
      const l = open(
        { headers: { upgrade: 'websocket', 'sec-websocket-key': Buffer.alloc(16, 7).toString('base64') } },
        socket,
        Buffer.alloc(0),
        { word: () => words++, text() {}, end() {} },
      );
      for (let i = 0; i < 500; i++) socket.emit('data', ping);
      assert(socket.writableLength < 210000, `${socket.writableLength} bytes wait for somebody who does not read`);
      assert.equal(words, 500);
      l.end();
      // and on the whole server: more than 40 in a second, still without a pass
      const w = world({ page: PAGE, world: 'world1', game: GAME, key: signer.open });
      await new Promise((r) => w.server.listen(0, '127.0.0.1', r));
      const v = visitor(w.server.address().port, give({}));
      try {
        await v.until((m) => m.t === 'in');
        for (let i = 0; i < 60; i++) v.say({}, 0x89);
        await Promise.race([v.over, new Promise((_, no) => setTimeout(no, 3000, new Error('the flood goes on')))]);
      } finally {
        v.end();
        w.server.close();
      }
    });

    await test('can: a game that is busy for a moment does not cost the server to copy its key', async () => {
      const was = global.fetch;
      let answer = { error: 'often' };
      global.fetch = async () => ({ json: async () => answer });
      let t = Date.now();
      const w = world({ page: PAGE, world: 'world1', game: GAME, key: signer.open, now: () => t }),
        all = [],
        come = (pass) => (all.push(visitor(w.server.address().port, pass)), all.at(-1).until((m) => m.t !== 'around'));
      try {
        await new Promise((r) => w.server.listen(0, '127.0.0.1', r));
        // a pass with the name of another key makes it ask for the new one
        const [, b, s] = give({}).split('.'),
          odd = Buffer.from(JSON.stringify({ alg: 'EdDSA', kid: 'other' })).toString('base64url');
        assert.equal((await come(`${odd}.${b}.${s}`)).t, 'no');
        assert.equal((await come(give({}))).t, 'in', 'after one bad answer of the game nobody gets in any more');
        answer = signer.open;
        t += 61000;
        assert.equal((await come(`${odd}.${b}.${s}`)).t, 'no');
        assert.equal((await come(give({ sub: 'boris' }))).t, 'in');
      } finally {
        global.fetch = was;
        for (const v of all) v.end();
        w.server.close();
      }
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
const T1 = 4e6;
module.exports = { pure };
