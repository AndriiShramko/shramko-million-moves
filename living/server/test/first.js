// The first minutes of a player: what the page shows and says while somebody new comes in.
'use strict';
const assert = require('assert');
const { inside } = require('./module.js');

// me.js in a page that looks at somebody else's meadow. answers: what the server says to "who am I", one after the other
const page = (answers) => {
  const eye = { x: 81, z: 145 },
    target = {
      set: (x, y, z) => Object.assign(eye, { x, z }),
    },
    here = {
      key: 'cookie',
      me: null,
      following: true,
      focus: null,
      manual: false,
      fitAt: 9,
      Q: { bar() {}, inbox() {} },
      E: { tick: () => seen.push([eye.x, eye.z]) },
    },
    seen = [],
    P = inside(
      'me.js',
      { localStorage: {}, window: {} },
      { get: async () => answers.shift(), own: (e) => e, post() {}, chests() {}, here, target, S: { mine: {} } },
    );
  return { P, here, eye, seen };
};
const guest = { id: 'p7', name: 'Guest', guest: true, at: [100, 102, 0] },
  rita = { id: 'p8', name: 'Newcomer 8', at: [178, 114, 0] };

exports.pure = async (test) => {
  await test('page: a new player sees their own place the moment it is ready, whichever clock of the page hears of it first', async () => {
    const { P, here, eye, seen } = page([guest, rita, rita]);
    await P.mine();
    assert.deepEqual(eye, { x: 81, z: 145 }, 'a guest looks where the page leads them');
    // as eye.js:look leaves it: the picture stands over the meadow of somebody else
    Object.assign(here, { following: false, focus: [81, 145], manual: true });
    await P.mine();
    assert.deepEqual(eye, { x: 178, z: 114 });
    assert.deepEqual([here.following, here.focus, here.manual], [true, null, false]);
    assert.deepEqual(seen.pop(), [178, 114], 'the page says "ready" only after it looks there');
    // the same person once more: whoever looks around is left alone
    Object.assign(here, { following: false, focus: [20, 30] });
    Object.assign(eye, { x: 20, z: 30 });
    await P.mine();
    assert.deepEqual([eye, here.following, here.focus], [{ x: 20, z: 30 }, false, [20, 30]]);
  });
};
