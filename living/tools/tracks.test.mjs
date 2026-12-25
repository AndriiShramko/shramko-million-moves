// Does tracks.mjs see a house on a race track and somebody inside a wall? A world in memory, no server.   node --test living/tools/tracks.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import * as Course from '../client/course.js';
import { onRoad, solids, through } from './tracks.mjs';

const need = createRequire(import.meta.url),
  Event = need('../server/event.js'),
  { ready } = need('../server/cage.js'),
  { World } = need('../server/world.js');
const LOOKS = {
    1: { n: 1, name: 'House', solid: true, look: [[0, 0, 0, 3, 3, 3, '#cc3333']] },
    2: { n: 2, name: 'Curtain', solid: true, soft: 1, look: [[0, 0, 0, 3, 3, 3, '#cc3333']] },
  },
  // a thing of a plot as the map tells it: number, x, z (in twentieths of a step), angle, strength, look, state
  thing = (id, x, z, def) => [id, x * 20, z * 20, 0, 100, def, 0, 0, 0, 'p1', 0],
  at = (...still) => solids(new Map([['0', { k: '0', x: 16, z: 16, cells: [], still, moves: [] }]]), (n) => LOOKS[n]);

test('a house on the road is seen, one beside the road is not', async () => {
  await ready();
  const w = new World({ now: () => 1.8e12 }),
    road = [
      [-11, 0, -11, 3],
      [11, 0, -11, 3],
      [11, 0, 11, 3],
      [-11, 0, 11, 3],
    ],
    r = w.make(
      w.join({ name: 'Tess' }),
      `({ name: 'Yard', race: { name: 'Yard', ride: 'car', road: ${JSON.stringify(road)} } })`,
    ),
    race = Event.show(r.move.race),
    { main, frame } = Course.build(race),
    p = {},
    [mx, mz] = [0, 2].map((i) => race.road.reduce((n, o) => n + o[i], 0) / race.road.length),
    hits = (...things) => [...onRoad(race, at(...things)).hits.keys()];
  main.at(main.len / 4, 0, p);
  assert.match(
    hits(thing(7, frame.x + p.x * race.size, frame.z + p.z * race.size, 1)).join(),
    /"House" on the plot 0,0/,
  );
  assert.deepEqual(hits(thing(7, mx, mz, 1)), []);
  assert.deepEqual(hits(), []);
});
test('whoever stands in a wall is seen; not in a curtain, not beside it, not in themselves', () => {
  const a = at(thing(7, 10, 10, 1), thing(8, 20, 20, 2));
  assert.match(through(a, 10, 0, 10, 99).name, /House/);
  assert.equal(through(a, 20, 0, 20, 99), undefined);
  assert.equal(through(a, 14, 0, 10, 99), undefined);
  assert.equal(through(a, 10, 0, 10, 7), undefined);
});
