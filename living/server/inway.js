// What stands on the road of a race of players, whoever has built it: the vehicles would drive through it. The answer to a move says it at once, to whoever
// makes the race and to whoever builds into the race of somebody else. Nothing is moved and nothing is refused
'use strict';
const Event = require('./event.js'),
  { q } = require('./say.js'),
  { SIDE } = require('./cells.js'),
  { stands } = require('./juts.js');

// the walls of a plot as things that Event.blocks understands, one for each piece of a row. m: only what this move has built
function walls(W, r, m) {
  const o = [];
  for (const b of W.stack(r.px, r.pz)) {
    if (!b.made || !b.made.n) continue;
    const at = (x, z) => {
      const e = x < 32 && stands(W, b.cell(z * 32 + x));
      return e && e.k !== 'moat' && (!m || e.m === m.id) ? e : null;
    };
    for (let z = 0; z < 32; z++)
      for (let x = 0; x < 32; x++) {
        const e = at(x, z),
          from = x;
        if (!e) continue;
        while (at(x + 1, z) === e) x++;
        const n = x + 1 - from;
        o.push({
          x: r.px * 32 + from + n / 2,
          z: r.pz * 32 + z + 0.5,
          lv: b.lv,
          T: { kind: 'a wall', ext: n / 2, look: [[0, 0, 0, n, e.h || 1, 1]] },
        });
      }
  }
  return o;
}
const named = (l) =>
  l.map((u) => `${u.id ? '#' + u.id + ' ' : ''}${u.T.kind} at ${Math.round(u.x)},${Math.round(u.z)}`).join(', ');
function inWay(W, m) {
  if (m.race) {
    if (m.race.draft) return '';
    const on = new Set(Event.under(m.race).map(([x, z]) => (z >> 5) * SIDE + (x >> 5))),
      l = Event.blocks(m.race, [
        ...W.units.values(),
        ...[...on].map((k) => W.regs.get(k)).flatMap((r) => (r ? walls(W, r) : [])),
      ]);
    return l.length ? ` IN THE WAY, the vehicles would drive through it: ${named(l)}. Move it beside the road.` : '';
  }
  const mine = [m.reg, ...(m.over || [])].filter(Boolean),
    o = [];
  for (const e of W.races.values()) {
    if (e === m || e.race.draft || ![e.reg, ...(e.over || [])].some((r) => mine.includes(r))) continue;
    const l = Event.blocks(e.race, [...m.us, ...mine.flatMap((r) => walls(W, r, m))]);
    if (l.length)
      o.push(
        `\nIN THE WAY of the race ${q(e.race.name)}, its vehicles would drive through it: ${named(l)}. Put it beside the road.`,
      );
  }
  return o.join('');
}
module.exports = { inWay };
