// How high the ground of a real place is: a grid of whole numbers, measured once by the page of the owner (scan-ground.js) and kept by the server
// (server/splat.js). The page and the server read it here, so a thing stands at the same height for both.
//
// { x, z: its north-west corner in the coordinates of the world, step: the width of a square, n, k: how many squares to the east and to the south,
//   h: n * k heights in tenths of a step, open: n * k letters, 1 where a person can walk to from the start, 0 on a roof, a tree or a wall,
//   start: [x, z, degrees] or nothing }
const MOST = 128, // squares on a side
  TALL = 2000; // tenths of a step

const whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b,
  near = (v, most) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= most;

// is this such a grid, inside of a land from x0,z0 to x1,z1? A word that says what is wrong, or ''
function wrong(g, x0, z0, x1, z1) {
  if (!g || typeof g !== 'object') return 'none';
  if (!whole(g.n, 2, MOST) || !whole(g.k, 2, MOST)) return 'size';
  if (!near(g.step, 64) || g.step < 0.1 || !near(g.x, 1e6) || !near(g.z, 1e6)) return 'place';
  if (g.x < x0 || g.z < z0 || g.x + g.n * g.step > x1 || g.z + g.k * g.step > z1) return 'place';
  const all = g.n * g.k;
  if (!Array.isArray(g.h) || g.h.length !== all || !g.h.every((v) => whole(v, -TALL, TALL))) return 'heights';
  if (typeof g.open !== 'string' || g.open.length !== all || !/^[01]+$/.test(g.open)) return 'open';
  if (g.start === undefined || g.start === null) return '';
  const s = g.start;
  if (!Array.isArray(s) || s.length !== 3 || !s.every((v) => near(v, 1e6)) || Math.abs(s[2]) > 360) return 'start';
  return over(g, s[0], s[1]) < 0 ? 'start' : '';
}

// the square over which a point lies, -1 outside
function over(g, x, z) {
  const i = Math.floor((x - g.x) / g.step),
    j = Math.floor((z - g.z) / g.step);
  return i < 0 || j < 0 || i >= g.n || j >= g.k ? -1 : j * g.n + i;
}
// may one walk there. Outside of the grid the land is flat and open
const opens = (g, x, z) => {
  const c = over(g, x, z);
  return c < 0 || g.open[c] === '1';
};
// The height at a point, smooth between the middles of the squares, but never across the edge of a roof: a square counts only when it is
// of the same kind as the one under the point. 0 outside
function rise(g, x, z) {
  const c = over(g, x, z);
  if (c < 0) return 0;
  const u = (x - g.x) / g.step - 0.5,
    v = (z - g.z) / g.step - 0.5,
    i0 = Math.floor(u),
    j0 = Math.floor(v);
  let sum = 0,
    all = 0;
  for (let q = 0; q < 4; q++) {
    const i = i0 + (q & 1),
      j = j0 + (q >> 1);
    if (i < 0 || j < 0 || i >= g.n || j >= g.k) continue;
    const e = j * g.n + i,
      w = (1 - Math.abs(u - i)) * (1 - Math.abs(v - j));
    if (g.open[e] !== g.open[c]) continue;
    sum += g.h[e] * w;
    all += w;
  }
  return (all > 1e-6 ? sum / all : g.h[c]) / 10;
}

export { MOST, TALL, wrong, over, opens, rise };
