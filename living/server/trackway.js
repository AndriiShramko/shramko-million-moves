// Is the straight way from gate to gate free? The same boxes as on the page of a pilot (view.js: heavy, client/solid.js) are asked, so what is said here is what
// a drone would hit. The answer to a move says it to whoever makes the track, and to whoever builds into the track that stands. Nothing is refused.
'use strict';
const M = require('../client/solid.js'),
  { sign } = require('../client/lap-gates.js'),
  { q } = require('./say.js'),
  { SIDE } = require('./cells.js');
const WIDE = 0.3, // half as wide as a drone with its guards
  STEP = 4, // steps between two looks for the plots under the way
  MOST = 5; // so many are named

const legs = ({ gates: l, line }) =>
  l
    .map((a, i) => ({ a, b: l[(i + 1) % l.length], i }))
    .slice(0, line ? -1 : undefined)
    .map(({ a, b, i }) => {
      const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      return { a, i, len, d: ['x', 'y', 'z'].map((k) => (b[k] - a[k]) / (len || 1)) };
    });

// the plots under the way and those beside them: what stands there may reach over
function plots(W, way) {
  const on = new Set();
  for (const { a, d, len } of way)
    for (let t = 0; t <= len + STEP; t += STEP)
      for (const x of [-32, 0, 32])
        for (const z of [-32, 0, 32]) {
          const i = Math.floor((a.x + d[0] * t + x) / 32),
            j = Math.floor((a.z + d[2] * t + z) / 32);
          if (i >= 0 && j >= 0 && i < SIDE && j < SIDE) on.add(j * SIDE + i);
        }
  return [...on].map((k) => W.regs.get(k)).filter(Boolean);
}

// where one would hit something on the way through the gates of m: [from which gate, #12 wall at 5,7, the move it belongs to]
function shut(W, m) {
  const way = legs(m.track),
    mine = new Set([...m.us].filter((u) => m.track.things[u.T.kind]).map((u) => u.id)), // one flies through the gates themselves
    def = (n) => W.defs[n],
    regs = plots(W, way),
    solid = new M.Space(),
    rows = [];
  for (const r of regs) {
    const d = JSON.parse(`{${W.heavy(r)}}`);
    d.still = d.still.filter((u) => !mine.has(u[0]));
    solid.put(r.k, M.plot(r.px * 32, r.pz * 32, d, def, []));
    rows.push(...d.still.map((u) => [r, u]));
  }
  // what of all that is it? The boxes of one thing alone say it
  const what = (p) => {
    for (const [r, u] of rows) {
      const one = new M.Space();
      one.ground = () => -1e3;
      one.put(0, M.plot(r.px * 32, r.pz * 32, { still: [u] }, def, []));
      if (!one.clear(...p, WIDE + 0.25)) return W.units.get(u[0]);
    }
    return null;
  };
  const o = [];
  for (const { a, d, len, i } of way) {
    const t = solid.ray(a.x, a.y, a.z, ...d, WIDE, len);
    if (t >= len - 0.05) continue;
    const p = [a.x + d[0] * t, a.y + d[1] * t, a.z + d[2] * t],
      u = what(p);
    o.push({ i, u, at: p.map(Math.round) });
  }
  return o;
}

const gate = (t, i) => {
    const s = sign(i, t.gates.length, t.line);
    return /^\d/.test(s) ? 'gate ' + s : s;
  },
  named = (t, l) =>
    l
      .slice(0, MOST)
      .map(
        ({ i, u, at }) =>
          `between ${gate(t, i)} and ${gate(t, i + 1)} ${u ? `#${u.id} ${u.T.kind}` : 'a wall or the ground'} at ${at[0]},${at[2]}, height ${at[1]}`,
      )
      .join('; ');

// for the answer to a move that makes a track
function told(W, m) {
  const l = shut(W, m);
  return l.length
    ? `BLOCKED, a drone that flies straight on breaks there: ${named(m.track, l)}. Move the gate or the thing, or put a gate where one has to fly around it.`
    : 'The straight way from each gate to the next is free.';
}
// and to one that builds into a track which stands already
function into(W, m) {
  if (m.track) return '';
  const o = [];
  for (const r of [m.reg, ...(m.over || [])].filter(Boolean))
    for (const e of r.moves) {
      if (!e.track || e.track.race || e === m) continue;
      const l = shut(W, e).filter((h) => h.u && h.u.m === m.id);
      if (l.length)
        o.push(
          `\nIN THE WAY of the track ${q(e.track.name)}, a drone would break there: ${named(e.track, l)}. Put it beside the way.`,
        );
    }
  return [...new Set(o)].join('');
}
module.exports = { shut, told, into };
