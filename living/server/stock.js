// How much the moves of all players are: as text on the disk (store.js), their code and their plan in bytes, and as things and boxes in the memory. What sleeps
// takes the disk only; how much is awake, turns.js says. Without a
// ceiling one player could fill both, with moves that hold nothing but words, or with a short loop that gives very many boxes. Counted as moves come and go, never by going through all of them.
// What stands is never taken away: a ceiling only stops what is new. The bin has ceilings of its own (bin.js), the files of notes too (shelf.js).
'use strict';
const fs = require('fs');
const { L } = require('./laws.js'),
  { DATA } = require('./where.js');
const T = L.TEXT,
  H = L.HELD,
  AGAIN = 20000, // the disk is asked again after so many ms
  MB = (n) => `${(n / 1e6).toFixed(1)} MB`,
  SIZE = 'It is the size of the machine, not a rule of the game';

let asked = 0,
  left = Infinity;
// the bytes that are free where the game keeps its save. A system that can not say it stops nobody
function room(now = Date.now()) {
  if (now - asked < AGAIN) return left;
  asked = now;
  try {
    const s = fs.statfsSync(DATA);
    left = s.bavail * s.bsize;
  } catch (e) {
    left = Infinity;
  }
  return left;
}

// so many bytes of memory a move takes: itself, its code (two for each sign as soon as one of them is no Latin letter), its boxes and its things
const held = (code, types, things) =>
  H.move +
  code.length * (/[^\0-\xff]/.test(code) ? 2 : 1) +
  things * H.thing +
  H.box * Object.values(types).reduce((n, t) => n + [t.look, ...Object.values(t.poses || {})].flat().length, 0);

class Stock {
  // free: how much of the disk is free, in bytes. young: has this player come only now. near: do these two live in one house
  constructor(free = room, young = () => false, near = (a, b) => a === b) {
    Object.assign(this, { free, young, near });
    this.all = 0;
    this.of = new Map(); // player -> bytes on the disk
    this.keeps = new Map(); // player -> bytes in the memory, when all of it is awake
    this.many = new Map(); // player -> moves
    this.moves = 0;
    this.land = 0; // the memory of the common land; that of the inner worlds is counted by those that are awake (turns.js)
  }
  // at: the place where it stands ('' is the common land)
  add(m, at) {
    this.count(m, at, 1);
  }
  drop(m, at) {
    this.count(m, at, -1);
  }
  count(m, at, k) {
    const n = k * (m.size || 0),
      h = k * (m.held || 0);
    this.all += n;
    this.moves += k;
    if (!at) this.land += h;
    for (const [l, more] of [
      [this.of, n],
      [this.keeps, h],
      [this.many, k],
    ]) {
      const v = (l.get(m.p) || 0) + more;
      if (v > 0) l.set(m.p, v);
      else l.delete(m.p);
    }
  }
  // the same for all players of one house. l: of or many
  house(id, l) {
    let n = 0;
    for (const [q, v] of l) if (q === id || this.near(q, id)) n += v;
    return n;
  }
  // how much of what one player may have this one gets, of a room for everybody together that is filled so far
  share(id, one, filled, all) {
    return filled > all / 2 && this.young(id) ? one / L.YOUNG.parts : one;
  }
  // why a new move of this size can not stand, or ''. old: the move whose place it takes. inside: the memory that is awake in the inner worlds, when it comes into
  // one of them. A version that is not longer than the old one always comes in, so that whoever stands at a ceiling can still repair and shorten
  refuse(id, size, old, keeps = 0, inside) {
    const gone = (old && old.size) || 0,
      left = (old && old.held) || 0,
      mine = (this.of.get(id) || 0) - gone,
      has = (this.keeps.get(id) || 0) - left,
      within = inside !== undefined,
      full = within ? inside : this.land,
      room = within ? H.awake : H.land;
    if (size <= gone && keeps <= left) return '';
    const most = this.share(id, T.player, this.all, T.all),
      heap = this.share(id, H.player, full, room),
      why =
        most < T.player || heap < H.player
          ? `${SIZE}: more than half of the room for everybody is taken, so whoever is new gets less in their first ${L.YOUNG.days} days`
          : SIZE;
    if (has + keeps > heap)
      return `All moves of one player together may take ${MB(heap)} of the memory of the server: a box is ${H.box} bytes, a thing ${H.thing}, a move ${H.move}. Yours take ${MB(has)}, this one ${MB(keeps)}. ${why}. Remove a move that is not needed any more, or use fewer boxes: one kind with many places (at) has its boxes only once, and houses, roads and trees of a town cost none.`;
    if (full - left + keeps > room)
      return within
        ? `The memory of the server for the things of the inner worlds that are open now (${MB(room)}) is full. ${SIZE}. All that stands stays, and what is not larger than before can still be changed. Try again in some minutes: a world in which nobody is takes no memory.`
        : `The memory of the server for the things on the common land (${MB(room)}) is full now. ${SIZE}. All that stands stays, and what is not larger than before can still be changed. In the inner world of your person (inside) there is room of its own; a wish (wish) tells the makers that more is needed.`;
    if (mine + size > most)
      return `All moves of one player together may be ${MB(most)} of text, code and plan. Yours are ${MB(mine)}, this one is ${MB(size)}. ${why}. Remove a move that is not needed any more, or write it shorter: a loop or a helper function instead of a long list, one kind with many places (at) instead of many kinds.`;
    if (this.all - gone + size > T.all || (!old && this.moves >= T.moves))
      return `The room on the disk for the moves of all players together (${MB(T.all)}, ${T.moves} moves) is full now. ${SIZE}. All that stands stays, and what is not longer than before can still be changed. Try again another day; a wish (wish) tells the makers that more is needed.`;
    if (
      (this.all > T.all / 2 && this.house(id, this.of) - gone + size > T.house) ||
      (!old && this.moves > T.moves / 2 && this.house(id, this.many) >= T.houseMoves)
    )
      return `More than half of the room on the disk is taken, so the players of one house together have ${MB(T.house)} and ${T.houseMoves} moves now, and yours have that. ${SIZE}. All that stands stays. Remove a move that is not needed any more, or make one of them shorter.`;
    if (this.free() < T.free)
      return `The disk of the server is nearly full, so nothing new is taken for now. All that stands stays and is safe, and what is not longer than before can still be changed. Tell the makers with broken, then tell; try again tomorrow.`;
    return '';
  }
}
module.exports = { Stock, room, held };
