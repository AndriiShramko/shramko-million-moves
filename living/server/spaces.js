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
  { bedOf } = require('./sleep.js'),
  { Slices } = require('./slices.js'),
  { Turns } = require('./turns.js'),
  { World } = require('./world.js');
const MIDDLE = plotNo(128, 128); // the yard of the owner of an inner world, with 4 km of land on its short sides
const PACKS = 20; // so many inner worlds may begin to fall asleep in one round (tidy)
const ROOM = 40; // so many milliseconds of a step belong to all inner worlds together (docs/inner-worlds.md, section 1)

class Spaces {
  // fault: hears of a place whose step broke; the other places go on
  constructor(opt = {}) {
    this.opt = opt;
    this.folk = new Folk(opt);
    this.inner = new Map(); // the inner worlds that are awake, by their number; the first one has waited longest for its step
    this.asleep = new Map(); // the inner worlds that lie on the disk: their number and what one has to know of them without waking them (sleep.js)
    this.still = { cells: 0, things: 0 }; // the ground and the things of all that sleep, for the ceilings
    this.disk = null; // who puts a place away and brings it back: pack, quiet, wake (save.js). Without it nobody falls asleep
    this.busy = []; // questions that keep a place awake: does somebody fly in it, is a thing on its way (parts.js)
    this.births = [];
    this.waking = new Map(); // the inner worlds that stand up in slices right now: { w, bed, job, done }
    this.slices = new Slices(opt.fault && ((e) => opt.fault(e, 'slice')));
    this.turns = new Turns(this);
    this.whole = 0; // so many woke in one piece, while everybody waited: a way in that did not ask for them first (awaken)
    this.ms = 0; // so long did the last step of all inner worlds together take
    this.common = new World({ folk: this.folk, spaces: this });
  }
  // f gets every place: those that are there, and those that wake later before anything happens in them
  each(f) {
    this.births.push(f);
    for (const w of this) f(w);
  }
  // the place with this name when it is awake. Whoever asks may change something in it, so it does not fall asleep now
  of(id) {
    if (!id) return this.common;
    const w = this.inner.get(id);
    if (w) w.packed = 0;
    return w;
  }
  // the place where this move stands, and the move; the place wakes for it. p: only when it is a move of this player, or stands in their inner world:
  // a stranger who tries numbers wakes nobody
  with(id, p) {
    const at = this.folk.stands.get(id),
      bed = at && this.asleep.get(at);
    if (at === undefined || (bed && p && at !== p.id && bed.moves.get(id).p !== p.id)) return undefined;
    return this.open(at);
  }
  thing(id, p) {
    const w = this.with(id, p);
    return w && w.moves.get(id);
  }
  // all moves of a player, wherever they stand, and what others have built on their land. Every place they stand in wakes
  living(p) {
    const l = [];
    for (const w of this.having(p.id)) {
      l.push(...w.book(p.id).moves);
      for (const r of w.lands(p)) for (const m of r.moves) if (m.p !== p.id) l.push(m);
    }
    return l;
  }
  // the same as { id, ord, p } only, and nobody wakes
  notes(p) {
    const l = [];
    for (const at of this.folk.books.get(p.id) || []) {
      const bed = this.asleep.get(at),
        w = at ? this.inner.get(at) : this.common;
      if (bed) for (const m of bed.moves.values()) (m.p === p.id || at === p.id) && l.push(m);
      else if (w) {
        l.push(...w.book(p.id).moves);
        for (const r of w.lands(p)) for (const m of r.moves) if (m.p !== p.id) l.push(m);
      }
    }
    return l;
  }
  // the places where somebody has anything: things, land or their own person. They wake
  having(id) {
    return [...(this.folk.books.get(id) || [])].map((at) => this.open(at)).filter(Boolean);
  }
  // who else is in the inner world of this player now. Whoever is about to be there again after a restart is not: they are asked at their next word (at)
  guests(id) {
    const w = this.inner.get(id),
      all = this.folk.players;
    return w ? [...w.books.keys()].map((q) => all.get(q)).filter((q) => q && q.id !== id && q.place === id) : [];
  }
  // how many moves stand in the inner world of a player
  own(p) {
    const w = this.inner.get(p.id) || this.asleep.get(p.id);
    return w ? w.moves.size : 0;
  }
  // the ground of all inner worlds that are awake together, in cells (L.GROUND). One that sleeps costs its disk only, and one that was just given up for
  // somebody else (turns.js, empty) is about to
  laid() {
    let n = 0;
    for (const w of this.inner.values()) if (!w.given || w.here.size) n += w.laid();
    return n;
  }
  // the memory that the moves of the inner worlds take, those that are awake
  held() {
    let n = 0;
    for (const w of this.inner.values()) if (!w.given || w.here.size) n += w.held();
    return n;
  }
  // the things of all places that are awake
  crowd() {
    let n = this.common.units.size;
    for (const w of this.inner.values()) n += w.units.size;
    return n;
  }
  // the place with this name, awake: the inner world of a player wakes when it slept. Nothing when nobody has this number
  open(id) {
    if (!id) return this.common;
    const w = this.of(id);
    if (w) return w;
    const h = this.waking.get(id) || (this.asleep.has(id) && this.begin(id));
    if (h) {
      this.whole++;
      this.slices.finish(h.job);
      return h.w;
    }
    const n = this.bare(id);
    if (n) this.inner.set(id, n);
    return n;
  }
  // an inner world with nothing in it
  bare(id) {
    const p = this.folk.players.get(id);
    if (!p || p.guest || p.npc) return undefined;
    const n = new World({ folk: this.folk, id, spaces: this }),
      r = n.seat(p, MIDDLE);
    n.t = this.common.t;
    n.start = [r.x, r.z + 3];
    for (const f of this.births) f(n);
    return n;
  }
  // everything that slept there stands up again, in slices. Until all of it stands, the place is still asleep for everybody. What its moves weigh was
  // counted all the time, and make counts it anew
  begin(id) {
    const w = this.bare(id),
      bed = this.asleep.get(id);
    if (!w) return null;
    w.came = bed.came;
    this.lies(id, bed, -1);
    this.asleep.set(id, bed);
    const up = (m) => {
        this.folk.stock.drop(m, id);
        this.folk.stands.delete(m.id);
      },
      h = { w, bed };
    h.done = new Promise((ok) => {
      h.job = this.slices.add(this.disk.wake(w, bed, up), {
        end: () => {
          this.waking.delete(id);
          this.asleep.delete(id);
          w.t = Math.max(w.t, this.common.t);
          this.inner.set(id, w);
          ok();
        },
      });
    });
    this.waking.set(id, h);
    return h;
  }
  // the place wakes without stopping anybody; whoever waits for this has it awake afterwards
  async ready(id) {
    const h = id && !this.inner.has(id) && (this.waking.get(id) || (this.asleep.has(id) && this.begin(id)));
    if (!h) return;
    this.slices.run();
    await h.done;
  }
  // the same for what a player is about to change: 'all' the places where they have anything, their 'own', that of one of their moves (with), or { at } a
  // place that whoever asks for it has looked at. Whatever goes on without this and opens a place that sleeps, stops the server for all until it stands
  async awaken(p, what) {
    if (!this.asleep.size || !what) return;
    if (Array.isArray(what)) {
      for (const one of what) await this.awaken(p, one);
      return;
    }
    if (what === 'own') await this.ready(p.id);
    else if (what === 'all') for (const at of [...(this.folk.books.get(p.id) || [])]) await this.ready(at);
    else if (what.at !== undefined) await this.ready(what.at);
    else {
      const at = this.folk.stands.get(what),
        bed = this.asleep.get(at);
      if (bed && (at === p.id || (bed.moves.get(what) || {}).p === p.id)) await this.ready(at);
    }
  }
  // the place where a player is about to be asked for, when there is room for it (at)
  // ip and page: from where they speak now (turns.js)
  async rouse(p, ip, page) {
    const id = p && p.place;
    if (p) this.turns.from(p, ip, page);
    if (id && this.asleep.has(id) && this.may(p, id) && this.turns.room(p, id)) await this.ready(id);
  }
  // somebody goes there, and the place is awake before they do. Whoever changed their mind meanwhile stays where they are
  async enter(p, id) {
    const from = p.place;
    if (id && this.asleep.has(id)) await this.ready(id);
    if (this.folk.players.get(p.id) === p && p.place === from && (!id || this.may(p, id))) this.move(p, id);
  }
  // a bed is there from now on (1), or not any more (-1)
  lies(id, bed, n) {
    if (n > 0) this.asleep.set(id, bed);
    else this.asleep.delete(id);
    this.still.cells += n * bed.cells;
    this.still.things += n * bed.things;
  }
  // a place out of the save that has not been awake since the server began
  lay(id, bed) {
    for (const m of bed.moves.values()) {
      this.folk.stock.add(m, id);
      this.folk.stands.set(m.id, id);
      this.folk.booked(m.p, id);
    }
    this.folk.booked(id, id);
    this.lies(id, bed, 1);
  }
  // all of a place lies on the disk: it goes out of the memory, and what it weighs stays counted
  sleep(id) {
    const w = this.inner.get(id),
      bed = bedOf(w),
      makers = new Set([id, ...[...bed.moves.values()].map((m) => m.p)]);
    for (const c of w.cages.values()) c.kill();
    for (const q of w.books.keys()) if (!makers.has(q)) this.folk.unbooked(q, id);
    this.folk.logs.delete(id);
    this.inner.delete(id);
    this.lies(id, bed, 1);
  }
  // a place is not there any more, and nothing of it is kept. The common land always is
  close(id) {
    const w = this.inner.get(id);
    if (!w) return false;
    for (const c of w.cages.values()) c.kill();
    for (const q of w.books.keys()) this.folk.unbooked(q, id);
    for (const m of w.moves.keys()) this.folk.stands.delete(m);
    return this.inner.delete(id);
  }
  // Nobody is in it (their page or their AI has been silent for a while, World.here), nobody flies there and no thing is on its way: an empty inner world is
  // gone and is made anew for the next one. One with things falls asleep in two rounds: first all of it is written and it stands still (packed: 1 on the way, 2 done), then, when
  // nothing of it waits for the disk any more, it goes out of the memory. Whoever asks for it in between has it awake as before
  tidy() {
    let packs = PACKS;
    this.turns.call();
    for (const [id, w] of [...this.inner]) {
      if (w.here.size || this.busy.some((f) => f(id))) w.packed = 0;
      else if (!w.moves.size) this.close(id);
      else if (!this.disk) continue;
      else if (w.packed) w.packed === 2 && this.disk.quiet(id) && this.sleep(id);
      else if (packs-- > 0) {
        const turn = (w.packing = {}); // whoever asked in between ends this one, also when the next has begun
        w.packed = 1;
        this.slices.add(this.disk.pack(w), {
          stop: () => w.packed !== 1 || w.packing !== turn || this.inner.get(id) !== w,
          end: (done) => {
            if (done && w.packed === 1 && w.packing === turn) w.packed = 2;
          },
        });
      }
    }
    this.slices.run();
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
    if (!this.turns.room(p, p.place)) {
      const id = p.place,
        w = this.move(p, '');
      this.turns.wait(p, id);
      return w;
    }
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
    const old = this.waking.has(p.place) ? this.open(p.place) : this.of(p.place);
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
    const own = this.own(p) ? this.open(id) : this.inner.get(id);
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
      if (w.packed) continue;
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
      asleep: this.asleep.size,
      things: l.reduce((n, w) => n + w.units.size, 0),
      cells: this.laid(),
      text: this.folk.stock.all, // of the moves of all places, in bytes
      whole: this.whole,
      line: this.turns.line.size, // so many wait until there is room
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
