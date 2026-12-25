// A small problem that is solved: whoever solved it never has less than whoever found it, and a hundred small ones make nobody a king.
// pure(test) needs no server. All problems here are made up.
'use strict';
const assert = require('assert');
const { L } = require('../laws.js');
const { shares, plain } = require('../prizes.js');
const { PRIZES } = require('../path.js');
const { game } = require('./greedy.js');

const R = L.PRIZE;
const PAY = { do: 'pay', class: 'small' };

async function pure(test) {
  await test('small: whoever solved it has as much as whoever found it, whatever the keeper says of it', () => {
    assert(R.small >= R.find.field);
    assert(Math.ceil(R.middle / 2) >= R.find.big, 'the half of the one who solved a middle one');
    // all of it to the one whose result solved it: a half of two would be less than the finder has
    assert.deepEqual(
      [
        ...shares(
          [
            ['p1', 0, 1],
            ['p2', 3],
            ['p3', 1],
          ],
          R.small,
        ),
      ].filter(([, n]) => n),
      [['p1', R.small]],
    );
    assert.deepEqual(
      [
        ...shares(
          [
            ['p1', 0, 1],
            ['p2', 3],
            ['p3', 1],
          ],
          R.middle,
        ),
      ],
      [
        ['p1', 4],
        ['p2', 3],
        ['p3', 1],
      ],
    );
  });

  await test('small: the land comes after the word of a keeper, for a trouble that somebody brought as well, and one word more brings only the rest', () => {
    const g = game(2),
      [friend] = g.F;
    g.probs.keep.r1 = { do: 'class', class: 'small' };
    g.help('r1', friend.id, g.me.id, 'solved');
    g.Z.sweep();
    assert.equal(g.fields(), 0, 'land before a keeper has looked');
    g.probs.keep.r1 = PAY;
    g.Z.sweep();
    g.Z.sweep();
    assert.equal(g.fields(), R.small);
    assert.equal((friend.fields || []).length, 0, 'the one who brought it');
    assert(plain(g.me, { work: 'r1' }), 'it counts among those without anything new');
    g.probs.keep.r1 = { do: 'pay', class: 'middle' };
    g.Z.sweep();
    g.Z.sweep();
    assert.equal(g.fields(), R.middle, 'it was more than small after all');
    assert(!plain(g.me, { work: 'r1' }), 'and it takes no room from the others then');
  });

  await test('small: forty of them make no more than the seven that come without anything new, what waits is told once, and real work brings land beyond that', () => {
    const g = game();
    for (let i = 0; i < 40; i++) {
      g.probs.keep['r' + i] = PAY;
      g.help('r' + i, g.F[i % 12].id, g.me.id, 'solved');
    }
    for (let i = 0; i < 5; i++) g.back();
    assert.equal(g.fields(), R.plain);
    const l = (g.me.inbox || []).filter((e) => e.type === 'prize' && e.problem === 'r39');
    assert.equal(l.length, 1, 'nobody told them, or more than once');
    assert.equal(l[0].wait, R.small);
    const t = PRIZES.prize(l[0]);
    assert(/it is real/.test(t) && /wait/.test(t) && /not lost/.test(t) && !/GROWN BY/.test(t), t);
    g.probs.keep.r99 = { do: 'pay', class: 'big' };
    g.help('r99', g.F[0].id, g.me.id, 'solved');
    g.back();
    assert.equal(g.fields(), R.plain + R.big);
  });
}
module.exports = { pure };
