// Checks of what an AI hears about a track it has built (server/trackway.js), and that the link of a track leads to it after it was made anew
// (server/heirs.js). The made-up sky comes from fly.js, which runs these checks
'use strict';
const assert = require('assert');
const Track = require('../track.js'),
  Heirs = require('../heirs.js');

const RING = [
    [-10, 3, 8],
    [-10, 3, -8],
    [10, 3, -8],
    [10, 3, 8],
  ],
  box = (at, w, h, d) => ({ name: 'Box', at, look: [[0, 0, 0, w, h, d, '#8a3f2e']] });

async function pure(test, { sky, listed }) {
  await test('tracks: an AI hears which straight way is shut and by what, a thing, a beam or a wall, and who builds into a track hears it too', () => {
    const { told, into, shut } = require('../trackway.js'),
      { w } = sky(),
      A = w.join({ name: 'Anna' }),
      make = (o) => {
        const r = w.make(A, `(${JSON.stringify(o)})`);
        assert(!r.error, r.error);
        return r.move;
      },
      ring = (more, line) => make({ name: 'Race', track: { name: 'Ring', gates: RING, line }, ...more }),
      gone = (m) => w.remove(m.id);
    let m = ring();
    assert.deepEqual(shut(w, m), [], 'its own gates are in nobodys way');
    assert(/is free/.test(told(w, m)));
    // who builds into it later hears the same
    const wall = make({ name: 'Wall', things: { box: box([0, -8], 1, 9, 5) } });
    assert(
      /^\nIN THE WAY of the track "Ring".*between gate 2 and gate 3 #\d+ box at /.test(into(w, wall)),
      into(w, wall),
    );
    assert.equal(into(w, make({ name: 'Aside', things: { box: box([0, 0], 2, 2, 2) } })), '');
    gone(m);
    m = ring();
    assert(/BLOCKED.*between gate 2 and gate 3 #\d+ box at \d+,\d+, height 3\. /.test(told(w, m)), told(w, m));
    gone(m);
    gone(wall);
    // on the way home; and the same one is in nobody's way when the track ends at its last gate
    const home = { things: { box: box([0, 8], 1, 9, 5) } };
    m = ring(home);
    assert(/between gate 4 and START/.test(told(w, m)), told(w, m));
    gone(m);
    m = ring(home, true);
    assert.deepEqual(shut(w, m), []);
    gone(m);
    // low enough to fly over, a beam above the way, and a wall out of cells
    for (const [things, build, n] of [
      [{ box: box([0, -8], 1, 2, 5) }, undefined, 0],
      [{ box: { name: 'Beam', at: [0, -8], look: [[0, 6, 0, 1, 1, 5, '#fff']] } }, undefined, 0],
      [{ box: { name: 'Beam', at: [0, -8], look: [[0, 2.7, 0, 1, 1, 5, '#fff']] } }, undefined, 1],
      [undefined, [{ wall: 'stone', from: [0, -10], to: [0, -6], h: 6 }], 1],
    ]) {
      m = ring({ things, build });
      assert.equal(shut(w, m).length, n, JSON.stringify([things, build]) + told(w, m));
      gone(m);
    }
  });
  await test('tracks: the link of a track stays the same after make?replace, every older number leads to it, also after the start of the server', () => {
    const x = sky(),
      { w } = x,
      A = w.join({ name: 'Anna' }),
      make = (h, replace) => {
        const r = w.make(
          A,
          `(${JSON.stringify({ name: 'Race', track: { gates: RING.map(([a, , z]) => [a, h, z]) } })})`,
          {
            replace,
          },
        );
        assert(!r.error, r.error);
        return r.move;
      },
      one = make(3),
      link = Track.link('', one),
      two = make(4, one.id),
      three = make(5, two.id);
    assert.notEqual(one.id, three.id);
    assert.equal(Track.link('', three), link, 'the link that next promised to stay');
    for (const m of [one, two, three]) assert.equal(Heirs.find(w, m.id), three, m.id);
    const card = listed(x, 0, 0, A).tracks[0];
    assert.deepEqual([card.m, card.was], [three.id, [one.id, two.id]], 'the page finds it by an old number');
    // what stood before the moves knew it themselves is learned from the bin
    three.was = [two.id]; // it knows one of them
    w.heirs.clear();
    const kept = [];
    w.keep = (m) => kept.push(m.id);
    const note = (m, why = 'replaced') => ({ why, m: m.id, ord: m.ord });
    Heirs.seed(w, { all: new Map([[A.id, [note(one), note(two), { ...note(one, 'gone'), m: 'm999' }]]]) });
    assert.equal(Heirs.find(w, one.id), three);
    assert.deepEqual([three.was, kept], [[one.id, two.id], [three.id]], 'and it goes to the disk, the bin forgets');
    assert.equal(Heirs.find(w, 'm999'), null);
    // taken away for good, no number leads anywhere; and nobody else's move is found
    w.remove(three.id);
    assert.equal(Heirs.find(w, one.id), null);
    assert.equal(w.heirs.size, 0);
    // a hundred times anew: the first number stays
    let m = { id: 'm1' };
    for (let i = 2; i < 100; i++) m = { id: 'm' + i, was: Heirs.after(m, 'm' + i) };
    assert(m.was[0] === 'm1' && m.was.at(-1) === 'm98' && m.was.length === 40);
  });
}
module.exports = { pure };
