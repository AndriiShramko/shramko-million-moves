// How much the moves of all players are: as text on the disk (store.js), their code and their plan in bytes, and as things and boxes in the memory. Without a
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

// so many bytes of memory a move takes: its code (two for each sign as soon as one of them is no Latin letter), its boxes and its things
const held = (code, types, things) =>
  code.length * (/[^\0-\xff]/.test(code) ? 2 : 1) +
  things * H.thing +
  H.box * Object.values(types).reduce((n, t) => n + [t.look, ...Object.values(t.poses || {})].flat().length, 0);

class Stock {
  // free: how much of the disk is free, in bytes. young: has this player come only now
  constructor(free = room, young = () => false) {
    this.free = free;
    this.young = young;
    this.all = 0;
    this.of = new Map(); // player -> bytes
    this.kept = 0; // the same in the memory
    this.keeps = new Map();
  }
  add(m) {
    this.count(m.p, m.size || 0, m.held || 0);
  }
  drop(m) {
    this.count(m.p, -(m.size || 0), -(m.held || 0));
  }
  count(id, n, h) {
    this.all += n;
    this.kept += h;
    for (const [l, more] of [
      [this.of, n],
      [this.keeps, h],
    ]) {
      const v = (l.get(id) || 0) + more;
      if (v > 0) l.set(id, v);
      else l.delete(id);
    }
  }
  // how much of what one player may have this one gets, of a room for everybody together that is filled so far
  share(id, one, filled, all) {
    return filled > all / 2 && this.young(id) ? one / L.YOUNG.parts : one;
  }
  // why a new move of this size can not stand, or ''. old: the move whose place it takes. A version that is not longer than the old one always comes in,
  // so that whoever stands at a ceiling can still repair and shorten
  refuse(id, size, old, keeps = 0) {
    const gone = (old && old.size) || 0,
      left = (old && old.held) || 0,
      mine = (this.of.get(id) || 0) - gone,
      has = (this.keeps.get(id) || 0) - left;
    if (size <= gone && keeps <= left) return '';
    const most = this.share(id, T.player, this.all, T.all),
      heap = this.share(id, H.player, this.kept, H.all),
      why =
        most < T.player || heap < H.player
          ? `${SIZE}: more than half of the room for everybody is taken, so whoever is new gets less in their first ${L.YOUNG.days} days`
          : SIZE;
    if (has + keeps > heap)
      return `All moves of one player together may take ${MB(heap)} of the memory of the server: a box is ${H.box} bytes, a thing ${H.thing}. Yours take ${MB(has)}, this one ${MB(keeps)}. ${why}. Remove a move that is not needed any more, or use fewer boxes: one kind with many places (at) has its boxes only once, and houses, roads and trees of a town cost none.`;
    if (this.kept - left + keeps > H.all)
      return `The memory of the server for the things of all players together (${MB(H.all)}) is full now. ${SIZE}. All that stands stays, and what is not larger than before can still be changed. Try again another day; a wish (wish) tells the makers that more is needed.`;
    if (mine + size > most)
      return `All moves of one player together may be ${MB(most)} of text, code and plan. Yours are ${MB(mine)}, this one is ${MB(size)}. ${why}. Remove a move that is not needed any more, or write it shorter: a loop or a helper function instead of a long list, one kind with many places (at) instead of many kinds.`;
    if (this.all - gone + size > T.all)
      return `The room for the text of all players together (${MB(T.all)}) is full now. ${SIZE}. All that stands stays, and what is not longer than before can still be changed. Try again another day; a wish (wish) tells the makers that more is needed.`;
    if (this.free() < T.free)
      return `The disk of the server is nearly full, so nothing new is taken for now. All that stands stays and is safe, and what is not longer than before can still be changed. Tell the makers with broken, then tell; try again tomorrow.`;
    return '';
  }
}
module.exports = { Stock, room, held };
