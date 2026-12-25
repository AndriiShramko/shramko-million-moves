// The word `town` of a move: a town as a plan, in numbers. Houses are outlines with a height, roads are lines with a width, trees are points. The server
// only looks the numbers over and hands them on, packed one time; walls, windows, light and what a drone can hit are made by the page of each visitor
// (client/town.js), so a town of a thousand houses costs the server one text. It stands only in an inner world, where there is room for it.
'use strict';
const zlib = require('zlib'),
  crypto = require('crypto');
const { text } = require('./laws.js');
const KINDS = ['stone', 'plaster', 'grey', 'panel', 'glass', 'brick'],
  MOST = { houses: 1500, roads: 500, green: 150, trees: 3000, points: 60, walks: 200, marks: 120, far: 3900 },
  MARKS = [
    'column',
    'clock',
    'star',
    'portico',
    'dome',
    'gate',
    'fountain',
    'church',
    'flag',
    'flowers',
    'kiosk',
    'bench',
  ],
  HOW = `houses: [[height, 'stone', '#e8dcc0', [x,z, x,z, x,z]], ...] with the corners in order (a fifth value is a yard inside; kinds: ${KINDS.join(', ')}; 'stone shops' has shops on the street), roads: [[width, 'road', x,z, x,z, ...]] (road, avenue with lines, square), green: [[x,z, x,z, x,z]], trees: [x,z, x,z], lamps: [x,z], cars: [x,z,degrees], walks: [[x,z, x,z, ...]] (people go to and fro there, in the style clay), marks: [['column', x, z, degrees, height above the ground, size], ...] (famous things, in the style clay: ${MARKS.join(', ')}), shops: [the names over them], from: whose map it is`;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  list = (v) => (Array.isArray(v) ? v : []),
  tone = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c.toLowerCase() : '');

// a flat list of numbers as places: groups of n (x, z and maybe a turn). A group with something else in it is left out
function places(l, most, n = 2) {
  const o = [];
  l = list(l);
  for (let i = 0; i + n <= l.length && o.length < most * n; i += n) {
    const g = l.slice(i, i + n).map(Number);
    if (!g.every(Number.isFinite)) continue;
    o.push(...g.map((v, k) => (k < 2 ? +clamp(v, -MOST.far, MOST.far).toFixed(1) : Math.round(v) % 360)));
  }
  return o;
}
const ring = (l) => {
  const o = places(l, MOST.points);
  return o.length >= 6 ? o : null;
};
function house(h) {
  h = list(h);
  const [kind, shops] = String(h[1] || '').split(' '),
    outer = ring(h[3]);
  if (!outer) return null;
  return [
    +clamp(Number(h[0]) || 10, 2, 250).toFixed(1),
    (KINDS.includes(kind) ? kind : 'plaster') + (shops === 'shops' ? ' shops' : ''),
    tone(h[2]),
    outer,
    ...h.slice(4, 8).map(ring).filter(Boolean),
  ];
}
function road(r) {
  r = list(r);
  const p = places(r.slice(2), MOST.points);
  return p.length < 4
    ? null
    : [+clamp(Number(r[0]) || 7, 1, 80).toFixed(1), ['avenue', 'square'].includes(r[1]) ? r[1] : 'road', ...p];
}

function mark(m) {
  m = list(m);
  const p = places([m[1], m[2], m[3] || 0], 1, 3);
  return !MARKS.includes(m[0]) || p.length < 3
    ? null
    : [m[0], ...p, +clamp(Number(m[4]) || 0, 0, 250).toFixed(1), +clamp(Number(m[5]) || 1, 0.2, 4).toFixed(2)];
}
const walk = (l) => {
  const o = places(l, MOST.points);
  return o.length >= 4 ? o : null;
};

// o: the word as the player wrote it, at: the middle from which its numbers count. Gives { town, notes }; town is null when nothing of it can stand
function read(o, at) {
  const notes = [];
  if (!o || typeof o !== 'object') return { town: null, notes };
  const take = (k, f) => {
      const l = list(o[k]),
        good = l.slice(0, MOST[k]).map(f).filter(Boolean);
      if (good.length < l.length)
        notes.push(
          `town: ${l.length - good.length} of ${l.length} ${k} were left out (at most ${MOST[k]} in one move, the next move goes on)`,
        );
      return good;
    },
    body = {
      at,
      houses: take('houses', house),
      roads: take('roads', road),
      green: take('green', ring),
      trees: places(o.trees, MOST.trees),
      lamps: places(o.lamps, MOST.trees),
      cars: places(o.cars, 1200, 3),
      walks: take('walks', walk),
      marks: take('marks', mark),
      shops: list(o.shops)
        .slice(0, 8)
        .map((s) => text(s, 14))
        .filter(Boolean),
      from: String(o.from || '')
        .replace(/[^\p{L}\p{N} .,©()-]/gu, '')
        .slice(0, 80),
    },
    n =
      body.trees.length +
      body.houses.length +
      body.roads.length +
      body.green.length +
      body.lamps.length +
      body.walks.length +
      body.marks.length +
      body.cars.length;
  if (!n) return { town: null, notes: [`the town was left out, nothing in it could be read. ${HOW}`] };
  const raw = JSON.stringify(body);
  return {
    town: {
      sig: crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16),
      zip: zlib.gzipSync(raw, { level: 9 }),
      size: raw.length,
      houses: body.houses.length,
    },
    notes,
  };
}
// the towns of a place for its page: which moves have one, and a sign that changes with what is in it
const towns = (world) => {
  const l = [];
  for (const m of world.moves.values()) if (m.town) l.push([m.id, m.town.sig]);
  return l.length ? l : undefined;
};
// is there room for one more in this world: all its towns together, in signs of text
const ROOM = 1500000;
const room = (world, town, old) => {
  let n = town.size;
  for (const m of world.moves.values()) if (m.town && m !== old) n += m.town.size;
  return n <= ROOM;
};

module.exports = { read, towns, room, KINDS, MARKS, HOW };
