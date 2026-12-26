// A track for drones: a line of gates in the air. A move says only where the gates stand; the frames that everybody sees, the numbers
// on them and the ways they face are made here, so that a chat never has to draw a gate box by box.
'use strict';
const Rides = require('../client/rides.js'),
  { stands } = require('../client/solid.js'),
  { sign } = require('../client/lap-gates.js'),
  { known } = require('./heirs.js'),
  { others } = require('./vehicle.js');
const GATES = 30,
  PAINT = ['#ff6b2b', '#ffd23f', '#2a9d6f', '#3f88c5', '#c65bcf'],
  BAR = 0.22;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  num = (v, d) => {
    v = typeof v === 'string' && v.trim() ? Number(v) : v;
    return typeof v === 'number' && Number.isFinite(v) ? v : d;
  };

// the frame of one gate, drawn as if one flew through it to the north; y is the middle of the opening
function frame(y, size, n, word) {
  const h = size / 2,
    floor = stands(y, size), // no bar below: the way is open down to the ground
    low = y - h,
    foot = floor ? 0 : low - BAR,
    tall = y + h + BAR - foot,
    col = n ? PAINT[(n - 1) % PAINT.length] : '#ffffff',
    o = [
      [-(h + BAR / 2), foot, 0, BAR, tall, BAR, col],
      [h + BAR / 2, foot, 0, BAR, tall, BAR, col],
    ];
  // the first gate has a chequered bar: here a lap begins
  if (n) o.push([0, y + h, 0, size, BAR, BAR, col]);
  else {
    const k = Math.max(4, Math.round(size / 0.5)),
      w = size / k;
    for (let i = 0; i < k; i++)
      o.push([-h + w * (i + 0.5), y + h, 0, w, BAR * 1.6, BAR, i % 2 ? '#ffffff' : '#23262e']);
  }
  if (!floor && low > BAR + 0.1) {
    o.push([0, low - BAR, 0, size, BAR, BAR, col]);
    for (const s of [-1, 1]) o.push([s * (h + BAR / 2), 0, 0, 0.12, low - BAR, 0.12, '#5b6673']);
  }
  const w = Math.max(0.8, word.length * 0.42);
  o.push([0, y + h + BAR * 1.6 + 0.05, 0, w, 0.7, 0.1, '#23262e', '', word]);
  return o;
}

// what a move says about its track; home is the middle of the world where it stands, local turns world coordinates into places from there, soil: its ground when it is more than one plot
function read(t, home, text, local, soil) {
  if (!t || typeof t !== 'object') return null;
  const raw = Array.isArray(t) ? t : Array.isArray(t.gates) ? t.gates : [],
    l = [],
    odd = new Set(),
    edge = new Set(),
    strange = (o, known) => {
      for (const k of Object.keys(o))
        if (!known.includes(k))
          odd.add(
            String(k)
              .replace(/[^\w-]/g, '')
              .slice(0, 20) || '?',
          );
    };
  // a word that the game does not know is said to the chat: a gate made wider with "width" would stay as it was without a word
  if (!Array.isArray(t)) strange(t, ['name', 'gates', 'line', 'also']);
  for (const g of raw.slice(0, GATES)) {
    if (g && typeof g === 'object' && !Array.isArray(g)) strange(g, ['x', 'y', 'height', 'z', 'turn', 'size']);
    const a = Array.isArray(g)
      ? g
      : g && typeof g === 'object'
        ? [g.x, g.y !== undefined ? g.y : g.height, g.z, g.turn, g.size]
        : null;
    if (!a) continue;
    let x = num(a[0], NaN),
      z = num(a[2], NaN);
    if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
    [x, z] = local([x, z], home);
    const size = clamp(num(a[4], 3), 1.5, 8),
      turn = num(a[3], NaN);
    const [mx, mz] = soil ? soil.near(x, z) : [0, 0],
      X = soil && soil.has(x, z) ? x : mx + clamp(x - mx, -14, 14),
      Z = soil && soil.has(x, z) ? z : mz + clamp(z - mz, -14, 14);
    if (X !== x || Z !== z) edge.add(l.length + 1);
    if (size !== num(a[4], 3)) edge.add(l.length + 1);
    l.push({
      x: X,
      y: clamp(num(a[1], 2.5), size / 2, 90),
      z: Z,
      size: +size.toFixed(2),
      turn: Number.isFinite(turn) ? ((turn % 360) + 360) % 360 : null,
    });
  }
  if (l.length < 2) return null;
  const line = !Array.isArray(t) && !!t.line,
    n = l.length;
  // a gate that does not say which way it faces looks from the gate before it to the one after it
  l.forEach((g, i) => {
    if (g.turn !== null) return;
    const a = l[i ? i - 1 : line ? 0 : n - 1],
      b = l[i < n - 1 ? i + 1 : line ? n - 1 : 0],
      dx = b.x - a.x,
      dz = b.z - a.z;
    g.turn = Math.hypot(dx, dz) < 0.01 ? 0 : (Math.round((Math.atan2(dx, -dz) * 180) / Math.PI) + 360) % 360;
  });
  let way = 0;
  for (let i = line ? 1 : 0; i < n; i++) {
    const a = l[i ? i - 1 : n - 1],
      b = l[i];
    way += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  }
  const things = {},
    said = [];
  l.forEach((g, i) => {
    things['gate ' + (i + 1)] = {
      name: i ? 'Gate ' + (i + 1) : 'Start gate',
      solid: false,
      turn: g.turn,
      look: frame(g.y, g.size, i, sign(i, n, line)),
      at: [[g.x, g.z]],
      count: 1,
    };
  });
  const gates = l.map((g) => ({
    x: +(home[0] + g.x).toFixed(2),
    y: +g.y.toFixed(2),
    z: +(home[1] + g.z).toFixed(2),
    size: g.size,
    turn: Math.round(g.turn),
  }));
  return {
    name: (Array.isArray(t) ? '' : text(t.name, 40)) || 'Track',
    line,
    also: others('drone', Array.isArray(t) ? undefined : t.also, (s) => said.push(s)),
    said,
    way: Math.round(way),
    gates,
    things,
    odd: [...odd].slice(0, 8),
    edge: [...edge],
    over: Math.max(0, raw.length - GATES),
    sig: gates.map((g) => [g.x, g.y, g.z, g.size, g.turn].join()).join(';') + (line ? '|' : ''),
  };
}
const HOW =
  'track: { name, gates: [[x, height, z, turn, size], ...], line }, 2 to 30 gates; turn = the way one flies through in degrees, 0 is north, 90 to the right; size = width and height of the opening, 1.5 to 8, usual 3; line: true = from the start to a finish; cars and boats may come too, they pass under the gates and have tables of their own, also: false keeps it for drones';
// the link that puts a drone in front of the first gate, the same one also after make?replace; at: where the page looks for the track
const link = (base, m) =>
  `${base}/world/?track=${known(m)}&at=${Math.max(0, Math.round(m.track.gates[0].x))}-${Math.max(0, Math.round(m.track.gates[0].z))}`;
// the same link for those who would rather drive: the page seats them in what stands behind sit
const seats = (m) => {
  const l = m.track.also || Rides.guests('drone');
  return l.length ? ` The same link with &sit=${l[0]} at its end puts them into that instead.` : '';
};
module.exports = { read, frame, link, seats, GATES, HOW };
