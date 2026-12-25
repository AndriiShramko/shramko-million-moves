// What people have built out of their yards, into a street or over it. The cars of the game give way to it (client/streets.js), nothing of it is ever moved
'use strict';
const STREETS = require('../client/streets.js'),
  { ci } = require('./cells.js');

// is it nowhere where a car or an animal could meet it: on another floor, in somebody's hands
const high = (u) => !!(u.lv || u.hero || u.T.item);
// the boxes of a thing that are in the way on the ground, seen from above, from the corner of the plot r: [x0, z0, x1, z1]. What drives or walks is in nobody's way, what is broken lies there as a low heap
function boxes(u, r) {
  if (high(u) || (u.live && u.T.speed)) return [];
  const a = (u.face !== undefined ? u.face : u.a) || 0,
    co = Math.cos(a),
    si = Math.sin(a),
    s = (u.size || 1) * (u.fit || 1),
    tall = u.out ? s / 4 : s,
    up = (u.T.up || 0) + (u.hi || 0),
    o = [];
  for (const b of u.T.look) {
    const y = up + b[1] * tall;
    if (y >= STREETS.HIGH || y + b[4] * tall < STREETS.LOW) continue;
    const x = u.x - r.px * 32 + (b[0] * co + b[2] * si) * s,
      z = u.z - r.pz * 32 + (-b[0] * si + b[2] * co) * s,
      w = ((Math.abs(co) * b[3] + Math.abs(si) * b[5]) / 2) * s,
      d = ((Math.abs(si) * b[3] + Math.abs(co) * b[5]) / 2) * s;
    o.push([x - w, z - d, x + w, z + d]);
  }
  return o;
}
// the wall or the water in a cell, null when nothing is there or it is broken. A light wall holds nobody, but everybody sees it, so it stands there too
function stands(W, c) {
  const e = W.cellOf.get(c);
  return e && e.k !== 'bridge' && !W.broken.has(c) ? e : null;
}
// What of a plot stands out of its yard, in the street or beyond it: no car drives there (client/streets.js), and the animals of a neighbour walk around it.
// Boxes like those of boxes(), without the ones that lie inside another one. m: only what this move has built
function juts(W, r, m) {
  if (!m && r.jutsAt === r.cv) return r.juts;
  const l = [...r.units]
      .filter((u) => !m || u.m === m.id)
      .flatMap((u) => boxes(u, r))
      .filter(STREETS.outside),
    wall = (x, z) => {
      const e = stands(W, ci(r.px * 32 + x + 0.5, r.pz * 32 + z + 0.5, 0));
      return e && (!m || e.m === m.id);
    },
    runs = (f, put) => {
      for (let n = 0, from = -1; n <= 32; n++)
        if (n < 32 && f(n)) from = from < 0 ? n : from;
        else if (from >= 0) {
          put(from, n);
          from = -1;
        }
    };
  // walls and water stand in cells: only the two rows along each border can be in a street
  for (const k of [0, 1, 30, 31]) {
    runs(
      (n) => wall(n, k),
      (a, b) => l.push([a, k, b, k + 1]),
    );
    runs(
      (n) => wall(k, n),
      (a, b) => l.push([k, a, k + 1, b]),
    );
  }
  const tenth = (v, k) => (k < 2 ? Math.floor(v * 10 + 0.01) : Math.ceil(v * 10 - 0.01)) / 10,
    o = [...new Map(l.map((q) => q.map(tenth)).map((q) => [q.join(), q])).values()],
    far = o.filter(
      (q) =>
        STREETS.outside(q) && !o.some((e) => e !== q && e[0] <= q[0] && e[1] <= q[1] && e[2] >= q[2] && e[3] >= q[3]),
    );
  if (m) return far;
  r.jutsAt = r.cv;
  return (r.juts = far);
}
// one sentence for whoever has built into a street: the cars give way, and how it stands beside them
function inStreet(W, m) {
  const l = [m.reg, ...(m.over || [])].flatMap((r) => juts(W, r, m).map((q) => [q, r])),
    at = Object.entries({ 1: 'north', 2: 'east', 4: 'south', 8: 'west' })
      .filter(([s]) => l.some(([q, r]) => r === m.reg && STREETS.meet(q, STREETS.STRIP[s])))
      .map((e) => e[1]);
  if (!l.length) return '';
  return `\nSTREET: this reaches into the street ${at.length ? `on the ${at.join(' and ')} of the world` : 'between two plots'}. It may stay, cars take another way now. For cars to pass there again keep things within 14.5 steps of the middle, their edges too, and walls within 13.`;
}
module.exports = { high, boxes, stands, juts, inStreet };
