// Checks of the gates in words (client/lap-gates.js): the page names the gate that comes next as its sign does, tells of a bend before one is there, and says
// when somebody has left the track; the page and the server end that lap at the same place. The made-up sky comes from fly.js, which runs these checks
'use strict';
const assert = require('assert'),
  vm = require('vm');
const M = require('../../client/solid.js'),
  Track = require('../track.js'),
  EN = require('../../client/lang/en.json'),
  { inside } = require('./module.js');

const S = { ...EN, say: (k, o) => EN[k].replace(/\{(\w+)\}/g, (_, n) => o[n]) },
  read = (o) =>
    Track.read(
      o,
      [0, 0],
      (s) => s || '',
      (a) => a,
    );

async function pure(test, { sky, pilot, RING }) {
  await test('laps: the page names the gate that comes next exactly as the sign over it', () => {
    const G = require('../../client/lap-gates.js');
    for (const line of [false, true]) {
      const t = read({
          line,
          gates: [
            [0, 3, 10],
            [0, 3, 0],
            [0, 3, -10],
            [10, 3, -10],
          ],
        }),
        signs = Object.values(t.things).map((g) => g.look.find((b) => b[8])[8]);
      for (let i = 1; i < 4; i++) {
        const said = G.ahead(t, i, S);
        assert(said.startsWith(/^\d/.test(signs[i]) ? `Next: gate ${signs[i]} of 4` : 'Next: ' + signs[i]), said);
        assert.equal(G.called(t, i, S), /^\d/.test(signs[i]) ? 'gate ' + signs[i] : signs[i]);
      }
      if (!line) assert(/START, there the lap ends/.test(G.ahead(t, 4, S)));
    }
  });
  await test('laps: a bend behind a gate is told before one is there, none behind the finish', () => {
    const { bend, ahead } = require('../../client/lap-gates.js'),
      g = (x, z, turn) => ({ x, y: 3, z, turn, size: 3 }),
      t = { gates: [g(0, 0, 0), g(0, -20, 0), g(20, -20, 90), g(20, -40, 0), g(20, -20, 180), g(0, -20, 270)] };
    assert.deepEqual(
      [1, 2, 3, 4, 5].map((i) => bend(t, i)),
      ['right', 'left', 'back', 'right', 'left'],
    );
    assert(/then right$/.test(ahead(t, 1, S)), ahead(t, 1, S));
    assert.equal(bend({ ...t, line: true }, 5), '');
    assert.equal(bend(t, 6), '', 'behind the start gate that ends the lap');
  });
  await test('laps: who leaves the track hears it and the clock stands still with no old time; a plot that is not loaded ends no lap', () => {
    const said = [],
      g = (z) => ({ x: 0, y: 3, z, turn: 0, size: 3 }),
      t = { m: 1, sig: 'a', gates: [g(0), g(-20), g(-40)] },
      seat = { place: { play: () => ({ tracks: here }) }, chosen: 1, lap: null, last: { ms: 5 }, ride: {} };
    let here = [t],
      clock = 0;
    const { gates } = inside('laps.js', vm.createContext({ console, performance: { now: () => clock } }), {
        st: 'fly',
        list: null,
        big: (s) => said.push(s),
        app: { tune() {} },
        eye: { quaternion: { x: 0, y: 0, z: 0, w: 1 } },
        pos: [0, 3, 0],
        seat,
        time: (n) => n,
        M,
        S,
        left: require('../../client/lap-gates.js').left,
        flat: () => false,
        kind: () => 'drone',
        who: () => 'drone',
      }),
      fly = (a, b) => {
        clock += 1000;
        gates([0, 3, a], [0, 3, b], clock, 16);
      };
    fly(1, -1);
    assert(seat.lap);
    here = []; // far away the page does not know the plot any more
    fly(100, 101);
    assert(seat.lap && !said.length, 'a hundred metres away the lap goes on');
    fly(125, 126);
    assert(!seat.lap && seat.last.old, 'the old time stands where the clock was');
    assert.deepEqual(said, [EN.gtLeft]);
    here = [t];
    fly(1, -1);
    here = [{ ...t, sig: 'b' }]; // its maker has moved a gate
    fly(-2, -3);
    assert(!seat.lap);
    assert.equal(said.pop(), EN.gtGone);
  });
  await test('laps: the server gives no lap to who was away from the track, and one to who came near its edge', () => {
    const x = sky(),
      A = x.w.join({ name: 'Anna' });
    assert(!x.w.make(A, RING).error);
    const [hx, hz] = x.w.home(A),
      at = (a, z) => [hx + a, 3, hz + z],
      lap = (far) => {
        const p = pilot(x, x.w.join({ name: 'P' + far }));
        p.put(at(-10, 13));
        p.to(at(-10, -13), at(10, -13), at(10 + far, -13), at(10, -13), at(10, 13), at(-10, 13), at(-10, 6));
        return p.done.length;
      };
    assert.equal(lap(60), 1);
    assert.equal(lap(190), 0);
  });
}
module.exports = { pure };
