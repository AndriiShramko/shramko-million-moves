// Walls: what somebody builds of iron stands longer than what they build of wood, whoever hits it.
// pure(test) needs no server.
'use strict';
const assert = require('assert');
const { World } = require('../world.js');

async function pure(test) {
  await test('walls: light and hedge are free, wood falls first, then stone, then iron, and a stronger wall costs more force', () => {
    const w = new World({}),
      A = w.join({ name: 'Anna' }),
      hits = {},
      force = {};
    for (const [i, of] of ['light', 'hedge', 'wood', 'stone', 'iron'].entries()) {
      const z = -8 + 3 * i,
        r = w.make(A, `({name:'${of}',things:{},build:[{wall:'${of}',from:[-6,${z}],to:[-1,${z}]}]})`);
      assert(!r.error && !(r.bad || []).length, r.error || String(r.bad));
      force[of] = r.move.cost;
      const [c] = [...w.cellOf].find(([, q]) => q.m === r.move.id);
      for (hits[of] = 0; w.wallAt(c) > 0 && hits[of] < 99; hits[of]++) w.harm(c, 10);
    }
    assert.equal(hits.light, 0, 'a light wall is a picture, anybody walks through it');
    assert(hits.hedge > 0);
    assert(hits.wood < hits.stone && hits.stone < hits.iron, JSON.stringify(hits));
    assert.deepEqual([force.light, force.hedge], [0, 0]);
    assert(0 < force.wood && force.wood < force.stone && force.stone < force.iron, JSON.stringify(force));
  });
}

module.exports = { pure };
