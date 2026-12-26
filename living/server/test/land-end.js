// Checks of the end of a place: how one starts beside it (client/spot.js) and what one hears there (client/cockpit.js, end). The made-up place and vehicle come from cockpit.js, which runs these checks
'use strict';
const assert = require('assert');
const M = require('../../client/solid.js'),
  { inside } = require('./module.js');

const RAD = Math.PI / 180,
  FORWARD = { forward: 1, strafe: 0, turn: 0, lift: 0 };

async function pure(test, { plateau, sledge, sit }) {
  await test('cockpit: at the end of a place one starts with the nose into it, in the air and on the ground, and never behind that end', () => {
    const { free } = inside('spot.js', { Math }),
      body = require('../../client/roam.js').make('car', { solid: new M.Space() }).body,
      solid = new M.Space(),
      size = { x0: 0, z0: 0, x1: 400, z1: 300, low: -32, high: 160 },
      deep = (x, z) => Math.min(x, size.x1 - x, z, size.z1 - z),
      bad = [];
    for (const d of [4, 17])
      for (const [side, x, z] of [
        ['north', 200, d],
        ['south', 200, 300 - d],
        ['west', d, 150],
        ['east', 400 - d, 150],
        ['north-west', d, d],
        ['south-east', 400 - d, 300 - d],
      ])
        for (const [what, b] of [
          ['drone', undefined],
          ['car', body],
        ])
          for (const like of [undefined, 0, 90, 180, 270]) {
            const p = free({ solid, size }, x, z, like, b),
              go = (m) => deep(p.x + Math.sin(p.turn * RAD) * m, p.z - Math.cos(p.turn * RAD) * m);
            let way = 0;
            while (way < 12 && go(way + 1) >= go(way) - 1e-6) way++;
            if (deep(p.x, p.z) < d || way < 12 || go(12) < d + 5)
              bad.push(
                `${what}, ${d} m from the ${side}, like ${like}: turn ${p.turn}, ${way} m, then ${go(12).toFixed(1)} deep`,
              );
          }
    assert.deepEqual(bad, []);
    // a wall right before the end: the free spot beside it is not looked for outside
    const walled = new M.Space();
    walled.put('wall', [M.box(200, 2, 8, 60, 4, 6)]);
    const p = free({ solid: walled, size }, 200, 8);
    assert(deep(p.x, p.z) >= 0, 'starts outside: ' + JSON.stringify(p));
    // a place without an end, and one smaller than the way that one looks for
    for (const [q, b] of [
      [undefined, undefined],
      [undefined, body],
      [{ x0: -3, z0: -3, x1: 3, z1: 3 }, undefined],
      [{ x0: -3, z0: -3, x1: 3, z1: 3 }, body],
    ]) {
      const s = free({ solid, size: q }, 0, 0, undefined, b);
      assert(Math.abs(s.x) <= 3 && Math.abs(s.z) <= 3 && Number.isFinite(s.turn), JSON.stringify(s));
    }
  });
  await test('cockpit: whoever comes to the end of a place hears it, the words stay while the nose looks out and go on the way back', async () => {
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
      const at = x.seat.ride.at,
        reads = () => x.big[x.big.length - 1] === 'end' && x.till > x.t;
      at.yaw = 90 * RAD;
      x.run((95.8 - at.x) / 10, FORWARD);
      assert.equal(said(), 0, 'not before the soft end begins, ' + at.x);
      x.run(0.5, FORWARD);
      assert(reads(), 'at once when one comes into it, ' + at.x);
      for (let i = 0; i < 130; i++) {
        x.run(0.1, FORWARD);
        assert(reads(), 'the words go on and off while one pushes');
      }
      at.yaw = -90 * RAD;
      x.run(4);
      assert(!reads(), 'who has turned around knows it');
      x.run(3, FORWARD);
      assert(!reads(), 'and never on the way back');
      const n = said();
      at.yaw = 90 * RAD;
      x.run(3.5, FORWARD);
      assert(reads() && said() > n, 'and the next time it is said again');
      assert(x.rim, 'the end is not drawn');
      x.land();
      assert.equal(x.rim, null, 'nobody is on the way, and the end is still drawn');
    }
  });
  await test('cockpit: the end of a place is seen from near, on the side where one is, and not from the middle', () => {
    const v = () => ({ x: 0, y: 0, z: 0, set: (x, y, z) => (seen = [x, z]), copy() {} }),
      T = {
        Vector3: function () {
          return v();
        },
        ShaderMaterial: function (o) {
          return Object.assign(o, { extensions: {} });
        },
        PlaneGeometry: function () {},
        Mesh: function () {
          return { position: { set: (...a) => (this.at = a) }, rotation: {}, visible: false };
        },
      },
      { MMRim } = require('../../client/land-rim.js'),
      R = MMRim(T, { add() {} }),
      size = { x0: 0, z0: 0, x1: 400, z1: 300 },
      sides = (x, z) => {
        R.step({ position: { x, y: 5, z } }, { size });
        return R.walls.map((m) => (m.visible ? 1 : 0)).join('');
      };
    let seen;
    assert.equal(sides(200, 150), '0000');
    assert.equal(sides(20, 150), '1000');
    assert.equal(sides(390, 290), '0101');
    R.step({ position: { x: 1, y: 5, z: 1 } }, null);
    assert(R.walls.every((m) => !m.visible) && !seen);
  });
}
module.exports = { pure };
