// The public part of the game as one packed file (public.js): what is in it, what never is, and what it costs. pure(test) needs no server
'use strict';
const assert = require('assert'),
  zlib = require('zlib');
const { Spaces } = require('../spaces.js'),
  { ready } = require('../cage.js'),
  Public = require('../public.js');
const look = "look: [[0,0,0, 1,1,1, '#ffffff']]",
  hut = (name) => `({ name: '${name}', rules: { name: 'Bay' }, things: { a: { name: 'A', at: [3, 3], ${look} } } })`;
// fields of a move that never leave the server, or say nothing to anybody outside; words is what the person said to their AI
const CLOSED =
  'words by us w reg ox oz soil on over json bed held size ground given units types builds todo notes err rev abs track race town splat earth elsewhere models problem was'.split(
    ' ',
  );
const read = (h) =>
  zlib
    .gunzipSync(h.zip)
    .toString()
    .trim()
    .split('\n')
    .map((s) => JSON.parse(s));

async function pure(test) {
  await ready();
  const game = () => {
    const s = new Spaces(),
      [A, B] = ['Anna', 'Boris'].map((name) => s.common.join({ name, github: 'secret-git' })),
      card = {
        id: 'r2',
        state: 'open',
        title: 'A ramp',
        wrong: 'too steep',
        steps: [{ n: 1, what: 'measure' }],
        finder: { id: A.id, name: 'Anna' },
        at: 1,
      };
    card.results = [
      {
        n: 1,
        s: 1,
        kind: 'done',
        text: 'six degrees',
        who: { id: B.id, name: 'Boris' },
        at: 2,
        checks: [],
        secret: 'closed-field',
      },
    ];
    A.lets = 'all';
    return {
      s,
      A,
      B,
      G: {
        W: s.common,
        tasks: { list: () => [{ id: 'golomb', name: 'x', title: 'Ruler', sizes: [{ n: 5, by: 'Anna', share: 1 }] }] },
        desk: {
          P: { sorted: () => [{ id: 'r10' }, { id: 'r2' }] },
          card: (id) => (id === 'r2' ? card : { id, state: 'hidden' }),
        },
      },
    };
  };
  await test('public: the package has the moves of the common land, worlds, problems and solutions, and nothing that is closed', async () => {
    const { s, A, G } = game(),
      m = s.common.make(A, hut('Hut'), { words: 'my secret wish' }).move,
      inner = s.open(A.id).make(A, hut('Cellar'));
    assert(m && !inner.error, inner.error);
    const h = await Public.pack(G),
      l = read(h),
      text = JSON.stringify(l);
    assert.deepEqual(
      l.map((r) => r.t),
      ['about', 'task', 'problem', 'move', 'end'],
    );
    assert.deepEqual([l[3].id, l[3].name, l[3].world, l[3].by.name, l[3].code], [m.id, 'Hut', 'Bay', 'Anna', m.code]);
    assert.equal(l[2].results[0].by.name, 'Boris');
    assert.equal(l[1].sizes[0].by, 'Anna');
    for (const no of ['my secret wish', 'Cellar', 'secret-git', 'closed-field', 'hidden'])
      assert(!text.includes(no), no + ' is in it');
    const news = Object.keys(m).filter((k) => !Public.OPEN.includes(k) && !CLOSED.includes(k));
    assert.deepEqual(
      news,
      [],
      'a new field of a move: is it public? Write it into OPEN of public.js, or into CLOSED here',
    );
    assert.equal((await Public.pack(G)).tag, h.tag, 'the same state makes another file');
    s.common.remove(m.id);
    assert(!JSON.stringify(read(await Public.pack(G))).includes('"Hut"'), 'what was removed is still in it');
  });
  await test('public: it has a ceiling and says what did not fit, it is made once an hour for all who ask, and the world goes on meanwhile', async () => {
    const { A, G } = game(),
      code = 'x'.repeat(6000),
      add = (n) => {
        for (let i = 0; i < n; i++)
          G.W.moves.set('t' + i, { id: 't' + i, ord: 1000 + i, p: A.id, name: 'T', code, cost: 0, at: 1 });
      };
    add(4000);
    const small = read(await Public.pack(G, 1e6)),
      end = small[small.length - 1];
    assert(end.left > 3000 && end.from === 1000 + small.filter((r) => r.t === 'move').length, JSON.stringify(end));
    let last = performance.now(),
      most = 0,
      turns = 0;
    const clock = setInterval(() => {
      const n = performance.now();
      most = Math.max(most, n - last);
      last = n;
      turns++;
    }, 1);
    const now = Date.now(),
      [a, b] = await Promise.all([Public.get(G, now), Public.get(G, now)]);
    clearInterval(clock);
    assert.equal(a, b);
    assert(turns > 1, 'the world stood still');
    if (process.env.SHOW)
      console.log(`${a.size} bytes, packed ${a.zip.length}, the longest stop ${most.toFixed(1)} ms`);
    assert.equal(await Public.get(G, a.at + 1000), a);
    G.W.moves.clear();
    assert.notEqual((await Public.get(G, a.at + Public.HOUR + 1)).tag, a.tag);
  });
}
module.exports = { pure };
