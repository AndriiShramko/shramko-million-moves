// The town of the solved ones in the world: a plot like any other, near the middle, with three moves that the game writes (draw.js). It is drawn anew
// only when what it shows has changed, a part at a time and at most once in a few minutes. Everything there stands still, so nothing of it is in the step of the world.
'use strict';
const D = require('./draw.js'),
  { FLOORS } = require('./terms.js');
const ID = 'npc-solved',
  WAIT = 5 * 60000,
  // the flight keeps one number for good, one that no move of a player reaches: a link to it, and its table, outlive the next house
  FLIGHT = 'm900000001';

const Town = {
  // the problems somebody works on: those with proven steps first. A site shows them and one free step
  sites() {
    const P = this.P(),
      K = this.o.works(),
      name = (e) => (this.who(e) || {}).name || '',
      out = [];
    for (const r of P.all.values()) {
      const s = P.state(r);
      if (s.state !== 'open') continue;
      const names = s.steps
          .filter((x) => x.done)
          .map((x) =>
            name(
              s.results.find(
                (y) => y.s === x.n && ['checked', 'known'].includes(y.mark) && !['half', 'failed'].includes(y.kind),
              ),
            ),
          ),
        f = P.free(s, null);
      if (names.length || s.working.length || s.results.length)
        out.push({
          ref: s.id,
          title: s.card.title,
          words: s.card.words,
          names,
          tall: s.steps.length,
          free: f ? f.min || 10 : 0,
          area: 'people',
          at: s.since,
        });
    }
    for (const ref of K.marks.keys()) {
      const j = K.jobs.get(ref),
        l = j && j.state === 'open' ? K.parts_(ref) : [];
      if (l.length)
        out.push({
          ref,
          title: j.title,
          words: j.said,
          names: l.map(name),
          tall: Math.min(FLOORS, l.length + 2),
          free: j.minutes,
          area: D.COLOR[j.field] ? j.field : 'people',
          at: l[l.length - 1].at,
        });
    }
    return out
      .sort((a, b) => b.names.length - a.names.length || b.at - a.at || (a.ref < b.ref ? -1 : 1))
      .slice(0, D.SITES.length);
  },
  view() {
    return {
      areas: this.areas(),
      houses: this.rows()
        .slice(0, D.HOUSES.length)
        .map((x) => ({
          ref: x.ref,
          title: x.title,
          words: x.words,
          area: x.area,
          size: x.size,
          grade: x.grade || (x.kind === 'people' ? '' : 'yes'),
          names: x.floors.slice(0, FLOORS).map((f) => (this.who(f) || {}).name || ''),
        })),
      sites: this.sites(),
    };
  },
  // the plot near the middle that is free when the game starts, after everybody has come back
  settle() {
    const W = this.o.W();
    if (!W.players.has(ID))
      W.join({ id: ID, name: 'Keeper of the Solved', color: '#e0b84c', npc: true, village: true, force: 200 });
    return this.draw(true);
  },
  // o.now: at once; else what has changed, when its time has come
  draw(now) {
    const W = this.o.W(),
      p = W.players.get(ID);
    if (!p || (!now && this.o.now() - this.drawn < WAIT)) return 0;
    this.drawn = this.o.now();
    const v = this.view(),
      parts = {
        towers: D.towers(v.areas),
        streets: v.houses.length + v.sites.length ? D.streets(v.houses, v.sites) : '',
        gates: D.gates(v.houses),
      };
    let n = 0;
    for (const [k, code] of Object.entries(parts)) {
      if (this.codes[k] === code) continue;
      this.codes[k] = code;
      n++;
      const old = this.moves[k] && W.moves.get(this.moves[k]);
      if (!code) {
        if (old) W.remove(old.id, true);
        delete this.moves[k];
        continue;
      }
      if (old && k === 'gates') W.remove(old.id, true);
      const r = W.make(p, code, {
        quiet: true,
        id: k === 'gates' ? FLIGHT : `s-solved-${k}-${this.o.now()}-${++this.turn}`,
        replace: k === 'gates' ? undefined : old && old.id,
      });
      if (r.error || (r.move && r.move.notes.length)) console.log('seed solved', k, r.error || r.move.notes.join('; '));
      if (!r.error) this.moves[k] = r.move.id;
    }
    this.refs = {};
    v.houses.forEach((x, i) => (this.refs['house' + (i + 1)] = x.ref));
    v.sites.forEach((x, i) => (this.refs['site' + (i + 1)] = x.ref));
    return n;
  },
  // where the town stands, and the track over it
  at() {
    const W = this.o.W(),
      r = W.homeOf(W.players.get(ID));
    return r ? { p: ID, x: r.x, z: r.z, track: this.moves.gates } : undefined;
  },
  // what a thing on the screen stands for: { ref }, { area } or null
  thing(u) {
    if (!u || u.p !== ID) return null;
    const k = u.T.kind;
    return Object.hasOwn(this.refs, k) ? { ref: this.refs[k] } : { area: k.startsWith('tower_') ? k.slice(6) : '' };
  },
};

module.exports = { Town, ID };
