// Checks of where a flight begins when nobody has said where (client/cockpit.js, client/spot.js). The made-up place and vehicle come from cockpit.js, which runs these checks
'use strict';
const assert = require('assert');
const M = require('../../client/solid.js'),
  { inside } = require('./module.js');

const track = (m, x, z, turn = 0) => ({ m, sig: m, gates: [{ x, y: 2.5, z, turn, size: 3 }] }),
  // flat ground with walls and nothing else
  flat = (...walls) => {
    const solid = new M.Space();
    solid.put('walls', walls);
    return { solid, ground: () => 0, size: { x0: -100, z0: -100, x1: 100, z1: 100, low: 0, high: 140 } };
  };

async function pure(test, { plateau, sledge, sit }) {
  await test('cockpit: the first flight of the page begins before the gate of a track nearby, later ones and one that has a place begin there', async () => {
    const wing = (p) => Object.assign(sledge(p), { kind: 'air' }),
      go = async (x, p) => {
        await x.take(p);
        x.run(1);
        const a = x.trail[0],
          chosen = x.seat.chosen;
        x.land();
        return [Math.round(a.x), Math.round(a.z), a.turn, chosen];
      },
      place = (more) => plateau({ ...flat(), start: () => ({ x: 0, z: 0 }), ...more }),
      page = (L, near = [track('m7', 30, 10, 90)]) => Object.assign(sit(L, wing), { near });
    const x = page(place());
    assert.deepEqual(
      await go(x),
      [22, 10, 90, 'm7'],
      'eight metres before the gate, the nose to it, and it is the gate that comes next',
    );
    assert.deepEqual((await go(x)).slice(0, 2), [0, 0], 'the second one begins where one looks');
    const named = page(place());
    assert.deepEqual((await go(named, { x: -20, z: 5 })).slice(0, 2), [-20, 5], 'a place that was said');
    const friend = page(place());
    friend.seat.front = { x: 10, z: -20 };
    assert.deepEqual((await go(friend)).slice(0, 2), [10, -20], 'a place out of a link');
    const turned = page(place({ start: () => ({ x: 0, z: 0, turn: 90 }) }));
    assert.deepEqual((await go(turned)).slice(0, 2), [0, 0], 'a place that says itself how one starts');
    assert.deepEqual((await go(page(place(), []))).slice(0, 2), [0, 0], 'no track is near');
    // the ground around the gate comes later than that around the point: one waits for it
    let there = false;
    const L = place({ ready: (x) => there || x !== 30 }),
      late = page(L);
    await late.take();
    late.run(2);
    assert.equal(late.trail.length, 0, 'the ground around the gate is not there yet');
    there = true;
    late.run(0.5);
    assert.equal(Math.round(late.trail[0].x), 22);
  });
  await test('cockpit: of the tracks nearby the one with the longest open way behind its first gate, none when all of them lead against a wall', () => {
    const { widest } = inside('spot.js', { Math }),
      // walls behind the first gate at 5 metres and behind the second at 20
      L = flat(M.box(0, 5, -15, 10, 10, 1), M.box(40, 5, -30, 10, 10, 1)),
      shut = track('shut', 0, -10),
      some = track('some', 40, -10),
      open = track('open', -40, -10);
    assert.equal(widest(L, [shut, some, open]).m, 'open');
    assert.equal(widest(L, [shut, some]).m, 'some');
    assert.equal(widest(L, [shut]), null);
    assert.equal(widest(L, []), null);
    assert.equal(widest(L, [track('a', 0, 20, 90), track('b', 0, 30, 90)]).m, 'a', 'of equal ones the nearest');
    assert.equal(widest(L, [track('out', 0, -90)]), null, 'behind this one the place ends');
  });
}
module.exports = { pure };
