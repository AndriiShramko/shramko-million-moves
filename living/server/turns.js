// How many inner worlds this server carries awake, and who gets in when it carries no more (L.AWAKE). A world that is awake already takes everybody who may
// come. One that sleeps wakes only when there is room; for its owner strangers make room, never the other way round. Who finds no room hears it in a sentence and stands
// in a line: they go in by themselves as soon as something falls asleep.
'use strict';
const { L, f1 } = require('./laws.js');
const A = L.AWAKE,
  PATIENCE = 30 * 6e4, // so long does somebody stand in the line
  CALLS = 5; // so many go in at one look, each of them wakes a world
const FULL =
    'So many inner worlds are open right now that this server has no room for one more. You stand in the line and go in by yourself as soon as there is room.',
  YIELD =
    'The server needed the room for somebody who came home to their own world. You stand in the line and go back in by yourself as soon as there is room.';

class Turns {
  constructor(spaces) {
    this.s = spaces;
    this.line = new Map(); // player -> { id: where they want to go, at }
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
  // the places that somebody holds awake; one in which nobody is any more falls asleep in a few seconds
  held() {
    const { inner, waking, busy } = this.s,
      l = [...waking.keys()];
    for (const [id, w] of inner) if (w.here.size || busy.some((f) => f(id))) l.push(id);
    return l;
  }
  fits(id, l) {
    return l.length < A.worlds && l.reduce((n, e) => n + this.weight(e), this.weight(id)) <= A.bytes;
  }
  // may this player go in there now. Asked only when they may be there at all (Spaces.may)
  room(p, id) {
    const { inner, waking } = this.s;
    if (!id || waking.has(id) || (inner.has(id) && inner.get(id).here.size)) return true;
    // one that is awake with nobody in it is about to sleep, and holds its place only against strangers
    let l = this.held();
    if (l.includes(id)) return true;
    if (p.id !== id)
      return this.fits(
        id,
        [...inner.keys(), ...waking.keys()].filter((e) => e !== id),
      );
    if (this.fits(id, l)) return true;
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
    if (!this.fits(id, l)) return false;
    for (const e of go)
      for (const q of this.s.guests(e)) {
        this.s.move(q, '');
        this.wait(q, e, YIELD);
      }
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
