// The places of the game. The common land is one of them, and every other one is the same class (World, world.js) with things, laws and a clock of
// its own. All of them share one list of people (Folk, folk.js). Nothing else in the game keeps a list of places.
//
// WHERE A PLAYER IS stands in one field of the player, `place`: nothing on the common land, or the number of the player whose inner world they are in.
// They stand in one place at a time and nobody sees or hears them in another one. Whoever wants to know asks at(p) and gets the World; it looks every time
// whether they may still be there. WHO MAY COME IN: the owner, always. Others only when the owner lets them, `lets` of the owner: friends or all, and
// nothing said means nobody. Whom the owner has shut out (`closed`, kind.js) never comes in.
'use strict';
const { Folk } = require('./folk.js'),
  { L } = require('./laws.js'),
  { plotNo } = require('./cells.js'),
  { World } = require('./world.js');
const MIDDLE = plotNo(128, 128); // the yard of the owner of an inner world, with 4 km of land on its short sides
const ROOM = 40; // so many milliseconds of a step belong to all inner worlds together (docs/inner-worlds.md, section 1)

class Spaces {
  // fault: hears of a place whose step broke; the other places go on
  constructor(opt = {}) {
    this.opt = opt;
    this.folk = new Folk(opt);
    this.inner = new Map(); // the inner worlds that are awake, by their number; the first one has waited longest for its step
    this.births = [];
    this.ms = 0; // so long did the last step of all inner worlds together take
    this.common = new World({ folk: this.folk, spaces: this });
  }
  // f gets every place: those that are there, and those that wake later before anything happens in them
  each(f) {
    this.births.push(f);
    for (const w of this) f(w);
  }
  of(id) {
    return id ? this.inner.get(id) : this.common;
  }
  // the place where this move stands, and the move
  with(id) {
    const at = this.folk.stands.get(id);
    return at === undefined ? undefined : this.of(at);
  }
  thing(id) {
    const w = this.with(id);
    return w && w.moves.get(id);
  }
  // all moves of a player, wherever they stand, and what others have built on their land
  living(p) {
    const l = [];
    for (const w of this.having(p.id)) {
      l.push(...w.book(p.id).moves);
      for (const r of w.lands(p)) for (const m of r.moves) if (m.p !== p.id) l.push(m);
    }
    return l;
  }
  // the places where somebody has anything: things, land or their own person
  having(id) {
    return [...(this.folk.books.get(id) || [])].map((at) => this.of(at)).filter(Boolean);
  }
  // who else is in the inner world of this player now. Whoever is about to be there again after a restart is not: they are asked at their next word (at)
  guests(id) {
    const w = this.inner.get(id),
      all = this.folk.players;
    return w ? [...w.books.keys()].map((q) => all.get(q)).filter((q) => q && q.id !== id && q.place === id) : [];
  }
  // how many moves stand in the inner world of a player
  own(p) {
    const w = this.inner.get(p.id);
    return w ? w.moves.size : 0;
  }
  // the ground of all inner worlds together, in cells (L.GROUND)
  laid() {
    let n = 0;
    for (const w of this.inner.values()) n += w.laid();
    return n;
  }
  crowd() {
    let n = this.common.units.size;
    for (const w of this.inner.values()) n += w.units.size;
    return n;
  }
  // the place with this name, awake: the inner world of a player wakes when it slept. Nothing when nobody has this number
  open(id) {
    if (!id) return this.common;
    const w = this.inner.get(id);
    if (w) return w;
    const p = this.folk.players.get(id);
    if (!p || p.guest || p.npc) return undefined;
    const n = new World({ folk: this.folk, id, spaces: this }),
      r = n.seat(p, MIDDLE);
    n.t = this.common.t;
    n.start = [r.x, r.z + 3];
    this.inner.set(id, n);
    for (const f of this.births) f(n);
    return n;
  }
  // a place falls asleep: it is not in memory any more. The common land never does
  close(id) {
    const w = this.inner.get(id);
    if (!w) return false;
    for (const c of w.cages.values()) c.kill();
    for (const q of w.books.keys()) this.folk.unbooked(q, id);
    for (const m of w.moves.keys()) this.folk.stands.delete(m);
    return this.inner.delete(id);
  }
  // an empty inner world is nothing to keep: it is there while somebody is in it, and it is made anew for the next one
  tidy() {
    for (const [id, w] of [...this.inner]) if (!w.moves.size && !w.here.size) this.close(id);
  }
  *[Symbol.iterator]() {
    yield this.common;
    yield* this.inner.values();
  }

  // ---------- who is where ----------
  // may this player be in that inner world
  may(p, id) {
    const h = this.folk.players.get(id);
    if (!p || p.guest || !h || h.guest || h.npc) return false;
    if (p.id === id) return true;
    if (h.closed && h.closed.includes(p.id)) return false;
    return h.lets === 'all' || (h.lets === 'friends' && this.folk.friendly(p.id, id));
  }
  // the place where a player is now, with their person in it. Whoever may not be there any more is on the common land from this question on
  at(p) {
    if (!p || !p.place) return this.common;
    if (!this.may(p, p.place)) return this.move(p, '');
    const w = this.open(p.place);
    if (!w.body(p)) w.come(p);
    return w;
  }
  // the same as a yes or no, for a number of a player ('' is somebody without one) and the name of a place: nothing is opened for it
  stays(pid, id) {
    const p = this.folk.players.get(pid);
    return id ? !!p && p.place === id && this.may(p, id) : !p || !p.place || !this.may(p, p.place);
  }
  // somebody goes to another place ('' is the common land). What they have built stays where it is
  move(p, id) {
    const old = this.of(p.place);
    if (old) old.go(p);
    if (id) p.place = id;
    else delete p.place;
    this.folk.marked.add(p.id);
    const w = id ? this.open(id) : this.common;
    w.come(p);
    return w;
  }
  // somebody leaves the game for good, and what they have goes with them, wherever it is: their inner world with all that stands in it, too
  leave(id) {
    const p = this.folk.players.get(id);
    if (!p) return;
    const own = this.inner.get(id);
    if (own) for (const m of [...own.moves.values()]) own.remove(m.id, true);
    for (const q of this.guests(id)) this.move(q, '');
    this.close(id);
    for (const w of new Set([this.common, ...this.having(id)])) w.leave(id);
    this.folk.gone(p);
  }

  // ---------- the clock ----------
  // one step. The common land always gets its step; the inner worlds share what time there is, and who gets none now is the first next time. It is the same
  // time everywhere: whoever had to wait goes on at the time of the common land
  step() {
    this.run(this.common);
    const begin = performance.now(),
      end = begin + (this.opt.room === undefined ? ROOM : this.opt.room);
    let left = this.inner.size; // whoever had their step goes to the end of the list, and nobody is asked twice
    for (const [id, w] of this.inner) {
      if (!left-- || performance.now() >= end) break;
      this.inner.delete(id);
      this.inner.set(id, w);
      w.t = Math.max(w.t, this.common.t - L.DT);
      this.run(w);
    }
    this.ms = performance.now() - begin;
  }
  // what the inner worlds cost the server now, for whoever looks after it
  health() {
    const l = [...this.inner.values()];
    return {
      open: l.length,
      things: l.reduce((n, w) => n + w.units.size, 0),
      cells: this.laid(),
      text: this.folk.stock.all, // of the moves of all places, in bytes
      ms: +this.ms.toFixed(2),
    };
  }
  run(w) {
    try {
      w.step();
    } catch (e) {
      if (!this.opt.fault) throw e;
      this.opt.fault(e, w.id);
    }
  }
}
module.exports = { Spaces };
