// Checks of what one hears where a place ends (client/cockpit.js, end). The made-up place and vehicle come from cockpit.js, which runs these checks
'use strict';
const assert = require('assert');

const RAD = Math.PI / 180,
  FORWARD = { forward: 1, strafe: 0, turn: 0, lift: 0 };

async function pure(test, { plateau, sledge, sit }) {
  await test('cockpit: whoever comes to the end of a place hears it, again while the nose looks out, and never on the way back', async () => {
    // on the ground and in the air alike: the place leads one back, a sledge that does not know its end stands for both
    for (const kind of ['ground', 'air']) {
      const L = plateau({}),
        x = sit(L, (p) => {
          const s = Object.assign(sledge(p), { kind }),
            step = s.step;
          s.step = (hands, dt) => {
            step(hands, dt);
            s.at.x = Math.min(98, s.at.x);
            return s.at;
          };
          return s;
        }),
        said = () => x.big.filter((s) => s === 'end').length;
      await x.take({ x: 80, z: 30 });
      x.run(1);
      const at = x.seat.ride.at;
      at.yaw = 90 * RAD;
      x.run((95.8 - at.x) / 10, FORWARD);
      assert.equal(said(), 0, 'not before the soft end begins, ' + at.x);
      x.run(0.5, FORWARD);
      assert.equal(said(), 1, 'at once when one comes into it, ' + at.x);
      x.run(5, FORWARD);
      assert.equal(said(), 1, 'not all the time');
      x.run(8, FORWARD);
      assert.equal(said(), 3, 'whoever still pushes hears it again after some seconds');
      at.yaw = -90 * RAD;
      x.run(20);
      assert.equal(said(), 3, 'who has turned around knows it');
      x.run(3, FORWARD);
      at.yaw = 90 * RAD;
      x.run(4, FORWARD);
      assert.equal(said(), 4, 'and the next time it is said again');
      x.land();
    }
  });
}
module.exports = { pure };
