// How many inner worlds this server carries awake, and who gets in when it carries no more (L.AWAKE). A world that is awake already takes everybody who may
// come. One that sleeps wakes only when there is room; for its owner strangers make room, never the other way round. Who finds no room hears it in a sentence and stands
// in a line: they go in by themselves as soon as something falls asleep.
// WHO FILLS THE PLACES: a player costs nothing, so one person can bring a hundred owners. While there is room nobody asks. When there is none, an address that
// holds more than SHARE of the server gives way to whoever holds less, and may not send guests away. The address stays in the memory only.
'use strict';
const { L, f1 } = require('./laws.js');
const A = L.AWAKE,
  PATIENCE = 30 * 6e4, // so long does somebody stand in the line
  SHARE = 0.1, // of the places, or of their bytes
  OPEN = 10 * 6e4, // so long is somebody at the address of their page, and not at that of the chat through which their AI speaks
  CALLS = 5; // so many go in at one look, each of them wakes a world
const FULL =
    'So many inner worlds are open right now that this server has no room for one more. You stand in the line and go in by yourself as soon as there is room.',
  YIELD =
    'The server needed the room for somebody who came home to their own world. You stand in the line and go back in by yourself as soon as there is room.';

class Turns {
  constructor(spaces) {
    this.s = spaces;
    this.line = new Map(); // player -> { id: where they want to go, at }
    this.homes = new WeakMap(); // player -> { ip, page, at }
  }
  // what a place takes of the memory, about: measured on the real classes (docs/inner-worlds.md, section 1)
  weight(id) {
    const { inner, waking, asleep } = this.s,
      w = inner.get(id),
      bed = w ? null : asleep.get(id) || (waking.get(id) || {}).bed,
      moves = w ? w.moves.values() : bed ? bed.moves.values() : [];
    let n = A.base;
    for (const m of moves) n += (m.held || 0) + (m.ground || 0) * A.cell + (m.us ? m.us.size : m.things) * A.thing;
    return n;
  }
  // the part of it that lies in the heap of the program (L.HELD)
  heap(id) {
    const { inner, waking, asleep } = this.s,
      w = inner.get(id) || asleep.get(id) || (waking.get(id) || {}).bed;
    let n = 0;
    if (w) for (const m of w.moves.values()) n += m.held || 0;
    return n;
  }
  // the places that somebody holds awake; one in which nobody is any more falls asleep in a few seconds
  held() {
    const { inner, waking, busy } = this.s,
      l = [...waking.keys()];
    for (const [id, w] of inner) if (w.here.size || busy.some((f) => f(id))) l.push(id);
    return l;
  }
  // somebody speaks from this address; page: through their own page. An AI in a chat speaks from the few addresses of its company, as many others do
  from(p, ip, page) {
    const was = this.homes.get(p),
      now = Date.now();
    if (ip && (page || !was || !was.page || now - was.at > OPEN)) this.homes.set(p, { ip, page: !!page, at: now });
  }
  home(p) {
    return (this.homes.get(p) || {}).ip || (p && p.id);
  }
  // how much of the server a place takes, and whose it is: of its owner who is there, else of the first who is
  part(id) {
    return Math.max(1 / A.worlds, this.weight(id) / A.bytes, this.heap(id) / L.HELD.awake);
  }
  whose(id) {
    const w = this.s.inner.get(id),
      p = w && (w.here.has(id) ? id : w.here.keys().next().value);
    return p ? this.home(this.s.folk.players.get(p)) : '';
  }
  // address -> how much its places take together
  shares(l) {
    const m = new Map();
    for (const e of l) {
      const h = this.whose(e);
      if (h) m.set(h, (m.get(h) || 0) + this.part(e));
    }
    return m;
  }
  // everybody in these places goes out and stands in the line
  empty(l) {
    for (const e of l) {
      const w = this.s.inner.get(e);
      if (w) w.given = 1;
      const o = this.s.folk.players.get(e);
      for (const q of [...(o && o.place === e ? [o] : []), ...this.s.guests(e)]) {
        this.s.move(q, '');
        this.wait(q, e, YIELD);
      }
    }
  }
  // THE GROUND AND THE MEMORY, what: 'laid' or 'held' (world/make.js). address -> its places that are awake and how much of it is there. Who has no address here
  // is not in it
  parts(what) {
    const m = new Map();
    for (const [e, w] of this.s.inner) {
      const h = this.whose(e),
        n = h && w[what]();
      if (!n) continue;
      const o = m.get(h) || { n: 0, l: [] };
      o.n += n;
      o.l.push([e, n]);
      m.set(h, o);
    }
    for (const h of [...m.keys()]) if (this.s.folk.players.has(h)) m.delete(h);
    return m;
  }
  // the others that have some of it, and the fair part of each when this player comes in as one more. all: the ceiling
  fair(p, what, all) {
    const l = [...this.parts(what)].filter(([h]) => h !== this.home(p)).map((e) => e[1]);
    return { l, most: all / (l.length + 1) };
  }
  // how much is taken as this player finds it: of another address no more counts than its fair part, the rest it gives back when somebody needs it
  laid(p, what, all) {
    const { l, most } = this.fair(p, what, all);
    return l.reduce((n, o) => n - Math.max(0, o.n - most), this.s[what]());
  }
  // so much more comes into the place at: whoever holds more than their part gives up as many places as it needs, the largest first
  dig(p, at, need, what, all) {
    const { l, most } = this.fair(p, what, all),
      go = [];
    let over = this.s[what]() + need - all;
    for (const o of l.sort((a, b) => b.n - a.n))
      for (const [e, n] of o.l.sort((a, b) => b[1] - a[1])) {
        if (over <= 0 || o.n <= most) break;
        if (e === at) continue;
        go.push(e);
        o.n -= n;
        over -= n;
      }
    this.empty(go);
  }
  // no room: the address that holds the most gives way, as long as it still holds as much afterwards as this player with their new place
  share(p, id, l) {
    const sum = this.shares(l),
      mine = this.home(p),
      need = (sum.get(mine) || 0) + this.part(id),
      go = [];
    while (!this.fits(id, l)) {
      const [most, n] = [...sum].reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0]),
        e = most !== mine && n > SHARE && l.find((k) => this.whose(k) === most);
      if (!e || n - this.part(e) < need) return false;
      sum.set(most, n - this.part(e));
      go.push(e);
      l = l.filter((k) => k !== e);
    }
    this.empty(go);
    return true;
  }
  fits(id, l) {
    const sum = (f) => l.reduce((n, e) => n + this[f](e), this[f](id));
    return l.length < A.worlds && sum('weight') <= A.bytes && sum('heap') <= L.HELD.awake;
  }
  // may this player go in there now. Asked only when they may be there at all (Spaces.may)
  room(p, id) {
    const { inner, waking } = this.s;
    if (!id || waking.has(id) || (inner.has(id) && inner.get(id).here.size)) return true;
    // one that is awake with nobody in it is about to sleep, and holds its place only against strangers
    let l = this.held();
    if (l.includes(id)) return true;
    if (p.id !== id) {
      const all = [...inner.keys(), ...waking.keys()].filter((e) => e !== id);
      return this.fits(id, all) || this.share(p, id, all);
    }
    if (this.fits(id, l)) return true;
    // whoever holds a big part of the server already drives nobody away
    const had = this.shares(l).get(this.home(p)) || 0;
    if (had && had + this.part(id) > SHARE) return false;
    // the owner comes home: places where only strangers are close, those with the fewest first, but only when that helps
    const away = l
        .filter((e) => inner.has(e) && !inner.get(e).here.has(e))
        .sort((a, b) => inner.get(a).here.size - inner.get(b).here.size),
      go = [];
    while (away.length && !this.fits(id, l)) {
      const e = away.shift();
      go.push(e);
      l = l.filter((k) => k !== e);
    }
    if (!this.fits(id, l) && !this.share(p, id, l)) return false;
    this.empty(go);
    return true;
  }
  // they stand on the common land and read over their head why
  wait(p, id, text = FULL) {
    this.line.set(p.id, { id, at: Date.now() });
    const w = this.s.common,
      u = w.body(p);
    if (!u) return;
    u.last = text;
    w.ev('voice', { id: u.id, p: p.id, text, x: f1(u.x), z: f1(u.z) });
  }
  // something fell asleep, maybe: whoever has waited longest and is still here goes in
  call(now = Date.now()) {
    const s = this.s;
    let n = CALLS;
    for (const [pid, { id, at }] of [...this.line]) {
      const p = s.folk.players.get(pid);
      if (!p || p.place || now - at > PATIENCE || !s.may(p, id)) {
        this.line.delete(pid);
        continue;
      }
      const u = s.common.body(p);
      if (!u || u.out || u.carry || !s.common.here.has(pid) || !this.room(p, id)) continue;
      this.line.delete(pid);
      s.enter(p, id);
      if (!--n) return;
    }
  }
}
module.exports = { Turns, FULL };
