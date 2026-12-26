// Checks that nobody flies without hands (client/handed.js): not at the start, not after a pause, not when the radio is pulled out in the air. And what the window
// says about speed with keys is what the simulator does. The made-up place and vehicle come from cockpit.js, which runs these checks
'use strict';
const assert = require('assert'),
  fs = require('fs'),
  path = require('path');
const M = require('../../client/solid.js'),
  { inside, simulator, CLIENT } = require('./module.js');

async function pure(test, { plateau, sledge, sit }) {
  await test('cockpit: with a radio that is not there nobody takes off, goes on after a pause or stays in the air, and the window shows where to connect one', async () => {
    const set = { by: 'radio' },
      R = { dev: null, gone: false, fits: () => true, again: async () => !!R.dev && !R.gone },
      shown = [],
      { handed, missing, seek } = inside(
        'handed.js',
        { console },
        {
          R,
          load: async () => {},
          Garage: { way: () => 'air' },
          how: () => shown.push('how'),
          set,
          $: (id) => ({ scrollIntoView: () => shown.push(id) }),
        },
      ),
      x = sit(plateau({}), sledge, { handed, missing, seek, set, R: { ...R, reset() {}, show() {} } }),
      soon = () => new Promise((go) => setTimeout(go, 5)),
      moved = () => {
        const [a, , c] = x.pos;
        x.run(1, { forward: 1, strafe: 0, turn: 0, lift: 0 });
        return Math.hypot(x.pos[0] - a, x.pos[2] - c) > 1;
      };
    await x.take();
    assert(!x.posts.length, 'took off without a radio');
    assert.deepEqual(shown, ['how', 'fl-how'], 'the part that connects one is before the eyes');
    R.dev = { prof: {} };
    await x.take();
    x.run(1);
    assert(moved());
    // pulled out in the air: a pause, and "Fly on" does not end it
    R.gone = true;
    x.run(0.1);
    assert.equal(shown.length, 4);
    assert(!moved(), 'it flies on without hands');
    x.resume();
    await soon();
    assert(!moved(), 'and after "Fly on" too');
    // plugged in again, or the keys taken
    R.gone = false;
    x.resume();
    await soon();
    assert(moved());
    // the motors stand after every pause with a radio, so what was in the air waits there
    let waits = 0;
    Object.assign(x.seat.ride, { on: true, wait: () => waits++ });
    x.pause();
    x.resume();
    assert.equal(waits, 1, 'it falls after a pause');
    x.seat.ride.on = false;
    x.pause();
    x.resume();
    assert.equal(waits, 1, 'what stands on the ground is not lifted');
    x.pause();
    R.dev = null;
    set.by = 'keys';
    x.resume();
    assert(moved());
  });
  await test('cockpit: the speed that the window names for keys is the one of the simulator, with every drone', () => {
    const G = simulator(),
      said = /const PACE = (\{[^}]*\})/.exec(fs.readFileSync(path.join(CLIENT, 'hangar.js'), 'utf8')),
      PACE = JSON.parse(said[1].replace(/(\w+):/g, '"$1":'));
    for (const d of Object.keys(G.drones))
      for (const speed of Object.keys(PACE)) {
        const p = G.compileParams(G.drones[d], {}),
          s = new G.Sim(p, new M.Space()).s,
          g = new G.GameAssist({ speed });
        g.speed = speed;
        g.update({ forward: 1, strafe: 0, turn: 0, lift: 0 }, { p, s, groundM: null }, 0);
        assert.equal(g.goal.forward, PACE[speed], `${d}, ${speed}`);
      }
  });
}
module.exports = { pure };
