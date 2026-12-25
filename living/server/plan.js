// The town of an inner world as an AI sees it in its picture (photo.js): houses as plain blocks in their colours, roads, squares and lawns as strips,
// trees, lamps, cars and famous things as small boxes. The windows and roofs that the page makes of the same numbers (client/town.js) are not here.
// Without it an AI that has built a city looked at an empty field.
'use strict';
const zlib = require('zlib');
const WALL = {
    stone: '#d8cbb0',
    plaster: '#e0c9a6',
    grey: '#a9adb1',
    panel: '#c3c6c4',
    glass: '#7fa6bd',
    brick: '#a65f46',
  },
  ROAD = '#5d6066',
  SQUARE = '#a39a8b',
  GREEN = '#7fae5c';

// is the place inside a closed line of corners [x, z, x, z, ...]
function within(p, x, z) {
  let odd = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i])
      odd = !odd;
  return odd;
}
// is it nearer than r to a line of corners
function beside(p, r, x, z) {
  for (let i = 0; i + 3 < p.length; i += 2) {
    const dx = p[i + 2] - p[i],
      dz = p[i + 3] - p[i + 1],
      k = Math.min(1, Math.max(0, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1)));
    if (Math.hypot(x - p[i] - k * dx, z - p[i + 1] - k * dz) <= r) return true;
  }
  return false;
}

// at: { cx, cz the middle of the picture, half its half width, kv the side it is seen from, turn(k, x, z) quarter turns }. add: a box of the picture.
// Gives a sentence about what of a town lies in the picture, or ''
function draw(world, at, add) {
  const n = { houses: 0, roads: 0, lawns: 0, trees: 0, 'lamps, cars and famous things': 0 },
    { cx, cz, half, kv, turn } = at,
    to = (x, z) => turn(kv, x, z),
    from = (x, z) => turn((4 - kv) & 3, x, z);
  // a flat shape or a block: the cells of the picture that lie in it, joined to strips from left to right
  const lay = (p, wide, hit, y, h, c) => {
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity;
    for (let i = 0; i < p.length; i += 2) {
      const [x, z] = to(p[i] - cx, p[i + 1] - cz);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    const a = Math.max(0.5 - half, Math.ceil(x0 - wide)),
      b = Math.min(half, x1 + wide),
      d = Math.min(half, z1 + wide);
    let some = false;
    for (let z = Math.max(0.5 - half, Math.ceil(z0 - wide)); z < d; z++)
      for (let x = a, start = null; x < b + 1; x++) {
        const w = from(x, z),
          on = x < b && hit(w[0] + cx, w[1] + cz);
        if (on && start === null) start = x;
        if (on || start === null) continue;
        add((start + x - 1) / 2, y, z, x - start, h, 1, c);
        start = null;
        some = true;
      }
    return some;
  };
  const small = (l, step, boxes) => {
    let k = 0;
    for (let i = 0; i + step <= l.length; i += step) {
      const [x, z] = to(l[i] - cx, l[i + 1] - cz);
      if (Math.abs(x) > half || Math.abs(z) > half) continue;
      k++;
      for (const [y, w, h, c] of boxes) add(x, y, z, w, h, w, c);
    }
    return k;
  };
  for (const m of world.moves.values()) {
    if (!m.town) continue;
    const t = JSON.parse(zlib.gunzipSync(m.town.zip)),
      [ax, az] = t.at,
      put = (p, step = 2) => p.map((v, i) => (i % step === 0 ? v + ax : i % step === 1 ? v + az : v));
    for (const g of t.green) {
      const p = put(g);
      n.lawns += lay(p, 0, (x, z) => within(p, x, z), -0.1, 0.14, GREEN);
    }
    for (const [w, kind, ...l] of t.roads) {
      const p = put(l),
        flat = kind === 'square';
      n.roads += lay(p, w / 2, (x, z) => beside(p, w / 2, x, z), -0.1, flat ? 0.16 : 0.18, flat ? SQUARE : ROAD);
    }
    for (const [h, kind, c, ...l] of t.houses) {
      const [p, ...yards] = l.map((r) => put(r)),
        hit = (x, z) => within(p, x, z) && !yards.some((y) => within(y, x, z));
      n.houses += lay(p, 0, hit, 0, h, c || WALL[kind.split(' ')[0]]);
    }
    n.trees += small(put(t.trees), 2, [
      [0, 0.4, 2, '#7a5a3a'],
      [2, 3, 3.4, '#4f8a3f'],
    ]);
    const more = 'lamps, cars and famous things';
    n[more] += small(put(t.lamps), 2, [[0, 0.25, 5, '#3b3f46']]) + small(put(t.cars, 3), 3, [[0, 1.8, 1.4, '#c8503c']]);
    for (const k of t.marks) n[more] += small(put(k.slice(1, 3)), 2, [[0, 2, k[4] || 5, '#e6dfcf']]);
  }
  const l = Object.entries(n)
    .filter((e) => e[1])
    .map(([k, v]) => `${v} ${k}`);
  return l.length ? ` Of a town, drawn as plain blocks without windows and roofs: ${l.join(', ')}.` : '';
}
module.exports = { draw };
