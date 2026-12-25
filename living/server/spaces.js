// The places of the game. The common land is one of them, and every other one is the same class (World, world.js) with things, laws and a clock of
// its own. All of them share one list of people (Folk, folk.js). Nothing else in the game keeps a list of places.
'use strict';
const { Folk } = require('./folk.js'),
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
    this.common = new World({ folk: this.folk });
  }
  of(id) {
    return id ? this.inner.get(id) : this.common;
  }
  // the inner world of a player wakes; nothing when nobody has this number
  open(id) {
    const w = this.inner.get(id);
    if (w) return w;
    const p = this.folk.players.get(id);
    if (!p || p.guest) return undefined;
    const n = new World({ folk: this.folk, id }),
      r = n.seat(p, MIDDLE);
    n.start = [r.x, r.z + 3];
    this.inner.set(id, n);
    return n;
  }
  // a place falls asleep: it is not in memory any more. The common land never does
  close(id) {
    const w = this.inner.get(id);
    if (!w) return false;
    for (const c of w.cages.values()) c.kill();
    return this.inner.delete(id);
  }
  *[Symbol.iterator]() {
    yield this.common;
    yield* this.inner.values();
  }
  // somebody leaves the game for good, and what they have goes with them, wherever it is
  leave(id) {
    const p = this.folk.players.get(id);
    if (!p) return;
    this.close(id);
    for (const w of this) w.leave(id);
    this.folk.gone(p);
  }
  // one step of the clock. The common land always gets its step; the inner worlds share what time there is, and who gets none now is the first next time
  step() {
    this.run(this.common);
    const end = performance.now() + (this.opt.room === undefined ? ROOM : this.opt.room);
    for (const [id, w] of [...this.inner]) {
      if (performance.now() >= end) break;
      this.inner.delete(id);
      this.inner.set(id, w);
      this.run(w);
    }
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
